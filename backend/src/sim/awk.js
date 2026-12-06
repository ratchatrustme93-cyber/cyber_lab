// Mini awk: enough for log triage (print, fields, patterns, arrays, sums, BEGIN/END, for-in, printf, if).
// Safe by design: parsed by a small recursive-descent parser, never evaluated with eval/Function.
const num = (v) => { const n = parseFloat(v); return Number.isNaN(n) ? 0 : n }
const str = (v) => (typeof v === 'number' ? String(Number.isInteger(v) ? v : +v.toFixed(6)) : v == null ? '' : String(v))
const truthy = (v) => (typeof v === 'number' ? v !== 0 : v !== '' && v != null)

function tokenize(src) {
  const t = []; let i = 0
  while (i < src.length) {
    const ch = src[i]
    if (/\s/.test(ch)) { i++; continue }
    if (ch === '#') { while (i < src.length && src[i] !== '\n') i++; continue }
    if (ch === '"') { let s = ''; i++; while (i < src.length && src[i] !== '"') { if (src[i] === '\\') { i++; s += src[i] === 'n' ? '\n' : src[i] === 't' ? '\t' : src[i] } else s += src[i]; i++ } i++; t.push({ k: 's', v: s }); continue }
    if (ch === '/') { const prev = t[t.length - 1]; if (!prev || ['op', 'p'].includes(prev.k) && !(prev.v === ')' || prev.v === ']')) { let s = ''; i++; while (i < src.length && src[i] !== '/') { if (src[i] === '\\' && src[i + 1] === '/') { s += '/'; i += 2; continue } s += src[i++] } i++; t.push({ k: 're', v: s }); continue } }
    const m = /^(\d+\.?\d*|\.\d+)/.exec(src.slice(i)); if (m) { t.push({ k: 'n', v: parseFloat(m[1]) }); i += m[1].length; continue }
    const id = /^[A-Za-z_][A-Za-z_0-9]*/.exec(src.slice(i)); if (id) { t.push({ k: 'id', v: id[0] }); i += id[0].length; continue }
    const op = /^(\+\+|--|\+=|-=|\*=|\/=|==|!=|<=|>=|&&|\|\||!~|[-+*/%<>=!~$?:(){}\[\];,])/.exec(src.slice(i)); if (op) { t.push({ k: 'op', v: op[1] }); i += op[1].length; continue }
    throw new Error(`syntax error near '${src.slice(i, i + 8)}'`)
  }
  return t
}

