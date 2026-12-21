const UserActivityLog = require('../models/UserActivityLog');

const getClientIp = (req) => {
    if (!req) return '';
    const forwarded = req.headers?.['x-forwarded-for'];
    if (forwarded) return String(forwarded).split(',')[0].trim();
    return req.ip || req.connection?.remoteAddress || req.socket?.remoteAddress || '';
};

const summarizeDevice = (ua = '') => {
    if (!ua) return 'Unknown device';
    const browser = /Edg\//i.test(ua)
        ? 'Edge'
        : /Chrome\//i.test(ua)
        ? 'Chrome'
        : /Firefox\//i.test(ua)
        ? 'Firefox'
        : /Safari\//i.test(ua)
        ? 'Safari'
        : 'Browser';
    const os = /Windows/i.test(ua)
        ? 'Windows'
        : /Android/i.test(ua)
        ? 'Android'
        : /iPhone|iPad/i.test(ua)
        ? 'iOS'
        : /Mac OS/i.test(ua)
        ? 'macOS'
        : /Linux/i.test(ua)
        ? 'Linux'
        : 'Device';
    return `${browser} on ${os}`;
};

const logUserActivity = async ({
    actorType,
    actorId,
    actorName = '',
    actorIdentifier = '',
    actorRole = 'student',
    collegeId = null,
    category = 'other',
    action,
    summary = '',
    method = 'EVENT',
    path = '',
    statusCode = 200,
    metadata = {},
    req = null
}) => {
    try {
        if (!actorType || !actorId || !action) return;
        await UserActivityLog.create({
            actorType,
            actorId,
            actorName,
            actorIdentifier,
            actorRole,
            collegeId: collegeId || null,
            category,
            action,
            summary,
            method,
            path,
            statusCode,
            metadata,
            ipAddress: getClientIp(req),
            userAgent: req?.headers?.['user-agent'] || ''
        });
    } catch (err) {
        // Never interrupt core API requests due to telemetry failure
        console.error('[ActivityLogger] error:', err.message);
    }
};

// Noisy polling/heartbeat endpoints that should not flood user activity logs
const SKIP_PATTERNS = [
    /^\/api\/auth\/(session-check|me|activity)/i,
    /^\/api\/student\/(session-check|me|activity|colleges)/i,
    /^\/api\/notifications/i,
    /^\/api\/admin\/search-users/i,
    /^\/api\/admin\/attempts/i,
    /^\/api\/audit/i,
    /^\/api\/exam\/heartbeat/i,
    /^\/api\/exam\/save-answer/i
];

