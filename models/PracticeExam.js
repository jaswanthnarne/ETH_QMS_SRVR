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
        enum: ['single_correct', 'multiple_correct', 'true_false', 'fill_blank', 'numeric'],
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
            negativeMarkValue: { type: Number, default: 0.25 }
        },
        questions: [practiceQuestionSchema],
        totalMarks: {
            type: Number,
            default: 0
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
    this.totalMarks = Number(
        qs.reduce((sum, q) => sum + (Number(q.points) || 1), 0).toFixed(2)
    );
});

practiceExamSchema.index({ categoryId: 1, examType: 1, seriesNumber: 1, chapterNumber: 1 });
practiceExamSchema.index({ targetScope: 1, isHidden: 1 });

module.exports = mongoose.model('PracticeExam', practiceExamSchema);
