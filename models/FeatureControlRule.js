const mongoose = require('mongoose');

const featureControlRuleSchema = new mongoose.Schema(
    {
        scopeType: {
            type: String,
            enum: ['global', 'college', 'course', 'batch'],
            required: true,
            index: true
        },
        collegeId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: 'College',
            default: null
        },
        courseId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: 'Course',
            default: null
        },
        batchId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: 'Batch',
            default: null
        },
        // Sparse map: keys present are explicit true/false overrides; absent keys inherit from parent scope
        features: {
            type: Map,
            of: Boolean,
            default: {}
        },
        notes: {
            type: String,
            default: '',
            trim: true
        },
        updatedBy: {
            type: mongoose.Schema.Types.ObjectId,
            ref: 'User',
            default: null
        }
    },
    { timestamps: true }
);

featureControlRuleSchema.index(
    { scopeType: 1, collegeId: 1, courseId: 1, batchId: 1 },
    { unique: true }
);

module.exports = mongoose.model('FeatureControlRule', featureControlRuleSchema);
