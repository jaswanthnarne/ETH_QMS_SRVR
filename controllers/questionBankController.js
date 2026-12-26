const mongoose = require('mongoose');
const QuestionBank = require('../models/QuestionBank');
const Question = require('../models/Question');
const Course = require('../models/Course');
const College = require('../models/College');
const { logAudit } = require('../utils/auditHelper');
const {
    SUPPORTED_LANGUAGES,
    buildUnifiedTemplateBuffer,
    parseUnifiedWorkbook,
    buildObjectiveTemplateBuffer,
    buildProgrammingTemplateBuffer
} = require('../utils/questionBankExcel');

const CATEGORY_TYPE_MAP = {
    sca: ['single_correct', 'mcq'],
    mca: ['multiple_correct', 'multiple'],
    fib: ['fill_blank', 'fill_blanks'],
    numeric: ['numeric'],
    true_false: ['true_false'],
    coding: ['coding']
};

const DEFAULT_BANK_NAME = 'Default Question Bank';

const normalizeBankName = (val) => {
    const trimmed = String(val || '').trim();
    return trimmed || DEFAULT_BANK_NAME;
};

const applyBankNameFilter = (matchObj, rawBankName) => {
    const bn = String(rawBankName || '').trim();
    if (!bn || bn === 'all') return;
    if (bn === DEFAULT_BANK_NAME) {
        matchObj.$and = [
            ...(Array.isArray(matchObj.$and) ? matchObj.$and : []),
            {
                $or: [
                    { bankName: DEFAULT_BANK_NAME },
                    { bankName: { $exists: false } },
                    { bankName: null },
                    { bankName: '' }
                ]
            }
        ];
    } else {
        matchObj.bankName = bn;
    }
};

const toObjectId = (val) => {
    if (!val) return null;
    try {
        return new mongoose.Types.ObjectId(String(val));
    } catch {
        return null;
    }
};

const getTrainerCollegeIds = (user) => {
    if (!user || user.role !== 'trainer') return [];
    const ids = new Set();
    if (user.collegeId) ids.add(String(user.collegeId));
    if (Array.isArray(user.assignedColleges)) {
        user.assignedColleges.forEach((c) => {
            if (c) ids.add(String(c._id || c));
        });
    }
    return [...ids];
};

const resolveScopedCollegeForWrite = (user, requestedCollegeId) => {
    if (user.role === 'college_admin') return user.collegeId;
    if (user.role === 'trainer') {
        const allowed = getTrainerCollegeIds(user);
        if (allowed.length === 0) return requestedCollegeId || null;
        if (requestedCollegeId && allowed.includes(String(requestedCollegeId))) {
            return requestedCollegeId;
        }
        return allowed[0];
    }
    return requestedCollegeId || user.collegeId || null;
};

const sanitizeCodingDetails = (raw = {}) => {
    const languageMode = raw.languageMode === 'specific' ? 'specific' : 'all';
    const allowedLanguages =
        languageMode === 'specific' && Array.isArray(raw.allowedLanguages) && raw.allowedLanguages.length > 0
            ? [...new Set(raw.allowedLanguages.filter((l) => SUPPORTED_LANGUAGES.includes(l)))]
            : [...SUPPORTED_LANGUAGES];
    const finalLangs = allowedLanguages.length > 0 ? allowedLanguages : [...SUPPORTED_LANGUAGES];
    const defaultLanguage = finalLangs.includes(raw.defaultLanguage) ? raw.defaultLanguage : finalLangs[0];

    const testCases = Array.isArray(raw.testCases)
        ? raw.testCases
              .filter((tc) => tc && (String(tc.input ?? '').trim() !== '' || String(tc.expectedOutput ?? '').trim() !== ''))
              .map((tc) => ({
                  input: String(tc.input ?? ''),
                  expectedOutput: String(tc.expectedOutput ?? ''),
                  isHidden: Boolean(tc.isHidden),
                  explanation: String(tc.explanation ?? '')
              }))
        : [];

    return {
        title: String(raw.title || '').trim(),
        languageMode,
        allowedLanguages: finalLangs,
        defaultLanguage,
        inputFormat: String(raw.inputFormat || '').trim(),
        outputFormat: String(raw.outputFormat || '').trim(),
        constraints: String(raw.constraints || '').trim(),
        example: String(raw.example || '').trim(),
        explanation: String(raw.explanation || '').trim(),
        starterCodes: raw.starterCodes && typeof raw.starterCodes === 'object' ? raw.starterCodes : {},
        solutionCodes: raw.solutionCodes && typeof raw.solutionCodes === 'object' ? raw.solutionCodes : {},
        testCases
    };
};

const buildNormalizedQuestionFields = (body = {}) => {
    const {
        type,
        text,
        explanation,
        points,
        options,
        correctAnswer,
        correctAnswers,
        codingDetails
    } = body;

    let choices = [];
    let correctAnswerText = null;
    let normalizedCoding = undefined;

    if (type === 'single_correct' || type === 'mcq') {
        choices = (options || [])
            .map((opt) => (typeof opt === 'object' ? opt.text : opt))
            .filter((opt) => String(opt || '').trim() !== '')
            .map((opt, i) => ({
                id: `opt_${i}`,
                text: String(opt).trim(),
                isCorrect: String(opt).trim() === String(correctAnswer || '').trim()
            }));
    } else if (type === 'multiple_correct' || type === 'multiple') {
        const correctArr = Array.isArray(correctAnswers)
            ? correctAnswers.map((a) => String(a).trim())
            : [];
        choices = (options || [])
            .map((opt) => (typeof opt === 'object' ? opt.text : opt))
            .filter((opt) => String(opt || '').trim() !== '')
            .map((opt, i) => ({
                id: `opt_${i}`,
                text: String(opt).trim(),
                isCorrect: correctArr.includes(String(opt).trim())
            }));
    } else if (type === 'true_false') {
        choices = ['True', 'False'].map((opt, i) => ({
            id: `opt_${i}`,
            text: opt,
            isCorrect: opt.toLowerCase() === String(correctAnswer || '').trim().toLowerCase()
        }));
    } else if (type === 'fill_blank' || type === 'fill_blanks' || type === 'numeric') {
        correctAnswerText = correctAnswer !== undefined && correctAnswer !== null ? String(correctAnswer).trim() : '';
    } else if (type === 'coding') {
        normalizedCoding = sanitizeCodingDetails(codingDetails || {});
    }

    return {
        type,
        text: String(text || normalizedCoding?.title || '').trim(),
        explanation: String(explanation || normalizedCoding?.explanation || '').trim(),
        points: Math.max(1, Number(points) || (type === 'coding' ? 10 : 1)),
        correctAnswerText,
        options: { choices },
        codingDetails: normalizedCoding
    };
};

