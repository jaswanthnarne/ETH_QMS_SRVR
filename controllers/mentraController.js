const jwt = require('jsonwebtoken');
const Student = require('../models/Student');
const User = require('../models/User');
const Batch = require('../models/Batch');
const College = require('../models/College');
const Exam = require('../models/Exam');
const TrainerExamKey = require('../models/TrainerExamKey');
const StudentAttempt = require('../models/StudentAttempt');
const AttendanceSession = require('../models/AttendanceSession');
const Job = require('../models/Job');
const JobApplication = require('../models/JobApplication');
const Todo = require('../models/Todo');
const Blog = require('../models/Blog');

/* ─────────────────── Auth Middleware (Student, Trainer, or Admin) ─────────────────── */
const protectMentraActor = async (req, res, next) => {
    const authHeader = req.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
        return res.status(401).json({ success: false, error: 'Not authorized, no token' });
    }

    try {
        const token = authHeader.split(' ')[1];
        const decoded = jwt.verify(token, process.env.JWT_SECRET);

        const student = await Student.findById(decoded.id)
            .select('-password')
            .populate({
                path: 'batchId',
                populate: [
                    { path: 'courseId', select: 'name code' },
                    { path: 'trainerId', select: 'firstName lastName email' }
                ]
            })
            .populate('collegeId', 'name code')
            .lean();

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

        return res.status(401).json({ success: false, error: 'Account not found' });
    } catch (err) {
        return res.status(401).json({ success: false, error: 'Not authorized, token failed' });
    }
};

