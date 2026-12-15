'use strict';
/* global meadow, monaco, renderMarkdown */

// ---------------------------------------------------------------- helpers
function h(tag, props, ...kids) {
  const el = document.createElement(tag);
  if (props) {
    for (const [k, v] of Object.entries(props)) {
      if (v === null || v === undefined || v === false) continue;
      if (k === 'class') el.className = v;
      else if (k === 'style' && typeof v === 'object') Object.assign(el.style, v);
      else if (k.startsWith('on') && typeof v === 'function') el.addEventListener(k.slice(2).toLowerCase(), v);
      else if (k === 'dataset') Object.assign(el.dataset, v);
      else if (typeof v === 'boolean' || k === 'value') el[k] = v;
      else el.setAttribute(k, v);
    }
  }
  for (const c of kids.flat(Infinity)) {
    if (c === null || c === undefined || c === false) continue;
    el.append(c instanceof Node ? c : String(c));
  }
  return el;
}
const $ = sel => document.querySelector(sel);
const view = $('#view');
const fmt = n => (Math.round(n * 100) / 100).toString();
const pct = s => `${Math.round((s || 0) * 100)}%`;
const LETTERS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
// the window itself never scrolls (only the panes inside it), so the top bar always stays put
window.addEventListener('scroll', () => { if (window.scrollY || window.scrollX) window.scrollTo(0, 0); });
document.addEventListener('scroll', e => { const r = document.scrollingElement; if (e.target === document && r && (r.scrollTop || r.scrollLeft)) { r.scrollTop = 0; r.scrollLeft = 0; } }, true);
const LANG_BY_EXT = { java: 'java', py: 'python', js: 'javascript', mjs: 'javascript', c: 'c', h: 'c', cpp: 'cpp', cc: 'cpp', hpp: 'cpp', json: 'json', md: 'markdown', txt: 'plaintext', csv: 'plaintext', html: 'html', css: 'css', sql: 'sql', xml: 'xml' };
const langOf = name => LANG_BY_EXT[(name.split('.').pop() || '').toLowerCase()] || 'plaintext';

function toast(msg, isError) {
  const t = $('#toast');
  t.textContent = msg;
  t.className = 'toast' + (isError ? ' error' : '');
  t.hidden = false;
  clearTimeout(toast.timer);
  toast.timer = setTimeout(() => { t.hidden = true; }, isError ? 6000 : 2600);
}

async function safely(fn) {
  try { return await fn(); } catch (e) { toast(e.message || String(e), true); console.error(e); return undefined; }
}

function debounce(fn, ms) {
  let t;
  return (...a) => { clearTimeout(t); t = setTimeout(() => fn(...a), ms); };
}

