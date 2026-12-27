const jwt = require('jsonwebtoken');
const mongoose = require('mongoose');
const FeatureControlRule = require('../models/FeatureControlRule');
const User = require('../models/User');
const Student = require('../models/Student');
const College = require('../models/College');
const Course = require('../models/Course');
const Batch = require('../models/Batch');
const { logAudit } = require('../utils/auditHelper');

const emitDataUpdated = (req, resource, action, data = {}) => {
    try {
        const io = req.app?.get('socketio');
        if (!io) return;
        io.emit('data_updated', {
            resource,
            action,
            data,
            timestamp: new Date()
        });
    } catch (err) {
        console.error('Socket emit failed:', err.message);
    }
};

const FEATURE_CATALOG = [
    // Student Portal Modules
    {
        key: 'meta_batch',
        label: 'Meta Batch',
        description: 'Batchmate overview, cohort analytics, and peer rankings.',
        portal: 'student',
        group: 'Academic',
        defaultEnabled: true
    },
    {
        key: 'exams',
        label: 'Live Exams',
        description: 'Proctored exam entry room and live scheduled assessments.',
        portal: 'student',
        group: 'Assessments',
        defaultEnabled: true
    },
    {
        key: 'practice_exams',
        label: 'Practice Exams',
        description: 'Self-paced practice series, chapter-wise drills, and coding practice.',
        portal: 'student',
        group: 'Assessments',
        defaultEnabled: true
    },
    {
        key: 'code2career',
        label: 'Code2Career Arena',
        description: 'Company-specific coding challenges and interview preparation lab.',
        portal: 'student',
        group: 'Assessments & Career',
        defaultEnabled: true
    },
    {
        key: 'placements',
        label: 'Placements',
        description: 'Campus placement drives, job listings, and application tracking.',
        portal: 'student',
        group: 'Assessments & Career',
        defaultEnabled: true
    },
    {
        key: 'attendance',
        label: 'Attendance',
        description: 'Daily attendance logs and percentage breakdown.',
        portal: 'student',
        group: 'Academic',
        defaultEnabled: true
    },
    {
        key: 'study_material',
        label: 'Study Material',
        description: 'Batch notes, slides, PDFs, and course reference materials.',
        portal: 'student',
        group: 'Learning',
        defaultEnabled: true
    },
    {
        key: 'bytebase',
        label: 'ByteBase',
        description: 'Programming language syntax reference and quick guides.',
        portal: 'student',
        group: 'Learning',
        defaultEnabled: true
    },
    {
        key: 'algoplay',
        label: 'AlgoPlay',
        description: 'Interactive algorithm visualizations and DSA playgrounds.',
        portal: 'student',
        group: 'Learning',
        defaultEnabled: true
    },
    {
        key: 'sql_lab',
        label: 'SQL Lab',
        description: 'Interactive PostgreSQL playground, animated query visualizer, lessons, practice bank, and SQL assignments.',
        portal: 'student',
        group: 'Learning',
        defaultEnabled: true
    },
    {
        key: 'blogs',
        label: 'Blogs',
        description: 'Technical articles, placement tips, and campus blog posts.',
        portal: 'student',
        group: 'Learning',
        defaultEnabled: true
    },
    {
        key: 'todo',
        label: 'To-Do List',
        description: 'Personal study task tracker and daily goals.',
        portal: 'student',
        group: 'Engagement & Tools',
        defaultEnabled: true
    },
    {
        key: 'brain_games',
        label: 'Brain Games',
        description: 'Aptitude & logic mini-games for cognitive warm-ups.',
        portal: 'student',
        group: 'Engagement & Tools',
        defaultEnabled: true
    },
    {
        key: 'type_speed',
        label: 'Type Speed',
        description: 'Typing speed & accuracy practice lab.',
        portal: 'student',
        group: 'Engagement & Tools',
        defaultEnabled: true
    },
    {
        key: 'mentra_bot',
        label: 'Mentra Assistant',
        description: 'Floating LMS awareness assistant widget (auto-hidden during exams).',
        portal: 'student',
        group: 'Engagement & Tools',
        defaultEnabled: true
    },

    // Trainer Portal Modules
    {
        key: 'trainer_bytebase',
        label: 'ByteBase (Trainer)',
        description: 'Optional programming language reference hub for trainers.',
        portal: 'trainer',
        group: 'Optional Learning Tools',
        defaultEnabled: false
    },
    {
        key: 'trainer_algoplay',
        label: 'AlgoPlay (Trainer)',
        description: 'Optional interactive algorithm visualizer for trainers.',
        portal: 'trainer',
        group: 'Optional Learning Tools',
        defaultEnabled: false
    },
    {
        key: 'trainer_blogs',
        label: 'Blogs (Trainer)',
        description: 'Allow trainers to browse and contribute technical blog posts.',
        portal: 'trainer',
        group: 'Optional Learning Tools',
        defaultEnabled: true
    },
    {
        key: 'trainer_practice_exams',
        label: 'Practice Exams (Trainer)',
        description: 'View practice exams & inspect batch students’ practice results.',
        portal: 'trainer',
        group: 'Assessments & Operations',
        defaultEnabled: true
    },
    {
        key: 'trainer_sql_lab',
        label: 'SQL Lab (Trainer)',
        description: 'Create SQL assignments, grade submissions, and track batch SQL Lab analytics.',
        portal: 'trainer',
        group: 'Assessments & Operations',
        defaultEnabled: true
    },
    {
        key: 'trainer_study_materials',
        label: 'Study Materials (Trainer)',
        description: 'Upload and manage study notes for assigned batches.',
        portal: 'trainer',
        group: 'Assessments & Operations',
        defaultEnabled: true
    },
    {
        key: 'trainer_attendance',
        label: 'Attendance (Trainer)',
        description: 'Mark daily batch attendance and view attendance history.',
        portal: 'trainer',
        group: 'Assessments & Operations',
        defaultEnabled: true
    },
    {
        key: 'trainer_search_user',
        label: 'Search User (Trainer)',
        description: 'Look up student profiles and exam activity within assigned batches.',
        portal: 'trainer',
        group: 'Reporting & Lookup',
        defaultEnabled: true
    },
    {
        key: 'trainer_analytics',
        label: 'Analytics (Trainer)',
        description: 'Exam score analytics and pass-rate insights.',
        portal: 'trainer',
        group: 'Reporting & Lookup',
        defaultEnabled: true
    },
    {
        key: 'trainer_reports',
        label: 'Reports & Exports (Trainer)',
        description: 'Export batch results and assessment reports.',
        portal: 'trainer',
        group: 'Reporting & Lookup',
        defaultEnabled: true
    }
];

