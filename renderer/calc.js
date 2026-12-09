// Calculator side panel. The bank (or a section / question) picks the calculator: "advanced" (default,
// scientific), "basic" (four-function) or "none". Toggle with Ctrl+J or the calculator button in the top bar.
// Its expression, answer, memory and history stay put while you move between questions or hide the panel,
// and are kept per bank (localStorage) so a reload doesn't lose them.
'use strict';
/* global MeadowCalc, katex, state, h, icon, toast, askConfirm, toggleMenu, menuEl */

const CALC_UI_KEY = 'meadow-calc-ui';
const calcUi = Object.assign({ open: false, width: 340, compact: false, angle: 'deg', frac: false }, readJson(CALC_UI_KEY));
const calc = { bankId: null, ans: 0, memory: null, last: null, error: null, history: [], histPos: -1, draft: '', mode: null };
let calcEls = null;      // panel elements, built on first open
let calcTarget = null;   // the answer box (or code editor) a result goes into

function readJson(k) { try { return JSON.parse(localStorage.getItem(k)) || {}; } catch { return {}; } }
function saveCalcUi() { try { localStorage.setItem(CALC_UI_KEY, JSON.stringify(calcUi)); } catch { /* full */ } }
function calcKey() { return `meadow-calc-${calc.bankId}`; }
function saveCalc() {
  if (!calc.bankId) return;
  const data = { ans: calc.ans, memory: calc.memory, last: calc.last, history: calc.history.slice(0, 60), draft: calcEls ? calcEls.input.value : calc.draft };
  try { localStorage.setItem(calcKey(), JSON.stringify(data)); } catch { /* full */ }
}
function loadCalcFor(bankId) {
  if (calc.bankId === bankId) return;
  if (calc.bankId) saveCalc();
  calc.bankId = bankId;
  const d = readJson(calcKey());
  calc.ans = Number.isFinite(d.ans) ? d.ans : 0;
  calc.memory = Number.isFinite(d.memory) ? d.memory : null;
  calc.last = d.last && Number.isFinite(d.last.value) ? d.last : null;
  calc.history = Array.isArray(d.history) ? d.history.filter(x => x && Number.isFinite(x.value)) : [];
  calc.error = null;
  calc.histPos = -1;
  calc.draft = typeof d.draft === 'string' ? d.draft : '';
  if (calcEls) { calcEls.input.value = calc.draft; renderCalc(); }
}

// ---------------------------------------------------------------- which calculator is allowed here
function calcMode() {
  if (!state.bank || !['overview', 'question', 'notes'].includes(state.view)) return null;
  const q = state.view === 'question' && state.qv ? state.qv.question : null;
  return (q && q.calculator) || state.bank.calculator || 'advanced';
}
const CALC_NAMES = { advanced: 'Scientific', basic: 'Four-function', none: 'Not allowed' };

// Called whenever the view changes (from setActiveNav).
function syncCalc() {
  const mode = calcMode();
  const btn = document.getElementById('calcBtn');
  if (state.bank) loadCalcFor(state.bank.id);
  btn.hidden = !mode || mode === 'none';
  btn.classList.toggle('active', !!mode && mode !== 'none' && calcUi.open);
  const show = !!mode && mode !== 'none' && calcUi.open;
  if (show && !calcEls) buildCalc();
  document.getElementById('calc').hidden = !show;
  document.getElementById('calcResizer').hidden = !show;
  if (show && calc.mode !== mode) { calc.mode = mode; renderKeys(); renderCalc(); }
  if (show) updateInsertBtn();
}

function toggleCalc(force) {
  const mode = calcMode();
  if (!mode) { toast('Open a bank to use the calculator.'); return; }
  if (mode === 'none') {
    toast(state.view === 'question' && state.qv?.question.calculator === 'none' ? 'No calculator is allowed on this question.' : 'This test does not allow a calculator.', true);
    return;
  }
  calcUi.open = typeof force === 'boolean' ? force : !calcUi.open;
  saveCalcUi();
  syncCalc();
  if (calcUi.open) calcEls.input.focus();
}

