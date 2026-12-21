const mongoose = require('mongoose');

const userActivityLogSchema = new mongoose.Schema(
    {
        actorType: {
            type: String,
            enum: ['student', 'user'],
            required: true,
            index: true
        },
        actorId: {
            type: mongoose.Schema.Types.ObjectId,
            required: true,
            index: true
        },
        actorName: {
            type: String,
            default: ''
        },
        actorIdentifier: {
            type: String,
            default: '',
            index: true
        },
        actorRole: {
            type: String,
            default: 'student'
        },
        collegeId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: 'College',
            default: null,
            index: true
        },
        category: {
            type: String,
            enum: [
                'auth',
                'exam',
                'coding',
                'practice',
                'attendance',
                'placement',
                'materials',
                'mentra',
                'games',
                'todo',
                'blogs',
                'profile',
                'admin',
                'navigation',
                'other'
            ],
            default: 'other',
            index: true
        },
        action: {
            type: String,
            required: true
        },
        summary: {
            type: String,
            default: ''
        },
        method: {
            type: String,
            default: 'GET'
        },
        path: {
            type: String,
            default: ''
        },
        statusCode: {
            type: Number,
            default: 200
        },
        metadata: {
            type: mongoose.Schema.Types.Mixed,
            default: {}
        },
        ipAddress: {
            type: String,
            default: ''
        },
        userAgent: {
            type: String,
            default: ''
        }
    },
    {
        timestamps: { createdAt: true, updatedAt: false }
    }
);

userActivityLogSchema.index({ actorType: 1, actorId: 1, createdAt: -1 });
userActivityLogSchema.index({ actorIdentifier: 1, createdAt: -1 });
userActivityLogSchema.index({ createdAt: -1 });

module.exports = mongoose.model('UserActivityLog', userActivityLogSchema);
