const express = require('express');
const multer = require('multer');
const router = express.Router();
const {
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
} = require('../controllers/practiceExamController');

const upload = multer({
    storage: multer.memoryStorage(),
    limits: { fileSize: 10 * 1024 * 1024 } // 10 MB max Excel/CSV
});

// Download Excel Question Paper Template (authenticated staff/admin)
router.get('/template/excel', protectPracticeActor, requirePracticeAdmin, downloadExcelTemplate);

// Parse Uploaded Excel / CSV Question Paper
router.post(
    '/parse-excel',
    protectPracticeActor,
    requirePracticeAdmin,
    upload.single('file'),
    parseExcelQuestions
);

// Admin & Ops Admin Management Endpoints
router.get('/admin/targets', protectPracticeActor, requirePracticeAdmin, getTargetingOptions);
router.get('/admin/overview', protectPracticeActor, getAdminOverview);
router.get('/admin/results', protectPracticeActor, getPracticeExamResults);
router.get('/admin/results/export', protectPracticeActor, exportPracticeExamResultsCsv);
router.get('/admin/exams/:examId/results', protectPracticeActor, getPracticeExamResults);
router.get('/admin/exams/:id', protectPracticeActor, requirePracticeAdmin, getAdminPracticeExamById);

router.post('/categories', protectPracticeActor, requirePracticeAdmin, createCategory);
router.put('/categories/:id', protectPracticeActor, requirePracticeAdmin, updateCategory);
router.delete('/categories/:id', protectPracticeActor, requirePracticeAdmin, deleteCategory);

router.post('/exams', protectPracticeActor, requirePracticeAdmin, createPracticeExam);
router.put('/exams/:id', protectPracticeActor, requirePracticeAdmin, updatePracticeExam);
router.post('/exams/:id/duplicate', protectPracticeActor, requirePracticeAdmin, duplicatePracticeExam);
router.delete('/exams/:id', protectPracticeActor, requirePracticeAdmin, deletePracticeExam);

// Student & Runner Endpoints
router.get('/catalog', protectPracticeActor, getStudentPracticeCatalog);
router.get('/exams/:examId/start', protectPracticeActor, startPracticeExam);
router.post('/exams/:examId/submit', protectPracticeActor, submitPracticeExam);
router.get('/attempts/:attemptId/review', protectPracticeActor, getPracticeAttemptReview);

module.exports = router;
