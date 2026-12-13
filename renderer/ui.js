'use strict';
/* Meadow's own controls: icons, dropdown menus, confirm pop-ups, tooltips and select boxes,
   so nothing in the window uses the plain Windows versions. Uses h() from app.js at call time. */

// ---------------------------------------------------------------- icons (24×24, stroked)
const ICONS = {
  close: 'M6 6l12 12M18 6L6 18',
  chevron: 'M6 9l6 6 6-6',
  menu: 'M4 7h16M4 12h16M4 17h16',
  check: 'M5 12.5l4.5 4.5L19 7.5',
  moon: 'M20 14.5A8 8 0 0 1 9.5 4a8 8 0 1 0 10.5 10.5z',
  sun: 'M12 8a4 4 0 1 0 0 8a4 4 0 1 0 0-8zM12 2.5v2M12 19.5v2M4.6 4.6l1.4 1.4M18 18l1.4 1.4M2.5 12h2M19.5 12h2M4.6 19.4L6 18M18 6l1.4-1.4',
  sliders: 'M4 7h9M17 7h3M15 5v4M4 17h3M11 17h9M9 15v4M4 12h13M20 12h0',
  external: 'M14 4h6v6M20 4l-9 9M19 14v5a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1V6a1 1 0 0 1 1-1h5',
  folder: 'M3.5 7.5a2 2 0 0 1 2-2h3.6l2 2.2h7.4a2 2 0 0 1 2 2v7.8a2 2 0 0 1-2 2h-13a2 2 0 0 1-2-2z',
  file: 'M13.5 3.5H7a1.5 1.5 0 0 0-1.5 1.5v14A1.5 1.5 0 0 0 7 20.5h10a1.5 1.5 0 0 0 1.5-1.5V8.5zM13.5 3.5v5h5M9 13h6M9 16.5h4',
  plus: 'M12 5v14M5 12h14',
  flask: 'M9.5 3.5h5M10.5 3.5v5.2L5.3 17.6a2 2 0 0 0 1.7 2.9h10a2 2 0 0 0 1.7-2.9l-5.2-8.9V3.5M7.5 14h9',
  book: 'M5 4.5A1.5 1.5 0 0 1 6.5 3H19v15H6.5A1.5 1.5 0 0 0 5 19.5zM5 19.5A1.5 1.5 0 0 0 6.5 21H19M9 7.5h6',
  reload: 'M20 11a8 8 0 1 0-2.3 5.7M20 5v6h-6',
  download: 'M12 4v11M7 10.5l5 5 5-5M5 20h14',
  copy: 'M9 9h10v11H9zM5 15V4h10',
  keyboard: 'M3.5 7a1.5 1.5 0 0 1 1.5-1.5h14A1.5 1.5 0 0 1 20.5 7v10a1.5 1.5 0 0 1-1.5 1.5H5A1.5 1.5 0 0 1 3.5 17zM7 10h0M10 10h0M13 10h0M16 10h0M8 14.5h8',
  info: 'M12 3.5a8.5 8.5 0 1 0 0 17a8.5 8.5 0 1 0 0-17zM12 11v5.5M12 7.8v.2',
  terminal: 'M4 5.5h16v13H4zM7.5 10l2.5 2.2-2.5 2.3M12.5 15h4',
  zoomIn: 'M10.5 4a6.5 6.5 0 1 0 0 13a6.5 6.5 0 1 0 0-13zM15.5 15.5L20 20M10.5 8v5M8 10.5h5',
  zoomOut: 'M10.5 4a6.5 6.5 0 1 0 0 13a6.5 6.5 0 1 0 0-13zM15.5 15.5L20 20M8 10.5h5',
  expand: 'M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5',
  home: 'M4 11l8-6.5 8 6.5M6 9.5V19h12V9.5',
  notes: 'M6 3.5h9l3.5 3.5v13.5H6zM9 10h6M9 13.5h6M9 17h4',
  panel: 'M4 5h16v14H4zM14 5v14',
  sigma: 'M17 5H7l5.5 7L7 19h10',
  code: 'M9 8l-4 4 4 4M15 8l4 4-4 4',
  clock: 'M12 3.5a8.5 8.5 0 1 0 0 17a8.5 8.5 0 1 0 0-17zM12 7.5V12l3 2',
  alert: 'M12 4l9 16H3zM12 10v4.5M12 17.3v.2',
  help: 'M12 3.5a8.5 8.5 0 1 0 0 17a8.5 8.5 0 1 0 0-17zM9.6 9.4a2.5 2.5 0 1 1 3.6 2.3c-.8.4-1.2.9-1.2 1.8M12 16.8v.2',
  trash: 'M4.5 7h15M9.5 7V4.5h5V7M6.5 7l1 13h9l1-13',
  play: 'M8 5.5v13l10.5-6.5z',
  pause: 'M9 5.5v13M15 5.5v13',
  dens1: 'M8 8h.01M16 8h.01M8 16h.01M16 16h.01',
  dens2: 'M6 6h.01M12 6h.01M18 6h.01M6 12h.01M12 12h.01M18 12h.01M6 18h.01M12 18h.01M18 18h.01',
  dens3: 'M4.5 4.5h.01M9.5 4.5h.01M14.5 4.5h.01M19.5 4.5h.01M4.5 9.5h.01M9.5 9.5h.01M14.5 9.5h.01M19.5 9.5h.01M4.5 14.5h.01M9.5 14.5h.01M14.5 14.5h.01M19.5 14.5h.01M4.5 19.5h.01M9.5 19.5h.01M14.5 19.5h.01M19.5 19.5h.01',
  speed1: 'M9.5 6l6 6-6 6',
  speed2: 'M6 6l6 6-6 6M12 6l6 6-6 6',
  speed3: 'M3 6l6 6-6 6M9 6l6 6-6 6M15 6l6 6-6 6',
  swap: 'M4 8h15M15 4l4 4-4 4M20 16H5M9 12l-4 4 4 4',
  arrow: 'M5 12h14M13 6l6 6-6 6',
  chevLeft: 'M15 6l-6 6 6 6',
  chevRight: 'M9 6l6 6-6 6',
  bulb: 'M9.5 18h5M10.5 21h3M12 3a6 6 0 0 0-3.6 10.8c.7.6 1.1 1.3 1.1 2.2h5c0-.9.4-1.6 1.1-2.2A6 6 0 0 0 12 3z',
  eye: 'M2.5 12s3.5-6.5 9.5-6.5S21.5 12 21.5 12s-3.5 6.5-9.5 6.5S2.5 12 2.5 12zM12 9.5a2.5 2.5 0 1 0 0 5a2.5 2.5 0 1 0 0-5z',
  shuffle: 'M4 7h3c4.5 0 5.5 10 10 10h3M17 14l3 3-3 3M4 17h3c1.5 0 2.6-1.1 3.4-2.6M13.6 9.6C14.4 8.1 15.5 7 17 7h3M17 4l3 3-3 3',
  calc: 'M7 3.5h10a1.5 1.5 0 0 1 1.5 1.5v14a1.5 1.5 0 0 1-1.5 1.5H7A1.5 1.5 0 0 1 5.5 19V5A1.5 1.5 0 0 1 7 3.5zM8.5 6.8h7v2.7h-7zM9 13h0M12 13h0M15 13h0M9 16.5h0M12 16.5h0M15 16.5h0',
  lock: 'M8 11V8a4 4 0 0 1 8 0v3M6 11h12v9.5H6zM12 14.5v2.5',
  flag: 'M5.5 21V4M5.5 4.5h12l-2.6 4.25 2.6 4.25h-12',
  list: 'M9 6.5h11M9 12h11M9 17.5h11M4.5 6.5h.5M4.5 12h.5M4.5 17.5h.5',
  sparkle: 'M12 3.5l1.7 4.8 4.8 1.7-4.8 1.7L12 16.5l-1.7-4.8L5.5 10l4.8-1.7zM18 15l.8 2.2 2.2.8-2.2.8L18 21l-.8-2.2-2.2-.8 2.2-.8z'
};
function icon(name, size) {
  const ns = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(ns, 'svg');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('class', 'ico');
  svg.setAttribute('aria-hidden', 'true');
  if (size) { svg.setAttribute('width', size); svg.setAttribute('height', size); }
  const p = document.createElementNS(ns, 'path');
  p.setAttribute('d', ICONS[name] || '');
  svg.append(p);
  return svg;
}

