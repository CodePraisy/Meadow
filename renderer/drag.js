// Click-and-drag questions: put items in order, sort them into groups, or match pairs.
// Drag an item with the mouse, or click it and then click where it goes. On the keyboard: Enter picks an
// item up, Enter on a box puts it there, arrow keys reorder a list, Delete sends an item back.
'use strict';

const DRAG_HELP = {
  list: 'Drag the items into the right order (top to bottom), or use the arrows.',
  parsons: 'Drag the blocks you need into your answer, in order. Not every block is used.',
  buckets: 'Drag each item into the group it belongs to. Items that fit nowhere stay in the pool.',
  match: 'Drag each item from the pool onto the one it matches.'
};

const DRAG_PC = {
  net: ['Partial credit', 'Each item in its right place earns a share; each item in a wrong place takes one away (never below 0).'],
  each: ['Partial credit (every item counts)', 'Every item is scored on its own, including the ones that should stay out.'],
  none: ['All or nothing', 'Full credit only if everything is in the right place.']
};

function buildDrag(q, draft) {
  const d = q.drag;
  const ordered = d.mode === 'order';
  const known = new Set(d.items.map(i => i.id));
  const byId = Object.fromEntries(d.items.map(i => [i.id, i]));
  const zone = Object.fromEntries(d.zones.map(z => [z.id, z]));

  // containers: pool + answer (ordering) or pool + one per zone
  let cont;
  const init = from => {
    cont = { pool: [] };
    if (ordered) {
      const saved = (from?.order || []).filter(id => known.has(id));
      cont.answer = saved.length || from?.order ? saved : d.layout === 'list' ? d.items.map(i => i.id) : [];
    } else {
      for (const z of d.zones) cont[z.id] = [];
      for (const [id, zid] of Object.entries(from?.placed || {})) if (known.has(id) && cont[zid]) cont[zid].push(id);
    }
    const used = new Set(Object.values(cont).flat());
    cont.pool = d.items.map(i => i.id).filter(id => !used.has(id));
  };
  init(draft);

  const getAnswer = () => {
    if (ordered) return { order: cont.answer.slice() };
    const placed = {};
    for (const z of d.zones) for (const id of cont[z.id]) placed[id] = z.id;
    return { placed };
  };
  const where = id => Object.keys(cont).find(c => cont[c].includes(id));
  const isList = c => ordered && c === 'answer';

  // Move an item into container c at index (default: the end). A full box sends its last item back to the pool.
  const move = (id, c, index) => {
    const from = where(id);
    if (!from || !cont[c]) return;
    const fromIdx = cont[from].indexOf(id);
    cont[from].splice(fromIdx, 1);
    if (index === undefined || index > cont[c].length) index = cont[c].length;
    const cap = !ordered && c !== 'pool' ? zone[c]?.capacity : null;
    if (cap && cont[c].length >= cap) {
      const bumped = cont[c].splice(cont[c].length - 1, 1)[0];
      if (from !== 'pool' && from !== c && !(zone[from]?.capacity && cont[from].length >= zone[from].capacity)) cont[from].push(bumped); // swap
      else cont.pool.push(bumped);
      index = Math.min(index, cont[c].length);
    }
    cont[c].splice(index, 0, id);
    changed(id);
  };

  let picked = null; // click-to-move: the item waiting for a destination
  const area = h('div', { class: `answer-area drag-area drag-${d.layout}` });
  area._getAnswer = getAnswer;
  const resetBtn = h('button', { type: 'button', class: 'btn btn-link btn-sm', title: 'Put every item back where it started' }, '↺ Reset');
  resetBtn.addEventListener('click', () => { init(null); picked = null; changed(); });

  const boxes = {}; // container id -> element items are rendered into
  const mkDrop = (c, cls, empty) => {
    const el = h('div', { class: `drop ${cls}`, 'data-c': c, tabindex: '-1', 'data-empty': empty || '' });
    el.addEventListener('click', e => {
      if (e.target.closest('.dchip') || !picked) return;
      move(picked, c);
    });
    el.addEventListener('keydown', e => {
      if ((e.key === 'Enter' || e.key === ' ') && picked && e.target === el) { e.preventDefault(); move(picked, c); }
    });
    boxes[c] = el;
    return el;
  };

  const poolTitle = d.poolLabel || (d.layout === 'parsons' ? 'Blocks' : 'Items');
  const pool = mkDrop('pool', 'drag-pool', d.layout === 'list' ? '' : 'Everything is placed');
  const pc = DRAG_PC[d.partialCredit || 'net'];
  const head = h('div', { class: 'drag-head muted small' },
    h('span', { class: 'grow' }, DRAG_HELP[d.layout] || DRAG_HELP.buckets, ' ', h('span', { class: 'pc-rule', title: pc[1] }, pc[0])),
    resetBtn);

  if (d.layout === 'list') {
    area.append(head, mkDrop('answer', 'drag-list', 'Drag items here'));
  } else if (d.layout === 'parsons') {
    area.append(head, h('div', { class: 'drag-cols' },
      h('div', { class: 'drag-col' }, h('div', { class: 'drag-col-title' }, poolTitle), pool),
      h('div', { class: 'drag-col' }, h('div', { class: 'drag-col-title' }, 'Your answer'), mkDrop('answer', 'drag-list', 'Drag blocks here, in order'))));
  } else if (d.layout === 'match') {
    area.append(head, h('div', { class: 'drag-match' },
      d.zones.map(z => h('div', { class: 'match-row' },
        h('div', { class: 'match-label' }, md(z.label, q.baseUrl)),
        h('span', { class: 'match-arrow', 'aria-hidden': 'true' }, '→'),
        mkDrop(z.id, 'match-slot', 'Drop here')))),
    h('div', { class: 'drag-col-title' }, poolTitle), pool);
  } else {
    area.append(head, h('div', { class: 'drag-col-title' }, poolTitle), pool,
      h('div', { class: 'drag-zones' }, d.zones.map(z => h('div', { class: 'drag-zone' },
        h('div', { class: 'zone-label' }, md(z.label, q.baseUrl), z.capacity ? h('span', { class: 'muted small' }, ` (up to ${z.capacity})`) : null),
        mkDrop(z.id, 'zone-drop', 'Drop items here')))));
  }

  // ---------------------------------------------------------------- items
  const chip = (id, c, k) => {
    const it = byId[id];
    const list = isList(c);
    const el = h('div', { class: 'dchip' + (picked === id ? ' picked' : ''), 'data-id': id, tabindex: '0', role: 'button',
      'aria-label': `${it.text}${list ? `, position ${k + 1}` : ''}` },
    list ? h('span', { class: 'dnum' }, `${k + 1}`) : h('span', { class: 'dgrip', 'aria-hidden': 'true' }),
    h('div', { class: 'dtext' }, md(it.text, q.baseUrl)));
    if (list) {
      const arrow = (dir, name, tip) => {
        const b = h('button', { type: 'button', class: 'dmove', title: tip, tabindex: '-1', disabled: dir < 0 ? k === 0 : k === cont[c].length - 1 }, icon(name));
        b.addEventListener('pointerdown', e => e.stopPropagation());
        b.addEventListener('click', e => { e.stopPropagation(); move(id, c, k + dir); });
        return b;
      };
      el.append(h('span', { class: 'dmoves' }, arrow(-1, 'chevLeft', 'Move up'), arrow(1, 'chevRight', 'Move down')));
    }
    if (c !== 'pool' && d.layout !== 'list') {
      const back = h('button', { type: 'button', class: 'dback', title: 'Send back to the pool', tabindex: '-1' }, icon('close'));
      back.addEventListener('pointerdown', e => e.stopPropagation());
      back.addEventListener('click', e => { e.stopPropagation(); move(id, 'pool'); });
      el.append(back);
    }
    el.addEventListener('pointerdown', e => startPress(e, id, el));
    el.addEventListener('keydown', e => {
      const at = where(id);
      if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); pick(picked === id ? null : id); }
      else if (e.key === 'Escape' && picked) { e.preventDefault(); pick(null); }
      else if ((e.key === 'ArrowUp' || e.key === 'ArrowDown') && isList(at)) {
        e.preventDefault();
        const i = cont[at].indexOf(id) + (e.key === 'ArrowUp' ? -1 : 1);
        if (i >= 0 && i < cont[at].length) move(id, at, i);
      } else if ((e.key === 'Delete' || e.key === 'Backspace') && at !== 'pool' && d.layout !== 'list') { e.preventDefault(); move(id, 'pool'); }
    });
    return el;
  };

  const pick = id => {
    picked = id;
    area.classList.toggle('has-pick', !!picked);
    area.querySelectorAll('.dchip').forEach(el => el.classList.toggle('picked', el.dataset.id === picked));
  };

  const render = focusId => {
    for (const [c, el] of Object.entries(boxes)) {
      el.replaceChildren(...cont[c].map((id, k) => chip(id, c, k)));
      el.classList.toggle('is-empty', !cont[c].length);
      const cap = zone[c]?.capacity;
      el.classList.toggle('is-full', !!cap && cont[c].length >= cap);
    }
    pool.hidden = d.layout === 'list';
    area.classList.toggle('has-pick', !!picked);
    if (focusId) area.querySelector(`.dchip[data-id="${focusId}"]`)?.focus({ preventScroll: true });
  };
  function changed(focusId) {
    const keep = focusId && area.contains(document.activeElement);
    picked = null;
    render(keep ? focusId : null);
    saveDraftSoon();
  }

  // ---------------------------------------------------------------- pointer dragging
  let press = null;
  function startPress(e, id, el) {
    if (e.button !== 0) return;
    e.preventDefault();
    el.focus({ preventScroll: true });
    press = { id, el, x: e.clientX, y: e.clientY, dragging: false, ghost: null, line: null, target: null, index: undefined };
    window.addEventListener('pointermove', onMove);
    window.addEventListener('pointerup', onUp);
    window.addEventListener('pointercancel', cancel);
    window.addEventListener('keydown', onEsc, true);
  }

  function beginDrag() {
    const r = press.el.getBoundingClientRect();
    const g = press.el.cloneNode(true);
    g.classList.add('drag-ghost');
    g.classList.remove('picked');
    g.style.width = `${r.width}px`;
    press.dx = press.x - r.left;
    press.dy = press.y - r.top;
    document.body.append(g);
    press.ghost = g;
    press.el.classList.add('is-dragging');
    area.classList.add('is-dragging');
    document.body.classList.add('drag-active');
    press.dragging = true;
    pick(null);
  }

  function onMove(e) {
    if (!press) return;
    if (!press.dragging) {
      if (Math.hypot(e.clientX - press.x, e.clientY - press.y) < 5) return;
      beginDrag();
    }
    press.ghost.style.transform = `translate(${e.clientX - press.dx}px, ${e.clientY - press.dy}px)`;
    // keep scrolling while dragging near the top/bottom of the page
    const sc = document.getElementById('view');
    if (sc) {
      const vr = sc.getBoundingClientRect();
      if (e.clientY < vr.top + 48) sc.scrollTop -= 14;
      else if (e.clientY > vr.bottom - 48) sc.scrollTop += 14;
    }
    const under = document.elementFromPoint(e.clientX, e.clientY);
    const target = under && under.closest('.drop');
    const t = target && area.contains(target) ? target : null;
    if (press.target !== t) {
      press.target?.classList.remove('drop-over');
      t?.classList.add('drop-over');
      press.target = t;
    }
    press.line?.remove();
    press.line = null;
    press.index = undefined;
    if (t && isList(t.dataset.c)) {
      const others = [...t.querySelectorAll('.dchip')].filter(el => el !== press.el);
      let i = others.findIndex(el => { const r = el.getBoundingClientRect(); return e.clientY < r.top + r.height / 2; });
      if (i < 0) i = others.length;
      press.line = h('div', { class: 'drop-line' });
      if (others[i]) t.insertBefore(press.line, others[i]); else t.append(press.line);
      press.index = i; // index among the other items, i.e. after the dragged one is taken out
    }
  }

  function onUp() {
    if (!press) return;
    const p = press;
    cleanup();
    if (!p.dragging) {
      // with another item picked, clicking a placed item puts the picked one there (before it in a list, swapping in a full box)
      const c = where(p.id);
      if (picked && picked !== p.id && c !== 'pool' && (where(picked) !== c || isList(c))) {
        let idx = cont[c].indexOf(p.id);
        if (where(picked) === c && cont[c].indexOf(picked) < idx) idx -= 1;
        return move(picked, c, idx);
      }
      pick(picked === p.id ? null : p.id);
      return;
    }
    if (!p.target) return;
    const c = p.target.dataset.c;
    const from = where(p.id);
    let index = p.index;
    if (index !== undefined && from === c) {
      // p.index counts positions without the dragged item; move() expects positions with it removed too
      const cur = cont[c].indexOf(p.id);
      if (index === cur) return changed(p.id); // dropped where it was
    }
    move(p.id, c, index);
  }

  function onEsc(e) { if (e.key === 'Escape' && press) { e.preventDefault(); e.stopPropagation(); cancel(); } }
  function cancel() { cleanup(); render(); }
  function cleanup() {
    window.removeEventListener('pointermove', onMove);
    window.removeEventListener('pointerup', onUp);
    window.removeEventListener('pointercancel', cancel);
    window.removeEventListener('keydown', onEsc, true);
    if (press) {
      press.ghost?.remove();
      press.line?.remove();
      press.target?.classList.remove('drop-over');
      press.el.classList.remove('is-dragging');
    }
    area.classList.remove('is-dragging');
    document.body.classList.remove('drag-active');
    press = null;
  }

  render();
  return area;
}

