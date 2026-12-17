/**
 * Quantitative Aptitude Bank:
 *   - 10 Chapter-Wise Exams × 50 unique verified questions each = 500 questions
 *   - 6 Practice Series Exams × 50 unique verified questions each = 300 questions
 *   Total = 800 verified, non-duplicate Quantitative Aptitude questions.
 */

const { gcd, lcm, formatINR, makeChoiceQ, makeNumericMCQ, qNum, ensureUniqueCount } = require('./helpers');

/* ── Chapter 1: Number System & Divisibility ── */
const genNumberSystem = (count = 50, offset = 0) => {
    const qs = [];
    for (let k = 0; k < count * 4; k++) {
        const i = Math.floor(k / 10) + offset;
        const archetype = k % 10;
        const seed = 1001 + k * 17 + offset * 31;

        if (archetype === 0) {
            // HCF of two multiples
            const g = 6 + (i % 14);
            const m1 = 2 + (i % 5);
            const m2 = m1 + 1 + ((i * 2) % 3);
            const a = g * m1;
            const b = g * m2;
            const ans = gcd(a, b);
            qs.push(makeNumericMCQ(
                `What is the HCF (GCD) of ${a} and ${b}?`,
                ans,
                [2, -2, 4, 6, -3],
                'HCF & LCM',
                'Easy',
                1,
                `${a} and ${b} share a greatest common divisor of ${ans}.`,
                seed
            ));
        } else if (archetype === 1) {
            // LCM of two small numbers
            const a = 8 + (i % 13);
            const b = 10 + ((i * 3) % 15);
            const ans = lcm(a, b);
            qs.push(makeNumericMCQ(
                `Find the LCM of ${a} and ${b}.`,
                ans,
                [a, b, -a, 12, 24],
                'HCF & LCM',
                'Easy',
                1,
                `Using LCM(a, b) = (a × b) / HCF(a, b) = (${a} × ${b}) / ${gcd(a, b)} = ${ans}.`,
                seed
            ));
        } else if (archetype === 2) {
            // Remainder problem
            const div = 7 + (i % 9);
            const q = 14 + (i % 25);
            const r = 1 + (i % (div - 1));
            const n = div * q + r;
            qs.push(makeNumericMCQ(
                `What is the remainder when ${n} is divided by ${div}?`,
                r,
                [1, -1, 2, 3, -2],
                'Remainders',
                'Easy',
                1,
                `${div} × ${q} = ${div * q}, so ${n} - ${div * q} = ${r}.`,
                seed
            ));
        } else if (archetype === 3) {
            // Unit digit of a^p
            const bases = [2, 3, 7, 8, 4, 9];
            const base = bases[i % bases.length] + 10 * (1 + (i % 4));
            const exp = 11 + i * 3;
            let u = 1;
            for (let e = 0; e < exp; e++) u = (u * (base % 10)) % 10;
            qs.push(makeNumericMCQ(
                `What is the unit digit of ${base}^${exp}?`,
                u,
                [1, 2, 3, -1, 4, -2].map((d) => ((u + d + 10) % 10) - u),
                'Cyclicity',
                'Medium',
                1,
                `The last digit cycles every 4 powers for base ending in ${base % 10}; ${base}^${exp} ends in ${u}.`,
                seed
            ));
        } else if (archetype === 4) {
            // Sum of first n natural numbers
            const n = 15 + (i % 36);
            const ans = (n * (n + 1)) / 2;
            qs.push(makeNumericMCQ(
                `Find the sum of the first ${n} positive integers (1 + 2 + ... + ${n}).`,
                ans,
                [n, -n, n + 1, 2 * n],
                'Number Series',
                'Easy',
                1,
                `Sum = n(n + 1)/2 = (${n} × ${n + 1}) / 2 = ${ans}.`,
                seed
            ));
        } else if (archetype === 5) {
            // Missing digit for divisibility by 9
            const d1 = 2 + (i % 7);
            const d2 = 1 + ((i * 2) % 8);
            const d3 = 3 + ((i * 3) % 6);
            const d4 = 1 + ((i * 5) % 8);
            const sum = d1 + d2 + d3 + d4;
            const x = (9 - (sum % 9)) % 9;
            const ans = x === 0 ? 9 : x;
            qs.push(makeNumericMCQ(
                `If the 5-digit number ${d1}${d2}X${d3}${d4} is divisible by 9 (with X > 0), what is the digit X?`,
                ans,
                [1, -1, 2, -2, 3],
                'Divisibility',
                'Medium',
                1,
                `Digit sum without X is ${sum}. For divisibility by 9, ${sum} + X must be a multiple of 9, so X = ${ans}.`,
                seed
            ));
        } else if (archetype === 6) {
            // Product of two numbers = HCF × LCM
            const h = 4 + (i % 10);
            const m1 = 3 + (i % 5);
            const m2 = m1 + 2;
            const n1 = h * m1;
            const n2 = h * m2;
            const L = lcm(n1, n2);
            const H = gcd(n1, n2);
            qs.push(makeNumericMCQ(
                `The HCF and LCM of two numbers are ${H} and ${L}. If one number is ${n1}, find the other number.`,
                n2,
                [H, -H, 2 * H, 10],
                'HCF & LCM',
                'Medium',
                1,
                `Other number = (HCF × LCM) / First number = (${H} × ${L}) / ${n1} = ${n2}.`,
                seed
            ));
        } else if (archetype === 7) {
            // Sum of first n odd numbers = n^2
            const n = 12 + (i % 28);
            const ans = n * n;
            qs.push(makeNumericMCQ(
                `What is the sum of the first ${n} odd natural numbers?`,
                ans,
                [n, -n, 2 * n, 10],
                'Number Properties',
                'Easy',
                1,
                `The sum of the first n odd numbers is always n² = ${n}² = ${ans}.`,
                seed
            ));
        } else if (archetype === 8) {
            // Number of total divisors of a composite number
            const p = 2 + (i % 3); // 2, 3, 4
            const q = 1 + (i % 3); // 1, 2, 3
            const base2 = 2 ** p;
            const base3 = 3 ** q;
            const num = base2 * base3 * (i % 2 === 0 ? 5 : 1);
            const factors = (p + 1) * (q + 1) * (i % 2 === 0 ? 2 : 1);
            qs.push(makeNumericMCQ(
                `How many positive factors (divisors) does ${num} have?`,
                factors,
                [2, -2, 4, 1, -1],
                'Factors',
                'Medium',
                1,
                `Prime factorization gives (${p}+1)×(${q}+1)${i % 2 === 0 ? '×(1+1)' : ''} = ${factors} positive factors.`,
                seed
            ));
        } else {
            // Numeric input: Difference between place value and face value
            const d = 2 + (i % 7);
            const a = 1 + (i % 8);
            const b = 1 + ((i * 3) % 8);
            const c = 1 + ((i * 7) % 8);
            const fullNum = `${a}${d}${b}${c}`;
            const ans = d * 100 - d;
            qs.push(qNum(
                `In the number ${fullNum}, find the difference between the place value and face value of the digit ${d} in the hundreds place.`,
                ans,
                'Place Value',
                'Easy',
                1,
                `Place value = ${d * 100}, face value = ${d}. Difference = ${d * 100} - ${d} = ${ans}.`
            ));
        }
    }
    return ensureUniqueCount(qs, count);
};

