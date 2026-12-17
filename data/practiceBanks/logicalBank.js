/**
 * Logical Reasoning Bank:
 *   - 8 Chapter-Wise Exams × 50 unique verified questions each = 400 questions
 *   - 6 Practice Series Exams × 50 unique verified questions each = 300 questions
 *   Total = 700 verified, non-duplicate Logical Reasoning questions.
 */

const { makeChoiceQ, makeNumericMCQ, qTF, qNum, ensureUniqueCount } = require('./helpers');

const ALPHA = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
const shiftWord = (word, shift) =>
    word
        .split('')
        .map((ch) => ALPHA[(ALPHA.indexOf(ch) + shift + 26) % 26])
        .join('');
const reverseAlphaWord = (word) =>
    word
        .split('')
        .map((ch) => ALPHA[25 - ALPHA.indexOf(ch)])
        .join('');
const wordValueSum = (word) =>
    word.split('').reduce((s, ch) => s + (ALPHA.indexOf(ch) + 1), 0);

/* ── Chapter 1: Number & Letter Series ── */
const genSeries = (count = 50, offset = 0) => {
    const qs = [];
    for (let k = 0; k < count * 4; k++) {
        const i = Math.floor(k / 10) + offset;
        const archetype = k % 10;
        const seed = 11001 + i * 17;

        if (archetype === 0) {
            // Arithmetic progression
            const a = 4 + (i % 19);
            const d = 3 + (i % 9);
            const seq = [0, 1, 2, 3, 4].map((n) => a + n * d);
            const ans = a + 5 * d;
            qs.push(makeNumericMCQ(
                `Find the next number in the series: ${seq.join(', ')}, ?`,
                ans,
                [d, -d, 2, -2],
                'Arithmetic Series',
                'Easy',
                1,
                `Each term increases by +${d}, so ${seq[4]} + ${d} = ${ans}.`,
                seed
            ));
        } else if (archetype === 1) {
            // Increasing difference (+d, +2d, +3d, +4d, +5d)
            const a = 2 + (i % 15);
            const step = 2 + (i % 4);
            const seq = [a];
            for (let n = 1; n <= 4; n++) seq.push(seq[n - 1] + n * step);
            const ans = seq[4] + 5 * step;
            qs.push(makeNumericMCQ(
                `Find the next term in the pattern: ${seq.join(', ')}, ?`,
                ans,
                [step, -step, 2 * step, 4],
                'Difference Series',
                'Medium',
                1,
                `Consecutive differences are +${step}, +${2 * step}, +${3 * step}, +${4 * step}; next is +${5 * step} → ${seq[4]} + ${5 * step} = ${ans}.`,
                seed
            ));
        } else if (archetype === 2) {
            // Squares + c: n^2 + c
            const startN = 2 + (i % 6);
            const c = 1 + (i % 7);
            const seq = [0, 1, 2, 3, 4].map((t) => (startN + t) ** 2 + c);
            const ans = (startN + 5) ** 2 + c;
            qs.push(makeNumericMCQ(
                `Complete the number series: ${seq.join(', ')}, ?`,
                ans,
                [2, -2, 5, -4],
                'Square Series',
                'Medium',
                1,
                `Pattern is n² + ${c} starting from n = ${startN}. Next is ${startN + 5}² + ${c} = ${ans}.`,
                seed
            ));
        } else if (archetype === 3) {
            // Geometric progression ×2 or ×3
            const r = i % 2 === 0 ? 2 : 3;
            const a = 2 + (i % 7);
            const seq = [0, 1, 2, 3].map((n) => a * (r ** n));
            const ans = a * (r ** 4);
            qs.push(makeNumericMCQ(
                `Find the next term in the geometric series: ${seq.join(', ')}, ?`,
                ans,
                [a, -a, r * 4, ans / 2],
                'Geometric Series',
                'Easy',
                1,
                `Each term is multiplied by ${r}, so ${seq[3]} × ${r} = ${ans}.`,
                seed
            ));
        } else if (archetype === 4) {
            // x2 + c series
            const a = 2 + (i % 6);
            const c = 1 + (i % 5);
            const seq = [a];
            for (let n = 0; n < 4; n++) seq.push(seq[n] * 2 + c);
            const ans = seq[4] * 2 + c;
            qs.push(makeNumericMCQ(
                `What comes next in the series: ${seq.join(', ')}, ?`,
                ans,
                [c, -c, 2, -2],
                'Hybrid Series',
                'Medium',
                1,
                `Rule: next = (previous × 2) + ${c}. Thus ${seq[4]} × 2 + ${c} = ${ans}.`,
                seed
            ));
        } else if (archetype === 5) {
            // Letter jump series
            const startIdx = i % 10;
            const jump = 2 + (i % 4);
            const letters = [0, 1, 2, 3, 4].map((t) => ALPHA[(startIdx + t * jump) % 26]);
            const ans = ALPHA[(startIdx + 5 * jump) % 26];
            qs.push(makeChoiceQ(
                `Find the next letter in the sequence: ${letters.join(', ')}, ?`,
                ans,
                [
                    ALPHA[(startIdx + 5 * jump + 1) % 26],
                    ALPHA[(startIdx + 5 * jump + 2) % 26],
                    ALPHA[(startIdx + 5 * jump + 25) % 26]
                ],
                'Letter Series',
                'Easy',
                1,
                `Each letter advances by +${jump} positions in the alphabet, leading to "${ans}".`,
                seed
            ));
        } else if (archetype === 6) {
            // Pair letter series (AB, DE, GH...)
            const s1 = i % 8;
            const step = 2 + (i % 3);
            const pairs = [0, 1, 2, 3].map(
                (t) => `${ALPHA[(s1 + t * step) % 26]}${ALPHA[(s1 + t * step + 1) % 26]}`
            );
            const ans = `${ALPHA[(s1 + 4 * step) % 26]}${ALPHA[(s1 + 4 * step + 1) % 26]}`;
            qs.push(makeChoiceQ(
                `Find the next letter pair: ${pairs.join(', ')}, ?`,
                ans,
                [
                    `${ALPHA[(s1 + 4 * step + 1) % 26]}${ALPHA[(s1 + 4 * step + 2) % 26]}`,
                    `${ALPHA[(s1 + 4 * step + 2) % 26]}${ALPHA[(s1 + 4 * step + 3) % 26]}`,
                    `${ALPHA[(s1 + 4 * step + 25) % 26]}${ALPHA[(s1 + 4 * step) % 26]}`
                ],
                'Letter Pairs',
                'Medium',
                1,
                `Each consecutive pair shifts forward by +${step} positions, giving ${ans}.`,
                seed
            ));
        } else if (archetype === 7) {
            // Cubes + c
            const c = i % 6;
            const seq = [1, 2, 3, 4, 5].map((n) => n ** 3 + c);
            const ans = 6 ** 3 + c;
            qs.push(makeNumericMCQ(
                `Determine the missing next term: ${seq.join(', ')}, ? (Set #${i + 1})`,
                ans,
                [6, -6, 12, -10],
                'Cube Series',
                'Medium',
                1,
                `Pattern follows n³ + ${c}. For n = 6, 216 + ${c} = ${ans}.`,
                seed
            ));
        } else if (archetype === 8) {
            // Fibonacci-style sum of previous two
            const a = 1 + (i % 7);
            const b = 2 + ((i * 2) % 8);
            const seq = [a, b];
            for (let n = 2; n < 6; n++) seq.push(seq[n - 1] + seq[n - 2]);
            const ans = seq[5] + seq[4];
            qs.push(makeNumericMCQ(
                `Find the next number in the Fibonacci-style series: ${seq.join(', ')}, ?`,
                ans,
                [2, -2, 5, -5],
                'Additive Series',
                'Easy',
                1,
                `Each term equals the sum of the preceding two terms: ${seq[4]} + ${seq[5]} = ${ans}.`,
                seed
            ));
        } else {
            // Numeric: Alternating two APs
            const a1 = 5 + (i % 10);
            const b1 = 30 + (i % 15);
            const d1 = 3 + (i % 4);
            const d2 = 2 + (i % 3);
            const seq = [a1, b1, a1 + d1, b1 - d2, a1 + 2 * d1, b1 - 2 * d2];
            const ans = a1 + 3 * d1;
            qs.push(qNum(
                `Find the next number in the alternating series: ${seq.join(', ')}, ?`,
                ans,
                'Alternating Series',
                'Medium',
                1,
                `Odd-indexed terms increase by +${d1} (${a1}, ${a1 + d1}, ${a1 + 2 * d1}, ...), so the next term is ${ans}.`
            ));
        }
    }
    return ensureUniqueCount(qs, count);
};

