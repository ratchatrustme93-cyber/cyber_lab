// ฟีเจอร์เสริม: ค้นหา, ที่คั่นบทเรียน, quiz, หน้ายอมรับจริยธรรม, แผนที่ ATT&CK, portfolio
import fs from 'node:fs'
import path from 'node:path'
import crypto from 'node:crypto'
import { fileURLToPath } from 'node:url'
import express from 'express'
import { loadModules, loadLesson, loadWorkbench, allGlossary, ID_RE } from './content.js'
import * as labs from './labs.js'

const CONTENT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../content')
export const ETHICS_VERSION = 1
export const needsEthics = (labId) => /^[CD]/.test(labId) // lab สายแดงและม่วง

// ---------- ดัชนีเนื้อหา (อ่านไฟล์ซ้ำอย่างมากทุก 60 วินาที) ----------
let cache = null
function index() {
  if (cache && Date.now() - cache.at < 60000) return cache
  const lessons = []
  for (const m of loadModules()) for (const l of m.lessons) {
    const full = l.planned ? null : loadLesson(l.id)
    if (full) lessons.push({ id: l.id, module: m.id, title: full.title, body: full.body, glossary: full.glossary ?? [] })
  }
  const labList = labs.listLabs().map((l) => ({ ...l, story: labs.loadLab(l.id)?.story ?? '' }))
  const terms = new Map()
  for (const t of allGlossary()) if (!terms.has(String(t.en).toLowerCase())) terms.set(String(t.en).toLowerCase(), t)
  cache = { at: Date.now(), lessons, labs: labList, terms: [...terms.values()] }
  return cache
}

