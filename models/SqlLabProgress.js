const mongoose = require('mongoose');

const sqlLabProgressSchema = new mongoose.Schema(
    {
        studentId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: 'Student',
            required: true,
            unique: true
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
        completedLessons: {
            type: [String],
            default: []
        },
        completedTopics: {
            type: [String],
            default: []
        },
        attemptedExercises: {
            type: [String],
            default: []
        },
        solvedExercises: {
            type: [String],
            default: []
        },
        correctSubmissions: {
            type: Number,
            default: 0
        },
        incorrectSubmissions: {
            type: Number,
            default: 0
        },
        totalTimeSeconds: {
            type: Number,
            default: 0
        },
        sandboxResetEpoch: {
            type: Number,
            default: 0
        },
        lastActiveAt: {
            type: Date,
            default: Date.now
        }
    },
    { timestamps: true }
);

module.exports = mongoose.model('SqlLabProgress', sqlLabProgressSchema);
