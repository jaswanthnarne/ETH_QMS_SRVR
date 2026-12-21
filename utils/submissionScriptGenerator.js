const PDFDocument = require('pdfkit');

const parseCodingAnswerPayload = (rawAnswer, fallbackLang = 'python') => {
    const first = Array.isArray(rawAnswer) ? rawAnswer[0] : rawAnswer;
    if (!first) return { code: '', language: fallbackLang };
    if (typeof first === 'object') {
        return {
            code: String(first.code || ''),
            language: String(first.language || fallbackLang)
        };
    }
    const str = String(first);
    if (str.trim().startsWith('{')) {
        try {
            const parsed = JSON.parse(str);
            if (parsed && (typeof parsed.code === 'string' || typeof parsed.language === 'string')) {
                return {
                    code: String(parsed.code || ''),
                    language: String(parsed.language || fallbackLang)
                };
            }
        } catch {
            // Treat as raw source code
        }
    }
    return { code: str, language: fallbackLang };
};

const formatDuration = (start, end) => {
    if (!start || !end) return '—';
    const sec = Math.max(0, Math.round((new Date(end) - new Date(start)) / 1000));
    const mins = Math.floor(sec / 60);
    const rem = sec % 60;
    return mins > 0 ? `${mins}m ${rem}s` : `${rem}s`;
};

