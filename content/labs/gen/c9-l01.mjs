// C9-L01 "จัดลำดับรายงาน pentest" — findings.csv 22 ข้อ: CVSS ไม่ใช่ลำดับแก้; ใช้บริบท (exposure/asset/KEV/compensating) ตาม rubric.txt
import { build, Q, T } from './lib.mjs'
// ID,Title,CVSS,Exposure,Asset,KEV,Comp
const F = [
  ['F-01', 'SQL injection ในหน้าค้นหา', 9.8, 'internet', 'high', 'no', 'no'],
  ['F-02', 'RCE ใน VPN appliance (CVE ที่ถูกโจมตีจริง)', 9.8, 'internet', 'high', 'yes', 'no'],
  ['F-03', 'IDOR ใบแจ้งหนี้ผู้ป่วย', 8.1, 'internet', 'high', 'no', 'no'],
  ['F-04', 'RCE ใน print server ภายใน', 9.8, 'internal', 'low', 'no', 'no'],
  ['F-05', 'SMB signing ปิดอยู่ (relay)', 5.9, 'internal', 'high', 'no', 'no'],
  ['F-06', 'รหัสผ่านเริ่มต้นบน CCTV', 8.8, 'internal', 'low', 'no', 'no'],
  ['F-07', 'Exchange ProxyShell ที่ถูกโจมตีจริง', 9.8, 'internet', 'high', 'yes', 'yes'],
  ['F-08', 'Reflected XSS หน้าเว็บประกาศ', 6.1, 'internet', 'low', 'no', 'no'],
  ['F-09', 'ไม่มี MFA บน OWA', 7.5, 'internet', 'high', 'no', 'no'],
  ['F-10', 'Kerberoastable service account รหัสอ่อน', 8.8, 'internal', 'high', 'no', 'no'],
  ['F-11', 'Apache Struts RCE (ถูกโจมตีจริง)', 9.8, 'internet', 'medium', 'yes', 'no'],
  ['F-12', 'TLS 1.0 เปิดอยู่', 5.3, 'internet', 'low', 'no', 'no'],
  ['F-13', 'ข้อมูลเวอร์ชันรั่วใน banner', 5.3, 'internet', 'low', 'no', 'no'],
  ['F-14', 'Local privilege escalation บนเซิร์ฟเวอร์ไฟล์', 7.8, 'internal', 'high', 'no', 'no'],
  ['F-15', 'Unquoted service path บน workstation', 7.8, 'internal', 'low', 'no', 'no'],
  ['F-16', 'API key ฝังใน repo สาธารณะ', 9.1, 'internet', 'high', 'no', 'no'],
  ['F-17', 'XXE ใน endpoint รายงาน (มี WAF กรอง)', 9.1, 'internet', 'medium', 'no', 'yes'],
  ['F-18', 'Directory listing เปิด', 5.3, 'internet', 'low', 'no', 'no'],
  ['F-19', 'สำรองข้อมูลไม่เคยทดสอบ restore', 6.5, 'internal', 'high', 'no', 'no'],
  ['F-20', 'Open redirect', 4.7, 'internet', 'low', 'no', 'no'],
  ['F-21', 'SSH รหัสผ่านเปิดสู่อินเทอร์เน็ต', 7.5, 'internet', 'high', 'no', 'no'],
  ['F-22', 'Outdated jQuery', 6.1, 'internal', 'low', 'no', 'no'],
]
const csv = 'ID,Title,CVSS,Exposure,Asset,KEV,Comp\n' + F.map((r) => r.join(',')).join('\n') + '\n'
const tierOf = (r) => { const [, , cv, ex, as, kev, comp] = r; let t = kev === 'yes' && ex === 'internet' ? 1 : cv >= 9 && ex === 'internet' ? 2 : cv >= 7 && as === 'high' ? 3 : 4; if (comp === 'yes' && t < 4) t++; return t }
const tiers = F.map((r) => [r[0], tierOf(r)])
const P = (n) => tiers.filter((x) => x[1] === n).map((x) => x[0])
const cvCrit = F.filter((r) => r[2] >= 9).length, kev = F.filter((r) => r[5] === 'yes').length
const rawP1 = F.filter((r) => r[5] === 'yes' && r[3] === 'internet')
const critLowPrio = F.filter((r) => r[2] >= 9 && tierOf(r) === 4).map((r) => r[0])
console.log({ cvCrit, kev, p1: P(1), p2: P(2), p3: P(3), p4count: P(4).length, rawP1: rawP1.map((r) => r[0]), critLowPrio })
const rubric = `เกณฑ์จัดลำดับ (ปรับจาก CVSS ตาม C9-04)
เริ่มจาก tier ตามกฎ (ข้อบนก่อน):
  P1 = KEV=yes และ Exposure=internet                          (แก้ภายใน 7 วัน)
  P2 = CVSS>=9 และ Exposure=internet (ไม่ใช่ P1)               (แก้ภายใน 14 วัน)
  P3 = CVSS>=7 และ Asset=high (ไม่ใช่ P1/P2)                   (แก้ภายใน 30 วัน)
  P4 = ที่เหลือ                                                 (แก้ตามรอบ 90 วัน)
มี compensating control (Comp=yes) → ลดลงหนึ่ง tier (P1→P2, P2→P3, P3→P4)
KEV = ถูกใช้โจมตีจริง (CISA KEV) | Asset = ความสำคัญของระบบ | Comp = มี WAF/กั้นเครือข่ายที่ลดผลจริง
`
const p1 = P(1), p2 = P(2)
build({
  id: 'C9-L01', module: 'C9', level: 'กลาง-ยาก', minutes: 45, host: 'consultant-pc', title: 'จัดลำดับการแก้ผล pentest (22 ข้อ) และเขียน executive summary', dirs: ['/home/somchai/report'],
  story: 'คุณเป็นผู้ทดสอบที่ปิดงาน pentest ให้ลูกค้า (โรงพยาบาลเอกชน) มี 22 ข้อค้นพบ (/home/somchai/report/findings.csv) คอลัมน์: ID,Title,CVSS,Exposure,Asset,KEV,Comp ลูกค้าถามว่า "แก้อะไรก่อน?" ถ้าเรียงตาม CVSS อย่างเดียวจะผิด เพราะ CVSS ไม่ใช่ความเสี่ยงต่อธุรกิจ (บท C9-04) ใช้เกณฑ์ใน rubric.txt จัดลำดับ แล้วเขียน executive summary และลำดับการแก้สำหรับผู้บริหาร (บท C9-05, C9-06) ตัวหลอก: ข้อที่ CVSS สูงแต่ไม่เร่งด่วน (อยู่ภายในและระบบสำคัญต่ำ) และข้อที่ CVSS ไม่สูงแต่ควรทำก่อน',
  files: [{ path: '/home/somchai/report/findings.csv', content: csv }, { path: '/home/somchai/report/rubric.txt', content: rubric }, { path: '/home/somchai/notes-README.txt', content: 'awk -F, ใช้ได้ เช่น awk -F, \'NR>1 && $3>=9 {print $1}\' report/findings.csv (NR>1 = ข้ามบรรทัดหัวตาราง; ฟิลด์: $1 ID, $3 CVSS, $4 Exposure, $5 Asset, $6 KEV, $7 Comp)\n' }],
  goals: [
    T('g1', 'หาข้อที่ CVSS >= 9: awk -F, \'$3>=9 {print $1, $3}\' report/findings.csv', { type: 'ran', re: 'awk.*\\$3>=9' }, ["awk -F, 'NR>1 && $3>=9 {print $1, $3}' report/findings.csv", '$3 คือ CVSS', 'ข้ามบรรทัดหัวตารางโดยอัตโนมัติ (ค่าไม่ใช่ตัวเลข)']),
    Q('q1', 'มีข้อค้นพบที่ CVSS >= 9.0 ทั้งหมดกี่ข้อ', cvCrit, ["awk -F, 'NR>1 && $3>=9' report/findings.csv | wc -l", 'ต้องมี NR>1 ข้ามหัวตาราง', 'น้อยกว่า 10']),
    Q('q2', 'มีข้อค้นพบที่ KEV=yes (ถูกโจมตีจริง) กี่ข้อ', kev, ["grep ,yes, report/findings.csv | wc -l", 'หรือ awk -F, \'$6=="yes"\'', 'น้อยกว่า 5']),
    Q('q3', 'มีข้อที่เป็น P1 ตามกฎดิบ (KEV=yes และ internet) ก่อนปรับ Comp กี่ข้อ', rawP1.length, ['awk -F, \'$6=="yes" && $4=="internet"\' report/findings.csv | wc -l', 'ใช้ && ต่อสองเงื่อนไข', 'สามข้อ']),
    Q('q4', 'ข้อใดที่เป็น P1 ตามกฎดิบ แต่มี compensating control จึงลดเหลือ P2 (ตอบ ID)', 'F-07', ['awk -F, \'$6=="yes" && $4=="internet" && $7=="yes"\' report/findings.csv', 'ดู Comp=yes', 'Exchange']),
    Q('q5', 'หลังปรับแล้ว มีข้อที่เป็น P1 กี่ข้อ', p1.length, ['rawP1 ลบข้อที่มี Comp=yes', 'อ่าน rubric.txt', 'F-02 และ F-11']),
    Q('q6', 'ข้อใดที่ CVSS = 9.8 แต่หลังจัดลำดับกลับเป็น P4 (ภายใน/ระบบสำคัญต่ำ) (ตอบ ID)', critLowPrio.length === 1 ? critLowPrio[0] : critLowPrio[0], ["awk -F, 'NR>1 && $3>=9 && $4==\"internal\"' report/findings.csv", 'internal + low', 'print server']),
    Q('q7', 'ข้อใดที่ CVSS เพียง 7.5 แต่เป็น P3 เพราะเปิดอินเทอร์เน็ตและ Asset=high และไม่มี Comp (ตอบ ID ที่เป็น "ไม่มี MFA")', 'F-09', ['awk -F, \'$3>=7 && $5=="high" && $4=="internet"\' report/findings.csv', 'ชื่อเรื่อง MFA', 'ตัวเลข 9']),
    T('t1', 'เขียนลำดับแก้ด่วนสุด (P1) ลง /home/somchai/report/do-first.txt ให้มี ' + p1.join(', ') + ' (ทีละบรรทัด) โดยห้ามมี ' + critLowPrio[0], { type: 'fileHas', path: '/home/somchai/report/do-first.txt', all: p1 }, ['echo "' + p1[0] + '" >> report/do-first.txt', 'ตาม rubric หลังปรับ Comp', 'ห้ามใส่ข้อที่ CVSS สูงแต่เป็น P4']),
    T('t2', 'ตัวหลอกต้องไม่อยู่ใน do-first.txt: ห้ามมี ' + critLowPrio[0], { type: 'noText', path: '/home/somchai/report/do-first.txt', text: critLowPrio[0] }, ['เขียนไฟล์ใหม่ด้วย > ถ้าเผลอใส่', 'CVSS สูงไม่ได้แปลว่าเร่งด่วน', 'ดูเหตุผลใน rubric']),
    T('t3', 'เขียน executive summary ลง /home/somchai/report/executive-summary.txt ให้กล่าวถึง KEV, internet, CVSS, 7 วัน', { type: 'fileHas', path: '/home/somchai/report/executive-summary.txt', all: ['KEV', 'internet', 'CVSS', '7 วัน'] }, ['echo "ช่องโหว่ที่ถูกโจมตีจริง (KEV) และเปิด internet ต้องแก้ใน 7 วัน" >> report/executive-summary.txt', 'อธิบายว่า CVSS ไม่ใช่ความเสี่ยงโดยตรง', 'ภาษาธุรกิจ สั้น']),
  ],
  debrief: `สรุป: CVSS>=9 มี ${cvCrit} ข้อ แต่ลำดับแก้จริงต่างกัน: P1 (แก้ 7 วัน) = ${p1.join(', ')} (ถูกโจมตีจริงและเปิด internet; F-07 ถูกลดจาก P1 เป็น P2 เพราะมี compensating control); P2 = ${p2.join(', ')}; P3 = ${P(3).join(', ')}; P4 = ${P(4).length} ข้อ รวม ${critLowPrio.join(', ')} ที่ CVSS ${F.find((r) => r[0] === critLowPrio[0])[2]} แต่อยู่ภายในและระบบสำคัญต่ำ. ข้อสังเกต: F-09 (CVSS 7.5, ไม่มี MFA บน OWA ที่เปิด internet และเก็บข้อมูลสำคัญ) เป็น P3 สูงกว่าที่ CVSS บอก และควรเสนอ MFA เป็น quick win. บทเรียน: CVSS = ความรุนแรงเชิงเทคนิค ไม่ใช่ความเสี่ยงของธุรกิจ; ใช้ KEV/exposure/asset/compensating control (C9-04); อธิบายด้วยภาษาธุรกิจใน executive summary และให้กรอบเวลาแก้ (C9-05, C9-06); ระบุเหตุผลของทุกข้อที่ปรับลำดับเพื่อให้ลูกค้าตรวจสอบได้.`,
})
