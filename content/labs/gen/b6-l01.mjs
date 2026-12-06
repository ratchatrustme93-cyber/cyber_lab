// สร้าง lab B6-L01 "จูนกฎตรวจจับ brute force" — auth log ~ (ts|ip|user|result) มีผู้โจมตี 2 แบบ (เร็ว/ช้า) + ตัวหลอก 3 แบบ
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
const OUT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../B6-L01.json')
let seed = 20261213
const rnd = () => { seed |= 0; seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296 }
const ri = (a, b) => a + Math.floor(rnd() * (b - a + 1))
const pick = (a) => a[Math.floor(rnd() * a.length)]
const pad = (n) => String(n).padStart(2, '0')
const ts = (t) => `${pad(Math.floor(t / 3600))}:${pad(Math.floor(t / 60) % 60)}:${pad(t % 60)}`
const rows = []; const R = (t, ip, u, r) => rows.push({ t: Math.min(86399, t), line: `${ts(Math.min(86399, t))}|${ip}|${u}|${r}` })
const names = ['anan', 'orn', 'tee', 'malee', 'prasert', 'niran', 'kanya', 'somsak', 'wipa', 'chai', 'pim', 'noi', 'ploy', 'mint', 'bank', 'fah', 'nok', 'dev', 'ton', 'ice']
// ผู้ใช้ปกติ: ส่วนใหญ่สำเร็จ บางครั้งพิมพ์ผิด 1-2 ครั้ง
names.forEach((u, i) => { const ip = `10.0.0.${20 + i}`; for (let k = 0; k < ri(3, 8); k++) { const t = ri(7 * 3600, 19 * 3600); if (rnd() < 0.25) for (let j = 0; j < ri(1, 3); j++) R(t - 10 * (j + 1), ip, u, 'FAIL'); R(t, ip, u, 'OK') } })
// ผู้โจมตี A (เร็ว): 198.51.100.50 03:00-03:08 รัวรหัสผ่าน admin 120 ครั้ง แล้วสำเร็จ
const A = '198.51.100.50'; for (let i = 0; i < 120; i++) R(3 * 3600 + Math.floor(i * 4), A, pick(['admin', 'root', 'admin', 'deploy']), 'FAIL'); R(3 * 3600 + 8 * 60 + 5, A, 'admin', 'OK')
// ผู้โจมตี B (ช้า): 203.0.113.60 พยายาม 1 ครั้งทุก ~4 นาที 08 ชั่วโมง (ไม่เกิน ~15 ครั้ง/ชั่วโมง) แล้วสำเร็จเป็น deploy
const B = '203.0.113.60'; let tb = 0 * 3600 + 20 * 60, nb = 0; for (; tb < 8 * 3600; tb += 240 + ri(-30, 30)) { R(tb, B, 'deploy', 'FAIL'); nb++ }; R(tb + 20, B, 'deploy', 'OK')
// ตัวหลอก 1: service ที่ตั้งรหัสผิด ล้มเหลวทุก 30 วินาทีทั้งวัน ไม่เคยสำเร็จ
for (let t = 5; t < 86400; t += 30) R(t, '10.0.0.60', 'svc-etl', 'FAIL')
// ตัวหลอก 2: NAT ออฟฟิศสาขา 192.0.2.10 ผู้ใช้ 40 คน ล็อกอินเช้า คนละ 2-3 ครั้ง ล้มเหลวก่อนสำเร็จ
for (let i = 0; i < 40; i++) { const u = `br${pad(i + 1)}`; const t = 9 * 3600 + ri(0, 1800); for (let j = 0; j < ri(2, 3); j++) R(t - 8 * (j + 1), '192.0.2.10', u, 'FAIL'); R(t, '192.0.2.10', u, 'OK') }
// ตัวหลอก 3: สแกนเนอร์ช่องโหว่ภายใน 10.0.0.70 ลอง 50 username ละ 1 ครั้ง ไม่เคยสำเร็จ
for (let i = 0; i < 50; i++) R(2 * 3600 + i * 5, '10.0.0.70', `user${pad(i)}`, 'FAIL')
rows.sort((a, b) => a.t - b.t)
const log = rows.map((r) => r.line).join('\n') + '\n'
const Ls = log.split('\n').filter(Boolean); const f = (l) => l.split('|')
const fails = {}, oks = {}, hr = {}
Ls.forEach((l) => { const [t, ip, , r] = f(l); if (r === 'FAIL') { fails[ip] = (fails[ip] ?? 0) + 1; const k = ip + ' ' + t.slice(0, 2); hr[k] = (hr[k] ?? 0) + 1 } else oks[ip] = (oks[ip] ?? 0) + 1 })
const ge100 = Object.entries(fails).filter(([, n]) => n >= 100).map(([ip]) => ip).sort()
const peak = {}; Object.entries(hr).forEach(([k, n]) => { const ip = k.split(' ')[0]; peak[ip] = Math.max(peak[ip] ?? 0, n) })
const maxHrA = peak[A], maxHrB = peak[B]
const ge20Both = Object.keys(fails).filter((ip) => fails[ip] >= 20 && oks[ip]).sort()
const firstOkB = Ls.find((l) => f(l)[1] === B && f(l)[3] === 'OK')
const okAfterA = f(Ls.find((l) => f(l)[1] === A && f(l)[3] === 'OK'))[0]
const tot = Ls.length
console.log({ tot, fails: Object.fromEntries(Object.entries(fails).filter(([, n]) => n >= 20)), ge100, ge20Both, maxHrA, maxHrB, nb, okAfterA, firstOkB })
const lab = {
  id: 'B6-L01', module: 'B6', level: 'กลาง-ยาก', minutes: 50, learner: 'somchai',
  title: 'จูนกฎตรวจจับ brute force (กฎเดียวจับไม่ครบ ต้องแยกตัวหลอก)',
  story: 'SIEM ส่งการแจ้งเตือน "ล้มเหลวหลายครั้ง" ท่วมจน analyst เมิน คุณ (somchai) ได้ auth log ทั้งวัน (/home/somchai/auth.log ~' + tot + ' บรรทัด รูปแบบ เวลา|IP|ผู้ใช้|ผล FAIL/OK) ต้องออกแบบกฎ: (1) ผู้โจมตีเร็วที่ยิงรัว (2) ผู้โจมตีช้าที่ซอยให้ต่ำกว่าเกณฑ์รายชั่วโมง (3) ตัวหลอกที่ทำให้กฎ noisy: service ตั้งรหัสผิด, NAT สาขา (ผู้ใช้จริงหลายคนแชร์ IP), สแกนเนอร์ภายใน — ตอบจากข้อมูล แล้วสรุปรายชื่อ IP ที่ควร alert และที่ควรจูนทิ้ง ข้อมูลสังเคราะห์',
  host: 'siem-lab', login: false, uptime: '4 days', nextPid: 2000,
  groups: { somchai: 1000 }, users: { somchai: { uid: 1000, primary: 'somchai', groups: [], home: '/home/somchai' } },
  passwords: { somchai: 'Admin#2026', root: 'not-given' }, start: { user: 'somchai', cwd: '/home/somchai' },
  files: [{ path: '/home/somchai', type: 'd', owner: 'somchai', mode: '750' }, { path: '/home/somchai/auth.log', owner: 'somchai', mode: '644', content: log },
    { path: '/home/somchai/notes.txt', owner: 'somchai', mode: '644', content: '10.0.0.60 = ETL service (svc-etl) ที่ตั้งรหัสผิด รอทีมแก้\n10.0.0.70 = สแกนเนอร์ช่องโหว่ภายในที่ได้รับอนุญาต\n192.0.2.10 = NAT ออฟฟิศสาขา (ผู้ใช้หลายคน)\n' }],
  processes: [{ pid: 1, user: 'root', cmd: '/sbin/init', cpu: 0, mem: 0.3, ppid: 0, stat: 'Ss', start: 'Dec01', time: '0:10', vsz: 168000, rss: 11800 }],
  services: [], journal: [], crontabs: { somchai: '' }, last: ['somchai  pts/0        192.168.1.20     Sat Dec  5 06:40   still logged in'], who: ['somchai pts/0        2026-12-05 06:40 (192.168.1.20)'],
  goals: [
    { id: 'g1', text: 'ดูรูปแบบ log: head -n 5 auth.log', check: { type: 'ran', re: '^head\\s.*auth\\.log' }, hints: ['head -n 5 auth.log', 'คอลัมน์คั่นด้วย |', 'head -n 5 auth.log'] },
    { id: 'q1', text: 'คำถาม: log มีบรรทัด FAIL ทั้งหมดกี่บรรทัด', check: { type: 'answer', accept: [String(Ls.filter((l) => f(l)[3] === 'FAIL').length)] }, hints: ['grep -c FAIL auth.log', 'นับบรรทัด', 'grep -c FAIL auth.log'] },
    { id: 'q2', text: 'คำถาม: IP ใดบ้างที่ FAIL ตั้งแต่ 100 ครั้งขึ้นไป (ตอบจำนวน IP)', check: { type: 'answer', accept: [String(ge100.length)] }, hints: ["grep FAIL auth.log | awk -F'|' '{c[$2]++} END{for(k in c) print c[k],k}' | sort -rn | head", 'นับต่อ IP', 'ดูว่ากี่ IP ที่เลข >= 100'] },
    { id: 'q3', text: 'คำถาม: IP ใดมี FAIL มากที่สุด (ตัวเลขสูงสุด) — อย่าเพิ่งเรียกว่าผู้โจมตี', check: { type: 'answer', accept: ['10.0.0.60'] }, hints: ['ใช้ผลจาก q2', 'ดู notes.txt ว่า IP นี้คืออะไร', 'เป็น service ที่ตั้งรหัสผิด ไม่เคยสำเร็จ'] },
    { id: 'q4', text: 'คำถาม: IP ใดที่ FAIL เยอะแล้ว "สำเร็จ (OK)" ด้วยบัญชี admin เวลา 03:xx (ผู้โจมตีเร็ว)', check: { type: 'answer', accept: [A] }, hints: ['grep admin auth.log | grep OK', 'ดู IP ภายนอก ไม่ใช่ 10.x', 'ลองดูบรรทัดก่อนหน้า OK ด้วย'] },
    { id: 'q5', text: 'คำถาม: FAIL สูงสุดต่อชั่วโมงของผู้โจมตีเร็ว (A) คือกี่ครั้ง (ชั่วโมง = สองหลักแรกของเวลา; ใช้ awk นับตามคู่ IP+ชั่วโมง)', check: { type: 'answer', accept: [String(maxHrA)] }, hints: ["grep FAIL auth.log | awk -F'|' '{h=substr($1,1,2); c[$2\" \"h]++} END{for(k in c) print c[k],k}' | sort -rn | head -n 5", 'หา IP ผู้โจมตีเร็วในผล', 'ตัวเลขหน้าชื่อ IP'] },
    { id: 'q6', text: 'คำถาม: IP ใดเป็นผู้โจมตีช้า (FAIL ซอยต่ำ ไม่เกิน ~' + maxHrB + ' ครั้ง/ชั่วโมง แต่รวมกว่า 100 ครั้ง และสุดท้ายสำเร็จด้วย deploy)', check: { type: 'answer', accept: [B] }, hints: ['grep deploy auth.log | grep OK', 'ดู IP ภายนอกที่ OK ด้วยบัญชี deploy', 'ตรวจจำนวน FAIL ของ IP นั้นทั้งวัน'] },
    { id: 'q7', text: 'คำถาม: กฎ "FAIL >= 50 ต่อชั่วโมงต่อ IP" จะจับผู้โจมตีช้า (B) ได้หรือไม่ (ตอบ ได้ หรือ ไม่ได้)', check: { type: 'answer', accept: ['ไม่ได้'] }, hints: [`B มีสูงสุด ${maxHrB} ครั้ง/ชั่วโมง`, 'เทียบกับ 50', 'ต้องใช้หน้าต่างยาวขึ้น (เช่น 8 ชั่วโมง) หรือ "FAIL แล้ว OK" แทน'] },
    { id: 'q8', text: 'คำถาม: 192.0.2.10 (NAT สาขา) มี FAIL กี่ครั้งและ OK กี่ผู้ใช้ — ตอบจำนวนผู้ใช้ที่ OK จาก IP นี้', check: { type: 'answer', accept: ['40'] }, hints: ['grep 192.0.2.10 auth.log | grep OK | wc -l', 'ผู้ใช้ต่างกัน 40 คน แต่ละคน FAIL 2-3 ครั้งก่อน OK', 'กฎ per-IP จะเห็น FAIL รวม 96 ครั้ง (ใกล้เกณฑ์ 100) — เป็น false positive'] },
    { id: 'q9', text: 'คำถาม: 10.0.0.70 ลอง 50 username ล้มเหลวไม่สำเร็จ ควรจูนทิ้ง/อนุญาตหรือไม่ (ตอบ ใช่ หรือ ไม่ใช่) ตาม notes.txt', check: { type: 'answer', accept: ['ใช่'] }, hints: ['อ่าน notes.txt', 'เป็นสแกนเนอร์ที่ได้รับอนุญาต', 'ควรเข้ารายการยกเว้น (allowlist) แต่ต้องมีเจ้าของและวันทบทวน (B6-04)'] },
    { id: 't1', text: 'สรุป 1/2: เขียน /home/somchai/alert-ips.txt ระบุ IP ที่ควร alert (ผู้โจมตีทั้งสอง)', check: { type: 'fileHas', path: '/home/somchai/alert-ips.txt', all: ['198\\.51\\.100\\.50', '203\\.0\\.113\\.60'] }, hints: ['echo ... > alert-ips.txt', 'ใส่ IP ทั้งสอง', 'echo "198.51.100.50" > alert-ips.txt'] },
    { id: 't2', text: 'สรุป 2/2: เขียน /home/somchai/tune-out.txt ระบุ IP ที่ควรจูนทิ้ง (10.0.0.60, 192.0.2.10, 10.0.0.70) พร้อมเหตุผลสั้นๆ', check: { type: 'fileHas', path: '/home/somchai/tune-out.txt', all: ['10\\.0\\.0\\.60', '192\\.0\\.2\\.10', '10\\.0\\.0\\.70'] }, hints: ['เหตุผล: service ผิดรหัส / NAT ผู้ใช้หลายคน / สแกนเนอร์ที่อนุญาต', 'echo ... >> tune-out.txt', 'echo "10.0.0.60 service misconfig" >> tune-out.txt'] },
  ],
  debrief: `สรุป: กฎ "FAIL เยอะต่อ IP" เพียงอย่างเดียวจะแจ้ง ${ge100.length} IP ได้แก่ ${ge100.join(', ')} แต่ตัวร้ายจริงมีสองตัว: ${A} (ยิงรัว 120 ครั้งใน 8 นาที สำเร็จ admin ${okAfterA}) และ ${B} (ซอยช้า ~${nb} ครั้งทั้งวัน สูงสุด ${maxHrB}/ชม. จึงหลุดกฎรายชั่วโมง แต่สำเร็จ deploy ${f(firstOkB)[0]}). ตัวหลอก: 10.0.0.60 FAIL มากสุดแต่เป็น service ผิดรหัสที่ไม่เคยสำเร็จ; 192.0.2.10 เป็น NAT สาขา 40 ผู้ใช้จริง; 10.0.0.70 สแกนเนอร์ที่อนุญาต. แนวกฎที่ใช้ได้: (1) ลำดับ "FAIL >= N แล้วมี OK จาก IP/บัญชีเดียวกัน" (correlation B6-05) จับได้ทั้งเร็วและช้า และตัด 10.0.0.60/10.0.0.70 ออกเพราะไม่เคย OK (2) ใช้หน้าต่างยาวหลายขนาด (10 นาที และ 8 ชั่วโมง) สำหรับ low-and-slow (3) ใช้ "จำนวนผู้ใช้ไม่ซ้ำต่อ IP" และ allowlist ของ NAT เพื่อลด false positive (4) ยกเว้นต้องมีเจ้าของ/วันหมดอายุ (B6-04) ทดสอบกฎกับข้อมูลย้อนหลังก่อนใช้จริง (B6-07)`,
}
fs.writeFileSync(OUT, JSON.stringify(lab)); console.log('wrote', fs.statSync(OUT).size)
