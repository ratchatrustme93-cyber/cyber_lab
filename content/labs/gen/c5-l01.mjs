// C5-L01 "AD ถูกยึดซ้ำ: AS-REP, DCSync, golden ticket" — DC security CSV ~2,300 แถว ต่อยอดจาก B7-L01 (ที่เน้น spray/Kerberoast)
import { rng, hms, clock, build, Q, T } from './lib.mjs'
const { rnd, ri, pick } = rng(20261210)
const rows = [] // t,id,acct,host,detail
const R = (t, id, a, h, d) => rows.push([Math.min(86399, t), id, a, h, d])
const STAFF = Array.from({ length: 26 }, (_, i) => 'emp' + String(i + 1).padStart(2, '0'))
const hostOf = (u) => 'WS-' + String(10 + STAFF.indexOf(u) * 3).padStart(3, '0')
for (const u of STAFF) {
  const s = hms(ri(7, 9), ri(0, 59), 0), e = hms(ri(17, 19), ri(0, 59), 0)
  R(s, 4768, u, hostOf(u), 'TGT request PreAuth=2 enc=0x12 Lifetime=10h'); R(s + 3, 4624, u, hostOf(u), 'Logon type=2')
  for (let i = 0; i < ri(55, 90); i++) R(ri(s, e), 4769, u, hostOf(u), `Service ticket ${pick(['cifs/fs01', 'HTTP/intranet', 'MSSQLSvc/db01', 'LDAP/dc01'])} enc=0x12 Lifetime=10h`)
}
// ตัวหลอก: การ replicate ที่ถูกต้องระหว่าง DC และ Entra Connect (4662 ที่มี replication GUID)
for (let i = 0; i < 320; i++) R(ri(0, 86399), 4662, 'DC02$', 'DC02', 'DS-Replication-Get-Changes 1131f6aa-9c07-11d1-f79f-00c04fc2dcd2')
for (let i = 0; i < 24; i++) R(hms(0, 0, 0) + i * 3600 + ri(0, 90), 4662, 'azuread-sync', 'AADC01', 'DS-Replication-Get-Changes-All 1131f6ad-9c07-11d1-f79f-00c04fc2dcd2')
// ตัวหลอก: งาน backup ใช้บัญชี svc-backup กับ ticket ปกติ + admin ปกติเปลี่ยน ACL ตามเอกสาร change
for (let i = 0; i < 10; i++) R(ri(hms(1, 0, 0), hms(4, 0, 0)), 4769, 'svc-backup', 'BK01', 'Service ticket cifs/fs01 enc=0x12 Lifetime=10h')
R(hms(10, 5, 0), 5136, 'it-admin', 'ADMIN-PC', 'AD object modified: CN=Printers OU change (CHG-2231)')
// ผู้โจมตีอยู่ที่ WS-114
const H = 'WS-114'
for (const t of [hms(1, 11, 10), hms(1, 11, 14), hms(1, 11, 21)]) R(t, 4768, 'legacy-app', H, 'TGT request PreAuth=0 enc=0x17 Lifetime=10h') // AS-REP roast
for (const t of [hms(1, 40, 5), hms(1, 40, 6), hms(1, 40, 8)]) R(t, 4662, 'svc-backup2', H, 'DS-Replication-Get-Changes-All 1131f6ad-9c07-11d1-f79f-00c04fc2dcd2') // DCSync
R(hms(1, 38, 0), 4624, 'svc-backup2', H, 'Logon type=3 NTLM')
R(hms(1, 55, 30), 5136, 'svc-backup2', H, 'AD object modified: CN=AdminSDHolder,CN=System ACE added')
for (let i = 0; i < 4; i++) R(hms(3, 5, 0) + i * 1200, 4769, 'Administrator', H, 'Service ticket cifs/fs01 enc=0x17 Lifetime=87600h') // ticket ปลอม ไม่มี 4768 นำหน้า
R(hms(3, 40, 0), 1102, 'Administrator', H, 'The audit log was cleared')
rows.sort((a, b) => a[0] - b[0])
const csv = 'Time,EventID,Account,SourceHost,Detail\n' + rows.map((r) => `2026-12-06 ${clock(r[0])},${r[1]},${r[2]},${r[3]},${r[4]}`).join('\n') + '\n'
const asrep = rows.filter((r) => r[1] === 4768 && r[4].includes('PreAuth=0'))
const nonDcRepl = rows.filter((r) => r[1] === 4662 && !['DC02$', 'azuread-sync'].includes(r[2]))
const golden = rows.filter((r) => r[4].includes('Lifetime=87600h'))
const hostCnt = {}; rows.filter((r) => r[3] === H).forEach(() => {})
console.log({ lines: rows.length, asrep: asrep.length, nonDcRepl: nonDcRepl.length, golden: golden.length })
build({
  id: 'C5-L01', module: 'C5', level: 'ยาก', minutes: 75, title: `AD ถูกยึดซ้ำ: AS-REP, DCSync, ticket ปลอม (DC log ${rows.length} แถว)`, dirs: ['/home/somchai/evidence'],
  story: 'หลังเหตุ B7 ผ่านไปหนึ่งสัปดาห์ SOC ได้ alert ว่ามีการล้าง audit log บน DC (Event 1102) คืนนี้ ทีมส่งออก Security log ทั้งวันของ DC (/home/somchai/evidence/dc-security.csv) ให้คุณวิเคราะห์ เป้าหมายคือหา "ผู้โจมตีทำอะไรบ้าง" ในหมวดที่เรียนใน C5: การเดารหัสแบบออฟไลน์ (AS-REP roasting), การดึงฐานรหัสผ่านผ่าน replication (DCSync), การฝัง persistence (AdminSDHolder) และ ticket ปลอม (golden ticket) โดยแยกออกจากการ replicate ที่ถูกต้อง (DC02, Entra Connect) และงาน backup ปกติ แล้วเขียนแผน eviction คอลัมน์: Time,EventID,Account,SourceHost,Detail',
  files: [{ path: '/home/somchai/evidence/dc-security.csv', mode: '640', content: csv }, { path: '/home/somchai/notes-README.txt', content: 'คอลัมน์ (คั่นด้วย ,): Time,EventID,Account,SourceHost,Detail\n4768=ขอ TGT (PreAuth=0 ผิดปกติ) | 4769=ขอ service ticket | 4662=เข้าถึง directory object (replication GUID) | 5136=แก้ AD object | 1102=ล้าง audit log\nDC ที่ถูกต้อง: DC02, AADC01 (Entra Connect). ใช้ awk -F, ...\n' }],
  goals: [
    T('g1', 'หา PreAuth=0: grep "PreAuth=0" evidence/dc-security.csv', { type: 'ran', re: 'grep.*PreAuth=0' }, ['grep PreAuth=0 evidence/dc-security.csv', 'ปกติทุกบัญชีเป็น PreAuth=2', 'บัญชีที่ปิด pre-auth']),
    Q('q1', 'บัญชีที่ถูกทำ AS-REP roasting (ปิด pre-auth) คือบัญชีใด', 'legacy-app', ['grep PreAuth=0 evidence/dc-security.csv', 'ฟิลด์ที่ 3', 'ชื่อเหมือนแอปเก่า']),
    Q('q2', 'มีคำขอ 4768 แบบ PreAuth=0 กี่ครั้ง', asrep.length, ['grep PreAuth=0 evidence/dc-security.csv | wc -l', 'นับบรรทัด', 'น้อยกว่า 10']),
    Q('q3', 'เครื่องต้นทางที่เป็นฐานของผู้โจมตีคือเครื่องใด (SourceHost)', H, ['grep PreAuth=0 evidence/dc-security.csv', 'ฟิลด์ที่ 4', 'ตรงกับ 4662 ที่ผิดปกติ']),
    Q('q4', 'บัญชีใดทำ DCSync (4662 replication จากเครื่องที่ไม่ใช่ DC)', 'svc-backup2', ['grep 4662 evidence/dc-security.csv | grep -v DC02 | grep -v azuread', 'ตัดตัวที่ถูกต้องออก', 'ชื่อคล้าย svc-backup แต่มีเลข 2']),
    Q('q5', 'มีเหตุการณ์ 4662 ของบัญชีนั้นกี่ครั้ง', nonDcRepl.length, ['grep 4662 evidence/dc-security.csv | grep svc-backup2 | wc -l', 'นับ', 'สามครั้งติดกันภายในไม่กี่วินาที']),
    Q('q6', 'บัญชีใดที่ replicate ถูกต้องจาก Entra Connect (ตอบชื่อบัญชี ไม่ใช่เครื่อง)', 'azuread-sync', ['grep AADC01 evidence/dc-security.csv | head -2', 'ฟิลด์ที่ 3', 'อย่าบล็อกบัญชีนี้']),
    Q('q7', 'มี service ticket (4769) ที่มีอายุ 87600h (ผิดปกติ, ปกติ 10h) กี่ใบ (สัญญาณ golden ticket)', golden.length, ['grep Lifetime=87600h evidence/dc-security.csv | wc -l', 'นับ', 'ตรวจทั้งหมดมาจาก WS-114']),
    Q('q8', 'บัญชีที่ถูกสวมในตั๋วปลอมคือบัญชีใด', 'Administrator', ['grep Lifetime=87600h evidence/dc-security.csv | head -1', 'ฟิลด์ที่ 3', 'บัญชีสิทธิ์สูงสุดของโดเมน']),
    Q('q9', 'วัตถุใดที่ถูกแก้ ACL เพื่อทำ persistence (ตอบชื่อ CN= ... ตัวแรกเท่านั้น เช่น AdminSDHolder)', 'AdminSDHolder', ['grep 5136 evidence/dc-security.csv', 'ดูรายการที่ไม่ได้มาจาก change ticket', 'ชื่อ AdminSDHolder']),
    T('t1', 'เขียนแผน eviction ลง /home/somchai/eviction.txt ให้กล่าวถึง krbtgt, twice, AdminSDHolder, svc-backup2, legacy-app', { type: 'fileHas', path: '/home/somchai/eviction.txt', all: ['krbtgt', 'twice', 'AdminSDHolder', 'svc-backup2', 'legacy-app'] }, ['echo "reset krbtgt twice" >> eviction.txt', 'ทีละบรรทัด', 'อย่าลืมรีเซ็ตรหัสทั้งสองบัญชีที่ถูกใช้']),
    T('t2', 'รายงาน: เขียน /home/somchai/findings.txt ให้กล่าวถึง AS-REP, DCSync, golden ticket, WS-114, 1102', { type: 'fileHas', path: '/home/somchai/findings.txt', all: ['AS-REP', 'DCSync', 'golden ticket', 'WS-114', '1102'] }, ['echo "AS-REP roasting ที่ legacy-app" >> findings.txt', 'ทีละบรรทัด', 'ระบุเครื่อง WS-114']),
    T('t3', 'ตัวหลอกต้องไม่ถูกบล็อก: เขียน /home/somchai/do-not-block.txt ว่าเก็บ DC02, azuread-sync ไว้ (ไม่บล็อก)', { type: 'fileHas', path: '/home/somchai/do-not-block.txt', all: ['DC02', 'azuread-sync'] }, ['echo "DC02" >> do-not-block.txt', 'echo "azuread-sync" >> do-not-block.txt', 'บัญชีเหล่านี้ replicate ถูกต้อง']),
  ],
  debrief: `สรุปเส้นเวลา: 01:11 AS-REP roasting บัญชี legacy-app (ปิด pre-auth) จาก WS-114 ${asrep.length} ครั้ง → ได้รหัสแบบออฟไลน์; 01:38 login svc-backup2 (type 3 NTLM) จาก WS-114; 01:40 DCSync ${nonDcRepl.length} ครั้ง (4662 replication จากเครื่องที่ไม่ใช่ DC) → ได้แฮชทั้งโดเมนรวม krbtgt; 01:55 แก้ AdminSDHolder (persistence ที่งอกกลับทุก ~60 นาที); 03:05 ตั๋ว service ของ Administrator อายุ 87600h ${golden.length} ใบโดยไม่มี 4768 นำหน้า = golden ticket; 03:40 1102 ล้าง audit log. ตัวหลอก: DC02$ replication (320 ครั้ง) และ azuread-sync ทุกชั่วโมง (ถูกต้อง), svc-backup บน BK01 ticket ปกติ, it-admin แก้ OU ตาม change CHG-2231. Eviction: ประเมินว่าโดเมนถูกยึดทั้งหมด reset krbtgt twice (เว้นระยะ), reset svc-backup2/legacy-app/Administrator, ลบ ACE บน AdminSDHolder แล้วค่อยล้างบัญชีที่ได้รับผล, ปิด pre-auth requirement ที่ legacy-app (เปิด pre-auth) หรือใช้รหัสยาวสุ่ม, จำกัดสิทธิ์ replication เหลือ DC, แยกเครื่อง WS-114 เก็บ memory/disk ก่อน, พิจารณา rebuild DC (C5-02/03/06, B5, B7).`,
})
