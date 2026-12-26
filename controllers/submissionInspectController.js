const Student = require('../models/Student');
const User = require('../models/User');
const Batch = require('../models/Batch');
const StudentAttempt = require('../models/StudentAttempt');
const PracticeAttempt = require('../models/PracticeAttempt');
const Question = require('../models/Question');
const AuditLog = require('../models/AuditLog');
const TrainingLog = require('../models/TrainingLog');
const UserActivityLog = require('../models/UserActivityLog');
const {
    buildExamAttemptScript,
    buildPracticeAttemptScript,
    generateSubmissionPdfBuffer
} = require('../utils/submissionScriptGenerator');
const { summarizeDevice } = require('../utils/activityLogger');

const escapeRegex = (val = '') => String(val).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

// Verify trainer can only inspect students in their assigned batches
const assertStudentScope = async (req, studentRollOrId, isById = false) => {
    if (req.user?.role !== 'trainer') return true;
    const query = isById
        ? { _id: studentRollOrId }
        : { usn: { $regex: new RegExp(`^${escapeRegex(studentRollOrId)}$`, 'i') } };
    const student = await Student.findOne(query).select('batchId').lean();
    if (!student?.batchId) return false;
    const trainerBatch = await Batch.findOne({ _id: student.batchId, trainerId: req.user._id }).lean();
    return Boolean(trainerBatch);
};

// Shared loader for both view & download endpoints
const loadAttemptScript = async (req, attemptId, kind = 'exam') => {
    if (kind === 'practice') {
        const attempt = await PracticeAttempt.findById(attemptId)
            .populate('practiceExamId', 'title description durationMinutes totalMarks')
            .populate('categoryId', 'name')
            .populate({
                path: 'studentId',
                select: 'name usn department email mobile collegeId batchId',
                populate: { path: 'collegeId', select: 'name code' }
            })
            .lean();

        if (!attempt) return { status: 404, error: 'Practice exam attempt not found' };
        const allowed = await assertStudentScope(req, attempt.studentId?._id || attempt.studentId, true);
        if (!allowed) return { status: 403, error: 'Not authorized to inspect this student attempt' };

        return { status: 200, script: buildPracticeAttemptScript(attempt, attempt.studentId) };
    }

    const attempt = await StudentAttempt.findById(attemptId)
        .populate('examId', 'title totalMarks passingPercentage duration courseId sections')
        .lean();

    if (!attempt) return { status: 404, error: 'Exam attempt not found' };

    const allowed = await assertStudentScope(req, attempt.studentDetails?.rollNumber || '', false);
    if (!allowed) return { status: 403, error: 'Not authorized to inspect this student attempt' };

    let questions = [];
    if (Array.isArray(attempt.assignedQuestions) && attempt.assignedQuestions.length > 0) {
        const unordered = await Question.find({ _id: { $in: attempt.assignedQuestions } }).lean();
        const byId = new Map(unordered.map((q) => [q._id.toString(), q]));
        questions = attempt.assignedQuestions.map((qid) => byId.get(qid.toString())).filter(Boolean);
    } else if (attempt.examId?._id) {
        questions = await Question.find({ examId: attempt.examId._id }).sort({ sectionIndex: 1, order: 1 }).lean();
    }

    return { status: 200, script: buildExamAttemptScript(attempt, attempt.examId, questions) };
};

// @desc    View full exam/practice attempt script (exact MCQ answers + exact Coding source code)
// @route   GET /api/admin/attempts/:attemptId/script?kind=exam|practice
exports.getAttemptScript = async (req, res) => {
    try {
        const kind = req.query.kind === 'practice' ? 'practice' : 'exam';
        const result = await loadAttemptScript(req, req.params.attemptId, kind);
        if (result.status !== 200) {
            return res.status(result.status).json({ success: false, error: result.error });
        }
        return res.json({ success: true, data: result.script });
    } catch (error) {
        console.error('getAttemptScript error:', error);
        return res.status(500).json({ success: false, error: error.message });
    }
};

