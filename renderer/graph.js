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
// a value for a text box: exact fractions stay exact (1/2, pi/3), anything else as a short decimal
const gInput = v => { const n = niceNum(v); return /[/π]/.test(n) || /^−?\d+$/.test(n) ? n.replace(/−/g, '-').replace(/(\d)π/g, '$1*pi').replace(/π/g, 'pi') : String(Math.round(v * 1e6) / 1e6); };
const gCoords = (p, is3d) => `(${(is3d ? [p.x, p.y, p.z] : [p.x, p.y]).map(niceNum).join(', ')})`;
// A very light pull towards an exact x (whole numbers, halves, quarters, then other common fractions and multiples
// of π/6 and π/4) when the pointer is within a few pixels of one (tolMain / tolOther, in x units).
function niceX(x, tolMain, tolOther = tolMain / 2) {
  const tiers = [
    { unit: 1, denoms: [1, 2, 4], tol: tolMain },
    { unit: 1, denoms: [3, 8, 6, 5], tol: tolOther },
    { unit: Math.PI, denoms: [1, 2, 3, 4, 6], tol: tolOther }
  ];
  for (const t of tiers) for (const d of t.denoms) {
    const step = t.unit / d, c = Math.round(x / step) * step;
    if (Math.abs(c - x) <= t.tol) return c;
  }
  return null;
}
// Where fn(x, y) = c, as joined line pieces (marching squares on a grid)
function levelLines(fn, xr, yr, c, n = 120) {
  const xs = gRange(xr[0], xr[1], n), ys = gRange(yr[0], yr[1], n);
  const V = ys.map(y => xs.map(x => { const v = fn({ x, y }); return v === null ? NaN : v - c; }));
  const segs = [];
  const cut = (a, b, va, vb) => a + (b - a) * (va / (va - vb));
  for (let j = 0; j < n - 1; j++) for (let i = 0; i < n - 1; i++) {
    const v0 = V[j][i], v1 = V[j][i + 1], v2 = V[j + 1][i + 1], v3 = V[j + 1][i];
    if (Number.isNaN(v0 + v1 + v2 + v3)) continue;
    const x0 = xs[i], x1 = xs[i + 1], y0 = ys[j], y1 = ys[j + 1], pts = [];
    if ((v0 < 0) !== (v1 < 0)) pts.push([cut(x0, x1, v0, v1), y0]);
    if ((v1 < 0) !== (v2 < 0)) pts.push([x1, cut(y0, y1, v1, v2)]);
    if ((v2 < 0) !== (v3 < 0)) pts.push([cut(x1, x0, v2, v3), y1]);
    if ((v3 < 0) !== (v0 < 0)) pts.push([x0, cut(y1, y0, v3, v0)]);
    if (pts.length === 2) segs.push(pts);
    else if (pts.length === 4) segs.push([pts[0], pts[1]], [pts[2], pts[3]]);
  }
  // join touching pieces into longer lines
  const key = p => `${p[0].toFixed(9)},${p[1].toFixed(9)}`;
  const ends = new Map();
  segs.forEach((sg, i) => { for (const p of sg) { const k = key(p); if (!ends.has(k)) ends.set(k, []); ends.get(k).push(i); } });
  const used = new Set(), X = [], Y = [];
  for (let i = 0; i < segs.length; i++) {
    if (used.has(i)) continue;
    used.add(i);
    let line = [segs[i][0], segs[i][1]];
    for (const dir of [1, 0]) {
      for (;;) {
        const endPt = dir ? line[line.length - 1] : line[0];
        const next = (ends.get(key(endPt)) || []).find(k => !used.has(k)); if (next === undefined) break;
        used.add(next);
        const sg = segs[next], other = key(sg[0]) === key(endPt) ? sg[1] : sg[0];
        if (dir) line.push(other); else line.unshift(other);
      }
    }
    for (const p of line) { X.push(p[0]); Y.push(p[1]); }
    X.push(null); Y.push(null);
  }
  return { x: X, y: Y };
}

// Vector fields: { "x": "-y", "y": "x" } (2D) or with "z" (3D); also "P"/"Q"/"R". { "grad": "x^2 + y^2" } is the gradient of a function.
const fieldsOf = spec => [].concat(spec.fields || spec.field || spec.vectorField || []).filter(f => f && typeof f === 'object');
const fieldPart = (fd, ...ks) => { for (const k of ks) if (fd[k] !== undefined) return fd[k]; return undefined; };
const fieldIs3d = fd => fieldPart(fd, 'z', 'R', 'w') !== undefined || /\bz\b/.test(String(fd.grad ?? fd.gradient ?? ''));
function fieldFns(fd) {
  const V = ['x', 'y', 'z'];
  const at = (fn, e) => fn({ x: e.x, y: e.y, z: e.z ?? 0 });
  const gsrc = fd.grad ?? fd.gradient;
  if (gsrc !== undefined) {
    const f = graphFn(gsrc, V), h = 1e-5;
    const d = (k, e) => { const a = at(f, { ...e, [k]: (e[k] ?? 0) + h }), b = at(f, { ...e, [k]: (e[k] ?? 0) - h }); return a === null || b === null ? null : (a - b) / (2 * h); };
    return { fx: e => d('x', e), fy: e => d('y', e), fz: /\bz\b/.test(String(gsrc)) ? e => d('z', e) : null };
  }
  const one = src => { if (src === undefined) return null; const fn = graphFn(src, V); return e => at(fn, e); };
  return { fx: one(fieldPart(fd, 'x', 'P', 'u')) || (() => 0), fy: one(fieldPart(fd, 'y', 'Q', 'v')) || (() => 0), fz: one(fieldPart(fd, 'z', 'R', 'w')) };
}
function fieldName(fd, showEq, k) {
  if (fd.label || fd.name) return fd.label || fd.name;
  if (!showEq) return `Field ${k}`;
  const gsrc = fd.grad ?? fd.gradient;
  if (gsrc !== undefined) return `∇f, f = ${prettyExpr(gsrc)}`;
  const parts = ['x', 'y', 'z'].map((c, i) => fieldPart(fd, c, 'PQR'[i], 'uvw'[i])).filter(v => v !== undefined);
  return `F = ⟨${parts.map(prettyExpr).join(', ')}⟩`;
}
// a round step near v (1, 2, 2.5, 5 × 10^k), and the multiples of it inside a range
const niceStep = v => { const m = 10 ** Math.floor(Math.log10(v)); return [1, 2, 2.5, 5, 10].map(k => k * m).reduce((b, c) => Math.abs(Math.log(c / v)) < Math.abs(Math.log(b / v)) ? c : b); };
const gridIn = (r, st) => { const out = []; for (let v = Math.ceil((r[0] + st * 0.3) / st) * st; v <= r[1] - st * 0.3 + 1e-9; v += st) out.push(+v.toPrecision(12)); return out; };
// arrows at the grid points: one line trace (shafts and heads), longer where the field is stronger
function fieldArrows(F, xs, ys, sx, sy, vis) {
  const X = [], Y = [], cells = [];
  let max = 0, maxAll = 0;
  // lengths are scaled to the strongest arrow you can see (not ones drawn off screen for dragging)
  const seen = (x, y) => !vis || (x >= vis[0][0] && x <= vis[0][1] && y >= vis[1][0] && y <= vis[1][1]);
  for (const x of xs) for (const y of ys) {
    const u = F.fx({ x, y }), v = F.fy({ x, y });
    if (u === null || v === null || !Number.isFinite(u + v)) continue;
    const m = Math.hypot(u / sx, v / sy); cells.push([x, y, u, v, m]); if (m > maxAll) maxAll = m; if (seen(x, y) && m > max) max = m;
  }
  if (!(max > 0)) max = maxAll;
  const ca = Math.cos(0.45), sa = Math.sin(0.45), arrows = [];
  for (const [x, y, u, v, m] of cells) {
    if (!(m > 0) || !(max > 0)) continue;
    arrows.push([x, y, u, v]);
    const L = 0.9 * Math.min(1, Math.max(0.2, m / max)), dx = u / sx / m, dy = v / sy / m, half = L / 2, hl = 0.34 * L;
    const tx = x + dx * half * sx, ty = y + dy * half * sy;
    X.push(x - dx * half * sx, tx, null); Y.push(y - dy * half * sy, ty, null);
    for (const sg of [1, -1]) { const bx = -dx * ca - sg * -dy * sa, by = -dy * ca + sg * -dx * sa; X.push(tx + bx * hl * sx); Y.push(ty + by * hl * sy); if (sg === 1) { X.push(tx); Y.push(ty); } }
    X.push(null); Y.push(null);
  }
  return { x: X, y: Y, arrows };
}
// what a vector is: its length and which way it points
function vecInfo(c) {
  const m = Math.hypot(...c), r = v => String(gRound(v)).replace('-', '−');
  if (c.length === 2) return `F = ⟨${c.map(niceNum).join(', ')}⟩\n|F| = ${r(m)} · direction ${m ? r(((Math.atan2(c[1], c[0]) * 180 / Math.PI) + 360) % 360) + '°' : 'none'}`;
  return `F = ⟨${c.map(niceNum).join(', ')}⟩\n|F| = ${r(m)} · direction ${m ? `⟨${c.map(v => r(v / m)).join(', ')}⟩` : 'none'}`;
}

// A 3D graph cut by a flat slice, as a 2D graph: Top is z = c (level curves), Front is y = c, Side is x = c.
const SLICE_AXIS = { top: 'z', front: 'y', side: 'x', field: 'z' };
function sliceSpec(spec, view, c, R) {
  const cs = String(+c.toFixed(6)), showEq = (spec.showEquations ?? spec.showFunctions ?? spec.equations) !== false;
  const put = (e, v, val) => String(e).replace(new RegExp(`\\b${v}\\b`, 'g'), `(${val})`);
  // for the label only: x^2 - (0)^2 reads as x^2 - 0^2 (the formula itself keeps the brackets, so 2y never becomes 20)
  const show = e => String(e).replace(/\((\d+(?:\.\d+)?)\)/g, '$1');
  const functions = [], lines = [], points = [], fields = [];
  const top = view === 'top' || view === 'field';
  let ci = 0;
  const color = o => o.color || GRAPH_COLORS[ci++ % GRAPH_COLORS.length];
  (spec.surfaces || []).forEach((s, i) => {
    const e = s.z ?? s.expr, col = color(s), nm = s.label || s.name;
    if (view === 'field') fields.push({ grad: e, label: showEq ? `∇f, f = ${prettyExpr(e)}` : `Gradient ${i + 1}`, _color: true });
    if (top) {
      // half a window past each edge as well, so moving the slice graph shows where the lines go
      const wide = (own, r) => own ? asRange(own, r) : [r[0] - (r[1] - r[0]) / 2, r[1] + (r[1] - r[0]) / 2];
      const ln = levelLines(graphFn(e, ['x', 'y']), wide(s.x, R.x), wide(s.y, R.y), c, 150);
      lines.push({ ...ln, name: nm || (showEq ? `${prettyExpr(e)} = ${cs}` : `Surface ${i + 1}`), color: col });
    } else {
      const expr = view === 'front' ? put(e, 'y', cs) : put(e, 'x', cs).replace(/\by\b/g, 'x');
      const dom = asRange(view === 'front' ? s.x : s.y, null);
      functions.push({ expr, ...(dom ? { domain: dom } : {}), color: col, label: nm || (showEq ? `z = ${prettyExpr(show(put(e, view === 'front' ? 'y' : 'x', cs)))}` : `Surface ${i + 1}`) });
    }
  });
  const k = { top: 2, field: 2, front: 1, side: 0 }[view], keep = { top: [0, 1], field: [0, 1], front: [0, 2], side: [1, 2] }[view];
  if (view === 'field') for (const fd of fieldsOf(spec)) {
    const P = fieldPart(fd, 'x', 'P', 'u'), Q = fieldPart(fd, 'y', 'Q', 'v');
    if (fd.grad !== undefined || fd.gradient !== undefined) fields.push({ grad: put(fd.grad ?? fd.gradient, 'z', cs), label: fd.label || fd.name, color: fd.color });
    else fields.push({ x: P === undefined ? '0' : put(P, 'z', cs), y: Q === undefined ? '0' : put(Q, 'z', cs), label: fd.label || fd.name || (showEq ? `${fieldName(fd, true)} at z = ${niceNum(c)}` : undefined), color: fd.color });
  }
  for (const fd of fields) if (fd._color) { delete fd._color; fd.color = color({}); }
  for (const cv of spec.curves || []) {
    const col = color(cv);
    if (cv.z === undefined) continue;
    const f = [graphFn(cv.x, ['t']), graphFn(cv.y, ['t']), graphFn(cv.z, ['t'])];
    const tr = asRange(cv.t, [0, 2 * Math.PI]);
    for (const t of gRoots(t => { const v = f[k]({ t }); return v === null ? null : v - c; }, tr[0], tr[1], 3000)) {
      const P = f.map(g => g({ t }));
      points.push({ x: P[keep[0]], y: P[keep[1]], label: '', color: col });
    }
  }
  for (const p of spec.points || []) {
    const P = [p.x, p.y, p.z ?? 0].map(Number);
    if (Math.abs(P[k] - c) < 1e-9) points.push({ x: P[keep[0]], y: P[keep[1]], label: p.label || '', color: p.color });
  }
  const names = ['x', 'y', 'z'], lab = [spec.xLabel || 'x', spec.yLabel || 'y', spec.zLabel || 'z'];
  const VIEW = { top: 'Top', front: 'Front', side: 'Side', field: 'Field' }[view];
  const title = view === 'field' ? `Field View · ${(spec.surfaces || []).length ? '∇f with the level curve' : 'the field'} at z = ${niceNum(c)}` : `${VIEW} View · Slice at ${names[k]} = ${niceNum(c)}`;
  return { title, functions, points, _lines: lines, ...(fields.length ? { fields, hoverVectors: !!(spec.hoverVectors ?? spec.vectorHover) } : {}),
    x: R[names[keep[0]]], y: R[names[keep[1]]], xLabel: lab[keep[0]], yLabel: lab[keep[1]], savePoints: spec.savePoints, pointsLabel: 'Crossings', interactive: true,
    height: spec.height || 420, ...(spec.equalAxes ? { equalAxes: true } : {}) };
}