// Classify every authenticated API request into a clean human-readable category & summary
const classifyRequest = (req) => {
    const method = (req.method || 'GET').toUpperCase();
    const rawPath = (req.originalUrl || req.path || '').split('?')[0];

    if (SKIP_PATTERNS.some((rx) => rx.test(rawPath))) {
        return null;
    }

    // Avoid logging generic dashboard polling GETs unless they are meaningful module visits
    if (method === 'GET') {
        if (/^\/api\/student\/study-materials/i.test(rawPath)) {
            return { category: 'materials', action: 'VIEW_STUDY_MATERIALS', summary: 'Opened Study Materials repository' };
        }
        if (/^\/api\/student\/active-exams/i.test(rawPath)) {
            return { category: 'exam', action: 'CHECK_ACTIVE_EXAMS', summary: 'Checked scheduled / live exams' };
        }
        if (/^\/api\/student\/attempts/i.test(rawPath)) {
            return { category: 'exam', action: 'VIEW_EXAM_HISTORY', summary: 'Viewed past exam attempts & scorecards' };
        }
        if (/^\/api\/student\/leaderboard/i.test(rawPath)) {
            return { category: 'exam', action: 'VIEW_LEADERBOARD', summary: 'Viewed batch / college leaderboard' };
        }
        if (/^\/api\/student\/todos/i.test(rawPath)) {
            return { category: 'todo', action: 'VIEW_TODOS', summary: 'Opened To-Do task list' };
        }
        if (/^\/api\/practice-exams\/student\/categories/i.test(rawPath)) {
            return { category: 'practice', action: 'BROWSE_PRACTICE_CATEGORIES', summary: 'Browsed Practice Exam categories' };
        }
        if (/^\/api\/practice-exams\/student\/exams\/[^/]+$/i.test(rawPath)) {
            return { category: 'practice', action: 'OPEN_PRACTICE_EXAM', summary: 'Opened a Practice Exam paper' };
        }
        if (/^\/api\/coding-arena/i.test(rawPath)) {
            return { category: 'coding', action: 'BROWSE_CODING_ARENA', summary: 'Browsed Code2Career Coding Arena' };
        }
        if (/^\/api\/algoplay/i.test(rawPath)) {
            return { category: 'games', action: 'OPEN_ALGOPLAY', summary: 'Opened AlgoPlay interactive games' };
        }
        if (/^\/api\/placement\/jobs/i.test(rawPath) || /^\/api\/placement\/student/i.test(rawPath)) {
            return { category: 'placement', action: 'BROWSE_PLACEMENTS', summary: 'Browsed campus placement drives' };
        }
        if (/^\/api\/blogs/i.test(rawPath)) {
            return { category: 'blogs', action: 'BROWSE_BLOGS', summary: 'Read technical blogs & articles' };
        }
        if (/^\/api\/language-description/i.test(rawPath)) {
            return { category: 'materials', action: 'VIEW_LANGUAGE_DOCS', summary: 'Opened programming language guides' };
        }
        if (/^\/api\/attendance/i.test(rawPath)) {
            return { category: 'attendance', action: 'VIEW_ATTENDANCE', summary: 'Viewed attendance records' };
        }
        // Ignore other background GETs so the log stays sharp and readable
        return null;
    }

    // Mutations (POST / PUT / DELETE / PATCH)
    if (/^\/api\/exam\/start/i.test(rawPath)) {
        return { category: 'exam', action: 'START_EXAM', summary: 'Started a proctored assessment session' };
    }
    if (/^\/api\/exam\/run-code/i.test(rawPath)) {
        const lang = req.body?.language ? ` (${req.body.language})` : '';
        return { category: 'coding', action: 'RUN_EXAM_CODE', summary: `Ran code in exam compiler${lang}` };
    }
    if (/^\/api\/exam\/submit/i.test(rawPath)) {
        return { category: 'exam', action: 'SUBMIT_EXAM', summary: 'Submitted a proctored exam attempt' };
    }
    if (/^\/api\/exam\/violation/i.test(rawPath)) {
        return {
            category: 'exam',
            action: 'PROCTOR_VIOLATION',
            summary: `Proctoring violation flagged: ${req.body?.type || 'integrity event'}`
        };
    }
    if (/^\/api\/practice-exams\/student\/exams\/[^/]+\/submit/i.test(rawPath)) {
        return { category: 'practice', action: 'SUBMIT_PRACTICE_EXAM', summary: 'Submitted a Practice Exam attempt' };
    }
    if (/^\/api\/coding-arena/i.test(rawPath)) {
        return {
            category: 'coding',
            action: method === 'POST' ? 'CODING_ARENA_SUBMISSION' : 'CODING_ARENA_ACTION',
            summary: `Coding Arena action (${method} ${rawPath.split('/').slice(-1)[0]})`
        };
    }
    if (/^\/api\/mentra/i.test(rawPath)) {
        const promptPreview = typeof req.body?.message === 'string'
            ? `: "${req.body.message.trim().slice(0, 70)}${req.body.message.length > 70 ? '…' : ''}"`
            : '';
        return { category: 'mentra', action: 'MENTRA_CHAT', summary: `Asked Mentra assistant${promptPreview}` };
    }
    if (/^\/api\/student\/todos/i.test(rawPath)) {
        const title = req.body?.title ? `: "${String(req.body.title).slice(0, 60)}"` : '';
        const verb = method === 'POST' ? 'Created' : method === 'DELETE' ? 'Deleted' : 'Updated';
        return { category: 'todo', action: `${verb.toUpperCase()}_TODO`, summary: `${verb} To-Do task${title}` };
    }
    if (/^\/api\/student\/profile/i.test(rawPath)) {
        return { category: 'profile', action: 'UPDATE_PROFILE', summary: 'Updated student profile details' };
    }
    if (/^\/api\/student\/resume/i.test(rawPath)) {
        return { category: 'profile', action: 'UPLOAD_RESUME', summary: 'Uploaded / updated resume PDF' };
    }
    if (/^\/api\/student\/(change-password|setup-password)/i.test(rawPath)) {
        return { category: 'auth', action: 'CHANGE_PASSWORD', summary: 'Changed account password' };
    }
    if (/^\/api\/placement/i.test(rawPath)) {
        return {
            category: 'placement',
            action: method === 'POST' ? 'PLACEMENT_ACTION' : `PLACEMENT_${method}`,
            summary: method === 'POST' && /apply/i.test(rawPath)
                ? 'Applied to a campus placement drive'
                : `Placement portal action (${method} ${rawPath.replace('/api/placement/', '')})`
        };
    }
    if (/^\/api\/attendance/i.test(rawPath)) {
        return {
            category: 'attendance',
            action: `ATTENDANCE_${method}`,
            summary: method === 'POST' ? 'Recorded batch attendance session' : `Updated attendance (${method})`
        };
    }
    if (/^\/api\/trainer/i.test(rawPath)) {
        return {
            category: 'admin',
            action: `TRAINER_${method}`,
            summary: `Trainer action on ${rawPath.replace('/api/trainer/', '')}`
        };
    }
    if (/^\/api\/admin/i.test(rawPath)) {
        return {
            category: 'admin',
            action: `ADMIN_${method}`,
            summary: `Admin action (${method}) on ${rawPath.replace('/api/admin/', '')}`
        };
    }
    if (/^\/api\/practice-exams/i.test(rawPath)) {
        return {
            category: 'practice',
            action: `PRACTICE_ADMIN_${method}`,
            summary: `Managed Practice Exams (${method} ${rawPath.replace('/api/practice-exams/', '')})`
        };
    }
    if (/^\/api\/blogs/i.test(rawPath)) {
        return {
            category: 'blogs',
            action: `BLOG_${method}`,
            summary: `Blog interaction (${method} ${rawPath.replace('/api/blogs/', '')})`
        };
    }
    if (/^\/api\/algoplay/i.test(rawPath)) {
        return {
            category: 'games',
            action: `ALGOPLAY_${method}`,
            summary: `AlgoPlay interaction (${method})`
        };
    }

    return {
        category: 'other',
        action: `${method}_API`,
        summary: `${method} ${rawPath}`
    };
};

