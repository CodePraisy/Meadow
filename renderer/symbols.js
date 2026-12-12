// Symbols side panel: click a symbol to type it into the box you were last typing in
// (answer boxes, follow-up box, notes search, or a code editor). Toggle with Ctrl+M or the Σ button.
'use strict';

const SYMBOL_GROUPS = [
  { name: 'Greek', items: 'α β γ δ ε ζ η θ ι κ λ μ ν ξ π ρ σ τ υ φ χ ψ ω Γ Δ Θ Λ Ξ Π Σ Φ Ψ Ω'.split(' ') },
  { name: 'Operators', items: ['+', '−', '×', '·', '÷', '±', '∓', '^', '²', '³', '⁻¹', '√', '∛', '|', '‖', '!', '°', '′', '″'] },
  { name: 'Functions', fn: true, items: ['sin', 'cos', 'tan', 'sec', 'csc', 'cot', 'sin⁻¹', 'cos⁻¹', 'tan⁻¹', 'sinh', 'cosh', 'tanh', 'ln', 'log', 'exp', 'sqrt', 'abs'] },
  { name: 'Vectors', items: [{ s: '⟨ ⟩', ins: '⟨⟩', back: 1 }, 'î', 'ĵ', 'k̂', '×', '·', { s: '‖v‖', ins: '‖‖', back: 1 }, '⊥', '∥', { s: 'v⃗', ins: '⃗', title: 'combining arrow: type a letter, then this' }, { s: 'x̂', ins: '̂', title: 'combining hat: type a letter, then this' }] },
  { name: 'Calculus', items: ['∂', '∇', '∫', '∬', '∭', '∮', '∯', '∑', '∏', '∞', 'lim', '→', 'Δ', 'dx', 'dy', 'dz', 'dA', 'dV', 'dS', 'dt', 'dr', 'dθ', 'dρ', 'dφ'] },
  { name: 'Relations', items: ['=', '≠', '≈', '≡', '<', '>', '≤', '≥', '∝', '⇒', '⇔', '↦', '∴'] },
  { name: 'Sets & logic', items: ['∈', '∉', '⊂', '⊆', '∪', '∩', '∅', 'ℝ', 'ℝ²', 'ℝ³', 'ℕ', 'ℤ', 'ℚ', 'ℂ', '∀', '∃', '¬', '∧', '∨'] },
  { name: 'Super / subscript', items: ['⁰', '¹', '²', '³', '⁴', '⁵', '⁶', '⁷', '⁸', '⁹', '⁺', '⁻', 'ⁿ', '₀', '₁', '₂', '₃', '₄', '₅', '₆', '₇', '₈', '₉', 'ₓ', 'ᵢ', 'ⱼ', 'ₙ'] },
  { name: 'Fractions & more', items: ['½', '⅓', '⅔', '¼', '¾', 'ℓ', 'ℏ', 'ℯ', '…', '⋯', '⋮', '∘', '★', '✓'] }
];

let symbolsPanel = null;
let symbolTarget = null; // last focused text box (or Monaco editor)

document.addEventListener('focusin', e => {
  const t = e.target;
  if (!t || (symbolsPanel && symbolsPanel.contains(t))) return;
  if (t.closest && t.closest('.monaco-editor')) { symbolTarget = t; return; }
  if (t.tagName === 'MATH-FIELD') { symbolTarget = t; return; }
  if (t.matches && t.matches('textarea, input[type=text], input[type=search], input:not([type]), [contenteditable=true]')) symbolTarget = t;
});

function insertSymbol(text, back = 0) {
  const ae = document.activeElement;
  let t = symbolTarget;
  if (!t || !t.isConnected) t = ae && ae.matches && ae.matches('textarea, input[type=text]') && !(symbolsPanel && symbolsPanel.contains(ae)) ? ae : null;
  if (!t || !t.isConnected) t = document.querySelector('#view [data-blank]') || document.querySelector('[data-blank]');
  if (!t) { toast('Click in an answer box first, then pick a symbol.'); return; }
  symbolTarget = t;
  const mon = t.closest('.monaco-editor');
  if (mon) {
    const ed = (state.editors || []).map(e => e.editor).find(e => e.getContainerDomNode().contains(t));
    if (ed) { ed.focus(); ed.trigger('symbols', 'type', { text }); }
    return;
  }
  if (t.tagName === 'MATH-FIELD') { t.focus(); t.insert(text, { format: 'ascii-math' }); t.dispatchEvent(new Event('input', { bubbles: true })); return; }
  t.focus();
  if (t.isContentEditable) { document.execCommand('insertText', false, text); return; }
  const start = t.selectionStart ?? t.value.length, end = t.selectionEnd ?? start;
  t.setRangeText(text, start, end, 'end');
  if (back) t.setSelectionRange(t.selectionStart - back, t.selectionStart - back);
  t.dispatchEvent(new Event('input', { bubbles: true }));
}

