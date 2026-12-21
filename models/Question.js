const mongoose = require('mongoose');

const questionSchema = new mongoose.Schema({
    examId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Exam',
        required: true
    },
    type: {
        type: String,
        enum: ['mcq', 'multiple', 'true_false', 'descriptive', 'fill_blanks', 'fill_blank', 'match_following', 'ordering', 'numeric', 'single_correct', 'multiple_correct', 'coding'],
        required: true
    },
    correctAnswerText: {
        type: String, // Used for fill_blank and numeric types
        default: null
    },
    text: {
        type: String,
        required: true
    },
    points: {
        type: Number,
        required: true
    },
    order: {
        type: Number,
        required: true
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
    sectionIndex: {
        type: Number,
        default: 0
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
        language: { type: String, default: 'python' },
        constraints: { type: String, default: '' },
        inputFormat: { type: String, default: '' },
        outputFormat: { type: String, default: '' },
        example: { type: String, default: '' },
        explanation: { type: String, default: '' },
        starterCodes: { type: mongoose.Schema.Types.Mixed, default: {} },
        solutionCodes: { type: mongoose.Schema.Types.Mixed, default: {} },
        initialCode: { type: String, default: '' },
        testCases: [{
            input: { type: String, default: '' },
            expectedOutput: { type: String, default: '' },
            isHidden: { type: Boolean, default: false },
            explanation: { type: String, default: '' }
        }]
    },
    imageUrl: String,
    sourceBankId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'QuestionBank',
        default: null
    },
    sourceCourseId: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Course',
        default: null
    },
    sourceModuleNumber: {
        type: Number,
        default: null
    },
    sourceModuleName: {
        type: String,
        default: ''
    },
    metadata: {
        topic: String,
        difficulty: {
            type: String,
            enum: ['easy', 'medium', 'hard'],
            default: 'medium'
        }
    }
}, {
    timestamps: true
});

// Index to optimize fetch queries by examId and avoid collection scans under high load
questionSchema.index({ examId: 1 });

module.exports = mongoose.model('Question', questionSchema);
