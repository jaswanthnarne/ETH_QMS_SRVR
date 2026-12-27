const mongoose = require('mongoose');

const ALL_SQL_MODULES = [
    'sql_fundamentals',
    'select_from',
    'where_filtering',
    'sorting_limiting',
    'aggregate_functions',
    'group_by_having',
    'joins',
    'subqueries',
    'constraints',
    'ddl_dml',
    'views',
    'indexes',
    'transactions',
    'advanced_sql'
];

const ALL_DATASETS = ['company', 'college', 'ecommerce', 'hospital', 'library', 'banking'];

const sqlLabConfigSchema = new mongoose.Schema(
    {
        singletonKey: {
            type: String,
            default: 'global',
            unique: true
        },
        enabled: {
            type: Boolean,
            default: true
        },
        defaultDatabase: {
            type: String,
            enum: ALL_DATASETS,
            default: 'company'
        },
        enableIndependentLearning: {
            type: Boolean,
            default: true
        },
        enablePractice: {
            type: Boolean,
            default: true
        },
        enableAssignments: {
            type: Boolean,
            default: true
        },
        enableAssessments: {
            type: Boolean,
            default: true
        },
        enabledModules: {
            type: [String],
            default: () => [...ALL_SQL_MODULES]
        },
        enabledDatabases: {
            type: [String],
            default: () => [...ALL_DATASETS]
        },
        updatedBy: {
            type: mongoose.Schema.Types.ObjectId,
            ref: 'User',
            default: null
        }
    },
    { timestamps: true }
);

module.exports = mongoose.model('SqlLabConfig', sqlLabConfigSchema);
module.exports.ALL_SQL_MODULES = ALL_SQL_MODULES;
module.exports.ALL_DATASETS = ALL_DATASETS;
