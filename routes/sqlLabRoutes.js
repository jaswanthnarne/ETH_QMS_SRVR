const express = require('express');
const router = express.Router();
const {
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
} = require('../controllers/sqlLabController');

// Student & Staff Workspace
router.get('/workspace', protectSqlActor, getSqlLabWorkspace);
router.post('/progress/lesson', protectSqlActor, completeSqlLesson);
router.post('/progress/heartbeat', protectSqlActor, recordSqlHeartbeat);

// Trusted Server-Side PGlite Evaluation
router.post('/practice/:exerciseId/submit', protectSqlActor, submitPracticeExercise);
router.post('/assignments/:assignmentId/submit', protectSqlActor, submitSqlAssignment);

// Admin & Ops Admin SQL Lab Management
router.get('/admin/config', protectSqlActor, requireRoles(ACCESS_MANAGE_ROLES), getAdminSqlLabConfig);
router.put('/admin/config/global', protectSqlActor, requireRoles(GLOBAL_CONFIG_ROLES), updateGlobalSqlConfig);
router.put('/admin/access', protectSqlActor, requireRoles(ACCESS_MANAGE_ROLES), upsertSqlLabAccess);
router.delete('/admin/access/:id', protectSqlActor, requireRoles(ACCESS_MANAGE_ROLES), deleteSqlLabAccess);
router.get('/admin/students', protectSqlActor, requireRoles(ACCESS_MANAGE_ROLES), searchSqlLabStudents);
router.post('/admin/students/:studentId/reset-sandbox', protectSqlActor, requireRoles(ACCESS_MANAGE_ROLES), resetStudentSandbox);

// Trainer & Admin Assignments & Analytics
router.get('/assignments', protectSqlActor, requireRoles(ASSIGNMENT_MANAGE_ROLES), listSqlAssignments);
router.post('/assignments', protectSqlActor, requireRoles(ASSIGNMENT_MANAGE_ROLES), createSqlAssignment);
router.put('/assignments/:id', protectSqlActor, requireRoles(ASSIGNMENT_MANAGE_ROLES), updateSqlAssignment);
router.delete('/assignments/:id', protectSqlActor, requireRoles(ASSIGNMENT_MANAGE_ROLES), deleteSqlAssignment);
router.get('/analytics', protectSqlActor, requireRoles(ASSIGNMENT_MANAGE_ROLES), getSqlLabAnalytics);

module.exports = router;
