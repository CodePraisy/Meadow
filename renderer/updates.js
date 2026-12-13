'use strict';
/* global meadow, h, $, icon, toast, askConfirm, isLocked, modeOf, state */
// Updates: a button in the top bar shows what's happening, and Meadow asks before it downloads
// and before it restarts. It never restarts on its own; a downloaded update also installs the
// next time you close Meadow.

const updUI = { s: null, asked: new Set(), toldReady: false };
const updPill = h('button', { class: 'nav-btn update-pill', id: 'updatePill', hidden: true });
$('#navOpen').before(updPill);

function fmtMB(n) { return `${(n / 1048576).toFixed(n > 104857600 ? 0 : 1)} MB`; }
function inTestNow() { const m = modeOf(); return !!(m.openTest && isLocked() && (state.view === 'question' || state.view === 'overview')); }

function renderUpdatePill(s) {
  updPill.hidden = !['available', 'downloading', 'ready'].includes(s.state);
  updPill.className = `nav-btn update-pill ${s.state}`;
  if (s.state === 'available') {
    updPill.replaceChildren(icon('download'), 'Update available');
    updPill.dataset.tip = `Meadow ${s.version} is available (you have ${s.current}). Click to download it.`;
  } else if (s.state === 'downloading') {
    // a progress bar; hovering it shows how far along it is
    const p = s.progress || {};
    const pct = Math.min(100, Math.floor(p.percent || 0));
    let fill = updPill.querySelector('.upd-fill');
    if (!fill) {
      fill = h('span', { class: 'upd-fill' });
      updPill.replaceChildren(icon('download'), h('span', { class: 'upd-label' }, 'Updating'), h('span', { class: 'upd-bar', role: 'progressbar', 'aria-valuemin': 0, 'aria-valuemax': 100 }, fill));
    }
    fill.style.width = `${pct}%`;
    updPill.querySelector('.upd-bar').setAttribute('aria-valuenow', pct);
    const speed = p.bytesPerSecond ? ` · ${fmtMB(p.bytesPerSecond)}/s` : '';
    updPill.dataset.tip = `${pct}% downloaded${p.total ? ` (${fmtMB(p.transferred || 0)} of ${fmtMB(p.total)}${speed})` : ''}. Meadow ${s.version} is downloading in the background; keep working, nothing restarts until you say so.`;
  } else if (s.state === 'ready') {
    updPill.replaceChildren(icon('reload'), 'Restart to update');
    updPill.dataset.tip = `Meadow ${s.version} is downloaded. Restart when you're ready, or it installs the next time you close Meadow.`;
  }
}

// "What's new" as a scrolling list, so a big update shows every change
function whatsNew(notes) {
  const items = String(notes).split('\n').map(l => l.replace(/^[•\s-]+/, '').trim()).filter(Boolean);
  return h('div', { class: 'whats-new' },
    h('div', { class: 'wn-head' }, "What's new", h('span', { class: 'wn-count' }, `${items.length} change${items.length === 1 ? '' : 's'}`)),
    h('ul', { class: 'wn-list' }, items.map(t => h('li', null, t))));
}

async function askDownloadUpdate(s) {
  const ok = await askConfirm({
    title: s.superseded ? `A newer update came out: Meadow ${s.version}` : `Update available: Meadow ${s.version}`, iconName: 'download', ok: 'Download', cancel: 'Not now',
    message: (s.superseded ? `Meadow ${s.superseded} was downloaded, but ${s.version} came out since then, so you'll get ${s.version} instead and only restart once. ` : '') + `You have version ${s.current}. Download the update now? It downloads in the background while you keep working, and Meadow won't restart until you say so.`,
    detail: s.notes ? whatsNew(s.notes) : null
  });
  if (!ok) { toast('OK. Click "Update available" in the top bar whenever you want it.'); return; }
  try { await meadow.updateDownload(); toast('Downloading in the background. Hover the bar in the top bar to see how far along it is.'); } catch (e) { toast(e.message, true); }
}

