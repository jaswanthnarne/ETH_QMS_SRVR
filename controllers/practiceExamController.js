const jwt = require('jsonwebtoken');
const mongoose = require('mongoose');
const ExcelJS = require('exceljs');
const { Readable } = require('stream');
const PracticeCategory = require('../models/PracticeCategory');
const PracticeExam = require('../models/PracticeExam');
const PracticeAttempt = require('../models/PracticeAttempt');
const PracticePaperSession = require('../models/PracticePaperSession');
const QuestionBank = require('../models/QuestionBank');
const User = require('../models/User');
const Student = require('../models/Student');
const College = require('../models/College');
const Batch = require('../models/Batch');
const { evaluateCodingSubmission, normalizeCodingDetails } = require('../utils/codeExecutor');
const { STARTER_PRACTICE_CATEGORIES } = require('../data/practiceExamsSeedData');

const QB_CATEGORY_TYPES = {
    sca: ['single_correct', 'mcq'],
    mca: ['multiple_correct', 'multiple'],
    fib: ['fill_blank', 'fill_blanks'],
    numeric: ['numeric'],
    true_false: ['true_false'],
    coding: ['coding']
};

const toObjId = (val) => {
    if (!val) return null;
    try {
        return new mongoose.Types.ObjectId(String(val));
    } catch {
        return null;
    }
};

const mapBankDocToPracticeQuestion = (bq, { mcqMarks = 1, codingMarks = 10 } = {}) => {
    const isCoding = bq.type === 'coding';
    const qId = new mongoose.Types.ObjectId();
    const diff = String(bq.difficulty || 'medium').toLowerCase();
    const normDiff = diff === 'easy' ? 'Easy' : diff === 'hard' ? 'Hard' : 'Medium';

    if (isCoding) {
        const normCoding = normalizeCodingDetails(bq.codingDetails || {});
        return {
            _id: qId,
            type: 'coding',
            text: bq.text || normCoding.title || '',
            points: Math.max(1, Number(codingMarks) || 10),
            options: [],
            correctAnswerText: '',
            explanation: bq.explanation || normCoding.explanation || '',
            topicTag: bq.topic || bq.moduleName || '',
            difficulty: normDiff,
            codingDetails: normCoding,
            sourceBankId: bq._id,
            sourceCourseId: bq.courseId || null,
            sourceModuleNumber: bq.moduleNumber || 1,
            sourceModuleName: bq.moduleName || `Module ${bq.moduleNumber || 1}`
        };
    }

    const normType =
        bq.type === 'mcq'
            ? 'single_correct'
            : bq.type === 'multiple'
                ? 'multiple_correct'
                : bq.type === 'fill_blanks'
                    ? 'fill_blank'
                    : bq.type || 'single_correct';

    const rawChoices = bq.options?.choices || [];
    let options = [];
    if (normType === 'true_false') {
        const trueIsCorrect =
            rawChoices.find((c) => String(c.text).toLowerCase() === 'true')?.isCorrect ??
            String(bq.correctAnswerText || '').toLowerCase() !== 'false';
        options = [
            { id: 'A', text: 'True', isCorrect: Boolean(trueIsCorrect) },
            { id: 'B', text: 'False', isCorrect: !trueIsCorrect }
        ];
    } else if (normType === 'single_correct' || normType === 'multiple_correct') {
        options = rawChoices.map((c, idx) => ({
            id: String.fromCharCode(65 + idx),
            text: String(c.text || ''),
            isCorrect: Boolean(c.isCorrect)
        }));
    }

    return {
        _id: qId,
        type: normType,
        text: bq.text || '',
        points: Math.max(0.25, Number(mcqMarks) || 1),
        options,
        correctAnswerText:
            normType === 'fill_blank' || normType === 'numeric'
                ? String(bq.correctAnswerText || '')
                : '',
        explanation: bq.explanation || '',
        topicTag: bq.topic || bq.moduleName || '',
        difficulty: normDiff,
        sourceBankId: bq._id,
        sourceCourseId: bq.courseId || null,
        sourceModuleNumber: bq.moduleNumber || 1,
        sourceModuleName: bq.moduleName || `Module ${bq.moduleNumber || 1}`
    };
};

const normalizePracticeSettings = (raw = {}) => ({
    shuffleQuestions: Boolean(raw.shuffleQuestions),
    shuffleOptions: Boolean(raw.shuffleOptions),
    showExplanations: raw.showExplanations !== false,
    showResultImmediately: raw.showResultImmediately !== false,
    enableNegativeMarking: Boolean(raw.enableNegativeMarking),
    negativeMarkValue: Number(raw.negativeMarkValue || 0.25),
    allowCopyPaste: Boolean(raw.allowCopyPaste),
    blockTabSwitch: raw.blockTabSwitch !== false,
    maxTabSwitches:
        raw.maxTabSwitches !== undefined && raw.maxTabSwitches !== null
            ? Math.max(0, Number(raw.maxTabSwitches))
            : 3,
    blockDevTools: raw.blockDevTools !== false,
    blockScreenshots: raw.blockScreenshots !== false,
    blockExtensions: raw.blockExtensions !== false,
    requireFullscreen: raw.requireFullscreen !== false,
    requireWebcam: Boolean(raw.requireWebcam),
    requireMic: Boolean(raw.requireMic),
    requireScreenshare: Boolean(raw.requireScreenshare)
});

const PRACTICE_ADMIN_ROLES = ['super_admin', 'ops_admin', 'ast_ops_admin', 'college_admin'];

/* ─────────────────── Auth Middlewares ─────────────────── */
const protectPracticeActor = async (req, res, next) => {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
        return res.status(401).json({ success: false, error: 'Not authorized, no token' });
    }

    try {
        const token = authHeader.split(' ')[1];
        const decoded = jwt.verify(token, process.env.JWT_SECRET);

        const user = await User.findById(decoded.id).select('-password').lean();
        if (user) {
            if (user.activeSessionId && decoded.sessionId !== user.activeSessionId) {
                return res.status(401).json({
                    success: false,
                    code: 'SESSION_REPLACED',
                    error: 'Account logged in on another device.'
                });
            }
            req.actorType = 'staff';
            req.user = user;
            req.canManagePractice =
                PRACTICE_ADMIN_ROLES.includes(user.role) ||
                (user.role === 'trainer' && Boolean(user.canManageExams));
            return next();
        }

        const student = await Student.findById(decoded.id).select('-password').lean();
        if (student) {
            if (student.activeSessionId && decoded.sessionId !== student.activeSessionId) {
                return res.status(401).json({
                    success: false,
                    code: 'SESSION_REPLACED',
                    error: 'Account logged in on another device.'
                });
            }
            req.actorType = 'student';
            req.student = student;
            req.canManagePractice = false;
            return next();
        }

        return res.status(401).json({ success: false, error: 'Account not found' });
    } catch (err) {
        return res.status(401).json({ success: false, error: 'Not authorized, token failed' });
    }
};

const requirePracticeAdmin = (req, res, next) => {
    if (!req.canManagePractice) {
        return res.status(403).json({
            success: false,
            error: 'Only Admins or Trainers with Exam Management permission can manage Practice Exams.'
        });
    }
    return next();
};

/* ─────────────────── Helpers ─────────────────── */
const slugify = (text = '') =>
    String(text)
        .toLowerCase()
        .trim()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-+|-+$/g, '') || `category-${Date.now()}`;

const idStr = (val) => (val && val._id ? String(val._id) : val ? String(val) : '');

const isEntityAllowedForStudent = (entity, student, fallbackParent = null) => {
    if (!entity || entity.isHidden) return false;

    let scope = entity.targetScope || 'global';
    let colleges = entity.targetColleges || [];
    let batches = entity.targetBatches || [];

    if (scope === 'inherit' && fallbackParent) {
        scope = fallbackParent.targetScope || 'global';
        colleges = fallbackParent.targetColleges || [];
        batches = fallbackParent.targetBatches || [];
    }

    if (scope === 'global' || scope === 'inherit') return true;

    const studentCollege = idStr(student?.collegeId);
    const studentBatch = idStr(student?.batchId);

    if (scope === 'college') {
        if (!colleges || colleges.length === 0) return true;
        return colleges.some((c) => idStr(c) === studentCollege);
    }

    if (scope === 'batches') {
        if (batches && batches.length > 0) {
            return batches.some((b) => idStr(b) === studentBatch);
        }
        if (colleges && colleges.length > 0) {
            return colleges.some((c) => idStr(c) === studentCollege);
        }
        return false;
    }

    return true;
};

/* ─────────────────── Trainer Strict Batch-Only Scope Helper ─────────────────── */
const getTrainerBatchScope = async (user) => {
    const batches = await Batch.find({ trainerId: user._id })
        .select('_id batchName collegeId department program status')
        .populate('collegeId', 'name code')
        .sort({ batchName: 1 })
        .lean();

    const batchObjectIds = batches.map((b) => b._id);
    const batchIdSet = new Set(batches.map((b) => String(b._id)));

    const collegeIdSet = new Set();
    batches.forEach((b) => {
        const cid = idStr(b.collegeId);
        if (cid) collegeIdSet.add(cid);
    });
    if (collegeIdSet.size === 0) {
        if (user.collegeId) collegeIdSet.add(String(user.collegeId));
        (user.assignedColleges || []).forEach((c) => c && collegeIdSet.add(idStr(c)));
    }

    const students =
        batchObjectIds.length > 0
            ? await Student.find({ batchId: { $in: batchObjectIds } }).select('_id').lean()
            : [];
    const studentObjectIds = students.map((s) => s._id);
    const studentIdSet = new Set(studentObjectIds.map((id) => String(id)));

    return {
        batches,
        batchObjectIds,
        batchIdSet,
        collegeIds: [...collegeIdSet],
        studentObjectIds,
        studentIdSet
    };
};

const isEntityVisibleToTrainerBatches = (entity, trainerScope, trainerUser, canManage, fallbackParent = null) => {
    if (!entity) return false;
    if (entity.createdBy && String(entity.createdBy) === String(trainerUser._id)) {
        return true;
    }
    if (!canManage && entity.isHidden) return false;

    let scope = entity.targetScope || 'global';
    let colleges = entity.targetColleges || [];
    let batches = entity.targetBatches || [];

    if (scope === 'inherit' && fallbackParent) {
        scope = fallbackParent.targetScope || 'global';
        colleges = fallbackParent.targetColleges || [];
        batches = fallbackParent.targetBatches || [];
    }

    if (scope === 'global' || scope === 'inherit') return true;

    if (scope === 'college') {
        if (!colleges || colleges.length === 0) return true;
        return colleges.some((c) => trainerScope.collegeIds.includes(idStr(c)));
    }

    if (scope === 'batches') {
        if (batches && batches.length > 0) {
            return batches.some((b) => trainerScope.batchIdSet.has(idStr(b)));
        }
        if (colleges && colleges.length > 0) {
            return colleges.some((c) => trainerScope.collegeIds.includes(idStr(c)));
        }
        return false;
    }

    return true;
};