// ---------------------------------------------------------------- building the panel
const KEYS_SCI = [
  ['sin', 'sin('], ['cos', 'cos('], ['tan', 'tan('], ['ln', 'ln(', 'Natural log'], ['log', 'log(', 'Log base 10. log(x, b) for base b'],
  ['sin⁻¹', 'sin⁻¹('], ['cos⁻¹', 'cos⁻¹('], ['tan⁻¹', 'tan⁻¹('], ['eˣ', 'e^(', 'e to a power'], ['10ˣ', '10^(', '10 to a power'],
  ['x²', '²', 'Square'], ['xʸ', '^', 'Power (^)'], ['√', '√(', 'Square root'], ['∛', '∛(', 'Cube root'], ['ʸ√x', 'root(', 'nth root: root(x, n)'],
  ['x⁻¹', '⁻¹', 'Reciprocal (1/x)'], ['x!', '!', 'Factorial'], ['|x|', 'abs(', 'Absolute value'], ['π', 'π'], ['e', 'e', "Euler's number"],
  ['EE', 'E', 'Scientific notation: 1.5E3 = 1500'], [',', ',', 'Separates numbers in log(x, b), root(x, n), nCr(n, r)'], ['°', '°', 'Degrees (converts when in RAD)'], ['nCr', 'nCr(', 'Combinations nCr(n, r)'], ['nPr', 'nPr(', 'Permutations nPr(n, r)']
];
const KEYS_MAIN = [
  ['(', '('], [')', ')'], ['%', '%', 'Percent: 10% = 0.1, and 50 + 10% = 55'], ['⌫', '@back', 'Backspace'], ['C', '@clear', 'Clear the entry (Esc)'],
  ['7', '7'], ['8', '8'], ['9', '9'], ['÷', '÷', 'Divide (/)'], ['Ans', 'Ans', 'The last answer'],
  ['4', '4'], ['5', '5'], ['6', '6'], ['×', '×', 'Multiply (*)'], ['±', '@neg', 'Make the number negative / positive'],
  ['1', '1'], ['2', '2'], ['3', '3'], ['−', '−', 'Subtract (-)'], ['=', '@eval', 'Calculate (Enter)'],
  ['0', '0'], ['.', '.'], ['+', '+']
];