// ---------------------------------------------------------------- floating menus
let openPopup = null;
function closeMenus() {
  if (!openPopup) return;
  const p = openPopup;
  openPopup = null;
  p.el.remove();
  p.anchor.classList.remove('open');
  p.anchor.setAttribute('aria-expanded', 'false');
}
function popup(anchor, el, { align = 'left', minWidth } = {}) {
  closeMenus();
  el.classList.add('popup');
  el.style.visibility = 'hidden';
  document.body.append(el);
  if (minWidth) el.style.minWidth = `${minWidth}px`;
  const r = anchor.getBoundingClientRect();
  const w = el.offsetWidth;
  let left = align === 'right' ? r.right - w : r.left;
  left = Math.max(8, Math.min(left, window.innerWidth - w - 8));
  let top = r.bottom + 6;
  const room = window.innerHeight - top - 12;
  if (el.offsetHeight > room && r.top > room) {
    el.style.maxHeight = `${r.top - 18}px`;
    top = r.top - 6 - Math.min(el.offsetHeight, r.top - 18);
  } else el.style.maxHeight = `${room}px`;
  el.style.left = `${left}px`;
  el.style.top = `${top}px`;
  el.style.visibility = '';
  anchor.classList.add('open');
  anchor.setAttribute('aria-expanded', 'true');
  openPopup = { el, anchor };
  const first = el.querySelector('.menu-item.checked:not(:disabled)') || el.querySelector('.menu-item:not(:disabled)');
  if (first) first.focus({ preventScroll: true });
}
// Opens (or, if it is already open, closes) a menu under a button. build() may be async.
async function toggleMenu(anchor, build, opts) {
  if (openPopup && openPopup.anchor === anchor) { closeMenus(); return; }
  const el = await build();
  if (el) popup(anchor, el, opts);
}
document.addEventListener('mousedown', e => {
  if (openPopup && !openPopup.el.contains(e.target) && !openPopup.anchor.contains(e.target)) closeMenus();
}, true);
document.addEventListener('keydown', e => {
  if (!openPopup) return;
  if (e.key === 'Escape') {
    e.preventDefault(); e.stopPropagation();
    const a = openPopup.anchor;
    closeMenus();
    a.focus();
  } else if (e.key === 'ArrowDown' || e.key === 'ArrowUp' || e.key === 'Home' || e.key === 'End') {
    e.preventDefault();
    const items = [...openPopup.el.querySelectorAll('.menu-item:not(:disabled)')];
    if (!items.length) return;
    let i = items.indexOf(document.activeElement);
    if (e.key === 'Home') i = 0;
    else if (e.key === 'End') i = items.length - 1;
    else i = e.key === 'ArrowDown' ? (i + 1) % items.length : (i - 1 + items.length) % items.length;
    items[i].focus();
  } else if (e.key === 'Tab') closeMenus();
}, true);
window.addEventListener('resize', closeMenus);
window.addEventListener('blur', closeMenus);

