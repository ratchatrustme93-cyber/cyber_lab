// C1-L01 "ใครสแกนเรา" — firewall.log ~4,300 บรรทัด: vertical scan + horizontal sweep + ตัวหลอก (สแกนเนอร์ที่อนุญาต, uptime monitor)
import { rng, pad, hms, clock, build, Q, T } from './lib.mjs'
const { rnd, ri, pick } = rng(20261207)
const rows = []
const L = (t, act, src, dst, port) => rows.push([Math.min(86399, t), act, src, dst, port])
const HOSTS = Array.from({ length: 30 }, (_, i) => `10.0.1.${10 + i}`)
const OPEN = { '10.0.1.10': [80, 443], '10.0.1.11': [443], '10.0.1.20': [22, 8443], '10.0.1.21': [25, 587], '10.0.1.22': [3306] }
// ทราฟฟิกปกติ ~2,400 รายการ
for (let i = 0; i < 2400; i++) { const dst = pick(['10.0.1.10', '10.0.1.10', '10.0.1.11', '10.0.1.21']); const port = pick(OPEN[dst]); const src = `${pick(['203.0.113', '198.51.100', '192.0.2', '100.64.2'])}.${ri(100, 250)}`; L(ri(0, 86399), 'ALLOW', src, dst, port) }
for (let i = 0; i < 300; i++) L(ri(0, 86399), 'DENY', `${pick(['45.', '91.', '185.'])}${ri(1, 250)}.${ri(1, 250)}.${ri(1, 250)}`, pick(HOSTS), pick([23, 445, 3389, 5900, 1433])) // เสียงรบกวนอินเทอร์เน็ต
// ตัวหลอก: uptime monitor เรียก 443 ทุก 60 วินาที
for (let t = 0; t < 86400; t += 60) L(t + ri(0, 2), 'ALLOW', '198.18.0.50', '10.0.1.10', 443)
// ตัวหลอก: สแกนเนอร์ช่องโหว่ภายในที่ได้รับอนุญาต 10.0.9.5 สแกนทุกเครื่อง 40 พอร์ต
const AUTH = '10.0.9.5'
for (const h of HOSTS) for (let p = 0; p < 40; p++) L(hms(1, 0, 0) + HOSTS.indexOf(h) * 40 + p, OPEN[h]?.includes(p + 1) ? 'ALLOW' : 'DENY', AUTH, h, p + 1)
// ผู้โจมตี A: vertical scan โฮสต์เดียว 10.0.1.20 พอร์ต 1-1024 (ช้าๆ ตั้งแต่ 02:10)
const A = '203.0.113.50'; const aT0 = hms(2, 10, 0)
for (let p = 1; p <= 1024; p++) L(aT0 + p * 2 + ri(0, 1), [22].includes(p) ? 'ALLOW' : 'DENY', A, '10.0.1.20', p)
L(aT0 + 2200, 'ALLOW', A, '10.0.1.20', 8443); L(aT0 + 2260, 'ALLOW', A, '10.0.1.20', 8443); L(aT0 + 2310, 'ALLOW', A, '10.0.1.20', 8443)
// ผู้โจมตี B: horizontal sweep พอร์ต 22 ทุกโฮสต์ (30 เครื่อง) รอบเดียวเวลา 04:40
const B = '198.51.100.7'; const bT0 = hms(4, 40, 0)
HOSTS.forEach((h, i) => L(bT0 + i * 3, h === '10.0.1.20' ? 'ALLOW' : 'DENY', B, h, 22))
rows.sort((a, b) => a[0] - b[0])
const log = '# time ACTION src dst dport (firewall edge fw01, 2026-12-06)\n' + rows.map((r) => `2026-12-06 ${clock(r[0])} ${r[1]} ${r[2]} ${r[3]} ${r[4]}`).join('\n') + '\n'
const by = (ip) => rows.filter((r) => r[2] === ip)
const aPorts = new Set(by(A).map((r) => r[4])).size
const bHosts = new Set(by(B).map((r) => r[3])).size
const aAllowPorts = [...new Set(by(A).filter((r) => r[1] === 'ALLOW').map((r) => r[4]))].sort((x, y) => x - y)
const authCount = by(AUTH).length
console.log({ lines: rows.length, aPorts, bHosts, aAllowPorts, authCount })
build({
  id: 'C1-L01', module: 'C1', title: `ใครสแกนเรา? (วิเคราะห์ firewall log ${rows.length} บรรทัด)`, host: 'soc-analyst', dirs: ['/home/somchai/evidence'],
  story: 'ทีมเครือข่ายส่งออก firewall log ของ edge fw01 ทั้งวัน (/home/somchai/evidence/firewall.log) มาให้ ผสมทราฟฟิกปกติ เสียงรบกวนจากอินเทอร์เน็ต สแกนเนอร์ช่องโหว่ภายในที่ได้รับอนุญาต (รายชื่ออยู่ใน authorized-scanners.txt) และ uptime monitor ที่ยิงทุกนาที งานของคุณ: แยกการสแกน/ลาดตระเวน (reconnaissance) ของจริงออกจากของปกติ ระบุว่ามีผู้สแกนกี่ราย ใช้รูปแบบใด (vertical หรือ horizontal) พบอะไรเปิดอยู่ แล้วทำ blocklist โดยห้ามบล็อกสแกนเนอร์ที่ได้รับอนุญาต คอลัมน์ log: วันที่ เวลา ACTION src dst dport',
  files: [{ path: '/home/somchai/evidence/firewall.log', mode: '640', content: log }, { path: '/home/somchai/authorized-scanners.txt', content: '# สแกนเนอร์ที่ได้รับอนุญาต (change #4471, ทุกคืน 01:00)\n10.0.9.5  vuln-scanner (internal)\n198.18.0.50  uptime-monitor (ตรวจ 443 ทุกนาที)\n' }, { path: '/home/somchai/notes-README.txt', content: 'Vertical scan = โฮสต์เดียวหลายพอร์ต | Horizontal sweep = พอร์ตเดียวหลายโฮสต์ (C1-02, C1-04)\nawk -F" " ใช้ $3 action, $4 src, $5 dst, $6 dport\n' }],
  goals: [
    T('g1', 'นับจำนวนคำขอต่อ src ด้วย awk: awk \'{c[$4]++} END{for(k in c) print c[k], k}\' evidence/firewall.log | sort -n', { type: 'ran', re: 'awk.*c\\[\\$4\\]' }, ['awk \'{c[$4]++} END{for(k in c) print c[k], k}\' evidence/firewall.log | sort -n', 'ฟิลด์ที่ 4 คือ src', 'ดูตัวบนสุดที่ไม่ใช่ uptime monitor']),
    Q('q1', `ผู้สแกนแบบ vertical (หลายพอร์ตบนโฮสต์เดียว) คือ IP ใด`, A, ['นับ distinct dport ต่อ src', "awk '$4==\"" + A.slice(0, 3) + "...' ลองกรองทีละ IP", 'IP ที่มีหลายร้อยพอร์ตไปที่ 10.0.1.20']),
    Q('q2', `IP นั้นลองกี่พอร์ตที่แตกต่างกันบน 10.0.1.20 (นับ distinct dport)`, aPorts, ['grep ' + A + ' evidence/firewall.log | awk \'{print $6}\' | sort -u | wc -l', 'sort -u เอาเฉพาะค่าไม่ซ้ำ', 'ตัวเลขประมาณ 1,000']),
    Q('q3', 'ผู้สแกนแบบ horizontal (พอร์ตเดียวหลายโฮสต์) คือ IP ใด', B, ['กรองดู dport = 22', "awk '$6==22 {c[$4]++} END{for(k in c) print c[k],k}'", 'อันที่ไปถึงหลายสิบโฮสต์']),
    Q('q4', `IP ใน q3 ยิงไปกี่โฮสต์ที่ต่างกัน`, bHosts, ['grep ' + B + ' evidence/firewall.log | awk \'{print $5}\' | sort -u | wc -l', 'นับ dst ที่ไม่ซ้ำ', 'เท่ากับจำนวนเครื่องในซับเน็ต 10.0.1.x ที่ใช้งาน']),
    Q('q5', 'ผู้สแกนแบบ vertical พบพอร์ตที่ "เปิดและถูกอนุญาต" บน 10.0.1.20 นอกจาก 22 และหลังสแกนจบกลับมาเชื่อมต่อซ้ำ 3 ครั้ง พอร์ตนั้นคือเท่าไร', 8443, ['grep ' + A + ' evidence/firewall.log | grep ALLOW', 'ดูพอร์ตที่ไม่ใช่ 22', 'พอร์ตสูงกว่า 8000']),
    Q('q6', 'สแกนเนอร์ภายในที่ได้รับอนุญาตคือ IP ใด (ดู authorized-scanners.txt แล้วตอบตัวที่เป็น vuln-scanner)', AUTH, ['cat authorized-scanners.txt', 'IP ที่ขึ้นต้น 10.0.9', 'อย่าใส่ใน blocklist']),
    Q('q7', `สแกนเนอร์นั้นสร้างบรรทัดใน log กี่บรรทัด`, authCount, ['grep ' + AUTH + ' evidence/firewall.log | wc -l', 'นับทุกบรรทัดที่มี src นี้', '30 โฮสต์ x 40 พอร์ต']),
    T('t1', 'ทำ blocklist: เขียน /home/somchai/blocklist.txt ให้มี IP ผู้สแกนของจริง 2 ราย (ทีละบรรทัด)', { type: 'fileHas', path: '/home/somchai/blocklist.txt', all: [A.replace(/\./g, '\\.'), B.replace(/\./g, '\\.')] }, ['echo "' + A + '" >> blocklist.txt', 'ทีละบรรทัด', 'ต้องมีทั้ง vertical และ horizontal']),
    T('t2', 'ตัวหลอกต้องไม่ถูกบล็อก: blocklist.txt ต้องไม่มีสแกนเนอร์ที่ได้รับอนุญาตหรือ uptime monitor', { type: 'noText', path: '/home/somchai/blocklist.txt', text: AUTH }, ['ถ้าเผลอใส่ให้เขียนไฟล์ใหม่ด้วย >', 'ตรวจ authorized-scanners.txt', 'ตรวจ 198.18.0.50 ด้วย']),
    T('t3', 'รายงาน: เขียน /home/somchai/findings.txt ให้กล่าวถึง vertical, horizontal, 8443', { type: 'fileHas', path: '/home/somchai/findings.txt', all: ['vertical', 'horizontal', '8443'] }, ['echo "vertical scan ..." >> findings.txt', 'ทีละบรรทัด', 'ระบุพอร์ต 8443 ที่เปิดสู่อินเทอร์เน็ตด้วย']),
  ],
  debrief: `สรุป: ผู้สแกนจริง 2 ราย: (1) ${A} vertical scan 10.0.1.20 พอร์ต 1-1024 (${aPorts} พอร์ต) ใช้เวลาช้าๆ ราว 35 นาที แล้วกลับมาเชื่อม 8443 สามครั้ง (พอร์ต admin ที่เปิดสู่อินเทอร์เน็ต = ต้องตรวจทันที) (2) ${B} horizontal sweep พอร์ต 22 ครอบคลุม ${bHosts} โฮสต์ รอบเดียว หาเครื่องที่เปิด SSH (พบ 10.0.1.20). ตัวหลอก: ${AUTH} vuln-scanner ภายในที่มี change ticket (${authCount} บรรทัด จำนวนใกล้เคียงสแกนจริงแต่ได้รับอนุญาต), 198.18.0.50 uptime monitor ทุกนาที, เสียงรบกวนอินเทอร์เน็ตทั่วไป (telnet/smb/rdp). บทเรียน: แยกจาก 'รูปแบบ' (vertical/horizontal), 'ความเป็นไปได้ที่ได้รับอนุญาต' (ตรวจกับ change ticket/รายการสแกนเนอร์), และ 'ผลที่ตามมา' (การเชื่อมต่อซ้ำไปพอร์ตที่เปิด). ข้อควรทำจริง: ปิด/จำกัด 8443 ไว้หลัง VPN, ตรวจ log ของ 10.0.1.20 หลัง 02:45, บล็อกที่ edge และเฝ้าดู IP ที่เกี่ยวข้อง (C1-02, C1-04, B3).`,
})