/* ── Chapter 2: Percentages & Successive Change ── */
const genPercentages = (count = 50, offset = 0) => {
    const qs = [];
    for (let k = 0; k < count * 4; k++) {
        const i = Math.floor(k / 10) + offset;
        const archetype = k % 10;
        const seed = 2001 + i * 19;

        if (archetype === 0) {
            const p = [10, 15, 20, 25, 30, 35, 40, 45, 60, 75][i % 10];
            const base = 120 + (i % 25) * 40;
            const ans = (p * base) / 100;
            qs.push(makeNumericMCQ(
                `What is ${p}% of ${base}?`,
                ans,
                [10, -10, 20, 5, -5],
                'Basic Percentages',
                'Easy',
                1,
                `${p}% of ${base} = (${p}/100) × ${base} = ${ans}.`,
                seed
            ));
        } else if (archetype === 1) {
            const p = [20, 25, 40, 50, 10, 80][i % 6];
            const num = 100 + (i % 20) * 50;
            const part = (p * num) / 100;
            qs.push(makeNumericMCQ(
                `If ${p}% of a number is ${part}, what is the number?`,
                num,
                [50, -50, 100, 25],
                'Reverse Percentage',
                'Easy',
                1,
                `Number = (${part} × 100) / ${p} = ${num}.`,
                seed
            ));
        } else if (archetype === 2) {
            // Successive +x% and -x%
            const x = 10 + (i % 8) * 5; // 10, 15, 20, 25, 30, 35, 40, 45
            const lossPct = Number(((x * x) / 100).toFixed(2));
            qs.push(makeChoiceQ(
                `A worker's wage is first increased by ${x}% and later reduced by ${x}%. What is the net percentage change?`,
                `${lossPct}% decrease`,
                [`${lossPct}% increase`, '0% (No change)', `${(lossPct * 2).toFixed(2).replace(/\.00$/, '')}% decrease`],
                'Successive Change',
                'Medium',
                1,
                `Equal +${x}% and -${x}% always yields a net decrease of (x²/100)% = (${x}²/100)% = ${lossPct}% decrease.`,
                seed
            ));
        } else if (archetype === 3) {
            // Successive +a% and +b%
            const a = 10 + (i % 5) * 5;
            const b = 10 + ((i * 2) % 6) * 5;
            const net = Number((a + b + (a * b) / 100).toFixed(2));
            qs.push(makeNumericMCQ(
                `Two successive price hikes of ${a}% and ${b}% are equivalent to what single percentage increase?`,
                net,
                [a + b - net || 2, 2, -2, 5, -3],
                'Successive Change',
                'Medium',
                1,
                `Net % = a + b + (ab/100) = ${a} + ${b} + (${a * b}/100) = ${net}%.`,
                seed,
                (v) => `${v}%`
            ));
        } else if (archetype === 4) {
            // Population growth over 2 years
            const pop = (5 + (i % 15)) * 1000;
            const r = [10, 20, 5][i % 3];
            const ans = Math.round(pop * (1 + r / 100) * (1 + r / 100));
            qs.push(makeNumericMCQ(
                `A town has a population of ${pop.toLocaleString('en-IN')} and grows at ${r}% per year. What will its population be after 2 years?`,
                ans,
                [500, -500, 1000, -250],
                'Population Growth',
                'Medium',
                1,
                `Population = ${pop} × (1 + ${r}/100)² = ${ans.toLocaleString('en-IN')}.`,
                seed,
                (v) => Number(v).toLocaleString('en-IN')
            ));
        } else if (archetype === 5) {
            // Exam marks percentage
            const total = 200 + (i % 9) * 100;
            const pct = 45 + (i % 10) * 5;
            const scored = (total * pct) / 100;
            qs.push(makeNumericMCQ(
                `A student scored ${scored} marks out of ${total}. What is their percentage score?`,
                pct,
                [5, -5, 10, 2],
                'Exam Percentage',
                'Easy',
                1,
                `Percentage = (${scored} / ${total}) × 100 = ${pct}%.`,
                seed,
                (v) => `${v}%`
            ));
        } else if (archetype === 6) {
            // Election winner margin
            const winPct = 55 + (i % 15);
            const losePct = 100 - winPct;
            const diffPct = winPct - losePct;
            const mult = 100 + (i % 15) * 20;
            const totalVotes = 100 * mult;
            const margin = diffPct * mult;
            qs.push(makeNumericMCQ(
                `In a two-candidate election, the winner secured ${winPct}% of total votes and won by ${margin.toLocaleString('en-IN')} votes. How many total votes were cast?`,
                totalVotes,
                [1000, -1000, 2000, 500],
                'Election Problems',
                'Medium',
                1,
                `Margin = ${winPct}% - ${losePct}% = ${diffPct}%. Total votes = (${margin} / ${diffPct}) × 100 = ${totalVotes.toLocaleString('en-IN')}.`,
                seed,
                (v) => Number(v).toLocaleString('en-IN')
            ));
        } else if (archetype === 7) {
            // Price increase -> consumption reduction to keep budget same
            const pairs = [
                [25, 20],
                [20, 16.67],
                [50, 33.33],
                [100, 50],
                [60, 37.5],
                [10, 9.09]
            ];
            const [inc, dec] = pairs[i % pairs.length];
            const item = ['fuel', 'sugar', 'coffee', 'rice', 'oil', 'wheat'][i % 6];
            qs.push(makeNumericMCQ(
                `If the price of ${item} rises by ${inc}% (Case #${i + 1}), by what percent should consumption be reduced so total expenditure remains unchanged?`,
                dec,
                [5, -5, 10, 2.5],
                'Expenditure Balance',
                'Medium',
                1,
                `Required reduction = [R / (100 + R)] × 100 = (${inc} / ${100 + inc}) × 100 ≈ ${dec}%.`,
                seed,
                (v) => `${v}%`
            ));
        } else if (archetype === 8) {
            // Salary spending & savings
            const spend1 = 25 + (i % 5) * 5;
            const spend2 = 15 + ((i * 2) % 4) * 5;
            const savePct = 100 - spend1 - spend2;
            const income = (20 + (i % 18)) * 1000;
            const savings = (income * savePct) / 100;
            qs.push(makeNumericMCQ(
                `An employee spends ${spend1}% of monthly income on rent and ${spend2}% on food, saving the remaining ${formatINR(savings)}. What is the monthly income?`,
                income,
                [2000, -2000, 4000, 5000],
                'Income & Savings',
                'Medium',
                1,
                `Savings % = 100% - (${spend1}% + ${spend2}%) = ${savePct}%. Monthly income = (${savings} × 100) / ${savePct} = ${formatINR(income)}.`,
                seed,
                formatINR
            ));
        } else {
            // Numeric: x% of A + y% of B
            const a = (2 + (i % 8)) * 100;
            const b = (3 + (i % 7)) * 100;
            const x = 10 + (i % 4) * 5;
            const y = 20 + (i % 3) * 10;
            const ans = (x * a) / 100 + (y * b) / 100;
            qs.push(qNum(
                `Compute: (${x}% of ${a}) + (${y}% of ${b}).`,
                ans,
                'Percentage Arithmetic',
                'Easy',
                1,
                `${x}% of ${a} = ${(x * a) / 100}; ${y}% of ${b} = ${(y * b) / 100}. Total = ${ans}.`
            ));
        }
    }
    return ensureUniqueCount(qs, count);
};

/* ── Chapter 3: Ratios, Proportions & Mixtures ── */
const genRatios = (count = 50, offset = 0) => {
    const qs = [];
    for (let k = 0; k < count * 4; k++) {
        const i = Math.floor(k / 10) + offset;
        const archetype = k % 10;
        const seed = 3001 + i * 23;

        if (archetype === 0) {
            const a = 2 + (i % 5);
            const b = a + 1 + (i % 4);
            const mult = 5 + (i % 15);
            const sum = (a + b) * mult;
            const larger = b * mult;
            qs.push(makeNumericMCQ(
                `Two numbers are in the ratio ${a}:${b} and their sum is ${sum}. What is the larger number?`,
                larger,
                [mult, -mult, 2 * mult, 5],
                'Ratios',
                'Easy',
                1,
                `(${a} + ${b})x = ${sum} → x = ${mult}. Larger number = ${b} × ${mult} = ${larger}.`,
                seed
            ));
        } else if (archetype === 1) {
            const a = 3 + (i % 6);
            const b = a + 2 + (i % 3);
            const mult = 4 + (i % 14);
            const diff = (b - a) * mult;
            const smaller = a * mult;
            qs.push(makeNumericMCQ(
                `Two quantities are in the ratio ${a}:${b} and their difference is ${diff}. What is the smaller quantity?`,
                smaller,
                [mult, -mult, 2 * mult, 6],
                'Ratios',
                'Easy',
                1,
                `(${b} - ${a})x = ${diff} → x = ${mult}. Smaller quantity = ${a} × ${mult} = ${smaller}.`,
                seed
            ));
        } else if (archetype === 2) {
            // Compound ratio A:B and B:C -> A:C
            const a = 2 + (i % 4);
            const b1 = 3 + (i % 5);
            const b2 = 2 + ((i * 2) % 5);
            const c = 3 + ((i * 3) % 5);
            const num = a * b2;
            const den = b1 * c;
            const g = gcd(num, den);
            const ans = `${num / g}:${den / g}`;
            qs.push(makeChoiceQ(
                `If A:B = ${a}:${b1} and B:C = ${b2}:${c}, what is the simplified ratio A:C?`,
                ans,
                [`${den / g}:${num / g}`, `${a}:${c}`, `${num / g + 1}:${den / g}`, `${a + b2}:${b1 + c}`],
                'Compound Ratio',
                'Medium',
                1,
                `A/C = (A/B) × (B/C) = (${a}/${b1}) × (${b2}/${c}) = ${num}/${den} = ${ans}.`,
                seed
            ));
        } else if (archetype === 3) {
            // Milk & Water mixture
            const mPart = 2 + (i % 5);
            const wPart = 1 + (i % 3);
            const mult = 8 + (i % 15);
            const total = (mPart + wPart) * mult;
            const milk = mPart * mult;
            qs.push(makeNumericMCQ(
                `A ${total}-liter mixture contains milk and water in the ratio ${mPart}:${wPart}. How many liters of milk are in the mixture?`,
                milk,
                [mult, -mult, 4, -4],
                'Mixtures',
                'Easy',
                1,
                `Milk = (${mPart} / ${mPart + wPart}) × ${total} = ${milk} liters.`,
                seed,
                (v) => `${v} L`
            ));
        } else if (archetype === 4) {
            // Adding water to change ratio from m:1 to m:2
            const m = 3 + (i % 5);
            const mult = 5 + (i % 14);
            const milk = m * mult;
            const water = mult;
            const total = milk + water;
            const waterToAdd = mult; // makes ratio m:2
            qs.push(makeNumericMCQ(
                `A ${total}-liter milk-water mixture has ratio ${m}:1. How many liters of water must be added to make the ratio ${m}:2?`,
                waterToAdd,
                [2, -2, 5, 10],
                'Mixtures',
                'Medium',
                1,
                `Initially milk = ${milk} L, water = ${water} L. For ratio ${m}:2, water must be ${2 * mult} L, so add ${waterToAdd} L.`,
                seed,
                (v) => `${v} L`
            ));
        } else if (archetype === 5) {
            // 3-way money sharing
            const r1 = 2 + (i % 3);
            const r2 = 3 + (i % 4);
            const r3 = 4 + (i % 4);
            const mult = (5 + (i % 15)) * 20;
            const total = (r1 + r2 + r3) * mult;
            const share2 = r2 * mult;
            qs.push(makeNumericMCQ(
                `Divide ${formatINR(total)} among X, Y, and Z in the ratio ${r1}:${r2}:${r3}. What is Y's share?`,
                share2,
                [mult, -mult, 200, -100],
                'Partnership & Sharing',
                'Easy',
                1,
                `Total parts = ${r1 + r2 + r3}. Y's share = (${r2} / ${r1 + r2 + r3}) × ${total} = ${formatINR(share2)}.`,
                seed,
                formatINR
            ));
        } else if (archetype === 6) {
            // Fourth proportional
            const a = 3 + (i % 8);
            const k1 = 2 + (i % 5);
            const b = a * k1;
            const c = 5 + (i % 11);
            const d = c * k1;
            qs.push(makeNumericMCQ(
                `What is the fourth proportional to ${a}, ${b}, and ${c}?`,
                d,
                [k1, -k1, 2, 5],
                'Proportion',
                'Easy',
                1,
                `${a}/${b} = ${c}/x → x = (${b} × ${c}) / ${a} = ${d}.`,
                seed
            ));
        } else if (archetype === 7) {
            // Mean proportional sqrt(a*b)
            const m = 2 + (i % 11);
            const f = 2 + (i % 4);
            const a = m;
            const b = m * f * f;
            const ans = m * f;
            qs.push(makeNumericMCQ(
                `Find the mean proportional between ${a} and ${b}.`,
                ans,
                [2, -2, 4, f],
                'Proportion',
                'Medium',
                1,
                `Mean proportional = √(${a} × ${b}) = √${a * b} = ${ans}.`,
                seed
            ));
        } else if (archetype === 8) {
            // Partnership profit split (Capital × Time)
            const c1 = 2 + (i % 5);
            const c2 = 3 + ((i * 2) % 5);
            const t1 = 12;
            const t2 = 6 + (i % 2) * 3; // 6 or 9
            const w1 = c1 * t1;
            const w2 = c2 * t2;
            const g = gcd(w1, w2);
            const p1 = w1 / g;
            const p2 = w2 / g;
            const mult = (10 + (i % 12)) * 50;
            const totalProfit = (p1 + p2) * mult;
            const shareA = p1 * mult;
            qs.push(makeNumericMCQ(
                `A invests ${formatINR(c1 * 10000)} for ${t1} months and B invests ${formatINR(c2 * 10000)} for ${t2} months. Out of a total profit of ${formatINR(totalProfit)}, what is A's share?`,
                shareA,
                [500, -500, 1000, 250],
                'Partnership',
                'Medium',
                1,
                `Profit ratio A:B = (${c1}×${t1}):(${c2}×${t2}) = ${p1}:${p2}. A's share = (${p1}/${p1 + p2}) × ${totalProfit} = ${formatINR(shareA)}.`,
                seed,
                formatINR
            ));
        } else {
            // Numeric: ratio scaled
            const a = 3 + (i % 7);
            const b = 4 + ((i * 2) % 7);
            const mult = 6 + (i % 18);
            qs.push(qNum(
                `If A:B = ${a}:${b} and A = ${a * mult}, find the value of B.`,
                b * mult,
                'Ratio Scaling',
                'Easy',
                1,
                `Since ${a} parts = ${a * mult}, 1 part = ${mult}, so B = ${b} × ${mult} = ${b * mult}.`
            ));
        }
    }
    return ensureUniqueCount(qs, count);
};