/* ─────────────────── Idempotent 50-Question Starter Curriculum Seeder ─────────────────── */
let seedCompleted = false;
let seedPromise = null;
const ensureStarterPracticeData = async () => {
    if (seedCompleted) return;
    if (seedPromise) return seedPromise;
    seedPromise = (async () => {
        try {
            for (const starterCat of STARTER_PRACTICE_CATEGORIES) {
                let cat = await PracticeCategory.findOne({
                    $or: [
                        { slug: starterCat.slug },
                        { name: new RegExp(`^${starterCat.name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`, 'i') }
                    ]
                });

                if (!cat) {
                    cat = await PracticeCategory.create({
                        name: starterCat.name,
                        slug: starterCat.slug,
                        description: starterCat.description,
                        iconName: starterCat.iconName,
                        targetScope: starterCat.targetScope || 'global',
                        displayOrder: starterCat.displayOrder || 0
                    });
                }

                // Clean up legacy 2-question Aptitude Chapter 1 placeholder so Chapter 1..10 stay clean
                if (starterCat.slug === 'aptitude') {
                    await PracticeExam.deleteMany({
                        categoryId: cat._id,
                        title: 'Chapter 1: Percentages & Ratios',
                        'questions.2': { $exists: false }
                    });
                }

                const existingExams = await PracticeExam.find({ categoryId: cat._id })
                    .select('_id title examType seriesNumber chapterNumber questions._id')
                    .lean();

                const byTitle = new Map();
                const byChapter = new Map();
                const bySeries = new Map();
                for (const ex of existingExams) {
                    const count = Array.isArray(ex.questions) ? ex.questions.length : 0;
                    const entry = { _id: ex._id, count, title: ex.title };
                    byTitle.set(String(ex.title || '').trim().toLowerCase(), entry);
                    if (ex.examType === 'chapter_wise' && ex.chapterNumber) {
                        byChapter.set(Number(ex.chapterNumber), entry);
                    } else if (ex.seriesNumber && /^practice exam \d+$/i.test(String(ex.title || '').trim())) {
                        bySeries.set(Number(ex.seriesNumber), entry);
                    }
                }

                for (const starterEx of starterCat.exams || []) {
                    const titleKey = String(starterEx.title || '').trim().toLowerCase();
                    let match = byTitle.get(titleKey);
                    if (!match && starterEx.examType === 'chapter_wise' && starterEx.chapterNumber) {
                        match = byChapter.get(Number(starterEx.chapterNumber));
                    }
                    if (!match && starterEx.examType !== 'chapter_wise' && starterEx.seriesNumber) {
                        match = bySeries.get(Number(starterEx.seriesNumber));
                    }

                    if (!match) {
                        const doc = new PracticeExam({
                            ...starterEx,
                            categoryId: cat._id
                        });
                        await doc.save();
                    } else if (match.count < 50 && (starterEx.questions || []).length >= 50) {
                        // Auto-upgrade legacy 5-10 question starter exams to full 50-question papers
                        // while preserving admin lock/hide/allotment settings
                        const doc = await PracticeExam.findById(match._id);
                        if (doc && (doc.questions || []).length < 50) {
                            doc.title = starterEx.title;
                            doc.description = starterEx.description;
                            if (!doc.instructions || doc.instructions.length === 0) {
                                doc.instructions = starterEx.instructions || [];
                            }
                            doc.chapterName = starterEx.chapterName || doc.chapterName;
                            doc.durationMinutes = Math.max(doc.durationMinutes || 0, starterEx.durationMinutes || 45);
                            doc.questions = starterEx.questions;
                            await doc.save();
                        }
                    }
                }
            }
            seedCompleted = true;
        } catch (err) {
            console.error('Starter practice data seed warning:', err.message);
        } finally {
            seedPromise = null;
        }
    })();
    return seedPromise;
};

/* ─────────────────── Excel Template Generator (.xlsx) ─────────────────── */
const downloadExcelTemplate = async (req, res) => {
    try {
        const workbook = new ExcelJS.Workbook();
        workbook.creator = 'Ethnotech Academy Practice Exams';
        workbook.created = new Date();

        // SHEET 1 (FIRST SHEET): Exam Instructions shown to students before "I Accept"
        const instrSheet = workbook.addWorksheet('Exam Instructions', {
            views: [{ state: 'frozen', ySplit: 1 }]
        });
        instrSheet.columns = [
            { header: 'Rule #', key: 'num', width: 12 },
            { header: 'Exam Instruction (Shown to Students Before Clicking "I Accept")', key: 'text', width: 82 }
        ];
        const instrHeader = instrSheet.getRow(1);
        instrHeader.font = { bold: true, color: { argb: 'FFFFFFFF' }, size: 11 };
        instrHeader.fill = {
            type: 'pattern',
            pattern: 'solid',
            fgColor: { argb: 'FF3D7690' }
        };
        instrHeader.height = 26;

        [
            [1, 'Read every question carefully before clicking randomly like it is a lottery ticket.'],
            [2, 'Full-screen mode is mandatory — the exam will not start until your browser enters fullscreen.'],
            [3, 'Need a quick breather? Use the Pause button to freeze the timer (questions stay hidden while paused).'],
            [4, 'Keep your phone, ChatGPT, and genius roommate out of reach — this practice is for your own placement readiness.'],
            [5, 'Once the countdown hits 00:00, your answers will auto-submit automatically — no dramatic last-second excuses.']
        ].forEach(([num, text]) => instrSheet.addRow({ num, text }));

        // SHEET 2: Questions
        const sheet = workbook.addWorksheet('Questions', {
            views: [{ state: 'frozen', ySplit: 1 }]
        });

        sheet.columns = [
            { header: 'Question', key: 'question', width: 46 },
            { header: 'Type', key: 'type', width: 18 },
            { header: 'Option A', key: 'optA', width: 22 },
            { header: 'Option B', key: 'optB', width: 22 },
            { header: 'Option C', key: 'optC', width: 22 },
            { header: 'Option D', key: 'optD', width: 22 },
            { header: 'Correct Answer', key: 'correct', width: 18 },
            { header: 'Marks', key: 'marks', width: 10 },
            { header: 'Difficulty', key: 'difficulty', width: 14 },
            { header: 'Topic', key: 'topic', width: 18 },
            { header: 'Explanation', key: 'explanation', width: 42 }
        ];

        const headerRow = sheet.getRow(1);
        headerRow.font = { bold: true, color: { argb: 'FFFFFFFF' }, size: 11 };
        headerRow.fill = {
            type: 'pattern',
            pattern: 'solid',
            fgColor: { argb: 'FF3D7690' }
        };
        headerRow.alignment = { vertical: 'middle', horizontal: 'center' };
        headerRow.height = 26;

        const sampleRows = [
            {
                question: 'What is 20% of 150?',
                type: 'single_correct',
                optA: '20',
                optB: '25',
                optC: '30',
                optD: '35',
                correct: 'C',
                marks: 1,
                difficulty: 'Easy',
                topic: 'Percentages',
                explanation: '20% of 150 = (20/100) * 150 = 30.'
            },
            {
                question: 'Select all prime numbers from the list below.',
                type: 'multiple_correct',
                optA: '2',
                optB: '4',
                optC: '7',
                optD: '9',
                correct: 'A,C',
                marks: 2,
                difficulty: 'Medium',
                topic: 'Number System',
                explanation: '2 and 7 are prime numbers; 4 and 9 are composite.'
            },
            {
                question: 'Binary Search works on an unsorted array without preprocessing.',
                type: 'true_false',
                optA: 'True',
                optB: 'False',
                optC: '',
                optD: '',
                correct: 'B',
                marks: 1,
                difficulty: 'Easy',
                topic: 'Searching',
                explanation: 'Binary Search strictly requires the input array to be sorted.'
            },
            {
                question: 'A car covers 240 km in 4 hours. Enter its speed in km/h (number only).',
                type: 'numeric',
                optA: '',
                optB: '',
                optC: '',
                optD: '',
                correct: '60',
                marks: 1,
                difficulty: 'Easy',
                topic: 'Speed & Distance',
                explanation: 'Speed = Distance / Time = 240 / 4 = 60 km/h.'
            },
            {
                question: 'In HTTP, status code 404 stands for Not ______.',
                type: 'fill_blank',
                optA: '',
                optB: '',
                optC: '',
                optD: '',
                correct: 'Found',
                marks: 1,
                difficulty: 'Easy',
                topic: 'Web Basics',
                explanation: 'HTTP 404 means the requested resource was Not Found.'
            }
        ];

        sampleRows.forEach((row) => sheet.addRow(row));

        // SHEET 3: Template Guide
        const helpSheet = workbook.addWorksheet('Template Guide');
        helpSheet.columns = [
            { header: 'Column Name', key: 'col', width: 22 },
            { header: 'How to Fill (Rules & Accepted Values)', key: 'desc', width: 78 }
        ];
        helpSheet.getRow(1).font = { bold: true, color: { argb: 'FFFFFFFF' } };
        helpSheet.getRow(1).fill = {
            type: 'pattern',
            pattern: 'solid',
            fgColor: { argb: 'FF5899B5' }
        };

        [
            ['Sheet 1: Exam Instructions', 'All rows in the "Exam Instructions" sheet are automatically shown to students on the "I Accept" briefing screen before the exam starts!'],
            ['Question', 'Required (in Questions sheet). Full question prompt text.'],
            ['Type', 'Accepted: single_correct (default), multiple_correct, true_false, numeric, fill_blank'],
            ['Option A - D', 'Fill options for single_correct / multiple_correct. For true_false, A=True, B=False (or leave blank to auto-fill).'],
            ['Correct Answer', 'For single_correct/true_false: A, B, C, or D (or exact option text). For multiple_correct: comma-separated like A,C. For numeric/fill_blank: exact answer text/number.'],
            ['Marks', 'Numeric marks per question (default 1).'],
            ['Difficulty', 'Easy, Medium, or Hard (default Medium).'],
            ['Topic', 'Optional chapter/sub-topic tag (e.g., Percentages, Arrays, Communication).'],
            ['Explanation', 'Optional detailed solution shown to students after completing the practice exam.']
        ].forEach(([col, desc]) => helpSheet.addRow({ col, desc }));

        res.setHeader(
            'Content-Type',
            'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'
        );
        res.setHeader(
            'Content-Disposition',
            'attachment; filename="Ethnotech_Practice_Exam_Template.xlsx"'
        );

        await workbook.xlsx.write(res);
        res.end();
    } catch (err) {
        console.error('downloadExcelTemplate error:', err);
        res.status(500).json({ success: false, error: 'Failed to generate Excel template' });
    }
};