function buildCalc() {
  const keyBtn = ([label, ins, title], cls) => {
    const b = h('button', { type: 'button', class: 'ck ' + (cls || ''), title: title || null, tabindex: '-1' }, label);
    b.addEventListener('mousedown', e => e.preventDefault()); // keep the caret where it is
    b.addEventListener('click', () => pressKey(ins));
    return b;
  };
  const els = {};
  els.mode = h('span', { class: 'calc-chip' });
  els.angle = h('div', { class: 'calc-seg', role: 'group', 'aria-label': 'Angle unit' },
    ['deg', 'rad'].map(a => h('button', { type: 'button', 'data-angle': a, title: a === 'deg' ? 'Trig in degrees' : 'Trig in radians', onclick: () => setAngle(a) }, a.toUpperCase())));
  els.compact = h('button', { class: 'icon-btn ghost', onclick: () => { calcUi.compact = !calcUi.compact; saveCalcUi(); renderCalc(); } });
  const more = h('button', { class: 'icon-btn ghost', title: 'More', 'aria-haspopup': 'menu' }, icon('menu'));
  more.addEventListener('click', () => toggleMenu(more, () => menuEl([
    { label: 'Copy the expression', icon: 'file', run: () => copyText(els.input.value || calc.last?.expr || '') },
    { label: calcUi.frac ? 'Show results as decimals' : 'Show results as fractions', icon: 'sigma', run: toggleFrac },
    { label: 'Clear history', icon: 'trash', run: clearHistory },
    '-',
    { label: 'Reset calculator…', icon: 'reload', run: resetCalc }
  ]), { align: 'right' }));
  const head = h('div', { class: 'calc-head' },
    h('span', { class: 'calc-title' }, icon('calc'), 'Calculator'), els.mode, h('span', { class: 'grow' }),
    els.compact, more,
    h('button', { class: 'icon-btn ghost', title: 'Hide the calculator (Ctrl+J)', onclick: () => toggleCalc(false) }, icon('close')));

  els.tex = h('div', { class: 'calc-tex', 'aria-hidden': 'true' });
  els.input = h('input', { type: 'text', class: 'calc-input', 'data-roots': '1', spellcheck: false, autocomplete: 'off', 'aria-label': 'Calculation. Enter to calculate, Up and Down for history', placeholder: 'Type a calculation', value: calc.draft });
  els.result = h('div', { class: 'calc-result', role: 'status', 'aria-live': 'polite' });
  els.copy = h('button', { class: 'btn btn-outline btn-sm', title: 'Copy the result', onclick: () => calc.last && copyText(resultText(true)) }, 'Copy');
  els.insert = h('button', { class: 'btn btn-primary btn-sm', onmousedown: e => e.preventDefault(), onclick: insertIntoAnswer }, icon('arrow'), 'Insert into answer');
  els.frac = h('button', { class: 'btn btn-outline btn-sm', title: 'Convert decimals to fractions (0.75 → 3/4, 11.733333 → 176/15); click again for decimals', 'aria-pressed': 'false', onclick: toggleFrac }, 'a/b');
  els.memVal = h('span', { class: 'calc-mem-val' });
  const display = h('div', { class: 'calc-display' }, h('div', { class: 'calc-top' }, els.angle, els.memVal, els.tex), els.input, els.result,
    h('div', { class: 'calc-actions' }, els.copy, els.frac, h('span', { class: 'grow' }), els.insert));

  const mem = h('div', { class: 'calc-mem' },
    [['MC', 'mc', 'Clear memory'], ['MR', 'mr', 'Recall memory'], ['M+', 'm+', 'Add to memory'], ['M−', 'm-', 'Subtract from memory'], ['MS', 'ms', 'Store in memory']]
      .map(([l, a, t]) => h('button', { type: 'button', class: 'ck mem', title: t, tabindex: '-1', onmousedown: e => e.preventDefault(), onclick: () => memory(a) }, l)));

  els.sci = h('div', { class: 'calc-keys sci' }, KEYS_SCI.map(k => keyBtn(k, 'fn')));
  els.main = h('div', { class: 'calc-keys main' }, KEYS_MAIN.map(k => keyBtn(k, k[1] === '@eval' ? 'eq' : /^[0-9.]$/.test(k[1]) ? 'num' + (k[1] === '0' ? ' zero' : '') : 'op')));
  els.keys = h('div', { class: 'calc-keypad' }, mem, els.sci, els.main);

  els.histCount = h('span', { class: 'muted small' });
  els.histList = h('ol', { class: 'calc-hist-list' });
  els.hist = h('details', { class: 'calc-hist', open: calcUi.histOpen !== false },
    h('summary', null, h('span', { class: 'grow' }, 'History ', els.histCount),
      h('button', { class: 'btn btn-link btn-sm', title: 'Clear history', onclick: e => { e.preventDefault(); clearHistory(); } }, 'Clear')),
    els.histList);
  els.hist.addEventListener('toggle', () => { calcUi.histOpen = els.hist.open; saveCalcUi(); });

  const panel = document.getElementById('calc');
  panel.append(head, display, els.keys, els.hist);
  panel.style.width = `${calcUi.width}px`;
  calcEls = els;

  els.input.addEventListener('beforeinput', onCalcBeforeInput);
  els.input.addEventListener('input', onCalcInput);
  els.input.addEventListener('keydown', onCalcKey);
  els.input.addEventListener('paste', () => setTimeout(onCalcInput));
  calcResizer();
}

// ---------------------------------------------------------------- input
const PRETTY = { '*': '×', '/': '÷', '-': '−' };
function onCalcInput() {
  const el = calcEls.input;
  if (/[*/-]/.test(el.value)) { // show × ÷ − as you type (same length, so the caret stays put)
    const a = el.selectionStart, b = el.selectionEnd;
    el.value = el.value.replace(/[*/-]/g, c => PRETTY[c]);
    el.setSelectionRange(a, b);
  }
  autoSymbols(el); // pi, sqrt, cbrt -> π √ ∛
  calc.error = null;
  calc.histPos = -1;
  renderCalc();
  saveCalcSoon();
}
const saveCalcSoon = (() => { let t; return () => { clearTimeout(t); t = setTimeout(saveCalc, 400); }; })();

// Right after a result, starting with an operator carries on from it (Ans), like a handheld calculator.
function continuesAnswer(text) { return /^[+*/^!%×÷²³]|^⁻¹/.test(text); }
function onCalcBeforeInput(e) {
  if (e.inputType !== 'insertText' || !e.data) return;
  const el = calcEls.input;
  if (el.value === '' && calc.last && continuesAnswer(e.data)) {
    e.preventDefault();
    insertCalcText('Ans' + e.data.replace(/[*/]/g, c => PRETTY[c]));
  } else if (e.data === '=') { e.preventDefault(); calcEval(); }
}