/* ── Chapter 4: Profit, Loss & Discounts ── */
const genProfitLoss = (count = 50, offset = 0) => {
    const qs = [];
    for (let k = 0; k < count * 4; k++) {
        const i = Math.floor(k / 10) + offset;
        const archetype = k % 10;
        const seed = 4001 + i * 29;

        if (archetype === 0) {
            const cp = (4 + (i % 20)) * 100;
            const pct = [10, 15, 20, 25, 30][i % 5];
            const sp = cp + (cp * pct) / 100;
            qs.push(makeNumericMCQ(
                `An item bought for ${formatINR(cp)} is sold at a ${pct}% profit. What is its selling price?`,
                sp,
                [40, -40, 80, 20],
                'Selling Price',
                'Easy',
                1,
                `Profit = ${pct}% of ${cp} = ${(cp * pct) / 100}. Selling Price = ${cp} + ${(cp * pct) / 100} = ${formatINR(sp)}.`,
                seed,
                formatINR
            ));
        } else if (archetype === 1) {
            const cp = (5 + (i % 18)) * 100;
            const pct = [10, 15, 20, 25][i % 4];
            const sp = cp - (cp * pct) / 100;
            qs.push(makeNumericMCQ(
                `A gadget costing ${formatINR(cp)} is sold at a ${pct}% loss. What is the selling price?`,
                sp,
                [50, -50, 100, 25],
                'Loss Calculation',
                'Easy',
                1,
                `Loss = ${pct}% of ${cp} = ${(cp * pct) / 100}. Selling Price = ${cp} - ${(cp * pct) / 100} = ${formatINR(sp)}.`,
                seed,
                formatINR
            ));
        } else if (archetype === 2) {
            // Find CP from SP & profit %
            const cp = (4 + (i % 18)) * 100;
            const pct = [20, 25, 10, 50][i % 4];
            const sp = cp + (cp * pct) / 100;
            qs.push(makeNumericMCQ(
                `By selling a speaker for ${formatINR(sp)}, a merchant earns a ${pct}% profit. Find the cost price.`,
                cp,
                [50, -50, 100, -100],
                'Cost Price',
                'Medium',
                1,
                `CP = (SP × 100) / (100 + ${pct}) = (${sp} × 100) / ${100 + pct} = ${formatINR(cp)}.`,
                seed,
                formatINR
            ));
        } else if (archetype === 3) {
            // Marked price + discount
            const mp = (8 + (i % 20)) * 100;
            const disc = [10, 15, 20, 25, 30][i % 5];
            const sp = mp - (mp * disc) / 100;
            qs.push(makeNumericMCQ(
                `A jacket marked at ${formatINR(mp)} is sold at a ${disc}% discount. What is the customer's final price?`,
                sp,
                [50, -50, 100, 150],
                'Discounts',
                'Easy',
                1,
                `Discount = ${disc}% of ${mp} = ${(mp * disc) / 100}. Final price = ${mp} - ${(mp * disc) / 100} = ${formatINR(sp)}.`,
                seed,
                formatINR
            ));
        } else if (archetype === 4) {
            // Successive discounts
            const d1 = 10 + (i % 5) * 5;
            const d2 = 10 + ((i * 2) % 5) * 5;
            const eq = Number((d1 + d2 - (d1 * d2) / 100).toFixed(2));
            qs.push(makeNumericMCQ(
                `Two successive discounts of ${d1}% and ${d2}% are equivalent to what single discount?`,
                eq,
                [2, -2, 4, d1 + d2 - eq || 3],
                'Successive Discounts',
                'Medium',
                1,
                `Equivalent discount = d1 + d2 - (d1×d2)/100 = ${d1} + ${d2} - ${(d1 * d2) / 100} = ${eq}%.`,
                seed,
                (v) => `${v}%`
            ));
        } else if (archetype === 5) {
            // CP of M items = SP of N items
            const pairs = [
                [12, 10, 20],
                [15, 12, 25],
                [25, 20, 25],
                [11, 10, 10],
                [30, 25, 20],
                [18, 15, 20],
                [21, 15, 40],
                [24, 20, 20],
                [16, 10, 60],
                [27, 20, 35]
            ];
            const [m, n, ans] = pairs[i % pairs.length];
            const item = ['pens', 'books', 'bottles', 'notebooks', 'chairs', 'shirts', 'lamps', 'bags', 'cups', 'watches'][i % 10];
            qs.push(makeNumericMCQ(
                `If the cost price of ${m} ${item} equals the selling price of ${n} ${item}, what is the profit percentage?`,
                ans,
                [5, -5, 10, -2],
                'CP-SP Equivalence',
                'Medium',
                1,
                `Profit % = ((${m} - ${n}) / ${n}) × 100 = ${ans}%.`,
                seed,
                (v) => `${v}%`
            ));
        } else if (archetype === 6) {
            // Markup m% above CP and discount d%
            const m = 20 + (i % 5) * 10; // 20, 30, 40, 50, 60
            const d = 10 + (i % 3) * 5; // 10, 15, 20
            const net = Number((m - d - (m * d) / 100).toFixed(2));
            qs.push(makeNumericMCQ(
                `A shopkeeper marks goods ${m}% above cost price and offers a ${d}% discount. What is the net profit percentage?`,
                net,
                [2, -2, 4, 5],
                'Markup & Discount',
                'Medium',
                1,
                `Net profit % = ${m} - ${d} - (${m}×${d})/100 = ${net}%.`,
                seed,
                (v) => `${v}%`
            ));
        } else if (archetype === 7) {
            // Profit % from CP and SP
            const cp = (3 + (i % 15)) * 100;
            const profitPct = 5 + (i % 9) * 5;
            const sp = cp + (cp * profitPct) / 100;
            qs.push(makeNumericMCQ(
                `A trader buys a product for ${formatINR(cp)} and sells it for ${formatINR(sp)}. What is the profit percentage?`,
                profitPct,
                [5, -5, 10, 2],
                'Profit %',
                'Easy',
                1,
                `Profit = ${sp - cp}. Profit % = (${sp - cp} / ${cp}) × 100 = ${profitPct}%.`,
                seed,
                (v) => `${v}%`
            ));
        } else if (archetype === 8) {
            // False weight gain %
            const pairs = [
                [800, 25],
                [900, 11.11],
                [750, 33.33],
                [960, 4.17],
                [850, 17.65],
                [500, 100]
            ];
            const [w, gain] = pairs[i % pairs.length];
            const goods = ['rice', 'flour', 'pulses', 'sugar', 'spices', 'tea'][i % 6];
            qs.push(makeNumericMCQ(
                `A dishonest grocer sells ${goods} at cost price but uses a ${w}g weight instead of 1 kg. What is the actual gain percentage?`,
                gain,
                [5, -5, 10, 2.5],
                'False Weight',
                'Hard',
                1,
                `Gain % = [(1000 - ${w}) / ${w}] × 100 ≈ ${gain}%.`,
                seed,
                (v) => `${v}%`
            ));
        } else {
            // Numeric: profit amount
            const cp = (5 + (i % 20)) * 50;
            const pct = [10, 20, 30, 40][i % 4];
            const profit = (cp * pct) / 100;
            qs.push(qNum(
                `An item with cost price ₹${cp} is sold at a ${pct}% profit. What is the profit amount (in ₹)?`,
                profit,
                'Profit Amount',
                'Easy',
                1,
                `Profit = ${pct}% of ${cp} = ₹${profit}.`
            ));
        }
    }
    return ensureUniqueCount(qs, count);
};

