const jwt = require('jsonwebtoken');
const mongoose = require('mongoose');
const SqlLabConfig = require('../models/SqlLabConfig');
const { ALL_SQL_MODULES, ALL_DATASETS } = require('../models/SqlLabConfig');
const SqlLabAccess = require('../models/SqlLabAccess');
const SqlLabAssignment = require('../models/SqlLabAssignment');
const SqlLabSubmission = require('../models/SqlLabSubmission');
const SqlLabProgress = require('../models/SqlLabProgress');
const User = require('../models/User');
const Student = require('../models/Student');
const College = require('../models/College');
const Course = require('../models/Course');
const Batch = require('../models/Batch');
const { SQL_LAB_DATASETS } = require('../data/sqlLabDatasets');
const { SQL_MODULES, SQL_PRACTICE_EXERCISES, getExerciseById } = require('../data/sqlLabCurriculum');
const { evaluateSqlSubmission } = require('../utils/sqlLabEvaluator');
const { logAudit } = require('../utils/auditHelper');

const GLOBAL_CONFIG_ROLES = ['super_admin', 'ops_admin'];
const ACCESS_MANAGE_ROLES = ['super_admin', 'ops_admin', 'ast_ops_admin', 'college_admin'];
const ASSIGNMENT_MANAGE_ROLES = ['super_admin', 'ops_admin', 'ast_ops_admin', 'college_admin', 'trainer'];

const toObjId = (val) => {
    if (!val) return null;
    try {
        return new mongoose.Types.ObjectId(String(val));
    } catch {
        return null;
    }
};

const emitDataUpdated = (req, resource, action, data = {}) => {
    try {
        const io = req.app?.get('socketio');
        if (!io) return;
        io.emit('data_updated', { resource, action, data, timestamp: new Date() });
    } catch (err) {
        console.error('Socket emit failed:', err.message);
    }
};

/* ─────────────────── Auth & RBAC Middleware ─────────────────── */
const protectSqlActor = async (req, res, next) => {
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
            return next();
        }

        return res.status(401).json({ success: false, error: 'Account not found' });
    } catch {
        return res.status(401).json({ success: false, error: 'Not authorized, token failed' });
    }
};

const requireRoles = (roles) => (req, res, next) => {
    if (req.actorType !== 'staff' || !roles.includes(req.user?.role)) {
        return res.status(403).json({
            success: false,
            error: 'You do not have permission to perform this SQL Lab management action.'
        });
    }
    return next();
};

const getOrCreateGlobalConfig = async () => {
    let cfg = await SqlLabConfig.findOne({ singletonKey: 'global' }).lean();
    if (!cfg) {
        const created = await SqlLabConfig.create({ singletonKey: 'global' });
        cfg = created.toObject();
    }
    return cfg;
};

/* ─────────────────── Hierarchical Access Resolution (Global -> Course -> Batch -> Student) ─────────────────── */
const resolveStudentSqlAccess = async (student) => {
    const globalCfg = await getOrCreateGlobalConfig();

    const batch = student.batchId
        ? await Batch.findById(student.batchId).select('_id batchName collegeId courseId').lean()
        : null;
    const courseId = batch?.courseId || null;

    const orClauses = [{ scopeType: 'student', studentId: student._id }];
    if (batch?._id) orClauses.push({ scopeType: 'batch', batchId: batch._id });
    if (courseId) {
        orClauses.push({ scopeType: 'course', courseId, collegeId: null });
        if (student.collegeId) {
            orClauses.push({ scopeType: 'course', courseId, collegeId: student.collegeId });
        }
    }

    const rules = await SqlLabAccess.find({ $or: orClauses }).lean();

    const courseGlobalRule = rules.find((r) => r.scopeType === 'course' && !r.collegeId) || null;
    const courseCollegeRule = rules.find((r) => r.scopeType === 'course' && r.collegeId) || null;
    const batchRule = rules.find((r) => r.scopeType === 'batch') || null;
    const studentRule = rules.find((r) => r.scopeType === 'student') || null;

    let policy = {
        enabled: Boolean(globalCfg.enabled),
        reason: globalCfg.enabled ? '' : 'SQL Lab is currently disabled globally by your administrator.',
        defaultDatabase: globalCfg.defaultDatabase || 'company',
        enableIndependentLearning: Boolean(globalCfg.enableIndependentLearning),
        enablePractice: Boolean(globalCfg.enablePractice),
        enableAssignments: Boolean(globalCfg.enableAssignments),
        enableAssessments: Boolean(globalCfg.enableAssessments),
        enabledModules: Array.isArray(globalCfg.enabledModules) ? [...globalCfg.enabledModules] : [...ALL_SQL_MODULES],
        enabledDatabases: Array.isArray(globalCfg.enabledDatabases) ? [...globalCfg.enabledDatabases] : [...ALL_DATASETS],
        accessStartDate: null,
        accessEndDate: null,
        source: 'Global'
    };

    const applyLayer = (rule, label) => {
        if (!rule) return;
        policy.enabled = Boolean(rule.enabled);
        policy.source = label;
        if (!rule.enabled) {
            policy.reason = `SQL Lab access is disabled at the ${label} level.`;
        } else {
            policy.reason = '';
        }
        if (Array.isArray(rule.enabledModules) && rule.enabledModules.length > 0) {
            policy.enabledModules = rule.enabledModules;
        }
        if (Array.isArray(rule.enabledDatabases) && rule.enabledDatabases.length > 0) {
            policy.enabledDatabases = rule.enabledDatabases;
        }
        if (typeof rule.enableIndependentLearning === 'boolean') policy.enableIndependentLearning = rule.enableIndependentLearning;
        if (typeof rule.enablePractice === 'boolean') policy.enablePractice = rule.enablePractice;
        if (typeof rule.enableAssignments === 'boolean') policy.enableAssignments = rule.enableAssignments;
        if (typeof rule.enableAssessments === 'boolean') policy.enableAssessments = rule.enableAssessments;
        if (rule.accessStartDate) policy.accessStartDate = rule.accessStartDate;
        if (rule.accessEndDate) policy.accessEndDate = rule.accessEndDate;
    };

    // Global kill-switch always respected unless explicitly overridden at student level
    applyLayer(courseGlobalRule, 'Course');
    applyLayer(courseCollegeRule, 'Course');
    applyLayer(batchRule, 'Batch');
    applyLayer(studentRule, 'Student');

    if (!globalCfg.enabled && !studentRule?.enabled) {
        policy.enabled = false;
        policy.reason = 'SQL Lab is currently disabled globally by your administrator.';
    }

    // Check scheduled access window if configured
    const now = new Date();
    if (policy.enabled && policy.accessStartDate && now < new Date(policy.accessStartDate)) {
        policy.enabled = false;
        policy.reason = `SQL Lab access opens on ${new Date(policy.accessStartDate).toLocaleDateString('en-IN', { dateStyle: 'medium' })}.`;
    }
    if (policy.enabled && policy.accessEndDate && now > new Date(policy.accessEndDate)) {
        policy.enabled = false;
        policy.reason = `SQL Lab access window ended on ${new Date(policy.accessEndDate).toLocaleDateString('en-IN', { dateStyle: 'medium' })}.`;
    }

    if (!policy.enabledDatabases.includes(policy.defaultDatabase)) {
        policy.defaultDatabase = policy.enabledDatabases[0] || 'company';
    }

    return { policy, batch, courseId };
};