// @desc    Download complete exam/practice submission script as PDF or JSON
// @route   GET /api/admin/attempts/:attemptId/download?kind=exam|practice&format=pdf|json
exports.downloadAttemptScript = async (req, res) => {
    try {
        const kind = req.query.kind === 'practice' ? 'practice' : 'exam';
        const format = (req.query.format || 'pdf').toLowerCase();
        const result = await loadAttemptScript(req, req.params.attemptId, kind);
        if (result.status !== 200) {
            return res.status(result.status).json({ success: false, error: result.error });
        }

        const script = result.script;
        const safeRoll = String(script.student.rollNumber || 'student').replace(/[^a-zA-Z0-9_-]/g, '_');
        const safeExam = String(script.examTitle || 'exam').replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 40);

        if (format === 'json') {
            const payload = JSON.stringify(script, null, 2);
            res.set({
                'Content-Type': 'application/json; charset=utf-8',
                'Content-Disposition': `attachment; filename="${safeRoll}_${safeExam}_script.json"`
            });
            return res.send(payload);
        }

        const pdfBuffer = await generateSubmissionPdfBuffer(script);
        res.set({
            'Content-Type': 'application/pdf',
            'Content-Disposition': `attachment; filename="${safeRoll}_${safeExam}_script.pdf"`,
            'Content-Length': pdfBuffer.length
        });
        return res.send(pdfBuffer);
    } catch (error) {
        console.error('downloadAttemptScript error:', error);
        return res.status(500).json({ success: false, error: error.message });
    }
};