/* ─────────────────── Helper: Parse Uploaded Excel / CSV Buffer ─────────────────── */
const extractCellText = (val) => {
    if (val === null || val === undefined) return '';
    if (typeof val === 'object') {
        if (val.richText && Array.isArray(val.richText)) {
            return val.richText.map((r) => r.text || '').join('').trim();
        }
        if (val.text !== undefined) return String(val.text).trim();
        if (val.result !== undefined) return String(val.result).trim();
    }
    return String(val).trim();
};

const parseQuestionsFromSpreadsheetBuffer = async (buffer, originalName = '') => {
    const workbook = new ExcelJS.Workbook();
    const isCsv = String(originalName).toLowerCase().endsWith('.csv');

    if (isCsv) {
        await workbook.csv.read(Readable.from(buffer));
    } else {
        await workbook.xlsx.load(buffer);
    }

    if (!workbook.worksheets || workbook.worksheets.length === 0) {
        throw new Error('Uploaded file contains no readable worksheet.');
    }

    // 1. Extract Instructions from "Exam Instructions" / "Instructions" sheet (if present)
    const instructions = [];
    const instrSheet = workbook.worksheets.find((ws) => {
        const n = String(ws.name || '').toLowerCase();
        return n.includes('instruction') || n.includes('rule');
    });

    if (instrSheet) {
        instrSheet.eachRow((row, rowNumber) => {
            if (rowNumber === 1) return;
            const c1 = extractCellText(row.getCell(1).value);
            const c2 = extractCellText(row.getCell(2).value);
            // If col 1 is a number/label (like "1" or "Rule 1") and col 2 has the instruction text, pick col 2
            const line = c2 ? c2 : c1;
            if (line && line.length > 2) {
                instructions.push(line);
            }
        });
    }

    // 2. Locate the Questions sheet (named "Questions" or whichever sheet has a Question header)
    let sheet = workbook.worksheets.find((ws) =>
        String(ws.name || '').toLowerCase().includes('question')
    );

    if (!sheet) {
        sheet = workbook.worksheets.find((ws) => {
            if (ws === instrSheet) return false;
            let hasQ = false;
            ws.getRow(1).eachCell((cell) => {
                const k = extractCellText(cell.value).toLowerCase();
                if (k.includes('question') || k.includes('option')) hasQ = true;
            });
            return hasQ;
        });
    }

    if (!sheet) {
        sheet = workbook.worksheets.find((ws) => ws !== instrSheet) || workbook.worksheets[0];
    }

    const headerMap = {};
    const headerRow = sheet.getRow(1);
    headerRow.eachCell((cell, colNumber) => {
        const key = extractCellText(cell.value).toLowerCase().replace(/[^a-z0-9]/g, '');
        if (key) headerMap[key] = colNumber;
    });

    const findCol = (...candidates) => {
        for (const cand of candidates) {
            const norm = cand.toLowerCase().replace(/[^a-z0-9]/g, '');
            if (headerMap[norm]) return headerMap[norm];
        }
        return null;
    };

    const colQuestion = findCol('question', 'questiontext', 'prompt', 'q') || 1;
    const colType = findCol('type', 'questiontype');
    const colA = findCol('optiona', 'opta', 'a', 'option1');
    const colB = findCol('optionb', 'optb', 'b', 'option2');
    const colC = findCol('optionc', 'optc', 'c', 'option3');
    const colD = findCol('optiond', 'optd', 'd', 'option4');
    const colCorrect = findCol('correctanswer', 'correct', 'answer', 'ans', 'key');
    const colMarks = findCol('marks', 'points', 'score', 'weight');
    const colDiff = findCol('difficulty', 'level');
    const colTopic = findCol('topic', 'topictag', 'chapter', 'tag');
    const colExp = findCol('explanation', 'solution', 'hint', 'rationale');

    const questions = [];
    const warnings = [];

    sheet.eachRow((row, rowNumber) => {
        if (rowNumber === 1) return;

        const text = extractCellText(row.getCell(colQuestion).value);
        if (!text) return;

        const rawType = (colType ? extractCellText(row.getCell(colType).value) : '').toLowerCase().replace(/\s+/g, '_');
        let type = 'single_correct';
        if (['multiple_correct', 'multiple', 'multi', 'checkbox'].includes(rawType)) type = 'multiple_correct';
        else if (['true_false', 'truefalse', 'tf', 'boolean'].includes(rawType)) type = 'true_false';
        else if (['numeric', 'number', 'integer'].includes(rawType)) type = 'numeric';
        else if (['fill_blank', 'fill_blanks', 'fillblank', 'short_answer'].includes(rawType)) type = 'fill_blank';

        const rawCorrect = colCorrect ? extractCellText(row.getCell(colCorrect).value) : '';
        const marksVal = colMarks ? Number(extractCellText(row.getCell(colMarks).value)) : 1;
        const points = !Number.isNaN(marksVal) && marksVal > 0 ? marksVal : 1;

        const rawDiff = (colDiff ? extractCellText(row.getCell(colDiff).value) : '').toLowerCase();
        const difficulty = rawDiff === 'hard' ? 'Hard' : rawDiff === 'easy' ? 'Easy' : 'Medium';
        const topicTag = colTopic ? extractCellText(row.getCell(colTopic).value) : '';
        const explanation = colExp ? extractCellText(row.getCell(colExp).value) : '';

        if (type === 'numeric' || type === 'fill_blank') {
            if (!rawCorrect) {
                warnings.push(`Row ${rowNumber}: skipped because Correct Answer is blank.`);
                return;
            }
            questions.push({
                type,
                text,
                points,
                options: [],
                correctAnswerText: rawCorrect,
                explanation,
                topicTag,
                difficulty
            });
            return;
        }

        let opts = [];
        if (type === 'true_false') {
            const aText = (colA ? extractCellText(row.getCell(colA).value) : '') || 'True';
            const bText = (colB ? extractCellText(row.getCell(colB).value) : '') || 'False';
            opts = [
                { id: 'A', text: aText, isCorrect: false },
                { id: 'B', text: bText, isCorrect: false }
            ];
        } else {
            const rawOpts = [
                { id: 'A', text: colA ? extractCellText(row.getCell(colA).value) : '' },
                { id: 'B', text: colB ? extractCellText(row.getCell(colB).value) : '' },
                { id: 'C', text: colC ? extractCellText(row.getCell(colC).value) : '' },
                { id: 'D', text: colD ? extractCellText(row.getCell(colD).value) : '' }
            ].filter((o) => o.text !== '');

            if (rawOpts.length < 2) {
                warnings.push(`Row ${rowNumber}: skipped because fewer than 2 options were provided.`);
                return;
            }
            opts = rawOpts.map((o) => ({ ...o, isCorrect: false }));
        }

        // Match correct answers by letter (A, B, C, D) OR exact text
        const tokens = rawCorrect
            .split(/[,;|]/)
            .map((t) => t.trim())
            .filter(Boolean);

        opts.forEach((opt) => {
            const optIdUpper = opt.id.toUpperCase();
            const optTextLower = opt.text.toLowerCase();
            const matched = tokens.some((tk) => {
                const tkUpper = tk.toUpperCase().replace(/^OPTION\s*/i, '');
                return tkUpper === optIdUpper || tk.toLowerCase() === optTextLower;
            });
            if (matched) opt.isCorrect = true;
        });

        if (!opts.some((o) => o.isCorrect)) {
            opts[0].isCorrect = true;
            warnings.push(`Row ${rowNumber}: could not match Correct Answer "${rawCorrect}", defaulted to Option A.`);
        }

        questions.push({
            type,
            text,
            points,
            options: opts,
            correctAnswerText: '',
            explanation,
            topicTag,
            difficulty
        });
    });

    return { questions, instructions, warnings };
};

/* ─────────────────── POST /api/practice-exams/parse-excel ─────────────────── */
const parseExcelQuestions = async (req, res) => {
    try {
        if (!req.file || !req.file.buffer) {
            return res.status(400).json({ success: false, error: 'Please upload an Excel (.xlsx) or CSV (.csv) file.' });
        }
        const { questions, instructions, warnings } = await parseQuestionsFromSpreadsheetBuffer(
            req.file.buffer,
            req.file.originalname
        );
        if (questions.length === 0) {
            return res.status(400).json({
                success: false,
                error: 'No valid questions found in the uploaded file. Please use the downloadable Excel template.',
                warnings
            });
        }
        res.json({
            success: true,
            count: questions.length,
            questions,
            instructions,
            warnings
        });
    } catch (err) {
        console.error('parseExcelQuestions error:', err);
        res.status(400).json({ success: false, error: err.message || 'Failed to parse uploaded Excel file' });
    }
};

/* ─────────────────── GET /api/practice-exams/admin/targets ─────────────────── */
const getTargetingOptions = async (req, res) => {
    try {
        const isCollegeAdmin = req.user?.role === 'college_admin' && req.user?.collegeId;
        const isScopedTrainer = req.user?.role === 'trainer';

        if (isScopedTrainer) {
            const trainerScope = await getTrainerBatchScope(req.user);
            const collegeFilter =
                trainerScope.collegeIds.length > 0 ? { _id: { $in: trainerScope.collegeIds } } : { _id: null };
            const colleges = await College.find(collegeFilter).select('name code').sort({ name: 1 }).lean();

            return res.json({
                success: true,
                colleges,
                batches: trainerScope.batches,
                isCollegeAdmin: trainerScope.collegeIds.length <= 1,
                assignedCollegeId: trainerScope.collegeIds.length === 1 ? trainerScope.collegeIds[0] : null
            });
        }

        const collegeFilter = isCollegeAdmin ? { _id: req.user.collegeId } : {};
        const batchFilter = isCollegeAdmin ? { collegeId: req.user.collegeId } : {};

        const [colleges, batches] = await Promise.all([
            College.find(collegeFilter).select('name code').sort({ name: 1 }).lean(),
            Batch.find(batchFilter)
                .select('batchName collegeId department program status')
                .populate('collegeId', 'name code')
                .sort({ batchName: 1 })
                .lean()
        ]);

        res.json({
            success: true,
            colleges,
            batches,
            isCollegeAdmin: Boolean(isCollegeAdmin),
            assignedCollegeId: isCollegeAdmin ? String(req.user.collegeId) : null
        });
    } catch (err) {
        console.error('getTargetingOptions error:', err);
        res.status(500).json({ success: false, error: 'Failed to load colleges and batches' });
    }
};