/* ── Chapter 2: Coding-Decoding & Analogies ── */
const CODE_WORDS = [
    'CODE', 'DATA', 'JAVA', 'MATH', 'NODE', 'PLAN', 'QUIZ', 'TASK', 'BYTE', 'GRID',
    'FLOW', 'HASH', 'LINK', 'LOOP', 'PATH', 'PORT', 'PUSH', 'SCAN', 'SORT', 'SYNC',
    'TREE', 'UNIT', 'VIEW', 'WIRE', 'WORK', 'ZONE', 'BLUE', 'GOLD', 'MIND', 'STAR',
    'BRAIN', 'LOGIC', 'STACK', 'GRAPH', 'ARRAY', 'CLOUD', 'QUEUE', 'SHIFT', 'SMART', 'SKILL',
    'TRAIN', 'DREAM', 'LIGHT', 'POWER', 'SCALE', 'FOCUS', 'BUILD', 'TRACK', 'SPEED', 'SCOPE'
];

const ANALOGY_BANK = [
    ['Doctor', 'Hospital', 'Teacher', 'School', ['Court', 'Airport', 'Factory']],
    ['Author', 'Book', 'Sculptor', 'Statue', ['Canvas', 'Poem', 'Song']],
    ['Thermometer', 'Temperature', 'Barometer', 'Pressure', ['Speed', 'Humidity', 'Mass']],
    ['Fish', 'Gills', 'Human', 'Lungs', ['Fins', 'Heart', 'Skin']],
    ['Pen', 'Write', 'Knife', 'Cut', ['Draw', 'Fold', 'Paint']],
    ['Kilogram', 'Mass', 'Meter', 'Length', ['Time', 'Volume', 'Force']],
    ['Captain', 'Ship', 'Pilot', 'Aircraft', ['Train', 'Submarine', 'Taxi']],
    ['Botany', 'Plants', 'Zoology', 'Animals', ['Rocks', 'Stars', 'Oceans']],
    ['Heart', 'Cardiology', 'Brain', 'Neurology', ['Dermatology', 'Oncology', 'Nephrology']],
    ['CPU', 'Computer', 'Engine', 'Car', ['Wheel', 'Road', 'Fuel']],
    ['Judge', 'Courtroom', 'Chef', 'Kitchen', ['Library', 'Theater', 'Studio']],
    ['Bee', 'Hive', 'Bird', 'Nest', ['Burrow', 'Den', 'Web']],
    ['Oasis', 'Desert', 'Island', 'Ocean', ['Forest', 'Mountain', 'Valley']],
    ['Chapter', 'Book', 'Scene', 'Play', ['Page', 'Cover', 'Ink']],
    ['Volt', 'Voltage', 'Ampere', 'Current', ['Resistance', 'Power', 'Charge']],
    ['Marathon', 'Running', 'Regatta', 'Sailing', ['Boxing', 'Cycling', 'Archery']]
];