const VALID_FEATURE_KEYS = new Set(FEATURE_CATALOG.map((f) => f.key));
const DEFAULT_FEATURES_MAP = FEATURE_CATALOG.reduce((acc, f) => {
    acc[f.key] = Boolean(f.defaultEnabled);
    return acc;
}, {});

const ADMIN_CONTROL_ROLES = ['super_admin', 'ops_admin', 'ast_ops_admin', 'college_admin'];

const toObjId = (val) => {
    if (!val) return null;
    try {
        return new mongoose.Types.ObjectId(String(val));
    } catch {
        return null;
    }
};

const ruleMapToPlain = (featuresMap) => {
    const out = {};
    if (!featuresMap) return out;
    if (featuresMap instanceof Map) {
        featuresMap.forEach((v, k) => {
            if (VALID_FEATURE_KEYS.has(k) && typeof v === 'boolean') out[k] = v;
        });
    } else if (typeof featuresMap === 'object') {
        Object.entries(featuresMap).forEach(([k, v]) => {
            if (VALID_FEATURE_KEYS.has(k) && typeof v === 'boolean') out[k] = v;
        });
    }
    return out;
};

/* ─────────────────── Auth Middleware (Staff OR Student) ─────────────────── */
const protectAnyActor = async (req, res, next) => {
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

const requireFeatureAdmin = (req, res, next) => {
    if (req.actorType !== 'staff' || !ADMIN_CONTROL_ROLES.includes(req.user?.role)) {
        return res.status(403).json({
            success: false,
            error: 'Only Super Admin, Ops Admin, Asst. Ops Admin, or College Admin can manage Feature Controls.'
        });
    }
    return next();
};

/* ─────────────────── Hierarchical Resolution Engine ─────────────────── */
const resolveHierarchyForContext = async ({ collegeId = null, courseId = null, batchId = null } = {}) => {
    const cOid = toObjId(collegeId);
    const crOid = toObjId(courseId);
    const bOid = toObjId(batchId);

    const orClauses = [{ scopeType: 'global' }];
    if (cOid) orClauses.push({ scopeType: 'college', collegeId: cOid, courseId: null, batchId: null });
    if (crOid) {
        orClauses.push({ scopeType: 'course', courseId: crOid, collegeId: null, batchId: null });
        if (cOid) {
            orClauses.push({ scopeType: 'course', courseId: crOid, collegeId: cOid, batchId: null });
        }
    }
    if (bOid) orClauses.push({ scopeType: 'batch', batchId: bOid });

    const rules = await FeatureControlRule.find({ $or: orClauses }).lean();

    const findRule = (predicate) => rules.find(predicate) || null;
    const globalRule = findRule((r) => r.scopeType === 'global');
    const collegeRule = cOid
        ? findRule((r) => r.scopeType === 'college' && String(r.collegeId) === String(cOid))
        : null;
    const courseGlobalRule = crOid
        ? findRule((r) => r.scopeType === 'course' && String(r.courseId) === String(crOid) && !r.collegeId)
        : null;
    const courseCollegeRule =
        crOid && cOid
            ? findRule(
                  (r) =>
                      r.scopeType === 'course' &&
                      String(r.courseId) === String(crOid) &&
                      String(r.collegeId) === String(cOid)
              )
            : null;
    const batchRule = bOid
        ? findRule((r) => r.scopeType === 'batch' && String(r.batchId) === String(bOid))
        : null;

    const layers = [
        { source: 'Global', map: ruleMapToPlain(globalRule?.features) },
        { source: 'College', map: ruleMapToPlain(collegeRule?.features) },
        { source: 'Course', map: ruleMapToPlain(courseGlobalRule?.features) },
        { source: 'College Course', map: ruleMapToPlain(courseCollegeRule?.features) },
        { source: 'Batch', map: ruleMapToPlain(batchRule?.features) }
    ];

    const resolved = {};
    const sources = {};
    for (const item of FEATURE_CATALOG) {
        let val = Boolean(item.defaultEnabled);
        let src = 'Default';
        for (const layer of layers) {
            if (typeof layer.map[item.key] === 'boolean') {
                val = layer.map[item.key];
                src = layer.source;
            }
        }
        resolved[item.key] = val;
        sources[item.key] = src;
    }

    return {
        resolved,
        sources,
        rulesByLayer: {
            globalRule,
            collegeRule,
            courseGlobalRule,
            courseCollegeRule,
            batchRule
        }
    };
};

/* ─────────────────── GET /api/feature-controls/effective ─────────────────── */
const getEffectiveFeatures = async (req, res) => {
    try {
        if (req.actorType === 'student') {
            const student = req.student;
            let courseId = null;
            if (student.batchId) {
                const batch = await Batch.findById(student.batchId).select('courseId collegeId').lean();
                if (batch?.courseId) courseId = batch.courseId;
            }
            const { resolved, sources } = await resolveHierarchyForContext({
                collegeId: student.collegeId || null,
                courseId,
                batchId: student.batchId || null
            });
            return res.json({
                success: true,
                portal: 'student',
                features: resolved,
                sources
            });
        }

        const user = req.user;
        if (user.role === 'trainer') {
            const requestedCollegeId = req.query.collegeId && mongoose.Types.ObjectId.isValid(req.query.collegeId)
                ? req.query.collegeId
                : null;

            const batchQuery = { trainerId: user._id };
            if (requestedCollegeId) batchQuery.collegeId = requestedCollegeId;
            const trainerBatches = await Batch.find(batchQuery).select('_id collegeId courseId').lean();

            if (trainerBatches.length > 0) {
                const contexts = await Promise.all(
                    trainerBatches.map((b) =>
                        resolveHierarchyForContext({
                            collegeId: b.collegeId,
                            courseId: b.courseId || null,
                            batchId: b._id
                        })
                    )
                );

                // Merge across trainer's active batches: if enabled in ANY active batch context, keep visible
                const merged = {};
                const mergedSources = {};
                for (const item of FEATURE_CATALOG) {
                    const anyOn = contexts.some((c) => c.resolved[item.key] === true);
                    const winningCtx = contexts.find((c) => c.resolved[item.key] === anyOn) || contexts[0];
                    merged[item.key] = anyOn;
                    mergedSources[item.key] = winningCtx?.sources?.[item.key] || 'Default';
                }

                return res.json({
                    success: true,
                    portal: 'trainer',
                    features: merged,
                    sources: mergedSources
                });
            }

            // Trainer has no batches yet -> resolve via collegeId or global
            const fallbackCollege = requestedCollegeId || user.collegeId || (user.assignedColleges?.[0] || null);
            const { resolved, sources } = await resolveHierarchyForContext({ collegeId: fallbackCollege });
            return res.json({
                success: true,
                portal: 'trainer',
                features: resolved,
                sources
            });
        }

        // Admins always get full access + global catalog defaults
        return res.json({
            success: true,
            portal: 'admin',
            features: { ...DEFAULT_FEATURES_MAP },
            sources: {}
        });
    } catch (err) {
        console.error('getEffectiveFeatures error:', err);
        return res.status(500).json({ success: false, error: 'Failed to resolve feature controls' });
    }
};

/* ─────────────────── GET /api/feature-controls/meta ─────────────────── */
const getFeatureControlMeta = async (req, res) => {
    try {
        const isCollegeAdmin = req.user.role === 'college_admin' && req.user.collegeId;
        const collegeFilter = isCollegeAdmin ? { _id: req.user.collegeId } : {};
        const batchFilter = isCollegeAdmin ? { collegeId: req.user.collegeId } : {};

        const [colleges, courses, batches, rules] = await Promise.all([
            College.find(collegeFilter).select('name code').sort({ name: 1 }).lean(),
            Course.find().select('name code program modulesCount').sort({ name: 1 }).lean(),
            Batch.find(batchFilter)
                .select('batchName collegeId courseId department program status')
                .populate('collegeId', 'name code')
                .populate('courseId', 'name code')
                .sort({ batchName: 1 })
                .lean(),
            FeatureControlRule.find(
                isCollegeAdmin
                    ? {
                          $or: [
                              { scopeType: 'global' },
                              { collegeId: req.user.collegeId },
                              { scopeType: 'batch', batchId: { $in: (await Batch.find({ collegeId: req.user.collegeId }).select('_id').lean()).map((b) => b._id) } }
                          ]
                      }
                    : {}
            )
                .populate('collegeId', 'name code')
                .populate('courseId', 'name code')
                .populate({
                    path: 'batchId',
                    select: 'batchName department collegeId courseId',
                    populate: [
                        { path: 'collegeId', select: 'name code' },
                        { path: 'courseId', select: 'name code' }
                    ]
                })
                .populate('updatedBy', 'firstName lastName role')
                .sort({ scopeType: 1, updatedAt: -1 })
                .lean()
        ]);

        const serializedRules = rules.map((r) => ({
            ...r,
            features: ruleMapToPlain(r.features),
            overrideCount: Object.keys(ruleMapToPlain(r.features)).length
        }));

        return res.json({
            success: true,
            isCollegeAdmin: Boolean(isCollegeAdmin),
            assignedCollegeId: isCollegeAdmin ? String(req.user.collegeId) : null,
            catalog: FEATURE_CATALOG,
            colleges,
            courses,
            batches,
            rules: serializedRules
        });
    } catch (err) {
        console.error('getFeatureControlMeta error:', err);
        return res.status(500).json({ success: false, error: 'Failed to load feature control configuration' });
    }
};

/* ─────────────────── GET /api/feature-controls/resolve ─────────────────── */
const resolveScopePreview = async (req, res) => {
    try {
        const scopeType = String(req.query.scopeType || 'global');
        const isCollegeAdmin = req.user.role === 'college_admin' && req.user.collegeId;

        let collegeId = req.query.collegeId || null;
        let courseId = req.query.courseId || null;
        let batchId = req.query.batchId || null;

        if (isCollegeAdmin && scopeType !== 'global') {
            collegeId = String(req.user.collegeId);
        }

        if (scopeType === 'batch' && batchId) {
            const batch = await Batch.findById(batchId).select('collegeId courseId').lean();
            if (batch) {
                collegeId = batch.collegeId ? String(batch.collegeId) : collegeId;
                courseId = batch.courseId ? String(batch.courseId) : courseId;
            }
        }

        // Compute parent inherited values (strictly ABOVE current scopeType)
        let parentContext = {};
        if (scopeType === 'global') {
            parentContext = null;
        } else if (scopeType === 'college') {
            parentContext = {};
        } else if (scopeType === 'course') {
            parentContext = collegeId ? { collegeId } : {};
        } else if (scopeType === 'batch') {
            parentContext = { collegeId, courseId };
        }

        const inherited = {};
        const inheritedSources = {};
        if (!parentContext) {
            FEATURE_CATALOG.forEach((f) => {
                inherited[f.key] = Boolean(f.defaultEnabled);
                inheritedSources[f.key] = 'Default';
            });
        } else {
            const parentRes = await resolveHierarchyForContext(parentContext);
            Object.assign(inherited, parentRes.resolved);
            Object.assign(inheritedSources, parentRes.sources);
        }

        // Load exact rule at this scope
        const exactQuery = {
            scopeType,
            collegeId: scopeType === 'college' || (scopeType === 'course' && collegeId) ? toObjId(collegeId) : null,
            courseId: scopeType === 'course' ? toObjId(courseId) : null,
            batchId: scopeType === 'batch' ? toObjId(batchId) : null
        };
        const exactRule = await FeatureControlRule.findOne(exactQuery).lean();
        const ownFeatures = ruleMapToPlain(exactRule?.features);

        const effective = {};
        const effectiveSources = {};
        const ownLabel =
            scopeType === 'global'
                ? 'Global'
                : scopeType === 'college'
                ? 'College'
                : scopeType === 'course'
                ? collegeId
                    ? 'College Course'
                    : 'Course'
                : 'Batch';

        for (const item of FEATURE_CATALOG) {
            if (typeof ownFeatures[item.key] === 'boolean') {
                effective[item.key] = ownFeatures[item.key];
                effectiveSources[item.key] = ownLabel;
            } else {
                effective[item.key] = inherited[item.key];
                effectiveSources[item.key] = inheritedSources[item.key];
            }
        }

        return res.json({
            success: true,
            scopeType,
            ruleId: exactRule?._id || null,
            notes: exactRule?.notes || '',
            ownFeatures,
            inherited,
            inheritedSources,
            effective,
            effectiveSources
        });
    } catch (err) {
        console.error('resolveScopePreview error:', err);
        return res.status(500).json({ success: false, error: 'Failed to resolve feature scope preview' });
    }
};

/* ─────────────────── PUT /api/feature-controls/rules ─────────────────── */
const upsertFeatureRule = async (req, res) => {
    try {
        const { scopeType, collegeId, courseId, batchId, features = {}, notes = '' } = req.body || {};
        const isCollegeAdmin = req.user.role === 'college_admin' && req.user.collegeId;

        if (!['global', 'college', 'course', 'batch'].includes(scopeType)) {
            return res.status(400).json({ success: false, error: 'Invalid scopeType.' });
        }
        if (isCollegeAdmin && scopeType === 'global') {
            return res.status(403).json({ success: false, error: 'Only Global / Ops Admins can edit Global Defaults.' });
        }

        let finalCollegeId = null;
        let finalCourseId = null;
        let finalBatchId = null;
        let auditTargetName = 'Global Defaults';

        if (scopeType === 'college') {
            const cid = isCollegeAdmin ? toObjId(req.user.collegeId) : toObjId(collegeId);
            if (!cid) return res.status(400).json({ success: false, error: 'College is required for College scope.' });
            finalCollegeId = cid;
            const cDoc = await College.findById(cid).select('name code').lean();
            auditTargetName = `College: ${cDoc?.name || cid}`;
        } else if (scopeType === 'course') {
            const crId = toObjId(courseId);
            if (!crId) return res.status(400).json({ success: false, error: 'Course is required for Course scope.' });
            finalCourseId = crId;
            if (isCollegeAdmin) {
                finalCollegeId = toObjId(req.user.collegeId);
            } else if (collegeId) {
                finalCollegeId = toObjId(collegeId);
            }
            const crDoc = await Course.findById(crId).select('name code').lean();
            auditTargetName = `Course: ${crDoc?.name || crId}${finalCollegeId ? ' (College Scoped)' : ''}`;
        } else if (scopeType === 'batch') {
            const bId = toObjId(batchId);
            if (!bId) return res.status(400).json({ success: false, error: 'Batch is required for Batch scope.' });
            const bDoc = await Batch.findById(bId).select('batchName collegeId').lean();
            if (!bDoc) return res.status(404).json({ success: false, error: 'Batch not found.' });
            if (isCollegeAdmin && String(bDoc.collegeId) !== String(req.user.collegeId)) {
                return res.status(403).json({ success: false, error: 'Batch is outside your college scope.' });
            }
            finalBatchId = bId;
            auditTargetName = `Batch: ${bDoc.batchName}`;
        }

        // Sanitize: keep only valid keys with explicit boolean values (null / undefined means Inherit!)
        const cleanFeatures = {};
        if (features && typeof features === 'object') {
            Object.entries(features).forEach(([k, v]) => {
                if (VALID_FEATURE_KEYS.has(k) && typeof v === 'boolean') {
                    cleanFeatures[k] = v;
                }
            });
        }

        const query = {
            scopeType,
            collegeId: finalCollegeId,
            courseId: finalCourseId,
            batchId: finalBatchId
        };

        // If non-global rule has 0 overrides, remove the empty override document cleanly
        if (scopeType !== 'global' && Object.keys(cleanFeatures).length === 0) {
            await FeatureControlRule.deleteOne(query);
            await logAudit(req, 'RESET_FEATURE_CONTROLS', 'FeatureControl', finalBatchId || finalCourseId || finalCollegeId || req.user._id, auditTargetName);
            emitDataUpdated(req, 'feature_controls', 'update', { scopeType });
            return res.json({
                success: true,
                message: `Cleared all custom overrides for ${auditTargetName} (now inheriting parent settings).`,
                cleared: true
            });
        }

        const saved = await FeatureControlRule.findOneAndUpdate(
            query,
            {
                $set: {
                    features: cleanFeatures,
                    notes: String(notes || '').trim(),
                    updatedBy: req.user._id
                }
            },
            { upsert: true, new: true, setDefaultsOnInsert: true }
        ).lean();

        await logAudit(
            req,
            'UPDATE_FEATURE_CONTROLS',
            'FeatureControl',
            saved._id,
            `${auditTargetName} (${Object.keys(cleanFeatures).length} setting(s))`
        );
        emitDataUpdated(req, 'feature_controls', 'update', { scopeType, id: saved._id });

        return res.json({
            success: true,
            message: `Saved feature controls for ${auditTargetName}.`,
            data: {
                ...saved,
                features: ruleMapToPlain(saved.features)
            }
        });
    } catch (err) {
        console.error('upsertFeatureRule error:', err);
        return res.status(500).json({ success: false, error: err.message || 'Failed to save feature controls' });
    }
};

/* ─────────────────── DELETE /api/feature-controls/rules/:id ─────────────────── */
const deleteFeatureRule = async (req, res) => {
    try {
        const rule = await FeatureControlRule.findById(req.params.id).lean();
        if (!rule) return res.status(404).json({ success: false, error: 'Feature control rule not found.' });

        const isCollegeAdmin = req.user.role === 'college_admin' && req.user.collegeId;
        if (isCollegeAdmin) {
            if (rule.scopeType === 'global') {
                return res.status(403).json({ success: false, error: 'Cannot reset Global Defaults.' });
            }
            if (rule.scopeType === 'batch' && rule.batchId) {
                const b = await Batch.findById(rule.batchId).select('collegeId').lean();
                if (!b || String(b.collegeId) !== String(req.user.collegeId)) {
                    return res.status(403).json({ success: false, error: 'Rule is outside your college scope.' });
                }
            } else if (String(rule.collegeId || '') !== String(req.user.collegeId)) {
                return res.status(403).json({ success: false, error: 'Rule is outside your college scope.' });
            }
        }

        await FeatureControlRule.deleteOne({ _id: rule._id });
        await logAudit(req, 'DELETE_FEATURE_CONTROLS', 'FeatureControl', rule._id, `Cleared ${rule.scopeType} override`);
        emitDataUpdated(req, 'feature_controls', 'delete', { scopeType: rule.scopeType, id: rule._id });

        return res.json({ success: true, message: 'Override rule cleared — scope now inherits defaults.' });
    } catch (err) {
        console.error('deleteFeatureRule error:', err);
        return res.status(500).json({ success: false, error: 'Failed to delete feature rule' });
    }
};

module.exports = {
    FEATURE_CATALOG,
    DEFAULT_FEATURES_MAP,
    protectAnyActor,
    requireFeatureAdmin,
    getEffectiveFeatures,
    getFeatureControlMeta,
    resolveScopePreview,
    upsertFeatureRule,
    deleteFeatureRule
};
