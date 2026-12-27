// Isolated server-side PostgreSQL (PGlite) query evaluator for trusted grading
// Never connects to MongoDB, production DBs, or filesystem. Runs in pure ephemeral memory.

const { getDatasetById } = require('../data/sqlLabDatasets');

let PGliteCtorPromise = null;
const loadPGlite = async () => {
    if (!PGliteCtorPromise) {
        PGliteCtorPromise = import('@electric-sql/pglite').then((m) => m.PGlite);
    }
    return PGliteCtorPromise;
};

const FORBIDDEN_PATTERNS = [
    /\bCOPY\s+.*\b(FROM|TO)\s+PROGRAM\b/i,
    /\bpg_read_file\b/i,
    /\bpg_write_file\b/i,
    /\bpg_ls_dir\b/i,
    /\blo_import\b/i,
    /\blo_export\b/i,
    /\bCREATE\s+EXTENSION\b/i,
    /\bALTER\s+SYSTEM\b/i
];

const validateSafeStudentSql = (sql = '') => {
    const cleaned = String(sql || '').trim();
    if (!cleaned) return { ok: false, error: 'SQL query cannot be empty.' };
    if (cleaned.length > 15000) return { ok: false, error: 'SQL query exceeds maximum allowed length (15,000 chars).' };
    for (const pattern of FORBIDDEN_PATTERNS) {
        if (pattern.test(cleaned)) {
            return { ok: false, error: 'Disallowed administrative or file-access SQL command detected.' };
        }
    }
    return { ok: true, sql: cleaned };
};

const normalizeCell = (val) => {
    if (val === null || val === undefined) return '__NULL__';
    if (val instanceof Date) return val.toISOString().slice(0, 10);
    if (typeof val === 'boolean') return val ? 'true' : 'false';
    if (typeof val === 'number') {
        return Number.isInteger(val) ? String(val) : String(Number(val.toFixed(4)));
    }
    const str = String(val).trim();
    // Normalize numeric strings like "128000.00" vs "128000"
    if (/^-?\d+(\.\d+)?$/.test(str)) {
        const num = Number(str);
        if (Number.isFinite(num)) {
            return Number.isInteger(num) ? String(num) : String(Number(num.toFixed(4)));
        }
    }
    // Normalize ISO date strings
    if (/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}/.test(str)) {
        return str.slice(0, 10);
    }
    return str;
};

const extractRowsAndCols = (result) => {
    const fields = Array.isArray(result?.fields) ? result.fields : [];
    const cols = fields.map((f) => String(f.name || '').toLowerCase());
    const rawRows = Array.isArray(result?.rows) ? result.rows : [];
    const matrix = rawRows.map((rowObj) =>
        fields.map((f) => normalizeCell(rowObj[f.name]))
    );
    return { cols, matrix, rowCount: matrix.length };
};

const compareResultSets = (actual, expected, { checkColumnNames = true, orderMatters = false } = {}) => {
    if (actual.cols.length !== expected.cols.length) {
        return {
            passed: false,
            message: `Column count mismatch: expected ${expected.cols.length} column(s) [${expected.cols.join(', ')}], got ${actual.cols.length} [${actual.cols.join(', ')}].`
        };
    }

    if (checkColumnNames) {
        const mismatchIdx = expected.cols.findIndex((c, idx) => c !== actual.cols[idx]);
        if (mismatchIdx !== -1) {
            return {
                passed: false,
                message: `Column name mismatch at position ${mismatchIdx + 1}: expected "${expected.cols[mismatchIdx]}", got "${actual.cols[mismatchIdx]}".`
            };
        }
    }

    if (actual.rowCount !== expected.rowCount) {
        return {
            passed: false,
            message: `Row count mismatch: expected ${expected.rowCount} row(s), got ${actual.rowCount} row(s).`
        };
    }

    const encodeRow = (row) => JSON.stringify(row);
    const actualEncoded = actual.matrix.map(encodeRow);
    const expectedEncoded = expected.matrix.map(encodeRow);

    if (orderMatters) {
        for (let i = 0; i < expectedEncoded.length; i++) {
            if (actualEncoded[i] !== expectedEncoded[i]) {
                return {
                    passed: false,
                    message: `Row order or value mismatch at row ${i + 1}. Ensure your ORDER BY and filtering match the specification.`
                };
            }
        }
        return { passed: true, message: `All ${actual.rowCount} row(s) and column ordering matched exactly.` };
    }

    // Multiset comparison (preserves duplicate counts, ignores row order)
    const countMap = new Map();
    for (const r of expectedEncoded) countMap.set(r, (countMap.get(r) || 0) + 1);
    for (const r of actualEncoded) {
        const c = countMap.get(r) || 0;
        if (c === 0) {
            return {
                passed: false,
                message: `Result values or duplicate counts do not match expected output (row count ${actual.rowCount} matched, but row values differ).`
            };
        }
        countMap.set(r, c - 1);
    }

    return { passed: true, message: `All ${actual.rowCount} row(s) matched expected output.` };
};

const runWithTimeout = async (promise, timeoutMs = 4500) => {
    let timer;
    try {
        return await Promise.race([
            promise,
            new Promise((_, reject) => {
                timer = setTimeout(() => reject(new Error(`Query timed out after ${timeoutMs}ms`)), timeoutMs);
            })
        ]);
    } finally {
        clearTimeout(timer);
    }
};