const genCodingDecoding = (count = 50, offset = 0) => {
    const qs = [];
    for (let k = 0; k < count * 4; k++) {
        const i = Math.floor(k / 10) + offset;
        const archetype = k % 10;
        const seed = 12001 + i * 19;
        const w1 = CODE_WORDS[i % CODE_WORDS.length];
        const w2 = CODE_WORDS[(i + 17) % CODE_WORDS.length];

        if (archetype === 0 || archetype === 1) {
            const shift = 1 + (i % 4);
            const c1 = shiftWord(w1, shift);
            const ans = shiftWord(w2, shift);
            qs.push(makeChoiceQ(
                `In a certain code language, "${w1}" is written as "${c1}". How is "${w2}" written in that same code?`,
                ans,
                [shiftWord(w2, shift + 1), shiftWord(w2, shift - 1 || 2), shiftWord(w2, 26 - shift)],
                'Letter Shift Code',
                'Easy',
                1,
                `Each letter shifts +${shift} forward in the alphabet, turning ${w2} into ${ans}.`,
                seed
            ));
        } else if (archetype === 2) {
            const shift = 1 + (i % 3);
            const c1 = shiftWord(w1, 26 - shift);
            const ans = shiftWord(w2, 26 - shift);
            qs.push(makeChoiceQ(
                `If "${w1}" is coded as "${c1}", how will "${w2}" be coded?`,
                ans,
                [shiftWord(w2, shift), shiftWord(w2, 26 - shift - 1), shiftWord(w2, 26 - shift + 1)],
                'Backward Shift',
                'Easy',
                1,
                `Every letter shifts -${shift} backward in the alphabet, converting ${w2} into ${ans}.`,
                seed
            ));
        } else if (archetype === 3) {
            // Reverse alphabet A<->Z
            const c1 = reverseAlphaWord(w1);
            const ans = reverseAlphaWord(w2);
            qs.push(makeChoiceQ(
                `In a mirror-alphabet cipher, "${w1}" is coded as "${c1}". What is the code for "${w2}"?`,
                ans,
                [shiftWord(w2, 1), w2.split('').reverse().join(''), shiftWord(ans, 1)],
                'Opposite Letter Code',
                'Medium',
                1,
                `Each letter is replaced by its opposite pair (A↔Z, B↔Y, ...), giving ${ans}.`,
                seed
            ));
        } else if (archetype === 4 || archetype === 5) {
            // Alphabet position sum (A=1..Z=26)
            const v1 = wordValueSum(w1);
            const v2 = wordValueSum(w2);
            qs.push(makeNumericMCQ(
                `If A=1, B=2, ..., Z=26 and "${w1}" = ${v1}, what is the numeric code for "${w2}"?`,
                v2,
                [2, -2, 4, -3],
                'Number Coding',
                'Easy',
                1,
                `Summing the alphabetical positions of "${w2}" gives ${v2}.`,
                seed
            ));
        } else if (archetype === 6) {
            // Double the sum
            const v1 = wordValueSum(w1) * 2;
            const v2 = wordValueSum(w2) * 2;
            qs.push(makeNumericMCQ(
                `In a numeric code, "${w1}" = ${v1}. Using the same rule (sum of letter ranks × 2), what is "${w2}"?`,
                v2,
                [4, -4, 2, -6],
                'Scaled Number Code',
                'Medium',
                1,
                `Sum of letter positions of "${w2}" is ${v2 / 2}; multiplying by 2 yields ${v2}.`,
                seed
            ));
        } else if (archetype === 7) {
            // Word analogy
            const [a, b, c, d, wrongs] = ANALOGY_BANK[i % ANALOGY_BANK.length];
            qs.push(makeChoiceQ(
                `Choose the word that completes the analogy: ${a} : ${b} :: ${c} : ? (Set #${i + 1})`,
                d,
                wrongs,
                'Word Analogy',
                'Easy',
                1,
                `Just as ${a} is directly associated with ${b}, ${c} corresponds to ${d}.`,
                seed
            ));
        } else if (archetype === 8) {
            // Number analogy: n : n^2 + n
            const n1 = 3 + (i % 7);
            const n2 = n1 + 2 + (i % 5);
            const ans = n2 * n2 + n2;
            qs.push(makeNumericMCQ(
                `Complete the numeric analogy: ${n1} : ${n1 * n1 + n1} :: ${n2} : ?`,
                ans,
                [n2, -n2, 2, -2],
                'Number Analogy',
                'Medium',
                1,
                `Rule is n → n² + n. For ${n2}, ${n2}² + ${n2} = ${ans}.`,
                seed
            ));
        } else {
            // Numeric: Alphabet rank sum
            const val = wordValueSum(w2);
            qs.push(qNum(
                `Taking A=1, B=2, ..., Z=26, calculate the total alphabetical value of the word "${w2}".`,
                val,
                'Alphabet Value',
                'Easy',
                1,
                `Adding the 1-based positions of each letter in "${w2}" equals ${val}.`
            ));
        }
    }
    return ensureUniqueCount(qs, count);
};

/* ── Chapter 3: Blood Relations ── */
const NAMES_M = ['Arjun', 'Rohan', 'Vikram', 'Karan', 'Siddharth', 'Nikhil', 'Rahul', 'Dev', 'Aarav', 'Pranav', 'Harsh', 'Varun'];
const NAMES_F = ['Priya', 'Ananya', 'Meera', 'Kavya', 'Sneha', 'Divya', 'Neha', 'Riya', 'Pooja', 'Isha', 'Aditi', 'Tanvi'];

const BLOOD_TEMPLATES = [
    (m, f) => ({
        q: `Pointing to a boy, ${m} says, "He is the son of my mother's only son." How is the boy related to ${m}?`,
        ans: 'Son',
        wrongs: ['Brother', 'Nephew', 'Cousin'],
        exp: `${m}'s mother's only son is ${m} himself, so the boy is ${m}'s son.`
    }),
    (m, f) => ({
        q: `Pointing to a photograph of a woman, ${m} says, "She is the daughter of the only child of my grandmother." How is the woman related to ${m}?`,
        ans: 'Sister',
        wrongs: ['Mother', 'Aunt', 'Cousin'],
        exp: `The only child of ${m}'s grandmother is ${m}'s parent; that parent's daughter is ${m}'s sister.`
    }),
    (m, f) => ({
        q: `${f} introduces ${m} as the son of the brother of her mother. How is ${m} related to ${f}?`,
        ans: 'Cousin',
        wrongs: ['Uncle', 'Brother', 'Nephew'],
        exp: `${f}'s mother's brother is her maternal uncle, whose son is ${f}'s cousin.`
    }),
    (m, f) => ({
        q: `If A is the brother of B, B is the sister of C, and C is the father of ${m}, how is A related to ${m}?`,
        ans: 'Paternal Uncle',
        wrongs: ['Father', 'Grandfather', 'Brother'],
        exp: `A is the brother of ${m}'s father C, making A the paternal uncle of ${m}.`
    }),
    (m, f) => ({
        q: `${f}'s father's only daughter's husband is ${m}. How is ${m} related to ${f}?`,
        ans: 'Husband',
        wrongs: ['Brother-in-law', 'Father', 'Uncle'],
        exp: `${f}'s father's only daughter is ${f} herself, so ${m} is ${f}'s husband.`
    }),
    (m, f) => ({
        q: `Pointing to ${m}, ${f} says, "His mother is the only daughter of my mother." How is ${f} related to ${m}?`,
        ans: 'Mother',
        wrongs: ['Sister', 'Aunt', 'Grandmother'],
        exp: `The only daughter of ${f}'s mother is ${f} herself, so ${f} is ${m}'s mother.`
    }),
    (m, f) => ({
        q: `${m} is the father of ${f}, but ${f} is not the son of ${m}. How is ${f} related to ${m}?`,
        ans: 'Daughter',
        wrongs: ['Niece', 'Sister', 'Mother'],
        exp: `If ${f} is ${m}'s child and not a son, ${f} must be ${m}'s daughter.`
    }),
    (m, f) => ({
        q: `If P + Q means P is the father of Q, and P × Q means P is the brother of Q, what does "${m} + X × ${f}" imply about ${m} and ${f}?`,
        ans: `${m} is the father of ${f}`,
        wrongs: [`${m} is the uncle of ${f}`, `${m} is the brother of ${f}`, `${m} is the grandfather of ${f}`],
        exp: `${m} is father of X, and X is brother of ${f}, so ${m} is also the father of ${f}.`
    }),
    (m, f) => ({
        q: `If A - B means A is the mother of B and A ÷ B means A is the sister of B, then in "${f} - K ÷ ${m}", how is ${f} related to ${m}?`,
        ans: 'Mother',
        wrongs: ['Aunt', 'Grandmother', 'Sister'],
        exp: `${f} is mother of K, and K is sister of ${m}, so ${f} is the mother of ${m}.`
    }),
    (m, f) => ({
        q: `${m}'s wife's mother's husband is Mr. Rao. How is Mr. Rao related to ${m}?`,
        ans: 'Father-in-law',
        wrongs: ['Uncle', 'Father', 'Brother-in-law'],
        exp: `${m}'s wife's mother's husband is ${m}'s wife's father, i.e., his father-in-law.`
    })
];