// GET /api/question-bank/catalog?collegeId=
// Directly lists all Question Banks (Course Name + College Code + Module Count + Live Question/Coding Counts)
exports.getBankCatalog = async (req, res) => {
    try {
        const match = {};
        let scopedCollege = null;

        if (req.user.role === 'college_admin' && req.user.collegeId) {
            match.collegeId = toObjectId(req.user.collegeId);
            scopedCollege = await College.findById(req.user.collegeId).select('name code').lean();
        } else if (req.user.role === 'trainer') {
            const allowed = getTrainerCollegeIds(req.user);
            if (req.query.collegeId && allowed.includes(String(req.query.collegeId))) {
                match.collegeId = toObjectId(req.query.collegeId);
                scopedCollege = await College.findById(req.query.collegeId).select('name code').lean();
            } else if (allowed.length === 1) {
                match.collegeId = toObjectId(allowed[0]);
                scopedCollege = await College.findById(allowed[0]).select('name code').lean();
            } else if (allowed.length > 1) {
                match.collegeId = { $in: allowed.map(toObjectId).filter(Boolean) };
            }
        } else if (req.query.collegeId) {
            const cid = toObjectId(req.query.collegeId);
            if (cid) {
                match.collegeId = cid;
                scopedCollege = await College.findById(cid).select('name code').lean();
            }
        }

        // Aggregate existing QuestionBank counts by (collegeId, courseId, bankName)
        const groupedByBank = await QuestionBank.aggregate([
            { $match: match },
            {
                $project: {
                    collegeId: 1,
                    courseId: 1,
                    type: 1,
                    resolvedBankName: {
                        $cond: [
                            { $or: [{ $eq: ['$bankName', null] }, { $eq: ['$bankName', ''] }, { $not: ['$bankName'] }] },
                            DEFAULT_BANK_NAME,
                            '$bankName'
                        ]
                    }
                }
            },
            {
                $group: {
                    _id: { collegeId: '$collegeId', courseId: '$courseId', bankName: '$resolvedBankName' },
                    totalQuestions: { $sum: 1 },
                    codingCount: { $sum: { $cond: [{ $eq: ['$type', 'coding'] }, 1, 0] } }
                }
            }
        ]);

        const countByKey = new Map();
        const banksByCourseKey = new Map();
        for (const row of groupedByBank) {
            const cKey = `${String(row._id?.collegeId || '')}:${String(row._id?.courseId || '')}`;
            const tot = row.totalQuestions || 0;
            const cod = row.codingCount || 0;
            const obj = Math.max(0, tot - cod);
            const prev = countByKey.get(cKey) || { totalQuestions: 0, codingCount: 0, objectiveCount: 0 };
            countByKey.set(cKey, {
                totalQuestions: prev.totalQuestions + tot,
                codingCount: prev.codingCount + cod,
                objectiveCount: prev.objectiveCount + obj
            });

            const list = banksByCourseKey.get(cKey) || [];
            list.push({
                bankName: row._id?.bankName || DEFAULT_BANK_NAME,
                totalQuestions: tot,
                objectiveCount: obj,
                codingCount: cod
            });
            banksByCourseKey.set(cKey, list);
        }

        // Also include courses in the scoped college (or all courses) so admins see every available course bank
        const courseQuery = match.collegeId ? { collegeId: match.collegeId } : {};
        const courses = await Course.find(courseQuery)
            .select('name code modulesCount collegeId')
            .populate('collegeId', 'name code')
            .sort({ name: 1 })
            .lean();

        const items = courses.map((cr) => {
            const colObj = cr.collegeId && typeof cr.collegeId === 'object' ? cr.collegeId : null;
            const colIdStr = colObj ? String(colObj._id) : String(cr.collegeId || '');
            const cKey = `${colIdStr}:${String(cr._id)}`;
            const stats = countByKey.get(cKey) || {
                totalQuestions: 0,
                codingCount: 0,
                objectiveCount: 0
            };
            const banks = (banksByCourseKey.get(cKey) || []).sort(
                (a, b) => b.totalQuestions - a.totalQuestions || a.bankName.localeCompare(b.bankName)
            );
            const collegeCode = colObj?.code || scopedCollege?.code || '';
            const collegeName = colObj?.name || scopedCollege?.name || '';
            return {
                courseId: String(cr._id),
                courseName: cr.name,
                courseCode: cr.code || '',
                modulesCount: Math.max(1, Number(cr.modulesCount) || 5),
                collegeId: colIdStr,
                collegeName,
                collegeCode,
                label: collegeCode
                    ? `[${collegeCode}] ${cr.name}${cr.code ? ` (${cr.code})` : ''}`
                    : `${cr.name}${cr.code ? ` (${cr.code})` : ''}`,
                totalQuestions: stats.totalQuestions,
                objectiveCount: stats.objectiveCount,
                codingCount: stats.codingCount,
                banks
            };
        });

        // Sort banks with questions first, then alphabetically
        items.sort((a, b) => b.totalQuestions - a.totalQuestions || a.label.localeCompare(b.label));

        const totals = items.reduce(
            (acc, it) => ({
                totalQuestions: acc.totalQuestions + it.totalQuestions,
                objectiveCount: acc.objectiveCount + it.objectiveCount,
                codingCount: acc.codingCount + it.codingCount
            }),
            { totalQuestions: 0, objectiveCount: 0, codingCount: 0 }
        );

        return res.json({
            success: true,
            college: scopedCollege ? { _id: String(scopedCollege._id), name: scopedCollege.name, code: scopedCollege.code } : null,
            totals,
            data: items
        });
    } catch (error) {
        return res.status(500).json({ success: false, error: error.message });
    }
};

