// Loads a question bank (a folder or a single .json file) and normalizes every
// question into one internal shape. See QUESTION_FORMAT.md for the format.
'use strict';
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { pathToFileURL } = require('url');
const MeadowMath = require('./mathexpr');

const TEXT_EXTS = new Set([
  '.java', '.py', '.js', '.mjs', '.ts', '.c', '.h', '.cpp', '.hpp', '.cc', '.cs', '.go', '.rs', '.kt',
  '.txt', '.md', '.json', '.csv', '.in', '.out', '.xml', '.html', '.css', '.sql', '.sh', '.rb', '.yml', '.yaml', ''
]);

const LANG_BY_EXT = {
  '.java': 'java', '.py': 'python', '.js': 'javascript', '.mjs': 'javascript',
  '.c': 'c', '.h': 'c', '.cpp': 'cpp', '.cc': 'cpp', '.hpp': 'cpp'
};

function readJson(p) {
  const raw = fs.readFileSync(p, 'utf8').replace(/^﻿/, '');
  try {
    return JSON.parse(raw);
  } catch (e) {
    // Forgive single backslashes from LaTeX (e.g. "$\log n$" instead of "$\\log n$").
    try { return JSON.parse(raw.replace(/\\(?!["\\/bfnrtu])/g, '\\\\')); } catch { /* report original error */ }
    throw new Error(`Invalid JSON in ${p}: ${e.message}`);
  }
}

function exists(p) {
  try { fs.accessSync(p); return true; } catch { return false; }
}

function isDir(p) {
  try { return fs.statSync(p).isDirectory(); } catch { return false; }
}

function naturalSort(a, b) {
  return a.localeCompare(b, undefined, { numeric: true, sensitivity: 'base' });
}

// Recursively read text files of a folder into { "rel/path.ext": "content" }.
function readFolderFiles(dir) {
  const out = {};
  if (!isDir(dir)) return out;
  const walk = (d, rel) => {
    for (const name of fs.readdirSync(d).sort(naturalSort)) {
      if (name.startsWith('.') || name === '__pycache__' || name === 'out') continue;
      const full = path.join(d, name);
      const r = rel ? `${rel}/${name}` : name;
      if (isDir(full)) walk(full, r);
      else if (TEXT_EXTS.has(path.extname(name).toLowerCase()) && !name.endsWith('.class')) {
        out[r] = fs.readFileSync(full, 'utf8').replace(/^﻿/, '');
      }
    }
  };
  walk(dir, '');
  return out;
}

function normType(t) {
  const s = String(t || '').toLowerCase();
  if (['mcq', 'multiple-choice', 'multiplechoice', 'choice', 'checkbox', 'radio', 'select'].includes(s)) return 'mcq';
  if (['code', 'coding', 'program', 'programming'].includes(s)) return 'code';
  if (['text', 'input', 'fill', 'fill-in', 'short', 'short-answer', 'numeric', 'number', 'string', 'blank', 'blanks',
    'essay', 'long', 'free', 'free-response', 'math', 'expression', 'formula'].includes(s)) return 'text';
  return null;
}

function inferType(info) {
  if (info.choices || info.options) return 'mcq';
  if (info.files || info.workspace || info.language || info.tests) return 'code';
  return 'text';
}

function asArray(v) {
  if (v === undefined || v === null) return [];
  return Array.isArray(v) ? v : [v];
}

// Select-all scoring. "net" (true): (right picks - wrong picks) / number of right answers, never below 0.
// "each": every choice is one decision (ticked if right, left blank if wrong). "none" (false): all or nothing.
function parsePartialCredit(v) {
  if (v === undefined || v === null || v === '') return undefined;
  const s = String(v).toLowerCase().replace(/[^a-z]/g, '');
  if (v === false || ['false', 'off', 'no', 'none', 'allornothing', 'exact'].includes(s)) return 'none';
  if (['each', 'eachchoice', 'everychoice', 'perchoice', 'edc', 'everydecisioncounts'].includes(s)) return 'each';
  return 'net';
}

function normalizeMcq(info, defaults = {}) {
  const raw = info.choices || info.options || [];
  const answerIdx = new Set(asArray(info.answer ?? info.answers ?? info.correct).map(String));
  const choices = raw.map((c, i) => {
    const obj = typeof c === 'string' ? { text: c } : { ...c };
    if (obj.correct === undefined) {
      const letter = String.fromCharCode(65 + i);
      obj.correct = answerIdx.has(String(i)) || answerIdx.has(letter) || answerIdx.has(letter.toLowerCase()) ||
        (typeof c === 'string' && answerIdx.has(c));
    }
    return { id: `c${i}`, text: String(obj.text ?? obj.label ?? ''), correct: !!obj.correct, feedback: obj.feedback || '' };
  });
  const nCorrect = choices.filter(c => c.correct).length;
  const multiple = info.multiple !== undefined ? !!info.multiple
    : (String(info.type).toLowerCase() === 'checkbox' || nCorrect > 1);
  return {
    choices,
    multiple,
    shuffle: info.shuffle !== undefined ? !!info.shuffle : false,
    partialCredit: parsePartialCredit(info.partialCredit) ?? parsePartialCredit(defaults.partialCredit) ?? 'net',
    gradable: nCorrect > 0
  };
}

function normalizeBlank(b, i) {
  const o = typeof b === 'string' ? { answers: [b] } : { ...b };
  const answers = asArray(o.answers ?? o.answer).map(String);
  let numeric = null;
  // numbers may be written as expressions in the bank too: "8pi/3", "sqrt(2)/2"
  const num = v => { const n = Number(v); return Number.isFinite(n) ? n : MeadowMath.constantValue(v); };
  if (o.numeric !== undefined && o.numeric !== false) {
    if (typeof o.numeric === 'object') numeric = { value: num(o.numeric.value), tolerance: Number(o.numeric.tolerance ?? 1e-9), relative: Number(o.numeric.relative ?? 0) };
    else numeric = { value: num(o.numeric === true ? answers[0] : o.numeric), tolerance: Number(o.tolerance ?? 1e-9), relative: Number(o.relTolerance ?? 0) };
    if (numeric.relative === 0 && numeric.tolerance <= 1e-9 && !Number.isInteger(numeric.value)) numeric.relative = 1e-4; // 8π typed as 25.1327 still counts (0.01%)
  }
  let math = null;
  if (o.math || ['math', 'expression', 'formula'].includes(String(o.type || '').toLowerCase())) {
    const m = typeof o.math === 'object' && o.math ? o.math : {};
    math = {
      vars: asArray(m.vars ?? o.vars).map(String),
      upToConstant: !!(m.upToConstant ?? o.upToConstant),
      tolerance: Number(m.tolerance ?? o.mathTolerance ?? 1e-6)
    };
  }
  return {
    id: o.id || `b${i}`,
    label: o.label ?? '',
    suffix: o.suffix ?? '',
    placeholder: o.placeholder ?? '',
    multiline: !!o.multiline,
    rows: o.rows || 6,
    width: o.width || null,
    answers,
    caseSensitive: !!o.caseSensitive,
    ignoreWhitespace: o.ignoreWhitespace !== undefined ? !!o.ignoreWhitespace : false,
    regex: o.regex || null,
    numeric,
    math,
    weight: Number(o.weight ?? o.points ?? 1),
    display: o.display ?? null,
    gradable: answers.length > 0 || !!o.regex || (!!numeric && Number.isFinite(numeric.value))
  };
}

function normalizeText(info) {
  let blanks;
  if (Array.isArray(info.blanks) && info.blanks.length) blanks = info.blanks.map(normalizeBlank);
  else {
    const single = {
      answers: info.answers ?? info.answer,
      caseSensitive: info.caseSensitive, ignoreWhitespace: info.ignoreWhitespace,
      regex: info.regex, numeric: info.numeric, tolerance: info.tolerance, relTolerance: info.relTolerance,
      math: info.math, vars: info.vars, upToConstant: info.upToConstant, type: info.type,
      label: info.label ?? 'Answer:', placeholder: info.placeholder, suffix: info.suffix,
      multiline: info.multiline ?? ['essay', 'long', 'free', 'free-response'].includes(String(info.type).toLowerCase()),
      rows: info.rows, width: info.width, display: info.display
    };
    blanks = [normalizeBlank(single, 0)];
  }
  return { blanks, gradable: blanks.every(b => b.gradable) };
}

function guessLanguage(files, info) {
  if (info.language) {
    const l = String(info.language).toLowerCase();
    return { python3: 'python', py: 'python', js: 'javascript', node: 'javascript', 'c++': 'cpp' }[l] || l;
  }
  const counts = {};
  for (const f of Object.keys(files)) {
    const l = LANG_BY_EXT[path.extname(f).toLowerCase()];
    if (l) counts[l] = (counts[l] || 0) + 1;
  }
  return Object.keys(counts).sort((a, b) => counts[b] - counts[a])[0] || 'java';
}

function normalizeCode(info, dir) {
  // Workspace (editable files shown to the student)
  let files = {};
  if (info.files && typeof info.files === 'object' && !Array.isArray(info.files)) files = { ...info.files };
  else if (dir) files = readFolderFiles(path.join(dir, info.workspace || 'workspace'));
  if (!Object.keys(files).length && dir) {
    // fall back to "starter" / "implement" folder names
    for (const alt of ['starter', 'implement', 'src']) {
      files = readFolderFiles(path.join(dir, alt));
      if (Object.keys(files).length) break;
    }
  }

  // Hidden test harness files
  let testFiles = {};
  const t = info.tests;
  if (t && typeof t === 'object' && !Array.isArray(t) && t.files) testFiles = { ...t.files };
  else if (dir) testFiles = readFolderFiles(path.join(dir, (t && t.folder) || 'tests'));

  // Optional reference solution
  let solution = {};
  if (info.solution && typeof info.solution === 'object') solution = { ...info.solution };
  else if (dir) solution = readFolderFiles(path.join(dir, 'solution'));

  const language = guessLanguage(files, info);

  // Input/output tests: "tests": [ {name, points, input, expected} ] or "ioTests": [...]
  const ioTests = (Array.isArray(t) ? t : asArray(info.ioTests)).map((x, i) => ({
    name: x.name || `Test ${i + 1}`,
    points: Number(x.points ?? 1),
    input: x.input ?? x.stdin ?? '',
    args: asArray(x.args).map(String),
    expected: x.expected ?? x.output ?? x.stdout ?? '',
    match: x.match || 'trim',
    hidden: !!x.hidden
  }));

  const defaultMain = { java: 'Main', python: 'main.py', javascript: 'main.js', c: 'main', cpp: 'main' }[language];
  let main = info.main || info.run || null;
  if (!main) {
    if (language === 'java' && files['Main.java']) main = 'Main';
    else if (files[defaultMain]) main = defaultMain;
    else if (language === 'java') {
      const withMain = Object.keys(files).find(f => /static\s+void\s+main\s*\(/.test(files[f]));
      if (withMain) main = path.basename(withMain, '.java');
    } else main = defaultMain;
  }

  const testEntry = (t && !Array.isArray(t) && t.entry) || info.testEntry || null;
  const order = asArray(info.fileOrder);
  const names = Object.keys(files).sort((a, b) => {
    const ia = order.indexOf(a), ib = order.indexOf(b);
    if (ia !== -1 || ib !== -1) return (ia === -1 ? 999 : ia) - (ib === -1 ? 999 : ib);
    return 0;
  });

  return {
    language,
    files: names.map(n => ({ name: n, content: files[n] })),
    readOnly: asArray(info.readOnly),
    fileNotes: info.fileNotes || info.fileText || {},
    gradedFiles: info.gradedFiles ? asArray(info.gradedFiles) : null,
    testFiles,
    testEntry,
    ioTests,
    solution,
    main,
    timeout: Number(info.timeout ?? 10),
    totalTestPoints: info.totalTestPoints ? Number(info.totalTestPoints) : null,
    gradable: Object.keys(testFiles).length > 0 || ioTests.length > 0
  };
}

function loadQuestion(entry, root, index, section, defaults = {}) {
  let info, dir = null, id;
  if (typeof entry === 'string') {
    id = entry;
    const candidates = [path.join(root, 'questions', entry), path.join(root, entry)];
    dir = candidates.find(isDir);
    if (!dir) throw new Error(`Question folder not found: "${entry}" (looked in questions/${entry})`);
    const infoPath = ['info.json', 'question.json'].map(f => path.join(dir, f)).find(exists);
    info = infoPath ? readJson(infoPath) : {};
  } else if (entry && typeof entry === 'object') {
    info = entry;
    id = entry.id || `q${index + 1}`;
    if (entry.dir) dir = path.resolve(root, entry.dir);
  } else {
    throw new Error(`Bad question entry at position ${index + 1}`);
  }

  let prompt = info.prompt ?? info.question ?? info.text ?? null;
  if (prompt === null && dir) {
    for (const f of ['question.md', 'prompt.md', 'README.md', 'question.html']) {
      if (exists(path.join(dir, f))) { prompt = fs.readFileSync(path.join(dir, f), 'utf8').replace(/^﻿/, ''); break; }
    }
  }
  if (Array.isArray(prompt)) prompt = prompt.join('\n');

  const type = normType(info.type) || inferType(info);
  const q = {
    id: String(id),
    index,
    section: section || null,
    title: info.title || info.name || String(id),
    topic: info.topic || '',
    tags: asArray(info.tags),
    type,
    prompt: prompt || '',
    baseDir: dir || root,
    points: Number(info.points ?? (type === 'code' ? 10 : 1)),
    maxAttempts: info.maxAttempts ? Number(info.maxAttempts) : null,
    explanation: info.explanation || info.feedback || '',
    hint: info.hint || '',
    reveal: info.reveal || 'button', // 'button' | 'after-submit' | 'after-correct' | 'never'
    modeRaw: info.mode || info.grading || null
  };
  if (!q.explanation && dir && exists(path.join(dir, 'explanation.md'))) q.explanation = fs.readFileSync(path.join(dir, 'explanation.md'), 'utf8');

  if (type === 'mcq') q.mcq = normalizeMcq(info, defaults);
  else if (type === 'text') q.text = normalizeText(info);
  else q.code = normalizeCode(info, dir);

  const gradable = (q.mcq || q.text || q.code).gradable;
  const m = String(q.modeRaw || '').toLowerCase().replace(/[^a-z]/g, '');
  if (['save', 'saveonly', 'manual', 'ungraded'].includes(m)) q.mode = 'save';
  else if (['grade', 'saveandgrade', 'auto', 'graded'].includes(m)) q.mode = gradable ? 'grade' : 'save';
  else q.mode = gradable ? 'grade' : 'save';

  // Reference answer for save-only questions (e.g. essays)
  q.referenceAnswer = info.referenceAnswer || info.sampleAnswer || info.modelAnswer || '';
  if (!q.referenceAnswer && dir && exists(path.join(dir, 'answer.md'))) q.referenceAnswer = fs.readFileSync(path.join(dir, 'answer.md'), 'utf8');
  if (!q.referenceAnswer && q.text && q.text.blanks.length === 1 && q.text.blanks[0].multiline && q.text.blanks[0].answers.length && !q.text.gradable) {
    q.referenceAnswer = q.text.blanks[0].answers[0];
  }
  return q;
}

function bankIdFor(p) {
  return crypto.createHash('sha1').update(path.resolve(p).toLowerCase()).digest('hex').slice(0, 12);
}

function loadBank(p) {
  p = path.resolve(p);
  let root, manifest = {};
  if (isDir(p)) {
    root = p;
    const mf = ['bank.json', 'assessment.json', 'infoAssessment.json'].map(f => path.join(p, f)).find(exists);
    if (mf) manifest = readJson(mf);
  } else {
    root = path.dirname(p);
    manifest = readJson(p);
    if (Array.isArray(manifest)) manifest = { questions: manifest };
  }

  // Build list of { entry, section }
  const entries = [];
  if (Array.isArray(manifest.sections || manifest.zones)) {
    for (const s of (manifest.sections || manifest.zones)) {
      const defaults = { partialCredit: s.partialCredit ?? manifest.partialCredit };
      for (const e of asArray(s.questions)) entries.push({ entry: (e && e.id && !e.type && !e.prompt && Object.keys(e).length <= 2) ? e.id : e, section: s.title || s.name || null, defaults });
    }
  }
  if (Array.isArray(manifest.questions)) {
    for (const e of manifest.questions) entries.push({ entry: e, section: null, defaults: { partialCredit: manifest.partialCredit } });
  }
  if (!entries.length && isDir(path.join(root, 'questions'))) {
    for (const name of fs.readdirSync(path.join(root, 'questions')).sort(naturalSort)) {
      if (isDir(path.join(root, 'questions', name))) entries.push({ entry: name, section: null, defaults: { partialCredit: manifest.partialCredit } });
    }
  }

  const questions = [];
  const errors = [];
  entries.forEach(({ entry, section, defaults }, i) => {
    try {
      questions.push(loadQuestion(entry, root, questions.length, section, defaults));
    } catch (e) {
      errors.push(e.message);
    }
  });
  // ensure unique ids
  const seen = new Map();
  for (const q of questions) {
    const n = seen.get(q.id) || 0;
    seen.set(q.id, n + 1);
    if (n) q.id = `${q.id}-${n + 1}`;
  }

  const notesDirs = asArray(manifest.notes || 'notes').map(d => path.resolve(root, d)).filter(isDir);
  return {
    id: bankIdFor(p),
    path: p,
    root,
    title: manifest.title || path.basename(p, path.extname(p)),
    description: manifest.description || '',
    timeLimitMinutes: manifest.timeLimitMinutes ? Number(manifest.timeLimitMinutes) : null,
    notesDirs,
    questions,
    errors
  };
}

// The data the renderer is allowed to see (no answer keys / hidden tests).
function publicQuestion(q) {
  const base = {
    id: q.id, index: q.index, section: q.section, title: q.title, topic: q.topic, tags: q.tags,
    type: q.type, prompt: q.prompt, baseUrl: pathToFileURL(q.baseDir + path.sep).href,
    points: q.points, maxAttempts: q.maxAttempts, mode: q.mode, hint: q.hint, reveal: q.reveal,
    hasAnswer: !!(q.referenceAnswer || q.explanation || (q.mcq && q.mcq.gradable) || (q.text && q.text.gradable) || (q.code && Object.keys(q.code.solution).length))
  };
  if (q.mcq) base.mcq = { multiple: q.mcq.multiple, partialCredit: q.mcq.partialCredit, shuffle: q.mcq.shuffle, choices: q.mcq.choices.map(c => ({ id: c.id, text: c.text })) };
  if (q.text) base.text = { blanks: q.text.blanks.map(b => ({ id: b.id, label: b.label, suffix: b.suffix, placeholder: b.placeholder, multiline: b.multiline, rows: b.rows, width: b.width, numeric: !!b.numeric, math: b.math ? { vars: b.math.vars } : null })) };
  if (q.code) {
    base.code = {
      language: q.code.language,
      files: q.code.files.map(f => ({ name: f.name, content: f.content, readOnly: q.code.readOnly.includes(f.name), note: q.code.fileNotes[f.name] || '' })),
      main: q.code.main,
      canRun: !!q.code.main,
      testCount: q.code.ioTests.length,
      hasHarness: Object.keys(q.code.testFiles).length > 0,
      gradedFiles: q.code.gradedFiles
    };
  }
  return base;
}

module.exports = { loadBank, publicQuestion, bankIdFor, readFolderFiles, LANG_BY_EXT };
