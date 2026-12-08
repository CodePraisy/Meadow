// Compiles and runs student code in a temp folder, and grades it with either a
// hidden test harness (tests/ folder + grader helper) or input/output tests.
'use strict';
const fs = require('fs');
const os = require('os');
const path = require('path');
const { spawn, spawnSync } = require('child_process');

const MARK = '##MEADOW##';
const MAX_OUTPUT = 256 * 1024;
const GRADER_DIR = path.join(__dirname, 'graders');

let pythonCmd = null;
function findPython() {
  if (pythonCmd) return pythonCmd;
  for (const c of [['python'], ['py', '-3'], ['python3']]) {
    try {
      const r = spawnSync(c[0], [...c.slice(1), '--version'], { encoding: 'utf8', windowsHide: true, timeout: 8000 });
      if (r.status === 0 && /Python 3/.test((r.stdout || '') + (r.stderr || ''))) { pythonCmd = c; return c; }
    } catch { /* try next */ }
  }
  pythonCmd = ['python'];
  return pythonCmd;
}

function listFiles(dir, exts) {
  const out = [];
  const walk = d => {
    for (const n of fs.readdirSync(d)) {
      const f = path.join(d, n);
      if (fs.statSync(f).isDirectory()) { if (n !== 'out') walk(f); } else if (exts.includes(path.extname(n).toLowerCase())) out.push(f);
    }
  };
  walk(dir);
  return out;
}

const exe = process.platform === 'win32' ? '.exe' : '';

// Each language: optional compile step, a run step, grader helper and default test entry.
const LANGS = {
  java: {
    compile: dir => ({ cmd: 'javac', args: ['-encoding', 'UTF-8', '-nowarn', '-d', 'out', ...listFiles(dir, ['.java']).map(f => path.relative(dir, f))] }),
    run: (dir, main) => ({ cmd: 'java', args: ['-Dfile.encoding=UTF-8', '-Dstdout.encoding=UTF-8', '-Dstderr.encoding=UTF-8', '-Xss16m', '-cp', 'out', main.replace(/\.java$/, '')] }),
    grader: 'Grader.java',
    entries: ['Tests', 'Test', 'Grade', 'Tester']
  },
  python: {
    compile: null,
    run: (dir, main) => { const p = findPython(); return { cmd: p[0], args: [...p.slice(1), '-X', 'utf8', '-u', main] }; },
    grader: 'grader.py',
    entries: ['tests.py', 'test.py', 'grade.py', 'test_solution.py']
  },
  javascript: {
    compile: null,
    run: (dir, main) => ({ cmd: process.execPath, args: [main], env: { ELECTRON_RUN_AS_NODE: '1' } }),
    grader: 'grader.js',
    entries: ['tests.js', 'test.js', 'grade.js']
  },
  c: {
    compile: dir => ({ cmd: 'gcc', args: ['-std=c11', '-O1', '-o', 'prog' + exe, ...listFiles(dir, ['.c']).map(f => path.relative(dir, f)), '-lm'] }),
    run: () => ({ cmd: path.join('.', 'prog' + exe), args: [] }),
    grader: null,
    entries: []
  },
  cpp: {
    compile: dir => ({ cmd: 'g++', args: ['-std=c++17', '-O1', '-o', 'prog' + exe, ...listFiles(dir, ['.cpp', '.cc']).map(f => path.relative(dir, f))] }),
    run: () => ({ cmd: path.join('.', 'prog' + exe), args: [] }),
    grader: null,
    entries: []
  }
};

function killTree(child) {
  if (!child || child.exitCode !== null) return;
  if (process.platform === 'win32') {
    try { spawnSync('taskkill', ['/pid', String(child.pid), '/T', '/F'], { windowsHide: true }); } catch { /* ignore */ }
  } else {
    try { child.kill('SIGKILL'); } catch { /* ignore */ }
  }
}

// Run a process, capture output, enforce timeout and output cap.
function exec(cmd, args, { cwd, input = '', timeout = 10, env = {} } = {}) {
  return new Promise(resolve => {
    const start = Date.now();
    let stdout = '', stderr = '', truncated = false, timedOut = false, settled = false;
    let child;
    try {
      const full = path.isAbsolute(cmd) || cmd.startsWith('.') ? path.resolve(cwd, cmd) : cmd;
      child = spawn(full, args, { cwd, env: { ...process.env, ...env }, windowsHide: true });
    } catch (e) {
      resolve({ code: -1, stdout: '', stderr: String(e.message), timedOut: false, spawnError: true, ms: 0 });
      return;
    }
    const cap = (cur, chunk) => {
      if (cur.length >= MAX_OUTPUT) { truncated = true; return cur; }
      const s = cur + chunk.toString('utf8');
      if (s.length > MAX_OUTPUT) { truncated = true; return s.slice(0, MAX_OUTPUT); }
      return s;
    };
    child.stdout.on('data', d => { stdout = cap(stdout, d); });
    child.stderr.on('data', d => { stderr = cap(stderr, d); });
    const timer = setTimeout(() => { timedOut = true; killTree(child); }, timeout * 1000);
    const finish = (code, spawnError) => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      if (truncated) stdout += '\n...[output truncated]';
      const nl = t => t.replace(/\r\n/g, '\n');
      resolve({ code, stdout: nl(stdout), stderr: nl(stderr), timedOut, truncated, spawnError: !!spawnError, ms: Date.now() - start });
    };
    child.on('error', e => {
      const msg = e.code === 'ENOENT'
        ? `Could not start "${cmd}". Is it installed and on your PATH?`
        : e.message;
      stderr += msg;
      finish(-1, true);
    });
    child.on('close', code => finish(code));
    if (input) child.stdin.write(input);
    child.stdin.end();
    child.stdin.on('error', () => { /* program closed stdin early */ });
  });
}