function parse(src) {
  const T = tokenize(src); let p = 0
  const peek = () => T[p], isOp = (v) => T[p]?.k === 'op' && T[p].v === v
  const eat = (v) => { if (!isOp(v)) throw new Error(`syntax error: expected ${v}`); p++ }
  const skipSemi = () => { while (isOp(';')) p++ }
  const prim = () => {
    const t = T[p++]; if (!t) throw new Error('syntax error: unexpected end')
    if (t.k === 'n') return { t: 'num', v: t.v }
    if (t.k === 's') return { t: 'str', v: t.v }
    if (t.k === 're') return { t: 're', v: t.v }
    if (t.k === 'op' && t.v === '$') { return { t: 'field', e: prim() } }
    if (t.k === 'op' && t.v === '(') { const e = expr(); eat(')'); return e }
    if (t.k === 'op' && (t.v === '-' || t.v === '+' || t.v === '!')) return { t: 'un', op: t.v, e: prim() }
    if (t.k === 'op' && (t.v === '++' || t.v === '--')) return { t: 'pre', op: t.v, e: prim() }
    if (t.k === 'id') {
      if (isOp('(') && ['length', 'substr', 'index', 'tolower', 'toupper', 'int', 'split', 'sprintf'].includes(t.v)) { p++; const a = []; if (!isOp(')')) { do { a.push(expr()) } while (isOp(',') && ++p) } eat(')'); return { t: 'call', f: t.v, a } }
      if (isOp('[')) { p++; const k = expr(); eat(']'); return { t: 'idx', n: t.v, k } }
      return { t: 'var', n: t.v }
    }
    throw new Error(`syntax error near '${t.v}'`)
  }
  const post = () => { let e = prim(); if (isOp('++') || isOp('--')) { e = { t: 'post', op: T[p++].v, e } } return e }
  const bin = (next, ops) => () => { let l = next(); while (T[p]?.k === 'op' && ops.includes(T[p].v)) { const op = T[p++].v; l = { t: 'bin', op, l, r: next() } } return l }
  const mul = bin(post, ['*', '/', '%']), add = bin(mul, ['+', '-'])
  const cat = () => { let l = add(); while (T[p] && (['n', 's', 'id'].includes(T[p].k) || (T[p].k === 'op' && ['$', '(', '!'].includes(T[p].v) && T[p].v !== '!')) && !(T[p].k === 'id' && ['in'].includes(T[p].v))) l = { t: 'cat', l, r: add() }; return l }
  const cmp = () => { let l = cat(); while (T[p]?.k === 'op' && ['<', '>', '<=', '>=', '==', '!=', '~', '!~'].includes(T[p].v)) { const op = T[p++].v; l = { t: 'bin', op, l, r: cat() } } return l }
  const and = bin(cmp, ['&&']), or = bin(and, ['||'])
  const tern = () => { const c = or(); if (isOp('?')) { p++; const a = tern(); eat(':'); const b = tern(); return { t: 'tern', c, a, b } } return c }
  const expr = () => {
    const l = tern()
    if (T[p]?.k === 'op' && ['=', '+=', '-=', '*=', '/='].includes(T[p].v) && ['var', 'idx', 'field'].includes(l.t)) { const op = T[p++].v; return { t: 'asg', op, l, r: expr() } }
    return l
  }
  const stmt = () => {
    const t = T[p]
    if (t?.k === 'id' && t.v === 'print') { p++; const a = []; if (!isOp(';') && !isOp('}') && p < T.length) { do { a.push(expr()) } while (isOp(',') && ++p) } return { t: 'print', a } }
    if (t?.k === 'id' && t.v === 'printf') { p++; const a = []; do { a.push(expr()) } while (isOp(',') && ++p); return { t: 'printf', a } }
    if (t?.k === 'id' && t.v === 'if') { p++; eat('('); const c = expr(); eat(')'); const a = block(); skipSemi(); let b = null; if (T[p]?.v === 'else') { p++; b = block() } return { t: 'if', c, a, b } }
    if (t?.k === 'id' && t.v === 'for') { p++; eat('('); const v = T[p++].v; if (T[p].v !== 'in') throw new Error('only for (k in arr) is supported'); p++; const n = T[p++].v; eat(')'); return { t: 'forin', v, n, b: block() } }
    if (t?.k === 'id' && t.v === 'next') { p++; return { t: 'next' } }
    if (t?.k === 'id' && t.v === 'delete') { p++; const n = T[p++].v; if (isOp('[')) { p++; const k = expr(); eat(']'); return { t: 'del', n, k } } return { t: 'del', n } }
    return { t: 'expr', e: expr() }
  }
  const block = () => { if (isOp('{')) { p++; const s = []; skipSemi(); while (!isOp('}')) { s.push(stmt()); skipSemi() } eat('}'); return s } return [stmt()] }
  const rules = []
  skipSemi()
  while (p < T.length) {
    let pat = null, kind = 'main'
    if (T[p].k === 'id' && (T[p].v === 'BEGIN' || T[p].v === 'END')) { kind = T[p++].v } else if (!isOp('{')) pat = expr()
    let body = null; if (isOp('{')) body = block()
    rules.push({ kind, pat, body: body ?? [{ t: 'print', a: [] }] }); skipSemi()
  }
  return rules
}

