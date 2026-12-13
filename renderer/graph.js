'use strict';
// Interactive graphs in questions, notes and answers. Write a ```graph code block with JSON:
//   { "functions": ["x^2", "sin(x)"] }                                   2D: y = f(x)
//   { "surfaces": [{ "z": "x^2 - y^2" }] }                               3D surface z = f(x, y)
//   { "curves": [{ "x": "cos(t)", "y": "sin(t)", "z": "t/4", "t": [0, 12.6] }] }   parametric (2D or 3D)
//   { "points": [{ "x": 1, "y": 2, "label": "A" }] }
// 3D: drag to turn it, scroll or + / − to zoom. 2D stays on the window you chose ("x", "y") unless
// "interactive": true lets students move and zoom. "showEquations": false hides the formulas (for "match the
// graph" questions). Hover shows a point's coordinates; click saves it. Saved points can be named, recoloured
// and removed, and are kept for next time. Plotly is free (MIT) and works offline; it loads only when needed.

const GRAPH_COLORS = ['#5b7cfa', '#f97316', '#10b981', '#e11d48', '#a855f7', '#0ea5e9', '#eab308', '#64748b'];
let plotlyLoading = null;
function loadPlotly() {
  if (window.Plotly) return Promise.resolve(window.Plotly);
  if (!plotlyLoading) plotlyLoading = new Promise((resolve, reject) => {
    const s = document.createElement('script');
    s.src = '../node_modules/plotly.js-dist-min/plotly.min.js';
    s.onload = () => resolve(window.Plotly);
    s.onerror = () => { plotlyLoading = null; reject(new Error('The graph library could not be loaded.')); };
    document.head.append(s);
  });
  return plotlyLoading;
}

function graphFn(src, vars) {
  const node = MeadowMath.parse(String(src), { vars });
  return env => { try { const v = MeadowMath.evaluate(node, env); return Number.isFinite(v) ? v : null; } catch { return null; } };
}
const gRange = (a, b, n) => Array.from({ length: n }, (_, i) => a + (b - a) * i / (n - 1));
const asRange = (v, d) => Array.isArray(v) && v.length === 2 ? v.map(Number) : d;
const exprOf = f => typeof f === 'string' ? { expr: f } : { ...f, expr: f.expr ?? f.y ?? f.f ?? f.fn };
const gRound = v => { const r = Math.round(v * 1000) / 1000; return Object.is(r, -0) ? 0 : r; };
// Exact values read nicely: 0.5 -> 1/2, 1.0472 -> π/3 (only when the value really is that fraction)
const NICE_DENOMS = [1, 2, 4, 3, 8, 5, 6];
function niceNum(v) {
  if (typeof v !== 'number' || !Number.isFinite(v)) return String(v);
  const frac = (u, unit) => {
    for (const d of NICE_DENOMS) {
      const n = Math.round(u * d);
      if (Math.abs(u * d - n) < 1e-9 && Math.abs(n) <= 64 * d) {
        if (n === 0) return '0';
        const sign = n < 0 ? '−' : '', a = Math.abs(n);
        if (unit) return d === 1 ? `${sign}${a === 1 ? '' : a}${unit}` : `${sign}${a === 1 ? '' : a}${unit}/${d}`;
        return d === 1 ? `${sign}${a}` : `${sign}${a}/${d}`;
      }
    }
    return null;
  };
  return frac(v) || (Math.abs(v) > 1e-9 ? frac(v / Math.PI, 'π') : null) || String(gRound(v)).replace('-', '−');
}
const gCoords = (p, is3d) => `(${(is3d ? [p.x, p.y, p.z] : [p.x, p.y]).map(niceNum).join(', ')})`;
// Gentle pull towards a nice x (whole numbers, halves, quarters, other common fractions, multiples of π/6 and π/4)
// when the pointer is within about 0.02 of one; anywhere else the point moves freely.
function niceX(x, span) {
  const k = Math.max(1, span / 10); // wider graphs pull a little further
  const tiers = [
    { unit: 1, denoms: [1, 2, 4], tol: 0.02 },          // whole numbers, halves, quarters
    { unit: 1, denoms: [3, 8, 6, 5], tol: 0.006 },      // other common fractions: a lighter pull
    { unit: Math.PI, denoms: [1, 2, 3, 4, 6], tol: 0.006 } // π, π/2, π/3, π/4, π/6 and their multiples
  ];
  for (const t of tiers) for (const d of t.denoms) {
    const step = t.unit / d, c = Math.round(x / step) * step;
    if (Math.abs(c - x) <= t.tol * k) return c;
  }
  return null;
}
// "x^2 - y^2" -> "x² − y²" for labels
const prettyExpr = s => String(s).replace(/\^2(?![\d.])/g, '²').replace(/\^3(?![\d.])/g, '³').replace(/\*/g, '·').replace(/-/g, '−').replace(/\bpi\b/g, 'π').replace(/sqrt/g, '√');
const gEsc = s => String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

