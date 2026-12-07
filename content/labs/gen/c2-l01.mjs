// C2-L01 "pentest ถูกกฎหมาย vs ผู้โจมตีจริง" — API access log: IDOR enumeration/traversal/SSRF จากทีม pentest ใน RoE และจาก IP ภายนอกนอกเวลา
import { rng, hms, clock, build, Q, T } from './lib.mjs'
const { rnd, ri, pick } = rng(20261208)
const rows = [] // t, ip, user, method, path, status, bytes
const R = (t, ip, user, m, p, s, b) => rows.push([Math.min(86399, t), ip, user, m, p, s, b])
const USERS = ['alice', 'bob', 'carol', 'dave', 'erin', 'frank', 'grace', 'heidi']
const ipOf = Object.fromEntries(USERS.map((u, i) => [u, `203.0.113.${20 + i}`]))
// ปกติ
for (const u of USERS) for (let i = 0; i < ri(60, 90); i++) {
  const t = ri(hms(7, 30, 0), hms(19, 0, 0)); const r = rnd()
  if (r < 0.35) R(t, ipOf[u], u, 'GET', '/v1/products?id=' + ri(1, 40), 200, ri(400, 2400))
  else if (r < 0.6) R(t, ipOf[u], u, 'GET', '/v1/invoice/' + (100 + USERS.indexOf(u) * 10 + ri(0, 4)), 200, ri(600, 1800)) // ใบแจ้งหนี้ของตัวเองเท่านั้น
  else if (r < 0.8) R(t, ipOf[u], u, 'GET', '/v1/search?q=' + pick(['chair', 'desk', 'lamp', 'pen', 'bag']), 200, ri(800, 3000))
  else if (r < 0.92) R(t, ipOf[u], u, 'POST', '/v1/cart', 200, ri(100, 400))
  else R(t, ipOf[u], u, 'POST', '/v1/login', pick([200, 200, 401]), 120)
}
// ทีม pentest ที่ได้รับอนุญาต 192.0.2.10 ภายใน RoE (วันนี้ 09:00-17:00) ใช้บัญชี pentest1
const PT = '192.0.2.10'
for (let i = 0; i < 40; i++) R(hms(9, 30, 0) + i * 31, PT, 'pentest1', 'GET', '/v1/invoice/' + (100 + i), i < 4 ? 200 : 403 > 0 ? (i % 3 === 0 ? 200 : 404) : 200, 700)
for (const p of ['/v1/file?name=../../etc/passwd', '/v1/file?name=..%2f..%2fetc%2fshadow', '/v1/fetch?url=http://169.254.169.254/latest/meta-data/', '/v1/product?id=2%27']) R(hms(11, 5, 0) + ri(0, 600), PT, 'pentest1', 'GET', p, p.includes('fetch') ? 200 : 400, 300)
// ผู้โจมตีจริง 198.51.100.88: อาศัยช่องโหว่เดียวกัน แต่ 02:30-03:10 (นอกเวลา RoE, IP นอกรายการ)
const ATK = '198.51.100.88'
for (let i = 0; i < 60; i++) R(hms(2, 30, 0) + i * 9, ATK, 'bob', 'GET', '/v1/invoice/' + (100 + i), 200, ri(600, 1800)) // ใช้ session ของ bob อ่านใบแจ้งหนี้ของคนอื่น 60 ใบ
R(hms(2, 41, 10), ATK, 'bob', 'GET', '/v1/fetch?url=http://169.254.169.254/latest/meta-data/iam/security-credentials/', 200, 1900)
R(hms(2, 41, 40), ATK, 'bob', 'GET', '/v1/fetch?url=http://169.254.169.254/latest/meta-data/iam/security-credentials/web-role', 200, 2200)
R(hms(2, 52, 0), ATK, 'bob', 'GET', '/v1/file?name=../../srv/app/config/db.env', 200, 180)
// ตัวหลอก: bob ปกติจาก IP ของตัวเองในตอนเช้า ดูใบแจ้งหนี้ 5 ใบ (ของตัวเอง)
rows.sort((a, b) => a[0] - b[0])
const log = '# time ip user method path status bytes (api-gw, 2026-12-06)\n' + rows.map((r) => `2026-12-06 ${clock(r[0])} ${r[1]} ${r[2]} ${r[3]} ${r[4]} ${r[5]} ${r[6]}`).join('\n') + '\n'
const invBy = (ip) => new Set(rows.filter((r) => r[1] === ip && r[4].startsWith('/v1/invoice/')).map((r) => r[4])).size
const atkInv = invBy(ATK), ptInv = invBy(PT)
const metaHits = rows.filter((r) => r[4].includes('169.254.169.254')).length
const atkMeta = rows.filter((r) => r[1] === ATK && r[4].includes('169.254')).length
const outsideRoE = rows.filter((r) => r[1] === PT && (r[0] < hms(9, 0, 0) || r[0] > hms(17, 0, 0))).length
console.log({ lines: rows.length, atkInv, ptInv, metaHits, atkMeta, outsideRoE })
build({
  id: 'C2-L01', module: 'C2', title: `pentest ถูกกฎหมาย vs ผู้โจมตีจริง (API log ${rows.length} บรรทัด)`, dirs: ['/home/somchai/evidence'],
  story: 'ลูกค้าจ้างทีม pentest ทดสอบ API ร้านค้าวันนี้ (ขอบเขตอยู่ใน roe.txt) ตอนเช้าทีม SOC เห็น log แปลกๆ หลายรายการ ทั้งการไล่ดูใบแจ้งหนี้ การเข้าไฟล์นอกโฟลเดอร์ และการเรียก URL ภายในผ่านฟีเจอร์ fetch หน้าที่ของคุณคือแยกว่ารายการไหนมาจาก pentest ที่ได้รับอนุญาต (IP + เวลา + บัญชีตรง RoE) และรายการไหนคือผู้โจมตีจริงที่ใช้ช่องโหว่ชุดเดียวกัน แล้วสรุปสิ่งที่ต้องแก้และบัญชีที่ถูกใช้ คอลัมน์ log: วันที่ เวลา ip user method path status bytes',
  files: [{ path: '/home/somchai/evidence/api-gw.log', mode: '640', content: log }, { path: '/home/somchai/roe.txt', content: 'Rules of Engagement ลูกค้า: ร้านค้าออนไลน์ API\nIP ทีมทดสอบ: 192.0.2.10\nช่วงเวลา: 2026-12-06 09:00-17:00 เท่านั้น\nบัญชีทดสอบ: pentest1\nห้าม DoS ห้ามแตะข้อมูลจริงของผู้ใช้\n' }, { path: '/home/somchai/notes-README.txt', content: 'IDOR = เปลี่ยนเลข id ในพาธเพื่ออ่านของคนอื่น | SSRF = ให้เซิร์ฟเวอร์เรียก URL ภายใน (169.254.169.254 = metadata) | traversal = ../ ออกนอกโฟลเดอร์\n' }],
  goals: [
    T('g1', 'หา IP ที่เรียก /v1/invoice/ มากที่สุด: grep invoice evidence/api-gw.log | awk \'{print $3}\' | sort | uniq -c | sort -n', { type: 'ran', re: 'grep.*invoice' }, ['grep invoice evidence/api-gw.log | awk \'{print $3}\' | sort | uniq -c | sort -n', 'ฟิลด์ 3 คือ ip', 'ดูสองตัวบนสุด']),
    Q('q1', 'IP ภายนอกที่ไม่อยู่ใน roe.txt และไล่อ่านใบแจ้งหนี้จำนวนมากคือ IP ใด', ATK, ['เทียบกับ roe.txt', 'IP ที่ไม่ใช่ 192.0.2.10 และ ไม่ใช่ลูกค้าปกติ', 'ใช้ session ของ user bob']),
    Q('q2', 'IP นั้นอ่านใบแจ้งหนี้ที่ต่างกันกี่ใบ (distinct path /v1/invoice/)', atkInv, ['grep ' + ATK + ' evidence/api-gw.log | grep invoice | awk \'{print $6}\' | sort -u | wc -l', 'นับพาธไม่ซ้ำ', 'ประมาณ 60']),
    Q('q3', 'ผู้โจมตีจริงใช้บัญชีผู้ใช้ (user) ใด (ฟิลด์ที่ 4)', 'bob', ['grep ' + ATK + ' evidence/api-gw.log | awk \'{print $4}\' | sort -u', 'ฟิลด์ 4', 'ไม่ใช่ pentest1']),
    Q('q4', 'มีกี่บรรทัดที่เรียก 169.254.169.254 ทั้งหมด (รวมทั้ง pentest และผู้โจมตี)', metaHits, ['grep 169.254.169.254 evidence/api-gw.log | wc -l', 'นับทุกบรรทัด', 'รวมสองฝ่าย']),
    Q('q5', 'ในบรรทัดที่เรียก 169.254.169.254 มีกี่บรรทัดที่มาจากผู้โจมตีจริง', atkMeta, ['grep 169.254.169.254 evidence/api-gw.log | grep ' + ATK + ' | wc -l', 'กรองด้วย IP', 'ผู้โจมตีขอ credential ของ IAM role']),
    Q('q6', 'ทีม pentest ที่ได้รับอนุญาต (192.0.2.10) มีคำขอนอกช่วงเวลา RoE (ก่อน 09:00 หรือหลัง 17:00) กี่บรรทัด', outsideRoE, ['grep 192.0.2.10 evidence/api-gw.log | awk \'{print $2}\' | sort | head -1', 'ดูเวลาแรกและสุดท้าย', 'ถ้าเป็น 0 แปลว่าทำตาม RoE']),
    Q('q7', 'ผู้โจมตีจริงอ่านไฟล์ config ใดผ่านช่องโหว่ path traversal (ตอบ path ที่อยู่หลัง name=.. โดยใส่เป็น /srv/app/config/…)', '/srv/app/config/db.env', ['grep ' + ATK + ' evidence/api-gw.log | grep file', 'ดูพารามิเตอร์ name', 'ไฟล์ชื่อ db.env']),
    T('t1', 'รายงาน: เขียน /home/somchai/findings.txt ให้กล่าวถึง IDOR, SSRF, traversal, bob, ' + ATK, { type: 'fileHas', path: '/home/somchai/findings.txt', all: ['IDOR', 'SSRF', 'traversal', 'bob', ATK.replace(/\./g, '\\.')] }, ['echo "IDOR ที่ /v1/invoice" >> findings.txt', 'ทีละบรรทัด', 'ระบุบัญชี bob ที่ถูกใช้และ IP']),
    T('t2', 'ข้อเสนอแก้: เขียน /home/somchai/remediation.txt ให้กล่าวถึง IMDSv2, allowlist, authorization, rotate', { type: 'fileHas', path: '/home/somchai/remediation.txt', all: ['IMDSv2', 'allowlist', 'authorization', 'rotate'] }, ['IMDSv2 กัน SSRF ไปขโมย credential', 'authorization check ที่ invoice ทุก request', 'rotate session ของ bob และ credential IAM role']),
  ],
  debrief: `สรุป: ทีม pentest 192.0.2.10 ทำตาม RoE (เวลา 09:00-17:00, บัญชี pentest1): ลอง IDOR ${ptInv} ใบ, traversal, SSRF ไป metadata, SQLi เล็กน้อย ซึ่งเป็นสิ่งที่ถูกต้องและเป็นหลักฐานให้ลูกค้าแก้. ผู้โจมตีจริง ${ATK} มาตอน 02:30-03:10 นอกเวลา RoE ใช้ session ของ bob ไล่อ่านใบแจ้งหนี้ ${atkInv} ใบ (IDOR) แล้วใช้ /v1/fetch ขอ credential ของ IAM role ผ่าน 169.254.169.254 (SSRF, ${atkMeta} คำขอ) และอ่าน /srv/app/config/db.env ผ่าน path traversal. ช่องโหว่ทั้งสามเป็นตัวเดียวกับที่ pentest รายงานไว้ แต่ยังไม่ได้แก้ → ผู้โจมตีจริงใช้ประโยชน์ก่อน. ต้องทำทันที: rotate IAM role credential และรหัส DB, ปิด session ของ bob + เปลี่ยนรหัส, แก้ authorization ที่ invoice, บังคับ IMDSv2, ใช้ allowlist ปลายทางของ fetch, ตรวจสอบ path ไฟล์. บทเรียน: pentest ที่ถูกต้องและผู้โจมตีจริงใช้เทคนิคเดียวกัน แยกกันที่ IP/เวลา/บัญชี/ขอบเขต (C9-01, C2-04, C2-06, C2-07) และการรายงานช่องโหว่ต้องมีกำหนดเวลาแก้ (C9-06).`,
})