const genBloodRelations = (count = 50, offset = 0) => {
    const qs = [];
    for (let k = 0; k < count * 4; k++) {
        const i = Math.floor(k / 10) + offset;
        const m = NAMES_M[i % NAMES_M.length];
        const f = NAMES_F[(i + Math.floor(i / 10)) % NAMES_F.length];
        const tpl = BLOOD_TEMPLATES[k % BLOOD_TEMPLATES.length](m, f);
        qs.push(makeChoiceQ(
            tpl.q,
            tpl.ans,
            tpl.wrongs,
            'Blood Relations',
            k % 3 === 0 ? 'Medium' : 'Easy',
            1,
            tpl.exp,
            13001 + i * 23
        ));
    }
    return ensureUniqueCount(qs, count);
};

/* ── Chapter 4: Direction Sense & Distance ── */
const PYTHAGOREAN = [
    [3, 4, 5], [6, 8, 10], [5, 12, 13], [9, 12, 15], [8, 15, 17],
    [12, 16, 20], [7, 24, 25], [15, 20, 25], [10, 24, 26], [18, 24, 30]
];
const COMPASS = ['North', 'East', 'South', 'West'];

const genDirections = (count = 50, offset = 0) => {
    const qs = [];
    for (let k = 0; k < count * 4; k++) {
        const i = Math.floor(k / 10) + offset;
        const archetype = k % 10;
        const seed = 14001 + i * 29;
        const person = NAMES_M[i % NAMES_M.length];

        if (archetype < 4) {
            // Right-triangle displacement
            const [a, b, c] = PYTHAGOREAN[i % PYTHAGOREAN.length];
            const scale = 1 + (Math.floor(i / 10) % 3);
            const d1 = a * scale;
            const d2 = b * scale;
            const hyp = c * scale;
            const dir1 = COMPASS[i % 4];
            const dir2 = COMPASS[(i + 1) % 4];
            qs.push(makeNumericMCQ(
                `${person} walks ${d1} km ${dir1}, then turns and walks ${d2} km ${dir2}. What is the shortest straight-line distance from the starting point?`,
                hyp,
                [2, -2, d1 + d2 - hyp, 4],
                'Pythagorean Distance',
                'Easy',
                1,
                `The two legs are perpendicular: √(${d1}² + ${d2}²) = √${d1 * d1 + d2 * d2} = ${hyp} km.`,
                seed,
                (v) => `${v} km`
            ));
        } else if (archetype < 7) {
            // Multi-turn final facing direction
            const startIdx = i % 4;
            const turns = [
                i % 2 === 0 ? 'right' : 'left',
                (i + 1) % 3 === 0 ? 'left' : 'right',
                (i + 2) % 2 === 0 ? 'right' : 'left'
            ];
            let idx = startIdx;
            for (const t of turns) idx = (idx + (t === 'right' ? 1 : 3)) % 4;
            const ans = COMPASS[idx];
            qs.push(makeChoiceQ(
                `${person} starts facing ${COMPASS[startIdx]}, turns ${turns[0]}, walks 10 m, turns ${turns[1]}, walks 15 m, and finally turns ${turns[2]}. Which direction is ${person} facing now? (Case #${i + 1})`,
                ans,
                COMPASS.filter((d) => d !== ans),
                'Compass Turns',
                'Easy',
                1,
                `Starting ${COMPASS[startIdx]} and applying turns (${turns.join(' → ')}) ends facing ${ans}.`,
                seed
            ));
        } else if (archetype === 7) {
            // Degree clockwise / anticlockwise rotation
            const startIdx = i % 4;
            const cw = [90, 180, 270][i % 3];
            const acw = [90, 180, 270][(i + 1) % 3];
            const netSteps = (((cw - acw) / 90) % 4 + 4) % 4;
            const ans = COMPASS[(startIdx + netSteps) % 4];
            qs.push(makeChoiceQ(
                `Facing ${COMPASS[startIdx]}, ${person} rotates ${cw}° clockwise and then ${acw}° anticlockwise. Which direction is ${person} facing now?`,
                ans,
                COMPASS.filter((d) => d !== ans),
                'Angular Rotation',
                'Medium',
                1,
                `Net rotation = ${cw}° - ${acw}° = ${cw - acw}°, moving from ${COMPASS[startIdx]} to ${ans}.`,
                seed
            ));
        } else if (archetype === 8) {
            // Sunrise/sunset shadow direction
            const isMorning = i % 2 === 0;
            const shadowSide = (i % 4 < 2) ? 'left' : 'right';
            // Morning: sun in East -> shadow points West. If shadow is to left, facing North; if right, facing South.
            // Evening: sun in West -> shadow points East. If shadow is to left, facing South; if right, facing North.
            const facing = isMorning
                ? shadowSide === 'left' ? 'North' : 'South'
                : shadowSide === 'left' ? 'South' : 'North';
            qs.push(makeChoiceQ(
                `During ${isMorning ? 'sunrise (morning)' : 'sunset (evening)'}, ${person}'s shadow falls exactly to their ${shadowSide}. Which direction is ${person} facing? (Q#${i + 1})`,
                facing,
                COMPASS.filter((d) => d !== facing),
                'Shadow Logic',
                'Medium',
                1,
                `At ${isMorning ? 'sunrise, shadows fall West' : 'sunset, shadows fall East'}. Having that shadow on the ${shadowSide} means facing ${facing}.`,
                seed
            ));
        } else {
            // Numeric: Net North-South displacement
            const north1 = 15 + (i % 20);
            const south = 5 + (i % 10);
            const north2 = 4 + (i % 12);
            const ans = north1 - south + north2;
            qs.push(qNum(
                `${person} walks ${north1} m North, turns back and walks ${south} m South, and then walks ${north2} m North again. How many meters North of the starting point is ${person}?`,
                ans,
                'Linear Displacement',
                'Easy',
                1,
                `Net North distance = ${north1} - ${south} + ${north2} = ${ans} m.`
            ));
        }
    }
    return ensureUniqueCount(qs, count);
};

