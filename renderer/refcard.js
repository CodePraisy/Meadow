'use strict';
// Quick Reference card for coding questions: a Markdown note from the bank shown under the prompt, with its
// "## " sections as tabs down the side. Click the header to fold it away, or detach it into a floating window
// you can drag, resize and shrink. Layout choices are remembered.
const REF_KEY = 'meadow-ref';
function refPrefs() { try { return JSON.parse(localStorage.getItem(REF_KEY)) || {}; } catch { return {}; } }
function saveRefPrefs(p) { localStorage.setItem(REF_KEY, JSON.stringify({ ...refPrefs(), ...p })); }

function refNotes() { return (state.notes || []).filter(n => !n.missing && /\.(md|markdown)$/i.test(n.path)); }
const BUILTIN = 'Meadow cheat sheets';
const refLabel = n => n.name.replace(/\.(md|markdown)$/i, '');
// Only sheets that fit this question: the bank's chosen sheet, the bank's own reference-style notes, and
// built-in sheets for the question's subject (Java DSA on a Java question, Multivariable on a calc bank).
function relevantRefNotes() {
  const list = refNotes();
  const q = state.qv && state.qv.question;
  const lang = q && q.code ? String(q.code.language || '').toLowerCase() : '';
  const want = state.bank && state.bank.referenceSheet && String(state.bank.referenceSheet).toLowerCase().replace(/\.md$/, '');
  const wanted = want && want !== 'none' ? (list.find(n => refLabel(n).toLowerCase() === want) || list.find(n => refLabel(n).toLowerCase().includes(want))) : null;
  if (isLocked()) return wanted ? [wanted] : []; // during a test: only the sheet the bank allows
  const subject = [state.bank && state.bank.title, state.bank && state.bank.description, q && q.topic, q && q.title].join(' ').toLowerCase();
  const fits = n => {
    const name = n.name.toLowerCase();
    if (name.startsWith('java')) return lang === 'java';
    if (name.startsWith('python')) return lang === 'python';
    if (name.startsWith('multivariable')) return /calc|multivariable|vector|gradient|integral|derivative/.test(subject);
    return false;
  };
  const own = list.filter(n => n.group !== BUILTIN && /reference|quick ?ref|cheat|formula|api/i.test(n.name));
  own.sort((a, b) => (/reference|quick ?ref/i.test(b.name) ? 1 : 0) - (/reference|quick ?ref/i.test(a.name) ? 1 : 0));
  const out = [];
  for (const n of [wanted, ...own, ...list.filter(n => n.group === BUILTIN && fits(n))]) if (n && !out.includes(n)) out.push(n);
  return out;
}
function pickRefNote() {
  const list = relevantRefNotes();
  const p = refPrefs();
  return list.find(n => n.path === p.note) || list[0] || null;
}

