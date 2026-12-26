const express = require('express');
const router = express.Router();
const multer = require('multer');
const materialUpload = multer({
    storage: multer.memoryStorage(),
    limits: { fileSize: 15 * 1024 * 1024 }
});
const { protect, authorize, requireTrainerExamAccess } = require('../middleware/authMiddleware');

const { 
    getAssignedExams, 
    getTrainerStats, 
    getWaitingRoom,
    getTrainerExams,
    startSession,
    forceSubmitSession,
    publishTrainerExam,
    pauseSession,
    resumeSession,
    restartSession,
    getTrainerCollegesAndCourses,
    resetStudentAttempt,
    addExtraTime,
    getTrainerMaterials,
    uploadTrainerMaterial,
    updateTrainerMaterial,
    deleteTrainerMaterial
} = require('../controllers/trainerController');

const {
    createLog,
    getLogs,
    updateLog,
    deleteLog
} = require('../controllers/trainingLogController');

router.use(protect);
router.use(authorize('trainer', 'super_admin', 'ops_admin', 'ast_ops_admin', 'college_admin'));

router.get('/exams', getAssignedExams);
router.get('/course-exams', getTrainerExams);
router.get('/my-colleges-courses', getTrainerCollegesAndCourses);
router.get('/stats', getTrainerStats);
router.get('/waiting-room/:key', getWaitingRoom);
router.post('/waiting-room/:key/start', startSession);
router.post('/waiting-room/:key/force-submit', forceSubmitSession);
router.post('/waiting-room/:key/pause', pauseSession);
router.post('/waiting-room/:key/resume', resumeSession);
router.post('/waiting-room/:key/restart', restartSession);
router.post('/waiting-room/:key/extra-time', addExtraTime);
router.delete('/waiting-room/:key/attempts/:attemptId', resetStudentAttempt);
router.post('/exams/:id/publish', requireTrainerExamAccess, publishTrainerExam);

// Daily Training Logs CRUD Routes
router.post('/logs', createLog);
router.get('/logs', getLogs);
router.put('/logs/:id', updateLog);
router.delete('/logs/:id', deleteLog);

// Trainer Batches CRUD Routes
const { getBatches } = require('../controllers/batchController');
router.get('/batches', getBatches);

// Trainer Study Materials CRUD Routes
router.get('/materials', getTrainerMaterials);
router.post('/materials', materialUpload.single('file'), uploadTrainerMaterial);
router.put('/materials/:batchId/:materialId', materialUpload.single('file'), updateTrainerMaterial);
router.delete('/materials/:batchId/:materialId', deleteTrainerMaterial);

module.exports = router;