/* ── Chapter 5: Syllogisms & Venn Diagrams ── */
const SYLLOGISM_CONCEPTS = [
    ['Engineers', 'Coders', 'Architects'],
    ['Books', 'Pages', 'Chapters'],
    ['Tigers', 'Mammals', 'Predators'],
    ['Laptops', 'Devices', 'Gadgets'],
    ['Teachers', 'Mentors', 'Scholars'],
    ['Cars', 'Vehicles', 'Machines'],
    ['Roses', 'Flowers', 'Plants'],
    ['Athletes', 'Runners', 'Champions'],
    ['Apples', 'Fruits', 'Foods'],
    ['Painters', 'Artists', 'Creators']
];

const genSyllogismsVenn = (count = 50, offset = 0) => {
    const qs = [];
    for (let k = 0; k < count * 4; k++) {
        const i = Math.floor(k / 10) + offset;
        const archetype = k % 10;
        const seed = 15001 + i * 31;
        const [A, B, C] = SYLLOGISM_CONCEPTS[i % SYLLOGISM_CONCEPTS.length];

        if (archetype < 3) {
            // Inclusion-Exclusion: |A U B|
            const nA = 25 + (i % 30);
            const nB = 20 + ((i * 2) % 25);
            const both = 5 + (i % 14);
            const union = nA + nB - both;
            qs.push(makeNumericMCQ(
                `In a college survey, ${nA} students study Java, ${nB} study Python, and ${both} study both. How many students study at least one of the two languages?`,
                union,
                [both, -both, 4, -4],
                'Venn Diagrams',
                'Easy',
                1,
                `|Java ∪ Python| = ${nA} + ${nB} - ${both} = ${union}.`,
                seed
            ));
        } else if (archetype < 5) {
            // Find |A ∩ B|
            const total = 50 + (i % 40);
            const nA = Math.floor(total * 0.65);
            const nB = Math.floor(total * 0.55);
            const neither = 3 + (i % 8);
            const union = total - neither;
            const both = nA + nB - union;
            qs.push(makeNumericMCQ(
                `In a batch of ${total} students, ${nA} play Cricket, ${nB} play Football, and ${neither} play neither. How many students play BOTH sports?`,
                both,
                [2, -2, 4, neither],
                'Venn Intersection',
                'Medium',
                1,
                `At least one = ${total} - ${neither} = ${union}. Both = ${nA} + ${nB} - ${union} = ${both}.`,
                seed
            ));
        } else if (archetype === 5) {
            // Valid transitive syllogism: All A are B, All B are C -> All A are C
            qs.push(makeChoiceQ(
                `Statements: (1) All ${A} are ${B}. (2) All ${B} are ${C}. Which conclusion logically follows? (Case #${i + 1})`,
                `All ${A} are ${C}`,
                [`All ${C} are ${A}`, `No ${A} are ${C}`, `Some ${A} are not ${C}`],
                'Syllogisms',
                'Easy',
                1,
                `By transitivity (A ⊆ B ⊆ C), All ${A} are ${C} is 100% logically valid.`,
                seed
            ));
        } else if (archetype === 6) {
            // Valid negative syllogism: All A are B, No B is C -> No A is C
            qs.push(makeChoiceQ(
                `Statements: (1) All ${A} are ${B}. (2) No ${B} are ${C}. Which conclusion definitely follows? (Case #${i + 1})`,
                `No ${A} are ${C}`,
                [`Some ${A} are ${C}`, `All ${C} are ${A}`, `Some ${C} are ${B}`],
                'Syllogisms',
                'Medium',
                1,
                `Since ${A} is completely inside ${B} and ${B} is disjoint from ${C}, no ${A} can be ${C}.`,
                seed
            ));
        } else if (archetype === 7) {
            // Fallacy check (TF)
            qs.push(qTF(
                `If "All ${A} are ${B}" and "Some ${B} are ${C}", then it is guaranteed that "All ${A} are ${C}". (Check #${i + 1})`,
                false,
                'Syllogism Fallacy',
                'Medium',
                1,
                `False — the subset of ${B} that overlaps with ${C} might not intersect ${A} at all.`
            ));
        } else if (archetype === 8) {
            // Only A count = |A| - |A ∩ B|
            const nA = 35 + (i % 35);
            const both = 8 + (i % 18);
            const onlyA = nA - both;
            qs.push(makeNumericMCQ(
                `Out of ${nA} club members who attend coding workshops, ${both} also attend robotics labs. How many attend ONLY coding workshops?`,
                onlyA,
                [both, -2, 3, -4],
                'Venn Difference',
                'Easy',
                1,
                `Only coding = Total coding - Both = ${nA} - ${both} = ${onlyA}.`,
                seed
            ));
        } else {
            // Numeric: Neither count
            const total = 80 + (i % 40);
            const nA = 40 + (i % 20);
            const nB = 30 + (i % 20);
            const both = 15 + (i % 10);
            const neither = total - (nA + nB - both);
            qs.push(qNum(
                `In a group of ${total} trainees, ${nA} speak Hindi, ${nB} speak Kannada, and ${both} speak both. How many speak neither?`,
                neither,
                'Venn Complement',
                'Easy',
                1,
                `At least one = ${nA} + ${nB} - ${both} = ${nA + nB - both}. Neither = ${total} - ${nA + nB - both} = ${neither}.`
            ));
        }
    }
    return ensureUniqueCount(qs, count);
};

