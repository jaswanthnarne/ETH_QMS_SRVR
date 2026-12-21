const ExcelJS = require('exceljs');

const SUPPORTED_LANGUAGES = ['python', 'javascript'];

const cellToString = (val) => {
    if (val === null || val === undefined) return '';
    if (typeof val === 'object') {
        if (Array.isArray(val.richText)) return val.richText.map((r) => r.text || '').join('');
        if (val.text !== undefined) return String(val.text);
        if (val.result !== undefined) return String(val.result);
    }
    return String(val);
};

const normalizeModuleNumber = (raw, fallback = 1) => {
    const str = cellToString(raw).trim();
    if (!str) return fallback;
    const match = str.match(/\d+/);
    const num = match ? parseInt(match[0], 10) : parseInt(str, 10);
    return Number.isFinite(num) && num >= 1 ? num : fallback;
};

const normalizeCategoryType = (raw) => {
    const t = cellToString(raw).trim().toLowerCase().replace(/[\s-]+/g, '_');
    if (['programming', 'program', 'coding', 'code', 'prog'].includes(t)) return 'coding';
    if (['sca', 'mcq', 'single', 'single_correct', 'single_choice'].includes(t)) return 'single_correct';
    if (['mca', 'multiple', 'multiple_correct', 'multi', 'multiple_choice'].includes(t)) return 'multiple_correct';
    if (['fib', 'fill_blank', 'fill_blanks', 'fill_in_the_blank', 'blank'].includes(t)) return 'fill_blank';
    if (['numeric', 'number', 'numerical', 'num'].includes(t)) return 'numeric';
    if (['true_false', 'tf', 'boolean', 'true/false'].includes(t)) return 'true_false';
    return 'single_correct';
};

const normalizeDifficulty = (raw) => {
    const d = cellToString(raw).trim().toLowerCase();
    return ['easy', 'medium', 'hard'].includes(d) ? d : 'medium';
};

const normalizeLanguageId = (raw) => {
    const l = cellToString(raw).trim().toLowerCase();
    if (['py', 'py3', 'python', 'python3'].includes(l)) return 'python';
    if (['js', 'node', 'nodejs', 'javascript'].includes(l)) return 'javascript';
    if (['java', 'openjdk'].includes(l)) return 'java';
    if (['cpp', 'c++', 'g++'].includes(l)) return 'cpp';
    if (['c', 'gcc'].includes(l)) return 'c';
    return '';
};

/**
 * Parse inline test cases from a single Excel cell.
 * Supported formats:
 *   "5 7 => 12 || -4 10 => 6"
 *   OR newline-separated:
 *   "5 7 => 12\n-4 10 => 6"
 *   (also accepts "->" as separator and "\\n" for multi-line inputs)
 */
const parseInlineTestCases = (rawCell, isHidden = false) => {
    const str = cellToString(rawCell).trim();
    if (!str) return [];

    // Split cases by || or ;;; or newline when each line has => / ->
    const chunks = str.includes('||')
        ? str.split('||')
        : str.split(/\r?\n/).filter((line) => line.trim() !== '');

    const out = [];
    for (const chunk of chunks) {
        const trimmed = chunk.trim();
        if (!trimmed) continue;
        const sepMatch = trimmed.match(/\s*(?:=>|->)\s*/);
        if (sepMatch) {
            const idx = sepMatch.index;
            const input = trimmed.slice(0, idx).replace(/\\n/g, '\n').trim();
            const expectedOutput = trimmed.slice(idx + sepMatch[0].length).replace(/\\n/g, '\n').trim();
            if (input !== '' || expectedOutput !== '') {
                out.push({ input, expectedOutput, isHidden, explanation: '' });
            }
        }
    }
    return out;
};