// Shared builder for a user's unified chronological activity log
const collectUserActivityLogs = async (req, entityType, id, { category = 'all', search = '', limit = 150 } = {}) => {
    const isTrainer = req.user?.role === 'trainer';

    if (entityType === 'student') {
        const student = await Student.findById(id).select('name usn mobile email batchId collegeId createdAt').lean();
        if (!student) return { status: 404, error: 'Student not found' };

        if (isTrainer) {
            const allowed = await assertStudentScope(req, student._id, true);
            if (!allowed) return { status: 403, error: 'Not authorized to inspect logs outside your assigned batches' };
        }

        const logFilter = {
            actorType: 'student',
            $or: [
                { actorId: student._id },
                ...(student.usn ? [{ actorIdentifier: { $regex: new RegExp(`^${escapeRegex(student.usn)}$`, 'i') } }] : [])
            ]
        };
        if (category && category !== 'all') logFilter.category = category;

        const [rawLogs, realAttempts, practiceAttempts] = await Promise.all([
            UserActivityLog.find(logFilter).sort({ createdAt: -1 }).limit(limit).lean(),
            category === 'all' || category === 'exam'
                ? StudentAttempt.find({
                      'studentDetails.rollNumber': { $regex: new RegExp(`^${escapeRegex(student.usn || '')}$`, 'i') }
                  })
                      .populate('examId', 'title totalMarks')
                      .sort({ createdAt: -1 })
                      .limit(30)
                      .lean()
                : [],
            category === 'all' || category === 'practice'
                ? PracticeAttempt.find({ studentId: student._id })
                      .populate('practiceExamId', 'title')
                      .populate('categoryId', 'name')
                      .sort({ createdAt: -1 })
                      .limit(30)
                      .lean()
                : []
        ]);

        const loggedAttemptIds = new Set(
            rawLogs.map((l) => l.metadata?.attemptId?.toString()).filter(Boolean)
        );

        const unified = rawLogs.map((l) => ({
            _id: l._id.toString(),
            category: l.category || 'other',
            action: l.action,
            summary: l.summary || l.action,
            method: l.method || 'EVENT',
            path: l.path || '',
            statusCode: l.statusCode || 200,
            ipAddress: l.ipAddress || '',
            device: l.metadata?.device || summarizeDevice(l.userAgent),
            metadata: l.metadata || {},
            createdAt: l.createdAt
        }));

        // Backfill historical exam attempts not yet captured in UserActivityLog
        realAttempts.forEach((a) => {
            if (loggedAttemptIds.has(a._id.toString())) return;
            const vTotal =
                (a.violations?.tabSwitches || 0) +
                (a.violations?.fullScreenExits || 0) +
                (a.violations?.copyAttempts || 0) +
                (a.violations?.windowBlurs || 0);
            unified.push({
                _id: `exam_${a._id}`,
                category: 'exam',
                action: a.status === 'completed' ? 'SUBMIT_EXAM' : 'START_EXAM',
                summary:
                    a.status === 'completed'
                        ? `Completed "${a.examId?.title || 'Assessment'}" — Score: ${a.totalScore}/${a.examId?.totalMarks || 0} (${Number(a.percentage || 0).toFixed(1)}% · ${String(a.result || '').toUpperCase()})${vTotal ? ` · ${vTotal} proctor flag(s)` : ''}`
                        : `Started "${a.examId?.title || 'Assessment'}"`,
                method: 'POST',
                path: '/api/exam/submit',
                statusCode: 200,
                ipAddress: a.ipAddress || '',
                device: summarizeDevice(a.userAgent),
                metadata: { attemptId: a._id, kind: 'exam', score: a.totalScore, percentage: a.percentage },
                createdAt: a.completedAt || a.startedAt || a.createdAt
            });
        });

        practiceAttempts.forEach((p) => {
            unified.push({
                _id: `practice_${p._id}`,
                category: 'practice',
                action: 'SUBMIT_PRACTICE_EXAM',
                summary: `Completed Practice Exam "${p.categoryId?.name ? `${p.categoryId.name} · ` : ''}${p.practiceExamId?.title || 'Practice'}" — Score: ${p.score}/${p.totalMarks} (${Number(p.percentage || 0).toFixed(1)}%)`,
                method: 'POST',
                path: '/api/practice-exams/submit',
                statusCode: 200,
                ipAddress: '',
                device: 'Student Portal',
                metadata: { attemptId: p._id, kind: 'practice', score: p.score, percentage: p.percentage },
                createdAt: p.completedAt || p.createdAt
            });
        });

        unified.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));

        const q = String(search || '').trim().toLowerCase();
        const filtered = q
            ? unified.filter(
                  (l) =>
                      l.action?.toLowerCase().includes(q) ||
                      l.summary?.toLowerCase().includes(q) ||
                      l.path?.toLowerCase().includes(q) ||
                      l.category?.toLowerCase().includes(q) ||
                      l.ipAddress?.toLowerCase().includes(q)
              )
            : unified;

        return {
            status: 200,
            actor: { name: student.name, identifier: student.usn || student.mobile || '', role: 'student' },
            logs: filtered.slice(0, limit)
        };
    }

    // Trainer or Admin/Staff logs
    if (isTrainer) {
        return { status: 403, error: 'Trainers can only inspect student logs in their assigned batches' };
    }

    const userDoc = await User.findById(id).select('firstName lastName username email phone employeeId role lastLogin').lean();
    if (!userDoc) return { status: 404, error: 'User not found' };

    const fullName = `${userDoc.firstName || ''} ${userDoc.lastName || ''}`.trim() || userDoc.username || userDoc.email || 'User';

    const logFilter = { actorType: 'user', actorId: userDoc._id };
    if (category && category !== 'all') logFilter.category = category;

    const [rawLogs, auditLogs, trainingLogs] = await Promise.all([
        UserActivityLog.find(logFilter).sort({ createdAt: -1 }).limit(limit).lean(),
        ['all', 'admin', 'exam', 'practice'].includes(category)
            ? AuditLog.find({ userId: userDoc._id }).sort({ createdAt: -1 }).limit(80).lean()
            : [],
        category === 'all' || category === 'attendance'
            ? TrainingLog.find({ trainerId: userDoc._id }).sort({ createdAt: -1 }).limit(30).lean()
            : []
    ]);

    const unified = rawLogs.map((l) => ({
        _id: l._id.toString(),
        category: l.category || 'admin',
        action: l.action,
        summary: l.summary || l.action,
        method: l.method || 'EVENT',
        path: l.path || '',
        statusCode: l.statusCode || 200,
        ipAddress: l.ipAddress || '',
        device: l.metadata?.device || summarizeDevice(l.userAgent),
        metadata: l.metadata || {},
        createdAt: l.createdAt
    }));

    auditLogs.forEach((al) => {
        const targetLower = String(al.targetType || '').toLowerCase();
        const actionUpper = String(al.action || '').toUpperCase();
        let auditCat = 'admin';
        if (targetLower.includes('practice') || actionUpper.includes('PRACTICE')) {
            auditCat = 'practice';
        } else if (targetLower.includes('exam') || targetLower.includes('question') || actionUpper.includes('EXAM') || actionUpper.includes('BANK')) {
            auditCat = 'exam';
        }
        if (category !== 'all' && category !== auditCat && !(category === 'admin' && auditCat === 'admin')) {
            return;
        }
        unified.push({
            _id: `audit_${al._id}`,
            category: auditCat,
            action: al.action,
            summary: `${al.action.replace(/_/g, ' ')} — ${al.targetType}${al.targetName ? `: ${al.targetName}` : ''}`,
            method: 'AUDIT',
            path: `/audit/${targetLower}`,
            statusCode: 200,
            ipAddress: al.ipAddress || '',
            device: summarizeDevice(al.userAgent),
            metadata: al.details || {},
            createdAt: al.createdAt
        });
    });

    trainingLogs.forEach((tl) => {
        unified.push({
            _id: `tlog_${tl._id}`,
            category: 'attendance',
            action: 'TRAINING_LOG',
            summary: `Logged training session: ${tl.topic || tl.module || 'Batch Session'}`,
            method: 'POST',
            path: '/api/trainer/training-logs',
            statusCode: 200,
            ipAddress: '',
            device: 'Trainer Console',
            metadata: { duration: tl.duration },
            createdAt: tl.createdAt || tl.date
        });
    });

    unified.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));

    const q = String(search || '').trim().toLowerCase();
    const filtered = q
        ? unified.filter(
              (l) =>
                  l.action?.toLowerCase().includes(q) ||
                  l.summary?.toLowerCase().includes(q) ||
                  l.path?.toLowerCase().includes(q) ||
                  l.category?.toLowerCase().includes(q) ||
                  l.ipAddress?.toLowerCase().includes(q)
          )
        : unified;

    return {
        status: 200,
        actor: {
            name: fullName,
            identifier: userDoc.employeeId || userDoc.email || userDoc.phone || '',
            role: userDoc.role
        },
        logs: filtered.slice(0, limit)
    };
};