// "## Math" ... -> [{ title, body }]. Uses ### when the note has no ##. Text before the first heading becomes "Overview".
function refSections(text) {
  const lines = String(text).replace(/\r\n/g, '\n').split('\n');
  const level = lines.some(l => /^##\s/.test(l)) ? '##' : lines.some(l => /^###\s/.test(l)) ? '###' : null;
  if (!level) return [{ title: 'Reference', body: text }];
  const out = [];
  let cur = { title: 'Overview', body: [] };
  let fence = false;
  for (const l of lines) {
    if (/^\s*(```|~~~)/.test(l)) fence = !fence;
    if (!fence && l.startsWith(level + ' ')) {
      out.push(cur);
      cur = { title: l.slice(level.length + 1).replace(/[#*_`]/g, '').trim(), body: [] };
    } else if (!(cur.title === 'Overview' && !out.length && /^#\s/.test(l))) cur.body.push(l); // skip the note's # title
  }
  out.push(cur);
  return out.map(s => ({ title: s.title, body: s.body.join('\n').trim() })).filter(s => s.body || s.title !== 'Overview');
}

function removeRefFloat() { document.getElementById('refFloat')?.remove(); }

// Put the card in `slot` (inside the question), or float it if it was detached last time.
function mountRefCard(slot) {
  removeRefFloat();
  if (state.bank && String(state.bank.referenceSheet).toLowerCase() === 'none') return;
  const note = pickRefNote();
  if (!note || (isLocked() && !(state.bank && state.bank.referenceInTest))) return;
  const prefs = refPrefs();
  const card = h('section', { class: 'refcard' + (prefs.collapsed ? ' collapsed' : ''), 'aria-label': 'Quick reference' });
  const tabs = h('nav', { class: 'ref-tabs' });
  const content = h('div', { class: 'ref-content' });
  const list = relevantRefNotes();
  const picker = list.length > 1 ? h('select', { class: 'ref-pick', title: 'Switch reference sheet', onclick: e => e.stopPropagation() },
    list.map(n => h('option', { value: n.path, selected: n.path === note.path }, refLabel(n)))) : null;
  if (picker) picker.addEventListener('change', () => { saveRefPrefs({ note: picker.value }); mountRefCard(slot); });
  const floating = () => card.classList.contains('floating');
  const detachBtn = h('button', { type: 'button', class: 'icon-btn ghost ref-btn', onclick: e => { e.stopPropagation(); setFloating(!floating()); } });
  const foldBtn = h('button', { type: 'button', class: 'icon-btn ghost ref-btn ref-fold', title: 'Fold away', onclick: e => { e.stopPropagation(); fold(); } }, '⌃');
  const head = h('div', { class: 'ref-head', title: 'Click to fold or unfold' },
    h('span', { class: 'ref-title' }, 'Quick Reference'), picker ? picker : h('span', { class: 'ref-note muted' }, refLabel(note)),
    h('span', { class: 'grow' }), detachBtn, foldBtn);
  card.append(head, h('div', { class: 'ref-body' }, tabs, content));
  const placeholder = h('div', { class: 'ref-placeholder' }, 'Quick reference is in its own window. ',
    h('button', { type: 'button', class: 'btn btn-link btn-sm', onclick: () => setFloating(false) }, 'Put it back here'));

  function fold() {
    card.classList.toggle('collapsed');
    saveRefPrefs({ collapsed: card.classList.contains('collapsed') });
    if (floating()) place();
  }
  head.addEventListener('click', e => { if (!head.dataset.dragged) fold(); delete head.dataset.dragged; });

  function place() {
    const p = refPrefs();
    const w = Math.min(p.w || 620, window.innerWidth - 40), ht = Math.min(p.h || 420, window.innerHeight - 80);
    card.style.width = `${w}px`; card.style.height = card.classList.contains('collapsed') ? '' : `${ht}px`;
    card.style.left = `${Math.max(8, Math.min(p.x ?? window.innerWidth - w - 40, window.innerWidth - 120))}px`;
    card.style.top = `${Math.max(topbarBottom() + 8, Math.min(p.y ?? 120, window.innerHeight - 50))}px`;
  }
  function setFloating(on) {
    saveRefPrefs({ floating: on });
    if (on) {
      card.classList.add('floating'); card.id = 'refFloat';
      document.body.append(card); place();
      slot.replaceChildren(placeholder);
    } else {
      card.classList.remove('floating'); card.removeAttribute('id');
      card.style.cssText = '';
      slot.replaceChildren(card);
    }
    detachBtn.textContent = on ? '⇲' : '⇱';
    detachBtn.title = on ? 'Put it back under the question' : 'Detach into a window you can move and resize';
  }
  // drag the floating window by its header
  head.addEventListener('mousedown', e => {
    if (!floating() || e.button !== 0 || e.target.closest('button, select')) return;
    e.preventDefault();
    const r = card.getBoundingClientRect();
    const dx = e.clientX - r.left, dy = e.clientY - r.top;
    let moved = false;
    const move = ev => {
      moved = true;
      card.style.left = `${Math.max(0, Math.min(ev.clientX - dx, window.innerWidth - 80))}px`;
      card.style.top = `${Math.max(topbarBottom() + 8, Math.min(ev.clientY - dy, window.innerHeight - 40))}px`;
    };
    const up = () => {
      window.removeEventListener('mousemove', move); window.removeEventListener('mouseup', up);
      if (moved) { head.dataset.dragged = '1'; saveRefPrefs({ x: parseFloat(card.style.left), y: parseFloat(card.style.top) }); }
    };
    window.addEventListener('mousemove', move); window.addEventListener('mouseup', up);
  });
  // remember the size after resizing the floating window
  new ResizeObserver(() => {
    if (!floating() || card.classList.contains('collapsed') || !card.isConnected) return;
    saveRefPrefs({ w: Math.round(card.offsetWidth), h: Math.round(card.offsetHeight) });
  }).observe(card);
  setFloating(!!prefs.floating);

  meadow.readNote(note.path).then(r => {
    const secs = refSections(r.content);
    const tabKey = refPrefs().tabs || {};
    let cur = Math.min(tabKey[note.path] || 0, secs.length - 1);
    const show = i => {
      cur = i;
      [...tabs.children].forEach((b, j) => b.classList.toggle('active', j === i));
      content.replaceChildren(...(secs.length > 1 && secs[i].title !== 'Overview' ? [h('h3', { class: 'ref-sec-title' }, secs[i].title)] : []), md(secs[i].body || '_Nothing here yet._', r.baseUrl));
      content.scrollTop = 0;
      saveRefPrefs({ tabs: { ...(refPrefs().tabs || {}), [note.path]: i } });
    };
    tabs.replaceChildren(...secs.map((s, i) => h('button', { type: 'button', class: 'ref-tab', onclick: () => show(i) }, s.title)));
    card.classList.toggle('single', secs.length < 2);
    show(cur);
  }).catch(() => { content.replaceChildren(h('div', { class: 'muted' }, "Couldn't open this note.")); });
}
