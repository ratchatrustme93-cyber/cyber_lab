// สร้าง lab B7-L01 "AD ถูกยึดภายใน 1 ชั่วโมง" — security log CSV สังเคราะห์ seed คงที่ เฉลยคำนวณจากข้อมูลจริง
// รัน: node content/labs/gen/b7-l01.mjs
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
const OUT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../B7-L01.json')
let seed = 20261206
const rnd = () => { seed |= 0; seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296 }
const ri = (a, b) => a + Math.floor(rnd() * (b - a + 1))
const pick = (a) => a[Math.floor(rnd() * a.length)]
const pad = (n) => String(n).padStart(2, '0')
const ts = (t) => `2026-12-05 ${pad(Math.floor(t / 3600))}:${pad(Math.floor(t / 60) % 60)}:${pad(t % 60)}`
const hms = (h, m, s) => h * 3600 + m * 60 + s
const rows = [] // [t, id, account, ip, ltype, detail]
const R = (t, id, acct, ip, lt, d) => rows.push([Math.min(86399, t), id, acct, ip, lt, d])
const STAFF = ['anan', 'orn', 'tee', 'malee', 'prasert', 'niran', 'kanya', 'somsak', 'wipa', 'chai', 'pim', 'noi', 'ploy', 'mint', 'bank', 'fah', 'nok', 'ton', 'jib', 'dao', 'pla', 'kwan', 'earth', 'nam']
const ipOf = Object.fromEntries(STAFF.map((n, i) => [n, `10.0.0.${20 + i}`]))
const APPS = ['notepad.exe', 'chrome.exe', 'EXCEL.EXE', 'explorer.exe', 'WINWORD.EXE', 'OUTLOOK.EXE', 'Teams.exe']
const SPN = ['cifs/fs01', 'HTTP/intranet', 'MSSQLSvc/db01:1433', 'cifs/fs02', 'HTTP/erp01', 'LDAP/dc01', 'cifs/bk01', 'HTTP/crm01', 'MSSQLSvc/db02:1433', 'HOST/print01']
// ---- กิจกรรมปกติของพนักงานทั้งวัน
for (const u of STAFF) {
  const start = hms(ri(7, 9), ri(0, 59), ri(0, 59)); const end = hms(ri(17, 19), ri(0, 59), ri(0, 59)); const ip = ipOf[u]
  R(start, 4624, u, ip, 2, 'Logon success'); R(end, 4634, u, ip, 2, 'Logoff')
  for (let i = 0; i < ri(2, 4); i++) { const t = ri(start + 600, end - 600); R(t, 4624, u, ip, 3, 'Logon success (file share)'); R(t + ri(60, 3000), 4634, u, ip, 3, 'Logoff') }
  for (let i = 0; i < ri(2, 4); i++) R(ri(start, end), 4624, u, ip, 7, 'Logon success (unlock)')
  for (let i = 0; i < ri(35, 60); i++) { const t = ri(start, end); const a = pick(APPS); R(t, 4688, u, ip, 0, `Parent=explorer.exe; Cmd=C:\\Windows\\System32\\${a}`) }
  for (let i = 0; i < ri(6, 14); i++) R(ri(start, end), 4769, u, ip, 0, `Service ticket ${pick(SPN)} enc=0x12`)
  if (rnd() < 0.25) R(ri(start, end), 4625, u, ip, 2, 'Wrong password (typo)')
}
// เครื่อง (machine account) เสียงรบกวน
for (let i = 0; i < 160; i++) R(ri(0, 86399), 4624, `PC-${pad(ri(1, 40))}$`, `10.0.0.${ri(100, 160)}`, 3, 'Machine logon')
// ---- admin ปกติ + เหตุปกติที่ดูเหมือนอันตราย (ตัวหลอก)
for (const t of [hms(8, 20, 7), hms(9, 7, 10), hms(13, 41, 22)]) { R(t, 4624, 'it-admin', '10.0.0.9', 2, 'Logon success'); R(t + 1, 4672, 'it-admin', '10.0.0.9', 0, 'Special privileges assigned') }
R(hms(9, 10, 5), 4720, 'it-admin', '10.0.0.9', 0, 'User account created: newhire05')
R(hms(9, 10, 40), 4728, 'it-admin', '10.0.0.9', 0, 'newhire05 added to group Staff')
// ตัวหลอก: สแกนเนอร์ช่องโหว่ภายในที่ได้รับอนุญาต ทำให้ 4625 พุ่ง
const SC = '10.0.0.77'
for (let i = 0; i < 150; i++) R(hms(1, 0, 0) + i * 17 + ri(0, 9), 4625, pick(STAFF.slice(0, 15)), SC, 3, 'Wrong password (credentialed scan)')
// ตัวหลอก: แอปเก่า svc-erp ใช้ RC4 กับบริการเดียวซ้ำๆ
for (let i = 0; i < 40; i++) R(hms(0, 30, 0) + i * 2100 + ri(0, 90), 4769, 'svc-erp', '10.0.0.40', 0, 'Service ticket MSSQLSvc/db01:1433 enc=0x17')
for (let i = 0; i < 12; i++) R(ri(0, 86399), 4624, 'svc-backup', '10.0.0.30', 3, 'Service logon (nightly job)')
for (let i = 0; i < 10; i++) R(ri(0, 86399), 4624, 'svc-sql', '10.0.0.50', 3, 'Service logon')
// ---- ผู้โจมตี 192.0.2.99
const ATK = '192.0.2.99'
const sprayAcc = [...STAFF.slice(0, 22), 'hr-temp', 'admin', 'administrator', 'guest', 'svc-sql', 'test']
const sprayT0 = hms(5, 15, 13); let n = 0
for (const a of sprayAcc) { for (let k = 0; k < 2; k++) { R(sprayT0 + n * 13, 4625, a, ATK, 3, 'Wrong password'); n++ } }
const sprayLast = sprayT0 + (n - 1) * 13
const TOK = hms(5, 28, 29)
R(TOK, 4624, 'hr-temp', ATK, 3, 'Logon success')
const KT = hms(5, 52, 0); const spns = ['MSSQLSvc/db01:1433', 'HTTP/erp01', 'MSSQLSvc/db02:1433', 'cifs/bk01', 'HTTP/crm01', 'HOST/print01', 'HTTP/intranet', 'LDAP/dc01']
for (let i = 0; i < 30; i++) R(KT + i * 2, 4769, 'hr-temp', ATK, 0, `Service ticket ${spns[i % spns.length]} enc=0x17`)
R(hms(6, 20, 14), 4624, 'svc-sql', ATK, 3, 'Logon success')
R(hms(6, 20, 15), 4672, 'svc-sql', ATK, 0, 'Special privileges assigned')
const b64 = Buffer.from('whoami /all', 'utf16le').toString('base64')
R(hms(6, 21, 3), 4688, 'svc-sql', ATK, 0, `Parent=sqlservr.exe; Cmd=powershell.exe -nop -w hidden -enc ${b64}`)
R(hms(6, 21, 30), 4688, 'svc-sql', ATK, 0, 'Parent=powershell.exe; Cmd=net group "Domain Admins" /domain')
R(hms(6, 24, 3), 4720, 'svc-sql', ATK, 0, 'User account created: helpdesk2')
R(hms(6, 24, 20), 4728, 'svc-sql', ATK, 0, 'helpdesk2 added to group Domain Admins')
R(hms(6, 31, 40), 1102, 'svc-sql', ATK, 0, 'The audit log was cleared')
R(hms(6, 33, 0), 4624, 'helpdesk2', ATK, 3, 'Logon success')
rows.sort((a, b) => a[0] - b[0])
const csv = 'Time,EventID,Account,SourceIP,LogonType,Detail\n' + rows.map((r) => [ts(r[0]), r[1], r[2], r[3], r[4], r[5]].join(',')).join('\n') + '\n'
// ---- เฉลยจากข้อมูลจริง
const data = rows.map((r) => ({ t: ts(r[0]), id: r[1], acct: r[2], ip: r[3], lt: r[4], d: r[5] }))
const f4625 = data.filter((x) => x.id === 4625)
const cnt = {}; f4625.forEach((x) => { cnt[x.ip] = (cnt[x.ip] ?? 0) + 1 })
const top = Object.entries(cnt).sort((a, b) => b[1] - a[1])[0]
const atkFails = f4625.filter((x) => x.ip === ATK)
const atkAccts = new Set(atkFails.map((x) => x.acct))
const rc4 = data.filter((x) => x.id === 4769 && x.d.includes('enc=0x17') && x.acct === 'hr-temp')
const rc4Spn = new Set(rc4.map((x) => x.d.split(' ')[2]))
const tm = (s) => s.slice(11)
console.log({ rows: data.length, fails: f4625.length, top, atkFails: atkFails.length, atkAccts: atkAccts.size, rc4: rc4.length, rc4Spn: rc4Spn.size })
const lab = {
  id: 'B7-L01', module: 'B7', level: 'กลาง-ยาก', minutes: 60, learner: 'somchai',
  title: 'AD ถูกยึดภายใน 1 ชั่วโมง (วิเคราะห์ Security log ของ Domain Controller)',
  story: 'SOC ส่งออก Security Event Log ของ DC ทั้งวัน (/home/somchai/evidence/dc01-security.csv) มา ~1,900 บรรทัด ผสมกิจกรรมปกติของพนักงาน 24 คน งานของผู้ดูแลที่ดูน่าสงสัย และสแกนเนอร์ภายในที่ได้รับอนุญาต ในนั้นมีการโจมตีจริง 1 เหตุที่ไล่ตั้งแต่เดารหัส ยึดบัญชี ขอ ticket บริการ ยกเป็น Domain Admin จนล้าง log ใช้ awk -F, กรองตามคอลัมน์ (Time,EventID,Account,SourceIP,LogonType,Detail) ระวังตัวหลอก: สิ่งที่ดังที่สุดไม่ใช่ตัวร้ายเสมอไป',
  host: 'soc-analyst', login: false, uptime: '3 days, 2:10', nextPid: 4000,
  groups: { somchai: 1000, adm: 4 },
  users: { somchai: { uid: 1000, primary: 'somchai', groups: ['adm'], home: '/home/somchai' } },
  passwords: { somchai: 'Analyst#2026', root: 'not-given' },
  start: { user: 'somchai', cwd: '/home/somchai' },
  files: [
    { path: '/home/somchai', type: 'd', owner: 'somchai', mode: '750' },
    { path: '/home/somchai/evidence', type: 'd', owner: 'somchai', mode: '750' },
    { path: '/home/somchai/evidence/dc01-security.csv', owner: 'somchai', mode: '640', content: csv },
    { path: '/home/somchai/notes-README.txt', owner: 'somchai', mode: '644', content: 'คอลัมน์: Time,EventID,Account,SourceIP,LogonType,Detail\n4624 ล็อกอินสำเร็จ | 4625 ล้มเหลว | 4672 สิทธิ์พิเศษ | 4688 สร้างโปรเซส | 4720 สร้างบัญชี | 4728 เพิ่มสมาชิกกลุ่ม | 4769 ขอ service ticket (enc=0x12 AES, 0x17 RC4) | 1102 ล้าง log\nLogonType 2=หน้าจอ 3=เครือข่าย 7=ปลดล็อก\nIP ภายในองค์กรคือ 10.0.0.x\n' },
  ],
  processes: [{ pid: 1, user: 'root', cmd: '/sbin/init', cpu: 0, mem: 0.3, ppid: 0, stat: 'Ss', start: 'Dec03', time: '0:10', vsz: 168000, rss: 11800 }],
  services: [], journal: [], crontabs: { somchai: '' },
  last: ['somchai  pts/0        192.168.1.20     Sat Dec  6 09:12   still logged in'], who: ['somchai pts/0        2026-12-06 09:12 (192.168.1.20)'],
  goals: [
    { id: 'g1', text: 'ดูรูปแบบข้อมูล: เปิด 5 บรรทัดแรกของ dc01-security.csv ด้วย head', check: { type: 'ran', re: '^head\\s.*dc01-security\\.csv' }, hints: ['head -n 5 ไฟล์', 'ไฟล์อยู่ใน /home/somchai/evidence', 'head -n 5 evidence/dc01-security.csv'] },
    { id: 'q1', text: 'คำถาม: มีเหตุการณ์ล็อกอินล้มเหลว (EventID 4625) ทั้งหมดกี่รายการ', check: { type: 'answer', accept: [String(f4625.length)] }, hints: ["awk -F, '$2==4625' ไฟล์ | wc -l", 'EventID เป็นคอลัมน์ที่ 2', "awk -F, '$2==4625' evidence/dc01-security.csv | wc -l"] },
    { id: 'q2', text: 'คำถาม: IP ใดล้มเหลวมากที่สุด', check: { type: 'answer', accept: [top[0]] }, hints: ["awk -F, '$2==4625 {print $4}' ไฟล์ | sort | uniq -c | sort -rn | head", 'SourceIP เป็นคอลัมน์ที่ 4', 'IP อันดับหนึ่งอาจเป็นเครื่องภายใน — ดูข้อความ Detail ของมันด้วย'] },
    { id: 'q3', text: 'คำถาม: ล้มเหลวจาก IP ใดที่ ไม่ใช่ 10.0.0.x (ภายนอก) และลองหลายบัญชี — ตอบเป็น IP (นี่คือ password spray)', check: { type: 'answer', accept: [ATK] }, hints: ["awk -F, '$2==4625 {print $4}' ไฟล์ | sort | uniq -c | sort -rn", 'มองหา IP ที่ไม่ขึ้นต้น 10.', 'IP ภายนอกมีเพียงตัวเดียว'] },
    { id: 'q4', text: `คำถาม: IP ภายนอกนั้นลองกี่บัญชีที่ไม่ซ้ำกัน`, check: { type: 'answer', accept: [String(atkAccts.size)] }, hints: [`awk -F, '$2==4625 && $4=="${ATK}" {print $3}' ไฟล์ | sort -u | wc -l`, 'sort -u ตัดซ้ำ', 'ใช้ && รวมเงื่อนไข EventID และ IP'] },
    { id: 'q5', text: 'คำถาม: บัญชีใดถูกยึดสำเร็จ (4624 จาก IP ภายนอกนั้น) และเวลา HH:MM:SS ที่เข้าได้ — ตอบเฉพาะชื่อบัญชี', check: { type: 'answer', accept: ['hr-temp'] }, hints: [`awk -F, '$2==4624 && $4=="${ATK}"' ไฟล์`, 'ดูคอลัมน์ Account', 'บัญชีชื่อชั่วคราว (temp)'] },
    { id: 'q6', text: 'คำถาม: เวลา (HH:MM:SS) ที่บัญชีนั้นเข้าสำเร็จ', check: { type: 'answer', accept: [tm(ts(TOK))] }, hints: [`awk -F, '$2==4624 && $4=="${ATK}" {print $1}' ไฟล์`, 'คอลัมน์แรกคือวันที่+เวลา', 'ตัดเอาส่วนเวลาด้วยตา หรือใช้ substr($1,12,8)'] },
    { id: 'q7', text: 'คำถาม: มี ticket แบบ RC4 (enc=0x17) จากบัญชีที่ถูกยึดกี่รายการ (ไม่นับ svc-erp ซึ่งเป็นแอปเก่าที่ใช้ RC4 ปกติ)', check: { type: 'answer', accept: [String(rc4.length)] }, hints: [`grep "enc=0x17" ไฟล์ | grep hr-temp | wc -l`, 'กรองทั้ง enc=0x17 และชื่อบัญชี', `grep "enc=0x17" evidence/dc01-security.csv | grep hr-temp | wc -l`] },
    { id: 'q8', text: 'คำถาม: ticket RC4 เหล่านั้นขอบริการ (SPN) ที่ไม่ซ้ำกันกี่ชนิด (การไล่ขอหลายบริการแบบนี้คืออะไร)', check: { type: 'answer', accept: [String(rc4Spn.size)] }, hints: ['grep ... | awk -F, \'{print $6}\' | sort -u | wc -l', 'Detail มีคำว่า Service ticket ตามด้วยชื่อ SPN', 'ดึงคอลัมน์ 6 แล้ว sort -u'] },
    { id: 'q9', text: 'คำถาม: บัญชีบริการใดถูกใช้ล็อกอินจาก IP ภายนอกหลังจากนั้น (ปกติใช้จาก 10.0.0.50 เท่านั้น)', check: { type: 'answer', accept: ['svc-sql'] }, hints: [`awk -F, '$4=="${ATK}" && $2==4624' ไฟล์`, 'ดูว่ามีบัญชี svc- ไหม', 'svc-sql'] },
    { id: 'q10', text: 'คำถาม: โปรเซสแม่ (Parent=) ของคำสั่ง PowerShell ที่ใช้ -enc คืออะไร', check: { type: 'answer', accept: ['sqlservr.exe'] }, hints: ['grep -- "-enc" ไฟล์', 'ดูคำว่า Parent=', 'บริการฐานข้อมูล ไม่ใช่ Office'] },
    { id: 'q11', text: 'คำถาม: บัญชีใหม่ที่ผู้โจมตีสร้างชื่ออะไร และถูกเพิ่มเข้ากลุ่มใด (ตอบชื่อบัญชี)', check: { type: 'answer', accept: ['helpdesk2'] }, hints: ['awk -F, \'$2==4720\' ไฟล์', 'มีการสร้างบัญชี 2 ครั้ง — ตัวไหนมาจาก IP ภายนอก', 'newhire05 ถูกสร้างโดย it-admin ในเวลางาน'] },
    { id: 'q12', text: 'คำถาม: กลุ่มที่ helpdesk2 ถูกเพิ่มเข้า (EventID 4728)', check: { type: 'answer', accept: ['domain admins'] }, hints: ['awk -F, \'$2==4728\' ไฟล์', 'มี 4728 สองรายการ', 'ดู Detail ของรายการที่ Account เป็น svc-sql'] },
    { id: 'q13', text: 'คำถาม: ผู้โจมตีล้าง audit log (EventID 1102) เวลา HH:MM:SS', check: { type: 'answer', accept: ['06:31:40'] }, hints: ["awk -F, '$2==1102' ไฟล์", 'มีรายการเดียว', 'ดูคอลัมน์แรก'] },
    { id: 'q14', text: 'คำถาม: การสร้างบัญชี newhire05 และเพิ่มเข้ากลุ่ม Staff ตอน 09:10 เป็นการโจมตีหรือไม่ (ตอบ ใช่ หรือ ไม่ใช่)', check: { type: 'answer', accept: ['ไม่ใช่', 'ไม่', 'no'] }, hints: ['ดูว่าใครทำ จาก IP ใด เวลาใด และกลุ่มอะไร', 'it-admin จาก 10.0.0.9 กลุ่ม Staff (สิทธิ์ปกติ)', 'เทียบกับ helpdesk2: มาจาก IP ภายนอก เข้า Domain Admins ห่างกัน 17 วินาที'] },
    { id: 'q15', text: 'คำถาม: 10.0.0.77 ล้มเหลว 150 ครั้งเป็นผู้โจมตีหรือไม่ (ตอบ ใช่ หรือ ไม่ใช่) — ดู Detail', check: { type: 'answer', accept: ['ไม่ใช่', 'ไม่', 'no'] }, hints: ["awk -F, '$4==\"10.0.0.77\"' ไฟล์ | head", 'Detail บอกประเภทกิจกรรม', 'credentialed scan จากสแกนเนอร์ภายในที่ได้รับอนุญาต ไม่มี 4624 สำเร็จ'] },
    { id: 't1', text: 'รายงาน 1/2: สร้างไฟล์ /home/somchai/timeline.txt ที่มีเวลา 6 จุดสำคัญ: 05:28:29, 05:52:00, 06:20:14, 06:24:03, 06:24:20, 06:31:40 (เช่น echo ... >> timeline.txt)', check: { type: 'fileHas', path: '/home/somchai/timeline.txt', all: ['05:28:29', '05:52:00', '06:20:14', '06:24:03', '06:24:20', '06:31:40'] }, hints: ['echo "05:28:29 hr-temp ถูกยึด" >> timeline.txt', 'ทำซ้ำทีละบรรทัด หรือใช้ awk สร้างจากไฟล์', 'ใช้ > ครั้งแรก แล้ว >> ต่อท้าย'] },
    { id: 't2', text: 'รายงาน 2/2: สร้างไฟล์ /home/somchai/ioc.txt ที่มี IOC ครบ: 192.0.2.99, hr-temp, svc-sql, helpdesk2', check: { type: 'fileHas', path: '/home/somchai/ioc.txt', all: ['192\\.0\\.2\\.99', 'hr-temp', 'svc-sql', 'helpdesk2'] }, hints: ['IOC ประกอบด้วย IP และบัญชีที่เกี่ยวข้อง', 'echo ... >> ioc.txt', 'echo 192.0.2.99 > ioc.txt แล้ว >> ต่ออีก 3 บรรทัด'] },
  ],
  debrief: `สรุปเหตุ: ${ATK} (ภายนอก) ทำ password spray ${atkFails.length} ครั้งกับ ${atkAccts.size} บัญชี (05:15-${tm(ts(sprayLast))}) แล้วเข้าบัญชีชั่วคราว hr-temp ได้ 05:28:29 → ขอ service ticket แบบ RC4 ${rc4.length} ครั้ง ${rc4Spn.size} SPN ใน 58 วินาที (Kerberoasting) ตอน 05:52 → ครึ่งชั่วโมงถัดมาใช้บัญชีบริการ svc-sql (ที่รหัสคงถูกแคร็กออฟไลน์) ล็อกอินจากภายนอก 06:20:14 (ปกติใช้จาก 10.0.0.50 เท่านั้น) → PowerShell -enc ที่มีแม่เป็น sqlservr.exe และ net group "Domain Admins" → สร้าง helpdesk2 06:24:03 เข้า Domain Admins 06:24:20 (ห่าง 17 วินาที) → ล้าง log 06:31:40 → ล็อกอิน helpdesk2 06:33:00 ตัวหลอก: ${SC} (${top[1]} ล้มเหลว) คือสแกนเนอร์ภายในที่ได้รับอนุญาต; newhire05 คืองาน HR ปกติ; svc-erp ใช้ RC4 กับบริการเดียวซ้ำคือแอปเก่า (baseline ก่อนตั้งกฎ RC4 ตาม B7-03) ช่องว่างฝั่งป้องกัน: ไม่มี MFA บน VPN, hr-temp ค้างอยู่, svc-sql รหัสสั้น/สิทธิ์สูงเกิน (B7-04), ไม่มีกฎ 4728 เข้า Domain Admins (ดังได้ตอน 06:24:20) และ log ไม่ถูกส่งออกทันทีจึงถูกล้างได้ (B2-07) การตอบสนองจริง: รีเซ็ต krbtgt สองรอบ รีเซ็ตรหัส hr-temp/svc-sql ลบ helpdesk2 ตัดเซสชัน บล็อก IP ตรวจเครื่องที่ svc-sql/helpdesk2 เคยล็อกอิน (B5-07) แล้วเปิด case และแจ้งตาม PDPA ถ้ามีข้อมูลส่วนบุคคลถูกเข้าถึง (B9-02, B9-08)`,
}
fs.writeFileSync(OUT, JSON.stringify(lab))
console.log('wrote', OUT, fs.statSync(OUT).size, 'bytes; csv rows', data.length)
