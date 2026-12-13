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
  if (blank.order) return Array.isArray(value) && value.length === blank.order.length && value.every((v, i) => v === blank.order[i]);
  if (blank.multiple) { // select-all part: the ticked set must match the key exactly
    const got = new Set(Array.isArray(value) ? value : value ? [value] : []);
    const key = new Set(blank.answers);
    return got.size > 0 && got.size === key.size && [...key].every(a => got.has(a));
  }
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
    if (!b.bonus) total += b.weight; // bonus parts can push the question past 100%
    if (ok) got += b.weight;
    return { id: b.id, correct: ok };
  });
  return { score: total ? got / total : 0, blanks };
}

function lcsLength(a, b) {
  const dp = Array(b.length + 1).fill(0);
  for (let i = 1; i <= a.length; i++) {
    let prev = 0;
    for (let j = 1; j <= b.length; j++) {
      const tmp = dp[j];
      dp[j] = a[i - 1] === b[j - 1] ? prev + 1 : Math.max(dp[j], dp[j - 1]);
      prev = tmp;
    }
  }
  return dp[b.length];
}

// Click-and-drag. Ordering: partial credit is the longest run of items already in the right relative order
// (so one misplaced item costs about one item), minus any distractor used. Groups/matching: each item placed
// in its right spot earns a share, each item placed in a wrong spot takes one away (never below 0).
function gradeDrag(q, answer) {
  const d = q.drag;
  const a = answer || {};
  const known = new Set(d.items.map(i => i.id));
  const fb = id => d.items.find(i => i.id === id)?.feedback || '';
  // Items with the same text look identical, so they are interchangeable (e.g. two closing "}" lines).
  const textOf = Object.fromEntries(d.items.map(i => [i.id, i.text.trim()]));
  if (d.mode === 'order') {
    const got = (Array.isArray(a.order) ? a.order : []).filter(id => known.has(id));
    const want = d.order.map(id => textOf[id]);
    const have = got.map(id => textOf[id]);
    const exact = have.length === want.length && have.every((t, k) => t === want[k]);
    // used items beyond what the answer needs (distractors, or one copy too many)
    const need = {};
    for (const t of want) need[t] = (need[t] || 0) + 1;
    let extra = 0;
    for (const t of have) { if (need[t] > 0) need[t]--; else extra++; }
    let score;
    if (exact) score = 1;
    else if (d.partialCredit === 'none') score = 0;
    else if (d.partialCredit === 'each') {
      const n = Math.max(want.length, have.length);
      score = n ? have.filter((t, k) => want[k] === t).length / n : 0;
    } else score = want.length ? Math.max(0, (lcsLength(have, want) - extra) / want.length) : 0;
    return { score, items: got.map((id, k) => ({ id, correct: want[k] === have[k], feedback: fb(id) })) };
  }
  const zoneIds = new Set(d.zones.map(z => z.id));
  const placed = {};
  for (const [id, z] of Object.entries(a.placed || {})) if (known.has(id) && zoneIds.has(z)) placed[id] = z;
  // per text: how many belong in each zone (null = nowhere); placed items use up those slots in turn
  const slots = {};
  for (const i of d.items) {
    const k = `${textOf[i.id]}\u0000${d.key[i.id]}`;
    slots[k] = (slots[k] || 0) + 1;
  }
  const marks = {};
  for (const [id, z] of Object.entries(placed)) {
    const k = `${textOf[id]}\u0000${z}`;
    marks[id] = slots[k] > 0;
    if (marks[id]) slots[k]--;
  }
  const realCount = d.items.filter(i => d.key[i.id] !== null).length;
  const hits = Object.values(marks).filter(Boolean).length;
  const wrong = Object.values(marks).length - hits;
  let leftOk = 0; // items correctly left out
  for (const i of d.items) {
    if (placed[i.id]) continue;
    const k = `${textOf[i.id]}\u0000null`;
    if (slots[k] > 0) { slots[k]--; leftOk++; }
  }
  let score;
  if (d.partialCredit === 'each') score = d.items.length ? (hits + leftOk) / d.items.length : 0;
  else if (d.partialCredit === 'none') score = hits === realCount && wrong === 0 ? 1 : 0;
  else score = realCount ? Math.max(0, (hits - wrong) / realCount) : 0;
  return { score, items: Object.entries(placed).map(([id, z]) => ({ id, zone: z, correct: marks[id], feedback: fb(id) })) };
}

// How to show a number key: as the bank wrote it ("176/15", "8pi"), or as an exact fraction when the decimal is a
// long repeating one (11.733333333333333 -> 176/15), with a rounded decimal next to it.
function fractionOf(v) {
  let h0 = 1, h1 = 0, k0 = 0, k1 = 1, x = v;
  for (let i = 0; i < 30; i++) {
    const a = Math.floor(x);
    [h0, h1] = [a * h0 + h1, h0];
    [k0, k1] = [a * k0 + k1, k0];
    if (k0 > 10000) return null;
    if (Math.abs(v - h0 / k0) <= 1e-9 * Math.max(1, Math.abs(v))) return [h0, k0];
    if (x - a < 1e-12) return null;
    x = 1 / (x - a);
  }
  return null;
}
function numericKey(n) {
  const v = n.value;
  const approx = Number.isInteger(v) ? undefined : String(Number(v.toPrecision(6)));
  if (n.src) return { text: n.src, approx: approx === n.src ? undefined : approx };
  const dec = String(v).split('.')[1] || '';
  if (dec.length > 6) {
    const f = fractionOf(Math.abs(v));
    if (f && f[1] > 1) return { text: `${v < 0 ? '-' : ''}${f[0]}/${f[1]}`, approx };
  }
  return { text: String(v), approx: undefined };
}

// What to show in the "Correct answer" panel.
function correctAnswer(q) {
  const out = { explanation: q.explanation || '', referenceAnswer: q.referenceAnswer || '' };
  if (q.mcq) out.correctChoices = q.mcq.choices.filter(c => c.correct).map(c => c.id);
  if (q.mcq) out.feedback = Object.fromEntries(q.mcq.choices.filter(c => c.feedback).map(c => [c.id, c.feedback]));
  if (q.text) {
    out.blanks = q.text.blanks.map(b => {
      const num = b.display == null && b.answers[0] == null && b.numeric && Number.isFinite(b.numeric.value) ? numericKey(b.numeric) : null;
      return {
        id: b.id, label: b.label, math: !!b.math, numeric: !!num,
        answer: num ? num.text : b.display ?? (b.order ? b.order.join(' → ') : b.multiple ? b.answers.join(' · ') : b.answers[0] ?? (b.numeric ? String(b.numeric.value) : (b.regex ? `pattern: ${b.regex}` : ''))),
        approx: num ? num.approx : undefined
      };
    });
  }
  if (q.drag) {
    const d = q.drag;
    out.drag = d.mode === 'order' ? { order: d.order }
      : { zones: Object.fromEntries(d.zones.map(z => [z.id, d.items.filter(i => d.key[i.id] === z.id).map(i => i.id)])) };
    out.drag.items = Object.fromEntries(d.items.map(i => [i.id, i.text]));
    out.drag.distractors = d.items.filter(i => d.key[i.id] === null).map(i => i.id);
  }
  if (q.code) out.solutionFiles = Object.entries(q.code.solution).map(([name, content]) => ({ name, content }));
  return out;
}

module.exports = { gradeMcq, gradeText, gradeDrag, correctAnswer, checkBlank, parseNumber };