// items: { label, sub, icon, kbd, run, disabled, checked } | '-' | { header }
function menuEl(items, cls) {
  const m = h('div', { class: `menu ${cls || ''}`, role: 'menu' });
  for (const it of items) {
    if (!it) continue;
    if (it === '-') { if (m.lastChild && !m.lastChild.classList.contains('menu-sep')) m.append(h('div', { class: 'menu-sep' })); continue; }
    if (it.header) { m.append(h('div', { class: 'menu-header' }, it.header)); continue; }
    m.append(h('button', {
      class: `menu-item${it.checked ? ' checked' : ''}`, role: 'menuitem', disabled: !!it.disabled,
      onclick: () => { closeMenus(); it.run && it.run(); }
    },
    h('span', { class: 'mi-icon' }, it.icon ? icon(it.icon) : it.checked ? icon('check') : null),
    h('span', { class: 'mi-label' }, h('span', { class: 'mi-text' }, it.label), it.sub ? h('span', { class: 'mi-sub' }, it.sub) : null),
    it.kbd ? h('kbd', null, it.kbd) : null));
  }
  if (m.lastChild && m.lastChild.classList.contains('menu-sep')) m.lastChild.remove();
  return m;
}

// ---------------------------------------------------------------- floating panels
// Floating panels (Symbols, the floating Quick Reference) always stay below the top bar and inside the window.
function topbarBottom() { const t = document.querySelector('.topbar'); return t ? t.getBoundingClientRect().bottom : 0; }
function keepPanelInView(el, pos) {
  if (!el || el.hidden || !el.isConnected) return;
  const r = el.getBoundingClientRect();
  const minTop = topbarBottom() + 8;
  const top = Math.max(minTop, Math.min(pos ? pos.top : r.top, window.innerHeight - 46));
  const left = Math.max(4, Math.min(pos ? pos.left : r.left, window.innerWidth - Math.min(r.width, 120)));
  el.style.top = `${Math.round(top)}px`;
  el.style.left = `${Math.round(left)}px`;
  el.style.right = 'auto';
  el.style.maxHeight = `${Math.round(window.innerHeight - top - 8)}px`;
}
function keepPanelsInView() { document.querySelectorAll('.sym-panel, .refcard.floating').forEach(el => keepPanelInView(el)); }
window.addEventListener('resize', keepPanelsInView);