const buildExamAttemptScript = (attempt, exam, questions = []) => {
    const answerMap = new Map();
    (attempt.answers || []).forEach((a) => {
        if (a?.questionId) answerMap.set(a.questionId.toString(), a);
    });

    let mcqCount = 0;
    let mcqCorrect = 0;
    let mcqScore = 0;
    let mcqMax = 0;

    let codingCount = 0;
    let codingPassedFull = 0;
    let codingScore = 0;
    let codingMax = 0;

    const items = questions.map((q, idx) => {
        const ansObj = answerMap.get(q._id.toString()) || null;
        const maxPoints = Number(q.points || 1);
        const marksObtained = Number(ansObj?.marksObtained || 0);
        const isSkipped = Boolean(ansObj?.isSkipped || !ansObj || !ansObj.answer || (Array.isArray(ansObj.answer) && ansObj.answer.filter((v) => v !== null && v !== undefined && String(v).trim() !== '').length === 0));

        if (q.type === 'coding') {
            codingCount += 1;
            codingMax += maxPoints;
            codingScore += marksObtained;
            if (ansObj?.isCorrect) codingPassedFull += 1;

            const defaultLang = ansObj?.codingEvaluation?.language || q.codingDetails?.defaultLanguage || q.codingDetails?.language || 'python';
            const parsed = parseCodingAnswerPayload(ansObj?.answer, defaultLang);
            const chosenLang = ansObj?.codingEvaluation?.language || parsed.language || defaultLang;
            const refSolutions = q.codingDetails?.solutionCodes || {};
            const referenceSolution = refSolutions[chosenLang] || Object.values(refSolutions).find(Boolean) || '';
            const testCases = Array.isArray(q.codingDetails?.testCases) ? q.codingDetails.testCases : [];
            const publicTestsCount = testCases.filter((tc) => !tc.isHidden).length;
            const privateTestsCount = testCases.filter((tc) => tc.isHidden).length;

            return {
                index: idx + 1,
                questionId: q._id,
                type: 'coding',
                sectionIndex: q.sectionIndex || 0,
                title: q.codingDetails?.title || `Coding Problem ${codingCount}`,
                text: q.text || '',
                constraints: q.codingDetails?.constraints || '',
                example: q.codingDetails?.example || '',
                explanation: q.codingDetails?.explanation || '',
                maxPoints,
                marksObtained,
                isCorrect: Boolean(ansObj?.isCorrect),
                isSkipped: !parsed.code.trim(),
                timeSpent: ansObj?.timeSpent || 0,
                language: chosenLang,
                writtenCode: parsed.code,
                codingEvaluation: ansObj?.codingEvaluation || {
                    language: chosenLang,
                    passedCount: 0,
                    totalCount: testCases.length,
                    status: parsed.code.trim() ? 'Submitted' : 'Not Attempted'
                },
                publicTestsCount,
                privateTestsCount,
                referenceSolution
            };
        }

        // Objective / MCQ / Fill Blank / Numeric / Descriptive
        mcqCount += 1;
        mcqMax += maxPoints;
        mcqScore += marksObtained;
        if (ansObj?.isCorrect) mcqCorrect += 1;

        const choices = Array.isArray(q.options?.choices)
            ? q.options.choices.map((c) => ({
                  id: c.id || '',
                  text: c.text || '',
                  isCorrect: Boolean(c.isCorrect)
              }))
            : [];

        const correctAnswers =
            q.type === 'fill_blank' || q.type === 'fill_blanks' || q.type === 'numeric'
                ? q.correctAnswerText ? [String(q.correctAnswerText)] : []
                : choices.filter((c) => c.isCorrect).map((c) => c.text);

        const selectedAnswers = Array.isArray(ansObj?.answer)
            ? ansObj.answer.filter((v) => v !== null && v !== undefined && String(v).trim() !== '').map(String)
            : ansObj?.answer
            ? [String(ansObj.answer)]
            : [];

        return {
            index: idx + 1,
            questionId: q._id,
            type: q.type || 'mcq',
            sectionIndex: q.sectionIndex || 0,
            title: '',
            text: q.text || '',
            options: choices,
            selectedAnswers,
            correctAnswers,
            maxPoints,
            marksObtained,
            isCorrect: Boolean(ansObj?.isCorrect),
            isSkipped: isSkipped || selectedAnswers.length === 0,
            timeSpent: ansObj?.timeSpent || 0
        };
    });

    const v = attempt.violations || {};
    const totalViolations =
        (v.tabSwitches || 0) +
        (v.fullScreenExits || 0) +
        (v.copyAttempts || 0) +
        (v.devToolsAttempts || 0) +
        (v.windowBlurs || 0) +
        (v.overlaysDetected || 0);

    const maxMarks = exam?.totalMarks || mcqMax + codingMax || 1;
    const examType =
        codingCount > 0 && mcqCount > 0 ? 'MCQ + Coding' : codingCount > 0 ? 'Coding Exam' : 'MCQ Exam';

    return {
        kind: 'exam',
        attemptId: attempt._id,
        examId: exam?._id || attempt.examId,
        examTitle: exam?.title || 'Assessment',
        examType,
        student: {
            name: attempt.studentDetails?.name || 'Student',
            rollNumber: attempt.studentDetails?.rollNumber || '—',
            department: attempt.studentDetails?.department || '—',
            college: attempt.studentDetails?.college || '—',
            email: attempt.studentDetails?.email || '—',
            mobile: attempt.studentDetails?.mobile || '—'
        },
        score: Number((attempt.totalScore || 0).toFixed(2)),
        totalMarks: maxMarks,
        percentage: Number((attempt.percentage || 0).toFixed(1)),
        result: attempt.result || 'pending',
        status: attempt.status || 'completed',
        startedAt: attempt.startedAt,
        completedAt: attempt.completedAt,
        durationText: formatDuration(attempt.startedAt, attempt.completedAt),
        ipAddress: attempt.ipAddress || '—',
        summary: {
            totalQuestions: items.length,
            mcqCount,
            mcqCorrect,
            mcqScore: Number(mcqScore.toFixed(2)),
            mcqMax,
            codingCount,
            codingPassedFull,
            codingScore: Number(codingScore.toFixed(2)),
            codingMax
        },
        violations: {
            total: totalViolations,
            tabSwitches: v.tabSwitches || 0,
            fullScreenExits: v.fullScreenExits || 0,
            copyAttempts: v.copyAttempts || 0,
            devToolsAttempts: v.devToolsAttempts || 0,
            windowBlurs: v.windowBlurs || 0,
            overlaysDetected: v.overlaysDetected || 0
        },
        items
    };
};

