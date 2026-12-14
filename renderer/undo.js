// Undo / redo (Ctrl+Z, Ctrl+Y or Ctrl+Shift+Z) for things that aren't text boxes: saved graph points, picked
// choices and dropdowns, crossed-out choices, drag-into-order parts and passage highlights.
// Text, math and code boxes keep their own built-in undo while you're typing in them.
'use strict';

const undoStack = [], redoStack = [];
let undoBusy = false; // true while an undo/redo is being applied, so it isn't recorded again

// entry: { label, undo(), redo(), el }  el: when it leaves the page (another question), the entry is skipped
function recordUndo(entry) {
  if (undoBusy) return;
  undoStack.push(entry);
  if (undoStack.length > 300) undoStack.shift();
  redoStack.length = 0;
}

function runUndo(redo) {
  const from = redo ? redoStack : undoStack, to = redo ? undoStack : redoStack;
  while (from.length) {
    const e = from.pop();
    if (e.el && !e.el.isConnected) continue;
    undoBusy = true;
    try { (redo ? e.redo : e.undo)(); } catch { continue; } finally { undoBusy = false; }
    to.push(e);
    if (typeof toast === 'function') toast(`${redo ? 'Redo' : 'Undo'}: ${e.label}`);
    return true;
  }
  return false;
}

const isTyping = t => !!t && (t.isContentEditable || !!(t.closest && t.closest('math-field, .monaco-editor, textarea'))
  || (t.tagName === 'INPUT' && !['radio', 'checkbox', 'button', 'range', 'submit', 'reset'].includes(t.type)));

document.addEventListener('keydown', e => {
  if (!(e.ctrlKey || e.metaKey) || e.altKey) return;
  const k = String(e.key).toLowerCase();
  const redo = k === 'y' || (k === 'z' && e.shiftKey);
  if (k !== 'z' && k !== 'y') return;
  if (isTyping(document.activeElement)) return; // the box's own undo
  if (runUndo(redo)) { e.preventDefault(); e.stopPropagation(); }
}, true);

// ---- picked choices (radio / checkbox) and dropdowns, anywhere in an answer ----
const groupOf = inp => inp.name ? [...document.querySelectorAll(`input[name="${CSS.escape(inp.name)}"]`)] : [inp];
const snapGroup = els => els.map(x => x.checked);
let pending = null; // the state just before a click or key changes it

function remember(target) {
  const lab = target.closest && target.closest('label');
  const inp = target.matches && target.matches('input[type=radio], input[type=checkbox]') ? target : lab && lab.querySelector('input[type=radio], input[type=checkbox]');
  if (inp) { const els = groupOf(inp); pending = { kind: 'check', els, before: snapGroup(els) }; return; }
  const fbtn = target.closest && target.closest('.fselect');
  const sel = fbtn && fbtn.previousElementSibling;
  if (sel && sel.tagName === 'SELECT') pending = { kind: 'select', sel, before: sel.value };
}
document.addEventListener('pointerdown', e => { if (!undoBusy) remember(e.target); }, true);
document.addEventListener('keydown', e => { if (!undoBusy && (e.key === ' ' || e.key.startsWith('Arrow') || e.key === 'Enter')) remember(document.activeElement || e.target); }, true);

function applyChecks(els, state) {
  els.forEach((x, i) => { x.checked = state[i]; });
  els.forEach(x => x.dispatchEvent(new Event('change', { bubbles: true })));
}
document.addEventListener('change', e => {
  if (undoBusy || !pending) return;
  const t = e.target;
  if (pending.kind === 'check' && pending.els.includes(t)) {
    const { els, before } = pending, after = snapGroup(els);
    pending = null;
    if (after.every((v, i) => v === before[i])) return;
    recordUndo({ label: 'choice', el: t, undo: () => applyChecks(els, before), redo: () => applyChecks(els, after) });
  } else if (pending.kind === 'select' && pending.sel === t) {
    const { sel, before } = pending, after = sel.value;
    pending = null;
    if (before === after) return;
    const set = v => { sel.value = v; if (sel._fancy) sel._fancy.sync(); sel.dispatchEvent(new Event('change', { bubbles: true })); };
    recordUndo({ label: 'dropdown', el: sel, undo: () => set(before), redo: () => set(after) });
  }
}, true);
