// Builds an export of a bank's results (Markdown report or JSON), including AI tutor conversations.
'use strict';
const grade = require('./grade');

const LETTERS = 'abcdefghijklmnopqrstuvwxyz';
const pct = s => `${Math.round((s || 0) * 100)}%`;
const r2 = n => Math.round(n * 100) / 100;

function fence(content, lang = '') {
  const f = String(content).includes('```') ? '````' : '```';
  return `${f}${lang}\n${String(content).replace(/\n+$/, '')}\n${f}`;
}

function quoteBlock(s) {
  return String(s).split('\n').map(l => `> ${l}`).join('\n');
}

// locked = test still in progress: no scores, correct answers or explanations.
function collect(bank, progress, mode, locked) {
  const questions = bank.questions.map(q => {
    const qp = progress.questions[q.id] || { submissions: [], best: null, draft: null };
    const subs = (qp.submissions || []).map((s, i) => ({ number: i + 1, ...s }));
    const showScores = !locked;
    const latest = subs[subs.length - 1] || null;
    return {
      id: q.id,
      number: q.index + 1,
      section: q.section,
      title: q.title,
      topic: q.topic,
      type: q.type,
      language: q.code ? q.code.language : undefined,
      points: q.points,
      grading: q.mode === 'grade' ? 'save-and-grade' : 'save-only',
      prompt: q.prompt,
      choices: q.mcq ? q.mcq.choices.map((c, i) => ({ id: c.id, letter: LETTERS[i], text: c.text })) : undefined,
      blanks: q.text ? q.text.blanks.map(b => ({ id: b.id, label: b.label, choices: b.choices || undefined })) : undefined,
      drag: q.drag ? { layout: q.drag.layout, items: Object.fromEntries(q.drag.items.map(i => [i.id, i.text])), zones: Object.fromEntries(q.drag.zones.map(z => [z.id, z.label])) } : undefined,
      score: showScores && qp.best !== null && qp.best !== undefined ? { fraction: qp.best, points: r2(qp.best * q.points), outOf: q.points } : null,
      flagged: qp.flagged ? true : undefined,
      timeSpent: fmtTime(qp.timeMs || 0),
      timeSpentSeconds: Math.round((qp.timeMs || 0) / 1000),
      targetTime: q.paceMs ? fmtTime(q.paceMs) : undefined,
      status: !subs.length ? (qp.draft ? 'draft only' : 'not answered') : subs.some(s => s.graded) ? 'graded' : 'saved',
      unsubmittedDraft: !latest && qp.draft ? qp.draft : undefined,
      submissions: subs.map(s => ({
        number: s.number,
        time: s.time,
        timeOnQuestion: s.timeMs !== undefined ? fmtTime(s.timeMs) : undefined,
        graded: !!s.graded && showScores,
        score: showScores && s.graded ? { fraction: s.score, points: s.earned, outOf: s.max } : null,
        answer: s.answer,
        choiceResults: showScores ? s.choices : undefined,
        blankResults: showScores ? s.blanks : undefined,
        itemResults: showScores ? s.items : undefined,
        codeResult: showScores && s.result ? {
          testPoints: { earned: s.result.earned, max: s.result.max },
          compileError: s.result.compileError || undefined,
          error: s.result.error || undefined,
          tests: (s.result.tests || []).map(t => ({ name: t.name, passed: t.passed, points: t.points, maxPoints: t.maxPoints, message: t.message || undefined, input: t.input ?? undefined, expected: t.expected ?? undefined, output: t.output || undefined })),
          printedOutput: s.result.output || undefined
        } : undefined,
        aiTutor: s.ai ? { model: s.ai.model, time: s.ai.time, messages: s.ai.messages } : undefined
      })),
      correctAnswer: locked ? null : grade.correctAnswer(q)
    };
  });
  const total = bank.questions.reduce((s, q) => s + (q.bonus ? 0 : q.points), 0);
  const earned = locked ? null : r2(bank.questions.reduce((s, q) => s + ((progress.questions[q.id]?.best) || 0) * q.points, 0));
  return {
    app: 'Meadow',
    exportedAt: new Date().toISOString(),
    bank: { title: bank.title, path: bank.path, description: bank.description },
    mode: locked ? 'test (in progress: scores hidden)' : mode,
    totals: { earned, outOf: total, fraction: earned === null ? null : (total ? earned / total : 0) },
    questions
  };
}

