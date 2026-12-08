// Meadow test helper for JavaScript. Automatically copied next to your tests when grading.
//
//   const { test, assertEqual } = require('./grader');
//   const { add } = require('./solution');
//   test('Small test', 5, () => assertEqual(3, add(1, 2)));
'use strict';
const util = require('util');

const realWrite = process.stdout.write.bind(process.stdout);
const queue = [];
let running = false;

function emit(rec) { realWrite('##MEADOW##' + JSON.stringify(rec) + '\n'); }

class Failure extends Error {}

function fail(msg) { throw new Failure(msg); }
const show = v => { const s = util.inspect(v, { depth: 4, breakLength: Infinity }); return s.length > 400 ? s.slice(0, 400) + '...' : s; };

function describe(e) {
  if (e instanceof Failure || (e && e.name === 'AssertionError')) return e.message || 'Assertion failed';
  const frames = String(e && e.stack || e).split('\n').filter(l => !/grader\.js|node:internal/.test(l)).slice(0, 7);
  return frames.join('\n');
}

async function runOne({ name, points, fn, partial, timeout }) {
  let out = '';
  const capture = chunk => { out += String(chunk); return true; };
  process.stdout.write = capture;
  const origErr = process.stderr.write;
  process.stderr.write = capture;
  const start = Date.now();
  let rec;
  try {
    const v = await Promise.race([
      Promise.resolve().then(fn),
      new Promise((_, rej) => setTimeout(() => rej(new Failure(`Timed out after ${timeout} ms`)), timeout))
    ]);
    const frac = partial ? Math.max(0, Math.min(1, Number(v) || 0)) : 1;
    rec = { name, points: points * frac, maxPoints: points, passed: frac >= 0.9999, message: frac >= 0.9999 ? '' : `Partial credit: ${Math.round(frac * 100)}%` };
  } catch (e) {
    rec = { name, points: 0, maxPoints: points, passed: false, message: describe(e) };
  }
  process.stdout.write = realWrite;
  process.stderr.write = origErr;
  emit({ ...rec, output: out, ms: Date.now() - start });
}

async function drain() {
  if (running) return;
  running = true;
  while (queue.length) await runOne(queue.shift());
  running = false;
}

function test(name, points, fn, timeout = 5000) { queue.push({ name, points, fn, partial: false, timeout }); setImmediate(drain); }
function partial(name, points, fn, timeout = 5000) { queue.push({ name, points, fn, partial: true, timeout }); setImmediate(drain); }

function assertEqual(expected, actual, message) {
  if (!util.isDeepStrictEqual(expected, actual)) {
    const m = `Expected ${show(expected)} but got ${show(actual)}`;
    fail(message ? `${message}\n${m}` : m);
  }
}
function assertTrue(c, message = 'Condition was false') { if (!c) fail(message); }
function assertClose(expected, actual, tol = 1e-6) { if (!(Math.abs(expected - actual) <= tol)) fail(`Expected ${expected} (±${tol}) but got ${actual}`); }
function assertSameElements(expected, actual) {
  const key = a => (a || []).map(x => JSON.stringify(x)).sort().join('|');
  if (!Array.isArray(actual) || key(expected) !== key(actual)) fail(`Expected ${show(expected)} (any order) but got ${show(actual)}`);
}
function assertThrows(fn) { try { fn(); } catch { return; } fail('Expected an error to be thrown'); }

module.exports = { test, partial, fail, assertEqual, assertTrue, assertClose, assertSameElements, assertThrows };