// GET /api/question-bank/course-modules/:courseId?collegeId=
// Automatically returns the number of modules & module list for the selected course
exports.getCourseModules = async (req, res) => {
    try {
        const { courseId } = req.params;
        const course = await Course.findById(courseId)
            .select('name code modulesCount program materials')
            .lean();

        if (!course) {
            return res.status(404).json({ success: false, error: 'Course not found' });
        }

        const count = Math.max(1, Number(course.modulesCount) || 5);

        // Count existing questions per module for this course & college scope
        const match = { courseId: course._id };
        if (req.user.role === 'college_admin' && req.user.collegeId) {
            match.collegeId = toObjectId(req.user.collegeId);
        } else if (req.user.role === 'trainer') {
            const trainerCollegeIds = getTrainerCollegeIds(req.user).map(toObjectId).filter(Boolean);
            const requestedCid = req.query.collegeId ? toObjectId(req.query.collegeId) : null;
            if (requestedCid && trainerCollegeIds.some((id) => String(id) === String(requestedCid))) {
                match.collegeId = requestedCid;
            } else if (trainerCollegeIds.length > 0) {
                match.collegeId = { $in: trainerCollegeIds };
            }
        } else if (req.query.collegeId) {
            const cid = toObjectId(req.query.collegeId);
            if (cid) match.collegeId = cid;
        }

        const bankScopeMatch = { ...match };
        applyBankNameFilter(match, req.query.bankName);

        const [countsAgg, banksAgg] = await Promise.all([
            QuestionBank.aggregate([
                { $match: match },
                {
                    $group: {
                        _id: '$moduleNumber',
                        count: { $sum: 1 },
                        codingCount: {
                            $sum: { $cond: [{ $eq: ['$type', 'coding'] }, 1, 0] }
                        }
                    }
                }
            ]),
            QuestionBank.aggregate([
                { $match: bankScopeMatch },
                {
                    $project: {
                        type: 1,
                        resolvedBankName: {
                            $cond: [
                                { $or: [{ $eq: ['$bankName', null] }, { $eq: ['$bankName', ''] }, { $not: ['$bankName'] }] },
                                DEFAULT_BANK_NAME,
                                '$bankName'
                            ]
                        }
                    }
                },
                {
                    $group: {
                        _id: '$resolvedBankName',
                        totalQuestions: { $sum: 1 },
                        codingCount: { $sum: { $cond: [{ $eq: ['$type', 'coding'] }, 1, 0] } }
                    }
                },
                { $sort: { totalQuestions: -1, _id: 1 } }
            ])
        ]);

        const availableBanks = banksAgg.map((b) => ({
            bankName: b._id || DEFAULT_BANK_NAME,
            totalQuestions: b.totalQuestions || 0,
            codingCount: b.codingCount || 0,
            objectiveCount: Math.max(0, (b.totalQuestions || 0) - (b.codingCount || 0))
        }));
        const countMap = new Map(
            countsAgg.map((r) => [
                Number(r._id || 1),
                {
                    total: r.count,
                    coding: r.codingCount || 0,
                    objective: Math.max(0, r.count - (r.codingCount || 0))
                }
            ])
        );

        // Extract optional custom labels from course materials if present
        const materialLabelMap = new Map();
        (course.materials || []).forEach((m) => {
            if (!m?.module) return;
            const matchNum = String(m.module).match(/\d+/);
            if (matchNum) {
                const n = parseInt(matchNum[0], 10);
                if (n >= 1 && !materialLabelMap.has(n)) {
                    materialLabelMap.set(n, String(m.module).trim());
                }
            }
        });

        const modules = Array.from({ length: count }, (_, idx) => {
            const num = idx + 1;
            const stats = countMap.get(num) || { total: 0, coding: 0, objective: 0 };
            return {
                moduleNumber: num,
                label: materialLabelMap.get(num) || `Module ${num}`,
                questionCount: stats.total,
                objectiveCount: stats.objective,
                codingCount: stats.coding
            };
        });

        return res.json({
            success: true,
            data: {
                courseId: course._id,
                courseName: course.name,
                courseCode: course.code,
                modulesCount: count,
                modules,
                availableBanks
            }
        });
    } catch (error) {
        return res.status(500).json({ success: false, error: error.message });
    }
};

