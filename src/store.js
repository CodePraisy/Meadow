// Small JSON persistence for settings and per-bank progress (in the app's userData folder).
'use strict';
const fs = require('fs');
const path = require('path');

let baseDir = null;
const cache = new Map();
const timers = new Map();

function init(dir) {
  baseDir = dir;
  fs.mkdirSync(path.join(baseDir, 'progress'), { recursive: true });
}

function fileFor(key) {
  return key === 'settings' ? path.join(baseDir, 'settings.json') : path.join(baseDir, 'progress', `${key}.json`);
}

function load(key, fallback) {
  if (cache.has(key)) return cache.get(key);
  let v = fallback;
  try { v = JSON.parse(fs.readFileSync(fileFor(key), 'utf8')); } catch { /* new file */ }
  cache.set(key, v);
  return v;
}

function flush(key) {
  clearTimeout(timers.get(key));
  timers.delete(key);
  const f = fileFor(key);
  const tmp = f + '.tmp';
  fs.writeFileSync(tmp, JSON.stringify(cache.get(key), null, 1), 'utf8');
  fs.renameSync(tmp, f);
}

function save(key, value, immediate) {
  cache.set(key, value);
  clearTimeout(timers.get(key));
  if (immediate) flush(key);
  else timers.set(key, setTimeout(() => flush(key), 400));
}

// Forget a progress file completely (used when a test attempt is thrown away).
function remove(key) {
  clearTimeout(timers.get(key));
  timers.delete(key);
  cache.delete(key);
  try { fs.unlinkSync(fileFor(key)); } catch { /* never written */ }
}

function flushAll() {
  for (const key of [...timers.keys()]) flush(key);
}

function settings() {
  return load('settings', { recent: [], notes: {}, editorFontSize: 14, theme: 'system' });
}

function progress(bankId) {
  return load(bankId, { questions: {} });
}

function questionProgress(bankId, qid) {
  const p = progress(bankId);
  if (!p.questions[qid]) p.questions[qid] = { draft: null, submissions: [], best: null, seed: Math.floor(Math.random() * 1e9), revealed: false };
  return p.questions[qid];
}

module.exports = { init, load, save, remove, flushAll, settings, progress, questionProgress };