/* ─────────────────── GET /api/practice-exams/admin/overview ─────────────────── */
const getAdminOverview = async (req, res) => {
    try {
        await ensureStarterPracticeData();

        const isTrainer = req.actorType === 'staff' && req.user?.role === 'trainer';
        const isCollegeAdmin = req.actorType === 'staff' && req.user?.role === 'college_admin' && req.user?.collegeId;
        const queryCollegeId = req.query.collegeId ? toObjId(req.query.collegeId) : null;

        let trainerScope = null;
        let attemptMatch = null;

        if (isTrainer) {
            trainerScope = await getTrainerBatchScope(req.user);
            if (trainerScope.batchObjectIds.length > 0 || trainerScope.studentObjectIds.length > 0) {
                attemptMatch = {
                    $or: [
                        ...(trainerScope.batchObjectIds.length > 0 ? [{ batchId: { $in: trainerScope.batchObjectIds } }] : []),
                        ...(trainerScope.studentObjectIds.length > 0 ? [{ studentId: { $in: trainerScope.studentObjectIds } }] : [])
                    ]
                };
            }
        } else if (isCollegeAdmin) {
            attemptMatch = { collegeId: toObjId(req.user.collegeId) };
        } else if (queryCollegeId) {
            attemptMatch = { collegeId: queryCollegeId };
        }

        const attemptPipeline = [];
        if (attemptMatch) {
            attemptPipeline.push({ $match: attemptMatch });
        }
        attemptPipeline.push({
            $group: {
                _id: '$practiceExamId',
                totalAttempts: { $sum: 1 },
                uniqueStudents: { $addToSet: '$studentId' },
                avgPercentage: { $avg: '$percentage' }
            }
        });

        const [rawCategories, rawExams, attemptStats] = await Promise.all([
            PracticeCategory.find()
                .populate('targetColleges', 'name code')
                .populate('targetBatches', 'batchName collegeId')
                .sort({ displayOrder: 1, createdAt: 1 })
                .lean(),
            PracticeExam.find()
                .select('-questions.text -questions.options -questions.explanation -questions.correctAnswerText -questions.imageUrl')
                .populate('targetColleges', 'name code')
                .populate('targetBatches', 'batchName collegeId')
                .sort({ seriesNumber: 1, chapterNumber: 1, createdAt: 1 })
                .lean(),
            isTrainer && !attemptMatch
                ? Promise.resolve([])
                : PracticeAttempt.aggregate(attemptPipeline)
        ]);

        const categories = isTrainer
            ? rawCategories.filter((cat) =>
                  isEntityVisibleToTrainerBatches(cat, trainerScope, req.user, Boolean(req.canManagePractice))
              )
            : rawCategories;

        const visibleCatMap = new Map(categories.map((c) => [String(c._id), c]));

        const exams = isTrainer
            ? rawExams.filter((ex) => {
                  const parentCat = visibleCatMap.get(String(ex.categoryId));
                  if (!parentCat) return false;
                  return isEntityVisibleToTrainerBatches(
                      ex,
                      trainerScope,
                      req.user,
                      Boolean(req.canManagePractice),
                      parentCat
                  );
              })
            : rawExams;

        const statMap = new Map(
            attemptStats.map((s) => [
                String(s._id),
                {
                    totalAttempts: s.totalAttempts,
                    uniqueStudents: s.uniqueStudents.length,
                    avgPercentage: Number((s.avgPercentage || 0).toFixed(1))
                }
            ])
        );

        const enrichedExams = exams.map((ex) => {
            const st = statMap.get(String(ex._id)) || {
                totalAttempts: 0,
                uniqueStudents: 0,
                avgPercentage: 0
            };
            const qList = Array.isArray(ex.questions) ? ex.questions : [];
            const dbp = ex.dynamicBankPaper || {};
            const mcqMode = dbp.mcqMode || (dbp.enabled ? (dbp.programmingMode === 'only' ? 'none' : 'random') : 'fixed');
            const codingMode = dbp.codingMode || (dbp.enabled ? (dbp.programmingMode === 'exclude' ? 'none' : 'random') : 'fixed');
            const fixedCodingCount = qList.filter((q) => q?.type === 'coding').length;
            const fixedMcqCount = Math.max(0, qList.length - fixedCodingCount);

            const mcqCount =
                mcqMode === 'random'
                    ? Math.max(0, Number(dbp.mcqCount) || 0)
                    : mcqMode === 'fixed'
                    ? fixedMcqCount
                    : 0;
            const codingCount =
                codingMode === 'random'
                    ? Math.max(0, Number(dbp.codingCount) || 0)
                    : codingMode === 'fixed'
                    ? fixedCodingCount
                    : 0;
            const questionCount = mcqCount + codingCount;
            const { questions: _omitQuestions, ...meta } = ex;
            return {
                ...meta,
                questionCount,
                mcqCount,
                codingCount,
                analytics: st
            };
        });

        const enrichedCategories = categories.map((cat) => {
            const catExams = enrichedExams.filter((e) => String(e.categoryId) === String(cat._id));
            return {
                ...cat,
                examCount: catExams.length,
                seriesCount: catExams.filter((e) => e.examType === 'practice_series' || e.examType === 'demo').length,
                chapterWiseCount: catExams.filter((e) => e.examType === 'chapter_wise').length,
                totalQuestions: catExams.reduce((sum, e) => sum + e.questionCount, 0),
                totalAttempts: catExams.reduce((sum, e) => sum + (e.analytics?.totalAttempts || 0), 0)
            };
        });

        res.json({
            success: true,
            canManage: Boolean(req.canManagePractice),
            isTrainerScoped: isTrainer,
            scopedBatches: isTrainer ? trainerScope.batches : [],
            categories: enrichedCategories,
            exams: enrichedExams
        });
    } catch (err) {
        console.error('getAdminOverview error:', err);
        res.status(500).json({ success: false, error: 'Failed to load Practice Exams overview' });
    }
};

/* ─────────────────── GET /api/practice-exams/admin/exams/:id ─────────────────── */
const getAdminPracticeExamById = async (req, res) => {
    try {
        const exam = await PracticeExam.findById(req.params.id)
            .populate('targetColleges', 'name code')
            .populate('targetBatches', 'batchName collegeId')
            .lean();
        if (!exam) {
            return res.status(404).json({ success: false, error: 'Practice exam not found' });
        }
        res.json({ success: true, data: exam });
    } catch (err) {
        console.error('getAdminPracticeExamById error:', err);
        res.status(500).json({ success: false, error: 'Failed to load practice exam details' });
    }
};

/* ─────────────────── ADMIN CRUD: CATEGORIES ─────────────────── */
const createCategory = async (req, res) => {
    try {
        const {
            name,
            description = '',
            iconName = 'BookOpen',
            targetScope = 'global',
            targetColleges = [],
            targetBatches = [],
            isLocked = false,
            lockMessage,
            isHidden = false,
            displayOrder
        } = req.body || {};

        if (!name || !String(name).trim()) {
            return res.status(400).json({ success: false, error: 'Category name is required' });
        }

        let slug = slugify(name);
        const existingSlug = await PracticeCategory.findOne({ slug });
        if (existingSlug) slug = `${slug}-${Date.now().toString().slice(-4)}`;

        const count = await PracticeCategory.countDocuments();

        // Enforce college scope if college_admin
        let finalScope = targetScope;
        let finalColleges = Array.isArray(targetColleges) ? targetColleges : [];
        if (req.user?.role === 'college_admin' && req.user?.collegeId) {
            if (finalScope === 'global') finalScope = 'college';
            if (finalColleges.length === 0) finalColleges = [req.user.collegeId];
        }

        const category = await PracticeCategory.create({
            name: String(name).trim(),
            slug,
            description: String(description).trim(),
            iconName,
            targetScope: finalScope,
            targetColleges: finalColleges,
            targetBatches: Array.isArray(targetBatches) ? targetBatches : [],
            isLocked: Boolean(isLocked),
            lockMessage: lockMessage || 'This category is currently locked by your administrator.',
            isHidden: Boolean(isHidden),
            displayOrder: displayOrder !== undefined ? Number(displayOrder) : count + 1,
            createdBy: req.user?._id || null
        });

        res.status(201).json({ success: true, data: category });
    } catch (err) {
        console.error('createCategory error:', err);
        res.status(500).json({ success: false, error: err.message || 'Failed to create category' });
    }
};

const updateCategory = async (req, res) => {
    try {
        const category = await PracticeCategory.findById(req.params.id);
        if (!category) {
            return res.status(404).json({ success: false, error: 'Practice category not found' });
        }

        const fields = [
            'name',
            'description',
            'iconName',
            'targetScope',
            'targetColleges',
            'targetBatches',
            'isLocked',
            'lockMessage',
            'isHidden',
            'displayOrder'
        ];
        fields.forEach((f) => {
            if (req.body[f] !== undefined) category[f] = req.body[f];
        });

        await category.save();
        res.json({ success: true, data: category });
    } catch (err) {
        console.error('updateCategory error:', err);
        res.status(500).json({ success: false, error: err.message || 'Failed to update category' });
    }
};

const deleteCategory = async (req, res) => {
    try {
        const category = await PracticeCategory.findById(req.params.id);
        if (!category) {
            return res.status(404).json({ success: false, error: 'Practice category not found' });
        }

        const exams = await PracticeExam.find({ categoryId: category._id }).select('_id');
        const examIds = exams.map((e) => e._id);
        await PracticeAttempt.deleteMany({ practiceExamId: { $in: examIds } });
        await PracticeExam.deleteMany({ categoryId: category._id });
        await PracticeCategory.deleteOne({ _id: category._id });

        res.json({ success: true, message: 'Category and its practice exams deleted.' });
    } catch (err) {
        console.error('deleteCategory error:', err);
        res.status(500).json({ success: false, error: 'Failed to delete category' });
    }
};