function graphTheme() {
  const cs = getComputedStyle(document.documentElement);
  const v = (n, d) => (cs.getPropertyValue(n) || '').trim() || d;
  const dark = document.documentElement.dataset.theme === 'dark';
  return { dark, text: v('--text', dark ? '#e5e9f0' : '#0f172a'), muted: v('--muted', dark ? '#94a3b8' : '#64748b'), card: v('--card', dark ? '#111827' : '#ffffff'),
    grid: dark ? 'rgba(148,163,184,.14)' : 'rgba(15,23,42,.08)', axis: dark ? 'rgba(203,213,225,.55)' : 'rgba(15,23,42,.45)',
    // 3D is drawn with WebGL, which ignores see-through colours: solid ones only there
    grid3: dark ? '#243045' : '#e2e8f0', axis3: dark ? '#94a3b8' : '#64748b' };
}

// spec -> { data, is3d, ranges }
function buildGraph(spec) {
  const is3d = !!(spec['3d'] || spec.threeD || spec.surfaces || (spec.curves || []).some(c => c.z !== undefined) || (spec.points || []).some(p => p.z !== undefined));
  const showEq = (spec.showEquations ?? spec.showFunctions ?? spec.equations) !== false;
  const xr = asRange(spec.x || spec.xRange, [-5, 5]), yr = asRange(spec.y || spec.yRange, is3d ? [-5, 5] : null);
  const data = [];
  let ci = 0, n = 0;
  const color = o => o.color || GRAPH_COLORS[ci++ % GRAPH_COLORS.length];
  const nameOf = (o, eq) => o.label || o.name || (showEq ? eq : `Curve ${++n}`);
  const fns = [], fnOf = new Map();
  for (const raw of spec.functions || []) {
    const f = exprOf(raw); const fn = graphFn(f.expr, ['x']);
    fns.push({ fn, dom: asRange(f.domain, xr) });
    const xs = gRange(...asRange(f.domain, xr), 800);
    data.push({ type: 'scatter', mode: 'lines', x: xs, y: xs.map(x => fn({ x })), name: nameOf(f, `y = ${prettyExpr(f.expr)}`), line: { color: color(f), width: 3 }, hoverinfo: 'none', meta: 'fn' });
    fnOf.set(data.length - 1, fns[fns.length - 1]);
  }
  for (const s of spec.surfaces || []) {
    const fn = graphFn(s.z ?? s.expr, ['x', 'y']);
    const xs = gRange(...asRange(s.x, xr), 46), ys = gRange(...asRange(s.y, yr || [-5, 5]), 46); // smooth enough, and light to turn
    const c = color(s);
    data.push({ type: 'surface', x: xs, y: ys, z: ys.map(y => xs.map(x => fn({ x, y }))), name: nameOf(s, `z = ${prettyExpr(s.z ?? s.expr)}`),
      opacity: s.opacity ?? 0.82, showscale: false, hoverinfo: 'none',
      colorscale: [[0, s.color2 || '#312e81'], [0.5, c], [1, s.color3 || '#c7d2fe']],
      lighting: { ambient: 0.65, diffuse: 0.6, specular: 0.15, roughness: 0.7, fresnel: 0.2 }, lightposition: { x: 1000, y: 1000, z: 3000 },
      contours: { x: { show: false }, y: { show: false }, z: { show: !!s.contours, color: 'rgba(255,255,255,.35)', width: 1 } } });
  }
  for (const c of spec.curves || []) {
    const fx = graphFn(c.x, ['t']), fy = graphFn(c.y, ['t']), fz = c.z !== undefined ? graphFn(c.z, ['t']) : null;
    const ts = gRange(...asRange(c.t, [0, 2 * Math.PI]), 600);
    const col = color(c);
    const name = nameOf(c, fz ? `⟨${prettyExpr(c.x)}, ${prettyExpr(c.y)}, ${prettyExpr(c.z)}⟩` : `⟨${prettyExpr(c.x)}, ${prettyExpr(c.y)}⟩`);
    if (is3d) data.push({ type: 'scatter3d', mode: 'lines', x: ts.map(t => fx({ t })), y: ts.map(t => fy({ t })), z: ts.map(t => fz ? fz({ t }) : 0), name, line: { color: col, width: 8 }, customdata: ts, hoverinfo: 'none' });
    else data.push({ type: 'scatter', mode: 'lines', x: ts.map(t => fx({ t })), y: ts.map(t => fy({ t })), name, line: { color: col, width: 3 }, customdata: ts, hoverinfo: 'none' });
  }
  if ((spec.points || []).length) {
    const pts = spec.points;
    const num = v => typeof v === 'string' ? graphFn(v, [])({}) : Number(v);
    const base = { mode: 'markers+text', name: spec.pointsLabel || 'Points', text: pts.map(p => p.label || ''), textposition: 'top right', hoverinfo: 'none',
      textfont: { size: 13 }, marker: { size: is3d ? 6 : 11, color: pts.map(p => p.color || '#e11d48'), line: { width: 2, color: '#ffffff' } } };
    if (is3d) data.push({ ...base, type: 'scatter3d', x: pts.map(p => num(p.x)), y: pts.map(p => num(p.y)), z: pts.map(p => num(p.z ?? 0)) });
    else data.push({ ...base, type: 'scatter', x: pts.map(p => num(p.x)), y: pts.map(p => num(p.y)) });
  }
  const g = { data, is3d, xr, yr, zr: asRange(spec.z || spec.zRange, null), interactive: is3d || !!(spec.interactive || spec.pan || spec.zoom), axisFrom: data.length,
    savePoints: (spec.savePoints ?? spec.pins ?? spec.clickToSave) !== false, fnOf };
  if (!is3d) g.snaps = findSnaps(fns, xr, spec.points || []);
  if (is3d && spec.axes !== false) addAxes3d(g);
  return g;
}

