// สร้าง lab B3-L01 "เครื่องในออฟฟิศติดต่อ C2" — conn log สังเคราะห์ (ts|src|dst|dport|proto|bytes_out|bytes_in|dur)
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
const OUT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../B3-L01.json')
let seed = 20261210
const rnd = () => { seed |= 0; seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296 }
const ri = (a, b) => a + Math.floor(rnd() * (b - a + 1))
const pick = (a) => a[Math.floor(rnd() * a.length)]
const pad = (n) => String(n).padStart(2, '0')
const ts = (t) => `${pad(Math.floor(t / 3600))}:${pad(Math.floor(t / 60) % 60)}:${pad(t % 60)}`
const ev = []
const C = (t, src, dst, port, proto, bo, bi, dur) => ev.push({ t: Math.min(86399, t), line: `${ts(Math.min(86399, t))}|${src}|${dst}|${port}|${proto}|${bo}|${bi}|${dur}` })
const hosts = Array.from({ length: 30 }, (_, i) => `10.20.0.${10 + i}`)
const WEB = ['151.101.1.69', '142.250.4.100', '104.18.2.1', '13.107.42.14', '52.96.0.1', '172.217.5.3']
for (const h of hosts) for (let i = 0; i < ri(120, 220); i++) C(ri(8 * 3600, 18 * 3600), h, pick(WEB), pick([443, 443, 443, 80]), 'tcp', ri(300, 4000), ri(2000, 900000), ri(1, 40))
for (const h of hosts) for (let t = ri(0, 59); t < 86400; t += 600) C(t, h, '10.20.0.2', 53, 'udp', 70, ri(90, 200), 0) // DNS ภายใน
// ตัวหลอก 1: เครื่องสำรองข้อมูลอัปโหลดไป cloud ของบริษัท (ไบต์ออกมากสุด)
for (let i = 0; i < 12; i++) C(3600 + i * 120, '10.20.0.40', '198.18.50.10', 443, 'tcp', ri(300e6, 500e6), ri(2000, 9000), ri(90, 110))
// ตัวหลอก 2: heartbeat monitor ทุก 60 วินาทีไปยังผู้ให้บริการของบริษัท (periodic เหมือน beacon แต่เป็น .5 ที่ได้รับอนุญาต)
for (let t = 0; t < 86400; t += 60) C(t, '10.20.0.41', '198.18.60.5', 443, 'tcp', 220, 180, 1)
// ตัวหลอก 3: สแกนเนอร์ภายในล้มเหลวหลายพอร์ต
for (let i = 0; i < 400; i++) C(2 * 3600 + i * 3, '10.20.0.45', `10.20.0.${ri(10, 40)}`, pick([22, 23, 445, 3389, 8080]), 'tcp', 60, 0, 0)
// ---- ผู้โจมตี: 10.20.0.23 beacon ไป 203.0.113.200:8443 ทุก ~60s (+-6) ตั้งแต่ 09:41:12 ถึงสิ้นวัน, ขนาดคงที่; แล้วอัปโหลดใหญ่ 02:xx? -> 13:05 ส่งข้อมูล 3 ครั้ง
const SRC = '10.20.0.23', C2 = '203.0.113.200'
let n = 0; for (let t = 9 * 3600 + 41 * 60 + 12; t < 86400; t += 60 + ri(-6, 6)) { C(t, SRC, C2, 8443, 'tcp', 412 + ri(0, 3), 240 + ri(0, 3), 1); n++ }
for (const t of [13 * 3600 + 5 * 60, 13 * 3600 + 9 * 60, 13 * 3600 + 14 * 60]) C(t, SRC, C2, 8443, 'tcp', ri(80e6, 90e6), 900, 55)
// DNS tunnel-ish: เครื่องเดียวกันไป DNS ภายนอกพอร์ต 53 ตรงๆ (ผ่าน resolver ภายในไม่ได้)
for (let i = 0; i < 90; i++) C(10 * 3600 + i * 30, SRC, '203.0.113.201', 53, 'udp', ri(180, 250), ri(180, 250), 0)
ev.sort((a, b) => a.t - b.t)
const log = ev.map((e) => e.line).join('\n') + '\n'
const Ls = log.split('\n').filter(Boolean); const f = (l) => l.split('|')
const byDst = {}; Ls.forEach((l) => { const d = f(l)[2]; byDst[d] = (byDst[d] ?? 0) + 1 })
const topDst = Object.entries(byDst).filter(([d]) => !d.startsWith('10.')).sort((a, b) => b[1] - a[1])[0]
const bytesBy = {}; Ls.forEach((l) => { bytesBy[f(l)[1]] = (bytesBy[f(l)[1]] ?? 0) + Number(f(l)[5]) })
const topSrcBytes = Object.entries(bytesBy).sort((a, b) => b[1] - a[1])[0]
const c2n = Ls.filter((l) => f(l)[2] === C2).length
const big = Ls.filter((l) => f(l)[1] === SRC && f(l)[2] === C2 && Number(f(l)[5]) > 1e6)
const exfil = big.reduce((s, l) => s + Number(f(l)[5]), 0)
const first = f(Ls.find((l) => f(l)[2] === C2))[0]
const dns = Ls.filter((l) => f(l)[1] === SRC && f(l)[2] === '203.0.113.201').length
console.log({ lines: Ls.length, topDst, topSrcBytes, c2n, big: big.length, exfil, first, dns })
const lab = {
  id: 'B3-L01', module: 'B3', level: 'กลาง', minutes: 45, learner: 'somchai',
  title: 'เครื่องในออฟฟิศติดต่อ C2 (หา beacon ใน conn log → กักกันที่ไฟร์วอลล์)',
  story: 'ระบบ IDS แจ้งเตือนคลุมเครือ คุณ (somchai) ได้ conn log ของวันนี้ (/home/somchai/conn.log รูปแบบ เวลา|ต้นทาง|ปลายทาง|พอร์ต|โปรโตคอล|ไบต์ออก|ไบต์เข้า|วินาที ~' + Ls.length + ' บรรทัด) ผสมการท่องเว็บปกติ DNS ภายใน เครื่องสำรองข้อมูลที่อัปโหลดมหาศาล มอนิเตอร์ที่ส่งทุกนาที และสแกนเนอร์ภายใน ต้องหาเครื่องที่ติดมัลแวร์จากรูปแบบ beacon ประเมินข้อมูลที่ถูกส่งออก แล้วกั้นปลายทาง C2 ที่ไฟร์วอลล์ขาออก ข้อมูลสังเคราะห์ทั้งหมด',
  host: 'fw-mgmt', login: false, uptime: '12 days', nextPid: 2000,
  groups: { somchai: 1000, sudo: 27 }, users: { somchai: { uid: 1000, primary: 'somchai', groups: ['sudo'], home: '/home/somchai' } },
  passwords: { somchai: 'Admin#2026', root: 'not-given' }, start: { user: 'somchai', cwd: '/home/somchai' },
  files: [{ path: '/home/somchai', type: 'd', owner: 'somchai', mode: '750' }, { path: '/home/somchai/conn.log', owner: 'somchai', mode: '640', content: log },
    { path: '/home/somchai/notes.txt', owner: 'somchai', mode: '644', content: '10.20.0.40 = เซิร์ฟเวอร์สำรองข้อมูล (ไปยัง cloud บริษัท 198.18.50.10)\n10.20.0.41 = มอนิเตอร์ (198.18.60.5)\n10.20.0.45 = สแกนเนอร์ช่องโหว่ภายใน\n10.20.0.2 = DNS resolver ภายใน\n' }],
  processes: [{ pid: 1, user: 'root', cmd: '/sbin/init', cpu: 0, mem: 0.3, ppid: 0, stat: 'Ss', start: 'Dec01', time: '0:10', vsz: 168000, rss: 11800 }],
  services: [], journal: [], crontabs: { somchai: '' }, last: ['somchai  pts/0        192.168.1.20     Sat Dec  5 06:40   still logged in'], who: ['somchai pts/0        2026-12-05 06:40 (192.168.1.20)'],
  goals: [
    { id: 'g1', text: 'ดูรูปแบบ log: head -n 5 conn.log', check: { type: 'ran', re: '^head\\s.*conn\\.log' }, hints: ['head -n 5 ไฟล์', 'ไฟล์อยู่ใน home', 'head -n 5 conn.log'] },
    { id: 'q1', text: 'คำถาม: ต้นทางใดส่งไบต์ออกรวมมากที่สุด (awk -F"|" รวมฟิลด์ 6 ตามต้นทาง) — อย่าเพิ่งสรุปว่าเป็นตัวร้าย', check: { type: 'answer', accept: [topSrcBytes[0]] }, hints: ["awk -F'|' '{b[$2]+=$6} END{for(k in b) print b[k],k}' ไฟล์ | sort -rn | head -n 3", 'ถ้า awk ในเครื่องจำลองไม่รองรับ array ให้ใช้ grep แยกทีละเครื่อง', 'อ่าน notes.txt ว่าเครื่องนี้คืออะไร'] },
    { id: 'q2', text: 'คำถาม: ปลายทางภายนอกที่ถูกติดต่อบ่อยที่สุดนอกจากเว็บทั่วไปและบริการของบริษัท ซึ่งมีรูปแบบคาบสม่ำเสมอ คือ IP อะไร (ปลายทางพอร์ต 8443)', check: { type: 'answer', accept: [C2] }, hints: ["awk -F'|' '$4==8443 {print $3}' ไฟล์ | sort | uniq -c", 'พอร์ต 8443 ไม่ใช่พอร์ตปกติของบริษัท', 'IP เดียว'] },
    { id: 'q3', text: 'คำถาม: เครื่องใดในออฟฟิศติดต่อ IP นั้น', check: { type: 'answer', accept: [SRC] }, hints: [`grep ${C2} ไฟล์ | awk -F'|' '{print $2}' | sort | uniq -c`, 'มีเครื่องเดียว', 'ฟิลด์ที่ 2'] },
    { id: 'q4', text: 'คำถาม: การติดต่อ IP นั้นครั้งแรกเวลา HH:MM:SS', check: { type: 'answer', accept: [first] }, hints: [`grep ${C2} ไฟล์ | head -n 1`, 'เวลาอยู่ฟิลด์แรก', 'ตัดมาแค่เวลา'] },
    { id: 'q5', text: 'คำถาม: จำนวนการเชื่อมต่อไปยัง IP นั้นทั้งวัน (ทั้ง beacon และอัปโหลด)', check: { type: 'answer', accept: [String(c2n)] }, hints: [`grep -c ${C2} ไฟล์`, 'นับบรรทัด', `grep -c ${C2} conn.log`] },
    { id: 'q6', text: 'คำถาม: การเชื่อมต่อใหญ่ผิดปกติ (ไบต์ออก > 1,000,000) จากเครื่องนั้นไป C2 มีกี่ครั้ง', check: { type: 'answer', accept: [String(big.length)] }, hints: [`grep ${C2} ไฟล์ | awk -F'|' '$6>1000000' | wc -l`, 'ฟิลด์ 6 คือไบต์ออก', 'มีไม่มาก'] },
    { id: 'q7', text: 'คำถาม: เครื่องสำรอง 10.20.0.40 ส่งข้อมูลออกมหาศาลไป 198.18.50.10 เป็นการโจมตีหรือไม่ (ตอบ ใช่ หรือ ไม่ใช่)', check: { type: 'answer', accept: ['ไม่ใช่', 'ไม่', 'no'] }, hints: ['อ่าน notes.txt', 'ปลายทางเป็น cloud ของบริษัท เวลาตี 1-2 ตามงานสำรอง', 'ไม่ใช่'] },
    { id: 'q8', text: 'คำถาม: มอนิเตอร์ 10.20.0.41 ติดต่อทุก 60 วินาทีเท่ากันเป๊ะ เป็น beacon มัลแวร์หรือไม่ (ตอบ ใช่ หรือ ไม่ใช่) — คาบสม่ำเสมออย่างเดียวไม่พอ ต้องดูว่าเป็นของใคร', check: { type: 'answer', accept: ['ไม่ใช่', 'ไม่', 'no'] }, hints: ['อ่าน notes.txt', 'ปลายทางที่ลงทะเบียนไว้ และไม่เกิดพร้อมการส่งข้อมูลใหญ่', 'ไม่ใช่ (แต่ beacon จริงมี jitter ±6 วินาที ส่วนมอนิเตอร์ตรงเป๊ะ)'] },
    { id: 't1', text: 'กักกัน: บล็อกขาออกไป C2 (sudo ufw enable; sudo ufw deny out to 203.0.113.200)', check: { type: 'fwBlocksOut', ip: C2 }, hints: ['รูปแบบ ufw deny out to IP', 'ต้อง sudo และ enable', `sudo ufw enable && sudo ufw deny out to ${C2}`] },
    { id: 't2', text: 'กักกัน: บล็อกขาออกไป 203.0.113.201 (DNS ภายนอกที่เครื่องนั้นคุยตรง ข้าม resolver ภายใน)', check: { type: 'fwBlocksOut', ip: '203.0.113.201' }, hints: ['ใช้ ufw deny out to เช่นกัน', 'ดูปลายทางพอร์ต 53 ของเครื่องนั้น', 'sudo ufw deny out to 203.0.113.201'] },
    { id: 't3', text: 'รายงาน: เขียน /home/somchai/ioc.txt ให้มี IP C2, เครื่องที่ติด และพอร์ต 8443', check: { type: 'fileHas', path: '/home/somchai/ioc.txt', all: ['203\\.0\\.113\\.200', '10\\.20\\.0\\.23', '8443'] }, hints: ['echo ... > ioc.txt', 'IP C2, เครื่องที่ติด, พอร์ต', 'echo "203.0.113.200 10.20.0.23 8443" > /home/somchai/ioc.txt'] },
  ],
  debrief: `สรุปเหตุ: ${SRC} เริ่ม beacon ไป ${C2}:8443 ตอน ${first} ทุก ~60 วินาที (jitter ±6, ขนาด ~412/240 ไบต์ ตายตัว) ทั้งหมด ${c2n} การเชื่อมต่อ; 13:05-13:14 ส่งข้อมูลก้อนใหญ่ ${big.length} ครั้ง รวมราว ${Math.round(exfil / 1e6)} MB (exfiltration, ประเมิน PDPA ตามเนื้อหาเครื่องนั้น B9-08); และคุยกับ DNS ภายนอก ${dns} ครั้งโดยตรง (ช่องทางสำรอง/DNS tunnel ข้าม resolver) ตัวหลอก: 10.20.0.40 ส่งออกมากสุดแต่เป็นการสำรองไป cloud บริษัทตามตาราง; 10.20.0.41 ทุก 60 วินาทีเป๊ะแต่เป็นมอนิเตอร์ที่ลงทะเบียน (คาบสม่ำเสมออย่างเดียวไม่ใช่หลักฐาน ต้องดูเจ้าของปลายทาง+jitter); 10.20.0.45 สแกนภายในที่ล้มเหลวคือสแกนเนอร์ที่ได้รับอนุญาต บทเรียน: (1) หา beacon ด้วยคาบ+ขนาดคงที่+ปลายทางไม่คุ้นเคย (B3-05, B4) (2) allowlist ปลายทางขาออกและบังคับ DNS ผ่าน resolver ภายใน (B3-02) (3) กักกันเครื่อง 10.20.0.23 (แยก VLAN) เก็บหลักฐาน (B5-02) แล้วหาทางเข้า (4) บล็อกขาออกอย่างเดียวไม่พอ ต้องกำจัดมัลแวร์และเปลี่ยนรหัสที่เคยอยู่บนเครื่องนั้น`,
}
fs.writeFileSync(OUT, JSON.stringify(lab)); console.log('wrote', fs.statSync(OUT).size)
