const express = require('express');
const router = express.Router();
const { loginUser, getMe, seedAdmin, logStaffClientActivity } = require('../controllers/authController');
const { protect } = require('../middleware/authMiddleware');

router.post('/login', loginUser);
router.get('/session-check', protect, (req, res) => res.json({ success: true, activeSessionId: req.user?.activeSessionId || null }));
router.get('/me', protect, getMe);
router.post('/activity', protect, logStaffClientActivity);
router.post('/seed-admin', seedAdmin); // Temporary for initial setup

module.exports = router;