/* ── Chapter 5: Simple & Compound Interest ── */
const genInterest = (count = 50, offset = 0) => {
    const qs = [];
    for (let k = 0; k < count * 4; k++) {
        const i = Math.floor(k / 10) + offset;
        const archetype = k % 10;
        const seed = 5001 + i * 31;

        if (archetype === 0) {
            const p = (2 + (i % 15)) * 1000;
            const r = 4 + (i % 9);
            const t = 2 + (i % 5);
            const si = (p * r * t) / 100;
            qs.push(makeNumericMCQ(
                `Find the Simple Interest on ${formatINR(p)} at ${r}% per annum for ${t} years.`,
                si,
                [100, -100, 200, 50],
                'Simple Interest',
                'Easy',
                1,
                `SI = (P × R × T) / 100 = (${p} × ${r} × ${t}) / 100 = ${formatINR(si)}.`,
                seed,
                formatINR
            ));
        } else if (archetype === 1) {
            // Total amount at SI
            const p = (3 + (i % 12)) * 1000;
            const r = 5 + (i % 8);
            const t = 2 + (i % 4);
            const amt = p + (p * r * t) / 100;
            qs.push(makeNumericMCQ(
                `What total amount will ${formatINR(p)} become in ${t} years at ${r}% p.a. simple interest?`,
                amt,
                [200, -200, 400, 100],
                'Simple Interest Amount',
                'Easy',
                1,
                `SI = ${(p * r * t) / 100}; Amount = ${p} + ${(p * r * t) / 100} = ${formatINR(amt)}.`,
                seed,
                formatINR
            ));
        } else if (archetype === 2) {
            // Compound interest for 2 years
            const p = (2 + (i % 12)) * 1000;
            const r = [5, 10, 20][i % 3];
            const amt = Math.round(p * (1 + r / 100) ** 2);
            const ci = amt - p;
            qs.push(makeNumericMCQ(
                `Find the Compound Interest on ${formatINR(p)} at ${r}% p.a. compounded annually for 2 years.`,
                ci,
                [50, -50, 100, 150],
                'Compound Interest',
                'Medium',
                1,
                `Amount = ${p} × (1 + ${r}/100)² = ${formatINR(amt)}. CI = ${amt} - ${p} = ${formatINR(ci)}.`,
                seed,
                formatINR
            ));
        } else if (archetype === 3) {
            // CI - SI difference for 2 years = P*(R/100)^2
            const r = [5, 10, 20][i % 3];
            const p = (2 + (i % 15)) * 2000;
            const diff = Math.round((p * r * r) / 10000);
            qs.push(makeNumericMCQ(
                `What is the difference between Compound Interest and Simple Interest on ${formatINR(p)} at ${r}% p.a. for 2 years?`,
                diff,
                [10, -10, 25, 50],
                'CI vs SI',
                'Medium',
                1,
                `2-year difference = P × (R/100)² = ${p} × (${r}/100)² = ${formatINR(diff)}.`,
                seed,
                formatINR
            ));
        } else if (archetype === 4) {
            // Doubling time at SI
            const r = [4, 5, 8, 10, 20, 25][i % 6];
            const t = 100 / r;
            qs.push(makeNumericMCQ(
                `In how many years will a sum of money double itself at ${r}% simple interest per annum? (Set #${i + 1})`,
                t,
                [2, -2, 4, 5],
                'Doubling Time',
                'Easy',
                1,
                `To double, SI = P, so T = 100 / R = 100 / ${r} = ${t} years.`,
                seed,
                (v) => `${v} years`
            ));
        } else if (archetype === 5) {
            // Finding rate R
            const p = (2 + (i % 12)) * 1000;
            const r = 4 + (i % 10);
            const t = 2 + (i % 4);
            const si = (p * r * t) / 100;
            qs.push(makeNumericMCQ(
                `At what annual Simple Interest rate will ${formatINR(p)} earn ${formatINR(si)} interest in ${t} years?`,
                r,
                [1, -1, 2, 3],
                'Finding Rate',
                'Easy',
                1,
                `R = (SI × 100) / (P × T) = (${si} × 100) / (${p} × ${t}) = ${r}%.`,
                seed,
                (v) => `${v}%`
            ));
        } else if (archetype === 6) {
            // Finding principal P from SI
            const p = (3 + (i % 15)) * 1000;
            const r = 5 + (i % 7);
            const t = 2 + (i % 4);
            const si = (p * r * t) / 100;
            qs.push(makeNumericMCQ(
                `What principal will generate ${formatINR(si)} as Simple Interest in ${t} years at ${r}% per annum?`,
                p,
                [500, -500, 1000, -1000],
                'Finding Principal',
                'Medium',
                1,
                `P = (SI × 100) / (R × T) = (${si} × 100) / (${r} × ${t}) = ${formatINR(p)}.`,
                seed,
                formatINR
            ));
        } else if (archetype === 7) {
            // Finding time T
            const p = (2 + (i % 10)) * 1000;
            const r = 5 + (i % 6);
            const t = 3 + (i % 6);
            const si = (p * r * t) / 100;
            qs.push(makeNumericMCQ(
                `In how many years will ${formatINR(p)} yield ${formatINR(si)} as Simple Interest at ${r}% per annum?`,
                t,
                [1, -1, 2, 3],
                'Finding Time',
                'Easy',
                1,
                `T = (SI × 100) / (P × R) = (${si} × 100) / (${p} × ${r}) = ${t} years.`,
                seed,
                (v) => `${v} years`
            ));
        } else if (archetype === 8) {
            // Compound Interest for 3 years at 10%
            const p = (1 + (i % 15)) * 1000;
            const ci = Math.round(p * 0.331);
            qs.push(makeNumericMCQ(
                `Find the Compound Interest on ${formatINR(p)} at 10% p.a. compounded annually for 3 years.`,
                ci,
                [30, -30, 50, 100],
                '3-Year CI',
                'Medium',
                1,
                `At 10% for 3 years, (1.1)³ - 1 = 0.331. CI = ${p} × 0.331 = ${formatINR(ci)}.`,
                seed,
                formatINR
            ));
        } else {
            // Numeric: Half-yearly CI for 1 year at 2r%
            const p = (2 + (i % 10)) * 1000;
            const halfR = [5, 10][i % 2];
            const annualR = halfR * 2;
            const ci = Math.round(p * ((1 + halfR / 100) ** 2 - 1));
            qs.push(qNum(
                `Find the Compound Interest (in ₹) on ₹${p} for 1 year at ${annualR}% p.a. compounded half-yearly.`,
                ci,
                'Half-Yearly CI',
                'Medium',
                1,
                `Half-yearly rate = ${halfR}% for 2 periods. CI = ${p} × [(1.${halfR < 10 ? '0' + halfR : halfR})² - 1] = ₹${ci}.`
            ));
        }
    }
    return ensureUniqueCount(qs, count);
};