const getTrainerBatchIds = async (user) => {
    const batches = await Batch.find({ trainerId: user._id })
        .select('_id batchName collegeId courseId department')
        .populate('collegeId', 'name code')
        .populate('courseId', 'name code')
        .sort({ batchName: 1 })
        .lean();
    return batches;
};

/* ─────────────────── STUDENT / WORKSPACE ENDPOINTS ─────────────────── */
// GET /api/sql-lab/workspace
const getSqlLabWorkspace = async (req, res) => {
    try {
        const globalCfg = await getOrCreateGlobalConfig();

        // Staff preview mode (Admin / Trainer can explore playground & lessons cleanly)
        if (req.actorType === 'staff') {
            return res.json({
                success: true,
                actorType: 'staff',
                access: {
                    enabled: true,
                    reason: '',
                    defaultDatabase: globalCfg.defaultDatabase || 'company',
                    enableIndependentLearning: true,
                    enablePractice: true,
                    enableAssignments: true,
                    enableAssessments: true,
                    enabledModules: [...ALL_SQL_MODULES],
                    enabledDatabases: [...ALL_DATASETS],
                    source: 'Staff'
                },
                sandboxNamespace: `staff_${req.user._id}_v1`,
                datasets: SQL_LAB_DATASETS,
                lessons: SQL_MODULES,
                exercises: SQL_PRACTICE_EXERCISES.map(({ solutionSql: _omit, ...rest }) => ({
                    ...rest,
                    completed: false
                })),
                assignments: [],
                progress: {
                    completedLessons: [],
                    completedTopics: [],
                    attemptedExercises: [],
                    solvedExercises: [],
                    correctSubmissions: 0,
                    incorrectSubmissions: 0,
                    totalTimeSeconds: 0,
                    sandboxResetEpoch: 0
                }
            });
        }

        // Student access verification
        const student = req.student;
        const { policy, batch, courseId } = await resolveStudentSqlAccess(student);

        if (!policy.enabled) {
            return res.json({
                success: true,
                actorType: 'student',
                access: policy,
                datasets: [],
                lessons: [],
                exercises: [],
                assignments: [],
                progress: null
            });
        }

        let progress = await SqlLabProgress.findOne({ studentId: student._id }).lean();
        if (!progress) {
            const created = await SqlLabProgress.create({
                studentId: student._id,
                collegeId: student.collegeId || null,
                batchId: student.batchId || null
            });
            progress = created.toObject();
        }

        // Fetch student's assigned SQL assignments & assessments
        const assignmentFilter = {
            status: 'published',
            $or: [
                ...(batch?._id ? [{ batchIds: batch._id }] : []),
                ...(courseId ? [{ courseIds: courseId, batchIds: { $size: 0 } }] : [])
            ]
        };
        const rawAssignments =
            assignmentFilter.$or.length > 0
                ? await SqlLabAssignment.find(assignmentFilter)
                      .select('-solutionSql -testCases.expectedQuery')
                      .sort({ deadline: 1, createdAt: -1 })
                      .lean()
                : [];

        const filteredAssignments = rawAssignments.filter((a) => {
            if (a.mode === 'assessment' && !policy.enableAssessments) return false;
            if (a.mode === 'assignment' && !policy.enableAssignments) return false;
            return true;
        });

        const studentSubmissions = await SqlLabSubmission.find({
            studentId: student._id,
            submissionType: { $in: ['assignment', 'assessment'] }
        })
            .sort({ createdAt: -1 })
            .lean();

        const assignmentsWithStatus = filteredAssignments.map((a) => {
            const subs = studentSubmissions.filter((s) => String(s.assignmentId) === String(a._id));
            const bestScore = subs.length > 0 ? Math.max(...subs.map((s) => Number(s.score || 0))) : 0;
            const passed = subs.some((s) => s.passed);
            const latest = subs[0] || null;
            return {
                ...a,
                attemptsUsed: subs.length,
                attemptsRemaining: a.maxAttempts > 0 ? Math.max(0, a.maxAttempts - subs.length) : null,
                bestScore,
                passed,
                lastSubmittedSql: latest?.querySql || '',
                lastFeedback: latest?.feedback || ''
            };
        });

        const enabledModuleSet = new Set(policy.enabledModules);
        const enabledDbSet = new Set(policy.enabledDatabases);
        const solvedSet = new Set(progress.solvedExercises || []);
        const attemptedSet = new Set(progress.attemptedExercises || []);

        const datasets = SQL_LAB_DATASETS.filter((d) => enabledDbSet.has(d.id));
        const lessons = policy.enableIndependentLearning
            ? SQL_MODULES.filter((m) => enabledModuleSet.has(m.id))
            : [];
        const exercises = policy.enablePractice
            ? SQL_PRACTICE_EXERCISES.filter(
                  (ex) => enabledModuleSet.has(ex.topic) && enabledDbSet.has(ex.databaseId)
              ).map(({ solutionSql: _omit, ...rest }) => ({
                  ...rest,
                  completed: solvedSet.has(rest.id),
                  attempted: attemptedSet.has(rest.id)
              }))
            : [];

        const totalTrackable = lessons.length + exercises.length + assignmentsWithStatus.length;
        const completedTrackable =
            lessons.filter((l) => (progress.completedLessons || []).includes(l.id)).length +
            exercises.filter((e) => e.completed).length +
            assignmentsWithStatus.filter((a) => a.passed).length;

        return res.json({
            success: true,
            actorType: 'student',
            access: policy,
            sandboxNamespace: `student_${student._id}_e${progress.sandboxResetEpoch || 0}`,
            datasets,
            lessons,
            exercises,
            assignments: assignmentsWithStatus,
            progress: {
                ...progress,
                completionPercentage: totalTrackable > 0 ? Math.round((completedTrackable / totalTrackable) * 100) : 0,
                assignmentsCompleted: assignmentsWithStatus.filter((a) => a.passed).length,
                totalAssignments: assignmentsWithStatus.length
            }
        });
    } catch (err) {
        console.error('getSqlLabWorkspace error:', err);
        return res.status(500).json({ success: false, error: 'Failed to load SQL Lab workspace.' });
    }
};

