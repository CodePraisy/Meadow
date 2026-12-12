'use strict';
// Math answer boxes: a MathLive <math-field> shown in place of the plain text input, so √ and ⁿ√ draw a real
// radical over what you type and the root index is its own little box you can click and retype. The original
// <input data-blank> stays (hidden) and holds the answer in Meadow's syntax, so grading, drafts and the preview
// work as before.
if (window.MathfieldElement) { MathfieldElement.soundsDirectory = null; MathfieldElement.keypressSound = null; MathfieldElement.plonkSound = null; }
const MF_KEY = 'meadow-mf'; // remembers the LaTeX for each box so it reopens exactly as typed

// MathLive's ascii-math -> the syntax Meadow's grader reads
function mfToMeadow(s) {
  s = String(s || '');
  // root(n)(x) -> (x)^(1/(n)), matching nested brackets
  for (let guard = 0; guard < 20; guard++) {
    const i = s.indexOf('root(');
    if (i < 0) break;
    const grab = from => { let d = 0; for (let k = from; k < s.length; k++) { if (s[k] === '(') d++; else if (s[k] === ')' && --d === 0) return k; } return -1; };
    const a1 = i + 4, e1 = grab(a1); if (e1 < 0 || s[e1 + 1] !== '(') break;
    const e2 = grab(e1 + 1); if (e2 < 0) break;
    const n = s.slice(a1 + 1, e1), x = s.slice(e1 + 2, e2);
    s = s.slice(0, i) + `(${x})^(1/(${n}))` + s.slice(e2 + 1);
  }
  return s.replace(/\(:/g, '<').replace(/:\)/g, '>').replace(/([a-z]+) \^/g, '$1^').replace(/\s+/g, ' ').trim();
}

function mfStore() { try { return JSON.parse(localStorage.getItem(MF_KEY)) || {}; } catch { return {}; } }
function mfKey(field) { return [state.bank && state.bank.id, state.qid, field.dataset.blank].join('|'); }

function mountMathField(field, onEnter) {
  if (!window.customElements || !customElements.get('math-field')) return null; // MathLive didn't load: keep the text box
  const mf = document.createElement('math-field');
  mf.className = 'mf-input';
  mf.setAttribute('math-virtual-keyboard-policy', 'manual');
  mf.addEventListener('mount', () => {
    mf.smartFence = true;
    mf.inlineShortcuts = { ...mf.inlineShortcuts, cbrt: '\\sqrt[3]{#?}', root: '\\sqrt[#?]{#?}', nthroot: '\\sqrt[#?]{#?}' };
    mf.menuItems = [];
    follow();
  }, { once: true });
  const saved = mfStore()[mfKey(field)];
  const start = field.value || '';
  if (saved && mfToMeadow(saved.ascii) === start) mf.textContent = saved.latex; // LaTeX: read when it mounts
  else if (start) mf.addEventListener('mount', () => { try { mf.setValue(start, { format: 'ascii-math', silenceNotifications: true }); } catch {} }, { once: true });
  const sync = () => {
    const ascii = mf.getValue('ascii-math');
    field.value = mfToMeadow(ascii);
    const st = mfStore(); st[mfKey(field)] = { latex: mf.value, ascii }; localStorage.setItem(MF_KEY, JSON.stringify(st));
    field.dispatchEvent(new Event('input', { bubbles: true }));
  };
  mf.addEventListener('input', sync);
  // Clicking a root's index (the small 3 in ∛) selects the whole index, so typing a new number replaces it.
  // Clicking the √ of a square root gives it an index (2, selected): type 3 and it becomes a cube root.
  let pressedSign = null;
  mf.addEventListener('pointerdown', e => {
    pressedSign = null;
    for (const el of mf.shadowRoot.querySelectorAll('.ML__sqrt-sign')) {
      const b = el.getBoundingClientRect();
      if (e.clientX >= b.left - 2 && e.clientX <= b.right + 2 && e.clientY >= b.top - 2 && e.clientY <= b.bottom + 2) { pressedSign = el; break; }
    }
  }, true);
  mf.addEventListener('pointerup', () => {
    if (mf.readOnly || !pressedSign) return;
    const sign = pressedSign; pressedSign = null;
    const signs = [...mf.shadowRoot.querySelectorAll('.ML__sqrt-sign')];
    const n = signs.indexOf(sign);
    const re = /\\sqrt(\[[^\]]*\])?/g;
    let m, k = 0, hit = null;
    while ((m = re.exec(mf.value))) { if (k++ === n) { hit = m; break; } }
    if (!hit || hit[1]) return; // already has an index: the index click below handles it
    mf.value = mf.value.slice(0, hit.index) + '\\sqrt[2]' + mf.value.slice(hit.index + 5);
    sync();
    setTimeout(() => {
      const idx = [...mf.shadowRoot.querySelectorAll('.ML__sqrt-index')].filter(el => el.textContent === '2');
      for (const el of idx) {
        const r = el.getBoundingClientRect();
        const off = mf.getOffsetFromPoint(r.left + r.width / 2, r.top + r.height / 2);
        if (off < 0) continue;
        mf.position = off; mf.executeCommand('selectGroup');
        const [a, b] = mf.selection.ranges[0];
        if (mf.getValue(a, b, 'latex') === '2') { mf.focus(); return; }
      }
    }, 30);
  });
  mf.addEventListener('pointerup', () => setTimeout(() => {
    try {
      const before = mf.selection;
      if (before.ranges.length !== 1 || before.ranges[0][0] !== before.ranges[0][1]) return;
      mf.executeCommand('selectGroup');
      const [a, b] = mf.selection.ranges[0];
      const txt = mf.getValue(a, b, 'latex');
      if (!(/^[0-9a-z]{1,4}$/i.test(txt) && mf.value.includes(`\\sqrt[${txt}]`))) mf.selection = before;
    } catch {}
  }, 0));
  mf.addEventListener('keydown', e => { if (e.key === 'Enter' && !e.ctrlKey && !e.shiftKey) { e.preventDefault(); onEnter && onEnter(); } }, true);
  // follow the hidden box when it's locked (time's up, finished test)
  const follow = () => { mf.readOnly = field.disabled || field.readOnly; };
  new MutationObserver(follow).observe(field, { attributes: true, attributeFilter: ['disabled', 'readonly'] });
  field.classList.add('mf-hidden');
  field.after(mf);
  field._mathfield = mf;
  return mf;
}