/* ─────────────────── ADMIN CRUD: PRACTICE EXAMS ─────────────────── */
const createPracticeExam = async (req, res) => {
    try {
        const body = req.body || {};
        if (!body.categoryId || !body.title) {
            return res.status(400).json({ success: false, error: 'Category and exam title are required' });
        }

        const cat = await PracticeCategory.findById(body.categoryId);
        if (!cat) {
            return res.status(404).json({ success: false, error: 'Target category not found' });
        }

        const existingCount = await PracticeExam.countDocuments({ categoryId: cat._id });

        let finalScope = body.targetScope || 'inherit';
        let finalColleges = Array.isArray(body.targetColleges) ? body.targetColleges : [];
        if (req.user?.role === 'college_admin' && req.user?.collegeId) {
            if (finalScope === 'global') finalScope = 'college';
            if (finalScope === 'college' && finalColleges.length === 0) finalColleges = [req.user.collegeId];
        }

        const exam = new PracticeExam({
            categoryId: cat._id,
            title: String(body.title).trim(),
            description: String(body.description || '').trim(),
            instructions: Array.isArray(body.instructions)
                ? body.instructions.map((s) => String(s).trim()).filter(Boolean)
                : [],
            examType: body.examType || 'practice_series',
            seriesNumber: body.seriesNumber !== undefined ? Number(body.seriesNumber) : existingCount + 1,
            chapterNumber: body.chapterNumber ? Number(body.chapterNumber) : null,
            chapterName: String(body.chapterName || '').trim(),
            difficulty: body.difficulty || 'Intermediate',
            targetScope: finalScope,
            targetColleges: finalColleges,
            targetBatches: Array.isArray(body.targetBatches) ? body.targetBatches : [],
            isLocked: Boolean(body.isLocked),
            lockMessage: body.lockMessage || 'This practice exam is currently locked by your administrator.',
            isHidden: Boolean(body.isHidden),
            durationMinutes: body.durationMinutes !== undefined ? Math.max(0, Number(body.durationMinutes)) : 15,
            maxAttempts: body.maxAttempts !== undefined ? Math.max(0, Number(body.maxAttempts)) : 0,
            passingPercentage: body.passingPercentage !== undefined ? Number(body.passingPercentage) : 40,
            settings: normalizePracticeSettings(body.settings || {}),
            ...(body.dynamicBankPaper && typeof body.dynamicBankPaper === 'object'
                ? { dynamicBankPaper: body.dynamicBankPaper }
                : {}),
            questions: Array.isArray(body.questions) ? body.questions : [],
            ...(body.questionBankBlueprint && typeof body.questionBankBlueprint === 'object'
                ? {
                    questionBankBlueprint: {
                        ...body.questionBankBlueprint,
                        generatedAt:
                            body.questionBankBlueprint.generatedAt ||
                            (body.questionBankBlueprint.connected ? new Date() : null),
                        generatedBy: req.user?._id || null
                    }
                }
                : {}),
            createdBy: req.user?._id || null
        });

        await exam.save();
        res.status(201).json({ success: true, data: exam });
    } catch (err) {
        console.error('createPracticeExam error:', err);
        res.status(500).json({ success: false, error: err.message || 'Failed to create practice exam' });
    }
};

const updatePracticeExam = async (req, res) => {
    try {
        const exam = await PracticeExam.findById(req.params.id);
        if (!exam) {
            return res.status(404).json({ success: false, error: 'Practice exam not found' });
        }

        const directFields = [
            'categoryId',
            'title',
            'description',
            'instructions',
            'examType',
            'seriesNumber',
            'chapterNumber',
            'chapterName',
            'difficulty',
            'targetScope',
            'targetColleges',
            'targetBatches',
            'isLocked',
            'lockMessage',
            'isHidden',
            'durationMinutes',
            'maxAttempts',
            'passingPercentage',
            'questions'
        ];

        directFields.forEach((f) => {
            if (req.body[f] !== undefined) exam[f] = req.body[f];
        });

        if (req.body.settings && typeof req.body.settings === 'object') {
            const merged = {
                ...(exam.settings?.toObject ? exam.settings.toObject() : exam.settings || {}),
                ...req.body.settings
            };
            exam.settings = normalizePracticeSettings(merged);
            exam.markModified('settings');
        }

        if (req.body.dynamicBankPaper && typeof req.body.dynamicBankPaper === 'object') {
            exam.dynamicBankPaper = {
                ...(exam.dynamicBankPaper?.toObject ? exam.dynamicBankPaper.toObject() : exam.dynamicBankPaper || {}),
                ...req.body.dynamicBankPaper
            };
            exam.markModified('dynamicBankPaper');
        }

        if (req.body.questionBankBlueprint && typeof req.body.questionBankBlueprint === 'object') {
            exam.questionBankBlueprint = {
                ...req.body.questionBankBlueprint,
                generatedAt: req.body.questionBankBlueprint.generatedAt || new Date(),
                generatedBy: req.user?._id || null
            };
            exam.markModified('questionBankBlueprint');
        }

        await exam.save();
        res.json({ success: true, data: exam });
    } catch (err) {
        console.error('updatePracticeExam error:', err);
        res.status(500).json({ success: false, error: err.message || 'Failed to update practice exam' });
    }
};

const duplicatePracticeExam = async (req, res) => {
    try {
        const source = await PracticeExam.findById(req.params.id).lean();
        if (!source) {
            return res.status(404).json({ success: false, error: 'Source exam not found' });
        }

        const count = await PracticeExam.countDocuments({ categoryId: source.categoryId });
        const { _id, createdAt, updatedAt, __v, ...rest } = source;
        const copy = new PracticeExam({
            ...rest,
            title: `${source.title} (Copy)`,
            seriesNumber: count + 1,
            questions: (source.questions || []).map(({ _id: qid, ...qRest }) => qRest),
            createdBy: req.user?._id || source.createdBy
        });

        await copy.save();
        res.status(201).json({ success: true, data: copy });
    } catch (err) {
        console.error('duplicatePracticeExam error:', err);
        res.status(500).json({ success: false, error: 'Failed to duplicate practice exam' });
    }
};

const deletePracticeExam = async (req, res) => {
    try {
        const exam = await PracticeExam.findById(req.params.id);
        if (!exam) {
            return res.status(404).json({ success: false, error: 'Practice exam not found' });
        }
        await PracticeAttempt.deleteMany({ practiceExamId: exam._id });
        await PracticeExam.deleteOne({ _id: exam._id });
        res.json({ success: true, message: 'Practice exam deleted successfully.' });
    } catch (err) {
        console.error('deletePracticeExam error:', err);
        res.status(500).json({ success: false, error: 'Failed to delete practice exam' });
    }
};

/* ─────────────────── STUDENT / LIVE VIEW ENDPOINTS ─────────────────── */
const getStudentPracticeCatalog = async (req, res) => {
    try {
        await ensureStarterPracticeData();

        const isStudent = req.actorType === 'student';
        const [allCategories, allExams, myAttempts] = await Promise.all([
            PracticeCategory.find({ isHidden: { $ne: true } })
                .sort({ displayOrder: 1, createdAt: 1 })
                .lean(),
            PracticeExam.find({ isHidden: { $ne: true } })
                .select('-questions.text -questions.options -questions.explanation -questions.correctAnswerText -questions.imageUrl')
                .sort({ seriesNumber: 1, chapterNumber: 1, createdAt: 1 })
                .lean(),
            isStudent
                ? PracticeAttempt.find({ studentId: req.student._id })
                    .sort({ createdAt: -1 })
                    .lean()
                : Promise.resolve([])
        ]);

        const allowedCategories = isStudent
            ? allCategories.filter((c) => isEntityAllowedForStudent(c, req.student))
            : allCategories;

        const catMap = new Map(allowedCategories.map((c) => [String(c._id), c]));

        const allowedExams = allExams
            .filter((ex) => {
                const parentCat = catMap.get(String(ex.categoryId));
                if (!parentCat) return false;
                if (!isStudent) return true;
                return isEntityAllowedForStudent(ex, req.student, parentCat);
            })
            .map((ex) => {
                const parentCat = catMap.get(String(ex.categoryId));
                const examAttempts = myAttempts.filter(
                    (a) => String(a.practiceExamId) === String(ex._id)
                );
                const bestPct =
                    examAttempts.length > 0
                        ? Math.max(...examAttempts.map((a) => Number(a.percentage || 0)))
                        : null;
                const latestAttempt = examAttempts[0] || null;

                return {
                    _id: ex._id,
                    categoryId: ex.categoryId,
                    title: ex.title,
                    description: ex.description,
                    examType: ex.examType,
                    seriesNumber: ex.seriesNumber,
                    chapterNumber: ex.chapterNumber,
                    chapterName: ex.chapterName,
                    difficulty: ex.difficulty,
                    durationMinutes: ex.durationMinutes,
                    maxAttempts: ex.maxAttempts,
                    passingPercentage: ex.passingPercentage,
                    totalMarks: ex.totalMarks,
                    questionCount: (() => {
                        const qList = Array.isArray(ex.questions) ? ex.questions : [];
                        const dbp = ex.dynamicBankPaper || {};
                        const mcqMode = dbp.mcqMode || (dbp.enabled ? (dbp.programmingMode === 'only' ? 'none' : 'random') : 'fixed');
                        const codingMode = dbp.codingMode || (dbp.enabled ? (dbp.programmingMode === 'exclude' ? 'none' : 'random') : 'fixed');
                        const fixedCode = qList.filter((q) => q?.type === 'coding').length;
                        const fixedMcq = Math.max(0, qList.length - fixedCode);
                        const mC = mcqMode === 'random' ? Math.max(0, Number(dbp.mcqCount) || 0) : mcqMode === 'fixed' ? fixedMcq : 0;
                        const cC = codingMode === 'random' ? Math.max(0, Number(dbp.codingCount) || 0) : codingMode === 'fixed' ? fixedCode : 0;
                        return mC + cC;
                    })(),
                    isDynamicRandomPaper: Boolean(
                        ex.dynamicBankPaper?.enabled ||
                            ex.dynamicBankPaper?.mcqMode === 'random' ||
                            ex.dynamicBankPaper?.codingMode === 'random'
                    ),
                    isLocked: Boolean(ex.isLocked || parentCat?.isLocked),
                    lockMessage: ex.isLocked
                        ? ex.lockMessage
                        : parentCat?.isLocked
                            ? parentCat.lockMessage
                            : '',
                    settings: normalizePracticeSettings(ex.settings || {}),
                    studentStats: {
                        attemptsUsed: examAttempts.length,
                        attemptsRemaining:
                            ex.maxAttempts > 0
                                ? Math.max(0, ex.maxAttempts - examAttempts.length)
                                : null,
                        bestPercentage: bestPct !== null ? Number(bestPct.toFixed(1)) : null,
                        lastAttemptId: latestAttempt?._id || null,
                        passed: examAttempts.some((a) => a.passed)
                    }
                };
            });

        const categoriesWithStats = allowedCategories.map((cat) => {
            const catExams = allowedExams.filter((e) => String(e.categoryId) === String(cat._id));
            const attemptedCount = catExams.filter((e) => e.studentStats.attemptsUsed > 0).length;
            const passedCount = catExams.filter((e) => e.studentStats.passed).length;

            return {
                _id: cat._id,
                name: cat.name,
                slug: cat.slug,
                description: cat.description,
                iconName: cat.iconName,
                isLocked: Boolean(cat.isLocked),
                lockMessage: cat.lockMessage,
                examCount: catExams.length,
                seriesCount: catExams.filter((e) => e.examType !== 'chapter_wise').length,
                chapterWiseCount: catExams.filter((e) => e.examType === 'chapter_wise').length,
                attemptedCount,
                passedCount
            };
        });

        res.json({
            success: true,
            categories: categoriesWithStats,
            exams: allowedExams
        });
    } catch (err) {
        console.error('getStudentPracticeCatalog error:', err);
        res.status(500).json({ success: false, error: 'Failed to load Practice Exams catalog' });
    }
};

