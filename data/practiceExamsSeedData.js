/**
 * Full 50-Question Curriculum for the Independent Practice Exams Module
 *   - 4 Core Categories: Demo, Aptitude, Soft Skills, Logical Reasoning
 *   - 6 Practice Series Exams (Practice Exam 1..6) per category — 50 questions each
 *   - 8 to 10 Chapter-Wise Exams per category — 50 questions each
 *   - Total: 58 exams × 50 questions = 2,900 verified questions with explanations
 */

const { buildDemoExams } = require('./practiceBanks/demoBank');
const { buildAptitudeExams } = require('./practiceBanks/aptitudeBank');
const { buildSoftSkillsExams } = require('./practiceBanks/softSkillsBank');
const { buildLogicalExams } = require('./practiceBanks/logicalBank');

const DEFAULT_INSTRUCTIONS = [
    'This assessment contains 50 curated questions — read each prompt carefully and pace yourself using the Question Navigator.',
    'Fullscreen mode is mandatory — the exam begins only after your browser enters fullscreen.',
    'No Tab Switching, No Copy-Paste, No Right-Click, No Screenshots, No DevTools, and No Browser Extensions (3 strikes = auto-submit).',
    'Use the Pause Exam button if you need a short break; questions remain hidden while the countdown is frozen.',
    'Review the instant step-by-step explanations after submission to master every missed concept.'
];

const STARTER_PRACTICE_CATEGORIES = [
    {
        name: 'Demo',
        slug: 'demo',
        description: '6 full 50-question placement warm-up exams + 8 orientation chapters (50 questions each) covering platform rules, quant, logic, DSA, web/DB, CS core, and placement strategy.',
        iconName: 'Compass',
        targetScope: 'global',
        displayOrder: 1,
        exams: buildDemoExams(DEFAULT_INSTRUCTIONS)
    },
    {
        name: 'Aptitude',
        slug: 'aptitude',
        description: '6 full 50-question quantitative practice exams + 10 focused chapter-wise drills (50 questions each) covering number system, percentages, ratios, profit & loss, interest, time & work, speed, ages, probability, and DI.',
        iconName: 'Calculator',
        targetScope: 'global',
        displayOrder: 2,
        exams: buildAptitudeExams(DEFAULT_INSTRUCTIONS)
    },
    {
        name: 'Soft Skills',
        slug: 'soft-skills',
        description: '6 full 50-question workplace readiness exams + 8 chapter-wise drills (50 questions each) on communication, active listening, emails, GD, STAR interviews, time management, leadership, and presentations.',
        iconName: 'MessageSquare',
        targetScope: 'global',
        displayOrder: 3,
        exams: buildSoftSkillsExams(DEFAULT_INSTRUCTIONS)
    },
    {
        name: 'Logical Reasoning',
        slug: 'logical-reasoning',
        description: '6 full 50-question analytical reasoning exams + 8 chapter-wise drills (50 questions each) on series, coding-decoding, blood relations, directions, syllogisms, seating, clocks/calendars, and puzzles.',
        iconName: 'Brain',
        targetScope: 'global',
        displayOrder: 4,
        exams: buildLogicalExams(DEFAULT_INSTRUCTIONS)
    }
];

module.exports = {
    STARTER_PRACTICE_CATEGORIES,
    DEFAULT_INSTRUCTIONS
};