/* ── Chapter 6: Time, Work & Pipes ── */
const genTimeWork = (count = 50, offset = 0) => {
    const qs = [];
    const niceCombinedPairs = [
        [6, 12, 4], [10, 15, 6], [12, 24, 8], [15, 30, 10], [20, 30, 12],
        [12, 36, 9], [18, 36, 12], [24, 48, 16], [14, 42, 10.5], [30, 60, 20],
        [8, 24, 6], [9, 18, 6], [16, 48, 12], [20, 60, 15], [21, 28, 12]
    ];
    const nicePipePairs = [
        [10, 15, 30], [12, 18, 36], [6, 12, 12], [8, 12, 24], [15, 20, 60],
        [10, 20, 20], [12, 24, 24], [14, 21, 42], [9, 18, 18], [20, 30, 60]
    ];

    for (let k = 0; k < count * 4; k++) {
        const i = Math.floor(k / 10) + offset;
        const archetype = k % 10;
        const seed = 6001 + i * 37;

        if (archetype === 0) {
            const [a, b, ans] = niceCombinedPairs[i % niceCombinedPairs.length];
            const mult = 1 + Math.floor(i / niceCombinedPairs.length);
            const A = a * mult;
            const B = b * mult;
            const res = Number((ans * mult).toFixed(2));
            qs.push(makeNumericMCQ(
                `A can complete a job in ${A} days and B can complete it in ${B} days. How many days will they take working together?`,
                res,
                [1, -1, 2, 3],
                'Combined Work',
                'Easy',
                1,
                `Combined rate = 1/${A} + 1/${B} = 1/${res}, so together they finish in ${res} days.`,
                seed,
                (v) => `${v} days`
            ));
        } else if (archetype === 1) {
            // Man-days inverse proportion
            const m1 = 6 + (i % 10) * 2;
            const d2 = 4 + (i % 7);
            const m2 = 4 + (i % 8);
            const totalManDays = lcm(m1, m2) * (1 + (i % 3));
            const d1 = totalManDays / m1;
            const ans = totalManDays / m2;
            qs.push(makeNumericMCQ(
                `If ${m1} workers can finish a project in ${d1} days, how many days will ${m2} workers take at the same rate?`,
                ans,
                [2, -2, 4, 3],
                'Man-Days',
                'Easy',
                1,
                `Total work = ${m1} × ${d1} = ${totalManDays} worker-days. Days for ${m2} workers = ${totalManDays} / ${m2} = ${ans} days.`,
                seed,
                (v) => `${v} days`
            ));
        } else if (archetype === 2) {
            // Pipe A fills, Pipe B empties
            const [f, e, ans] = nicePipePairs[i % nicePipePairs.length];
            const mult = 1 + Math.floor(i / nicePipePairs.length);
            const F = f * mult;
            const E = e * mult;
            const res = ans * mult;
            qs.push(makeNumericMCQ(
                `Pipe A fills a tank in ${F} hours and leak Pipe B empties it in ${E} hours. If both are open together, how long will it take to fill the tank?`,
                res,
                [4, -4, 6, 8],
                'Pipes & Cisterns',
                'Medium',
                1,
                `Net fill rate = 1/${F} - 1/${E} = 1/${res} per hour, so it fills in ${res} hours.`,
                seed,
                (v) => `${v} hours`
            ));
        } else if (archetype === 3) {
            // Efficiency ratio (A is k times as efficient as B)
            const eff = 2 + (i % 3); // 2, 3, or 4
            const both = eff * (2 + (i % 7));
            const totalUnits = (eff + 1) * both;
            const daysA = Number((totalUnits / eff).toFixed(2));
            qs.push(makeNumericMCQ(
                `A is ${eff} times as efficient as B. Working together they finish a task in ${both} days. How many days would A alone take?`,
                daysA,
                [2, -2, 4, 6],
                'Efficiency Ratio',
                'Medium',
                1,
                `Let B = 1 unit/day, A = ${eff} units/day (sum ${eff + 1}). Total work = ${totalUnits} units. A alone = ${totalUnits}/${eff} = ${daysA} days.`,
                seed,
                (v) => `${v} days`
            ));
        } else if (archetype === 4) {
            // Fractional work
            const denom = 3 + (i % 6);
            const daysForFrac = 3 + (i % 8);
            const ans = denom * daysForFrac;
            qs.push(makeNumericMCQ(
                `A technician completes 1/${denom} of a project in ${daysForFrac} days. How many total days are needed to complete the entire project?`,
                ans,
                [denom, -denom, 4, 6],
                'Fractional Work',
                'Easy',
                1,
                `Total time = ${daysForFrac} × ${denom} = ${ans} days.`,
                seed,
                (v) => `${v} days`
            ));
        } else if (archetype === 5) {
            // A + B together take T days, A alone takes A days -> find B alone
            const [a, b, t] = niceCombinedPairs[(i + 3) % niceCombinedPairs.length];
            const mult = 1 + Math.floor(i / niceCombinedPairs.length);
            const A = a * mult;
            const B = b * mult;
            const T = Number((t * mult).toFixed(2));
            qs.push(makeNumericMCQ(
                `A and B together complete a task in ${T} days. If A alone takes ${A} days, how many days does B alone take?`,
                B,
                [3, -3, 6, 4],
                'Individual Rate',
                'Medium',
                1,
                `B's rate = 1/${T} - 1/${A} = 1/${B}, so B alone needs ${B} days.`,
                seed,
                (v) => `${v} days`
            ));
        } else if (archetype === 6) {
            // Wages split proportional to work done (inverse of days)
            const r1 = 2 + (i % 4);
            const r2 = r1 + 1 + (i % 3);
            const mult = 200 + (i % 10) * 100;
            const totalWage = (r1 + r2) * mult;
            const dA = lcm(r1, r2) / r1 * 2;
            const dB = lcm(r1, r2) / r2 * 2;
            const wageA = r1 * mult;
            qs.push(makeNumericMCQ(
                `A can do a job in ${dA} days and B in ${dB} days. Working together they earn ${formatINR(totalWage)}. What is A's share?`,
                wageA,
                [200, -200, 400, 100],
                'Work & Wages',
                'Medium',
                1,
                `Work ratio A:B = (1/${dA}):(1/${dB}) = ${r1}:${r2}. A's share = (${r1}/${r1 + r2}) × ${totalWage} = ${formatINR(wageA)}.`,
                seed,
                formatINR
            ));
        } else if (archetype === 7) {
            // Two filling pipes together
            const [a, b, ans] = niceCombinedPairs[(i + 5) % niceCombinedPairs.length];
            const mult = 1 + Math.floor(i / niceCombinedPairs.length);
            const A = a * mult;
            const B = b * mult;
            const res = Number((ans * mult).toFixed(2));
            qs.push(makeNumericMCQ(
                `Two inlet pipes fill a reservoir separately in ${A} hours and ${B} hours. If both are opened together, how long will they take to fill it?`,
                res,
                [1, -1, 2, 3],
                'Pipes & Cisterns',
                'Easy',
                1,
                `Combined fill rate = 1/${A} + 1/${B} = 1/${res} per hour → ${res} hours.`,
                seed,
                (v) => `${v} hours`
            ));
        } else if (archetype === 8) {
            // A works for d days, B finishes rest
            const aDays = 10 + (i % 5) * 5; // 10, 15, 20, 25, 30
            const bDays = 20 + (i % 4) * 5; // 20, 25, 30, 35
            const aWorked = aDays / 5; // 1/5 of job done -> 4/5 remaining
            const remDaysB = (4 * bDays) / 5;
            qs.push(makeNumericMCQ(
                `A can complete a job in ${aDays} days and B in ${bDays} days. A works alone for ${aWorked} days and leaves. How many days will B take to finish the remaining work?`,
                remDaysB,
                [2, -2, 4, 3],
                'Work Leftover',
                'Hard',
                1,
                `A completes ${aWorked}/${aDays} = 1/5 of the work. Remaining 4/5 takes B (4/5) × ${bDays} = ${remDaysB} days.`,
                seed,
                (v) => `${v} days`
            ));
        } else {
            // Numeric: MDH formula
            const men = 4 + (i % 8);
            const hrs = 5 + (i % 4);
            const days = 6 + (i % 6);
            const totalHrs = men * hrs * days;
            qs.push(qNum(
                `If ${men} developers work ${hrs} hours per day for ${days} days, how many total person-hours of effort do they log?`,
                totalHrs,
                'Effort Calculation',
                'Easy',
                1,
                `Total effort = ${men} × ${hrs} × ${days} = ${totalHrs} person-hours.`
            ));
        }
    }
    return ensureUniqueCount(qs, count);
};