function onCalcKey(e) {
  if (e.ctrlKey || e.metaKey || e.altKey) return; // app shortcuts still work
  if (e.key === 'Enter') { e.preventDefault(); e.stopPropagation(); calcEval(); } else if (e.key === 'Escape') {
    e.preventDefault(); e.stopPropagation();
    if (calcEls.input.value) pressKey('@clear'); else calcEls.input.blur();
  } else if (e.key === 'ArrowUp' || e.key === 'ArrowDown') {
    if (!calc.history.length) return;
    e.preventDefault();
    if (calc.histPos === -1) calc.draft = calcEls.input.value;
    calc.histPos = Math.max(-1, Math.min(calc.history.length - 1, calc.histPos + (e.key === 'ArrowUp' ? 1 : -1)));
    calcEls.input.value = calc.histPos === -1 ? calc.draft : calc.history[calc.histPos].expr;
    const n = calcEls.input.value.length;
    calcEls.input.setSelectionRange(n, n);
    calc.error = null;
    renderCalc();
  }
  e.stopPropagation();
}

function insertCalcText(text) {
  const el = calcEls.input;
  const a = el.selectionStart ?? el.value.length, b = el.selectionEnd ?? a;
  el.focus();
  el.setRangeText(text, a, b, 'end');
  onCalcInput();
}