function fitSlice(sp) {
  const bx = sp.x, by = sp.y; let [x0, x1] = bx, [y0, y1] = by;
  const grow = (x, y) => { if (typeof x === 'number' && typeof y === 'number' && Number.isFinite(x + y)) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); } };
  for (const ln of sp._lines || []) ln.x.forEach((x, k) => grow(x, ln.y[k]));
  for (const f of sp.functions || []) {
    const fn = graphFn(f.expr, ['x']), d = f.domain || bx, a = Math.max(bx[0], d[0]), b = Math.min(bx[1], d[1]);
    if (b > a) gRange(a, b, 300).forEach(x => grow(x, fn({ x })));
  }
  for (const q of sp.points || []) grow(q.x, q.y);
  const cap = (lo, hi, base) => { const m = (base[0] + base[1]) / 2, w = (base[1] - base[0]) * 3; return [Math.max(lo, m - w), Math.min(hi, m + w)]; };
  [x0, x1] = cap(x0, x1, bx); [y0, y1] = cap(y0, y1, by);
  const pad = (lo, hi, base) => { const d = (hi - lo) * 0.06; return [lo < base[0] ? lo - d : lo, hi > base[1] ? hi + d : hi]; };
  sp.x = pad(x0, x1, bx); sp.y = pad(y0, y1, by);
  return sp;
}

