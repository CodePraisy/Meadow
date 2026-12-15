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

const DRAG_TYPES = ['drag', 'draganddrop', 'dragdrop', 'dragndrop', 'clickanddrag', 'clickdrag', 'order', 'ordering', 'reorder',
  'sort', 'sorting', 'rank', 'ranking', 'sequence', 'parsons', 'match', 'matching', 'categorize', 'categorise', 'categories',
  'group', 'grouping', 'groups', 'buckets', 'classify', 'dropzones'];
const DROPDOWN_TYPES = ['dropdown', 'dropdowns', 'pulldown', 'selectmenu', 'menu', 'combo', 'combobox'];

function normType(t) {
  const s = String(t || '').toLowerCase();
  const letters = s.replace(/[^a-z]/g, '');
  if (DRAG_TYPES.includes(letters)) return 'drag';
  if (DROPDOWN_TYPES.includes(letters)) return 'text';
  if (['frq', 'apfrq', 'free-response-question', 'freeresponsequestion', 'parts', 'multipart'].includes(letters) || ['frq', 'ap-frq'].includes(s)) return 'text';
  if (['mcq', 'multiple-choice', 'multiplechoice', 'choice', 'checkbox', 'radio', 'select'].includes(s)) return 'mcq';
  if (['code', 'coding', 'program', 'programming'].includes(s)) return 'code';
  if (['text', 'input', 'fill', 'fill-in', 'short', 'short-answer', 'numeric', 'number', 'string', 'blank', 'blanks',
    'essay', 'long', 'free', 'free-response', 'math', 'expression', 'formula'].includes(s)) return 'text';
  return null;
}

function inferType(info) {
  if (info.pairs || info.matches || info.zones || info.categories || info.buckets || info.order || info.distractors) return 'drag';
  if (info.choices || info.options) return 'mcq';
  if (info.files || info.workspace || info.language || info.tests) return 'code';
  return 'text';
}