/* ─────────────────── Helper: Build Live LMS Context Snapshot ─────────────────── */
const buildStudentContext = async (student) => {
    const batchId = student.batchId?._id || student.batchId;
    const collegeId = student.collegeId?._id || student.collegeId;

    const [
        attendanceSessions,
        attempts,
        activeKeys,
        jobs,
        applications,
        todos,
        recentBlogs
    ] = await Promise.all([
        AttendanceSession.find({
            $or: [{ 'records.studentId': student._id }, { batchId }]
        })
            .sort({ date: -1 })
            .limit(120)
            .lean()
            .catch(() => []),
        StudentAttempt.find({
            'studentDetails.rollNumber': {
                $regex: new RegExp(`^${String(student.usn || '').replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`, 'i')
            }
        })
            .populate('examId', 'title totalMarks duration passingPercentage')
            .sort({ createdAt: -1 })
            .limit(30)
            .lean()
            .catch(() => []),
        batchId
            ? TrainerExamKey.find({ batchId, isActive: true })
                  .populate('examId', 'title duration totalMarks')
                  .sort({ createdAt: -1 })
                  .limit(10)
                  .lean()
                  .catch(() => [])
            : Promise.resolve([]),
        collegeId
            ? Job.find({ collegeId, isActive: true })
                  .sort({ createdAt: -1 })
                  .limit(20)
                  .lean()
                  .catch(() => [])
            : Promise.resolve([]),
        JobApplication.find({ studentId: student._id }).lean().catch(() => []),
        Todo.find({ studentId: student._id, status: { $ne: 'deleted' } })
            .sort({ dueDate: 1, createdAt: -1 })
            .limit(30)
            .lean()
            .catch(() => []),
        Blog.find({ isPublished: { $ne: false } })
            .sort({ createdAt: -1 })
            .limit(4)
            .select('title category createdAt')
            .lean()
            .catch(() => [])
    ]);

    // 1. Attendance calculation + 75% rule telemetry
    let totalSessions = 0;
    let attended = 0;
    const recentAttendance = [];

    for (const sess of attendanceSessions) {
        const rec = (sess.records || []).find(
            (r) => String(r.studentId) === String(student._id)
        );
        if (!rec) continue;
        totalSessions++;
        const isPresent = rec.status === 'present' || rec.status === 'late' || rec.status === 'excused';
        if (isPresent) attended++;
        if (recentAttendance.length < 5) {
            recentAttendance.push({
                date: sess.date,
                topic: sess.topic,
                module: sess.module,
                status: rec.status
            });
        }
    }

    const attendancePct = totalSessions > 0 ? Math.round((attended / totalSessions) * 100) : 0;
    // Classes needed to reach 75% if below 75%: (attended + x) / (total + x) >= 0.75 => x >= 3*total - 4*attended
    const classesNeededFor75 =
        totalSessions > 0 && attendancePct < 75
            ? Math.max(0, Math.ceil(3 * totalSessions - 4 * attended))
            : 0;
    // Safe skips remaining if >= 75%: attended / (total + y) >= 0.75 => y <= (4*attended - 3*total) / 3
    const safeSkipsRemaining =
        totalSessions > 0 && attendancePct >= 75
            ? Math.max(0, Math.floor((4 * attended - 3 * totalSessions) / 3))
            : 0;

    // 2. Exam attempts & active keys
    const completedAttempts = attempts.filter((a) => a.status === 'completed');
    const passedCount = completedAttempts.filter((a) => a.result === 'pass').length;
    const avgPercentage =
        completedAttempts.length > 0
            ? Number(
                  (
                      completedAttempts.reduce((sum, a) => sum + Number(a.percentage || 0), 0) /
                      completedAttempts.length
                  ).toFixed(1)
              )
            : 0;
    const bestPercentage =
        completedAttempts.length > 0
            ? Number(Math.max(...completedAttempts.map((a) => Number(a.percentage || 0))).toFixed(1))
            : 0;

    const attemptedExamIds = new Set(
        completedAttempts.map((a) => String(a.examId?._id || a.examId))
    );

    const liveExams = activeKeys
        .filter((k) => k.examId && !attemptedExamIds.has(String(k.examId._id)))
        .map((k) => ({
            title: k.examId.title,
            sessionKey: k.uniqueKey,
            isStarted: Boolean(k.isStarted),
            duration: k.examId.duration,
            totalMarks: k.examId.totalMarks
        }));

    // 3. Placements eligibility check
    const appliedJobIds = new Set(applications.map((a) => String(a.jobId)));
    const studentCgpa = Number(student.cgpa || 0);
    const studentBacklogs = Number(student.backlogs || 0);
    const studentDept = String(student.department || '').trim().toLowerCase();

    const drives = jobs.map((job) => {
        const reasons = [];
        if (job.rules?.minCgpa != null && studentCgpa < Number(job.rules.minCgpa)) {
            reasons.push(`Needs CGPA >= ${job.rules.minCgpa} (yours: ${studentCgpa})`);
        }
        if (job.rules?.maxBacklogs != null && studentBacklogs > Number(job.rules.maxBacklogs)) {
            reasons.push(`Max ${job.rules.maxBacklogs} backlogs allowed (yours: ${studentBacklogs})`);
        }
        if (
            Array.isArray(job.rules?.allowedDepartments) &&
            job.rules.allowedDepartments.length > 0 &&
            studentDept &&
            !job.rules.allowedDepartments.some((d) => d.trim().toLowerCase() === studentDept)
        ) {
            reasons.push(`Restricted to: ${job.rules.allowedDepartments.join(', ')}`);
        }
        return {
            id: job._id,
            company: job.company,
            title: job.title,
            salaryPackage: job.salaryPackage || 'Not disclosed',
            location: job.location || 'Campus',
            eligible: reasons.length === 0,
            reasons,
            isApplied: appliedJobIds.has(String(job._id))
        };
    });

    // 4. To-dos summary
    const pendingTodos = todos.filter((t) => t.status === 'pending');
    const completedTodosCount = todos.filter((t) => t.status === 'completed').length;
    const now = new Date();
    const overdueTodos = pendingTodos.filter((t) => t.dueDate && new Date(t.dueDate) < now);

    // 5. Profile completeness
    const profileMissing = [];
    if (!student.email) profileMissing.push('Email');
    if (!student.mobile) profileMissing.push('Mobile Number');
    if (!student.cgpa) profileMissing.push('CGPA');
    if (!Array.isArray(student.skills) || student.skills.length === 0) profileMissing.push('Skills');
    if (!student.resumeUrl) profileMissing.push('Resume PDF');

    return {
        role: 'student',
        actor: {
            name: student.name,
            usn: student.usn,
            department: student.department || 'N/A',
            semester: student.semester || 'N/A',
            cgpa: studentCgpa,
            backlogs: studentBacklogs,
            skills: student.skills || [],
            hasResume: Boolean(student.resumeUrl),
            profileMissing,
            batchName: student.batchId?.batchName || 'Assigned Batch',
            courseName: student.batchId?.courseId?.name || 'Active Track',
            trainerName: student.batchId?.trainerId
                ? `${student.batchId.trainerId.firstName || ''} ${student.batchId.trainerId.lastName || ''}`.trim()
                : 'Assigned Instructor',
            collegeName: student.collegeId?.name || 'Ethnotech Academy'
        },
        attendance: {
            percentage: attendancePct,
            attended,
            totalSessions,
            classesNeededFor75,
            safeSkipsRemaining,
            recent: recentAttendance
        },
        exams: {
            liveExams,
            completedCount: completedAttempts.length,
            passedCount,
            avgPercentage,
            bestPercentage,
            recent: completedAttempts.slice(0, 5).map((a) => ({
                title: a.examId?.title || 'Assessment',
                score: a.totalScore,
                totalMarks: a.examId?.totalMarks || 0,
                percentage: Number(a.percentage || 0).toFixed(1),
                result: a.result
            }))
        },
        placements: {
            totalDrives: drives.length,
            eligibleCount: drives.filter((d) => d.eligible).length,
            appliedCount: drives.filter((d) => d.isApplied).length,
            drives: drives.slice(0, 6)
        },
        todos: {
            pendingCount: pendingTodos.length,
            completedCount: completedTodosCount,
            overdueCount: overdueTodos.length,
            topPending: pendingTodos.slice(0, 5).map((t) => ({
                title: t.title,
                dueDate: t.dueDate,
                isPriority: Boolean(t.isPriority)
            }))
        },
        blogs: recentBlogs
    };
};

