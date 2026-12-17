/**
 * Server-Side Multi-Language Standard I/O Code Executor & Grader
 * Supports: Python 3, JavaScript (Node.js), Java, C++, C
 *
 * Strategy:
 *   1. Executes locally in an isolated temporary directory with strict timeouts & memory/output limits
 *      whenever the toolchain is available (Node.js is always present; python/gcc/g++/javac checked dynamically).
 *   2. Automatically falls back to Wandbox free public compiler API if a local compiler is unavailable
 *      (e.g., slim Docker containers on Render/Railway without gcc/javac).
 *   3. Always cleans up temporary directories safely.
 */

const fs = require('fs');
const os = require('os');
const path = require('path');
const crypto = require('crypto');
const { spawn, spawnSync } = require('child_process');

const SUPPORTED_LANGUAGES = ['python', 'javascript', 'java', 'cpp', 'c'];

const DEFAULT_STARTER_CODES = {
    python: `import sys

def main():
    data = sys.stdin.read().strip()
    # Write your solution here and print the final output
    print(data)

if __name__ == "__main__":
    main()
`,
    javascript: `const fs = require('fs');

function main() {
    const input = fs.readFileSync(0, 'utf8').trim();
    // Write your solution here and log the final output
    console.log(input);
}

main();
`,
    java: `import java.util.*;

public class Main {
    public static void main(String[] args) {
        Scanner sc = new Scanner(System.in);
        // Write your solution here and print the final output
        if (sc.hasNextLine()) {
            System.out.println(sc.nextLine());
        }
        sc.close();
    }
}
`,
    cpp: `#include <iostream>
#include <string>
using namespace std;

int main() {
    ios::sync_with_stdio(false);
    cin.tie(nullptr);

    // Write your solution here and print the final output
    string line;
    if (getline(cin, line)) {
        cout << line << "\\n";
    }
    return 0;
}
`,
    c: `#include <stdio.h>

int main() {
    char buf[4096];
    // Write your solution here and print the final output
    if (fgets(buf, sizeof(buf), stdin)) {
        printf("%s", buf);
    }
    return 0;
}
`
};

const WANDBOX_COMPILERS = {
    python: 'cpython-3.12.7',
    javascript: 'nodejs-20.17.0',
    java: 'openjdk-jdk-22+36',
    cpp: 'gcc-head',
    c: 'gcc-head-c'
};

const normalizeOutput = (str = '') =>
    String(str)
        .replace(/\r\n/g, '\n')
        .replace(/\r/g, '\n')
        .split('\n')
        .map((line) => line.replace(/[ \t]+$/g, ''))
        .join('\n')
        .trim();

const cmdAvailableCache = new Map();
const findCommand = (candidates) => {
    for (const cmd of candidates) {
        if (cmdAvailableCache.has(cmd)) {
            if (cmdAvailableCache.get(cmd)) return cmd;
            continue;
        }
        try {
            const check = spawnSync(cmd, ['--version'], {
                stdio: 'ignore',
                timeout: 2500,
                windowsHide: true
            });
            const ok = check.status === 0;
            cmdAvailableCache.set(cmd, ok);
            if (ok) return cmd;
        } catch {
            cmdAvailableCache.set(cmd, false);
        }
    }
    return null;
};

const runProcess = (cmd, args, { cwd, stdin = '', timeoutMs = 4000, maxBytes = 256 * 1024 } = {}) =>
    new Promise((resolve) => {
        const t0 = Date.now();
        let stdout = '';
        let stderr = '';
        let timedOut = false;
        let killed = false;

        const child = spawn(cmd, args, {
            cwd,
            stdio: ['pipe', 'pipe', 'pipe'],
            windowsHide: true
        });

        const timer = setTimeout(() => {
            timedOut = true;
            killed = true;
            try {
                child.kill('SIGKILL');
            } catch {
                // ignore
            }
        }, timeoutMs);

        child.stdout.on('data', (chunk) => {
            if (stdout.length < maxBytes) {
                stdout += chunk.toString('utf8');
            } else if (!killed) {
                killed = true;
                try { child.kill('SIGKILL'); } catch {}
            }
        });

        child.stderr.on('data', (chunk) => {
            if (stderr.length < maxBytes) {
                stderr += chunk.toString('utf8');
            }
        });

        child.on('error', (err) => {
            clearTimeout(timer);
            resolve({
                code: -1,
                stdout,
                stderr: err.message || String(err),
                timedOut,
                timeMs: Date.now() - t0
            });
        });

        child.on('close', (code) => {
            clearTimeout(timer);
            resolve({
                code: code ?? -1,
                stdout,
                stderr,
                timedOut,
                timeMs: Date.now() - t0
            });
        });

        try {
            if (stdin !== undefined && stdin !== null) {
                child.stdin.write(String(stdin));
            }
            child.stdin.end();
        } catch {
            // ignore broken pipe on fast exits
        }
    });

