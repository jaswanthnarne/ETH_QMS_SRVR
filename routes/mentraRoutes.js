const express = require('express');
const router = express.Router();
const { protectMentraActor, getMentraContext } = require('../controllers/mentraController');

router.get('/context', protectMentraActor, getMentraContext);

module.exports = router;
