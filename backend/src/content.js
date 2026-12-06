// โหลดบทเรียนจากโฟลเดอร์ content/ (Markdown + frontmatter)
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import matter from 'gray-matter'

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../content')
export const ID_RE = /^[A-E][0-9]-[0-9]{2}$/

export function loadModules() {
  const meta = JSON.parse(fs.readFileSync(path.join(ROOT, 'modules.json'), 'utf8'))
  return meta.map(({ planned = [], ...m }) => {
    const dir = path.join(ROOT, m.id)
    const files = new Map()
    if (fs.existsSync(dir)) {
      for (const f of fs.readdirSync(dir).filter((x) => x.endsWith('.md')).sort()) {
        const { data } = matter(fs.readFileSync(path.join(dir, f), 'utf8'))
        files.set(data.id, { id: data.id, title: data.title, minutes: data.minutes ?? 10 })
      }
    }
    // ผังบทที่วางแผนไว้: ถ้ามีไฟล์จริงใช้ไฟล์ ไม่มีก็แสดงเป็น "กำลังจะมา"
    const lessons = planned.map((title, i) => {
      const id = `${m.id}-${String(i + 1).padStart(2, '0')}`
      const real = files.get(id)
      files.delete(id)
      return real ?? { id, title, planned: true }
    })
    for (const extra of files.values()) lessons.push(extra)
    return { ...m, lessons }
  })
}

export function loadLesson(id) {
  if (!ID_RE.test(id)) return null
  const dir = path.join(ROOT, id.split('-')[0])
  if (!fs.existsSync(dir)) return null
  for (const f of fs.readdirSync(dir)) {
    if (!f.endsWith('.md')) continue
    const { data, content } = matter(fs.readFileSync(path.join(dir, f), 'utf8'))
    if (data.id === id) return { ...data, body: content }
  }
  return null
}

const CARDS_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../content/cards')
const LOGS_DIR = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../content/logs')
export function loadDecks() {
  if (!fs.existsSync(CARDS_DIR)) return []
  return fs.readdirSync(CARDS_DIR).filter((f) => f.endsWith('.json')).map((f) => JSON.parse(fs.readFileSync(path.join(CARDS_DIR, f), 'utf8')))
}
export function loadWorkbench() { return JSON.parse(fs.readFileSync(path.join(LOGS_DIR, 'workbench.json'), 'utf8')).sets }
export function readLogFile(setId) {
  const s = loadWorkbench().find((x) => x.id === setId)
  return s ? fs.readFileSync(path.join(LOGS_DIR, s.file), 'utf8') : null
}

export function allGlossary() {
  const out = []
  for (const d of loadDecks()) for (const g of d.cards) out.push({ ...g, lessonId: d.id })
  for (const m of loadModules()) for (const l of m.lessons) {
    const full = loadLesson(l.id)
    for (const g of full?.glossary ?? []) out.push({ ...g, lessonId: l.id })
  }
  return out
}