// ---------- ค้นหา ----------
const plain = (s) => String(s).replace(/[`*#>|]/g, ' ').replace(/\s+/g, ' ').trim()
function snippet(text, word) {
  const t = plain(text), i = t.toLowerCase().indexOf(word)
  if (i < 0) return t.slice(0, 120)
  const from = Math.max(0, i - 50)
  return (from ? '…' : '') + t.slice(from, i + 90) + '…'
}
export function search(q) {
  const words = String(q ?? '').toLowerCase().trim().slice(0, 60).split(/\s+/).filter(Boolean)
  if (!words.join('') || words.join(' ').length < 2) return { lessons: [], labs: [], terms: [] }
  const has = (s) => words.every((w) => s.toLowerCase().includes(w))
  const { lessons, labs: ls, terms } = index()
  const rank = (list, body) => list
    .map((x) => ({ x, score: has(`${x.id} ${x.title}`) ? 2 : has(`${x.id} ${x.title} ${body(x)}`) ? 1 : 0 }))
    .filter((r) => r.score).sort((a, b) => b.score - a.score).slice(0, 30)
    .map(({ x }) => ({ id: x.id, title: x.title, snippet: snippet(body(x), words[0]) }))
  return {
    lessons: rank(lessons, (l) => l.body),
    labs: rank(ls, (l) => l.story),
    terms: terms.filter((t) => has(`${t.en} ${t.th} ${t.say}`)).slice(0, 30).map((t) => ({ en: t.en, say: t.say, th: t.th, lessonId: t.lessonId })),
  }
}

// ---------- quiz: ศัพท์ (ให้คะแนนอัตโนมัติ) + ข้อ "ทดสอบตัวเอง" ในบท (ประเมินเอง) ----------
const hash = (s) => crypto.createHash('sha1').update(s).digest('hex')
const shuffled = (list, seed) => [...list].sort((a, b) => hash(seed + a).localeCompare(hash(seed + b)))
export function selfTest(body) {
  const sec = String(body).split(/^## ทดสอบตัวเอง.*$/m)[1]?.split(/^## /m)[0] ?? ''
  return [...sec.matchAll(/^(\d+)\.\s+(.+?)\s+—\s+\*\*เฉลย\*\*\s*(.+)$/gm)].map((m) => ({ id: 's' + m[1], q: m[2], a: m[3] }))
}
export function buildQuiz(lessonId) {
  const { lessons } = index()
  const l = lessons.find((x) => x.id === lessonId)
  if (!l) return null
  const pool = [...new Set(lessons.filter((x) => x.module === l.module).flatMap((x) => x.glossary.map((g) => g.th)))]
  const everything = [...new Set(lessons.flatMap((x) => x.glossary.map((g) => g.th)))]
  const vocab = l.glossary.map((g) => {
    const seed = `${lessonId}:${g.en}:`
    let wrong = shuffled(pool.filter((t) => t !== g.th), seed).slice(0, 3)
    if (wrong.length < 3) wrong = [...wrong, ...shuffled(everything.filter((t) => t !== g.th && !wrong.includes(t)), seed)].slice(0, 3)
    return { id: 'v' + hash(g.en).slice(0, 10), en: g.en, say: g.say, answer: g.th, choices: shuffled([g.th, ...wrong], seed + 'c') }
  })
  return { id: l.id, title: l.title, vocab, open: selfTest(l.body) }
}

// ---------- ATT&CK ----------
const attackData = () => JSON.parse(fs.readFileSync(path.join(CONTENT, 'attack.json'), 'utf8'))
export function attackMap(doneLessons, passedLabs) {
  const data = attackData()
  const found = index().lessons.map((l) => ({
    id: l.id, title: l.title,
    ids: new Set((l.body.match(/\bT1\d{3}(?:\.\d{3})?\b/g) ?? []).map((t) => data.aliases[t] ?? t)),
  }))
  const techniques = data.techniques.map(([id, name, tactic]) => {
    const inLessons = found.filter((l) => l.ids.has(id))
    const inLabs = Object.entries(data.labs).filter(([, ids]) => ids.includes(id)).map(([lab]) => lab)
    return {
      id, name, tactic,
      lessons: inLessons.map((l) => ({ id: l.id, title: l.title, done: doneLessons.has(l.id) })),
      labs: inLabs.map((lab) => ({ id: lab, done: passedLabs.has(lab) })),
      status: inLabs.some((x) => passedLabs.has(x)) ? 'practiced' : inLessons.some((l) => doneLessons.has(l.id)) ? 'studied' : 'none',
    }
  })
  return { note: data.note, tactics: data.tactics, techniques }
}

// ---------- portfolio ----------
export function portfolio({ username, results, doneLessons, workbenchDone, withDebrief }) {
  const passed = new Set(results.map((r) => r.labId))
  const used = attackMap(doneLessons, passed).techniques.filter((t) => t.status === 'practiced')
  const day = (d) => new Date(d).toISOString().slice(0, 10)
  const wbTotal = loadWorkbench().reduce((a, s) => a + s.questions.length, 0)
  const out = [
    `# Portfolio ฝึกปฏิบัติ Cybersecurity — ${username}`, '',
    `สร้างเมื่อ ${day(Date.now())} จาก Cyber Lab Academy ผลทั้งหมดมาจากการฝึกใน**ระบบจำลอง**บนเครื่องส่วนตัว ไม่ใช่งานกับระบบจริง`, '',
    '## สรุป', '',
    `- บทเรียนที่เรียนจบ: ${doneLessons.size} บท`,
    `- Lab ที่ผ่าน: ${results.length} lab`,
    `- Log Workbench: ตอบถูก ${workbenchDone}/${wbTotal} ข้อ`,
    `- เทคนิค MITRE ATT&CK ที่ฝึกผ่าน Lab: ${used.length} เทคนิค`, '',
    '## Lab ที่ผ่าน',
  ]
  if (!results.length) out.push('', 'ยังไม่มี lab ที่ผ่าน')
  for (const r of results) {
    const base = labs.loadLab(r.labId)
    if (!base) continue
    let lab = base
    try { lab = labs.personalize(base, username) } catch { /* ชื่อชนกับตัวละครใน lab ใช้ต้นฉบับ */ }
    const ids = attackData().labs[r.labId] ?? []
    out.push('', `### ${r.labId} · ${lab.title}`, '', `ระดับ${lab.level} · ผ่านเมื่อ ${day(r.completedAt)} · ใช้คำใบ้ ${r.hintsUsed} ครั้ง`, '', `**สถานการณ์:** ${lab.story}`)
    if (ids.length) out.push('', `**ATT&CK:** ${ids.join(', ')}`)
    if (withDebrief && lab.debrief) out.push('', `**สรุปผล:** ${lab.debrief}`)
  }
  if (used.length) {
    out.push('', '## เทคนิคที่ฝึกแล้ว', '', '| ID | ชื่อ | Tactic |', '|---|---|---|')
    for (const t of used) out.push(`| ${t.id} | ${t.name} | ${t.tactic} |`)
  }
  return out.join('\n') + '\n'
}