const buildStaffContext = async (user) => {
    const [collegesCount, batchesCount, studentsCount, examsCount, activeKeysCount, activeJobsCount, recentBlogs] =
        await Promise.all([
            College.countDocuments().catch(() => 0),
            Batch.countDocuments().catch(() => 0),
            Student.countDocuments({ status: 'active' }).catch(() => 0),
            Exam.countDocuments().catch(() => 0),
            TrainerExamKey.countDocuments({ isActive: true }).catch(() => 0),
            Job.countDocuments({ isActive: true }).catch(() => 0),
            Blog.find({ isPublished: { $ne: false } })
                .sort({ createdAt: -1 })
                .limit(4)
                .select('title category createdAt')
                .lean()
                .catch(() => [])
        ]);

    return {
        role: user.role,
        actor: {
            name: `${user.firstName || ''} ${user.lastName || ''}`.trim() || user.email || 'Admin',
            roleLabel: String(user.role || 'staff').replace(/_/g, ' ')
        },
        stats: {
            collegesCount,
            batchesCount,
            studentsCount,
            examsCount,
            activeKeysCount,
            activeJobsCount
        },
        blogs: recentBlogs
    };
};

/* ─────────────────── GET /api/mentra/context ─────────────────── */
const getMentraContext = async (req, res) => {
    try {
        const context =
            req.actorType === 'student'
                ? await buildStudentContext(req.student)
                : await buildStaffContext(req.user);

        res.json({
            success: true,
            botName: 'MENTRA',
            mode: 'instant-lms-awareness',
            context
        });
    } catch (err) {
        console.error('MENTRA context error:', err);
        res.status(500).json({ success: false, error: 'Failed to load MENTRA LMS context' });
    }
};

module.exports = {
    protectMentraActor,
    getMentraContext
};
