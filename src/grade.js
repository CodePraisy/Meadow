// Grading for multiple-choice and type-in questions, plus "correct answer" views.
'use strict';
const MeadowMath = require('./mathexpr');

function parseNumber(s) {
  s = String(s ?? '').trim().replace(/,/g, '');
  if (!s) return NaN;
  const frac = s.match(/^(-?\d+(?:\.\d+)?)\s*\/\s*(-?\d+(?:\.\d+)?)$/);
  if (frac) return Number(frac[1]) / Number(frac[2]);
  if (/^-?(\d+\.?\d*|\.\d+)(e[-+]?\d+)?%?$/i.test(s)) return s.endsWith('%') ? Number(s.slice(0, -1)) / 100 : Number(s);
  return NaN;
}

function normText(s, blank) {
  // NFC so "é" typed two ways compares equal; any dash-like minus counts as "-"
  let v = String(s ?? '').normalize('NFC').replace(/[−–]/g, '-').replace(/\r\n/g, '\n').trim();
  if (blank.ignoreWhitespace) v = v.replace(/\s+/g, '');
  else v = v.replace(/[ \t]+/g, ' ');
  if (!blank.caseSensitive) v = v.toLowerCase();
  return v;
}

function checkBlank(blank, value) {
  const raw = String(value ?? '');
  if (!raw.trim()) return false;
  if (blank.math) {
    const key = blank.answers.length ? blank.answers : blank.numeric ? [String(blank.numeric.value)] : [];
    if (key.some(a => MeadowMath.compare(a, raw, blank.math).ok)) return true;
  }
  if (blank.numeric && Number.isFinite(blank.numeric.value)) {
    let n = parseNumber(raw);
    if (!Number.isFinite(n)) n = MeadowMath.constantValue(raw); // 8π/3, √2/2, e^2, ...
    if (!Number.isFinite(n)) return false;
    const tol = Math.max(blank.numeric.tolerance || 0, Math.abs(blank.numeric.value) * (blank.numeric.relative || 0));
    if (Math.abs(n - blank.numeric.value) <= tol + 1e-12) return true;
  }
  if (blank.regex) {
    try {
      const re = new RegExp(`^(?:${blank.regex})$`, blank.caseSensitive ? '' : 'i');
      if (re.test(raw.trim())) return true;
    } catch { /* bad regex in bank */ }
  }
  const v = normText(raw, blank);
  return blank.answers.some(a => normText(a, blank) === v);
}

function gradeMcq(q, answer) {
  const sel = new Set((answer && answer.selected) || []);
  const choices = q.mcq.choices;
  const nCorrect = choices.filter(c => c.correct).length;
  let score;
  if (!q.mcq.multiple) {
    const c = choices.find(x => sel.has(x.id));
    score = c && c.correct ? 1 : 0;
  } else {
    const hits = choices.filter(c => c.correct && sel.has(c.id)).length;
    const wrong = choices.filter(c => !c.correct && sel.has(c.id)).length;
    const pc = q.mcq.partialCredit === true ? 'net' : q.mcq.partialCredit === false ? 'none' : q.mcq.partialCredit;
    if (pc === 'each') score = choices.length ? choices.filter(c => c.correct === sel.has(c.id)).length / choices.length : 0;
    else if (pc === 'net') score = nCorrect ? Math.max(0, (hits - wrong) / nCorrect) : 0;
    else score = hits === nCorrect && wrong === 0 ? 1 : 0;
  }
  const feedback = choices.filter(c => sel.has(c.id)).map(c => ({ id: c.id, correct: c.correct, feedback: c.feedback }));
  return { score, choices: feedback };
}

function gradeText(q, answer) {
  const values = (answer && answer.values) || {};
  let total = 0, got = 0;
  const blanks = q.text.blanks.map(b => {
    const ok = checkBlank(b, values[b.id]);
    total += b.weight;
    if (ok) got += b.weight;
    return { id: b.id, correct: ok };
  });
  return { score: total ? got / total : 0, blanks };
}

// What to show in the "Correct answer" panel.
function correctAnswer(q) {
  const out = { explanation: q.explanation || '', referenceAnswer: q.referenceAnswer || '' };
  if (q.mcq) out.correctChoices = q.mcq.choices.filter(c => c.correct).map(c => c.id);
  if (q.mcq) out.feedback = Object.fromEntries(q.mcq.choices.filter(c => c.feedback).map(c => [c.id, c.feedback]));
  if (q.text) {
    out.blanks = q.text.blanks.map(b => ({
      id: b.id, label: b.label, math: !!b.math,
      answer: b.display ?? (b.answers[0] ?? (b.numeric ? String(b.numeric.value) : (b.regex ? `pattern: ${b.regex}` : '')))
    }));
  }
  if (q.code) out.solutionFiles = Object.entries(q.code.solution).map(([name, content]) => ({ name, content }));
  return out;
}

module.exports = { gradeMcq, gradeText, correctAnswer, checkBlank, parseNumber };
