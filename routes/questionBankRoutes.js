const express = require('express');
const multer = require('multer');
const router = express.Router();
const { protect, authorize } = require('../middleware/authMiddleware');
const {
    getBankCatalog,
    getCourseModules,
    getQuestions,
    createQuestion,
    bulkCreateQuestions,
    updateQuestion,
    deleteQuestion,
    downloadUnifiedTemplate,
    downloadObjectiveTemplate,
    downloadProgrammingTemplate,
    importQuestionsFromExcel,
    previewCrossCollegeBank,
    importFromOtherCollege,
    importToExam,
    getBankStats
} = require('../controllers/questionBankController');

const upload = multer({
    storage: multer.memoryStorage(),
    limits: { fileSize: 15 * 1024 * 1024 }
});

router.use(protect);
router.use(authorize('super_admin', 'college_admin', 'ops_admin', 'ast_ops_admin', 'regional_manager', 'asst_rm'));

// Read & Analytics
router.get('/', getQuestions);
router.get('/catalog', getBankCatalog);
router.get('/stats', getBankStats);
router.get('/course-modules/:courseId', getCourseModules);

// Templates (Unified All-Modules Single-Sheet + Legacy Aliases)
router.get('/template/unified', downloadUnifiedTemplate);
router.get('/template/objective', downloadObjectiveTemplate);
router.get('/template/programming', downloadProgrammingTemplate);

// Cross-College Question Bank Import (OPS Admin & Admin)
router.get(
    '/cross-college/preview',
    authorize('super_admin', 'college_admin', 'ops_admin', 'ast_ops_admin'),
    previewCrossCollegeBank
);
router.post(
    '/cross-college/import',
    authorize('super_admin', 'college_admin', 'ops_admin', 'ast_ops_admin'),
    importFromOtherCollege
);

// Bulk Excel Import & CRUD
router.post(
    '/import-excel',
    authorize('super_admin', 'college_admin', 'ops_admin', 'ast_ops_admin'),
    upload.single('file'),
    importQuestionsFromExcel
);
router.post(
    '/bulk-create',
    authorize('super_admin', 'college_admin', 'ops_admin', 'ast_ops_admin'),
    bulkCreateQuestions
);
router.post('/', authorize('super_admin', 'college_admin', 'ops_admin', 'ast_ops_admin'), createQuestion);
router.put('/:id', authorize('super_admin', 'college_admin', 'ops_admin', 'ast_ops_admin'), updateQuestion);
router.delete('/:id', authorize('super_admin', 'college_admin', 'ops_admin', 'ast_ops_admin'), deleteQuestion);
router.post('/import-to-exam', authorize('super_admin', 'college_admin', 'ops_admin', 'ast_ops_admin'), importToExam);

module.exports = router;