const buildPracticeAttemptScript = (attempt, studentDoc = null) => {
    const exam = attempt.practiceExamId || {};
    const category = attempt.categoryId || {};
    const items = (attempt.answers || []).map((a, idx) => {
        const selectedArr = Array.isArray(a.selectedAnswer)
            ? a.selectedAnswer.filter((v) => v !== null && v !== undefined && String(v).trim() !== '').map(String)
            : a.selectedAnswer !== null && a.selectedAnswer !== undefined && String(a.selectedAnswer).trim() !== ''
            ? [String(a.selectedAnswer)]
            : [];
        return {
            index: idx + 1,
            questionId: a.questionId,
            type: a.questionType || 'single_correct',
            sectionIndex: 0,
            title: '',
            text: a.questionText || '',
            options: [],
            selectedAnswers: selectedArr,
            correctAnswers: a.correctAnswerDisplay ? [String(a.correctAnswerDisplay)] : [],
            explanation: a.explanation || '',
            maxPoints: Number(a.maxPoints || 1),
            marksObtained: Number(a.marksObtained || 0),
            isCorrect: Boolean(a.isCorrect),
            isSkipped: Boolean(a.isSkipped || selectedArr.length === 0),
            timeSpent: 0
        };
    });

    const v = attempt.violations || {};
    const sec = Number(attempt.timeTakenSeconds || 0);
    const mins = Math.floor(sec / 60);
    const rem = sec % 60;

    return {
        kind: 'practice',
        attemptId: attempt._id,
        examId: exam._id || attempt.practiceExamId,
        examTitle: `${category.name ? `${category.name} · ` : ''}${exam.title || 'Practice Exam'}`,
        examType: 'Practice Exam (MCQ)',
        student: {
            name: studentDoc?.name || attempt.studentId?.name || 'Student',
            rollNumber: studentDoc?.usn || attempt.studentId?.usn || '—',
            department: studentDoc?.department || attempt.studentId?.department || '—',
            college: studentDoc?.collegeId?.name || '—',
            email: studentDoc?.email || attempt.studentId?.email || '—',
            mobile: studentDoc?.mobile || attempt.studentId?.mobile || '—'
        },
        score: Number((attempt.score || 0).toFixed(2)),
        totalMarks: Number(attempt.totalMarks || items.length || 1),
        percentage: Number((attempt.percentage || 0).toFixed(1)),
        result: attempt.passed ? 'pass' : 'fail',
        status: 'completed',
        startedAt: attempt.createdAt,
        completedAt: attempt.completedAt || attempt.createdAt,
        durationText: mins > 0 ? `${mins}m ${rem}s` : `${rem}s`,
        ipAddress: '—',
        summary: {
            totalQuestions: items.length,
            mcqCount: items.length,
            mcqCorrect: attempt.correctCount || 0,
            mcqScore: Number((attempt.score || 0).toFixed(2)),
            mcqMax: Number(attempt.totalMarks || items.length || 0),
            codingCount: 0,
            codingPassedFull: 0,
            codingScore: 0,
            codingMax: 0
        },
        violations: {
            total: v.totalViolations || 0,
            tabSwitches: v.tabSwitches || 0,
            fullScreenExits: v.fullscreenExits || 0,
            copyAttempts: v.copyPasteAttempts || 0,
            devToolsAttempts: v.devToolsAttempts || 0,
            windowBlurs: 0,
            overlaysDetected: v.extensionOverlays || 0
        },
        items
    };
};