// Express middleware mounted globally before routes — logs after res finishes when req.user or req.student is populated
const activityTrackingMiddleware = (req, res, next) => {
    res.on('finish', () => {
        // Only log authenticated actors (skip unauthenticated public hits; login/logout are logged explicitly)
        if (!req.student && !req.user) return;
        // Skip if controller already recorded an explicit detailed activity for this request
        if (req._activityLogged) return;

        const classified = classifyRequest(req);
        if (!classified) return;

        if (req.student) {
            logUserActivity({
                actorType: 'student',
                actorId: req.student._id,
                actorName: req.student.name || '',
                actorIdentifier: req.student.usn || req.student.mobile || '',
                actorRole: 'student',
                collegeId: req.student.collegeId?._id || req.student.collegeId || null,
                category: classified.category,
                action: classified.action,
                summary: classified.summary,
                method: req.method,
                path: (req.originalUrl || req.path || '').split('?')[0],
                statusCode: res.statusCode,
                metadata: {
                    device: summarizeDevice(req.headers?.['user-agent'])
                },
                req
            });
        } else if (req.user) {
            const fullName =
                `${req.user.firstName || ''} ${req.user.lastName || ''}`.trim() ||
                req.user.username ||
                req.user.email ||
                '';
            logUserActivity({
                actorType: 'user',
                actorId: req.user._id,
                actorName: fullName,
                actorIdentifier: req.user.employeeId || req.user.email || req.user.phone || '',
                actorRole: req.user.role || 'staff',
                collegeId: req.user.collegeId?._id || req.user.collegeId || null,
                category: classified.category,
                action: classified.action,
                summary: classified.summary,
                method: req.method,
                path: (req.originalUrl || req.path || '').split('?')[0],
                statusCode: res.statusCode,
                metadata: {
                    device: summarizeDevice(req.headers?.['user-agent'])
                },
                req
            });
        }
    });

    next();
};

module.exports = {
    logUserActivity,
    activityTrackingMiddleware,
    summarizeDevice,
    getClientIp
};