// Special 2D points the hover snaps to: where two graphs cross, where a graph crosses an axis, marked points.
function findSnaps(fns, xr, points) {
  const out = [];
  const N = 1600, a = xr[0], b = xr[1];
  const bisect = (h, lo, hi) => { let flo = h(lo); for (let i = 0; i < 50; i++) { const m = (lo + hi) / 2, fm = h(m); if (fm === null) return null; if ((fm <= 0) === (flo <= 0)) { lo = m; flo = fm; } else hi = m; } return (lo + hi) / 2; };
  const scan = (h, label, yOf) => {
    let px = a, ph = h(a);
    for (let i = 1; i <= N; i++) {
      const x = a + (b - a) * i / N, hx = h(x);
      if (ph !== null && hx !== null) {
        if (ph === 0) out.push({ x: px, y: yOf(px), label });
        else if ((ph < 0) !== (hx < 0) && Math.abs(ph - hx) < 1e3) { const r = bisect(h, px, x); if (r !== null) out.push({ x: r, y: yOf(r), label }); }
      }
      px = x; ph = hx;
    }
  };
  const inDom = (f, x) => x >= f.dom[0] - 1e-9 && x <= f.dom[1] + 1e-9;
  const val = (f, x) => inDom(f, x) ? f.fn({ x }) : null;
  fns.forEach((f, i) => {
    scan(x => val(f, x), 'x-intercept', () => 0);
    if (inDom(f, 0) && 0 >= a && 0 <= b) { const y0 = f.fn({ x: 0 }); if (y0 !== null) out.push({ x: 0, y: y0, label: 'y-intercept' }); }
    for (let j = i + 1; j < fns.length; j++) { const g2 = fns[j]; scan(x => { const u = val(f, x), v = val(g2, x); return u === null || v === null ? null : u - v; }, 'Intersection', x => f.fn({ x })); }
  });
  for (const p of points) if (typeof p.x === 'number' && typeof p.y === 'number') out.push({ x: p.x, y: p.y, label: p.label || 'Point' });
  // where an intersection is also an intercept, call it an intersection; drop near-duplicates
  const uniq = [];
  for (const s of out.sort((p, q) => (p.label === 'Intersection' ? 0 : 1) - (q.label === 'Intersection' ? 0 : 1))) {
    s.x = Math.abs(s.x) < 1e-9 ? 0 : s.x; s.y = Math.abs(s.y) < 1e-9 ? 0 : s.y;
    if (!uniq.some(u => Math.abs(u.x - s.x) < 1e-6 && Math.abs(u.y - s.y) < 1e-6)) uniq.push(s);
  }
  return uniq;
}

