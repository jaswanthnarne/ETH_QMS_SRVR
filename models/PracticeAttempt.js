const mongoose = require('mongoose');

const practiceAttemptAnswerSchema = new mongoose.Schema(
    {
        questionId: { type: String, required: true },
        sourceBankId: { type: mongoose.Schema.Types.ObjectId, ref: 'QuestionBank', default: null },
        questionText: { type: String, default: '' },
        questionType: { type: String, default: 'single_correct' },
        selectedAnswer: { type: mongoose.Schema.Types.Mixed, default: null },
        correctAnswerDisplay: { type: String, default: '' },
        isCorrect: { type: Boolean, default: false },
        isSkipped: { type: Boolean, default: false },
        marksObtained: { type: Number, default: 0 },
        maxPoints: { type: Number, default: 1 },
        explanation: { type: String, default: '' }
    },
    { _id: false }
);

const practiceAttemptSchema = new mongoose.Schema(
    {
        practiceExamId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: 'PracticeExam',
            required: true,
            index: true
        },
        categoryId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: 'PracticeCategory',
            required: true,
            index: true
        },
        studentId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: 'Student',
            required: true,
            index: true
        },
        collegeId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: 'College',
            default: null
        },
        batchId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: 'Batch',
            default: null
        },
        attemptNumber: {
            type: Number,
            default: 1
        },
        answers: [practiceAttemptAnswerSchema],
        score: {
            type: Number,
            default: 0
        },
        totalMarks: {
            type: Number,
            default: 0
        },
        percentage: {
            type: Number,
            default: 0
        },
        correctCount: {
            type: Number,
            default: 0
        },
        wrongCount: {
            type: Number,
            default: 0
        },
        skippedCount: {
            type: Number,
            default: 0
        },
        timeTakenSeconds: {
            type: Number,
            default: 0
        },
        passed: {
            type: Boolean,
            default: false
        },
        violations: {
            tabSwitches: { type: Number, default: 0 },
            fullscreenExits: { type: Number, default: 0 },
            copyPasteAttempts: { type: Number, default: 0 },
            screenshotAttempts: { type: Number, default: 0 },
            devToolsAttempts: { type: Number, default: 0 },
            extensionOverlays: { type: Number, default: 0 },
            totalViolations: { type: Number, default: 0 },
            autoSubmittedByViolation: { type: Boolean, default: false }
        },
        isDynamicRandomPaper: {
            type: Boolean,
            default: false
        },
        completedAt: {
            type: Date,
            default: Date.now
        }
    },
    {
        timestamps: true
    }
);

practiceAttemptSchema.index({ studentId: 1, practiceExamId: 1, attemptNumber: -1 });
practiceAttemptSchema.index({ practiceExamId: 1, createdAt: -1 });

module.exports = mongoose.model('PracticeAttempt', practiceAttemptSchema);