const styleHeaderRow = (sheet, programmingStartCol = null) => {
    const header = sheet.getRow(1);
    header.height = 30;
    header.eachCell((cell, colNumber) => {
        const isProgCol = programmingStartCol !== null && colNumber >= programmingStartCol;
        cell.font = { bold: true, color: { argb: 'FFFFFFFF' }, size: 10.5 };
        cell.fill = {
            type: 'pattern',
            pattern: 'solid',
            fgColor: { argb: isProgCol ? 'FF47829B' : 'FF5899B5' }
        };
        cell.alignment = { vertical: 'middle', horizontal: 'left', wrapText: true };
    });
};

/* ───────────────────────── 1. Unified All-Modules Single-Sheet Template ───────────────────────── */

const buildUnifiedTemplateBuffer = async ({
    courseName = 'Selected Course',
    modulesCount = 5,
    selectedModules = null,
    includeProgramming = false
} = {}) => {
    const workbook = new ExcelJS.Workbook();
    const sheet = workbook.addWorksheet('Questions');
    const totalMods = Math.max(1, Number(modulesCount) || 5);
    const targetModules =
        Array.isArray(selectedModules) && selectedModules.length > 0
            ? [...new Set(selectedModules.map((n) => parseInt(n, 10)).filter((n) => Number.isFinite(n) && n >= 1 && n <= totalMods))].sort((a, b) => a - b)
            : Array.from({ length: totalMods }, (_, idx) => idx + 1);

    const baseColumns = [
        { header: 'Module', key: 'module', width: 13 },
        {
            header: includeProgramming
                ? 'Category (SCA / MCA / FIB / NUMERIC / TRUE_FALSE / PROGRAMMING)'
                : 'Category (SCA / MCA / FIB / NUMERIC / TRUE_FALSE)',
            key: 'category',
            width: 26
        },
        {
            header: includeProgramming ? 'Question Text / Problem Description' : 'Question Text',
            key: 'text',
            width: 46
        },
        { header: 'Option A', key: 'optA', width: 22 },
        { header: 'Option B', key: 'optB', width: 22 },
        { header: 'Option C', key: 'optC', width: 22 },
        { header: 'Option D', key: 'optD', width: 22 },
        { header: 'Correct Answer', key: 'correct', width: 22 },
        { header: 'Marks', key: 'points', width: 9 },
        { header: 'Difficulty (easy/medium/hard)', key: 'difficulty', width: 17 },
        { header: 'Topic', key: 'topic', width: 18 },
        { header: 'Explanation', key: 'explanation', width: 32 }
    ];

    const programmingColumns = includeProgramming
        ? [
              { header: 'Problem Title (Programming)', key: 'progTitle', width: 26 },
              { header: 'Input Format', key: 'inputFormat', width: 28 },
              { header: 'Output Format', key: 'outputFormat', width: 26 },
              { header: 'Constraints', key: 'constraints', width: 24 },
              { header: 'Example', key: 'example', width: 28 },
              { header: 'Public Test Cases (input => output || ...)', key: 'publicTests', width: 36 },
              { header: 'Private Test Cases (input => output || ...)', key: 'privateTests', width: 36 },
              { header: 'Languages (all or comma list)', key: 'languages', width: 24 },
              { header: 'Default Language', key: 'defaultLang', width: 16 },
              { header: 'Sample Code', key: 'sampleCode', width: 42 },
              { header: 'Correct Code (Optional)', key: 'correctCode', width: 42 }
          ]
        : [];

    const headerColor = (isProgCol) => (isProgCol ? 'FF3D7690' : 'FF5899B5');
    sheet.columns = [...baseColumns, ...programmingColumns];
    const headerRow = sheet.getRow(1);
    headerRow.height = 30;
    headerRow.eachCell((cell, colNumber) => {
        const isProgCol = includeProgramming && colNumber >= baseColumns.length + 1;
        cell.font = { bold: true, color: { argb: 'FFFFFFFF' }, size: 10.5 };
        cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: headerColor(isProgCol) } };
        cell.alignment = { vertical: 'middle', horizontal: 'left', wrapText: true };
    });

    // Pre-seed clear sample rows covering the EXACT selected module(s) in the SAME sheet
    const objTypesCycle = ['SCA', 'MCA', 'FIB', 'NUMERIC', 'TRUE_FALSE'];

    targetModules.forEach((m, idx) => {
        const modLabel = `Module ${m}`;
        const cat = objTypesCycle[idx % objTypesCycle.length];

        if (cat === 'SCA') {
            sheet.addRow({
                module: modLabel,
                category: 'SCA',
                text: `[${modLabel}] What is the time complexity of binary search on a sorted array of n elements?`,
                optA: 'O(1)',
                optB: 'O(log n)',
                optC: 'O(n)',
                optD: 'O(n log n)',
                correct: 'B',
                points: 1,
                difficulty: 'easy',
                topic: `Topic ${m}`,
                explanation: 'Binary search halves the remaining interval on every step.'
            });
        } else if (cat === 'MCA') {
            sheet.addRow({
                module: modLabel,
                category: 'MCA',
                text: `[${modLabel}] Which of the following are linear data structures?`,
                optA: 'Array',
                optB: 'Linked List',
                optC: 'Binary Tree',
                optD: 'Queue',
                correct: 'A, B, D',
                points: 2,
                difficulty: 'medium',
                topic: `Topic ${m}`,
                explanation: 'Arrays, Linked Lists, and Queues are linear; Trees are hierarchical.'
            });
        } else if (cat === 'FIB') {
            sheet.addRow({
                module: modLabel,
                category: 'FIB',
                text: `[${modLabel}] A stack follows the ________ principle.`,
                optA: '',
                optB: '',
                optC: '',
                optD: '',
                correct: 'LIFO',
                points: 1,
                difficulty: 'easy',
                topic: `Topic ${m}`,
                explanation: 'Last In, First Out (LIFO).'
            });
        } else if (cat === 'NUMERIC') {
            sheet.addRow({
                module: modLabel,
                category: 'NUMERIC',
                text: `[${modLabel}] How many edges are in a complete undirected graph with 5 vertices?`,
                optA: '',
                optB: '',
                optC: '',
                optD: '',
                correct: '10',
                points: 2,
                difficulty: 'medium',
                topic: `Topic ${m}`,
                explanation: 'n(n-1)/2 = 5 * 4 / 2 = 10.'
            });
        } else {
            sheet.addRow({
                module: modLabel,
                category: 'TRUE_FALSE',
                text: `[${modLabel}] QuickSort has an average-case time complexity of O(n log n).`,
                optA: 'True',
                optB: 'False',
                optC: '',
                optD: '',
                correct: 'True',
                points: 1,
                difficulty: 'easy',
                topic: `Topic ${m}`,
                explanation: 'Balanced partitioning gives O(n log n) average performance.'
            });
        }

        // When Add Programming is enabled, include Programming rows right in the SAME sheet!
        if (includeProgramming && (idx === 0 || idx === targetModules.length - 1)) {
            sheet.addRow({
                module: modLabel,
                category: 'PROGRAMMING',
                text: `Given two space-separated integers A and B, compute and print their sum.`,
                optA: '',
                optB: '',
                optC: '',
                optD: '',
                correct: '',
                points: 10,
                difficulty: 'easy',
                topic: `Coding ${m}`,
                explanation: 'Read A and B from stdin and output A + B.',
                progTitle: `Sum of Two Integers (${modLabel})`,
                inputFormat: 'Single line with two space-separated integers A and B.',
                outputFormat: 'Single integer equal to A + B.',
                constraints: '-10^9 <= A, B <= 10^9',
                example: 'Input: 5 7\\nOutput: 12',
                publicTests: '5 7 => 12 || -4 10 => 6',
                privateTests: '0 0 => 0 || 1000000 2500000 => 3500000',
                languages: 'python, javascript',
                defaultLang: 'python',
                sampleCode: 'import sys\n\ndef main():\n    # Read A and B and print A + B\n    pass\n\nif __name__ == "__main__":\n    main()',
                correctCode: 'import sys\na, b = map(int, sys.stdin.read().split())\nprint(a + b)'
            });
        }
    });

    // Instructions sheet
    const guide = workbook.addWorksheet('Instructions');
    guide.columns = [
        { header: 'Field / Rule', key: 'rule', width: 34 },
        { header: 'Guide', key: 'desc', width: 86 }
    ];
    styleHeaderRow(guide);
    const guideRows = [
        {
            rule: 'Course & Selected Modules',
            desc: `${courseName} — Selected module(s): ${targetModules.map((n) => `Module ${n}`).join(', ')} (out of ${totalMods} total modules).`
        },
        {
            rule: 'Module Column',
            desc: `Enter Module 1 ... Module ${totalMods} (or just 1, 2, 3...). Blank uses your selected default module.`
        },
        {
            rule: 'Category Values',
            desc: includeProgramming
                ? 'SCA (or MCQ), MCA, FIB, NUMERIC, TRUE_FALSE, or PROGRAMMING — mix all categories freely in the same sheet.'
                : 'SCA (or MCQ), MCA, FIB, NUMERIC, or TRUE_FALSE.'
        },
        {
            rule: 'Correct Answer (SCA / MCA / FIB / NUMERIC)',
            desc: 'SCA: A/B/C/D or exact option text | MCA: comma-separated letters (A, B, D) | FIB / NUMERIC: exact expected text or number.'
        }
    ];
    if (includeProgramming) {
        guideRows.push(
            {
                rule: 'Programming Rows (Same Sheet)',
                desc: 'Set Category = PROGRAMMING, write Description in "Question Text / Problem Description", leave Options A-D & Correct Answer blank, and fill the steel-blue Programming columns.'
            },
            {
                rule: 'Public & Private Test Cases Format',
                desc: 'Use "input => expected_output" separated by "||" (double pipe). Example: 5 7 => 12 || -4 10 => 6. Use \\n for multi-line inputs.'
            },
            {
                rule: 'Languages Column',
                desc: 'Write "all" for both languages OR comma-separated values from: python, javascript.'
            }
        );
    }
    guide.addRows(guideRows);

    return workbook.xlsx.writeBuffer();
};