// x, y and z axes drawn through the origin in 3D, with their letters at the ends
function addAxes3d(g) {
  const ext = [[0, 0], [0, 0], [0, 0]];
  const grow = (k, v) => { if (typeof v === 'number' && Number.isFinite(v)) { ext[k][0] = Math.min(ext[k][0], v); ext[k][1] = Math.max(ext[k][1], v); } };
  for (const tr of g.data) {
    const flat = a => (a || []).flat ? (a || []).flat() : a || [];
    flat(tr.x).forEach(v => grow(0, v)); flat(tr.y).forEach(v => grow(1, v)); flat(tr.z).forEach(v => grow(2, v));
  }
  if (g.xr) { grow(0, g.xr[0]); grow(0, g.xr[1]); }
  if (g.zr) { grow(2, g.zr[0]); grow(2, g.zr[1]); }
  const pad = ([a, b]) => { const d = (b - a) || 2; return [a - d * 0.08, b + d * 0.12]; };
  const [X, Y, Z] = ext.map(pad);
  const ax = (x, y, z, label) => ({ type: 'scatter3d', mode: 'lines+text', x, y, z, text: ['', label], textposition: 'middle right', textfont: { size: 15 },
    line: { width: 4, color: '#888' }, hoverinfo: 'skip', showlegend: false, name: `${label}-axis`, meta: 'axis' });
  g.data.push(ax([X[0], X[1]], [0, 0], [0, 0], 'x'), ax([0, 0], [Y[0], Y[1]], [0, 0], 'y'), ax([0, 0], [0, 0], [Z[0], Z[1]], 'z'));
}
function axisStyle(plot) {
  const t = graphTheme();
  const idx = plot.data.map((tr, i) => tr.meta === 'axis' ? i : -1).filter(i => i >= 0);
  if (idx.length) Plotly.restyle(plot, { 'line.color': t.axis3, 'textfont.color': t.text }, idx);
}

const CAM_HOME = { eye: { x: 1.35, y: 1.35, z: 0.95 }, center: { x: 0, y: 0, z: -0.05 } };

function graphLayout(spec, g) {
  const t = graphTheme();
  const ax = (title, r, fixed) => ({ title: { text: title, font: { color: t.muted, size: 13 }, standoff: 6 }, range: r || undefined, color: t.text, gridcolor: t.grid,
    zerolinecolor: t.axis, zerolinewidth: 1.5, showline: true, linecolor: t.axis, linewidth: 1.5, ticks: 'outside', ticklen: 4, tickwidth: 1, tickcolor: t.axis,
    tickfont: { color: t.muted, size: 11 }, fixedrange: fixed, automargin: true, showspikes: false });
  const base = { paper_bgcolor: 'rgba(0,0,0,0)', plot_bgcolor: 'rgba(0,0,0,0)', font: { family: getComputedStyle(document.body).fontFamily, color: t.text, size: 12 },
    showlegend: false, hovermode: 'closest', hoverdistance: 30, dragmode: g.is3d ? 'turntable' : (g.interactive ? 'pan' : false), uirevision: 'keep' };
  if (g.is3d) {
    const ax3 = (title, r) => ({ title: { text: title, font: { color: t.muted, size: 13 } }, range: r || undefined, color: t.muted, tickfont: { color: t.muted, size: 10 },
      gridcolor: t.grid3, zeroline: false, showline: false, showbackground: false, showspikes: false, nticks: 6 });
    base.margin = { l: 0, r: 0, t: 0, b: 0 };
    base.scene = { xaxis: ax3(spec.xLabel || 'x', spec.x ? g.xr : null), yaxis: ax3(spec.yLabel || 'y', spec.y ? g.yr : null), zaxis: ax3(spec.zLabel || 'z', g.zr), aspectmode: spec.equalAxes ? 'data' : (spec.aspect || 'cube'),
      camera: JSON.parse(JSON.stringify(CAM_HOME)), dragmode: 'turntable' };
  } else {
    const yl = String(spec.yLabel ?? 'y'), shortY = yl.length <= 6; // short y names sit upright above the axis
    base.margin = { l: 8, r: 16, t: shortY ? 36 : 10, b: 8 };
    base.xaxis = ax(spec.xLabel ?? 'x', g.xr, !g.interactive); base.yaxis = ax(shortY ? '' : yl, g.yr, !g.interactive);
    if (spec.equalAxes) { base.yaxis.scaleanchor = 'x'; base.yaxis.scaleratio = 1; }
  }
  return base;
}

// saved points as Plotly annotations (they follow the graph when it moves or turns)
function pinAnnotations(pins, is3d) {
  const t = graphTheme();
  return pins.map(q => ({ x: q.x, y: q.y, z: q.z, text: `<b>${gEsc(q.name || '')}</b>  ${gCoords(q, is3d)}`, showarrow: true, arrowhead: 0, arrowwidth: 2, arrowcolor: q.color,
    ax: 0, ay: -30, bgcolor: t.card, bordercolor: q.color, borderwidth: 1.5, borderpad: 5, opacity: 1, font: { color: t.text, size: 12 } }));
}
function pinMarkerTrace(pins, is3d) {
  const base = { mode: 'markers', hoverinfo: 'skip', showlegend: false, meta: 'pins', name: 'Saved Points',
    marker: { size: is3d ? 6 : 10, color: pins.map(p => p.color), line: { width: 2, color: '#ffffff' } } };
  return is3d ? { ...base, type: 'scatter3d', x: pins.map(p => p.x), y: pins.map(p => p.y), z: pins.map(p => p.z) }
    : { ...base, type: 'scatter', x: pins.map(p => p.x), y: pins.map(p => p.y) };
}

