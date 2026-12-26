const mongoose = require('mongoose');

const practiceOptionSchema = new mongoose.Schema(
    {
        id: { type: String, required: true },
        text: { type: String, required: true, trim: true },
        isCorrect: { type: Boolean, default: false }
    },
    { _id: false }
);

const practiceQuestionSchema = new mongoose.Schema({
    type: {
        type: String,
        enum: ['single_correct', 'multiple_correct', 'true_false', 'fill_blank', 'numeric', 'coding'],
        default: 'single_correct'
    },
    text: {
        type: String,
        required: true,
        trim: true
    },
    points: {
        type: Number,
        default: 1,
        min: 0.25
    },
    options: [practiceOptionSchema],
    correctAnswerText: {
        type: String,
        default: ''
    },
    explanation: {
        type: String,
        default: ''
    },
    topicTag: {
        type: String,
        default: ''
    },
    difficulty: {
        type: String,
        enum: ['Easy', 'Medium', 'Hard'],
        default: 'Medium'
    },
    imageUrl: {
        type: String,
        default: ''
    },
    codingDetails: {
        title: { type: String, default: '' },
        languageMode: { type: String, enum: ['all', 'specific'], default: 'all' },
        allowedLanguages: { type: [String], default: ['python', 'javascript'] },
        defaultLanguage: { type: String, default: 'python' },
        inputFormat: { type: String, default: '' },
        outputFormat: { type: String, default: '' },
        constraints: { type: String, default: '' },
        example: { type: String, default: '' },
        explanation: { type: String, default: '' },
        starterCodes: { type: mongoose.Schema.Types.Mixed, default: {} },
        solutionCodes: { type: mongoose.Schema.Types.Mixed, default: {} },
        testCases: [
            {
                input: { type: String, default: '' },
                expectedOutput: { type: String, default: '' },
                isHidden: { type: Boolean, default: false },
                explanation: { type: String, default: '' }
            }
        ]
    },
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
    }
});

const practiceExamSchema = new mongoose.Schema(
    {
        categoryId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: 'PracticeCategory',
            required: [true, 'Practice category is required'],
            index: true
        },
        title: {
            type: String,
            required: [true, 'Practice exam title is required'],
            trim: true
        },
        description: {
            type: String,
            default: '',
            trim: true
        },
        instructions: {
            type: [String],
            default: []
        },
        examType: {
            type: String,
            enum: ['practice_series', 'chapter_wise', 'demo', 'mock_test'],
            default: 'practice_series'
        },
        seriesNumber: {
            type: Number,
            default: 1
        },
        chapterNumber: {
            type: Number,
            default: null
        },
        chapterName: {
            type: String,
            default: '',
            trim: true
        },
        difficulty: {
            type: String,
            enum: ['Beginner', 'Intermediate', 'Advanced'],
            default: 'Intermediate'
        },
        // Granular Access Allotment (Global / Entire College(s) / Specific Batch(es))
        targetScope: {
            type: String,
            enum: ['inherit', 'global', 'college', 'batches'],
            default: 'inherit'
        },
        targetColleges: [
            {
                type: mongoose.Schema.Types.ObjectId,
                ref: 'College'
            }
        ],
        targetBatches: [
            {
                type: mongoose.Schema.Types.ObjectId,
                ref: 'Batch'
            }
        ],
        // Admin Lock & Hide Controls
        isLocked: {
            type: Boolean,
            default: false
        },
        lockMessage: {
            type: String,
            default: 'This practice exam is currently locked by your administrator.'
        },
        isHidden: {
            type: Boolean,
            default: false
        },
        // Timer & Attempts Controls
        durationMinutes: {
            type: Number,
            default: 15, // 0 = Untimed self-paced practice
            min: 0
        },
        maxAttempts: {
            type: Number,
            default: 0, // 0 = Unlimited attempts
            min: 0
        },
        passingPercentage: {
            type: Number,
            default: 40,
            min: 0,
            max: 100
        },
        settings: {
            shuffleQuestions: { type: Boolean, default: false },
            shuffleOptions: { type: Boolean, default: false },
            showExplanations: { type: Boolean, default: true },
            showResultImmediately: { type: Boolean, default: true },
            enableNegativeMarking: { type: Boolean, default: false },
            negativeMarkValue: { type: Number, default: 0.25 },
            // Manual Security & Anti-Cheat Controls
            allowCopyPaste: { type: Boolean, default: false },
            blockTabSwitch: { type: Boolean, default: true },
            maxTabSwitches: { type: Number, default: 3, min: 0 }, // 0 = unlimited / warn only
            blockDevTools: { type: Boolean, default: true },
            blockScreenshots: { type: Boolean, default: true },
            blockExtensions: { type: Boolean, default: true },
            requireFullscreen: { type: Boolean, default: true },
            // Mock Device Proctoring Controls
            requireWebcam: { type: Boolean, default: false },
            requireMic: { type: Boolean, default: false },
            requireScreenshare: { type: Boolean, default: false }
        },
        // Live Per-Student Dynamic Random Paper Rules (supports Fixed MCQs + Random Coding, Random MCQs + Fixed Coding, or Both Random)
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
            programmingMode: {
                type: String,
                enum: ['include', 'exclude', 'only'],
                default: 'include'
            },
            objectiveCategories: {
                type: [String],
                default: ['sca', 'mca', 'fib', 'numeric', 'true_false']
            },
            difficulty: { type: String, default: '' },
            mcqCount: { type: Number, default: 10, min: 0 },
            mcqMarks: { type: Number, default: 1, min: 0.25 },
            codingCount: { type: Number, default: 1, min: 0 },
            codingMarks: { type: Number, default: 10, min: 1 }
        },
        questions: [practiceQuestionSchema],
        totalMarks: {
            type: Number,
            default: 0
        },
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
        createdBy: {
            type: mongoose.Schema.Types.ObjectId,
            ref: 'User',
            default: null
        }
    },
    {
        timestamps: true
    }
);

practiceExamSchema.pre('save', function () {
    const qs = Array.isArray(this.questions) ? this.questions : [];
    const fixedMcqs = qs.filter((q) => q && q.type !== 'coding');
    const fixedCodings = qs.filter((q) => q && q.type === 'coding');
    const dbp = this.dynamicBankPaper || {};
    const mcqMode = dbp.mcqMode || (dbp.enabled ? (dbp.programmingMode === 'only' ? 'none' : 'random') : 'fixed');
    const codingMode = dbp.codingMode || (dbp.enabled ? (dbp.programmingMode === 'exclude' ? 'none' : 'random') : 'fixed');

    let total = 0;
    if (mcqMode === 'random') {
        total += Math.max(0, Number(dbp.mcqCount) || 0) * Math.max(0.25, Number(dbp.mcqMarks) || 1);
    } else if (mcqMode === 'fixed') {
        total += fixedMcqs.reduce((sum, q) => sum + (Number(q.points) || 1), 0);
    }

    if (codingMode === 'random') {
        total += Math.max(0, Number(dbp.codingCount) || 0) * Math.max(1, Number(dbp.codingMarks) || 10);
    } else if (codingMode === 'fixed') {
        total += fixedCodings.reduce((sum, q) => sum + (Number(q.points) || 10), 0);
    }

    this.totalMarks = Number(total.toFixed(2));
});

practiceExamSchema.index({ categoryId: 1, examType: 1, seriesNumber: 1, chapterNumber: 1 });
practiceExamSchema.index({ targetScope: 1, isHidden: 1 });

module.exports = mongoose.model('PracticeExam', practiceExamSchema);