function fmtTime(ms) {
  const sec = Math.round((ms || 0) / 1000);
  const h = Math.floor(sec / 3600), m = Math.floor((sec % 3600) / 60), s = sec % 60;
  return h ? `${h}h ${m}m` : m ? `${m}m ${String(s).padStart(2, '0')}s` : `${s}s`;
}

function answerMarkdown(q, s, data) {
  const lines = [];
  const a = s.answer || {};
  if (a.idk) return "_I don't know_ (chose not to answer, scored 0)";
  if (q.type === 'mcq') {
    const sel = new Set(a.selected || []);
    const res = Object.fromEntries((s.choiceResults || []).map(c => [c.id, c]));
    const picked = data.choices.filter(c => sel.has(c.id));
    if (!picked.length) lines.push('_(nothing selected)_');
    for (const c of picked) {
      const r = res[c.id];
      lines.push(`- (${c.letter}) ${c.text}${r ? (r.correct ? ' ✔' : ' ✘') : ''}${r && r.feedback ? ` — _${r.feedback}_` : ''}`);
    }
  } else if (q.type === 'text') {
    const res = Object.fromEntries((s.blankResults || []).map(b => [b.id, b.correct]));
    for (const b of data.blanks) {
      const v = a.values?.[b.id] ?? '';
      const mark = b.id in res ? (res[b.id] ? ' ✔' : ' ✘') : '';
      if (String(v).includes('\n') || String(v).length > 120) lines.push(`${b.label ? `**${b.label}**` : ''}${mark}`, '', quoteBlock(v || '(empty)'));
      else lines.push(`- ${b.label ? `${b.label} ` : ''}\`${v || '(empty)'}\`${mark}`);
    }
  } else if (q.type === 'drag') {
    const res = Object.fromEntries((s.itemResults || []).map(i => [i.id, i.correct]));
    const t = id => `${data.drag.items[id] ?? id}${id in res ? (res[id] ? ' ✔' : ' ✘') : ''}`;
    if (Array.isArray(a.order)) {
      if (!a.order.length) lines.push('_(nothing placed)_');
      a.order.forEach((id, k) => lines.push(`${k + 1}. ${t(id)}`));
    } else {
      const placed = a.placed || {};
      for (const [zid, label] of Object.entries(data.drag.zones)) lines.push(`- **${label}:** ${Object.keys(placed).filter(id => placed[id] === zid).map(t).join(', ') || '_(empty)_'}`);
    }
  } else {
    for (const f of a.files || []) lines.push(`**${f.name}**`, '', fence(f.content, q.language || ''), '');
    const r = s.codeResult;
    if (r) {
      lines.push(`**Test points:** ${r.testPoints.earned}/${r.testPoints.max}`);
      if (r.compileError) lines.push('', '**Compilation failed:**', '', fence(r.compileError));
      if (r.error) lines.push('', `**Grader:** ${r.error}`);
      for (const t of r.tests) lines.push(`- ${t.passed ? '✔' : '✘'} [${t.points}/${t.maxPoints}] ${t.name}${t.message ? ` — ${t.message.split('\n')[0]}` : ''}`);
      if (r.printedOutput) lines.push('', '**Printed output:**', '', fence(r.printedOutput));
    }
  }
  return lines.join('\n');
}