/* ─────────────────── GET /api/practice-exams/exams/:examId/start ─────────────────── */
const startPracticeExam = async (req, res) => {
    try {
        const exam = await PracticeExam.findById(req.params.examId).lean();
        if (!exam || exam.isHidden) {
            return res.status(404).json({ success: false, error: 'Practice exam not found or hidden.' });
        }

        const category = await PracticeCategory.findById(exam.categoryId).lean();
        if (!category || category.isHidden) {
            return res.status(404).json({ success: false, error: 'Practice category is hidden.' });
        }

        if (req.actorType === 'student') {
            if (!isEntityAllowedForStudent(category, req.student) || !isEntityAllowedForStudent(exam, req.student, category)) {
                return res.status(403).json({
                    success: false,
                    error: 'This practice exam is not allotted to your college or batch.'
                });
            }

            if (category.isLocked || exam.isLocked) {
                return res.status(403).json({
                    success: false,
                    code: 'EXAM_LOCKED',
                    error: exam.isLocked ? exam.lockMessage : category.lockMessage
                });
            }

            const priorCount = await PracticeAttempt.countDocuments({
                studentId: req.student._id,
                practiceExamId: exam._id
            });

            if (exam.maxAttempts > 0 && priorCount >= exam.maxAttempts) {
                return res.status(403).json({
                    success: false,
                    code: 'MAX_ATTEMPTS_REACHED',
                    error: `You have used all ${exam.maxAttempts} allowed attempt(s) for this practice exam.`
                });
            }
        }

        // Per-Section Hybrid Fixed vs Live Random Paper Assembly
        const dbp = exam.dynamicBankPaper || {};
        const mcqMode = dbp.mcqMode || (dbp.enabled ? (dbp.programmingMode === 'only' ? 'none' : 'random') : 'fixed');
        const codingMode = dbp.codingMode || (dbp.enabled ? (dbp.programmingMode === 'exclude' ? 'none' : 'random') : 'fixed');
        const hasRandomSection = mcqMode === 'random' || codingMode === 'random';

        let sourceQuestions = exam.questions || [];
        let paperSessionId = null;
        let effectiveTotalMarks = exam.totalMarks;

        if (hasRandomSection || mcqMode === 'none' || codingMode === 'none') {
            const fixedMcqs = (exam.questions || []).filter((q) => q.type !== 'coding');
            const fixedCodings = (exam.questions || []).filter((q) => q.type === 'coding');

            const baseMatch = {};
            const cid = toObjId(dbp.sourceCollegeId);
            if (cid) baseMatch.collegeId = cid;
            const crId = toObjId(dbp.sourceCourseId);
            if (crId) baseMatch.courseId = crId;
            if (dbp.sourceBankName && String(dbp.sourceBankName).trim()) {
                const bn = String(dbp.sourceBankName).trim();
                if (bn === 'Default Question Bank') {
                    baseMatch.$or = [
                        { bankName: bn },
                        { bankName: { $exists: false } },
                        { bankName: null },
                        { bankName: '' }
                    ];
                } else {
                    baseMatch.bankName = bn;
                }
            }
            if (Array.isArray(dbp.selectedModules) && dbp.selectedModules.length > 0) {
                baseMatch.moduleNumber = { $in: dbp.selectedModules.map(Number).filter((n) => n >= 1) };
            }
            if (dbp.difficulty) baseMatch.difficulty = String(dbp.difficulty).toLowerCase();

            let finalMcqs = [];
            if (mcqMode === 'fixed') {
                finalMcqs = fixedMcqs;
            } else if (mcqMode === 'random') {
                const wantMcq = Math.max(0, Number(dbp.mcqCount) || 0);
                if (wantMcq > 0) {
                    const cats =
                        Array.isArray(dbp.objectiveCategories) && dbp.objectiveCategories.length > 0
                            ? dbp.objectiveCategories
                            : ['sca', 'mca', 'fib', 'numeric', 'true_false'];
                    const objTypes = [...new Set(cats.flatMap((c) => QB_CATEGORY_TYPES[c] || []))].filter(
                        (t) => t !== 'coding'
                    );
                    const objMatch = {
                        ...baseMatch,
                        type: objTypes.length > 0 ? { $in: objTypes } : { $ne: 'coding' }
                    };
                    const sampledObj = await QuestionBank.aggregate([
                        { $match: objMatch },
                        { $sample: { size: wantMcq } }
                    ]);
                    finalMcqs = sampledObj.map((doc) =>
                        mapBankDocToPracticeQuestion(doc, {
                            mcqMarks: dbp.mcqMarks,
                            codingMarks: dbp.codingMarks
                        })
                    );
                }
            }

            let finalCodings = [];
            if (codingMode === 'fixed') {
                finalCodings = fixedCodings;
            } else if (codingMode === 'random') {
                const wantCode = Math.max(0, Number(dbp.codingCount) || 0);
                if (wantCode > 0) {
                    const codeMatch = { ...baseMatch, type: 'coding' };
                    const sampledCode = await QuestionBank.aggregate([
                        { $match: codeMatch },
                        { $sample: { size: wantCode } }
                    ]);
                    finalCodings = sampledCode.map((doc) =>
                        mapBankDocToPracticeQuestion(doc, {
                            mcqMarks: dbp.mcqMarks,
                            codingMarks: dbp.codingMarks
                        })
                    );
                }
            }

            sourceQuestions = [...finalMcqs, ...finalCodings];
            if (sourceQuestions.length === 0) {
                return res.status(400).json({
                    success: false,
                    error: 'No questions available for this exam. Ensure matching questions exist in the Question Bank or add fixed questions.'
                });
            }

            effectiveTotalMarks = Number(
                sourceQuestions.reduce((sum, q) => sum + (Number(q.points) || 1), 0).toFixed(2)
            );

            if (hasRandomSection) {
                const sessionDoc = await PracticePaperSession.create({
                    practiceExamId: exam._id,
                    studentId: req.actorType === 'student' ? req.student._id : null,
                    questions: sourceQuestions,
                    totalMarks: effectiveTotalMarks
                });
                paperSessionId = String(sessionDoc._id);
            }
        }

        let questions = sourceQuestions.map((q) => {
            let opts = (q.options || []).map((o) => ({
                id: o.id,
                text: o.text
            }));
            if (exam.settings?.shuffleOptions && opts.length > 1) {
                opts = [...opts].sort(() => Math.random() - 0.5);
            }
            let sanitizedCoding = undefined;
            if (q.type === 'coding') {
                const norm = normalizeCodingDetails(q.codingDetails || {});
                const allCases = Array.isArray(norm.testCases) ? norm.testCases : [];
                sanitizedCoding = {
                    title: norm.title || '',
                    languageMode: norm.languageMode,
                    allowedLanguages: norm.allowedLanguages,
                    defaultLanguage: norm.defaultLanguage,
                    inputFormat: norm.inputFormat || '',
                    outputFormat: norm.outputFormat || '',
                    constraints: norm.constraints || '',
                    example: norm.example || '',
                    starterCodes: norm.starterCodes || {},
                    sampleTestCases: allCases
                        .filter((tc) => !tc.isHidden)
                        .map((tc) => ({
                            input: tc.input,
                            expectedOutput: tc.expectedOutput,
                            explanation: tc.explanation || ''
                        })),
                    hiddenTestCaseCount: allCases.filter((tc) => tc.isHidden).length
                };
            }
            return {
                _id: String(q._id),
                type: q.type,
                text: q.text,
                points: q.points || 1,
                options: opts,
                topicTag: q.topicTag || '',
                difficulty: q.difficulty || 'Medium',
                imageUrl: q.imageUrl || '',
                ...(sanitizedCoding ? { codingDetails: sanitizedCoding } : {})
            };
        });

        if (exam.settings?.shuffleQuestions && questions.length > 1) {
            const mcqs = questions.filter((q) => q.type !== 'coding').sort(() => Math.random() - 0.5);
            const codes = questions.filter((q) => q.type === 'coding').sort(() => Math.random() - 0.5);
            questions = [...mcqs, ...codes];
        }

        res.json({
            success: true,
            exam: {
                _id: exam._id,
                categoryId: exam.categoryId,
                categoryName: category.name,
                title: exam.title,
                description: exam.description,
                instructions: Array.isArray(exam.instructions) ? exam.instructions : [],
                examType: exam.examType,
                chapterName: exam.chapterName,
                difficulty: exam.difficulty,
                durationMinutes: exam.durationMinutes,
                maxAttempts: exam.maxAttempts,
                passingPercentage: exam.passingPercentage,
                totalMarks: effectiveTotalMarks,
                paperSessionId,
                isDynamicRandomPaper: hasRandomSection,
                paperModes: { mcqMode, codingMode },
                settings: normalizePracticeSettings(exam.settings || {}),
                questions
            }
        });
    } catch (err) {
        console.error('startPracticeExam error:', err);
        res.status(500).json({ success: false, error: 'Failed to start practice exam' });
    }
};