export function runAwk(src, { fs = ' ', lines, vars = {} }) {
  const rules = parse(src)
  const g = { ...vars }, arr = {}; let rec = [], NR = 0, outBuf = [], nextFlag = false
  const split = (line) => (fs === ' ' ? line.trim().split(/\s+/).filter((x) => x !== '') : fs.length === 1 && !/[|.*+?^$()\[\]\\]/.test(fs) ? line.split(fs) : line.split(new RegExp(fs.length === 1 ? '\\' + fs : fs)))
  const setRec = (line) => { rec = [line, ...split(line)] }
  const reOf = (e) => new RegExp(e.t === 're' ? e.v : str(ev(e)))
  const ev = (e) => {
    switch (e.t) {
      case 'num': return e.v
      case 'str': return e.v
      case 're': return reOf(e).test(rec[0]) ? 1 : 0
      case 'field': { const i = Math.floor(num(ev(e.e))); return i < 0 ? '' : rec[i] ?? '' }
      case 'var': return e.n === 'NR' ? NR : e.n === 'NF' ? rec.length - 1 : e.n === 'FS' ? fs : g[e.n] ?? ''
      case 'idx': return (arr[e.n] ??= {})[str(ev(e.k))] ?? ''
      case 'un': return e.op === '!' ? (truthy(ev(e.e)) ? 0 : 1) : e.op === '-' ? -num(ev(e.e)) : num(ev(e.e))
      case 'cat': return str(ev(e.l)) + str(ev(e.r))
      case 'tern': return truthy(ev(e.c)) ? ev(e.a) : ev(e.b)
      case 'pre': case 'post': { const old = num(ev(e.e)); const nv = e.op === '++' ? old + 1 : old - 1; assign(e.e, nv); return e.t === 'pre' ? nv : old }
      case 'asg': { const v = e.op === '=' ? ev(e.r) : (() => { const a = num(ev(e.l)), b = num(ev(e.r)); return e.op === '+=' ? a + b : e.op === '-=' ? a - b : e.op === '*=' ? a * b : a / b })(); assign(e.l, v); return v }
      case 'call': { const a = e.a.map(ev); switch (e.f) { case 'length': return e.a.length ? str(a[0]).length : rec[0].length; case 'substr': { const s = str(a[0]); const st = Math.max(1, Math.floor(num(a[1]))); return a[2] === undefined ? s.slice(st - 1) : s.substr(st - 1, Math.floor(num(a[2]))) } case 'index': return str(a[0]).indexOf(str(a[1])) + 1; case 'tolower': return str(a[0]).toLowerCase(); case 'toupper': return str(a[0]).toUpperCase(); case 'int': return Math.trunc(num(a[0])); case 'sprintf': return fmt(a); default: return 0 } }
      case 'bin': {
        if (e.op === '&&') return truthy(ev(e.l)) && truthy(ev(e.r)) ? 1 : 0
        if (e.op === '||') return truthy(ev(e.l)) || truthy(ev(e.r)) ? 1 : 0
        if (e.op === '~' || e.op === '!~') { const m = reOf(e.r).test(str(ev(e.l))); return (e.op === '~' ? m : !m) ? 1 : 0 }
        const a = ev(e.l), b = ev(e.r)
        if (['<', '>', '<=', '>=', '==', '!='].includes(e.op)) {
          const bothNum = (typeof a === 'number' || /^\s*-?\d+(\.\d+)?\s*$/.test(a)) && (typeof b === 'number' || /^\s*-?\d+(\.\d+)?\s*$/.test(b))
          const x = bothNum ? num(a) : str(a), y = bothNum ? num(b) : str(b)
          return (e.op === '<' ? x < y : e.op === '>' ? x > y : e.op === '<=' ? x <= y : e.op === '>=' ? x >= y : e.op === '==' ? x === y : x !== y) ? 1 : 0
        }
        const x = num(a), y = num(b); return e.op === '+' ? x + y : e.op === '-' ? x - y : e.op === '*' ? x * y : e.op === '/' ? (y === 0 ? (() => { throw new Error('division by zero') })() : x / y) : x % y
      }
      default: throw new Error('unsupported expression')
    }
  }
  const assign = (l, v) => { if (l.t === 'var') g[l.n] = v; else if (l.t === 'idx') (arr[l.n] ??= {})[str(ev(l.k))] = v; else if (l.t === 'field') { const i = Math.floor(num(ev(l.e))); if (i === 0) setRec(str(v)); else { rec[i] = str(v); rec[0] = rec.slice(1).join(fs === ' ' ? ' ' : fs) } } }
  const fmt = (a) => { let i = 1; return str(a[0]).replace(/%(-?\d*)(?:\.(\d+))?([sdif%])/g, (m, w, pr, c) => { if (c === '%') return '%'; const v = a[i++]; let s = c === 's' ? str(v) : c === 'f' ? num(v).toFixed(pr === undefined ? 6 : +pr) : String(Math.trunc(num(v))); const n = Math.abs(parseInt(w || '0', 10)); return w?.startsWith('-') ? s.padEnd(n) : s.padStart(n) }) }
  const exec = (list) => {
    for (const s of list) {
      if (nextFlag) return
      switch (s.t) {
        case 'print': outBuf.push(s.a.length ? s.a.map((x) => str(ev(x))).join(' ') : rec[0]); break
        case 'printf': outBuf.push(fmt(s.a.map(ev)).replace(/\n$/, '')); break
        case 'if': exec(truthy(ev(s.c)) ? s.a : s.b ?? []); break
        case 'forin': for (const k of Object.keys(arr[s.n] ?? {})) { g[s.v] = k; exec(s.b) } break
        case 'next': nextFlag = true; return
        case 'del': if (s.k) delete (arr[s.n] ??= {})[str(ev(s.k))]; else arr[s.n] = {}; break
        case 'expr': ev(s.e); break
      }
    }
  }
  let steps = 0
  const tick = () => { if (++steps > 200000) throw new Error('program too long (limit)') }
  for (const r of rules) if (r.kind === 'BEGIN') exec(r.body)
  for (const line of lines) {
    tick(); NR++; setRec(line); nextFlag = false
    for (const r of rules) { if (r.kind !== 'main') continue; if (r.pat && !truthy(ev(r.pat))) continue; exec(r.body); if (nextFlag) break }
  }
  for (const r of rules) if (r.kind === 'END') exec(r.body)
  return outBuf
}