/* ───────────────────────── 2. Unified Single-Sheet Workbook Parser ───────────────────────── */
/* Parses BOTH Objective (SCA, MCA, FIB, NUMERIC, TRUE_FALSE) AND Programming rows from ONE sheet! */

const parseUnifiedWorkbook = async (buffer, { defaultModuleNumber = 1, maxModules = 20 } = {}) => {
    const workbook = new ExcelJS.Workbook();
    await workbook.xlsx.load(buffer);

    // Backward-compat: if user uploaded a legacy 3-sheet Problems/TestCases/SampleCodes file
    if (workbook.getWorksheet('Problems') && !workbook.getWorksheet('Questions')) {
        return parseLegacyProgrammingWorkbook(workbook, { defaultModuleNumber, maxModules });
    }

    const sheet = workbook.getWorksheet('Questions') || workbook.worksheets[0];
    if (!sheet) throw new Error('Excel file has no worksheets.');

    const headerMap = {};
    sheet.getRow(1).eachCell((cell, colNumber) => {
        const key = cellToString(cell.value).trim().toLowerCase();
        if (key) headerMap[colNumber] = key;
    });

    const findCol = (patterns) => {
        for (const [colIdx, name] of Object.entries(headerMap)) {
            if (patterns.some((p) => name.includes(p))) return Number(colIdx);
        }
        return null;
    };

    const cols = {
        module: findCol(['module']),
        category: findCol(['category', 'type']),
        text: findCol(['question text', 'description', 'question']),
        optA: findCol(['option a', 'opt a', 'choice a']),
        optB: findCol(['option b', 'opt b', 'choice b']),
        optC: findCol(['option c', 'opt c', 'choice c']),
        optD: findCol(['option d', 'opt d', 'choice d']),
        correct: findCol(['correct answer']),
        points: findCol(['mark', 'point']),
        difficulty: findCol(['diff']),
        topic: findCol(['topic']),
        explanation: findCol(['explanation', 'explain']),
        // Same-sheet Programming columns
        progTitle: findCol(['problem title', 'title']),
        inputFormat: findCol(['input format']),
        outputFormat: findCol(['output format']),
        constraints: findCol(['constraint']),
        example: findCol(['example']),
        publicTests: findCol(['public test']),
        privateTests: findCol(['private test', 'hidden test']),
        languages: findCol(['languages', 'allowed lang']),
        defaultLang: findCol(['default lang']),
        sampleCode: findCol(['sample code', 'starter code']),
        correctCode: findCol(['correct code', 'solution code'])
    };

    if (!cols.text && !cols.progTitle) {
        throw new Error('Could not find a "Question Text" column in the uploaded Excel sheet.');
    }

    const parsed = [];
    const errors = [];

    sheet.eachRow((row, rowNumber) => {
        if (rowNumber === 1) return;
        const text = cols.text ? cellToString(row.getCell(cols.text).value).trim() : '';
        const progTitle = cols.progTitle ? cellToString(row.getCell(cols.progTitle).value).trim() : '';
        if (!text && !progTitle) return;

        const modNum = Math.min(
            maxModules,
            normalizeModuleNumber(cols.module ? row.getCell(cols.module).value : '', defaultModuleNumber)
        );
        const type = normalizeCategoryType(cols.category ? row.getCell(cols.category).value : 'SCA');
        const difficulty = normalizeDifficulty(cols.difficulty ? row.getCell(cols.difficulty).value : 'medium');
        const topic = cols.topic ? cellToString(row.getCell(cols.topic).value).trim() : '';
        const explanation = cols.explanation ? cellToString(row.getCell(cols.explanation).value).trim() : '';

        if (type === 'coding') {
            const points = Math.max(1, Number(cellToString(cols.points ? row.getCell(cols.points).value : '10')) || 10);
            const rawLangs = cols.languages ? cellToString(row.getCell(cols.languages).value).trim().toLowerCase() : 'all';
            let languageMode = 'all';
            let allowedLanguages = [...SUPPORTED_LANGUAGES];
            if (rawLangs && rawLangs !== 'all') {
                const picked = [...new Set(rawLangs.split(/[,;|]/).map(normalizeLanguageId).filter(Boolean))];
                if (picked.length > 0 && picked.length < SUPPORTED_LANGUAGES.length) {
                    languageMode = 'specific';
                    allowedLanguages = picked;
                }
            }
            const rawDef = cols.defaultLang ? normalizeLanguageId(row.getCell(cols.defaultLang).value) : '';
            const defaultLanguage = allowedLanguages.includes(rawDef) ? rawDef : allowedLanguages[0];

            const publicTCs = cols.publicTests ? parseInlineTestCases(row.getCell(cols.publicTests).value, false) : [];
            const privateTCs = cols.privateTests ? parseInlineTestCases(row.getCell(cols.privateTests).value, true) : [];
            const testCases = [...publicTCs, ...privateTCs];

            const sampleCode = cols.sampleCode ? cellToString(row.getCell(cols.sampleCode).value) : '';
            const correctCode = cols.correctCode ? cellToString(row.getCell(cols.correctCode).value) : '';
            const starterCodes = sampleCode.trim() ? { [defaultLanguage]: sampleCode } : {};
            const solutionCodes = correctCode.trim() ? { [defaultLanguage]: correctCode } : {};

            parsed.push({
                moduleNumber: modNum,
                moduleName: `Module ${modNum}`,
                type: 'coding',
                text: text || progTitle,
                explanation,
                points,
                difficulty,
                topic,
                options: { choices: [] },
                codingDetails: {
                    title: progTitle || `Programming Problem (Row ${rowNumber})`,
                    languageMode,
                    allowedLanguages,
                    defaultLanguage,
                    inputFormat: cols.inputFormat ? cellToString(row.getCell(cols.inputFormat).value).trim() : '',
                    outputFormat: cols.outputFormat ? cellToString(row.getCell(cols.outputFormat).value).trim() : '',
                    constraints: cols.constraints ? cellToString(row.getCell(cols.constraints).value).trim() : '',
                    example: cols.example ? cellToString(row.getCell(cols.example).value).replace(/\\n/g, '\n').trim() : '',
                    explanation,
                    starterCodes,
                    solutionCodes,
                    testCases
                }
            });
            return;
        }

        // Objective row (SCA / MCA / FIB / NUMERIC / TRUE_FALSE)
        const points = Math.max(1, Number(cellToString(cols.points ? row.getCell(cols.points).value : '1')) || 1);
        const rawCorrect = cols.correct ? cellToString(row.getCell(cols.correct).value).trim() : '';
        const optList = [cols.optA, cols.optB, cols.optC, cols.optD]
            .map((c) => (c ? cellToString(row.getCell(c).value).trim() : ''))
            .filter(Boolean);

        let choices = [];
        let correctAnswerText = null;

        if (type === 'true_false') {
            const norm = rawCorrect.toLowerCase();
            const isTrue = ['true', 't', 'a', '1', 'yes'].includes(norm);
            const isFalse = ['false', 'f', 'b', '0', 'no'].includes(norm);
            choices = [
                { id: 'opt_0', text: 'True', isCorrect: isTrue },
                { id: 'opt_1', text: 'False', isCorrect: isFalse }
            ];
            if (!isTrue && !isFalse) {
                errors.push(`Row ${rowNumber}: Invalid True/False answer "${rawCorrect}".`);
                return;
            }
        } else if (type === 'single_correct') {
            if (optList.length < 2) {
                errors.push(`Row ${rowNumber}: SCA/MCQ requires at least 2 options.`);
                return;
            }
            const letterIndex = { a: 0, b: 1, c: 2, d: 3 }[rawCorrect.toLowerCase()];
            choices = optList.map((opt, i) => ({
                id: `opt_${i}`,
                text: opt,
                isCorrect:
                    letterIndex !== undefined
                        ? i === letterIndex
                        : opt.toLowerCase() === rawCorrect.toLowerCase()
            }));
            if (!choices.some((c) => c.isCorrect)) {
                errors.push(`Row ${rowNumber}: Could not match correct answer "${rawCorrect}" to Options A-D.`);
                return;
            }
        } else if (type === 'multiple_correct') {
            if (optList.length < 2) {
                errors.push(`Row ${rowNumber}: MCA requires at least 2 options.`);
                return;
            }
            const tokens = rawCorrect
                .split(rawCorrect.includes('|') ? '|' : ',')
                .map((s) => s.trim().toLowerCase())
                .filter(Boolean);
            const letterIndices = new Set(
                tokens.map((t) => ({ a: 0, b: 1, c: 2, d: 3 }[t])).filter((v) => v !== undefined)
            );
            choices = optList.map((opt, i) => ({
                id: `opt_${i}`,
                text: opt,
                isCorrect: letterIndices.has(i) || tokens.includes(opt.toLowerCase())
            }));
            if (!choices.some((c) => c.isCorrect)) {
                errors.push(`Row ${rowNumber}: Could not match MCA correct answers "${rawCorrect}".`);
                return;
            }
        } else if (type === 'fill_blank' || type === 'numeric') {
            if (!rawCorrect) {
                errors.push(`Row ${rowNumber}: ${type.toUpperCase()} requires a Correct Answer.`);
                return;
            }
            correctAnswerText = rawCorrect;
        }

        parsed.push({
            moduleNumber: modNum,
            moduleName: `Module ${modNum}`,
            type,
            text,
            explanation,
            points,
            difficulty,
            topic,
            correctAnswerText,
            options: { choices }
        });
    });

    return { parsed, errors };
};

