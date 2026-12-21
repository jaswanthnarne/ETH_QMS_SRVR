const express = require('express');
const router = express.Router();
const multer = require('multer');
const upload = multer({ 
    storage: multer.memoryStorage(), 
    limits: { fileSize: 5 * 1024 * 1024 } 
});
const { protectStudent } = require('../middleware/authMiddleware');
const {
    getPublicColleges,
    loginStudent,
    setupStudentPassword,
    changeStudentPassword,
    updateStudentProfile,
    uploadStudentResume,
    getStudentMe,
    getStudentAttempts,
    getStudentActiveExams,
    getStudentTodos,
    createStudentTodo,
    updateStudentTodo,
    deleteStudentTodoPermanently,
    getStudentStudyMaterials,
    logStudentClientActivity
} = require('../controllers/studentAuthController');


const { getStudentLeaderboard } = require('../controllers/analyticsController');

router.get('/colleges', getPublicColleges);
router.post('/login', loginStudent);
router.post('/setup-password', setupStudentPassword);

// Protected routes
router.use(protectStudent);
router.get('/session-check', (req, res) => res.json({ success: true, activeSessionId: req.student?.activeSessionId || null }));
router.get('/me', getStudentMe);
router.post('/activity', logStudentClientActivity);
router.put('/change-password', changeStudentPassword);
router.put('/profile', updateStudentProfile);

router.post('/resume', upload.single('resume'), uploadStudentResume);
router.get('/attempts', getStudentAttempts);
router.get('/active-exams', getStudentActiveExams);
router.get('/leaderboard', getStudentLeaderboard);

// Todo routes
router.get('/todos', getStudentTodos);
router.post('/todos', createStudentTodo);
router.put('/todos/:id', updateStudentTodo);
router.delete('/todos/:id', deleteStudentTodoPermanently);

// Study materials route
router.get('/study-materials', getStudentStudyMaterials);
module.exports = router;
