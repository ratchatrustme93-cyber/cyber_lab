import fs from 'node:fs'
import path from 'node:path'
import crypto from 'node:crypto'
import { fileURLToPath } from 'node:url'
import { buildState, exec, promptOf, modeOf } from './sim/engine.js'

const DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../content/labs')
export const LAB_RE = /^[A-E][0-9]-L[0-9]{2}$/
const sessions = new Map()
const MAX_SESSIONS = 50, TTL = 2 * 3600 * 1000

export function loadLab(id) {
  if (!LAB_RE.test(id)) return null
  const f = path.join(DIR, id + '.json')
  return fs.existsSync(f) ? JSON.parse(fs.readFileSync(f, 'utf8')) : null
}
export function listLabs() {
  if (!fs.existsSync(DIR)) return []
  return fs.readdirSync(DIR).filter((f) => f.endsWith('.json')).sort().map((f) => {
    const l = JSON.parse(fs.readFileSync(path.join(DIR, f), 'utf8'))
    return { id: l.id, module: l.module, title: l.title, level: l.level, minutes: l.minutes }
  })
}

// ใส่ชื่อผู้เรียนแทนตัวละครใน lab (เช่น somchai) ทั้งใน path, เจ้าของไฟล์, ข้อความ, เป้าหมาย
export function personalize(lab, username) {
  const from = lab.learner
  if (!from || from === username) return lab
  const taken = new Set([...Object.keys(lab.users ?? {}), ...Object.keys(lab.groups ?? {})])
  taken.delete(from)
  if (taken.has(username)) throw new Error('name-conflict')
  const cap = (s) => s[0].toUpperCase() + s.slice(1)
  return JSON.parse(JSON.stringify(lab).replaceAll(cap(from), cap(username)).replaceAll(from, username))
}

function check(st, g) {
  const c = g.check
  if (c.type === 'ran') return st.history.some((h) => new RegExp(c.re).test(h))
  if (c.type === 'loggedIn') return st.loggedIn
  if (c.type === 'ranSeq') { let i = 0; for (const h of st.history) if (i < c.res.length && new RegExp(c.res[i]).test(h)) i++; return i === c.res.length }
  if (c.type === 'service') { const v = st.services.find((x) => x.name === c.name); return !!v && v.active === c.active && v.enabled === c.enabled }
  if (c.type === 'procGone') return !st.procs.some((p) => p.cmd.includes(c.name))
  if (c.type === 'noText') { const f = st.fs.get(c.path); return !!f && !String(f.content ?? '').includes(c.text) }
  if (c.type === 'fileHas') { const f = st.fs.get(c.path); if (!f || f.type === 'd') return false; const t = String(f.content ?? ''); return c.all.every((r) => new RegExp(r).test(t)) }
  if (c.type === 'fwBlocksOut') return st.net.fw.enabled && st.net.fw.rules.some((r) => r.act === 'deny' && r.dir === 'out' && r.who === c.ip)
  if (c.type === 'fwBlocksIn') return st.net.fw.enabled && st.net.fw.rules.some((r) => r.act === 'deny' && r.dir === 'in' && r.from === c.ip)
  if (c.type === 'fwBlocks') return st.net.fw.enabled && st.net.fw.rules.some((r) => r.act === 'deny' && r.dir === 'out' && r.who === c.ip)
  if (c.type === 'fileLines') { const f = st.fs.get(c.path); if (!f || f.type === 'd') return false; const ls = String(f.content ?? '').split('\n').filter(Boolean); const re = new RegExp(c.re); return ls.length >= (c.min ?? 1) && ls.every((l) => re.test(l)) }
  if (c.type === 'upgraded') return st.upgradable.length === 0
  if (c.type === 'missing') return !st.fs.has(c.path)
  if (c.type === 'mode') {
    const m = modeOf(st, c.path); if (!m) return !!c.orMissing
    const n = parseInt(m, 8)
    if (c.equals && m !== c.equals) return false
    if (c.hasBits && (n & parseInt(c.hasBits, 8)) !== parseInt(c.hasBits, 8)) return false
    if (c.noBits && (n & parseInt(c.noBits, 8)) !== 0) return false
    return true
  }
  if (c.type === 'answer') return !!st.answers[g.id]
  return false
}

