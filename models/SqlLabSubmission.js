const mongoose = require('mongoose');

const sqlLabSubmissionSchema = new mongoose.Schema(
    {
        studentId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: 'Student',
            required: true,
            index: true
        },
        collegeId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: 'College',
            default: null,
            index: true
        },
        batchId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: 'Batch',
            default: null,
            index: true
        },
        submissionType: {
            type: String,
            enum: ['practice', 'assignment', 'assessment'],
            required: true,
            index: true
        },
        exerciseId: {
            type: String,
            default: null,
            index: true
        },
        assignmentId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: 'SqlLabAssignment',
            default: null,
            index: true
        },
        topic: {
            type: String,
            default: ''
        },
        databaseId: {
            type: String,
            default: 'company'
        },
        querySql: {
            type: String,
            required: true
        },
        attemptNumber: {
            type: Number,
            default: 1
        },
        passed: {
            type: Boolean,
            default: false
        },
        score: {
            type: Number,
            default: 0
        },
        maxMarks: {
            type: Number,
            default: 10
        },
        passedCases: {
            type: Number,
            default: 0
        },
        totalCases: {
            type: Number,
            default: 1
        },
        evaluationMode: {
            type: String,
            enum: ['server_pglite', 'browser_pglite'],
            default: 'server_pglite'
        },
        executionTimeMs: {
            type: Number,
            default: 0
        },
        feedback: {
            type: String,
            default: ''
        },
        testResults: {
            type: [
                {
                    name: String,
                    passed: Boolean,
                    isHidden: Boolean,
                    message: String,
                    actualRowCount: Number,
                    expectedRowCount: Number
                }
            ],
            default: []
        }
    },
    { timestamps: true }
);

sqlLabSubmissionSchema.index({ studentId: 1, assignmentId: 1, createdAt: -1 });
sqlLabSubmissionSchema.index({ studentId: 1, exerciseId: 1, createdAt: -1 });
sqlLabSubmissionSchema.index({ batchId: 1, submissionType: 1, createdAt: -1 });

module.exports = mongoose.model('SqlLabSubmission', sqlLabSubmissionSchema);
