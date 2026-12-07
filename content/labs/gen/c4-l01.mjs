// C4-L01 "สคริปต์ของใครยิง login?" — auth API log ~5,000 บรรทัด: credential stuffing ด้วยสคริปต์ python (เห็นจากฝั่งป้องกัน) + ตัวหลอก
import { rng, hms, clock, build, Q, T } from './lib.mjs'
const { rnd, ri, pick } = rng(20261209)
const rows = [] // t(ms), ip, ua, user, status
const R = (t, ip, ua, user, st) => rows.push([t, ip, ua, user, st])
const UAS = ['Mozilla/5.0-Chrome', 'Mozilla/5.0-Firefox', 'Mozilla/5.0-Safari', 'Mozilla/5.0-Edge', 'okhttp/4.12']
const USERS = Array.from({ length: 180 }, (_, i) => 'user' + String(i + 1).padStart(3, '0'))
for (let i = 0; i < 2600; i++) { const u = pick(USERS); R(ri(hms(6, 0, 0), hms(23, 0, 0)) * 1000 + ri(0, 999), `${pick(['203.0.113', '198.51.100', '192.0.2'])}.${ri(30, 220)}`, pick(UAS), u, rnd() < 0.9 ? 200 : 401) }
// ตัวหลอก: บอท health-check ภายในยิง /login ถูกต้องทุก 30 วินาที
for (let t = 0; t < 86400; t += 30) R(t * 1000 + ri(0, 500), '10.0.0.8', 'curl/8.5', 'healthcheck', 200)
// ตัวหลอก: ผู้ใช้ลืมรหัสผ่าน ผิด 6 ครั้งแล้วสำเร็จ (คนจริง)
for (let i = 0; i < 6; i++) R(hms(10, 20, 0) * 1000 + i * 11000, '203.0.113.99', 'Mozilla/5.0-Chrome', 'user042', 401); R(hms(10, 21, 20) * 1000, '203.0.113.99', 'Mozilla/5.0-Chrome', 'user042', 200)
// ผู้โจมตี: สคริปต์ python-requests รายการ credential รั่ว ยิงทุก ~200ms จาก 2 IP
const ATK = ['198.51.100.200', '198.51.100.201']; const t0 = hms(3, 12, 0) * 1000
const victims = Array.from({ length: 120 }, (_, i) => USERS[i * 1])
let hits = 0; const compromised = new Set()
victims.forEach((u, i) => { const ip = ATK[i % 2]; const ok = rnd() < 0.09; if (ok) compromised.add(u); R(t0 + i * 200 + ri(0, 15), ip, 'python-requests/2.31', u, ok ? 200 : 401); hits++ })
rows.sort((a, b) => a[0] - b[0])
const fmt = (ms) => `2026-12-06 ${clock(Math.floor(ms / 1000))}.${String(ms % 1000).padStart(3, '0')}`
const log = '# time ip user-agent user status (auth-api, 2026-12-06)\n' + rows.map((r) => `${fmt(r[0])} ${r[1]} ${r[2]} ${r[3]} ${r[4]}`).join('\n') + '\n'
const atkRows = rows.filter((r) => r[2].startsWith('python-requests'))
const atkOk = atkRows.filter((r) => r[4] === 200)
console.log({ lines: rows.length, atk: atkRows.length, atkOk: atkOk.length, ips: new Set(atkRows.map((r) => r[1])).size })
const first = atkRows[0][0], last = atkRows[atkRows.length - 1][0]
const rate = (atkRows.length / ((last - first) / 1000)).toFixed(1)
build({
  id: 'C4-L01', module: 'C4', title: `สคริปต์ของใครยิง login? (auth log ${rows.length} บรรทัด)`, dirs: ['/home/somchai/evidence'],
  story: 'คุณเรียน C4-02 ว่าสคริปต์ Python ยิง login ได้เร็วแค่ไหน คราวนี้ดูจากฝั่งป้องกัน: auth-api ส่ง log ทั้งวัน (/home/somchai/evidence/auth-api.log, ~' + rows.length + ' บรรทัด) ฝ่ายความปลอดภัยได้รับแจ้งว่าบัญชีลูกค้าหลายรายถูกใช้งานโดยไม่ทราบ หาว่าใครยิง ยิงจากกี่ IP เร็วแค่ไหน ได้บัญชีใดไปบ้าง และแยกออกจากของปกติ (health-check, ผู้ใช้ที่ลืมรหัสผ่าน) คอลัมน์ log: วันที่ เวลา(มิลลิวินาที) ip user-agent user status (200=สำเร็จ 401=ผิด)',
  files: [{ path: '/home/somchai/evidence/auth-api.log', mode: '640', content: log }, { path: '/home/somchai/notes-README.txt', content: 'ฟิลด์: $3 ip, $4 user-agent, $5 user, $6 status\nสคริปต์ยิงเป็นช่วงสม่ำเสมอ UA เป็นค่า default ของไลบรารี (python-requests/..)\n' }],
  goals: [
    T('g1', 'นับ user-agent: awk \'{c[$4]++} END{for(k in c) print c[k], k}\' evidence/auth-api.log | sort -n', { type: 'ran', re: 'awk.*c\\[\\$4\\]' }, ['awk \'{c[$4]++} END{for(k in c) print c[k], k}\' evidence/auth-api.log | sort -n', '$4 = user-agent', 'หา UA ที่ผิดปกติ ไม่ใช่ browser']),
    Q('q1', 'user-agent ที่เป็นสคริปต์โจมตี (ไม่ใช่ browser, ไม่ใช่ health-check) คืออะไร (ตอบทั้งเวอร์ชัน)', 'python-requests/2.31', ['ดูผลจาก g1', 'ขึ้นต้นด้วย python-', 'มีเลขเวอร์ชัน 2.31']),
    Q('q2', 'สคริปต์นั้นยิงกี่ครั้งทั้งหมด', atkRows.length, ['grep python-requests evidence/auth-api.log | wc -l', 'นับบรรทัด', '120 ครั้ง']),
    Q('q3', 'สคริปต์ยิงมาจากกี่ IP ที่ต่างกัน', new Set(atkRows.map((r) => r[1])).size, ['grep python-requests evidence/auth-api.log | awk \'{print $3}\' | sort -u | wc -l', 'sort -u', 'เป็นเลขน้อย']),
    Q('q4', 'สคริปต์ยิงสำเร็จ (status 200) กี่บัญชี (= บัญชีที่ถูกยึด)', atkOk.length, ['grep python-requests evidence/auth-api.log | grep " 200" | wc -l', 'กรอง status 200', 'น้อยกว่า 20 บัญชี']),
    Q('q5', 'ตัวหลอกที่มีสถานะ 200 ทุกนาที และไม่ใช่ผู้โจมตี มี user ชื่ออะไร', 'healthcheck', ['grep healthcheck evidence/auth-api.log | head -3', 'IP ภายใน 10.0.0.8', 'เป็นระบบเฝ้าระวัง']),
    Q('q6', 'บัญชีใดที่ผิด 6 ครั้งแล้วสำเร็จจาก browser จริง (ไม่ใช่การโจมตี)', 'user042', ['grep 203.0.113.99 evidence/auth-api.log', 'ทุกครั้งมี UA Chrome', 'ผู้ใช้จริงที่ลืมรหัส']),
    T('t1', 'เขียนรายชื่อบัญชีที่ถูกยึดลง /home/somchai/compromised.txt (ทีละบรรทัด ใช้ grep+awk แล้ว > compromised.txt)', { type: 'fileLines', path: '/home/somchai/compromised.txt', re: '^user\\d{3}$', min: atkOk.length }, ["grep python-requests evidence/auth-api.log | grep ' 200' | awk '{print $5}' > compromised.txt", 'ต้องเป็นชื่อบัญชีล้วนๆ', 'ตรวจด้วย wc -l compromised.txt']),
    T('t2', 'รายงาน: เขียน /home/somchai/findings.txt ให้กล่าวถึง credential stuffing, python-requests, rate limit, MFA', { type: 'fileHas', path: '/home/somchai/findings.txt', all: ['credential stuffing', 'python-requests', 'rate limit', 'MFA'] }, ['echo "credential stuffing ..." >> findings.txt', 'เสนอ rate limit + MFA', 'ระบุ UA ของสคริปต์']),
  ],
  debrief: `สรุป: ผู้โจมตีใช้สคริปต์ python-requests/2.31 จาก ${ATK.length} IP (${ATK.join(', ')}) ยิง ${atkRows.length} ครั้ง ความเร็วราว ${rate} ครั้ง/วินาที (เร็วเกินมนุษย์, สม่ำเสมอ ~200ms) ด้วยรายการ credential ที่รั่วจากที่อื่น (credential stuffing) ได้ ${atkOk.length} บัญชี. ตัวหลอก: healthcheck ภายใน 10.0.0.8 (200 ทุก 30 วินาที), user042 ที่ลืมรหัสผ่านผิด 6 ครั้งแล้วสำเร็จจาก Chrome (มนุษย์ ช่วงเวลาห่างกัน ~11 วินาที). จุดแยก: UA ค่า default ของไลบรารี, จังหวะสม่ำเสมอ, หลาย user ต่อ IP (ต่างจาก brute force บัญชีเดียว). การป้องกัน: rate limit ต่อ IP+ต่อบัญชี, MFA, ตรวจรหัสผ่านรั่ว (breached password list), CAPTCHA/challenge เมื่อพฤติกรรมเป็นบอท, แจ้งผู้ใช้ที่ถูกยึดให้เปลี่ยนรหัสและยกเลิก session (C4-02, C4-06, B6). ผู้เขียนสคริปต์ฝั่งโจมตีควรเข้าใจว่าสิ่งที่ตัวเองเขียนทิ้งรอยแบบนี้ให้ฝั่ง Blue ตรวจจับได้ง่าย.`,
})
