const mongoose = require('mongoose');

const sqlLabAccessSchema = new mongoose.Schema(
    {
        scopeType: {
            type: String,
            enum: ['course', 'batch', 'student'],
            required: true,
            index: true
        },
        collegeId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: 'College',
            default: null,
            index: true
        },
        courseId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: 'Course',
            default: null,
            index: true
        },
        batchId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: 'Batch',
            default: null,
            index: true
        },
        studentId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: 'Student',
            default: null,
            index: true
        },
        enabled: {
            type: Boolean,
            default: true
        },
        // Optional overrides — empty/null means inherit from parent scope
        enabledModules: {
            type: [String],
            default: null
        },
        enabledDatabases: {
            type: [String],
            default: null
        },
        enableIndependentLearning: {
            type: Boolean,
            default: null
        },
        enablePractice: {
            type: Boolean,
            default: null
        },
        enableAssignments: {
            type: Boolean,
            default: null
        },
        enableAssessments: {
            type: Boolean,
            default: null
        },
        accessStartDate: {
            type: Date,
            default: null
        },
        accessEndDate: {
            type: Date,
            default: null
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

sqlLabAccessSchema.index(
    { scopeType: 1, collegeId: 1, courseId: 1, batchId: 1, studentId: 1 },
    { unique: true }
);

module.exports = mongoose.model('SqlLabAccess', sqlLabAccessSchema);