// ---------------------------------------------------------------- select boxes
// Replaces a <select> with a button + Meadow menu. The <select> stays (hidden) as the source of truth,
// so existing code that reads .value or listens for 'change' keeps working. Call sel._fancy.sync()
// after setting .value from code.
function fancySelect(sel) {
  if (sel._fancy) { sel._fancy.sync(); return sel._fancy; }
  const label = h('span', { class: 'fs-label' });
  const btn = h('button', { type: 'button', class: 'fselect', 'aria-haspopup': 'listbox' }, label, icon('chevron'));
  if (sel.id) btn.id = `${sel.id}Btn`;
  sel.hidden = true;
  sel.after(btn);
  const sync = () => {
    const o = sel.selectedOptions[0];
    label.textContent = o ? o.textContent : '';
    btn.disabled = sel.disabled;
  };
  const item = o => ({
    label: o.textContent, checked: o.selected, disabled: o.disabled,
    run: () => {
      if (sel.value === o.value) return;
      sel.value = o.value;
      sync();
      sel.dispatchEvent(new Event('change', { bubbles: true }));
    }
  });
  btn.addEventListener('click', () => toggleMenu(btn, () => {
    const items = [];
    for (const node of sel.children) {
      if (node.tagName === 'OPTGROUP') { items.push({ header: node.label }, ...[...node.children].map(item)); }
      else items.push(item(node));
    }
    return menuEl(items, 'fs-list');
  }, { minWidth: btn.offsetWidth }));
  new MutationObserver(sync).observe(sel, { childList: true, subtree: true, attributes: true });
  sync();
  sel._fancy = { sync, button: btn };
  return sel._fancy;
}