// @desc    Get complete chronological activity logs for any user in Search User
// @route   GET /api/admin/search-users/:entityType/:id/activity
exports.getUserActivityLogs = async (req, res) => {
    try {
        const { entityType, id } = req.params;
        const { category = 'all', search = '', limit = '150' } = req.query;
        const result = await collectUserActivityLogs(req, entityType, id, {
            category,
            search,
            limit: Math.min(300, Math.max(10, parseInt(limit, 10) || 150))
        });
        if (result.status !== 200) {
            return res.status(result.status).json({ success: false, error: result.error });
        }
        return res.json({
            success: true,
            actor: result.actor,
            total: result.logs.length,
            data: result.logs
        });
    } catch (error) {
        console.error('getUserActivityLogs error:', error);
        return res.status(500).json({ success: false, error: error.message });
    }
};

// @desc    Download complete user activity trail as CSV
// @route   GET /api/admin/search-users/:entityType/:id/activity/download
exports.downloadUserActivityCsv = async (req, res) => {
    try {
        const { entityType, id } = req.params;
        const { category = 'all', search = '' } = req.query;
        const result = await collectUserActivityLogs(req, entityType, id, {
            category,
            search,
            limit: 500
        });
        if (result.status !== 200) {
            return res.status(result.status).json({ success: false, error: result.error });
        }

        const csvEscape = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`;
        const header = ['Timestamp', 'Category', 'Action', 'Summary', 'Method', 'Path', 'Status', 'IP Address', 'Device'].join(',');
        const rows = result.logs.map((l) =>
            [
                l.createdAt ? new Date(l.createdAt).toLocaleString('en-IN') : '',
                l.category,
                l.action,
                l.summary,
                l.method,
                l.path,
                l.statusCode,
                l.ipAddress,
                l.device
            ]
                .map(csvEscape)
                .join(',')
        );
        const csv = [header, ...rows].join('\r\n');
        const safeId = String(result.actor.identifier || result.actor.name || 'user').replace(/[^a-zA-Z0-9_-]/g, '_');

        res.set({
            'Content-Type': 'text/csv; charset=utf-8',
            'Content-Disposition': `attachment; filename="${safeId}_activity_logs.csv"`
        });
        return res.send(csv);
    } catch (error) {
        console.error('downloadUserActivityCsv error:', error);
        return res.status(500).json({ success: false, error: error.message });
    }
};
