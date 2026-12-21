const mongoose = require('mongoose');

const practicePaperSessionSchema = new mongoose.Schema(
    {
        practiceExamId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: 'PracticeExam',
            required: true,
            index: true
        },
        studentId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: 'Student',
            default: null
        },
        questions: {
            type: [mongoose.Schema.Types.Mixed],
            default: []
        },
        totalMarks: {
            type: Number,
            default: 0
        },
        createdAt: {
            type: Date,
            default: Date.now,
            expires: 86400 // Auto-cleanup after 24 hours
        }
    },
    { timestamps: false }
);

module.exports = mongoose.model('PracticePaperSession', practicePaperSessionSchema);
