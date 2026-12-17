const mongoose = require('mongoose');

const practiceCategorySchema = new mongoose.Schema(
    {
        name: {
            type: String,
            required: [true, 'Category name is required'],
            trim: true
        },
        slug: {
            type: String,
            required: true,
            unique: true,
            lowercase: true,
            trim: true
        },
        description: {
            type: String,
            default: '',
            trim: true
        },
        iconName: {
            type: String,
            default: 'BookOpen',
            trim: true
        },
        targetScope: {
            type: String,
            enum: ['global', 'college', 'batches'],
            default: 'global'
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
        isLocked: {
            type: Boolean,
            default: false
        },
        lockMessage: {
            type: String,
            default: 'This category is currently locked by your administrator.'
        },
        isHidden: {
            type: Boolean,
            default: false
        },
        displayOrder: {
            type: Number,
            default: 1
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

practiceCategorySchema.index({ displayOrder: 1, createdAt: 1 });
practiceCategorySchema.index({ targetScope: 1, isHidden: 1 });

module.exports = mongoose.model('PracticeCategory', practiceCategorySchema);