function makeTempDir() {
  return fs.mkdtempSync(path.join(os.tmpdir(), 'meadow-'));
}

function writeFiles(dir, files) {
  for (const [name, content] of Object.entries(files)) {
    const dest = path.join(dir, name);
    if (!dest.startsWith(dir)) continue; // no path escapes
    fs.mkdirSync(path.dirname(dest), { recursive: true });
    fs.writeFileSync(dest, content, 'utf8');
  }
}

function cleanup(dir) {
  setTimeout(() => { try { fs.rmSync(dir, { recursive: true, force: true }); } catch { /* ignore */ } }, 2000);
}

function tidy(text, dir) {
  if (!text) return '';
  const esc = s => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  return text
    .replace(new RegExp(esc(dir + path.sep), 'gi'), '')
    .replace(new RegExp(esc(dir.replace(/\\/g, '/') + '/'), 'gi'), '')
    .replace(new RegExp(esc(dir), 'gi'), '.');
}

async function compile(lang, dir, timeout) {
  const L = LANGS[lang];
  if (!L.compile) return { ok: true };
  const c = L.compile(dir);
  if (!c.args.some(a => /\.(java|c|cpp|cc)$/i.test(a))) return { ok: false, output: 'No source files to compile.' };
  const r = await exec(c.cmd, c.args, { cwd: dir, timeout: Math.max(30, timeout) });
  const output = tidy((r.stdout + r.stderr).trim(), dir);
  return { ok: r.code === 0 && !r.timedOut, output: r.timedOut ? 'Compilation timed out.' : output };
}

// "Run" button: compile everything in the workspace and run the main program.
async function runProgram(q, files, stdin) {
  const code = q.code;
  const L = LANGS[code.language];
  if (!L) return { error: `Language "${code.language}" is not supported.` };
  const dir = makeTempDir();
  try {
    writeFiles(dir, files);
    const comp = await compile(code.language, dir, code.timeout);
    if (!comp.ok) return { compileError: comp.output || 'Compilation failed.' };
    const r0 = L.run(dir, code.main);
    const r = await exec(r0.cmd, r0.args, { cwd: dir, input: stdin || '', timeout: code.timeout, env: r0.env });
    return {
      compileWarnings: comp.output || '',
      stdout: tidy(r.stdout, dir),
      stderr: tidy(r.stderr, dir),
      exitCode: r.code,
      timedOut: r.timedOut,
      ms: r.ms
    };
  } finally { cleanup(dir); }
}

function normalizeOutput(s, mode) {
  s = String(s ?? '').replace(/\r\n/g, '\n');
  if (mode === 'exact') return s;
  return s.split('\n').map(l => l.replace(/\s+$/, '')).join('\n').replace(/\n+$/, '').replace(/^\n+/, '');
}

function outputMatches(actual, expected, mode) {
  if (mode === 'regex') return new RegExp(expected, 'm').test(actual);
  if (mode === 'contains') return normalizeOutput(actual, 'trim').includes(normalizeOutput(expected, 'trim'));
  if (mode === 'tokens') return actual.trim().split(/\s+/).join(' ') === String(expected).trim().split(/\s+/).join(' ');
  if (mode === 'ignorecase') return normalizeOutput(actual).toLowerCase() === normalizeOutput(expected).toLowerCase();
  return normalizeOutput(actual, mode) === normalizeOutput(expected, mode);
}

function pickStudentFiles(code, files) {
  if (!code.gradedFiles) return { ...files };
  const out = {};
  for (const n of code.gradedFiles) if (files[n] !== undefined) out[n] = files[n];
  return out;
}

