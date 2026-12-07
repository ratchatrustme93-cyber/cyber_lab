import express from 'express'
import 'express-async-errors'
import cors from 'cors'
import helmet from 'helmet'
import { PrismaClient } from '@prisma/client'
import { loadModules, loadLesson, allGlossary, ID_RE, loadWorkbench, readLogFile } from './content.js'
import * as labs from './labs.js'
import { authRouter, requireAuth, csrfGuard } from './auth.js'
import { featureRouter } from './features.js'

const prisma = new PrismaClient()
const app = express()
app.use(helmet())
const ORIGINS = ['http://localhost:5196', 'http://127.0.0.1:5196']
app.use(cors({ origin: ORIGINS, credentials: true }))
app.use(express.json({ limit: '100kb' }))
app.use('/api', csrfGuard(ORIGINS))

const bad = (res, msg = 'invalid id') => res.status(400).json({ error: msg })

app.get('/api/health', (_req, res) => res.json({ ok: true }))
app.use('/api/auth', authRouter(prisma))
// ทุก route ต่อจากนี้ต้อง login
app.use('/api', requireAuth(prisma))
app.use('/api', featureRouter(prisma))

app.get('/api/modules', async (req, res) => {
  const done = new Set((await prisma.lessonProgress.findMany({ where: { userId: req.user.id } })).map((p) => p.lessonId))
  res.json(loadModules().map((m) => ({
    ...m,
    lessons: m.lessons.map((l) => ({ ...l, done: done.has(l.id) })),
  })))
})

app.get('/api/lessons/:id', async (req, res) => {
  const l = loadLesson(req.params.id)
  if (!l) return res.status(404).json({ error: 'not found' })
  const [p, n] = await Promise.all([
    prisma.lessonProgress.findUnique({ where: { userId_lessonId: { userId: req.user.id, lessonId: l.id } } }),
    prisma.note.findUnique({ where: { userId_lessonId: { userId: req.user.id, lessonId: l.id } } }),
  ])
  res.json({ ...l, done: !!p, note: n?.body ?? '' })
})

app.post('/api/lessons/:id/toggle', async (req, res) => {
  const id = req.params.id
  if (!ID_RE.test(id) || !loadLesson(id)) return bad(res)
  const key = { userId: req.user.id, lessonId: id }
  const ex = await prisma.lessonProgress.findUnique({ where: { userId_lessonId: key } })
  if (ex) await prisma.lessonProgress.delete({ where: { userId_lessonId: key } })
  else await prisma.lessonProgress.create({ data: key })
  res.json({ done: !ex })
})

app.put('/api/notes/:id', async (req, res) => {
  const id = req.params.id
  if (!ID_RE.test(id)) return bad(res)
  const body = String(req.body?.body ?? '').slice(0, 20000)
  await prisma.note.upsert({ where: { userId_lessonId: { userId: req.user.id, lessonId: id } }, create: { userId: req.user.id, lessonId: id, body }, update: { body } })
  res.json({ ok: true })
})

app.get('/api/glossary', (_req, res) => res.json(allGlossary()))

// flashcards
app.post('/api/glossary/sync', async (req, res) => {
  const terms = allGlossary()
  for (const t of terms) {
    await prisma.glossaryTerm.upsert({
      where: { userId_lessonId_en: { userId: req.user.id, lessonId: t.lessonId, en: t.en } },
      create: { userId: req.user.id, lessonId: t.lessonId, en: t.en, say: t.say, th: t.th, example: t.ex ?? '' },
      update: { say: t.say, th: t.th, example: t.ex ?? '' },
    })
  }
  res.json({ synced: terms.length })
})

app.get('/api/cards/due', async (req, res) => {
  const deck = String(req.query.deck ?? '')
  const where = { userId: req.user.id, dueAt: { lte: new Date() } }
  if (deck === 'LOG') where.lessonId = 'LOG'
  else if (deck === 'lesson') where.lessonId = { not: 'LOG' }
  res.json(await prisma.glossaryTerm.findMany({ where, orderBy: { dueAt: 'asc' }, take: 20 }))
})