// Backward-compatible parser for legacy 3-sheet Programming workbooks
const parseLegacyProgrammingWorkbook = async (workbook, { defaultModuleNumber = 1, maxModules = 20 } = {}) => {
    const problemsSheet = workbook.getWorksheet('Problems');
    const tcSheet = workbook.getWorksheet('TestCases');
    const codeSheet = workbook.getWorksheet('SampleCodes') || workbook.getWorksheet('CodeTemplates');

    const mapHeaders = (sheet) => {
        const map = {};
        if (!sheet) return map;
        sheet.getRow(1).eachCell((cell, col) => {
            const key = cellToString(cell.value).trim().toLowerCase();
            if (key) map[col] = key;
        });
        return map;
    };
    const colOf = (map, patterns) => {
        for (const [col, name] of Object.entries(map)) {
            if (patterns.some((p) => name.includes(p))) return Number(col);
        }
        return null;
    };

    const tcByKey = new Map();
    if (tcSheet) {
        const tm = mapHeaders(tcSheet);
        const cKey = colOf(tm, ['problemkey', 'key', 'problem']);
        const cVis = colOf(tm, ['visib', 'type', 'hidden']);
        const cIn = colOf(tm, ['input']);
        const cOut = colOf(tm, ['expected', 'output']);
        const cExp = colOf(tm, ['explain']);
        tcSheet.eachRow((row, r) => {
            if (r === 1 || !cKey) return;
            const key = cellToString(row.getCell(cKey).value).trim().toUpperCase();
            if (!key) return;
            const visStr = cVis ? cellToString(row.getCell(cVis).value).trim().toLowerCase() : 'public';
            const isHidden = visStr.includes('priv') || visStr.includes('hid') || visStr === 'true';
            const input = cIn ? cellToString(row.getCell(cIn).value) : '';
            const expectedOutput = cOut ? cellToString(row.getCell(cOut).value) : '';
            const explanation = cExp ? cellToString(row.getCell(cExp).value).trim() : '';
            if (!input && !expectedOutput) return;
            if (!tcByKey.has(key)) tcByKey.set(key, []);
            tcByKey.get(key).push({ input, expectedOutput, isHidden, explanation });
        });
    }

    const codesByKey = new Map();
    if (codeSheet) {
        const cm = mapHeaders(codeSheet);
        const cKey = colOf(cm, ['problemkey', 'key', 'problem']);
        const cLang = colOf(cm, ['lang']);
        const cSample = colOf(cm, ['sample', 'starter']);
        const cSol = colOf(cm, ['correct', 'solution']);
        codeSheet.eachRow((row, r) => {
            if (r === 1 || !cKey || !cLang) return;
            const key = cellToString(row.getCell(cKey).value).trim().toUpperCase();
            const lang = normalizeLanguageId(row.getCell(cLang).value);
            if (!key || !lang) return;
            if (!codesByKey.has(key)) codesByKey.set(key, { starterCodes: {}, solutionCodes: {} });
            const entry = codesByKey.get(key);
            if (cSample) {
                const sCode = cellToString(row.getCell(cSample).value);
                if (sCode.trim()) entry.starterCodes[lang] = sCode;
            }
            if (cSol) {
                const solCode = cellToString(row.getCell(cSol).value);
                if (solCode.trim()) entry.solutionCodes[lang] = solCode;
            }
        });
    }

    const pm = mapHeaders(problemsSheet);
    const cols = {
        key: colOf(pm, ['problemkey', 'key']),
        module: colOf(pm, ['module']),
        title: colOf(pm, ['title']),
        description: colOf(pm, ['description', 'desc', 'problem']),
        inputFormat: colOf(pm, ['input format', 'input']),
        outputFormat: colOf(pm, ['output format', 'output']),
        constraints: colOf(pm, ['constraint']),
        example: colOf(pm, ['example']),
        explanation: colOf(pm, ['explain']),
        points: colOf(pm, ['mark', 'point']),
        difficulty: colOf(pm, ['diff']),
        languages: colOf(pm, ['languages', 'allowed']),
        defaultLang: colOf(pm, ['default']),
        topic: colOf(pm, ['topic'])
    };

    const parsed = [];
    problemsSheet.eachRow((row, rowNumber) => {
        if (rowNumber === 1) return;
        const title = cols.title ? cellToString(row.getCell(cols.title).value).trim() : '';
        const description = cols.description ? cellToString(row.getCell(cols.description).value).trim() : '';
        if (!title && !description) return;
        const key = cols.key ? cellToString(row.getCell(cols.key).value).trim().toUpperCase() : `P${rowNumber - 1}`;
        const modNum = Math.min(
            maxModules,
            normalizeModuleNumber(cols.module ? row.getCell(cols.module).value : '', defaultModuleNumber)
        );
        const points = Math.max(1, Number(cellToString(cols.points ? row.getCell(cols.points).value : '10')) || 10);
        const difficulty = normalizeDifficulty(cols.difficulty ? row.getCell(cols.difficulty).value : 'medium');
        const topic = cols.topic ? cellToString(row.getCell(cols.topic).value).trim() : '';
        const rawLangs = cols.languages ? cellToString(row.getCell(cols.languages).value).trim().toLowerCase() : 'all';
        let languageMode = 'all';
        let allowedLanguages = [...SUPPORTED_LANGUAGES];
        if (rawLangs && rawLangs !== 'all') {
            const picked = [...new Set(rawLangs.split(/[,;|]/).map(normalizeLanguageId).filter(Boolean))];
            if (picked.length > 0 && picked.length < SUPPORTED_LANGUAGES.length) {
                languageMode = 'specific';
                allowedLanguages = picked;
            }
        }
        const rawDef = cols.defaultLang ? normalizeLanguageId(row.getCell(cols.defaultLang).value) : '';
        const defaultLanguage = allowedLanguages.includes(rawDef) ? rawDef : allowedLanguages[0];
        const codeEntry = codesByKey.get(key) || { starterCodes: {}, solutionCodes: {} };

        parsed.push({
            moduleNumber: modNum,
            moduleName: `Module ${modNum}`,
            type: 'coding',
            text: description || title,
            explanation: cols.explanation ? cellToString(row.getCell(cols.explanation).value).trim() : '',
            points,
            difficulty,
            topic,
            options: { choices: [] },
            codingDetails: {
                title: title || `Programming Problem ${rowNumber - 1}`,
                languageMode,
                allowedLanguages,
                defaultLanguage,
                inputFormat: cols.inputFormat ? cellToString(row.getCell(cols.inputFormat).value).trim() : '',
                outputFormat: cols.outputFormat ? cellToString(row.getCell(cols.outputFormat).value).trim() : '',
                constraints: cols.constraints ? cellToString(row.getCell(cols.constraints).value).trim() : '',
                example: cols.example ? cellToString(row.getCell(cols.example).value).trim() : '',
                explanation: cols.explanation ? cellToString(row.getCell(cols.explanation).value).trim() : '',
                starterCodes: codeEntry.starterCodes,
                solutionCodes: codeEntry.solutionCodes,
                testCases: tcByKey.get(key) || []
            }
        });
    });

    return { parsed, errors: [] };
};

module.exports = {
    SUPPORTED_LANGUAGES,
    buildUnifiedTemplateBuffer,
    parseUnifiedWorkbook,
    // Keep backward-compatible aliases pointing to the unified builder/parser
    buildObjectiveTemplateBuffer: (courseName, modulesCount) =>
        buildUnifiedTemplateBuffer({ courseName, modulesCount, includeProgramming: false }),
    buildProgrammingTemplateBuffer: (courseName, modulesCount) =>
        buildUnifiedTemplateBuffer({ courseName, modulesCount, includeProgramming: true }),
    parseObjectiveWorkbook: parseUnifiedWorkbook,
    parseProgrammingWorkbook: parseUnifiedWorkbook
};
