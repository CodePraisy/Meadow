'use strict';
const { app, BrowserWindow, ipcMain, dialog, shell, Menu, nativeTheme } = require('electron');
const path = require('path');
const fs = require('fs');
const { pathToFileURL } = require('url');

const bankLib = require('./src/bank');
const runner = require('./src/runner');
const grade = require('./src/grade');
const store = require('./src/store');
const ai = require('./src/ai');
const exporter = require('./src/export');

const SAMPLE_BANK = path.join(__dirname, 'samples', 'Sample Bank');
const FORMAT_GUIDE = path.join(__dirname, 'QUESTION_FORMAT.md');
const HOWTO_GUIDE = path.join(__dirname, 'HOW TO MAKE QUESTIONS.md');
const banks = new Map(); // bankId -> loaded bank
let win = null;

// ---------- helpers ----------

function mulberry32(a) {
  return function () {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function getBank(bankId) {
  const b = banks.get(bankId);
  if (!b) throw new Error('That question bank is not loaded. Re-open it.');
  return b;
}

function getQuestion(bankId, qid) {
  const q = getBank(bankId).questions.find(x => x.id === qid);
  if (!q) throw new Error(`Question "${qid}" not found.`);
  return q;
}

// ---------- modes ----------
// practice: scores (optional), hints, answers, notes and the AI tutor.
// test: no help at all; answers are only saved, then graded together when the test is finished.
// Each mode keeps numbered attempts (like PrairieLearn assessment instances). Every attempt has its own
// progress file; old attempts are kept for review. A test attempt can have a time limit, which is
// enforced here (not in the window): when it runs out the attempt is graded automatically.
function modePrefs(bankId) { return (store.settings().modes || {})[bankId] || {}; }
function modeName(bankId) { return modePrefs(bankId).mode === 'test' ? 'test' : 'practice'; }

function attemptsIndex(bankId) {
  const key = `${bankId}-attempts`;
  let idx = store.load(key, null);
  if (!idx) {
    // First run with attempts: turn the old single practice/test progress into attempt 1.
    const legacy = modePrefs(bankId);
    const tp = store.progress(`${bankId}-test`);
    const hasTest = Object.values(tp.questions).some(x => x.submissions?.length || x.draft);
    idx = {
      practice: { current: 1, list: [{ n: 1, key: bankId, startedAt: null }] },
      test: hasTest || legacy.testStartedAt
        ? { current: 1, list: [{ n: 1, key: `${bankId}-test`, startedAt: legacy.testStartedAt || new Date().toISOString(), finished: !!legacy.testFinished, finishedAt: legacy.testFinishedAt || null, timeLimitMin: null, deadline: null }] }
        : { current: 0, list: [] }
    };
    store.save(key, idx, true);
  }
  return idx;
}
function saveAttempts(bankId, idx) { store.save(`${bankId}-attempts`, idx, true); }
function currentAttempt(bankId, mode = modeName(bankId)) {
  const m = attemptsIndex(bankId)[mode];
  return m.list.find(a => a.n === m.current) || null;
}
function openTestAttempt(bankId) {
  const list = attemptsIndex(bankId).test.list;
  const last = list[list.length - 1];
  if (!last || last.finished) return null;
  if (last.usedMs === undefined) {
    // attempts made before the clock could pause: carry over the time already used
    const limMs = last.timeLimitMin ? last.timeLimitMin * 60000 : null;
    last.usedMs = limMs && last.deadline ? Math.max(0, limMs - Math.max(0, Date.parse(last.deadline) - Date.now())) : Math.max(0, Date.now() - Date.parse(last.startedAt));
    last.runningSince = null;
  }
  return last;
}

// ---------- test clock ----------
// The clock only runs while you are in the test (its overview or questions). Leaving it (practice mode,
// home, another bank, closing Meadow) pauses it. usedMs is the time used so far; runningSince is set while it runs.
function clockOf(att) {
  const used = (att.usedMs || 0) + (att.runningSince ? Math.max(0, Date.now() - Date.parse(att.runningSince)) : 0);
  // extra time added with Extend counts on top of the limit chosen at the start
  const limitMs = att.timeLimitMin ? (att.timeLimitMin + (att.extraMin || 0)) * 60000 : null;
  return { usedMs: used, limitMs, remainingMs: limitMs === null ? null : Math.max(0, limitMs - used), running: !!att.runningSince };
}
function clockView(att) {
  const c = clockOf(att);
  // usedMs here excludes the current run, so the window can add (now - runningSince) itself
  return { running: c.running, runningSince: att.runningSince || null, usedMs: att.usedMs || 0, limitMs: c.limitMs, remainingMs: c.remainingMs };
}
function canPause(att) { return !!att && att.allowPause !== false; }
function pauseTest(bankId, manual) {
  const att = openTestAttempt(bankId);
  if (!att || !att.runningSince || !canPause(att)) return;
  if (manual) att.userPaused = true;
  att.usedMs = clockOf(att).usedMs;
  att.runningSince = null;
  att.lastSeen = null;
  saveAttempts(bankId, attemptsIndex(bankId));
  clearTimeout(expiryTimers.get(bankId));
}
function resumeTest(bankId, manual) {
  const att = openTestAttempt(bankId);
  if (!att || att.runningSince) return;
  if (att.userPaused && !manual) return; // paused with the Pause button: only Resume starts it again
  att.userPaused = false;
  att.runningSince = new Date().toISOString();
  att.lastSeen = att.runningSince;
  saveAttempts(bankId, attemptsIndex(bankId));
  scheduleExpiry(bankId);
}
// After a crash the clock may still say "running": count it only up to the last heartbeat.
function recoverClock(bankId) {
  const att = openTestAttempt(bankId);
  if (att && !canPause(att)) { scheduleExpiry(bankId); return; } // the clock kept running while Meadow was closed
  if (!att || !att.runningSince) return;
  const end = Math.max(Date.parse(att.runningSince), Date.parse(att.lastSeen || att.runningSince));
  att.usedMs = (att.usedMs || 0) + Math.max(0, end - Date.parse(att.runningSince));
  att.runningSince = null;
  att.lastSeen = null;
  saveAttempts(bankId, attemptsIndex(bankId));
}
function pauseAllTests() { for (const id of banks.keys()) { try { pauseTest(id); } catch { /* bank gone */ } } }
setInterval(() => {
  for (const id of banks.keys()) {
    const att = openTestAttempt(id);
    if (att && att.runningSince) { att.lastSeen = new Date().toISOString(); store.save(`${id}-attempts`, attemptsIndex(id)); }
  }
}, 10000).unref?.();

function modeInfo(bankId) {
  const m = modePrefs(bankId);
  const mode = modeName(bankId);
  const att = currentAttempt(bankId, mode);
  const open = openTestAttempt(bankId);
  return {
    mode,
    showScores: m.showScores !== false,
    autoExplain: m.autoExplain !== false,
    attempt: att ? { n: att.n, startedAt: att.startedAt, finished: !!att.finished, finishedAt: att.finishedAt || null, finishedBy: att.finishedBy || null, timeLimitMin: att.timeLimitMin || null, extraMin: att.extraMin || 0, extendUnlocked: !!att.extendUnlocked, usedMs: att.finished ? att.usedMs ?? null : null } : null,
    attemptCount: attemptsIndex(bankId)[mode].list.length,
    testNotStarted: mode === 'test' && !att,
    testFinished: mode === 'test' && !!att && !!att.finished,
    testStartedAt: mode === 'test' && att ? att.startedAt : null,
    testFinishedAt: mode === 'test' && att ? att.finishedAt || null : null,
    // the open test attempt and its clock (paused unless you are in the test)
    openTest: open ? { n: open.n, startedAt: open.startedAt, timeLimitMin: open.timeLimitMin || null, clock: clockView(open), allowPause: canPause(open), userPaused: !!open.userPaused, allowExtend: !!open.allowExtend, extendUnlocked: !!open.extendUnlocked, extraMin: open.extraMin || 0 , gradeNow: open.gradeNow || null, perQuestion: open.perQuestion || null, linear: !!open.linear, linearPos: open.linearPos || 0 } : null,
    defaultTimeLimit: m.lastTimeLimit ?? null,
    defaultGradeNow: m.lastGradeNow || GRADE_NOW_DEFAULT,
    defaultPerQuestion: m.lastPerQuestion || null,
    defaultLinear: !!m.lastLinear
  };
}

function setModeInfo(bankId, patch) {
  const s = store.settings();
  s.modes = s.modes || {};
  s.modes[bankId] = { ...(s.modes[bankId] || {}), ...patch };
  store.save('settings', s, true);
  return modeInfo(bankId);
}

function pkey(bankId) {
  const att = currentAttempt(bankId);
  return att ? att.key : `${bankId}-test-none`;
}
// Save & Grade during a test, chosen on the start card: coding questions on with 20 graded submissions by default,
// other questions off (1 graded submission when turned on).
const GRADE_NOW_DEFAULT = { code: { on: true, max: 20 }, other: { on: false, max: 1 } };
function normGradeNow(g) {
  const one = (x, d) => ({ on: x && x.on !== undefined ? !!x.on : d.on, max: Math.max(1, Math.min(99, Math.round(Number(x && x.max) || d.max))) });
  return { code: one(g && g.code, GRADE_NOW_DEFAULT.code), other: one(g && g.other, GRADE_NOW_DEFAULT.other) };
}
// Optional time limit per question (off by default): each question's target time, or the same minutes for all.
function normPerQuestion(p) {
  if (!p || !p.mode || p.mode === 'off') return null;
  if (p.mode === 'target') return { mode: 'target' };
  const min = Number(p.min);
  return Number.isFinite(min) && min > 0 ? { mode: 'fixed', min: Math.min(min, 600) } : null;
}
function questionLimitMs(bankId, q) {
  if (!testLocked(bankId)) return null;
  const pq = currentAttempt(bankId)?.perQuestion;
  if (!pq) return null;
  return pq.mode === 'fixed' ? pq.min * 60000 : q.paceMs || null;
}
// One question at a time (chosen on the start card; off by default): the question you are on, or null.
function linearCurrent(bankId) {
  if (!testLocked(bankId)) return null;
  const att = currentAttempt(bankId);
  if (!att || !att.linear) return null;
  return orderedQuestions(bankId)[att.linearPos || 0] || null;
}
function liveGradeMax(bankId, q) {
  if (q.mode !== 'grade' || !testLocked(bankId)) return null;
  const att = currentAttempt(bankId);
  if (!att || !att.gradeNow) return null; // attempts started before this option: graded at the end only
  const g = att.gradeNow[q.type === 'code' ? 'code' : 'other'];
  return g && g.on ? g.max : null;
}
function testLocked(bankId) { if (modeName(bankId) !== 'test') return false; const a = currentAttempt(bankId); return !a || !a.finished; }
function testOver(bankId) { if (modeName(bankId) !== 'test') return false; const a = currentAttempt(bankId); return !!a && !!a.finished; }
function testNotStarted(bankId) { return modeName(bankId) === 'test' && !currentAttempt(bankId); }

function attemptScore(bank, key) {
  const p = store.progress(key);
  let earned = 0, max = 0, answered = 0;
  for (const q of bank.questions) {
    if (!q.bonus) max += q.points; // bonus questions add to earned only, so a test can go past 100%
    const qp = p.questions[q.id];
    if (qp && (qp.submissions.length || qp.draft)) answered++;
    if (qp && qp.best != null) earned += qp.best * q.points;
  }
  return { earned: Math.round(earned * 100) / 100, max, answered };
}

function attemptsView(bank) {
  const mode = modeName(bank.id);
  const idx = attemptsIndex(bank.id)[mode];
  return {
    mode, current: idx.current,
    list: idx.list.map(a => {
      const sc = attemptScore(bank, a.key);
      const hidden = mode === 'test' && !a.finished;
      return {
        n: a.n, startedAt: a.startedAt, finishedAt: a.finishedAt || null, finished: !!a.finished, finishedBy: a.finishedBy || null,
        timeLimitMin: a.timeLimitMin || null, usedMs: a.usedMs ?? null, extraMin: a.extraMin || 0, extendUnlocked: !!a.extendUnlocked,
        earned: hidden ? null : sc.earned, max: sc.max, answered: sc.answered
      };
    })
  };
}

// Grade the open test attempt (its last saved answer, or unsaved draft, for each question).
async function finishTestAttempt(bankId, by) {
  const bank = getBank(bankId);
  const idx = attemptsIndex(bankId);
  const att = openTestAttempt(bankId);
  if (!att) return false;
  const p = store.progress(att.key);
  for (const q of bank.questions) {
    const qp = p.questions[q.id];
    if (!qp) continue;
    if (!qp.submissions.length && qp.draft) qp.submissions.push({ id: Date.now().toString(36) + q.index, time: new Date().toISOString(), answer: qp.draft, graded: false, autoSaved: true });
    const last = qp.submissions[qp.submissions.length - 1];
    if (!last || q.mode !== 'grade') continue;
    if (!last.liveGraded) {
      try { Object.assign(last, await gradeAnswer(q, last.answer), { graded: true }); } catch (e) { Object.assign(last, { graded: true, score: 0, earned: 0, max: q.points, error: e.message }); }
    }
    // with Save & Grade during the test, the question keeps its best graded score
    qp.best = Math.max(...qp.submissions.filter(x => x.graded).map(x => x.score || 0), last.score || 0);
  }
  store.save(att.key, p, true);
  att.finished = true;
  if (att.usedMs !== undefined) {
    const c = clockOf(att);
    att.usedMs = c.limitMs !== null ? Math.min(c.usedMs, c.limitMs) : c.usedMs;
    att.runningSince = null;
  }
  att.finishedAt = new Date().toISOString();
  att.finishedBy = by;
  saveAttempts(bankId, idx);
  clearTimeout(expiryTimers.get(bankId));
  return true;
}

const expiryTimers = new Map();
const finishing = new Map();
function finishOnce(bankId, by) {
  if (!finishing.has(bankId)) finishing.set(bankId, finishTestAttempt(bankId, by).finally(() => finishing.delete(bankId)));
  return finishing.get(bankId);
}
async function expireIfDue(bankId) {
  const att = openTestAttempt(bankId);
  if (!att || !att.timeLimitMin) return false;
  const c = clockOf(att);
  if (c.usedMs < c.limitMs + 1500) return false; // a moment's grace for a save in flight
  const done = await finishOnce(bankId, 'time');
  if (done) send('test-expired', bankId);
  return done;
}
function scheduleExpiry(bankId) {
  clearTimeout(expiryTimers.get(bankId));
  const att = openTestAttempt(bankId);
  if (!att || !att.timeLimitMin || !att.runningSince) return;
  const ms = Math.max(0, clockOf(att).remainingMs + 1600);
  expiryTimers.set(bankId, setTimeout(() => expireIfDue(bankId).catch(() => {}), Math.min(ms, 2 ** 31 - 1)));
}

function aiStatus() {
  const s = store.settings();
  const key = ai.decryptKey(s.openaiKeyEnc);
  return {
    hasKey: !!key,
    model: s.openaiModel || ai.DEFAULT_MODEL,
    suggestedModels: ai.SUGGESTED_MODELS,
    encryptionAvailable: ai.encryptionAvailable()
  };
}

function aiKey() {
  const key = ai.decryptKey(store.settings().openaiKeyEnc);
  if (!key) throw new Error('Add your OpenAI (ChatGPT) API key in Settings first.');
  return key;
}

async function gradeAnswer(q, answer) {
  // "I don't know": a deliberate give-up, worth 0 points
  if (answer && answer.idk) return { score: 0, earned: 0, max: q.points, idk: true };
  const sub = {};
  if (q.type === 'mcq') Object.assign(sub, grade.gradeMcq(q, answer));
  else if (q.type === 'text') Object.assign(sub, grade.gradeText(q, answer));
  else if (q.type === 'drag') Object.assign(sub, grade.gradeDrag(q, answer));
  else {
    const files = Object.fromEntries((answer.files || []).map(f => [f.name, f.content]));
    sub.result = await runner.gradeCode(q, files);
    sub.score = sub.result.score;
  }
  sub.earned = Math.round(sub.score * q.points * 100) / 100;
  sub.max = q.points;
  return sub;
}

function rememberRecent(bank) {
  const s = store.settings();
  s.recent = [{ path: bank.path, title: bank.title, time: Date.now() }, ...(s.recent || []).filter(r => r.path !== bank.path)].slice(0, 12);
  store.save('settings', s);
  buildMenu();
}

function summarize(bank) {
  const p = store.progress(pkey(bank.id));
  const locked = testLocked(bank.id);
  return bank.questions.map(q => {
    const qp = p.questions[q.id];
    const subs = qp ? qp.submissions : [];
    return {
      id: q.id,
      status: !qp || (!subs.length && !qp.draft) ? 'unanswered'
        : subs.some(s => s.graded) ? 'graded' : subs.length ? 'saved' : 'draft',
      best: qp && !locked ? qp.best : null,
      attempts: subs.filter(counted).length,
      saves: subs.length,
      timeMs: qp ? qp.timeMs || 0 : 0,
      flagged: !!(qp && qp.flagged)
    };
  });
}

// The calculator in use: an open test attempt keeps the setting it started with.
function calculatorFor(bank) {
  const open = modeName(bank.id) === 'test' ? openTestAttempt(bank.id) : null;
  return (open && open.calculator) || bank.calculator || 'advanced';
}

const CHEATSHEETS = path.join(__dirname, 'cheatsheets');
function publicBank(bank) {
  return {
    id: bank.id, path: bank.path, root: bank.root, title: bank.title, description: bank.description, difficulty: bank.difficulty,
    timeLimitMinutes: bank.timeLimitMinutes, errors: bank.errors, allowPause: !!bank.allowPause, allowExtend: !!bank.allowExtend, calculator: calculatorFor(bank),
    isSample: path.resolve(bank.path) === path.resolve(SAMPLE_BANK),
    referenceSheet: bank.referenceSheet && typeof bank.referenceSheet === 'object' ? String(bank.referenceSheet.title || bank.referenceSheet.name || 'Reference sheet') : bank.referenceSheet, referenceInTest: bank.referenceInTest,
    shuffled: orderedQuestions(bank.id) !== bank.questions,
    questions: orderedQuestions(bank.id).map((q, i) => ({
      id: q.id, index: i, title: q.title, topic: q.topic, type: q.type, points: q.points, bonus: !!q.bonus, difficulty: q.difficulty,
      mode: q.mode, section: q.section, language: q.code ? q.code.language : null, math: !!(q.text && q.text.blanks.some(b => b.math || b.numeric)), dropdown: !!(q.text && q.text.blanks.every(b => b.choices)), dragLayout: q.drag ? q.drag.layout : null, paceMs: q.paceMs || null
    })),
    summary: summarize(bank),
    modeInfo: modeInfo(bank.id),
    attempts: attemptsView(bank),
    ai: aiStatus()
  };
}

// A zipped bank: unpack it into Meadow's own folder (same zip name = same folder, so progress is kept
// when you open an updated zip) and open the bank inside, even if it sits in a subfolder.
function unzipBank(zipPath) {
  const AdmZip = require('adm-zip');
  const name = path.basename(zipPath, path.extname(zipPath)).replace(/[<>:"/\\|?*]+/g, '_').trim() || 'Bank';
  const dest = path.join(app.getPath('userData'), 'Imported banks', name);
  fs.rmSync(dest, { recursive: true, force: true });
  fs.mkdirSync(dest, { recursive: true });
  const zip = new AdmZip(zipPath);
  for (const e of zip.getEntries()) { // refuse entries that would land outside the folder
    const out = path.resolve(dest, e.entryName);
    if (out !== dest && !out.startsWith(dest + path.sep)) throw new Error(`The zip has an unsafe file path: ${e.entryName}`);
  }
  zip.extractAllTo(dest, true);
  const skip = n => n.startsWith('.') || n === '__MACOSX';
  const find = (dir, depth) => {
    let names = [];
    try { names = fs.readdirSync(dir).filter(n => !skip(n)); } catch { return null; }
    if (names.includes('bank.json') || names.includes('questions')) return dir;
    const jsons = names.filter(n => /\.json$/i.test(n) && fs.statSync(path.join(dir, n)).isFile());
    if (jsons.length === 1) return path.join(dir, jsons[0]);
    if (depth > 0) for (const n of names) { const f = path.join(dir, n); if (fs.statSync(f).isDirectory()) { const r = find(f, depth - 1); if (r) return r; } }
    return null;
  };
  const found = find(dest, 3);
  if (!found) throw new Error('No question bank found in the zip: it needs a bank.json (folder bank) or a single .json file.');
  return found;
}
function loadBankAt(p) {
  if (/\.zip$/i.test(p)) p = unzipBank(p);
  const bank = bankLib.loadBank(p);
  banks.set(bank.id, bank);
  rememberRecent(bank);
  recoverClock(bank.id);
  if (win) win.setTitle(`${bank.title} — Meadow`);
  return publicBank(bank);
}

// Has the question been submitted? Where Save & Grade is offered, only graded submissions count (Save only doesn't).
// A graded code submission that didn't compile is shown but doesn't use up a graded submission.
function counted(s) { return !!s.graded && !(s.result && s.result.compileError); }
function submitted(q, qp) { return q.mode === 'grade' ? qp.submissions.some(x => x.graded) : qp.submissions.length > 0; }
function shouldReveal(q, qp) {
  if (q.reveal === 'never') return false;
  const graded = qp.submissions.filter(s => s.graded);
  if (qp.revealed) return true;
  if (q.reveal === 'after-submit' && submitted(q, qp)) return true;
  if (qp.best !== null && qp.best >= 0.9999) return true;
  if (q.maxAttempts && graded.length >= q.maxAttempts) return true;
  return false;
}

// The questions in the order this attempt shows them (only differs when the bank shuffles).
function orderedQuestions(bankId) {
  const bank = getBank(bankId);
  const mode = modeName(bankId);
  const att = currentAttempt(bankId, mode);
  return bankLib.orderQuestions(bank, `${bankId}|${mode}|${att ? `${att.n}|${att.startedAt || ''}` : 'none'}`);
}

function questionView(bankId, qid) {
  const bank = getBank(bankId);
  const q = getQuestion(bankId, qid);
  const qp = store.questionProgress(pkey(bankId), qid);
  const view = bankLib.publicQuestion(q);
  const locked = testLocked(bankId);
  const mi = modeInfo(bankId);
  if (locked) view.hint = '';
  if (view.mcq && view.mcq.shuffle) {
    const rnd = mulberry32(qp.seed || 1);
    const arr = view.mcq.choices.slice();
    for (let i = arr.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [arr[i], arr[j]] = [arr[j], arr[i]]; }
    view.mcq.choices = arr;
  }
  const graded = qp.submissions.filter(counted).length;
  const live = liveGradeMax(bankId, q); // Save & Grade allowed during this test (max graded submissions), or null
  // After a finished test the answers are always shown for review.
  const revealed = !locked && (shouldReveal(q, qp) || (testOver(bankId) && qp.submissions.length > 0));
  return {
    question: view,
    position: (() => {
      const list = orderedQuestions(bankId);
      const i = list.indexOf(q);
      view.index = i;
      const p = store.progress(pkey(bankId));
      const lin = !!linearCurrent(bankId);
      return { index: i, total: list.length, prev: lin ? null : list[i - 1]?.id || null, next: lin ? null : list[i + 1]?.id || null,
        flagged: list.filter(x => p.questions[x.id]?.flagged).map(x => x.id) };
    })(),
    modeInfo: mi,
    ai: aiStatus(),
    state: {
      draft: qp.draft,
      timeMs: qp.timeMs || 0,
      flagged: !!qp.flagged,
      submissions: qp.submissions.slice().reverse(),
      best: locked ? null : qp.best,
      gradedCount: graded,
      linear: !!linearCurrent(bankId),
      qLimitMs: questionLimitMs(bankId, q),
      attemptsLeft: locked ? (live ? Math.max(0, live - graded) : null) : q.maxAttempts ? Math.max(0, q.maxAttempts - graded) : null,
      liveGrade: live ? { max: live, used: graded } : null,
      locked,
      finished: testOver(bankId),
      revealed,
      canReveal: !locked && q.reveal !== 'never' && view.hasAnswer && (q.reveal === 'button' || q.reveal === 'after-submit') && submitted(q, qp),
      correctAnswer: revealed && view.hasAnswer ? grade.correctAnswer(q) : null,
      // free response: the scoring guidelines appear once you have submitted (never during a test)
      frqKey: q.frq && !locked && qp.submissions.length ? q.frq.parts : null
    }
  };
}

function listNoteFiles(bank) {
  const out = [];
  const exts = new Set(['.md', '.markdown', '.txt', '.pdf', '.png', '.jpg', '.jpeg', '.gif', '.svg', '.webp', '.html', '.htm',
    '.java', '.py', '.js', '.c', '.cpp', '.h', '.json', '.csv', '.docx', '.pptx', '.xlsx']);
  const add = (file, group, rel) => {
    const ext = path.extname(file).toLowerCase();
    if (!exts.has(ext)) return;
    out.push({ name: rel || path.basename(file), path: file, ext, group });
  };
  const walk = (dir, group, base) => {
    let names = [];
    try { names = fs.readdirSync(dir); } catch { return; }
    for (const n of names.sort((a, b) => a.localeCompare(b, undefined, { numeric: true }))) {
      if (n.startsWith('.')) continue;
      const f = path.join(dir, n);
      let st;
      try { st = fs.statSync(f); } catch { continue; }
      if (st.isDirectory()) walk(f, group, base);
      else add(f, group, path.relative(base, f).replace(/\\/g, '/'));
    }
  };
  for (const d of bank.notesDirs) walk(d, 'Bank notes', d);
  // A custom sheet written inside the bank JSON: "referenceSheet": { "title", "content" } (content = Markdown or a list of lines)
  const rs = bank.referenceSheet;
  if (rs && typeof rs === 'object') {
    const title = String(rs.title || rs.name || 'Reference sheet').replace(/[<>:"/\\|?*]+/g, '_');
    const body = Array.isArray(rs.content) ? rs.content.join('\n') : String(rs.content ?? rs.markdown ?? rs.text ?? '');
    const dir = path.join(app.getPath('userData'), 'Inline sheets', bank.id);
    fs.mkdirSync(dir, { recursive: true });
    const f = path.join(dir, title + '.md');
    fs.writeFileSync(f, body.startsWith('#') ? body : `# ${title}\n\n${body}`, 'utf8');
    out.push({ name: title, path: f, ext: '.md', group: 'Bank notes' });
  }
  // Meadow's built-in cheat sheets (cheatsheets/ in the app), unless the bank turns them off or picks some
  const want = bank.cheatSheets;
  if (want !== false && String(want).toLowerCase() !== 'none') {
    const picks = Array.isArray(want) ? want.map(w => String(w).toLowerCase()) : (typeof want === 'string' && want.toLowerCase() !== 'all' ? [want.toLowerCase()] : null);
    let names = [];
    try { names = fs.readdirSync(CHEATSHEETS).filter(n => /\.md$/i.test(n)).sort(); } catch {}
    for (const n of names) if (!picks || picks.some(w => n.toLowerCase().includes(w))) add(path.join(CHEATSHEETS, n), 'Meadow cheat sheets', n.replace(/\.md$/i, ''));
  }
  const extra = (store.settings().notes || {})[bank.id] || [];
  for (const p of extra) {
    try {
      if (fs.statSync(p).isDirectory()) walk(p, path.basename(p), p);
      else add(p, 'Added notes');
    } catch { out.push({ name: path.basename(p) + ' (missing)', path: p, ext: 'missing', group: 'Added notes', missing: true }); }
  }
  return out;
}

// ---------- IPC ----------

function handle(channel, fn) {
  ipcMain.handle(channel, async (_e, ...args) => {
    try { return { ok: true, data: await fn(...args) }; } catch (e) { return { ok: false, error: e.message || String(e) }; }
  });
}

handle('bank:pick', async kind => {
  const r = kind === 'file'
    ? await dialog.showOpenDialog(win, { title: 'Open question bank file', properties: ['openFile'], filters: [{ name: 'Question bank (.json or .zip)', extensions: ['json', 'zip'] }] })
    : await dialog.showOpenDialog(win, { title: 'Open question bank folder', properties: ['openDirectory'] });
  if (r.canceled || !r.filePaths.length) return null;
  return loadBankAt(r.filePaths[0]);
});
handle('bank:load', p => loadBankAt(p));
handle('bank:loadSample', () => loadBankAt(SAMPLE_BANK));
handle('bank:reload', bankId => loadBankAt(getBank(bankId).path));
handle('bank:summary', bankId => publicBank(getBank(bankId)));
handle('bank:recent', () => (store.settings().recent || []).filter(r => fs.existsSync(r.path)));
handle('bank:forgetRecent', p => {
  const s = store.settings();
  s.recent = (s.recent || []).filter(r => r.path !== p);
  store.save('settings', s);
  buildMenu();
  return true;
});
handle('bank:newFromTemplate', async () => {
  const r = await dialog.showSaveDialog(win, { title: 'Create a new question bank folder', defaultPath: path.join(app.getPath('documents'), 'My Question Bank'), buttonLabel: 'Create bank' });
  if (r.canceled || !r.filePath) return null;
  if (fs.existsSync(r.filePath)) throw new Error('That folder already exists. Pick a new name.');
  fs.cpSync(SAMPLE_BANK, r.filePath, { recursive: true });
  const mf = path.join(r.filePath, 'bank.json');
  const m = JSON.parse(fs.readFileSync(mf, 'utf8'));
  m.title = path.basename(r.filePath);
  fs.writeFileSync(mf, JSON.stringify(m, null, 2));
  shell.openPath(r.filePath);
  return loadBankAt(r.filePath);
});

// Free response: score your latest submission against the scoring guidelines (marks = { partId: [true/false per point] }).
handle('question:selfScore', async (bankId, qid, subId, marks) => {
  const q = getQuestion(bankId, qid);
  if (!q.frq) throw new Error('Only free-response questions are scored this way.');
  if (testLocked(bankId)) throw new Error('Free responses are scored after the test.');
  const k = pkey(bankId);
  const qp = store.questionProgress(k, qid);
  const sub = qp.submissions.find(s => s.id === subId) || qp.submissions[qp.submissions.length - 1];
  if (!sub) throw new Error('Submit a response first.');
  let earned = 0;
  const clean = {};
  for (const p of q.frq.parts) {
    const m = Array.isArray(marks && marks[p.id]) ? marks[p.id] : [];
    clean[p.id] = p.rubric.map((r, i) => !!m[i]);
    earned += Math.min(p.points, p.rubric.reduce((a, r, i) => a + (clean[p.id][i] ? r.points : 0), 0));
  }
  Object.assign(sub, { graded: true, selfScored: true, selfScore: clean, earned, max: q.frq.total, score: q.frq.total ? earned / q.frq.total : 0 });
  qp.best = Math.max(...qp.submissions.filter(s => s.graded).map(s => s.score || 0));
  store.save(k, store.progress(k), true);
  return questionView(bankId, qid);
});
handle('question:get', async (bankId, qid) => {
  await expireIfDue(bankId);
  const cur = linearCurrent(bankId); // one question at a time: only the current one can be opened
  return questionView(bankId, cur && cur.id !== qid ? cur.id : qid);
});
// One question at a time: lock the current question and move on (or say the last one is done).
handle('test:advance', async (bankId, fromQid) => {
  const att = currentAttempt(bankId);
  if (!att || !att.linear || !testLocked(bankId)) throw new Error('This test lets you move between questions freely.');
  const list = orderedQuestions(bankId);
  const pos = att.linearPos || 0;
  if (fromQid && list[pos] && list[pos].id !== fromQid) return { next: list[pos].id }; // already moved on
  att.linearPos = Math.min(pos + 1, list.length);
  const idx = attemptsIndex(bankId); const m = idx.test; const a = m.list.find(x => x.n === att.n); if (a) a.linearPos = att.linearPos;
  saveAttempts(bankId, idx);
  return { next: list[att.linearPos]?.id || null };
});

handle('question:draft', async (bankId, qid, answer) => {
  await expireIfDue(bankId);
  if (testOver(bankId) || testNotStarted(bankId)) return false;
  const k = pkey(bankId);
  const qp = store.questionProgress(k, qid);
  qp.draft = answer;
  store.save(k, store.progress(k));
  return true;
});

// "Flag for review": a reminder for the student only. It never changes grading; each attempt keeps its own flags.
handle('question:flag', async (bankId, qid, on) => {
  await expireIfDue(bankId);
  if (testNotStarted(bankId)) throw new Error('Start the test first.');
  if (!getQuestion(bankId, qid)) throw new Error('That question is no longer in the bank.');
  const k = pkey(bankId);
  const qp = store.questionProgress(k, qid);
  if (on) qp.flagged = true; else delete qp.flagged;
  store.save(k, store.progress(k));
  return !!on;
});

// Time spent on a question: the renderer sends what it counted (only while the question is open, the window is
// in front and the student is active). Stored per question; a test attempt keeps its own times.
handle('question:time', async (bankId, qid, ms) => {
  ms = Math.round(Number(ms));
  if (!Number.isFinite(ms) || ms <= 0) return false;
  ms = Math.min(ms, 120000); // one report never covers more than two minutes
  if (testOver(bankId) || testNotStarted(bankId)) return false;
  if (!getQuestion(bankId, qid)) return false;
  const k = pkey(bankId);
  const qp = store.questionProgress(k, qid);
  qp.timeMs = (qp.timeMs || 0) + ms;
  store.save(k, store.progress(k));
  return qp.timeMs;
});

handle('question:submit', async (bankId, qid, answer, wantGrade, opts = {}) => {
  const q = getQuestion(bankId, qid);
  await expireIfDue(bankId);
  if (testNotStarted(bankId)) throw new Error('Start the test first (on the Assessment page).');
  if (testOver(bankId)) {
    throw new Error(currentAttempt(bankId)?.finishedBy === 'time'
      ? "Time's up: this attempt was submitted and graded automatically. Start a new attempt to try again."
      : 'This attempt is finished. Start a new attempt to answer again.');
  }
  const k = pkey(bankId);
  const qp = store.questionProgress(k, qid);
  // In test mode answers are only saved; everything is graded when the test is finished.
  // ...unless the test was started with Save & Grade on for this kind of question.
  const locked = testLocked(bankId);
  const live = locked ? liveGradeMax(bankId, q) : null;
  const doGrade = !!wantGrade && q.mode === 'grade' && (!locked || !!live);
  const maxGraded = locked ? live : q.maxAttempts;
  if (doGrade && maxGraded && qp.submissions.filter(counted).length >= maxGraded) {
    throw new Error(locked ? `No graded submissions left for this question (${maxGraded} allowed in this test).` : 'No graded attempts left for this question.');
  }
  const lc = linearCurrent(bankId);
  if (lc && lc.id !== q.id) throw new Error("You've moved past this question: one question at a time, no going back.");
  if (testLocked(bankId) && currentAttempt(bankId)?.linear && !lc) throw new Error('You have finished every question. Finish the test to grade it.');
  const qLim = questionLimitMs(bankId, q);
  if (qLim && (qp.timeMs || 0) > qLim + 5000) throw new Error("Time's up for this question: your last saved answer is kept.");
  const sub = { id: Date.now().toString(36), time: new Date().toISOString(), answer, graded: doGrade, timeMs: qp.timeMs || 0 };
  if (doGrade && locked) sub.liveGraded = true;
  // Autosave keeps one rolling saved answer instead of piling up submissions
  if (opts && opts.auto && !doGrade) {
    sub.autoSaved = true;
    const last = qp.submissions[qp.submissions.length - 1];
    if (last && last.autoSaved && !last.graded) qp.submissions.pop();
  }
  if (doGrade) {
    Object.assign(sub, await gradeAnswer(q, answer));
    qp.best = Math.max(qp.best ?? 0, sub.score);
  }
  qp.submissions.push(sub);
  if (qp.submissions.length > 30) qp.submissions = qp.submissions.slice(-30);
  if (!(answer && answer.idk)) qp.draft = answer; // "I don't know" keeps the draft you had typed
  store.save(k, store.progress(k), true);
  return questionView(bankId, qid);
});

handle('question:run', async (bankId, qid, files, stdin) => {
  const q = getQuestion(bankId, qid);
  if (!testOver(bankId) && !testNotStarted(bankId)) {
    const k = pkey(bankId);
    const qp = store.questionProgress(k, qid);
    qp.draft = { files };
    store.save(k, store.progress(k));
  }
  return runner.runProgram(q, Object.fromEntries(files.map(f => [f.name, f.content])), stdin);
});

handle('question:reveal', (bankId, qid, why) => {
  if (testLocked(bankId)) throw new Error('Answers are hidden during a test.');
  if (why === 'idk') { const q = getBank(bankId).questions.find(x => x.id === qid); if (!q || q.reveal === 'never' || q.idkShowsAnswer === false) throw new Error('This question does not show its answer.'); }
  const k = pkey(bankId);
  const qp = store.questionProgress(k, qid);
  qp.revealed = true;
  store.save(k, store.progress(k), true);
  return questionView(bankId, qid);
});

handle('question:newVariant', (bankId, qid) => {
  const k = pkey(bankId);
  const qp = store.questionProgress(k, qid);
  qp.seed = Math.floor(Math.random() * 1e9);
  qp.draft = null;
  store.save(k, store.progress(k), true);
  return questionView(bankId, qid);
});

// ---------- AI tutor ----------

function findSub(bankId, qid, subId) {
  const k = pkey(bankId);
  const qp = store.questionProgress(k, qid);
  const sub = qp.submissions.find(s => s.id === subId);
  if (!sub) throw new Error('That submission no longer exists.');
  return { k, sub };
}

handle('ai:status', () => aiStatus());
handle('ai:setKey', key => {
  key = String(key || '').trim();
  if (!key) throw new Error('Paste your API key first.');
  if (/\s/.test(key) || key.length < 20) throw new Error("That doesn't look like an OpenAI API key (they start with \"sk-\").");
  const s = store.settings();
  s.openaiKeyEnc = ai.encryptKey(key);
  store.save('settings', s, true);
  return aiStatus();
});
handle('ai:clearKey', () => {
  const s = store.settings();
  delete s.openaiKeyEnc;
  store.save('settings', s, true);
  return aiStatus();
});
handle('ai:setModel', model => {
  const s = store.settings();
  s.openaiModel = String(model || '').trim() || ai.DEFAULT_MODEL;
  store.save('settings', s, true);
  return aiStatus();
});
handle('ai:test', async () => {
  const st = aiStatus();
  const text = await ai.testKey({ key: aiKey(), model: st.model });
  return { reply: text, model: st.model };
});
handle('ai:explain', async (bankId, qid, subId) => {
  if (testLocked(bankId)) throw new Error('The AI tutor is off during a test.');
  const q = getQuestion(bankId, qid);
  const key = aiKey();
  const model = aiStatus().model;
  const { k, sub } = findSub(bankId, qid, subId);
  const text = await ai.explain({ key, model, q, sub });
  sub.ai = { model, time: new Date().toISOString(), messages: [{ role: 'assistant', content: text }] };
  store.save(k, store.progress(k), true);
  return questionView(bankId, qid);
});
handle('ai:followUp', async (bankId, qid, subId, question) => {
  if (testLocked(bankId)) throw new Error('The AI tutor is off during a test.');
  question = String(question || '').trim();
  if (!question) throw new Error('Type a question first.');
  const q = getQuestion(bankId, qid);
  const key = aiKey();
  const model = aiStatus().model;
  const { k, sub } = findSub(bankId, qid, subId);
  if (!sub.ai || !sub.ai.messages.length) throw new Error('Ask for an explanation first.');
  const thread = [...sub.ai.messages, { role: 'user', content: question }];
  const text = await ai.followUp({ key, model, q, sub, thread });
  sub.ai.messages = [...thread, { role: 'assistant', content: text }];
  sub.ai.model = model;
  store.save(k, store.progress(k), true);
  return questionView(bankId, qid);
});

// ---------- modes, test flow, export ----------

handle('mode:set', async (bankId, patch) => {
  getBank(bankId);
  const cur = modeInfo(bankId);
  const clean = {};
  if (patch.mode === 'test' || patch.mode === 'practice') clean.mode = patch.mode;
  if (typeof patch.showScores === 'boolean') clean.showScores = patch.showScores;
  if (typeof patch.autoExplain === 'boolean') clean.autoExplain = patch.autoExplain;
  setModeInfo(bankId, clean);
  if (cur.mode !== modeName(bankId)) scheduleExpiry(bankId);
  return publicBank(getBank(bankId));
});

handle('test:finish', async bankId => {
  const bank = getBank(bankId);
  if (!openTestAttempt(bankId)) throw new Error('No test is in progress.');
  await finishOnce(bankId, 'you');
  // show the attempt that was just graded
  const idx = attemptsIndex(bankId);
  idx.test.current = idx.test.list[idx.test.list.length - 1].n;
  saveAttempts(bankId, idx);
  return publicBank(bank);
});

// Start a new attempt in the current mode. Test attempts can have a time limit (minutes, or null for none).
handle('attempt:new', async (bankId, opts = {}) => {
  const bank = getBank(bankId);
  const mode = modeName(bankId);
  const idx = attemptsIndex(bankId);
  const m = idx[mode];
  if (mode === 'test' && openTestAttempt(bankId)) throw new Error('Finish the attempt in progress first.');
  const n = (m.list.length ? Math.max(...m.list.map(a => a.n)) : 0) + 1;
  let key = mode === 'test' ? (n === 1 ? `${bankId}-test` : `${bankId}-test${n}`) : (n === 1 ? bankId : `${bankId}-p${n}`);
  const now = new Date();
  const att = { n, key, startedAt: now.toISOString() };
  if (mode === 'test') {
    let lim = opts.timeLimitMin == null || opts.timeLimitMin === '' ? null : Number(opts.timeLimitMin);
    if (lim !== null && (!Number.isFinite(lim) || lim <= 0)) throw new Error('Enter a time limit in minutes (or leave it empty for no limit).');
    if (lim !== null) lim = Math.min(lim, 24 * 60);
    // the clock starts now (you clicked Start inside the test) and pauses whenever you leave it
    Object.assign(att, { finished: false, finishedAt: null, timeLimitMin: lim, usedMs: 0, runningSince: now.toISOString(), lastSeen: now.toISOString(), allowPause: !!bank.allowPause, calculator: bank.calculator || 'advanced',
      // Extend button: chosen on the start card (the bank's allowExtend is the default). Unlocking it later is allowed but recorded.
      allowExtend: opts.allowExtend !== undefined ? !!opts.allowExtend : !!bank.allowExtend, extraMin: 0, extensions: [],
      gradeNow: normGradeNow(opts.gradeNow), perQuestion: normPerQuestion(opts.perQuestion), linear: !!opts.linear, linearPos: 0 });
    if (att.linear && att.perQuestion) att.allowExtend = false; // fixed time per question with no going back: no extra time
    setModeInfo(bankId, { lastTimeLimit: lim, lastGradeNow: att.gradeNow, lastPerQuestion: att.perQuestion, lastLinear: att.linear });
  }
  store.save(key, { questions: {} }, true);
  m.list.push(att);
  m.current = n;
  saveAttempts(bankId, idx);
  scheduleExpiry(bankId);
  return publicBank(bank);
});

// Look at (and, in practice mode, keep working on) another attempt.
// The window says whether you are in the test right now; the clock runs only then.
// Pause button (only when the bank allows pausing): the clock stops until you press Resume.
handle('test:pause', async (bankId, on) => {
  const att = openTestAttempt(bankId);
  if (!att) throw new Error('There is no test in progress.');
  if (!canPause(att)) throw new Error("This test can't be paused: its clock keeps running.");
  if (on) pauseTest(bankId, true); else resumeTest(bankId, true);
  return modeInfo(bankId);
});

// Extend: add extra minutes to the open attempt. If extra time wasn't turned on when it started, the window
// must say unlock=true (after warning you); the attempt then shows that extra time was unlocked during the test.
handle('test:extend', async (bankId, minutes, unlock) => {
  await expireIfDue(bankId);
  const att = openTestAttempt(bankId);
  if (!att) throw new Error('There is no test in progress.');
  if (!att.timeLimitMin) throw new Error('This attempt has no time limit, so there is nothing to extend.');
  if (att.linear && att.perQuestion) throw new Error('This test has a set time for each question, so extra time is not available.');
  const min = Number(minutes);
  if (!Number.isFinite(min) || min <= 0 || min > 240) throw new Error('Choose between 1 and 240 extra minutes.');
  if (!att.allowExtend && !att.extendUnlocked) {
    if (!unlock) throw new Error('Extra time was not turned on when this attempt started.');
    att.extendUnlocked = true;
  }
  att.extraMin = Math.round(((att.extraMin || 0) + min) * 100) / 100;
  (att.extensions = att.extensions || []).push({ min, at: new Date().toISOString(), unlockedLate: !att.allowExtend });
  saveAttempts(bankId, attemptsIndex(bankId));
  scheduleExpiry(bankId);
  return modeInfo(bankId);
});

handle('test:presence', async (bankId, here) => {
  if (!banks.has(bankId)) return null;
  for (const id of banks.keys()) if (id !== bankId || !here) pauseTest(id);
  if (here && modeName(bankId) === 'test') resumeTest(bankId);
  await expireIfDue(bankId);
  return modeInfo(bankId);
});

handle('attempt:select', (bankId, n) => {
  const bank = getBank(bankId);
  const mode = modeName(bankId);
  const idx = attemptsIndex(bankId);
  const open = mode === 'test' ? openTestAttempt(bankId) : null;
  if (open && open.n !== n) throw new Error('Finish the test attempt in progress before reviewing other attempts.');
  if (!idx[mode].list.some(a => a.n === n)) throw new Error('That attempt does not exist.');
  idx[mode].current = n;
  saveAttempts(bankId, idx);
  return publicBank(bank);
});

handle('bank:export', async bankId => {
  const bank = getBank(bankId);
  const mi = modeInfo(bankId);
  const stamp = new Date().toISOString().slice(0, 10);
  const safeTitle = bank.title.replace(/[\\/:*?"<>|]+/g, '-').slice(0, 80);
  const r = await dialog.showSaveDialog(win, {
    title: 'Export results',
    defaultPath: path.join(app.getPath('documents'), `${safeTitle} - ${mi.mode}${mi.attempt ? ` attempt ${mi.attempt.n}` : ''} results ${stamp}.md`),
    filters: [{ name: 'Markdown report', extensions: ['md'] }, { name: 'JSON (all data)', extensions: ['json'] }]
  });
  if (r.canceled || !r.filePath) return null;
  const format = r.filePath.toLowerCase().endsWith('.json') ? 'json' : 'md';
  const label = mi.attempt ? `${mi.mode} · attempt ${mi.attempt.n}${mi.attempt.timeLimitMin ? ` (${mi.attempt.timeLimitMin}-minute limit${mi.attempt.extraMin ? ` + ${mi.attempt.extraMin} min extra time${mi.attempt.extendUnlocked ? ' unlocked during the test' : ''}` : ''}${mi.attempt.finishedBy === 'time' ? ', time ran out' : ''})` : ''}` : mi.mode;
  const shown = { ...bank, questions: orderedQuestions(bankId).map((q, i) => ({ ...q, index: i })) };
  const text = exporter.build(shown, store.progress(pkey(bankId)), label, testLocked(bankId), format);
  fs.writeFileSync(r.filePath, text, 'utf8');
  return r.filePath;
});

// (the window asks "are you sure" before calling these)
// Reset Test mode: throw away the attempt in progress (all: every test attempt and its results).
// The next attempt starts from "Ready to start" with a fresh clock and blank answers.
handle('test:reset', async (bankId, opts = {}) => {
  const idx = attemptsIndex(bankId);
  const t = idx.test;
  const open = openTestAttempt(bankId);
  const drop = opts.all ? t.list.slice() : open ? [open] : [];
  if (!drop.length) throw new Error('There is no test attempt to reset.');
  clearTimeout(expiryTimers.get(bankId));
  for (const a of drop) store.remove(a.key);
  t.list = t.list.filter(a => !drop.includes(a));
  t.current = t.list.length ? t.list[t.list.length - 1].n : 0;
  saveAttempts(bankId, idx);
  return publicBank(getBank(bankId));
});

handle('question:reset', async (bankId, qid) => {
  const k = pkey(bankId);
  const p = store.progress(k);
  delete p.questions[qid];
  store.save(k, p, true);
  return questionView(bankId, qid);
});

handle('bank:resetAll', async bankId => {
  const att = currentAttempt(bankId, 'practice');
  store.save(att ? att.key : bankId, { questions: {} }, true);
  return publicBank(getBank(bankId));
});

handle('notes:list', bankId => listNoteFiles(getBank(bankId)));
// "Instructions for AI": save QUESTION_FORMAT.md (the prompt to give ChatGPT/Claude so it writes a bank) wherever you like
handle('guide:saveAi', async () => {
  const r = await dialog.showSaveDialog(win, { title: 'Save the AI instructions', buttonLabel: 'Save',
    defaultPath: path.join(app.getPath('downloads'), 'Meadow AI instructions.md'), filters: [{ name: 'Markdown', extensions: ['md'] }, { name: 'Text', extensions: ['txt'] }] });
  if (r.canceled || !r.filePath) return null;
  fs.writeFileSync(r.filePath, aiInstructions(), 'utf8');
  shell.showItemInFolder(r.filePath);
  return r.filePath;
});
handle('guide:aiText', () => aiInstructions());
// The file given to an AI: QUESTION_FORMAT.md only (rules + complete field reference). The how-to guide is
// for people and mostly explains the app's buttons, which an AI writing a bank doesn't need.
function aiInstructions() { return fs.readFileSync(FORMAT_GUIDE, 'utf8'); }
handle('notes:read', p => {
  const ext = path.extname(p).toLowerCase();
  const url = pathToFileURL(p).href;
  const baseUrl = pathToFileURL(path.dirname(p) + path.sep).href;
  if (['.md', '.markdown'].includes(ext)) return { kind: 'markdown', content: fs.readFileSync(p, 'utf8'), baseUrl, url };
  if (['.txt', '.java', '.py', '.js', '.c', '.cpp', '.h', '.json', '.csv'].includes(ext)) return { kind: 'code', content: fs.readFileSync(p, 'utf8'), ext, url };
  if (ext === '.pdf') return { kind: 'pdf', url };
  if (['.png', '.jpg', '.jpeg', '.gif', '.svg', '.webp'].includes(ext)) return { kind: 'image', url };
  if (['.html', '.htm'].includes(ext)) return { kind: 'html', url };
  return { kind: 'external', url, path: p };
});
handle('notes:add', async (bankId, folder) => {
  const r = await dialog.showOpenDialog(win, folder
    ? { title: 'Add a folder of notes', properties: ['openDirectory', 'multiSelections'] }
    : {
      title: 'Add notes', properties: ['openFile', 'multiSelections'],
      filters: [{ name: 'Notes', extensions: ['md', 'txt', 'pdf', 'png', 'jpg', 'jpeg', 'gif', 'svg', 'html', 'java', 'py', 'js', 'c', 'cpp', 'json', 'csv', 'docx', 'pptx'] }, { name: 'All files', extensions: ['*'] }]
    });
  if (r.canceled) return listNoteFiles(getBank(bankId));
  const s = store.settings();
  s.notes = s.notes || {};
  const cur = new Set(s.notes[bankId] || []);
  for (const p of r.filePaths) cur.add(p);
  s.notes[bankId] = [...cur];
  store.save('settings', s, true);
  return listNoteFiles(getBank(bankId));
});
handle('notes:remove', (bankId, p) => {
  const s = store.settings();
  s.notes = s.notes || {};
  s.notes[bankId] = (s.notes[bankId] || []).filter(x => x !== p);
  store.save('settings', s, true);
  return listNoteFiles(getBank(bankId));
});
handle('notes:guide', which => ({ kind: 'markdown', content: fs.readFileSync(which === 'howto' ? HOWTO_GUIDE : FORMAT_GUIDE, 'utf8'), baseUrl: pathToFileURL(__dirname + path.sep).href }));

handle('shell:open', p => shell.openPath(p));
handle('shell:show', p => shell.showItemInFolder(p));
handle('shell:external', url => { if (/^https?:\/\//i.test(url)) shell.openExternal(url); return true; });
// The renderer never sees the (encrypted) API key, and may only change display preferences.
function publicSettings() {
  const { openaiKeyEnc, ...rest } = store.settings();
  return rest;
}
handle('settings:get', () => publicSettings());
handle('settings:set', patch => {
  const s = store.settings();
  if (patch && (patch.theme === 'light' || patch.theme === 'dark' || patch.theme === 'system')) s.theme = patch.theme;
  if (patch && typeof patch.autoUpdateCheck === 'boolean') s.autoUpdateCheck = patch.autoUpdateCheck;
  if (patch && typeof patch.showPace === 'boolean') s.showPace = patch.showPace;
  if (patch && typeof patch.autoSave === 'boolean') s.autoSave = patch.autoSave;
  if (patch && Number.isFinite(patch.editorFontSize)) s.editorFontSize = Math.min(28, Math.max(10, patch.editorFontSize));
  store.save('settings', s);
  return publicSettings();
});
handle('tools:status', () => runner.toolStatus());
handle('app:info', () => ({ version: app.getVersion(), folder: __dirname }));
handle('app:openFolder', () => shell.openPath(__dirname));
// The in-app menu (the window has no Windows menu bar) asks for these.
handle('win:action', action => {
  if (!win) return null;
  const wc = win.webContents;
  if (action === 'zoom-in') wc.setZoomLevel(Math.min(wc.getZoomLevel() + 0.5, 4));
  else if (action === 'zoom-out') wc.setZoomLevel(Math.max(wc.getZoomLevel() - 0.5, -3));
  else if (action === 'zoom-reset') wc.setZoomLevel(0);
  else if (action === 'fullscreen') win.setFullScreen(!win.isFullScreen());
  else if (action === 'devtools') wc.toggleDevTools();
  else if (action === 'reload') wc.reload();
  else if (action === 'quit') app.quit();
  syncTitlebar();
  return wc.getZoomLevel();
});
// Match the window buttons (minimise / maximise / close) to the top bar.
const TITLEBAR = { color: '#0f172a', symbolColor: '#cbd5e1', height: 48 };
const titlebarNow = { color: TITLEBAR.color, symbolColor: TITLEBAR.symbolColor };
// The top bar is 48 CSS pixels, so at 90% zoom it is 43 screen pixels: keep Windows' button strip the same height.
function syncTitlebar() {
  if (!win || win.isDestroyed() || typeof win.setTitleBarOverlay !== 'function' || process.platform === 'darwin') return;
  const height = Math.max(24, Math.round(TITLEBAR.height * win.webContents.getZoomFactor()));
  try { win.setTitleBarOverlay({ ...titlebarNow, height }); } catch {}
}
handle('win:titlebar', (color, symbolColor) => {
  if (/^#[0-9a-f]{6}$/i.test(color || '')) {
    titlebarNow.color = color;
    titlebarNow.symbolColor = /^#[0-9a-f]{6}$/i.test(symbolColor || '') ? symbolColor : TITLEBAR.symbolColor;
    syncTitlebar();
  }
  return true;
});

// ---------- updates ----------
// The installed app (Meadow-Setup) checks GitHub Releases for a newer version. It asks before
// downloading, downloads in the background, and installs only when you click Restart (or the next
// time you close Meadow). The portable exe and the source version don't update themselves.
const UPDATE_EVERY_MS = 30 * 1000; // background check every 30 s (reads the release feed, not the rate-limited API)
let updater = null;
const upd = { state: 'idle', current: app.getVersion(), version: null, notes: null, releaseDate: null, progress: null, error: null, reason: null, manual: false, superseded: null };
function updSend() { if (win && !win.isDestroyed()) win.webContents.send('update', { ...upd }); }
function updSet(patch) { Object.assign(upd, patch); updSend(); }
function notesText(n) {
  if (!n) return null;
  const raw = Array.isArray(n) ? n.map(x => x.note || '').join('\n') : String(n);
  // The release page holds "What's new" (one line per change) and a download table. GitHub sends it as HTML:
  // keep only the What's new list, as short plain lines.
  const text = raw.replace(/<\/(li|p|h\d|tr)>|<br\s*\/?>/gi, '\n').replace(/<li[^>]*>/gi, '\n- ').replace(/<[^>]+>/g, '')
    .replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;/g, "'");
  const m = text.match(/what['’]s new[ \t]*\n([\s\S]*?)(?=\n\s*(download|full changelog|new contributors)\b|$)/i);
  if (!m) return null; // an older release page with only the download table: nothing useful to show
  const lines = m[1].split('\n').map(l => l.replace(/^[\s*•-]+/, '').replace(/[*_`]/g, '').trim()).filter(Boolean); // every change, not just the first few: the dialog scrolls
  return lines.length ? lines.map(l => `• ${l}`).join('\n') : null;
}
function setupUpdater() {
  const testFeed = !app.isPackaged && process.env.MEADOW_UPDATE_FEED; // for testing from the source folder
  if (!app.isPackaged && !testFeed) { upd.state = 'unsupported'; upd.reason = 'source'; return; }
  // macOS only installs signed updates, and the Mac builds aren't signed: Mac users download the new .dmg
  if (process.platform !== 'win32') { upd.state = 'unsupported'; upd.reason = 'mac'; return; }
  if (process.env.PORTABLE_EXECUTABLE_DIR) { upd.state = 'unsupported'; upd.reason = 'portable'; return; }
  try {
    ({ autoUpdater: updater } = require('electron-updater'));
  } catch (e) { upd.state = 'unsupported'; upd.reason = 'missing'; return; }
  updater.autoDownload = false;          // ask first
  updater.autoInstallOnAppQuit = true;   // a downloaded update installs when you close Meadow
  updater.allowPrerelease = false;
  updater.logger = null;
  if (testFeed) { updater.forceDevUpdateConfig = true; updater.setFeedURL({ provider: 'generic', url: testFeed }); }
  // While a downloaded update waits for a restart, Meadow keeps checking. If an even newer release comes out,
  // the waiting one is dropped and you're asked about the newest, so you only restart and update once.
  updater.on('checking-for-update', () => { if (upd.state !== 'ready' && upd.state !== 'available') updSet({ state: 'checking', error: null }); }); // a quiet re-check keeps the button as it is
  updater.on('update-available', info => {
    if (upd.state === 'ready') {
      if (info.version === upd.version) return; // the one already downloaded
      updater.autoInstallOnAppQuit = false;    // don't install the older one when Meadow closes
      updSet({ state: 'available', superseded: upd.version, version: info.version, notes: notesText(info.releaseNotes), releaseDate: info.releaseDate || null, manual: false });
      return;
    }
    if (upd.state === 'available' && info.version === upd.version && !upd.manual) return; // same one: don't ask again every 30 s
    updSet({ state: 'available', version: info.version, notes: notesText(info.releaseNotes), releaseDate: info.releaseDate || null });
  });
  updater.on('update-not-available', () => { if (upd.state !== 'ready' && upd.state !== 'available') updSet({ state: 'none' }); });
  let lastSent = 0;
  updater.on('download-progress', p => {
    upd.state = 'downloading';
    upd.progress = { percent: p.percent, transferred: p.transferred, total: p.total, bytesPerSecond: p.bytesPerSecond };
    if (Date.now() - lastSent > 400 || p.percent >= 100) { lastSent = Date.now(); updSend(); }
  });
  updater.on('update-downloaded', info => { updater.autoInstallOnAppQuit = true; updSet({ state: 'ready', version: info.version, progress: null, superseded: null }); });
  updater.on('error', e => {
    const msg = String((e && e.message) || e).split('\n')[0].slice(0, 200);
    // a failed background check stays quiet; a failed download or a check you asked for is shown
    if (upd.state === 'ready' || (upd.state === 'available' && !upd.manual)) return; // a failed background check doesn't undo a finished download
    updSet({ state: upd.state === 'downloading' ? 'available' : 'error', error: /\b40[134]\b|Unable to find latest version|No published versions/i.test(msg) ? "Couldn't find a published Meadow release on GitHub. (Updates need a public release at github.com/CodePraisy/Meadow.)" : /ENOTFOUND|ENETUNREACH|EAI_AGAIN|ETIMEDOUT|ECONNRESET|net::/i.test(msg) ? "Couldn't reach the update server. Check your internet connection and try again." : msg });
  });
  setTimeout(() => checkForUpdates(false), 10000);
  setInterval(() => checkForUpdates(false), UPDATE_EVERY_MS);
}
async function checkForUpdates(manual) {
  if (!updater) return { ...upd };
  if (['checking', 'downloading'].includes(upd.state)) return { ...upd };
  if (!manual && store.settings().autoUpdateCheck === false) return { ...upd };
  upd.manual = !!manual;
  try { await updater.checkForUpdates(); } catch (e) { /* reported through the 'error' event */ }
  return { ...upd };
}
handle('update:status', () => ({ ...upd }));
handle('update:check', () => checkForUpdates(true));
handle('update:download', () => {
  if (!updater) throw new Error('Updates work in the installed version of Meadow.');
  if (upd.state !== 'available') throw new Error('There is no update to download.');
  updSet({ state: 'downloading', progress: { percent: 0, transferred: 0, total: 0, bytesPerSecond: 0 }, error: null });
  updater.downloadUpdate().catch(() => { /* reported through the 'error' event */ });
  return { ...upd };
});
handle('update:install', async () => {
  if (!updater || upd.state !== 'ready') throw new Error('The update has not finished downloading yet.');
  // one last look: if a newer release came out since the download, get that one instead of restarting twice
  try { await Promise.race([updater.checkForUpdates(), new Promise(r => setTimeout(r, 8000))]); } catch { /* offline: install what we have */ }
  if (upd.state !== 'ready') return { newer: true, ...upd };
  pauseAllTests();
  store.flushAll();
  // close, install quietly, and open Meadow again
  setImmediate(() => updater.quitAndInstall(true, true));
  return true;
});

// ---------- window & menu ----------

function send(cmd, arg) { if (win) win.webContents.send('menu', cmd, arg); }

// Meadow draws its own title bar, menus and keyboard shortcuts (renderer/ui.js, renderer/app.js),
// so there is no Windows menu bar. Copy / paste / undo still work in text boxes.
function buildMenu() {
  Menu.setApplicationMenu(null);
}

function createWindow() {
  win = new BrowserWindow({
    width: 1440,
    height: 920,
    minWidth: 900,
    minHeight: 600,
    title: 'Meadow',
    icon: path.join(__dirname, 'build', process.platform === 'win32' ? 'icon.ico' : 'icon.png'),
    // the top bar is the title bar: Windows draws only min/max/close over it, macOS its traffic lights
    ...(process.platform === 'darwin'
      ? { titleBarStyle: 'hiddenInset', trafficLightPosition: { x: 14, y: 16 } }
      : { titleBarStyle: 'hidden', titleBarOverlay: TITLEBAR }),
    backgroundColor: nativeTheme.shouldUseDarkColors ? '#0b1120' : '#f5f7fb',
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      plugins: true // built-in PDF viewer for notes
    }
  });
  win.setMenuBarVisibility(false);
  win.webContents.on('did-finish-load', syncTitlebar); // zoom is remembered between runs
  win.webContents.on('zoom-changed', () => setTimeout(syncTitlebar, 50));
  win.loadFile(path.join(__dirname, 'renderer', 'index.html'));
  win.webContents.setWindowOpenHandler(({ url }) => {
    if (/^https?:\/\//i.test(url)) shell.openExternal(url);
    return { action: 'deny' };
  });
  win.webContents.on('will-navigate', (e, url) => {
    if (!url.startsWith('file://') || !url.includes('/renderer/index.html')) {
      e.preventDefault();
      if (/^https?:\/\//i.test(url)) shell.openExternal(url);
    }
  });
  win.on('closed', () => { win = null; });
}

const gotLock = app.requestSingleInstanceLock();
if (!gotLock) app.quit();
else {
  app.on('second-instance', () => { if (win) { if (win.isMinimized()) win.restore(); win.focus(); } });
  app.whenReady().then(() => {
    store.init(app.getPath('userData'));
    buildMenu();
    createWindow();
    setupUpdater();
  });
  app.on('before-quit', () => { pauseAllTests(); store.flushAll(); });
  app.on('window-all-closed', () => { pauseAllTests(); store.flushAll(); app.quit(); });
}
