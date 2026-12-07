// C6-L01 "EDR เงียบที่ WS-087" — EDR telemetry CSV: parent-child, LSASS access, heartbeat gap + ตัวหลอก
import { rng, hms, clock, build, Q, T } from './lib.mjs'
const { rnd, ri, pick } = rng(20261211)
const rows = [] // t,host,type,proc,parent,detail
const R = (t, h, ty, p, pa, d) => rows.push([Math.min(86399, t), h, ty, p, pa, d])
const HOSTS = Array.from({ length: 14 }, (_, i) => 'WS-' + String(10 + i * 7).padStart(3, '0')); HOSTS.push('WS-087', 'WS-050')
const APPS = [['chrome.exe', 'explorer.exe'], ['EXCEL.EXE', 'explorer.exe'], ['WINWORD.EXE', 'explorer.exe'], ['OUTLOOK.EXE', 'explorer.exe'], ['Teams.exe', 'explorer.exe'], ['notepad.exe', 'explorer.exe'], ['msedge.exe', 'explorer.exe']]
const hbGap = { 'WS-087': [hms(1, 20, 0), 99999], 'WS-050': [hms(12, 0, 0), hms(12, 11, 0)] } // WS-050 รีบูตตามปกติ 11 นาที
for (const h of HOSTS) {
  for (let t = 0; t < 86400; t += 300) { const g = hbGap[h]; if (g && t >= g[0] && t <= g[1]) continue; R(t + ri(0, 20), h, 'Heartbeat', 'edr-agent.exe', 'services.exe', 'ok') }
  if (h !== 'WS-087' || true) for (let i = 0; i < ri(25, 45); i++) { const [p, pa] = pick(APPS); const t = ri(hms(7, 30, 0), hms(18, 30, 0)); if (h === 'WS-087' && t > hms(1, 20, 0) && t < hms(7, 30, 0)) continue; R(t, h, 'ProcCreate', p, pa, `C:\\Program Files\\App\\${p}`) }
  for (let i = 0; i < ri(6, 12); i++) R(ri(0, 86399), h, 'LsassAccess', 'MsMpEng.exe', 'services.exe', 'AccessMask=0x1010 signed=Microsoft')
}
// ตัวหลอก: ผู้ดูแลระบบรัน PowerShell ปกติ (parent explorer.exe, สคริปต์ที่ลงนาม)
for (let i = 0; i < 8; i++) R(hms(9, 0, 0) + i * 1700, 'WS-010', 'ProcCreate', 'powershell.exe', 'explorer.exe', 'powershell -File C:\\IT\\inventory.ps1 (signed)')
// ตัวหลอก: Excel macro จากแผนกบัญชีเรียก powershell? ไม่ — แต่ Outlook เรียก chrome.exe (ปกติ: ลิงก์ในอีเมล)
R(hms(10, 15, 0), 'WS-031', 'ProcCreate', 'chrome.exe', 'OUTLOOK.EXE', 'chrome.exe https://news.example/')
// ผู้โจมตีบน WS-087 ตอน 01:12-01:19
const H = 'WS-087'
R(hms(1, 10, 40), H, 'ProcCreate', 'WINWORD.EXE', 'explorer.exe', 'C:\\Users\\kanya\\Downloads\\invoice_dec.docm')
R(hms(1, 12, 5), H, 'ProcCreate', 'powershell.exe', 'WINWORD.EXE', 'powershell -nop -w hidden -enc JABhAD0AMQA7AA==')
R(hms(1, 13, 30), H, 'ProcCreate', 'svc.exe', 'powershell.exe', 'C:\\Users\\Public\\svc.exe')
R(hms(1, 15, 2), H, 'LsassAccess', 'svc.exe', 'powershell.exe', 'AccessMask=0x1fffff signed=no path=C:\\Users\\Public\\svc.exe')
R(hms(1, 16, 10), H, 'LsassAccess', 'svc.exe', 'powershell.exe', 'AccessMask=0x1fffff signed=no path=C:\\Users\\Public\\svc.exe')
R(hms(1, 18, 30), H, 'ProcCreate', 'taskkill.exe', 'powershell.exe', 'taskkill /f /im edr-agent.exe')
R(hms(1, 19, 20), H, 'ProcCreate', 'sc.exe', 'powershell.exe', 'sc config EdrAgentSvc start= disabled')
rows.sort((a, b) => a[0] - b[0])
const csv = 'Time,Host,Type,Process,Parent,Detail\n' + rows.map((r) => `2026-12-06 ${clock(r[0])},${r.slice(1).join(',')}`).join('\n') + '\n'
const hb87 = rows.filter((r) => r[1] === H && r[2] === 'Heartbeat')
const lastHb = clock(hb87[hb87.length - 1][0])
const lsass = rows.filter((r) => r[2] === 'LsassAccess'); const lsMs = lsass.filter((r) => r[3] === 'MsMpEng.exe').length
const lsBad = lsass.filter((r) => r[3] !== 'MsMpEng.exe').length
const hbTotal87 = hb87.length
console.log({ lines: rows.length, lastHb, lsMs, lsBad, hbTotal87 })
build({
  id: 'C6-L01', module: 'C6', level: 'ยาก', minutes: 60, title: `EDR เงียบที่ WS-087 (telemetry ${rows.length} แถว)`, dirs: ['/home/somchai/evidence'],
  story: 'ระบบ EDR ส่ง alert ว่า "agent ของ WS-087 หยุดรายงาน" คืนวันเสาร์ ทีมคิดว่าเป็นแค่เครื่องรีบูต แต่คุณต้องตรวจให้แน่ใจ ใช้ telemetry ทั้งวันของ 16 เครื่อง (/home/somchai/evidence/edr-telemetry.csv) แยกสิ่งที่เป็นปกติ (Defender อ่าน LSASS, admin รัน PowerShell สคริปต์ที่ลงนาม, เครื่อง WS-050 รีบูต 11 นาที) ออกจากพฤติกรรมของผู้โจมตี (Word เรียก PowerShell, โปรแกรมไม่ลงนามอ่าน LSASS, ปิด agent) แล้วสรุปห่วงโซ่และการตอบสนอง คอลัมน์: Time,Host,Type,Process,Parent,Detail (Type: Heartbeat, ProcCreate, LsassAccess)',
  files: [{ path: '/home/somchai/evidence/edr-telemetry.csv', mode: '640', content: csv }, { path: '/home/somchai/notes-README.txt', content: 'Heartbeat ทุก 5 นาที | ProcCreate=สร้างโปรเซส | LsassAccess=อ่านหน่วยความจำ LSASS (signed=Microsoft คือ Defender ปกติ)\nฟิลด์ (คั่น ,): $1 เวลา, $2 host, $3 type, $4 process, $5 parent, $6 detail\n' }],
  goals: [
    T('g1', 'หา parent-child ผิดปกติ: grep powershell evidence/edr-telemetry.csv', { type: 'ran', re: 'grep.*powershell' }, ['grep powershell evidence/edr-telemetry.csv', 'ดูคอลัมน์ parent', 'Word ไม่ควรสร้าง PowerShell']),
    Q('q1', 'PowerShell ที่ผิดปกติถูกสร้างโดย parent อะไร (ตอบชื่อโปรเซส)', 'WINWORD.EXE', ['grep powershell evidence/edr-telemetry.csv | grep -v explorer', 'ดูคอลัมน์ parent', 'ไฟล์ .docm ที่ดาวน์โหลด']),
    Q('q2', 'เครื่องใดที่ถูกยึด (ตอบชื่อ host)', H, ['grep WINWORD evidence/edr-telemetry.csv | grep docm', 'host คอลัมน์ 2', 'เครื่องที่ agent เงียบด้วย']),
    Q('q3', 'โปรเซสที่ไม่ลงนามซึ่งอ่าน LSASS มี path เต็มคืออะไร', 'C:\\Users\\Public\\svc.exe', ['grep LsassAccess evidence/edr-telemetry.csv | grep -v MsMpEng', 'ดู path= ใน detail', 'อยู่ใน Users\\Public']),
    Q('q4', 'มีเหตุการณ์ LsassAccess จาก Defender (MsMpEng.exe, ปกติ) กี่ครั้งในทั้งวัน (ตัวหลอก)', lsMs, ['grep LsassAccess evidence/edr-telemetry.csv | grep MsMpEng | wc -l', 'นับ', 'เกินร้อยครั้ง']),
    Q('q5', 'มีเหตุการณ์ LsassAccess ที่ไม่ใช่ Defender กี่ครั้ง', lsBad, ['grep LsassAccess evidence/edr-telemetry.csv | grep -v MsMpEng | wc -l', 'นับ', 'น้อยมาก']),
    Q('q6', 'Heartbeat สุดท้ายของ WS-087 คือเวลาใด (HH:MM:SS) — ใช้ grep + tail', lastHb, ['grep WS-087 evidence/edr-telemetry.csv | grep Heartbeat | tail -1', 'ฟิลด์ที่ 1 มีวันที่ ตัดเอาเฉพาะเวลา', 'ประมาณ 01:15-01:20']),
    Q('q7', 'ผู้โจมตีสั่งอะไรเพื่อหยุด agent (ตอบชื่อโปรแกรมที่ถูก kill: ไฟล์ .exe)', 'edr-agent.exe', ['grep taskkill evidence/edr-telemetry.csv', 'ดู detail', 'ชื่อไฟล์ agent']),
    Q('q8', 'เครื่องใดมี Heartbeat หายไปประมาณ 11 นาทีตอนเที่ยง แต่เป็นเหตุปกติ (รีบูต) ไม่ใช่การโจมตี', 'WS-050', ['grep WS-050 evidence/edr-telemetry.csv | grep Heartbeat | awk -F, \'{print $1}\'', 'หาช่องว่างเวลา', 'ไม่มี ProcCreate แปลกใน window นั้น']),
    T('t1', 'เขียน /home/somchai/contain.txt ให้กล่าวถึง isolate, WS-087, svc.exe, kanya', { type: 'fileHas', path: '/home/somchai/contain.txt', all: ['isolate', 'WS-087', 'svc\\.exe', 'kanya'] }, ['echo "isolate WS-087" >> contain.txt', 'ระบุผู้ใช้ kanya ที่เปิดไฟล์', 'ระบุไฟล์ svc.exe ที่ต้องเก็บหลักฐาน']),
    T('t2', 'เขียน /home/somchai/detections.txt เสนอกฎตรวจจับ ให้กล่าวถึง parent, WINWORD, LSASS, heartbeat', { type: 'fileHas', path: '/home/somchai/detections.txt', all: ['parent', 'WINWORD', 'LSASS', 'heartbeat'] }, ['กฎ parent-child: Office → PowerShell', 'กฎ LSASS: โปรเซสไม่ลงนาม', 'กฎ heartbeat หาย >15 นาที (ยกเว้น change)']),
  ],
  debrief: `สรุป: ห่วงโซ่บน WS-087 คืน 01:10-01:19: ผู้ใช้ kanya เปิด invoice_dec.docm → WINWORD.EXE สร้าง powershell.exe (-enc, hidden) → วาง C:\\Users\\Public\\svc.exe → svc.exe อ่านหน่วยความจำ LSASS ${lsBad} ครั้ง (ไม่ลงนาม mask 0x1fffff) → taskkill /f /im edr-agent.exe + sc config EdrAgentSvc start= disabled → heartbeat สุดท้ายเวลา ${lastHb} แล้วเงียบ (heartbeat ที่เหลือ ${hbTotal87} ครั้งก่อนหน้านั้น). ตัวหลอก: Defender อ่าน LSASS ${lsMs} ครั้ง (signed=Microsoft), admin รัน PowerShell ที่ลงนามจาก explorer.exe บน WS-010, Outlook→chrome.exe (ลิงก์ในอีเมล) และ WS-050 heartbeat หาย 11 นาทีตอนเที่ยง (รีบูต). บทเรียน: ตรวจ 'พฤติกรรม' ไม่ใช่ชื่อเครื่องมือ; heartbeat หาย = alert ระดับเดียวกับ detection (C6-02); ต้องมี tamper protection และกฎ Office→script; ใช้ log DC/เครือข่ายประกอบเพราะ agent ถูกปิดแล้ว (C6-03, C6-04). การตอบสนอง: แยกเครื่อง, เก็บ memory/svc.exe, reset รหัสของ kanya และบัญชีที่ login บนเครื่องนี้ (ถือว่า credential ใน LSASS รั่ว), ตรวจ lateral movement จากเครื่องนี้ (C5-04).`,
})