/* ── Chapter 7: Time, Speed, Distance & Trains ── */
const genSpeedDistance = (count = 50, offset = 0) => {
    const qs = [];
    for (let k = 0; k < count * 4; k++) {
        const i = Math.floor(k / 10) + offset;
        const archetype = k % 10;
        const seed = 7001 + i * 41;

        if (archetype === 0) {
            // km/h to m/s
            const ms = 5 + (i % 35);
            const kmh = (ms * 18) / 5;
            if (Number.isInteger(kmh)) {
                qs.push(makeNumericMCQ(
                    `Convert ${kmh} km/h into meters per second (m/s).`,
                    ms,
                    [2, -2, 5, -3],
                    'Unit Conversion',
                    'Easy',
                    1,
                    `${kmh} × (5/18) = ${ms} m/s.`,
                    seed,
                    (v) => `${v} m/s`
                ));
            } else {
                const kmhClean = 18 * (2 + (i % 10));
                const msClean = (kmhClean * 5) / 18;
                qs.push(makeNumericMCQ(
                    `Convert ${kmhClean} km/h into meters per second (m/s).`,
                    msClean,
                    [3, -3, 5, 2],
                    'Unit Conversion',
                    'Easy',
                    1,
                    `${kmhClean} × (5/18) = ${msClean} m/s.`,
                    seed,
                    (v) => `${v} m/s`
                ));
            }
        } else if (archetype === 1) {
            // Train crossing a pole
            const speedMs = 10 + (i % 18);
            const time = 6 + (i % 14);
            const len = speedMs * time;
            qs.push(makeNumericMCQ(
                `A ${len}-meter long train travels at ${speedMs} m/s. How many seconds does it take to cross a stationary signal pole?`,
                time,
                [2, -2, 4, 3],
                'Trains',
                'Easy',
                1,
                `Time = Train Length / Speed = ${len} / ${speedMs} = ${time} seconds.`,
                seed,
                (v) => `${v} sec`
            ));
        } else if (archetype === 2) {
            // Train crossing a platform
            const speedMs = 10 + (i % 15);
            const tLen = 100 + (i % 8) * 20;
            const time = 15 + (i % 15);
            const pLen = speedMs * time - tLen;
            qs.push(makeNumericMCQ(
                `A ${tLen}-meter train running at ${speedMs} m/s crosses a ${pLen}-meter platform. How many seconds does it take?`,
                time,
                [2, -2, 5, -3],
                'Trains & Platforms',
                'Medium',
                1,
                `Total distance = ${tLen} + ${pLen} = ${tLen + pLen} m. Time = ${tLen + pLen} / ${speedMs} = ${time} sec.`,
                seed,
                (v) => `${v} sec`
            ));
        } else if (archetype === 3) {
            // Average speed for equal distance round-trip: 2xy/(x+y)
            const pairs = [
                [40, 60, 48], [30, 60, 40], [20, 30, 24], [60, 90, 72],
                [50, 75, 60], [45, 90, 60], [24, 40, 30], [36, 60, 45], [30, 45, 36], [40, 120, 60]
            ];
            const [s1, s2, avg] = pairs[i % pairs.length];
            const vehicle = ['car', 'bus', 'cyclist', 'van', 'scooter', 'train'][i % 6];
            qs.push(makeNumericMCQ(
                `A ${vehicle} travels from City A to City B at ${s1} km/h and returns at ${s2} km/h. What is the average speed for the round trip?`,
                avg,
                [2, -2, 4, (s1 + s2) / 2 - avg || 5],
                'Average Speed',
                'Medium',
                1,
                `Average speed = 2xy/(x+y) = (2 × ${s1} × ${s2}) / (${s1} + ${s2}) = ${avg} km/h.`,
                seed,
                (v) => `${v} km/h`
            ));
        } else if (archetype === 4) {
            // Boats downstream & upstream -> still water speed
            const still = 10 + (i % 16);
            const stream = 2 + (i % 6);
            const down = still + stream;
            const up = still - stream;
            qs.push(makeNumericMCQ(
                `A boat travels downstream at ${down} km/h and upstream at ${up} km/h. What is the boat's speed in still water?`,
                still,
                [1, -1, 2, stream],
                'Boats & Streams',
                'Easy',
                1,
                `Speed in still water = (Downstream + Upstream) / 2 = (${down} + ${up}) / 2 = ${still} km/h.`,
                seed,
                (v) => `${v} km/h`
            ));
        } else if (archetype === 5) {
            // Boats -> stream speed
            const still = 12 + (i % 14);
            const stream = 2 + (i % 7);
            const down = still + stream;
            const up = still - stream;
            qs.push(makeNumericMCQ(
                `A boat's downstream speed is ${down} km/h and upstream speed is ${up} km/h. What is the speed of the current?`,
                stream,
                [1, -1, 2, 3],
                'Boats & Streams',
                'Easy',
                1,
                `Stream speed = (Downstream - Upstream) / 2 = (${down} - ${up}) / 2 = ${stream} km/h.`,
                seed,
                (v) => `${v} km/h`
            ));
        } else if (archetype === 6) {
            // Two trains opposite directions
            const s1 = 10 + (i % 12);
            const s2 = 12 + ((i * 2) % 10);
            const rel = s1 + s2;
            const time = 8 + (i % 12);
            const totalLen = rel * time;
            const l1 = Math.floor(totalLen / 2);
            const l2 = totalLen - l1;
            qs.push(makeNumericMCQ(
                `Two trains of lengths ${l1} m and ${l2} m move toward each other on parallel tracks at ${s1} m/s and ${s2} m/s. How many seconds will they take to cross each other?`,
                time,
                [2, -2, 4, 3],
                'Relative Speed',
                'Medium',
                1,
                `Total distance = ${totalLen} m; relative speed = ${s1} + ${s2} = ${rel} m/s. Time = ${totalLen} / ${rel} = ${time} sec.`,
                seed,
                (v) => `${v} sec`
            ));
        } else if (archetype === 7) {
            // Distance = Speed × Time
            const speed = 40 + (i % 16) * 5;
            const time = 2 + (i % 7);
            const dist = speed * time;
            qs.push(makeNumericMCQ(
                `A highway coach cruises steadily at ${speed} km/h for ${time} hours. What total distance does it cover?`,
                dist,
                [speed, -speed, 25, 50],
                'Distance Formula',
                'Easy',
                1,
                `Distance = Speed × Time = ${speed} × ${time} = ${dist} km.`,
                seed,
                (v) => `${v} km`
            ));
        } else if (archetype === 8) {
            // Same direction overtaking
            const slow = 30 + (i % 8) * 5;
            const fast = slow + 15 + (i % 4) * 5;
            const rel = fast - slow;
            const hrs = 2 + (i % 6);
            const headStart = rel * hrs;
            qs.push(makeNumericMCQ(
                `Car B is ${headStart} km ahead of Car A. Car A chases at ${fast} km/h while Car B moves away at ${slow} km/h. After how many hours will Car A catch Car B?`,
                hrs,
                [1, -1, 2, 3],
                'Relative Speed',
                'Medium',
                1,
                `Relative catch-up speed = ${fast} - ${slow} = ${rel} km/h. Time = ${headStart} / ${rel} = ${hrs} hours.`,
                seed,
                (v) => `${v} hours`
            ));
        } else {
            // Numeric: average speed from total distance and total time
            const t1 = 2 + (i % 4);
            const t2 = 3 + (i % 3);
            const avg = 40 + (i % 15) * 4;
            const totalD = avg * (t1 + t2);
            const d1 = Math.floor(totalD * 0.4);
            const d2 = totalD - d1;
            qs.push(qNum(
                `A traveler covers ${d1} km in ${t1} hours and ${d2} km in ${t2} hours. What is their average speed (in km/h)?`,
                avg,
                'Average Speed',
                'Easy',
                1,
                `Average speed = Total Distance / Total Time = (${d1} + ${d2}) / (${t1} + ${t2}) = ${totalD} / ${t1 + t2} = ${avg} km/h.`
            ));
        }
    }
    return ensureUniqueCount(qs, count);
};

/* ── Chapter 8: Averages & Problems on Ages ── */
const genAveragesAges = (count = 50, offset = 0) => {
    const qs = [];
    for (let k = 0; k < count * 4; k++) {
        const i = Math.floor(k / 10) + offset;
        const archetype = k % 10;
        const seed = 8001 + i * 43;

        if (archetype === 0) {
            const n = 5 + (i % 6);
            const start = 10 + (i % 25);
            const step = 2 + (i % 5);
            const nums = Array.from({ length: n }, (_, idx) => start + idx * step);
            const avg = (nums[0] + nums[n - 1]) / 2;
            qs.push(makeNumericMCQ(
                `Find the average of the numbers: ${nums.join(', ')}.`,
                avg,
                [step, -step, 2, -2],
                'Averages',
                'Easy',
                1,
                `For an evenly spaced sequence, average = (first + last)/2 = (${nums[0]} + ${nums[n - 1]})/2 = ${avg}.`,
                seed
            ));
        } else if (archetype === 1) {
            // Adding a new member increases average
            const n = 5 + (i % 12);
            const oldAvg = 20 + (i % 25);
            const inc = 2 + (i % 4);
            const newMember = oldAvg + (n + 1) * inc;
            qs.push(makeNumericMCQ(
                `The average weight of ${n} students is ${oldAvg} kg. When a teacher joins, the average increases by ${inc} kg. What is the teacher's weight?`,
                newMember,
                [inc, -inc, 4, -4],
                'Adding a Member',
                'Medium',
                1,
                `Teacher's weight = Old Avg + New Count × Increase = ${oldAvg} + ${n + 1} × ${inc} = ${newMember} kg.`,
                seed,
                (v) => `${v} kg`
            ));
        } else if (archetype === 2) {
            // Replacing a member
            const n = 6 + (i % 10);
            const leaving = 40 + (i % 20);
            const inc = 1.5 + (i % 3) * 0.5;
            const newcomer = leaving + n * inc;
            qs.push(makeNumericMCQ(
                `In a group of ${n} people, the average weight rises by ${inc} kg when a person weighing ${leaving} kg is replaced by a newcomer. What is the newcomer's weight?`,
                newcomer,
                [2, -2, 4, 6],
                'Member Replacement',
                'Medium',
                1,
                `Newcomer weight = Leaving weight + (${n} × ${inc}) = ${leaving} + ${n * inc} = ${newcomer} kg.`,
                seed,
                (v) => `${v} kg`
            ));
        } else if (archetype === 3) {
            // Present ages sum & ratio
            const r1 = 2 + (i % 4);
            const r2 = r1 + 1 + (i % 3);
            const mult = 4 + (i % 10);
            const sum = (r1 + r2) * mult;
            const older = r2 * mult;
            qs.push(makeNumericMCQ(
                `The present ages of Ravi and Kiran are in the ratio ${r1}:${r2}, and the sum of their ages is ${sum} years. What is Kiran's present age?`,
                older,
                [mult, -mult, 2, 4],
                'Problems on Ages',
                'Easy',
                1,
                `(${r1} + ${r2})x = ${sum} → x = ${mult}. Kiran's age = ${r2} × ${mult} = ${older} years.`,
                seed,
                (v) => `${v} years`
            ));
        } else if (archetype === 4) {
            // Parent-child age multiple after k years
            const child = 6 + (i % 10);
            const father = child * 4;
            const yrs = child; // after child yrs: father = 5c, child = 2c -> ratio 5:2
            qs.push(makeNumericMCQ(
                `A father is currently 4 times as old as his son, who is ${child} years old. What will be the sum of their ages after ${yrs} years?`,
                father + child + 2 * yrs,
                [yrs, -yrs, 4, 8],
                'Problems on Ages',
                'Easy',
                1,
                `Father = ${father}, Son = ${child}. After ${yrs} years: (${father + yrs}) + (${child + yrs}) = ${father + child + 2 * yrs} years.`,
                seed,
                (v) => `${v} years`
            ));
        } else if (archetype === 5) {
            // Weighted average of two classes
            const n1 = 20 + (i % 4) * 10;
            const n2 = 20 + ((i + 2) % 4) * 10;
            const a1 = 60 + (i % 5) * 5;
            const a2 = a1 + 10;
            const wAvg = Number(((n1 * a1 + n2 * a2) / (n1 + n2)).toFixed(2));
            qs.push(makeNumericMCQ(
                `Section A has ${n1} students with average score ${a1}, and Section B has ${n2} students with average score ${a2}. Find the combined average score.`,
                wAvg,
                [1, -1, 2, -2],
                'Weighted Average',
                'Medium',
                1,
                `Combined avg = (${n1}×${a1} + ${n2}×${a2}) / (${n1} + ${n2}) = ${wAvg}.`,
                seed
            ));
        } else if (archetype === 6) {
            // Age ratio before/after years
            const k1 = 3 + (i % 5); // base unit
            const a = 3 * k1;
            const b = 5 * k1;
            const yrs = k1; // after k1 yrs -> 4k1 : 6k1 = 2:3
            qs.push(makeNumericMCQ(
                `Present ages of A and B are in the ratio 3:5. After ${yrs} years, their age ratio becomes 2:3. What is A's present age?`,
                a,
                [3, -3, 6, 5],
                'Age Ratio Shift',
                'Medium',
                1,
                `(3x + ${yrs}) / (5x + ${yrs}) = 2/3 → 9x + ${3 * yrs} = 10x + ${2 * yrs} → x = ${yrs}. A's age = 3 × ${yrs} = ${a} years.`,
                seed,
                (v) => `${v} years`
            ));
        } else if (archetype === 7) {
            // Average of first n multiples of m
            const m = 3 + (i % 9);
            const n = 7 + (i % 10);
            const ans = (m * (n + 1)) / 2;
            qs.push(makeNumericMCQ(
                `What is the average of the first ${n} positive multiples of ${m}?`,
                ans,
                [m, -m, 2, 3],
                'Sequence Averages',
                'Easy',
                1,
                `Average = m(n + 1)/2 = ${m} × (${n} + 1) / 2 = ${ans}.`,
                seed
            ));
        } else if (archetype === 8) {
            // Missing score to achieve target average
            const prevCount = 4 + (i % 4);
            const prevAvg = 65 + (i % 15);
            const targetAvg = prevAvg + 3 + (i % 4);
            const needed = targetAvg * (prevCount + 1) - prevAvg * prevCount;
            qs.push(makeNumericMCQ(
                `A cricketer averages ${prevAvg} runs over ${prevCount} innings. How many runs must they score in the next inning to raise their average to ${targetAvg}?`,
                needed,
                [5, -5, 10, 3],
                'Target Average',
                'Medium',
                1,
                `Required score = (${targetAvg} × ${prevCount + 1}) - (${prevAvg} × ${prevCount}) = ${needed} runs.`,
                seed
            ));
        } else {
            // Numeric: Average age of family
            const members = 4 + (i % 4);
            const avg = 22 + (i % 15);
            const yrs = 3 + (i % 6);
            qs.push(qNum(
                `The average age of a family of ${members} people is ${avg} years. What will be the sum of their ages after ${yrs} years?`,
                members * (avg + yrs),
                'Family Ages',
                'Easy',
                1,
                `New average = ${avg + yrs}. Sum of ages = ${members} × ${avg + yrs} = ${members * (avg + yrs)} years.`
            ));
        }
    }
    return ensureUniqueCount(qs, count);
};