// every x in [a, b] where h(x) = 0 (sign changes, refined by halving)
function gRoots(h, a, b, N = 2000) {
  const out = [];
  let px = a, ph = h(a);
  for (let i = 1; i <= N; i++) {
    const x = a + (b - a) * i / N, hx = h(x);
    if (ph !== null && hx !== null) {
      if (ph === 0) out.push(px);
      else if ((ph < 0) !== (hx < 0) && Math.abs(ph - hx) < 1e6) {
        let lo = px, hi = x, flo = ph;
        for (let k = 0; k < 60; k++) { const m = (lo + hi) / 2, fm = h(m); if (fm === null) break; if ((fm <= 0) === (flo <= 0)) { lo = m; flo = fm; } else hi = m; }
        out.push((lo + hi) / 2);
      }
    }
    px = x; ph = hx;
  }
  return out;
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
  const is3d = !!(spec['3d'] || spec.threeD || spec.surfaces || (spec.curves || []).some(c => c.z !== undefined) || (spec.points || []).some(p => p.z !== undefined) || fieldsOf(spec).some(fieldIs3d));
  const showEq = (spec.showEquations ?? spec.showFunctions ?? spec.equations) !== false;
  const xr = asRange(spec.x || spec.xRange, [-5, 5]), yr = asRange(spec.y || spec.yRange, is3d ? [-5, 5] : null);
  const interactive = is3d || !!(spec.interactive || spec.pan || spec.zoom); // field graphs too: fixed unless the question says
  // a graph you can move: draw a screen's width either side as well, so dragging shows the lines straight away
  const drawX = interactive && !is3d && yr ? [xr[0] - (xr[1] - xr[0]), xr[1] + (xr[1] - xr[0])] : xr;
  const data = [];
  let ci = 0, n = 0;
  const color = o => o.color || GRAPH_COLORS[ci++ % GRAPH_COLORS.length];
  const nameOf = (o, eq, kind = 'Line') => o.label || o.name || (showEq ? eq : `${kind} ${++n}`);
  const fns = [], fnOf = new Map();
  for (const raw of spec.functions || []) {
    const f = exprOf(raw); const fn = graphFn(f.expr, ['x']);
    fns.push({ fn, dom: f.domain ? asRange(f.domain, xr) : [-Infinity, Infinity] });
    const xs = f.domain ? gRange(...asRange(f.domain, xr), 800) : gRange(...drawX, drawX === xr ? 800 : 1500);
    data.push({ type: 'scatter', mode: 'lines', x: xs, y: xs.map(x => fn({ x })), name: nameOf(f, `y = ${prettyExpr(f.expr)}`), line: { color: color(f), width: 3 }, hoverinfo: 'none', meta: 'fn' });
    fnOf.set(data.length - 1, fns[fns.length - 1]);
  }
  for (const ln of spec._lines || []) data.push({ type: 'scatter', mode: 'lines', x: ln.x, y: ln.y, name: ln.name, line: { color: color(ln), width: 3 }, hoverinfo: 'none' });
  for (const s of spec.surfaces || []) {
    const fn = graphFn(s.z ?? s.expr, ['x', 'y']);
    const xs = gRange(...asRange(s.x, xr), 46), ys = gRange(...asRange(s.y, yr || [-5, 5]), 46); // smooth enough, and light to turn
    const c = color(s);
    data.push({ type: 'surface', x: xs, y: ys, z: ys.map(y => xs.map(x => fn({ x, y }))), name: nameOf(s, `z = ${prettyExpr(s.z ?? s.expr)}`, 'Surface'),
      opacity: s.opacity ?? 0.82, showscale: false, hoverinfo: 'none',
      colorscale: [[0, s.color2 || '#312e81'], [0.5, c], [1, s.color3 || '#c7d2fe']],
      lighting: { ambient: 0.65, diffuse: 0.6, specular: 0.15, roughness: 0.7, fresnel: 0.2 }, lightposition: { x: 1000, y: 1000, z: 3000 },
      contours: { x: { show: false }, y: { show: false }, z: { show: false } } });
  }
  const curveOf = new Map(), dirTraces = [];
  const hasField = fieldsOf(spec).length > 0;
  for (const c of spec.curves || []) {
    const fx = graphFn(c.x, ['t']), fy = graphFn(c.y, ['t']), fz = c.z !== undefined ? graphFn(c.z, ['t']) : null;
    const tr0 = asRange(c.t, [0, 2 * Math.PI]), ts = gRange(...tr0, 600);
    const col = color(c);
    // a curve shows its equation like a function does (with its label in front if it has one), unless equations are off
    const eq = `r(t) = ${fz ? `⟨${prettyExpr(c.x)}, ${prettyExpr(c.y)}, ${prettyExpr(c.z)}⟩` : `⟨${prettyExpr(c.x)}, ${prettyExpr(c.y)}⟩`}`, lab = c.label || c.name;
    const name = lab ? (showEq ? `${lab}: ${eq}` : lab) : nameOf(c, eq, 'Curve');
    if (is3d) data.push({ type: 'scatter3d', mode: 'lines', x: ts.map(t => fx({ t })), y: ts.map(t => fy({ t })), z: ts.map(t => fz ? fz({ t }) : 0), name, line: { color: col, width: 8 }, customdata: ts, hoverinfo: 'none' });
    else data.push({ type: 'scatter', mode: 'lines', x: ts.map(t => fx({ t })), y: ts.map(t => fy({ t })), name, line: { color: col, width: 3 }, customdata: ts, hoverinfo: 'none' });
    curveOf.set(data.length - 1, { fx, fy, fz });
    // which way the curve runs (for line integrals): arrowheads along it, on whenever there's a vector field
    if (c.direction ?? c.arrows ?? hasField) {
      const at = t => [fx({ t }), fy({ t }), fz ? fz({ t }) : 0];
      const span = (tr0[1] - tr0[0]), hd = span * 1e-4, marks = [0.2, 0.4, 0.6, 0.8].map(f => tr0[0] + span * f);
      if (is3d) {
        const t3 = { type: 'cone', x: [], y: [], z: [], u: [], v: [], w: [], sizemode: 'absolute', sizeref: 0.45, anchor: 'tip', showscale: false, hoverinfo: 'none',
          colorscale: [[0, col], [1, col]], meta: 'dir', showlegend: false, name: `${name} direction` };
        for (const t of marks) { const p = at(t), q = at(t + hd), d = q.map((v, k) => v - p[k]), m = Math.hypot(...d) || 1;
          if (p.some(v => v === null)) continue; t3.x.push(p[0]); t3.y.push(p[1]); t3.z.push(p[2]); t3.u.push(d[0] / m); t3.v.push(d[1] / m); t3.w.push(d[2] / m); }
        dirTraces.push(t3);
      } else {
        const sx = xr[1] - xr[0], sy = (yr || xr)[1] - (yr || xr)[0], X = [], Y = [];
        for (const t of marks) {
          const p = at(t), q = at(t + hd); if (p.some(v => v === null) || q.some(v => v === null)) continue;
          let dx = (q[0] - p[0]) / sx, dy = (q[1] - p[1]) / sy; const m = Math.hypot(dx, dy); if (!m) continue; dx /= m; dy /= m;
          const L = 0.035, a = 0.5;
          for (const sg of [1, -1]) { const bx = -dx * Math.cos(a) + sg * dy * Math.sin(a), by = -dy * Math.cos(a) - sg * dx * Math.sin(a); X.push(p[0] + bx * L * sx, p[0]); Y.push(p[1] + by * L * sy, p[1]); }
          X.push(null); Y.push(null);
        }
        dirTraces.push({ type: 'scatter', mode: 'lines', x: X, y: Y, line: { color: col, width: 3 }, hoverinfo: 'none', meta: 'dir', showlegend: false, name: `${name} direction` });
      }
    }
  }
  data.push(...dirTraces);
  const fieldList = [];
  fieldsOf(spec).forEach((fd, k) => {
    const F = fieldFns(fd), col = color(fd), name = fieldName(fd, showEq, k + 1);
    if (is3d) {
      const n = Math.max(3, Math.min(10, Number(fd.density) || 5)), zr = asRange(spec.z || spec.zRange, yr || [-5, 5]);
      const g3 = r => { const st = niceStep((r[1] - r[0]) / n); const v = gridIn(r, st); return v.length ? v : [0]; };
      const xs = g3(xr), ys = g3(yr || [-5, 5]), zs = F.fz ? g3(zr) : [0];
      // arrows: a thin shaft and a small head, longer where the field is stronger (sized in screen terms, so all axes look alike)
      const zr2 = F.fz ? zr : [-1, 1], cell = [xr, yr || [-5, 5], zr2].map(r => (r[1] - r[0]) / n);
      const op = typeof fd.opacity === 'number' ? fd.opacity : (spec.curves || []).length || (spec.surfaces || []).length ? 0.4 : 1; // see-through when there's a curve or surface to see
      const cells = []; let max = 0;
      for (const x of xs) for (const y of ys) for (const z of zs) {
        const e = { x, y, z }, num = v => (v === null || !Number.isFinite(v) ? 0 : v);
        const vec = [num(F.fx(e)), num(F.fy(e)), F.fz ? num(F.fz(e)) : 0], nv = vec.map((c, a) => c / cell[a]), m = Math.hypot(...nv);
        cells.push({ p: [x, y, z], vec, nv, m }); if (m > max) max = m;
      }
      const sh = { type: 'scatter3d', mode: 'lines', x: [], y: [], z: [], line: { color: col, width: 4 }, hoverinfo: 'none', meta: 'fieldshaft', showlegend: false, name, opacity: op };
      const t = { type: 'cone', x: [], y: [], z: [], u: [], v: [], w: [], customdata: [], name, sizemode: 'absolute', sizeref: 0.15, anchor: 'tip', showscale: false, hoverinfo: 'none',
        colorscale: [[0, col], [1, col]], lighting: { ambient: 1, diffuse: 0.3, specular: 0.1 }, meta: 'field', opacity: op };
      for (const c of cells) {
        if (!(c.m > 0)) continue;
        const L = 0.78 * Math.max(0.28, c.m / max), head = Math.min(0.3, L * 0.5), d = c.nv.map(q => q / c.m);
        const at = f => c.p.map((q, a) => q + d[a] * f * cell[a]); // f cells along the arrow from its grid point
        const tail = at(-L / 2), tip = at(L / 2), neck = at(L / 2 - head * 0.85);
        sh.x.push(tail[0], neck[0], null); sh.y.push(tail[1], neck[1], null); sh.z.push(tail[2], neck[2], null);
        t.x.push(tip[0]); t.y.push(tip[1]); t.z.push(tip[2]);
        t.u.push(d[0] * head * cell[0]); t.v.push(d[1] * head * cell[1]); t.w.push(d[2] * head * cell[2]);
        t.customdata.push([...c.vec, ...c.p]); // the real vector and its point, for hovering
      }
      data.push(sh, t);
    } else {
      const yy = yr || xr, gap = 42 * 19 / Math.max(6, Math.min(40, Number(fd.density) || 19)), hgt = (Number(spec.height) || 340) - 60;
      let sx = niceStep((xr[1] - xr[0]) * gap / 760), sy = niceStep((yy[1] - yy[0]) * gap / hgt);
      if (spec.equalAxes) sx = sy = Math.max(sx, sy);
      const a = fieldArrows(F, gridIn(xr, sx), gridIn(yy, sy), sx, sy);
      data.push({ type: 'scatter', mode: 'lines', x: a.x, y: a.y, name, line: { color: col, width: 1.7 }, hoverinfo: 'none', meta: 'field' });
      Object.defineProperty(data[data.length - 1], '_arrows', { value: a.arrows, enumerable: false });
    }
    // hovering an arrow shows its value: off unless the question turns it on
    const hover = !!(fd.hover ?? spec.hoverVectors ?? spec.vectorHover);
    fieldList.push({ F, i: data.length - 1, name, col, hover, gap: 42 * 19 / Math.max(6, Math.min(40, Number(fd.density) || 19)), arrows: is3d ? [] : data[data.length - 1]._arrows });
  });
  if ((spec.points || []).length) {
    const pts = spec.points;
    const num = v => typeof v === 'string' ? graphFn(v, [])({}) : Number(v);
    const base = { mode: 'markers+text', name: spec.pointsLabel || 'Points', text: pts.map(p => p.label || ''), textposition: 'top right', hoverinfo: 'none',
      textfont: { size: 13 }, marker: { size: is3d ? 6 : 11, color: pts.map(p => p.color || '#e11d48'), line: { width: 2, color: '#ffffff' } } };
    if (is3d) data.push({ ...base, type: 'scatter3d', x: pts.map(p => num(p.x)), y: pts.map(p => num(p.y)), z: pts.map(p => num(p.z ?? 0)) });
    else data.push({ ...base, type: 'scatter', x: pts.map(p => num(p.x)), y: pts.map(p => num(p.y)) });
  }
  const g = { data, is3d, xr, yr, zr: asRange(spec.z || spec.zRange, null), interactive, axisFrom: data.length,
    // a graph that only shows a vector field has nothing to put a point on: points go on functions, curves and surfaces
    savePoints: (spec.savePoints ?? spec.pins ?? spec.clickToSave) !== false && (!fieldList.length || data.some(t => !['field', 'fieldshaft', 'dir', 'axis'].includes(t.meta))), fnOf, fields: fieldList, curveOf };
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
  // copies: the graph library changes these while you drag, and Reset needs the starting window
  const ax = (title, r, fixed) => ({ title: { text: title, font: { color: t.muted, size: 13 }, standoff: 6 }, range: r ? r.slice() : undefined, color: t.text, gridcolor: t.grid,
    zerolinecolor: t.axis, zerolinewidth: 1.5, showline: true, linecolor: t.axis, linewidth: 1.5, ticks: 'outside', ticklen: 4, tickwidth: 1, tickcolor: t.axis,
    tickfont: { color: t.muted, size: 11 }, fixedrange: fixed, automargin: true, showspikes: false });
  const base = { paper_bgcolor: 'rgba(0,0,0,0)', plot_bgcolor: 'rgba(0,0,0,0)', font: { family: getComputedStyle(document.body).fontFamily, color: t.text, size: 12 },
    showlegend: false, hovermode: g.is3d ? 'closest' : false, hoverdistance: 30, dragmode: g.is3d ? 'turntable' : (g.interactive ? 'pan' : false), uirevision: 'keep' };
  if (g.is3d) {
    const ax3 = (title, r) => ({ title: { text: title, font: { color: t.muted, size: 13 } }, range: r ? r.slice() : undefined, color: t.muted, tickfont: { color: t.muted, size: 10 },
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

// "on y = x²" (or "on Line 1 and Line 2")
const pinOn = p => p.on ? `on ${p.on}` : '';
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
  const pinLayer = h('div', { class: 'graph-pinlabels' });
  // saved points get a small card above them (below when near the top), in the app's style; in 3D they follow the
  // point as the graph turns
  function pinProjector(live) {
    const L = plot._fullLayout; if (!L) return null;
    if (!g.is3d) {
      const xa = L.xaxis, ya = L.yaxis; if (!xa || !ya) return null;
      // while a drag or scroll is still going, use the window it has reached (the axes only catch up at the end)
      const xr = live && live.x || xa.range, yr = live && live.y || ya.range;
      return p => {
        const px = (p.x - xr[0]) / (xr[1] - xr[0]) * xa._length, py = (yr[1] - p.y) / (yr[1] - yr[0]) * ya._length;
        return px >= -2 && px <= xa._length + 2 && py >= -2 && py <= ya._length + 2 ? [px + xa._offset, py + ya._offset] : null;
      };
    }
    const sc = L.scene, S = sc && sc._scene; if (!S || !S.glplot || !S.glplot.cameraParams) return null;
    const cp = S.glplot.cameraParams, ds = S.dataScale || [1, 1, 1], sz = L._size, d = sc.domain || { x: [0, 1], y: [0, 1] };
    const ox = sz.l + d.x[0] * sz.w, w = sz.w * (d.x[1] - d.x[0]), oy = sz.t + (1 - d.y[1]) * sz.h, hgt = sz.h * (d.y[1] - d.y[0]);
    const mul = (m, v) => [0, 1, 2, 3].map(r => m[r] * v[0] + m[4 + r] * v[1] + m[8 + r] * v[2] + m[12 + r] * v[3]);
    return p => {
      const q = mul(cp.projection, mul(cp.view, mul(cp.model, [p.x * ds[0], p.y * ds[1], p.z * ds[2], 1])));
      if (!(q[3] > 0)) return null;
      const nx = q[0] / q[3], ny = q[1] / q[3];
      if (!(Math.abs(nx) <= 1.02 && Math.abs(ny) <= 1.02)) return null;
      return [ox + (1 + nx) / 2 * w, oy + (1 - ny) / 2 * hgt];
    };
  }
  function positionPinLabels(live) {
    const proj = pinProjector(live); if (!proj) return;
    for (const el of pinLayer.children) {
      const at = proj(el._pin);
      el.hidden = !at; if (!at) continue;
      el.style.left = `${at[0]}px`; el.style.top = `${at[1]}px`;
      el.classList.toggle('below', at[1] < 46);
    }
  }
  function placePinLabels() {
    pinLayer.replaceChildren(...pins.map(p => {
      const el = h('div', { class: 'gp-label' }, h('i'), p.name ? h('b', null, p.name) : null, h('span', null, gCoords(p, g.is3d)), !g.is3d && p.on ? h('em', null, pinOn(p)) : null);
      el.style.setProperty('--c', p.color); el._pin = p;
      return el;
    }));
    positionPinLabels();
  }
  const cross = { v: h('div', { class: 'gx-v', hidden: true }), h: h('div', { class: 'gx-h', hidden: true }), dot: h('div', { class: 'gx-dot', hidden: true }) };
  const save1 = g.savePoints ? ' · click to save a point' : '';
  const hint = h('div', { class: 'graph-hint' }, g.is3d ? `Drag to turn · scroll or + / − to zoom${save1}`
    : g.interactive ? `Drag to move · scroll or + / − to zoom${save1}` : `Hover to read values${save1}`);
  box.append(h('div', { class: 'graph-head' }, h('div', { class: 'graph-title' }, spec.title || (g.is3d ? '3D Graph' : 'Graph')), tools),
    h('div', { class: 'graph-stage' }, plot, pinLayer, cross.v, cross.h, cross.dot, tip), h('div', { class: 'graph-foot' }, legend, hint), pinList);
  pre.replaceWith(box);
  // wait until it's on the page (md() builds content before it's attached)
  for (let i = 0; i < 200 && !box.isConnected; i++) await new Promise(r => requestAnimationFrame(r));
  if (!box.isConnected) return;
  plot.append(h('div', { class: 'graph-loading' }, 'Loading graph…'));
  // draw it once it's (nearly) on screen, after the rest of the page has shown
  await new Promise(res => {
    const io = new IntersectionObserver(es => { if (es.some(e => e.isIntersecting)) { io.disconnect(); res(); } }, { rootMargin: '600px' });
    io.observe(box);
    setTimeout(() => { io.disconnect(); res(); }, 1500); // draw it anyway soon after, wherever it is
  });
  await new Promise(r => setTimeout(r, 30));
  if (!box.isConnected) return;
  let Plotly;
  try { Plotly = await loadPlotly(); } catch (e) { box.classList.add('graph-error'); box.textContent = e.message; return; }
  if (!box.isConnected) return;
  plot.replaceChildren();

  let pins = [];
  try { pins = g.savePoints ? (JSON.parse(localStorage.getItem(key)) || []).filter(p => typeof p.x === 'number') : []; } catch { pins = []; }
  const data = [...g.data, pinMarkerTrace(pins, g.is3d)];
  const pinIdx = () => plot.data.findIndex(t => t.meta === 'pins');
  const lay = graphLayout(spec, g);
  if (g.is3d) lay.scene.annotations = []; else lay.annotations = [];
  const cur = { spec, g };
  box._graph = { get spec() { return cur.spec; }, get g() { return cur.g; }, get pins() { return pins; } };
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
    tidyAxes(); placePinLabels(); plot.on('plotly_afterplot', () => { tidyAxes(); placePinLabels(); });
    plot.on('plotly_relayouting', ev => {
      const L = plot._fullLayout; if (!L || !L.xaxis) return;
      const get = (a, k) => ev[`${a}.range[${k}]`] ?? (Array.isArray(ev[`${a}.range`]) ? ev[`${a}.range`][k] : undefined);
      const r = a => { const lo = get(a, 0), hi = get(a, 1); return lo !== undefined && hi !== undefined ? [lo, hi] : L[a].range; };
      positionPinLabels({ x: r('xaxis'), y: r('yaxis') });
    });
  }
  axisStyle(plot);
  let follow3d = null; // 3D: keeps the hover dot and tooltip on their point while the view turns or zooms
  if (g.is3d) {
    // move the cards every time the 3D view is drawn (turning, zooming, changing view)
    const hook = () => {
      const S = plot._fullLayout && plot._fullLayout.scene && plot._fullLayout.scene._scene;
      if (!S || !S.glplot || S.glplot._meadowPins) return;
      const orig = S.glplot.onrender;
      S.glplot.onrender = function (...a) { const r = orig ? orig.apply(this, a) : undefined; positionPinLabels(); if (follow3d) follow3d(); return r; };
      S.glplot._meadowPins = true;
    };
    hook(); placePinLabels(); plot.on('plotly_afterplot', () => { hook(); positionPinLabels(); });
  }

  // legend: one chip per line or surface, click to hide/show it
  const hiddenTr = new Set();
  const buildLegend = () => legend.replaceChildren(...cur.g.data.map((tr, i) => {
    if (tr.meta === 'axis' || tr.meta === 'dir' || tr.meta === 'fieldshaft') return null;
    const col = tr.line?.color || (tr.colorscale ? tr.colorscale[1][1] : null) || (Array.isArray(tr.marker?.color) ? tr.marker.color[0] : tr.marker?.color) || '#888';
    const chip = h('button', { type: 'button', class: 'graph-chip' + (hiddenTr.has(i) ? ' off' : ''), title: 'Show / hide' }, h('i', { style: { background: col } }), tr.name);
    chip.onclick = () => { const off = chip.classList.toggle('off'); if (off) hiddenTr.add(i); else hiddenTr.delete(i); Plotly.restyle(plot, { visible: off ? 'legendonly' : true }, [i]); };
    return chip;
  }).filter(Boolean));
  buildLegend();
  // which lines a 2D point sits on (by name), and the first one's index
  const curvesAt = (x, y) => {
    const out = [];
    (cur.g.fnOf || new Map()).forEach((f, i) => {
      if (x < f.dom[0] || x > f.dom[1]) return;
      const v = f.fn({ x }); if (v !== null && Math.abs(v - y) <= 1e-7 * Math.max(1, Math.abs(y))) out.push(i);
    });
    return out;
  };
  const markOn = (p, prefer) => {
    if (g.is3d) return p;
    const ids = curvesAt(p.x, p.y);
    if (prefer !== undefined && !ids.includes(prefer) && cur.g.data[prefer]) ids.unshift(prefer);
    p.fi = ids.length ? ids[0] : (prefer !== undefined ? prefer : undefined);
    const names = (ids.length ? ids : prefer !== undefined ? [prefer] : []).map(i => cur.g.data[i] && cur.g.data[i].name).filter(Boolean);
    p.on = names.length ? names.join(' and ') : (p.onLine || '');
    return p;
  };
  pins.forEach(p => { if (p.on === undefined) markOn(p); });
  // a fixed 2D graph only takes points inside what it shows
  const inView = (x, y) => {
    if (g.is3d || cur.g.interactive) return true;
    const L = plot._fullLayout; if (!L || !L.xaxis) return true;
    const ok = (v, r) => { const lo = Math.min(...r), hi = Math.max(...r), e = (hi - lo) * 1e-9; return v >= lo - e && v <= hi + e; };
    return ok(x, L.xaxis.range) && ok(y, L.yaxis.range);
  };
  // on a line y = f(x): y for an x, or the x (nearest `near`) for a y
  const yOn = (f, x) => x >= f.dom[0] && x <= f.dom[1] ? f.fn({ x }) : null;
  const xOn = (f, y, near) => {
    const L = plot._fullLayout.xaxis.range, span = L[1] - L[0];
    const tries = cur.g.interactive ? [[L[0], L[1]], [L[0] - 10 * span, L[1] + 10 * span]] : [[L[0], L[1]]];
    for (const [a, b] of tries) {
      const lo = Math.max(a, f.dom[0]), hi = Math.min(b, f.dom[1]); if (!(hi > lo)) continue;
      const roots = gRoots(x => { const v = f.fn({ x }); return v === null ? null : v - y; }, lo, hi);
      if (roots.length) return roots.sort((p, q) => Math.abs(p - near) - Math.abs(q - near))[0];
    }
    return null;
  };
  const numIn = s => { s = String(s).trim().replace(/π/g, 'pi').replace(/−/g, '-'); if (!s) return null; try { return graphFn(s, [])({}); } catch { return null; } };

  // saved points: name, colour, remove; kept for next time
  const save = () => { try { if (pins.length) localStorage.setItem(key, JSON.stringify(pins)); else localStorage.removeItem(key); } catch {} };
  // every change to the saved points can be undone (Ctrl+Z) and redone (Ctrl+Y)
  let pinSnap = JSON.stringify(pins);
  const pinsTo = snap => { pins = JSON.parse(snap); redraw(); };
  const notePinChange = () => {
    const now = JSON.stringify(pins); if (now === pinSnap) return;
    const before = pinSnap; pinSnap = now;
    const n0 = JSON.parse(before).length, n1 = pins.length;
    const label = n1 > n0 ? 'add point' : n1 < n0 ? (n1 === 0 && n0 > 1 ? 'remove all points' : 'remove point') : 'change point';
    if (typeof recordUndo === 'function') recordUndo({ label, el: box, undo: () => pinsTo(before), redo: () => pinsTo(now) });
  };
  const redraw = () => {
    notePinChange();
    if (!plot.isConnected || !plot._fullLayout) { save(); return; }
    const tr = pinMarkerTrace(pins, g.is3d);
    Plotly.restyle(plot, { x: [tr.x], y: [tr.y], ...(g.is3d ? { z: [tr.z] } : {}), 'marker.color': [tr.marker.color] }, [pinIdx()]);
    placePinLabels();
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
      const xy = g.is3d ? h('span', { class: 'gp-xy' }, gCoords(p, true))
        : h('button', { type: 'button', class: 'gp-xy gp-xy-edit', title: p.fi !== undefined && cur.g.fnOf.get(p.fi) ? 'Change x or y (the point stays on its line)' : 'Change x or y' }, gCoords(p, false));
      if (!g.is3d) xy.onclick = () => editPin(p, xy);
      return h('div', { class: 'gp-item' }, h('span', { class: 'gp-sw-wrap' }, sw, palette), name, xy, p.on ? h('span', { class: 'gp-on' }, pinOn(p)) : null,
        h('button', { type: 'button', class: 'gp-del', title: 'Remove this point', onclick: () => { pins.splice(i, 1); redraw(); } }, icon('close', 13)));
    }));
  }
  // click a saved point's numbers to change them: change x and y follows the line (and the other way round)
  function editPin(p, xy) {
    const f = p.fi !== undefined ? cur.g.fnOf.get(p.fi) : null;
    const ex = h('input', { type: 'text', class: 'ga-in gp-ed', value: gInput(p.x), 'aria-label': String(cur.spec.xLabel || 'x'), spellcheck: 'false' });
    const ey = h('input', { type: 'text', class: 'ga-in gp-ed', value: gInput(p.y), 'aria-label': String(cur.spec.yLabel || 'y'), spellcheck: 'false' });
    const err = h('span', { class: 'gp-err' });
    const wrap = h('span', { class: 'gp-edit' }, '(', ex, ',', ey, ')', err);
    let last = 'x';
    const fail = (el, why) => { ex.classList.toggle('bad', el === ex); ey.classList.toggle('bad', el === ey); err.textContent = why || ''; return null; };
    const work = () => {
      fail(null);
      const x0 = numIn(ex.value), y0 = numIn(ey.value);
      if (!f) { if (x0 === null) return fail(ex, 'Not a number'); if (y0 === null) return fail(ey, 'Not a number'); return inView(x0, y0) ? { x: x0, y: y0 } : fail(ex, 'Outside the graph'); }
      if (last === 'x') {
        if (x0 === null) return fail(ex, 'Not a number');
        const y = yOn(f, x0); if (y === null) return fail(ex, 'The line has no point there');
        ey.value = gInput(y);
        return inView(x0, y) ? { x: x0, y } : fail(ex, 'Outside the graph');
      }
      if (y0 === null) return fail(ey, 'Not a number');
      const x = xOn(f, y0, p.x); if (x === null) return fail(ey, cur.g.interactive ? 'The line never reaches this y' : 'Not on the line inside the graph');
      ex.value = gInput(x);
      return inView(x, y0) ? { x, y: y0 } : fail(ey, 'Outside the graph');
    };
    let done = false;
    const finish = keep => {
      if (done) return; done = true;
      const v = keep ? work() : null;
      if (v) { p.x = v.x; p.y = v.y; if (!f) delete p.onLine; markOn(p, f ? p.fi : undefined); redraw(); } else renderPins();
    };
    ex.addEventListener('input', () => { last = 'x'; work(); });
    ey.addEventListener('input', () => { last = 'y'; work(); });
    for (const el of [ex, ey]) el.addEventListener('keydown', e => {
      e.stopPropagation();
      if (e.key === 'Enter') { last = el === ex ? 'x' : 'y'; if (work()) finish(true); }
      if (e.key === 'Escape') finish(false);
    });
    wrap.addEventListener('focusout', e => { if (!wrap.contains(e.relatedTarget)) setTimeout(() => finish(!!work()), 0); });
    xy.replaceWith(wrap); ex.focus(); ex.select();
  }
  document.addEventListener('click', e => { if (!e.target.closest('.gp-sw-wrap')) pinList.querySelectorAll('.gp-palette').forEach(x => { x.hidden = true; }); });

  // ---- tools: clear points; 3D views, zoom and range lock; 2D zoom ----
  const clearBtn = gBtn('trash', 'Remove all saved points', () => { pins = []; redraw(); });
  if (g.savePoints) tools.append(clearBtn);
  let curView = 'free';
  let zf = 1, zoomLocked = false, rebuildQueued = 0, fitOn = false;
  const lockBtn = gBtn('lock', '', () => { if (curView !== 'free') return; zoomLocked = !zoomLocked; setLockTitle(); });
  lockBtn.classList.add('graph-lock');
  const setLockTitle = () => {
    lockBtn.classList.toggle('on', zoomLocked); lockBtn.setAttribute('aria-pressed', String(zoomLocked));
    lockBtn.disabled = curView !== 'free';
    lockBtn.title = curView !== 'free' ? 'The range lock is only for the turning 3D view'
      : zoomLocked ? 'Range locked: zooming moves the camera. Click to unlock' : 'Lock the range (zooming then moves the camera instead of showing more or less of the graph)';
  };
  // while slicing, the lock means "follow": the view grows to keep everything the slice shows in sight
  const fitBtn = gBtn('lock', '', () => { fitOn = !fitOn; setFitTitle(); showSlice({ setRange: true }); });
  fitBtn.classList.add('graph-fit'); fitBtn.hidden = true;
  const setFitTitle = () => { fitBtn.classList.toggle('on', fitOn); fitBtn.setAttribute('aria-pressed', String(fitOn));
    fitBtn.title = fitOn ? 'Following: the view grows to keep the whole slice in sight. Click to stop' : 'Follow the slice: the view grows to keep the whole slice in sight'; };
  setFitTitle();
  const scaleR = r => { const m = (r[0] + r[1]) / 2, hw = (r[1] - r[0]) / 2 * zf; return [m - hw, m + hw]; };
  // 3D zoom changes how much of the graph is drawn (the box stays the same size), unless the range is locked
  const rebuild3d = () => {
    rebuildQueued = 0;
    if (!plot.isConnected || !plot._fullLayout) return;
    const spec2 = { ...spec, x: scaleR(g.xr), y: scaleR(g.yr || [-5, 5]), z: g.zr ? scaleR(g.zr) : undefined,
      surfaces: (spec.surfaces || []).map(s => ({ ...s, x: asRange(s.x, null) ? scaleR(asRange(s.x)) : undefined, y: asRange(s.y, null) ? scaleR(asRange(s.y)) : undefined })) };
    const g2 = buildGraph(spec2);
    cur.spec = spec2; cur.g = g2;
    // update the drawn data and the axis ranges in place (rebuilding the 3D scene is slow and resets dragging)
    const idx = g2.data.map((_, k) => k);
    const pick = key => g2.data.map(tr => tr[key] === undefined ? null : tr[key]);
    const back = zf === 1; // at the start: the axes fit themselves again where the question didn't set them
    const rng = (key, has, r) => back && !has ? { [`scene.${key}.autorange`]: true } : { [`scene.${key}.range`]: r };
    Plotly.update(plot, { x: pick('x'), y: pick('y'), z: pick('z') }, {
      ...rng('xaxis', !!spec.x, spec2.x), ...rng('yaxis', !!spec.y, spec2.y), ...(spec2.z ? { 'scene.zaxis.range': spec2.z } : { 'scene.zaxis.autorange': true }) }, idx);
    const cones = g2.data.map((t, k) => t.type === 'cone' ? k : -1).filter(k => k >= 0);
    if (cones.length) Plotly.restyle(plot, { u: cones.map(k => g2.data[k].u), v: cones.map(k => g2.data[k].v), w: cones.map(k => g2.data[k].w), customdata: cones.map(k => g2.data[k].customdata || null) }, cones);
  };
  const zoom3d = f => {
    if (zoomLocked) { const e = plot.layout.scene.camera.eye; Plotly.relayout(plot, { 'scene.camera.eye': { x: e.x * f, y: e.y * f, z: e.z * f } }); return; }
    zf = Math.min(1000, Math.max(0.001, zf * f));
    if (!rebuildQueued) rebuildQueued = setTimeout(rebuild3d, 16);
  };
  const zoom2d = f => {
    const xr = plot.layout.xaxis.range, yr = plot.layout.yaxis.range;
    const mid = r => (r[0] + r[1]) / 2, half = r => (r[1] - r[0]) / 2 * f;
    Plotly.relayout(plot, { 'xaxis.range': [mid(xr) - half(xr), mid(xr) + half(xr)], 'yaxis.range': [mid(yr) - half(yr), mid(yr) + half(yr)] });
  };
  const VIEWS = { top: { eye: { x: 0, y: 0, z: 1.2 }, up: { x: 0, y: 1, z: 0 } }, front: { eye: { x: 0, y: -1.2, z: 0 }, up: { x: 0, y: 0, z: 1 } }, side: { eye: { x: 1.2, y: 0, z: 0 }, up: { x: 0, y: 0, z: 1 } } };
  const seg = h('div', { class: 'graph-seg', role: 'group', 'aria-label': 'View' });
  // Top / Front / Side: a 2D slice graph (z = c, y = c, x = c) or, with "slice": false, the 3D view locked to that side
  // slicing only means something when there's a surface to cut; without one, Top/Front/Side just turn the graph
  const canSlice = (spec.surfaces || []).length > 0;
  let sliceOn = canSlice && (spec.slice ?? spec.slices) !== false;
  const sliceVal = {}, sliceVar = h('span', { class: 'gs-var' }, 'z');
  const sliceIn = h('input', { type: 'text', class: 'ga-in gs-in', 'aria-label': 'Slice value', spellcheck: 'false', title: 'Where to slice. Type a number, or use ↑ ↓' });
  const sliceRange = h('input', { type: 'range', class: 'gs-range', 'aria-label': 'Move the slice', title: 'Drag to move the slice' });
  const rangeMin = h('span', { class: 'gs-end-lab' }), rangeMax = h('span', { class: 'gs-end-lab' });
  // the filled part of the track follows the handle
  const fillRange = () => { const a = Number(sliceRange.min), b = Number(sliceRange.max), v = Number(sliceRange.value); sliceRange.style.setProperty('--p', `${b > a ? ((v - a) / (b - a)) * 100 : 0}%`); };
  // play: sweep the slice from one number to another (swap to go the other way)
  const sliceCfg = spec.slice && typeof spec.slice === 'object' ? spec.slice : {};
  const sweep = {}; // per view: { from, to }
  const fromIn = h('input', { type: 'text', class: 'ga-in gs-end', 'aria-label': 'Play from', spellcheck: 'false' });
  const toIn = h('input', { type: 'text', class: 'ga-in gs-end', 'aria-label': 'Play to', spellcheck: 'false' });
  const playBtn = h('button', { type: 'button', class: 'btn btn-sm gs-play', title: 'Play: move the slice from the first number to the second' }, icon('play', 14), 'Play');
  const SPEEDS = [{ n: 1, secs: 8, title: 'Slow' }, { n: 2, secs: 4, title: 'Normal speed' }, { n: 3, secs: 2, title: 'Fast' }];
  let speed = SPEEDS[1];
  const speedSeg = h('div', { class: 'gs-speed', role: 'group', 'aria-label': 'Speed' });
  for (const sp of SPEEDS) {
    const b = h('button', { type: 'button', class: 'gs-speed-btn' + (sp === speed ? ' on' : ''), title: sp.title, 'aria-label': sp.title }, icon(`speed${sp.n}`, 16));
    b.onclick = () => { speed = sp; speedSeg.querySelectorAll('button').forEach(x => x.classList.toggle('on', x === b)); if (playing) restartClock(); };
    speedSeg.append(b);
  }
  const swapBtn = h('button', { type: 'button', class: 'icon-btn ghost graph-btn gs-swap', title: 'Swap: play the other way', 'aria-label': 'Swap direction' }, icon('swap', 16));
  const sliceBox = h('div', { class: 'graph-slicebar', hidden: true },
    h('span', { class: 'gs-main' }, sliceVar, h('span', { class: 'gs-eq' }, '='), sliceIn),
    h('span', { class: 'gs-track' }, rangeMin, sliceRange, rangeMax),
    h('span', { class: 'gs-play-wrap' }, playBtn, speedSeg, h('span', { class: 'gs-lab' }, 'from'), fromIn, swapBtn, h('span', { class: 'gs-lab' }, 'to'), toIn));
  const sliceBtn = h('button', { type: 'button', class: 'graph-seg-btn graph-slice-toggle', hidden: true }, '2D Slice');
  const setSliceBtn = () => { sliceBtn.classList.toggle('on', sliceOn); sliceBtn.setAttribute('aria-pressed', String(sliceOn));
    sliceBtn.title = sliceOn ? 'Showing a flat 2D slice. Click to turn the 3D graph to this side instead' : 'Showing the 3D graph from this side. Click for a flat 2D slice'; };
  setSliceBtn();
  sliceBtn.onclick = () => { sliceOn = !sliceOn; setSliceBtn(); setView(curView); };
  const holder = h('div', { class: 'graph-slice-holder', hidden: true });
  let sliceView = null, sliceRanges = null, sliceTimer = 0;
  const stageEl = box.querySelector('.graph-stage'), footEl = box.querySelector('.graph-foot');
  const makeSlice = () => { const sp = sliceSpec(cur.spec, sliceView, sliceVal[sliceView], sliceRanges); return fitOn ? fitSlice(sp) : sp; };
  // a new slice value swaps the lines in place; a new view (or no graph yet) builds the slice graph
  const showSlice = (opts = {}) => {
    if (!sliceView) return;
    const sp = makeSlice();
    const nb = holder.querySelector('.graph-box');
    if (!opts.fresh && nb && nb._graph && nb._graph.update && nb._graph.update(sp, { setRange: fitOn || opts.setRange })) return;
    const pre = h('pre', null, JSON.stringify(sp)); pre.dataset.lang = 'graph';
    holder.replaceChildren(pre);
    mountGraph(pre);
    const nb2 = holder.querySelector('.graph-box'); if (nb2) nb2.classList.add('graph-nested');
  };
  // while the slider moves or it plays: at most once a frame
  let liveQueued = false;
  const liveSlice = () => {
    if (liveQueued) return;
    liveQueued = true;
    soon(() => { liveQueued = false; showSlice(); });
  };
  // the slider runs between the two play numbers
  const sliderR = () => { const w = sweep[sliceView]; return w && w.from !== w.to ? [Math.min(w.from, w.to), Math.max(w.from, w.to)] : sliceRanges[SLICE_AXIS[sliceView]]; };
  const syncRange = () => {
    const r = sliderR();
    sliceRange.min = String(r[0]); sliceRange.max = String(r[1]); sliceRange.step = String((r[1] - r[0]) / 400);
    sliceRange.value = String(sliceVal[sliceView]);
    rangeMin.textContent = niceNum(r[0]); rangeMax.textContent = niceNum(r[1]);
    fillRange();
  };
  sliceRange.addEventListener('input', () => {
    const r = sliderR(), v = Number(sliceRange.value);
    const nice = niceX(v, (r[1] - r[0]) / 120); // settles on whole numbers and simple fractions as it passes them
    sliceVal[sliceView] = nice ?? Math.round(v * 1000) / 1000;
    sliceIn.value = gInput(sliceVal[sliceView]); sliceIn.classList.remove('bad');
    fillRange(); liveSlice();
  });
  sliceRange.addEventListener('change', () => liveSlice());
  const readNum = el => { const t = el.value.trim().replace(/π/g, 'pi').replace(/−/g, '-'); let v = null; try { v = t ? graphFn(t, [])({}) : null; } catch { v = null; } el.classList.toggle('bad', v === null); return v; };
  const syncSweep = () => { const w = sweep[sliceView]; fromIn.value = gInput(w.from); toIn.value = gInput(w.to); };
  for (const [el, k] of [[fromIn, 'from'], [toIn, 'to']]) {
    el.addEventListener('input', () => { const v = readNum(el); if (v !== null && sliceView) { sweep[sliceView][k] = v; syncRange(); } });
    el.addEventListener('keydown', e => { e.stopPropagation(); if (e.key === 'Enter') el.blur(); });
  }
  swapBtn.onclick = () => { const w = sweep[sliceView]; [w.from, w.to] = [w.to, w.from]; syncSweep(); syncRange(); };
  // Play is timed by the clock, so it finishes on time even if the window is busy
  let playing = 0, clock = null;
  const restartClock = () => { const w = sweep[sliceView]; clock = { t0: performance.now(), v0: sliceVal[sliceView], w, rate: Math.abs(w.to - w.from) / (speed.secs * 1000) }; };
  const stopPlay = () => {
    if (!playing) return;
    clearInterval(playing); playing = 0;
    playBtn.replaceChildren(icon('play', 14), 'Play'); playBtn.classList.remove('on');
  };
  playBtn.onclick = () => {
    if (playing) { stopPlay(); return; }
    const w = sweep[sliceView]; if (!w || w.from === w.to) return;
    const dir = Math.sign(w.to - w.from);
    // start again from the beginning unless we're part way along
    const v = sliceVal[sliceView];
    if ((v - w.from) * dir < 0 || (v - w.to) * dir >= -1e-12) sliceVal[sliceView] = w.from;
    restartClock();
    playBtn.replaceChildren(icon('pause', 14), 'Pause'); playBtn.classList.add('on');
    playing = setInterval(() => {
      if (!sliceView || !plot.isConnected) { stopPlay(); return; }
      const { t0, v0, w: ww, rate } = clock, d = Math.sign(ww.to - ww.from);
      let v = v0 + d * rate * (performance.now() - t0);
      const done = (v - ww.to) * d >= 0;
      if (done) v = ww.to;
      sliceVal[sliceView] = Math.round(v * 1e9) / 1e9;
      sliceIn.value = gInput(sliceVal[sliceView]); sliceRange.value = String(sliceVal[sliceView]);
      fillRange(); liveSlice();
      if (done) stopPlay();
    }, 33);
  };
  sliceRange.addEventListener('keydown', e => e.stopPropagation());
  const setSliding = on => {
    stageEl.hidden = footEl.hidden = on; pinList.hidden = on || !pins.length; holder.hidden = !on; sliceBox.hidden = !on;
    for (const b of tools.querySelectorAll(':scope > .graph-btn')) b.hidden = b === fitBtn ? !on : on || (b === clearBtn && !pins.length);
    if (!on) { stopPlay(); holder.replaceChildren(); sliceView = null; fitOn = false; setFitTitle(); }
  };
  const setView = v => {
    curView = v;
    box.querySelector('.graph-head').querySelectorAll('button[data-v]').forEach(b => b.classList.toggle('on', b.dataset.v === v));
    const V = VIEWS[v];
    sliceBtn.hidden = !V || !canSlice;
    if ((V && sliceOn) || v === 'field') {
      const L = plot._fullLayout.scene;
      sliceRanges = { x: L.xaxis.range.slice(), y: L.yaxis.range.slice(), z: L.zaxis.range.slice() };
      for (const k of ['x', 'y', 'z']) Object.freeze(sliceRanges[k]);
      const ax = SLICE_AXIS[v], r = sliceRanges[ax];
      const own = ax === 'z' || !sliceCfg[ax] ? sliceCfg : sliceCfg[ax]; // "slice": { "at": 1, "from": -2, "to": 2 } (or per axis: { "x": {…} })
      if (sliceVal[v] === undefined) sliceVal[v] = typeof own.at === 'number' ? own.at : r[0] <= 0 && r[1] >= 0 ? 0 : Number(gInput((r[0] + r[1]) / 2));
      const step = 10 ** Math.floor(Math.log10(Math.max(1e-9, r[1] - r[0]))) / 10; // tidy ends: -44.83 -> -45
      const tidy = (x, up) => +((up ? Math.ceil : Math.floor)(x / step - 1e-9) * step).toPrecision(12);
      if (!sweep[v]) sweep[v] = { from: typeof own.from === 'number' ? own.from : tidy(r[0], false), to: typeof own.to === 'number' ? own.to : tidy(r[1], true) };
      sliceView = v; sliceVar.textContent = ax; sliceIn.value = gInput(sliceVal[v]);
      zoomLocked = false; setLockTitle();
      setSliding(true); syncRange(); syncSweep(); showSlice({ fresh: true });
      return;
    }
    setSliding(false);
    if (V) zoomLocked = false;
    setLockTitle();
    const k = V ? { top: 2, front: 1, side: 0 }[v] : -1;
    const done = Plotly.relayout(plot, {
      ...(V ? { 'scene.camera': { eye: V.eye, up: V.up, center: { x: 0, y: 0, z: 0 }, projection: { type: 'orthographic' } }, 'scene.dragmode': 'pan' }
        : { 'scene.camera': { ...JSON.parse(JSON.stringify(CAM_HOME)), up: { x: 0, y: 0, z: 1 }, projection: { type: 'perspective' } }, 'scene.dragmode': 'turntable' }),
      'scene.xaxis.visible': k !== 0, 'scene.yaxis.visible': k !== 1, 'scene.zaxis.visible': k !== 2 });
    setLockTitle();
    // hide the axis you're looking straight down
    const axIdx = plot.data.map((t, i) => t.meta === 'axis' ? i : -1).filter(i => i >= 0);
    if (axIdx.length) Plotly.restyle(plot, { visible: axIdx.map(i => plot.data[i].name !== `${'xyz'[k]}-axis`) }, axIdx);
    return done;
  };
  const setViewDone = async v => { const r = setView(v); if (r && r.then) await r; };
  const stepSlice = dir => {
    const r = sliceRanges[SLICE_AXIS[sliceView]], raw = (r[1] - r[0]) / 20, mag = 10 ** Math.floor(Math.log10(raw));
    const step = [1, 2, 5, 10].map(m => m * mag).find(s => s >= raw) || raw;
    sliceVal[sliceView] = Math.round((sliceVal[sliceView] + dir * step) / step) * step;
    sliceIn.value = gInput(sliceVal[sliceView]); syncRange(); liveSlice();
  };
  sliceIn.addEventListener('keydown', e => {
    e.stopPropagation();
    if (e.key === 'ArrowUp' || e.key === 'ArrowDown') { e.preventDefault(); stepSlice(e.key === 'ArrowUp' ? 1 : -1); }
    if (e.key === 'Enter') { clearTimeout(sliceTimer); readSlice(); }
  });
  const readSlice = () => {
    const s = sliceIn.value.trim().replace(/π/g, 'pi').replace(/−/g, '-');
    let v = null; try { v = s ? graphFn(s, [])({}) : null; } catch { v = null; }
    sliceIn.classList.toggle('bad', v === null);
    if (v === null || v === sliceVal[sliceView]) return;
    sliceVal[sliceView] = v; syncRange(); liveSlice();
  };
  sliceIn.addEventListener('input', () => { clearTimeout(sliceTimer); sliceTimer = setTimeout(readSlice, 300); });
  if (g.is3d) {
    for (const [v, label, title] of [['free', '3D', 'Turn it freely'], ['top', 'Top', 'Lock the view: look down the z-axis (the x–y plane)'],
      ['front', 'Front', 'Lock the view: look along the y-axis (the x–z plane)'], ['side', 'Side', 'Lock the view: look along the x-axis (the y–z plane)'],
      // the Field view is a different kind of view, so it comes after the plain ones
      ...(spec.fieldView ? [['field', 'Field', 'The gradient field from the top, with the level curve (a slider moves the level)']] : [])]) {
      const b = h('button', { type: 'button', class: 'graph-seg-btn' + (v === 'free' ? ' on' : ''), title, onclick: () => setView(v) }, label);
      b.dataset.v = v; seg.append(b);
    }
    setLockTitle();
    seg.append(sliceBtn);
    tools.prepend(seg);
    box.querySelector('.graph-head').after(sliceBox);
    stageEl.after(holder);
    tools.append(lockBtn, fitBtn);
    // vector field cones: solid or see-through
    const coneIdx = g.data.map((t, k) => (t.type === 'cone' && t.meta === 'field') || t.meta === 'fieldshaft' ? k : -1).filter(k => k >= 0);
    if (coneIdx.length) {
      let faded = g.data[coneIdx[0]].opacity < 1;
      const fBtn = gBtn('eye', '', () => { faded = !faded; setF(); Plotly.restyle(plot, { opacity: coneIdx.map(k => faded ? (g.data[k].opacity < 1 ? g.data[k].opacity : 0.4) : 1) }, coneIdx); });
      const setF = () => { fBtn.classList.toggle('on', faded); fBtn.setAttribute('aria-pressed', String(faded)); fBtn.title = faded ? 'Make the vector field solid' : 'Make the vector field see-through (to see lines inside it)'; };
      fBtn.classList.add('graph-fade'); setF(); lockBtn.before(fBtn);
    }
    plot.addEventListener('wheel', e => {
      if (zoomLocked) return;
      e.preventDefault(); e.stopPropagation();
      zoom3d(Math.exp(Math.max(-60, Math.min(60, e.deltaY)) * 0.003));
    }, { capture: true, passive: false });
  }
  if (g.interactive) {
    tools.append(
      gBtn('zoomIn', 'Zoom in', () => g.is3d ? zoom3d(0.8) : zoom2d(0.8)),
      gBtn('zoomOut', 'Zoom out', () => g.is3d ? zoom3d(1.25) : zoom2d(1.25)),
      gBtn('reload', 'Reset view', async () => {
        // back to how this view starts: its own angle (3D, Top, Front or Side) and the starting zoom
        if (g.is3d) { clearTimeout(rebuildQueued); zf = 1; await setViewDone(curView); rebuild3d(); }
        else Plotly.relayout(plot, { 'xaxis.range': cur.g.xr.slice(), ...(cur.g.yr ? { 'yaxis.range': cur.g.yr.slice() } : { 'yaxis.autorange': true }) });
      }));
  }
  renderPins();

  // ---- hover: an app-style tooltip; in 2D a light crosshair that follows the mouse smoothly ----
  const tipName = h('div', { class: 'gt-name' }), tipXY = h('div', { class: 'gt-xy' }), tipExtra = h('div', { class: 'gt-t' });
  tip.append(tipName, tipXY, tipExtra);
  const traceCol = (tr, k) => tr.line?.color || (Array.isArray(tr.marker?.color) ? tr.marker.color[typeof k === 'number' ? k : 0] : tr.marker?.color) || (tr.colorscale ? tr.colorscale[1][1] : '#888');
  let hit = null; // what the pointer is on: { x, y, z?, col, name, snap?, t?, pin?, f? }
  const hideHover = () => { hit = null; tip.hidden = true; cross.v.hidden = cross.h.hidden = cross.dot.hidden = true; };
  function drawTip(px, py) {
    const coords = gCoords(hit, g.is3d);
    tip.classList.toggle('snapped', !!hit.snap);
    tipName.replaceChildren(h('i', { style: { background: hit.snap ? 'var(--text)' : hit.col } }), hit.snap || hit.name || '');
    tipXY.textContent = coords;
    const extra = hit.extra ? hit.extra : /[/π]/.test(coords) ? `≈ (${(g.is3d ? [hit.x, hit.y, hit.z] : [hit.x, hit.y]).map(gRound).join(', ')})`
      : typeof hit.t === 'number' && !hit.snap ? `t = ${gRound(hit.t)}` : '';
    tipExtra.textContent = extra; tipExtra.hidden = !extra;
    tip.hidden = false;
    const W = plot.offsetWidth, H = plot.offsetHeight, tw = tip.offsetWidth, th = tip.offsetHeight;
    let x = px + 16, y = py + 16;
    if (x + tw > W - 6) x = px - tw - 16;
    if (y + th > H - 6) y = py - th - 16;
    tip.style.left = `${Math.max(6, x)}px`; tip.style.top = `${Math.max(6, y)}px`;
  }
  const soon = fn => { let done = false; const run = () => { if (!done) { done = true; fn(); } }; requestAnimationFrame(run); setTimeout(run, 40); };

  let find2d = null;
  if (!g.is3d) {
    const R = 36; // how far (px) from a line the pointer can be and still read it
    find2d = (cx, cy) => {
      const L = plot._fullLayout; if (!L || !L.xaxis || !L.yaxis) return null;
      const xa = L.xaxis, ya = L.yaxis, r = plot.getBoundingClientRect();
      const mx = cx - r.left - xa._offset, my = cy - r.top - ya._offset;
      if (mx < 0 || my < 0 || mx > xa._length || my > ya._length) return null;
      let best = null;
      const consider = (px, py, info, bonus = 0) => { const d = Math.hypot(px - mx, py - my) - bonus; if (d < R && (!best || d < best.d)) best = { d, px, py, ...info }; };
      plot.data.forEach((tr, i) => {
        if (tr.visible === 'legendonly' || tr.meta === 'axis' || tr.meta === 'dir' || tr.meta === 'fieldshaft' || !Array.isArray(tr.x)) return;
        if (tr.meta === 'field') {
          const fd = (cur.g.fields || []).find(f => f.i === i);
          if (fd && fd.hover) for (const [x, y, u, v] of fd.arrows) {
            const px = xa.l2p(x), py = ya.l2p(y); if (Math.abs(px - mx) > R || Math.abs(py - my) > R) continue;
            consider(px, py, { x, y, col: fd.col, name: fd.name, extra: vecInfo([u, v]), field: true }, 4);
          }
          return;
        }
        const f = cur.g.fnOf.get(i);
        if (f) { // y = f(x): work it out right where the pointer is, so it never jumps between samples
          const at = k => { const x = xa.p2l(k); if (x < f.dom[0] || x > f.dom[1]) return null; const y = f.fn({ x }); return y === null ? null : { x, y, py: ya.l2p(y) }; };
          const dist = k => { const q = at(k); return q ? Math.hypot(k - mx, q.py - my) : Infinity; };
          let bk = null, bd = Infinity;
          for (let k = mx - R; k <= mx + R; k += 2) { const d = dist(k); if (d < bd) { bd = d; bk = k; } }
          if (bk === null) return;
          let lo = bk - 2, hi = bk + 2;
          for (let it = 0; it < 16; it++) { const m1 = lo + (hi - lo) / 3, m2 = hi - (hi - lo) / 3; if (dist(m1) < dist(m2)) hi = m2; else lo = m1; }
          const k = (lo + hi) / 2, q = at(k);
          if (q) consider(k, q.py, { x: q.x, y: q.y, f, fi: i, col: traceCol(tr), name: tr.name });
        } else {
          const isPins = tr.meta === 'pins', markers = String(tr.mode || '').includes('markers');
          for (let k = 0; k < tr.x.length; k++) {
            const x = tr.x[k], y = tr.y[k]; if (typeof x !== 'number' || typeof y !== 'number') continue;
            const px = xa.l2p(x), py = ya.l2p(y); if (Math.abs(px - mx) > R || Math.abs(py - my) > R) continue;
            consider(px, py, { x, y, col: traceCol(tr, k), name: isPins ? (pins[k]?.name || 'Saved point') : (Array.isArray(tr.text) && tr.text[k]) || tr.name, onLine: !isPins && !markers ? tr.name : undefined, ci: i,
              t: tr.customdata ? tr.customdata[k] : undefined, pin: isPins ? k : undefined }, markers ? 10 : 0);
          }
        }
      });
      if (best && typeof best.t === 'number' && !best.extra) {
        const cv = cur.g.curveOf && cur.g.curveOf.get(best.ci), fd = (cur.g.fields || []).find(f => f.hover);
        if (cv && fd) {
          const t = best.t, h = 1e-5, e = { x: best.x, y: best.y };
          const u = fd.F.fx(e), v = fd.F.fy(e), dx = (cv.fx({ t: t + h }) - cv.fx({ t: t - h })) / (2 * h), dy = (cv.fy({ t: t + h }) - cv.fy({ t: t - h })) / (2 * h);
          if (u !== null && v !== null && Number.isFinite(dx + dy)) { const r = q => String(gRound(q)).replace('-', '−'); best.extra = `t = ${r(t)}\nF = ⟨${r(u)}, ${r(v)}⟩ · F·r′(t) = ${r(u * dx + v * dy)}`; }
        }
      }
      if (!best || best.pin !== undefined || best.extra) return best;
      // a crossing or intercept right by the pointer wins
      let sb = null, sd = 9;
      for (const s of cur.g.snaps || []) { const d = Math.hypot(xa.l2p(s.x) - mx, ya.l2p(s.y) - my); if (d < sd) { sd = d; sb = s; } }
      if (sb) return { ...best, x: sb.x, y: sb.y, px: xa.l2p(sb.x), py: ya.l2p(sb.y), snap: sb.label };
      // a very light pull (a few pixels) to exact values like 1, 1/2, 1/4, 1/3 or π/4
      if (best.f) {
        const upp = Math.abs(xa.p2l(1) - xa.p2l(0));
        const nx = niceX(best.x, 3 * upp, 1.5 * upp);
        if (nx !== null && nx >= best.f.dom[0] && nx <= best.f.dom[1]) { const ny = best.f.fn({ x: nx }); if (ny !== null) return { ...best, x: nx, y: ny, px: xa.l2p(nx), py: ya.l2p(ny) }; }
      }
      return best;
    };
    let mv = null, queued = false;
    plot.addEventListener('mousemove', e => {
      if (e.buttons) { hideHover(); return; }
      mv = e;
      if (queued) return;
      queued = true;
      soon(() => {
        queued = false;
        if (!mv || !plot.isConnected) return;
        const found = find2d(mv.clientX, mv.clientY);
        if (!found) { hideHover(); return; }
        hit = found;
        const L = plot._fullLayout, xa = L.xaxis, ya = L.yaxis;
        const px = found.px + xa._offset, py = found.py + ya._offset;
        Object.assign(cross.v.style, { left: `${px}px`, top: `${ya._offset}px`, height: `${ya._length}px` });
        Object.assign(cross.h.style, { top: `${py}px`, left: `${xa._offset}px`, width: `${xa._length}px` });
        Object.assign(cross.dot.style, { left: `${px}px`, top: `${py}px`, borderColor: found.snap ? 'var(--text)' : found.col });
        cross.v.hidden = cross.h.hidden = cross.dot.hidden = false;
        drawTip(px, py);
      });
    });
    plot.addEventListener('mouseleave', () => { mv = null; hideHover(); });
  } else {
    // the same hover dot as 2D: near a curve (on screen, so it works at any zoom) it snaps to the exact point on it
    const SNAP = 24;
    let snapOn = false;
    const dot3 = q => { Object.assign(cross.dot.style, { left: `${q[0]}px`, top: `${q[1]}px`, borderColor: hit.col }); cross.dot.hidden = false; };
    const snapCurve = (mx, my) => {
      const pr = pinProjector(); if (!pr || !cur.g.curveOf) return false;
      let best = null;
      for (const [i, f] of cur.g.curveOf) {
        const tr = plot.data[i]; if (!tr || tr.visible === 'legendonly' || !Array.isArray(tr.customdata)) continue;
        const ts = tr.customdata, at = t => { const x = f.fx({ t }), y = f.fy({ t }), z = f.fz ? f.fz({ t }) : 0; return x === null || y === null || z === null ? null : { x, y, z }; };
        let bk = -1, bd = Infinity;
        for (let k = 0; k < ts.length; k++) {
          const q = pr({ x: tr.x[k], y: tr.y[k], z: tr.z[k] }); if (!q) continue;
          const d = (q[0] - mx) ** 2 + (q[1] - my) ** 2; if (d < bd) { bd = d; bk = k; }
        }
        if (bk < 0) continue;
        const lo = ts[Math.max(0, bk - 1)], hi = ts[Math.min(ts.length - 1, bk + 1)];
        for (let j = 0; j <= 40; j++) { // the exact point between the drawn samples
          const t = lo + (hi - lo) * j / 40, P = at(t); if (!P) continue;
          const q = pr(P); if (!q) continue;
          const d = Math.hypot(q[0] - mx, q[1] - my);
          if (!best || d < best.d) best = { d, t, ...P, q, i, tr };
        }
      }
      if (!best || best.d > SNAP) return false;
      hit = { x: best.x, y: best.y, z: best.z, t: best.t, col: traceCol(best.tr), name: best.tr.name, onLine: best.tr.name };
      dot3(best.q); drawTip(best.q[0], best.q[1]);
      return true;
    };
    // every redraw (dragging, zooming, Top/Front/Side): put the dot and tooltip back on the same 3D point
    follow3d = () => {
      if (!hit || hit.z === undefined || (tip.hidden && cross.dot.hidden)) return;
      const pr = pinProjector(); const q = pr && pr(hit);
      if (!q) { hideHover(); return; }
      if (!cross.dot.hidden) Object.assign(cross.dot.style, { left: `${q[0]}px`, top: `${q[1]}px` });
      drawTip(q[0], q[1]);
    };
    plot.addEventListener('mousemove', e => {
      if (e.buttons) return;
      const r = plot.getBoundingClientRect(), on = snapCurve(e.clientX - r.left, e.clientY - r.top);
      if (!on && snapOn) hideHover();
      snapOn = on;
    });
    plot.on('plotly_unhover', () => { if (!snapOn) hideHover(); });
    plot.on('plotly_hover', ev => {
      if (snapOn || (ev.event && ev.event.buttons)) return; // a curve near the pointer wins
      const p = ev.points && ev.points[0]; if (!p || !plot.isConnected || p.data.meta === 'axis') return;
      const tr = p.data, k = p.pointNumber, isPins = tr.meta === 'pins';
      let fv = '';
      if (tr.meta === 'dir') { hideHover(); return; }
      if (tr.type === 'cone') {
        const fd = (cur.g.fields || []).find(f => f.i === p.curveNumber);
        if (!fd || !fd.hover || typeof k !== 'number') { hideHover(); return; }
        const cd = tr.customdata[k]; fv = vecInfo(cd.slice(0, 3));
        hit = { x: cd[3], y: cd[4], z: cd[5], col: traceCol(tr, k), name: tr.name, extra: fv, field: true };
        const e = ev.event || {}, r = plot.getBoundingClientRect();
        drawTip((e.clientX ?? r.left + r.width / 2) - r.left, (e.clientY ?? r.top + 40) - r.top);
        return;
      }
      if (tr.meta === 'fieldshaft') { hideHover(); return; }
      hit = { x: p.x, y: p.y, z: p.z, col: traceCol(tr, k), name: isPins ? (pins[k]?.name || 'Saved point') : (Array.isArray(tr.text) && typeof k === 'number' && tr.text[k]) || tr.name,
        t: tr.customdata && typeof k === 'number' ? tr.customdata[k] : undefined, pin: isPins ? k : undefined, extra: fv || undefined };
      const e = ev.event || {}, r = plot.getBoundingClientRect();
      cross.dot.hidden = true; // surfaces and points keep the plain tooltip
      drawTip((e.clientX ?? r.left + r.width / 2) - r.left, (e.clientY ?? r.top + 40) - r.top);
    });
    plot.addEventListener('mouseleave', () => { snapOn = false; hideHover(); });
  }

  // ---- click to save a point (or click a saved one to remove it). Holding to drag or turn never saves. ----
  function addPin(p) {
    let k = pins.length + 1; while (pins.some(q => q.name === `P${k}`)) k++;
    pins.push({ ...p, name: p.name || `P${k}`, color: GRAPH_COLORS[(pins.length + 3) % GRAPH_COLORS.length] });
  }
  function togglePin(q) {
    const near = (a, b) => Math.abs(a - b) < 1e-9;
    const at = q.pin !== undefined ? q.pin : pins.findIndex(p => near(p.x, q.x) && near(p.y, q.y) && (!g.is3d || near(p.z, q.z)));
    if (at >= 0) pins.splice(at, 1); else addPin(markOn({ x: q.x, y: q.y, ...(g.is3d ? { z: q.z } : {}), ...(q.onLine ? { onLine: q.onLine } : {}) }, q.fi));
    hideHover();
    setTimeout(redraw, 0);
  }
  let down = null;
  plot.addEventListener('pointerdown', e => {
    // 2D: what's right under the pointer now; 3D: what the hover last showed
    const under = find2d ? find2d(e.clientX, e.clientY) : hit;
    down = e.button === 0 ? { x: e.clientX, y: e.clientY, t: performance.now(), hit: under, moved: false } : null;
    tip.hidden = true;
  }, true);
  const onMove = e => { if (down && Math.hypot(e.clientX - down.x, e.clientY - down.y) > 5) down.moved = true; };
  const onUp = () => {
    const d = down; down = null;
    if (!d || d.moved || !g.savePoints || !d.hit || d.hit.field || !plot.isConnected) return; // reading an arrow never saves it
    if (performance.now() - d.t > (g.is3d ? 300 : 600)) return; // a long press is the start of a drag, not a click
    togglePin(d.hit);
  };
  window.addEventListener('pointermove', onMove, true);
  window.addEventListener('pointerup', onUp, true);

  let curveNames = () => {};
  // ---- 2D: type in a point. Give x and y follows the curve; give y and x is found on it ----
  if (!g.is3d && g.savePoints) {
    const curves = [...g.fnOf.keys()];
    const sel = h('select', { class: 'ga-curve', 'aria-label': 'Curve' }, ...curves.map(i => h('option', { value: String(i) }, g.data[i].name)), h('option', { value: '' }, 'Anywhere'));
    curveNames = () => [...sel.options].forEach(o => { if (o.value !== '' && cur.g.data[Number(o.value)]) o.textContent = cur.g.data[Number(o.value)].name; });
    const xIn = h('input', { type: 'text', class: 'ga-in', placeholder: String(spec.xLabel || 'x'), 'aria-label': String(spec.xLabel || 'x'), spellcheck: 'false' });
    const yIn = h('input', { type: 'text', class: 'ga-in', placeholder: String(spec.yLabel || 'y'), 'aria-label': String(spec.yLabel || 'y'), spellcheck: 'false' });
    const addBtn = h('button', { type: 'button', class: 'btn btn-sm ga-add' }, icon('plus', 14), 'Add');
    const msg = h('span', { class: 'ga-msg' });
    let last = 'x';
    const num = numIn;
    const toInput = gInput;
    const curF = () => sel.value === '' ? null : cur.g.fnOf.get(Number(sel.value));
    const bad = (el, why) => { el.classList.toggle('bad', !!why); msg.textContent = why || ''; };
    const solveX = xOn;
    const follow = () => {
      bad(xIn); bad(yIn);
      const f = curF(); if (!f) return;
      if (last === 'x') {
        const x = num(xIn.value); if (x === null) { if (xIn.value.trim()) bad(xIn, 'Not a number'); return; }
        const y = yOn(f, x);
        if (y === null) { bad(xIn, 'This curve has no point there'); yIn.value = ''; return; }
        yIn.value = toInput(y);
        if (!inView(x, y)) bad(xIn, 'That point is outside the graph');
      } else {
        const y = num(yIn.value); if (y === null) { if (yIn.value.trim()) bad(yIn, 'Not a number'); return; }
        const L = plot._fullLayout.xaxis.range, near = num(xIn.value) ?? (L[0] + L[1]) / 2;
        const x = solveX(f, y, near);
        if (x === null) { bad(yIn, cur.g.interactive ? 'The curve never reaches this y' : 'The curve doesn\'t reach this y inside the graph'); return; }
        xIn.value = toInput(x);
        if (!inView(x, y)) bad(yIn, 'That point is outside the graph');
      }
    };
    xIn.addEventListener('input', () => { last = 'x'; follow(); });
    yIn.addEventListener('input', () => { last = 'y'; follow(); });
    sel.addEventListener('change', follow);
    const add = () => {
      follow();
      const x = num(xIn.value), y = num(yIn.value);
      if (x === null) { bad(xIn, 'Type an x value'); return; }
      if (y === null) { bad(yIn, 'Type a y value'); return; }
      if (g.fields.length && sel.value === '') { bad(xIn, 'Pick a line to put the point on'); return; } // not loose in a vector field
      if (msg.textContent) return; // something above is wrong (not on the curve, outside the graph)
      if (!inView(x, y)) { bad(xIn, 'That point is outside the graph'); return; }
      addPin(markOn({ x, y }, sel.value === '' ? undefined : Number(sel.value))); redraw();
      xIn.value = yIn.value = ''; bad(xIn);
    };
    addBtn.onclick = add;
    for (const el of [xIn, yIn]) el.addEventListener('keydown', e => { e.stopPropagation(); if (e.key === 'Enter') add(); });
    const row = h('div', { class: 'graph-add' }, h('span', { class: 'gp-title' }, 'Add a Point'), curves.length ? sel : null,
      h('label', { class: 'ga-lab' }, String(spec.xLabel || 'x'), xIn), h('label', { class: 'ga-lab' }, String(spec.yLabel || 'y'), yIn), addBtn, msg);
    if (!curves.length) sel.value = '';
    pinList.before(row);
    if (curves.length && typeof fancySelect === 'function') fancySelect(sel);
  }

  // ---- 2D that moves: draw the curves for wherever you've moved to ----
  const resample = () => {
    const L = plot._fullLayout; if (!L || !L.xaxis) return;
    const xr = L.xaxis.range, span = xr[1] - xr[0];
    const fixedY = !L.yaxis.autorange; // with a fixed y window, draw a screen either side too so dragging shows lines straight away
    const lo = fixedY ? xr[0] - span : xr[0], hi = fixedY ? xr[1] + span : xr[1];
    const idx = [], xs = [], ys = [];
    cur.g.fnOf.forEach((f, i) => {
      const a = Math.max(lo, f.dom[0]), b = Math.min(hi, f.dom[1]);
      const X = b > a ? gRange(a, b, 1500) : [];
      idx.push(i); xs.push(X); ys.push(X.map(x => f.fn({ x })));
    });
    const yv = L.yaxis.range, ys2 = yv[1] - yv[0], ylo = fixedY ? yv[0] - ys2 : yv[0], yhi = fixedY ? yv[1] + ys2 : yv[1];
    for (const fd of cur.g.fields || []) {
      let sx = niceStep(span * fd.gap / (L.xaxis._length || 760)), sy = niceStep(ys2 * fd.gap / (L.yaxis._length || 300));
      if (cur.spec.equalAxes) sx = sy = Math.max(sx, sy);
      const a = fieldArrows(fd.F, gridIn([lo, hi], sx), gridIn([ylo, yhi], sy), sx, sy, [[Math.min(...xr), Math.max(...xr)], [Math.min(...yv), Math.max(...yv)]]);
      idx.push(fd.i); xs.push(a.x); ys.push(a.y); fd.arrows = a.arrows;
    }
    if (idx.length) Plotly.restyle(plot, { x: xs, y: ys }, idx);
    cur.g.snaps = findSnaps([...cur.g.fnOf.values()], [lo, hi], cur.spec.points || []);
  };
  if (!g.is3d && g.fields.length) resample(); // lay the arrows out for the window as drawn
  // how many arrows (or cones): few, some, lots
  if (g.fields.length) {
    const LEVELS = g.is3d ? [3, 5, 7] : [10, 18, 33], TITLES = ['Fewer arrows', 'Some arrows', 'Lots of arrows'];
    const fds = fieldsOf(spec), given = Number(fds[0] && fds[0].density);
    let lvl = given ? LEVELS.reduce((b, v, k) => Math.abs(v - given) < Math.abs(LEVELS[b] - given) ? k : b, 0) : 1;
    const seg2 = h('div', { class: 'gs-speed graph-density', role: 'group', 'aria-label': 'How many arrows' });
    LEVELS.forEach((v, k) => {
      const b = h('button', { type: 'button', class: 'gs-speed-btn' + (k === lvl ? ' on' : ''), title: TITLES[k], 'aria-label': TITLES[k] }, icon(`dens${k + 1}`, 16));
      b.onclick = () => {
        if (lvl === k) return; lvl = k;
        seg2.querySelectorAll('button').forEach(x => x.classList.toggle('on', x === b));
        for (const fd of fds) fd.density = v;
        if (g.is3d) rebuild3d();
        else { for (const fd of cur.g.fields) fd.gap = 42 * 19 / v; for (const fd of fieldsOf(cur.spec)) fd.density = v; resample(); }
      };
      seg2.append(b);
    });
    if (given === 0 || !given) for (const fd of fds) if (fd.density === undefined) fd.density = LEVELS[lvl];
    box.querySelector('.graph-foot').insertBefore(seg2, box.querySelector('.graph-hint'));
  }
  if (!g.is3d && g.interactive) plot.on('plotly_relayout', ev => { if (Object.keys(ev || {}).some(k => k.startsWith('xaxis') || k.startsWith('yaxis'))) resample(); });
  // swap in a new spec without rebuilding (slices moving): same kind of 2D graph, new lines
  let rev = 0;
  if (!g.is3d) box._graph.update = (spec2, { setRange } = {}) => {
    if (!plot.isConnected || !plot._fullLayout) return false;
    const g2 = buildGraph(spec2); cur.spec = spec2; cur.g = g2;
    const lay = plot.layout;
    const next = setRange ? { ...lay, uirevision: `r${++rev}`, xaxis: { ...lay.xaxis, range: g2.xr.slice(), autorange: false },
      yaxis: { ...lay.yaxis, ...(g2.yr ? { range: g2.yr.slice(), autorange: false } : { autorange: true }) } } : lay;
    const traces = g2.data.map((tr, i) => hiddenTr.has(i) ? { ...tr, visible: 'legendonly' } : tr);
    Plotly.react(plot, [...traces, pinMarkerTrace(pins, false)], next).then(() => { if (g2.fields.length || (g2.interactive && !setRange)) resample(); });
    const tt = box.querySelector(':scope > .graph-head .graph-title'); if (tt) tt.textContent = spec2.title || 'Graph';
    buildLegend(); curveNames();
    return true;
  };
  // keep it sized to its box; when the question changes and the graph leaves the page, free it
  let sizing = 0, lastW = plot.offsetWidth;
  const ro = new ResizeObserver(() => {
    if (!plot.isConnected) { ro.disconnect(); hideHover(); window.removeEventListener('pointermove', onMove, true); window.removeEventListener('pointerup', onUp, true); try { Plotly.purge(plot); } catch {} return; }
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

// re-colour graphs when the theme changes (keeps the view, zoom and saved points).
// Only graphs on screen are redrawn right away, one per frame; the rest update when scrolled into view,
// so switching themes on a long question with many graphs doesn't freeze the window.
function recolourGraph(box) {
  box._themeDirty = false;
  const plot = box.querySelector('.graph-plot');
  if (!box._graph || !plot || !plot.data || !plot.layout || !box.isConnected) return;
  const { spec, g } = box._graph;
  const lay = graphLayout(spec, g);
  const old = plot.layout;
  if (g.is3d && old.scene) { lay.scene.camera = old.scene.camera; lay.scene.dragmode = old.scene.dragmode; lay.scene.annotations = []; }
  else { if (old.xaxis) lay.xaxis.range = old.xaxis.range; if (old.yaxis) lay.yaxis.range = old.yaxis.range; lay.annotations = []; }
  Plotly.react(plot, plot.data, lay).then(() => axisStyle(plot));
}
const themeWatch = 'IntersectionObserver' in window ? new IntersectionObserver(entries => {
  for (const en of entries) if (en.isIntersecting) { themeWatch.unobserve(en.target); if (en.target._themeDirty) requestAnimationFrame(() => recolourGraph(en.target)); }
}, { rootMargin: '300px 0px' }) : null;
function refreshGraphThemes() {
  if (!window.Plotly) return;
  const now = [];
  document.querySelectorAll('.graph-box').forEach(box => {
    if (!box._graph) return;
    const r = box.getBoundingClientRect();
    const visible = box.offsetParent !== null && r.bottom > -100 && r.top < innerHeight + 100;
    box._themeDirty = true;
    if (visible || !themeWatch) now.push(box);
    else themeWatch.observe(box);
  });
  const next = () => { const box = now.shift(); if (!box) return; recolourGraph(box); requestAnimationFrame(next); };
  requestAnimationFrame(next);
}

// load the graph library in the background once the app has settled, so the first graph opens quickly
setTimeout(() => (window.requestIdleCallback || (f => f()))(() => loadPlotly().catch(() => {}), { timeout: 10000 }), 4000);

// Ctrl+R resets a graph's view: the one under the mouse, or else the one most in view
let lastGraphBox = null;
document.addEventListener('pointerover', e => { const b = e.target.closest && e.target.closest('.graph-box'); if (b) lastGraphBox = b; }, true);
document.addEventListener('keydown', e => {
  if (!(e.ctrlKey || e.metaKey) || e.shiftKey || e.altKey || String(e.key).toLowerCase() !== 'r') return;
  const shown = b => b.isConnected && b.offsetParent !== null;
  const boxes = [...document.querySelectorAll('.graph-box')].filter(shown);
  if (!boxes.length) return;
  e.preventDefault();
  const inView = b => { const r = b.getBoundingClientRect(); return Math.max(0, Math.min(r.bottom, innerHeight) - Math.max(r.top, 0)) * Math.max(0, Math.min(r.right, innerWidth) - Math.max(r.left, 0)); };
  let box = lastGraphBox && boxes.includes(lastGraphBox) && inView(lastGraphBox) > 0 ? lastGraphBox : null;
  if (!box) box = boxes.filter(b => !b.classList.contains('graph-nested')).sort((a, b) => inView(b) - inView(a))[0];
  // a 3D graph showing a slice resets the slice graph inside it
  const btn = [...box.querySelectorAll('.graph-btn[title="Reset view"]')].find(shown);
  if (btn) btn.click();
});
