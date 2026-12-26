const express = require('express');
const router = express.Router();
const {
    protectAnyActor,
    requireFeatureAdmin,
    getEffectiveFeatures,
    getFeatureControlMeta,
    resolveScopePreview,
    upsertFeatureRule,
    deleteFeatureRule
} = require('../controllers/featureControlController');

// Effective resolved feature flags for the logged-in student or trainer (or admin)
router.get('/effective', protectAnyActor, getEffectiveFeatures);

// Admin / Ops Admin / College Admin Feature Control Center
router.get('/meta', protectAnyActor, requireFeatureAdmin, getFeatureControlMeta);
router.get('/resolve', protectAnyActor, requireFeatureAdmin, resolveScopePreview);
router.put('/rules', protectAnyActor, requireFeatureAdmin, upsertFeatureRule);
router.delete('/rules/:id', protectAnyActor, requireFeatureAdmin, deleteFeatureRule);

module.exports = router;
