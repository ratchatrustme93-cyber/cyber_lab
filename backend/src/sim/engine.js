// Simulated shell engine — ไม่รันคำสั่งจริงบนเครื่อง ทุกอย่างเป็น state ในหน่วยความจำ
// No child_process, no real fs: everything is an in-memory Map.

const E = { enoent: 'No such file or directory', eacces: 'Permission denied', enotdir: 'Not a directory', eisdir: 'Is a directory' }
const MAX_FILE = 20000

// ---------- path helpers ----------
const parentOf = (p) => (p === '/' ? '/' : p.slice(0, p.lastIndexOf('/')) || '/')
const baseOf = (p) => p.slice(p.lastIndexOf('/') + 1)
const join = (d, n) => (d === '/' ? '/' + n : d + '/' + n)
function resolve(st, p) {
  const home = st.users.get(st.user)?.home ?? '/'
  if (p === '~' || p.startsWith('~/')) p = home + p.slice(1)
  if (!p.startsWith('/')) p = st.cwd + '/' + p
  const out = []
  for (const s of p.split('/')) { if (!s || s === '.') continue; if (s === '..') out.pop(); else out.push(s) }
  return '/' + out.join('/')
}
const children = (st, dir) => [...st.fs.keys()].filter((k) => k !== '/' && parentOf(k) === dir)

// ---------- permissions ----------
function can(st, user, node, bit) {
  const u = st.users.get(user)
  if (u.uid === 0) return bit !== 1 || node.type === 'd' || (node.mode & 0o111) !== 0
  if (node.owner === user) return !!((node.mode >> 6) & bit)
  if (u.allGroups.includes(node.group)) return !!((node.mode >> 3) & bit)
  return !!(node.mode & bit)
}
function lookup(st, user, path) {
  const parts = path === '/' ? [] : path.slice(1).split('/')
  let cur = ''
  for (let i = 0; i < parts.length; i++) {
    const dn = st.fs.get(cur || '/')
    if (!dn) return { err: 'enoent' }
    if (dn.type !== 'd') return { err: 'enotdir' }
    if (!can(st, user, dn, 1)) return { err: 'eacces' }
    cur += '/' + parts[i]
  }
  const n = st.fs.get(path)
  return n ? { node: n } : { err: 'enoent' }
}
// สร้าง/เขียนไฟล์: ต้องมี w+x บนโฟลเดอร์แม่ (หรือ w บนไฟล์เดิม)
function writable(st, user, path) {
  const ex = lookup(st, user, path)
  if (ex.node) {
    if (ex.node.type === 'd') return { err: 'eisdir' }
    return can(st, user, ex.node, 2) ? { node: ex.node } : { err: 'eacces' }
  }
  if (ex.err !== 'enoent') return { err: ex.err }
  const par = lookup(st, user, parentOf(path))
  if (!par.node) return { err: par.err }
  if (par.node.type !== 'd') return { err: 'enotdir' }
  return can(st, user, par.node, 2) && can(st, user, par.node, 1) ? { create: true } : { err: 'eacces' }
}

const modeStr = (n) => {
  const a = 'rwxrwxrwx'.split('').map((c, i) => (n.mode & (1 << (8 - i)) ? c : '-'))
  if (n.mode & 0o4000) a[2] = a[2] === 'x' ? 's' : 'S'
  if (n.mode & 0o2000) a[5] = a[5] === 'x' ? 's' : 'S'
  if (n.mode & 0o1000) a[8] = a[8] === 'x' ? 't' : 'T'
  return (n.type === 'd' ? 'd' : '-') + a.join('')
}
const octal = (m) => (m & 0o7000 ? (m & 0o7777).toString(8).padStart(4, '0') : (m & 0o777).toString(8).padStart(3, '0'))
const newMode = (st, type) => (type === 'd' ? 0o777 : 0o666) & ~st.umask

// ---------- tokenizer ----------
function tokenize(st, line) {
  const toks = []
  let cur = '', has = false, quoted = false
  const push = () => { if (has) toks.push({ t: cur, quoted }); cur = ''; has = false; quoted = false }
  const home = st.users.get(st.user).home
  const vars = { ...Object.fromEntries(st.vars), USER: st.user, HOME: home, PWD: st.cwd }
  const expand = (s) => s.replace(/\$([A-Za-z_][A-Za-z0-9_]*)/g, (_, k) => vars[k] ?? '')
  for (let i = 0; i < line.length; i++) {
    const c = line[i]
    if (c === "'") { const j = line.indexOf("'", i + 1); if (j < 0) throw new Error('unterminated'); cur += line.slice(i + 1, j); i = j; has = quoted = true }
    else if (c === '"') { const j = line.indexOf('"', i + 1); if (j < 0) throw new Error('unterminated'); cur += expand(line.slice(i + 1, j)); i = j; has = quoted = true }
    else if (c === ' ' || c === '\t') push()
    else if (c === '|') { push(); toks.push({ op: '|' }) }
    else if (c === '>') {
      const two = line[i + 1] === '>'
      const prev = cur === '2' && has && !quoted
      if (prev) { cur = ''; has = false }
      else push()
      toks.push({ op: (prev ? '2' : '') + (two ? '>>' : '>') })
      if (two) i++
    } else { cur += c; has = true }
  }
  push()
  return toks.map((x) => (x.op || x.quoted ? x : { ...x, t: expand(x.t) }))
}
const globRe = (g) => new RegExp('^' + g.replace(/[.+^${}()|[\]\\]/g, '\\$&').replace(/\*/g, '.*').replace(/\?/g, '.') + '$')

const envList = (st, c) => {
  const home = st.users.get(c.user).home
  const base = [`USER=${c.user}`, `HOME=${home}`, `SHELL=/bin/bash`, `PWD=${st.cwd}`, 'LANG=en_US.UTF-8', `PATH=${st.vars.get('PATH')}`]
  const extra = [...st.exported].filter((k) => k !== 'PATH' && st.vars.has(k)).map((k) => `${k}=${st.vars.get(k)}`)
  return [...base, ...extra]
}
import { runAwk } from './awk.js'
import { parseSed, runSed } from './sed.js'

// ---------- process / service simulation ----------
const SIG = { HUP: 1, INT: 2, QUIT: 3, KILL: 9, TERM: 15, CONT: 18, STOP: 19 }
const SIGNAME = Object.fromEntries(Object.entries(SIG).map(([k, v]) => [v, k]))
const svcOf = (st, n) => st.services.find((s) => s.name === String(n).replace(/\.service$/, ''))
const jlog = (st, unit, text) => st.journal.push({ u: unit, t: `Dec 06 09:4${st.journal.length % 10}:07 ${st.host} ${unit}[${st.nextPid}]: ${text}` })
function spawn(st, tpl, unit) {
  const p = { ...tpl, pid: st.nextPid++, unit: unit ?? tpl.unit }
  st.procs.push(p)
  return p
}
function killProc(st, p, sig) {
  if (sig === 19) { p.stat = 'T'; return }
  if (sig === 18) { p.stat = p.stat === 'T' ? 'S' : p.stat; return }
  if (sig === 1 && !p.dieOnHup) return
  if (p.ignoreTerm && sig !== 9) return
  st.procs = st.procs.filter((x) => x.pid !== p.pid)
  const sv = p.unit && svcOf(st, p.unit)
  if (sv && sv.active && sv.restart) {
    jlog(st, sv.name, `Main process exited, code=killed, status=${sig}/${SIGNAME[sig] ?? sig}`)
    const np = spawn(st, { ...p, stat: 'Ssl', time: '0:00', pid: undefined }, sv.name)
    sv.pid = np.pid
    jlog(st, sv.name, 'Scheduled restart job, restart counter is at 1.')
  }
}
const psCols = (p) => ({ user: p.user, pid: p.pid, cpu: (p.cpu ?? 0).toFixed(1), mem: (p.mem ?? 0).toFixed(1), vsz: p.vsz ?? 12000, rss: p.rss ?? 3000, tty: p.tty ?? '?', stat: p.stat ?? 'Ss', start: p.start ?? 'Dec04', time: p.time ?? '0:00', cmd: p.cmd })
const allProcs = (st, c) => [{ pid: 4001, user: st.user, ppid: 1, cmd: '-bash', tty: 'pts/0', stat: 'Ss', cpu: 0, mem: 0.1, start: '09:12', time: '0:00' }, ...st.procs, { pid: 9999, user: c.user, ppid: 4001, cmd: 'ps', tty: 'pts/0', stat: 'R+', cpu: 0, mem: 0, start: '09:41', time: '0:00' }].sort((a, b) => a.pid - b.pid)

