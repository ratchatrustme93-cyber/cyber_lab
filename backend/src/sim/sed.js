// Mini sed: s/re/rep/[g|i|N], d, p (with -n), addresses N, N,M, /re/, $ — no file writes (no -i/w/e).
const bre = (p) => { let o = ''; for (let i = 0; i < p.length; i++) { const ch = p[i]; if (ch === '\\' && i + 1 < p.length) { const n = p[++i]; o += '(){}|+?'.includes(n) ? n : '\\' + n } else if ('(){}|+?'.includes(ch)) o += '\\' + ch; else o += ch } return o }
export function parseSed(script, ere = false) {
  const cmds = []
  for (const part of splitCmds(script)) {
    let s = part.trim(); if (!s) continue
    let addr = null
    const a = /^(\d+|\$|\/(?:[^/\\]|\\.)*\/)(?:,(\d+|\$|\/(?:[^/\\]|\\.)*\/))?/.exec(s)
    if (a) { addr = { a: toAddr(a[1]), b: a[2] ? toAddr(a[2]) : null }; s = s.slice(a[0].length).trim() }
    if (s.startsWith('!')) { addr = { ...(addr ?? {}), neg: true }; s = s.slice(1).trim() }
    if (s === 'd' || s === 'p') { cmds.push({ addr, c: s }); continue }
    if (s[0] === 's' && s.length > 3) {
      const d = s[1]; const parts = []; let cur = '', i = 2
      for (; i < s.length && parts.length < 2; i++) { if (s[i] === '\\' && i + 1 < s.length) { cur += s[i] === '\\' && s[i + 1] === d ? d : s[i] + s[i + 1]; i++ } else if (s[i] === d) { parts.push(cur); cur = '' } else cur += s[i] }
      if (parts.length < 2) throw new Error('unterminated `s\' command')
      const flags = s.slice(i)
      if (/[^gpiI0-9]/.test(flags)) throw new Error(`unknown option to \`s' (${flags})`)
      cmds.push({ addr, c: 's', re: new RegExp(ere ? parts[0] : bre(parts[0]), (flags.includes('g') ? 'g' : '') + (/[iI]/.test(flags) ? 'i' : '')), rep: parts[1], p: flags.includes('p') }); continue
    }
    throw new Error(`unknown command: \`${s[0]}'`)
  }
  return cmds
}
const toAddr = (x) => (x === '$' ? { last: true } : x[0] === '/' ? { re: new RegExp(x.slice(1, -1)) } : { n: +x })
function splitCmds(src) { const out = []; let cur = '', slash = 0; for (const ch of src) { if (ch === '/' ) slash++; if ((ch === ';' || ch === '\n') && slash % 2 === 0 && !/^\s*s(.)/.test(cur) || ((ch === ';' || ch === '\n') && /^\s*s(.)/.test(cur) && cur.split(cur.trim()[1]).length > 3)) { out.push(cur); cur = ''; slash = 0 } else cur += ch } out.push(cur); return out }
export function runSed(cmds, lines, quiet) {
  const out = []; const state = cmds.map(() => ({ on: false }))
  const matchA = (a, n, line, last) => (a.last ? last : a.re ? a.re.test(line) : a.n === n)
  lines.forEach((orig, idx) => {
    let line = orig, deleted = false; const n = idx + 1, last = n === lines.length
    for (let k = 0; k < cmds.length; k++) {
      const c = cmds[k]; let hit = true
      if (c.addr?.a) {
        if (c.addr.b) { if (!state[k].on) { if (matchA(c.addr.a, n, line, last)) { state[k].on = true; if (c.addr.b.n !== undefined && c.addr.b.n <= n) state[k].on = false } else hit = false } else if (matchA(c.addr.b, n, line, last)) state[k].on = false; hit = hit && (state[k].on || matchA(c.addr.b, n, line, last) || c.addr.a && true) } else hit = matchA(c.addr.a, n, line, last)
        if (c.addr.b && !hit && !state[k].on) hit = false
      }
      if (c.addr?.neg) hit = !hit
      if (!hit) continue
      if (c.c === 'd') { deleted = true; break }
      if (c.c === 'p') out.push(line)
      if (c.c === 's') { const before = line; line = line.replace(c.re, c.rep.replace(/\\(\d)/g, '$$$1').replace(/(?<!\\)&/g, '$$&').replace(/\\&/g, '&')); if (c.p && line !== before) out.push(line) }
    }
    if (!deleted && !quiet) out.push(line)
  })
  return out
}
