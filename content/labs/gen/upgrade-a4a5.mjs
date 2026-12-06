// ยกระดับ A4-L01 และ A5-L01: เติมข้อมูลปกติจำนวนมาก + ตัวหลอก แล้วคำนวณเฉลยใหม่จากข้อมูล (อ่านจาก gen/base/*.base.json)
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
const D = path.dirname(fileURLToPath(import.meta.url))
let seed = 20261214
const rnd = () => { seed |= 0; seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296 }
const ri = (a, b) => a + Math.floor(rnd() * (b - a + 1))
const pick = (a) => a[Math.floor(rnd() * a.length)]
const pad = (n) => String(n).padStart(2, '0')
const load = (n) => JSON.parse(fs.readFileSync(path.join(D, 'base', n + '.base.json'), 'utf8'))
const G = (lab, id) => lab.goals.find((g) => g.id === id)
const setAns = (lab, id, v) => { G(lab, id).check.accept = [String(v)] }

// ================= A4 =================
{
  const lab = load('A4-L01'); const f = lab.files.find((x) => x.path === '/var/log/nginx/access.log')
  const base = f.content.split('\n').filter(Boolean)
  const ATK = '198.51.100.7'
  const mon = { Jan: 1 }; const stamp = (t) => `05/Dec/2026:${pad(Math.floor(t / 3600))}:${pad(Math.floor(t / 60) % 60)}:${pad(t % 60)} +0700`
  const UA = ['Mozilla/5.0 (Windows NT 10.0; Win64; x64)', 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_1)', 'Mozilla/5.0 (X11; Linux x86_64)', 'Mozilla/5.0 (Macintosh; Intel Mac OS X 14_1)']
  const noise = []; const N = (t, ip, req, st, sz, ua) => noise.push({ t, line: `${ip} - - [${stamp(t)}] "${req} HTTP/1.1" ${st} ${sz} "-" "${ua}"` })
  for (let c = 0; c < 70; c++) { const ip = `203.0.113.${100 + c}`; const ua = pick(UA); for (let s = 0; s < ri(2, 4); s++) { let t = ri(6 * 3600, 23 * 3600); N(t, ip, 'GET /', 200, ri(2000, 3500), ua); for (let k = 0; k < ri(2, 6); k++) { t += ri(5, 90); N(t, ip, `GET /products/${ri(1, 40)}`, rnd() < 0.03 ? 404 : 200, 0, ua) } if (rnd() < 0.15) { t += 10; N(t, ip, 'POST /checkout', 302, 0, ua) } } }
  const BOT = '192.0.2.200'; for (let i = 0; i < 380; i++) N(60 + i * 220 + ri(0, 50), BOT, `GET /products/${(i % 60) + 1}`, i % 45 === 0 ? 404 : 200, 0, 'Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)')
  for (let i = 0; i < 288; i++) N(i * 300, '10.0.0.5', 'GET /health', 200, 15, 'UptimeMonitor/1.0')
  noise.forEach((n) => { if (n.line.includes(' 200 0 ') ) n.line = n.line.replace(' 200 0 ', ` 200 ${ri(900, 6000)} `); if (n.line.includes(' 302 0 ')) n.line = n.line.replace(' 302 0 ', ' 302 0 ') ; if (n.line.includes(' 404 0 ')) n.line = n.line.replace(' 404 0 ', ' 404 162 ') })
  // รวมเรียงตามเวลา (บรรทัด base มีเวลา 02:xx)
  const tOf = (l) => { const m = l.match(/:(\d\d):(\d\d):(\d\d) \+/); return +m[1] * 3600 + +m[2] * 60 + +m[3] }
  const all = [...base, ...noise.map((n) => n.line)].sort((a, b) => tOf(a) - tOf(b))
  f.content = all.join('\n') + '\n'
  const L = all, col = (l, i) => l.split(' ')[i - 1]
  const cnt = {}; L.forEach((l) => { cnt[col(l, 1)] = (cnt[col(l, 1)] ?? 0) + 1 })
  const top = Object.entries(cnt).sort((a, b) => b[1] - a[1])[0]
  const st = (l) => col(l, 9)
  const n404 = L.filter((l) => st(l) === '404').length
  const by404 = {}; L.filter((l) => st(l) === '404').forEach((l) => { by404[col(l, 1)] = (by404[col(l, 1)] ?? 0) + 1 })
  const top404 = Object.entries(by404).sort((a, b) => b[1] - a[1])[0]
  const post = L.filter((l) => col(l, 6) === '"POST').length
  const bytes = L.filter((l) => col(l, 1) === ATK).reduce((s, l) => s + Number(col(l, 10)), 0)
  console.log('A4', { lines: L.length, top, n404, top404, post, bytes })
  setAns(lab, 'q1', L.length); setAns(lab, 'q2', top[0]); setAns(lab, 'q3', n404); setAns(lab, 'q4', bytes); setAns(lab, 'q5', post)
  G(lab, 'q2').text = "คำถาม: IP ใดส่งคำขอมากที่สุดทั้งวัน (awk '{print $1}' | sort | uniq -c | sort -rn) — อย่าเพิ่งสรุปว่าเป็นผู้โจมตี ดู User-Agent ด้วย"
  G(lab, 'q2').hints[2] = 'IP อันดับหนึ่งคือ Googlebot (บอตของ Google) ปริมาณมากแต่ปกติ ผู้โจมตีใช้ python-requests'
  G(lab, 'q5').text = 'คำถาม: มี POST ทั้งหมดกี่ครั้งในไฟล์ (รวมที่ผู้ใช้ปกติส่งตอนชำระเงิน; เมธอดอยู่ $6 มีเครื่องหมาย " นำหน้า)'
  lab.goals.splice(lab.goals.findIndex((g) => g.id === 'q5') + 1, 0,
    { id: 'q6', text: 'คำถามเพิ่ม: IP ใดได้สถานะ 404 มากที่สุด (บ่งบอกการเดาหาไฟล์) — คือผู้โจมตี', check: { type: 'answer', accept: [top404[0]] }, hints: ["awk '$9==404 {print $1}' ไฟล์ | sort | uniq -c | sort -rn | head -n 3", 'ดูผลอันดับหนึ่ง', 'ไม่ใช่ IP ที่ส่งคำขอมากที่สุดโดยรวม'] },
    { id: 'q7', text: 'คำถามเพิ่ม: จากข้อมูล 404 ของ Googlebot (192.0.2.200) เป็นการโจมตีหรือไม่ (ตอบ ใช่ หรือ ไม่ใช่)', check: { type: 'answer', accept: ['ไม่ใช่', 'ไม่', 'no'] }, hints: ['grep Googlebot ไฟล์ | head', 'path ปกติ /products/N เรียงลำดับ', 'ไม่ใช่ เป็นบอตค้นหา ไม่มี /.env /admin'] })
  lab.story += ` (ข้อมูลวันนี้ ${L.length} บรรทัด มีลูกค้าปกติ บอตค้นหา และตัวตรวจสุขภาพปนอยู่ ผู้โจมตีไม่ใช่ IP ที่ส่งคำขอมากที่สุด)`
  lab.minutes = 40
  fs.writeFileSync(path.join(D, '../A4-L01.json'), JSON.stringify(lab))
}
// ================= A5 =================
{
  const lab = load('A5-L01'); const f = lab.files.find((x) => x.path === '/home/somchai/Security.csv')
  const lines = f.content.split('\n').filter(Boolean); const head = lines.shift()
  const rows = []; const R = (t, id, acc, ip, lt, d) => rows.push({ t, line: `2026-12-05 ${pad(Math.floor(t / 3600))}:${pad(Math.floor(t / 60) % 60)}:${pad(t % 60)},${id},${acc},${ip},${lt},${d}` })
  const people = ['somchai', 'malee', 'anan', 'tee', 'orn', 'niran', 'kanya', 'somsak', 'wipa', 'chai', 'pim', 'noi', 'ploy', 'mint', 'bank', 'fah']
  const PROC = ['C:\\Windows\\System32\\notepad.exe', 'C:\\Program Files\\Office\\excel.exe', 'C:\\Program Files\\Office\\outlook.exe', 'C:\\Windows\\explorer.exe', 'C:\\Program Files\\Chrome\\chrome.exe']
  people.forEach((u, i) => { const ip = `10.0.0.${21 + i}`; for (let k = 0; k < ri(8, 14); k++) { const t = ri(7 * 3600, 19 * 3600); R(t, 4624, u, ip, pick([2, 3, 3]), 'Logon success'); if (rnd() < 0.7) R(t + ri(30, 600), 4688, u, '-', 0, pick(PROC)); if (rnd() < 0.5) R(t + ri(3600, 20000), 4634, u, ip, 3, 'Logoff') } if (rnd() < 0.4) for (let j = 0; j < ri(1, 3); j++) R(ri(8 * 3600, 18 * 3600), 4625, u, ip, 2, 'Bad password') })
  // ตัวหลอก: สแกนเนอร์ภายใน 150 fails หลาย account ตอน 01:00
  const SC = '10.0.0.70'; for (let i = 0; i < 150; i++) R(3600 + i * 4, 4625, pick(['administrator', 'guest', 'backup', 'sql', 'svc-app', ...people.slice(0, 8)]), SC, 3, 'Bad password')
  // ตัวหลอก: service สำรองข้อมูลล็อกอินทุกวันตี 1 (ชนิด 3) หลายสิบครั้ง
  for (let i = 0; i < 60; i++) R(3600 + 1800 + i * 20, 4624, 'svc-backup', '10.0.0.40', 3, 'Logon success')
  // ตัวหลอก: งานปกติตอนเช้า — ติดตั้งบริการสำรอง + สร้างบัญชีพนักงานใหม่โดย helpdesk
  R(8 * 3600 + 5 * 60, 7045, 'it-ops', '-', 0, 'Service installed: VeeamAgentSvc C:\\Program Files\\Veeam\\agent.exe')
  R(9 * 3600 + 10 * 60, 4720, 'helpdesk', '-', 0, 'User account created: newhire07'); R(9 * 3600 + 10 * 60 + 14, 4732, 'helpdesk', '-', 0, 'newhire07 added to group Users')
  const tOf = (l) => { const m = l.match(/ (\d\d):(\d\d):(\d\d),/); return +m[1] * 3600 + +m[2] * 60 + +m[3] }
  const all = [...lines, ...rows.map((r) => r.line)].sort((a, b) => tOf(a) - tOf(b))
  f.content = head + '\n' + all.join('\n') + '\n'
  const c = (l) => l.split(',')
  const fails = all.filter((l) => c(l)[1] === '4625')
  const ext = fails.filter((l) => !c(l)[3].startsWith('10.'))
  const byIp = {}; ext.forEach((l) => { byIp[c(l)[3]] = (byIp[c(l)[3]] ?? 0) + 1 })
  const topIp = Object.entries(byIp).sort((a, b) => b[1] - a[1])[0]
  const byAcc = {}; ext.forEach((l) => { byAcc[c(l)[2]] = (byAcc[c(l)[2]] ?? 0) + 1 })
  const topAcc = Object.entries(byAcc).sort((a, b) => b[1] - a[1])[0]
  const allByIp = {}; fails.forEach((l) => { allByIp[c(l)[3]] = (allByIp[c(l)[3]] ?? 0) + 1 })
  const topAll = Object.entries(allByIp).sort((a, b) => b[1] - a[1])[0]
  const rdp = all.filter((l) => c(l)[1] === '4624' && c(l)[4] === '10')
  console.log('A5', { rows: all.length, fails: fails.length, topIp, topAcc, topAll, rdp: rdp.length })
  setAns(lab, 'q1', all.length); setAns(lab, 'q2', fails.length); setAns(lab, 'q3', topIp[0]); setAns(lab, 'q4', topAcc[0])
  G(lab, 'q3').text = 'คำถาม: IP ภายนอก (ไม่ขึ้นต้นด้วย 10.) ใดล้มเหลว (4625) มากที่สุด — IP ภายในอาจมีจำนวนมากกว่าแต่ต้องตรวจว่าเป็นอะไร (ดูผล awk ทั้งหมดก่อน)'
  G(lab, 'q3').hints[2] = `IP ภายใน ${SC} (สแกนเนอร์ที่ได้รับอนุญาต) ล้มเหลวมากกว่า แต่ไม่ใช่ผู้โจมตีภายนอก`
  G(lab, 'q4').text = 'คำถาม: บัญชีใดถูกเดารหัสมากที่สุดจาก IP ภายนอก (ตัวพิมพ์เล็กตามไฟล์)'
  G(lab, 'q6').text = 'คำถาม: บัญชีใหม่ที่ผู้โจมตีสร้างช่วงตี 2 ชื่ออะไร (EventID 4720; มีอีกรายการตอนเช้าที่ helpdesk สร้างตามปกติ ต้องไม่ใช่รายการนั้น)'
  G(lab, 'q7').text = 'คำถาม: ผู้โจมตีติดตั้งบริการ (7045) ช่วงตี 2 ชื่ออะไร (ไม่ใช่บริการสำรองข้อมูลตอนเช้าที่ it-ops ติดตั้ง)'
  lab.goals.splice(lab.goals.findIndex((g) => g.id === 'q7') + 1, 0,
    { id: 'q8', text: `คำถามเพิ่ม: ${topAll[0]} ล้มเหลว ${topAll[1]} ครั้ง (มากกว่าผู้โจมตีภายนอก) เป็นผู้โจมตีหรือไม่ (ตอบ ใช่ หรือ ไม่ใช่) — ดูผลในไฟล์ว่ามี 4624 สำเร็จจาก IP นี้หรือไม่ และบัญชีที่ลอง`, check: { type: 'answer', accept: ['ไม่ใช่', 'ไม่', 'no'] }, hints: [`grep ${topAll[0]} Security.csv | head`, 'ไม่มี 4624 สำเร็จด้วย RDP จาก IP นี้ และลองบัญชีสุ่มหลายชื่อช่วง 01:00 (รูปแบบสแกนเนอร์)', 'IP ภายในที่เป็นเครื่องสแกนช่องโหว่ของทีม ปกติควรอยู่ใน allowlist'] },
    { id: 'q9', text: 'คำถามเพิ่ม: svc-backup ล็อกอินชนิด 3 ตอนตี 1 กว่า 50 ครั้ง เป็นการโจมตีหรือไม่ (ตอบ ใช่ หรือ ไม่ใช่)', check: { type: 'answer', accept: ['ไม่ใช่', 'ไม่', 'no'] }, hints: ['grep svc-backup Security.csv | head', 'เวลา 01:30 ปกติ ตรงตามตารางสำรอง ไม่เกี่ยวกับ RDP/IP ภายนอก', 'งานปกติของระบบสำรองข้อมูล'] })
  lab.story += ` (ข้อมูลจริงตอนนี้ ${all.length} บรรทัด มีงานปกติทั้งวัน สแกนเนอร์ภายใน และบริการสำรองปนอยู่ ผู้โจมตีไม่ใช่ IP ที่ล้มเหลวมากที่สุดเสมอไป)`
  lab.minutes = 45
  fs.writeFileSync(path.join(D, '../A5-L01.json'), JSON.stringify(lab))
}