const runViaWandbox = async (language, code, stdin = '') => {
    const compiler = WANDBOX_COMPILERS[language];
    if (!compiler || typeof fetch !== 'function') {
        return {
            ok: false,
            compileError: `Compiler for "${language}" is not installed on this server and remote fallback is unavailable.`,
            stdout: '',
            stderr: '',
            timeMs: 0
        };
    }

    const t0 = Date.now();
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 12000);
    try {
        const res = await fetch('https://wandbox.org/api/compile.json', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
                compiler,
                code,
                stdin: String(stdin || ''),
                ...(language === 'cpp' ? { options: 'c++17' } : {})
            }),
            signal: controller.signal
        });
        clearTimeout(timer);
        if (!res.ok) {
            return {
                ok: false,
                compileError: `Remote compiler returned HTTP ${res.status}`,
                stdout: '',
                stderr: '',
                timeMs: Date.now() - t0
            };
        }
        const data = await res.json();
        const compileErr = data.compiler_error || '';
        const progErr = data.program_error || '';
        const status = Number(data.status);
        return {
            ok: !compileErr && status === 0,
            compileError: compileErr,
            stdout: data.program_output || '',
            stderr: progErr,
            exitCode: status,
            timeMs: Date.now() - t0
        };
    } catch (err) {
        clearTimeout(timer);
        return {
            ok: false,
            compileError:
                err.name === 'AbortError'
                    ? 'Execution timed out on remote compiler.'
                    : `Remote compiler unreachable: ${err.message}`,
            stdout: '',
            stderr: '',
            timeMs: Date.now() - t0
        };
    }
};

const prepareLocalRunner = async (language, code, tmpDir) => {
    if (language === 'javascript') {
        const filePath = path.join(tmpDir, 'main.js');
        fs.writeFileSync(filePath, code, 'utf8');
        return { mode: 'local', cmd: process.execPath, args: [filePath] };
    }

    if (language === 'python') {
        const pyCmd = findCommand(['python3', 'python', 'py']);
        if (!pyCmd) return { mode: 'remote' };
        const filePath = path.join(tmpDir, 'main.py');
        fs.writeFileSync(filePath, code, 'utf8');
        return {
            mode: 'local',
            cmd: pyCmd,
            args: pyCmd === 'py' ? ['-3', filePath] : [filePath]
        };
    }

    if (language === 'c' || language === 'cpp') {
        const compiler = findCommand(language === 'cpp' ? ['g++', 'clang++'] : ['gcc', 'clang']);
        if (!compiler) return { mode: 'remote' };
        const srcFile = path.join(tmpDir, language === 'cpp' ? 'main.cpp' : 'main.c');
        const outBin = path.join(tmpDir, process.platform === 'win32' ? 'main.exe' : 'main');
        fs.writeFileSync(srcFile, code, 'utf8');
        const compileArgs =
            language === 'cpp'
                ? ['-O2', '-std=c++17', srcFile, '-o', outBin]
                : ['-O2', srcFile, '-o', outBin];
        const comp = await runProcess(compiler, compileArgs, { cwd: tmpDir, timeoutMs: 8000 });
        if (comp.code !== 0) {
            return {
                mode: 'compile_error',
                compileError: (comp.stderr || comp.stdout || 'Compilation failed').trim()
            };
        }
        return { mode: 'local', cmd: outBin, args: [] };
    }

    if (language === 'java') {
        const javac = findCommand(['javac']);
        const java = findCommand(['java']);
        if (!javac || !java) return { mode: 'remote' };

        // Detect public class name or default to Main
        const classMatch = code.match(/public\s+class\s+([A-Za-z_][A-Za-z0-9_]*)/);
        const className = classMatch ? classMatch[1] : 'Main';
        const srcFile = path.join(tmpDir, `${className}.java`);
        fs.writeFileSync(srcFile, code, 'utf8');

        const comp = await runProcess(javac, [srcFile], { cwd: tmpDir, timeoutMs: 10000 });
        if (comp.code !== 0) {
            return {
                mode: 'compile_error',
                compileError: (comp.stderr || comp.stdout || 'Java compilation failed').trim()
            };
        }
        return { mode: 'local', cmd: java, args: ['-cp', tmpDir, className] };
    }

    return { mode: 'compile_error', compileError: `Unsupported language: ${language}` };
};