function correctMarkdown(q, ca) {
  const lines = [];
  if (!ca) return '';
  if (ca.correctChoices) {
    for (const c of q.choices.filter(x => ca.correctChoices.includes(x.id))) lines.push(`- (${c.letter}) ${c.text}`);
  }
  if (ca.blanks && ca.blanks.some(b => b.answer)) for (const b of ca.blanks) lines.push(`- ${b.label ? `${b.label} ` : ''}\`${b.answer}\``);
  if (ca.drag) {
    if (ca.drag.order) ca.drag.order.forEach((id, k) => lines.push(`${k + 1}. ${ca.drag.items[id]}`));
    else for (const [zid, ids] of Object.entries(ca.drag.zones)) lines.push(`- **${q.drag.zones[zid]}:** ${ids.map(id => ca.drag.items[id]).join(', ') || '_(nothing)_'}`);
    if (ca.drag.distractors?.length) lines.push(`- _Not used:_ ${ca.drag.distractors.map(id => ca.drag.items[id]).join(', ')}`);
  }
  if (ca.referenceAnswer) lines.push('', '**Reference answer:**', '', ca.referenceAnswer);
  for (const f of ca.solutionFiles || []) lines.push('', `**${f.name}** (solution)`, '', fence(f.content, q.language || ''));
  if (ca.explanation) lines.push('', `**Explanation:** ${ca.explanation}`);
  return lines.join('\n').trim();
}

function toMarkdown(data) {
  const L = [];
  L.push(`# ${data.bank.title} — results`, '');
  L.push(`- **Exported:** ${new Date(data.exportedAt).toLocaleString()}`);
  L.push(`- **Mode:** ${data.mode}`);
  if (data.totals.earned !== null) L.push(`- **Score:** ${data.totals.earned}/${data.totals.outOf} (${pct(data.totals.fraction)})`);
  L.push('');
  L.push('| # | Question | Status | Score | Time |', '|---|---|---|---|---|');
  for (const q of data.questions) L.push(`| Q${q.number} | ${q.title.replace(/\|/g, '\\|')} ${q.flagged ? '🚩 ' : ''}| ${q.status} | ${q.score ? `${q.score.points}/${q.score.outOf}` : '—'} | ${q.timeSpentSeconds ? q.timeSpent : '—'}${q.targetTime ? ` / ${q.targetTime}` : ''} |`);
  L.push('');
  let section;
  for (const q of data.questions) {
    if (q.section && q.section !== section) { section = q.section; L.push(`## ${section}`, ''); }
    L.push(`### Q${q.number}. ${q.title}${q.flagged ? ' 🚩 (flagged for review)' : ''}`, '');
    L.push(`_${[q.topic, q.type === 'code' ? `coding (${q.language})` : q.type, `${q.points} pt${q.points === 1 ? '' : 's'}`, q.grading].filter(Boolean).join(' · ')}_${q.score ? ` — **${q.score.points}/${q.score.outOf} (${pct(q.score.fraction)})**` : ''}`, '');
    L.push(quoteBlock(q.prompt.trim() || '(no prompt)'), '');
    if (q.choices) { for (const c of q.choices) L.push(`- (${c.letter}) ${c.text}`); L.push(''); }
    const subs = q.submissions;
    const latest = subs[subs.length - 1];
    if (!latest) {
      L.push(q.unsubmittedDraft ? '_Not submitted (unsaved draft only)._' : '_Not answered._', '');
    } else {
      L.push(`#### Your answer (submission ${latest.number}, ${latest.graded ? `graded ${pct(latest.score?.fraction)}` : 'saved'})`, '');
      L.push(answerMarkdown(q, latest, q), '');
    }
    const ca = correctMarkdown(q, q.correctAnswer);
    if (ca) L.push('#### Correct answer', '', ca, '');
    const withAi = subs.filter(s => s.aiTutor && s.aiTutor.messages && s.aiTutor.messages.length).reverse();
    for (const s of withAi) {
      L.push(`#### AI tutor — submission ${s.number}${s.score ? ` (${pct(s.score.fraction)})` : ''} · ${s.aiTutor.model}`, '');
      for (const m of s.aiTutor.messages) {
        if (m.role === 'user') L.push(`**You asked:** ${m.content}`, '');
        else L.push(m.content.trim(), '');
      }
    }
    L.push('---', '');
  }
  return L.join('\n');
}

function build(bank, progress, mode, locked, format) {
  const data = collect(bank, progress, mode, locked);
  return format === 'json' ? JSON.stringify(data, null, 2) : toMarkdown(data);
}

module.exports = { build, collect, toMarkdown };