// GET /api/question-bank?collegeId=&courseId=&moduleNumber=&category=&subject=&topic=&difficulty=&bloomsLevel=&search=&page=1&limit=20
exports.getQuestions = async (req, res) => {
    try {
        const {
            collegeId,
            courseId,
            bankName,
            moduleNumber,
            modules,
            category,
            categories,
            includeProgramming,
            subject,
            topic,
            difficulty,
            bloomsLevel,
            search,
            page = 1,
            limit = 20
        } = req.query;

        const baseFilter = {};

        // College scoping
        if (req.user.role === 'college_admin') {
            baseFilter.collegeId = toObjectId(req.user.collegeId);
        } else if (req.user.role === 'trainer') {
            const allowed = getTrainerCollegeIds(req.user);
            if (collegeId && allowed.includes(String(collegeId))) {
                baseFilter.collegeId = toObjectId(collegeId);
            } else if (allowed.length > 0) {
                baseFilter.collegeId = { $in: allowed.map(toObjectId).filter(Boolean) };
            }
        } else if (collegeId) {
            const cid = toObjectId(collegeId);
            if (cid) baseFilter.collegeId = cid;
        }

        if (courseId) {
            const crId = toObjectId(courseId);
            if (crId) baseFilter.courseId = crId;
        }

        const bankListMatch = { ...baseFilter };
        applyBankNameFilter(baseFilter, bankName);
        if (modules && modules !== 'all') {
            const parsedMods = String(modules)
                .split(',')
                .map((m) => parseInt(m.trim(), 10))
                .filter((n) => Number.isFinite(n) && n >= 1);
            if (parsedMods.length > 0) {
                baseFilter.moduleNumber = { $in: parsedMods };
            }
        } else if (moduleNumber && moduleNumber !== 'all') {
            const modNum = parseInt(moduleNumber, 10);
            if (Number.isFinite(modNum) && modNum >= 1) {
                baseFilter.moduleNumber = modNum;
            }
        }
        if (subject) baseFilter.subject = { $regex: subject, $options: 'i' };
        if (topic) baseFilter.topic = { $regex: topic, $options: 'i' };
        if (difficulty) baseFilter.difficulty = difficulty;
        if (bloomsLevel) baseFilter.bloomsLevel = bloomsLevel;
        if (search) {
            baseFilter.$and = [
                ...(Array.isArray(baseFilter.$and) ? baseFilter.$and : []),
                {
                    $or: [
                        { text: { $regex: search, $options: 'i' } },
                        { bankName: { $regex: search, $options: 'i' } },
                        { 'codingDetails.title': { $regex: search, $options: 'i' } },
                        { topic: { $regex: search, $options: 'i' } },
                        { subject: { $regex: search, $options: 'i' } }
                    ]
                }
            ];
        }

        // Category & Programming Inclusion / Exclusion filter (applied after computing categoryCounts across baseFilter)
        const queryFilter = { ...baseFilter };
        const progMode = String(includeProgramming || '').toLowerCase();

        if (categories) {
            const requestedCats = String(categories)
                .split(',')
                .map((c) => c.trim())
                .filter((c) => CATEGORY_TYPE_MAP[c]);
            let allowedTypes = requestedCats.flatMap((c) => CATEGORY_TYPE_MAP[c]);
            if (progMode === 'false') {
                allowedTypes = allowedTypes.filter((t) => t !== 'coding');
            } else if (progMode === 'only') {
                allowedTypes = ['coding'];
            }
            if (allowedTypes.length > 0) {
                queryFilter.type = { $in: [...new Set(allowedTypes)] };
            } else {
                queryFilter.type = { $in: ['__none__'] };
            }
        } else if (progMode === 'only') {
            queryFilter.type = 'coding';
        } else if (category && category !== 'all' && CATEGORY_TYPE_MAP[category]) {
            if (progMode === 'false' && category === 'coding') {
                queryFilter.type = { $in: ['__none__'] };
            } else {
                queryFilter.type = { $in: CATEGORY_TYPE_MAP[category] };
            }
        } else if (progMode === 'false') {
            queryFilter.type = { $ne: 'coding' };
        }

        const pageNum = Math.max(1, parseInt(page, 10) || 1);
        const limitNum = Math.min(250, Math.max(1, parseInt(limit, 10) || 20));
        const skip = (pageNum - 1) * limitNum;

        const [questions, totalCount, typeBreakdown, subjects, topics, banksAgg] = await Promise.all([
            QuestionBank.find(queryFilter)
                .populate('collegeId', 'name code')
                .populate('courseId', 'name code modulesCount')
                .populate('importedFromCollegeId', 'name code')
                .populate('createdBy', 'firstName lastName')
                .sort({ createdAt: -1 })
                .skip(skip)
                .limit(limitNum)
                .lean(),
            QuestionBank.countDocuments(queryFilter),
            QuestionBank.aggregate([
                { $match: baseFilter },
                { $group: { _id: '$type', count: { $sum: 1 } } }
            ]),
            QuestionBank.distinct('subject', baseFilter.collegeId ? { collegeId: baseFilter.collegeId } : {}),
            QuestionBank.distinct('topic', baseFilter.collegeId ? { collegeId: baseFilter.collegeId } : {}),
            QuestionBank.aggregate([
                { $match: bankListMatch },
                {
                    $project: {
                        type: 1,
                        resolvedBankName: {
                            $cond: [
                                { $or: [{ $eq: ['$bankName', null] }, { $eq: ['$bankName', ''] }, { $not: ['$bankName'] }] },
                                DEFAULT_BANK_NAME,
                                '$bankName'
                            ]
                        }
                    }
                },
                {
                    $group: {
                        _id: '$resolvedBankName',
                        totalQuestions: { $sum: 1 },
                        codingCount: { $sum: { $cond: [{ $eq: ['$type', 'coding'] }, 1, 0] } }
                    }
                },
                { $sort: { totalQuestions: -1, _id: 1 } }
            ])
        ]);

        const availableBanks = banksAgg.map((b) => ({
            bankName: b._id || DEFAULT_BANK_NAME,
            totalQuestions: b.totalQuestions || 0,
            codingCount: b.codingCount || 0,
            objectiveCount: Math.max(0, (b.totalQuestions || 0) - (b.codingCount || 0))
        }));

        const rawTypeMap = new Map(typeBreakdown.map((r) => [r._id, r.count]));
        const sumTypes = (arr) => arr.reduce((acc, t) => acc + (rawTypeMap.get(t) || 0), 0);
        const categoryCounts = {
            all: typeBreakdown.reduce((acc, r) => acc + r.count, 0),
            sca: sumTypes(CATEGORY_TYPE_MAP.sca),
            mca: sumTypes(CATEGORY_TYPE_MAP.mca),
            fib: sumTypes(CATEGORY_TYPE_MAP.fib),
            numeric: sumTypes(CATEGORY_TYPE_MAP.numeric),
            true_false: sumTypes(CATEGORY_TYPE_MAP.true_false),
            coding: sumTypes(CATEGORY_TYPE_MAP.coding)
        };

        return res.json({
            success: true,
            count: questions.length,
            totalCount,
            totalPages: Math.max(1, Math.ceil(totalCount / limitNum)),
            currentPage: pageNum,
            data: questions.map((q) => ({ ...q, bankName: normalizeBankName(q.bankName) })),
            categoryCounts,
            filters: {
                subjects: subjects.filter(Boolean),
                topics: topics.filter(Boolean),
                banks: availableBanks
            }
        });
    } catch (error) {
        return res.status(500).json({ success: false, error: error.message });
    }
};

// POST /api/question-bank
exports.createQuestion = async (req, res) => {
    try {
        const {
            courseId,
            bankName,
            moduleNumber = 1,
            moduleName,
            subject,
            topic,
            difficulty,
            bloomsLevel,
            tags,
            imageUrl
        } = req.body;

        const collegeId = resolveScopedCollegeForWrite(req.user, req.body.collegeId);

        if (!collegeId) return res.status(400).json({ success: false, error: 'Please select a college first.' });
        if (!courseId) return res.status(400).json({ success: false, error: 'Course is required.' });

        const course = await Course.findById(courseId).select('name modulesCount').lean();
        if (!course) return res.status(404).json({ success: false, error: 'Selected course not found.' });

        const modNum = Math.max(1, parseInt(moduleNumber, 10) || 1);
        const normalized = buildNormalizedQuestionFields(req.body);

        if (!normalized.text) {
            return res.status(400).json({ success: false, error: 'Question text / description is required.' });
        }

        const question = await QuestionBank.create({
            collegeId,
            courseId,
            bankName: normalizeBankName(bankName),
            moduleNumber: modNum,
            moduleName: moduleName || `Module ${modNum}`,
            subject: (subject || '').trim() || course.name || `Module ${modNum}`,
            topic: (topic || '').trim(),
            difficulty: difficulty || 'medium',
            bloomsLevel: bloomsLevel || 'remember',
            ...normalized,
            tags: Array.isArray(tags) ? tags : [],
            imageUrl: imageUrl || undefined,
            createdBy: req.user._id
        });

        await logAudit(
            req,
            'CREATE_BANK_QUESTION',
            'QuestionBank',
            question._id,
            (normalized.codingDetails?.title || normalized.text).substring(0, 60)
        );
        return res.status(201).json({ success: true, data: question });
    } catch (error) {
        return res.status(400).json({ success: false, error: error.message });
    }
};