/* ── Chapter 6: Seating Arrangements & Rankings ── */
const genSeatingRanking = (count = 50, offset = 0) => {
    const qs = [];
    for (let k = 0; k < count * 4; k++) {
        const i = Math.floor(k / 10) + offset;
        const archetype = k % 10;
        const seed = 16001 + i * 37;
        const name = NAMES_M[i % NAMES_M.length];

        if (archetype < 3) {
            // Total in row = L + R - 1
            const left = 6 + (i % 20);
            const right = 8 + ((i * 2) % 22);
            const total = left + right - 1;
            qs.push(makeNumericMCQ(
                `In a queue of students, ${name} is ${left}th from the left end and ${right}th from the right end. How many students are in the queue?`,
                total,
                [1, -1, 2, -2],
                'Ranking Formula',
                'Easy',
                1,
                `Total = Left + Right - 1 = ${left} + ${right} - 1 = ${total}.`,
                seed
            ));
        } else if (archetype < 5) {
            // Rank from bottom = Total - Top + 1
            const total = 30 + (i % 45);
            const top = 5 + (i % 22);
            const bottom = total - top + 1;
            qs.push(makeNumericMCQ(
                `In a merit list of ${total} candidates, ${name} ranks ${top}th from the top. What is ${name}'s rank from the bottom?`,
                bottom,
                [1, -1, 2, -2],
                'Opposite Rank',
                'Easy',
                1,
                `Rank from bottom = Total - Top + 1 = ${total} - ${top} + 1 = ${bottom}.`,
                seed
            ));
        } else if (archetype === 5) {
            // People between two non-overlapping ranks
            const total = 40 + (i % 30);
            const aLeft = 8 + (i % 12);
            const bRight = 10 + (i % 12);
            const between = total - aLeft - bRight;
            qs.push(makeNumericMCQ(
                `In a row of ${total} students, A is ${aLeft}th from the left and B is ${bRight}th from the right. How many students sit strictly between A and B?`,
                between,
                [1, -1, 2, -2],
                'Linear Seating',
                'Medium',
                1,
                `Since ${aLeft} + ${bRight} < ${total}, students between them = ${total} - (${aLeft} + ${bRight}) = ${between}.`,
                seed
            ));
        } else if (archetype === 6) {
            // Position swap total
            const aOld = 7 + (i % 12);
            const bOld = 9 + (i % 10);
            const aNew = aOld + 4 + (i % 7);
            const total = aNew + bOld - 1;
            qs.push(makeNumericMCQ(
                `In a row, A is ${aOld}th from the left and B is ${bOld}th from the right. When they swap seats, A becomes ${aNew}th from the left. How many people are in the row?`,
                total,
                [1, -1, 2, -2],
                'Position Swap',
                'Medium',
                1,
                `After swapping, A sits at B's old spot (${bOld}th from right and ${aNew}th from left). Total = ${aNew} + ${bOld} - 1 = ${total}.`,
                seed
            ));
        } else if (archetype === 7) {
            // Circular table opposite seat in even-seat circle
            const n = [6, 8, 10, 12][i % 4];
            const seat = 1 + (i % (n / 2));
            const opp = seat + n / 2;
            qs.push(makeNumericMCQ(
                `${n} friends sit evenly around a circular table numbered 1 to ${n} clockwise. Which seat number is directly opposite Seat #${seat}?`,
                opp,
                [1, -1, 2, -2],
                'Circular Seating',
                'Easy',
                1,
                `In an evenly spaced circle of ${n} seats, the opposite seat is (${seat} + ${n / 2}) = Seat #${opp}.`,
                seed,
                (v) => `Seat #${v}`
            ));
        } else if (archetype === 8) {
            // 5-person linear order deduction
            const people = ['A', 'B', 'C', 'D', 'E'];
            const shift = i % 5;
            const row = [0, 1, 2, 3, 4].map((x) => people[(x + shift) % 5]);
            qs.push(makeChoiceQ(
                `Five friends sit in a row facing North: ${row[0]} is to the immediate left of ${row[1]}; ${row[2]} is between ${row[1]} and ${row[3]}; ${row[4]} is at the extreme right. Who sits in the exact middle? (Puzzle #${i + 1})`,
                row[2],
                [row[0], row[1], row[3]],
                'Linear Arrangement',
                'Medium',
                1,
                `Left-to-right seating order is ${row.join(' - ')}, so ${row[2]} sits in the exact middle.`,
                seed
            ));
        } else {
            // Numeric: Total students if rank is Nth from both ends
            const r = 10 + (i % 30);
            qs.push(qNum(
                `If ${name} stands exactly in the middle of a line and is ${r}th from both ends, how many people are in the line?`,
                2 * r - 1,
                'Middle Position',
                'Easy',
                1,
                `Total = ${r} + ${r} - 1 = ${2 * r - 1}.`
            ));
        }
    }
    return ensureUniqueCount(qs, count);
};

/* ── Chapter 7: Clocks, Calendars & Odd One Out ── */
const DAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const ODD_ONE_OUT_BANK = [
    ['Mercury', 'Venus', 'Moon', 'Mars', 'Moon', 'Moon is a natural satellite, whereas the others are planets.'],
    ['Python', 'Java', 'C++', 'HTML', 'HTML', 'HTML is a markup language, while the others are general-purpose programming languages.'],
    ['Triangle', 'Square', 'Pentagon', 'Circle', 'Circle', 'Circle has no straight sides or vertices, unlike the polygons.'],
    ['Copper', 'Iron', 'Silver', 'Plastic', 'Plastic', 'Plastic is an insulator/polymer, while the others are metallic conductors.'],
    ['January', 'March', 'April', 'July', 'April', 'April has 30 days, while January, March, and July each have 31 days.'],
    ['Violin', 'Guitar', 'Flute', 'Cello', 'Flute', 'Flute is a wind instrument, whereas the others are string instruments.'],
    ['Kilometer', 'Meter', 'Centimeter', 'Kilogram', 'Kilogram', 'Kilogram measures mass, while the others measure length.'],
    ['Shark', 'Whale', 'Tuna', 'Salmon', 'Whale', 'Whale is a mammal, whereas the others are fish.'],
    ['MySQL', 'PostgreSQL', 'MongoDB', 'React', 'React', 'React is a frontend UI library, whereas the others are databases.'],
    ['HTTP', 'FTP', 'SMTP', 'SQL', 'SQL', 'SQL is a database query language, whereas the others are network protocols.']
];