function view(s, extra = {}) {
  const goals = s.lab.goals.map((g) => ({
    id: g.id, text: g.text, kind: g.check.type === 'answer' ? 'question' : 'task',
    done: s.prior.has(g.id) || check(s.st, g), hintLevel: s.st.hints[g.id] ?? 0, hintTotal: g.hints.length,
    hints: g.hints.slice(0, s.st.hints[g.id] ?? 0), why: g.why || null,
    parts: (s.prior.has(g.id) || check(s.st, g) || (s.st.hints[g.id] ?? 0) >= g.hints.length) ? g.parts || null : null,
  }))
  const complete = goals.every((g) => g.done)
  return {
    sessionId: s.id,
    lab: { id: s.lab.id, title: s.lab.title, story: s.lab.story, minutes: s.lab.minutes, level: s.lab.level, cheat: s.lab.cheat || null, login: !!s.st.hasLogin },
    prompt: s.st.input ? s.st.input.label : promptOf(s.st), hidden: !!s.st.input?.hidden,
    goals, complete, debrief: complete ? s.lab.debrief : null, hintsUsed: s.st.hintsUsed, ...extra,
  }
}
const banner = (st) => (st.hasLogin ? `Ubuntu 24.04 LTS ${st.host} tty1\nพิมพ์ชื่อผู้ใช้และรหัสผ่านเพื่อเข้าสู่ระบบ / log in to continue\n` : '')

export function start(uid, username, labId, prior = []) {
  const base = loadLab(labId)
  if (!base) return null
  const lab = personalize(base, username)
  const now = Date.now()
  for (const [k, v] of sessions) if (now - v.at > TTL) sessions.delete(k)
  while (sessions.size >= MAX_SESSIONS) sessions.delete(sessions.keys().next().value)
  const s = { id: crypto.randomUUID(), uid, lab, st: buildState(lab), at: now, prior: new Set(prior) }
  sessions.set(s.id, s)
  return view(s, { banner: banner(s.st) })
}
// session เป็นของใคร: ผู้ใช้คนอื่นเปิดไม่ได้ (ตอบเหมือน "ไม่พบ")
const get = (uid, sid) => { const s = sessions.get(sid); if (!s || s.uid !== uid) return null; s.at = Date.now(); return s }

function handleInput(s, line) {
  const st = s.st, inp = st.input
  st.input = null
  if (inp.kind === 'login-user') {
    st.input = { kind: 'login-pass', user: line.trim().slice(0, 40), label: 'Password:', hidden: true }
    return { echo: `${inp.label} ${line}`, out: '' }
  }
  const ok = (u) => Object.hasOwn(st.passwords, u) && st.passwords[u] === line
  if (inp.kind === 'login-pass') {
    if (ok(inp.user) && st.users.has(inp.user)) {
      st.loggedIn = true; st.user = inp.user; st.cwd = st.users.get(inp.user).home; st.stack = []
      return { echo: 'Password:', out: `Welcome to Ubuntu 24.04 LTS (GNU/Linux 6.8.0-45-generic x86_64)\nLast login: Fri Dec  5 18:20:11 2026 from 192.168.1.20` }
    }
    st.input = { kind: 'login-user', label: `${st.host} login:`, hidden: false }
    return { echo: 'Password:', out: 'Login incorrect\n' }
  }
  if (inp.kind === 'su') {
    if (ok(inp.target)) {
      st.stack.push({ user: st.user, cwd: st.cwd }); st.user = inp.target
      if (inp.dash) st.cwd = st.users.get(inp.target).home
      return { echo: 'Password:', out: '' }
    }
    return { echo: 'Password:', out: 'su: Authentication failure' }
  }
  return { echo: '', out: '' }
}

export function run(uid, sid, line) {
  const s = get(uid, sid); if (!s) return null
  line = String(line ?? '').slice(0, 500)
  if (s.st.input) {
    const r = handleInput(s, line) // ข้อมูล login/รหัสผ่านไม่เก็บใน history
    return { ...view(s), ...r, clear: false }
  }
  const echo = `${promptOf(s.st)} ${line}`
  if (!line.trim()) return { ...view(s), out: '', echo, clear: false }
  s.st.history.push(line.trim())
  if (s.st.history.length > 300) s.st.history.shift()
  const r = exec(s.st, line)
  return { ...view(s), out: r.text, echo, clear: r.clear }
}
export function answer(uid, sid, qid, text) {
  const s = get(uid, sid); if (!s) return null
  const g = s.lab.goals.find((x) => x.id === qid && x.check.type === 'answer')
  if (!g) return undefined
  const ok = g.check.accept.includes(String(text ?? '').trim().toLowerCase())
  if (ok) s.st.answers[qid] = true
  return { ok, ...view(s) }
}
export function hint(uid, sid, gid) {
  const s = get(uid, sid); if (!s) return null
  const g = s.lab.goals.find((x) => x.id === gid)
  if (!g) return undefined
  const lvl = s.st.hints[gid] ?? 0
  if (lvl < g.hints.length) { s.st.hints[gid] = lvl + 1; s.st.hintsUsed++ }
  return view(s)
}
export function reset(uid, sid) {
  const s = get(uid, sid); if (!s) return null
  s.st = buildState(s.lab) // เป้าหมายที่เคยผ่านแล้วยังคงติ๊กไว้ (prior)
  return view(s, { banner: banner(s.st) })
}
export const peek = (uid, sid) => { const s = get(uid, sid); return s ? view(s) : null }
