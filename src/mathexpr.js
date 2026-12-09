// Meadow math answers: parse what a student types (plain keyboard or Unicode symbols),
// turn it into LaTeX for a live preview, and check it against the answer key by
// evaluating both at random points. Works in Node (grading) and in the renderer (preview).
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.MeadowMath = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  const FUNCS = {
    sin: Math.sin, cos: Math.cos, tan: Math.tan,
    sec: x => 1 / Math.cos(x), csc: x => 1 / Math.sin(x), cot: x => 1 / Math.tan(x),
    arcsin: Math.asin, arccos: Math.acos, arctan: Math.atan,
    arcsec: x => Math.acos(1 / x), arccsc: x => Math.asin(1 / x), arccot: x => Math.atan(1 / x),
    sinh: Math.sinh, cosh: Math.cosh, tanh: Math.tanh,
    sech: x => 1 / Math.cosh(x), csch: x => 1 / Math.sinh(x), coth: x => 1 / Math.tanh(x),
    arcsinh: Math.asinh, arccosh: Math.acosh, arctanh: Math.atanh,
    ln: Math.log, log: Math.log10, exp: Math.exp, sqrt: Math.sqrt, cbrt: Math.cbrt,
    abs: Math.abs, sign: Math.sign, floor: Math.floor, ceil: Math.ceil
  };
  const ALIASES = {
    asin: 'arcsin', acos: 'arccos', atan: 'arctan', asec: 'arcsec', acsc: 'arccsc', acot: 'arccot',
    asinh: 'arcsinh', acosh: 'arccosh', atanh: 'arctanh', arsinh: 'arcsinh', arcosh: 'arccosh', artanh: 'arctanh',
    log10: 'log', sgn: 'sign', root: 'sqrt', norm: 'norm', mag: 'norm', dot: 'dot', cross: 'cross'
  };
  const INVERSE = { sin: 'arcsin', cos: 'arccos', tan: 'arctan', sec: 'arcsec', csc: 'arccsc', cot: 'arccot', sinh: 'arcsinh', cosh: 'arccosh', tanh: 'arctanh' };
  const GREEK = {
    alpha: 'α', beta: 'β', gamma: 'γ', delta: 'δ', epsilon: 'ε', varepsilon: 'ε', zeta: 'ζ', eta: 'η', theta: 'θ', vartheta: 'θ',
    iota: 'ι', kappa: 'κ', lambda: 'λ', mu: 'μ', nu: 'ν', xi: 'ξ', rho: 'ρ', sigma: 'σ', tau: 'τ', upsilon: 'υ',
    phi: 'φ', varphi: 'φ', chi: 'χ', psi: 'ψ', omega: 'ω',
    Gamma: 'Γ', Delta: 'Δ', Theta: 'Θ', Lambda: 'Λ', Xi: 'Ξ', Sigma: 'Σ', Phi: 'Φ', Psi: 'Ψ', Omega: 'Ω'
  };
  const GREEK_TEX = {};
  for (const [name, ch] of Object.entries(GREEK)) if (!GREEK_TEX[ch]) GREEK_TEX[ch] = '\\' + name;
  GREEK_TEX['ϑ'] = '\\vartheta'; GREEK_TEX['ϕ'] = '\\phi'; GREEK_TEX['ϵ'] = '\\epsilon';
  const SPECIAL_FUNCS = new Set(['norm', 'dot', 'cross']);
  const WORDS = [...Object.keys(FUNCS), ...Object.keys(ALIASES), ...Object.keys(GREEK), 'pi', 'inf', 'infinity', 'infty']
    .sort((a, b) => b.length - a.length);

  const SUP = { '⁰': '0', '¹': '1', '²': '2', '³': '3', '⁴': '4', '⁵': '5', '⁶': '6', '⁷': '7', '⁸': '8', '⁹': '9', '⁺': '+', '⁻': '-', 'ⁿ': 'n', 'ˣ': 'x', 'ʸ': 'y', 'ᶻ': 'z', 'ᵗ': 't', '⁽': '(', '⁾': ')' };
  const SUB = { '₀': '0', '₁': '1', '₂': '2', '₃': '3', '₄': '4', '₅': '5', '₆': '6', '₇': '7', '₈': '8', '₉': '9', 'ₓ': 'x', 'ᵢ': 'i', 'ⱼ': 'j', 'ₙ': 'n' };
  const FRACS = { '½': '(1/2)', '⅓': '(1/3)', '⅔': '(2/3)', '¼': '(1/4)', '¾': '(3/4)', '⅕': '(1/5)', '⅙': '(1/6)', '⅛': '(1/8)' };
  const UNIT_I = '', UNIT_J = '', UNIT_K = '';

  function normalize(s) {
    s = String(s ?? '').normalize('NFC');
    s = s.replace(/î|î/g, UNIT_I).replace(/ĵ|ĵ/g, UNIT_J).replace(/k̂/g, UNIT_K)
      .replace(/[⃗̂̅̄]/g, '');            // combining arrows/hats/bars: ignore
    s = s.replace(/[−–—‐]/g, '-').replace(/[⋅∙•]/g, '·').replace(/[✕⨯]/g, '×').replace(/÷/g, '/')
      .replace(/[〈⟨]/g, '⟨').replace(/[〉⟩]/g, '⟩').replace(/ℯ/g, 'e').replace(/∞/g, 'inf')
      .replace(/[ϑ]/g, 'θ').replace(/[ϕ]/g, 'φ').replace(/[ϵ]/g, 'ε')
      .replace(/\*\*/g, '^').replace(/\\cdot|\\times/g, m => (m === '\\cdot' ? '·' : '×'))
      .replace(/\\(left|right)\b/g, '').replace(/\\([A-Za-z]+)/g, '$1');      // tolerate a little LaTeX
    for (const [k, v] of Object.entries(FRACS)) s = s.split(k).join(v);
    // a superscript number right before √ (not after a number or letter) is the root's index: ⁵√32 = 2
    s = s.replace(/(^|[^A-Za-z0-9)\]}⟩!.π°'_⁰¹²³⁴⁵⁶⁷⁸⁹])([⁰¹²³⁴⁵⁶⁷⁸⁹]+)√/g, (m, pre, d) => pre + '' + [...d].map(c => SUP[c]).join('') + '');
    // superscript runs -> ^(...)
    s = s.replace(/[⁰¹²³⁴⁵⁶⁷⁸⁹⁺⁻ⁿˣʸᶻᵗ⁽⁾]+/g, m => '^(' + [...m].map(c => SUP[c]).join('') + ')');
    // subscript runs -> _digits (part of a variable name)
    s = s.replace(/[₀₁₂₃₄₅₆₇₈₉ₓᵢⱼₙ]+/g, m => '_' + [...m].map(c => SUB[c]).join(''));
    return s;
  }

  // ------------------------------------------------------------------ tokens
  const isLetter = c => /[A-Za-zͰ-Ͽ]/.test(c);
  function tokenize(src, knownVars) {
    const s = normalize(src);
    const out = [];
    let i = 0;
    const multi = [...knownVars].filter(v => v.length > 1).sort((a, b) => b.length - a.length);
    while (i < s.length) {
      const c = s[i];
      if (/\s/.test(c)) { i++; continue; }
      if (/[0-9.]/.test(c)) {
        const m = s.slice(i).match(/^(\d+\.?\d*|\.\d+)/);
        if (!m) throw new Error(`I can't read "${c}" here`);
        out.push({ t: 'num', v: Number(m[1]), s: m[1] }); i += m[1].length; continue;
      }
      if (c === UNIT_I || c === UNIT_J || c === UNIT_K) { out.push({ t: 'unit', n: c === UNIT_I ? 'i' : c === UNIT_J ? 'j' : 'k' }); i++; continue; }
      if (isLetter(c)) {
        let j = i; while (j < s.length && isLetter(s[j])) j++;
        const run = s.slice(i, j);
        let p = 0;
        while (p < run.length) {
          const rest = run.slice(p);
          const v = multi.find(w => rest.startsWith(w));
          const w = v || WORDS.find(x => rest.startsWith(x));
          const word = w || rest[0];
          p += word.length;
          let name = word;
          if (ALIASES[name]) name = ALIASES[name];
          if (v) out.push({ t: 'id', n: v });
          else if (FUNCS[name] || SPECIAL_FUNCS.has(name)) out.push({ t: 'fn', n: name });
          else if (name === 'pi') out.push({ t: 'const', n: 'pi' });
          else if (name === 'inf' || name === 'infinity' || name === 'infty') out.push({ t: 'const', n: 'inf' });
          else if (GREEK[name]) out.push({ t: 'id', n: GREEK[name] });
          else if (name === 'π') out.push({ t: 'const', n: 'pi' });
          else out.push({ t: 'id', n: name });
        }
        i = j;
        // subscript like x_1 / x_12 belongs to the last variable
        const sub = s.slice(i).match(/^_\{?(\w+)\}?/);
        if (sub && out.length && out[out.length - 1].t === 'id') { out[out.length - 1].n += '_' + sub[1]; i += sub[0].length; }
        continue;
      }
      if (c === '') { const j = s.indexOf('', i); out.push({ t: 'root', v: '√', deg: +s.slice(i + 1, j) }); i = j + 1; continue; }
      const map = {
        '+': 'op', '-': 'op', '*': 'op', '/': 'op', '^': 'op', '·': 'op', '×': 'op', '!': 'op', '°': 'op', '=': 'op',
        '(': 'lp', '[': 'lp', '{': 'lp', ')': 'rp', ']': 'rp', '}': 'rp', '⟨': 'la', '<': 'la', '⟩': 'ra', '>': 'ra',
        ',': 'comma', '|': 'bar', '‖': 'dbar', '√': 'root', '∛': 'root', '∜': 'root'
      };
      if (map[c]) {
        const tok = { t: map[c], v: c };
        if (c === '∛') tok.deg = 3; else if (c === '∜') tok.deg = 4; else if (c === '√') tok.deg = 2;
        out.push(tok); i++; continue;
      }
      const hint = '∫∬∭∮∂∇∑∏'.includes(c) ? ' Type the final result instead of the integral, derivative or sum symbol.'
        : '≤≥≠≈∈⊂∪∩'.includes(c) ? ' Math answers can only be an expression, a vector, or an equation with "=".' : '';
      throw new Error(`"${c}" can't be used in a math answer.${hint}`);
    }
    return out;
  }

  // ------------------------------------------------------------------ parser
  function parse(src, opts = {}) {
    const known = new Set(opts.vars || []);
    const toks = tokenize(src, known);
    if (!toks.length) throw new Error('Empty answer');
    let p = 0;
    let barDepth = 0, normDepth = 0;
    const peek = () => toks[p];
    const isOp = (v) => peek() && peek().t === 'op' && peek().v === v;
    const expect = (t, msg) => { if (!peek() || peek().t !== t) throw new Error(msg); return toks[p++]; };

    function equation() {
      const a = sum();
      if (isOp('=')) { p++; const b = sum(); if (isOp('=')) throw new Error('Only one "=" is allowed'); return { t: 'eq', a, b }; }
      return a;
    }
    function sum() {
      let a = term();
      while (peek() && peek().t === 'op' && (peek().v === '+' || peek().v === '-')) {
        const op = toks[p++].v; a = { t: 'bin', op, a, b: term() };
      }
      return a;
    }
    const startsAtom = tk => tk && (tk.t === 'num' || tk.t === 'id' || tk.t === 'const' || tk.t === 'fn' || tk.t === 'unit' || tk.t === 'lp' || tk.t === 'la' || tk.t === 'root' || (tk.t === 'dbar' && normDepth === 0) || (tk.t === 'bar' && barDepth === 0));
    function term() {
      let a = unary();
      for (;;) {
        const tk = peek();
        if (tk && tk.t === 'op' && ['*', '/', '·', '×'].includes(tk.v)) { p++; a = { t: 'bin', op: tk.v, a, b: unary() }; }
        else if (startsAtom(tk)) a = { t: 'bin', op: '*', implicit: true, a, b: power() };
        else return a;
      }
    }
    function unary() {
      if (isOp('-')) { p++; return { t: 'neg', a: unary() }; }
      if (isOp('+')) { p++; return unary(); }
      return power();
    }
    function power() {
      const base = postfix();
      if (isOp('^')) { p++; return { t: 'bin', op: '^', a: base, b: unary() }; }
      return base;
    }
    function postfix() {
      let a = primary();
      while (peek() && peek().t === 'op' && (peek().v === '!' || peek().v === '°')) {
        a = toks[p++].v === '!' ? { t: 'fact', a } : { t: 'bin', op: '*', a, b: { t: 'bin', op: '/', a: { t: 'const', n: 'pi' }, b: { t: 'num', v: 180, s: '180' } }, deg: true };
      }
      return a;
    }
    function group(closeT, what) {
      const items = [equationless()];
      while (peek() && peek().t === 'comma') { p++; items.push(equationless()); }
      expect(closeT, `Missing ${what}`);
      return items;
    }
    function equationless() { const e = sum(); return e; }
    function primary() {
      const tk = peek();
      if (!tk) throw new Error('The answer ends too early');
      if (tk.t === 'num') { p++; return { t: 'num', v: tk.v, s: tk.s }; }
      if (tk.t === 'const') { p++; return { t: 'const', n: tk.n }; }
      if (tk.t === 'unit') { p++; return { t: 'unit', n: tk.n }; }
      if (tk.t === 'id') { p++; return { t: 'var', n: tk.n }; }
      if (tk.t === 'lp') {
        p++; const items = group('rp', '")"');
        return items.length === 1 ? { t: 'group', a: items[0], br: tk.v } : { t: 'tuple', items };
      }
      if (tk.t === 'la') { p++; return { t: 'tuple', items: group('ra', '"⟩"'), angle: true }; }
      if (tk.t === 'bar') { p++; barDepth++; const a = sum(); barDepth--; expect('bar', 'Missing closing "|"'); return { t: 'abs', a }; }
      if (tk.t === 'dbar') { p++; normDepth++; const a = sum(); normDepth--; expect('dbar', 'Missing closing "‖"'); return { t: 'fn', n: 'norm', args: [a] }; }
      if (tk.t === 'root') { p++; const a = tk.deg === 2 ? power() : power(); return { t: 'root', deg: tk.deg, a }; }
      if (tk.t === 'fn') {
        p++;
        let name = tk.n, pw = null;
        if (isOp('^')) {
          p++;
          const e = postfixNoCall();
          if (e.t === 'neg' && e.a.t === 'num' && e.a.v === 1 && INVERSE[name]) name = INVERSE[name];
          else if (e.t === 'group' && e.a.t === 'neg' && e.a.a.t === 'num' && e.a.a.v === 1 && INVERSE[name]) name = INVERSE[name];
          else pw = e;
        }
        let args;
        if (peek() && peek().t === 'lp') { p++; args = group('rp', '")"'); }
        else {
          // sin x, sin 2x, ln x y: applies to the following product
          let a = power();
          while (startsAtom(peek()) && peek().t !== 'fn') a = { t: 'bin', op: '*', implicit: true, a, b: power() };
          args = [a];
        }
        const node = { t: 'fn', n: name, args };
        return pw ? { t: 'bin', op: '^', a: node, b: pw, fnpow: true } : node;
      }
      if (tk.t === 'rp' || tk.t === 'ra') throw new Error(`Unexpected "${tk.v}"`);
      if (tk.t === 'comma') throw new Error('Unexpected ","; use ⟨a, b, c⟩ or (a, b, c) for a vector');
      throw new Error(`Unexpected "${tk.v}"`);
    }
    function postfixNoCall() {
      if (isOp('-')) { p++; return { t: 'neg', a: postfixNoCall() }; }
      const tk = peek();
      if (tk && tk.t === 'num') { p++; return { t: 'num', v: tk.v, s: tk.s }; }
      if (tk && tk.t === 'lp') { p++; const items = group('rp', '")"'); return { t: 'group', a: items[0], br: '(' }; }
      if (tk && tk.t === 'id') { p++; return { t: 'var', n: tk.n }; }
      throw new Error('Expected a power after "^"');
    }

    const tree = equation();
    if (p < toks.length) throw new Error(`Unexpected "${toks[p].v ?? toks[p].n}"`);
    return tree;
  }

  // ---------------------------------------------------------------- evaluate
  const isVec = v => Array.isArray(v);
  function vecOp(a, b, f) {
    const n = Math.max(a.length, b.length);
    const out = [];
    for (let i = 0; i < n; i++) out.push(f(a[i] ?? 0, b[i] ?? 0));
    return out;
  }
  function fact(n) {
    if (n < 0 || !Number.isInteger(n)) return gamma(n + 1);
    let r = 1; for (let i = 2; i <= n; i++) r *= i; return r;
  }
  function gamma(z) {
    if (z < 0.5) return Math.PI / (Math.sin(Math.PI * z) * gamma(1 - z));
    z -= 1;
    const g = 7, c = [0.99999999999980993, 676.5203681218851, -1259.1392167224028, 771.32342877765313, -176.61502916214059, 12.507343278686905, -0.13857109526572012, 9.9843695780195716e-6, 1.5056327351493116e-7];
    let x = c[0]; for (let i = 1; i < g + 2; i++) x += c[i] / (z + i);
    const t = z + g + 0.5;
    return Math.sqrt(2 * Math.PI) * Math.pow(t, z + 0.5) * Math.exp(-t) * x;
  }
  function powReal(a, b) {
    if (a < 0 && !Number.isInteger(b)) {
      // odd roots of negatives: (-8)^(1/3) = -2
      const inv = 1 / b;
      if (Math.abs(inv - Math.round(inv)) < 1e-9 && Math.round(inv) % 2 !== 0) return -Math.pow(-a, b);
    }
    return Math.pow(a, b);
  }

  function evaluate(node, env) {
    switch (node.t) {
      case 'num': return node.v;
      case 'const': return node.n === 'pi' ? Math.PI : Infinity;
      case 'unit': return node.n === 'i' ? [1, 0, 0] : node.n === 'j' ? [0, 1, 0] : [0, 0, 1];
      case 'var': {
        if (node.n in env) return env[node.n];
        if (node.n === 'e') return Math.E;
        if (env.__units && (node.n === 'i' || node.n === 'j' || node.n === 'k')) return node.n === 'i' ? [1, 0, 0] : node.n === 'j' ? [0, 1, 0] : [0, 0, 1];
        throw new Error(`Unknown variable ${node.n}`);
      }
      case 'group': return evaluate(node.a, env);
      case 'tuple': return node.items.map(x => { const v = evaluate(x, env); if (isVec(v)) throw new Error('Vectors inside vectors are not supported'); return v; });
      case 'neg': { const v = evaluate(node.a, env); return isVec(v) ? v.map(x => -x) : -v; }
      case 'abs': { const v = evaluate(node.a, env); return isVec(v) ? Math.hypot(...v) : Math.abs(v); }
      case 'fact': { const v = evaluate(node.a, env); if (isVec(v)) return NaN; return fact(v); }
      case 'root': {
        const v = evaluate(node.a, env); if (isVec(v)) return NaN;
        return node.deg === 2 ? Math.sqrt(v) : node.deg === 3 ? Math.cbrt(v) : powReal(v, 1 / node.deg);
      }
      case 'fn': {
        const args = node.args.map(a => evaluate(a, env));
        if (node.n === 'norm') { const v = args[0]; return isVec(v) ? Math.hypot(...v) : Math.abs(v); }
        if (node.n === 'dot') { const [a, b] = args; if (!isVec(a) || !isVec(b)) return NaN; return vecOp(a, b, (x, y) => x * y).reduce((s, x) => s + x, 0); }
        if (node.n === 'cross') { const [a, b] = args; return cross(a, b); }
        if (node.n === 'abs' && isVec(args[0])) return Math.hypot(...args[0]);
        if (node.n === 'log' && args.length === 2) return Math.log(args[1]) / Math.log(args[0]);
        if (node.n === 'sqrt' && args.length === 2) return powReal(args[1], 1 / args[0]);
        if (args.length !== 1) throw new Error(`${node.n} takes one input`);
        if (isVec(args[0])) return NaN;
        return FUNCS[node.n](args[0]);
      }
      case 'bin': {
        const a = evaluate(node.a, env), b = evaluate(node.b, env);
        switch (node.op) {
          case '+': case '-': {
            if (isVec(a) !== isVec(b)) return NaN;
            if (isVec(a)) return vecOp(a, b, node.op === '+' ? (x, y) => x + y : (x, y) => x - y);
            return node.op === '+' ? a + b : a - b;
          }
          case '*': case '·': {
            if (isVec(a) && isVec(b)) return node.implicit ? NaN : vecOp(a, b, (x, y) => x * y).reduce((s, x) => s + x, 0);
            if (isVec(a)) return a.map(x => x * b);
            if (isVec(b)) return b.map(x => x * a);
            return a * b;
          }
          case '×': {
            if (isVec(a) && isVec(b)) return cross(a, b);
            if (isVec(a)) return a.map(x => x * b);
            if (isVec(b)) return b.map(x => x * a);
            return a * b;
          }
          case '/': {
            if (isVec(b)) return NaN;
            return isVec(a) ? a.map(x => x / b) : a / b;
          }
          case '^': {
            if (isVec(b)) return NaN;
            if (isVec(a)) return b === 2 ? a.reduce((s, x) => s + x * x, 0) : NaN;
            return powReal(a, b);
          }
        }
        throw new Error('Unknown operator ' + node.op);
      }
      case 'eq': throw new Error('Equation in an expression');
    }
    throw new Error('Unknown node ' + node.t);
  }
  function cross(a, b) {
    if (!isVec(a) || !isVec(b)) return NaN;
    const [a1 = 0, a2 = 0, a3 = 0] = a, [b1 = 0, b2 = 0, b3 = 0] = b;
    return [a2 * b3 - a3 * b2, a3 * b1 - a1 * b3, a1 * b2 - a2 * b1];
  }

  function freeVars(node, set = new Set()) {
    if (!node || typeof node !== 'object') return set;
    if (node.t === 'var' && node.n !== 'e') set.add(node.n);
    for (const k of ['a', 'b']) if (node[k]) freeVars(node[k], set);
    for (const k of ['items', 'args']) if (node[k]) node[k].forEach(x => freeVars(x, set));
    return set;
  }

  // ------------------------------------------------------------------ LaTeX
  function texVar(n) {
    const [base, sub] = n.split('_');
    const b = GREEK_TEX[base] || (base.length > 1 ? `\\mathrm{${base}}` : base);
    return sub ? `${b}_{${sub}}` : b;
  }
  const FN_TEX = { sin: '\\sin', cos: '\\cos', tan: '\\tan', sec: '\\sec', csc: '\\csc', cot: '\\cot', sinh: '\\sinh', cosh: '\\cosh', tanh: '\\tanh', coth: '\\coth', ln: '\\ln', log: '\\log', exp: '\\exp', arcsin: '\\arcsin', arccos: '\\arccos', arctan: '\\arctan' };
  function prec(n) {
    if (n.t === 'eq') return 0;
    if (n.t === 'bin') return n.op === '+' || n.op === '-' ? 1 : n.op === '^' ? 4 : 2;
    if (n.t === 'neg') return 1.5;
    return 5;
  }
  function tex(n) {
    const wrap = (c, minP) => (prec(c) < minP ? `\\left(${tex(c)}\\right)` : tex(c));
    switch (n.t) {
      case 'num': return n.s ?? String(n.v);
      case 'const': return n.n === 'pi' ? '\\pi' : '\\infty';
      case 'unit': return `\\hat{\\mathbf{${n.n}}}`;
      case 'var': return texVar(n.n);
      case 'group': return `\\left(${tex(n.a)}\\right)`;
      case 'tuple': return `\\left\\langle ${n.items.map(tex).join(',\\ ')} \\right\\rangle`;
      case 'neg': return `-${wrap(n.a, 2)}`;
      case 'abs': return `\\left|${tex(n.a)}\\right|`;
      case 'fact': return `${wrap(n.a, 5)}!`;
      case 'root': return n.deg === 2 ? `\\sqrt{${tex(n.a.t === 'group' ? n.a.a : n.a)}}` : `\\sqrt[${n.deg}]{${tex(n.a.t === 'group' ? n.a.a : n.a)}}`;
      case 'eq': return `${tex(n.a)} = ${tex(n.b)}`;
      case 'fn': {
        if (n.n === 'sqrt' && n.args.length === 1) return `\\sqrt{${tex(n.args[0])}}`;
        if (n.n === 'cbrt') return `\\sqrt[3]{${tex(n.args[0])}}`;
        if (n.n === 'abs') return `\\left|${tex(n.args[0])}\\right|`;
        if (n.n === 'norm') return `\\left\\|${tex(n.args[0])}\\right\\|`;
        const name = FN_TEX[n.n] || `\\operatorname{${n.n}}`;
        return `${name}\\left(${n.args.map(tex).join(',\\ ')}\\right)`;
      }
      case 'bin': {
        const strip = c => (c.t === 'group' ? c.a : c);
        if (n.op === '/') return `\\frac{${tex(strip(n.a))}}{${tex(strip(n.b))}}`;
        if (n.op === '^') {
          if (n.fnpow) { const f = tex(n.a); const m = f.match(/^(\\[a-z]+|\\operatorname\{\w+\})/); return m ? `${m[1]}^{${tex(strip(n.b))}}${f.slice(m[1].length)}` : `${f}^{${tex(strip(n.b))}}`; }
          const base = ['num', 'var', 'const', 'group', 'unit'].includes(n.a.t) && !(n.a.t === 'num' && String(n.a.s).includes('.')) ? tex(n.a) : `\\left(${tex(n.a)}\\right)`;
          return `{${base}}^{${tex(strip(n.b))}}`;
        }
        if (n.op === '+' ) return `${tex(n.a)} + ${wrap(n.b, 1)}`;
        if (n.op === '-') return `${tex(n.a)} - ${wrap(n.b, 2)}`;
        if (n.deg) return `${wrap(n.a, 2)}^{\\circ}`;
        const sym = n.op === '×' ? ' \\times ' : n.op === '·' ? ' \\cdot ' : null;
        const l = wrap(n.a, 2), r = wrap(n.b, 2.5);
        if (sym) return l + sym + r;
        // Written like a textbook whether typed as 3xz or 3*x*z; a dot only before a number or a minus sign.
        const needDot = /^\{*[\d.]/.test(r) || /^-/.test(r) || n.b.t === 'neg';
        const glue = /\d$/.test(l) && /^([A-Za-z]|\\[a-zA-Z]|\{[A-Za-z\\])/.test(r) ? '' : '\\,';
        return l + (needDot ? ' \\cdot ' : glue) + r;
      }
    }
    return '?';
  }

  // ------------------------------------------------------------------ checking
  function rng(seed) { let s = seed >>> 0; return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }
  const close = (a, b, tol) => {
    if (a === b) return true;
    if (!Number.isFinite(a) || !Number.isFinite(b)) return false;
    return Math.abs(a - b) <= tol * Math.max(1, Math.abs(a), Math.abs(b));
  };
  const finite = v => (isVec(v) ? v.length > 0 && v.every(Number.isFinite) : Number.isFinite(v));

  function usesUnits(node) {
    if (!node || typeof node !== 'object') return false;
    if (node.t === 'unit') return true;
    if (node.t === 'var' && (node.n === 'i' || node.n === 'j' || node.n === 'k')) return true;
    return ['a', 'b'].some(k => usesUnits(node[k])) || ['items', 'args'].some(k => (node[k] || []).some(usesUnits));
  }

  // compare(expected, student, {vars, tolerance, upToConstant}) -> { ok, reason }
  function compare(expectedSrc, studentSrc, opts = {}) {
    const tol = Number(opts.tolerance ?? 1e-6);
    let E, S;
    try { E = parse(expectedSrc, opts); } catch (e) { return { ok: false, reason: `Answer key error: ${e.message}` }; }
    try { S = parse(studentSrc, opts); } catch (e) { return { ok: false, reason: e.message }; }
    if ((E.t === 'eq') !== (S.t === 'eq')) return { ok: false, reason: E.t === 'eq' ? 'An equation (with "=") is expected' : 'An expression is expected, not an equation' };

    const declared = new Set(opts.vars || []);
    const units = !['i', 'j', 'k'].some(v => declared.has(v));
    const vars = new Set([...freeVars(E), ...freeVars(S), ...declared]);
    if (units) ['i', 'j', 'k'].forEach(v => vars.delete(v));
    // A C (or K, c, C_1, ...) in only one of the two answers that isn't a declared variable is a constant of
    // integration: "x^2y + C" matches "x^2y". It is held fixed, and the answers may then differ by a constant.
    const inE = freeVars(E), inS = freeVars(S);
    const constNames = [...vars].filter(n => /^[CKc](_?\d+)?$/.test(n) && !declared.has(n) && inE.has(n) !== inS.has(n));
    constNames.forEach(n => vars.delete(n));
    const upToConstant = opts.upToConstant || constNames.length > 0;
    const names = [...vars];

    const valueOf = (node, env) => {
      if (node.t === 'eq') {
        const a = evaluate(node.a, env), b = evaluate(node.b, env);
        if (isVec(a) || isVec(b)) return isVec(a) && isVec(b) ? vecOp(a, b, (x, y) => x - y) : NaN;
        return a - b;
      }
      return evaluate(node, env);
    };

    for (const positive of [false, true]) {
      const rand = rng(12345 + (positive ? 7 : 0));
      let valid = 0, ratio = null, offset = null, bad = false;
      for (let trial = 0; trial < 40 && valid < 12 && !bad; trial++) {
        const env = { __units: units };
        constNames.forEach((n, i) => { env[n] = 1.37 + 0.61 * i; });
        for (const n of names) {
          let x = rand() * 2.6 + 0.25;
          if (!positive && rand() < 0.5) x = -x;
          env[n] = x;
        }
        let e, s;
        try { e = valueOf(E, env); } catch (err) { return { ok: false, reason: `Answer key error: ${err.message}` }; }
        if (!finite(e)) continue;
        try { s = valueOf(S, env); } catch (err) { return { ok: false, reason: err.message }; }
        if (!finite(s)) { bad = true; break; }
        if (isVec(e) !== isVec(s)) {
          // allow 2i+3j (3-vector with a zero) against ⟨2,3⟩
          if (!(isVec(e) && isVec(s))) return { ok: false, reason: isVec(e) ? 'A vector is expected' : 'A number/expression is expected, not a vector' };
        }
        const ev = isVec(e) ? e : [e], sv = isVec(s) ? s : [s];
        const n = Math.max(ev.length, sv.length);
        if (isVec(e) && isVec(s) && ev.length !== sv.length) {
          const longer = ev.length > sv.length ? ev : sv;
          if (longer.slice(Math.min(ev.length, sv.length)).some(x => Math.abs(x) > 1e-12)) return { ok: false, reason: `A ${ev.length}-component vector is expected` };
        }
        for (let i = 0; i < n; i++) {
          const a = ev[i] ?? 0, b = sv[i] ?? 0;
          if (E.t === 'eq') {
            // equations match if one is a non-zero multiple of the other
            if (ratio === null && Math.abs(a) > 1e-6) ratio = b / a;
            if (ratio !== null && !close(b, ratio * a, tol * 10)) { bad = true; break; }
            if (ratio === null && Math.abs(b) > 1e-6) { bad = true; break; }
          } else if (upToConstant) {
            offset = offset || [];
            if (offset[i] === undefined) offset[i] = b - a;
            if (!close(b - offset[i], a, tol)) { bad = true; break; }
          } else if (!close(a, b, tol)) { bad = true; break; }
        }
        if (!bad) valid++;
      }
      if (bad) return { ok: false, reason: 'Not equal to the expected answer' };
      if (E.t === 'eq' && ratio === 0) return { ok: false, reason: 'Not equal to the expected answer' };
      if (valid >= (names.length ? 3 : 1)) return { ok: true };
    }
    return { ok: false, reason: 'Could not check this answer (the expected answer is undefined at the test points)' };
  }

  // Value of a constant expression like 8π/3 or sqrt(2)/2 (NaN if it has variables).
  function constantValue(src) {
    try {
      const n = parse(src);
      if (n.t === 'eq' || freeVars(n).size) return NaN;
      const v = evaluate(n, {});
      return isVec(v) ? NaN : v;
    } catch { return NaN; }
  }

  // ------------------------------------------------------------------ decimals to fractions
  // A typed decimal that is a fraction: exactly (0.75 -> 3/4, 2.125 -> 17/8), or a repeating decimal typed with
  // enough repeats to be sure (0.333 -> 1/3, 11.73333 -> 176/15, 0.142857142857 -> 1/7). Denominators up to 1000.
  const gcd = (a, b) => { while (b) [a, b] = [b, a % b]; return a; };
  function digitsOf(p, q, n) { // first n decimal digits of p/q (0 <= p < q), as a string
    let r = p, s = '';
    for (let i = 0; i < n; i++) { r *= 10; s += Math.floor(r / q); r %= q; }
    return s;
  }
  function bumpDigits(s) { // "1299" -> "1300" (carry out returns null)
    const a = s.split('');
    for (let i = a.length - 1; i >= 0; i--) { if (a[i] === '9') a[i] = '0'; else { a[i] = String(+a[i] + 1); return a.join(''); } }
    return null;
  }
  function decimalFraction(intPart, dec) {
    const d = dec.length;
    if (!d || d > 15) return null;
    const ip = Number(intPart || 0);
    const frac = Number('0.' + dec);
    // repeating decimals first, so 0.333 is 1/3 rather than 333/1000
    for (let q = 2; q <= 1000; q++) {
      let p = Math.round(frac * q);
      if (p <= 0 || p >= q || gcd(p, q) !== 1) continue;
      let m2 = 0, m5 = 0, r = q;
      while (r % 2 === 0) { r /= 2; m2++; }
      while (r % 5 === 0) { r /= 5; m5++; }
      if (r === 1) continue; // terminating: handled exactly below
      const pre = Math.max(m2, m5);
      let period = 1, t = 10 % r;
      while (t !== 1) { t = (t * 10) % r; period++; }
      if (d < pre + period + Math.max(period, 2)) continue; // not enough repeats typed to be sure
      const full = digitsOf(p, q, d + 1), trunc = full.slice(0, d);
      const rounded = +full[d] >= 5 ? bumpDigits(trunc) : trunc;
      if (dec === trunc || dec === rounded) return [ip * q + p, q];
    }
    const den = 10 ** d, num = Number(dec), g = gcd(num, den);
    if (num === 0 || den / g > 1000) return null;
    return [ip * (den / g) + num / g, den / g];
  }
  // -> { text, changes: [{ from, to }] } or null when nothing can be converted
  function toFractions(src) {
    const s = String(src ?? '');
    const changes = [];
    const out = s.replace(/(\d*)\.(\d+)(?![\d.]|\s*[eE][+-]?\d)/g, (all, ip, dec, at) => {
      if (/[\w.]/.test(s[at - 1] || '') && !/\d/.test(s[at - 1] || '')) return all; // part of a name like x1.5
      const f = decimalFraction(ip, dec);
      if (!f) return all;
      let txt = `${f[0]}/${f[1]}`;
      const before = s.slice(0, at).trimEnd(), after = s.slice(at + all.length).trimStart();
      const okBefore = !before || /[+\-(,=<⟨\[]$/.test(before);
      const okAfter = !after || /^[+\-),=>⟩\]]/.test(after);
      if (!(okBefore && okAfter)) txt = `(${txt})`;
      changes.push({ from: all, to: `${f[0]}/${f[1]}` });
      return txt;
    });
    return changes.length ? { text: out, changes } : null;
  }

  // For the live preview: { ok, tex, error }
  function preview(src, opts = {}) {
    if (!String(src ?? '').trim()) return { ok: true, tex: '' };
    try { return { ok: true, tex: tex(parse(src, opts)) }; } catch (e) { return { ok: false, error: e.message }; }
  }

  return { parse, evaluate, compare, constantValue, preview, toTex: s => tex(parse(s)), normalize, toFractions };
});
