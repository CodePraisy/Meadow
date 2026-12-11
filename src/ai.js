// AI tutor: explains wrong answers with the OpenAI Responses API.
// The API key is encrypted with Windows DPAPI (Electron safeStorage) and never sent to the renderer.
'use strict';
const { safeStorage } = require('electron');

const DEFAULT_MODEL = 'gpt-5.4-mini';
const SUGGESTED_MODELS = ['gpt-5.4-mini', 'gpt-5.4-nano', 'gpt-5.4', 'gpt-6.2-astra'];
const ENDPOINT = 'https://api.openai.com/v1/responses';
const LETTERS = 'abcdefghijklmnopqrstuvwxyz';

const INSTRUCTIONS = `You are a tutor inside a small panel of a study app. A student just answered a practice question.
Your reply must be SHORT: at most 3 bullet points, each one sentence, and under 70 words in total. No headings, no intro, no closing line.
- **Wrong because:** the exact mistake.
- **Right answer:** the key idea that gives it (show the one key step for math).
- **Tip:** only if it really helps.
If the student's answer was fully correct, confirm why in one or two sentences.
For coding questions, name the specific bug from the failing tests or errors and show at most 3 changed lines.
For written answers with a reference answer, say in one line what is missing and give a rough score out of the points.
Write math as $...$ (inline only, never $$). Follow-up questions: answer in 1-3 sentences, under 60 words.`;

function encryptionAvailable() {
  try { return safeStorage.isEncryptionAvailable(); } catch { return false; }
}

function encryptKey(key) {
  if (!encryptionAvailable()) throw new Error("Windows encryption isn't available, so the key can't be stored safely.");
  return safeStorage.encryptString(key).toString('base64');
}

function decryptKey(enc) {
  if (!enc) return null;
  try { return safeStorage.decryptString(Buffer.from(enc, 'base64')); } catch { return null; }
}

// Never let any part of a key show up in an error message.
function scrub(msg) {
  return String(msg ?? '').replace(/sk-[A-Za-z0-9_*.-]{4,}/g, 'sk-•••••');
}

function clip(s, n) {
  s = String(s ?? '');
  return s.length > n ? `${s.slice(0, n)}\n…[${s.length - n} more characters cut]` : s;
}

function fence(content, lang = '') {
  const f = String(content).includes('```') ? '````' : '```';
  return `${f}${lang}\n${content}\n${f}`;
}

// Build a plain-text description of the question, the student's answer and the grading.
function describe(q, sub) {
  const out = [];
  out.push(`# Question: ${q.title}${q.topic ? ` (topic: ${q.topic})` : ''}`);
  out.push(`Worth ${q.points} point(s). Type: ${q.type === 'code' ? `coding (${q.code.language})` : q.type === 'mcq' ? (q.mcq.multiple ? 'select all that apply' : 'multiple choice') : q.type === 'drag' ? `click-and-drag (${{ list: 'put the items in order', parsons: 'build the answer from blocks, in order; some blocks are distractors', match: 'match each item to its partner', buckets: 'sort the items into groups' }[q.drag.layout]})` : q.text.blanks.every(b => b.choices) ? 'dropdown' : 'type-in'}.`);
  if (q.passage) out.push(`## ${q.passageTitle || 'Passage'} (the student reads this before answering)`, clip(q.passage, 8000));
  out.push('## Prompt', clip(q.prompt, 6000));

  const ans = sub.answer || {};
  if (ans.idk) out.push('## Note', "The student pressed \"I don't know\" instead of answering (scored 0). Explain how to approach the question and walk through the correct answer step by step.");
  if (q.type === 'mcq') {
    const sel = new Set(ans.selected || []);
    out.push('## Choices (✔ = correct answer, ← = student picked)');
    q.mcq.choices.forEach((c, i) => out.push(`(${LETTERS[i]}) ${c.text}${c.correct ? '  ✔' : ''}${sel.has(c.id) ? '  ← picked' : ''}`));
    if (!sel.size) out.push('The student picked nothing.');
  } else if (q.type === 'text') {
    out.push('## Student answer');
    const marks = Object.fromEntries((sub.blanks || []).map(b => [b.id, b.correct]));
    for (const b of q.text.blanks) {
      if (b.choices) out.push(`- dropdown options for ${b.label || 'this blank'}: ${b.choices.map(c => `"${c}"`).join(', ')}`);
      const key = b.numeric ? `${b.numeric.value}${b.numeric.tolerance ? ` (±${b.numeric.tolerance})` : ''}` : b.answers.length ? b.answers.map(a => `"${a}"`).join(' or ') : b.regex ? `pattern /${b.regex}/` : '(no answer key)';
      const v = ans.values?.[b.id] ?? '';
      out.push(`- ${b.label || 'Answer'} student wrote: ${b.multiline ? `\n${clip(v, 4000)}\n` : `"${v}"`}${b.id in marks ? (marks[b.id] ? ' (correct)' : ' (incorrect)') : ''}\n  accepted: ${key}`);
    }
    if (q.referenceAnswer) out.push('## Reference answer', clip(q.referenceAnswer, 4000));
  } else if (q.type === 'drag') {
    const d = q.drag;
    const t = id => d.items.find(i => i.id === id)?.text ?? id;
    const marks = Object.fromEntries((sub.items || []).map(i => [i.id, i.correct]));
    const mark = id => (id in marks ? (marks[id] ? ' (right place)' : ' (wrong place)') : '');
    if (d.mode === 'order') {
      out.push('## Correct order', ...d.order.map((id, k) => `${k + 1}. ${t(id)}`));
      const extra = d.items.filter(i => d.key[i.id] === null);
      if (extra.length) out.push(`Distractors (should not be used): ${extra.map(i => `"${i.text}"`).join(', ')}`);
      out.push('## Student order', ...((ans.order || []).length ? ans.order.map((id, k) => `${k + 1}. ${t(id)}${mark(id)}`) : ['(nothing placed)']));
    } else {
      out.push('## Correct placement');
      for (const z of d.zones) out.push(`- ${z.label}: ${d.items.filter(i => d.key[i.id] === z.id).map(i => `"${i.text}"`).join(', ') || '(nothing)'}`);
      const extra = d.items.filter(i => d.key[i.id] === null);
      if (extra.length) out.push(`- belongs nowhere (leave out): ${extra.map(i => `"${i.text}"`).join(', ')}`);
      out.push('## Student placement');
      const placed = ans.placed || {};
      for (const z of d.zones) out.push(`- ${z.label}: ${Object.keys(placed).filter(id => placed[id] === z.id).map(id => `"${t(id)}"${mark(id)}`).join(', ') || '(nothing)'}`);
      const left = d.items.filter(i => !placed[i.id]);
      if (left.length) out.push(`- left in the pool: ${left.map(i => `"${i.text}"`).join(', ')}`);
    }
  } else {
    const files = ans.files || [];
    const graded = q.code.gradedFiles;
    out.push(`## Student's code${graded ? ` (graded files: ${graded.join(', ')})` : ''}`);
    for (const f of files) {
      if (graded && !graded.includes(f.name)) continue;
      out.push(`### ${f.name}`, fence(clip(f.content, 8000), q.code.language));
    }
    const r = sub.result || {};
    if (r.compileError) out.push('## Compilation failed', fence(clip(r.compileError, 3000)));
    if (r.error) out.push('## Grader message', clip(r.error, 1000));
    if (r.tests && r.tests.length) {
      out.push('## Test results');
      for (const t of r.tests) {
        out.push(`- ${t.passed ? 'PASS' : 'FAIL'} [${t.points}/${t.maxPoints}] ${t.name}${t.message ? `: ${clip(t.message, 600)}` : ''}`);
        if (!t.passed && t.input != null) out.push(`  input: ${clip(t.input, 300)}`);
        if (!t.passed && t.expected != null) out.push(`  expected output: ${clip(t.expected, 400)}`);
        if (!t.passed && t.output) out.push(`  student output: ${clip(t.output, 400)}`);
      }
    }
    const sol = Object.entries(q.code.solution || {});
    if (sol.length) {
      out.push('## Reference solution (do not paste it whole; explain the idea and the needed change)');
      for (const [n, c] of sol) out.push(`### ${n}`, fence(clip(c, 6000), q.code.language));
    }
  }
  if (sub.graded) out.push(`## Score: ${Math.round((sub.score || 0) * 100)}%`);
  else out.push('## This answer was saved, not auto-graded.');
  if (q.explanation) out.push('## Instructor explanation', clip(q.explanation, 3000));
  return out.join('\n');
}

