const mongoose = require('mongoose');

const sqlTestCaseSchema = new mongoose.Schema(
    {
        name: { type: String, default: 'Default Test Case' },
        setupSql: { type: String, default: '' },
        expectedQuery: { type: String, default: '' },
        expectedColumns: { type: [String], default: [] },
        expectedRows: { type: [[mongoose.Schema.Types.Mixed]], default: null },
        checkColumnNames: { type: Boolean, default: true },
        orderMatters: { type: Boolean, default: false },
        isHidden: { type: Boolean, default: false },
        weight: { type: Number, default: 1 }
    },
    { _id: true }
);

const sqlLabAssignmentSchema = new mongoose.Schema(
    {
        title: {
            type: String,
            required: [true, 'Assignment title is required'],
            trim: true
        },
        description: {
            type: String,
            required: [true, 'Problem description is required']
        },
        mode: {
            type: String,
            enum: ['assignment', 'assessment'],
            default: 'assignment'
        },
        topic: {
            type: String,
            default: 'select_from'
        },
        difficulty: {
            type: String,
            enum: ['Beginner', 'Intermediate', 'Advanced'],
            default: 'Intermediate'
        },
        databaseId: {
            type: String,
            enum: ['company', 'college', 'ecommerce', 'hospital', 'library', 'banking'],
            default: 'company'
        },
        relevantTables: {
            type: [String],
            default: []
        },
        starterSql: {
            type: String,
            default: '-- Write your PostgreSQL query here\nSELECT '
        },
        solutionSql: {
            type: String,
            required: [true, 'Reference solution SQL is required for deterministic grading']
        },
        checkColumnNames: {
            type: Boolean,
            default: true
        },
        orderMatters: {
            type: Boolean,
            default: false
        },
        testCases: {
            type: [sqlTestCaseSchema],
            default: []
        },
        hints: {
            type: [String],
            default: []
        },
        maxMarks: {
            type: Number,
            default: 10,
            min: 1
        },
        maxAttempts: {
            type: Number,
            default: 0, // 0 = unlimited
            min: 0
        },
        deadline: {
            type: Date,
            default: null
        },
        collegeId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: 'College',
            default: null,
            index: true
        },
        courseIds: [
            {
                type: mongoose.Schema.Types.ObjectId,
                ref: 'Course'
            }
        ],
        batchIds: [
            {
                type: mongoose.Schema.Types.ObjectId,
                ref: 'Batch'
            }
        ],
        status: {
            type: String,
            enum: ['published', 'draft', 'closed'],
            default: 'published'
        },
        createdBy: {
            type: mongoose.Schema.Types.ObjectId,
            ref: 'User',
            required: true
        }
    },
    { timestamps: true }
);

sqlLabAssignmentSchema.index({ batchIds: 1, status: 1, createdAt: -1 });
sqlLabAssignmentSchema.index({ courseIds: 1, status: 1 });
sqlLabAssignmentSchema.index({ createdBy: 1, createdAt: -1 });

module.exports = mongoose.model('SqlLabAssignment', sqlLabAssignmentSchema);