// POST /api/sql-lab/progress/lesson
const completeSqlLesson = async (req, res) => {
    try {
        if (req.actorType !== 'student') {
            return res.json({ success: true, message: 'Preview mode — progress not persisted for staff.' });
        }
        const { lessonId, timeSpentSeconds = 0 } = req.body || {};
        const mod = SQL_MODULES.find((m) => m.id === lessonId);
        if (!mod) return res.status(404).json({ success: false, error: 'SQL lesson not found.' });

        const { policy } = await resolveStudentSqlAccess(req.student);
        if (!policy.enabled || !policy.enableIndependentLearning || !policy.enabledModules.includes(lessonId)) {
            return res.status(403).json({ success: false, error: 'This SQL lesson is not enabled for your account.' });
        }

        const updated = await SqlLabProgress.findOneAndUpdate(
            { studentId: req.student._id },
            {
                $setOnInsert: {
                    collegeId: req.student.collegeId || null,
                    batchId: req.student.batchId || null
                },
                $addToSet: {
                    completedLessons: lessonId,
                    completedTopics: lessonId
                },
                $inc: {
                    totalTimeSeconds: Math.min(3600, Math.max(0, Number(timeSpentSeconds) || 0))
                },
                $set: { lastActiveAt: new Date() }
            },
            { upsert: true, new: true }
        ).lean();

        return res.json({ success: true, data: updated });
    } catch (err) {
        return res.status(500).json({ success: false, error: err.message });
    }
};

// POST /api/sql-lab/progress/heartbeat
const recordSqlHeartbeat = async (req, res) => {
    try {
        if (req.actorType !== 'student') return res.json({ success: true });
        const deltaSeconds = Math.min(300, Math.max(5, Number(req.body?.seconds) || 30));
        await SqlLabProgress.findOneAndUpdate(
            { studentId: req.student._id },
            {
                $setOnInsert: {
                    collegeId: req.student.collegeId || null,
                    batchId: req.student.batchId || null
                },
                $inc: { totalTimeSeconds: deltaSeconds },
                $set: { lastActiveAt: new Date() }
            },
            { upsert: true }
        );
        return res.json({ success: true });
    } catch {
        return res.status(200).json({ success: false });
    }
};

// POST /api/sql-lab/practice/:exerciseId/submit
const submitPracticeExercise = async (req, res) => {
    try {
        const exercise = getExerciseById(req.params.exerciseId);
        if (!exercise) return res.status(404).json({ success: false, error: 'Practice exercise not found.' });

        const { querySql } = req.body || {};

        if (req.actorType === 'student') {
            const { policy } = await resolveStudentSqlAccess(req.student);
            if (!policy.enabled || !policy.enablePractice || !policy.enabledModules.includes(exercise.topic)) {
                return res.status(403).json({ success: false, error: 'Practice module is not enabled for your account.' });
            }
        }

        // Deterministic trusted evaluation in ephemeral server-side PGlite
        const evaluation = await evaluateSqlSubmission({
            databaseId: exercise.databaseId,
            studentSql: querySql,
            solutionSql: exercise.solutionSql,
            checkColumnNames: exercise.checkColumnNames !== false,
            orderMatters: Boolean(exercise.orderMatters),
            maxMarks: 10
        });

        if (req.actorType === 'student') {
            const priorAttempts = await SqlLabSubmission.countDocuments({
                studentId: req.student._id,
                submissionType: 'practice',
                exerciseId: exercise.id
            });

            await SqlLabSubmission.create({
                studentId: req.student._id,
                collegeId: req.student.collegeId || null,
                batchId: req.student.batchId || null,
                submissionType: 'practice',
                exerciseId: exercise.id,
                topic: exercise.topic,
                databaseId: exercise.databaseId,
                querySql: String(querySql || ''),
                attemptNumber: priorAttempts + 1,
                passed: evaluation.passed,
                score: evaluation.score,
                maxMarks: evaluation.maxMarks,
                passedCases: evaluation.passedCases,
                totalCases: evaluation.totalCases,
                evaluationMode: 'server_pglite',
                executionTimeMs: evaluation.executionTimeMs,
                feedback: evaluation.feedback,
                testResults: evaluation.testResults
            });

            const updateOps = {
                $setOnInsert: {
                    collegeId: req.student.collegeId || null,
                    batchId: req.student.batchId || null
                },
                $addToSet: {
                    attemptedExercises: exercise.id,
                    ...(evaluation.passed ? { solvedExercises: exercise.id } : {})
                },
                $inc: {
                    correctSubmissions: evaluation.passed ? 1 : 0,
                    incorrectSubmissions: evaluation.passed ? 0 : 1
                },
                $set: { lastActiveAt: new Date() }
            };
            await SqlLabProgress.findOneAndUpdate({ studentId: req.student._id }, updateOps, { upsert: true });
        }

        return res.json({
            success: true,
            evaluation,
            explanation: evaluation.passed ? exercise.explanation : ''
        });
    } catch (err) {
        console.error('submitPracticeExercise error:', err);
        return res.status(500).json({ success: false, error: 'Failed to evaluate SQL practice submission.' });
    }
};

// POST /api/sql-lab/assignments/:assignmentId/submit
const submitSqlAssignment = async (req, res) => {
    try {
        if (req.actorType !== 'student') {
            return res.status(403).json({ success: false, error: 'Only students can submit graded SQL assignments.' });
        }

        const assignment = await SqlLabAssignment.findById(req.params.assignmentId).lean();
        if (!assignment || assignment.status !== 'published') {
            return res.status(404).json({ success: false, error: 'SQL assignment not found or closed.' });
        }

        const { policy, batch, courseId } = await resolveStudentSqlAccess(req.student);
        if (!policy.enabled) {
            return res.status(403).json({ success: false, error: policy.reason || 'SQL Lab access is disabled.' });
        }
        if (assignment.mode === 'assessment' && !policy.enableAssessments) {
            return res.status(403).json({ success: false, error: 'SQL Assessments are disabled for your batch.' });
        }
        if (assignment.mode === 'assignment' && !policy.enableAssignments) {
            return res.status(403).json({ success: false, error: 'SQL Assignments are disabled for your batch.' });
        }

        // Verify assignment is assigned to student's batch or course
        const inBatch = batch && (assignment.batchIds || []).some((id) => String(id) === String(batch._id));
        const inCourse =
            courseId &&
            (assignment.batchIds || []).length === 0 &&
            (assignment.courseIds || []).some((id) => String(id) === String(courseId));
        if (!inBatch && !inCourse) {
            return res.status(403).json({ success: false, error: 'This assignment is not assigned to your batch.' });
        }

        if (assignment.deadline && new Date() > new Date(assignment.deadline)) {
            return res.status(403).json({ success: false, error: 'The submission deadline for this assignment has passed.' });
        }

        const priorCount = await SqlLabSubmission.countDocuments({
            studentId: req.student._id,
            assignmentId: assignment._id
        });
        if (assignment.maxAttempts > 0 && priorCount >= assignment.maxAttempts) {
            return res.status(403).json({
                success: false,
                error: `Maximum attempts (${assignment.maxAttempts}) reached for this ${assignment.mode}.`
            });
        }

        const { querySql } = req.body || {};

        // Trusted server-side PGlite evaluation — browser results are NEVER trusted for graded scoring
        const evaluation = await evaluateSqlSubmission({
            databaseId: assignment.databaseId,
            studentSql: querySql,
            solutionSql: assignment.solutionSql,
            testCases: assignment.testCases || [],
            checkColumnNames: assignment.checkColumnNames !== false,
            orderMatters: Boolean(assignment.orderMatters),
            maxMarks: assignment.maxMarks || 10
        });

        const submission = await SqlLabSubmission.create({
            studentId: req.student._id,
            collegeId: req.student.collegeId || null,
            batchId: req.student.batchId || null,
            submissionType: assignment.mode || 'assignment',
            assignmentId: assignment._id,
            topic: assignment.topic || 'select_from',
            databaseId: assignment.databaseId,
            querySql: String(querySql || ''),
            attemptNumber: priorCount + 1,
            passed: evaluation.passed,
            score: evaluation.score,
            maxMarks: assignment.maxMarks || 10,
            passedCases: evaluation.passedCases,
            totalCases: evaluation.totalCases,
            evaluationMode: 'server_pglite',
            executionTimeMs: evaluation.executionTimeMs,
            feedback: evaluation.feedback,
            testResults: evaluation.testResults
        });

        await SqlLabProgress.findOneAndUpdate(
            { studentId: req.student._id },
            {
                $setOnInsert: {
                    collegeId: req.student.collegeId || null,
                    batchId: req.student.batchId || null
                },
                $inc: {
                    correctSubmissions: evaluation.passed ? 1 : 0,
                    incorrectSubmissions: evaluation.passed ? 0 : 1
                },
                $set: { lastActiveAt: new Date() }
            },
            { upsert: true }
        );

        return res.status(201).json({
            success: true,
            submission,
            evaluation
        });
    } catch (err) {
        console.error('submitSqlAssignment error:', err);
        return res.status(500).json({ success: false, error: 'Failed to grade SQL assignment submission.' });
    }
};