const generateSubmissionPdfBuffer = (script) => {
    return new Promise((resolve, reject) => {
        try {
            const doc = new PDFDocument({
                size: 'A4',
                margin: 44,
                bufferPages: true,
                info: {
                    Title: `${script.examTitle} - ${script.student.rollNumber}`,
                    Author: 'Ethnotech Academy LMS'
                }
            });

            const chunks = [];
            doc.on('data', (c) => chunks.push(c));
            doc.on('end', () => resolve(Buffer.concat(chunks)));
            doc.on('error', reject);

            const pageWidth = doc.page.width - doc.page.margins.left - doc.page.margins.right;
            const left = doc.page.margins.left;

            const ensureSpace = (needed = 90) => {
                if (doc.y + needed > doc.page.height - doc.page.margins.bottom - 18) {
                    doc.addPage();
                }
            };

            // ── Header Banner ──
            doc.rect(left, doc.y, pageWidth, 64).fill('#0B192C');
            doc.fillColor('#FFFFFF')
                .font('Helvetica-Bold')
                .fontSize(15)
                .text('ETHNOTECH ACADEMY — EXAM SUBMISSION SCRIPT', left + 16, doc.y + 14, { width: pageWidth - 32 });
            doc.fillColor('#93C5FD')
                .font('Helvetica')
                .fontSize(9.5)
                .text(`${script.examTitle}  |  ${script.examType}  |  Official Admin Archive`, left + 16, doc.y + 4, {
                    width: pageWidth - 32
                });

            doc.moveDown(2.2);

            // ── Student & Score Summary Box ──
            const metaTop = doc.y;
            doc.roundedRect(left, metaTop, pageWidth, 92, 6).fillAndStroke('#F8FAFC', '#CBD5E1');

            doc.fillColor('#0F172A').font('Helvetica-Bold').fontSize(10);
            doc.text(`Student: ${script.student.name}`, left + 14, metaTop + 12, { width: pageWidth * 0.56 });
            doc.font('Helvetica').fontSize(9).fillColor('#334155');
            doc.text(`USN / Roll No: ${script.student.rollNumber}`, left + 14, metaTop + 28);
            doc.text(`College / Dept: ${script.student.college}  •  ${script.student.department}`, left + 14, metaTop + 42, {
                width: pageWidth * 0.58
            });
            doc.text(
                `Submitted: ${script.completedAt ? new Date(script.completedAt).toLocaleString('en-IN') : '—'}  |  Duration: ${script.durationText}`,
                left + 14,
                metaTop + 56,
                { width: pageWidth * 0.58 }
            );
            doc.text(
                `Proctor Flags: ${script.violations.total} (Tab: ${script.violations.tabSwitches}, Fullscreen: ${script.violations.fullScreenExits}, Copy: ${script.violations.copyAttempts})`,
                left + 14,
                metaTop + 70,
                { width: pageWidth * 0.62 }
            );

            // Score Right Block
            const scoreX = left + pageWidth * 0.66;
            const passed = String(script.result).toLowerCase() === 'pass';
            doc.fillColor(passed ? '#047857' : '#B91C1C')
                .font('Helvetica-Bold')
                .fontSize(18)
                .text(`${script.score} / ${script.totalMarks}`, scoreX, metaTop + 16, {
                    width: pageWidth * 0.31,
                    align: 'right'
                });
            doc.fillColor('#0F172A')
                .font('Helvetica-Bold')
                .fontSize(10)
                .text(`${script.percentage}%  (${String(script.result).toUpperCase()})`, scoreX, metaTop + 40, {
                    width: pageWidth * 0.31,
                    align: 'right'
                });
            doc.fillColor('#475569')
                .font('Helvetica')
                .fontSize(8.5)
                .text(
                    `MCQ: ${script.summary.mcqCount}  |  Coding: ${script.summary.codingCount}`,
                    scoreX,
                    metaTop + 58,
                    { width: pageWidth * 0.31, align: 'right' }
                );

            doc.y = metaTop + 108;

            // ── Question-by-Question Responses ──
            script.items.forEach((item) => {
                ensureSpace(120);

                // Question Header Bar
                const barY = doc.y;
                const badgeBg = item.isCorrect ? '#ECFDF5' : item.isSkipped ? '#F1F5F9' : '#FEF2F2';
                const badgeFg = item.isCorrect ? '#047857' : item.isSkipped ? '#475569' : '#B91C1C';
                const statusTxt = item.type === 'coding'
                    ? `${item.codingEvaluation?.status || 'Submitted'} (${item.codingEvaluation?.passedCount ?? 0}/${item.codingEvaluation?.totalCount ?? 0})`
                    : item.isCorrect
                    ? 'CORRECT'
                    : item.isSkipped
                    ? 'SKIPPED'
                    : 'WRONG';

                doc.rect(left, barY, pageWidth, 22).fill(badgeBg);
                doc.fillColor('#0F172A')
                    .font('Helvetica-Bold')
                    .fontSize(9.5)
                    .text(
                        `Q${item.index}. [${item.type === 'coding' ? `CODING · ${String(item.language || '').toUpperCase()}` : String(item.type || 'MCQ').toUpperCase()}]${item.title ? ` ${item.title}` : ''}`,
                        left + 8,
                        barY + 6,
                        { width: pageWidth * 0.68, ellipsis: true }
                    );
                doc.fillColor(badgeFg)
                    .font('Helvetica-Bold')
                    .fontSize(8.5)
                    .text(`${statusTxt}  •  ${item.marksObtained}/${item.maxPoints} pts`, left + pageWidth * 0.68, barY + 6, {
                        width: pageWidth * 0.30,
                        align: 'right'
                    });

                doc.y = barY + 28;

                // Question Text
                doc.fillColor('#1E293B')
                    .font('Helvetica')
                    .fontSize(9.5)
                    .text(item.text || '—', left + 4, doc.y, { width: pageWidth - 8, lineGap: 2 });
                doc.moveDown(0.4);

                if (item.type === 'coding') {
                    // Student's Written Source Code
                    doc.fillColor('#004AAD')
                        .font('Helvetica-Bold')
                        .fontSize(8.5)
                        .text(`Student Submitted Code (${String(item.language || 'code').toUpperCase()}):`, left + 4, doc.y);
                    doc.moveDown(0.25);

                    const codeText = (item.writtenCode || '').trim() || '// No code submitted by student';
                    const lines = codeText.split('\n');
                    // Render line-by-line in clean chunks so multi-page code never breaks layout
                    doc.font('Courier').fontSize(8.2).fillColor('#0F172A');
                    lines.forEach((line, lineIdx) => {
                        ensureSpace(16);
                        const num = String(lineIdx + 1).padStart(3, ' ');
                        const lineY = doc.y;
                        doc.rect(left + 4, lineY - 1, pageWidth - 8, 12.5).fill('#F8FAFC');
                        doc.fillColor('#94A3B8').text(num, left + 8, lineY, { width: 24, lineBreak: false });
                        doc.fillColor('#0F172A').text(line.slice(0, 105), left + 34, lineY, {
                            width: pageWidth - 42,
                            lineBreak: false
                        });
                        doc.y = lineY + 12;
                    });
                    doc.moveDown(0.6);
                } else {
                    // MCQ / Objective details
                    if (Array.isArray(item.options) && item.options.length > 0) {
                        item.options.forEach((opt, oIdx) => {
                            ensureSpace(18);
                            const letter = String.fromCharCode(65 + oIdx);
                            const isSelected = item.selectedAnswers.some(
                                (s) => s.trim().toLowerCase() === String(opt.text).trim().toLowerCase()
                            );
                            const tags = [];
                            if (isSelected) tags.push('STUDENT SELECTED');
                            if (opt.isCorrect) tags.push('CORRECT');
                            const tagStr = tags.length ? `  [${tags.join(' · ')}]` : '';

                            doc.font(isSelected || opt.isCorrect ? 'Helvetica-Bold' : 'Helvetica')
                                .fontSize(8.8)
                                .fillColor(opt.isCorrect ? '#047857' : isSelected ? '#B91C1C' : '#475569')
                                .text(`   ${letter}) ${opt.text}${tagStr}`, left + 6, doc.y, {
                                    width: pageWidth - 12
                                });
                        });
                        doc.moveDown(0.3);
                    }

                    doc.font('Helvetica-Bold').fontSize(8.8).fillColor('#0F172A');
                    doc.text(
                        `Student Answer: ${item.selectedAnswers.length ? item.selectedAnswers.join(', ') : '(Skipped / No Answer)'}`,
                        left + 6,
                        doc.y,
                        { width: pageWidth - 12 }
                    );
                    doc.font('Helvetica').fontSize(8.8).fillColor('#047857');
                    doc.text(
                        `Correct Answer: ${item.correctAnswers.length ? item.correctAnswers.join(', ') : '—'}`,
                        left + 6,
                        doc.y,
                        { width: pageWidth - 12 }
                    );
                    doc.moveDown(0.6);
                }

                doc.moveTo(left, doc.y).lineTo(left + pageWidth, doc.y).strokeColor('#E2E8F0').lineWidth(0.7).stroke();
                doc.moveDown(0.6);
            });

            // Page Numbers
            const range = doc.bufferedPageRange();
            for (let i = range.start; i < range.start + range.count; i++) {
                doc.switchToPage(i);
                doc.fillColor('#94A3B8')
                    .font('Helvetica')
                    .fontSize(8)
                    .text(
                        `Ethnotech Academy LMS · ${script.student.rollNumber} · Page ${i + 1} of ${range.count}`,
                        left,
                        doc.page.height - 30,
                        { width: pageWidth, align: 'center' }
                    );
            }

            doc.end();
        } catch (err) {
            reject(err);
        }
    });
};

module.exports = {
    parseCodingAnswerPayload,
    buildExamAttemptScript,
    buildPracticeAttemptScript,
    generateSubmissionPdfBuffer
};