function gBtn(iconName, title, onclick) {
  return h('button', { type: 'button', class: 'icon-btn ghost graph-btn', title, 'aria-label': title, onclick }, icon(iconName, 16));
}
function graphKey(text) {
  let hsh = 0; for (let i = 0; i < text.length; i++) hsh = (hsh * 31 + text.charCodeAt(i)) | 0;
  const b = typeof state === 'object' && state ? state : {};
  return `meadow-graph|${b.bank ? b.bank.id : ''}|${b.qid || b.view || ''}|${hsh}`;
}

async function mountGraph(pre) {
  const box = h('div', { class: 'graph-box' });
  const src = pre.textContent;
  let spec;
  try { spec = JSON.parse(src); }
  catch (e) { box.classList.add('graph-error'); box.textContent = `This graph's settings aren't valid JSON: ${e.message}`; pre.replaceWith(box); return; }
  let g;
  try { g = buildGraph(spec); } catch (e) { box.classList.add('graph-error'); box.textContent = `Can't draw this graph: ${e.message}`; pre.replaceWith(box); return; }
  const key = graphKey(src);
  const plot = h('div', { class: 'graph-plot' });
  plot.style.height = `${Math.max(220, Math.min(800, Number(spec.height) || (g.is3d ? 440 : 340)))}px`;
  const tools = h('div', { class: 'graph-tools' });
  const legend = h('div', { class: 'graph-legend' });
  const pinList = h('div', { class: 'graph-pins', hidden: true });
  const tip = h('div', { class: 'graph-tip', hidden: true });
  const cross = { v: h('div', { class: 'gx-v', hidden: true }), h: h('div', { class: 'gx-h', hidden: true }), dot: h('div', { class: 'gx-dot', hidden: true }) };
  const save1 = g.savePoints ? ' · click to save a point' : '';
  const hint = h('div', { class: 'graph-hint' }, g.is3d ? `Drag to turn · scroll or + / − to zoom${save1}`
    : g.interactive ? `Drag to move · scroll or + / − to zoom${save1}` : `Hover to read values${save1}`);
  box.append(h('div', { class: 'graph-head' }, h('div', { class: 'graph-title' }, spec.title || (g.is3d ? '3D Graph' : 'Graph')), tools),
    h('div', { class: 'graph-stage' }, plot, cross.v, cross.h, cross.dot, tip), h('div', { class: 'graph-foot' }, legend, hint), pinList);
  pre.replaceWith(box);
  // wait until it's on the page (md() builds content before it's attached)
  for (let i = 0; i < 200 && !box.isConnected; i++) await new Promise(r => requestAnimationFrame(r));
  if (!box.isConnected) return;
  let Plotly;
  try { Plotly = await loadPlotly(); } catch (e) { box.classList.add('graph-error'); box.textContent = e.message; return; }

  let pins = [];
  try { pins = g.savePoints ? (JSON.parse(localStorage.getItem(key)) || []).filter(p => typeof p.x === 'number') : []; } catch { pins = []; }
  const data = [...g.data, pinMarkerTrace(pins, g.is3d)];
  const pinTrace = data.length - 1;
  const lay = graphLayout(spec, g);
  if (g.is3d) lay.scene.annotations = pinAnnotations(pins, true); else lay.annotations = pinAnnotations(pins, false);
  box._graph = { spec, g, get pins() { return pins; } };
  await Plotly.newPlot(plot, data, lay, { responsive: true, displaylogo: false, displayModeBar: false, scrollZoom: g.interactive, doubleClick: g.interactive ? 'reset' : false, showTips: false });
  if (!g.is3d) {
    const yName = String(spec.yLabel ?? 'y');
    const ylab = yName.length <= 6 && spec.axes !== false ? h('div', { class: 'graph-ylabel' }, yName) : null;
    if (ylab) plot.parentNode.append(ylab);
    const tidyAxes = () => {
      const L = plot._fullLayout; if (!L || !L.xaxis || !L.yaxis) return;
      // short y name: right-aligned with the tick numbers, just above the top one
      if (ylab) { ylab.style.left = `${L._size.l - 8}px`; ylab.style.top = `${L._size.t - 30}px`; }
      // both axes start at 0: one shared 0 at the corner instead of two
      const atZero = r => Math.abs(r[0]) < 1e-9 * Math.max(1, Math.abs(r[1]));
      const shared = atZero(L.xaxis.range) && atZero(L.yaxis.range);
      for (const el of plot.querySelectorAll('.ytick text')) el.style.display = shared && el.textContent.trim() === '0' ? 'none' : '';
      for (const el of plot.querySelectorAll('.xtick text')) {
        const corner = shared && el.textContent.trim() === '0';
        el.style.textAnchor = corner ? 'end' : ''; el.setAttribute('dx', corner ? '-3' : '0');
      }
    };
    tidyAxes(); plot.on('plotly_afterplot', tidyAxes);
  }
  axisStyle(plot);

  // legend: one chip per line or surface, click to hide/show it
  g.data.forEach((tr, i) => {
    if (tr.meta === 'axis') return;
    const col = tr.line?.color || (tr.colorscale ? tr.colorscale[1][1] : null) || (Array.isArray(tr.marker?.color) ? tr.marker.color[0] : tr.marker?.color) || '#888';
    const chip = h('button', { type: 'button', class: 'graph-chip', title: 'Show / hide' }, h('i', { style: { background: col } }), tr.name);
    chip.onclick = () => { const off = chip.classList.toggle('off'); Plotly.restyle(plot, { visible: off ? 'legendonly' : true }, [i]); };
    legend.append(chip);
  });

  // saved points: name, colour, remove; kept for next time
  const save = () => { try { if (pins.length) localStorage.setItem(key, JSON.stringify(pins)); else localStorage.removeItem(key); } catch {} };
  const redraw = () => {
    if (!plot.isConnected || !plot._fullLayout) { save(); return; }
    const ann = pinAnnotations(pins, g.is3d);
    const tr = pinMarkerTrace(pins, g.is3d);
    Plotly.restyle(plot, { x: [tr.x], y: [tr.y], ...(g.is3d ? { z: [tr.z] } : {}), 'marker.color': [tr.marker.color] }, [pinTrace]);
    Plotly.relayout(plot, g.is3d ? { 'scene.annotations': ann } : { annotations: ann });
    save(); renderPins();
  };
  function renderPins() {
    pinList.hidden = !pins.length;
    clearBtn.hidden = !pins.length;
    pinList.replaceChildren(h('span', { class: 'gp-title' }, 'Saved Points'), ...pins.map((p, i) => {
      const sw = h('button', { type: 'button', class: 'gp-swatch', title: 'Change colour', style: { background: p.color } });
      const palette = h('div', { class: 'gp-palette', hidden: true }, ...GRAPH_COLORS.map(c => h('button', {
        type: 'button', class: 'gp-color' + (c === p.color ? ' on' : ''), style: { background: c }, title: c,
        onclick: () => { p.color = c; redraw(); } })));
      sw.onclick = e => { e.stopPropagation(); const open = palette.hidden; pinList.querySelectorAll('.gp-palette').forEach(x => { x.hidden = true; }); palette.hidden = !open; };
      const name = h('input', { type: 'text', class: 'gp-name', value: p.name || '', placeholder: 'Name', 'aria-label': 'Point name', maxlength: 24 });
      name.size = Math.max(3, (p.name || 'Name').length + 1);
      name.addEventListener('input', () => { name.size = Math.max(3, name.value.length + 1); });
      name.addEventListener('change', () => { p.name = name.value.trim(); redraw(); });
      name.addEventListener('keydown', e => { e.stopPropagation(); if (e.key === 'Enter') name.blur(); });
      return h('div', { class: 'gp-item' }, h('span', { class: 'gp-sw-wrap' }, sw, palette), name, h('span', { class: 'gp-xy' }, gCoords(p, g.is3d)),
        h('button', { type: 'button', class: 'gp-del', title: 'Remove this point', onclick: () => { pins.splice(i, 1); redraw(); } }, icon('close', 13)));
    }));
  }
  document.addEventListener('click', e => { if (!e.target.closest('.gp-sw-wrap')) pinList.querySelectorAll('.gp-palette').forEach(x => { x.hidden = true; }); });

  // zoom / reset (3D always; 2D only when it's interactive) and clear saved points
  const clearBtn = gBtn('trash', 'Remove all saved points', () => { pins = []; redraw(); });
  const zoom3d = f => { const e = plot.layout.scene.camera.eye; Plotly.relayout(plot, { 'scene.camera.eye': { x: e.x * f, y: e.y * f, z: e.z * f } }); };
  const zoom2d = f => {
    const xr = plot.layout.xaxis.range, yr = plot.layout.yaxis.range;
    const mid = r => (r[0] + r[1]) / 2, half = r => (r[1] - r[0]) / 2 * f;
    Plotly.relayout(plot, { 'xaxis.range': [mid(xr) - half(xr), mid(xr) + half(xr)], 'yaxis.range': [mid(yr) - half(yr), mid(yr) + half(yr)] });
  };
  if (g.savePoints) tools.append(clearBtn);
  if (g.interactive) {
    tools.append(
      gBtn('zoomIn', 'Zoom in', () => g.is3d ? zoom3d(0.8) : zoom2d(0.8)),
      gBtn('zoomOut', 'Zoom out', () => g.is3d ? zoom3d(1.25) : zoom2d(1.25)),
      gBtn('reload', 'Reset view', () => g.is3d ? Plotly.relayout(plot, { 'scene.camera': JSON.parse(JSON.stringify(CAM_HOME)) })
        : Plotly.relayout(plot, { 'xaxis.range': g.xr, ...(g.yr ? { 'yaxis.range': g.yr } : { 'yaxis.autorange': true }) })));
  }
  renderPins();

  // hover: an app-style tooltip and (in 2D) a light crosshair on the point
  const pointInfo = p => {
    const tr = p.data;
    const col = tr.line?.color || (Array.isArray(tr.marker?.color) ? tr.marker.color[p.pointNumber] : tr.marker?.color) || (tr.colorscale ? tr.colorscale[1][1] : '#888');
    const tval = tr.customdata && typeof p.pointNumber === 'number' ? tr.customdata[p.pointNumber] : null;
    const label = Array.isArray(tr.text) ? tr.text[p.pointNumber] : '';
    return { col, tval, label, name: tr.name };
  };
  let lastSnap = null;
  const hideHover = () => { tip.hidden = true; cross.v.hidden = cross.h.hidden = cross.dot.hidden = true; };
  // hover runs at most once a frame, and not while you're dragging to turn the graph
  let hoverRaf = 0, pendingHover = null;
  plot.on('plotly_hover', ev => {
    if (ev.event && ev.event.buttons) { hideHover(); return; }
    pendingHover = ev;
    if (!hoverRaf) hoverRaf = setTimeout(() => { hoverRaf = 0; if (pendingHover) showHover(pendingHover); }, 0);
  });
  function showHover(ev) {
    const p = ev.points && ev.points[0]; if (!p || !plot.isConnected || p.data.meta === 'axis' || p.data.meta === 'pins') return;
    const info = pointInfo(p);
    // snap lightly to a nearby crossing or intercept (within ~14 px)
    let at = { x: p.x, y: p.y, z: p.z }, snapLabel = null;
    lastSnap = null;
    if (!g.is3d && g.snaps && g.snaps.length && p.xaxis && p.yaxis) {
      const px0 = p.xaxis.l2p(p.x), py0 = p.yaxis.l2p(p.y);
      let best = null, bd = 14;
      for (const s of g.snaps) { const d = Math.hypot(p.xaxis.l2p(s.x) - px0, p.yaxis.l2p(s.y) - py0); if (d < bd) { bd = d; best = s; } }
      if (best) { at = { x: best.x, y: best.y }; snapLabel = best.label; lastSnap = best; }
      // otherwise, a light pull to a nice x on a y = f(x) graph
      const f = !best && g.fnOf.get(p.curveNumber);
      if (f) {
        const nx = niceX(p.x, g.xr[1] - g.xr[0]);
        const ny = nx !== null && nx >= f.dom[0] && nx <= f.dom[1] ? f.fn({ x: nx }) : null;
        if (ny !== null && ny !== undefined) { at = { x: nx, y: ny }; lastSnap = { x: nx, y: ny }; }
      }
    }
    tip.classList.toggle('snapped', !!snapLabel);
    tip.replaceChildren(...[
      h('div', { class: 'gt-name' }, h('i', { style: { background: snapLabel ? 'var(--text)' : info.col } }), snapLabel || info.label || info.name),
      h('div', { class: 'gt-xy' }, gCoords(at, g.is3d)),
      // when x is a fraction like π/3, also give the decimals
      /[/π]/.test(gCoords(at, g.is3d)) ? h('div', { class: 'gt-t' }, `≈ (${(g.is3d ? [at.x, at.y, at.z] : [at.x, at.y]).map(gRound).join(', ')})`) : null,
      typeof info.tval === 'number' && !snapLabel ? h('div', { class: 'gt-t' }, `t = ${gRound(info.tval)}`) : null].filter(Boolean));
    tip.hidden = false;
    const stage = plot.parentElement.getBoundingClientRect();
    let px, py;
    if (!g.is3d && p.xaxis && p.yaxis) {
      px = p.xaxis.l2p(at.x) + p.xaxis._offset; py = p.yaxis.l2p(at.y) + p.yaxis._offset;
      const top = p.yaxis._offset, left = p.xaxis._offset;
      Object.assign(cross.v.style, { left: `${px}px`, top: `${top}px`, height: `${p.yaxis._length}px` });
      Object.assign(cross.h.style, { top: `${py}px`, left: `${left}px`, width: `${p.xaxis._length}px` });
      Object.assign(cross.dot.style, { left: `${px}px`, top: `${py}px`, borderColor: snapLabel ? 'var(--text)' : info.col });
      cross.v.hidden = cross.h.hidden = cross.dot.hidden = false;
    } else {
      const e = ev.event || {};
      px = (e.clientX ?? stage.left + stage.width / 2) - stage.left; py = (e.clientY ?? stage.top + 40) - stage.top;
    }
    let x = px + 16, y = py + 16;
    const tw = tip.offsetWidth, th = tip.offsetHeight;
    if (x + tw > stage.width - 6) x = px - tw - 16;
    if (y + th > stage.height - 6) y = py - th - 16;
    tip.style.left = `${Math.max(6, x)}px`; tip.style.top = `${Math.max(6, y)}px`;
  }
  plot.on('plotly_unhover', () => { pendingHover = null; hideHover(); });
  plot.addEventListener('mouseleave', () => { pendingHover = null; hideHover(); });
  let downAt = null, dragged = false;
  plot.addEventListener('pointerdown', e => { pendingHover = null; hideHover(); downAt = [e.clientX, e.clientY]; dragged = false; });
  plot.addEventListener('pointermove', e => { if (downAt && Math.hypot(e.clientX - downAt[0], e.clientY - downAt[1]) > 5) dragged = true; });
  plot.addEventListener('pointerup', () => { downAt = null; });

  // click: save the point (click a saved point again to remove it)
  if (g.savePoints) plot.on('plotly_click', ev => {
    if (dragged) { dragged = false; return; } // letting go after turning or moving the graph isn't a click
    let p = ev.points && ev.points[0]; if (!p || p.data.meta === 'axis') return;
    // use the hover's snapped point only if it is right where the click is
    if (!g.is3d && lastSnap && p.xaxis && p.yaxis && Math.hypot(p.xaxis.l2p(lastSnap.x) - p.xaxis.l2p(p.x), p.yaxis.l2p(lastSnap.y) - p.yaxis.l2p(p.y)) < 20) p = { x: lastSnap.x, y: lastSnap.y };
    const near = (a, b) => Math.abs(a - b) < 1e-9;
    const at = pins.findIndex(q => near(q.x, p.x) && near(q.y, p.y) && (!g.is3d || near(q.z, p.z)));
    if (at >= 0) pins.splice(at, 1);
    else {
      let k = pins.length + 1; while (pins.some(q => q.name === `P${k}`)) k++;
      pins.push({ x: p.x, y: p.y, ...(g.is3d ? { z: p.z } : {}), name: `P${k}`, color: GRAPH_COLORS[(pins.length + 3) % GRAPH_COLORS.length] });
    }
    setTimeout(redraw, 0); // after Plotly has finished handling the click
  });
  // keep it sized to its box; when the question changes and the graph leaves the page, free it
  let sizing = 0, lastW = plot.offsetWidth;
  const ro = new ResizeObserver(() => {
    if (!plot.isConnected) { ro.disconnect(); hideHover(); try { Plotly.purge(plot); } catch {} return; }
    if (!plot.offsetWidth || Math.abs(plot.offsetWidth - lastW) < 3) return; // only when the width really changes
    lastW = plot.offsetWidth;
    cancelAnimationFrame(sizing);
    sizing = requestAnimationFrame(() => { if (plot.isConnected && plot._fullLayout) Plotly.Plots.resize(plot).catch(() => {}); });
  });
  ro.observe(plot);
}

function mountGraphs(root) {
  (root || document).querySelectorAll('pre[data-lang="graph"]').forEach(pre => { mountGraph(pre); });
}

// re-colour every graph when the theme changes (keeps the view, zoom and saved points)
function refreshGraphThemes() {
  if (!window.Plotly) return;
  document.querySelectorAll('.graph-box').forEach(box => {
    const plot = box.querySelector('.graph-plot');
    if (!box._graph || !plot || !plot.data || !plot.layout) return;
    const { spec, g } = box._graph;
    const lay = graphLayout(spec, g);
    const old = plot.layout;
    const ann = pinAnnotations(box._graph.pins || [], g.is3d);
    if (g.is3d && old.scene) { lay.scene.camera = old.scene.camera; lay.scene.annotations = ann; }
    else { if (old.xaxis) lay.xaxis.range = old.xaxis.range; if (old.yaxis) lay.yaxis.range = old.yaxis.range; lay.annotations = ann; }
    Plotly.react(plot, plot.data, lay).then(() => axisStyle(plot));
  });
}