/* ─────────────────── ADMIN & OPS ADMIN MANAGEMENT ─────────────────── */
// GET /api/sql-lab/admin/config
const getAdminSqlLabConfig = async (req, res) => {
    try {
        const isCollegeAdmin = req.user.role === 'college_admin' && req.user.collegeId;
        const collegeFilter = isCollegeAdmin ? { _id: req.user.collegeId } : {};
        const batchFilter = isCollegeAdmin ? { collegeId: req.user.collegeId } : {};

        const [globalConfig, colleges, courses, batches, accessRules] = await Promise.all([
            getOrCreateGlobalConfig(),
            College.find(collegeFilter).select('name code').sort({ name: 1 }).lean(),
            Course.find().select('name code modulesCount').sort({ name: 1 }).lean(),
            Batch.find(batchFilter)
                .select('batchName collegeId courseId department program status')
                .populate('collegeId', 'name code')
                .populate('courseId', 'name code')
                .sort({ batchName: 1 })
                .lean(),
            SqlLabAccess.find(
                isCollegeAdmin
                    ? {
                          $or: [
                              { collegeId: req.user.collegeId },
                              { scopeType: 'course', collegeId: null }
                          ]
                      }
                    : {}
            )
                .populate('collegeId', 'name code')
                .populate('courseId', 'name code')
                .populate({
                    path: 'batchId',
                    select: 'batchName department collegeId',
                    populate: { path: 'collegeId', select: 'name code' }
                })
                .populate('studentId', 'name usn email batchId')
                .populate('updatedBy', 'firstName lastName role')
                .sort({ scopeType: 1, updatedAt: -1 })
                .lean()
        ]);

        return res.json({
            success: true,
            canEditGlobal: GLOBAL_CONFIG_ROLES.includes(req.user.role),
            isCollegeAdmin: Boolean(isCollegeAdmin),
            assignedCollegeId: isCollegeAdmin ? String(req.user.collegeId) : null,
            globalConfig,
            modules: SQL_MODULES.map((m) => ({
                id: m.id,
                order: m.order,
                title: m.title,
                difficulty: m.difficulty
            })),
            datasets: SQL_LAB_DATASETS.map((d) => ({
                id: d.id,
                name: d.name,
                version: d.version,
                difficulty: d.difficulty,
                tables: d.tables
            })),
            colleges,
            courses,
            batches,
            accessRules
        });
    } catch (err) {
        console.error('getAdminSqlLabConfig error:', err);
        return res.status(500).json({ success: false, error: 'Failed to load SQL Lab configuration.' });
    }
};

// PUT /api/sql-lab/admin/config/global
const updateGlobalSqlConfig = async (req, res) => {
    try {
        const body = req.body || {};
        const update = {
            updatedBy: req.user._id
        };
        if (typeof body.enabled === 'boolean') update.enabled = body.enabled;
        if (body.defaultDatabase && ALL_DATASETS.includes(body.defaultDatabase)) {
            update.defaultDatabase = body.defaultDatabase;
        }
        if (typeof body.enableIndependentLearning === 'boolean') update.enableIndependentLearning = body.enableIndependentLearning;
        if (typeof body.enablePractice === 'boolean') update.enablePractice = body.enablePractice;
        if (typeof body.enableAssignments === 'boolean') update.enableAssignments = body.enableAssignments;
        if (typeof body.enableAssessments === 'boolean') update.enableAssessments = body.enableAssessments;
        if (Array.isArray(body.enabledModules)) {
            update.enabledModules = body.enabledModules.filter((m) => ALL_SQL_MODULES.includes(m));
        }
        if (Array.isArray(body.enabledDatabases)) {
            const validDbs = body.enabledDatabases.filter((d) => ALL_DATASETS.includes(d));
            if (validDbs.length > 0) update.enabledDatabases = validDbs;
        }

        const saved = await SqlLabConfig.findOneAndUpdate(
            { singletonKey: 'global' },
            { $set: update },
            { upsert: true, new: true }
        ).lean();

        await logAudit(req, 'UPDATE_SQL_LAB_GLOBAL_CONFIG', 'SqlLabConfig', saved._id, `enabled=${saved.enabled}`);
        emitDataUpdated(req, 'sql_lab', 'update', { scope: 'global' });

        return res.json({ success: true, message: 'Global SQL Lab settings saved.', data: saved });
    } catch (err) {
        return res.status(500).json({ success: false, error: err.message });
    }
};