async function callOpenAI({ key, model, input, maxTokens = 3000 }) {
  let res;
  try {
    res = await fetch(ENDPOINT, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${key}` },
      body: JSON.stringify({ model, instructions: INSTRUCTIONS, input, max_output_tokens: maxTokens, store: false }),
      signal: AbortSignal.timeout(120000)
    });
  } catch (e) {
    if (e.name === 'TimeoutError') throw new Error('OpenAI took too long to answer. Try again.');
    throw new Error(`Couldn't reach OpenAI (${scrub(e.message)}). Check your internet connection.`);
  }
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    const msg = scrub(data?.error?.message || res.statusText);
    if (res.status === 401) throw new Error('OpenAI rejected the API key (401). Check it in Settings.');
    if (res.status === 404) throw new Error(`OpenAI doesn't recognise the model "${model}" (404). Pick another model in Settings.`);
    if (res.status === 429) throw new Error(`OpenAI rate limit or quota reached (429): ${msg}`);
    throw new Error(`OpenAI error ${res.status}: ${msg}`);
  }
  const text = (data.output || [])
    .filter(o => o.type === 'message')
    .flatMap(o => o.content || [])
    .filter(c => c.type === 'output_text')
    .map(c => c.text)
    .join('\n')
    .trim() || (typeof data.output_text === 'string' ? data.output_text.trim() : '');
  if (!text) {
    throw new Error(data.status === 'incomplete'
      ? `The answer was cut off (${data.incomplete_details?.reason || 'incomplete'}). Try again or choose another model.`
      : 'OpenAI returned an empty answer. Try again.');
  }
  return text;
}

// First explanation for a submission.
async function explain({ key, model, q, sub }) {
  const ctx = describe(q, sub);
  return callOpenAI({ key, model, input: [{ role: 'user', content: `${ctx}\n\nExplain this to me in under 70 words.` }] });
}

// Follow-up question in the same thread. thread = [{role, content}] starting with the first explanation.
async function followUp({ key, model, q, sub, thread }) {
  const ctx = describe(q, sub);
  const input = [{ role: 'user', content: `${ctx}\n\nExplain this to me in under 70 words.` }, ...thread.map(m => ({ role: m.role, content: m.content }))];
  return callOpenAI({ key, model, input });
}

async function testKey({ key, model }) {
  return callOpenAI({ key, model, input: [{ role: 'user', content: 'Reply with exactly: Meadow is connected.' }], maxTokens: 800 });
}

module.exports = { DEFAULT_MODEL, SUGGESTED_MODELS, encryptionAvailable, encryptKey, decryptKey, describe, explain, followUp, testKey };