const BOX_DAYS = [0, 0, 1, 3, 7, 21]
app.post('/api/cards/:id/answer', async (req, res) => {
  const id = Number(req.params.id)
  if (!Number.isInteger(id)) return bad(res)
  const c = await prisma.glossaryTerm.findFirst({ where: { id, userId: req.user.id } })
  if (!c) return res.status(404).json({ error: 'not found' })
  const box = req.body?.correct ? Math.min(c.box + 1, 5) : 1
  const dueAt = new Date(Date.now() + BOX_DAYS[box] * 86400000)
  await prisma.glossaryTerm.update({ where: { id }, data: { box, dueAt, seen: { increment: 1 } } })
  await prisma.reviewLog.create({ data: { userId: req.user.id, termId: id, deck: c.lessonId, en: c.en, correct: !!req.body?.correct, box } })
  res.json({ box })
})

// ประวัติการทบทวน flashcard
app.get('/api/cards/log', async (req, res) => {
  const userId = req.user.id
  const since = new Date(Date.now() - 7 * 86400000)
  const [recent, week, weekOk, total] = await Promise.all([
    prisma.reviewLog.findMany({ where: { userId }, orderBy: { at: 'desc' }, take: 60 }),
    prisma.reviewLog.count({ where: { userId, at: { gte: since } } }),
    prisma.reviewLog.count({ where: { userId, at: { gte: since }, correct: true } }),
    prisma.reviewLog.count({ where: { userId } }),
  ])
  res.json({ recent, week, weekOk, total })
})

// ---------- Log / SIEM Workbench ----------
const SET_RE = /^[a-z]{2,10}$/
app.get('/api/workbench', async (req, res) => {
  const done = await prisma.workbenchDone.findMany({ where: { userId: req.user.id } })
  const mine = new Set(done.map((d) => `${d.setId}/${d.qid}`))
  res.json(loadWorkbench().map((s) => ({
    id: s.id, title: s.title, kind: s.kind, story: s.story,
    questions: s.questions.map((q) => ({ id: q.id, text: q.text, points: q.points, hint: q.hint, done: mine.has(`${s.id}/${q.id}`) })),
  })))
})
app.get('/api/workbench/:id/log', (req, res) => {
  if (!SET_RE.test(req.params.id)) return bad(res)
  const t = readLogFile(req.params.id)
  t == null ? res.status(404).json({ error: 'not found' }) : res.type('text/plain; charset=utf-8').send(t)
})
app.post('/api/workbench/:id/answer', async (req, res) => {
  if (!SET_RE.test(req.params.id)) return bad(res)
  const s = loadWorkbench().find((x) => x.id === req.params.id)
  const q = s?.questions.find((x) => x.id === String(req.body?.qid ?? ''))
  if (!q) return res.status(404).json({ error: 'not found' })
  const ok = q.accept.includes(String(req.body?.text ?? '').trim().toLowerCase())
  if (ok) await prisma.workbenchDone.upsert({ where: { userId_setId_qid: { userId: req.user.id, setId: s.id, qid: q.id } }, create: { userId: req.user.id, setId: s.id, qid: q.id }, update: {} })
  res.json({ ok })
})

app.get('/api/stats', async (req, res) => {
  const userId = req.user.id
  const mods = loadModules()
  const total = mods.reduce((a, m) => a + m.lessons.length, 0)
  const written = mods.reduce((a, m) => a + m.lessons.filter((l) => !l.planned).length, 0)
  const [done, cards, due] = await Promise.all([
    prisma.lessonProgress.count({ where: { userId } }),
    prisma.glossaryTerm.count({ where: { userId } }),
    prisma.glossaryTerm.count({ where: { userId, dueAt: { lte: new Date() } } }),
  ])
  res.json({ total, written, done, cards, due })
})