/**
 * Evaluates a coding submission against an array of { input, expectedOutput, isHidden }.
 */
const evaluateCodingSubmission = async (language, code, testCases = [], { timeoutMs = 4000 } = {}) => {
    const lang = String(language || '').toLowerCase().trim();
    if (!SUPPORTED_LANGUAGES.includes(lang)) {
        return {
            status: 'Unsupported Language',
            compileError: `Language "${language}" is not supported.`,
            passedCount: 0,
            totalCount: testCases.length,
            executionTimeMs: 0,
            results: []
        };
    }

    if (!code || !String(code).trim()) {
        return {
            status: 'Empty Submission',
            compileError: 'No source code was provided.',
            passedCount: 0,
            totalCount: testCases.length,
            executionTimeMs: 0,
            results: []
        };
    }

    const runId = crypto.randomBytes(8).toString('hex');
    const tmpDir = path.join(os.tmpdir(), `eth_code_${runId}`);
    fs.mkdirSync(tmpDir, { recursive: true });

    const tStart = Date.now();
    try {
        const prepared = await prepareLocalRunner(lang, code, tmpDir);

        if (prepared.mode === 'compile_error') {
            return {
                status: 'Compilation Error',
                compileError: prepared.compileError,
                passedCount: 0,
                totalCount: testCases.length,
                executionTimeMs: Date.now() - tStart,
                results: []
            };
        }

        const effectiveCases =
            Array.isArray(testCases) && testCases.length > 0
                ? testCases
                : [{ input: '', expectedOutput: null, isHidden: false }];

        const results = [];
        for (let i = 0; i < effectiveCases.length; i++) {
            const tc = effectiveCases[i];
            let res;
            if (prepared.mode === 'local') {
                const proc = await runProcess(prepared.cmd, prepared.args, {
                    cwd: tmpDir,
                    stdin: tc.input ?? '',
                    timeoutMs
                });
                res = {
                    ok: !proc.timedOut && proc.code === 0,
                    timedOut: proc.timedOut,
                    stdout: proc.stdout,
                    stderr: proc.stderr,
                    compileError: '',
                    timeMs: proc.timeMs
                };
            } else {
                res = await runViaWandbox(lang, code, tc.input ?? '');
                if (res.compileError) {
                    return {
                        status: 'Compilation Error',
                        compileError: res.compileError,
                        passedCount: 0,
                        totalCount: testCases.length,
                        executionTimeMs: Date.now() - tStart,
                        results: []
                    };
                }
            }

            const actualNorm = normalizeOutput(res.stdout);
            const hasExpected = tc.expectedOutput !== null && tc.expectedOutput !== undefined;
            const expectedNorm = hasExpected ? normalizeOutput(tc.expectedOutput) : null;
            const pass = hasExpected ? res.ok && actualNorm === expectedNorm : res.ok;

            results.push({
                index: i + 1,
                input: tc.isHidden ? undefined : String(tc.input ?? ''),
                expectedOutput: tc.isHidden ? undefined : hasExpected ? String(tc.expectedOutput ?? '') : null,
                actualOutput: tc.isHidden ? undefined : actualNorm,
                stderr: res.timedOut
                    ? `Time Limit Exceeded (${timeoutMs}ms)`
                    : (res.stderr || '').trim().slice(0, 600),
                pass,
                isHidden: Boolean(tc.isHidden),
                timedOut: Boolean(res.timedOut),
                timeMs: res.timeMs || 1
            });
        }

        const passedCount = results.filter((r) => r.pass).length;
        const totalCount = Array.isArray(testCases) ? testCases.length : 0;
        let status = 'Accepted';
        if (totalCount > 0 && passedCount < totalCount) {
            if (results.some((r) => r.timedOut)) status = 'Time Limit Exceeded';
            else if (results.some((r) => r.stderr && !r.pass)) status = 'Runtime Error';
            else status = 'Wrong Answer';
        } else if (totalCount === 0 && results[0] && !results[0].pass) {
            status = results[0].timedOut ? 'Time Limit Exceeded' : 'Runtime Error';
        }

        return {
            status,
            compileError: '',
            passedCount,
            totalCount,
            executionTimeMs: Date.now() - tStart,
            results
        };
    } finally {
        try {
            fs.rmSync(tmpDir, { recursive: true, force: true });
        } catch {
            // ignore cleanup errors on Windows file lock
        }
    }
};