// Grade a code submission. Returns { score (0..1), earned, max, tests[], output, compileError }.
async function gradeCode(q, files) {
  const code = q.code;
  const L = LANGS[code.language];
  if (!L) return { score: 0, earned: 0, max: 0, tests: [], error: `Language "${code.language}" is not supported.` };
  const dir = makeTempDir();
  try {
    const hasHarness = Object.keys(code.testFiles).length > 0;
    if (hasHarness) {
      // Student files (only graded ones, if listed), then hidden test files on top, then grader helper.
      writeFiles(dir, pickStudentFiles(code, files));
      writeFiles(dir, code.testFiles);
      if (L.grader && !fs.existsSync(path.join(dir, L.grader))) {
        fs.copyFileSync(path.join(GRADER_DIR, L.grader), path.join(dir, L.grader));
      }
      const comp = await compile(code.language, dir, code.timeout);
      if (!comp.ok) {
        return { score: 0, earned: 0, max: code.totalTestPoints || 0, tests: [], compileError: comp.output || 'Compilation failed.' };
      }
      // Work out which file/class runs the tests
      let entry = code.testEntry;
      if (!entry) {
        const names = Object.keys(code.testFiles);
        if (code.language === 'java') {
          entry = L.entries.find(e => names.includes(`${e}.java`));
          if (!entry) {
            const withMain = names.find(n => n.endsWith('.java') && /static\s+void\s+main\s*\(/.test(code.testFiles[n]));
            entry = withMain ? path.basename(withMain, '.java') : null;
          }
        } else {
          entry = L.entries.find(e => names.includes(e)) || names.find(n => n !== L.grader && /\.(py|js)$/.test(n));
        }
      }
      if (!entry) return { score: 0, earned: 0, max: 0, tests: [], error: 'No test entry point found in tests/ (expected Tests.java / tests.py / tests.js).' };
      const r0 = L.run(dir, entry);
      const r = await exec(r0.cmd, r0.args, { cwd: dir, timeout: Math.max(code.timeout * 6, 60), env: r0.env });
      const tests = [];
      const printed = [];
      for (const line of r.stdout.replace(/\r\n/g, '\n').split('\n')) {
        const i = line.indexOf(MARK);
        if (i !== -1) {
          if (i > 0) printed.push(line.slice(0, i));
          try {
            const t = JSON.parse(line.slice(i + MARK.length));
            if (t.output) t.output = tidy(t.output, dir);
            if (t.message) t.message = tidy(t.message, dir);
            tests.push(t);
          } catch { printed.push(line); }
        } else printed.push(line);
      }
      let error = null;
      if (r.timedOut) error = `The tests did not finish within ${Math.max(code.timeout * 6, 60)} seconds (infinite loop?). Tests that did not run got 0 points.`;
      else if (r.spawnError) error = r.stderr;
      else if (r.code !== 0 && !tests.length) error = 'The test program crashed before reporting any results.';
      else if (r.code !== 0) error = 'The test program exited early (did your code call System.exit / exit()?). Tests that did not run got 0 points.';
      const earned = tests.reduce((s, t) => s + (Number(t.points) || 0), 0);
      let max = tests.reduce((s, t) => s + (Number(t.maxPoints) || 0), 0);
      if (code.totalTestPoints) max = Math.max(max, code.totalTestPoints);
      return {
        score: max > 0 ? Math.max(0, Math.min(1, earned / max)) : 0,
        earned, max, tests,
        output: tidy(printed.join('\n').replace(/\n+$/, ''), dir),
        stderr: tidy(r.stderr, dir),
        error
      };
    }

    // Input/output tests
    writeFiles(dir, files);
    const comp = await compile(code.language, dir, code.timeout);
    const max = code.ioTests.reduce((s, t) => s + t.points, 0);
    if (!comp.ok) return { score: 0, earned: 0, max, tests: [], compileError: comp.output || 'Compilation failed.' };
    const tests = [];
    for (const t of code.ioTests) {
      const r0 = L.run(dir, code.main);
      const r = await exec(r0.cmd, [...r0.args, ...t.args], { cwd: dir, input: t.input, timeout: code.timeout, env: r0.env });
      const actual = tidy(r.stdout, dir);
      const passed = !r.timedOut && outputMatches(actual, t.expected, t.match);
      let message = '';
      if (r.timedOut) message = `Timed out after ${code.timeout} s.`;
      else if (!passed) message = r.code !== 0 && r.stderr ? 'Program crashed:\n' + tidy(r.stderr, dir) : 'Output did not match the expected output.';
      tests.push({
        name: t.name, points: passed ? t.points : 0, maxPoints: t.points, passed, message,
        input: t.hidden ? null : t.input,
        expected: t.hidden ? null : t.expected,
        output: t.hidden && !passed ? '(hidden test)' : actual
      });
    }
    const earned = tests.reduce((s, t) => s + t.points, 0);
    return { score: max ? earned / max : 0, earned, max, tests, compileWarnings: comp.output || '' };
  } finally { cleanup(dir); }
}

function toolStatus() {
  const check = (cmd, args) => {
    try {
      const r = spawnSync(cmd, args, { encoding: 'utf8', windowsHide: true, timeout: 8000 });
      if (r.error) return null;
      return ((r.stdout || '') + (r.stderr || '')).split('\n')[0].trim() || 'available';
    } catch { return null; }
  };
  const py = findPython();
  return {
    java: check('javac', ['-version']),
    python: check(py[0], [...py.slice(1), '--version']),
    javascript: `Node ${process.versions.node} (built in)`,
    cpp: check('g++', ['--version']),
    c: check('gcc', ['--version'])
  };
}

module.exports = { runProgram, gradeCode, toolStatus, outputMatches };