async function askRestartForUpdate(s) {
  const ok = await askConfirm({
    title: `Restart to install Meadow ${s.version}?`, iconName: 'reload', ok: 'Restart now', cancel: 'Later',
    message: 'Meadow closes, installs the update and opens again. Your answers are already saved.',
    detail: inTestNow() ? 'Your test clock pauses while Meadow restarts.' : "Not now? It installs by itself the next time you close Meadow."
  });
  if (!ok) return;
  try {
    const r = await meadow.updateInstall();
    if (r && r.newer) { updUI.asked.add(r.version); askDownloadUpdate(r); }
  } catch (e) { toast(e.message, true); }
}

function refreshOpenTip() {
  const t = document.querySelector('.tip.show');
  if (t && updPill.matches(':hover') && updPill.dataset.tip) t.textContent = updPill.dataset.tip;
}

function onUpdateState(s) {
  const prev = updUI.s;
  updUI.s = s;
  renderUpdatePill(s);
  refreshOpenTip();
  if (s.state === 'available' && s.superseded && prev && prev.state === 'ready') updUI.toldReady = false; // a newer one replaces the download
  if (s.state === 'available' && (s.manual || !updUI.asked.has(s.version)) && (!prev || prev.state !== 'available' || prev.version !== s.version || s.manual)) {
    updUI.asked.add(s.version);
    // don't interrupt a test or another pop-up; the top-bar button waits for you
    if (s.manual || (!inTestNow() && !document.querySelector('.modal-back'))) askDownloadUpdate(s);
    else toast(`Meadow ${s.version} is available. Click "Update available" in the top bar when you're ready.`);
  } else if (s.state === 'ready' && !updUI.toldReady) {
    updUI.toldReady = true;
    toast(`Update downloaded. Click "Restart to update" when you're ready.`);
  } else if (s.state === 'none' && s.manual) {
    toast(`You're up to date (Meadow ${s.current}).`);
  } else if (s.state === 'error' && (s.manual || (prev && prev.state === 'downloading'))) {
    toast(s.error || 'Checking for updates failed.', true);
  }
}

async function checkForUpdatesNow() {
  let s;
  try { s = await meadow.updateCheck(); } catch (e) { toast(e.message, true); return; }
  if (s.state === 'unsupported') {
    if (s.reason === 'mac') toast('On a Mac, download the newest Meadow .dmg from the Releases page on GitHub (macOS only installs signed updates by itself).'); else toast(s.reason === 'portable'
      ? "The portable version doesn't update itself. Download the newest Meadow-Portable from the Releases page on GitHub."
      : 'Updates work in the installed version of Meadow (Meadow-Setup). This copy runs from the source folder: get the latest code with git pull.');
  } else if (s.state === 'ready') askRestartForUpdate(s);
  else if (s.state === 'downloading') toast(`Already downloading Meadow ${s.version} (${Math.floor((s.progress && s.progress.percent) || 0)}%).`);
  else if (s.state === 'checking') toast('Checking for updates…');
}

function updateStatusLine(s) {
  if (!s) return '';
  switch (s.state) {
    case 'unsupported': return s.reason === 'mac' ? 'Mac version: download new versions from the Releases page on GitHub.' : s.reason === 'portable' ? 'Portable version: updates are downloaded by hand from GitHub.' : 'Running from the source folder: automatic updates are only in the installed app.';
    case 'checking': return 'Checking for updates…';
    case 'available': return `Meadow ${s.version} is available.`;
    case 'downloading': return `Downloading Meadow ${s.version} (${Math.floor((s.progress && s.progress.percent) || 0)}%).`;
    case 'ready': return `Meadow ${s.version} is ready to install. Restart when you're ready.`;
    case 'none': return "You're up to date.";
    case 'error': return s.error || 'The last update check failed.';
    default: return 'Meadow checks for updates when it starts.';
  }
}

updPill.addEventListener('click', () => {
  const s = updUI.s;
  if (!s) return;
  if (s.state === 'available') askDownloadUpdate(s);
  else if (s.state === 'ready') askRestartForUpdate(s);
  else if (s.state === 'downloading') toast(updPill.dataset.tip);
});
meadow.onUpdate(onUpdateState);
meadow.updateStatus().then(s => { updUI.s = s; renderUpdatePill(s); }).catch(() => {});
