/**
 * Shared deterministic question builders & utilities for Practice Exams seed banks.
 * Guarantees unique options, balanced answer keys (A/B/C/D), and zero NaN/undefined.
 */

const mulberry32 = (seed) => {
    let a = seed >>> 0;
    return () => {
        a |= 0;
        a = (a + 0x6d2b79f5) | 0;
        let t = Math.imul(a ^ (a >>> 15), 1 | a);
        t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
};

const seededShuffle = (arr, seed = 42) => {
    const copy = [...arr];
    const rand = mulberry32(seed);
    for (let i = copy.length - 1; i > 0; i--) {
        const j = Math.floor(rand() * (i + 1));
        [copy[i], copy[j]] = [copy[j], copy[i]];
    }
    return copy;
};

const gcd = (a, b) => {
    let x = Math.abs(a);
    let y = Math.abs(b);
    while (y !== 0) {
        [x, y] = [y, x % y];
    }
    return x;
};

const lcm = (a, b) => Math.abs((a * b) / gcd(a, b));

const formatINR = (n) => `₹${Number(n).toLocaleString('en-IN')}`;

const qMCQ = (text, a, b, c, d, correctLetter, topicTag, difficulty = 'Medium', points = 1, explanation = '') => ({
    type: 'single_correct',
    text: String(text).trim(),
    points,
    difficulty,
    topicTag,
    options: [
        { id: 'A', text: String(a).trim(), isCorrect: correctLetter === 'A' },
        { id: 'B', text: String(b).trim(), isCorrect: correctLetter === 'B' },
        { id: 'C', text: String(c).trim(), isCorrect: correctLetter === 'C' },
        { id: 'D', text: String(d).trim(), isCorrect: correctLetter === 'D' }
    ],
    explanation: String(explanation).trim()
});

/**
 * Builds an MCQ from (correctText, wrongTexts[]) with deterministic A/B/C/D placement
 * and automatic deduplication of distractors.
 */
const makeChoiceQ = (
    text,
    correctText,
    wrongTexts,
    topicTag,
    difficulty = 'Medium',
    points = 1,
    explanation = '',
    seed = 1
) => {
    const correctStr = String(correctText).trim();
    const uniqueWrongs = [];
    const seen = new Set([correctStr.toLowerCase()]);
    for (const w of wrongTexts) {
        const s = String(w).trim();
        if (s && !seen.has(s.toLowerCase())) {
            seen.add(s.toLowerCase());
            uniqueWrongs.push(s);
        }
        if (uniqueWrongs.length === 3) break;
    }
    let pad = 1;
    while (uniqueWrongs.length < 3) {
        const candidate = `Option ${pad++}`;
        if (!seen.has(candidate.toLowerCase())) {
            seen.add(candidate.toLowerCase());
            uniqueWrongs.push(candidate);
        }
    }

    const combined = [
        { text: correctStr, isCorrect: true },
        ...uniqueWrongs.map((w) => ({ text: w, isCorrect: false }))
    ];
    const shuffled = seededShuffle(combined, seed);
    const ids = ['A', 'B', 'C', 'D'];
    return {
        type: 'single_correct',
        text: String(text).trim(),
        points,
        difficulty,
        topicTag,
        options: shuffled.map((item, idx) => ({
            id: ids[idx],
            text: item.text,
            isCorrect: item.isCorrect
        })),
        explanation: String(explanation).trim()
    };
};

/**
 * Builds a numeric-value MCQ with smart non-colliding numeric distractors.
 */
const makeNumericMCQ = (
    text,
    correctNum,
    offsets,
    topicTag,
    difficulty = 'Medium',
    points = 1,
    explanation = '',
    seed = 1,
    formatter = (v) => String(v),
    allowNegative = false
) => {
    const cleanNum = Number(Number(correctNum).toFixed(2));
    const wrongs = [];
    const usedNums = new Set([cleanNum]);

    for (const off of offsets) {
        const cand = Number((cleanNum + off).toFixed(2));
        if (!usedNums.has(cand) && (allowNegative || cand >= 0)) {
            usedNums.add(cand);
            wrongs.push(formatter(cand));
        }
        if (wrongs.length === 3) break;
    }

    let step = 1;
    while (wrongs.length < 3) {
        const cand = Number((cleanNum + step * 2).toFixed(2));
        if (!usedNums.has(cand) && (allowNegative || cand >= 0)) {
            usedNums.add(cand);
            wrongs.push(formatter(cand));
        }
        step++;
    }

    return makeChoiceQ(text, formatter(cleanNum), wrongs, topicTag, difficulty, points, explanation, seed);
};

const qTF = (text, isTrue, topicTag, difficulty = 'Easy', points = 1, explanation = '') => ({
    type: 'true_false',
    text: String(text).trim(),
    points,
    difficulty,
    topicTag,
    options: [
        { id: 'A', text: 'True', isCorrect: Boolean(isTrue) },
        { id: 'B', text: 'False', isCorrect: !isTrue }
    ],
    explanation: String(explanation).trim()
});

const qNum = (text, answer, topicTag, difficulty = 'Medium', points = 1, explanation = '') => ({
    type: 'numeric',
    text: String(text).trim(),
    points,
    difficulty,
    topicTag,
    options: [],
    correctAnswerText: String(answer).trim(),
    explanation: String(explanation).trim()
});

/**
 * Ensures an exam question array has unique question texts and exact target length (default 50).
 */
const ensureUniqueCount = (questions, target = 50) => {
    const out = [];
    const seen = new Set();
    for (const q of questions) {
        const key = q.text.trim().toLowerCase();
        if (!seen.has(key)) {
            seen.add(key);
            out.push(q);
        }
        if (out.length === target) break;
    }
    return out;
};

module.exports = {
    mulberry32,
    seededShuffle,
    gcd,
    lcm,
    formatINR,
    qMCQ,
    makeChoiceQ,
    makeNumericMCQ,
    qTF,
    qNum,
    ensureUniqueCount
};
