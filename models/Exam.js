const mongoose = require('mongoose');

const examSchema = new mongoose.Schema({
    collegeId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'College',
        required: true
    },
    courseId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Course',
        required: false
    },
    batches: [{
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Batch'
    }],
    title: {
        type: String,
        required: [true, 'Exam title is required']
    },
    department: {
        type: String,
        required: false
    },
    description: String,
    duration: {
        type: Number,
        required: [true, 'Duration in minutes is required']
    },
    totalMarks: {
        type: Number,
        default: 0
    },
    passingPercentage: {
        type: Number,
        required: true,
        default: 40
    },
    instructions: {
        type: String,
        default: 'Read questions carefully...'
    },
    scheduledDate: {
        type: Date,
        default: Date.now
    },
    expiryDate: {
        type: Date,
        required: false
    },
    status: {
        type: String,
        enum: ['draft', 'published', 'archived'],
        default: 'draft'
    },
    createdBy: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User',
        required: true
    },
    settings: {
        shuffleQuestions: { type: Boolean, default: false },
        showResultImmediately: { type: Boolean, default: true },
        allowReview: { type: Boolean, default: true },
        collectEmail: { type: Boolean, default: false },
        collectMobile: { type: Boolean, default: true },
        collectDepartment: { type: Boolean, default: true },
        enableCertificate: { type: Boolean, default: false },
        enableSections: { type: Boolean, default: false },
        enableNegativeMarking: { type: Boolean, default: false },
        negativeMarkValue: { type: Number, default: 0.25 },
        randomizeQuestions: { type: Boolean, default: false },
        randomQuestionCount: { type: Number, default: 0 },
        requireWebcam: { type: Boolean, default: false },
        requireMic: { type: Boolean, default: false },
        requireScreenshare: { type: Boolean, default: false },
        allowDownloadMarksheet: { type: Boolean, default: true },
        allowDownloadResponseMatrix: { type: Boolean, default: true },
        allowDownloadQuestionPaper: { type: Boolean, default: true },
        allowSkip: { type: Boolean, default: false }
    },
    sections: [{
        name: { type: String, required: true },
        description: String,
        order: { type: Number, default: 0 }
    }],
    questionBankBlueprint: {
        connected: { type: Boolean, default: false },
        generationMode: {
            type: String,
            enum: ['manual', 'random', 'mixed', 'none'],
            default: 'none'
        },
        sourceCollegeId: { type: mongoose.Schema.Types.ObjectId, ref: 'College', default: null },
        sourceCourseId: { type: mongoose.Schema.Types.ObjectId, ref: 'Course', default: null },
        sourceCourseName: { type: String, default: '' },
        sourceBankName: { type: String, default: '' },
        selectedModules: { type: [Number], default: [] },
        programmingMode: {
            type: String,
            enum: ['include', 'exclude', 'only'],
            default: 'include'
        },
        mcqCount: { type: Number, default: 0 },
        mcqMarks: { type: Number, default: 0 },
        codingCount: { type: Number, default: 0 },
        codingMarks: { type: Number, default: 0 },
        totalBankQuestions: { type: Number, default: 0 },
        generatedAt: { type: Date, default: null },
        generatedBy: { type: mongoose.Schema.Types.ObjectId, ref: 'User', default: null }
    },
    // Per-Section Fixed vs Live Per-Student Random Paper Rules (from Question Bank)
    dynamicBankPaper: {
        enabled: { type: Boolean, default: false },
        mcqMode: {
            type: String,
            enum: ['fixed', 'random', 'none'],
            default: 'fixed'
        },
        codingMode: {
            type: String,
            enum: ['fixed', 'random', 'none'],
            default: 'fixed'
        },
        sourceCollegeId: { type: mongoose.Schema.Types.ObjectId, ref: 'College', default: null },
        sourceCourseId: { type: mongoose.Schema.Types.ObjectId, ref: 'Course', default: null },
        sourceCourseName: { type: String, default: '' },
        sourceBankName: { type: String, default: '' },
        selectedModules: { type: [Number], default: [] },
        objectiveCategories: {
            type: [String],
            default: ['sca', 'mca', 'fib', 'numeric', 'true_false']
        },
        difficulty: { type: String, default: '' },
        mcqCount: { type: Number, default: 10, min: 0 },
        mcqMarks: { type: Number, default: 2, min: 1 },
        codingCount: { type: Number, default: 1, min: 0 },
        codingMarks: { type: Number, default: 10, min: 1 }
    }
}, {
    timestamps: true
});

module.exports = mongoose.model('Exam', examSchema);