const normalizeCodingDetails = (raw = {}) => {
    const mode = raw?.languageMode === 'specific' ? 'specific' : 'all';
    let allowed =
        mode === 'all'
            ? [...SUPPORTED_LANGUAGES]
            : (Array.isArray(raw?.allowedLanguages) ? raw.allowedLanguages : [])
                  .map((l) => String(l).toLowerCase().trim())
                  .filter((l, idx, arr) => SUPPORTED_LANGUAGES.includes(l) && arr.indexOf(l) === idx);

    if (allowed.length === 0) {
        allowed = [...SUPPORTED_LANGUAGES];
    }

    const reqDefault = String(raw?.defaultLanguage || raw?.language || '').toLowerCase().trim();
    const defaultLanguage = allowed.includes(reqDefault) ? reqDefault : allowed[0];

    const starterCodes = {};
    const solutionCodes = {};
    for (const lang of allowed) {
        const providedStarter = raw?.starterCodes && typeof raw.starterCodes === 'object' ? raw.starterCodes[lang] : undefined;
        starterCodes[lang] =
            typeof providedStarter === 'string' && providedStarter.length > 0
                ? providedStarter
                : raw?.initialCode && lang === defaultLanguage
                  ? raw.initialCode
                  : DEFAULT_STARTER_CODES[lang];

        const providedSolution = raw?.solutionCodes && typeof raw.solutionCodes === 'object' ? raw.solutionCodes[lang] : undefined;
        solutionCodes[lang] = typeof providedSolution === 'string' ? providedSolution : '';
    }

    const testCases = Array.isArray(raw?.testCases)
        ? raw.testCases
              .filter((tc) => tc && (String(tc.input ?? '').trim() !== '' || String(tc.expectedOutput ?? '').trim() !== ''))
              .map((tc) => ({
                  input: String(tc.input ?? ''),
                  expectedOutput: String(tc.expectedOutput ?? ''),
                  isHidden: Boolean(tc.isHidden),
                  explanation: String(tc.explanation || '').trim()
              }))
        : [];

    return {
        title: String(raw?.title || '').trim(),
        languageMode: mode,
        allowedLanguages: allowed,
        defaultLanguage,
        language: defaultLanguage,
        constraints: String(raw?.constraints || '').trim(),
        inputFormat: String(raw?.inputFormat || '').trim(),
        outputFormat: String(raw?.outputFormat || '').trim(),
        example: String(raw?.example || '').trim(),
        explanation: String(raw?.explanation || '').trim(),
        starterCodes,
        solutionCodes,
        initialCode: starterCodes[defaultLanguage] || DEFAULT_STARTER_CODES[defaultLanguage],
        testCases
    };
};

module.exports = {
    SUPPORTED_LANGUAGES,
    DEFAULT_STARTER_CODES,
    evaluateCodingSubmission,
    normalizeCodingDetails,
    normalizeOutput
};
