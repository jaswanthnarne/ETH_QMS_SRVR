const mongoose = require('mongoose');

const questionBankSchema = new mongoose.Schema({
    // Global/College reusable pool — not tied to a single exam
    collegeId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'College',
        required: true
    },
    courseId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Course',
        required: [true, 'Course is required']
    },
    bankName: {
        type: String,
        trim: true,
        default: 'Default Question Bank',
        index: true
    },
    moduleNumber: {
        type: Number,
        default: 1,
        min: 1,
        index: true
    },
    moduleName: {
        type: String,
        default: 'Module 1',
        index: true
    },
    subject: {
        type: String,
        default: '',
        index: true
    },
    topic: {
        type: String,
        default: ''
    },
    difficulty: {
        type: String,
        enum: ['easy', 'medium', 'hard'],
        default: 'medium'
    },
    bloomsLevel: {
        type: String,
        enum: ['remember', 'understand', 'apply', 'analyze', 'evaluate', 'create'],
        default: 'remember'
    },
    type: {
        type: String,
        enum: [
            'mcq',
            'multiple',
            'true_false',
            'descriptive',
            'fill_blanks',
            'fill_blank',
            'match_following',
            'ordering',
            'numeric',
            'single_correct',
            'multiple_correct',
            'coding'
        ],
        required: true
    },
    text: {
        type: String,
        required: true
    },
    explanation: {
        type: String,
        default: ''
    },
    points: {
        type: Number,
        required: true,
        default: 1
    },
    correctAnswerText: {
        type: String,
        default: null
    },
    options: {
        choices: [{
            id: String,
            text: String,
            isCorrect: Boolean
        }],
        matchingPairs: [{
            left: String,
            right: String
        }],
        orderedItems: [String]
    },
    codingDetails: {
        title: { type: String, default: '' },
        languageMode: {
            type: String,
            enum: ['all', 'specific'],
            default: 'all'
        },
        allowedLanguages: {
            type: [String],
            default: ['python', 'javascript']
        },
        defaultLanguage: { type: String, default: 'python' },
        inputFormat: { type: String, default: '' },
        outputFormat: { type: String, default: '' },
        constraints: { type: String, default: '' },
        example: { type: String, default: '' },
        explanation: { type: String, default: '' },
        starterCodes: { type: mongoose.Schema.Types.Mixed, default: {} },
        solutionCodes: { type: mongoose.Schema.Types.Mixed, default: {} },
        testCases: [{
            input: { type: String, default: '' },
            expectedOutput: { type: String, default: '' },
            isHidden: { type: Boolean, default: false },
            explanation: { type: String, default: '' }
        }]
    },
    imageUrl: String,
    tags: [String],
    importedFromCollegeId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'College',
        default: null
    },
    sourceQuestionId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'QuestionBank',
        default: null
    },
    createdBy: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User',
        required: true
    }
}, {
    timestamps: true
});

// Indexes for efficient filtering & cross-college queries
questionBankSchema.index({ collegeId: 1, courseId: 1, bankName: 1, moduleNumber: 1, type: 1 });
questionBankSchema.index({ collegeId: 1, courseId: 1, moduleNumber: 1, type: 1 });
questionBankSchema.index({ collegeId: 1, subject: 1 });
questionBankSchema.index({ courseId: 1 });
questionBankSchema.index({ difficulty: 1 });
questionBankSchema.index({ type: 1 });
questionBankSchema.index({ tags: 1 });

module.exports = mongoose.model('QuestionBank', questionBankSchema);