function timeAgo(iso) {
  const d = new Date(iso);
  return d.toLocaleString(undefined, { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' });
}

function scoreBadge(score, graded = true) {
  if (!graded) return h('span', { class: 'badge badge-secondary' }, 'saved, not graded');
  const cls = score >= 0.9999 ? 'badge-success' : score > 0 ? 'badge-warning' : 'badge-danger';
  return h('span', { class: `badge ${cls}` }, pct(score));
}

// ---------------------------------------------------------------- monaco
let monacoPromise = null;
function loadMonaco() {
  if (!monacoPromise) {
    monacoPromise = new Promise((resolve, reject) => {
      window.require.config({ paths: { vs: '../node_modules/monaco-editor/min/vs' } });
      window.require(['vs/editor/editor.main'], () => { defineMeadowThemes(window.monaco); window.monaco.editor.setTheme(monacoTheme()); resolve(window.monaco); }, reject);
    });
  }
  return monacoPromise;
}
loadMonaco();

// Editor colours that match Meadow's light and dark themes (same palette as styles.css).
const MONACO_PALETTES = {
  light: {
    base: 'vs', bg: '#ffffff', fg: '#0f172a', comment: '6b7a90', keyword: '7048e8', string: '2b8a3e', escape: '0b7285', number: 'c2410c', type: '0b7285', punct: '475569', annotation: '946200', regexp: 'c92a2a', fn: '3b5bdb',
    colors: {
      'editorLineNumber.foreground': '#a3afc2', 'editorLineNumber.activeForeground': '#334155', 'editor.lineHighlightBackground': '#f4f6fa', 'editor.lineHighlightBorder': '#00000000',
      'editor.selectionBackground': '#d0dcff', 'editor.inactiveSelectionBackground': '#e4eafb', 'editor.selectionHighlightBackground': '#dbe4ff99', 'editor.wordHighlightBackground': '#e7ecf8', 'editor.wordHighlightStrongBackground': '#dbe4ff',
      'editor.findMatchBackground': '#ffd43b99', 'editor.findMatchHighlightBackground': '#fff3bf', 'editorCursor.foreground': '#4263eb',
      'editorIndentGuide.background1': '#eaeef4', 'editorIndentGuide.activeBackground1': '#c5cfdd', 'editorWhitespace.foreground': '#cbd5e1',
      'editorBracketMatch.background': '#dbe4ff', 'editorBracketMatch.border': '#91a7ff',
      'editorBracketHighlight.foreground1': '#7048e8', 'editorBracketHighlight.foreground2': '#0b7285', 'editorBracketHighlight.foreground3': '#c2410c',
      'editorWidget.background': '#ffffff', 'editorWidget.border': '#e3e8ef', 'editorSuggestWidget.background': '#ffffff', 'editorSuggestWidget.border': '#e3e8ef', 'editorSuggestWidget.selectedBackground': '#dbe4ff', 'editorSuggestWidget.highlightForeground': '#2f4ac0', 'editorSuggestWidget.foreground': '#1f2937', 'editorSuggestWidget.selectedForeground': '#111827', 'editorSuggestWidget.focusHighlightForeground': '#1c3a9e', 'editorSuggestWidget.selectedIconForeground': '#111827', 'list.hoverBackground': '#eef2ff', 'list.hoverForeground': '#111827',
      'editorHoverWidget.background': '#ffffff', 'editorHoverWidget.border': '#e3e8ef', 'input.background': '#ffffff', 'input.border': '#cfd7e3', 'focusBorder': '#4263eb',
      'scrollbarSlider.background': '#64748b2e', 'scrollbarSlider.hoverBackground': '#64748b55', 'scrollbarSlider.activeBackground': '#64748b77',
      'editorError.foreground': '#e03131', 'editorWarning.foreground': '#f59f00', 'editorOverviewRuler.border': '#00000000'
    }
  },
  dark: {
    base: 'vs-dark', bg: '#0f1626', fg: '#e5e9f0', comment: '7d8aa0', keyword: 'b197fc', string: '8ce99a', escape: '66d9e8', number: 'ffa94d', type: '66d9e8', punct: 'a5b1c4', annotation: 'ffd43b', regexp: 'ff8787', fn: '91a7ff',
    colors: {
      'editorLineNumber.foreground': '#4b5a72', 'editorLineNumber.activeForeground': '#c3cad6', 'editor.lineHighlightBackground': '#151f33', 'editor.lineHighlightBorder': '#00000000',
      'editor.selectionBackground': '#2b3d6b', 'editor.inactiveSelectionBackground': '#22304f', 'editor.selectionHighlightBackground': '#2b3d6b99', 'editor.wordHighlightBackground': '#243047', 'editor.wordHighlightStrongBackground': '#2b3d6b',
      'editor.findMatchBackground': '#9c6f0099', 'editor.findMatchHighlightBackground': '#5c450066', 'editorCursor.foreground': '#91a7ff',
      'editorIndentGuide.background1': '#1c2638', 'editorIndentGuide.activeBackground1': '#34425c', 'editorWhitespace.foreground': '#34425c',
      'editorBracketMatch.background': '#2b3d6b', 'editorBracketMatch.border': '#5c7cfa',
      'editorBracketHighlight.foreground1': '#b197fc', 'editorBracketHighlight.foreground2': '#66d9e8', 'editorBracketHighlight.foreground3': '#ffc078',
      'editorWidget.background': '#141d2e', 'editorWidget.border': '#2f3b52', 'editorSuggestWidget.background': '#141d2e', 'editorSuggestWidget.border': '#2f3b52', 'editorSuggestWidget.selectedBackground': '#2b3a57', 'editorSuggestWidget.highlightForeground': '#91a7ff', 'editorSuggestWidget.foreground': '#dbe2ee', 'editorSuggestWidget.selectedForeground': '#ffffff', 'editorSuggestWidget.focusHighlightForeground': '#bac8ff', 'editorSuggestWidget.selectedIconForeground': '#ffffff', 'list.hoverBackground': '#1d2840', 'list.hoverForeground': '#ffffff',
      'editorHoverWidget.background': '#141d2e', 'editorHoverWidget.border': '#2f3b52', 'input.background': '#0f1626', 'input.border': '#2f3b52', 'focusBorder': '#5c7cfa',
      'scrollbarSlider.background': '#8b97aa2e', 'scrollbarSlider.hoverBackground': '#8b97aa55', 'scrollbarSlider.activeBackground': '#8b97aa77',
      'editorError.foreground': '#ff6b6b', 'editorWarning.foreground': '#fcc419', 'editorOverviewRuler.border': '#00000000'
    }
  }
};
function defineMeadowThemes(m) {
  for (const [name, p] of Object.entries(MONACO_PALETTES)) {
    m.editor.defineTheme(`meadow-${name}`, {
      base: p.base, inherit: true,
      rules: [
        { token: '', foreground: p.fg.slice(1) },
        { token: 'comment', foreground: p.comment, fontStyle: 'italic' },
        { token: 'comment.doc', foreground: p.comment, fontStyle: 'italic' },
        { token: 'keyword', foreground: p.keyword }, { token: 'keyword.flow', foreground: p.keyword }, { token: 'storage', foreground: p.keyword },
        { token: 'string', foreground: p.string }, { token: 'string.escape', foreground: p.escape }, { token: 'string.value.json', foreground: p.string },
        { token: 'number', foreground: p.number }, { token: 'number.float', foreground: p.number }, { token: 'number.hex', foreground: p.number }, { token: 'constant', foreground: p.number },
        { token: 'type', foreground: p.type }, { token: 'type.identifier', foreground: p.type }, { token: 'string.key.json', foreground: p.type }, { token: 'key', foreground: p.type },
        { token: 'identifier', foreground: p.fg.slice(1) }, { token: 'predefined', foreground: p.fn },
        { token: 'delimiter', foreground: p.punct }, { token: 'operator', foreground: p.punct }, { token: 'delimiter.bracket', foreground: p.punct },
        { token: 'annotation', foreground: p.annotation }, { token: 'regexp', foreground: p.regexp },
        { token: 'tag', foreground: p.keyword }, { token: 'attribute.name', foreground: p.type }, { token: 'attribute.value', foreground: p.string }
      ],
      colors: { 'editor.background': p.bg, 'editor.foreground': p.fg, 'editorGutter.background': p.bg, ...p.colors }
    });
  }
}
function monacoTheme() { return effectiveTheme() === 'dark' ? 'meadow-dark' : 'meadow-light'; }

async function colorizeCodeBlocks(root) {
  const blocks = root.querySelectorAll('pre[data-lang]');
  if (!blocks.length) return;
  const m = await loadMonaco();
  for (const pre of blocks) {
    const lang = { py: 'python', js: 'javascript', 'c++': 'cpp', sh: 'shell' }[pre.dataset.lang] || pre.dataset.lang;
    if (!lang) continue;
    try {
      const html = await m.editor.colorize(pre.textContent, lang, { tabSize: 4 });
      pre.innerHTML = `<code>${html}</code>`;
    } catch { /* unknown language */ }
  }
}

function md(text, baseUrl) {
  const el = renderMarkdown(text, baseUrl);
  colorizeCodeBlocks(el);
  el.querySelectorAll('img').forEach(themeImage);
  el.addEventListener('click', e => {
    const a = e.target.closest('a');
    if (!a) return;
    e.preventDefault();
    const raw = a.getAttribute('href') || '';
    if (raw.startsWith('#')) {
      const t = document.getElementById(decodeURIComponent(raw.slice(1)));
      if (t) t.scrollIntoView({ behavior: 'smooth' });
      return;
    }
    if (a.dataset.local) {
      const p = decodeURIComponent(new URL(a.dataset.local).pathname).replace(/^\/([A-Za-z]:)/, '$1');
      if (/\.(md|markdown|txt|pdf|png|jpe?g|gif|svg|java|py|js)$/i.test(p)) openDrawer(p);
      else meadow.openPath(p);
    } else if (/^https?:/i.test(a.href)) meadow.openExternal(a.href);
  });
  return el;
}

// ---------------------------------------------------------------- state
const state = {
  bank: null,
  view: 'home',
  qid: null,
  qv: null,          // question view from main process
  editors: [],       // { name, editor, starter }
  notes: [],
  drawerOpen: false,
  drawerNote: null,
  hintShown: false,
  settings: { editorFontSize: 14 }
};

function disposeEditors() {
  for (const e of state.editors) { try { e.editor.getModel()?.dispose(); e.editor.dispose(); } catch { /* ignore */ } }
  state.editors = [];
}

// ---------------------------------------------------------------- modes
const modeOf = () => (state.bank && state.bank.modeInfo) || { mode: 'practice', showScores: true, autoExplain: true, testFinished: false };
const isLocked = () => modeOf().mode === 'test' && !modeOf().testFinished;
const testNotStarted = () => modeOf().mode === 'test' && !modeOf().attempt;
const isTestOver = () => modeOf().mode === 'test' && modeOf().testFinished;
const scoresVisible = () => (modeOf().mode === 'test' ? modeOf().testFinished : modeOf().showScores);

// Tell the main process whether you are in the test right now (its clock pauses when you leave).
let presenceKey = '';
function reportPresence() {
  if (!state.bank) return;
  const m = modeOf();
  const here = m.mode === 'test' && !!m.openTest && (state.view === 'overview' || state.view === 'question');
  const key = `${state.bank.id}|${here}|${m.openTest ? m.openTest.n : 0}`;
  if (key === presenceKey) return;
  presenceKey = key;
  const id = state.bank.id;
  meadow.testPresence(id, here).then(mi => {
    if (mi && state.bank && state.bank.id === id) { state.bank.modeInfo = mi; startTimerIfRunning(); }
  }).catch(() => {});
}
window.addEventListener('beforeunload', () => { if (state.bank) meadow.testPresence(state.bank.id, false).catch(() => {}); });

function setActiveNav() {
  const locked = isLocked();
  if (locked && state.drawerOpen) toggleDrawer(false);
  if (locked || state.view !== 'question' || state.qv?.question?.type !== 'code') removeRefFloat(); // the floating quick reference belongs to coding questions
  $('#navOverview').hidden = !state.bank;
  $('#navNotes').hidden = !state.bank || locked;
  $('#navDrawer').hidden = !state.bank || state.view !== 'question' || locked;
  $('#navOverview').classList.toggle('active', state.view === 'overview');
  $('#navNotes').classList.toggle('active', state.view === 'notes');
  $('#navDrawer').classList.toggle('active', state.drawerOpen);
  $('#navDrawer').replaceChildren(icon('panel'), state.drawerOpen ? 'Hide notes' : 'Notes panel');
  const crumb = $('#crumb');
  crumb.innerHTML = '';
  if (state.bank) {
    crumb.append(h('b', null, state.bank.title));
    if (state.view === 'question' && state.qv) crumb.append(`  ›  Question ${state.qv.question.index + 1}`);
    if (state.view === 'notes') crumb.append('  ›  Notes');
    const m = modeOf();
    const an = m.attempt && m.attemptCount > 1 ? ` · attempt ${m.attempt.n}` : '';
    reportPresence();
    crumb.append(' ', h('span', { class: `mode-pill ${m.mode}` }, m.mode === 'test' ? (!m.attempt ? 'Test · not started' : m.testFinished ? `Test · review${an}` : `Test${m.attempt.n > 1 ? ` · attempt ${m.attempt.n}` : ''}`) : `Practice${an}`));
  }
  startTimerIfRunning();
  if (typeof syncCalc === 'function') syncCalc();
}

async function setBank(b) {
  if (!b) return;
  state.bank = b;
  state.notes = await safely(() => meadow.listNotes(b.id)) || [];
  if (state.drawerOpen) fillDrawerSelect();
  startTimerIfRunning();
  showOverview();
}

async function refreshSummary() {
  if (!state.bank) return;
  const b = await safely(() => meadow.bankSummary(state.bank.id));
  if (b) state.bank = b;
}

// ---------------------------------------------------------------- commands
async function command(cmd, arg) {
  closeMenus();
  switch (cmd) {
    case 'open-folder': return setBank(await safely(() => meadow.pickBank('folder')));
    case 'open-file': return setBank(await safely(() => meadow.pickBank('file')));
    case 'open-sample': return setBank(await safely(() => meadow.loadSample()));
    case 'open-path': return setBank(await safely(() => meadow.loadBank(arg)));
    case 'new-bank': return setBank(await safely(() => meadow.newBank()));
    case 'reload-bank': {
      if (!state.bank) return;
      const b = await safely(() => meadow.reloadBank(state.bank.id));
      if (!b) return;
      state.bank = b;
      state.notes = await safely(() => meadow.listNotes(b.id)) || [];
      toast('Bank reloaded from disk');
      if (state.view === 'question' && b.questions.some(q => q.id === state.qid)) return showQuestion(state.qid);
      if (state.view === 'notes') return showNotes();
      return showOverview();
    }
    case 'show-bank': if (state.bank) meadow.showInFolder(state.bank.path); return;
    case 'overview': return state.bank ? showOverview() : showHome();
    case 'notes': return state.bank ? showNotes() : null;
    case 'toggle-drawer': return toggleDrawer();
    case 'prev': if (state.view === 'question' && state.qv?.position.prev) showQuestion(state.qv.position.prev); return;
    case 'next': if (state.view === 'question' && state.qv?.position.next) showQuestion(state.qv.position.next); return;
    case 'flag': if (state.view === 'question' && state.qv) toggleFlag(); return;
    case 'next-flagged': return gotoFlagged(1);
    case 'guide': return showGuide(arg);
    case 'tools': return showTools();
    case 'shortcuts': return showShortcuts();
    case 'settings': return showSettings();
    case 'export': return doExport();
    case 'toggle-theme': return toggleTheme();
    case 'symbols': return toggleSymbols();
    case 'about': return showAbout();
    case 'check-updates': return checkForUpdatesNow();
    case 'app-folder': return meadow.openAppFolder();
    case 'zoom-in': case 'zoom-out': case 'zoom-reset': case 'fullscreen': case 'devtools':
      return meadow.winAction(cmd);
    case 'reload-window': return meadow.winAction('reload');
    case 'test-expired': {
      if (!state.bank || state.bank.id !== arg) return;
      await refreshSummary();
      toast("Time's up! Your saved answers were submitted and graded.", true);
      if (state.view === 'question' && state.qid) return showQuestion(state.qid);
      if (state.view === 'overview') return showOverview();
      return setActiveNav();
    }
    default: return null;
  }
}
meadow.onMenu(command);

document.addEventListener('click', e => {
  const nav = e.target.closest('[data-nav]');
  if (nav) {
    e.preventDefault();
    const n = nav.dataset.nav;
    if (n === 'home') showHome();
    else if (n === 'overview') command('overview');
    else if (n === 'notes') command('notes');
  }
  const cmd = e.target.closest('[data-cmd]');
  if (cmd) command(cmd.dataset.cmd);
});

// "Open bank" menu: open / new / sample, plus recent banks
async function buildOpenMenu() {
  const recent = await safely(() => meadow.recentBanks()) || [];
  return menuEl([
    { label: 'Open bank folder…', icon: 'folder', kbd: 'Ctrl+O', run: () => command('open-folder') },
    { label: 'Open bank file (.json or .zip)…', icon: 'file', kbd: 'Ctrl+Shift+O', run: () => command('open-file') },
    { label: 'New bank from template…', icon: 'plus', run: () => command('new-bank') },
    { label: 'Open sample bank', icon: 'flask', run: () => command('open-sample') },
    { label: 'Download AI instructions (.md)…', icon: 'download', run: downloadAiGuide },
    '-',
    { header: 'Recent' },
    ...(recent.length
      ? recent.slice(0, 8).map(r => ({ label: r.title, sub: r.path, checked: !!(state.bank && state.bank.path === r.path), run: () => command('open-path', r.path) }))
      : [{ label: 'No recent banks yet', disabled: true }])
  ], 'menu-wide');
}
// "☰" menu: everything the old Windows menu bar had
function buildMoreMenu() {
  const b = state.bank;
  const locked = isLocked();
  const dark = effectiveTheme() === 'dark';
  return menuEl([
    b ? { header: 'This bank' } : null,
    b ? { label: 'Assessment overview', icon: 'home', kbd: 'Ctrl+Home', run: () => command('overview') } : null,
    b && !locked ? { label: 'Notes', icon: 'notes', kbd: 'Ctrl+Shift+N', run: () => command('notes') } : null,
    b && !locked ? { label: state.drawerOpen ? 'Hide notes side panel' : 'Notes side panel', icon: 'panel', kbd: 'Ctrl+B', run: () => command('toggle-drawer') } : null,
    b ? { label: 'Reload bank from disk', icon: 'reload', kbd: 'F5', run: () => command('reload-bank') } : null,
    b ? { label: 'Export results…', icon: 'download', kbd: 'Ctrl+E', run: () => command('export') } : null,
    b ? { label: 'Show bank in Explorer', icon: 'external', run: () => command('show-bank') } : null,
    '-',
    { header: 'View' },
    { label: 'Symbols panel', icon: 'sigma', kbd: 'Ctrl+M', run: () => command('symbols') },
    { label: dark ? 'Light mode' : 'Dark mode', icon: dark ? 'sun' : 'moon', kbd: 'Ctrl+Shift+L', run: () => command('toggle-theme') },
    { label: 'Zoom in', icon: 'zoomIn', kbd: 'Ctrl+=', run: () => command('zoom-in') },
    { label: 'Zoom out', icon: 'zoomOut', kbd: 'Ctrl+-', run: () => command('zoom-out') },
    { label: 'Actual size', kbd: 'Ctrl+0', run: () => command('zoom-reset') },
    { label: 'Full screen', icon: 'expand', kbd: 'F11', run: () => command('fullscreen') },
    '-',
    { header: 'Help' },
    { label: 'How to make questions', icon: 'book', kbd: 'F1', run: () => command('guide', 'howto') },
    { label: 'Question format reference', icon: 'file', kbd: 'Shift+F1', run: () => command('guide', 'format') },
    { label: 'Download AI instructions (.md)…', icon: 'download', run: downloadAiGuide },
    { label: 'Copy AI instructions', icon: 'copy', run: copyAiGuide },
    { label: 'Keyboard shortcuts', icon: 'keyboard', run: () => command('shortcuts') },
    { label: 'Compilers & runtimes', icon: 'code', run: () => command('tools') },
    { label: 'Open Meadow folder', icon: 'folder', run: () => command('app-folder') },
    { label: 'Check for updates…', icon: 'download', run: () => command('check-updates') },
    { label: 'About Meadow', icon: 'info', run: () => command('about') },
    '-',
    { label: 'Settings', icon: 'sliders', kbd: 'Ctrl+,', run: () => command('settings') },
    { label: 'Developer tools', icon: 'terminal', kbd: 'Ctrl+Shift+I', run: () => command('devtools') },
    { label: 'Reload window', icon: 'reload', kbd: 'Ctrl+Shift+R', run: () => command('reload-window') }
  ], 'menu-wide');
}
$('#navOpen').addEventListener('click', () => toggleMenu($('#navOpen'), buildOpenMenu, { align: 'right' }));
$('#navMore').addEventListener('click', () => toggleMenu($('#navMore'), buildMoreMenu, { align: 'right' }));
$('#navDrawer').addEventListener('click', () => toggleDrawer());

// App-wide shortcuts (these used to live in the Windows menu bar).
const SHORTCUTS = [
  // [ctrl, shift, alt, key, command, arg, worksInTextBoxes]
  [1, 0, 0, 'o', 'open-folder', null, true],
  [1, 1, 0, 'o', 'open-file', null, true],
  [0, 0, 0, 'F5', 'reload-bank', null, true],
  [1, 0, 0, 'e', 'export', null, true],
  [1, 0, 0, ',', 'settings', null, true],
  [1, 0, 0, 'Home', 'overview', null, false],
  [1, 1, 0, 'n', 'notes', null, true],
  [1, 0, 0, 'b', 'toggle-drawer', null, true],
  [0, 0, 1, 'ArrowLeft', 'prev', null, true],
  [0, 0, 1, 'ArrowRight', 'next', null, true],
  [0, 0, 1, 'f', 'flag', null, true],
  [0, 1, 1, 'f', 'next-flagged', null, true],
  [1, 1, 0, 'l', 'toggle-theme', null, true],
  [0, 0, 0, 'F1', 'guide', 'howto', true],
  [0, 1, 0, 'F1', 'guide', 'format', true],
  [1, 0, 0, '=', 'zoom-in', null, true],
  [1, 1, 0, '+', 'zoom-in', null, true],
  [1, 0, 0, '+', 'zoom-in', null, true],
  [1, 0, 0, '-', 'zoom-out', null, true],
  [1, 0, 0, '0', 'zoom-reset', null, true],
  [0, 0, 0, 'F11', 'fullscreen', null, true],
  [1, 1, 0, 'i', 'devtools', null, true],
  [0, 0, 0, 'F12', 'devtools', null, true],
  [1, 1, 0, 'r', 'reload-window', null, true]
];
document.addEventListener('keydown', e => {
  if (e.defaultPrevented) return;
  if (document.querySelector('.modal-back') && !['F11', 'F12'].includes(e.key) && !(e.ctrlKey && e.shiftKey && 'ir'.includes(e.key.toLowerCase()))) return;
  const k = e.key.length === 1 ? e.key.toLowerCase() : e.key;
  const inText = e.target.closest && e.target.closest('input, textarea, [contenteditable], .monaco-editor');
  for (const [c, sh, al, key, cmd, arg, inTextOk] of SHORTCUTS) {
    if (!!c !== (e.ctrlKey || e.metaKey) || !!sh !== e.shiftKey || !!al !== e.altKey || key !== k) continue;
    if (inText && !inTextOk) return;
    e.preventDefault();
    if (e.repeat && !cmd.startsWith('zoom')) return;
    command(cmd, arg);
    return;
  }
});

document.addEventListener('keydown', e => {
  if (state.view !== 'question') return;
  if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') { e.preventDefault(); doSubmit(state.qv.question.mode === 'grade'); }
  else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') { e.preventDefault(); doSubmit(false); }
  else if ((e.ctrlKey || e.metaKey) && e.key === "'") { e.preventDefault(); doRun(); }
});

// ---------------------------------------------------------------- home
async function showHome() {
  disposeEditors();
  state.view = 'home';
  setActiveNav();
  const recent = await safely(() => meadow.recentBanks()) || [];
  const tile = (ic, tone, title, sub, cmd) => h('button', { class: 'tile', onclick: () => command(cmd) },
    h('div', { class: `ti ${tone}` }, icon(ic)), h('b', null, title), h('span', null, sub));
  view.innerHTML = '';
  view.append(h('div', { class: 'hero' },
    h('div', { class: 'hero-head' },
      h('img', { class: 'hero-logo', src: 'logo.svg', alt: '' }),
      h('div', null,
        h('h1', null, 'Meadow'),
        h('p', { class: 'lead' }, 'Practice with your own question banks: multiple choice, fill-in-the-blank, math and auto-graded coding questions, with your notes side by side.'))),
    h('div', { class: 'tiles' },
      tile('folder', 'blue', 'Open bank folder', 'A folder with bank.json and questions/', 'open-folder'),
      tile('file', 'green', 'Open bank file', 'A .json file, or a .zip of a bank', 'open-file'),
      tile('plus', 'violet', 'New bank', 'Start from the template and edit the files', 'new-bank'),
      tile('flask', 'amber', 'Sample bank', 'Try every question type', 'open-sample')
    ),
    h('div', { class: 'card ai-make' },
      h('div', { class: 'ai-make-body' },
        h('div', { class: 'ai-make-ico' }, icon('download')),
        h('div', { class: 'grow' },
          h('b', null, 'Make a bank with AI'),
          h('p', { class: 'muted small' }, 'Download the instructions file (.md), give it to ChatGPT or Claude with your notes or topic, and save its answer as a .json bank.')),
        h('button', { class: 'btn btn-primary', onclick: downloadAiGuide }, icon('download'), 'Download AI instructions (.md)'),
        h('button', { class: 'btn btn-outline', onclick: copyAiGuide }, icon('copy'), 'Copy'))),
    h('div', { class: 'card' },
      h('div', { class: 'card-header' }, h('span', { class: 'grow' }, 'Recent banks'), recent.length ? h('span', { class: 'muted small' }, `${recent.length}`) : null),
      recent.length
        ? h('ul', { class: 'recent-list' }, recent.map(r => h('li', { onclick: () => command('open-path', r.path) },
          h('div', { class: 'recent-ico' }, icon(/\.json$/i.test(r.path) ? 'file' : 'folder')),
          h('div', { class: 'grow' }, h('div', { class: 'rt' }, r.title), h('div', { class: 'rp' }, r.path)),
          h('button', { class: 'btn btn-outline btn-sm', onclick: e => { e.stopPropagation(); command('open-path', r.path); } }, 'Open'),
          h('button', { class: 'icon-btn ghost', title: 'Remove from this list (the bank is not deleted)', onclick: async e => { e.stopPropagation(); await meadow.forgetRecent(r.path); showHome(); } }, icon('close'))
        )))
        : h('div', { class: 'card-body muted' }, 'No banks opened yet. Open a folder or file above, or try the sample bank.')
    ),
    h('p', { class: 'muted small' }, 'New to the format? Press ', h('kbd', null, 'F1'), ' or ', h('button', { class: 'btn-link', 'data-cmd': 'guide' }, 'open the how-to guide'), '.')
  ));
}

// ---------------------------------------------------------------- flag for review
function renderFlag() {
  const btn = $('#flagBtn');
  if (!btn || !state.qv) return;
  const on = !!state.qv.state.flagged;
  btn.classList.toggle('on', on);
  btn.setAttribute('aria-pressed', on ? 'true' : 'false');
  btn.title = (on ? 'Remove the flag' : 'Flag this question to come back to it') + ' (Alt+F)';
  btn.replaceChildren(icon('flag', 15), on ? 'Flagged' : 'Flag for review');
}

let flagBusy = false;
async function toggleFlag() {
  const qv = state.qv;
  if (!qv || flagBusy) return;
  const qid = qv.question.id;
  const on = !qv.state.flagged;
  flagBusy = true;
  const r = await safely(() => meadow.flagQuestion(state.bank.id, qid, on));
  flagBusy = false;
  if (r === undefined || state.qv !== qv) return;
  qv.state.flagged = on;
  const list = new Set(qv.position.flagged || []);
  if (on) list.add(qid); else list.delete(qid);
  const order = state.bank.questions.map(q => q.id);
  qv.position.flagged = order.filter(id => list.has(id));
  const sum = (state.bank.summary || []).find(s => s.id === qid);
  if (sum) sum.flagged = on;
  renderQuestionState();
  toast(on ? 'Flagged for review. Alt+Shift+F jumps between flagged questions.' : 'Flag removed');
}

// Flagged questions in the order the student sees them, with their numbers ("Q3").
function flaggedNumbers() {
  const b = state.bank;
  if (!b || !b.summary) return [];
  const flagged = new Set(b.summary.filter(s => s.flagged).map(s => s.id));
  return b.questions.filter(q => flagged.has(q.id)).map(q => ({ id: q.id, label: `Q${q.index + 1}` }));
}

async function gotoFlagged(dir) {
  if (!state.bank || testNotStarted()) return;
  let ids = state.view === 'question' && state.qv ? state.qv.position.flagged : null;
  if (!ids) { await refreshSummary(); ids = flaggedNumbers().map(f => f.id); }
  if (!ids || !ids.length) return toast('No flagged questions. Flag one with Alt+F or the flag on the question.');
  const order = state.bank.questions.map(q => q.id);
  const here = state.view === 'question' ? order.indexOf(state.qid) : -1;
  const pos = ids.map(id => order.indexOf(id));
  let next = dir > 0 ? ids[pos.findIndex(p => p > here)] : ids[pos.map((p, i) => [p, i]).filter(([p]) => p < here).pop()?.[1]];
  if (next === undefined) next = dir > 0 ? ids[0] : ids[ids.length - 1];
  if (next === state.qid) return toast('This is the only flagged question.');
  showQuestion(next);
}

// ---------------------------------------------------------------- overview
function statusCell(sum) {
  if (!sum || sum.status === 'unanswered') return h('span', { class: 'muted' }, '—');
  if (sum.status === 'graded') return scoreBadge(sum.best);
  if (sum.status === 'saved') return h('span', { class: 'badge badge-info' }, 'saved');
  return h('span', { class: 'badge badge-secondary' }, 'in progress');
}

async function changeMode(patch) {
  const b = await safely(() => meadow.setMode(state.bank.id, patch));
  if (!b) return;
  state.bank = b;
  if (patch.mode === 'test') toast(isLocked() ? 'Test mode: no hints, notes, answers or AI. Scores appear when you finish.' : 'Test mode (finished test: reviewing)');
  if (patch.mode === 'practice') toast('Practice mode');
  showOverview();
}

function buildModeCard(b) {
  const m = modeOf();
  const ai = b.ai || {};
  const seg = h('div', { class: 'segmented' },
    h('button', { class: m.mode === 'practice' ? 'on' : '', onclick: () => {
      if (m.mode === 'practice') return;
      if (m.openTest) toast(m.openTest.allowPause ? `Test attempt ${m.openTest.n} is paused. Its clock stops until you come back to Test mode.` : `Test attempt ${m.openTest.n} is still running: this test's clock doesn't pause.`, !m.openTest.allowPause);
      changeMode({ mode: 'practice' });
    } }, icon('book'), 'Practice'),
    h('button', { class: m.mode === 'test' ? 'on' : '', onclick: () => m.mode !== 'test' && changeMode({ mode: 'test' }) }, icon('clock'), 'Test'));
  let body;
  if (m.mode === 'practice') {
    const cb = (label, key, title) => {
      const input = h('input', { type: 'checkbox', checked: !!m[key] });
      input.addEventListener('change', () => changeMode({ [key]: input.checked }));
      return h('label', { class: 'check', title }, input, ' ', label);
    };
    body = h('div', { class: 'mode-body' },
      h('div', { class: 'muted small' }, 'Hints, notes, correct answers and the AI tutor are available. Practice and test answers are kept separately.'),
      h('div', { class: 'mode-opts' },
        cb('Show my scores', 'showScores', 'Turn off to practise without seeing grades'),
        cb('AI explains wrong answers automatically', 'autoExplain', 'After a wrong Save & Grade, ask ChatGPT why'),
        autoSaveToggle(),
        ai.hasKey
          ? h('span', { class: 'ai-chip ok', title: 'Change in Settings' }, icon('sparkle'), `ChatGPT connected · ${ai.model}`)
          : h('button', { class: 'ai-chip', onclick: showSettings }, icon('sparkle'), 'Add a ChatGPT key to turn on the AI tutor')));
  } else if (!m.attempt) {
    body = h('div', { class: 'mode-body' },
      h('div', null, h('b', null, 'Ready to start. '), h('span', { class: 'muted' }, 'No hints, notes, correct answers or AI during the test. Answers are only saved; everything is graded when you finish or when the time runs out.')),
      buildStartTest(b, 1));
  } else if (!m.testFinished) {
    const a = m.attempt;
    body = h('div', { class: 'mode-body' },
      h('div', null, h('b', null, `Attempt ${a.n} in progress. `), h('span', { class: 'muted' }, 'No hints, notes, correct answers or AI. Each question has a Save answer button; your last saved answer is graded when you finish.')),
      h('div', { class: 'mode-opts' },
        h('button', { class: 'btn btn-primary', onclick: doFinishTest }, icon('check'), 'Finish test & see results'),
        a.timeLimitMin ? extendButton(m.openTest) : null,
        m.openTest?.allowPause ? h('button', { class: 'btn btn-outline', onclick: () => doPauseTest(!m.openTest.userPaused) }, icon(m.openTest.userPaused ? 'play' : 'clock'), m.openTest.userPaused ? 'Resume' : 'Pause') : null,
        h('button', { class: 'btn btn-danger-outline', onclick: () => doResetTest(false), title: 'Throw this attempt away and start again' }, icon('reload'), 'Reset test'),
        autoSaveToggle(),
        h('span', { class: 'muted small' }, `Started ${timeAgo(a.startedAt)}`),
        m.openTest ? h('span', { class: 'time-left' }, clockText(m.openTest.clock)) : null,
        a.timeLimitMin ? null : h('span', { class: 'muted small' }, 'No time limit'),
        m.openTest?.extraMin ? h('span', { class: 'muted small' + (m.openTest.extendUnlocked ? ' warn-text' : '') }, `+${m.openTest.extraMin} min extra time${m.openTest.extendUnlocked ? ' (unlocked during the test)' : ''}`) : null,
        h('span', { class: 'muted small' }, m.openTest?.allowPause ? 'The clock pauses when you leave the test or press Pause.' : 'The clock keeps running even if you leave the test or close Meadow.')));
  } else {
    const a = m.attempt;
    const latest = (b.attempts?.list || []).slice(-1)[0];
    body = h('div', { class: 'mode-body' },
      h('div', null, h('b', null, `Attempt ${a.n} finished${a.finishedBy === 'time' ? " (time ran out)" : ''}. `), h('span', { class: 'muted' }, `Graded ${a.finishedAt ? timeAgo(a.finishedAt) : ''}${a.timeLimitMin ? ` · ${a.timeLimitMin}-minute limit` : ''}${a.extraMin ? ` + ${a.extraMin} min extra${a.extendUnlocked ? ' (unlocked during the test)' : ''}` : ''}. Review your answers: correct answers are shown, and the AI tutor can explain mistakes.`)),
      h('div', { class: 'mode-opts' },
        ai.hasKey ? h('span', { class: 'ai-chip ok' }, icon('sparkle'), `ChatGPT connected · ${ai.model}`) : h('button', { class: 'ai-chip', onclick: showSettings }, icon('sparkle'), 'Add a ChatGPT key for explanations')),
      latest && latest.finished ? buildStartTest(b, latest.n + 1) : null);
  }
  return h('div', { class: `card mode-card ${m.mode}` }, h('div', { class: 'card-body' }, h('div', { class: 'mode-row' }, h('span', { class: 'mode-label' }, 'Mode'), seg), body));
}

// Time limit picker + start button for a new test attempt.
function buildStartTest(b, n) {
  const m = modeOf();
  // remember the last choice; the bank's own timeLimitMinutes is the first suggestion
  const lastWasNone = m.attemptCount > 0 && m.defaultTimeLimit === null;
  const def = m.defaultTimeLimit ?? b.timeLimitMinutes ?? null;
  const input = h('input', { type: 'number', class: 'text-input time-input', min: 1, max: 1440, step: 1, placeholder: 'none', value: def ?? '' });
  const none = h('input', { type: 'checkbox', checked: lastWasNone || def === null });
  const extend = h('input', { type: 'checkbox', checked: !!b.allowExtend });
  const extendLabel = h('label', { class: 'check', title: 'Shows an Extend button during the test so you can add time. You can still unlock it later, but the attempt is then marked as extended.' }, extend, ' Allow extra time (Extend button)');
  const sync = () => { input.disabled = none.checked; extend.disabled = none.checked; extendLabel.classList.toggle('muted', none.checked); };
  none.addEventListener('change', sync); sync();
  const chips = [15, 30, 50, 60, 75, 90, 120].map(v => h('button', { class: 'chip', onclick: () => { none.checked = false; sync(); input.value = v; } }, `${v}`));
  // Save & Grade during the test, per kind of question, and an optional time limit per question
  const gn = m.defaultGradeNow || { code: { on: true, max: 20 }, other: { on: false, max: 1 } };
  const gradeRow = (key, label, d) => {
    const on = h('input', { type: 'checkbox', checked: !!d.on, 'data-gn': key });
    const max = h('input', { type: 'number', class: 'text-input time-input', min: 1, max: 99, step: 1, value: d.max, 'data-gn-max': key, 'aria-label': `${label}: graded submissions allowed` });
    const syncG = () => { max.disabled = !on.checked; };
    on.addEventListener('change', syncG); syncG();
    return { el: h('div', { class: 'gn-row' }, h('label', { class: 'check' }, on, ` ${label}: Save & Grade during the test`), h('span', { class: 'muted small' }, 'up to'), max, h('span', { class: 'muted small' }, 'graded submissions each')),
      get: () => ({ on: on.checked, max: Number(max.value) || d.max }) };
  };
  const gCode = gradeRow('code', 'Coding questions', gn.code);
  const gOther = gradeRow('other', 'Other questions', gn.other);
  const pqDef = m.defaultPerQuestion || null;
  const pqSel = h('select', { class: 'text-input pq-select', 'aria-label': 'Time per question' },
    h('option', { value: 'off', selected: !pqDef }, 'No limit'),
    h('option', { value: 'target', selected: pqDef?.mode === 'target' }, "Each question's target time"),
    h('option', { value: 'fixed', selected: pqDef?.mode === 'fixed' }, 'The same for every question:'));
  const pqMin = h('input', { type: 'number', class: 'text-input time-input', min: 1, max: 600, step: 1, value: pqDef?.min || 5, 'aria-label': 'Minutes per question' });
  const pqMinWrap = h('span', { class: 'gn-inline' }, pqMin, h('span', { class: 'muted small' }, 'min'));
  const syncPq = () => { pqMinWrap.hidden = pqSel.value !== 'fixed'; syncStrict(); };
  pqSel.addEventListener('change', syncPq);
  const navSel = h('select', { class: 'text-input pq-select', 'aria-label': 'Moving between questions' },
    h('option', { value: 'free', selected: !m.defaultLinear }, 'Move freely: go back and forward, see every question'),
    h('option', { value: 'linear', selected: !!m.defaultLinear }, "One question at a time: no going back, next one hidden"));
  // A set time for each question with no going back leaves no room for extra time.
  const strictNote = h('div', { class: 'muted small' }, 'Extra time is off: each question has its own time and you can\'t go back.');
  function syncStrict() {
    const strict = navSel.value === 'linear' && pqSel.value !== 'off';
    if (strict) extend.checked = false;
    extend.disabled = strict || none.checked;
    extendLabel.classList.toggle('muted', strict || none.checked);
    strictNote.hidden = !strict;
  }
  navSel.addEventListener('change', syncStrict);
  none.addEventListener('change', syncStrict);
  const testOpts = h('div', { class: 'gn-box' },
    h('div', { class: 'gn-row' }, h('span', null, 'Questions:'), navSel),
    gCode.el, gOther.el,
    h('div', { class: 'gn-row', title: 'When a question runs out of time it locks, and your last saved answer is the one graded.' },
      h('span', null, 'Time per question:'), pqSel, pqMinWrap),
    strictNote);
  fancySelect(navSel); fancySelect(pqSel); // Meadow's own dropdown instead of the system one
  syncPq();
  const start = h('button', { class: 'btn btn-primary' }, icon('play'), `Start attempt ${n}`);
  start.onclick = async () => {
    const lim = none.checked || input.value === '' ? null : Number(input.value);
    if (lim !== null && !(lim > 0)) return toast('Enter a time limit in minutes, or tick "No time limit".', true);
    const go = await askConfirm({
      title: `Start test attempt ${n}?`, iconName: 'clock', ok: 'Start test',
      message: lim ? (b.allowPause
        ? `You have ${lim} minute${lim === 1 ? '' : 's'}. The clock runs while you are in the test and pauses when you leave it, close Meadow or press Pause.`
        : `You have ${lim} minute${lim === 1 ? '' : 's'}. The clock keeps running until you finish, even if you leave the test or close Meadow.`) : 'There is no time limit. Meadow still records how long you take.',
      detail: lim ? `When the time runs out, your saved answers are graded automatically. ${extend.checked ? 'You can add time with Extend.' : 'Extra time is off: unlocking it later is recorded on this attempt.'} No hints, notes, answers or AI during the test.` : 'No hints, notes, answers or AI during the test.'
    });
    if (!go) return;
    start.disabled = true;
    const r = await safely(() => meadow.newAttempt(b.id, { timeLimitMin: lim, allowExtend: !!lim && extend.checked,
      gradeNow: { code: gCode.get(), other: gOther.get() }, perQuestion: { mode: pqSel.value, min: Number(pqMin.value) }, linear: navSel.value === 'linear' }));
    if (!r) { start.disabled = false; return; }
    state.bank = r;
    toast(lim ? `Attempt ${n} started: ${lim} minutes. Good luck!` : `Attempt ${n} started. Good luck!`);
    const first = r.questions[0];
    if (first) showQuestion(first.id); else showOverview();
  };
  return h('div', { class: 'start-test' },
    h('div', { class: 'start-row' },
      h('b', null, 'Time limit'), input, h('span', { class: 'muted' }, 'minutes'),
      h('label', { class: 'check' }, none, ' No time limit')),
    h('div', { class: 'start-row chips' }, h('span', { class: 'muted small' }, 'Quick pick:'), chips),
    h('div', { class: 'start-row' }, extendLabel),
    testOpts,
    h('div', { class: 'start-row' }, start));
}

function buildAttemptsCard(b) {
  const at = b.attempts;
  if (!at) return null;
  const m = modeOf();
  const isTest = at.mode === 'test';
  const open = isTest && m.openTest;
  const newPractice = !isTest ? h('button', { class: 'btn btn-outline btn-sm', onclick: async () => {
    if (!await askConfirm({ title: `Start practice attempt ${at.list.length + 1}?`, message: `You start with blank answers. Attempt ${at.current} is kept, and you can switch back to it any time.`, ok: 'Start attempt' })) return;
    const r = await safely(() => meadow.newAttempt(b.id, {}));
    if (r) { state.bank = r; toast(`Practice attempt ${r.modeInfo.attempt.n} started`); showOverview(); }
  } }, icon('plus'), 'New practice attempt') : null;
  if (!at.list.length) return null;
  if (!isTest && at.list.length === 1) {
    return h('div', { class: 'attempts-line muted small' }, 'Practice attempt 1. ', newPractice, h('span', null, ' to start over with blank answers (this one is kept).'));
  }
  const rows = at.list.slice().reverse().map(a => {
    const cur = a.n === at.current;
    const dur = a.usedMs != null && a.finished ? Math.round(a.usedMs / 60000) : a.finishedAt ? Math.round((Date.parse(a.finishedAt) - Date.parse(a.startedAt)) / 60000) : null;
    const score = a.earned === null ? h('span', { class: 'muted' }, isTest && !a.finished ? 'in progress' : '—')
      : (isTest || m.showScores) ? h('span', null, `${fmt(a.earned)}/${fmt(a.max)}  `, scoreBadge(a.max ? a.earned / a.max : 0)) : h('span', { class: 'muted' }, 'hidden');
    return h('tr', { class: cur ? 'current' : '' },
      h('td', null, h('b', null, `#${a.n}`), cur ? h('span', { class: 'badge badge-info', style: { marginLeft: '8px' } }, 'viewing') : null),
      h('td', { class: 'muted small' }, a.startedAt ? timeAgo(a.startedAt) : '—'),
      isTest ? h('td', { class: 'muted small' }, a.timeLimitMin ? `${a.timeLimitMin} min limit` : 'no limit',
        a.extraMin ? h('span', { class: a.extendUnlocked ? 'warn-text' : null, title: a.extendUnlocked ? 'Extra time was unlocked during the test (it was off at the start)' : 'Extra time added with Extend' }, ` + ${a.extraMin} extra${a.extendUnlocked ? ' (unlocked)' : ''}`) : '',
        dur !== null ? ` · took ${dur} min` : '', a.finishedBy === 'time' ? ' · time ran out' : '') : h('td', { class: 'muted small' }, `${a.answered} answered`),
      h('td', null, score),
      h('td', { class: 'right' }, cur ? null : h('button', { class: 'btn btn-outline btn-sm', disabled: !!(open && open.n !== a.n), title: open ? 'Finish the attempt in progress first' : '', onclick: async () => {
        const r = await safely(() => meadow.selectAttempt(b.id, a.n));
        if (r) { state.bank = r; showOverview(); }
      } }, isTest ? 'Review' : 'Open')));
  });
  return h('div', { class: 'card attempts-card' },
    h('div', { class: 'card-header' }, h('span', { class: 'grow' }, isTest ? 'Test attempts' : 'Practice attempts'), newPractice),
    h('table', { class: 'qtable' },
      h('thead', null, h('tr', null, h('th', null, 'Attempt'), h('th', null, 'Started'), h('th', null, isTest ? 'Time' : 'Progress'), h('th', null, 'Score'), h('th', null, ''))),
      h('tbody', null, rows)));
}

function clockElapsed(c) { return c.usedMs + (c.runningSince ? Math.max(0, Date.now() - Date.parse(c.runningSince)) : 0); }
function clockLeft(c) { return c.limitMs == null ? null : c.limitMs - clockElapsed(c); }
function fmtDur(ms) {
  const s = Math.max(0, Math.ceil(ms / 1000));
  const hh = Math.floor(s / 3600), mm = Math.floor((s % 3600) / 60), ss = s % 60;
  return `${hh ? `${hh}:${String(mm).padStart(2, '0')}` : mm}:${String(ss).padStart(2, '0')}`;
}
function clockText(c) {
  const icon = c.running ? '⏱' : '⏸';
  if (c.limitMs == null) return `${icon} ${fmtDur(clockElapsed(c))} used${c.running ? '' : ' · paused'}`;
  const left = clockLeft(c);
  if (left <= 0) return "⏱ Time's up";
  return `${icon} ${fmtDur(left)} left${c.running ? '' : ' · paused'}`;
}

async function doFinishTest() {
  const btn = document.activeElement;
  await refreshSummary();
  const flagged = flaggedNumbers();
  const ok = await askConfirm({
    title: flagged.length ? `Finish with ${flagged.length} flagged question${flagged.length === 1 ? '' : 's'}?` : 'Finish the test now?',
    iconName: flagged.length ? 'flag' : 'check', ok: 'Finish and grade', cancel: flagged.length ? 'Review flagged' : 'Keep working',
    message: flagged.length
      ? `You flagged ${flagged.map(f => f.label).join(', ')} for review. Your last saved answer for each question is graded, and you won't be able to change it.`
      : "Your last saved answer for each question is graded, and you won't be able to change it.",
    detail: 'Questions you never saved score 0.'
  });
  if (!ok) { if (flagged.length && !(state.view === 'question' && state.qv?.state.flagged)) showQuestion(flagged[0].id); return; }
  if (btn && btn.tagName === 'BUTTON' && btn.isConnected) { btn.disabled = true; btn.textContent = 'Grading…'; }
  const r = await safely(() => meadow.finishTest(state.bank.id));
  if (r) { state.bank = r; toast('Test graded'); }
  showOverview();
}

async function doExport() {
  if (!state.bank) return toast('Open a bank first.');
  const p = await safely(() => meadow.exportResults(state.bank.id));
  if (p) { toast(`Exported to ${p}`); meadow.showInFolder(p); }
}

async function showSettings() {
  let st = await safely(() => meadow.aiStatus());
  if (!st) return;
  const content = h('div', { class: 'settings' });
  const render = (msg, isErr) => {
    content.innerHTML = '';
    const keyInput = h('input', { type: 'password', class: 'text-input', placeholder: st.hasKey ? 'Paste a new key to replace the saved one' : 'sk-…', autocomplete: 'off', spellcheck: false });
    const modelInput = h('input', { type: 'text', class: 'text-input', value: st.model, spellcheck: false });
    const status = h('div', { class: 'settings-status' + (isErr ? ' err' : '') }, msg || '');
    const busy = async (btn, fn) => { btn.disabled = true; const t = btn.textContent; btn.textContent = '…'; try { await fn(); } finally { if (btn.isConnected) { btn.disabled = false; btn.textContent = t; } } };
    const saveBtn = h('button', { class: 'btn btn-primary' }, 'Save key');
    saveBtn.onclick = () => busy(saveBtn, async () => {
      try { const v = keyInput.value; keyInput.value = ''; st = await meadow.aiSetKey(v); render('Key saved (encrypted with Windows).'); refreshAfterSettings(); } catch (e) { render(e.message, true); }
    });
    const testBtn = h('button', { class: 'btn btn-outline' }, 'Test connection');
    testBtn.onclick = () => busy(testBtn, async () => {
      try { const r = await meadow.aiTest(); render(`✓ ${r.model} replied: "${r.reply.slice(0, 120)}"`); } catch (e) { render(e.message, true); }
    });
    const removeBtn = h('button', { class: 'btn btn-danger-outline' }, 'Remove key');
    removeBtn.onclick = async () => {
      if (!await askConfirm({ title: 'Remove the API key?', message: 'The saved key is deleted from this computer. The AI tutor stops working until you add a key again.', ok: 'Remove key', danger: true })) return;
      st = await meadow.aiClearKey(); render('Key removed.'); refreshAfterSettings();
    };
    const modelBtn = h('button', { class: 'btn btn-outline' }, 'Save model');
    modelBtn.onclick = async () => { st = await meadow.aiSetModel(modelInput.value); render(`Model set to ${st.model}.`); refreshAfterSettings(); };
    keyInput.addEventListener('keydown', e => { if (e.key === 'Enter') saveBtn.click(); });

    const autoSaveBox = h('input', { type: 'checkbox', 'data-autosave': '1', checked: autoSaveOn() });
    autoSaveBox.addEventListener('change', () => setAutoSave(autoSaveBox.checked));
    const paceBox = h('input', { type: 'checkbox', checked: state.settings.showPace !== false });
    paceBox.addEventListener('change', async () => { state.settings.showPace = paceBox.checked; await safely(() => meadow.setSettings({ showPace: paceBox.checked })); });
    const autoUpd = h('input', { type: 'checkbox', checked: state.settings.autoUpdateCheck !== false });
    autoUpd.addEventListener('change', async () => { state.settings.autoUpdateCheck = autoUpd.checked; await safely(() => meadow.setSettings({ autoUpdateCheck: autoUpd.checked })); });
    const themeSel = h('select', null,
      ['system', 'light', 'dark'].map(t => h('option', { value: t, selected: (state.settings.theme || 'system') === t }, t[0].toUpperCase() + t.slice(1))));
    themeSel.onchange = async () => { state.settings.theme = themeSel.value; applyTheme(); await safely(() => meadow.setSettings({ theme: themeSel.value })); };

    content.append(...[
      h('h3', null, icon('sparkle'), 'ChatGPT tutor (OpenAI API key)'),
      h('p', { class: 'muted small' }, 'In Practice mode (and when reviewing a finished test), the tutor explains why an answer is wrong and why the right answer is right, and answers follow-up questions. Its explanations are saved with your submissions and included when you export.'),
      h('div', { class: 'settings-row' }, h('b', null, 'Status'),
        st.hasKey ? h('span', null, '✓ Key saved. It stays hidden: encrypted by Windows and never shown in the app.') : h('span', { class: 'muted' }, 'No key saved')),
      !st.encryptionAvailable ? h('div', { class: 'alert alert-warning' }, "Windows encryption isn't available, so a key can't be saved safely on this computer.") : null,
      h('div', { class: 'settings-row' }, h('b', null, 'API key'), h('div', { class: 'settings-ctl' }, keyInput, saveBtn)),
      h('div', { class: 'settings-row' }, h('b', null, 'Model'), h('div', { class: 'settings-ctl' }, modelInput, modelBtn)),
      (st.suggestedModels || []).length ? h('div', { class: 'settings-row' }, h('span'), h('div', { class: 'settings-ctl chips' },
        h('span', { class: 'muted small' }, 'Suggestions:'),
        st.suggestedModels.map(mn => h('button', { class: 'chip' + (mn === st.model ? ' on' : ''), onclick: () => { modelInput.value = mn; modelInput.focus(); } }, mn)))) : null,
      h('div', { class: 'settings-row' }, h('span'), h('div', { class: 'settings-ctl' }, testBtn, st.hasKey ? removeBtn : null)),
      status,
      h('p', { class: 'muted small' },
        'Get a key at ', h('a', { href: '#', onclick: e => { e.preventDefault(); meadow.openExternal('https://platform.openai.com/api-keys'); } }, 'platform.openai.com/api-keys'),
        '. Usage is billed to your OpenAI account. When you ask for an explanation, the question, your answer, the grading results and any reference solution are sent to OpenAI. Nothing is sent in Test mode.'),
      h('hr'),
      h('h3', null, 'Appearance'),
      h('div', { class: 'settings-row' }, h('b', null, 'Theme'), h('div', { class: 'settings-ctl' }, themeSel)),
      h('hr'),
      h('h3', null, 'Updates'),
      h('div', { class: 'settings-row' }, h('b', null, 'Version'), h('div', { class: 'settings-ctl' }, h('span', { class: 'muted', id: 'updLine' }, 'Meadow'), h('button', { class: 'btn btn-outline btn-sm', onclick: () => { document.querySelector('.modal-back')?.remove(); checkForUpdatesNow(); } }, icon('download'), 'Check now'))),
      h('div', { class: 'settings-row' }, h('span'), h('label', { class: 'check' }, autoSaveBox, ' Autosave answers (saves your answer a few seconds after you stop changing it, and when you move to another question)')),
      h('div', { class: 'settings-row' }, h('span'), h('label', { class: 'check' }, paceBox, ' Show pace (ahead or behind the time each question should take, when the bank sets one)')),
      h('div', { class: 'settings-row' }, h('span'), h('label', { class: 'check' }, autoUpd, ' Check for updates automatically (Meadow always asks before downloading or restarting)'))
    ].filter(Boolean));
    meadow.updateStatus().then(us => { const el = content.querySelector('#updLine'); if (el) el.textContent = `Meadow ${us.current} · ${updateStatusLine(us)}`; }).catch(() => {});
    fancySelect(themeSel);
  };
  render();
  modal('Settings', content);
}

async function refreshAfterSettings() {
  if (!state.bank) return;
  await refreshSummary();
  if (state.view === 'overview') showOverview();
  else if (state.view === 'question' && state.qv) {
    const qv = await safely(() => meadow.getQuestion(state.bank.id, state.qid));
    if (qv) { state.qv = qv; renderQuestionState(); }
  }
}

async function showOverview() {
  autoSaveNow();
  autoSaveDirty = false;
  disposeEditors();
  await refreshSummary();
  const b = state.bank;
  state.view = 'overview';
  state.qv = null;
  setActiveNav();
  const sums = Object.fromEntries(b.summary.map(s => [s.id, s]));
  const showSc = scoresVisible();
  const locked = isLocked();
  const totalPts = b.questions.reduce((s, q) => s + (q.bonus ? 0 : q.points), 0);
  const earned = b.questions.reduce((s, q) => s + (sums[q.id]?.best || 0) * q.points, 0);
  const answered = b.summary.filter(s => s.status !== 'unanswered').length;
  const firstOpen = b.questions.find(q => !sums[q.id] || sums[q.id].best === null || sums[q.id].best < 1) || b.questions[0];

  const rows = [];
  let lastSection;
  for (const q of b.questions) {
    if (q.section && q.section !== lastSection) { rows.push(h('tr', { class: 'section' }, h('td', { colspan: 8 }, q.section))); lastSection = q.section; }
    const typeLabel = q.type === 'code' ? (q.language || 'code') : q.type === 'mcq' ? 'choice' : q.type === 'drag' ? ({ list: 'order', parsons: 'order', match: 'match', buckets: 'groups' }[q.dragLayout] || 'drag') : q.dropdown ? 'dropdown' : q.math ? 'math' : 'text';
    rows.push(h('tr', { class: 'q-row' + (testNotStarted() ? ' disabled' : ''), onclick: () => showQuestion(q.id) },
      h('td', { class: 'num' }, `Q${q.index + 1}`),
      h('td', null, h('a', { href: '#', onclick: e => e.preventDefault() }, q.title), q.bonus ? h('span', { class: 'bonus-badge', title: 'Bonus: adds to your score but not to the total' }, '★ Bonus') : null, sums[q.id]?.flagged ? h('span', { class: 'flag-mark', title: 'Flagged for review' }, icon('flag', 14)) : null),
      h('td', null, h('span', { class: `type-chip ${q.type}` }, typeLabel), q.mode === 'save' ? h('span', { class: 'muted small' }, '  save only') : null),
      h('td', { class: 'muted small' }, q.topic || ''),
      h('td', null, diffBadge(q.difficulty, { compact: true })),
      h('td', null, showSc ? statusCell(sums[q.id]) : statusCell(sums[q.id] && { ...sums[q.id], status: sums[q.id].status === 'graded' ? 'saved' : sums[q.id].status })),
      h('td', { class: 'right small nowrap ' + (paceOn() && q.paceMs && (sums[q.id]?.timeMs || 0) > paceTarget(q) ? 'pace-over' : 'muted'), title: paceOn() && q.paceMs ? paceTip(q) : null },
        sums[q.id]?.timeMs >= 1000 ? fmtSpent(sums[q.id].timeMs) : '—', paceOn() && q.paceMs ? h('span', { class: 'muted' }, ` / ${fmtSpent(paceTarget(q))}`) : null),
      h('td', { class: 'right' }, q.bonus ? h('span', { class: 'bonus-pts', title: 'Bonus: adds to your score, not to the total' }, '★ +', showSc ? fmt((sums[q.id]?.best || 0) * q.points) : '—', h('span', { class: 'bonus-of' }, `/${q.points}`)) : showSc ? h('span', { class: 'pts-cell ' + ptsState(sums[q.id]) }, `${fmt((sums[q.id]?.best || 0) * q.points)}/${q.points}`) : `—/${q.points}`)
    ));
  }

  view.innerHTML = '';
  view.append(h('div', { class: 'container' },
    b.errors && b.errors.length ? h('div', { class: 'alert alert-danger' }, h('b', null, `${b.errors.length} question(s) could not be loaded:`), h('div', { class: 'errors' }, b.errors.join('\n'))) : null,
    h('div', { class: 'overview-head' },
      h('div', { class: 'grow' },
        h('div', { class: 'bank-title-row' }, h('h1', null, b.title), diffBadge(b.difficulty, { what: 'Test' })),
        b.description ? md(b.description, null) : null,
        h('div', { class: 'muted small' }, `${b.questions.length} questions · ${answered} attempted`, b.shuffled ? ' · shuffled for this attempt' : '',
          ` · ${b.calculator === 'none' ? 'no calculator' : b.calculator === 'basic' ? 'four-function calculator' : 'scientific calculator'}`,
          (() => { const t = b.summary.reduce((s, x) => s + (x.timeMs || 0), 0); return t >= 60000 ? ` · ${fmtSpent(t)} spent` : ''; })(),
          paceOn() ? [' ', h('span', { id: 'ovPace' }, pacePill(overallPace(), true))] : null)
      ),
      h('div', { class: 'scorebox' },
        h('div', { class: 'muted small' }, 'Total score'),
        showSc
          ? [h('div', { class: 'big' }, `${fmt(earned)}/${fmt(totalPts)}`, h('span', { class: 'muted', style: { fontSize: '16px' } }, `  (${totalPts ? Math.round(earned / totalPts * 100) : 0}%)`)),
            h('div', { class: 'progress' }, h('div', { style: { width: `${totalPts ? earned / totalPts * 100 : 0}%` } }))]
          : h('div', { class: 'big muted' }, locked ? 'Hidden until you finish' : 'Hidden')
      )
    ),
    buildModeCard(b),
    buildAttemptsCard(b),
    h('div', { style: { display: 'flex', gap: '8px', marginBottom: '16px', flexWrap: 'wrap' } },
      firstOpen && !testNotStarted() ? h('button', { class: 'btn btn-primary', onclick: () => showQuestion(firstOpen.id) }, isTestOver() ? 'Review answers' : answered ? 'Continue' : 'Start', icon('arrow')) : null,
      (() => { const f = b.summary.filter(s => s.flagged); return f.length && !testNotStarted() ? h('button', { class: 'btn btn-flag', onclick: () => showQuestion(b.questions.find(q => sums[q.id]?.flagged).id), title: 'Go to the first flagged question (Alt+Shift+F)' }, icon('flag'), `Review flagged (${f.length})`) : null; })(),
      locked ? null : h('button', { class: 'btn btn-outline', onclick: () => showNotes() }, `Notes (${state.notes.length})`),
      modeOf().mode === 'practice' ? h('button', { class: 'btn btn-outline', onclick: startTimer, title: 'A countdown for practice (not enforced). For a real timed test, switch to Test mode.' }, icon('clock'), 'Study timer…') : null,
      h('button', { class: 'btn btn-outline', onclick: doExport, title: 'Ctrl+E' }, icon('download'), 'Export results'),
      h('button', { class: 'btn btn-outline', onclick: () => command('reload-bank') }, icon('reload'), 'Reload from disk'),
      h('button', { class: 'btn btn-outline', onclick: () => command('show-bank') }, 'Show in Explorer'),
      h('span', { class: 'spacer', style: { flex: 1 } }),
      modeOf().mode === 'practice'
        ? h('button', { class: 'btn btn-danger-outline', onclick: async () => {
          const n = modeOf().attempt?.n ?? 1;
          if (!await askConfirm({ title: `Clear practice attempt ${n}?`, danger: true, ok: 'Clear everything', message: 'All saved answers, scores, submissions and AI explanations in this practice attempt are deleted. This cannot be undone.', detail: 'Other attempts and test attempts are not affected. To keep this one, start a new practice attempt instead.' })) return;
          const r = await safely(() => meadow.resetAll(b.id));
          if (r) { state.bank = r; showOverview(); }
        } }, icon('trash'), `Clear practice attempt ${modeOf().attempt?.n ?? 1}`)
        : modeOf().openTest
          ? h('button', { class: 'btn btn-danger-outline', onclick: () => doResetTest(false) }, icon('reload'), `Reset test (attempt ${modeOf().attempt?.n ?? 1})`)
          : (b.attempts?.list || []).length
            ? h('button', { class: 'btn btn-danger-outline', onclick: () => doResetTest(true) }, icon('trash'), 'Clear test history')
            : null
    ),
    h('div', { class: 'card' },
      b.questions.length
        ? h('table', { class: 'qtable' },
          h('thead', null, h('tr', null, h('th', null, ''), h('th', null, 'Question'), h('th', null, 'Type'), h('th', null, 'Topic'), h('th', null, 'Difficulty'), h('th', null, 'Status'), h('th', { class: 'right', title: 'Time spent on each question' }, 'Time'), h('th', { class: 'right' }, 'Points'))),
          h('tbody', null, rows))
        : h('div', { class: 'empty' }, 'This bank has no questions yet. Add folders under questions/ or list them in bank.json, then press F5.')
    )
  ));
  // One question at a time: don't show the list of questions (titles, types and topics would give the next ones away)
  const ot = modeOf().openTest;
  if (ot && ot.linear) {
    const total = b.questions.length, at = Math.min((ot.linearPos || 0) + 1, total);
    [...view.querySelectorAll('.qtable')].filter(t => t.querySelector('tbody .q-row')).forEach(t => t.replaceWith(h('div', { class: 'linear-note' },
      h('div', null, h('b', null, 'One question at a time. '), h('span', { class: 'muted' }, ot.linearPos >= total
        ? `You've answered all ${total} questions. Finish the test to grade it.`
        : `You're on question ${at} of ${total}. Earlier questions are locked and later ones stay hidden until you get there.`)),
      ot.linearPos >= total ? h('button', { class: 'btn btn-primary', onclick: () => doFinishTest() }, 'Finish test')
        : h('button', { class: 'btn btn-primary', onclick: () => showQuestion(b.questions[0].id) }, `Go to question ${at}`, icon('chevRight')))));
  }
  view.scrollTop = 0;
}

// ---------------------------------------------------------------- question
function currentAnswer() {
  const q = state.qv.question;
  if (q.type === 'mcq') {
    return {
      selected: [...view.querySelectorAll('.mcq-area .choice input:checked')].map(i => i.value),
      crossed: [...view.querySelectorAll('.mcq-area .choice.crossed')].map(r => r.dataset.choice)
    };
  }
  if (q.type === 'text') {
    const values = {};
    view.querySelectorAll('[data-blank]').forEach(el => { values[el.dataset.blank] = el.value; });
    return { values };
  }
  if (q.type === 'drag') return view.querySelector('.drag-area')?._getAnswer() || {};
  return { files: state.editors.map(e => ({ name: e.name, content: e.editor.getValue() })) };
}

const saveDraftSoon = debounce(() => {
  if (state.view !== 'question' || !state.qv) return;
  const ans = currentAnswer();
  state.qv.state.draft = ans; // pace counts a typed answer as answered
  paceAnswered[`${state.bank.id}|${state.qid}`] = draftHasAnswer(ans);
  meadow.saveDraft(state.bank.id, state.qid, ans).catch(() => {});
  autoSaveSoon();
}, 700);

const PC_RULES = {
  net: ['Partial credit', 'Each correct choice you tick earns credit; each wrong choice you tick takes the same amount away (never below 0).'],
  each: ['Partial credit (every choice counts)', 'Every choice is scored: ticking a correct one or leaving a wrong one unticked each earns an equal share.'],
  none: ['All or nothing', 'Full credit only if you tick every correct choice and no wrong ones.']
};

// Multiple choice with cross-outs: click the strike button (or right-click a choice) to cross out
// options you have ruled out. Cross-outs are saved with the draft; "Reset cross-outs" clears them.
function buildMcq(q, draft) {
  const sel = new Set(draft?.selected || []);
  const crossed = new Set(draft?.crossed || []);
  const name = `mcq-${q.id}`;
  const area = h('div', { class: 'answer-area mcq-area' });
  const resetBtn = h('button', { class: 'btn btn-link btn-sm xout-reset', title: 'Un-cross every choice' }, '↺ Reset cross-outs');
  const rows = [];
  const refresh = () => {
    rows.forEach(r => {
      r.classList.toggle('selected', r.querySelector('input').checked);
      const on = r.classList.contains('crossed');
      const b = r.querySelector('.xout');
      b.setAttribute('aria-pressed', String(on));
      b.title = on ? 'Undo cross-out' : 'Cross out this choice (or right-click it)';
    });
    resetBtn.hidden = !rows.some(r => r.classList.contains('crossed'));
  };
  const setCrossed = (row, on, fromUndo) => {
    if (!fromUndo && row.classList.contains('crossed') !== on && typeof recordUndo === 'function') {
      const input = row.querySelector('input'), was = input.checked;
      recordUndo({ label: on ? 'cross out' : 'bring back choice', el: row,
        undo: () => { setCrossed(row, !on, true); if (was) { input.checked = true; input.dispatchEvent(new Event('change', { bubbles: true })); } },
        redo: () => setCrossed(row, on, true) });
    }
    row.classList.toggle('crossed', on);
    const input = row.querySelector('input');
    if (on && input.checked) input.checked = false; // a crossed-out choice can't stay selected
    refresh();
    saveDraftSoon();
  };
  q.mcq.choices.forEach((c, i) => {
    const input = h('input', { type: q.mcq.multiple ? 'checkbox' : 'radio', name, value: c.id, checked: sel.has(c.id) && !crossed.has(c.id) });
    const xbtn = h('button', { type: 'button', class: 'xout' }, h('s', null, 'abc'));
    const row = h('label', { class: 'choice' + (crossed.has(c.id) ? ' crossed' : ''), 'data-choice': c.id },
      input, h('span', { class: 'letter' }, `(${LETTERS[i].toLowerCase()})`), h('div', { class: 'ctext' }, md(c.text, q.baseUrl)), xbtn);
    xbtn.addEventListener('click', e => { e.preventDefault(); e.stopPropagation(); setCrossed(row, !row.classList.contains('crossed')); });
    row.addEventListener('contextmenu', e => { e.preventDefault(); setCrossed(row, !row.classList.contains('crossed')); });
    input.addEventListener('change', () => {
      // picking a crossed-out choice brings it back
      if (input.checked) row.classList.remove('crossed');
      refresh();
      saveDraftSoon();
    });
    rows.push(row);
  });
  resetBtn.addEventListener('click', () => { rows.forEach(r => r.classList.remove('crossed')); refresh(); saveDraftSoon(); });
  area.append(
    h('div', { class: 'mcq-head muted small' },
      h('span', { class: 'grow' }, q.mcq.multiple ? ['Select all that apply. ', h('span', { class: 'pc-rule', title: PC_RULES[q.mcq.partialCredit || 'net'][1] }, PC_RULES[q.mcq.partialCredit || 'net'][0])] : ''),
      h('span', { class: 'xout-hint' }, 'Rule out a choice: ', h('s', null, 'abc'), ' or right-click it'),
      resetBtn),
    ...rows);
  refresh();
  return area;
}

// answer panels repeat each part's label without its graphs, unless a graph sets "showInAnswer": true
function answerLabel(label) {
  return String(label).replace(/\n*```graph\s*\n([\s\S]*?)```\n*/g, (all, body) => /"showInAnswer"\s*:\s*true/.test(body) ? all : '\n\n').trim();
}

function buildText(q, draft) {
  const vals = draft?.values || {};
  // a long part (heading, graph, several lines) puts its response under the question instead of beside it
  const isLong = b => /\n|```|<|!\[/.test(b.label || '') || (b.label || '').length > 90 || b.list || b.order;
  const stacked = q.text.blanks.some(isLong);
  return h('div', { class: 'answer-area' + (!stacked && q.text.blanks.every(b => b.choices) ? ' dd-grid' : '') }, q.text.blanks.map(b => {
    const st = (stacked && !b.multiline ? ' stacked' : '') + (b.bonus ? ' bonus-part' : '');
    if (b.order) {
      const saved = Array.isArray(vals[b.id]) && vals[b.id].length === b.order.length && vals[b.id].every(x => b.order.includes(x)) ? vals[b.id] : b.order;
      const list = h('div', { class: 'blank-order', 'data-blank': b.id });
      let dragging = null;
      const row = text => {
        const r = h('div', { class: 'bo-item', draggable: 'true', 'data-v': text },
          h('span', { class: 'bo-grip', 'aria-hidden': 'true' }, '⋮⋮'),
          h('span', { class: 'bo-n' }),
          h('div', { class: 'bo-text' }, md(text, q.baseUrl)),
          h('button', { type: 'button', class: 'btn btn-link btn-sm bo-move', title: 'Move up', onclick: () => { if (r.previousElementSibling) { list.insertBefore(r, r.previousElementSibling); changed(); } } }, '▲'),
          h('button', { type: 'button', class: 'btn btn-link btn-sm bo-move', title: 'Move down', onclick: () => { if (r.nextElementSibling) { list.insertBefore(r.nextElementSibling, r); changed(); } } }, '▼'));
        r.addEventListener('dragstart', e => { dragging = r; r.classList.add('dragging'); e.dataTransfer.effectAllowed = 'move'; e.dataTransfer.setData('text/plain', ''); });
        r.addEventListener('dragend', () => { r.classList.remove('dragging'); dragging = null; changed(); });
        return r;
      };
      let orderSnap = saved.slice();
      const putOrder = arr => { arr.forEach(v => { const r = [...list.children].find(c => c.dataset.v === v); if (r) list.append(r); }); orderSnap = arr.slice(); renumber(); saveDraftSoon(); };
      const renumber = () => list.querySelectorAll('.bo-n').forEach((n, i) => { n.textContent = i + 1; });
      const changed = () => {
        renumber(); saveDraftSoon();
        const now = list.value, before = orderSnap;
        if (now.join('\u0001') === before.join('\u0001')) return;
        orderSnap = now.slice();
        if (typeof recordUndo === 'function') recordUndo({ label: 'reorder', el: list, undo: () => putOrder(before), redo: () => putOrder(now) });
      };
      list.addEventListener('dragover', e => {
        if (!dragging) return;
        e.preventDefault();
        const after = [...list.children].find(c => c !== dragging && e.clientY < c.getBoundingClientRect().top + c.offsetHeight / 2);
        if (after) list.insertBefore(dragging, after); else list.append(dragging);
      });
      saved.forEach(t => list.append(row(t)));
      list.querySelectorAll('.bo-n').forEach((n, i) => { n.textContent = i + 1; });
      Object.defineProperty(list, 'value', { get: () => [...list.children].map(c => c.dataset.v) });
      return h('div', { class: 'blank' + st },
        b.label ? h('label', { class: 'blabel' }, md(b.label, q.baseUrl)) : null,
        h('div', { class: 'muted small' }, 'Drag into the right order (or use the arrows).'),
        list,
        h('span', { class: 'mark', 'data-mark': b.id }));
    }
    if (b.choices && b.list) {
      const cur = new Set([].concat(vals[b.id] ?? []));
      const name = `bl-${q.id}-${b.id}`;
      const group = h('div', { class: 'blank-list', 'data-blank': b.id, role: b.multiple ? 'group' : 'radiogroup' },
        b.choices.map((c, i) => h('label', { class: 'choice' },
          h('input', { type: b.multiple ? 'checkbox' : 'radio', name, value: c, checked: cur.has(c), onchange: saveDraftSoon }),
          h('span', { class: 'letter' }, `(${LETTERS[i].toLowerCase()})`),
          h('div', { class: 'ctext' }, md(c, q.baseUrl)))));
      Object.defineProperty(group, 'value', { get: () => {
        const on = [...group.querySelectorAll('input:checked')].map(x => x.value);
        return b.multiple ? on : (on[0] ?? '');
      } });
      return h('div', { class: 'blank' + st },
        b.label ? h('label', { class: 'blabel' }, md(b.label, q.baseUrl)) : null,
        b.multiple ? h('div', { class: 'muted small' }, 'Select all that apply.') : null,
        group,
        h('span', { class: 'mark', 'data-mark': b.id }));
    }
    if (b.choices) {
      const cur = vals[b.id] ?? '';
      const sel = h('select', { 'data-blank': b.id, 'aria-label': b.label || 'Answer' },
        h('option', { value: '', selected: !cur }, 'Select…'),
        b.choices.map(c => h('option', { value: c, selected: c === cur }, c)));
      sel.addEventListener('change', saveDraftSoon);
      const holder = h('span', { class: 'dd-holder' }, sel);
      fancySelect(sel);
      holder.querySelector('.fselect').classList.add('dd-select');
      return h('div', { class: 'blank dropdown' + st },
        h('label', { class: 'blabel' }, b.label ? md(b.label, q.baseUrl) : ''),
        holder,
        h('span', { class: 'dd-suffix' }, b.suffix ? md(b.suffix, q.baseUrl) : ''),
        h('span', { class: 'mark', 'data-mark': b.id }));
    }
    const field = b.multiline
      ? h('textarea', { 'data-blank': b.id, rows: b.rows, placeholder: b.placeholder || '', value: vals[b.id] ?? '', spellcheck: true })
      : h('input', { type: 'text', class: b.math ? 'math-input' : null, 'data-blank': b.id, placeholder: b.placeholder || (b.math ? 'e.g. 2xy + sin(z), ⟨1, 2, 3⟩' : b.numeric ? 'number (π, √, fractions ok)' : ''), value: vals[b.id] ?? '', spellcheck: false, autocomplete: 'off', style: b.width ? { width: b.width } : null });
    if ((b.math || b.numeric) && !b.multiline) field.addEventListener('input', () => { if (autoSymbols(field)) field.dispatchEvent(new Event('input', { bubbles: true })); }); // pi, sqrt, cbrt -> π √ ∛ (and refresh the preview)
    field.addEventListener('input', saveDraftSoon);
    field.addEventListener('keydown', e => { if (e.key === 'Enter' && !b.multiline && !e.ctrlKey) { e.preventDefault(); doSubmit(q.mode === 'grade'); } });
    const isMath = (b.math || b.numeric) && !b.multiline; // only number and formula boxes are math editors
    const wrapField = isMath ? h('span', { class: 'mf-wrap' }, field) : field;
    if (isMath) mountMathField(field, () => doSubmit(q.mode === 'grade'));
    return h('div', { class: 'blank' + (b.multiline ? ' multiline' : '') + st },
      b.label ? h('label', { class: 'blabel' }, md(b.label, q.baseUrl)) : null,
      wrapField,
      b.suffix ? h('span', null, b.suffix) : null,
      (b.math || b.numeric) && !b.multiline ? h('button', { class: 'btn btn-link btn-sm sym-open', title: 'Symbols panel (Ctrl+M)', onmousedown: e => e.preventDefault(), onclick: () => { symbolTarget = field._mathfield || field; (field._mathfield || field).focus(); toggleSymbols(true); } }, 'Σ') : null,
      h('span', { class: 'mark', 'data-mark': b.id }),
      (b.math || b.numeric) && !b.multiline ? mathPreview(field, b.math) : null);
  }));
}

const LANG_NAMES = { java: 'Java', python: 'Python', javascript: 'JavaScript', c: 'C', cpp: 'C++', json: 'JSON', markdown: 'Markdown', plaintext: 'Text', html: 'HTML', css: 'CSS', sql: 'SQL', xml: 'XML' };
const editorFontSize = () => Math.min(24, Math.max(10, state.settings.editorFontSize || 14));
function editorTextOptions() {
  const size = editorFontSize();
  return { fontSize: size, lineHeight: Math.round(size * 1.6) };
}
function setEditorFont(delta) {
  state.settings.editorFontSize = Math.min(24, Math.max(10, editorFontSize() + delta));
  for (const e of state.editors) { e.editor.updateOptions(editorTextOptions()); e.fit(); }
  toast(`Code size ${state.settings.editorFontSize}px`);
  meadow.setSettings({ editorFontSize: state.settings.editorFontSize }).catch(() => {});
}

function buildCode(q, draft) {
  const wrap = h('div', { class: 'answer-area code-area' });
  const draftFiles = Object.fromEntries((draft?.files || []).map(f => [f.name, f.content]));
  const pending = [];
  for (const f of q.code.files) {
    const host = h('div', { class: 'editor-host' });
    const value = draftFiles[f.name] ?? f.content;
    const resetBtn = f.readOnly ? null : h('button', { class: 'btn btn-link btn-sm', title: 'Replace this file with the original starter code' }, 'Reset');
    const grip = h('div', { class: 'editor-resize', title: 'Drag to resize the editor. Double-click to fit the code again.' });
    const lang = langOf(f.name);
    const card = h('div', { class: 'editor-card' + (f.readOnly ? ' ro-card' : '') },
      h('div', { class: 'editor-title' },
        h('span', { class: 'ed-file' }, icon('code'), f.name),
        h('span', { class: 'ed-lang' }, LANG_NAMES[lang] || lang),
        f.readOnly ? h('span', { class: 'ro', title: 'You can read this file but not change it' }, 'read only') : null,
        h('span', { class: 'grow' }),
        h('span', { class: 'ed-tools' },
          h('button', { class: 'icon-btn ghost', title: 'Smaller code text', onclick: () => setEditorFont(-1) }, 'A−'),
          h('button', { class: 'icon-btn ghost', title: 'Larger code text', onclick: () => setEditorFont(1) }, 'A+'),
          resetBtn)),
      host, grip);
    if (f.note) wrap.append(h('div', { class: 'file-note' }, md(f.note, q.baseUrl)));
    wrap.append(card);
    pending.push({ f, host, value, resetBtn, grip });
  }
  if (q.code.canRun) wrap.append(buildRunPanel(q));
  loadMonaco().then(m => {
    if (state.qv?.question.id !== q.id) return;
    const mono = getComputedStyle(document.documentElement).getPropertyValue('--mono').trim() || 'Consolas, monospace';
    for (const { f, host, value, resetBtn, grip } of pending) {
      const editor = m.editor.create(host, {
        value, language: langOf(f.name), readOnly: f.readOnly, theme: monacoTheme(),
        ...editorTextOptions(), fontFamily: mono, fontLigatures: false,
        tabSize: 4, insertSpaces: true, detectIndentation: false,
        minimap: { enabled: false }, scrollBeyondLastLine: false, automaticLayout: true, fixedOverflowWidgets: true, wordWrap: 'off',
        renderLineHighlight: 'all', renderLineHighlightOnlyWhenFocus: true, renderWhitespace: 'selection', roundedSelection: true,
        lineNumbersMinChars: 3, lineDecorationsWidth: 12, glyphMargin: false, folding: true, showFoldingControls: 'mouseover',
        cursorBlinking: 'smooth', cursorWidth: 2, cursorSmoothCaretAnimation: 'on', smoothScrolling: true,
        bracketPairColorization: { enabled: true }, guides: { indentation: true, highlightActiveIndentation: true, bracketPairs: false }, matchBrackets: 'always',
        overviewRulerLanes: 0, overviewRulerBorder: false, hideCursorInOverviewRuler: true, stickyScroll: { enabled: false },
        scrollbar: { alwaysConsumeMouseWheel: false, verticalScrollbarSize: 10, horizontalScrollbarSize: 10, useShadows: false },
        padding: { top: 10, bottom: 10 }
      });
      const entry = { name: f.name, editor, starter: f.content, userHeight: null, fit: null };
      // Grows with the code (160–640 px) until you drag the handle; double-click the handle to fit again.
      const fit = () => {
        const hgt = entry.userHeight ?? Math.min(Math.max(editor.getContentHeight() + 2, 160), 640);
        host.style.height = `${hgt}px`;
        editor.layout();
      };
      entry.fit = fit;
      editor.onDidContentSizeChange(fit);
      fit();
      grip.addEventListener('mousedown', e => {
        e.preventDefault();
        grip.classList.add('dragging');
        const y0 = e.clientY, h0 = host.getBoundingClientRect().height;
        const move = ev => { entry.userHeight = Math.round(Math.min(Math.max(h0 + ev.clientY - y0, 100), 1600)); fit(); };
        const up = () => { grip.classList.remove('dragging'); window.removeEventListener('mousemove', move); window.removeEventListener('mouseup', up); };
        window.addEventListener('mousemove', move);
        window.addEventListener('mouseup', up);
      });
      grip.addEventListener('dblclick', () => { entry.userHeight = null; fit(); });
      editor.onDidChangeModelContent(saveDraftSoon);
      editor.addCommand(m.KeyMod.CtrlCmd | m.KeyCode.Enter, () => doSubmit(q.mode === 'grade'));
      editor.addCommand(m.KeyMod.CtrlCmd | m.KeyCode.KeyS, () => doSubmit(false));
      editor.addCommand(m.KeyMod.CtrlCmd | m.KeyCode.Quote, () => doRun());
      if (resetBtn) {
        resetBtn.addEventListener('click', async () => {
          if (await askConfirm({ title: `Reset ${f.name}?`, message: 'The file goes back to the original starter code. Your changes to this file will be lost.', ok: 'Reset file', danger: true })) editor.setValue(f.content);
        });
      }
      state.editors.push(entry);
    }
  }).catch(e => toast('Could not load the code editor: ' + e.message, true));
  return wrap;
}

function buildRunPanel(q) {
  const out = h('pre', { class: 'console', id: 'console', tabindex: '0', 'aria-label': 'Program output', 'aria-live': 'polite' },
    h('span', { class: 'info' }, `Press Run to compile and run ${q.code.main}${q.code.language === 'java' ? '.main()' : ''}. Output is not graded.`));
  const dot = h('span', { class: 'dot', hidden: true });
  const stdin = h('textarea', { class: 'stdin-box', id: 'stdin', placeholder: 'Input for your program (stdin). Type each value on its own line…', hidden: true, spellcheck: false });
  const inTab = h('button', { type: 'button', class: 'run-tab', title: 'Text your program reads from standard input' }, icon('keyboard'), 'Input', dot);
  inTab.addEventListener('click', () => { stdin.hidden = !stdin.hidden; inTab.classList.toggle('on', !stdin.hidden); if (!stdin.hidden) stdin.focus(); });
  stdin.addEventListener('input', () => { dot.hidden = !stdin.value; });
  return h('div', { class: 'run-panel' },
    h('div', { class: 'run-bar' },
      h('button', { class: 'btn btn-success btn-sm', id: 'runBtn', onclick: doRun, title: "Run (Ctrl+')" }, icon('play'), 'Run'),
      h('span', { class: 'muted small' }, h('kbd', null, "Ctrl+'")),
      h('span', { class: 'run-tabs' }, h('span', { class: 'run-tab on', style: { cursor: 'default' } }, icon('terminal'), 'Output'), inTab),
      h('span', { class: 'grow' }),
      h('span', { class: 'run-status', id: 'runStatus', hidden: true }),
      h('button', { class: 'btn btn-outline btn-sm', title: 'Clear the output', onclick: () => { out.innerHTML = ''; $('#runStatus').hidden = true; } }, 'Clear')
    ),
    stdin,
    out
  );
}

function setRunStatus(text, tone) {
  const st = $('#runStatus');
  if (!st) return;
  st.hidden = !text;
  st.textContent = text || '';
  st.className = 'run-status' + (tone ? ' ' + tone : '');
}

async function doRun() {
  const q = state.qv?.question;
  if (!q || q.type !== 'code' || !q.code.canRun) return;
  const btn = $('#runBtn');
  const out = $('#console');
  if (!btn || btn.disabled) return;
  btn.disabled = true;
  btn.replaceChildren(h('span', { class: 'spinner' }), ' Running…');
  setRunStatus('running…', 'busy');
  out.innerHTML = '';
  out.append(h('span', { class: 'info' }, 'Compiling and running…'));
  const r = await safely(() => meadow.run(state.bank.id, q.id, currentAnswer().files, $('#stdin')?.value || ''));
  if (!btn.isConnected) return;
  btn.disabled = false;
  btn.replaceChildren(icon('play'), 'Run');
  out.innerHTML = '';
  if (!r) { setRunStatus('', null); return; }
  if (r.error) { out.append(h('span', { class: 'err' }, r.error)); setRunStatus('error', 'bad'); return; }
  if (r.compileError) { out.append(h('span', { class: 'err' }, h('span', { class: 'err-head' }, 'Compilation failed'), r.compileError)); setRunStatus('compile error', 'bad'); return; }
  if (r.stdout) out.append(r.stdout);
  if (r.stderr) out.append(h('span', { class: 'err' }, (r.stdout && !r.stdout.endsWith('\n') ? '\n' : '') + r.stderr));
  if (!r.stdout && !r.stderr) out.append(h('span', { class: 'info' }, '(no output)'));
  if (r.timedOut) setRunStatus(`stopped: time limit · ${r.ms} ms`, 'bad');
  else setRunStatus(`exit ${r.exitCode} · ${r.ms} ms`, r.exitCode === 0 ? 'ok' : 'bad');
}

async function showQuestion(qid) {
  flushQTime();
  autoSaveNow();
  autoSaveDirty = false;
  if (testNotStarted()) { toast('Start the test first: pick a time limit and click Start attempt.'); return; }
  disposeEditors();
  const qv = await safely(() => meadow.getQuestion(state.bank.id, qid));
  if (!qv) return;
  state.view = 'question';
  state.qid = qv.question.id; // one question at a time sends you to the current question
  state.qv = qv;
  qTimeUpFired = false;
  qOverAtOpen = !!(qv.state.qLimitMs && (qv.state.timeMs || 0) >= qv.state.qLimitMs);
  state.hintShown = false;
  setActiveNav();
  const q = qv.question;
  const draft = qv.state.draft;

  const answer = q.type === 'mcq' ? buildMcq(q, draft) : q.type === 'text' ? buildText(q, draft) : q.type === 'drag' ? buildDrag(q, draft) : buildCode(q, draft);
  const footer = h('div', { class: 'card-footer', id: 'qfooter' });
  const qcard = h('div', { class: 'card' },
    h('div', { class: 'card-header primary' },
      h('span', null, `Question ${q.index + 1}`), h('span', { style: { opacity: .85, fontWeight: 400 } }, `· ${q.title}`),
      h('span', { class: 'grow' }),
      diffBadge(q.difficulty),
      q.topic ? h('span', { class: 'badge', style: { background: 'rgba(255,255,255,.18)' } }, q.topic) : null,
      h('span', { class: 'badge', style: { background: 'rgba(255,255,255,.18)' } }, `${q.points} pt${q.points === 1 ? '' : 's'}`),
      q.bonus ? h('span', { class: 'bonus-badge', title: 'Bonus question: adds to your score but not to the total, so you can go past 100%' }, '★ Bonus') : null,
      h('button', { class: 'flag-btn', id: 'flagBtn', type: 'button', onclick: () => toggleFlag() })
    ),
    withPassage(q, h('div', { class: 'card-body question-body' },
      md(q.prompt, q.baseUrl),
      (q.type === 'code' || (state.bank.referenceSheet && String(state.bank.referenceSheet).toLowerCase() !== 'none')) ? (() => { const slot = h('div', { class: 'ref-slot' }); mountRefCard(slot); return slot; })() : null,
      h('div', { id: 'hintSlot' }),
      answer,
      h('div', { id: 'idkSlot' })
    )),
    footer
  );

  view.innerHTML = '';
  view.append(h('div', { class: 'container' + (q.passage ? ' wide' : '') }, h('div', { class: 'row' },
    h('div', { class: 'col-main' }, qcard, h('div', { id: 'answerSlot' }), h('div', { id: 'subsSlot' })),
    h('div', { class: 'col-side', id: 'sideSlot' })
  )));
  view.scrollTop = 0;
  renderQuestionState();
}

function renderQuestionState() {
  const { question: q, state: st, position } = state.qv;
  // footer buttons
  const footer = $('#qfooter');
  footer.innerHTML = '';
  const noAttempts = st.attemptsLeft === 0;
  let info;
  if (st.locked && st.liveGrade) {
    footer.append(
      h('button', { class: 'btn btn-primary', id: 'gradeBtn', disabled: noAttempts, onclick: () => doSubmit(true), title: 'Ctrl+Enter' }, 'Save & Grade'),
      h('button', { class: 'btn btn-secondary', id: 'saveBtn', onclick: () => doSubmit(false), title: 'Ctrl+S' }, 'Save only'));
    info = `${st.attemptsLeft} of ${st.liveGrade.max} graded submission${st.liveGrade.max === 1 ? '' : 's'} left · your best score counts`;
  } else if (st.locked) {
    footer.append(h('button', { class: 'btn btn-primary', id: 'saveBtn', onclick: () => doSubmit(false), title: 'Ctrl+S' }, 'Save answer'));
    info = 'Test mode: your last saved answer is graded when you finish the test.';
  } else if (st.finished) {
    info = 'Test finished: you are reviewing your graded answers. Retake the test from the overview to answer again.';
  } else if (q.mode === 'grade') {
    footer.append(
      h('button', { class: 'btn btn-primary', id: 'gradeBtn', disabled: noAttempts, onclick: () => doSubmit(true), title: 'Ctrl+Enter' }, 'Save & Grade'),
      h('button', { class: 'btn btn-secondary', id: 'saveBtn', onclick: () => doSubmit(false), title: 'Ctrl+S' }, 'Save only')
    );
    info = q.maxAttempts ? `${st.attemptsLeft} of ${q.maxAttempts} graded attempts left` : `${st.gradedCount} graded attempt${st.gradedCount === 1 ? '' : 's'} · unlimited`;
  } else {
    footer.append(h('button', { class: 'btn btn-primary', id: 'saveBtn', onclick: () => doSubmit(false), title: 'Ctrl+S' }, 'Save'));
    info = 'This question is saved but not auto-graded.';
  }
  footer.append(h('span', { class: 'grow' }));
  if (!st.finished) footer.append(autoSaveToggle(true), h('span', { class: 'muted small autosave-status', id: 'autosaveStatus' }));
  footer.append(h('span', { class: 'muted small' }, info));
  renderIdk(q, st);
  renderFlag();

  // correct answer
  const ans = $('#answerSlot');
  ans.innerHTML = '';
  const hideAns = modeOf().mode === 'practice' && !modeOf().showScores && !shownAnswers.has(q.id);
  if (st.correctAnswer && !hideAns) ans.append(buildCorrectAnswer(q, st.correctAnswer));
  if (st.frqKey && st.submissions.length) ans.append(buildFrqScoring(q, st));

  // submissions
  const subs = $('#subsSlot');
  subs.innerHTML = '';
  st.submissions.forEach((s, i) => subs.append(buildSubmission(q, s, st.submissions.length - i, i === 0)));

  // sidebar
  const side = $('#sideSlot');
  side.innerHTML = '';
  const qNotes = state.notes.slice(0, 8);
  side.append(
    h('div', { class: 'card side-card' },
      h('div', { class: 'card-header' }, `Question ${q.index + 1} of ${position.total}`),
      h('div', { class: 'card-body' },
        h('div', { class: 'nav-pair', style: { marginBottom: '10px' } },
          state.qv.state.linear
            ? h('button', { class: 'btn btn-primary linear-next', onclick: () => advanceLinear(false) }, position.index + 1 >= position.total ? 'Done: last question' : 'Next question', icon('chevRight'))
            : [h('button', { class: 'btn btn-outline', disabled: !position.prev, onclick: () => showQuestion(position.prev), title: 'Alt+←' }, icon('chevLeft'), 'Previous'),
              h('button', { class: 'btn btn-outline', disabled: !position.next, onclick: () => showQuestion(position.next), title: 'Alt+→' }, 'Next', icon('chevRight'))]
        ),
        position.flagged && position.flagged.length ? h('div', { class: 'side-flagged' }, icon('flag', 14), h('span', { class: 'grow' }, `${position.flagged.length} flagged`),
          h('button', { class: 'btn btn-link btn-sm', onclick: () => gotoFlagged(1), title: 'Alt+Shift+F', disabled: position.flagged.length === 1 && position.flagged[0] === q.id }, 'Next flagged', icon('chevRight'))) : null,
        h('div', { class: 'side-row' }, h('span', { class: 'muted' }, 'Type'), h('span', null, q.frq ? 'Free response (FRQ)' : q.type === 'code' ? `Coding (${q.code.language})` : q.type === 'mcq' ? (q.mcq.multiple ? 'Select all' : 'Multiple choice') : q.type === 'drag' ? ({ list: 'Put in order', parsons: 'Build the answer', match: 'Matching' }[q.drag.layout] || 'Sort into groups') : q.text.blanks.every(b => b.choices) ? 'Dropdown' : 'Type-in')),
        h('div', { class: 'side-row' }, h('span', { class: 'muted' }, 'Calculator'), h('span', { class: calcMode() === 'none' ? 'muted' : null }, CALC_NAMES[calcMode()] || '—')),
        h('div', { class: 'side-row' }, h('span', { class: 'muted' }, 'Grading'), h('span', null, st.locked ? (st.liveGrade ? `Save & Grade (${st.attemptsLeft} left)` : 'Graded at the end') : q.mode === 'grade' ? 'Save & Grade' : 'Save only')),
        h('div', { class: 'side-row' }, h('span', { class: 'muted' }, st.finished ? 'Test score' : 'Best score'),
          st.best === null ? h('span', { class: 'muted' }, st.locked ? 'hidden' : '—')
            : !scoresVisible() ? h('span', { class: 'muted' }, 'hidden')
              : h('span', null, `${fmt(st.best * q.points)}/${q.points}  `, scoreBadge(st.best))),
        h('div', { class: 'side-row' }, h('span', { class: 'muted' }, 'Submissions'), h('span', { title: 'Save & Grade presses. Save only is not counted.' }, String(q.mode === 'grade' && !isLocked() ? st.submissions.filter(x => x.graded && !(x.result && x.result.compileError)).length : st.submissions.length))), // only graded ones count, unless this question is only graded at the end
        h('div', { class: 'side-row', title: 'Counted while this question is open, Meadow is in front and you are active. Saved with your progress.' },
          h('span', { class: 'muted' }, 'Time on question'), h('span', null, h('span', { id: 'qTimeVal' }, fmtSpent(qTimeShown(), true)), paceOn() && q.paceMs ? h('span', { class: 'muted', id: 'qTargetVal' }, ` / ${fmtSpent(paceTarget(q))}`) : null)),
        paceOn() && q.paceMs ? h('div', { class: 'pace-box', id: 'qPace', title: paceTip(q) }) : null,
        paceOn() ? h('div', { class: 'side-row' }, h('span', { class: 'muted' }, 'Overall pace'), h('span', { id: 'qPaceAll' })) : null,
        paceOn() ? h('div', { class: 'muted small pace-need', id: 'qPaceNeed', hidden: true }) : null
      )
    ),
    h('div', { class: 'card side-card' },
      h('div', { class: 'card-body side-actions' },
        q.hint ? h('button', { class: 'btn btn-outline', onclick: toggleHint }, icon('bulb'), 'Show hint') : null,
        calcMode() && calcMode() !== 'none' ? h('button', { class: 'btn btn-outline', onclick: () => toggleCalc(true), title: 'Ctrl+J' }, icon('calc'), 'Calculator') : null,
        (st.canReveal && !st.revealed) || (hideAns && st.correctAnswer)
          ? h('button', { class: 'btn btn-outline', onclick: () => { shownAnswers.add(q.id); if (st.revealed) { renderQuestionState(); $('#answerSlot').scrollIntoView({ behavior: 'smooth' }); } else doReveal(); } }, icon('eye'), 'Show correct answer')
          : null,
        q.type === 'mcq' && q.mcq.shuffle ? h('button', { class: 'btn btn-outline', onclick: doNewVariant }, icon('shuffle'), 'Shuffle choices') : null,
        h('button', { class: 'btn btn-outline', onclick: () => showOverview() }, icon('list'), 'All questions'),
        st.finished ? null : h('button', { class: 'btn btn-danger-outline', onclick: doReset }, 'Reset question')
      )
    ),
    st.locked ? h('div', { class: 'card side-card' }, h('div', { class: 'card-body small muted' }, 'Test mode: hints, notes, answers and the AI tutor are turned off.')) : h('div', { class: 'card side-card' },
      h('div', { class: 'card-header' }, h('span', { class: 'grow' }, 'Notes'), h('button', { class: 'btn btn-link btn-sm', onclick: () => toggleDrawer(true) }, 'Open panel')),
      h('div', { class: 'card-body' },
        qNotes.length
          ? h('ul', { class: 'note-links' }, qNotes.map(n => h('li', null, h('button', { onclick: () => openDrawer(n.path) }, n.name))),
            state.notes.length > qNotes.length ? h('li', { class: 'muted small' }, `+${state.notes.length - qNotes.length} more in the panel`) : null)
          : h('div', { class: 'muted small' }, 'No notes yet. ', h('button', { class: 'btn-link', onclick: () => showNotes() }, 'Add notes'))
      )
    ),
    h('div', { class: 'muted small', style: { padding: '0 4px' } },
      h('kbd', null, 'Ctrl+Enter'), ' grade  ', h('kbd', null, 'Ctrl+S'), ' save', q.type === 'code' && q.code.canRun ? ['  ', h('kbd', null, "Ctrl+'"), ' run'] : null)
  );
  const pn = partsNav(q, st);
  if (pn) side.firstChild.after(pn);
  if (state.hintShown) showHintBox();
}

// Parts map for long multi-part questions: one tile per part, green ✓ / red ✗ from the latest graded
// submission, filled once answered. Click a tile to jump to that part and fix it.
// points colour: grey = not tried yet, plain = tried but 0, yellow = partly right, green = full marks
function ptsState(sum) {
  if (!sum || sum.best === null || sum.best === undefined || sum.status === 'unanswered') return 'none';
  return sum.best >= 1 - 1e-9 ? 'full' : sum.best > 0 ? 'part' : 'zero';
}

function partsNav(q, st) {
  if (q.type !== 'text' || !q.text || q.text.blanks.length < 3 || q.frq) return null;
  const last = st.submissions.find(x => x.graded && x.blanks);
  const shown = last && (last.liveGraded || scoresVisible() || revealedSubs.has(last.id));
  const marks = shown ? Object.fromEntries(last.blanks.map(b => [b.id, b.correct])) : {};
  // a part left empty in that submission counts as not attempted (grey), not as wrong
  const triedIn = id => { const v = last?.answer?.values?.[id]; return Array.isArray(v) ? v.length > 0 : String(v ?? '').trim() !== ''; };
  // "**3a.**" -> 3a; a plain lettered part "**(a)**" / "(b)" / "c." with no number -> a, b, c (all one section)
  const nameOf = (b, i) => {
    const L = String(b.label || '');
    const num = (L.match(/\*\*\s*(\d+\s*[a-z]?)\s*[.)]?\s*\*\*/i) || [])[1];
    if (num) return num.replace(/\s+/g, '');
    const letter = (L.match(/^\s*(?:#{1,4}[^\n]*\n+)?\s*\**\s*\(?([a-z])\s*[.)]\s*\**/i) || [])[1];
    return letter ? letter.toLowerCase() : String(i + 1);
  };
  const plain = t => String(t || '').replace(/```[\s\S]*?```/g, '').replace(/[#*_`>$\\]/g, '').replace(/\s+/g, ' ').trim().slice(0, 110);
  const filled = id => { const el = $(`#view [data-blank="${id}"]`); const v = el ? el.value : ''; return Array.isArray(v) ? v.length > 0 : String(v ?? '').trim() !== ''; };
  const totalW = q.text.blanks.reduce((t, b) => t + (b.bonus ? 0 : (b.weight ?? 1)), 0) || 1;
  const ptsOf = b => { const p = (q.points || 0) * (b.weight ?? 1) / totalW; return Math.round(p * 100) / 100; };
  const ptsText = (b, m) => { const p = ptsOf(b); return m === 'ok' ? `${p}/${p}` : m === 'bad' || m === 'skip' ? `0/${p}` : `${p} pt${p === 1 ? '' : 's'}`; };
  // group parts by step: "3a", "3b" -> row 3 with tiles a, b
  const groups = [];
  let secTitle = '';
  const tiles = q.text.blanks.map((b, i) => {
    const name = nameOf(b, i);
    const mm = name.match(/^(\d+)([a-z]?)$/i) || (/^[a-z]$/.test(name) ? [null, '1', name] : [null, name, '']);
    const step = mm[1], sub = mm[2] || '';
    const m = b.id in marks ? (marks[b.id] ? 'ok' : triedIn(b.id) ? 'bad' : 'skip') : '';
    const t = h('button', { type: 'button', class: 'pn-tile' + (m ? ' ' + m : '') + (b.bonus ? ' bonus' : ''), 'data-part': b.id, title: `${name}: ${plain(b.label)}`,
      onclick: () => jumpToPart(b.id) },
      sub || step);
    const head = (String(b.label || '').match(/^#{1,4}\s+(.+)$/m) || [])[1];
    if (head) secTitle = head.replace(/^\s*\d+\s*[·.:)\-–]\s*/, '').replace(/[*_`$]/g, '').trim();
    t.title = `${secTitle ? secTitle + ' · ' : ''}Part ${name}${b.bonus ? ' (bonus)' : ''} · ${ptsText(b, m)}${m === 'ok' ? ' ✓' : m === 'bad' ? ' ✗' : m === 'skip' ? ' (not answered)' : ''}`;
    t._pts = ptsOf(b); t._m = m;
    let g = groups[groups.length - 1];
    if (!g || g.step !== step || !sub) { g = { step, sub: !!sub, tiles: [], title: secTitle }; groups.push(g); }
    else if (!g.title) g.title = secTitle;
    g.tiles.push(t);
    return t;
  });
  const fmtP = x => String(Math.round(x * 100) / 100);
  const rows = groups.map(g => {
    const tot = g.tiles.reduce((a, t) => a + t._pts, 0), got = g.tiles.reduce((a, t) => a + (t._m === 'ok' ? t._pts : 0), 0);
    const graded = g.tiles.some(t => t._m === 'ok' || t._m === 'bad'); // attempted and graded
    const state = !graded ? '' : got >= tot - 1e-9 ? ' ok' : got > 0 ? ' part' : g.tiles.every(t => t._m === 'bad') ? ' zero' : ' tried'; // red only when every part was tried and wrong
    const sec = h('div', { class: 'pn-sec' + state, title: g.title || `Section ${g.step}` },
      h('button', { type: 'button', class: 'pn-step', title: g.title || `Section ${g.step}`, 'data-tip': g.title || `Section ${g.step}`, onclick: () => jumpToPart(g.tiles[0].dataset.part, true) }, g.step),
      h('div', { class: 'pn-tiles' }, g.tiles),
      h('span', { class: 'pn-secpts' }, `${graded ? fmtP(got) + '/' : ''}${fmtP(tot)} ${tot === 1 ? 'pt' : 'pts'}`));
    return sec;
  });
  const refresh = () => tiles.forEach((t, i) => t.classList.toggle('filled', filled(q.text.blanks[i].id)));
  const nOk = Object.values(marks).filter(Boolean).length, nBad = tiles.filter(t => t._m === 'bad').length;
  const firstBad = q.text.blanks.find(b => marks[b.id] === false);
  const open = localStorage.getItem('meadow-parts-open') === '1';
  const body = h('div', { class: 'card-body', hidden: !open });
  const chev = h('span', { class: 'pn-chev' }, open ? '▴' : '▾');
  const card = h('div', { class: 'card side-card parts-nav' + (open ? '' : ' collapsed') },
    h('button', { type: 'button', class: 'card-header pn-head', title: 'Show or hide the parts', onclick: () => {
      body.hidden = !body.hidden; card.classList.toggle('collapsed', body.hidden); chev.textContent = body.hidden ? '▾' : '▴';
      if (!body.hidden) fitSections();
      localStorage.setItem('meadow-parts-open', body.hidden ? '' : '1');
    } }, h('span', { class: 'grow' }, `${groups.length} Section${groups.length === 1 ? '' : 's'} · ${q.text.blanks.length} Parts`),
      shown ? h('span', { class: 'pn-sum' }, h('span', { class: 'pn-dot ok' }), nOk, h('span', { class: 'pn-dot bad' }), nBad) : null, chev),
    body);
  body.append(...[
      h('div', { class: 'pn-grid' }, rows),
      firstBad ? h('button', { class: 'btn btn-outline btn-sm pn-next', onclick: () => {
        const bads = q.text.blanks.filter(b => marks[b.id] === false);
        const cur = card._lastBad ? bads.findIndex(b => b.id === card._lastBad) : -1;
        const b = bads[(cur + 1) % bads.length]; card._lastBad = b.id; jumpToPart(b.id);
      } }, h('span', { class: 'pn-dot bad' }), 'Next wrong part', icon('chevRight')) : null].filter(Boolean));
  const view = $('#view');
  if (view) { view.addEventListener('input', refresh); view.addEventListener('change', refresh); }
  function fitSections() {
    // up to 3 parts: half width; 4 or more: a full row (that wraps if it has to)
    // and any section whose tiles would wrap at half width (e.g. once the points read "5/5 pts"), or the only section
    rows.forEach(r => r.classList.toggle('wide', rows.length === 1 || r.querySelectorAll('.pn-tile').length >= 4));
    for (const r of rows) {
      if (r.classList.contains('wide')) continue;
      const ts = r.querySelectorAll('.pn-tile');
      if (ts.length > 1 && ts[ts.length - 1].offsetTop > ts[0].offsetTop + 2) r.classList.add('wide');
    }
  }
  fitSections(); requestAnimationFrame(() => { if (!body.hidden) fitSections(); }); // again once it is on the page, to measure
  requestAnimationFrame(refresh);
  return card;
}
// a part's label in a submission: its heading jumps to the section, its question text (outlined) jumps to the part
function jumpLabel(label, q, id) {
  const m = md(label, q.baseUrl);
  const box = h('div', { class: 'blabel jump-label' });
  let rest = null;
  for (const el of [...m.childNodes]) {
    if (el.nodeType === 1 && /^H[1-4]$/.test(el.tagName)) {
      rest = null;
      box.append(h('button', { type: 'button', class: 'jump-head', title: 'Go to this section', onclick: () => jumpToPart(id, true) }, ...el.childNodes));
    } else {
      if (!rest) { rest = h('div', { class: 'jump-part markdown', role: 'button', tabindex: '0', title: 'Go to this part', onclick: () => jumpToPart(id),
        onkeydown: e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); jumpToPart(id); } } }); box.append(rest); }
      rest.append(el);
    }
  }
  return box;
}

function jumpToPart(id, section) {
  const el = $(`#view .answer-area [data-blank="${id}"]`);
  const row = el && el.closest('.blank');
  if (!row) return;
  if (section) { // a section starts at its first part's heading: show that at the top
    row.scrollIntoView({ behavior: 'smooth', block: 'start' });
    row.classList.remove('pn-flash'); void row.offsetWidth; row.classList.add('pn-flash');
    return;
  }
  row.scrollIntoView({ behavior: 'smooth', block: 'center' });
  row.classList.remove('pn-flash'); void row.offsetWidth; row.classList.add('pn-flash');
  setTimeout(() => {
    const f = row.querySelector('math-field, input:not([type=radio]):not([type=checkbox]), textarea, .fselect button, .fselect, input, .bo-item');
    if (f && f.focus) f.focus({ preventScroll: true });
  }, 350);
}

function toggleHint() {
  state.hintShown = !state.hintShown;
  if (state.hintShown) showHintBox(); else $('#hintSlot').innerHTML = '';
}
function showHintBox() {
  const q = state.qv.question;
  const slot = $('#hintSlot');
  slot.innerHTML = '';
  slot.append(h('div', { class: 'hint-box' }, h('b', null, 'Hint: '), md(q.hint, q.baseUrl)));
}

function buildCorrectAnswer(q, ca) {
  const body = h('div', { class: 'card-body' });
  if (q.type === 'mcq' && ca.correctChoices) {
    body.append(h('div', null, q.mcq.choices.map((c, i) => ca.correctChoices.includes(c.id)
      ? h('div', { class: 'choice is-correct', style: { cursor: 'default' } }, h('span', { class: 'letter' }, `(${LETTERS[i].toLowerCase()})`), h('div', { class: 'ctext' }, md(c.text, q.baseUrl), ca.feedback?.[c.id] ? h('div', { class: 'cfeedback' }, ca.feedback[c.id]) : null))
      : null)));
  }
  if (q.type === 'text' && ca.blanks) {
    const anyKey = ca.blanks.some(b => b.answer);
    if (anyKey) {
      const stackA = ca.blanks.some(b => /\n|```|<|!\[/.test(b.label || '') || (b.label || '').length > 90);
      body.append(h('div', null, ca.blanks.map(b => h('div', { class: 'blank answer-row' + (stackA ? ' stacked' : '') },
        b.label ? h('span', { class: 'blabel' }, md(answerLabel(b.label), q.baseUrl)) : null,
        b.math || b.numeric ? answerDisplay(b.answer) : h('code', { style: { fontSize: '15px' } }, b.answer),
        b.approx ? h('span', { class: 'muted approx' }, `≈ ${b.approx}`) : null))));
    }
  }
  if (q.type === 'drag' && ca.drag) {
    body.append(dragSummary(q, ca.drag, null, ca.drag.items));
    if (ca.drag.distractors?.length) body.append(h('div', { class: 'muted small', style: { marginTop: '8px' } }, 'Not used: ', ca.drag.distractors.map(id => ca.drag.items[id]).join(' · ')));
  }
  if (ca.referenceAnswer) body.append(h('div', null, h('div', { class: 'muted small', style: { marginBottom: '6px' } }, 'Reference answer'), md(ca.referenceAnswer, q.baseUrl)));
  if (ca.solutionFiles && ca.solutionFiles.length) {
    for (const f of ca.solutionFiles) {
      const pre = h('pre', { 'data-lang': langOf(f.name) }, f.content);
      body.append(h('div', { class: 'editor-card' }, h('div', { class: 'editor-title' }, f.name), h('div', { class: 'markdown' }, pre)));
      colorizeCodeBlocks(body);
    }
  }
  if (ca.explanation) body.append(h('div', { style: { marginTop: '10px' } }, h('div', { class: 'muted small', style: { marginBottom: '6px' } }, 'Explanation'), md(ca.explanation, q.baseUrl)));
  if (!body.childNodes.length) body.append(h('span', { class: 'muted' }, 'No answer key for this question.'));
  const caTog = h('button', { class: 'btn btn-outline btn-sm', title: 'Collapse or expand the correct answer' }, 'Hide ▴');
  caTog.addEventListener('click', () => { body.hidden = !body.hidden; caTog.textContent = body.hidden ? 'Show ▾' : 'Hide ▴'; });
  return h('div', { class: 'card' }, h('div', { class: 'card-header secondary', style: { display: 'flex', alignItems: 'center' } }, h('span', { class: 'grow' }, 'Correct answer'), caTog), body);
}

const revealedSubs = new Set(); // practice mode with scores hidden: submissions the user chose to reveal
const shownAnswers = new Set(); // ...and questions whose correct answer the user chose to see

function buildSubmission(q, s, number, open) {
  const hideScore = s.graded && !s.liveGraded && !scoresVisible() && !revealedSubs.has(s.id);
  if (hideScore) s = { ...s, choices: undefined, blanks: undefined, items: undefined, result: s.result ? { ...s.result, hidden: true } : undefined };
  const body = h('div', { class: 'card-body' });
  const toggle = h('button', { class: 'btn btn-outline btn-sm' }, open ? 'Hide ▴' : 'Show ▾');
  body.hidden = !open;
  toggle.addEventListener('click', () => { body.hidden = !body.hidden; toggle.textContent = body.hidden ? 'Show ▾' : 'Hide ▴'; });
  const locked = state.qv.state.locked;
  const header = h('div', { class: 'card-header' },
    h('div', { class: 'grow' }, h('div', null, `Submitted answer ${number}`), h('div', { class: 'muted sub-meta' }, `${s.graded ? 'graded' : s.autoSaved ? 'autosaved' : 'saved'} at ${timeAgo(s.time)}${s.timeMs >= 1000 ? ` · after ${fmtSpent(s.timeMs)} on this question` : ''}`)),
    hideScore ? h('span', { class: 'badge badge-secondary' }, 'graded · score hidden')
      : locked && !s.graded ? h('span', { class: 'badge badge-info' }, 'saved for grading') : scoreBadge(s.score, s.graded),
    toggle);

  if (hideScore) {
    body.append(h('div', { class: 'alert alert-info' }, 'Scores are hidden (turn on "Show my scores" on the overview). ',
      h('button', { class: 'btn btn-link btn-sm', onclick: () => { revealedSubs.add(s.id); renderQuestionState(); } }, 'Reveal this score')));
  } else if (locked && !s.graded) {
    body.append(h('div', { class: 'alert alert-info' }, 'Saved. In Test mode this answer is graded when you finish the test; you can keep changing it until then.'));
  } else if (!s.graded) {
    body.append(h('div', { class: 'alert alert-info' }, q.mode === 'grade'
      ? 'This answer was saved but not graded. Use Save & Grade to grade it.'
      : 'Your answer has been saved. This question is not auto-graded — compare with the correct answer if one is available.'));
  }

  if (s.answer?.idk) {
    body.append(h('div', null, h('span', { class: 'idk-pill', title: 'Chose not to answer: 0 points' }, icon('help'), "I don't know")));
  } else if (q.type === 'mcq') {
    const sel = new Set(s.answer?.selected || []);
    const fb = Object.fromEntries((s.choices || []).map(c => [c.id, c]));
    const chosen = q.mcq.choices.map((c, i) => [c, i]).filter(([c]) => sel.has(c.id));
    if (!chosen.length) body.append(h('div', { class: 'muted' }, '(no choice selected)'));
    for (const [c, i] of chosen) {
      const g = fb[c.id];
      const cls = s.graded && g ? (g.correct ? ' is-correct' : ' is-wrong') : ' selected';
      body.append(h('div', { class: 'choice' + cls, style: { cursor: 'default' } },
        h('span', { class: 'letter' }, `(${LETTERS[i].toLowerCase()})`),
        h('div', { class: 'ctext' }, md(c.text, q.baseUrl), g?.feedback ? h('div', { class: 'cfeedback' }, g.feedback) : null),
        s.graded && g ? h('span', { class: 'mark ' + (g.correct ? 'ok' : 'bad') }, g.correct ? '✓' : '✗') : null));
    }
  } else if (q.type === 'text') {
    const marks = Object.fromEntries((s.blanks || []).map(b => [b.id, b.correct]));
    const stackS = q.text.blanks.some(b => /\n|```|<|!\[/.test(b.label || '') || (b.label || '').length > 90 || b.list || b.order);
    for (const b of q.text.blanks) {
      let v = s.answer?.values?.[b.id] ?? '';
      if (Array.isArray(v)) v = v.join(b.order ? ' → ' : ' · ');
      body.append(h('div', { class: 'blank answer-row' + (b.multiline ? ' multiline' : '') + (stackS ? ' stacked' : '') },
        b.label ? jumpLabel(answerLabel(b.label), q, b.id) : null,
        b.multiline ? h('pre', { class: 'out' }, v || '(empty)')
          : (b.math || b.numeric) && v ? answerDisplay(v, b.math)
            : h('code', { style: { fontSize: '15px' } }, v || '(empty)'),
        s.graded && b.id in marks ? h('span', { class: 'mark mark-jump ' + (marks[b.id] ? 'ok' : 'bad') }, h('span', { class: 'mj-icon' }, marks[b.id] ? '✓' : '✗'), marks[b.id] ? 'Correct' : 'Incorrect') : null));
    }
  } else if (q.type === 'drag') {
    const marks = s.graded && s.items ? Object.fromEntries(s.items.map(i => [i.id, i.correct])) : null;
    body.append(dragSummary(q, q.drag.mode === 'order' ? { order: s.answer?.order || [] } : dragZonesOf(q, s.answer), marks));
    const fbs = (s.items || []).filter(i => i.feedback);
    if (fbs.length) body.append(h('div', { style: { marginTop: '8px' } }, fbs.map(i => h('div', { class: 'cfeedback' }, `${q.drag.items.find(x => x.id === i.id)?.text}: ${i.feedback}`))));
  } else {
    if (s.graded && s.result && !s.result.hidden) body.append(...codeResult(s.result));
    const files = s.answer?.files || [];
    if (files.length) {
      body.append(h('details', { style: { marginTop: '12px' } },
        h('summary', { class: 'muted small', style: { cursor: 'pointer' } }, `Submitted files (${files.map(f => f.name).join(', ')})`),
        files.map(f => h('div', { class: 'editor-card' }, h('div', { class: 'editor-title' }, f.name), h('pre', { class: 'out', style: { margin: 0, border: 0, maxHeight: '420px' } }, f.content)))));
    }
  }
  if (s.graded && (q.type !== 'code' || s.answer?.idk) && !hideScore) {
    body.prepend(h('div', { class: 'score-line ' + (s.score >= 0.9999 ? 'good' : s.score > 0 ? 'mid' : 'bad') },
      'Score: ', h('span', { class: 'pct' }, `${fmt(s.earned)}/${s.max} (${pct(s.score)})`)));
  }
  const tutor = aiPanel(q, s);
  if (tutor) body.append(tutor);
  return h('div', { class: 'card' }, header, body);
}

// ---------------------------------------------------------------- AI tutor
let aiBusy = null; // submission id currently waiting for the AI

function aiPanel(q, s) {
  const st = state.qv.state;
  if (st.locked) return null;
  // Only graded answers, or saved answers to questions that are never auto-graded (essays etc.)
  if (!s.graded && q.mode === 'grade') return null;
  const ai = state.qv.ai || {};
  const busy = aiBusy === s.id;
  const wrap = h('div', { class: 'ai-panel' });
  const head = h('div', { class: 'ai-head' }, h('span', { class: 'ai-title' }, icon('sparkle'), 'AI tutor'), s.ai ? h('span', { class: 'muted small' }, s.ai.model) : null);
  wrap.append(head);

  if (s.ai && s.ai.messages && s.ai.messages.length) {
    for (const m of s.ai.messages) {
      if (m.role === 'user') wrap.append(h('div', { class: 'ai-msg user' }, h('b', null, 'You: '), m.content));
      else wrap.append(h('div', { class: 'ai-msg' }, md(m.content, q.baseUrl)));
    }
    if (busy) wrap.append(h('div', { class: 'ai-msg muted' }, h('span', { class: 'spinner dark' }), ' Thinking…'));
    if (ai.hasKey) {
      const input = h('input', { type: 'text', class: 'text-input', placeholder: 'Ask a follow-up question…', disabled: busy });
      const ask = h('button', { class: 'btn btn-primary btn-sm', disabled: busy }, 'Ask');
      const go = () => input.value.trim() && askFollowUp(s.id, input.value.trim());
      ask.onclick = go;
      input.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); go(); } });
      wrap.append(h('div', { class: 'ai-ask' }, input, ask));
    }
    return wrap;
  }

  if (!ai.hasKey) {
    wrap.append(h('div', { class: 'muted small' }, 'Want this explained? ', h('button', { class: 'btn btn-link btn-sm', onclick: showSettings }, 'Add your ChatGPT API key in Settings'), '.'));
    return wrap;
  }
  const wrong = s.graded && s.score < 0.9999;
  const label = [icon('sparkle'), !s.graded ? 'Get AI feedback on my answer' : wrong ? 'Explain my mistake' : 'Explain why this is right'];
  const btn = h('button', { class: wrong ? 'btn btn-primary btn-sm' : 'btn btn-outline btn-sm', disabled: busy, onclick: () => explainSub(s.id) },
    busy ? [h('span', { class: 'spinner' + (wrong ? '' : ' dark') }), ' Asking ChatGPT…'] : label);
  wrap.append(btn);
  return wrap;
}

async function explainSub(subId) {
  if (aiBusy) return;
  aiBusy = subId;
  renderQuestionState();
  const qid = state.qid;
  try {
    const qv = await safely(() => meadow.aiExplain(state.bank.id, qid, subId));
    if (qv && state.qid === qid) state.qv = qv;
  } finally {
    aiBusy = null;
    if (state.view === 'question' && state.qid === qid) renderQuestionState();
  }
}

async function askFollowUp(subId, text) {
  if (aiBusy) return;
  aiBusy = subId;
  // show the question immediately while waiting
  const sub = state.qv.state.submissions.find(x => x.id === subId);
  if (sub && sub.ai) sub.ai = { ...sub.ai, messages: [...sub.ai.messages, { role: 'user', content: text }] };
  renderQuestionState();
  const qid = state.qid;
  try {
    const qv = await safely(() => meadow.aiFollowUp(state.bank.id, qid, subId, text));
    if (qv && state.qid === qid) state.qv = qv;
    else if (sub && sub.ai) sub.ai.messages.pop();
  } finally {
    aiBusy = null;
    if (state.view === 'question' && state.qid === qid) renderQuestionState();
  }
}

function codeResult(r) {
  const parts = [];
  const cls = r.score >= 0.9999 ? 'good' : r.score > 0 ? 'mid' : 'bad';
  parts.push(h('div', { class: `score-line ${cls}` }, 'Score: ', h('span', { class: 'pct' }, `${fmt(r.earned)}/${fmt(r.max)} (${pct(r.score)})`)));
  if (r.compileError) parts.push(h('div', null, h('div', { class: 'alert alert-danger', style: { marginBottom: '6px' } }, h('b', null, 'Compilation failed. '), 'Fix the errors below and submit again. This one doesn\'t count as a graded submission.'), h('pre', { class: 'out err' }, r.compileError)));
  if (r.error) parts.push(h('div', { class: 'alert alert-warning' }, r.error));
  if (r.tests && r.tests.length) {
    parts.push(h('div', { class: 'tests' }, h('h3', null, 'Test Results'), r.tests.map(t => {
      const pass = t.passed;
      const det = h('details', { class: 'test ' + (pass ? 'pass' : 'fail') },
        h('summary', null,
          h('span', { class: 'tico' }, pass ? '✓' : '✗'),
          h('span', null, `[${fmt(t.points)}/${fmt(t.maxPoints)}] ${t.name}`),
          h('span', { class: 'grow' }),
          t.ms !== undefined ? h('span', { class: 'muted small', style: { fontWeight: 400 } }, `${t.ms} ms`) : null,
          h('span', { class: 'chev' }, '⌄')),
        h('div', { class: 'tbody' },
          t.message ? h('pre', { class: 'out' + (pass ? '' : ' err') }, t.message) : null,
          t.input !== undefined && t.input !== null ? h('div', { class: 'kv' }, h('b', null, 'Input'), h('pre', null, t.input || '(none)')) : null,
          t.expected !== undefined && t.expected !== null ? h('div', { class: 'kv' }, h('b', null, 'Expected'), h('pre', null, t.expected)) : null,
          t.output ? h('div', { class: 'kv' }, h('b', null, t.expected !== undefined ? 'Your output' : 'Printed'), h('pre', null, t.output)) : null,
          !t.message && !t.output && t.expected === undefined ? h('div', { class: 'muted small' }, 'Passed.') : null));
      return det;
    })));
  }
  if (r.output) parts.push(h('div', null, h('h3', { style: { fontSize: '16px', fontWeight: 500, margin: '14px 0 4px' } }, 'Printed output'), h('pre', { class: 'out' }, r.output)));
  if (r.stderr && r.stderr.trim()) parts.push(h('div', null, h('h3', { style: { fontSize: '16px', fontWeight: 500, margin: '14px 0 4px' } }, 'Error output'), h('pre', { class: 'out err' }, r.stderr)));
  return parts;
}

// One question at a time: save, lock this question and go to the next (forced when its time runs out).
async function advanceLinear(forced) {
  const qv = state.qv; if (!qv) return;
  const q = qv.question, last = qv.position.index + 1 >= qv.position.total;
  if (!forced) {
    const ok = await askConfirm({ title: last ? 'Done with the last question?' : 'Go to the next question?', iconName: 'chevRight',
      ok: last ? 'Done' : 'Next question', cancel: 'Stay here',
      message: "Your answer is saved. You can't come back to this question.",
      detail: last ? 'Then finish the test from the overview to grade it.' : null });
    if (!ok || state.qid !== q.id) return;
  }
  if (draftHasAnswer(currentAnswer()) && !submitting) await doSubmit(false, true);
  const r = await safely(() => meadow.advanceTest(state.bank.id, q.id));
  if (!r) return;
  if (forced) toast(last ? "Time's up for the last question: answer saved." : "Time's up for that question: answer saved, on to the next one.");
  if (r.next) showQuestion(r.next); else { await showOverview(); setTimeout(() => doFinishTest(), 300); }
}
// Time limit per question: when it runs out, save and move on.
let qTimeUpFired = false, qOverAtOpen = false;
function lockTimedOut() {
  view.querySelectorAll('.question-body input, .question-body textarea, .question-body select, .question-body button:not(.ref-btn):not(.ref-tab), #qfooter button').forEach(el => { el.disabled = true; });
  view.querySelector('.drag-area')?.classList.add('locked');
  state.editors.forEach(e => e.editor.updateOptions({ readOnly: true }));
  const body = view.querySelector('.question-body');
  if (body && !body.querySelector('.timeup-note')) body.prepend(h('div', { class: 'alert alert-warning timeup-note' }, "Time's up for this question. Your last saved answer is the one that will be graded."));
}
async function questionTimeUp() {
  if (qTimeUpFired || !state.qv) return;
  qTimeUpFired = true;
  const st = state.qv.state, pos = state.qv.position;
  if (qOverAtOpen) return lockTimedOut(); // came back to a question whose time had already run out: look, don't change
  if (st.linear) return advanceLinear(true);
  if (draftHasAnswer(currentAnswer()) && !submitting) await doSubmit(false, true);
  toast("Time's up for this question: your answer is saved.");
  if (pos.next) showQuestion(pos.next); else showOverview();
}

let submitting = false;
async function doSubmit(wantGrade, quiet) {
  if (submitting || state.view !== 'question') return;
  const q = state.qv.question;
  if (q.type === 'code' && !state.editors.length) return toast('The editor is still loading…');
  if (wantGrade && q.mode !== 'grade') wantGrade = false;
  if (wantGrade && state.qv.state.attemptsLeft === 0) return toast('No graded attempts left.', true);
  submitting = true;
  clearTimeout(autoSaveTimer);
  autoSaveDirty = false;
  const btn = $(wantGrade ? '#gradeBtn' : '#saveBtn');
  const label = btn?.textContent;
  if (btn) { btn.disabled = true; btn.innerHTML = ''; btn.append(h('span', { class: 'spinner' }), wantGrade ? (q.type === 'code' ? ' Grading…' : ' Grading…') : ' Saving…'); }
  try {
    await flushQTime();
    const qv = await safely(() => meadow.submit(state.bank.id, q.id, currentAnswer(), wantGrade));
    if (qv && state.qid === q.id) {
      state.qv = qv;
      renderQuestionState();
      const latest = qv.state.submissions[0];
      if (quiet) { /* moving on: the caller says what happened */ } else if (latest?.graded) toast(scoresVisible() || latest.liveGraded ? `Graded: ${pct(latest.score)}` : 'Graded (score hidden)'); else toast(qv.state.locked ? 'Answer saved' : 'Saved');
      const target = $('#answerSlot').firstChild && qv.state.correctAnswer && latest?.score >= 0.9999 ? $('#answerSlot') : $('#subsSlot');
      // Jump to the result only when grading; a plain save (Ctrl+S) keeps your place in the editor.
      if (latest?.graded) target?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      const m = modeOf();
      if (latest?.graded && latest.score < 0.9999 && m.mode === 'practice' && m.autoExplain && qv.ai?.hasKey && !latest.ai) {
        setTimeout(() => explainSub(latest.id), 50);
      }
    }
  } finally {
    submitting = false;
    if (btn && btn.isConnected) { btn.disabled = false; btn.textContent = label; }
  }
}

// "I don't know": a small, separate way to give up on a question. It is graded as 0 points
// (in Test mode it is saved as the answer and scores 0 when the test is graded). What you typed is kept.
// Difficulty markers: easy (green), medium (yellow), hard (red), very hard (purple), none (grey)
const DIFF_LABEL = { easy: 'Easy', medium: 'Medium', hard: 'Hard', veryhard: 'Very Hard' };
// No difficulty (unset or "none") shows nothing.
function diffBadge(d, { compact = false, what = 'Question' } = {}) {
  if (!DIFF_LABEL[d]) return null;
  return h('span', { class: `diff diff-${d}${compact ? ' compact' : ''}`, title: `${what} difficulty: ${DIFF_LABEL[d]}` }, h('i', { class: 'diff-dot' }), DIFF_LABEL[d]);
}
function renderIdk(q, st) {
  const slot = $('#idkSlot');
  if (!slot) return;
  slot.innerHTML = '';
  if (q.mode !== 'grade' || st.finished) return;
  const chose = !!st.submissions[0]?.answer?.idk;
  const noAttempts = !st.locked && st.attemptsLeft === 0;
  slot.append(h('div', { class: 'idk-row' },
    chose ? h('span', { class: 'idk-note' }, st.locked ? 'Saved as “I don’t know” (0 points). Save an answer to replace it.' : 'You answered “I don’t know”.') : null,
    h('button', {
      type: 'button', class: 'idk-btn', id: 'idkBtn', disabled: noAttempts || (chose && st.locked), onclick: doIdk,
      title: st.locked ? 'Skip this question on purpose: it scores 0 points when the test is graded' : 'Give up on this question: it is graded as 0 points'
    }, icon('help'), "I don't know")));
}

async function doIdk() {
  if (submitting || state.view !== 'question') return;
  const q = state.qv.question;
  const st = state.qv.state;
  // Practice: the answer is shown straight away (the bank can turn this off with idkShowsAnswer: false)
  const canShow = !st.locked && q.hasAnswer && q.reveal !== 'never' && q.idkShowsAnswer !== false && !st.revealed;
  const ok = await askConfirm({
    title: 'Answer “I don’t know”?',
    message: st.locked
      ? 'This saves “I don’t know” as your answer to this question. It scores 0 points when the test is graded. You can still replace it by saving an answer before the test ends.'
      : `This is graded right away as 0 points${q.maxAttempts ? ' and uses one of your graded attempts' : ''}${canShow ? ', and the correct answer is shown' : ''}. What you have typed stays in the answer box.`,
    ok: "I don't know", iconName: 'help'
  });
  if (!ok || state.qid !== q.id) return;
  submitting = true;
  try {
    await flushQTime();
    const qv = await safely(() => meadow.submit(state.bank.id, q.id, { idk: true }, !st.locked));
    let shown = false;
    if (qv && canShow && state.qid === q.id) {
      const rv = await safely(() => meadow.reveal(state.bank.id, q.id, 'idk'));
      if (rv) { Object.assign(qv, rv); shown = true; }
    }
    if (qv && state.qid === q.id) {
      state.qv = qv;
      renderQuestionState();
      if (shown) { setTimeout(() => (view.querySelector('.correct-answer, .answer-key, #answerSlot') || $('#subsSlot'))?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 60); }
      toast(qv.state.locked ? 'Saved “I don’t know” (0 points)' : 'Marked “I don’t know”: 0 points');
      if (!shown) $('#subsSlot')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      const latest = qv.state.submissions[0];
      const m = modeOf();
      if (latest?.graded && m.mode === 'practice' && m.autoExplain && qv.ai?.hasKey && !latest.ai) setTimeout(() => explainSub(latest.id), 50);
    }
  } finally {
    submitting = false;
  }
}

async function doReveal() {
  const qv = await safely(() => meadow.reveal(state.bank.id, state.qid));
  if (qv) { state.qv = qv; renderQuestionState(); $('#answerSlot').scrollIntoView({ behavior: 'smooth' }); }
}
async function doNewVariant() {
  const r = await safely(() => meadow.newVariant(state.bank.id, state.qid));
  if (r) showQuestion(state.qid);
}
async function doReset() {
  if (!await askConfirm({ title: 'Reset this question?', message: 'Your saved answer and all submissions for this question are deleted. This cannot be undone.', ok: 'Reset question', danger: true })) return;
  const r = await safely(() => meadow.resetQuestion(state.bank.id, state.qid));
  if (r) showQuestion(state.qid);
}

// ---------------------------------------------------------------- notes
async function renderNote(container, note, compact) {
  container.innerHTML = '';
  if (!note) { container.append(h('div', { class: 'empty' }, 'Select a note.')); return; }
  if (note.missing) { container.append(h('div', { class: 'empty' }, 'This file no longer exists at ', h('code', null, note.path))); return; }
  const r = await safely(() => meadow.readNote(note.path));
  if (!r) return;
  if (r.kind === 'markdown') container.append(md(r.content, r.baseUrl));
  else if (r.kind === 'code') {
    const pre = h('pre', { class: 'note-code' }, r.content);
    container.append(pre);
    const lang = langOf(note.path);
    if (lang !== 'plaintext') loadMonaco().then(m => m.editor.colorize(r.content, lang, { tabSize: 4 })).then(html => { pre.innerHTML = html; }).catch(() => {});
  } else if (r.kind === 'pdf') container.append(h('iframe', { class: 'note-frame', src: r.url }));
  else if (r.kind === 'image') { const im = h('img', { class: 'note-image', src: r.url }); container.append(im); themeImage(im); }
  else if (r.kind === 'html') container.append(h('iframe', { class: 'note-frame', src: r.url, sandbox: '' }));
  else {
    container.append(h('div', { class: 'empty' },
      h('p', null, `Meadow can't display ${note.ext} files inside the app.`),
      h('button', { class: 'btn btn-primary', onclick: () => meadow.openPath(note.path) }, 'Open in default app')));
  }
  if (!compact) container.scrollTop = 0;
}

async function showNotes(selectPath) {
  disposeEditors();
  state.view = 'notes';
  setActiveNav();
  state.notes = await safely(() => meadow.listNotes(state.bank.id)) || [];
  let active = state.notes.find(n => n.path === selectPath) || state.notes.find(n => n.path === showNotes.last) || state.notes[0] || null;
  const items = h('div', { class: 'nl-items' });
  const viewer = h('div', { class: 'notes-viewer' });
  const filter = h('input', { type: 'search', placeholder: 'Filter notes…' });

  const drawList = () => {
    items.innerHTML = '';
    const f = filter.value.trim().toLowerCase();
    const list = state.notes.filter(n => !f || n.name.toLowerCase().includes(f));
    if (!list.length) items.append(h('div', { class: 'muted small', style: { padding: '12px 8px' } }, state.notes.length ? 'No matches.' : 'No notes yet. Put files in the bank\'s notes/ folder or add them here.'));
    let grp;
    for (const n of list) {
      if (n.group !== grp) { grp = n.group; items.append(h('div', { class: 'grp' }, grp)); }
      const removable = n.group !== 'Bank notes';
      const ext = n.ext.replace('.', '');
      items.append(h('button', {
        class: 'note-item' + (active && n.path === active.path ? ' active' : ''), title: n.path,
        onclick: () => { active = n; showNotes.last = n.path; drawList(); renderNote(viewer, n); }
      },
      h('span', { class: `note-ext ${ext}` }, ext),
      h('span', { class: 'nm' }, n.name),
      removable ? h('span', {
        class: 'x', title: 'Remove from this bank (the file is not deleted)',
        onclick: async e => { e.stopPropagation(); state.notes = await safely(() => meadow.removeNote(state.bank.id, n.path)) || state.notes; if (active?.path === n.path) { active = state.notes[0] || null; renderNote(viewer, active); } drawList(); }
      }, '✕') : null));
    }
  };
  filter.addEventListener('input', drawList);

  const add = async folder => {
    const list = await safely(() => meadow.addNotes(state.bank.id, folder));
    if (list) { state.notes = list; drawList(); if (state.drawerOpen) fillDrawerSelect(); }
  };

  view.innerHTML = '';
  view.append(h('div', { class: 'container', style: { maxWidth: 'none' } },
    h('div', { style: { display: 'flex', alignItems: 'center', gap: '10px', marginBottom: '12px' } },
      h('h2', { style: { margin: 0, fontWeight: 600, fontSize: '22px', flex: 1 } }, 'Notes'),
      active ? h('button', { class: 'btn btn-outline btn-sm', onclick: () => active && meadow.openPath(active.path) }, icon('external'), 'Open in default app') : null,
      h('button', { class: 'btn btn-outline btn-sm', onclick: () => showOverview() }, icon('list'), 'Back to questions')),
    h('div', { class: 'notes-layout' },
      h('div', { class: 'notes-list' },
        h('div', { class: 'nl-head' }, filter,
          h('div', { style: { display: 'flex', gap: '6px' } },
            h('button', { class: 'btn btn-primary btn-sm', style: { flex: 1, justifyContent: 'center' }, onclick: () => add(false) }, '+ Add files'),
            h('button', { class: 'btn btn-outline btn-sm', style: { flex: 1, justifyContent: 'center' }, onclick: () => add(true) }, '+ Add folder'))),
        items),
      viewer)
  ));
  drawList();
  renderNote(viewer, active);
}

// side drawer (notes next to a question)
function fillDrawerSelect() {
  const sel = $('#drawerSelect');
  sel.innerHTML = '';
  if (!state.notes.length) sel.append(h('option', { value: '' }, '(no notes — add some on the Notes page)'));
  let grp, og;
  for (const n of state.notes) {
    if (n.group !== grp) { grp = n.group; og = h('optgroup', { label: grp }); sel.append(og); }
    og.append(h('option', { value: n.path, selected: n.path === state.drawerNote }, n.name));
  }
  fancySelect(sel).sync();
}
function toggleDrawer(force) {
  if (!state.bank) return;
  state.drawerOpen = force !== undefined ? force : !state.drawerOpen;
  $('#drawer').hidden = !state.drawerOpen;
  $('#drawerResizer').hidden = !state.drawerOpen;
  if (state.drawerOpen) {
    fillDrawerSelect();
    if (!state.drawerNote && state.notes[0]) state.drawerNote = state.notes[0].path;
    $('#drawerSelect').value = state.drawerNote || '';
    fancySelect($('#drawerSelect')).sync();
    renderNote($('#drawerBody'), state.notes.find(n => n.path === state.drawerNote), true);
  }
  setActiveNav();
}
function openDrawer(p) {
  state.drawerNote = p;
  if (!state.notes.some(n => n.path === p)) state.notes.push({ name: p.split(/[\\/]/).pop(), path: p, ext: '.' + p.split('.').pop().toLowerCase(), group: 'Linked' });
  toggleDrawer(true);
}
$('#drawerSelect').addEventListener('change', e => {
  state.drawerNote = e.target.value;
  renderNote($('#drawerBody'), state.notes.find(n => n.path === state.drawerNote), true);
});
$('#drawerClose').addEventListener('click', () => toggleDrawer(false));
$('#drawerExternal').addEventListener('click', () => { if (state.drawerNote) meadow.openPath(state.drawerNote); });
(function resizer() {
  const r = $('#drawerResizer');
  const d = $('#drawer');
  const saved = +localStorage.getItem('meadow-drawer-w');
  if (saved) d.style.width = `${saved}px`;
  r.title = 'Drag to resize. Double-click for the default width.';
  r.addEventListener('dblclick', () => { d.style.width = ''; localStorage.removeItem('meadow-drawer-w'); });
  r.addEventListener('mousedown', e => {
    e.preventDefault();
    r.classList.add('dragging');
    const frames = d.querySelectorAll('iframe');
    frames.forEach(f => { f.style.pointerEvents = 'none'; });
    const move = ev => { d.style.width = `${Math.min(Math.max(window.innerWidth - ev.clientX, 280), Math.round(window.innerWidth * 0.7))}px`; };
    const up = () => { localStorage.setItem('meadow-drawer-w', parseInt(d.style.width, 10) || ''); r.classList.remove('dragging'); frames.forEach(f => { f.style.pointerEvents = ''; }); window.removeEventListener('mousemove', move); window.removeEventListener('mouseup', up); };
    window.addEventListener('mousemove', move);
    window.addEventListener('mouseup', up);
  });
})();

// ---------------------------------------------------------------- timer
let timerHandle = null;
function timerKey() { return state.bank ? `meadow-timer-${state.bank.id}` : null; }
// Practice: a simple study countdown kept in this window (not enforced).
function startTimer() {
  if (!state.bank) return;
  const input = h('input', { type: 'number', class: 'text-input time-input', min: 1, max: 600, value: state.bank.timeLimitMinutes || 30 });
  const go = h('button', { class: 'btn btn-primary' }, 'Start');
  const content = h('div', null,
    h('p', { class: 'muted small' }, 'A countdown for practising. It only shows the time; nothing is graded when it ends. For a real timed test (graded automatically when time runs out) use Test mode.'),
    h('div', { class: 'start-row' }, input, h('span', { class: 'muted' }, 'minutes'), go));
  const back = modal('Study timer', content);
  setTimeout(() => input.focus(), 50);
  const startIt = () => {
    const min = Number(input.value);
    if (!(min > 0)) return toast('Enter the number of minutes.', true);
    localStorage.setItem(timerKey(), String(Date.now() + min * 60000));
    back?.remove();
    startTimerIfRunning();
    toast(`Study timer started: ${min} minutes`);
  };
  go.onclick = startIt;
  input.addEventListener('keydown', e => { if (e.key === 'Enter') startIt(); });
}
const timerWarned = {};
function startTimerIfRunning() {
  clearInterval(timerHandle);
  const el = $('#timer');
  el.hidden = true;
  el.classList.remove('low', 'test');
  if (!state.bank) return;
  const ot = modeOf().openTest;
  if (ot) {
    // Test attempt in progress: enforced countdown (or elapsed time when there is no limit).
    const key = `${state.bank.id}#${ot.n}`;
    el.classList.add('test');
    el.onclick = () => { if (modeOf().mode !== 'test') changeMode({ mode: 'test' }); else showOverview(); };
    const c = ot.clock;
    el.classList.toggle('paused', !c.running);
    const pauseNote = ot.allowPause ? 'Leaving the test pauses the clock.' : "This test's clock doesn't pause.";
    el.title = ot.userPaused ? `Test attempt ${ot.n} is paused. Press Resume to start the clock again.`
      : !c.running ? `Test attempt ${ot.n} is paused. Click to go back to the test; the clock starts again when you do.`
        : c.limitMs != null ? `Test attempt ${ot.n}: time left. Saved answers are graded automatically when it reaches 0. ${pauseNote}`
          : `Test attempt ${ot.n}: time used (no limit). ${pauseNote}`;
    renderPauseCover();
    const tick = () => {
      el.hidden = false;
      const text = clockText(c);
      el.textContent = text;
      document.querySelectorAll('.time-left').forEach(x => { x.textContent = text; });
      const left = clockLeft(c);
      if (left == null || !c.running) return;
      el.classList.toggle('low', left < 5 * 60000);
      for (const [mins, msg] of [[5, '5 minutes left. Save your answers!'], [1, '1 minute left. Save your answers now!']]) {
        if (left <= mins * 60000 && left > (mins * 60000 - 3000) && !timerWarned[key + mins]) { timerWarned[key + mins] = true; toast(msg, true); }
      }
    };
    tick();
    timerHandle = setInterval(tick, 1000);
    return;
  }
  const end = Number(localStorage.getItem(timerKey()) || 0);
  if (!end) return;
  const tick = () => {
    const left = end - Date.now();
    if (left <= -3600000) { localStorage.removeItem(timerKey()); el.hidden = true; clearInterval(timerHandle); return; }
    el.hidden = false;
    if (left <= 0) { el.textContent = "Time's up"; el.classList.add('low'); if (!tick.warned) { tick.warned = true; toast("Time's up!", true); } return; }
    const s = Math.floor(left / 1000);
    el.textContent = `⏱ ${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
    el.classList.toggle('low', left < 5 * 60000);
  };
  tick();
  timerHandle = setInterval(tick, 1000);
  el.onclick = async () => { if (await askConfirm({ title: 'Stop the study timer?', ok: 'Stop timer', iconName: 'clock' })) { localStorage.removeItem(timerKey()); startTimerIfRunning(); } };
  el.title = 'Click to stop the timer';
}

// ---------------------------------------------------------------- modals
function modal(title, content) {
  closeMenus();
  const close = () => { back.remove(); document.removeEventListener('keydown', esc); };
  const back = h('div', { class: 'modal-back', onmousedown: e => { if (e.target === back) close(); } },
    h('div', { class: 'modal', role: 'dialog', 'aria-modal': 'true' },
      h('div', { class: 'modal-head' }, h('h2', { class: 'grow' }, title), h('button', { class: 'icon-btn ghost', title: 'Close (Esc)', onclick: close }, icon('close'))),
      h('div', { class: 'modal-body' }, content)));
  document.body.append(back);
  const esc = e => { if (e.key === 'Escape' && !openPopup && back.isConnected && back === document.querySelector('.modal-back:last-of-type')) close(); };
  document.addEventListener('keydown', esc);
  return back;
}

async function showAbout() {
  const info = await safely(() => meadow.appInfo()) || {};
  const us = await meadow.updateStatus().catch(() => null);
  modal('About Meadow', h('div', { class: 'about' },
    h('img', { src: 'logo.svg', alt: '', class: 'about-logo' }),
    h('div', null,
      h('h3', null, 'Meadow ', h('span', { class: 'muted' }, info.version ? `v${info.version}` : '')),
      h('p', null, 'Offline practice for multiple-choice, fill-in, math and auto-graded coding questions, with notes, timed tests and an optional ChatGPT tutor.'),
      us ? h('p', { class: 'muted small' }, updateStatusLine(us)) : null,
      h('div', { class: 'about-actions' },
        h('button', { class: 'btn btn-primary btn-sm', onclick: () => { document.querySelector('.modal-back')?.remove(); checkForUpdatesNow(); } }, icon('download'), 'Check for updates'),
        h('button', { class: 'btn btn-outline btn-sm', onclick: () => command('guide', 'howto') }, icon('book'), 'How to make questions'),
        h('button', { class: 'btn btn-outline btn-sm', onclick: () => meadow.openAppFolder() }, icon('folder'), 'Open Meadow folder')))));
}

async function showGuide(which) {
  const r = await safely(() => meadow.guide(which || 'howto'));
  if (!r) return;
  disposeEditors();
  state.view = 'guide';
  setActiveNav();
  view.innerHTML = '';
  view.append(h('div', { class: 'container', style: { maxWidth: '980px' } },
    h('div', { style: { marginBottom: '10px' } }, h('button', { class: 'btn btn-outline btn-sm', onclick: () => (state.bank ? showOverview() : showHome()) }, icon('chevLeft'), 'Back')),
    h('div', { class: 'card' }, h('div', { class: 'card-body' }, md(r.content, r.baseUrl)))));
  view.scrollTop = 0;
}

async function showTools() {
  const t = await safely(() => meadow.toolStatus());
  if (!t) return;
  const row = (name, v) => h('tr', null, h('td', null, h('b', null, name)), h('td', null, v ? h('span', { class: 'tool-ok' }, icon('check'), v) : h('span', { class: 'tool-missing' }, icon('close'), 'not found on PATH')));
  modal('Compilers & runtimes', h('div', null,
    h('p', { class: 'muted small' }, 'Coding questions use the compilers installed on this computer.'),
    h('table', { class: 'tools-table' }, row('Java (javac)', t.java), row('Python', t.python), row('JavaScript', t.javascript), row('C++ (g++)', t.cpp), row('C (gcc)', t.c))));
}

function showShortcuts() {
  const r = (k, d) => h('tr', null, h('td', null, k.split(' / ').map((x, i) => [i ? ' / ' : null, h('kbd', null, x)])), h('td', null, d));
  modal('Keyboard shortcuts', h('table', { class: 'shortcuts' },
    r('Ctrl+Enter', 'Save & Grade'), r('Ctrl+S', 'Save only'), r('Ctrl+Z / Ctrl+Y', 'Undo / redo (points, choices, highlights…)'), r("Ctrl+'", 'Run main program'),
    r('Alt+← / Alt+→', 'Previous / next question'), r('Alt+F', 'Flag / unflag the question for review'), r('Alt+Shift+F', 'Next flagged question'), r('Ctrl+B', 'Toggle notes side panel'), r('Ctrl+Shift+N', 'Notes page'),
    r('Ctrl+Home', 'Assessment overview'), r('Ctrl+O', 'Open bank folder'), r('F5', 'Reload bank from disk'), r('Ctrl+R', 'Reset the graph view'), r('F1', 'How to make questions'), r('Shift+F1', 'Question format reference'), r('Ctrl+Shift+L', 'Light / dark mode'), r('Ctrl+E', 'Export results (with AI explanations)'), r('Ctrl+M', 'Symbols panel (Greek, calculus, vectors…)'), r('Ctrl+J', 'Calculator (when the test allows one)'), r('Ctrl+,', 'Settings: ChatGPT key, model, theme'),
    r('Ctrl+Shift+O', 'Open bank file (.json)'), r('Ctrl+= / Ctrl+- / Ctrl+0', 'Zoom in / out / actual size'), r('F11', 'Full screen'), r('Esc', 'Close a pop-up or menu')));
}

// ---------------------------------------------------------------- theme
const darkQuery = window.matchMedia('(prefers-color-scheme: dark)');
function effectiveTheme() {
  const t = state.settings.theme || 'system';
  return t === 'system' ? (darkQuery.matches ? 'dark' : 'light') : t;
}
function applyTheme() {
  const t = effectiveTheme();
  document.documentElement.dataset.theme = t;
  document.querySelectorAll('img[data-light]').forEach(themeImage);
  if (window.refreshGraphThemes) refreshGraphThemes();
  $('#themeBtn').replaceChildren(icon(t === 'dark' ? 'sun' : 'moon'));
  $('#themeBtn').title = t === 'dark' ? 'Switch to light mode (Ctrl+Shift+L)' : 'Switch to dark mode (Ctrl+Shift+L)';
  loadMonaco().then(m => {
    m.editor.setTheme(monacoTheme());
    // re-colorize static code blocks for the new theme
    document.querySelectorAll('pre[data-lang]').forEach(pre => { pre.textContent = pre.textContent; });
    colorizeCodeBlocks(document.body);
  }).catch(() => {});
}
async function toggleTheme() {
  state.settings.theme = effectiveTheme() === 'dark' ? 'light' : 'dark';
  applyTheme();
  await safely(() => meadow.setSettings({ theme: state.settings.theme }));
}
darkQuery.addEventListener('change', () => { if ((state.settings.theme || 'system') === 'system') applyTheme(); });
$('#themeBtn').addEventListener('click', toggleTheme);

// ---------------------------------------------------------------- start
document.body.classList.add(`platform-${meadow.platform || 'win32'}`);
(async function init() {
  $('#settingsBtn').replaceChildren(icon('sliders'));
  $('#navMore').replaceChildren(icon('menu'));
  $('#navOpen').append(icon('chevron'));
  $('#drawerExternal').replaceChildren(icon('external'));
  $('#drawerClose').replaceChildren(icon('close'));
  fancySelect($('#drawerSelect'));
  const s = await safely(() => meadow.getSettings());
  if (s) state.settings = s;
  applyTheme();
  const recent = await safely(() => meadow.recentBanks()) || [];
  if (recent.length) {
    const b = await safely(() => meadow.loadBank(recent[0].path));
    if (b) return setBank(b);
  }
  showHome();
})();

// ---------------------------------------------------------------- time per question
// Counts once a second while a question is open, Meadow is the active window and the student has moved the
// mouse, typed or scrolled in the last 3 minutes. Sent to main every 15 s, on switching questions and on submit.
const qTime = { key: null, pending: 0, last: Date.now(), sentAt: Date.now(), activeAt: Date.now() };
for (const ev of ['pointerdown', 'pointermove', 'keydown', 'wheel']) window.addEventListener(ev, () => { qTime.activeAt = Date.now(); }, { passive: true, capture: true });

function fmtSpent(ms, withSeconds) {
  const sec = Math.floor((ms || 0) / 1000);
  const hh = Math.floor(sec / 3600), mm = Math.floor((sec % 3600) / 60), ss = sec % 60;
  if (hh) return `${hh}h ${mm}m`;
  if (mm) return withSeconds || mm < 10 ? `${mm}m ${String(ss).padStart(2, '0')}s` : `${mm}m`;
  return `${ss}s`;
}

function qTimeShown() {
  const base = state.qv?.state?.timeMs || 0;
  return base + (qTime.key === `${state.bank?.id}|${state.qid}` ? qTime.pending : 0);
}

function qTimeCounting() {
  return state.view === 'question' && !!state.qv && !state.qv.state.finished && document.visibilityState === 'visible' &&
    document.hasFocus() && Date.now() - qTime.activeAt < 180000 && !document.querySelector('.modal-back');
}

function flushQTime() {
  const ms = Math.round(qTime.pending);
  qTime.sentAt = Date.now();
  if (!qTime.key || ms < 250) return Promise.resolve();
  const [bankId, qid] = qTime.key.split('|');
  qTime.pending = 0;
  if (state.qv && state.qv.question.id === qid && state.bank?.id === bankId) state.qv.state.timeMs = (state.qv.state.timeMs || 0) + ms;
  return meadow.questionTime(bankId, qid, ms).catch(() => {});
}

setInterval(() => {
  const now = Date.now();
  const dt = Math.min(now - qTime.last, 2000);
  qTime.last = now;
  const key = state.view === 'question' && state.qv ? `${state.bank?.id}|${state.qid}` : null;
  if (key !== qTime.key) { flushQTime(); qTime.key = key; }
  if (key && qTimeCounting()) qTime.pending += dt;
  if (now - qTime.sentAt > 15000) flushQTime();
  const el = document.getElementById('qTimeVal');
  if (el) el.textContent = fmtSpent(qTimeShown(), true);
  renderPace();
  renderPauseCover();
}, 1000);
window.addEventListener('blur', () => flushQTime());
window.addEventListener('beforeunload', () => flushQTime());

// ---------------------------------------------------------------- pace
// A question's target time comes from the bank ("minutes" on the question, a bank/section default, or the time
// limit shared out by points). Overall pace: every answered question earns its target time, a question in progress
// earns up to its target; ahead = earned minus time actually spent on those questions.
function paceOn() { return state.settings?.showPace !== false && !!state.bank?.questions.some(q => q.paceMs); }

// In a timed test the question targets are scaled so they add up to the attempt's real time limit (with any extra
// time from Extend) minus a little time to look back over answers: 2 minutes, or 10% of a limit under 20 minutes.
// Then "on pace" and the time left on the clock agree. null outside a timed test (targets are used as written).
const REVIEW_MS = 2 * 60000;
function paceBudget() {
  const b = state.bank;
  const m = modeOf();
  if (!b || m.mode !== 'test') return null;
  const a = m.openTest || (m.attempt && m.attempt.finished ? m.attempt : null);
  const limitMs = a ? (a.clock && a.clock.limitMs != null ? a.clock.limitMs : a.timeLimitMin ? (a.timeLimitMin + (a.extraMin || 0)) * 60000 : 0) : 0;
  const sum = b.questions.reduce((s, q) => s + (q.paceMs || 0), 0);
  if (!limitMs || !sum) return null;
  const reviewMs = Math.min(REVIEW_MS, limitMs * 0.1);
  return { limitMs, reviewMs, questionsMs: limitMs - reviewMs, scale: (limitMs - reviewMs) / sum };
}
function paceTarget(q) {
  if (!q || !q.paceMs) return 0;
  const b = paceBudget();
  return b ? q.paceMs * b.scale : q.paceMs;
}

function paceTip(q) {
  const b = paceBudget();
  if (b) return `Target: ${fmtSpent(paceTarget(q), true)} (this question's share of your ${fmtSpent(b.limitMs)} limit, keeping ${fmtSpent(b.reviewMs)} at the end to look back over answers)`;
  const from = { question: 'set on this question', bank: 'the bank default', timeLimit: "this question's share of the time limit, by points" }[q.paceSource] || '';
  return `Target: ${fmtSpent(q.paceMs, true)}${from ? ` (${from})` : ''}`;
}

// Overall pace: every answered question earns its target time, any other question you have worked on earns up to
// its target. In a timed test that is compared with the test clock itself (so time on the overview or looking back
// counts too, exactly as it does on the clock); otherwise with the time spent on those questions.
// Has the student given an answer (saved, or typed / picked and kept as a draft)? In a test you usually just answer
// and move on, so an unsaved answer counts too.
function draftHasAnswer(a) {
  if (!a) return false;
  if (a.idk) return true;
  if (Array.isArray(a.selected)) return a.selected.length > 0;
  if (a.values) return Object.values(a.values).some(v => String(v ?? '').trim());
  if (Array.isArray(a.order)) return a.order.length > 0;
  if (a.placed) return Object.keys(a.placed).length > 0;
  return !!a.files;
}
// Answers typed this session (bankId|qid -> has an answer), so pace is right before the summary is refreshed.
const paceAnswered = {};
// Time and answered-ness of every question, with the open question's live numbers.
function paceRows() {
  const b = state.bank;
  const sums = Object.fromEntries((b.summary || []).map(s => [s.id, s]));
  return b.questions.filter(q => q.paceMs).map(q => {
    const s = sums[q.id];
    let t = s?.timeMs || 0;
    let answered = !!s && s.status !== 'unanswered';
    const local = paceAnswered[`${b.id}|${q.id}`];
    if (local !== undefined) answered = local || (!!s && (s.status === 'graded' || s.status === 'saved'));
    const current = state.view === 'question' && state.qv && q.id === state.qid;
    if (current) { t = qTimeShown(); answered = state.qv.state.submissions.length > 0 || draftHasAnswer(state.qv.state.draft); }
    return { q, t, answered, current, target: paceTarget(q) };
  });
}

function overallPace() {
  const b = state.bank;
  if (!b) return null;
  const ot = modeOf().openTest;
  const budget = ot && ot.clock && ot.clock.limitMs != null ? paceBudget() : null;
  let earned = 0, spent = 0, any = false;
  for (const r of paceRows()) {
    if (!r.t && !r.answered) continue;
    any = true;
    spent += r.t;
    earned += r.answered ? r.target : Math.min(r.t, r.target);
  }
  if (budget) {
    const elapsed = clockElapsed(ot.clock);
    return any || elapsed >= 5000 ? earned - elapsed : null;
  }
  return any ? earned - spent : null;
}

// Time saved up on other questions (being ahead) that the open question can use: going back to a skipped question
// when you are ahead gives it its own target plus that spare time.
function spareForCurrent() {
  const delta = overallPace();
  if (delta === null) return 0;
  const cur = paceRows().find(r => r.current);
  if (!cur) return Math.max(0, delta);
  const own = (cur.answered ? cur.target : Math.min(cur.t, cur.target)) - cur.t; // this question's own share of delta
  return Math.max(0, delta - own);
}

function pacePill(delta, long) {
  if (delta === null) return h('span', { class: 'pace-pill neutral' }, long ? 'Pace: not started' : '—');
  const cls = Math.abs(delta) < 15000 ? 'on' : delta > 0 ? 'ahead' : 'behind';
  const txt = cls === 'on' ? 'On pace' : `${fmtSpent(Math.abs(delta))} ${cls}${long ? ' of pace' : ''}`;
  const b = modeOf().openTest ? paceBudget() : null;
  const title = b
    ? `Compared with the test clock. Question targets add up to ${fmtSpent(b.questionsMs)}, leaving ${fmtSpent(b.reviewMs)} of your ${fmtSpent(b.limitMs)} to look back over answers.`
    : 'Ahead or behind the target times of the questions you have worked on';
  return h('span', { class: `pace-pill ${cls}`, title }, txt);
}

// "12m 30s for the rest + 2m 00s to review" (questions not answered yet, and the review time) for the side card in a timed test.
function paceRemainingText() {
  const b = paceBudget();
  const ot = modeOf().openTest;
  if (!b || !ot || ot.clock.limitMs == null) return '';
  let need = 0;
  for (const r of paceRows()) if (!r.answered) need += Math.max(0, r.target - r.t);
  return `${fmtSpent(need, true)} for the rest + ${fmtSpent(b.reviewMs)} to review`;
}

function renderPace() {
  const box = document.getElementById('qPace');
  const q = state.qv?.question;
  const qLim = state.qv?.state?.qLimitMs;
  if (qLim && state.view === 'question' && state.qv.state.locked && qTimeShown() >= qLim) questionTimeUp();
  if (box && (q?.paceMs || qLim)) {
    const t = qTimeShown();
    const target = qLim || paceTarget(q);
    const done = state.qv.state.submissions.length > 0 || draftHasAnswer(state.qv.state.draft);
    const spare = done || qLim ? 0 : spareForCurrent(); // time saved up on other questions (not with a hard limit)
    const frac = t / target;
    const usingSpare = !done && t > target && t <= target + spare;
    const cls = usingSpare ? 'close' : frac > 1 ? 'behind' : frac > 0.8 ? 'close' : 'ahead';
    const spareTxt = spare >= 15000 ? ` (+ ${fmtSpent(spare, true)} saved up)` : '';
    const msg = done
      ? (t <= target ? `Answered ${fmtSpent(target - t, true)} under target` : `Answered ${fmtSpent(t - target, true)} over target`)
      : qLim ? (t < qLim ? `${fmtSpent(qLim - t, true)} left (time limit for this question)` : "Time's up for this question")
      : t <= target ? `${fmtSpent(target - t, true)} left for this question${spareTxt}`
        : usingSpare ? `Using time saved up: ${fmtSpent(target + spare - t, true)} left`
          : `${fmtSpent(t - target - spare, true)} over target`;
    box.title = paceTip(q);
    const tv = document.getElementById('qTargetVal');
    if (tv) tv.textContent = ` / ${fmtSpent(target)}`;
    box.className = `pace-box ${cls}`;
    box.replaceChildren(h('div', { class: 'pace-bar' }, h('div', { class: 'pace-fill', style: { width: `${Math.min(100, frac * 100).toFixed(1)}%` } })), h('div', { class: 'pace-msg' }, msg));
  }
  const all = document.getElementById('qPaceAll');
  if (all) all.replaceChildren(pacePill(overallPace()));
  const ov = document.getElementById('ovPace');
  if (ov && modeOf().openTest?.clock?.running) ov.replaceChildren(pacePill(overallPace(), true)); // the clock keeps running on the overview
  const need = document.getElementById('qPaceNeed');
  if (need) { const txt = paceRemainingText(); need.textContent = txt; need.hidden = !txt; }
}

// ---------------------------------------------------------------- reset test
async function doResetTest(all) {
  const b = state.bank;
  const m = modeOf();
  const n = m.attempt?.n ?? 1;
  const count = (b.attempts?.list || []).length;
  const ok = await askConfirm(all
    ? { title: 'Clear test history?', danger: true, ok: 'Clear all attempts', iconName: 'trash',
      message: `All ${count} test attempt${count === 1 ? '' : 's'} for this bank are deleted: answers, scores, times and AI explanations.`,
      detail: 'Practice answers are not touched. This cannot be undone.' }
    : { title: `Reset test attempt ${n}?`, danger: true, ok: 'Reset test', iconName: 'reload',
      message: 'Your saved answers and the clock for this attempt are thrown away, so you can start the test again from the beginning.',
      detail: 'Finished attempts and practice answers are not touched. This cannot be undone.' });
  if (!ok) return;
  const r = await safely(() => meadow.resetTest(b.id, all));
  if (!r) return;
  state.bank = r;
  toast(all ? 'Test history cleared' : `Attempt ${n} was reset. Start again when you're ready.`);
  showOverview();
}

// ---------------------------------------------------------------- autosave
// Off by default. When on, an answer is saved (like pressing Save, never graded) 4 s after the last change and
// when you leave the question. Autosaves replace each other, so the submission list doesn't fill up.
function autoSaveOn() { return state.settings?.autoSave === true; }

async function setAutoSave(on) {
  state.settings.autoSave = on;
  document.querySelectorAll('input[data-autosave]').forEach(i => { i.checked = on; });
  await safely(() => meadow.setSettings({ autoSave: on }));
  toast(on ? 'Autosave on' : 'Autosave off');
  if (on) autoSaveSoon();
}

function autoSaveToggle(compact) {
  const input = h('input', { type: 'checkbox', 'data-autosave': '1', checked: autoSaveOn() });
  input.addEventListener('change', () => setAutoSave(input.checked));
  return h('label', { class: 'check' + (compact ? ' small autosave-check' : ''), title: 'Save your answer automatically a few seconds after you stop changing it, and when you move to another question. Never grades. Also in Settings.' },
    input, compact ? ' Autosave' : ' Autosave answers');
}

let autoSaveTimer = null;
let autoSaveDirty = false; // changed since the question was opened or last autosaved
function autoSaveSoon() {
  clearTimeout(autoSaveTimer);
  autoSaveDirty = true;
  if (!autoSaveOn()) return;
  autoSaveTimer = setTimeout(() => autoSaveNow(true), 4000);
}

function autoSaveNow(stay) {
  clearTimeout(autoSaveTimer);
  if (!autoSaveOn() || !autoSaveDirty || state.view !== 'question' || !state.qv || submitting) return;
  const { question: q, state: st } = state.qv;
  if (st.finished || (q.type === 'code' && !state.editors.length)) return;
  let answer;
  try { answer = currentAnswer(); } catch { return; }
  const last = st.submissions[0]?.answer;
  if (last && JSON.stringify(last) === JSON.stringify(answer)) return;
  if (!last && isBlankAnswer(q, answer)) return;
  const bankId = state.bank.id;
  const qid = q.id;
  autoSaveDirty = false;
  const label = document.getElementById('autosaveStatus');
  if (label) label.textContent = 'Saving…';
  meadow.submit(bankId, qid, answer, false, { auto: true }).then(qv => {
    if (stay && state.view === 'question' && state.qid === qid && state.bank?.id === bankId && qv) {
      state.qv.state = { ...qv.state, draft: state.qv.state.draft };
      renderQuestionState();
      const l = document.getElementById('autosaveStatus');
      if (l) l.textContent = `Autosaved ${new Date().toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })}`;
    }
  }).catch(() => { const l = document.getElementById('autosaveStatus'); if (l) l.textContent = ''; });
}

function isBlankAnswer(q, a) {
  if (q.type === 'mcq') return !(a.selected || []).length;
  if (q.type === 'text') return !Object.values(a.values || {}).some(v => String(v).trim());
  if (q.type === 'drag') return a.order ? false : !Object.keys(a.placed || {}).length;
  return false; // code: starter files count as an answer once edited, which the draft comparison handles
}

// ---------------------------------------------------------------- pause (banks with "allowPause": true)
async function doPauseTest(on) {
  const mi = await safely(() => meadow.pauseTest(state.bank.id, on));
  if (!mi) return;
  state.bank.modeInfo = mi;
  startTimerIfRunning();
  toast(on ? 'Test paused. The clock is stopped.' : 'Test resumed. The clock is running.');
  if (state.view === 'overview') showOverview();
}

// While paused with the Pause button the whole window is blurred and locked (nothing behind it can be clicked,
// focused or typed into), so a pause can't be used to keep working. Only the pause card stays sharp.
function renderPauseCover() {
  const ot = modeOf().openTest;
  const show = !!(ot && ot.userPaused && modeOf().mode === 'test' && (state.view === 'question' || state.view === 'overview'));
  let cover = document.getElementById('pauseCover');
  const behind = [document.querySelector('.layout'), document.querySelector('.topbar')];
  if (!show) {
    if (cover) { cover.remove(); behind.forEach(el => { el.inert = false; }); }
    return;
  }
  const timeText = ot.clock.limitMs == null ? `${fmtDur(clockElapsed(ot.clock))} used` : `${fmtDur(Math.max(0, clockLeft(ot.clock)))} left${ot.extraMin ? ` (includes +${ot.extraMin} min extra)` : ''}`;
  if (cover) { const t = cover.querySelector('#pauseTime'); if (t) t.textContent = timeText; return; }
  const resume = h('button', { class: 'btn btn-primary', id: 'pauseResume', onclick: () => doPauseTest(false) }, icon('play'), 'Resume test');
  cover = h('div', { id: 'pauseCover', class: 'pause-cover', role: 'dialog', 'aria-modal': 'true', 'aria-labelledby': 'pauseTitle' },
    h('div', { class: 'pause-drag' }),
    h('div', { class: 'pause-card' },
      icon('clock'),
      h('h2', { id: 'pauseTitle' }, 'Test paused'),
      h('div', { class: 'pause-time', id: 'pauseTime' }, timeText),
      h('p', { class: 'muted' }, `Attempt ${ot.n}: the clock is stopped and the test is hidden until you resume.`),
      h('div', { class: 'pause-actions' },
        resume,
        ot.timeLimitMin ? extendButton(ot) : null,
        h('button', { class: 'btn btn-outline', onclick: () => showHome() }, icon('home'), 'Go to Home')),
      h('div', { class: 'muted small pause-hint' }, 'Press ', h('kbd', null, 'Enter'), ' to resume')));
  document.body.append(cover);
  if (document.activeElement && document.activeElement !== document.body) document.activeElement.blur();
  behind.forEach(el => { el.inert = true; });
  resume.focus();
}
// No shortcuts reach the test while it is paused (Enter resumes).
document.addEventListener('keydown', e => {
  const cover = document.getElementById('pauseCover');
  if (!cover) return;
  if (e.target.closest && e.target.closest('.modal-back, .menu')) return;
  const inCover = cover.contains(e.target);
  if (inCover && e.target.tagName === 'BUTTON' && e.target.id !== 'pauseResume') return; // Extend / Home work as usual
  if (inCover && e.key === 'Tab') return; // move between the pause buttons
  if (['F11', 'F12'].includes(e.key) || (e.ctrlKey && e.shiftKey && 'ir'.includes(e.key.toLowerCase()))) return;
  e.preventDefault();
  e.stopImmediatePropagation();
  if (!e.repeat && (e.key === 'Enter' || (e.key === ' ' && e.target.id === 'pauseResume'))) doPauseTest(false);
}, true);

// ---------------------------------------------------------------- extra time
function extendButton(ot) {
  if (ot && ot.linear && ot.perQuestion) return null; // set time per question, no going back: no extra time
  const on = !!(ot && (ot.allowExtend || ot.extendUnlocked));
  return h('button', {
    class: 'btn btn-outline', onclick: doExtendTest,
    title: on ? 'Add extra minutes to this attempt' : 'Extra time was off when this attempt started. You can unlock it, but the attempt is marked as extended.'
  }, icon(on ? 'plus' : 'lock'), 'Extend time');
}

async function doExtendTest() {
  const ot = modeOf().openTest;
  if (!ot || !ot.timeLimitMin) return;
  let unlock = false;
  if (!ot.allowExtend && !ot.extendUnlocked) {
    const go = await askConfirm({
      title: 'Unlock extra time?', iconName: 'alert', danger: true, ok: 'Unlock extra time',
      message: `You didn't allow extra time when you started attempt ${ot.n}.`,
      detail: 'You can still add time, but this attempt will be marked "extra time unlocked during the test" in the attempts list and in exports, so its score no longer reflects the original time limit.'
    });
    if (!go) return;
    unlock = true;
  }
  const min = await pickExtraMinutes(ot);
  if (!min) return;
  const mi = await safely(() => meadow.extendTest(state.bank.id, min, unlock));
  if (!mi) return;
  state.bank.modeInfo = mi;
  startTimerIfRunning();
  toast(`Added ${min} minute${min === 1 ? '' : 's'}. ${fmtDur(Math.max(0, clockLeft(mi.openTest.clock)))} left.`);
  if (state.view === 'overview') showOverview();
  document.getElementById('pauseCover')?.remove();
  renderPauseCover();
}

function pickExtraMinutes(ot) {
  return new Promise(resolve => {
    let done = false;
    let back = null;
    const finish = v => { if (done) return; done = true; obs.disconnect(); back?.remove(); resolve(v); };
    const input = h('input', { type: 'number', class: 'text-input time-input', min: 1, max: 240, step: 1, value: 10 });
    const add = () => { const v = Number(input.value); if (!(v > 0 && v <= 240)) { toast('Choose between 1 and 240 minutes.', true); return; } finish(v); };
    input.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); add(); } });
    const content = h('div', { class: 'extend-pick' },
      h('p', { class: 'muted' }, `Time limit ${ot.timeLimitMin} min${ot.extraMin ? ` + ${ot.extraMin} min already added` : ''}. How much time do you want to add?`),
      h('div', { class: 'start-row chips' }, [5, 10, 15, 30].map(v => h('button', { class: 'chip', onclick: () => finish(v) }, `+${v} min`))),
      h('div', { class: 'start-row' }, input, h('span', { class: 'muted' }, 'minutes'), h('button', { class: 'btn btn-primary', onclick: add }, icon('plus'), 'Add time')));
    const obs = new MutationObserver(() => { if (back && !back.isConnected) finish(null); });
    back = modal('Extend time', content);
    obs.observe(document.body, { childList: true });
    input.focus();
    input.select();
  });
}

// AP-style free response: after submitting, check each scoring point you earned.
function buildFrqScoring(q, st) {
  const sub = st.submissions[0];
  const prev = sub.selfScore || {};
  const answers = (sub.answer && (sub.answer.values || sub.answer.blanks)) || sub.answer || [];
  const total = st.frqKey.reduce((a, p) => a + p.points, 0);
  const tally = h('span', { class: 'frq-tally' });
  const boxes = [];
  const recount = () => {
    let e = 0;
    st.frqKey.forEach(p => { e += Math.min(p.points, p.rubric.reduce((a, r, i) => a + (boxes.find(b => b.pid === p.id && b.i === i).el.checked ? r.points : 0), 0)); });
    tally.textContent = `${e} / ${total} points`;
  };
  const parts = st.frqKey.map((p, pi) => h('div', { class: 'frq-part' },
    h('div', { class: 'frq-part-head' }, h('strong', null, p.label), ` ${p.points} point${p.points === 1 ? '' : 's'}`),
    h('div', { class: 'frq-yours' }, h('div', { class: 'muted small' }, 'Your response'),
      h('div', { class: 'frq-resp' }, String((Array.isArray(answers) ? answers[pi] : answers[p.id]) ?? '').trim() || '(blank)')),
    h('div', { class: 'muted small' }, 'Scoring guidelines: tick each point your response earns'),
    ...p.rubric.map((r, i) => {
      const el = h('input', { type: 'checkbox', onchange: recount });
      el.checked = !!(prev[p.id] && prev[p.id][i]);
      boxes.push({ pid: p.id, i, el });
      return h('label', { class: 'frq-point' }, el, h('span', { class: 'frq-pts' }, `+${r.points}`), h('span', { class: 'frq-crit' }, md(r.text, q.baseUrl)));
    }),
    p.sample ? h('details', { class: 'frq-sample' }, h('summary', null, 'Sample response'), md(p.sample, q.baseUrl)) : null));
  const save = h('button', { class: 'btn btn-primary', onclick: async () => {
    const marks = {};
    boxes.forEach(b => { (marks[b.pid] ||= [])[b.i] = b.el.checked; });
    const qv = await safely(() => meadow.selfScore(state.bank.id, q.id, sub.id, marks));
    if (qv) { state.qv = qv; renderQuestionState(); toast('Score saved.'); }
  } }, icon('check'), sub.selfScored ? 'Update my score' : 'Save my score');
  const card = h('div', { class: 'card frq-card' },
    h('div', { class: 'card-header' }, 'Score this response', h('span', { class: 'grow' }), tally),
    h('div', { class: 'frq-note muted small' }, 'Free responses are never graded automatically. You (or a teacher or friend) score them against the guidelines below.'),
    h('div', { class: 'card-body' }, ...parts, h('div', { class: 'frq-actions' }, save,
      sub.selfScored ? h('span', { class: 'muted small' }, `Scored ${sub.earned} / ${sub.max}`) : null)));
  recount();
  return card;
}

// Written answers grow with the text instead of scrolling inside a small box.
function growTextarea(t) {
  if (!t || t.tagName !== 'TEXTAREA' || !t.closest('.answer-area')) return;
  const min = parseFloat(t.dataset.minH || (t.dataset.minH = t.offsetHeight || 0)) || 0;
  t.style.height = 'auto';
  t.style.height = Math.max(min, t.scrollHeight + 2) + 'px';
}
document.addEventListener('input', e => growTextarea(e.target), true);
new MutationObserver(() => document.querySelectorAll('.answer-area textarea').forEach(t => { if (!t.dataset.grown) { t.dataset.grown = '1'; requestAnimationFrame(() => growTextarea(t)); } }))
  .observe(document.body, { childList: true, subtree: true });

// Light/dark image pairs: next to graph.png, put graph.dark.png and dark mode shows that one instead.
// If there is no .dark file the image stays as it is.
function themeImage(img) {
  if (!img.dataset.light) {
    const src = img.getAttribute('src') || '';
    if (!/\.(png|jpe?g|gif|svg|webp)(\?|#|$)/i.test(src) || /\.dark\.[a-z]+(\?|#|$)/i.test(src)) return;
    img.dataset.light = src;
    img.dataset.dark = src.replace(/\.([a-z]+)(\?|#|$)/i, '.dark.$1$2');
  }
  const want = document.documentElement.dataset.theme === 'dark' && img.dataset.noDark !== '1' ? img.dataset.dark : img.dataset.light;
  if (img.getAttribute('src') === want) return;
  if (want === img.dataset.dark) {
    const probe = new Image();
    probe.onload = () => { if (document.documentElement.dataset.theme === 'dark') img.src = want; };
    probe.onerror = () => { img.dataset.noDark = '1'; };
    probe.src = new URL(want, img.baseURI).href;
  } else img.src = want;
}

async function downloadAiGuide() { const p = await safely(() => meadow.saveAiGuide()); if (p) toast('Saved. Give this file to ChatGPT or Claude with your notes, and ask it to make a Meadow bank.'); }
async function copyAiGuide() { const t = await safely(() => meadow.aiGuideText()); if (t) { await navigator.clipboard.writeText(t); toast('Copied. Paste it into ChatGPT or Claude, then add your notes or topic.'); } }