// "2", 2, "90s", "1.5 min", "1:30", "1h" -> milliseconds (bare numbers are minutes). null if not a time.
function parseMinutes(v) {
  if (v === undefined || v === null || v === false || v === '') return null;
  if (typeof v === 'number') return Number.isFinite(v) && v > 0 ? Math.round(v * 60000) : null;
  const s = String(v).trim().toLowerCase();
  let m = s.match(/^(\d+):(\d{1,2})$/);
  if (m) return (Number(m[1]) * 60 + Number(m[2])) * 1000 || null;
  let ms = 0;
  let any = false;
  const re = /(\d+(?:\.\d+)?)\s*(h|hr|hrs|hours?|m|min|mins|minutes?|s|sec|secs|seconds?)?/g;
  while ((m = re.exec(s))) {
    if (!m[0].trim()) { re.lastIndex++; continue; }
    const n = Number(m[1]);
    const u = m[2] || 'm';
    ms += n * (u[0] === 'h' ? 3600000 : u[0] === 's' ? 1000 : 60000);
    any = true;
  }
  return any && ms > 0 ? Math.round(ms) : null;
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

// shown order for a drag part: a stable shuffle that never starts already solved
function shuffleOrder(items) {
  const a = items.slice();
  let seed = [...items.join('|')].reduce((x, c) => (x * 31 + c.charCodeAt(0)) >>> 0, 7);
  const rnd = () => (seed = (seed * 1103515245 + 12345) >>> 0) / 4294967296;
  for (let k = 0; k < 4; k++) {
    for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
    if (a.some((x, i) => x !== items[i])) break;
  }
  if (a.every((x, i) => x === items[i])) a.reverse();
  return a;
}

// Questions with 3 or more parts: every part needs a label like **3a.** or **(a)** so students (and the parts map)
// can tell the parts apart. A part without one gets the next letter, (a), (b), (c)…, put in front of its label.
const PART_MARK = /^\s*(?:#{1,4}[^\n]*\n+)?\s*\**\s*(?:\d+\s*[a-z]?|\(?[a-z])\s*[.)]?\s*\*\*|^\s*(?:#{1,4}[^\n]*\n+)?\s*\(?[a-z]\s*[.)]\s/i;
function labelParts(blanks) {
  if (blanks.length < 3) return blanks;
  let n = 0;
  return blanks.map(b => {
    const L = String(b.label || '');
    if (PART_MARK.test(L)) return b;
    const tag = `**(${String.fromCharCode(97 + (n++ % 26))})**`;
    // keep a section heading on top: "### 2 · Title\n\n(a) …"
    const m = L.match(/^(\s*#{1,4}[^\n]*\n+)([\s\S]*)$/);
    return { ...b, label: m ? `${m[1]}${tag} ${m[2]}` : (L.trim() ? `${tag} ${L}` : tag) };
  });
}

function normalizeBlank(b, i) {
  const o = typeof b === 'string' ? { answers: [b] } : { ...b };
  const answers = asArray(o.answers ?? o.answer ?? o.correct).filter(a => typeof a !== 'boolean').map(String);
  // Dropdown: the blank picks one of a fixed list. The answer may be the choice text, its position
  // (0 = first) or letter (A = first), or "correct": true on the choice itself.
  let choices = null;
  const rawChoices = o.choices ?? o.options;
  if (Array.isArray(rawChoices) && rawChoices.length) {
    choices = rawChoices.map(c => (c && typeof c === 'object') ? String(c.text ?? c.label ?? '') : String(c));
    rawChoices.forEach((c, k) => { if (c && typeof c === 'object' && c.correct) answers.push(choices[k]); });
    for (let k = 0; k < answers.length; k++) {
      const a = answers[k];
      if (choices.includes(a)) continue;
      if (/^\d+$/.test(a) && Number(a) < choices.length) answers[k] = choices[Number(a)];
      else if (/^[A-Za-z]$/.test(a) && a.toUpperCase().charCodeAt(0) - 65 < choices.length) answers[k] = choices[a.toUpperCase().charCodeAt(0) - 65];
    }
  }
  let numeric = null;
  // numbers may be written as expressions in the bank too: "8pi/3", "sqrt(2)/2"
  const num = v => { const n = Number(v); return Number.isFinite(n) ? n : MeadowMath.constantValue(v); };
  if (o.numeric !== undefined && o.numeric !== false) {
    if (typeof o.numeric === 'object') numeric = { value: num(o.numeric.value), tolerance: Number(o.numeric.tolerance ?? 1e-9), relative: Number(o.numeric.relative ?? 0) };
    else numeric = { value: num(o.numeric === true ? answers[0] : o.numeric), tolerance: Number(o.tolerance ?? 1e-9), relative: Number(o.relTolerance ?? 0) };
    const src = typeof o.numeric === 'object' ? o.numeric.value : o.numeric === true ? answers[0] : o.numeric;
    if (typeof src === 'string' && src.trim() && !Number.isFinite(Number(src))) numeric.src = src.trim(); // "176/15", "8pi": shown as written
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
    multiline: !choices && !!o.multiline,
    choices,
    list: !!choices && !!(o.list || o.multiple), // choices shown as a list of buttons instead of a dropdown
    multiple: !!choices && !!o.multiple,
    bonus: !!o.bonus, // extra credit: adds to the score but not to the points it's out of          // select-all: tick every correct choice
    order: Array.isArray(o.order) && o.order.length > 1 ? o.order.map(String) : null, // drag into the right order (listed correct)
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
    gradable: (Array.isArray(o.order) && o.order.length > 1) || answers.length > 0 || !!o.regex || (!!numeric && Number.isFinite(numeric.value))
  };
}

function isFrq(info) {
  const t = String(info.type || '').toLowerCase().replace(/[^a-z]/g, '');
  return ['frq', 'apfrq', 'freeresponsequestion', 'parts', 'multipart'].includes(t) || (Array.isArray(info.parts) && info.parts.length > 0);
}
// parts: [{ "prompt", "points", "rubric": ["Earns 1 point for …", { "text", "points" }], "sample": "…" }]
function normalizeFrq(info) {
  const txt = v => Array.isArray(v) ? v.join('\n') : String(v ?? '');
  const parts = asArray(info.parts).map((p, i) => {
    if (typeof p === 'string') p = { prompt: p };
    const letter = String.fromCharCode(97 + i);
    let rubric = asArray(p.rubric ?? p.scoring ?? p.scoringGuidelines ?? p.criteria).map(r => (r && typeof r === 'object')
      ? { text: txt(r.text ?? r.criterion ?? r.point ?? ''), points: Number(r.points ?? 1) || 1 }
      : { text: String(r), points: 1 });
    const pts = Number(p.points ?? (rubric.length ? rubric.reduce((a, r) => a + r.points, 0) : 1)) || 1;
    if (!rubric.length) rubric = [{ text: 'A complete and correct response', points: pts }];
    return { id: String(p.id ?? letter), label: p.label ?? `(${letter})`, prompt: txt(p.prompt ?? p.question ?? p.text ?? ''), points: pts, rubric,
      sample: txt(p.sample ?? p.sampleAnswer ?? p.sampleResponse ?? p.answer ?? ''), rows: Number(p.rows ?? 7) };
  });
  return { parts, total: parts.reduce((a, p) => a + p.points, 0) };
}

function normalizeText(info) {
  let blanks;
  if (Array.isArray(info.blanks) && info.blanks.length) blanks = labelParts(info.blanks.map(normalizeBlank));
  else {
    const single = {
      answers: info.answers ?? info.answer,
      caseSensitive: info.caseSensitive, ignoreWhitespace: info.ignoreWhitespace,
      regex: info.regex, numeric: info.numeric, tolerance: info.tolerance, relTolerance: info.relTolerance,
      math: info.math, vars: info.vars, upToConstant: info.upToConstant, type: info.type,
      label: info.label ?? 'Answer:', placeholder: info.placeholder, suffix: info.suffix,
      multiline: info.multiline ?? ['essay', 'long', 'free', 'free-response'].includes(String(info.type).toLowerCase()),
      rows: info.rows, width: info.width, display: info.display,
      choices: info.choices ?? info.options, correct: info.correct
    };
    blanks = [normalizeBlank(single, 0)];
  }
  return { blanks, gradable: blanks.every(b => b.gradable) };
}

// ---------------------------------------------------------------- click-and-drag
// Three layouts, all graded by where each item ends up:
//   order    "order": [...] (or "items") in the right order; shown shuffled, the student drags them into order.
//   buckets  "zones"/"categories": [{ "label", "items": [...] }] or { "Label": [...] }; drag each item into its group.
//   match    "pairs": [["left", "right"], ...] or [{ "left", "right" }]; drag each right-hand item onto its partner.
// "distractors": extra items that belong nowhere (they should be left in the pool).
function dragText(v) {
  if (v && typeof v === 'object') return String(v.text ?? v.label ?? v.name ?? v.title ?? '');
  return String(v ?? '');
}

function normalizeDrag(info, defaults = {}) {
  const items = [];
  const key = {};
  const add = (v, zone) => {
    const id = `i${items.length}`;
    items.push({ id, text: dragText(v), feedback: (v && typeof v === 'object' && v.feedback) || '' });
    key[id] = zone;
    return id;
  };
  const zones = [];
  const order = [];
  let mode = 'zones';
  let layout = 'buckets';
  const pairs = info.pairs || info.matches;
  let zoneSrc = info.zones || info.categories || info.groups || info.buckets || info.targets;
  if (zoneSrc && !Array.isArray(zoneSrc) && typeof zoneSrc === 'object') zoneSrc = Object.entries(zoneSrc).map(([label, its]) => ({ label, items: its }));
  if (Array.isArray(pairs) && pairs.length) {
    layout = 'match';
    pairs.forEach((p, k) => {
      const left = Array.isArray(p) ? p[0] : (p.left ?? p.term ?? p.prompt ?? p.label ?? p.question);
      const right = Array.isArray(p) ? p[1] : (p.right ?? p.match ?? p.answer ?? p.definition);
      const zid = `z${k}`;
      zones.push({ id: zid, label: dragText(left), capacity: 1 });
      add(right, zid);
    });
  } else if (Array.isArray(zoneSrc) && zoneSrc.length) {
    zoneSrc.forEach((z, k) => {
      const zid = `z${k}`;
      const obj = z && typeof z === 'object' ? z : { label: z };
      const cap = obj.capacity ?? obj.max;
      zones.push({ id: zid, label: dragText(obj.label ?? obj.name ?? obj.title ?? ''), capacity: cap ? Number(cap) : null });
      for (const it of asArray(obj.items ?? obj.answers ?? obj.accepts)) add(it, zid);
    });
    // items may also be listed once with the group they belong to: "items": [{ "text", "zone": "Label" }]
    if (Array.isArray(info.items)) {
      for (const it of info.items) {
        const want = it && typeof it === 'object' ? (it.zone ?? it.category ?? it.group ?? it.bucket) : undefined;
        const z = want === undefined || want === null ? null
          : zones.find(x => x.label === String(want)) || zones[Number(want)] || null;
        add(it, z ? z.id : null);
      }
    }
  } else {
    mode = 'order';
    layout = 'list';
    for (const it of asArray(info.order ?? info.items ?? info.answer ?? info.answers)) order.push(add(it, 'answer'));
  }
  const nDistract = asArray(info.distractors ?? info.extras ?? info.extra).map(d => add(d, null)).length;
  if (mode === 'order' && nDistract) layout = 'parsons';
  const pc = parsePartialCredit(info.partialCredit) ?? parsePartialCredit(defaults.partialCredit) ?? 'net';
  return {
    mode, layout, items, zones, key, order,
    partialCredit: pc,
    poolLabel: info.poolLabel || '',
    gradable: items.some(i => key[i.id] !== null)
  };
}

// Stable shuffle (same order every time a question is opened) that never shows an ordering question already solved.
function seededShuffle(arr, seedText) {
  let h = 2166136261;
  for (const ch of String(seedText)) { h ^= ch.charCodeAt(0); h = Math.imul(h, 16777619); }
  const rnd = () => { h ^= h << 13; h ^= h >>> 17; h ^= h << 5; return ((h >>> 0) % 1000003) / 1000003; };
  const out = arr.slice();
  for (let i = out.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [out[i], out[j]] = [out[j], out[i]]; }
  return out;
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

// "passage": "text" (or lines, or a file name like "passage.md"), "passageFile": "x.md", or a passage.md next to the question.
function loadPassage(info, dir) {
  if (!info || !dir) return null;
  let text = info.passage ?? null, from = dir;
  const file = info.passageFile || (typeof text === 'string' && /^[^\n]{1,200}\.(md|markdown|txt|html)$/i.test(text.trim()) ? text.trim() : null);
  if (file) {
    const f = path.resolve(dir, file);
    if (!exists(f)) throw new Error(`Passage file not found: ${file}`);
    text = fs.readFileSync(f, 'utf8').replace(/^\uFEFF/, ''); from = path.dirname(f);
  } else if (text === null && exists(path.join(dir, 'passage.md')) && info !== null && !info.questions) {
    text = fs.readFileSync(path.join(dir, 'passage.md'), 'utf8').replace(/^\uFEFF/, '');
  }
  if (Array.isArray(text)) text = text.join('\n');
  if (!text || !String(text).trim()) return null;
  return { text: String(text), title: info.passageTitle || null, lineNumbers: info.passageLineNumbers, baseDir: from };
}

// Difficulty: easy, medium, hard or "very hard" (also extreme, 1-4). Anything else = none.
function normDifficulty(v) {
  if (v === undefined || v === null || v === '') return null;
  const s = String(v).toLowerCase().replace(/[^a-z0-9]/g, '');
  if (['none', 'na', 'notset', 'unset', '0', 'n'].includes(s)) return 'none'; // set on purpose: no badge
  if (['easy', '1', 'e'].includes(s)) return 'easy';
  if (['medium', 'med', 'moderate', 'normal', '2', 'm'].includes(s)) return 'medium';
  if (['hard', 'difficult', '3', 'h'].includes(s)) return 'hard';
  if (['veryhard', 'extreme', 'extremelyhard', 'expert', 'insane', '4', 'x', 'vh'].includes(s)) return 'veryhard';
  return null;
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
    bonus: !!(info.bonus || info.extraCredit), // a bonus question adds to the test score but not to the total it's out of
    points: Number(info.points ?? (type === 'code' ? 10 : 1)),
    maxAttempts: info.maxAttempts ? Number(info.maxAttempts) : null,
    explanation: info.explanation || info.feedback || '',
    hint: info.hint || '',
    reveal: info.reveal || 'button', // 'button' | 'after-submit' | 'after-correct' | 'never'
    difficulty: normDifficulty(info.difficulty ?? info.level),
    // "I don't know" offers to show the answer (on by default; the student can untick it)
    idkShowsAnswer: (info.idkShowsAnswer ?? defaults.idkShowsAnswer) !== false,
    modeRaw: info.mode || info.grading || null
  };
  // Pace: how long this question should take. On the question, or a default from the section / bank.
  q.paceMs = parseMinutes(info.minutes ?? info.pace ?? info.paceMinutes ?? info.targetTime ?? info.timeTarget ?? info.expectedTime);
  q.paceSource = q.paceMs ? 'question' : null;
  // Reading passage shown beside the question (SAT style). A section's passage is shared by all its questions.
  const own = loadPassage(info, dir || root);
  const pas = own || defaults.passage || null;
  if (pas) {
    q.passage = pas.text;
    q.passageTitle = (own ? info.passageTitle : null) ?? pas.title ?? null;
    q.passageLineNumbers = isOn((own ? info.passageLineNumbers : undefined) ?? pas.lineNumbers ?? false);
    q.passageBaseDir = pas.baseDir;
  }
  if (!q.paceMs && defaults.minutesPerPoint) { q.paceMs = Math.round(Number(defaults.minutesPerPoint) * q.points * 60000) || null; q.paceSource = q.paceMs ? 'bank' : null; }
  if (!q.paceMs && defaults.minutesPerQuestion) { q.paceMs = parseMinutes(defaults.minutesPerQuestion); q.paceSource = q.paceMs ? 'bank' : null; }
  // Calculator for this question (or its section), when it differs from the bank's. null = use the bank's.
  const calcRaw = info.calculator ?? info.calculatorMode ?? defaults.calculator;
  q.calculator = parseCalculator(calcRaw);
  if (calcRaw !== undefined && calcRaw !== null && !q.calculator) q.calcError = `${q.id}: "calculator" must be "none", "basic" or "advanced" (got ${JSON.stringify(calcRaw)}). Using the bank's calculator.`;
  if (!q.explanation && dir && exists(path.join(dir, 'explanation.md'))) q.explanation = fs.readFileSync(path.join(dir, 'explanation.md'), 'utf8');

  if (type === 'mcq') q.mcq = normalizeMcq(info, defaults);
  else if (type === 'text' && isFrq(info)) {
    // AP-style free response: one prompt, then parts (a), (b), (c), each written out and scored against its guidelines
    q.frq = normalizeFrq(info);
    q.text = { blanks: q.frq.parts.map((pt, i) => normalizeBlank({ id: pt.id, label: `**${pt.label}** ${pt.prompt}`, multiline: true, rows: pt.rows, placeholder: 'Write your response…' }, i)), gradable: false };
    if (info.points === undefined) q.points = q.frq.total;
  }
  else if (type === 'text') {
    q.text = normalizeText(info);
    // parts with their own "points": the question is worth their sum unless it sets "points" itself
    if (info.points === undefined && q.text.blanks.length > 1 && (info.blanks || []).some(b => b && typeof b === 'object' && (b.points !== undefined || b.weight !== undefined)))
      q.points = Math.round(q.text.blanks.reduce((t, b) => t + (b.bonus ? 0 : b.weight), 0) * 100) / 100;
  }
  else if (type === 'drag') q.drag = normalizeDrag(info, defaults);
  else q.code = normalizeCode(info, dir);

  const gradable = (q.mcq || q.text || q.drag || q.code).gradable;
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
  // Shuffling (all off by default): a section's "shuffle": true mixes the questions inside it; the bank's
  // "shuffleQuestions" (or "shuffle": true) mixes every section; "shuffleSections": true mixes the order of the sections.
  const shuffleAll = isOn(manifest.shuffleQuestions ?? manifest.shuffle);
  const sectionShuffle = [];
  if (Array.isArray(manifest.sections || manifest.zones)) {
    (manifest.sections || manifest.zones).forEach((s, si) => {
      const defaults = { idkShowsAnswer: s.idkShowsAnswer ?? manifest.idkShowsAnswer, partialCredit: s.partialCredit ?? manifest.partialCredit, ...paceDefaults(s, manifest), calculator: s.calculator ?? s.calculatorMode, passage: loadPassage(s, root) };
      sectionShuffle[si] = s.shuffle !== undefined ? isOn(s.shuffle) : shuffleAll;
      for (const e of asArray(s.questions)) entries.push({ entry: (e && e.id && !e.type && !e.prompt && Object.keys(e).length <= 2) ? e.id : e, section: s.title || s.name || null, sectionIndex: si, defaults });
    });
  }
  if (Array.isArray(manifest.questions)) {
    const si = sectionShuffle.length;
    sectionShuffle[si] = shuffleAll;
    for (const e of manifest.questions) entries.push({ entry: e, section: null, sectionIndex: si, defaults: { idkShowsAnswer: manifest.idkShowsAnswer, partialCredit: manifest.partialCredit, ...paceDefaults({}, manifest) } });
  }
  if (!entries.length && isDir(path.join(root, 'questions'))) {
    for (const name of fs.readdirSync(path.join(root, 'questions')).sort(naturalSort)) {
      sectionShuffle[0] = shuffleAll;
      if (isDir(path.join(root, 'questions', name))) entries.push({ entry: name, section: null, sectionIndex: 0, defaults: { idkShowsAnswer: manifest.idkShowsAnswer, partialCredit: manifest.partialCredit, ...paceDefaults({}, manifest) } });
    }
  }

  const questions = [];
  const errors = [];
  entries.forEach(({ entry, section, sectionIndex, defaults }, i) => {
    try {
      const q = loadQuestion(entry, root, questions.length, section, defaults);
      q.sectionIndex = sectionIndex ?? 0;
      if (q.calcError) errors.push(q.calcError);
      questions.push(q);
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

  // A time limit with no (or only some) question times: share the rest of the limit out by points. Rounded to 15 s.
  const limitMs = manifest.timeLimitMinutes ? Number(manifest.timeLimitMinutes) * 60000 : 0;
  if (manifest.pace === false) for (const q of questions) { q.paceMs = null; q.paceSource = null; }
  else if (limitMs) {
    const unset = questions.filter(q => !q.paceMs);
    const left = limitMs - questions.reduce((s, q) => s + (q.paceMs || 0), 0);
    const pts = unset.reduce((s, q) => s + Math.max(0, q.points), 0);
    if (unset.length && left > 0) {
      for (const q of unset) { q.paceMs = Math.max(15000, Math.round(left * (pts ? Math.max(0, q.points) / pts : 1 / unset.length) / 15000) * 15000); q.paceSource = 'timeLimit'; }
    }
  }

  const bankCalcRaw = manifest.calculator ?? manifest.calculatorMode;
  const bankCalc = parseCalculator(bankCalcRaw) || 'advanced';
  if (bankCalcRaw !== undefined && bankCalcRaw !== null && !parseCalculator(bankCalcRaw)) errors.push(`bank: "calculator" must be "none", "basic" or "advanced" (got ${JSON.stringify(bankCalcRaw)}). Using "advanced".`);
  const notesDirs = asArray(manifest.notes || 'notes').map(d => path.resolve(root, d)).filter(isDir);
  return {
    id: bankIdFor(p),
    path: p,
    root,
    title: manifest.title || path.basename(p, path.extname(p)),
    description: manifest.description || '',
    difficulty: normDifficulty(manifest.difficulty ?? manifest.level),
    timeLimitMinutes: manifest.timeLimitMinutes ? Number(manifest.timeLimitMinutes) : null,
    notesDirs,
    // Built-in cheat sheets: "all" (default), "none", or a list of names ("Java DSA", "Multivariable")
    cheatSheets: manifest.cheatSheets ?? manifest.cheatsheets ?? 'all',
    // The Quick Reference card: a note name (yours or built-in), "none", or unset = coding questions pick one
    referenceSheet: manifest.referenceSheet ?? manifest.quickReference ?? null,
    referenceInTest: !!(manifest.referenceInTest ?? manifest.cheatSheetInTest ?? false),
    questions,
    shuffle: { sections: sectionShuffle, sectionOrder: isOn(manifest.shuffleSections) },
    // Test clock: false (default) = it keeps running like a real exam, even if you leave or close Meadow.
    // true = it pauses when you leave the test, and the test has a Pause button.
    allowPause: isOn(manifest.allowPause ?? manifest.pauseEnabled ?? manifest.pausable ?? manifest.pause ?? false),
    // Extra time: true = the start card's "Allow extra time" box is ticked by default (students can still change it).
    allowExtend: isOn(manifest.allowExtend ?? manifest.allowExtraTime ?? manifest.extendTime ?? false),
    // Calculator panel: "advanced" (default, scientific), "basic" (four-function) or "none".
    calculator: bankCalc,
    errors
  };
}

// "none" | "basic" | "advanced", or null when the value isn't one of those (or isn't set).
function parseCalculator(v) {
  if (v === undefined || v === null || v === '') return null;
  if (v === false || v === 0) return 'none';
  if (v === true || v === 1) return 'advanced';
  const k = String(v).toLowerCase().replace(/[\s_-]+/g, '');
  if (['none', 'no', 'off', 'false', 'disabled', 'nocalculator', '0'].includes(k)) return 'none';
  if (['basic', 'fourfunction', '4function', 'four', 'simple', 'standard', 'arithmetic'].includes(k)) return 'basic';
  if (['advanced', 'scientific', 'sci', 'full', 'on', 'yes', 'true', '1'].includes(k)) return 'advanced';
  return null;
}

function isOn(v) { return v === true || ['true', 'yes', 'on', '1'].includes(String(v).toLowerCase()); }

// Question order for one attempt: shuffled sections / questions use the attempt as the seed, so the order stays the
// same while you work and changes with each new attempt. Sections stay together.
function orderQuestions(bank, seed) {
  const sh = bank.shuffle || {};
  if (!sh.sectionOrder && !(sh.sections || []).some(Boolean)) return bank.questions;
  const groups = [];
  for (const q of bank.questions) {
    const last = groups[groups.length - 1];
    if (last && last.si === q.sectionIndex) last.qs.push(q); else groups.push({ si: q.sectionIndex, qs: [q] });
  }
  for (const g of groups) if (sh.sections[g.si]) g.qs = seededShuffle(g.qs, `${seed}|s${g.si}`);
  const order = sh.sectionOrder ? seededShuffle(groups, `${seed}|sections`) : groups;
  return order.flatMap(g => g.qs);
}

function paceDefaults(section, manifest) {
  const pick = k => section[k] ?? manifest[k] ?? (manifest.pace && typeof manifest.pace === 'object' ? manifest.pace[k] : undefined);
  let perQ = pick('minutesPerQuestion');
  if (perQ === undefined && manifest.pace !== undefined && typeof manifest.pace !== 'object' && manifest.pace !== false && manifest.pace !== true) perQ = manifest.pace;
  return { minutesPerQuestion: perQ, minutesPerPoint: pick('minutesPerPoint') };
}

// The data the renderer is allowed to see (no answer keys / hidden tests).
function publicQuestion(q) {
  const base = {
    id: q.id, index: q.index, section: q.section, title: q.title, topic: q.topic, tags: q.tags, difficulty: q.difficulty, idkShowsAnswer: q.idkShowsAnswer,
    type: q.type, prompt: q.prompt, baseUrl: pathToFileURL(q.baseDir + path.sep).href,
    passage: q.passage || null, passageTitle: q.passageTitle || null, passageLineNumbers: !!q.passageLineNumbers,
    passageBaseUrl: q.passage ? pathToFileURL((q.passageBaseDir || q.baseDir) + path.sep).href : null,
    points: q.points, bonus: q.bonus, maxAttempts: q.maxAttempts, mode: q.mode, hint: q.hint, reveal: q.reveal, paceMs: q.paceMs || null, paceSource: q.paceSource, calculator: q.calculator || null,
    frq: q.frq ? { total: q.frq.total, parts: q.frq.parts.map(p => ({ id: p.id, label: p.label, points: p.points })) } : null,
    hasAnswer: !!(q.frq ||q.referenceAnswer || q.explanation || (q.mcq && q.mcq.gradable) || (q.text && q.text.gradable) || (q.drag && q.drag.gradable) || (q.code && Object.keys(q.code.solution).length))
  };
  if (q.mcq) base.mcq = { multiple: q.mcq.multiple, partialCredit: q.mcq.partialCredit, shuffle: q.mcq.shuffle, choices: q.mcq.choices.map(c => ({ id: c.id, text: c.text })) };
  if (q.text) base.text = { blanks: q.text.blanks.map(b => ({ id: b.id, label: b.label, suffix: b.suffix, placeholder: b.placeholder, multiline: b.multiline, rows: b.rows, width: b.width, numeric: !!b.numeric, math: b.math ? { vars: b.math.vars } : null, choices: b.choices, list: b.list, multiple: b.multiple, weight: b.weight, bonus: b.bonus, order: b.order ? shuffleOrder(b.order) : null })) };
  if (q.drag) {
    const d = q.drag;
    let shown = seededShuffle(d.items, `${q.id}|${q.title}`);
    if (d.mode === 'order' && d.order.length > 1) {
      // don't hand out the answer: if the real items came out already in order, rotate them
      const real = shown.filter(i => d.key[i.id] === 'answer').map(i => i.id);
      if (real.join() === d.order.join()) shown = [...shown.slice(1), shown[0]];
    }
    base.drag = {
      mode: d.mode, layout: d.layout, partialCredit: d.partialCredit, poolLabel: d.poolLabel,
      items: shown.map(i => ({ id: i.id, text: i.text })),
      zones: d.zones.map(z => ({ id: z.id, label: z.label, capacity: z.capacity })),
      slots: d.order.length
    };
  }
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

module.exports = { parseCalculator, loadBank, publicQuestion, bankIdFor, readFolderFiles, LANG_BY_EXT, normalizeDrag, seededShuffle, parseMinutes, orderQuestions };