// PUT /api/sql-lab/admin/access
const upsertSqlLabAccess = async (req, res) => {
    try {
        const {
            scopeType,
            collegeId,
            courseId,
            batchId,
            studentId,
            enabled = true,
            enabledModules = null,
            enabledDatabases = null,
            enableIndependentLearning = null,
            enablePractice = null,
            enableAssignments = null,
            enableAssessments = null,
            accessStartDate = null,
            accessEndDate = null,
            notes = ''
        } = req.body || {};

        if (!['course', 'batch', 'student'].includes(scopeType)) {
            return res.status(400).json({ success: false, error: 'Invalid scopeType (must be course, batch, or student).' });
        }

        const isCollegeAdmin = req.user.role === 'college_admin' && req.user.collegeId;
        let finalCollegeId = isCollegeAdmin ? toObjId(req.user.collegeId) : toObjId(collegeId);
        let finalCourseId = null;
        let finalBatchId = null;
        let finalStudentId = null;
        let auditName = '';

        if (scopeType === 'course') {
            finalCourseId = toObjId(courseId);
            if (!finalCourseId) return res.status(400).json({ success: false, error: 'Course is required.' });
            const cDoc = await Course.findById(finalCourseId).select('name code').lean();
            auditName = `Course: ${cDoc?.name || finalCourseId}`;
        } else if (scopeType === 'batch') {
            finalBatchId = toObjId(batchId);
            if (!finalBatchId) return res.status(400).json({ success: false, error: 'Batch is required.' });
            const bDoc = await Batch.findById(finalBatchId).select('batchName collegeId').lean();
            if (!bDoc) return res.status(404).json({ success: false, error: 'Batch not found.' });
            if (isCollegeAdmin && String(bDoc.collegeId) !== String(req.user.collegeId)) {
                return res.status(403).json({ success: false, error: 'Batch is outside your college scope.' });
            }
            finalCollegeId = bDoc.collegeId;
            auditName = `Batch: ${bDoc.batchName}`;
        } else if (scopeType === 'student') {
            finalStudentId = toObjId(studentId);
            if (!finalStudentId) return res.status(400).json({ success: false, error: 'Student is required.' });
            const sDoc = await Student.findById(finalStudentId).select('name usn collegeId').lean();
            if (!sDoc) return res.status(404).json({ success: false, error: 'Student not found.' });
            if (isCollegeAdmin && String(sDoc.collegeId) !== String(req.user.collegeId)) {
                return res.status(403).json({ success: false, error: 'Student is outside your college scope.' });
            }
            finalCollegeId = sDoc.collegeId;
            auditName = `Student: ${sDoc.name} (${sDoc.usn})`;
        }

        const query = {
            scopeType,
            collegeId: finalCollegeId,
            courseId: finalCourseId,
            batchId: finalBatchId,
            studentId: finalStudentId
        };

        const update = {
            enabled: Boolean(enabled),
            enabledModules: Array.isArray(enabledModules) ? enabledModules.filter((m) => ALL_SQL_MODULES.includes(m)) : null,
            enabledDatabases: Array.isArray(enabledDatabases) ? enabledDatabases.filter((d) => ALL_DATASETS.includes(d)) : null,
            enableIndependentLearning: typeof enableIndependentLearning === 'boolean' ? enableIndependentLearning : null,
            enablePractice: typeof enablePractice === 'boolean' ? enablePractice : null,
            enableAssignments: typeof enableAssignments === 'boolean' ? enableAssignments : null,
            enableAssessments: typeof enableAssessments === 'boolean' ? enableAssessments : null,
            accessStartDate: accessStartDate ? new Date(accessStartDate) : null,
            accessEndDate: accessEndDate ? new Date(accessEndDate) : null,
            notes: String(notes || '').trim(),
            updatedBy: req.user._id
        };

        const saved = await SqlLabAccess.findOneAndUpdate(
            query,
            { $set: update },
            { upsert: true, new: true, setDefaultsOnInsert: true }
        ).lean();

        await logAudit(req, 'UPSERT_SQL_LAB_ACCESS', 'SqlLabAccess', saved._id, `${auditName} (enabled=${saved.enabled})`);
        emitDataUpdated(req, 'sql_lab', 'update', { scopeType, id: saved._id });

        return res.json({ success: true, message: `Saved SQL Lab access rule for ${auditName}.`, data: saved });
    } catch (err) {
        return res.status(500).json({ success: false, error: err.message });
    }
};

// DELETE /api/sql-lab/admin/access/:id
const deleteSqlLabAccess = async (req, res) => {
    try {
        const rule = await SqlLabAccess.findById(req.params.id).lean();
        if (!rule) return res.status(404).json({ success: false, error: 'Access rule not found.' });

        if (req.user.role === 'college_admin' && String(rule.collegeId || '') !== String(req.user.collegeId || '')) {
            return res.status(403).json({ success: false, error: 'Rule is outside your college scope.' });
        }

        await SqlLabAccess.deleteOne({ _id: rule._id });
        await logAudit(req, 'DELETE_SQL_LAB_ACCESS', 'SqlLabAccess', rule._id, `Removed ${rule.scopeType} override`);
        emitDataUpdated(req, 'sql_lab', 'delete', { id: rule._id });

        return res.json({ success: true, message: 'Access rule removed.' });
    } catch (err) {
        return res.status(500).json({ success: false, error: err.message });
    }
};