// Read-only picture of an arrangement (submitted answer or the correct answer).
// arrangement: { order: [ids] } or { zones: { zoneId: [ids] } }; marks: { itemId: true/false }
function dragSummary(q, arrangement, marks, texts) {
  const d = q.drag;
  const text = id => texts?.[id] ?? d.items.find(i => i.id === id)?.text ?? id;
  const item = (id, k) => {
    const m = marks && id in marks ? marks[id] : undefined;
    return h('div', { class: 'dchip static' + (m === true ? ' is-correct' : m === false ? ' is-wrong' : '') },
      k !== undefined ? h('span', { class: 'dnum' }, `${k + 1}`) : null,
      h('div', { class: 'dtext' }, md(text(id), q.baseUrl)),
      m === undefined ? null : h('span', { class: 'mark ' + (m ? 'ok' : 'bad') }, m ? '✓' : '✗'));
  };
  if (d.mode === 'order') {
    const ids = arrangement?.order || [];
    if (!ids.length) return h('div', { class: 'muted' }, '(nothing placed)');
    return h('div', { class: 'drag-summary drag-list' }, ids.map(item));
  }
  const zones = arrangement?.zones || {};
  if (!Object.values(zones).some(z => z.length)) return h('div', { class: 'muted' }, '(nothing placed)');
  return h('div', { class: 'drag-summary' + (d.layout === 'match' ? ' drag-match' : ' drag-zones') }, d.zones.map(z => d.layout === 'match'
    ? h('div', { class: 'match-row' }, h('div', { class: 'match-label' }, md(z.label, q.baseUrl)), h('span', { class: 'match-arrow' }, '→'),
      h('div', { class: 'match-slot drop' + ((zones[z.id] || []).length ? '' : ' is-empty') }, (zones[z.id] || []).map(id => item(id))))
    : h('div', { class: 'drag-zone' }, h('div', { class: 'zone-label' }, md(z.label, q.baseUrl)),
      h('div', { class: 'zone-drop drop' + ((zones[z.id] || []).length ? '' : ' is-empty') }, (zones[z.id] || []).map(id => item(id))))));
}

// A submitted answer's { placed: { item: zone } } as { zones: { zone: [items] } }
function dragZonesOf(q, answer) {
  const zones = Object.fromEntries(q.drag.zones.map(z => [z.id, []]));
  for (const [id, z] of Object.entries(answer?.placed || {})) if (zones[z]) zones[z].push(id);
  return { zones };
}