function pressKey(ins) {
  const el = calcEls.input;
  if (ins === '@eval') return calcEval();
  if (ins === '@clear') { el.value = ''; calc.error = null; el.focus(); onCalcInput(); return; }
  if (ins === '@back') {
    el.focus();
    let a = el.selectionStart ?? el.value.length;
    const b = el.selectionEnd ?? a;
    if (a === b) {
      // delete a whole function name or Ans at once ("sin⁻¹(", "Ans")
      const m = /(?:[a-zA-Z]+(?:⁻¹)?\(|[√∛]\(|Ans|⁻¹)$/.exec(el.value.slice(0, a));
      a = Math.max(0, a - (m ? m[0].length : 1));
    }
    el.setRangeText('', a, b, 'end');
    onCalcInput();
    return;
  }
  if (ins === '@neg') return toggleNegative();
  if (el.value === '' && calc.last && continuesAnswer(ins)) ins = 'Ans' + ins;
  insertCalcText(ins);
}

// ± : flip the sign of the number just before the caret (or start a negative number).
function toggleNegative() {
  const el = calcEls.input;
  el.focus();
  const pos = el.selectionEnd ?? el.value.length;
  const before = el.value.slice(0, pos);
  const m = /(\d*\.?\d+(?:E[+−-]?\d+)?|Ans|π|e|\))$/.exec(before);
  if (!m) { insertCalcText('−'); return; }
  let start = pos - m[0].length;
  if (m[0] === ')') { // flip a whole bracket: find its "("
    let depth = 0;
    for (let i = pos - 1; i >= 0; i--) {
      if (before[i] === ')') depth++;
      else if (before[i] === '(' && --depth === 0) { start = i; break; }
    }
    while (start > 0 && /[a-zA-Z⁻¹√∛]/.test(before[start - 1])) start--; // include a function name
  }
  const prev = el.value[start - 1];
  const prev2 = el.value[start - 2];
  if (prev === '−' && (start - 1 === 0 || /[(+−×÷^,]/.test(prev2))) {
    el.value = el.value.slice(0, start - 1) + el.value.slice(start);
    el.setSelectionRange(pos - 1, pos - 1);
  } else {
    el.value = el.value.slice(0, start) + '−' + el.value.slice(start);
    el.setSelectionRange(pos + 1, pos + 1);
  }
  onCalcInput();
}

// ---------------------------------------------------------------- evaluating
function calcEval() {
  const el = calcEls.input;
  const src = el.value.trim();
  if (!src) { if (calc.last) { calc.error = null; renderCalc(); } return null; }
  try {
    const r = MeadowCalc.evaluate(src, { angle: calcUi.angle, ans: calc.ans, mode: calc.mode });
    calc.ans = r.value;
    calc.last = { expr: r.closed, value: r.value, tex: r.tex };
    calc.error = null;
    if (calc.history[0]?.expr !== r.closed || calc.history[0]?.value !== r.value) calc.history.unshift({ expr: r.closed, value: r.value, tex: r.tex, angle: calcUi.angle });
    calc.history = calc.history.slice(0, 60);
    calc.histPos = -1;
    calc.draft = '';
    el.value = '';
    saveCalc();
    renderCalc();
    renderHistory();
    return r.value;
  } catch (e) {
    if (!(e instanceof MeadowCalc.CalcError)) throw e;
    calc.error = e.message;
    renderCalc();
    return null;
  }
}

function setAngle(a) {
  calcUi.angle = a;
  saveCalcUi();
  renderCalc();
}
function toggleFrac() {
  calcUi.frac = !calcUi.frac;
  saveCalcUi();
  renderCalc();
  renderHistory();
  if (calcUi.frac && calc.last && !Number.isInteger(calc.last.value) && !calcFraction(calc.last)) toast('This result has no exact fraction, so it stays a decimal.');
}

// The result as a fraction: a typed decimal that is a fraction (0.75 -> 3/4, 11.733333 -> 176/15, same rules as the
// answer boxes), or a calculated result that is one (1÷3 -> 1/3, π÷6 -> π/6). null when there is none.
const PLAIN_DECIMAL = /^\(?[-−]?\d*\.\d+\)?$/;
function decimalAsFraction(src) {
  const t = String(src || '').replace(/[()\s]/g, '').replace('−', '-');
  if (!PLAIN_DECIMAL.test(t) || typeof MeadowMath === 'undefined') return null;
  const f = MeadowMath.toFractions(t);
  if (!f) return null;
  const m = f.text.match(/^(-?)(\d+)\/(\d+)$/);
  return m ? { text: `${m[1] ? '−' : ''}${m[2]}/${m[3]}`, tex: `${m[1]}\\frac{${m[2]}}{${m[3]}}` } : null;
}
function calcFraction(last) {
  if (!last || !Number.isFinite(last.value) || Number.isInteger(last.value)) return null;
  return decimalAsFraction(last.expr) || MeadowCalc.fractionView(last.value);
}

function memory(op) {
  if (op === 'mc') { calc.memory = null; saveCalc(); renderCalc(); return; }
  if (op === 'mr') {
    if (calc.memory === null) { toast('The memory is empty.'); return; }
    insertCalcText(numberForInput(calc.memory));
    return;
  }
  let v = calc.last ? calc.last.value : null;
  if (calcEls.input.value.trim()) v = calcEval();
  if (v === null || v === undefined) { if (!calc.error) toast('Calculate something first.'); return; }
  calc.memory = op === 'ms' ? v : (calc.memory || 0) + (op === 'm+' ? v : -v);
  calc.memory = Number(calc.memory.toPrecision(15));
  saveCalc();
  renderCalc();
}

// A number to type into the calculator: negatives in brackets so "2×" + it still reads right.
function numberForInput(v) {
  const s = MeadowCalc.format(v);
  return s.startsWith('−') ? `(${s})` : s;
}

function resultText(ascii) {
  if (!calc.last) return '';
  const f = calcUi.frac ? calcFraction(calc.last) : null;
  if (f) return ascii ? f.text.replace(/−/g, '-') : f.text;
  return MeadowCalc.format(calc.last.value, ascii);
}

function clearHistory() { calc.history = []; calc.histPos = -1; saveCalc(); renderHistory(); }

async function resetCalc() {
  if (!await askConfirm({ title: 'Reset the calculator?', message: 'This clears the entry, the last answer (Ans), the memory and the history for this bank.', ok: 'Reset', danger: true })) return;
  calcEls.input.value = '';
  Object.assign(calc, { ans: 0, memory: null, last: null, error: null, history: [], histPos: -1, draft: '' });
  saveCalc();
  renderCalc();
  renderHistory();
  toast('Calculator reset');
}

// ---------------------------------------------------------------- copy / insert
async function copyText(text) {
  if (!text) return;
  try { await navigator.clipboard.writeText(text); } catch {
    const t = h('textarea', { style: { position: 'fixed', opacity: 0 } }, text);
    document.body.append(t); t.select(); document.execCommand('copy'); t.remove();
  }
  toast(`Copied ${text}`);
}

document.addEventListener('focusin', e => {
  const t = e.target;
  const v = document.getElementById('view');
  if (!t || !v || !v.contains(t)) return;
  if (t.closest && t.closest('.monaco-editor')) calcTarget = t.closest('.monaco-editor');
  else if (t.matches && t.matches('input[data-blank], textarea[data-blank]')) calcTarget = t;
  else return;
  updateInsertBtn();
});

function insertTarget() {
  if (calcTarget && calcTarget.isConnected && !calcTarget.disabled && !calcTarget.readOnly) return calcTarget;
  return document.querySelector('#view input[data-blank]:not([disabled]), #view textarea[data-blank]:not([disabled])') ||
    (state.editors && state.editors.length ? state.editors[0].editor.getContainerDomNode().querySelector('.monaco-editor') : null);
}
function updateInsertBtn() {
  if (!calcEls) return;
  const t = state.view === 'question' ? insertTarget() : null;
  const ok = !!t && !!calc.last && !(state.qv && state.qv.state.finished);
  calcEls.insert.disabled = !ok;
  calcEls.insert.title = !t ? 'This question has no box to type a number into' : !calc.last ? 'Calculate something first' : 'Type the result into the answer box you were last in';
}
function insertIntoAnswer() {
  const t = insertTarget();
  if (!t || !calc.last) return;
  const f = calcUi.frac ? calcFraction(calc.last) : null;
  const text = f ? f.text.replace(/−/g, '-') : MeadowCalc.forAnswer(calc.last.value);
  if (t.classList.contains('monaco-editor')) {
    const ed = (state.editors || []).map(x => x.editor).find(x => x.getContainerDomNode().contains(t));
    if (!ed || ed.getOption(window.monaco.editor.EditorOption.readOnly)) { toast('That file is read only.', true); return; }
    ed.focus();
    ed.trigger('calculator', 'type', { text });
  } else {
    t.focus();
    const a = t.selectionStart ?? t.value.length, b = t.selectionEnd ?? a;
    t.setRangeText(text, a, b, 'end');
    t.dispatchEvent(new Event('input', { bubbles: true }));
  }
  toast(`Inserted ${text}`);
}

// ---------------------------------------------------------------- rendering
function texHtml(tex) {
  try { return katex.renderToString(tex, { throwOnError: false, output: 'html' }); } catch { return ''; }
}

function renderKeys() {
  if (!calcEls) return;
  const sci = calc.mode === 'advanced';
  calcEls.sci.hidden = !sci;
  calcEls.angle.hidden = !sci;
  calcEls.mode.textContent = CALC_NAMES[calc.mode] || '';
  calcEls.mode.className = 'calc-chip ' + calc.mode;
  calcEls.mode.title = sci ? 'Scientific calculator: powers, roots, logs, trig, factorials, constants' : 'Four-function calculator: + − × ÷, %, brackets and Ans';
  document.getElementById('calc').classList.toggle('basic', !sci);
}

function renderCalc() {
  if (!calcEls) return;
  const els = calcEls;
  const src = els.input.value.trim();
  const sci = calc.mode === 'advanced';
  document.getElementById('calc').classList.toggle('compact', !!calcUi.compact);
  els.keys.hidden = !!calcUi.compact;
  els.compact.replaceChildren(icon(calcUi.compact ? 'keyboard' : 'chevron'));
  els.compact.title = calcUi.compact ? 'Show the keypad' : 'Hide the keypad (type with the keyboard)';
  els.angle.querySelectorAll('button').forEach(b => b.classList.toggle('on', b.dataset.angle === calcUi.angle));
  els.frac.classList.toggle('active', !!calcUi.frac);
  els.frac.setAttribute('aria-pressed', calcUi.frac ? 'true' : 'false');

  // the expression, as math
  let tex = null;
  if (src) tex = MeadowCalc.texOf(src, { mode: calc.mode });
  else if (calc.last) tex = calc.last.tex + '=';
  els.tex.innerHTML = tex ? texHtml(tex) : '';
  els.tex.classList.toggle('done', !src);

  // the result line
  els.result.replaceChildren();
  els.result.className = 'calc-result';
  if (calc.error) {
    els.result.classList.add('err');
    els.result.append(icon('alert'), calc.error);
  } else if (src) {
    let live = null;
    try { live = MeadowCalc.evaluate(src, { angle: calcUi.angle, ans: calc.ans, mode: calc.mode }).value; } catch { /* unfinished */ }
    els.result.classList.add('live');
    const lf = calcUi.frac && live !== null ? decimalAsFraction(src) || (Number.isInteger(live) ? null : MeadowCalc.fractionView(live)) : null;
    els.result.append(live === null ? '' : `= ${lf ? lf.text : MeadowCalc.format(live)}`);
  } else if (calc.last) {
    const f = calcUi.frac ? calcFraction(calc.last) : null;
    if (f) {
      const s = h('span', { class: 'calc-frac' }); s.innerHTML = texHtml(f.tex);
      els.result.append(s, h('span', { class: 'calc-approx' }, `≈ ${MeadowCalc.format(calc.last.value)}`));
    } else {
      els.result.append(MeadowCalc.format(calc.last.value));
      if (calcUi.frac && !Number.isInteger(calc.last.value)) els.result.append(h('span', { class: 'calc-approx' }, 'no exact fraction'));
    }
  } else els.result.append(h('span', { class: 'muted' }, '0'));
  els.copy.disabled = !calc.last;
  els.memVal.textContent = calc.memory === null ? '' : `M ${MeadowCalc.format(calc.memory)}`;
  els.memVal.hidden = calc.memory === null;
  els.memVal.title = calc.memory === null ? '' : 'Stored in memory';
  updateInsertBtn();
  if (!els.histList.childElementCount && calc.history.length) renderHistory();
}

function renderHistory() {
  if (!calcEls) return;
  const els = calcEls;
  els.histCount.textContent = calc.history.length ? `(${calc.history.length})` : '';
  els.histList.replaceChildren();
  if (!calc.history.length) { els.histList.append(h('li', { class: 'calc-hist-empty muted small' }, 'Your calculations show up here. Click one to edit it.')); return; }
  calc.history.forEach(item => {
    const expr = h('div', { class: 'h-expr' });
    expr.innerHTML = texHtml(item.tex || '');
    if (!expr.textContent) expr.textContent = item.expr;
    const recall = () => { calcEls.input.value = item.expr; calc.error = null; calcEls.input.focus(); const n = item.expr.length; calcEls.input.setSelectionRange(n, n); renderCalc(); };
    const li = h('li', { title: `${item.expr}${item.angle === 'rad' ? '  (radians)' : ''}\nClick to edit and reuse` },
      h('button', { class: 'h-main', type: 'button', onmousedown: e => e.preventDefault(), onclick: recall }, expr, h('div', { class: 'h-val' }, '= ', (calcUi.frac && calcFraction(item)?.text) || MeadowCalc.format(item.value))),
      h('div', { class: 'h-acts' },
        h('button', { class: 'icon-btn ghost', type: 'button', title: 'Use this result in the calculation', onmousedown: e => e.preventDefault(), onclick: () => insertCalcText(numberForInput(item.value)) }, icon('plus')),
        h('button', { class: 'icon-btn ghost', type: 'button', title: 'Copy this result', onclick: () => copyText(MeadowCalc.format(item.value, true)) }, icon('file'))));
    els.histList.append(li);
  });
}

// ---------------------------------------------------------------- resizing
function calcResizer() {
  const r = document.getElementById('calcResizer');
  const panel = document.getElementById('calc');
  r.addEventListener('mousedown', e => {
    e.preventDefault();
    r.classList.add('dragging');
    const right = panel.getBoundingClientRect().right;
    const move = ev => {
      calcUi.width = Math.round(Math.min(Math.max(right - ev.clientX, 270), Math.min(640, window.innerWidth - 380)));
      panel.style.width = `${calcUi.width}px`;
    };
    const up = () => { r.classList.remove('dragging'); window.removeEventListener('mousemove', move); window.removeEventListener('mouseup', up); saveCalcUi(); };
    window.addEventListener('mousemove', move);
    window.addEventListener('mouseup', up);
  });
  r.addEventListener('dblclick', () => { calcUi.width = 340; panel.style.width = '340px'; saveCalcUi(); });
}

// ---------------------------------------------------------------- shortcuts
document.getElementById('calcBtn').replaceChildren(icon('calc'));
document.getElementById('calcBtn').addEventListener('click', () => toggleCalc());
document.addEventListener('keydown', e => {
  if ((e.ctrlKey || e.metaKey) && !e.shiftKey && !e.altKey && e.key.toLowerCase() === 'j') {
    if (document.querySelector('.modal-back')) return;
    e.preventDefault();
    // Ctrl+J from inside the calculator hides it; from anywhere else it opens it (or jumps to it)
    if (calcUi.open && calcEls && !document.getElementById('calc').hidden && !calcEls.input.contains(document.activeElement) && document.activeElement !== calcEls.input) calcEls.input.focus();
    else toggleCalc();
  }
});
window.addEventListener('beforeunload', () => saveCalc());