/* ─────────────────── POST /api/practice-exams/exams/:examId/submit ─────────────────── */
const submitPracticeExam = async (req, res) => {
    try {
        const exam = await PracticeExam.findById(req.params.examId).lean();
        if (!exam) {
            return res.status(404).json({ success: false, error: 'Practice exam not found.' });
        }

        const { responses = {}, timeTakenSeconds = 0, violations = {}, paperSessionId = null } = req.body || {};
        const negEnabled = Boolean(exam.settings?.enableNegativeMarking);
        const negVal = Number(exam.settings?.negativeMarkValue || 0.25);

        let questionsToGrade = exam.questions || [];
        let isDynamicRandomPaper = false;
        if (paperSessionId) {
            const sessionDoc = await PracticePaperSession.findOne({
                _id: paperSessionId,
                practiceExamId: exam._id
            }).lean();
            if (sessionDoc && Array.isArray(sessionDoc.questions) && sessionDoc.questions.length > 0) {
                questionsToGrade = sessionDoc.questions;
                isDynamicRandomPaper = true;
            }
        }

        let score = 0;
        let totalMarks = 0;
        let correctCount = 0;
        let wrongCount = 0;
        let skippedCount = 0;

        const gradedAnswers = [];
        for (const q of questionsToGrade) {
            const qId = String(q._id);
            const pts = Number(q.points) || 1;
            totalMarks += pts;

            const userVal = responses[qId];
            const isEmpty =
                userVal === undefined ||
                userVal === null ||
                userVal === '' ||
                (Array.isArray(userVal) && userVal.length === 0);

            let correctDisplay = '';
            let isCorrect = false;
            let marksObtained = 0;

            if (q.type === 'coding') {
                const normCoding = normalizeCodingDetails(q.codingDetails || {});
                let language = normCoding.defaultLanguage || 'python';
                let code = '';
                if (!isEmpty) {
                    if (typeof userVal === 'object') {
                        language = userVal.language || language;
                        code = String(userVal.code || '');
                    } else if (typeof userVal === 'string' && userVal.trim().startsWith('{')) {
                        try {
                            const parsed = JSON.parse(userVal);
                            language = parsed.language || language;
                            code = String(parsed.code || '');
                        } catch {
                            code = userVal;
                        }
                    } else {
                        code = String(userVal);
                    }
                }

                correctDisplay =
                    normCoding.solutionCodes?.[language] ||
                    Object.values(normCoding.solutionCodes || {}).find(Boolean) ||
                    `Pass all ${normCoding.testCases.length} test case(s)`;

                if (!code.trim()) {
                    skippedCount++;
                } else if (normCoding.testCases.length > 0) {
                    const evalRes = await evaluateCodingSubmission(language, code, normCoding.testCases);
                    const ratio = evalRes.totalCount > 0 ? evalRes.passedCount / evalRes.totalCount : 0;
                    marksObtained = Math.round(ratio * pts * 100) / 100;
                    isCorrect = evalRes.totalCount > 0 && evalRes.passedCount === evalRes.totalCount;
                    if (isCorrect) correctCount++;
                    else wrongCount++;
                    score += marksObtained;
                } else {
                    // No test cases attached: award completion credit
                    isCorrect = true;
                    marksObtained = pts;
                    correctCount++;
                    score += marksObtained;
                }

                gradedAnswers.push({
                    questionId: qId,
                    sourceBankId: q.sourceBankId || null,
                    questionText: normCoding.title ? `${normCoding.title}: ${q.text}` : q.text,
                    questionType: 'coding',
                    selectedAnswer: !code.trim() ? null : JSON.stringify({ language, code }),
                    correctAnswerDisplay: correctDisplay,
                    isCorrect,
                    isSkipped: !code.trim(),
                    marksObtained: Number(marksObtained.toFixed(2)),
                    maxPoints: pts,
                    explanation:
                        exam.settings?.showExplanations !== false
                            ? q.explanation || normCoding.explanation || ''
                            : ''
                });
                continue;
            }

            if (q.type === 'numeric' || q.type === 'fill_blank') {
                correctDisplay = String(q.correctAnswerText || '').trim();
                if (!isEmpty) {
                    if (q.type === 'numeric') {
                        const a = parseFloat(userVal);
                        const b = parseFloat(correctDisplay);
                        isCorrect = !Number.isNaN(a) && !Number.isNaN(b) && Math.abs(a - b) < 1e-6;
                    } else {
                        isCorrect = String(userVal).trim().toLowerCase() === correctDisplay.toLowerCase();
                    }
                }
            } else if (q.type === 'multiple_correct') {
                const correctOpts = (q.options || []).filter((o) => o.isCorrect);
                correctDisplay = correctOpts.map((o) => `${o.id}. ${o.text}`).join(' | ');
                if (!isEmpty) {
                    const correctIds = correctOpts.map((o) => o.id).sort();
                    const pickedIds = (Array.isArray(userVal) ? userVal : [userVal]).map(String).sort();
                    isCorrect =
                        correctIds.length === pickedIds.length &&
                        correctIds.every((id, idx) => id === pickedIds[idx]);
                }
            } else {
                const correctOpt = (q.options || []).find((o) => o.isCorrect);
                correctDisplay = correctOpt ? `${correctOpt.id}. ${correctOpt.text}` : '';
                if (!isEmpty && correctOpt) {
                    isCorrect =
                        String(userVal) === String(correctOpt.id) ||
                        String(userVal).trim().toLowerCase() === String(correctOpt.text).trim().toLowerCase();
                }
            }

            if (isEmpty) {
                skippedCount++;
            } else if (isCorrect) {
                correctCount++;
                marksObtained = pts;
                score += pts;
            } else {
                wrongCount++;
                if (negEnabled) {
                    marksObtained = -negVal;
                    score -= negVal;
                }
            }

            gradedAnswers.push({
                questionId: qId,
                sourceBankId: q.sourceBankId || null,
                questionText: q.text,
                questionType: q.type,
                selectedAnswer: isEmpty ? null : userVal,
                correctAnswerDisplay: correctDisplay,
                isCorrect,
                isSkipped: isEmpty,
                marksObtained: Number(marksObtained.toFixed(2)),
                maxPoints: pts,
                explanation: exam.settings?.showExplanations !== false ? q.explanation || '' : ''
            });
        }

        const safeScore = Number(Math.max(0, score).toFixed(2));
        const pct = totalMarks > 0 ? Number(((safeScore / totalMarks) * 100).toFixed(1)) : 0;
        const passed = pct >= (exam.passingPercentage || 40);

        let attemptRecord = null;
        if (req.actorType === 'student') {
            const priorCount = await PracticeAttempt.countDocuments({
                studentId: req.student._id,
                practiceExamId: exam._id
            });

            if (exam.maxAttempts > 0 && priorCount >= exam.maxAttempts) {
                return res.status(403).json({
                    success: false,
                    error: `Maximum attempt limit (${exam.maxAttempts}) reached.`
                });
            }

            attemptRecord = await PracticeAttempt.create({
                practiceExamId: exam._id,
                categoryId: exam.categoryId,
                studentId: req.student._id,
                collegeId: req.student.collegeId || null,
                batchId: req.student.batchId || null,
                attemptNumber: priorCount + 1,
                answers: gradedAnswers,
                score: safeScore,
                totalMarks,
                percentage: pct,
                correctCount,
                wrongCount,
                skippedCount,
                timeTakenSeconds: Number(timeTakenSeconds) || 0,
                passed,
                isDynamicRandomPaper,
                violations: {
                    tabSwitches: Number(violations.tabSwitches) || 0,
                    fullscreenExits: Number(violations.fullscreenExits) || 0,
                    copyPasteAttempts: Number(violations.copyPasteAttempts) || 0,
                    screenshotAttempts: Number(violations.screenshotAttempts) || 0,
                    devToolsAttempts: Number(violations.devToolsAttempts) || 0,
                    extensionOverlays: Number(violations.extensionOverlays) || 0,
                    totalViolations: Number(violations.totalViolations) || 0,
                    autoSubmittedByViolation: Boolean(violations.autoSubmittedByViolation)
                }
            });
        }

        res.json({
            success: true,
            attempt: attemptRecord || {
                _id: `preview-${Date.now()}`,
                practiceExamId: exam._id,
                attemptNumber: 1,
                answers: gradedAnswers,
                score: safeScore,
                totalMarks,
                percentage: pct,
                correctCount,
                wrongCount,
                skippedCount,
                timeTakenSeconds: Number(timeTakenSeconds) || 0,
                passed,
                completedAt: new Date()
            }
        });
    } catch (err) {
        console.error('submitPracticeExam error:', err);
        res.status(500).json({ success: false, error: 'Failed to submit practice exam' });
    }
};