function buildSymbolsPanel() {
  const body = h('div', { class: 'sym-body' });
  for (const g of SYMBOL_GROUPS) {
    const grid = h('div', { class: 'sym-grid' + (g.fn ? ' fn' : '') });
    for (const it of g.items) {
      const o = typeof it === 'string' ? { s: it } : it;
      let ins = o.ins ?? o.s, back = o.back ?? 0;
      if (g.fn) { ins = `${o.s}()`; back = 1; }
      const b = h('button', { class: 'sym', title: o.title || (g.fn ? `${o.s}( )` : o.s) }, o.s);
      b.addEventListener('mousedown', e => e.preventDefault()); // keep focus in the answer box
      b.addEventListener('click', () => insertSymbol(ins, back));
      grid.append(b);
    }
    body.append(h('details', { class: 'sym-group', open: !['Relations', 'Sets & logic', 'Fractions & more'].includes(g.name) },
      h('summary', null, g.name), grid));
  }
  body.append(h('details', { class: 'sym-group' }, h('summary', null, 'Typing math without the panel'),
    h('div', { class: 'sym-tips' },
      h('div', null, h('code', null, 'x^2'), ' or ', h('code', null, 'x²'), ' powers · ', h('code', null, 'sqrt(x)'), ' or ', h('code', null, '√x')),
      h('div', null, h('code', null, 'pi'), ' → π · ', h('code', null, 'theta'), ' → θ · ', h('code', null, 'rho'), ', ', h('code', null, 'phi')),
      h('div', null, h('code', null, '2xy'), ' means 2·x·y · ', h('code', null, 'sin^2(x)'), ', ', h('code', null, 'sin⁻¹(x)')),
      h('div', null, 'Vectors: ', h('code', null, '<1, 2, 3>'), ', ', h('code', null, '⟨1,2,3⟩'), ' or ', h('code', null, 'i + 2j + 3k')),
      h('div', null, 'Planes: ', h('code', null, 'z = 2x + 3y - 1'), ' (any equivalent form counts)'),
      h('div', null, 'Math boxes show a live preview, so you can check that it reads what you meant.'))));

  const head = h('div', { class: 'sym-head' }, h('b', { class: 'grow' }, 'Σ Symbols'),
    h('span', { class: 'muted small' }, 'Ctrl+M'),
    h('button', { class: 'icon-btn ghost', title: 'Close (Ctrl+M)', onclick: toggleSymbols }, icon('close')));
  const panel = h('div', { class: 'sym-panel' }, head, body);

  // drag by the header
  head.addEventListener('mousedown', e => {
    if (e.target.closest('button')) return;
    const r = panel.getBoundingClientRect();
    const dx = e.clientX - r.left, dy = e.clientY - r.top;
    const move = ev => {
      panel.style.left = Math.max(0, Math.min(window.innerWidth - 80, ev.clientX - dx)) + 'px';
      panel.style.top = Math.max(0, Math.min(window.innerHeight - 40, ev.clientY - dy)) + 'px';
      panel.style.right = 'auto';
    };
    const up = () => { document.removeEventListener('mousemove', move); document.removeEventListener('mouseup', up); };
    document.addEventListener('mousemove', move); document.addEventListener('mouseup', up);
    e.preventDefault();
  });
  return panel;
}

function toggleSymbols(force) {
  const show = typeof force === 'boolean' ? force : !(symbolsPanel && !symbolsPanel.hidden);
  if (show && !symbolsPanel) { symbolsPanel = buildSymbolsPanel(); document.body.append(symbolsPanel); }
  if (symbolsPanel) symbolsPanel.hidden = !show;
  const btn = document.getElementById('symbolsBtn');
  if (btn) btn.classList.toggle('active', show);
}