// PUT /api/question-bank/:id
exports.updateQuestion = async (req, res) => {
    try {
        const existing = await QuestionBank.findById(req.params.id);
        if (!existing) return res.status(404).json({ success: false, error: 'Question not found' });

        if (req.user.role === 'college_admin' && existing.collegeId?.toString() !== req.user.collegeId?.toString()) {
            return res.status(403).json({ success: false, error: 'Not authorized to edit another college question' });
        }
        if (req.user.role === 'trainer') {
            const allowed = getTrainerCollegeIds(req.user);
            if (allowed.length > 0 && !allowed.includes(existing.collegeId?.toString())) {
                return res.status(403).json({ success: false, error: 'Not authorized to edit another college question' });
            }
        }

        const normalized = buildNormalizedQuestionFields(req.body);
        const modNum = Math.max(1, parseInt(req.body.moduleNumber || existing.moduleNumber, 10) || 1);

        existing.courseId = req.body.courseId || existing.courseId;
        if (req.body.bankName !== undefined) {
            existing.bankName = normalizeBankName(req.body.bankName);
        }
        existing.moduleNumber = modNum;
        existing.moduleName = req.body.moduleName || `Module ${modNum}`;
        existing.subject = req.body.subject !== undefined ? String(req.body.subject).trim() : existing.subject;
        existing.topic = req.body.topic !== undefined ? String(req.body.topic).trim() : existing.topic;
        existing.difficulty = req.body.difficulty || existing.difficulty;
        existing.bloomsLevel = req.body.bloomsLevel || existing.bloomsLevel;
        existing.type = normalized.type || existing.type;
        existing.text = normalized.text || existing.text;
        existing.explanation = normalized.explanation;
        existing.points = normalized.points;
        existing.correctAnswerText = normalized.correctAnswerText;
        existing.options = normalized.options;
        existing.codingDetails = normalized.codingDetails;
        if (Array.isArray(req.body.tags)) existing.tags = req.body.tags;

        await existing.save();
        await logAudit(req, 'UPDATE_BANK_QUESTION', 'QuestionBank', existing._id, existing.text.substring(0, 50));
        return res.json({ success: true, data: existing });
    } catch (error) {
        return res.status(400).json({ success: false, error: error.message });
    }
};

// DELETE /api/question-bank/:id
exports.deleteQuestion = async (req, res) => {
    try {
        const question = await QuestionBank.findById(req.params.id);
        if (!question) return res.status(404).json({ success: false, error: 'Question not found' });

        if (req.user.role === 'college_admin' && question.collegeId?.toString() !== req.user.collegeId?.toString()) {
            return res.status(403).json({ success: false, error: 'Not authorized to delete another college question' });
        }
        if (req.user.role === 'trainer') {
            const allowed = getTrainerCollegeIds(req.user);
            if (allowed.length > 0 && !allowed.includes(question.collegeId?.toString())) {
                return res.status(403).json({ success: false, error: 'Not authorized to delete another college question' });
            }
        }

        await logAudit(req, 'DELETE_BANK_QUESTION', 'QuestionBank', question._id, question.text.substring(0, 50));
        await question.deleteOne();
        return res.json({ success: true, message: 'Question deleted from bank' });
    } catch (error) {
        return res.status(500).json({ success: false, error: error.message });
    }
};

// GET /api/question-bank/template/unified?courseId=&modules=1,2,3&includeProgramming=true|false
// Downloads ONE single-sheet Excel workbook covering the selected single or multiple modules (with programming in the SAME sheet if enabled)
exports.downloadUnifiedTemplate = async (req, res) => {
    try {
        const includeProgramming = String(req.query.includeProgramming || 'false').toLowerCase() === 'true';
        const rawModules = String(req.query.modules || '').trim();
        const selectedModules = rawModules
            ? rawModules.split(',').map((s) => parseInt(s.trim(), 10)).filter((n) => Number.isFinite(n) && n >= 1)
            : null;

        let courseName = 'Selected Course';
        let courseCode = 'Course';
        let modulesCount = 5;
        if (req.query.courseId) {
            const c = await Course.findById(req.query.courseId).select('name code modulesCount').lean();
            if (c) {
                courseName = c.name;
                courseCode = c.code || c.name;
                modulesCount = Math.max(1, Number(c.modulesCount) || 5);
            }
        }
        const buf = await buildUnifiedTemplateBuffer({
            courseName,
            modulesCount,
            selectedModules,
            includeProgramming
        });
        const safeCode = String(courseCode).replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 28);
        const modSuffix =
            selectedModules && selectedModules.length === 1
                ? `Module${selectedModules[0]}`
                : selectedModules && selectedModules.length < modulesCount
                ? `Modules_${selectedModules.join('-')}`
                : 'AllModules';
        const fileName = includeProgramming
            ? `QuestionBank_${safeCode}_${modSuffix}_WithProgramming.xlsx`
            : `QuestionBank_${safeCode}_${modSuffix}_Template.xlsx`;
        res.set({
            'Content-Type': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
            'Content-Disposition': `attachment; filename="${fileName}"`
        });
        return res.send(Buffer.from(buf));
    } catch (error) {
        return res.status(500).json({ success: false, error: error.message });
    }
};