/* ─────────────────── GET /api/practice-exams/admin/results (+ /:examId/results) ─────────────────── */
const collectScopedPracticeResults = async (req) => {
    if (req.actorType !== 'staff' || !req.user) {
        return { status: 403, error: 'Staff authentication required.' };
    }

    const isTrainer = req.user.role === 'trainer';
    const isCollegeAdmin = req.user.role === 'college_admin' && req.user.collegeId;
    const examId = req.params.examId || req.query.examId || '';
    const categoryId = req.query.categoryId || '';
    const requestedBatchId = req.query.batchId || '';
    const requestedCollegeId = req.query.collegeId || '';
    const statusFilter = String(req.query.status || 'all').toLowerCase();
    const searchQ = String(req.query.search || '').trim().toLowerCase();

    const filter = {};
    if (examId) {
        const oid = toObjId(examId);
        if (!oid) return { status: 400, error: 'Invalid practice exam ID.' };
        filter.practiceExamId = oid;
    }
    if (categoryId) {
        const cid = toObjId(categoryId);
        if (cid) filter.categoryId = cid;
    }
    if (statusFilter === 'passed') filter.passed = true;
    else if (statusFilter === 'failed') filter.passed = false;

    let availableBatches = [];

    if (isTrainer) {
        const trainerScope = await getTrainerBatchScope(req.user);
        availableBatches = trainerScope.batches;

        if (trainerScope.batchObjectIds.length === 0) {
            return {
                status: 200,
                isTrainerScoped: true,
                availableBatches: [],
                summary: {
                    totalAttempts: 0,
                    uniqueStudents: 0,
                    passedCount: 0,
                    failedCount: 0,
                    passRate: 0,
                    avgPercentage: 0,
                    highestPercentage: 0
                },
                data: []
            };
        }

        if (requestedBatchId && requestedBatchId !== 'all') {
            if (!trainerScope.batchIdSet.has(String(requestedBatchId))) {
                return {
                    status: 403,
                    error: 'Unauthorized: You can only view practice exam results for your own assigned batches.'
                };
            }
            const targetBatchOid = toObjId(requestedBatchId);
            const batchStudents = await Student.find({ batchId: targetBatchOid }).select('_id').lean();
            const batchStudentOids = batchStudents.map((s) => s._id);
            filter.$or = [
                { batchId: targetBatchOid },
                ...(batchStudentOids.length > 0 ? [{ studentId: { $in: batchStudentOids } }] : [])
            ];
        } else {
            filter.$or = [
                { batchId: { $in: trainerScope.batchObjectIds } },
                ...(trainerScope.studentObjectIds.length > 0
                    ? [{ studentId: { $in: trainerScope.studentObjectIds } }]
                    : [])
            ];
        }
    } else if (isCollegeAdmin) {
        filter.collegeId = toObjId(req.user.collegeId);
        availableBatches = await Batch.find({ collegeId: req.user.collegeId })
            .select('_id batchName collegeId department program')
            .populate('collegeId', 'name code')
            .sort({ batchName: 1 })
            .lean();
        if (requestedBatchId && requestedBatchId !== 'all') {
            const bid = toObjId(requestedBatchId);
            if (bid) filter.batchId = bid;
        }
    } else {
        const batchQuery = {};
        if (requestedCollegeId && requestedCollegeId !== 'all') {
            const cid = toObjId(requestedCollegeId);
            if (cid) {
                filter.collegeId = cid;
                batchQuery.collegeId = cid;
            }
        }
        if (requestedBatchId && requestedBatchId !== 'all') {
            const bid = toObjId(requestedBatchId);
            if (bid) filter.batchId = bid;
        }
        availableBatches = await Batch.find(batchQuery)
            .select('_id batchName collegeId department program')
            .populate('collegeId', 'name code')
            .sort({ batchName: 1 })
            .lean();
    }

    const rawAttempts = await PracticeAttempt.find(filter)
        .select('-answers')
        .populate({
            path: 'studentId',
            select: 'name rollNumber email department batchId',
            populate: { path: 'batchId', select: 'batchName' }
        })
        .populate('batchId', 'batchName department')
        .populate('collegeId', 'name code')
        .populate('practiceExamId', 'title examType seriesNumber chapterNumber passingPercentage')
        .populate('categoryId', 'name')
        .sort({ completedAt: -1, createdAt: -1 })
        .limit(500)
        .lean();

    let rows = rawAttempts.map((a) => {
        const resolvedBatchName =
            a.batchId?.batchName || a.studentId?.batchId?.batchName || 'Unassigned';
        const resolvedBatchId = idStr(a.batchId) || idStr(a.studentId?.batchId) || '';
        return {
            _id: a._id,
            practiceExamId: idStr(a.practiceExamId),
            examTitle: a.practiceExamId?.title || 'Practice Exam',
            examType: a.practiceExamId?.examType || 'practice_series',
            categoryId: idStr(a.categoryId),
            categoryName: a.categoryId?.name || 'General',
            studentId: idStr(a.studentId),
            studentName: a.studentId?.name || 'Student',
            rollNumber: a.studentId?.rollNumber || '—',
            studentEmail: a.studentId?.email || '',
            department: a.studentId?.department || a.batchId?.department || '',
            batchId: resolvedBatchId,
            batchName: resolvedBatchName,
            collegeName: a.collegeId?.name || '',
            collegeCode: a.collegeId?.code || '',
            attemptNumber: a.attemptNumber || 1,
            score: Number(a.score || 0),
            totalMarks: Number(a.totalMarks || 0),
            percentage: Number(a.percentage || 0),
            correctCount: Number(a.correctCount || 0),
            wrongCount: Number(a.wrongCount || 0),
            skippedCount: Number(a.skippedCount || 0),
            timeTakenSeconds: Number(a.timeTakenSeconds || 0),
            passed: Boolean(a.passed),
            isDynamicRandomPaper: Boolean(a.isDynamicRandomPaper),
            violationsCount: Number(a.violations?.totalViolations || 0),
            completedAt: a.completedAt || a.createdAt
        };
    });

    if (searchQ) {
        rows = rows.filter(
            (r) =>
                r.studentName.toLowerCase().includes(searchQ) ||
                r.rollNumber.toLowerCase().includes(searchQ) ||
                r.studentEmail.toLowerCase().includes(searchQ) ||
                r.examTitle.toLowerCase().includes(searchQ) ||
                r.batchName.toLowerCase().includes(searchQ) ||
                r.categoryName.toLowerCase().includes(searchQ)
        );
    }

    const totalAttempts = rows.length;
    const uniqueStudents = new Set(rows.map((r) => r.studentId).filter(Boolean)).size;
    const passedCount = rows.filter((r) => r.passed).length;
    const failedCount = totalAttempts - passedCount;
    const passRate = totalAttempts > 0 ? Number(((passedCount / totalAttempts) * 100).toFixed(1)) : 0;
    const avgPercentage =
        totalAttempts > 0
            ? Number((rows.reduce((sum, r) => sum + r.percentage, 0) / totalAttempts).toFixed(1))
            : 0;
    const highestPercentage =
        totalAttempts > 0 ? Math.max(...rows.map((r) => r.percentage)) : 0;

    return {
        status: 200,
        isTrainerScoped: isTrainer,
        availableBatches,
        summary: {
            totalAttempts,
            uniqueStudents,
            passedCount,
            failedCount,
            passRate,
            avgPercentage,
            highestPercentage
        },
        data: rows
    };
};

const getPracticeExamResults = async (req, res) => {
    try {
        const result = await collectScopedPracticeResults(req);
        if (result.status !== 200) {
            return res.status(result.status).json({ success: false, error: result.error });
        }
        return res.json({
            success: true,
            isTrainerScoped: result.isTrainerScoped,
            availableBatches: result.availableBatches,
            summary: result.summary,
            data: result.data
        });
    } catch (err) {
        console.error('getPracticeExamResults error:', err);
        return res.status(500).json({ success: false, error: 'Failed to load practice exam results' });
    }
};

const exportPracticeExamResultsCsv = async (req, res) => {
    try {
        const result = await collectScopedPracticeResults(req);
        if (result.status !== 200) {
            return res.status(result.status).json({ success: false, error: result.error });
        }

        const csvEscape = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`;
        const header = [
            'Student Name',
            'Roll Number',
            'Batch',
            'Category',
            'Practice Exam',
            'Attempt #',
            'Score',
            'Total Marks',
            'Percentage (%)',
            'Status',
            'Correct',
            'Wrong',
            'Skipped',
            'Time Taken (sec)',
            'Violations',
            'Completed At'
        ].join(',');

        const lines = result.data.map((r) =>
            [
                r.studentName,
                r.rollNumber,
                r.batchName,
                r.categoryName,
                r.examTitle,
                r.attemptNumber,
                r.score,
                r.totalMarks,
                r.percentage,
                r.passed ? 'Passed' : 'Needs Improvement',
                r.correctCount,
                r.wrongCount,
                r.skippedCount,
                r.timeTakenSeconds,
                r.violationsCount,
                r.completedAt ? new Date(r.completedAt).toLocaleString('en-IN') : ''
            ]
                .map(csvEscape)
                .join(',')
        );

        const csv = [header, ...lines].join('\r\n');
        res.set({
            'Content-Type': 'text/csv; charset=utf-8',
            'Content-Disposition': 'attachment; filename="Practice_Exam_Results.csv"'
        });
        return res.send(csv);
    } catch (err) {
        console.error('exportPracticeExamResultsCsv error:', err);
        return res.status(500).json({ success: false, error: 'Failed to export practice exam results' });
    }
};

/* ─────────────────── GET /api/practice-exams/attempts/:attemptId/review ─────────────────── */
const getPracticeAttemptReview = async (req, res) => {
    try {
        const attempt = await PracticeAttempt.findById(req.params.attemptId)
            .populate('practiceExamId', 'title examType chapterName durationMinutes passingPercentage settings')
            .populate('studentId', 'name rollNumber email batchId')
            .populate('batchId', 'batchName')
            .lean();
        if (!attempt) {
            return res.status(404).json({ success: false, error: 'Practice attempt not found.' });
        }
        if (req.actorType === 'student' && String(attempt.studentId?._id || attempt.studentId) !== String(req.student._id)) {
            return res.status(403).json({ success: false, error: 'Unauthorized to view this attempt.' });
        }
        if (req.actorType === 'staff' && req.user?.role === 'trainer') {
            const trainerScope = await getTrainerBatchScope(req.user);
            const attemptBatchId = idStr(attempt.batchId) || idStr(attempt.studentId?.batchId);
            const attemptStudentId = idStr(attempt.studentId);
            const inTrainerBatch =
                (attemptBatchId && trainerScope.batchIdSet.has(attemptBatchId)) ||
                (attemptStudentId && trainerScope.studentIdSet.has(attemptStudentId));
            if (!inTrainerBatch) {
                return res.status(403).json({
                    success: false,
                    error: 'Unauthorized: You can only inspect practice exam attempts from your assigned batches.'
                });
            }
        }
        res.json({ success: true, attempt });
    } catch (err) {
        console.error('getPracticeAttemptReview error:', err);
        res.status(500).json({ success: false, error: 'Failed to load attempt review' });
    }
};

module.exports = {
    protectPracticeActor,
    requirePracticeAdmin,
    downloadExcelTemplate,
    parseExcelQuestions,
    getTargetingOptions,
    getAdminOverview,
    getAdminPracticeExamById,
    getPracticeExamResults,
    exportPracticeExamResultsCsv,
    createCategory,
    updateCategory,
    deleteCategory,
    createPracticeExam,
    updatePracticeExam,
    duplicatePracticeExam,
    deletePracticeExam,
    getStudentPracticeCatalog,
    startPracticeExam,
    submitPracticeExam,
    getPracticeAttemptReview
};