document.addEventListener('keydown', e => {
  if ((e.ctrlKey || e.metaKey) && !e.shiftKey && !e.altKey && e.key.toLowerCase() === 'm') { e.preventDefault(); toggleSymbols(); }
});

// Typing "pi", "sqrt" or "cbrt" turns into π, √ or ∛ (not inside a longer word like "spin"). Keeps the caret in place.
// Returns true when it changed the box.
const AUTO_SYMBOLS = { pi: 'π', sqrt: '√', cbrt: '∛' };
function autoSymbols(el) {
  const v = el.value;
  if (!/pi|sqrt|cbrt/i.test(v)) return false;
  const caret = el.selectionStart ?? v.length;
  let shift = 0;
  const out = v.replace(/(^|[^A-Za-z])(pi|sqrt|cbrt)(?![A-Za-z])/gi, (all, pre, word, at) => {
    const sym = AUTO_SYMBOLS[word.toLowerCase()];
    if (at + all.length <= caret) shift += word.length - sym.length;
    return pre + sym;
  });
  if (out === v) return false;
  el.value = out;
  el.setSelectionRange(caret - shift, caret - shift);
  return true;
}

// Roots: √ ∛ ∜, or a superscript index before √ for any other (⁵√32). The index can be changed with ↑/↓ right
// after the root sign, or with the − / + chip under an answer box.
const SUP_DIGITS = '⁰¹²³⁴⁵⁶⁷⁸⁹';
function rootSign(deg) {
  return deg === 2 ? '√' : deg === 3 ? '∛' : deg === 4 ? '∜' : [...String(deg)].map(d => SUP_DIGITS[d]).join('') + '√';
}
// Every root sign in the text: { start, end, deg }. A superscript after a number or letter (x²√3) is a power, not an index.
function rootsIn(v) {
  const found = [];
  const re = /[⁰¹²³⁴⁵⁶⁷⁸⁹]*√|∛|∜/g;
  let m;
  while ((m = re.exec(v))) {
    let start = m.index, txt = m[0];
    const sup = txt.length > 1 && txt.endsWith('√');
    if (sup && start > 0 && /[A-Za-z0-9)\]}⟩!.π°'_]/.test(v[start - 1])) { start += txt.length - 1; txt = '√'; }
    const deg = txt === '∛' ? 3 : txt === '∜' ? 4 : txt === '√' ? 2 : +[...txt.slice(0, -1)].map(c => SUP_DIGITS.indexOf(c)).join('');
    found.push({ start, end: start + txt.length, deg });
  }
  return found;
}
// The root the caret belongs to: right after its sign (or its opening bracket), else the nearest one before the caret.
function rootNearCaret(el, strict) {
  const roots = rootsIn(el.value);
  const c = el.selectionStart ?? el.value.length;
  const at = roots.find(r => c === r.end || (c === r.end + 1 && el.value[r.end] === '('));
  if (at || strict) return at || null;
  return roots.filter(r => r.end <= c).pop() || roots[0] || null;
}
function setRootIndex(el, r, deg) {
  deg = Math.max(2, Math.min(99, deg));
  const sign = rootSign(deg);
  const caret = el.selectionStart ?? el.value.length;
  el.focus();
  el.setSelectionRange(r.start, r.end);
  if (!document.execCommand('insertText', false, sign)) { el.value = el.value.slice(0, r.start) + sign + el.value.slice(r.end); el.dispatchEvent(new Event('input', { bubbles: true })); }
  const shift = sign.length - (r.end - r.start);
  const pos = caret >= r.end ? caret + shift : caret <= r.start ? caret : r.start + sign.length;
  el.setSelectionRange(pos, pos);
  return deg;
}
// ↑ / ↓ right after a root sign changes its index (in answer boxes and the calculator).
document.addEventListener('keydown', e => {
  if ((e.key !== 'ArrowUp' && e.key !== 'ArrowDown') || e.ctrlKey || e.metaKey || e.altKey || e.shiftKey) return;
  const el = e.target;
  if (!el || el.tagName !== 'INPUT' || el.disabled || el.readOnly || !el.dataset.roots) return;
  const r = rootNearCaret(el, true);
  if (!r) return;
  e.preventDefault(); e.stopImmediatePropagation();
  setRootIndex(el, r, r.deg + (e.key === 'ArrowUp' ? 1 : -1));
}, true);