// POST /api/question-bank/bulk-create
// Create multiple questions across ALL modules of a course in one save (Objective + Programming)
exports.bulkCreateQuestions = async (req, res) => {
    try {
        const { courseId, bankName, questions } = req.body || {};
        const resolvedBankName = normalizeBankName(bankName);
        const collegeId = resolveScopedCollegeForWrite(req.user, req.body?.collegeId);

        if (!collegeId) return res.status(400).json({ success: false, error: 'Target college is required.' });
        if (!courseId) return res.status(400).json({ success: false, error: 'Course is required.' });
        if (!Array.isArray(questions) || questions.length === 0) {
            return res.status(400).json({ success: false, error: 'Add at least one question to save.' });
        }

        const course = await Course.findById(courseId).select('name modulesCount').lean();
        if (!course) return res.status(404).json({ success: false, error: 'Selected course not found.' });

        const maxMods = Math.max(1, Number(course.modulesCount) || 5);
        const docs = [];
        const errors = [];

        questions.forEach((raw, idx) => {
            const modNum = Math.min(maxMods, Math.max(1, parseInt(raw.moduleNumber, 10) || 1));
            const normalized = buildNormalizedQuestionFields(raw);
            if (!normalized.text) {
                errors.push(`Item #${idx + 1} (Module ${modNum}): Question text / description is required.`);
                return;
            }
            docs.push({
                collegeId,
                courseId,
                bankName: normalizeBankName(raw.bankName || resolvedBankName),
                moduleNumber: modNum,
                moduleName: raw.moduleName || `Module ${modNum}`,
                subject: (raw.subject || '').trim() || course.name,
                topic: (raw.topic || '').trim(),
                difficulty: raw.difficulty || 'medium',
                bloomsLevel: raw.bloomsLevel || 'apply',
                ...normalized,
                tags: Array.isArray(raw.tags) ? raw.tags : [],
                createdBy: req.user._id
            });
        });

        if (docs.length === 0) {
            return res.status(400).json({
                success: false,
                error: errors[0] || 'No valid questions to save.',
                errors
            });
        }

        const inserted = await QuestionBank.insertMany(docs);
        const moduleBreakdown = {};
        let programmingCount = 0;
        let objectiveCount = 0;
        inserted.forEach((q) => {
            const k = `Module ${q.moduleNumber}`;
            moduleBreakdown[k] = (moduleBreakdown[k] || 0) + 1;
            if (q.type === 'coding') programmingCount += 1;
            else objectiveCount += 1;
        });

        await logAudit(
            req,
            'BULK_CREATE_ALL_MODULES_BANK',
            'QuestionBank',
            courseId,
            `${course.name}: created ${inserted.length} question(s) across ${Object.keys(moduleBreakdown).length} module(s)`
        );

        return res.status(201).json({
            success: true,
            message: `Saved ${inserted.length} question(s) across ${Object.keys(moduleBreakdown).length} module(s) of ${course.name}.`,
            insertedCount: inserted.length,
            objectiveCount,
            programmingCount,
            moduleBreakdown,
            errors
        });
    } catch (error) {
        return res.status(400).json({ success: false, error: error.message });
    }
};

// GET /api/question-bank/template/objective?courseId=
exports.downloadObjectiveTemplate = async (req, res) => {
    try {
        let courseName = 'Selected Course';
        let modulesCount = 5;
        if (req.query.courseId) {
            const c = await Course.findById(req.query.courseId).select('name modulesCount').lean();
            if (c) {
                courseName = c.name;
                modulesCount = Math.max(1, Number(c.modulesCount) || 5);
            }
        }
        const buf = await buildObjectiveTemplateBuffer(courseName, modulesCount);
        res.set({
            'Content-Type': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
            'Content-Disposition': 'attachment; filename="QuestionBank_Objective_Template.xlsx"'
        });
        return res.send(Buffer.from(buf));
    } catch (error) {
        return res.status(500).json({ success: false, error: error.message });
    }
};

// GET /api/question-bank/template/programming?courseId=
exports.downloadProgrammingTemplate = async (req, res) => {
    try {
        let courseName = 'Selected Course';
        let modulesCount = 5;
        if (req.query.courseId) {
            const c = await Course.findById(req.query.courseId).select('name modulesCount').lean();
            if (c) {
                courseName = c.name;
                modulesCount = Math.max(1, Number(c.modulesCount) || 5);
            }
        }
        const buf = await buildProgrammingTemplateBuffer(courseName, modulesCount);
        res.set({
            'Content-Type': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
            'Content-Disposition': 'attachment; filename="QuestionBank_Programming_Template.xlsx"'
        });
        return res.send(Buffer.from(buf));
    } catch (error) {
        return res.status(500).json({ success: false, error: error.message });
    }
};

// POST /api/question-bank/import-excel
exports.importQuestionsFromExcel = async (req, res) => {
    try {
        if (!req.file || !req.file.buffer) {
            return res.status(400).json({ success: false, error: 'Please upload an Excel (.xlsx) file.' });
        }

        const importKind = (req.body.importKind || 'objective').toLowerCase();
        const courseId = req.body.courseId;
        const resolvedBankName = normalizeBankName(req.body.bankName);
        const collegeId = resolveScopedCollegeForWrite(req.user, req.body.collegeId);
        const defaultModuleNumber = Math.max(1, parseInt(req.body.defaultModuleNumber || '1', 10) || 1);

        if (!collegeId) return res.status(400).json({ success: false, error: 'Target college is required.' });
        if (!courseId) return res.status(400).json({ success: false, error: 'Target course is required.' });

        const course = await Course.findById(courseId).select('name modulesCount').lean();
        if (!course) return res.status(404).json({ success: false, error: 'Selected course not found.' });

        const maxModules = Math.max(1, Number(course.modulesCount) || 5);
        const { parsed, errors } = await parseUnifiedWorkbook(req.file.buffer, {
            defaultModuleNumber,
            maxModules
        });

        if (parsed.length === 0) {
            return res.status(400).json({
                success: false,
                error: errors[0] || 'No valid questions found in the uploaded Excel file.',
                errors
            });
        }

        const docsToInsert = parsed.map((q) => ({
            collegeId,
            courseId,
            bankName: normalizeBankName(q.bankName || resolvedBankName),
            subject: course.name,
            bloomsLevel: 'apply',
            createdBy: req.user._id,
            ...q
        }));

        const inserted = await QuestionBank.insertMany(docsToInsert);

        const moduleBreakdown = {};
        let programmingCount = 0;
        let objectiveCount = 0;
        inserted.forEach((q) => {
            const k = `Module ${q.moduleNumber}`;
            moduleBreakdown[k] = (moduleBreakdown[k] || 0) + 1;
            if (q.type === 'coding') programmingCount += 1;
            else objectiveCount += 1;
        });

        await logAudit(
            req,
            'BULK_IMPORT_BANK_QUESTIONS',
            'QuestionBank',
            courseId,
            `${course.name} (${inserted.length} total: ${objectiveCount} objective, ${programmingCount} programming)`
        );

        return res.status(201).json({
            success: true,
            message: `Imported ${inserted.length} question(s) across ${Object.keys(moduleBreakdown).length} module(s) (${objectiveCount} objective, ${programmingCount} programming).`,
            insertedCount: inserted.length,
            objectiveCount,
            programmingCount,
            moduleBreakdown,
            skippedCount: errors.length,
            errors: errors.slice(0, 20)
        });
    } catch (error) {
        return res.status(400).json({ success: false, error: error.message });
    }
};