// ---------- routes (ต้อง mount หลัง requireAuth) ----------
export function featureRouter(prisma) {
  const r = express.Router()
  const notFound = (res) => res.status(404).json({ error: 'not found' })
  const progress = async (userId) => {
    const [done, results] = await Promise.all([
      prisma.lessonProgress.findMany({ where: { userId } }),
      prisma.labResult.findMany({ where: { userId }, orderBy: { completedAt: 'asc' } }),
    ])
    return { doneLessons: new Set(done.map((d) => d.lessonId)), results }
  }

  r.get('/search', (req, res) => res.json(search(req.query.q)))

  r.get('/bookmarks', async (req, res) => {
    const rows = await prisma.bookmark.findMany({ where: { userId: req.user.id }, orderBy: { createdAt: 'desc' } })
    const titles = new Map(index().lessons.map((l) => [l.id, l.title]))
    res.json(rows.filter((b) => titles.has(b.lessonId)).map((b) => ({ lessonId: b.lessonId, title: titles.get(b.lessonId) })))
  })
  r.post('/bookmarks/:id', async (req, res) => {
    const id = req.params.id
    if (!ID_RE.test(id) || !loadLesson(id)) return notFound(res)
    const on = req.body?.on !== false
    if (on) await prisma.bookmark.createMany({ data: [{ userId: req.user.id, lessonId: id }], skipDuplicates: true })
    else await prisma.bookmark.deleteMany({ where: { userId: req.user.id, lessonId: id } })
    res.json({ on })
  })

  r.get('/quiz-misses', async (req, res) => {
    const rows = await prisma.quizMiss.findMany({ where: { userId: req.user.id }, orderBy: { at: 'desc' } })
    const by = new Map()
    for (const m of rows) by.set(m.lessonId, (by.get(m.lessonId) ?? 0) + 1)
    const titles = new Map(index().lessons.map((l) => [l.id, l.title]))
    res.json([...by].filter(([id]) => titles.has(id)).map(([lessonId, count]) => ({ lessonId, count, title: titles.get(lessonId) })))
  })
  r.get('/quiz/:id', async (req, res) => {
    const quiz = ID_RE.test(req.params.id) && buildQuiz(req.params.id)
    if (!quiz) return notFound(res)
    const missed = (await prisma.quizMiss.findMany({ where: { userId: req.user.id, lessonId: quiz.id } })).map((m) => m.qid)
    // ไม่ส่งเฉลยข้อศัพท์ไปล่วงหน้า
    res.json({ ...quiz, vocab: quiz.vocab.map(({ answer, ...v }) => v), missed })
  })
  r.post('/quiz/:id/answer', async (req, res) => {
    const quiz = ID_RE.test(req.params.id) && buildQuiz(req.params.id)
    const qid = String(req.body?.qid ?? '')
    const v = quiz && quiz.vocab.find((x) => x.id === qid)
    const o = quiz && quiz.open.find((x) => x.id === qid)
    if (!v && !o) return notFound(res)
    const ok = v ? req.body?.choice === v.answer : req.body?.known === true
    const key = { userId: req.user.id, lessonId: quiz.id, qid }
    if (ok) await prisma.quizMiss.deleteMany({ where: key })
    else await prisma.quizMiss.createMany({ data: [key], skipDuplicates: true })
    res.json({ ok, answer: v ? v.answer : o.a })
  })

  const accepted = async (userId) => !!(await prisma.ethicsAck.findUnique({ where: { userId_version: { userId, version: ETHICS_VERSION } } }))
  r.get('/ethics', async (req, res) => res.json({ accepted: await accepted(req.user.id) }))
  r.post('/ethics', async (req, res) => {
    if (req.body?.agree !== true) return res.status(400).json({ error: 'bad request' })
    await prisma.ethicsAck.createMany({ data: [{ userId: req.user.id, version: ETHICS_VERSION }], skipDuplicates: true })
    res.json({ accepted: true })
  })
  // ด่านก่อนเปิด lab สายแดง/ม่วง ตรวจฝั่ง server
  r.post('/labs/:id/start', async (req, res, next) => {
    if (needsEthics(req.params.id) && !(await accepted(req.user.id))) return res.status(403).json({ error: 'ethics' })
    next()
  })

  r.get('/attack', async (req, res) => {
    const p = await progress(req.user.id)
    res.json(attackMap(p.doneLessons, new Set(p.results.map((x) => x.labId))))
  })
  r.get('/portfolio', async (req, res) => {
    const p = await progress(req.user.id)
    const workbenchDone = await prisma.workbenchDone.count({ where: { userId: req.user.id } })
    res.json({ markdown: portfolio({ username: req.user.username, ...p, workbenchDone, withDebrief: req.query.debrief === '1' }) })
  })
  return r
}