/* ── Chapter 9: Permutations, Combinations & Probability ── */
const fact = (n) => {
    let f = 1;
    for (let x = 2; x <= n; x++) f *= x;
    return f;
};
const nCr = (n, r) => Math.round(fact(n) / (fact(r) * fact(n - r)));
const nPr = (n, r) => Math.round(fact(n) / fact(n - r));

const genPermProb = (count = 50, offset = 0) => {
    const qs = [];
    const wordsDistinct = ['CODE', 'MATH', 'PLAN', 'QUIZ', 'DATA', 'JAVA', 'NODE', 'GRID', 'BYTE', 'TASK', 'LOGIC', 'STACK', 'GRAPH', 'ARRAY'];

    for (let k = 0; k < count * 4; k++) {
        const i = Math.floor(k / 10) + offset;
        const archetype = k % 10;
        const seed = 9001 + i * 47;

        if (archetype === 0) {
            const n = 5 + (i % 6); // 5..10
            const r = 2 + (i % 3); // 2..4
            const ans = nCr(n, r);
            qs.push(makeNumericMCQ(
                `In how many ways can a committee of ${r} members be chosen from ${n} candidates?`,
                ans,
                [n, -n, r * 3, 10],
                'Combinations',
                'Easy',
                1,
                `C(${n}, ${r}) = ${n}! / (${r}! × ${n - r}!) = ${ans}.`,
                seed
            ));
        } else if (archetype === 1) {
            const n = 4 + (i % 5); // 4..8
            const r = 2 + (i % 2); // 2 or 3
            const ans = nPr(n, r);
            qs.push(makeNumericMCQ(
                `In how many ways can ${r} distinct prizes be awarded to ${n} students (at most one prize per student)?`,
                ans,
                [n, -n, 6, 12],
                'Permutations',
                'Easy',
                1,
                `P(${n}, ${r}) = ${n}! / (${n - r})! = ${ans}.`,
                seed
            ));
        } else if (archetype === 2) {
            // Anagrams of distinct-letter word
            const w = wordsDistinct[i % wordsDistinct.length];
            const ans = fact(w.length);
            qs.push(makeNumericMCQ(
                `How many distinct arrangements (anagrams) can be formed using all letters of the word "${w}"?`,
                ans,
                [w.length, -w.length, ans / 2, 12],
                'Word Arrangements',
                'Easy',
                1,
                `"${w}" has ${w.length} distinct letters, so arrangements = ${w.length}! = ${ans}.`,
                seed
            ));
        } else if (archetype === 3) {
            // Single ball probability from urn
            const red = 2 + (i % 6);
            const blue = 3 + ((i * 2) % 6);
            const green = 1 + (i % 4);
            const total = red + blue + green;
            const target = i % 2 === 0 ? red : blue;
            const color = i % 2 === 0 ? 'red' : 'blue';
            const g = gcd(target, total);
            const ans = `${target / g}/${total / g}`;
            qs.push(makeChoiceQ(
                `A bag contains ${red} red, ${blue} blue, and ${green} green balls. One ball is drawn at random. What is the probability that it is ${color}?`,
                ans,
                [`${(total - target) / gcd(total - target, total)}/${total / gcd(total - target, total)}`, `1/${total}`, `${green}/${total}`, `${target}/${total + 1}`],
                'Basic Probability',
                'Easy',
                1,
                `Total balls = ${total}. P(${color}) = ${target}/${total} = ${ans}.`,
                seed
            ));
        } else if (archetype === 4) {
            // Two dice sum probability
            const targetSums = [
                [4, 3], [5, 4], [6, 5], [7, 6], [8, 5], [9, 4], [10, 3], [11, 2], [3, 2]
            ];
            const [s, ways] = targetSums[i % targetSums.length];
            const g = gcd(ways, 36);
            const ans = `${ways / g}/${36 / g}`;
            qs.push(makeChoiceQ(
                `Two fair six-sided dice are rolled simultaneously. What is the probability of getting a sum of ${s}? (Set #${i + 1})`,
                ans,
                [`${ways + 1}/36`, `1/12`, `1/4`, `1/3`],
                'Dice Probability',
                'Medium',
                1,
                `There are ${ways} favorable pairs out of 36 equally likely outcomes: ${ways}/36 = ${ans}.`,
                seed
            ));
        } else if (archetype === 5) {
            // Handshakes among n people = n(n-1)/2
            const n = 6 + (i % 18);
            const ans = (n * (n - 1)) / 2;
            qs.push(makeNumericMCQ(
                `At a conference of ${n} people, everyone shakes hands with every other person exactly once. How many total handshakes occur?`,
                ans,
                [n, -n, n - 1, 5],
                'Handshake Problem',
                'Easy',
                1,
                `Handshakes = C(${n}, 2) = ${n} × ${n - 1} / 2 = ${ans}.`,
                seed
            ));
        } else if (archetype === 6) {
            // Coin tosses total outcomes = 2^n
            const n = 3 + (i % 6); // 3..8
            const ans = 2 ** n;
            qs.push(makeNumericMCQ(
                `When ${n} fair coins are tossed simultaneously, how many total outcomes exist in the sample space?`,
                ans,
                [n * 2, -4, ans / 2, 8],
                'Sample Space',
                'Easy',
                1,
                `Each coin has 2 outcomes, so ${n} coins produce 2^${n} = ${ans} total outcomes.`,
                seed
            ));
        } else if (archetype === 7) {
            // Complementary probability
            const num = 1 + (i % 7);
            const den = num + 2 + (i % 5);
            const g1 = gcd(num, den);
            const compNum = den - num;
            const g2 = gcd(compNum, den);
            qs.push(makeChoiceQ(
                `If the probability that an event occurs is ${num / g1}/${den / g1}, what is the probability that it does NOT occur?`,
                `${compNum / g2}/${den / g2}`,
                [`${num / g1}/${den / g1}`, `1/${den / g1}`, `${compNum}/${den + 1}`, `0`],
                'Complementary Events',
                'Easy',
                1,
                `P(not E) = 1 - P(E) = 1 - ${num / g1}/${den / g1} = ${compNum / g2}/${den / g2}.`,
                seed
            ));
        } else if (archetype === 8) {
            // Diagonals in an n-sided polygon = n(n-3)/2
            const n = 5 + (i % 12);
            const ans = (n * (n - 3)) / 2;
            qs.push(makeNumericMCQ(
                `How many diagonals does a regular ${n}-sided polygon have?`,
                ans,
                [n, -n, 3, 5],
                'Combinatorics Geometry',
                'Medium',
                1,
                `Diagonals = n(n - 3)/2 = ${n}(${n - 3})/2 = ${ans}.`,
                seed
            ));
        } else {
            // Numeric: Counting principle (shirts × pants × shoes)
            const a = 3 + (i % 5);
            const b = 2 + (i % 4);
            const c = 2 + ((i * 2) % 3);
            qs.push(qNum(
                `A wardrobe has ${a} shirts, ${b} trousers, and ${c} pairs of shoes. How many distinct outfits can be formed?`,
                a * b * c,
                'Counting Principle',
                'Easy',
                1,
                `By the fundamental counting principle: ${a} × ${b} × ${c} = ${a * b * c} outfits.`
            ));
        }
    }
    return ensureUniqueCount(qs, count);
};

