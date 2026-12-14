'use strict';
// Reading passages (SAT style): the passage on the left, the question on the right, with a divider you can drag.
// Select text in the passage and press Highlight (or Ctrl+Shift+H) to mark it; highlights are kept per question.

const PASSAGE_SPLIT_KEY = 'meadow-passage-split';
const HL_COLORS = [['yellow', 'Yellow'], ['green', 'Green'], ['blue', 'Blue'], ['pink', 'Pink'], ['erase', 'Eraser: select highlighted text to unhighlight just that part']];
let hlColor = localStorage.getItem('meadow-hl-color') || 'yellow';
function passageHlKey(q) { return state.bank ? `meadow-hl|${state.bank.id}|${q.id}` : null; }

// Inline Markdown for numbered lines: **bold**, *italic*, `code`, plus escaping.
function passageInline(t) {
  const esc = String(t).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  return esc.replace(/\*\*(.+?)\*\*/g, '<b>$1</b>').replace(/(^|[^*])\*(?!\s)(.+?)\*/g, '$1<i>$2</i>').replace(/`([^`]+)`/g, '<code>$1</code>');
}

function buildPassageText(q) {
  if (!q.passageLineNumbers) return md(q.passage, q.passageBaseUrl || q.baseUrl);
  // one source line = one numbered line; every 5th number shown, like printed reading tests
  const box = h('div', { class: 'passage-lines' });
  String(q.passage).replace(/\r\n/g, '\n').split('\n').forEach((line, i) => {
    const n = i + 1;
    const row = h('div', { class: 'pl' + (line.trim() ? '' : ' blank') }, h('span', { class: 'pl-n', 'aria-hidden': 'true' }, n % 5 === 0 ? String(n) : ''));
    const txt = h('span', { class: 'pl-t' }); txt.innerHTML = passageInline(line) || '&nbsp;';
    row.append(txt); box.append(row);
  });
  return box;
}

function withPassage(q, body) {
  if (!q.passage) return body;
  const text = h('div', { class: 'passage-text' }, buildPassageText(q));
  const key = passageHlKey(q);
  const saved = key && localStorage.getItem(key);
  if (saved) text.innerHTML = saved; // keeps your highlights from last time
  const store = () => { if (key) { if (text.querySelector('.hl')) localStorage.setItem(key, text.innerHTML); else localStorage.removeItem(key); } syncClear(); };
  // highlights can be undone (Ctrl+Z) and redone (Ctrl+Y)
  let hlSnap = text.innerHTML;
  const hlTo = html => { text.innerHTML = html; hlSnap = html; store(); };
  const save = () => {
    const now = text.innerHTML, before = hlSnap;
    if (now !== before && typeof recordUndo === 'function') recordUndo({ label: 'highlight', el: text, undo: () => hlTo(before), redo: () => hlTo(now) });
    hlSnap = now; store();
  };
  const syncClear = () => { if (typeof clearBtn !== 'undefined') clearBtn.disabled = !text.querySelector('mark.hl'); };
  const highlight = () => {
    const sel = window.getSelection();
    if (!sel || sel.isCollapsed || !text.contains(sel.anchorNode) || !text.contains(sel.focusNode)) { toast('Select some text in the passage first.'); return; }
    const range = sel.getRangeAt(0);
    // wrap every text node in the selection, so highlights can cross bold text and paragraphs
    const walker = document.createTreeWalker(range.commonAncestorContainer.nodeType === 3 ? range.commonAncestorContainer.parentNode : range.commonAncestorContainer, NodeFilter.SHOW_TEXT);
    const nodes = [];
    while (walker.nextNode()) { const n = walker.currentNode; if (range.intersectsNode(n) && n.textContent.trim() && !n.parentElement.closest('.pl-n')) nodes.push(n); }
    for (const n of nodes) {
      let start = n === range.startContainer ? range.startOffset : 0, end = n === range.endContainer ? range.endOffset : n.textContent.length;
      if (end <= start) continue;
      let node = n;
      if (start > 0) node = node.splitText(start);
      if (end - start < node.textContent.length) node.splitText(end - start);
      const m = node.parentElement.closest('mark.hl');
      if (hlColor === 'erase') { // take just the selected part out of its highlight
        if (!m) continue;
        const kids = [...m.childNodes], at = kids.indexOf(node);
        const part = list => { if (!list.length) return null; const c = m.cloneNode(false); c.append(...list); return c; };
        const before = part(kids.slice(0, at)), after = part(kids.slice(at + 1));
        m.replaceWith(...[before, node, after].filter(Boolean));
        continue;
      }
      if (m) {
        if (m.textContent === node.textContent) { m.className = `hl hl-${hlColor}`; continue; } // recolour a whole highlight
        const kids = [...m.childNodes], at = kids.indexOf(node);
        const part = list => { if (!list.length) return null; const c = m.cloneNode(false); c.append(...list); return c; };
        const mid = h('mark', { class: `hl hl-${hlColor}` }); m.replaceWith(...[part(kids.slice(0, at)), mid, part(kids.slice(at + 1))].filter(Boolean)); mid.append(node);
        continue;
      }
      const mark = h('mark', { class: `hl hl-${hlColor}` }); node.replaceWith(mark); mark.append(node);
    }
    sel.removeAllRanges();
    text.normalize();
    save();
  };
  // click a highlight to remove it
  text.addEventListener('click', e => {
    const m = e.target.closest('mark.hl');
    if (!m || !window.getSelection().isCollapsed) return;
    m.replaceWith(...m.childNodes); text.normalize(); save();
  });
  const swatchNow = h('span', { class: `hl-swatch hl-${hlColor}` });
  const hlLabel = h('span', null, hlColor === 'erase' ? 'Unhighlight' : 'Highlight');
  const clearBtn = h('button', { type: 'button', class: 'btn btn-outline btn-sm passage-clear', title: 'Remove every highlight in this passage',
    onclick: () => { text.querySelectorAll('mark.hl').forEach(m => m.replaceWith(...m.childNodes)); text.normalize(); save(); } },
    h('span', { class: 'clear-x', 'aria-hidden': 'true' }, '×'), 'Clear all');
  const pane = h('section', { class: 'passage-pane', 'aria-label': 'Passage' },
    h('div', { class: 'passage-head' }, h('span', { class: 'passage-title' }, q.passageTitle || 'Passage'), h('span', { class: 'grow' }),
      h('button', { type: 'button', class: 'btn btn-outline btn-sm passage-hl-btn', title: 'Highlight the selected text (Ctrl+Shift+H). Click a highlight to remove it.', onmousedown: e => e.preventDefault(), onclick: highlight }, swatchNow, hlLabel),
      h('span', { class: 'hl-colors', role: 'radiogroup', 'aria-label': 'Highlight colour' }, HL_COLORS.map(([c, name]) => h('button', {
        type: 'button', class: `hl-pick hl-${c}` + (c === hlColor ? ' on' : ''), title: c === 'erase' ? name : `${name} (picks the colour and highlights any selected text)`, role: 'radio', 'aria-checked': String(c === hlColor), 'data-c': c,
        onmousedown: e => e.preventDefault(),
        onclick: e => {
          hlColor = c; localStorage.setItem('meadow-hl-color', c);
          e.currentTarget.parentElement.querySelectorAll('.hl-pick').forEach(b => { b.classList.toggle('on', b.dataset.c === c); b.setAttribute('aria-checked', String(b.dataset.c === c)); });
          swatchNow.className = `hl-swatch hl-${c}`;
          hlLabel.textContent = c === 'erase' ? 'Unhighlight' : 'Highlight';
          const sel = window.getSelection();
          if (sel && !sel.isCollapsed && text.contains(sel.anchorNode)) highlight();
        }
      }))),
      clearBtn,
      h('button', { type: 'button', class: 'btn btn-outline btn-sm passage-close', title: 'Hide the passage', 'aria-label': 'Hide the passage', onclick: () => setOpen(false) }, '×')),
    text);
  pane._highlight = highlight;
  syncClear();
  const bar = h('div', { class: 'passage-resizer', title: 'Drag to resize. Double-click to reset.', role: 'separator', 'aria-orientation': 'vertical' });
  const openBtn = h('button', { type: 'button', class: 'btn btn-outline btn-sm passage-open', title: 'Show the passage again', onclick: () => setOpen(true) }, '◧ Show Passage');
  const wrap = h('div', { class: 'passage-split' }, pane, bar, h('div', { class: 'passage-q' }, openBtn, ...body.childNodes));
  // the passage can be closed to give the questions the whole width, and opened again
  function setOpen(on) {
    wrap.classList.toggle('passage-closed', !on);
    localStorage.setItem('meadow-passage-closed', on ? '' : '1');
    if (!on) pane.querySelectorAll('audio').forEach(a => a.pause());
  }
  if (localStorage.getItem('meadow-passage-closed')) wrap.classList.add('passage-closed');
  body.classList.add('has-passage');
  body.append(wrap);
  const setSplit = f => { wrap.style.setProperty('--pas', `${Math.round(Math.min(0.75, Math.max(0.25, f)) * 1000) / 10}%`); };
  setSplit(+localStorage.getItem(PASSAGE_SPLIT_KEY) || 0.5);
  bar.addEventListener('dblclick', () => { localStorage.removeItem(PASSAGE_SPLIT_KEY); setSplit(0.5); });
  bar.addEventListener('mousedown', e => {
    e.preventDefault();
    const r = wrap.getBoundingClientRect();
    const startX = e.clientX, startW = pane.getBoundingClientRect().width;
    bar.classList.add('dragging');
    const move = ev => {
      if (ev.buttons === 0) return up(); // the button was let go outside the window
      const f = (startW + ev.clientX - startX) / r.width;
      setSplit(f); localStorage.setItem(PASSAGE_SPLIT_KEY, String(Math.min(0.75, Math.max(0.25, f))));
    };
    const up = () => { bar.classList.remove('dragging'); window.removeEventListener('mousemove', move); window.removeEventListener('mouseup', up); };
    window.addEventListener('mousemove', move); window.addEventListener('mouseup', up);
  });
  return body;
}

document.addEventListener('keydown', e => {
  if (!(e.ctrlKey || e.metaKey) || !e.shiftKey || e.key.toLowerCase() !== 'h') return;
  const pane = document.querySelector('.passage-pane');
  if (!pane) return;
  e.preventDefault(); pane._highlight();
});