const genClocksCalendars = (count = 50, offset = 0) => {
    const qs = [];
    for (let k = 0; k < count * 4; k++) {
        const i = Math.floor(k / 10) + offset;
        const archetype = k % 10;
        const seed = 17001 + i * 41;

        if (archetype < 3) {
            // Exact angle between hour and minute hands: |30H - 5.5M|
            const h = 1 + (i % 12);
            const m = [10, 20, 30, 40, 50, 15, 45][i % 7];
            const raw = Math.abs(30 * h - 5.5 * m);
            const angle = Math.min(raw, 360 - raw);
            const mStr = String(m).padStart(2, '0');
            qs.push(makeNumericMCQ(
                `What is the smaller angle between the hour hand and minute hand of a clock at ${h}:${mStr}?`,
                angle,
                [5, -5, 10, 15],
                'Clock Angles',
                'Medium',
                1,
                `Angle = |30(${h}) - 5.5(${m})| = ${raw}°. Smaller angle = ${angle}°.`,
                seed,
                (v) => `${v}°`
            ));
        } else if (archetype < 5) {
            // Mirror image time of clock (11:60 - H:M)
            const h = 1 + (i % 10);
            const m = 10 + (i % 9) * 5; // 10..50
            const mh = 11 - h === 0 ? 12 : 11 - h;
            const mm = 60 - m;
            const pad = (n) => String(n).padStart(2, '0');
            const ans = `${mh}:${pad(mm)}`;
            qs.push(makeChoiceQ(
                `A wall clock shows ${h}:${pad(m)}. What time does it appear to show when viewed in a vertical mirror?`,
                ans,
                [`${(mh % 12) + 1}:${pad(mm)}`, `${mh}:${pad((mm + 10) % 60)}`, `${12 - h}:${pad(m)}`],
                'Mirror Clock',
                'Easy',
                1,
                `Mirror time = 11:60 - ${h}:${pad(m)} = ${ans}.`,
                seed
            ));
        } else if (archetype < 8) {
            // Day of week after N days
            const startDayIdx = i % 7;
            const nDays = 18 + i * 3;
            const endDay = DAYS[(startDayIdx + nDays) % 7];
            qs.push(makeChoiceQ(
                `If today is ${DAYS[startDayIdx]}, what day of the week will it be after ${nDays} days?`,
                endDay,
                [
                    DAYS[(startDayIdx + nDays + 1) % 7],
                    DAYS[(startDayIdx + nDays + 2) % 7],
                    DAYS[(startDayIdx + nDays + 6) % 7]
                ],
                'Calendar Modulo',
                'Easy',
                1,
                `${nDays} mod 7 = ${nDays % 7} odd days. ${DAYS[startDayIdx]} + ${nDays % 7} days = ${endDay}.`,
                seed
            ));
        } else if (archetype === 8) {
            // Odd one out
            const [o1, o2, o3, o4, ans, exp] = ODD_ONE_OUT_BANK[i % ODD_ONE_OUT_BANK.length];
            const wrongs = [o1, o2, o3, o4].filter((x) => x !== ans);
            qs.push(makeChoiceQ(
                `Identify the odd one out from the group: ${o1}, ${o2}, ${o3}, ${o4} (Item #${i + 1})`,
                ans,
                wrongs,
                'Odd One Out',
                'Easy',
                1,
                exp,
                seed
            ));
        } else {
            // Numeric: Odd days in N weeks + R days
            const weeks = 3 + (i % 12);
            const extra = 1 + (i % 6);
            const totalDays = weeks * 7 + extra;
            qs.push(qNum(
                `How many odd days (remainder when divided by 7) are there in ${totalDays} consecutive days?`,
                extra,
                'Calendar Odd Days',
                'Easy',
                1,
                `${totalDays} = ${weeks} × 7 + ${extra}, leaving ${extra} odd day(s).`
            ));
        }
    }
    return ensureUniqueCount(qs, count);
};

/* ── Chapter 8: Statements, Inequalities & Analytical Puzzles ── */
const genAnalyticalPuzzles = (count = 50, offset = 0) => {
    const qs = [];
    for (let k = 0; k < count * 4; k++) {
        const i = Math.floor(k / 10) + offset;
        const archetype = k % 10;
        const seed = 18001 + i * 43;

        if (archetype < 3) {
            // Chained inequalities: P > Q >= R = S > T
            const vars = [
                ['P', 'Q', 'R', 'S', 'T'],
                ['A', 'B', 'C', 'D', 'E'],
                ['K', 'L', 'M', 'N', 'O'],
                ['V', 'W', 'X', 'Y', 'Z']
            ][i % 4];
            const [v1, v2, v3, v4, v5] = vars;
            qs.push(makeChoiceQ(
                `Given the inequality chain: ${v1} > ${v2} ≥ ${v3} = ${v4} > ${v5}, which conclusion is DEFINITELY TRUE? (Set #${i + 1})`,
                `${v1} > ${v5}`,
                [`${v2} < ${v5}`, `${v3} > ${v1}`, `${v5} ≥ ${v2}`],
                'Coded Inequalities',
                'Easy',
                1,
                `Because every sign flows strictly or non-strictly downward with strict '>' steps, ${v1} > ${v5} must hold.`,
                seed
            ));
        } else if (archetype < 6) {
            // Height/Score ordering puzzle
            const names = [
                ['Aarav', 'Bina', 'Chetan', 'Diya', 'Esha'],
                ['Kiran', 'Lata', 'Manoj', 'Nisha', 'Om'],
                ['Raj', 'Sita', 'Tarun', 'Uma', 'Varun'],
                ['Dev', 'Gita', 'Hari', 'Isha', 'Jai']
            ][i % 4];
            const rot = i % 5;
            const ord = [0, 1, 2, 3, 4].map((x) => names[(x + rot) % 5]);
            const askHighest = i % 2 === 0;
            const target = askHighest ? ord[0] : ord[4];
            qs.push(makeChoiceQ(
                `In an exam, ${ord[0]} scored higher than ${ord[1]}; ${ord[1]} scored higher than ${ord[2]}; ${ord[3]} scored lower than ${ord[2]} but higher than ${ord[4]}. Who scored the ${askHighest ? 'highest' : 'lowest'}? (Case #${i + 1})`,
                target,
                ord.filter((n) => n !== target).slice(0, 3),
                'Order & Comparison',
                'Easy',
                1,
                `Descending score order is ${ord.join(' > ')}, so ${target} scored the ${askHighest ? 'highest' : 'lowest'}.`,
                seed
            ));
        } else if (archetype === 6) {
            // Building floor puzzle
            const people = ['P', 'Q', 'R', 'S', 'T'];
            const rot = i % 5;
            const fl = [0, 1, 2, 3, 4].map((x) => people[(x + rot) % 5]); // index 0 = Floor 1 .. index 4 = Floor 5
            qs.push(makeChoiceQ(
                `Five people live on Floors 1 to 5: ${fl[0]} lives on Floor 1; ${fl[1]} lives immediately above ${fl[0]}; ${fl[2]} lives between ${fl[1]} and ${fl[3]}; ${fl[4]} lives on the top floor (Floor 5). Who lives on Floor 4? (Case #${i + 1})`,
                fl[3],
                [fl[0], fl[1], fl[2]],
                'Floor Puzzles',
                'Medium',
                1,
                `From bottom to top: Floor 1=${fl[0]}, Floor 2=${fl[1]}, Floor 3=${fl[2]}, Floor 4=${fl[3]}, Floor 5=${fl[4]}.`,
                seed
            ));
        } else if (archetype === 7) {
            // Statement & Assumption
            const statements = [
                ['"Please switch off mobile phones inside the exam hall."', 'Candidates may carry mobile phones into the hall.', 'Mobile phones are illegal nationwide.', 'No candidate owns a phone.', 'Exam halls have no electricity.'],
                ['"Use public transit to reduce urban traffic congestion."', 'Many commuters currently use private vehicles.', 'Public buses never stop.', 'Roads will disappear next month.', 'Walking is banned in cities.'],
                ['"Drink purified water to avoid waterborne illnesses."', 'Impure water can cause waterborne diseases.', 'Purified water cures every disease.', 'No one drinks water.', 'Water is only available in bottles.'],
                ['"Save 20% on laptop repairs this weekend only."', 'A weekend discount may attract more repair customers.', 'Laptops never break on weekdays.', 'All laptops are free.', 'Repairs take zero minutes.']
            ];
            const [st, good, b1, b2, b3] = statements[i % statements.length];
            qs.push(makeChoiceQ(
                `Statement: ${st} Which assumption is logically implicit? (Item #${i + 1})`,
                good,
                [b1, b2, b3],
                'Statement & Assumption',
                'Medium',
                1,
                `The notice only makes practical sense under the implicit assumption: "${good}"`,
                seed
            ));
        } else if (archetype === 8) {
            // Truth-teller / Data Sufficiency logic (TF)
            const a = 5 + (i % 15);
            const b = 3 + (i % 9);
            qs.push(qTF(
                `Data Sufficiency Check (#${i + 1}): To uniquely find the value of integer X, knowing both "X + Y = ${a + b}" and "Y = ${b}" together is sufficient.`,
                true,
                'Data Sufficiency',
                'Easy',
                1,
                `True — substituting Y = ${b} into X + Y = ${a + b} uniquely determines X = ${a}.`
            ));
        } else {
            // Numeric: Logical box/coin weighing or puzzle math
            const steps = 6 + (i % 14);
            const climb = 4;
            const slip = 2;
            const height = steps * 2 + 2; // reaches top on last climb
            const days = Math.ceil((height - climb) / (climb - slip)) + 1;
            qs.push(qNum(
                `A snail climbs a ${height}-meter pole. Each day it climbs ${climb} meters up and slips ${slip} meters down at night. On which day does it first reach the top?`,
                days,
                'Analytical Puzzles',
                'Medium',
                1,
                `Net gain is ${climb - slip} m/day until it is within ${climb} m of the top, reaching ${height} m on Day ${days}.`
            ));
        }
    }
    return ensureUniqueCount(qs, count);
};

