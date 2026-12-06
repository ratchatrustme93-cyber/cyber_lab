import crypto from 'node:crypto'
import { promisify } from 'node:util'
import { Router } from 'express'

const scrypt = promisify(crypto.scrypt)
export const NAME_RE = /^[a-z][a-z0-9_]{2,19}$/
// ชื่อที่ชนกับบัญชี/กลุ่มระบบใน lab
const RESERVED = new Set(['root', 'daemon', 'backup', 'dev', 'sudo', 'shadow', 'adm', 'bin', 'sys', 'nobody', 'www', 'admin', 'user', 'guest'])
const COOKIE = 'cla_session'
const DAYS = 7
const fails = new Map() // `${ip}|${username}` -> {n, until}

const sha = (t) => crypto.createHash('sha256').update(t).digest('hex')
async function hashPw(pw) {
  const salt = crypto.randomBytes(16)
  const h = await scrypt(pw, salt, 64)
  return `scrypt$${salt.toString('base64')}$${h.toString('base64')}`
}
async function verifyPw(pw, stored) {
  const [alg, s, h] = String(stored).split('$')
  if (alg !== 'scrypt') return false
  const got = await scrypt(pw, Buffer.from(s, 'base64'), 64)
  const want = Buffer.from(h, 'base64')
  return got.length === want.length && crypto.timingSafeEqual(got, want)
}
const DUMMY = await hashPw('dummy-password-for-timing')

function readCookie(req) {
  const m = /(?:^|;\s*)cla_session=([A-Za-z0-9_-]{20,100})/.exec(req.headers.cookie ?? '')
  return m?.[1] ?? null
}
const setCookie = (res, token, maxAge) =>
  res.setHeader('Set-Cookie', `${COOKIE}=${token}; HttpOnly; SameSite=Strict; Path=/; Max-Age=${maxAge}`)

export function authRouter(prisma) {
  const r = Router()
  const pub = (u) => ({ id: u.id, username: u.username, displayName: u.displayName })

  async function startSession(res, userId) {
    const token = crypto.randomBytes(32).toString('base64url')
    await prisma.authSession.create({ data: { id: sha(token), userId, expiresAt: new Date(Date.now() + DAYS * 86400000) } })
    setCookie(res, token, DAYS * 86400)
  }

  r.post('/register', async (req, res) => {
    const username = String(req.body?.username ?? '').trim().toLowerCase()
    const password = String(req.body?.password ?? '')
    if (!NAME_RE.test(username)) return res.status(400).json({ error: 'ชื่อผู้ใช้: a-z ตัวเลข _ ยาว 3–20 ตัว ขึ้นต้นด้วยตัวอักษร' })
    if (RESERVED.has(username)) return res.status(400).json({ error: 'ชื่อนี้ถูกสงวนไว้ (ชนกับบัญชีระบบใน lab) เลือกชื่ออื่น' })
    if (password.length < 8 || password.length > 128) return res.status(400).json({ error: 'รหัสผ่านต้องยาว 8–128 ตัวอักษร' })
    if (await prisma.user.findUnique({ where: { username } })) return res.status(409).json({ error: 'ชื่อนี้ถูกใช้แล้ว' })
    const passHash = await hashPw(password)
    const first = (await prisma.user.count()) === 0
    const user = await prisma.$transaction(async (tx) => {
      const u = await tx.user.create({ data: { username, displayName: username, passHash } })
      if (first) { // ผู้ใช้คนแรกรับข้อมูลเดิมก่อนมีระบบ login (userId = 0)
        for (const t of ['lessonProgress', 'note', 'glossaryTerm', 'labResult']) await tx[t].updateMany({ where: { userId: 0 }, data: { userId: u.id } })
      }
      return u
    })
    await startSession(res, user.id)
    res.status(201).json(pub(user))
  })

  r.post('/login', async (req, res) => {
    const username = String(req.body?.username ?? '').trim().toLowerCase().slice(0, 40)
    const password = String(req.body?.password ?? '').slice(0, 128)
    const key = `${req.ip}|${username}`
    const f = fails.get(key)
    if (f && f.until > Date.now()) return res.status(429).json({ error: `ลองผิดหลายครั้ง รอ ${Math.ceil((f.until - Date.now()) / 1000)} วินาที` })
    const user = await prisma.user.findUnique({ where: { username } })
    const ok = await verifyPw(password, user?.passHash ?? DUMMY) && !!user
    if (!ok) {
      const n = (f?.n ?? 0) + 1
      fails.set(key, { n, until: n >= 5 ? Date.now() + 60000 : 0 })
      if (fails.size > 1000) fails.clear()
      return res.status(401).json({ error: 'ชื่อผู้ใช้หรือรหัสผ่านไม่ถูกต้อง' })
    }
    fails.delete(key)
    await startSession(res, user.id)
    res.json(pub(user))
  })

  r.post('/logout', async (req, res) => {
    const t = readCookie(req)
    if (t) await prisma.authSession.deleteMany({ where: { id: sha(t) } })
    setCookie(res, '', 0)
    res.json({ ok: true })
  })

  r.get('/me', requireAuth(prisma), (req, res) => res.json(pub(req.user)))
  return r
}

export function requireAuth(prisma) {
  return async (req, res, next) => {
    const t = readCookie(req)
    if (!t) return res.status(401).json({ error: 'unauthenticated' })
    const s = await prisma.authSession.findUnique({ where: { id: sha(t) }, include: { user: true } })
    if (!s || s.expiresAt < new Date()) {
      if (s) await prisma.authSession.delete({ where: { id: s.id } }).catch(() => {})
      return res.status(401).json({ error: 'unauthenticated' })
    }
    req.user = s.user
    next()
  }
}

// กัน CSRF: คำขอที่เปลี่ยนข้อมูลต้องมี header พิเศษ (cross-site ใส่ไม่ได้โดยไม่ผ่าน CORS) + Origin ต้องเป็นของเรา
export function csrfGuard(allowed) {
  return (req, res, next) => {
    if (['GET', 'HEAD', 'OPTIONS'].includes(req.method)) return next()
    const o = req.headers.origin
    if (req.headers['x-requested-with'] !== 'cla' || (o && !allowed.includes(o))) return res.status(403).json({ error: 'forbidden' })
    next()
  }
}