// ---------- network simulation ----------
const nameOf = (p) => (p.cmd.split(' ')[0].split('/').pop() || '').replace(/^-/, '')
const ipRe = /^\d{1,3}(\.\d{1,3}){3}$/
function hostsMap(st) {
  const f = lookup(st, 'root', '/etc/hosts'); const m = {}
  if (f.node) for (const l of f.node.content.split('\n')) { const t = l.replace(/#.*/, '').trim().split(/\s+/); if (t.length > 1) for (const n of t.slice(1)) m[n] = t[0] }
  return m
}
const dnsA = (st, name) => st.net.dns[name]?.A?.[0]
const resolveHost = (st, name) => ipRe.test(name) ? name : (hostsMap(st)[name] ?? dnsA(st, name))
const fwBlockedOut = (st, ip) => st.net.fw.enabled && st.net.fw.rules.some((r) => r.act === 'deny' && r.dir === 'out' && r.who === ip)
const liveSockets = (st) => st.net.sockets.filter((k) => (k.pid == null || st.procs.some((p) => p.pid === k.pid)) && !(k.remote && fwBlockedOut(st, k.remote.split(':')[0])))

// ---------- commands ----------
class Out {
  constructor() { this.l = [] }
  o(s = '') { this.l.push(['o', s]) }
  e(s) { this.l.push(['e', s]) }
}
const fsErr = (k) => E[k] ?? E.eacces

function parseFlags(args, allowed) {
  const flags = new Set(); const rest = []; let stop = false
  for (const a of args) {
    if (!stop && a === '--') { stop = true; continue }
    if (!stop && /^-[a-zA-Z]+$/.test(a)) { for (const ch of a.slice(1)) flags.add(ch) } else rest.push(a)
  }
  const bad = [...flags].find((f) => !allowed.includes(f))
  return { flags, rest, bad }
}
const readText = (st, ctx, path, out, cmd) => {
  const r = lookup(st, ctx.user, resolve(st, path))
  if (!r.node) { out.e(`${cmd}: ${path}: ${fsErr(r.err)}`); return null }
  if (r.node.type === 'd') { out.e(`${cmd}: ${path}: ${E.eisdir}`); return null }
  if (!can(st, ctx.user, r.node, 4)) { out.e(`${cmd}: ${path}: ${E.eacces}`); return null }
  return r.node.content ?? ''
}
const linesOf = (s) => { const a = s.split('\n'); if (a[a.length - 1] === '') a.pop(); return a }

const CMDS = {
  pwd: (st, c, a, out) => out.o(st.cwd),
  whoami: (st, c, a, out) => out.o(c.user),
  hostname: (st, c, a, out) => out.o(st.host),
  date: (st, c, a, out) => out.o('Sat Dec  6 09:41:07 +07 2026'),
  uname: (st, c, a, out) => out.o(a.includes('-a') ? `Linux ${st.host} 6.8.0-45-generic #45-Ubuntu SMP x86_64 GNU/Linux` : 'Linux'),
  echo: (st, c, a, out) => { const n = a[0] === '-n'; out.o(a.slice(n ? 1 : 0).join(' ')) },
  clear: (st, c, a, out) => { out.clear = true },
  id: (st, c, a, out) => {
    const name = a[0] ?? c.user; const u = st.users.get(name)
    if (!u) return out.e(`id: ‘${name}’: no such user`)
    const g = (n) => `${st.gids[n]}(${n})`
    out.o(`uid=${u.uid}(${name}) gid=${st.gids[u.primary]}(${u.primary}) groups=${u.allGroups.map(g).join(',')}`)
  },
  groups: (st, c, a, out) => out.o((st.users.get(a[0] ?? c.user)?.allGroups ?? []).join(' ')),
  cd: (st, c, a, out) => {
    const p = resolve(st, a[0] ?? '~')
    const r = lookup(st, c.user, p)
    if (!r.node) return out.e(`bash: cd: ${a[0]}: ${fsErr(r.err)}`)
    if (r.node.type !== 'd') return out.e(`bash: cd: ${a[0]}: ${E.enotdir}`)
    if (!can(st, c.user, r.node, 1)) return out.e(`bash: cd: ${a[0]}: ${E.eacces}`)
    st.cwd = p
  },
  ls: (st, c, args, out) => {
    const { flags, rest, bad } = parseFlags(args, ['l', 'a', 'A', 'h', 'd'])
    if (bad) return out.e(`ls: invalid option -- '${bad}'`)
    const long = flags.has('l'), all = flags.has('a')
    const targets = rest.length ? rest : ['.']
    const row = (path, name) => {
      const n = st.fs.get(path)
      const size = n.type === 'd' ? 4096 : (n.content ?? '').length
      return { cols: [modeStr(n), n.type === 'd' ? '2' : '1', n.owner, n.group, String(size), 'Dec  6 09:12'], name }
    }
    const fmt = (rows) => {
      if (!long) return out.o(rows.map((r) => r.name).join('  '))
      const w = [0, 1, 2, 3, 4].map((i) => Math.max(...rows.map((r) => r.cols[i].length)))
      for (const r of rows) out.o(`${r.cols[0]} ${r.cols[1].padStart(w[1])} ${r.cols[2].padEnd(w[2])} ${r.cols[3].padEnd(w[3])} ${r.cols[4].padStart(w[4])} ${r.cols[5]} ${r.name}`)
    }
    targets.forEach((t, idx) => {
      const p = resolve(st, t); const r = lookup(st, c.user, p)
      if (!r.node) return out.e(`ls: cannot access '${t}': ${fsErr(r.err)}`)
      if (r.node.type !== 'd' || flags.has('d')) return fmt([row(p, t)])
      if (!can(st, c.user, r.node, 4)) return out.e(`ls: cannot open directory '${t}': ${E.eacces}`)
      if (targets.length > 1) out.o((idx ? '\n' : '') + t + ':')
      let names = children(st, p).map(baseOf).sort((a, b) => a.localeCompare(b))
      if (!all && !flags.has('A')) names = names.filter((n) => !n.startsWith('.'))
      const rows = names.map((n) => row(join(p, n), n))
      if (all) rows.unshift(row(p, '.'), row(parentOf(p), '..'))
      if (long) out.o(`total ${rows.length * 4}`)
      fmt(rows)
    })
  },
  cat: (st, c, args, out, stdin) => {
    if (!args.length) return stdin != null && out.o(stdin.replace(/\n$/, ''))
    for (const a of args) { const t = readText(st, c, a, out, 'cat'); if (t != null) out.o(t.replace(/\n$/, '')) }
  },
  head: (st, c, args, out, stdin) => headTail(st, c, args, out, stdin, 'head'),
  tail: (st, c, args, out, stdin) => headTail(st, c, args, out, stdin, 'tail'),
  wc: (st, c, args, out, stdin) => {
    const { flags, rest } = parseFlags(args, ['l', 'w', 'c'])
    const one = (txt, name) => {
      const v = []
      if (!flags.size || flags.has('l')) v.push(txt === '' ? 0 : txt.split('\n').length - (txt.endsWith('\n') ? 1 : 0))
      if (!flags.size || flags.has('w')) v.push(txt.split(/\s+/).filter(Boolean).length)
      if (!flags.size || flags.has('c')) v.push(txt.length)
      out.o(v.join(' ') + (name ? ' ' + name : ''))
    }
    if (!rest.length) return one(stdin ?? '', '')
    for (const f of rest) { const t = readText(st, c, f, out, 'wc'); if (t != null) one(t, f) }
  },
  grep: (st, c, args, out, stdin) => {
    const { flags, rest, bad } = parseFlags(args, ['i', 'n', 'v', 'c', 'r', 'R', 'l'])
    if (bad) return out.e(`grep: invalid option -- '${bad}'`)
    if (!rest.length) return out.e('Usage: grep [OPTION]... PATTERN [FILE]...')
    const pat = rest[0]; if (pat.length > 100) return out.e('grep: pattern too long')
    // ค้นแบบข้อความตรงๆ + รองรับ ^ $ และ | (ไม่ใช้ regex เต็มรูปแบบ เพื่อกัน ReDoS)
    const alts = pat.split('|').map((p) => ({ s: p.replace(/^\^/, '').replace(/\$$/, ''), a: p.startsWith('^'), z: p.endsWith('$') && p.length > 1 }))
    const ci = flags.has('i')
    const hit = (ln) => alts.some(({ s, a, z }) => {
      const L = ci ? ln.toLowerCase() : ln, S = ci ? s.toLowerCase() : s
      return a && z ? L === S : a ? L.startsWith(S) : z ? L.endsWith(S) : L.includes(S)
    })
    const run = (txt, name) => {
      let n = 0
      linesOf(txt).forEach((ln, i) => {
        if (hit(ln) === flags.has('v')) return
        n++
        if (!flags.has('c')) out.o((name ? name + ':' : '') + (flags.has('n') ? i + 1 + ':' : '') + ln)
      })
      if (flags.has('c')) out.o(String(n))
      if (flags.has('l') && n) out.o(name)
    }
    if (flags.has('r') || flags.has('R')) {
      const walk = (p, shown) => {
        const r = lookup(st, c.user, p)
        if (!r.node) return out.e(`grep: ${shown}: ${fsErr(r.err)}`)
        if (r.node.type === 'd') {
          if (!can(st, c.user, r.node, 4) || !can(st, c.user, r.node, 1)) return out.e(`grep: ${shown}: ${E.eacces}`)
          for (const n of children(st, p).map(baseOf).sort()) walk(join(p, n), shown === '/' ? '/' + n : shown.replace(/\/$/, '') + '/' + n)
        } else if (!can(st, c.user, r.node, 4)) out.e(`grep: ${shown}: ${E.eacces}`)
        else if (flags.has('l')) { if (linesOf(r.node.content ?? '').some(hit) !== flags.has('v')) out.o(shown) }
        else run(r.node.content ?? '', shown)
      }
      const start = rest.slice(1).length ? rest.slice(1) : ['.']
      return start.forEach((t) => walk(resolve(st, t), t))
    }
    const files = rest.slice(1)
    if (!files.length) return run(stdin ?? '', '')
    for (const f of files) { const t = readText(st, c, f, out, 'grep'); if (t != null) run(t, files.length > 1 ? f : '') }
  },
  touch: (st, c, args, out) => {
    for (const a of args) {
      const p = resolve(st, a); const w = writable(st, c.user, p)
      if (w.err && w.err !== 'eisdir') out.e(`touch: cannot touch '${a}': ${fsErr(w.err)}`)
      else if (w.create) st.fs.set(p, { type: 'f', owner: c.user, group: st.users.get(c.user).primary, mode: newMode(st, 'f'), content: '' })
    }
  },
  mkdir: (st, c, args, out) => {
    const { flags, rest } = parseFlags(args, ['p'])
    for (const a of rest) {
      const p = resolve(st, a)
      if (st.fs.has(p)) { if (!flags.has('p')) out.e(`mkdir: cannot create directory '${a}': File exists`); continue }
      const par = lookup(st, c.user, parentOf(p))
      if (!par.node) { out.e(`mkdir: cannot create directory '${a}': ${fsErr(par.err)}`); continue }
      if (!can(st, c.user, par.node, 2) || !can(st, c.user, par.node, 1)) { out.e(`mkdir: cannot create directory '${a}': ${E.eacces}`); continue }
      st.fs.set(p, { type: 'd', owner: c.user, group: st.users.get(c.user).primary, mode: newMode(st, 'd') })
    }
  },
  rm: (st, c, args, out) => {
    const { flags, rest, bad } = parseFlags(args, ['r', 'f', 'R'])
    if (bad) return out.e(`rm: invalid option -- '${bad}'`)
    for (const a of rest) {
      const p = resolve(st, a)
      if (p === '/') { out.e("rm: it is dangerous to operate recursively on '/'"); continue }
      const r = lookup(st, c.user, p)
      if (!r.node) { if (!flags.has('f')) out.e(`rm: cannot remove '${a}': ${fsErr(r.err)}`); continue }
      const par = st.fs.get(parentOf(p))
      if (!can(st, c.user, par, 2) || !can(st, c.user, par, 1)) { out.e(`rm: cannot remove '${a}': ${E.eacces}`); continue }
      if (r.node.type === 'd') {
        if (!flags.has('r') && !flags.has('R')) { out.e(`rm: cannot remove '${a}': ${E.eisdir}`); continue }
        for (const k of [...st.fs.keys()]) if (k === p || k.startsWith(p + '/')) st.fs.delete(k)
      } else st.fs.delete(p)
    }
  },
  chmod: (st, c, args, out) => {
    if (args.length < 2) return out.e('chmod: missing operand')
    const [spec, ...files] = args
    for (const a of files) {
      const p = resolve(st, a); const r = lookup(st, c.user, p)
      if (!r.node) { out.e(`chmod: cannot access '${a}': ${fsErr(r.err)}`); continue }
      if (c.user !== 'root' && r.node.owner !== c.user) { out.e(`chmod: changing permissions of '${a}': Operation not permitted`); continue }
      let m = r.node.mode
      if (/^[0-7]{3,4}$/.test(spec)) {
        m = parseInt(spec, 8) & 0o7777
        if (spec.length === 3) m = (m & 0o777) | (r.node.type === 'd' ? r.node.mode & 0o7000 : 0)
      } else {
        for (const cl of spec.split(',')) {
          const x = /^([ugoa]*)([+\-=])([rwxst]*)$/.exec(cl)
          if (!x) return out.e(`chmod: invalid mode: ‘${spec}’`)
          const who = x[1] === '' || x[1].includes('a') ? 'ugo' : x[1]
          const v = [...x[3]].reduce((s, ch) => s | ({ r: 4, w: 2, x: 1 }[ch] ?? 0), 0)
          const sp = (x[3].includes('s') ? (who.includes('u') ? 0o4000 : 0) | (who.includes('g') ? 0o2000 : 0) : 0) | (x[3].includes('t') ? 0o1000 : 0)
          for (const w of who) {
            const sh = { u: 6, g: 3, o: 0 }[w]
            if (x[2] === '+') m |= v << sh
            else if (x[2] === '-') m &= ~(v << sh)
            else m = (m & ~(7 << sh)) | (v << sh)
          }
          if (x[2] === '-') m &= ~sp; else m |= sp
        }
      }
      r.node.mode = m & 0o7777
    }
  },
  chown: (st, c, args, out) => {
    if (args.length < 2) return out.e('chown: missing operand')
    if (c.user !== 'root') return out.e(`chown: changing ownership of '${args[1]}': Operation not permitted`)
    const [o, g] = args[0].split(':')
    for (const a of args.slice(1)) {
      const r = lookup(st, 'root', resolve(st, a))
      if (!r.node) { out.e(`chown: cannot access '${a}': ${E.enoent}`); continue }
      if (o) { if (!st.users.has(o)) return out.e(`chown: invalid user: ‘${args[0]}’`); r.node.owner = o }
      if (g) { if (!(g in st.gids)) return out.e(`chown: invalid group: ‘${args[0]}’`); r.node.group = g }
    }
  },
  find: (st, c, args, out) => {
    const paths = []; let i = 0
    while (i < args.length && !args[i].startsWith('-')) paths.push(args[i++])
    const f = { name: null, type: null, perm: null, user: null }
    for (; i < args.length; i += 2) {
      const k = args[i], v = args[i + 1]
      if (v == null) return out.e(`find: missing argument to '${k}'`)
      if (k === '-name') f.name = globRe(v)
      else if (k === '-type' && (v === 'f' || v === 'd')) f.type = v
      else if (k === '-user') f.user = v
      else if (k === '-perm' && /^[-/]?[0-7]{3,4}$/.test(v)) f.perm = { kind: v[0] === '-' ? 'all' : v[0] === '/' ? 'any' : 'exact', m: parseInt(v.replace(/^[-/]/, ''), 8) }
      else return out.e(`find: unknown predicate '${k}'`)
    }
    const match = (n, p) =>
      (!f.name || f.name.test(baseOf(p))) && (!f.type || (f.type === 'd') === (n.type === 'd')) &&
      (!f.user || n.owner === f.user) && (!f.perm || (f.perm.kind === 'all' ? (n.mode & f.perm.m) === f.perm.m : f.perm.kind === 'any' ? (n.mode & f.perm.m) !== 0 : (n.mode & 0o7777) === f.perm.m))
    const walk = (p, shown) => {
      const r = lookup(st, c.user, p)
      if (!r.node) return out.e(`find: ‘${shown}’: ${fsErr(r.err)}`)
      if (match(r.node, p)) out.o(shown)
      if (r.node.type !== 'd') return
      if (!can(st, c.user, r.node, 4) || !can(st, c.user, r.node, 1)) return out.e(`find: ‘${shown}’: ${E.eacces}`)
      for (const n of children(st, p).map(baseOf).sort()) walk(join(p, n), shown === '/' ? '/' + n : shown + '/' + n)
    }
    for (const p of paths.length ? paths : ['.']) walk(resolve(st, p), p)
  },
  sudo: (st, c, args, out, stdin, run) => {
    const u = st.users.get(st.user)
    if (args[0] === '-l') return u.groups.includes('sudo') ? out.o(`User ${st.user} may run the following commands on ${st.host}:\n    (ALL : ALL) ALL`) : out.e(`Sorry, user ${st.user} may not run sudo on ${st.host}.`)
    if (!u.groups.includes('sudo')) return out.e(`${st.user} is not in the sudoers file.  This incident will be reported.`)
    if (!args.length) return out.e('usage: sudo command')
    run(args, { user: 'root' }, out, stdin)
  },
  sort: (st, c, args, out, stdin) => {
    const { flags, rest, bad } = parseFlags(args, ['r', 'n', 'u'])
    if (bad) return out.e(`sort: invalid option -- '${bad}'`)
    let ls = []
    if (!rest.length) ls = linesOf(stdin ?? '')
    else for (const f of rest) { const t = readText(st, c, f, out, 'sort'); if (t != null) ls.push(...linesOf(t)) }
    ls.sort(flags.has('n') ? (a, b) => (parseFloat(a) || 0) - (parseFloat(b) || 0) || (a < b ? -1 : a > b ? 1 : 0) : (a, b) => (a < b ? -1 : a > b ? 1 : 0))
    if (flags.has('r')) ls.reverse()
    if (flags.has('u')) ls = ls.filter((x, i) => i === 0 || x !== ls[i - 1])
    ls.forEach((x) => out.o(x))
  },
  tee: (st, c, args, out, stdin) => {
    const { flags, rest } = parseFlags(args, ['a'])
    const txt = stdin ?? ''
    for (const f of rest) {
      const p = resolve(st, f); const w = writable(st, c.user, p)
      if (w.err) { out.e(`tee: ${f}: ${fsErr(w.err)}`); continue }
      if (w.create) st.fs.set(p, { type: 'f', owner: c.user, group: st.users.get(c.user).primary, mode: newMode(st, 'f'), content: txt.slice(0, MAX_FILE) })
      else w.node.content = ((flags.has('a') ? w.node.content ?? '' : '') + txt).slice(0, MAX_FILE)
    }
    linesOf(txt).forEach((l) => out.o(l))
  },
  uniq: (st, c, args, out, stdin) => {
    const { flags, rest } = parseFlags(args, ['c', 'd'])
    let ls = []
    if (!rest.length) ls = linesOf(stdin ?? '')
    else { const t = readText(st, c, rest[0], out, 'uniq'); if (t == null) return; ls = linesOf(t) }
    const groups = []
    for (const x of ls) { if (groups.length && groups[groups.length - 1][0] === x) groups[groups.length - 1][1]++; else groups.push([x, 1]) }
    for (const [x, n] of groups) { if (flags.has('d') && n < 2) continue; out.o(flags.has('c') ? `${String(n).padStart(7)} ${x}` : x) }
  },
  cut: (st, c, args, out, stdin) => {
    let d = '\t', f = null; const files = []
    for (let i = 0; i < args.length; i++) {
      if (args[i] === '-d') d = args[++i] ?? '\t'
      else if (args[i].startsWith('-d') && args[i].length > 2) d = args[i].slice(2)
      else if (args[i] === '-f') f = args[++i]
      else if (args[i].startsWith('-f')) f = args[i].slice(2)
      else files.push(args[i])
    }
    if (!f || !/^[0-9]+(-[0-9]*)?(,[0-9]+(-[0-9]*)?)*$/.test(f)) return out.e('cut: you must specify a list of fields (-f)')
    const want = (i) => f.split(',').some((r) => { const [a, b] = r.split('-'); return b === undefined ? +a === i : i >= +a && (b === '' || i <= +b) })
    const doit = (t) => linesOf(t).forEach((ln) => out.o(ln.includes(d) ? ln.split(d).filter((_, i) => want(i + 1)).join(d) : ln))
    if (!files.length) return doit(stdin ?? '')
    for (const x of files) { const t = readText(st, c, x, out, 'cut'); if (t != null) doit(t) }
  },
  cp: (st, c, args, out) => {
    const { flags, rest, bad } = parseFlags(args, ['r', 'R', 'f'])
    if (bad) return out.e(`cp: invalid option -- '${bad}'`)
    if (rest.length < 2) return out.e('cp: missing file operand')
    const dstArg = rest[rest.length - 1], srcs = rest.slice(0, -1)
    const dp = resolve(st, dstArg), dr = lookup(st, c.user, dp)
    if (srcs.length > 1 && !(dr.node && dr.node.type === 'd')) return out.e(`cp: target '${dstArg}' is not a directory`)
    const grp = st.users.get(c.user).primary
    for (const a of srcs) {
      const sp = resolve(st, a), sr = lookup(st, c.user, sp)
      if (!sr.node) { out.e(`cp: cannot stat '${a}': ${fsErr(sr.err)}`); continue }
      if (sr.node.type === 'd' && !flags.has('r') && !flags.has('R')) { out.e(`cp: -r not specified; omitting directory '${a}'`); continue }
      const target = dr.node && dr.node.type === 'd' ? join(dp, baseOf(sp)) : dp
      if (target === sp || target.startsWith(sp + '/')) { out.e(`cp: cannot copy '${a}' into itself`); continue }
      const items = [[sp, target]]
      if (sr.node.type === 'd') for (const k of st.fs.keys()) if (k.startsWith(sp + '/')) items.push([k, target + k.slice(sp.length)])
      for (const [from, to] of items) {
        const sn = st.fs.get(from)
        if (sn.type === 'f' && !can(st, c.user, sn, 4)) { out.e(`cp: cannot open '${from === sp ? a : from}' for reading: ${E.eacces}`); continue }
        const w = sn.type === 'd' && st.fs.has(to) ? { node: st.fs.get(to) } : writable(st, c.user, to)
        if (w.err) { out.e(`cp: cannot create regular file '${to}': ${fsErr(w.err)}`); continue }
        if (w.node && w.node.type === 'f') w.node.content = sn.content
        else if (!w.node) st.fs.set(to, { type: sn.type, owner: c.user, group: grp, mode: sn.mode & ~st.umask & 0o777, content: sn.content })
      }
    }
  },
  mv: (st, c, args, out) => {
    if (args.length < 2) return out.e('mv: missing file operand')
    const dstArg = args[args.length - 1], srcs = args.slice(0, -1)
    const dp = resolve(st, dstArg), dr = lookup(st, c.user, dp)
    if (srcs.length > 1 && !(dr.node && dr.node.type === 'd')) return out.e(`mv: target '${dstArg}' is not a directory`)
    for (const a of srcs) {
      const sp = resolve(st, a), sr = lookup(st, c.user, sp)
      if (!sr.node) { out.e(`mv: cannot stat '${a}': ${fsErr(sr.err)}`); continue }
      const target = dr.node && dr.node.type === 'd' ? join(dp, baseOf(sp)) : dp
      if (target === sp || target.startsWith(sp + '/')) { out.e(`mv: cannot move '${a}' to a subdirectory of itself`); continue }
      const sPar = st.fs.get(parentOf(sp)), tPar = lookup(st, c.user, parentOf(target))
      if (!tPar.node) { out.e(`mv: cannot move '${a}' to '${dstArg}': ${fsErr(tPar.err)}`); continue }
      if (![sPar, tPar.node].every((d) => can(st, c.user, d, 2) && can(st, c.user, d, 1))) { out.e(`mv: cannot move '${a}' to '${dstArg}': ${E.eacces}`); continue }
      if (st.fs.get(target)?.type === 'd') { out.e(`mv: cannot overwrite directory '${target}'`); continue }
      for (const k of [...st.fs.keys()]) if (k === sp || k.startsWith(sp + '/')) { const nn = st.fs.get(k); st.fs.delete(k); st.fs.set(target + k.slice(sp.length), nn) }
    }
  },
  umask: (st, c, args, out) => {
    if (!args.length) return out.o(st.umask.toString(8).padStart(4, '0'))
    if (!/^[0-7]{1,4}$/.test(args[0])) return out.e(`bash: umask: ${args[0]}: octal number out of range`)
    st.umask = parseInt(args[0], 8) & 0o777
  },
  env: (st, c, args, out) => envList(st, c).forEach((l) => out.o(l)),
  printenv: (st, c, args, out) => {
    if (!args.length) return envList(st, c).forEach((l) => out.o(l))
    for (const a of args) { const l = envList(st, c).find((x) => x.startsWith(a + '=')); if (l) out.o(l.slice(a.length + 1)) }
  },
  export: (st, c, args, out) => {
    for (const a of args) {
      const m = /^([A-Za-z_][A-Za-z0-9_]*)(?:=(.*))?$/.exec(a)
      if (!m) { out.e(`bash: export: \`${a}': not a valid identifier`); continue }
      if (m[2] !== undefined) st.vars.set(m[1], m[2])
      st.exported.add(m[1])
    }
  },
  unset: (st, c, args) => { for (const a of args) { st.vars.delete(a); st.exported.delete(a) } },
  history: (st, c, args, out) => st.history.forEach((h, i) => out.o(`${String(i + 1).padStart(5)}  ${h}`)),
  ps: (st, c, args, out) => {
    const a = args.join(' ')
    const bsd = /^(-?[aux]+)$/.test(args[0] ?? '') && !/^-e/.test(args[0] ?? '')
    const procs = allProcs(st, c)
    const row = (cols) => out.o(cols.join(' '))
    if (!args.length) {
      out.o('    PID TTY          TIME CMD')
      return procs.filter((p) => p.tty === 'pts/0').forEach((p) => out.o(`${String(p.pid).padStart(7)} ${'pts/0'.padEnd(8)} 00:00:00 ${p.cmd.replace(/^-/, '').split(' ')[0]}`))
    }
    if (a === '-ef' || a === '-eF' || a === '-e -f') {
      out.o('UID          PID    PPID  C STIME TTY          TIME CMD')
      return procs.forEach((p) => out.o(`${p.user.slice(0, 8).padEnd(8)} ${String(p.pid).padStart(7)} ${String(p.ppid ?? 1).padStart(7)} ${String(Math.round(p.cpu ?? 0)).padStart(2)} ${(p.start ?? 'Dec04').padEnd(5)} ${(p.tty ?? '?').padEnd(8)} ${(p.time ?? '0:00').padStart(8)} ${p.cmd}`))
    }
    if (a === '-e' || a === '-A') {
      out.o('    PID TTY          TIME CMD')
      return procs.forEach((p) => out.o(`${String(p.pid).padStart(7)} ${(p.tty ?? '?').padEnd(8)} 00:${(p.time ?? '0:00').padStart(5, '0')} ${p.cmd.replace(/^-/, '').split(' ')[0].split('/').pop()}`))
    }
    if (bsd) {
      const l = a.replace('-', '')
      if (l.includes('u')) {
        out.o('USER         PID %CPU %MEM    VSZ   RSS TTY      STAT START   TIME COMMAND')
        return procs.filter((p) => l.includes('a') || l.includes('x') || p.user === c.user).forEach((p) => { const q = psCols(p); out.o(`${q.user.slice(0, 8).padEnd(8)} ${String(q.pid).padStart(7)} ${q.cpu.padStart(4)} ${q.mem.padStart(4)} ${String(q.vsz).padStart(6)} ${String(q.rss).padStart(5)} ${q.tty.padEnd(8)} ${q.stat.padEnd(4)} ${q.start.padEnd(7)} ${q.time.padStart(4)} ${q.cmd}`) })
      }
      out.o('    PID TTY      STAT   TIME COMMAND')
      return procs.filter((p) => l.includes('a') || p.user === c.user).forEach((p) => out.o(`${String(p.pid).padStart(7)} ${(p.tty ?? '?').padEnd(8)} ${(p.stat ?? 'Ss').padEnd(5)} ${(p.time ?? '0:00').padStart(5)} ${p.cmd}`))
    }
    out.e('ps: อาร์กิวเมนต์ที่เทอร์มินัลจำลองรองรับ: (ว่าง) | aux | ax | x | -ef | -e')
  },
  top: (st, c, args, out) => {
    const ps = [...st.procs].sort((a, b) => (b.cpu ?? 0) - (a.cpu ?? 0))
    const load = ps.reduce((s, p) => s + (p.cpu ?? 0), 0) / 100
    out.o(`top - 09:41:07 up ${st.uptime ?? '1 day,  1:26'},  1 user,  load average: ${load.toFixed(2)}, ${(load * 0.95).toFixed(2)}, ${(load * 0.9).toFixed(2)}`)
    out.o(`Tasks: ${ps.length + 2} total,   ${ps.filter((p) => (p.cpu ?? 0) > 0.5).length + 1} running, ${ps.length} sleeping`)
    out.o('(เทอร์มินัลจำลองแสดง top เป็นภาพนิ่ง 1 ครั้ง เหมือน top -b -n 1)')
    out.o('    PID USER      PR  NI    VIRT    RES  S  %CPU  %MEM     TIME+ COMMAND')
    ps.slice(0, 12).forEach((p) => out.o(`${String(p.pid).padStart(7)} ${p.user.slice(0, 8).padEnd(8)}  20   0 ${String(p.vsz ?? 12000).padStart(7)} ${String(p.rss ?? 3000).padStart(6)}  ${(p.stat ?? 'S')[0]} ${(p.cpu ?? 0).toFixed(1).padStart(5)} ${(p.mem ?? 0).toFixed(1).padStart(5)} ${(p.time ?? '0:00').padStart(9)} ${p.cmd.split(' ')[0].split('/').pop()}`))
  },
  kill: (st, c, args, out) => {
    if (args[0] === '-l') return out.o(Object.entries(SIG).map(([k, v]) => `${v}) SIG${k}`).join('  '))
    let sig = 15
    if (/^-/.test(args[0] ?? '')) {
      const t = args.shift().slice(1).replace(/^SIG/, '')
      sig = /^\d+$/.test(t) ? +t : SIG[t]
      if (!sig || !SIGNAME[sig]) return out.e(`bash: kill: ${t}: invalid signal specification`)
    }
    if (!args.length) return out.e('kill: usage: kill [-s sigspec | -n signum | -sigspec] pid | jobspec ... or kill -l [sigspec]')
    for (const a of args) {
      if (!/^\d+$/.test(a)) { out.e(`bash: kill: ${a}: arguments must be process or job IDs`); continue }
      const p = st.procs.find((x) => x.pid === +a)
      if (!p) { out.e(`bash: kill: (${a}) - No such process`); continue }
      if (c.user !== 'root' && p.user !== c.user) { out.e(`bash: kill: (${a}) - Operation not permitted`); continue }
      killProc(st, p, sig)
    }
  },
  killall: (st, c, args, out) => {
    let sig = 15
    if (/^-/.test(args[0] ?? '')) { const t = args.shift().slice(1).replace(/^SIG/, ''); sig = /^\d+$/.test(t) ? +t : SIG[t]; if (!sig) return out.e('killall: invalid signal') }
    for (const n of args) {
      const m = st.procs.filter((p) => p.cmd.split(' ')[0].split('/').pop() === n)
      if (!m.length) { out.e(`${n}: no process found`); continue }
      for (const p of m) { if (c.user !== 'root' && p.user !== c.user) { out.e(`${n}(${p.pid}): Operation not permitted`); continue } killProc(st, p, sig) }
    }
  },
  systemctl: (st, c, args, out) => {
    const sub = args[0]; const rest = args.slice(1).filter((x) => !x.startsWith('--'))
    const root = c.user === 'root'
    const need = (n) => out.e(`Failed to ${sub} ${n}.service: Interactive authentication required.\nSee system logs and 'systemctl status ${n}.service' for details.`)
    if (sub === 'list-units' || sub === 'list-unit-files' || !sub) {
      if (sub === 'list-unit-files') { out.o('UNIT FILE                STATE'); st.services.forEach((v) => out.o(`${(v.name + '.service').padEnd(24)} ${v.enabled ? 'enabled' : 'disabled'}`)); return out.o(`\n${st.services.length} unit files listed.`) }
      out.o('UNIT                     LOAD   ACTIVE SUB     DESCRIPTION')
      st.services.filter((v) => v.active || args.includes('--all')).forEach((v) => out.o(`${(v.name + '.service').padEnd(24)} loaded ${v.active ? 'active   running' : 'inactive dead   '} ${v.desc}`))
      return out.o(`\n${st.services.filter((v) => v.active).length} loaded units listed.`)
    }
    if (sub === 'daemon-reload') return root ? undefined : out.e('Failed to reload daemon: Interactive authentication required.')
    if (!rest.length) return out.e('Too few arguments.')
    for (const n0 of rest) {
      const sv = svcOf(st, n0), n = n0.replace(/\.service$/, '')
      if (!sv) { out.e(`Unit ${n}.service could not be found.`); continue }
      if (sub === 'status') {
        out.o(`${sv.active ? '●' : '○'} ${sv.name}.service - ${sv.desc}`)
        out.o(`     Loaded: loaded (${sv.file}; ${sv.enabled ? 'enabled' : 'disabled'}; preset: enabled)`)
        out.o(sv.active ? '     Active: active (running) since Fri 2026-12-05 03:14:02 +07; 6h ago' : '     Active: inactive (dead)')
        if (sv.active) {
          const p = st.procs.find((x) => x.pid === sv.pid)
          out.o(`   Main PID: ${sv.pid} (${(p?.cmd ?? sv.name).split(' ')[0].split('/').pop()})`)
          out.o(`      Tasks: 1`)
          out.o(`     CGroup: /system.slice/${sv.name}.service`)
          out.o(`             └─${sv.pid} ${p?.cmd ?? ''}`)
        }
        const lines = st.journal.filter((j) => j.u === sv.name).slice(-4)
        if (lines.length) { out.o(''); lines.forEach((j) => out.o(j.t)) }
      } else if (sub === 'is-active') out.o(sv.active ? 'active' : 'inactive')
      else if (sub === 'is-enabled') out.o(sv.enabled ? 'enabled' : 'disabled')
      else if (sub === 'cat') { const f = lookup(st, c.user, sv.file); out.o(f.node ? `# ${sv.file}\n${f.node.content.replace(/\n$/, '')}` : '# (ไม่พบไฟล์)') }
      else if (['start', 'stop', 'restart', 'enable', 'disable'].includes(sub)) {
        if (!root) { need(n); continue }
        if (sub === 'start' || sub === 'restart') {
          if (sv.active && sub === 'restart') st.procs = st.procs.filter((p) => p.unit !== sv.name)
          if (!sv.active || sub === 'restart') { sv.active = true; const np = spawn(st, { ...sv.proc }, sv.name); sv.pid = np.pid; jlog(st, sv.name, `Started ${sv.desc}.`) }
        } else if (sub === 'stop') { sv.active = false; st.procs = st.procs.filter((p) => p.unit !== sv.name); jlog(st, sv.name, `Stopped ${sv.desc}.`) }
        else if (sub === 'enable') { sv.enabled = true; out.o(`Created symlink /etc/systemd/system/multi-user.target.wants/${sv.name}.service → ${sv.file}.`) }
        else { sv.enabled = false; out.o(`Removed "/etc/systemd/system/multi-user.target.wants/${sv.name}.service".`) }
      } else out.e(`Unknown command verb ${sub}.`)
    }
  },
  journalctl: (st, c, args, out) => {
    const u = st.users.get(c.user)
    if (c.user !== 'root' && !u.allGroups.some((g) => g === 'adm' || g === 'systemd-journal')) {
      return out.e('Hint: You are currently not seeing messages from other users and the system.\n      Users in groups \'adm\', \'systemd-journal\' can see all messages.\n-- No entries --')
    }
    let unit = null, n = null, rev = false
    for (let i = 0; i < args.length; i++) {
      if (args[i] === '-u' || args[i] === '--unit') unit = (args[++i] ?? '').replace(/\.service$/, '')
      else if (args[i].startsWith('--unit=')) unit = args[i].slice(7).replace(/\.service$/, '')
      else if (args[i] === '-n') n = parseInt(args[++i], 10)
      else if (args[i] === '-r') rev = true
      else if (['-p', '-S', '--since', '-U', '--until'].includes(args[i])) i++
    }
    let ls = st.journal.filter((j) => !unit || j.u === unit).map((j) => j.t)
    if (unit && !st.services.some((s) => s.name === unit) && !ls.length) return out.o('-- No entries --')
    if (n != null) ls = ls.slice(-n)
    if (rev) ls.reverse()
    out.o(`-- Logs begin at Fri 2026-12-04 08:15:01 +07. --`)
    ls.forEach((l) => out.o(l))
  },
  crontab: (st, c, args, out) => {
    let target = c.user, i = 0; const f = []
    for (; i < args.length; i++) { if (args[i] === '-u') { target = args[++i]; if (c.user !== 'root') return out.e(`must be privileged to use -u`) } else f.push(args[i]) }
    if (f[0] === '-l') { const t = st.crontabs[target]; return t ? out.o(t.replace(/\n$/, '')) : out.e(`no crontab for ${target}`) }
    if (f[0] === '-r') { if (!(target in st.crontabs)) return out.e(`no crontab for ${target}`); delete st.crontabs[target]; return }
    if (f[0] === '-e') return out.e('crontab -e: เทอร์มินัลจำลองไม่มีตัวแก้ไขข้อความ ใช้ echo "..." > file แล้ว crontab file แทน')
    if (f[0] && !f[0].startsWith('-')) { const t = readText(st, c, f[0], out, 'crontab'); if (t != null) st.crontabs[target] = t; return }
    out.e('usage: crontab [-u user] file | crontab [-u user] { -l | -r }')
  },
  df: (st, c, args, out) => {
    out.o('Filesystem      Size  Used Avail Use% Mounted on')
    st.disks.forEach((d) => out.o(`${d.dev.padEnd(15)} ${d.size.padStart(4)} ${d.used.padStart(5)} ${d.avail.padStart(5)} ${d.pct.padStart(4)} ${d.mount}`))
  },
  mount: (st, c, args, out) => { if (args.length) return out.e('mount: only root can do that'); st.mounts.forEach((m) => out.o(m)) },
  who: (st, c, a, out) => st.who.forEach((l) => out.o(l)),
  last: (st, c, a, out) => { st.lastLines.forEach((l) => out.o(l)); out.o(''); out.o('wtmp begins Fri Dec  4 08:15:01 2026') },
  uptime: (st, c, a, out) => out.o(` 09:41:07 up ${st.uptime ?? '1 day,  1:26'},  1 user,  load average: ${(st.procs.reduce((s, p) => s + (p.cpu ?? 0), 0) / 100).toFixed(2)}, 3.40, 3.10`),
  dpkg: (st, c, args, out, stdin) => {
    if (args[0] !== '-l') return out.e('dpkg: เทอร์มินัลจำลองรองรับเฉพาะ -l')
    out.o('||/ Name                 Version          Architecture Description')
    st.packages.forEach((p) => out.o(`ii  ${p.name.padEnd(20)} ${p.ver.padEnd(16)} amd64        ${p.desc}`))
  },
  apt: (st, c, args, out) => {
    const sub = args[0]
    if (sub === 'list') {
      if (args.includes('--upgradable')) { out.o('Listing... Done'); return st.upgradable.forEach((p) => out.o(`${p.name}/noble-security ${p.new} amd64 [upgradable from: ${p.ver}]`)) }
      out.o('Listing... Done'); return st.packages.forEach((p) => out.o(`${p.name}/noble ${p.ver} amd64 [installed]`))
    }
    if (sub === 'update' || sub === 'upgrade') {
      if (c.user !== 'root') return out.e(`E: Could not open lock file /var/lib/dpkg/lock-frontend - open (13: Permission denied)\nE: Unable to acquire the dpkg frontend lock, are you root?`)
      if (sub === 'update') return out.o('Hit:1 http://archive.ubuntu.com/ubuntu noble InRelease\nGet:2 http://security.ubuntu.com/ubuntu noble-security InRelease [126 kB]\nReading package lists... Done')
      if (!st.upgradable.length) return out.o('Reading package lists... Done\n0 upgraded, 0 newly installed, 0 to remove and 0 not upgraded.')
      const n = st.upgradable.length
      for (const u of st.upgradable) { const p = st.packages.find((x) => x.name === u.name); if (p) p.ver = u.new; out.o(`Setting up ${u.name} (${u.new}) ...`) }
      st.upgradable = []
      return out.o(`${n} upgraded, 0 newly installed, 0 to remove and 0 not upgraded.`)
    }
    out.e('apt: รองรับ list [--upgradable] | update | upgrade')
  },
  ip: (st, c, args, out) => {
    const a = args.filter((x) => x !== '-4' && x !== '-s' && x !== '-c'); const br = args.includes('-br') || args.includes('-brief'); const sub = a.filter((x) => !x.startsWith('-'))[0] ?? 'addr'
    const I = st.net.ifaces
    if (['a', 'addr', 'address'].includes(sub)) {
      if (br) return I.forEach((i) => out.o(`${i.name.padEnd(8)} ${i.state.padEnd(8)} ${i.ip ? i.ip + '/' + i.cidr : ''}`))
      I.forEach((i, n) => { out.o(`${n + 1}: ${i.name}: <${i.name === 'lo' ? 'LOOPBACK,UP,LOWER_UP' : 'BROADCAST,MULTICAST,UP,LOWER_UP'}> mtu ${i.name === 'lo' ? 65536 : 1500} state ${i.state}`); out.o(`    link/${i.name === 'lo' ? 'loopback 00:00:00:00:00:00' : 'ether ' + i.mac} brd ${i.name === 'lo' ? '00:00:00:00:00:00' : 'ff:ff:ff:ff:ff:ff'}`); if (i.ip) out.o(`    inet ${i.ip}/${i.cidr} scope ${i.name === 'lo' ? 'host' : 'global'} ${i.name}`) })
    } else if (['r', 'route'].includes(sub)) st.net.routes.forEach((r) => out.o(r))
    else if (['n', 'neigh', 'neighbour', 'neighbor'].includes(sub)) st.net.neigh.forEach((r) => out.o(r))
    else if (['l', 'link'].includes(sub)) I.forEach((i, n) => out.o(`${n + 1}: ${i.name}: state ${i.state} link/ether ${i.mac}`))
    else out.e('ip: รองรับ addr | route | neigh | link (และ -br)')
  },
  ss: (st, c, args, out) => {
    const fl = args.filter((x) => /^-[a-z]+$/.test(x)).join('').replace(/-/g, '')
    const L = fl.includes('l'), A = fl.includes('a'), P = fl.includes('p')
    const wantT = fl.includes('t') || !fl.includes('u'), wantU = fl.includes('u') || !fl.includes('t')
    let ks = liveSockets(st).filter((k) => (k.proto === 'tcp' ? wantT : wantU))
    ks = A ? ks : L ? ks.filter((k) => k.state === 'LISTEN' || (k.proto === 'udp' && !k.remote)) : ks.filter((k) => k.state === 'ESTAB')
    out.o(`Netid State  Recv-Q Send-Q ${'Local Address:Port'.padEnd(24)}${'Peer Address:Port'.padEnd(22)}${P ? 'Process' : ''}`.trimEnd())
    for (const k of ks) {
      const p = k.pid != null ? st.procs.find((x) => x.pid === k.pid) : null
      const vis = p && (c.user === 'root' || p.user === c.user)
      out.o(`${k.proto.padEnd(5)} ${(k.state === 'LISTEN' ? 'LISTEN' : k.state === 'ESTAB' ? 'ESTAB' : 'UNCONN').padEnd(6)} 0      ${k.state === 'LISTEN' ? '128' : '0  '}    ${k.local.padEnd(24)}${(k.remote ?? '*:*').padEnd(22)}${P && vis ? `users:(("${nameOf(p)}",pid=${p.pid},fd=3))` : ''}`.trimEnd())
    }
  },
  ping: (st, c, args, out) => {
    let n = 4; const a = [...args]
    const ci = a.indexOf('-c'); if (ci >= 0) { n = Math.min(10, Math.max(1, parseInt(a[ci + 1], 10) || 4)); a.splice(ci, 2) }
    const host = a.find((x) => !x.startsWith('-')); if (!host) return out.e('ping: usage error: Destination address required')
    const ip = resolveHost(st, host); if (!ip) return out.e(`ping: ${host}: Name or service not known`)
    out.o(`PING ${host} (${ip}) 56(84) bytes of data.`)
    const ms = st.net.reach[ip]
    if (ms == null || fwBlockedOut(st, ip)) { for (let i = 0; i < n; i++) if (ms == null) out.o(`From ${st.net.ifaces[1]?.ip ?? '10.0.0.15'} icmp_seq=${i + 1} Destination Host Unreachable`); out.o(`\n--- ${host} ping statistics ---\n${n} packets transmitted, 0 received, 100% packet loss`); return }
    for (let i = 0; i < n; i++) out.o(`64 bytes from ${ip}: icmp_seq=${i + 1} ttl=57 time=${(ms + i * 0.4).toFixed(1)} ms`)
    out.o(`\n--- ${host} ping statistics ---\n${n} packets transmitted, ${n} received, 0% packet loss, time ${n * 1002}ms`)
  },
  traceroute: (st, c, args, out) => {
    const host = args.find((x) => !x.startsWith('-')); if (!host) return out.e('Specify "host" missing argument.')
    const ip = resolveHost(st, host); if (!ip) return out.e(`${host}: Name or service not known`)
    out.o(`traceroute to ${host} (${ip}), 30 hops max, 60 byte packets`)
    ;(st.net.trace[ip] ?? ['* * *']).forEach((h, i) => out.o(`${String(i + 1).padStart(2)}  ${h}`))
  },
  dig: (st, c, args, out) => {
    const short = args.includes('+short'); const a = args.filter((x) => !x.startsWith('+') && !x.startsWith('@'))
    const name = a[0]; if (!name) return out.o('; <<>> DiG <<>>\n(ระบุชื่อโดเมน เช่น dig example.test)')
    const type = (a[1] ?? 'A').toUpperCase(); const rec = st.net.dns[name]?.[type] ?? []
    if (short) return rec.forEach((r) => out.o(r))
    out.o(`; <<>> DiG 9.18 <<>> ${name} ${type}`); out.o(`;; ->>HEADER<<- opcode: QUERY, status: ${rec.length ? 'NOERROR' : 'NXDOMAIN'}, id: 41207`)
    out.o('\n;; QUESTION SECTION:'); out.o(`;${name}.\t\t\tIN\t${type}`)
    if (rec.length) { out.o('\n;; ANSWER SECTION:'); rec.forEach((r) => out.o(`${name}.\t\t300\tIN\t${type}\t${r}`)) }
    out.o(`\n;; SERVER: ${st.net.resolver ?? '127.0.0.53'}#53`)
  },
  nslookup: (st, c, args, out) => { const n = args[0]; const ip = n && dnsA(st, n); if (!ip) return out.e(`** server can't find ${n}: NXDOMAIN`); out.o(`Server:\t\t${st.net.resolver ?? '127.0.0.53'}\nAddress:\t${st.net.resolver ?? '127.0.0.53'}#53\n\nNon-authoritative answer:\nName:\t${n}\nAddress: ${ip}`) },
  curl: (st, c, args, out) => {
    const hdrOnly = args.includes('-I'), withHdr = args.includes('-i'); const url = args.find((x) => /^https?:\/\//.test(x) || (!x.startsWith('-') && x.includes('.')))
    if (!url) return out.e('curl: try \'curl --help\' for more information')
    const m = /^(?:https?:\/\/)?([^/:]+)(?::(\d+))?(\/.*)?$/.exec(url); const host = m[1], path = m[3] ?? '/'
    const ip = resolveHost(st, host); if (!ip) return out.e(`curl: (6) Could not resolve host: ${host}`)
    if (fwBlockedOut(st, ip)) return out.e(`curl: (28) Failed to connect to ${host} port 80 after 130000 ms: Connection timed out`)
    const r = st.net.http[`${ip}${path}`] ?? st.net.http[`${ip}/`]
    if (!r) return out.e(`curl: (7) Failed to connect to ${host} port ${m[2] ?? 80}: Connection refused`)
    if (hdrOnly || withHdr) { out.o(`HTTP/1.1 ${r.status}`); Object.entries(r.headers ?? {}).forEach(([k, v]) => out.o(`${k}: ${v}`)); out.o('') }
    if (!hdrOnly) out.o(r.body ?? '')
  },
  tcpdump: (st, c, args, out) => {
    if (c.user !== 'root') return out.e('tcpdump: eth0: You don\'t have permission to perform this capture on that device\n(socket: Operation not permitted)')
    let n = 20, port = null, host = null
    for (let i = 0; i < args.length; i++) { if (args[i] === '-c') n = parseInt(args[++i], 10) || 20; else if (args[i] === 'port') port = args[++i]; else if (args[i] === 'host') host = args[++i]; else if (args[i] === '-i') i++ }
    out.o('tcpdump: verbose output suppressed, use -v[v]... for full protocol decode\nlistening on eth0, link-type EN10MB (Ethernet), snapshot length 262144 bytes')
    let k = 0
    for (const p of st.net.pcap) { if (k >= n) break; if (port && String(p.sport) !== port && String(p.dport) !== port) continue; if (host && p.src !== host && p.dst !== host) continue; k++; out.o(`${p.t} IP ${p.src}.${p.sport} > ${p.dst}.${p.dport}: ${p.info}`) }
    out.o(`\n${k} packets captured`)
  },
  ufw: (st, c, args, out) => {
    const fw = st.net.fw; const sub = args[0]
    if (c.user !== 'root') return out.e('ERROR: You need to be root to run this script')
    if (sub === 'status') {
      if (!fw.enabled) return out.o('Status: inactive')
      out.o('Status: active\n\nTo                         Action      From\n--                         ------      ----'); return fw.rules.forEach((r) => out.o(r.dir === 'out' ? `${r.who.padEnd(26)} DENY OUT    Anywhere` : `${String(r.who).padEnd(26)} ${r.act.toUpperCase().padEnd(11)} ${r.from ?? 'Anywhere'}`))
    }
    if (sub === 'enable') { fw.enabled = true; return out.o('Firewall is active and enabled on system startup') }
    if (sub === 'disable') { fw.enabled = false; return out.o('Firewall stopped and disabled on system startup') }
    const act = ['allow', 'deny'].includes(sub) ? sub : null; if (!act) return out.e('ufw: รองรับ status | enable | disable | allow | deny')
    const rest = args.slice(1)
    if (rest[0] === 'out' && rest[1] === 'to' && ipRe.test(rest[2] ?? '')) fw.rules.push({ act, dir: 'out', who: rest[2] })
    else if (rest[0] === 'from' && ipRe.test(rest[1] ?? '')) fw.rules.push({ act, dir: 'in', who: 'Anywhere', from: rest[1] })
    else if (/^\d+(\/(tcp|udp))?$/.test(rest[0] ?? '')) fw.rules.push({ act, dir: 'in', who: rest[0] })
    else return out.e('ERROR: Bad source address (ตัวอย่าง: ufw deny out to 1.2.3.4 | ufw deny from 1.2.3.4 | ufw allow 22/tcp)')
    out.o('Rule added')
  },
  iptables: (st, c, args, out) => {
    if (c.user !== 'root') return out.e('iptables v1.8.10 (nf_tables): Permission denied (you must be root)')
    out.o('Chain INPUT (policy ACCEPT)\ntarget     prot opt source               destination')
    st.net.fw.rules.filter((r) => r.dir === 'in' && r.from).forEach((r) => out.o(`${r.act === 'deny' ? 'DROP' : 'ACCEPT'}     all  --  ${r.from.padEnd(20)} anywhere`))
    out.o('\nChain OUTPUT (policy ACCEPT)\ntarget     prot opt source               destination')
    st.net.fw.rules.filter((r) => r.dir === 'out').forEach((r) => out.o(`DROP       all  --  anywhere             ${r.who}`))
  },
  awk: (st, c, args, out, stdin) => {
    let fs = ' ', prog = null; const files = [], vars = {}
    for (let i = 0; i < args.length; i++) {
      if (args[i] === '-F') fs = (args[++i] ?? ' ').replace(/^\\t$/, '\t')
      else if (args[i].startsWith('-F') && args[i].length > 2) fs = args[i].slice(2)
      else if (args[i] === '-v') { const [k, ...v] = (args[++i] ?? '').split('='); vars[k] = v.join('=') }
      else if (prog == null) prog = args[i]
      else files.push(args[i])
    }
    if (prog == null) return out.e('usage: awk [-F fs] [-v var=value] \'program\' [file ...]')
    let lines = []
    if (!files.length) lines = linesOf(stdin ?? '')
    else for (const f of files) { const t = readText(st, c, f, out, 'awk'); if (t == null) return; lines.push(...linesOf(t)) }
    try { runAwk(prog, { fs, lines, vars }).forEach((l) => out.o(l)) } catch (e) { out.e(`awk: ${e.message}`) }
  },
  sed: (st, c, args, out, stdin) => {
    let quiet = false, ere = false, script = null; const files = []
    for (let i = 0; i < args.length; i++) {
      if (args[i] === '-n') quiet = true
      else if (args[i] === '-E' || args[i] === '-r') ere = true
      else if (args[i] === '-e') script = (script ? script + '\n' : '') + (args[++i] ?? '')
      else if (/^-[iEr]/.test(args[i]) && args[i].startsWith('-i')) return out.e('sed: -i (แก้ไฟล์ตรงๆ) ไม่เปิดในเทอร์มินัลจำลอง — ใช้ sed ... ไฟล์ > ไฟล์ใหม่')
      else if (script == null) script = args[i]
      else files.push(args[i])
    }
    if (script == null) return out.e('Usage: sed [-n] [-e] script [file...]')
    let cmds; try { cmds = parseSed(script, ere) } catch (e) { return out.e(`sed: -e expression #1: ${e.message}`) }
    let lines = []
    if (!files.length) lines = linesOf(stdin ?? '')
    else for (const f of files) { const t = readText(st, c, f, out, 'sed'); if (t == null) return; lines.push(...linesOf(t)) }
    runSed(cmds, lines, quiet).forEach((l) => out.o(l))
  },
  su: (st, c, args, out) => {
    const dash = args.includes('-') || args.includes('-l')
    const target = args.find((x) => !x.startsWith('-')) ?? 'root'
    if (!st.users.has(target)) return out.e(`su: user ${target} does not exist or the user entry does not contain all the required fields`)
    const go = () => { st.stack.push({ user: st.user, cwd: st.cwd }); st.user = target; if (dash) st.cwd = st.users.get(target).home }
    if (st.user === 'root') return go()
    st.input = { kind: 'su', target, dash, label: 'Password:', hidden: true }
  },
  exit: (st, c, a, out) => {
    if (st.stack.length) { const p = st.stack.pop(); st.user = p.user; st.cwd = p.cwd; return out.o('exit') }
    if (!st.hasLogin) return out.o('ไม่มีอะไรให้ออก: เทอร์มินัลจำลองนี้ไม่ปิด / nothing to exit from')
    st.loggedIn = false
    st.input = { kind: 'login-user', label: `${st.host} login:`, hidden: false }
    out.o('logout')
  },
  help: (st, c, a, out) => out.o('คำสั่งที่ใช้ได้ / Available: ' + Object.keys(CMDS).sort().join(' ')),
}
function headTail(st, c, args, out, stdin, which) {
  let n = 10; const files = []
  for (let i = 0; i < args.length; i++) {
    if (args[i] === '-n') n = Math.max(0, parseInt(args[++i], 10) || 0)
    else if (/^-\d+$/.test(args[i])) n = parseInt(args[i].slice(1), 10)
    else files.push(args[i])
  }
  const cut = (t) => { const l = linesOf(t); (which === 'head' ? l.slice(0, n) : l.slice(Math.max(0, l.length - n))).forEach((x) => out.o(x)) }
  if (!files.length) return cut(stdin ?? '')
  for (const f of files) { const t = readText(st, c, f, out, which); if (t != null) cut(t) }
}

// ---------- executor ----------
function expandGlobs(st, c, toks) {
  const res = []
  for (const tk of toks) {
    if (tk.quoted || !/[*?]/.test(tk.t)) { res.push(tk.t); continue }
    const p = resolve(st, tk.t); const re = globRe(baseOf(p))
    const dir = lookup(st, c.user, parentOf(p))
    const m = dir.node && can(st, c.user, dir.node, 4)
      ? children(st, parentOf(p)).map(baseOf).filter((n) => re.test(n) && (!n.startsWith('.') || baseOf(p).startsWith('.'))).sort() : []
    if (!m.length) res.push(tk.t)
    else res.push(...m.map((n) => (tk.t.includes('/') ? tk.t.slice(0, tk.t.lastIndexOf('/') + 1) : '') + n))
  }
  return res
}

export function exec(st, line) {
  const out = new Out()
  let toks
  try { toks = tokenize(st, line) } catch { out.e('bash: syntax error: unterminated quote'); return finish(out) }
  const segs = [[]]
  for (const t of toks) (t.op === '|' ? segs.push([]) : segs[segs.length - 1].push(t))
  let stdin = null
  for (let si = 0; si < segs.length; si++) {
    const seg = segs[si]; const words = []; const red = { to: null, append: false, devnull: false, merge: false }
    for (let i = 0; i < seg.length; i++) {
      const t = seg[i]
      if (t.op === '>' || t.op === '>>') { red.to = seg[++i]?.t; red.append = t.op === '>>'; if (red.to == null) { out.e("bash: syntax error near unexpected token `newline'"); return finish(out) } }
      else if (t.op === '2>') { const tgt = seg[++i]?.t; if (tgt === '/dev/null') red.devnull = true }
      else if (t.op) { out.e('bash: unsupported operator ' + t.op); return finish(out) }
      else words.push(t)
    }
    if (!words.length) { if (segs.length > 1) out.e('bash: syntax error near unexpected token `|\''); continue }
    const seg_out = new Out()
    const c = { user: st.user }
    const name = words[0].t
    const asg = words.length === 1 && !words[0].quoted ? /^([A-Za-z_][A-Za-z0-9_]*)=(.*)$/.exec(name) : null
    if (asg) { st.vars.set(asg[1], asg[2]); continue }
    const fn = Object.hasOwn(CMDS, name) ? CMDS[name] : null
    if (!fn) seg_out.e(`bash: ${name}: command not found`)
    else if (name === 'sudo') fn(st, c, words.slice(1).map((w) => w.t), seg_out, stdin, (argv, ctx, o, inp) => {
      const f2 = Object.hasOwn(CMDS, argv[0]) ? CMDS[argv[0]] : null
      if (!f2) return o.e(`sudo: ${argv[0]}: command not found`)
      f2(st, ctx, expandGlobs(st, ctx, argv.slice(1).map((t) => ({ t, quoted: false }))), o, inp, () => {})
    })
    else fn(st, c, expandGlobs(st, c, words.slice(1)), seg_out, stdin)
    if (seg_out.clear) out.clear = true
    // errors ไปที่หน้าจอเสมอ (ยกเว้น 2>/dev/null)
    for (const [k, s] of seg_out.l) if (k === 'e' && !red.devnull) out.e(s)
    const stdout = seg_out.l.filter(([k]) => k === 'o').map(([, s]) => s)
    const isLast = si === segs.length - 1
    if (red.to != null && isLast) {
      const p = resolve(st, red.to)
      if (p === '/dev/null') { /* discard */ }
      else {
        const w = writable(st, st.user, p) // redirect ใช้สิทธิ์ผู้ใช้จริง ไม่ใช่ root ของ sudo
        if (w.err) out.e(`bash: ${red.to}: ${fsErr(w.err)}`)
        else {
          const txt = stdout.join('\n') + (stdout.length ? '\n' : '')
          if (w.create) st.fs.set(p, { type: 'f', owner: st.user, group: st.users.get(st.user).primary, mode: newMode(st, 'f'), content: txt.slice(0, MAX_FILE) })
          else w.node.content = ((red.append ? w.node.content ?? '' : '') + txt).slice(0, MAX_FILE)
        }
      }
    } else if (isLast) stdout.forEach((s) => out.o(s))
    stdin = stdout.join('\n') + (stdout.length ? '\n' : '')
  }
  return finish(out)
}
const finish = (out) => ({ text: out.l.map(([, s]) => s).join('\n'), clear: !!out.clear })

export const promptOf = (st) => {
  const home = st.users.get(st.user).home
  const dir = st.cwd === home ? '~' : st.cwd.startsWith(home + '/') ? '~' + st.cwd.slice(home.length) : st.cwd
  return `${st.user}@${st.host}:${dir}${st.user === 'root' ? '#' : '$'}`
}

// ---------- state builder ----------
export function buildState(spec) {
  const gids = { root: 0, ...spec.groups }
  const users = new Map()
  for (const [name, u] of Object.entries({ root: { uid: 0, primary: 'root', groups: [], home: '/root' }, ...spec.users })) {
    users.set(name, { ...u, allGroups: [u.primary, ...(u.groups ?? [])] })
    gids[u.primary] ??= u.uid
  }
  const fs = new Map([['/', { type: 'd', owner: 'root', group: 'root', mode: 0o755 }]])
  const mk = (path, node) => {
    for (let p = parentOf(path); p !== '/' && !fs.has(p); p = parentOf(p)) fs.set(p, { type: 'd', owner: 'root', group: 'root', mode: 0o755 })
    fs.set(path, node)
  }
  for (const f of spec.files) {
    mk(f.path, { type: f.type ?? 'f', owner: f.owner ?? 'root', group: f.group ?? f.owner ?? 'root', mode: parseInt(f.mode ?? (f.type === 'd' ? '755' : '644'), 8), content: f.content ?? '' })
  }
  const host = spec.host ?? 'server'
  const st = {
    fs, users, gids, user: spec.start.user, cwd: spec.start.cwd, host, history: [], answers: {}, hints: {}, hintsUsed: 0,
    procs: (spec.processes ?? []).map((p) => ({ ...p })), services: (spec.services ?? []).map((v) => ({ ...v })), journal: (spec.journal ?? []).map((j) => ({ ...j })),
    crontabs: { ...(spec.crontabs ?? {}) }, disks: spec.disks ?? [], mounts: spec.mounts ?? [], who: spec.who ?? [], lastLines: spec.last ?? [],
    packages: (spec.packages ?? []).map((p) => ({ ...p })), upgradable: (spec.upgradable ?? []).map((p) => ({ ...p })), uptime: spec.uptime, nextPid: spec.nextPid ?? 7000,
    net: { ifaces: [], routes: [], neigh: [], sockets: [], dns: {}, http: {}, reach: {}, trace: {}, pcap: [], resolver: '127.0.0.53', ...(spec.net ?? {}), fw: { enabled: false, rules: [], ...(spec.net?.fw ?? {}) } },
    stack: [], umask: parseInt(spec.umask ?? '022', 8), vars: new Map([['PATH', spec.path ?? '/usr/local/sbin:/usr/local/bin:/usr/sbin:/usr/bin:/sbin:/bin']]), exported: new Set(['PATH']), passwords: spec.passwords ?? {}, hasLogin: !!spec.login, loggedIn: !spec.login,
    input: spec.login ? { kind: 'login-user', label: `${host} login:`, hidden: false } : null,
  }
  return st
}

export function modeOf(st, path) { const n = st.fs.get(path); return n ? octal(n.mode) : null }
