// helper ร่วมสำหรับ generator ของ lab C* (ฝั่งป้องกัน, ข้อมูลสังเคราะห์ seed คงที่)
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
export const here = path.dirname(fileURLToPath(import.meta.url))
export function rng(seed) {
  let s = seed
  const rnd = () => { s |= 0; s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296 }
  return { rnd, ri: (a, b) => a + Math.floor(rnd() * (b - a + 1)), pick: (a) => a[Math.floor(rnd() * a.length)] }
}
export const pad = (n) => String(n).padStart(2, '0')
export const hms = (h, m, s) => h * 3600 + m * 60 + s
export const clock = (t) => `${pad(Math.floor(t / 3600) % 24)}:${pad(Math.floor(t / 60) % 60)}:${pad(t % 60)}`
export function build(o) {
  const dirs = ['/home/somchai', ...(o.dirs ?? [])].map((p) => ({ path: p, type: 'd', owner: 'somchai', mode: '750' }))
  const lab = {
    id: o.id, module: o.module, level: o.level ?? 'กลาง-ยาก', minutes: o.minutes ?? 60, learner: 'somchai',
    title: o.title, story: o.story, host: o.host ?? 'soc-analyst', login: false, uptime: '3 days, 2:10', nextPid: 4000,
    groups: { somchai: 1000, adm: 4, ...(o.sudo ? { sudo: 27 } : {}) }, users: { somchai: { uid: 1000, primary: 'somchai', groups: o.sudo ? ['adm', 'sudo'] : ['adm'], home: '/home/somchai' } },
    passwords: { somchai: 'Analyst#2026', root: 'not-given' }, start: { user: 'somchai', cwd: '/home/somchai' },
    files: [...dirs, ...o.files.map((f) => ({ owner: 'somchai', mode: '644', ...f }))],
    processes: [{ pid: 1, user: 'root', cmd: '/sbin/init', cpu: 0, mem: 0.3, ppid: 0, stat: 'Ss', start: 'Dec03', time: '0:10', vsz: 168000, rss: 11800 }],
    services: [], journal: [], crontabs: { somchai: '' }, last: ['somchai  pts/0        192.168.1.20     Mon Dec  7 08:10   still logged in'], who: ['somchai pts/0        2026-12-07 08:10 (192.168.1.20)'],
    goals: o.goals, debrief: o.debrief,
  }
  fs.writeFileSync(path.join(here, '..', o.id + '.json'), JSON.stringify(lab))
  console.log(o.id, 'wrote', fs.statSync(path.join(here, '..', o.id + '.json')).size, 'bytes,', lab.files.length, 'files')
}
export const Q = (id, text, accept, hints) => ({ id, text: 'คำถาม: ' + text, check: { type: 'answer', accept: [].concat(accept).map((x) => String(x).toLowerCase()) }, hints })
export const T = (id, text, check, hints) => ({ id, text, check, hints })