// Live preview under math / number boxes.
function mathPreview(field, opts) {
  const out = h('div', { class: 'math-preview' });
  // Root index chip: ∛ − 3 + (shown even while the formula isn't finished)
  const rootChip = () => {
    const reviewing = typeof state !== 'undefined' && state.qv && state.qv.state && state.qv.state.finished;
    const rt = !field.disabled && !field.readOnly && !reviewing ? rootNearCaret(field) : null;
    if (rt) {
      const step = d => h('button', {
        type: 'button', class: 'root-step', title: d > 0 ? 'Higher root (↑)' : 'Lower root (↓)', disabled: rt.deg + d < 2 || rt.deg + d > 99,
        onmousedown: e => e.preventDefault(),
        onclick: () => { const cur = rootNearCaret(field); if (cur) setRootIndex(field, cur, cur.deg + d); }
      }, d > 0 ? '+' : '−');
      out.append(h('span', { class: 'frac-chip root-chip', title: 'Which root: 2 is a square root, 3 a cube root. ↑ / ↓ right after the root sign also changes it.' },
        h('span', { class: 'frac-ab' }, rootSign(rt.deg)), 'Root', step(-1), h('b', null, String(rt.deg)), step(1)));
    }
  };
  const update = () => {
    const r = MeadowMath.preview(field.value, opts || {});
    out.classList.toggle('err', !r.ok);
    out.innerHTML = '';
    if (!r.ok) { out.textContent = '⚠ ' + r.error; rootChip(); return; }
    if (r.tex && !sameAsTyped(r.tex, field.value)) { // nothing new to show for e.g. "1"
      const m = h('span', { class: 'math-preview-tex' });
      try { m.innerHTML = katex.renderToString(r.tex, { throwOnError: false, output: 'html' }); } catch { m.textContent = field.value; }
      out.append(m);
    }
    // Convert to fraction: 0.75 -> 3/4, 11.73333 -> 176/15
    const reviewing = typeof state !== 'undefined' && state.qv && state.qv.state && state.qv.state.finished;
    const f = !field.disabled && !field.readOnly && !reviewing ? MeadowMath.toFractions(field.value) : null;
    if (f) {
      const label = f.changes.length === 1 ? `${f.changes[0].from} → ${f.changes[0].to}` : f.changes.map(c => c.to).join(', ');
      out.append(h('button', {
        type: 'button', class: 'frac-chip', title: 'Replace the decimal with the exact fraction (Ctrl+Z undoes it)',
        onmousedown: e => e.preventDefault(),
        onclick: () => {
          field.focus();
          field.select();
          if (!document.execCommand('insertText', false, f.text)) { field.value = f.text; field.dispatchEvent(new Event('input', { bubbles: true })); }
          toast(`Converted to ${f.changes.map(c => c.to).join(', ')}`);
        }
      }, h('span', { class: 'frac-ab' }, 'a/b'), `Convert to fraction: ${label}`));
    }
    rootChip();
  };
  field.dataset.roots = '1';
  field.addEventListener('input', update);
  field.addEventListener('keyup', e => { if (e.key.startsWith('Arrow') || e.key === 'Home' || e.key === 'End') update(); });
  field.addEventListener('click', update);
  update();
  return out;
}

// true when the rendered math would look just like the typed text (plain numbers, single letters)
function sameAsTyped(tex, typed) {
  return tex.replace(/\s|\\,/g, '') === String(typed).replace(/\s/g, '');
}

// A submitted math/number answer: shown once, as rendered math when that reads better than the
// raw text (hover shows what was typed), otherwise as the typed text.
function answerDisplay(v, opts) {
  const r = MeadowMath.preview(v, opts || {});
  if (r.ok && r.tex && !sameAsTyped(r.tex, v)) {
    const m = mathTex(v, opts);
    if (m) { m.title = `You typed: ${v}`; m.classList.add('math-answer'); return m; }
  }
  return h('code', { style: { fontSize: '15px' } }, v);
}

function mathTex(src, opts) {
  const r = MeadowMath.preview(src, opts || {});
  if (!r.ok || !r.tex) return null;
  try { const s = h('span', { class: 'math-render' }); s.innerHTML = katex.renderToString(r.tex, { throwOnError: false, output: 'html' }); return s; } catch { return null; }
}