const execQueryInFreshDb = async (PGlite, seedSql, setupSql, targetSql, timeoutMs = 4500) => {
    const db = new PGlite(); // Pure ephemeral in-memory PostgreSQL WASM instance
    try {
        await db.exec(seedSql);
        if (setupSql && setupSql.trim()) {
            await db.exec(setupSql);
        }
        const results = await runWithTimeout(db.exec(targetSql), timeoutMs);
        // Pick the last result set that returned rows/fields
        const finalRes = [...results].reverse().find((r) => Array.isArray(r.fields) && r.fields.length > 0) || results[results.length - 1] || { fields: [], rows: [] };
        return finalRes;
    } finally {
        try {
            await db.close();
        } catch {
            // ignore close cleanup errors
        }
    }
};

/**
 * Evaluates a student's SQL query deterministically on the server against one or more test cases.
 */
const evaluateSqlSubmission = async ({
    databaseId = 'company',
    studentSql = '',
    solutionSql = '',
    testCases = [],
    checkColumnNames = true,
    orderMatters = false,
    maxMarks = 10
}) => {
    const startedAt = Date.now();
    const safety = validateSafeStudentSql(studentSql);
    if (!safety.ok) {
        return {
            passed: false,
            score: 0,
            maxMarks,
            passedCases: 0,
            totalCases: Math.max(1, testCases.length || 1),
            executionTimeMs: Date.now() - startedAt,
            feedback: safety.error,
            testResults: [
                {
                    name: 'Validation Check',
                    passed: false,
                    isHidden: false,
                    message: safety.error,
                    actualRowCount: 0,
                    expectedRowCount: 0
                }
            ]
        };
    }

    const dataset = getDatasetById(databaseId);
    const PGlite = await loadPGlite();

    const effectiveCases =
        Array.isArray(testCases) && testCases.length > 0
            ? testCases
            : [
                  {
                      name: 'Primary Dataset Verification',
                      setupSql: '',
                      expectedQuery: solutionSql,
                      checkColumnNames,
                      orderMatters,
                      isHidden: false,
                      weight: 1
                  }
              ];

    const results = [];
    let passedWeight = 0;
    let totalWeight = 0;

    for (const tc of effectiveCases) {
        const w = Math.max(1, Number(tc.weight) || 1);
        totalWeight += w;

        try {
            const refQuery = tc.expectedQuery || solutionSql;
            let expectedExtracted;

            if (Array.isArray(tc.expectedRows) && tc.expectedRows.length >= 0 && Array.isArray(tc.expectedColumns) && tc.expectedColumns.length > 0 && !refQuery) {
                expectedExtracted = {
                    cols: tc.expectedColumns.map((c) => String(c).toLowerCase()),
                    matrix: tc.expectedRows.map((row) => row.map(normalizeCell)),
                    rowCount: tc.expectedRows.length
                };
            } else {
                const expectedRaw = await execQueryInFreshDb(PGlite, dataset.seedSql, tc.setupSql, refQuery, 4500);
                expectedExtracted = extractRowsAndCols(expectedRaw);
            }

            const actualRaw = await execQueryInFreshDb(PGlite, dataset.seedSql, tc.setupSql, safety.sql, 4500);
            const actualExtracted = extractRowsAndCols(actualRaw);

            const cmp = compareResultSets(actualExtracted, expectedExtracted, {
                checkColumnNames: tc.checkColumnNames !== undefined ? tc.checkColumnNames : checkColumnNames,
                orderMatters: tc.orderMatters !== undefined ? tc.orderMatters : orderMatters
            });

            if (cmp.passed) passedWeight += w;
            results.push({
                name: tc.name || 'Test Case',
                passed: cmp.passed,
                isHidden: Boolean(tc.isHidden),
                message: tc.isHidden && !cmp.passed ? 'Hidden test case failed: check edge cases, NULLs, or aggregation logic.' : cmp.message,
                actualRowCount: actualExtracted.rowCount,
                expectedRowCount: tc.isHidden ? undefined : expectedExtracted.rowCount
            });
        } catch (err) {
            results.push({
                name: tc.name || 'Test Case',
                passed: false,
                isHidden: Boolean(tc.isHidden),
                message: `SQL Execution Error: ${err.message}`,
                actualRowCount: 0,
                expectedRowCount: 0
            });
        }
    }

    const passedCases = results.filter((r) => r.passed).length;
    const totalCases = results.length;
    const allPassed = passedCases === totalCases && totalCases > 0;
    const score = totalWeight > 0 ? Number(((passedWeight / totalWeight) * maxMarks).toFixed(2)) : 0;

    return {
        passed: allPassed,
        score: allPassed ? maxMarks : score,
        maxMarks,
        passedCases,
        totalCases,
        executionTimeMs: Date.now() - startedAt,
        feedback: allPassed
            ? `Passed all ${totalCases}/${totalCases} server-verified PostgreSQL test case(s).`
            : results.find((r) => !r.passed)?.message || 'Some test cases did not pass.',
        testResults: results
    };
};

module.exports = {
    evaluateSqlSubmission,
    validateSafeStudentSql
};