// GET /api/sql-lab/admin/students?search=&collegeId=&batchId=
const searchSqlLabStudents = async (req, res) => {
    try {
        const { search = '', collegeId = '', batchId = '' } = req.query;
        const filter = {};
        if (req.user.role === 'college_admin' && req.user.collegeId) {
            filter.collegeId = req.user.collegeId;
        } else if (collegeId && mongoose.Types.ObjectId.isValid(collegeId)) {
            filter.collegeId = toObjId(collegeId);
        }
        if (batchId && mongoose.Types.ObjectId.isValid(batchId)) {
            filter.batchId = toObjId(batchId);
        }
        if (search.trim()) {
            const rx = new RegExp(search.trim().replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i');
            filter.$or = [{ name: rx }, { usn: rx }, { email: rx }];
        }

        const students = await Student.find(filter)
            .select('name usn email department batchId collegeId status')
            .populate('batchId', 'batchName courseId')
            .populate('collegeId', 'name code')
            .sort({ name: 1 })
            .limit(40)
            .lean();

        const studentIds = students.map((s) => s._id);
        const [progressDocs, studentRules] = await Promise.all([
            SqlLabProgress.find({ studentId: { $in: studentIds } }).lean(),
            SqlLabAccess.find({ scopeType: 'student', studentId: { $in: studentIds } }).lean()
        ]);

        const progMap = new Map(progressDocs.map((p) => [String(p.studentId), p]));
        const ruleMap = new Map(studentRules.map((r) => [String(r.studentId), r]));

        const enriched = await Promise.all(
            students.map(async (s) => {
                const { policy } = await resolveStudentSqlAccess(s);
                const prog = progMap.get(String(s._id));
                const override = ruleMap.get(String(s._id));
                return {
                    ...s,
                    effectiveAccess: {
                        enabled: policy.enabled,
                        source: policy.source,
                        reason: policy.reason
                    },
                    studentOverride: override || null,
                    progress: {
                        lessonsCompleted: prog?.completedLessons?.length || 0,
                        exercisesSolved: prog?.solvedExercises?.length || 0,
                        correctSubmissions: prog?.correctSubmissions || 0,
                        incorrectSubmissions: prog?.incorrectSubmissions || 0,
                        totalTimeSeconds: prog?.totalTimeSeconds || 0,
                        sandboxResetEpoch: prog?.sandboxResetEpoch || 0,
                        lastActiveAt: prog?.lastActiveAt || null
                    }
                };
            })
        );

        return res.json({ success: true, data: enriched });
    } catch (err) {
        return res.status(500).json({ success: false, error: err.message });
    }
};

// POST /api/sql-lab/admin/students/:studentId/reset-sandbox
const resetStudentSandbox = async (req, res) => {
    try {
        const student = await Student.findById(req.params.studentId).select('name usn collegeId batchId').lean();
        if (!student) return res.status(404).json({ success: false, error: 'Student not found.' });

        if (req.user.role === 'college_admin' && String(student.collegeId) !== String(req.user.collegeId)) {
            return res.status(403).json({ success: false, error: 'Student is outside your college scope.' });
        }

        const updated = await SqlLabProgress.findOneAndUpdate(
            { studentId: student._id },
            {
                $setOnInsert: {
                    collegeId: student.collegeId || null,
                    batchId: student.batchId || null
                },
                $inc: { sandboxResetEpoch: 1 }
            },
            { upsert: true, new: true }
        ).lean();

        await logAudit(req, 'RESET_STUDENT_SQL_SANDBOX', 'Student', student._id, `${student.name} (${student.usn})`);
        emitDataUpdated(req, 'sql_lab', 'sandbox_reset', { studentId: student._id, epoch: updated.sandboxResetEpoch });

        return res.json({
            success: true,
            message: `Sandbox reset scheduled for ${student.name}. Their browser database will re-seed cleanly on next SQL Lab load.`,
            sandboxResetEpoch: updated.sandboxResetEpoch
        });
    } catch (err) {
        return res.status(500).json({ success: false, error: err.message });
    }
};

/* ─────────────────── TRAINER & ADMIN ASSIGNMENTS ─────────────────── */
// GET /api/sql-lab/assignments
const listSqlAssignments = async (req, res) => {
    try {
        const filter = {};
        if (req.user.role === 'trainer') {
            const myBatches = await getTrainerBatchIds(req.user);
            const myBatchIds = myBatches.map((b) => b._id);
            filter.$or = [{ createdBy: req.user._id }, { batchIds: { $in: myBatchIds } }];
        } else if (req.user.role === 'college_admin' && req.user.collegeId) {
            filter.collegeId = req.user.collegeId;
        } else if (req.query.collegeId && mongoose.Types.ObjectId.isValid(req.query.collegeId)) {
            filter.collegeId = toObjId(req.query.collegeId);
        }

        const [assignments, subStats] = await Promise.all([
            SqlLabAssignment.find(filter)
                .populate('batchIds', 'batchName department')
                .populate('courseIds', 'name code')
                .populate('createdBy', 'firstName lastName role')
                .sort({ createdAt: -1 })
                .lean(),
            SqlLabSubmission.aggregate([
                { $match: { assignmentId: { $ne: null } } },
                {
                    $group: {
                        _id: '$assignmentId',
                        totalSubmissions: { $sum: 1 },
                        uniqueStudents: { $addToSet: '$studentId' },
                        passedStudents: {
                            $addToSet: { $cond: ['$passed', '$studentId', '$$REMOVE'] }
                        },
                        avgScore: { $avg: '$score' }
                    }
                }
            ])
        ]);

        const statMap = new Map(
            subStats.map((s) => [
                String(s._id),
                {
                    totalSubmissions: s.totalSubmissions,
                    uniqueStudents: s.uniqueStudents.length,
                    passedStudents: s.passedStudents.length,
                    avgScore: Number((s.avgScore || 0).toFixed(1))
                }
            ])
        );

        const data = assignments.map((a) => ({
            ...a,
            stats: statMap.get(String(a._id)) || {
                totalSubmissions: 0,
                uniqueStudents: 0,
                passedStudents: 0,
                avgScore: 0
            }
        }));

        const availableBatches =
            req.user.role === 'trainer'
                ? await getTrainerBatchIds(req.user)
                : await Batch.find(req.user.role === 'college_admin' ? { collegeId: req.user.collegeId } : {})
                      .select('batchName collegeId courseId department')
                      .populate('collegeId', 'name code')
                      .populate('courseId', 'name code')
                      .sort({ batchName: 1 })
                      .lean();

        const availableCourses = await Course.find().select('name code').sort({ name: 1 }).lean();

        return res.json({
            success: true,
            data,
            availableBatches,
            availableCourses,
            datasets: SQL_LAB_DATASETS.map((d) => ({ id: d.id, name: d.name, tables: d.tables })),
            modules: SQL_MODULES.map((m) => ({ id: m.id, title: m.title }))
        });
    } catch (err) {
        return res.status(500).json({ success: false, error: err.message });
    }
};

// POST /api/sql-lab/assignments
const createSqlAssignment = async (req, res) => {
    try {
        const body = req.body || {};
        const {
            title,
            description,
            mode = 'assignment',
            topic = 'select_from',
            difficulty = 'Intermediate',
            databaseId = 'company',
            relevantTables = [],
            starterSql = '',
            solutionSql = '',
            checkColumnNames = true,
            orderMatters = false,
            testCases = [],
            hints = [],
            maxMarks = 10,
            maxAttempts = 0,
            deadline = null,
            courseIds = [],
            batchIds = [],
            status = 'published'
        } = body;

        if (!title?.trim() || !description?.trim() || !solutionSql?.trim()) {
            return res.status(400).json({
                success: false,
                error: 'Title, description, and reference solution SQL are required.'
            });
        }

        // Enforce trainer batch ownership on assignment creation
        let validBatchIds = Array.isArray(batchIds) ? batchIds.map(toObjId).filter(Boolean) : [];
        let resolvedCollegeId = req.user.collegeId || null;

        if (req.user.role === 'trainer') {
            const myBatches = await getTrainerBatchIds(req.user);
            const myBatchSet = new Set(myBatches.map((b) => String(b._id)));
            validBatchIds = validBatchIds.filter((id) => myBatchSet.has(String(id)));
            if (validBatchIds.length === 0) {
                return res.status(400).json({
                    success: false,
                    error: 'Select at least one of your assigned batches.'
                });
            }
            const firstB = myBatches.find((b) => String(b._id) === String(validBatchIds[0]));
            resolvedCollegeId = firstB?.collegeId?._id || firstB?.collegeId || resolvedCollegeId;
        } else if (body.collegeId) {
            resolvedCollegeId = toObjId(body.collegeId);
        }

        // Verify reference solution actually executes cleanly against the chosen dataset!
        const dryRun = await evaluateSqlSubmission({
            databaseId,
            studentSql: solutionSql,
            solutionSql,
            testCases,
            checkColumnNames,
            orderMatters,
            maxMarks: Number(maxMarks) || 10
        });
        if (!dryRun.passed) {
            return res.status(400).json({
                success: false,
                error: `Reference solution SQL failed self-check on ${databaseId} database: ${dryRun.feedback}`
            });
        }

        const created = await SqlLabAssignment.create({
            title: title.trim(),
            description: description.trim(),
            mode: mode === 'assessment' ? 'assessment' : 'assignment',
            topic,
            difficulty,
            databaseId,
            relevantTables: Array.isArray(relevantTables) ? relevantTables : [],
            starterSql: starterSql || '-- Write your PostgreSQL query here\nSELECT ',
            solutionSql: solutionSql.trim(),
            checkColumnNames: Boolean(checkColumnNames),
            orderMatters: Boolean(orderMatters),
            testCases: Array.isArray(testCases) ? testCases : [],
            hints: Array.isArray(hints) ? hints.filter((h) => String(h).trim()) : [],
            maxMarks: Math.max(1, Number(maxMarks) || 10),
            maxAttempts: Math.max(0, Number(maxAttempts) || 0),
            deadline: deadline ? new Date(deadline) : null,
            collegeId: resolvedCollegeId,
            courseIds: Array.isArray(courseIds) ? courseIds.map(toObjId).filter(Boolean) : [],
            batchIds: validBatchIds,
            status,
            createdBy: req.user._id
        });

        await logAudit(req, 'CREATE_SQL_ASSIGNMENT', 'SqlLabAssignment', created._id, created.title);
        emitDataUpdated(req, 'sql_lab', 'assignment_create', { id: created._id });

        return res.status(201).json({ success: true, message: 'SQL assignment published and verified.', data: created });
    } catch (err) {
        return res.status(500).json({ success: false, error: err.message });
    }
};

// PUT /api/sql-lab/assignments/:id
const updateSqlAssignment = async (req, res) => {
    try {
        const existing = await SqlLabAssignment.findById(req.params.id);
        if (!existing) return res.status(404).json({ success: false, error: 'Assignment not found.' });

        if (req.user.role === 'trainer' && String(existing.createdBy) !== String(req.user._id)) {
            return res.status(403).json({ success: false, error: 'You can only edit assignments you created.' });
        }

        const body = req.body || {};
        if (body.solutionSql && body.solutionSql.trim() !== existing.solutionSql) {
            const dryRun = await evaluateSqlSubmission({
                databaseId: body.databaseId || existing.databaseId,
                studentSql: body.solutionSql,
                solutionSql: body.solutionSql,
                testCases: body.testCases || existing.testCases || [],
                checkColumnNames: body.checkColumnNames !== undefined ? body.checkColumnNames : existing.checkColumnNames,
                orderMatters: body.orderMatters !== undefined ? body.orderMatters : existing.orderMatters,
                maxMarks: Number(body.maxMarks) || existing.maxMarks
            });
            if (!dryRun.passed) {
                return res.status(400).json({
                    success: false,
                    error: `Reference solution SQL failed verification: ${dryRun.feedback}`
                });
            }
        }

        const allowedFields = [
            'title', 'description', 'mode', 'topic', 'difficulty', 'databaseId',
            'relevantTables', 'starterSql', 'solutionSql', 'checkColumnNames',
            'orderMatters', 'testCases', 'hints', 'maxMarks', 'maxAttempts',
            'deadline', 'courseIds', 'batchIds', 'status'
        ];
        allowedFields.forEach((f) => {
            if (body[f] !== undefined) existing[f] = body[f];
        });

        await existing.save();
        await logAudit(req, 'UPDATE_SQL_ASSIGNMENT', 'SqlLabAssignment', existing._id, existing.title);
        return res.json({ success: true, message: 'SQL assignment updated.', data: existing });
    } catch (err) {
        return res.status(500).json({ success: false, error: err.message });
    }
};

// DELETE /api/sql-lab/assignments/:id
const deleteSqlAssignment = async (req, res) => {
    try {
        const existing = await SqlLabAssignment.findById(req.params.id).lean();
        if (!existing) return res.status(404).json({ success: false, error: 'Assignment not found.' });

        if (req.user.role === 'trainer' && String(existing.createdBy) !== String(req.user._id)) {
            return res.status(403).json({ success: false, error: 'You can only delete assignments you created.' });
        }

        await SqlLabSubmission.deleteMany({ assignmentId: existing._id });
        await SqlLabAssignment.deleteOne({ _id: existing._id });
        await logAudit(req, 'DELETE_SQL_ASSIGNMENT', 'SqlLabAssignment', existing._id, existing.title);

        return res.json({ success: true, message: 'SQL assignment deleted.' });
    } catch (err) {
        return res.status(500).json({ success: false, error: err.message });
    }
};

/* ─────────────────── ANALYTICS & SUBMISSIONS REPORTING ─────────────────── */
// GET /api/sql-lab/analytics?collegeId=&batchId=
const getSqlLabAnalytics = async (req, res) => {
    try {
        const { collegeId = '', batchId = '' } = req.query;
        let scopedBatches = [];
        const studentFilter = {};
        const subFilter = {};

        if (req.user.role === 'trainer') {
            scopedBatches = await getTrainerBatchIds(req.user);
            const myBatchIds = scopedBatches.map((b) => b._id);
            if (batchId && batchId !== 'all') {
                if (!myBatchIds.some((id) => String(id) === String(batchId))) {
                    return res.status(403).json({ success: false, error: 'Unauthorized batch scope.' });
                }
                studentFilter.batchId = toObjId(batchId);
                subFilter.batchId = toObjId(batchId);
            } else {
                studentFilter.batchId = { $in: myBatchIds };
                subFilter.batchId = { $in: myBatchIds };
            }
        } else if (req.user.role === 'college_admin' && req.user.collegeId) {
            studentFilter.collegeId = req.user.collegeId;
            subFilter.collegeId = req.user.collegeId;
            if (batchId && batchId !== 'all') {
                studentFilter.batchId = toObjId(batchId);
                subFilter.batchId = toObjId(batchId);
            }
            scopedBatches = await Batch.find({ collegeId: req.user.collegeId })
                .select('batchName department')
                .sort({ batchName: 1 })
                .lean();
        } else {
            const bq = {};
            if (collegeId && collegeId !== 'all') {
                studentFilter.collegeId = toObjId(collegeId);
                subFilter.collegeId = toObjId(collegeId);
                bq.collegeId = toObjId(collegeId);
            }
            if (batchId && batchId !== 'all') {
                studentFilter.batchId = toObjId(batchId);
                subFilter.batchId = toObjId(batchId);
            }
            scopedBatches = await Batch.find(bq).select('batchName department collegeId').sort({ batchName: 1 }).lean();
        }

        const [students, progressDocs, submissions] = await Promise.all([
            Student.find(studentFilter)
                .select('name usn batchId collegeId department')
                .populate('batchId', 'batchName')
                .lean(),
            SqlLabProgress.find(studentFilter.batchId || studentFilter.collegeId ? studentFilter : {}).lean(),
            SqlLabSubmission.find(subFilter)
                .populate('studentId', 'name usn')
                .populate('batchId', 'batchName')
                .populate('assignmentId', 'title mode maxMarks')
                .sort({ createdAt: -1 })
                .limit(500)
                .lean()
        ]);

        const progMap = new Map(progressDocs.map((p) => [String(p.studentId), p]));
        const subsByStudent = new Map();
        submissions.forEach((s) => {
            const sid = String(s.studentId?._id || s.studentId);
            const arr = subsByStudent.get(sid) || [];
            arr.push(s);
            subsByStudent.set(sid, arr);
        });

        const totalLessonsAvailable = SQL_MODULES.length;
        const totalExercisesAvailable = SQL_PRACTICE_EXERCISES.length;

        const studentPerformance = students.map((st) => {
            const p = progMap.get(String(st._id));
            const subs = subsByStudent.get(String(st._id)) || [];
            const assignSubs = subs.filter((s) => s.submissionType === 'assignment' || s.submissionType === 'assessment');
            const passedAssignIds = new Set(assignSubs.filter((s) => s.passed).map((s) => String(s.assignmentId?._id || s.assignmentId)));
            const correct = p?.correctSubmissions || 0;
            const incorrect = p?.incorrectSubmissions || 0;
            const totalAttempts = correct + incorrect;
            const accuracy = totalAttempts > 0 ? Math.round((correct / totalAttempts) * 100) : 0;
            const lessonsDone = p?.completedLessons?.length || 0;
            const exercisesSolved = p?.solvedExercises?.length || 0;
            const completionPct = Math.round(
                ((lessonsDone + exercisesSolved) / Math.max(1, totalLessonsAvailable + totalExercisesAvailable)) * 100
            );
            return {
                studentId: st._id,
                name: st.name,
                usn: st.usn,
                batchId: st.batchId?._id || st.batchId,
                batchName: st.batchId?.batchName || 'Unassigned',
                lessonsCompleted: lessonsDone,
                exercisesSolved,
                assignmentsCompleted: passedAssignIds.size,
                correctSubmissions: correct,
                incorrectSubmissions: incorrect,
                accuracy,
                timeMinutes: Math.round((p?.totalTimeSeconds || 0) / 60),
                completionPct,
                needsPractice: totalAttempts === 0 || accuracy < 55 || exercisesSolved < 3
            };
        });

        // Batch-wise aggregation
        const batchAggMap = new Map();
        studentPerformance.forEach((sp) => {
            const key = String(sp.batchId || 'none');
            const cur = batchAggMap.get(key) || {
                batchId: sp.batchId,
                batchName: sp.batchName,
                studentCount: 0,
                activeStudents: 0,
                totalCompletion: 0,
                totalAccuracy: 0,
                accuracyCount: 0,
                totalSolved: 0
            };
            cur.studentCount += 1;
            if (sp.correctSubmissions + sp.incorrectSubmissions > 0 || sp.lessonsCompleted > 0) cur.activeStudents += 1;
            cur.totalCompletion += sp.completionPct;
            if (sp.correctSubmissions + sp.incorrectSubmissions > 0) {
                cur.totalAccuracy += sp.accuracy;
                cur.accuracyCount += 1;
            }
            cur.totalSolved += sp.exercisesSolved;
            batchAggMap.set(key, cur);
        });

        const batchPerformance = [...batchAggMap.values()].map((b) => ({
            batchId: b.batchId,
            batchName: b.batchName,
            studentCount: b.studentCount,
            activeStudents: b.activeStudents,
            avgCompletionPct: b.studentCount > 0 ? Math.round(b.totalCompletion / b.studentCount) : 0,
            avgAccuracy: b.accuracyCount > 0 ? Math.round(b.totalAccuracy / b.accuracyCount) : 0,
            avgExercisesSolved: b.studentCount > 0 ? Number((b.totalSolved / b.studentCount).toFixed(1)) : 0
        }));

        // Topic-wise accuracy
        const topicMap = new Map();
        submissions.forEach((s) => {
            const t = s.topic || 'general';
            const cur = topicMap.get(t) || { topic: t, total: 0, passed: 0 };
            cur.total += 1;
            if (s.passed) cur.passed += 1;
            topicMap.set(t, cur);
        });

        const topicAccuracy = SQL_MODULES.map((m) => {
            const stat = topicMap.get(m.id) || { total: 0, passed: 0 };
            return {
                topicId: m.id,
                title: m.title,
                attempts: stat.total,
                passed: stat.passed,
                accuracy: stat.total > 0 ? Math.round((stat.passed / stat.total) * 100) : 0
            };
        }).filter((t) => t.attempts > 0);

        const studentsNeedingPractice = studentPerformance
            .filter((s) => s.needsPractice)
            .sort((a, b) => a.accuracy - b.accuracy || a.exercisesSolved - b.exercisesSolved)
            .slice(0, 25);

        const totalSubs = submissions.length;
        const passedSubs = submissions.filter((s) => s.passed).length;

        return res.json({
            success: true,
            availableBatches: scopedBatches,
            summary: {
                totalStudents: students.length,
                activeStudents: studentPerformance.filter((s) => s.lessonsCompleted > 0 || s.correctSubmissions + s.incorrectSubmissions > 0).length,
                totalSubmissions: totalSubs,
                overallAccuracy: totalSubs > 0 ? Math.round((passedSubs / totalSubs) * 100) : 0,
                avgCompletionPct:
                    studentPerformance.length > 0
                        ? Math.round(studentPerformance.reduce((sum, s) => sum + s.completionPct, 0) / studentPerformance.length)
                        : 0,
                studentsNeedingPracticeCount: studentsNeedingPractice.length
            },
            studentPerformance,
            batchPerformance,
            topicAccuracy,
            studentsNeedingPractice,
            recentSubmissions: submissions.slice(0, 60)
        });
    } catch (err) {
        console.error('getSqlLabAnalytics error:', err);
        return res.status(500).json({ success: false, error: 'Failed to compute SQL Lab analytics.' });
    }
};

module.exports = {
    protectSqlActor,
    requireRoles,
    GLOBAL_CONFIG_ROLES,
    ACCESS_MANAGE_ROLES,
    ASSIGNMENT_MANAGE_ROLES,
    getSqlLabWorkspace,
    completeSqlLesson,
    recordSqlHeartbeat,
    submitPracticeExercise,
    submitSqlAssignment,
    getAdminSqlLabConfig,
    updateGlobalSqlConfig,
    upsertSqlLabAccess,
    deleteSqlLabAccess,
    searchSqlLabStudents,
    resetStudentSandbox,
    listSqlAssignments,
    createSqlAssignment,
    updateSqlAssignment,
    deleteSqlAssignment,
    getSqlLabAnalytics
};
