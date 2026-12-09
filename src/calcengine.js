// Meadow calculator engine: parses and evaluates what students type into the calculator panel.
// Works in the renderer (window.MeadowCalc) and in Node (require) so it can be tested on its own.
//
//   MeadowCalc.evaluate('2(3+4)^2', { angle: 'deg', ans: 0, mode: 'advanced' })
//     -> { value: 98, tex: '2\\left(3+4\\right)^{2}', closed: '2(3+4)^2', autoClosed: 0 }
//
// Modes: 'basic' (four-function: + − × ÷, %, decimals, negatives, brackets, Ans) and 'advanced'
// (adds powers, roots, logs, trig and inverse trig in degrees or radians, factorials, |x|, constants).
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.MeadowCalc = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  class CalcError extends Error {}
  const fail = msg => { throw new CalcError(msg); };

  // name -> [min args, max args, label]
  const FUNCS = {
    sin: [1, 1, 'sin'], cos: [1, 1, 'cos'], tan: [1, 1, 'tan'],
    sec: [1, 1, 'sec'], csc: [1, 1, 'csc'], cot: [1, 1, 'cot'],
    asin: [1, 1, 'sin⁻¹'], acos: [1, 1, 'cos⁻¹'], atan: [1, 1, 'tan⁻¹'],
    sinh: [1, 1, 'sinh'], cosh: [1, 1, 'cosh'], tanh: [1, 1, 'tanh'],
    asinh: [1, 1, 'sinh⁻¹'], acosh: [1, 1, 'cosh⁻¹'], atanh: [1, 1, 'tanh⁻¹'],
    ln: [1, 1, 'ln'], log: [1, 2, 'log'], log2: [1, 1, 'log₂'], exp: [1, 1, 'exp'],
    sqrt: [1, 1, '√'], cbrt: [1, 1, '∛'], root: [2, 2, 'root'], abs: [1, 1, '|x|'],
    floor: [1, 1, 'floor'], ceil: [1, 1, 'ceil'], round: [1, 2, 'round'],
    nCr: [2, 2, 'nCr'], nPr: [2, 2, 'nPr']
  };
  const INVERSE = { sin: 'asin', cos: 'acos', tan: 'atan', sinh: 'asinh', cosh: 'acosh', tanh: 'atanh' };
  const ALIASES = { arcsin: 'asin', arccos: 'acos', arctan: 'atan', arsinh: 'asinh', arcosh: 'acosh', artanh: 'atanh', log10: 'log', ncr: 'nCr', npr: 'nPr', choose: 'nCr', sqr: 'sqrt' };
  const CONSTS = { pi: 'pi', 'π': 'pi', e: 'e', 'ℯ': 'e', Ans: 'ans', ans: 'ans', ANS: 'ans' };
  // longest first so "asinh" wins over "asin" and "sin"
  const NAMES = [...Object.keys(FUNCS), ...Object.keys(ALIASES), ...Object.keys(CONSTS)].sort((a, b) => b.length - a.length);

  // ------------------------------------------------------------------ tokens
  function tokenize(src, mode) {
    const s = String(src)
      .replace(/[−–—]/g, '-').replace(/[×·∙⋅✕]/g, '*').replace(/[÷∕]/g, '/')
      .replace(/\*\*/g, '^').replace(/[ᴇ]/g, 'E').replace(/[［【]/g, '(').replace(/[］】]/g, ')');
    const out = [];
    let i = 0;
    const basicOnly = what => { if (mode === 'basic') fail(`${what} isn't on the four-function calculator. It has + − × ÷, %, ( ) and Ans.`); };
    while (i < s.length) {
      const c = s[i];
      if (/\s/.test(c)) { i++; continue; }
      const num = /^(\d+\.?\d*|\.\d+)(E[+-]?\d+)?/.exec(s.slice(i));
      if (num) {
        if (num[2]) basicOnly('Scientific notation (E)');
        out.push({ t: 'num', v: Number(num[0]), s: num[0] });
        i += num[0].length;
        continue;
      }
      if (c === '.') fail('A decimal point needs a digit next to it');
      if ('+-*/^'.includes(c)) {
        if (c === '^') basicOnly('Powers (^)');
        out.push({ t: 'op', v: c }); i++; continue;
      }
      if ('(),!%|'.includes(c)) {
        if (c === '!') basicOnly('Factorial (!)');
        if (c === '|') basicOnly('Absolute value');
        if (c === ',') basicOnly('A comma');
        out.push({ t: c === '|' ? 'bar' : c }); i++; continue;
      }
      const idx = /^[⁰¹²³⁴⁵⁶⁷⁸⁹]+(?=√)/.exec(s.slice(i)); // ⁵√32: a superscript number before √ is the root's index
      const prevT = out[out.length - 1];
      if (idx && (!prevT || ['op', '(', ',', 'fn'].includes(prevT.t))) {
        basicOnly('√');
        const k = +[...idx[0]].map(ch => '⁰¹²³⁴⁵⁶⁷⁸⁹'.indexOf(ch)).join('');
        out.push(k === 2 ? { t: 'fn', v: 'sqrt', radical: true } : k === 3 ? { t: 'fn', v: 'cbrt', radical: true } : { t: 'fn', v: 'root', radical: true, deg: k });
        i += idx[0].length + 1; continue;
      }
      if (c === '∜') { basicOnly('∜'); out.push({ t: 'fn', v: 'root', radical: true, deg: 4 }); i++; continue; }
      if (c === '²' || c === '³') { basicOnly('Powers'); out.push({ t: 'sq', v: c === '²' ? 2 : 3 }); i++; continue; }
      if (s.startsWith('⁻¹', i)) { basicOnly('Inverses'); out.push({ t: 'inv' }); i += 2; continue; }
      if (c === '°') { basicOnly('Degrees'); out.push({ t: 'deg' }); i++; continue; }
      if (c === '√') { basicOnly('√'); out.push({ t: 'fn', v: 'sqrt', radical: true }); i++; continue; }
      if (c === '∛') { basicOnly('∛'); out.push({ t: 'fn', v: 'cbrt', radical: true }); i++; continue; }
      if (/[A-Za-zπℯ]/.test(c)) {
        const name = NAMES.find(n => s.startsWith(n, i));
        if (name) {
          i += name.length;
          if (CONSTS[name]) {
            if (CONSTS[name] !== 'ans') basicOnly(name === 'e' ? 'The constant e' : 'π');
            out.push({ t: 'const', v: CONSTS[name] });
          } else {
            const fn = ALIASES[name] || name;
            basicOnly(`${FUNCS[fn][2]}`);
            out.push({ t: 'fn', v: fn });
          }
          continue;
        }
        if (c === 'x' || c === 'X') { out.push({ t: 'op', v: '*' }); i++; continue; } // 2x3 means 2×3
        const word = /^[A-Za-z]+/.exec(s.slice(i))[0];
        fail(`Unknown name "${word}"`);
      }
      fail(`Unexpected "${c}"`);
    }
    return out;
  }

  // ------------------------------------------------------------------ parser
  function parse(src, mode) {
    const toks = tokenize(src, mode);
    if (!toks.length) fail('Type a calculation');
    let i = 0, absDepth = 0, autoClosed = 0;
    const peek = () => toks[i];
    const next = () => toks[i++];
    const isOp = (t, ...v) => !!t && t.t === 'op' && v.includes(t.v);
    const SYM = { '*': '×', '/': '÷', '-': '−', '+': '+', '^': '^' };

    const closeParen = () => {
      const t = peek();
      if (t && t.t === ')') { next(); return; }
      if (!t) { autoClosed++; return; }  // missing ")" at the end: close it, like a real calculator
      fail('Missing a closing bracket )');
    };
    const startsOperand = t => !!t && (t.t === 'num' || t.t === 'const' || t.t === 'fn' || t.t === '(' || (t.t === 'bar' && absDepth === 0));

    function parseAdd() {
      let l = parseMul();
      while (isOp(peek(), '+', '-')) {
        const op = next().v;
        const r = parseMul();
        // 50 + 10% = 55 (10% of 50 added on), like most calculators
        l = r.k === 'pct' ? { k: 'pctadd', op, l, r: r.a } : { k: 'bin', op, l, r };
      }
      return l;
    }
    function parseMul() {
      let l = parseUnary();
      for (;;) {
        const t = peek();
        if (isOp(t, '*', '/')) { next(); l = { k: 'bin', op: t.v, l, r: parseUnary() }; } else if (startsOperand(t)) {
          if (mode === 'basic' && t.t !== '(' && l.k !== 'group') fail('Put × between the numbers');
          l = { k: 'bin', op: '*', l, r: parsePower(), implicit: true };
        } else break;
      }
      return l;
    }
    function parseUnary() {
      const t = peek();
      if (isOp(t, '-', '+')) { next(); const a = parseUnary(); return t.v === '-' ? { k: 'neg', a } : a; }
      return parsePower();
    }
    function parsePower() {
      const base = parsePostfix();
      if (isOp(peek(), '^')) { next(); return { k: 'bin', op: '^', l: base, r: parseUnary() }; }
      return base;
    }
    function parsePostfix() {
      let a = parsePrimary();
      for (;;) {
        const t = peek();
        if (!t) break;
        if (t.t === '!') { next(); a = { k: 'fact', a }; } else if (t.t === '%') { next(); a = { k: 'pct', a }; } else if (t.t === 'sq') { next(); a = { k: 'bin', op: '^', l: a, r: { k: 'num', v: t.v, s: String(t.v) } }; } else if (t.t === 'inv') { next(); a = { k: 'bin', op: '^', l: a, r: { k: 'num', v: -1, s: '-1' } }; } else if (t.t === 'deg') { next(); a = { k: 'deg', a }; } else break;
      }
      return a;
    }
    // the operand of √, or of a function written without brackets (sin 30)
    function parseBareArg() {
      if (isOp(peek(), '-')) { next(); return { k: 'neg', a: parseBareArg() }; }
      if (!peek()) fail('Something is missing at the end');
      return parsePostfix();
    }
    function parsePrimary() {
      const t = next();
      if (!t) fail('Something is missing at the end');
      switch (t.t) {
        case 'num': return { k: 'num', v: t.v, s: t.s };
        case 'const': return { k: 'const', v: t.v };
        case '(': {
          if (peek() && peek().t === ')') fail('Empty brackets ( )');
          const a = parseAdd();
          closeParen();
          return { k: 'group', a };
        }
        case 'bar': {
          absDepth++;
          const a = parseAdd();
          absDepth--;
          if (peek() && peek().t === 'bar') next(); else if (!peek()) autoClosed++; else fail('Missing a closing |');
          return { k: 'call', fn: 'abs', args: [a], bars: true };
        }
        case 'fn': return parseCall(t);
        case ')': fail('There is a ) without a matching (');
        // falls through (fail throws)
        case ',': fail('A comma only goes inside a function, like log(8, 2)');
        // falls through
        case 'op': fail(`${SYM[t.v]} needs a number before it`);
        // falls through
        default: fail('Something is out of place');
      }
      return null;
    }
    function parseCall(t) {
      let fn = t.v;
      let power = null;
      if (!t.radical && peek() && peek().t === 'inv') {
        next();
        if (!INVERSE[fn]) fail(`${FUNCS[fn][2]}⁻¹ isn't a function`);
        fn = INVERSE[fn];
      } else if (!t.radical && peek() && peek().t === 'sq') power = next().v; // sin²(x)
      const [min, max, label] = FUNCS[fn];
      let args;
      let bare = false;
      if (peek() && peek().t === '(') {
        next();
        if (peek() && peek().t === ')') fail(`${label} needs a number inside the brackets`);
        if (!peek()) fail(`${label} needs a number`);
        args = [parseAdd()];
        while (peek() && peek().t === ',') { next(); args.push(parseAdd()); }
        closeParen();
      } else {
        args = [parseBareArg()];
        bare = true;
      }
      if (t.deg) args.push({ k: 'num', v: t.deg, s: String(t.deg) }); // ⁵√x is root(x, 5)
      if (args.length < min) fail(min === 2 ? `${label} needs two numbers, like ${fn === 'root' ? 'root(27, 3)' : `${fn}(5, 2)`}` : `${label} needs a number`);
      if (args.length > max) fail(`${label} takes ${max === 1 ? 'one number' : 'at most two numbers'}`);
      let node = { k: 'call', fn, args, bare, radical: !!t.radical };
      if (power) node = { k: 'bin', op: '^', l: node, r: { k: 'num', v: power, s: String(power) } };
      return node;
    }

    const ast = parseAdd();
    if (i < toks.length) {
      const t = toks[i];
      if (t.t === ')') fail('There is a ) without a matching (');
      if (t.t === 'bar') fail('There is an extra |');
      fail('Something is out of place');
    }
    return { ast, autoClosed };
  }

  // ------------------------------------------------------------------ evaluation
  const DEG = Math.PI / 180;
  const tiny = (v, scale) => Math.abs(v) < 1e-15 * Math.max(1, Math.abs(scale));

  function gamma(x) { // Lanczos approximation
    if (x < 0.5) return Math.PI / (Math.sin(Math.PI * x) * gamma(1 - x));
    const g = 7;
    const c = [0.99999999999980993, 676.5203681218851, -1259.1392167224028, 771.32342877765313, -176.61502916214059, 12.507343278686905, -0.13857109526572012, 9.9843695780195716e-6, 1.5056327351493116e-7];
    x -= 1;
    let a = c[0];
    const t = x + g + 0.5;
    for (let i = 1; i < g + 2; i++) a += c[i] / (x + i);
    return Math.sqrt(2 * Math.PI) * Math.pow(t, x + 0.5) * Math.exp(-t) * a;
  }
  function factorial(n) {
    if (n < 0 && Number.isInteger(n)) fail('Factorial of a negative whole number is undefined');
    if (n > 170.6) fail('The result is too large');
    if (Number.isInteger(n)) { let r = 1; for (let k = 2; k <= n; k++) r *= k; return r; }
    return gamma(n + 1);
  }
  function wholeArgs(label, ...xs) {
    for (const x of xs) if (!Number.isInteger(x) || x < 0) fail(`${label} needs whole numbers 0 or more`);
  }

  function power(a, b) {
    if (a === 0 && b < 0) fail("Can't divide by zero (0 to a negative power)");
    if (a < 0 && !Number.isInteger(b)) {
      const f = toFraction(b, 99, 1e-12);
      if (f && f.d % 2 === 1) return (f.n % 2 === 0 ? 1 : -1) * Math.pow(-a, b); // (−8)^(1/3) = −2
      fail('A negative number to a fractional power is not a real number');
    }
    return Math.pow(a, b);
  }

  function evalCall(n, ctx) {
    const args = n.args.map(a => ev(a, ctx));
    const x = args[0];
    const toRad = v => (ctx.angle === 'rad' ? v : v * DEG);
    const fromRad = v => (ctx.angle === 'rad' ? v : v / DEG);
    const unitWord = ctx.angle === 'rad' ? 'radians' : 'degrees';
    const sinOf = r => { const v = Math.sin(r); return tiny(v, r) ? 0 : v; };
    const cosOf = r => { const v = Math.cos(r); return tiny(v, r) ? 0 : v; };
    switch (n.fn) {
      case 'sin': return sinOf(toRad(x));
      case 'cos': return cosOf(toRad(x));
      case 'tan': { const r = toRad(x); const c = cosOf(r); if (c === 0) fail(`tan is undefined at ${fmt(x)} ${unitWord}`); return sinOf(r) / c; }
      case 'sec': { const c = cosOf(toRad(x)); if (c === 0) fail(`sec is undefined at ${fmt(x)} ${unitWord}`); return 1 / c; }
      case 'csc': { const s = sinOf(toRad(x)); if (s === 0) fail(`csc is undefined at ${fmt(x)} ${unitWord}`); return 1 / s; }
      case 'cot': { const r = toRad(x); const s = sinOf(r); if (s === 0) fail(`cot is undefined at ${fmt(x)} ${unitWord}`); return cosOf(r) / s; }
      case 'asin': if (Math.abs(x) > 1 + 1e-12) fail('sin⁻¹ needs a number from −1 to 1'); return fromRad(Math.asin(Math.max(-1, Math.min(1, x))));
      case 'acos': if (Math.abs(x) > 1 + 1e-12) fail('cos⁻¹ needs a number from −1 to 1'); return fromRad(Math.acos(Math.max(-1, Math.min(1, x))));
      case 'atan': return fromRad(Math.atan(x));
      case 'sinh': return Math.sinh(x);
      case 'cosh': return Math.cosh(x);
      case 'tanh': return Math.tanh(x);
      case 'asinh': return Math.asinh(x);
      case 'acosh': if (x < 1) fail('cosh⁻¹ needs a number 1 or more'); return Math.acosh(x);
      case 'atanh': if (Math.abs(x) >= 1) fail('tanh⁻¹ needs a number between −1 and 1'); return Math.atanh(x);
      case 'ln': if (x <= 0) fail('ln needs a positive number'); return Math.log(x);
      case 'log': {
        if (x <= 0) fail('log needs a positive number');
        if (args.length === 1) return Math.log10(x);
        const b = args[1];
        if (b <= 0 || b === 1) fail('The base of a log must be positive and not 1');
        return Math.log(x) / Math.log(b);
      }
      case 'log2': if (x <= 0) fail('log₂ needs a positive number'); return Math.log2(x);
      case 'exp': return Math.exp(x);
      case 'sqrt': if (x < 0) fail('The square root of a negative number is not a real number'); return Math.sqrt(x);
      case 'cbrt': return Math.cbrt(x);
      case 'root': {
        const k = args[1];
        if (k === 0) fail("The 0th root doesn't exist");
        if (x < 0) {
          if (Number.isInteger(k) && Math.abs(k) % 2 === 1) return -Math.pow(-x, 1 / k);
          fail('An even root of a negative number is not a real number');
        }
        return Math.pow(x, 1 / k);
      }
      case 'abs': return Math.abs(x);
      case 'floor': return Math.floor(x);
      case 'ceil': return Math.ceil(x);
      case 'round': {
        const d = args.length > 1 ? args[1] : 0;
        if (!Number.isInteger(d) || d < 0 || d > 12) fail('round(x, d) needs d to be a whole number from 0 to 12');
        const m = Math.pow(10, d);
        return Math.round(x * m) / m;
      }
      case 'nCr': case 'nPr': {
        const [nn, r] = args;
        wholeArgs(n.fn, nn, r);
        if (r > nn) return 0;
        let v = 1;
        if (n.fn === 'nPr') for (let k = 0; k < r; k++) v *= nn - k;
        else for (let k = 1; k <= Math.min(r, nn - r); k++) v = v * (nn - Math.min(r, nn - r) + k) / k;
        return Math.round(v);
      }
      default: return fail(`Unknown function ${n.fn}`);
    }
  }

  function ev(n, ctx) {
    switch (n.k) {
      case 'num': return n.v;
      case 'const': return n.v === 'pi' ? Math.PI : n.v === 'e' ? Math.E : (Number.isFinite(ctx.ans) ? ctx.ans : 0);
      case 'group': return ev(n.a, ctx);
      case 'neg': return -ev(n.a, ctx);
      case 'pct': return ev(n.a, ctx) / 100;
      case 'pctadd': { const a = ev(n.l, ctx), b = ev(n.r, ctx); return n.op === '+' ? a + a * b / 100 : a - a * b / 100; }
      case 'deg': return ctx.angle === 'rad' ? ev(n.a, ctx) * DEG : ev(n.a, ctx);
      case 'fact': return factorial(ev(n.a, ctx));
      case 'call': return evalCall(n, ctx);
      case 'bin': {
        const a = ev(n.l, ctx), b = ev(n.r, ctx);
        if (n.op === '+') return a + b;
        if (n.op === '-') return a - b;
        if (n.op === '*') return a * b;
        if (n.op === '/') { if (b === 0) fail("Can't divide by zero"); return a / b; }
        return power(a, b);
      }
      default: return fail('Something is out of place');
    }
  }

  // Round away floating-point noise (0.1 + 0.2 = 0.3, cos 60° = 0.5).
  function clean(v) {
    const r = Number(v.toPrecision(15));
    return Object.is(r, -0) ? 0 : r;
  }

  function evaluate(src, opts = {}) {
    const ctx = { angle: opts.angle === 'rad' ? 'rad' : 'deg', ans: opts.ans ?? 0, mode: opts.mode === 'basic' ? 'basic' : 'advanced' };
    const { ast, autoClosed } = parse(src, ctx.mode);
    let v = ev(ast, ctx);
    if (Number.isNaN(v)) fail('Not a real number');
    if (!Number.isFinite(v)) fail('The result is too large');
    v = clean(v);
    if (Math.abs(v) > 1e300) fail('The result is too large');
    return { value: v, tex: toTex(ast), autoClosed, closed: String(src).trim() + ')'.repeat(autoClosed) };
  }

  // TeX for the expression (live preview and history). null while the expression is unfinished.
  function texOf(src, opts = {}) {
    try { return toTex(parse(src, opts.mode === 'basic' ? 'basic' : 'advanced').ast); } catch { return null; }
  }

  // ------------------------------------------------------------------ output
  const TEXFN = { sin: '\\sin', cos: '\\cos', tan: '\\tan', sec: '\\sec', csc: '\\csc', cot: '\\cot', asin: '\\sin^{-1}', acos: '\\cos^{-1}', atan: '\\tan^{-1}', sinh: '\\sinh', cosh: '\\cosh', tanh: '\\tanh', asinh: '\\sinh^{-1}', acosh: '\\cosh^{-1}', atanh: '\\tanh^{-1}', ln: '\\ln', log: '\\log', log2: '\\log_{2}', exp: '\\exp', floor: '\\operatorname{floor}', ceil: '\\operatorname{ceil}', round: '\\operatorname{round}' };
  function numTex(s) {
    const m = /^(.*)E([+-]?\d+)$/.exec(s);
    return m ? `${m[1]}\\times10^{${Number(m[2])}}` : s;
  }
  function toTex(n) {
    const inner = x => (x.k === 'group' ? toTex(x.a) : toTex(x));
    switch (n.k) {
      case 'num': return numTex(n.s);
      case 'const': return n.v === 'pi' ? '\\pi ' : n.v === 'e' ? 'e' : '\\mathrm{Ans}';
      case 'group': return `\\left(${toTex(n.a)}\\right)`;
      case 'neg': return `-${toTex(n.a)}`;
      case 'pct': return `${toTex(n.a)}\\%`;
      case 'pctadd': return `${toTex(n.l)}${n.op}${toTex(n.r)}\\%`;
      case 'deg': return `${toTex(n.a)}^{\\circ}`;
      case 'fact': return `${toTex(n.a)}!`;
      case 'bin': {
        if (n.op === '/') return `\\frac{${inner(n.l)}}{${inner(n.r)}}`;
        if (n.op === '^') return `{${toTex(n.l)}}^{${inner(n.r)}}`;
        if (n.op === '*') return n.implicit ? `${toTex(n.l)}\\,${toTex(n.r)}` : `${toTex(n.l)}\\times ${toTex(n.r)}`;
        return `${toTex(n.l)}${n.op === '-' ? '-' : '+'}${toTex(n.r)}`;
      }
      case 'call': {
        const a = n.args.map(inner);
        if (n.fn === 'sqrt') return `\\sqrt{${a[0]}}`;
        if (n.fn === 'cbrt') return `\\sqrt[3]{${a[0]}}`;
        if (n.fn === 'root') return `\\sqrt[${a[1]}]{${a[0]}}`;
        if (n.fn === 'abs') return `\\left|${a[0]}\\right|`;
        if (n.fn === 'nCr') return `\\binom{${a[0]}}{${a[1]}}`;
        if (n.fn === 'nPr') return `{}_{${a[0]}}P_{${a[1]}}`;
        if (n.fn === 'log' && a.length === 2) return `\\log_{${a[1]}}\\left(${a[0]}\\right)`;
        const name = TEXFN[n.fn] || `\\operatorname{${n.fn}}`;
        return n.bare ? `${name} ${toTex(n.args[0])}` : `${name}\\left(${a.join(',\\,')}\\right)`;
      }
      default: return '';
    }
  }

  // Display a number: up to 12 significant digits, scientific notation (E) when very large or small.
  function fmt(v, ascii) {
    if (!Number.isFinite(v)) return 'Error';
    if (v === 0) return '0';
    const a = Math.abs(v);
    let s;
    if (a >= 1e12 || a < 1e-6) {
      const [m, e] = v.toExponential(9).split('e');
      s = `${m.includes('.') ? m.replace(/\.?0+$/, '') : m}E${Number(e)}`;
    } else s = String(Number(v.toPrecision(12)));
    return ascii ? s : s.replace(/-/g, '−');
  }

  // A number written for an answer box (Meadow's answer boxes read 1.5*10^3, not 1.5E3).
  function forAnswer(v) {
    const s = fmt(v, true);
    const m = /^(.*)E(-?\d+)$/.exec(s);
    return m ? `${m[1]}*10^${m[2]}` : s;
  }

  // Best fraction n/d for x with d <= maxDen, or null.
  function toFraction(x, maxDen = 10000, tol = 1e-9) {
    if (!Number.isFinite(x)) return null;
    const sign = x < 0 ? -1 : 1;
    let y = Math.abs(x);
    let h0 = 0, h1 = 1, k0 = 1, k1 = 0;
    for (let i = 0; i < 40; i++) {
      const a = Math.floor(y);
      const h2 = a * h1 + h0, k2 = a * k1 + k0;
      if (k2 > maxDen) break;
      h0 = h1; h1 = h2; k0 = k1; k1 = k2;
      if (Math.abs(Math.abs(x) - h1 / k1) <= tol * Math.max(1, Math.abs(x))) return { n: sign * h1, d: k1 };
      const frac = y - a;
      if (frac < 1e-15) break;
      y = 1 / frac;
    }
    return null;
  }

  // The result as a fraction or a multiple of π (3/4, −5/2, π/6, 2π/3), or null when it isn't one.
  function fractionView(v) {
    if (!Number.isFinite(v) || Number.isInteger(v)) return null;
    const f = toFraction(v, 10000, 1e-10);
    const neg = s => s.replace(/^-/, '−');
    if (f && f.d > 1) return { text: neg(`${f.n}/${f.d}`), tex: `${f.n < 0 ? '-' : ''}\\frac{${Math.abs(f.n)}}{${f.d}}` };
    const p = toFraction(v / Math.PI, 48, 1e-12);
    if (p) {
      const num = Math.abs(p.n) === 1 ? 'π' : `${Math.abs(p.n)}π`;
      const tnum = Math.abs(p.n) === 1 ? '\\pi' : `${Math.abs(p.n)}\\pi`;
      const sgn = p.n < 0 ? '−' : '';
      return p.d === 1 ? { text: `${sgn}${num}`, tex: `${sgn ? '-' : ''}${tnum}` } : { text: `${sgn}${num}/${p.d}`, tex: `${sgn ? '-' : ''}\\frac{${tnum}}{${p.d}}` };
    }
    return null;
  }

  return { evaluate, texOf, format: fmt, forAnswer, toFraction, fractionView, CalcError, FUNCS };
});