// ---------------------------------------------------------------- confirm pop-up
// Resolves true (OK) or false (Cancel, Esc, click outside).
function askConfirm({ title, message, detail, ok = 'OK', cancel = 'Cancel', danger = false, iconName, extra }) {
  return new Promise(resolve => {
    closeMenus();
    let done = false;
    const prevFocus = document.activeElement;
    const okBtn = h('button', { class: `btn ${danger ? 'btn-danger' : 'btn-primary'}` }, ok);
    const cancelBtn = h('button', { class: 'btn btn-outline' }, cancel);
    const back = h('div', { class: 'modal-back' },
      h('div', { class: 'modal confirm', role: 'alertdialog', 'aria-modal': 'true' },
        h('div', { class: 'confirm-body' },
          h('div', { class: `confirm-icon${danger ? ' danger' : ''}` }, icon(iconName || (danger ? 'alert' : 'help'))),
          h('div', { class: 'confirm-text' },
            h('h3', null, title),
            message ? h('p', null, message) : null,
            detail ? (detail instanceof Node ? detail : h('p', { class: 'muted small', style: { whiteSpace: 'pre-line' } }, detail)) : null,
            extra || null)),
        h('div', { class: 'confirm-actions' }, cancelBtn, okBtn)));
    const finish = v => {
      if (done) return;
      done = true;
      document.removeEventListener('keydown', key, true);
      back.classList.add('closing');
      setTimeout(() => back.remove(), 140);
      if (prevFocus && prevFocus.isConnected && prevFocus.focus) prevFocus.focus({ preventScroll: true });
      resolve(v);
    };
    const key = e => {
      if (e.key === 'Escape') { e.preventDefault(); e.stopPropagation(); finish(false); }
      else if (e.key === 'Enter') { e.preventDefault(); e.stopPropagation(); finish(document.activeElement !== cancelBtn); }
      else if (e.key === 'Tab') { e.preventDefault(); (document.activeElement === okBtn ? cancelBtn : okBtn).focus(); }
    };
    okBtn.onclick = () => finish(true);
    cancelBtn.onclick = () => finish(false);
    back.addEventListener('mousedown', e => { if (e.target === back) finish(false); });
    document.addEventListener('keydown', key, true);
    document.body.append(back);
    (danger ? cancelBtn : okBtn).focus();
  });
}

// ---------------------------------------------------------------- tooltips
// Any element with a title gets a Meadow tooltip instead of the Windows one.
(function tooltips() {
  const tip = document.createElement('div');
  tip.className = 'tip';
  tip.setAttribute('role', 'tooltip');
  tip.hidden = true;
  document.body.append(tip);
  let cur = null;
  let timer = null;
  const hide = () => { clearTimeout(timer); tip.hidden = true; tip.classList.remove('show'); cur = null; };
  const adopt = el => {
    if (el.hasAttribute('title')) {
      const t = el.getAttribute('title');
      el.removeAttribute('title');
      if (t) el.dataset.tip = t; else delete el.dataset.tip;
      if (t && !el.hasAttribute('aria-label') && !el.textContent.trim()) el.setAttribute('aria-label', t);
    }
  };
  const show = el => {
    if (!el.isConnected || !el.dataset.tip) return;
    tip.textContent = el.dataset.tip;
    tip.hidden = false;
    const r = el.getBoundingClientRect();
    const tr = tip.getBoundingClientRect();
    let top = r.bottom + 8;
    if (top + tr.height > window.innerHeight - 8) top = r.top - tr.height - 8;
    const left = Math.max(8, Math.min(r.left + r.width / 2 - tr.width / 2, window.innerWidth - tr.width - 8));
    tip.style.top = `${top}px`;
    tip.style.left = `${left}px`;
    requestAnimationFrame(() => tip.classList.add('show'));
  };
  document.addEventListener('mouseover', e => {
    const el = e.target.closest ? e.target.closest('[title], [data-tip]') : null;
    if (el && el.hasAttribute('title')) adopt(el);
    if (el === cur) return;
    hide();
    if (!el || el.closest('.monaco-editor') || !el.dataset.tip) return;
    cur = el;
    timer = setTimeout(() => show(el), 450);
  });
  // keyboard users get the tip on focus too
  document.addEventListener('focusin', e => {
    const el = e.target.closest ? e.target.closest('[title], [data-tip]') : null;
    if (!el || !e.target.matches(':focus-visible')) return;
    adopt(el);
    if (!el.dataset.tip) return;
    hide(); cur = el;
    timer = setTimeout(() => show(el), 300);
  });
  document.addEventListener('focusout', hide);
  document.addEventListener('mousedown', hide, true);
  document.addEventListener('scroll', hide, true);
  document.addEventListener('keydown', hide, true);
  window.addEventListener('blur', hide);
})();