// GET /api/question-bank/cross-college/preview
// Allows OPS Admin and Admin to browse & preview questions from OTHER colleges before importing
exports.previewCrossCollegeBank = async (req, res) => {
    try {
        const {
            sourceCollegeId,
            excludeCollegeId,
            courseId,
            moduleNumber,
            category,
            search,
            limit = 80
        } = req.query;

        // Fetch colleges with total QuestionBank counts
        const [colleges, collegeCountsAgg] = await Promise.all([
            College.find({ status: 'active' }).select('name code').sort({ name: 1 }).lean(),
            QuestionBank.aggregate([
                { $group: { _id: '$collegeId', count: { $sum: 1 } } }
            ])
        ]);

        const countByCollege = new Map(
            collegeCountsAgg.map((r) => [String(r._id || ''), r.count])
        );

        const excludeId = req.user.role === 'college_admin'
            ? String(req.user.collegeId || '')
            : String(excludeCollegeId || '');

        const availableSourceColleges = colleges
            .filter((c) => String(c._id) !== excludeId)
            .map((c) => ({
                _id: c._id,
                name: c.name,
                code: c.code,
                questionCount: countByCollege.get(String(c._id)) || 0
            }));

        if (!sourceCollegeId) {
            return res.json({
                success: true,
                colleges: availableSourceColleges,
                data: [],
                totalCount: 0
            });
        }

        const filter = { collegeId: toObjectId(sourceCollegeId) };
        if (courseId) {
            const crId = toObjectId(courseId);
            if (crId) filter.courseId = crId;
        }
        if (moduleNumber && moduleNumber !== 'all') {
            const mn = parseInt(moduleNumber, 10);
            if (Number.isFinite(mn) && mn >= 1) filter.moduleNumber = mn;
        }
        if (category && category !== 'all' && CATEGORY_TYPE_MAP[category]) {
            filter.type = { $in: CATEGORY_TYPE_MAP[category] };
        }
        if (search) {
            filter.$or = [
                { text: { $regex: search, $options: 'i' } },
                { 'codingDetails.title': { $regex: search, $options: 'i' } },
                { topic: { $regex: search, $options: 'i' } }
            ];
        }

        const maxLimit = Math.min(200, Math.max(10, parseInt(limit, 10) || 80));
        const [questions, totalCount] = await Promise.all([
            QuestionBank.find(filter)
                .populate('courseId', 'name code modulesCount')
                .populate('collegeId', 'name code')
                .sort({ createdAt: -1 })
                .limit(maxLimit)
                .lean(),
            QuestionBank.countDocuments(filter)
        ]);

        return res.json({
            success: true,
            colleges: availableSourceColleges,
            totalCount,
            data: questions
        });
    } catch (error) {
        return res.status(500).json({ success: false, error: error.message });
    }
};

// POST /api/question-bank/cross-college/import
// Clones selected (or filtered) questions from another college into targetCollegeId
exports.importFromOtherCollege = async (req, res) => {
    try {
        const {
            sourceCollegeId,
            targetCollegeId: reqTargetCollegeId,
            targetCourseId,
            targetBankName,
            targetModuleNumber,
            questionIds,
            importAllMatching = false,
            courseId,
            bankName,
            moduleNumber,
            category
        } = req.body || {};

        const targetCollegeId = req.user.role === 'college_admin'
            ? req.user.collegeId
            : (reqTargetCollegeId || req.user.collegeId);

        if (!sourceCollegeId) {
            return res.status(400).json({ success: false, error: 'Source college is required.' });
        }
        if (!targetCollegeId) {
            return res.status(400).json({ success: false, error: 'Target college is required.' });
        }
        if (String(sourceCollegeId) === String(targetCollegeId)) {
            return res.status(400).json({ success: false, error: 'Source and target college must be different.' });
        }

        let sourceQuestions = [];
        if (Array.isArray(questionIds) && questionIds.length > 0 && !importAllMatching) {
            sourceQuestions = await QuestionBank.find({
                _id: { $in: questionIds },
                collegeId: toObjectId(sourceCollegeId)
            }).lean();
        } else if (importAllMatching) {
            const filter = { collegeId: toObjectId(sourceCollegeId) };
            if (courseId) filter.courseId = toObjectId(courseId);
            applyBankNameFilter(filter, bankName);
            if (moduleNumber && moduleNumber !== 'all') filter.moduleNumber = parseInt(moduleNumber, 10);
            if (category && category !== 'all' && CATEGORY_TYPE_MAP[category]) {
                filter.type = { $in: CATEGORY_TYPE_MAP[category] };
            }
            sourceQuestions = await QuestionBank.find(filter).limit(500).lean();
        }

        if (sourceQuestions.length === 0) {
            return res.status(404).json({ success: false, error: 'No matching questions selected to import.' });
        }

        // Prevent exact duplicate re-imports from the same sourceQuestionId into the same target college
        const existingImported = await QuestionBank.find({
            collegeId: toObjectId(targetCollegeId),
            sourceQuestionId: { $in: sourceQuestions.map((q) => q._id) }
        })
            .select('sourceQuestionId')
            .lean();
        const existingSourceSet = new Set(existingImported.map((e) => String(e.sourceQuestionId)));

        const overrideMod = targetModuleNumber ? Math.max(1, parseInt(targetModuleNumber, 10)) : null;

        const clonedDocs = [];
        let skippedDuplicates = 0;

        for (const sq of sourceQuestions) {
            if (existingSourceSet.has(String(sq._id))) {
                skippedDuplicates += 1;
                continue;
            }
            const finalModNum = overrideMod || sq.moduleNumber || 1;
            clonedDocs.push({
                collegeId: targetCollegeId,
                courseId: targetCourseId || sq.courseId,
                bankName: normalizeBankName(targetBankName || sq.bankName),
                moduleNumber: finalModNum,
                moduleName: overrideMod ? `Module ${finalModNum}` : (sq.moduleName || `Module ${finalModNum}`),
                subject: sq.subject || '',
                topic: sq.topic || '',
                difficulty: sq.difficulty || 'medium',
                bloomsLevel: sq.bloomsLevel || 'remember',
                type: sq.type,
                text: sq.text,
                explanation: sq.explanation || '',
                points: sq.points || 1,
                correctAnswerText: sq.correctAnswerText ?? null,
                options: sq.options || { choices: [] },
                codingDetails: sq.type === 'coding' ? sq.codingDetails : undefined,
                imageUrl: sq.imageUrl,
                tags: Array.isArray(sq.tags) ? sq.tags : [],
                importedFromCollegeId: sourceCollegeId,
                sourceQuestionId: sq._id,
                createdBy: req.user._id
            });
        }

        const inserted = clonedDocs.length > 0 ? await QuestionBank.insertMany(clonedDocs) : [];

        const [srcCollege, dstCollege] = await Promise.all([
            College.findById(sourceCollegeId).select('name').lean(),
            College.findById(targetCollegeId).select('name').lean()
        ]);

        await logAudit(
            req,
            'IMPORT_CROSS_COLLEGE_BANK',
            'QuestionBank',
            targetCollegeId,
            `Imported ${inserted.length} questions from ${srcCollege?.name || 'Source'} to ${dstCollege?.name || 'Target'}`
        );

        return res.status(201).json({
            success: true,
            message:
                inserted.length > 0
                    ? `Imported ${inserted.length} question(s) from ${srcCollege?.name || 'selected college'}${skippedDuplicates ? ` (${skippedDuplicates} already existed)` : ''}.`
                    : `All ${skippedDuplicates} selected question(s) already exist in the target college bank.`,
            importedCount: inserted.length,
            skippedDuplicates
        });
    } catch (error) {
        return res.status(500).json({ success: false, error: error.message });
    }
};