const CHAPTER_SPECS = [
    { chapterNumber: 1, chapterName: 'Number & Letter Series', difficulty: 'Beginner', gen: genSeries },
    { chapterNumber: 2, chapterName: 'Coding-Decoding & Analogies', difficulty: 'Beginner', gen: genCodingDecoding },
    { chapterNumber: 3, chapterName: 'Blood Relations', difficulty: 'Intermediate', gen: genBloodRelations },
    { chapterNumber: 4, chapterName: 'Direction Sense & Distance', difficulty: 'Beginner', gen: genDirections },
    { chapterNumber: 5, chapterName: 'Syllogisms & Venn Diagrams', difficulty: 'Intermediate', gen: genSyllogismsVenn },
    { chapterNumber: 6, chapterName: 'Seating Arrangements & Rankings', difficulty: 'Intermediate', gen: genSeatingRanking },
    { chapterNumber: 7, chapterName: 'Clocks, Calendars & Odd One Out', difficulty: 'Intermediate', gen: genClocksCalendars },
    { chapterNumber: 8, chapterName: 'Statements, Inequalities & Puzzles', difficulty: 'Advanced', gen: genAnalyticalPuzzles }
];

const buildLogicalExams = (defaultInstructions) => {
    const exams = [];

    // 6 Practice Series Exams × 50 fresh mixed questions (6-7 fresh Qs from each of 8 chapters)
    for (let s = 1; s <= 6; s++) {
        const seriesQuestions = [];
        CHAPTER_SPECS.forEach((ch, idx) => {
            const take = idx < 2 ? 7 : 6; // 7 + 7 + 6*6 = 50 exact!
            const slice = ch.gen(take, 60 + s * 13);
            seriesQuestions.push(...slice);
        });
        exams.push({
            title: `Practice Exam ${s}`,
            description: `Full-length 50-question Logical Reasoning Mock #${s} spanning all 8 reasoning chapters.`,
            instructions: defaultInstructions,
            examType: 'practice_series',
            seriesNumber: s,
            difficulty: s <= 2 ? 'Beginner' : s <= 4 ? 'Intermediate' : 'Advanced',
            targetScope: 'inherit',
            durationMinutes: 50,
            maxAttempts: 0,
            passingPercentage: 50,
            settings: {
                shuffleQuestions: false,
                shuffleOptions: false,
                showExplanations: true,
                showResultImmediately: true,
                enableNegativeMarking: false,
                negativeMarkValue: 0.25
            },
            questions: ensureUniqueCount(seriesQuestions, 50)
        });
    }

    // 8 Chapter-Wise Exams × 50 unique questions each
    for (const ch of CHAPTER_SPECS) {
        exams.push({
            title: `Chapter ${ch.chapterNumber}: ${ch.chapterName}`,
            description: `Comprehensive 50-question chapter drill focused exclusively on ${ch.chapterName}.`,
            instructions: defaultInstructions,
            examType: 'chapter_wise',
            chapterNumber: ch.chapterNumber,
            chapterName: ch.chapterName,
            difficulty: ch.difficulty,
            targetScope: 'inherit',
            durationMinutes: 45,
            maxAttempts: 0,
            passingPercentage: 40,
            settings: {
                shuffleQuestions: false,
                shuffleOptions: false,
                showExplanations: true,
                showResultImmediately: true,
                enableNegativeMarking: false,
                negativeMarkValue: 0.25
            },
            questions: ch.gen(50, 0)
        });
    }

    return exams;
};

module.exports = {
    buildLogicalExams,
    genSeries,
    genCodingDecoding,
    genDirections,
    genSeatingRanking
};