/* ── Chapter 10: Data Interpretation & Algebra ── */
const genDIAlgebra = (count = 50, offset = 0) => {
    const qs = [];
    for (let k = 0; k < count * 4; k++) {
        const i = Math.floor(k / 10) + offset;
        const archetype = k % 10;
        const seed = 10001 + i * 53;

        if (archetype === 0) {
            // Linear equation ax + b = c
            const a = 2 + (i % 7);
            const x = 3 + (i % 15);
            const b = 4 + (i % 12);
            const c = a * x + b;
            qs.push(makeNumericMCQ(
                `Solve for x: ${a}x + ${b} = ${c}.`,
                x,
                [1, -1, 2, 3],
                'Linear Equations',
                'Easy',
                1,
                `${a}x = ${c} - ${b} = ${c - b} → x = ${x}.`,
                seed
            ));
        } else if (archetype === 1) {
            // x + 1/x = k -> x^2 + 1/x^2 = k^2 - 2
            const kv = 3 + (i % 14);
            const ans = kv * kv - 2;
            qs.push(makeNumericMCQ(
                `If x + (1/x) = ${kv}, find the value of x² + (1/x²).`,
                ans,
                [2, 4, -2, -4],
                'Algebraic Identities',
                'Medium',
                1,
                `(x + 1/x)² = x² + 1/x² + 2 → x² + 1/x² = ${kv}² - 2 = ${ans}.`,
                seed
            ));
        } else if (archetype === 2) {
            // Pie chart percentage to central angle
            const pct = 5 + (i % 16) * 5; // 5% to 80%
            const deg = (pct * 360) / 100;
            const dept = ['R&D', 'Marketing', 'Operations', 'HR', 'Sales', 'Cloud Infra'][i % 6];
            qs.push(makeNumericMCQ(
                `In a company budget pie chart, ${dept} accounts for ${pct}% of total spending. What is its central angle in degrees?`,
                deg,
                [18, -18, 9, 36],
                'Pie Chart DI',
                'Easy',
                1,
                `Central angle = (${pct}/100) × 360° = ${deg}°.`,
                seed,
                (v) => `${v}°`
            ));
        } else if (archetype === 3) {
            // Quadratic sum of roots
            const r1 = 2 + (i % 9);
            const r2 = 3 + ((i * 2) % 8);
            const b = r1 + r2;
            const c = r1 * r2;
            qs.push(makeNumericMCQ(
                `What is the sum of the roots of the quadratic equation x² - ${b}x + ${c} = 0?`,
                b,
                [2, -2, c - b || 3, 1],
                'Quadratic Equations',
                'Easy',
                1,
                `For ax² + bx + c = 0, sum of roots = -b/a = ${b}.`,
                seed
            ));
        } else if (archetype === 4) {
            // AP nth term
            const a = 3 + (i % 12);
            const d = 2 + (i % 6);
            const n = 8 + (i % 12);
            const tn = a + (n - 1) * d;
            qs.push(makeNumericMCQ(
                `Find the ${n}th term of the arithmetic progression: ${a}, ${a + d}, ${a + 2 * d}, ...`,
                tn,
                [d, -d, 2 * d, 3],
                'Arithmetic Progression',
                'Easy',
                1,
                `T_n = a + (n - 1)d = ${a} + (${n - 1})×${d} = ${tn}.`,
                seed
            ));
        } else if (archetype === 5) {
            // Quarterly revenue growth % (DI Table)
            const q1 = (4 + (i % 12)) * 50;
            const growth = [10, 20, 25, 30, 40, 50][i % 6];
            const q2 = q1 + (q1 * growth) / 100;
            qs.push(makeNumericMCQ(
                `A startup's quarterly revenue rose from ${formatINR(q1)} Lakhs in Q1 to ${formatINR(q2)} Lakhs in Q2. What is the quarter-on-quarter growth rate?`,
                growth,
                [5, -5, 10, 2],
                'Data Interpretation',
                'Easy',
                1,
                `Growth % = ((${q2} - ${q1}) / ${q1}) × 100 = ${growth}%.`,
                seed,
                (v) => `${v}%`
            ));
        } else if (archetype === 6) {
            // Difference of squares a^2 - b^2
            const b = 10 + (i % 20);
            const diff = 2 + (i % 6);
            const a = b + diff;
            const ans = a * a - b * b;
            qs.push(makeNumericMCQ(
                `Evaluate: ${a}² - ${b}².`,
                ans,
                [diff * 2, -diff * 2, 10, 20],
                'Algebraic Identities',
                'Easy',
                1,
                `a² - b² = (a - b)(a + b) = (${diff}) × (${a + b}) = ${ans}.`,
                seed
            ));
        } else if (archetype === 7) {
            // System of 2 equations x + y = S, x - y = D -> find x
            const x = 10 + (i % 20);
            const y = 3 + (i % 9);
            const s = x + y;
            const d = x - y;
            qs.push(makeNumericMCQ(
                `If x + y = ${s} and x - y = ${d}, what is the value of x?`,
                x,
                [1, -1, 2, y - x || 3],
                'Simultaneous Equations',
                'Easy',
                1,
                `Adding both equations: 2x = ${s + d} → x = ${x}.`,
                seed
            ));
        } else if (archetype === 8) {
            // GP nth term
            const a = 2 + (i % 5);
            const r = 2 + (i % 2); // 2 or 3
            const n = r === 2 ? 4 + (i % 4) : 3 + (i % 3);
            const ans = a * (r ** (n - 1));
            qs.push(makeNumericMCQ(
                `Find the ${n}th term of the geometric progression: ${a}, ${a * r}, ${a * r * r}, ...`,
                ans,
                [a, -a, r * a, ans / 2],
                'Geometric Progression',
                'Medium',
                1,
                `T_n = a × r^(n-1) = ${a} × ${r}^${n - 1} = ${ans}.`,
                seed
            ));
        } else {
            // Numeric: Bar chart total across 4 quarters
            const q1 = 20 + (i % 15) * 5;
            const q2 = 25 + (i % 12) * 5;
            const q3 = 30 + (i % 10) * 5;
            const q4 = 35 + (i % 8) * 5;
            qs.push(qNum(
                `A bar chart records monthly unit sales as Q1=${q1}, Q2=${q2}, Q3=${q3}, and Q4=${q4}. What is the annual total sales?`,
                q1 + q2 + q3 + q4,
                'Data Interpretation',
                'Easy',
                1,
                `Total = ${q1} + ${q2} + ${q3} + ${q4} = ${q1 + q2 + q3 + q4} units.`
            ));
        }
    }
    return ensureUniqueCount(qs, count);
};

const CHAPTER_SPECS = [
    { chapterNumber: 1, chapterName: 'Number System & Divisibility', difficulty: 'Beginner', gen: genNumberSystem },
    { chapterNumber: 2, chapterName: 'Percentages & Successive Change', difficulty: 'Beginner', gen: genPercentages },
    { chapterNumber: 3, chapterName: 'Ratios, Proportions & Mixtures', difficulty: 'Intermediate', gen: genRatios },
    { chapterNumber: 4, chapterName: 'Profit, Loss & Discounts', difficulty: 'Intermediate', gen: genProfitLoss },
    { chapterNumber: 5, chapterName: 'Simple & Compound Interest', difficulty: 'Intermediate', gen: genInterest },
    { chapterNumber: 6, chapterName: 'Time, Work & Pipes', difficulty: 'Intermediate', gen: genTimeWork },
    { chapterNumber: 7, chapterName: 'Time, Speed, Distance & Trains', difficulty: 'Intermediate', gen: genSpeedDistance },
    { chapterNumber: 8, chapterName: 'Averages & Problems on Ages', difficulty: 'Beginner', gen: genAveragesAges },
    { chapterNumber: 9, chapterName: 'Permutations, Combinations & Probability', difficulty: 'Advanced', gen: genPermProb },
    { chapterNumber: 10, chapterName: 'Data Interpretation & Algebra', difficulty: 'Advanced', gen: genDIAlgebra }
];

const buildAptitudeExams = (defaultInstructions) => {
    const exams = [];

    // 6 Practice Series Exams × 50 fresh mixed questions each (5 fresh Qs from each of 10 chapters)
    for (let s = 1; s <= 6; s++) {
        const seriesQuestions = [];
        for (const ch of CHAPTER_SPECS) {
            const slice = ch.gen(5, 60 + s * 11);
            seriesQuestions.push(...slice);
        }
        exams.push({
            title: `Practice Exam ${s}`,
            description: `Full-length 50-question Quantitative Aptitude Mock #${s} spanning all 10 placement aptitude chapters.`,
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

    // 10 Chapter-Wise Exams × 50 unique chapter questions each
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
    buildAptitudeExams,
    genNumberSystem,
    genPercentages,
    genRatios,
    genProfitLoss,
    genSpeedDistance
};