// POST /api/question-bank/import-to-exam
// Copy selected bank questions (including Programming codingDetails!) into a specific exam
exports.importToExam = async (req, res) => {
    try {
        const { examId, questionIds } = req.body;
        if (!examId || !questionIds?.length) {
            return res.status(400).json({ success: false, error: 'examId and questionIds are required' });
        }

        const bankQuestions = await QuestionBank.find({ _id: { $in: questionIds } }).lean();
        if (bankQuestions.length === 0) {
            return res.status(404).json({ success: false, error: 'No matching questions found in bank' });
        }

        const lastQuestion = await Question.findOne({ examId }).sort({ order: -1 }).lean();
        let startOrder = lastQuestion ? lastQuestion.order + 1 : 0;

        const examQuestions = bankQuestions.map((bq, idx) => ({
            examId,
            type: bq.type,
            text: bq.text,
            points: bq.points,
            order: startOrder + idx,
            correctAnswerText: bq.correctAnswerText,
            options: bq.options,
            codingDetails: bq.type === 'coding' ? bq.codingDetails : undefined,
            imageUrl: bq.imageUrl,
            metadata: {
                topic: bq.topic || bq.moduleName,
                difficulty: bq.difficulty
            }
        }));

        const inserted = await Question.insertMany(examQuestions);

        await logAudit(req, 'IMPORT_BANK_QUESTIONS', 'Exam', examId, `Imported ${inserted.length} questions from bank`);

        return res.json({
            success: true,
            message: `${inserted.length} question(s) imported into exam`,
            imported: inserted.length
        });
    } catch (error) {
        return res.status(500).json({ success: false, error: error.message });
    }
};

// GET /api/question-bank/stats
exports.getBankStats = async (req, res) => {
    try {
        const filter = {};
        if (req.user.role === 'college_admin') {
            filter.collegeId = toObjectId(req.user.collegeId);
        } else if (req.user.role === 'trainer') {
            const trainerCollegeIds = getTrainerCollegeIds(req.user).map(toObjectId).filter(Boolean);
            const requestedCid = req.query.collegeId ? toObjectId(req.query.collegeId) : null;
            if (requestedCid && trainerCollegeIds.some((id) => String(id) === String(requestedCid))) {
                filter.collegeId = requestedCid;
            } else if (trainerCollegeIds.length > 0) {
                filter.collegeId = { $in: trainerCollegeIds };
            }
        } else if (req.query.collegeId) {
            const cid = toObjectId(req.query.collegeId);
            if (cid) filter.collegeId = cid;
        }
        if (req.query.courseId) {
            const crId = toObjectId(req.query.courseId);
            if (crId) filter.courseId = crId;
        }

        const [total, byDifficulty, byType, byCourse] = await Promise.all([
            QuestionBank.countDocuments(filter),
            QuestionBank.aggregate([
                { $match: filter },
                { $group: { _id: '$difficulty', count: { $sum: 1 } } }
            ]),
            QuestionBank.aggregate([
                { $match: filter },
                { $group: { _id: '$type', count: { $sum: 1 } } }
            ]),
            QuestionBank.aggregate([
                { $match: filter },
                { $lookup: { from: 'courses', localField: 'courseId', foreignField: '_id', as: 'course' } },
                { $unwind: { path: '$course', preserveNullAndEmptyArrays: true } },
                { $group: { _id: { id: '$courseId', name: '$course.name' }, count: { $sum: 1 } } },
                { $sort: { count: -1 } },
                { $limit: 10 }
            ])
        ]);

        const typeMap = new Map(byType.map((r) => [r._id, r.count]));
        const sumTypes = (arr) => arr.reduce((acc, t) => acc + (typeMap.get(t) || 0), 0);

        return res.json({
            success: true,
            data: {
                total,
                byDifficulty,
                byCourse,
                byCategory: {
                    sca: sumTypes(CATEGORY_TYPE_MAP.sca),
                    mca: sumTypes(CATEGORY_TYPE_MAP.mca),
                    fib: sumTypes(CATEGORY_TYPE_MAP.fib),
                    numeric: sumTypes(CATEGORY_TYPE_MAP.numeric),
                    true_false: sumTypes(CATEGORY_TYPE_MAP.true_false),
                    coding: sumTypes(CATEGORY_TYPE_MAP.coding)
                }
            }
        });
    } catch (error) {
        return res.status(500).json({ success: false, error: error.message });
    }
};