// ---------- labs (เทอร์มินัลจำลอง) ----------
const SID_RE = /^[0-9a-f-]{36}$/
const needSession = (req, res, fn) => {
  if (!SID_RE.test(req.params.sid)) return bad(res, 'invalid session')
  const r = fn()
  if (r == null) return res.status(404).json({ error: 'session expired' })
  if (r === undefined) return bad(res, 'invalid goal')
  res.json(r)
}
const saveGoals = async (userId, labId, v) => {
  const ids = (v?.goals ?? []).filter((g) => g.done).map((g) => g.id)
  if (ids.length) await prisma.labGoalDone.createMany({ data: ids.map((goalId) => ({ userId, labId, goalId })), skipDuplicates: true })
}
const saveIfDone = async (userId, labId, v) => {
  await saveGoals(userId, labId, v)
  if (v?.complete) await prisma.labResult.upsert({ where: { userId_labId: { userId, labId } }, create: { userId, labId, hintsUsed: v.hintsUsed }, update: { hintsUsed: v.hintsUsed } })
}
app.get('/api/labs', async (req, res) => {
  const done = new Set((await prisma.labResult.findMany({ where: { userId: req.user.id } })).map((r) => r.labId))
  res.json(labs.listLabs().map((l) => ({ ...l, done: done.has(l.id) })))
})
app.post('/api/labs/:id/start', async (req, res) => {
  if (!labs.LAB_RE.test(req.params.id)) return bad(res)
  const userId = req.user.id, labId = req.params.id
  let prior = (await prisma.labGoalDone.findMany({ where: { userId, labId } })).map((r) => r.goalId)
  if (!prior.length && (await prisma.labResult.findUnique({ where: { userId_labId: { userId, labId } } }))) {
    // lab ที่ผ่านก่อนมีการเก็บรายข้อ → ย้อนบันทึกทุกเป้าหมายให้
    const base = labs.loadLab(labId)
    prior = (base?.goals ?? []).map((g) => g.id)
    if (prior.length) await prisma.labGoalDone.createMany({ data: prior.map((goalId) => ({ userId, labId, goalId })), skipDuplicates: true })
  }
  let v
  try { v = labs.start(userId, req.user.username, labId, prior) } catch { return res.status(409).json({ error: 'ชื่อผู้ใช้ชนกับบัญชีใน lab นี้' }) }
  v ? res.json(v) : res.status(404).json({ error: 'not found' })
})
app.post('/api/sessions/:sid/exec', (req, res) => needSession(req, res, () => {
  const r = labs.run(req.user.id, req.params.sid, req.body?.cmd)
  if (r) saveIfDone(req.user.id, r.lab.id, r).catch(() => {})
  return r
}))
app.post('/api/sessions/:sid/answer', (req, res) => needSession(req, res, () => {
  const r = labs.answer(req.user.id, req.params.sid, String(req.body?.qid ?? ''), req.body?.text)
  if (r) saveIfDone(req.user.id, r.lab.id, r).catch(() => {})
  return r
}))
app.post('/api/sessions/:sid/hint', (req, res) => needSession(req, res, () => labs.hint(req.user.id, req.params.sid, String(req.body?.goalId ?? ''))))
app.post('/api/sessions/:sid/reset', (req, res) => needSession(req, res, () => labs.reset(req.user.id, req.params.sid)))

// error handler: กัน async error ทำให้ทั้ง server ล้ม
app.use((err, _req, res, _next) => { if (err.status === 400 || err.type === 'entity.parse.failed') return res.status(400).json({ error: 'bad request' }); console.error(err); res.status(500).json({ error: 'server error' }) })

const port = Number(process.env.PORT ?? 3022)
// ผูกกับ localhost เท่านั้น / bind to loopback only
app.listen(port, '127.0.0.1', () => console.log(`API on http://127.0.0.1:${port}`))
