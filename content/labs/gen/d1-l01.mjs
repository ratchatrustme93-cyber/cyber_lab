// D1-L01 "Map เหตุการณ์เข้า ATT&CK" — endpoint events หลายพันแถว มีเหตุการณ์จริง 1 สาย + กิจกรรมปกติที่หน้าตาคล้าย + ป้าย SIEM ที่ครอบคลุมไม่ครบ
import { rng, build, Q, T, clock, hms, pad } from './lib.mjs'
const { ri, pick } = rng(4101)
const rows = []
const add = (t, host, user, parent, proc, detail) => rows.push({ t, host, user, parent, proc, detail })
const hosts = Array.from({ length: 40 }, (_, i) => `WS-0${pad(i + 1)}`)
const users = ['anan', 'boy', 'chai', 'dao', 'fon', 'gift', 'kanya', 'lek', 'mali', 'nok']
const normal = [['explorer.exe', 'chrome.exe', 'open intranet portal'], ['explorer.exe', 'WINWORD.EXE', 'open document'], ['explorer.exe', 'EXCEL.EXE', 'open workbook'], ['explorer.exe', 'OUTLOOK.EXE', 'start mail client'], ['services.exe', 'svchost.exe', 'service host'], ['services.exe', 'MsMpEng.exe', 'scheduled scan']]
for (let i = 0; i < 3600; i++) { const [p, c, d] = pick(normal); add(ri(hms(7, 30, 0), hms(18, 0, 0)), pick(hosts), pick(users), p, c, d) }
// กิจกรรมปกติที่หน้าตาคล้ายการโจมตี
for (let i = 0; i < 60; i++) add(ri(hms(8, 0, 0), hms(17, 0, 0)), 'IT-ADMIN01', 'it-admin', 'explorer.exe', 'powershell.exe', 'Get-Service inventory script')
for (let i = 0; i < 12; i++) add(hms(8, 0, 0) + i * 1800 + ri(0, 30), 'IT-ADMIN01', 'it-admin', 'explorer.exe', 'mstsc.exe', 'RDP to HELPDESK-TARGET ' + pick(hosts))
add(hms(9, 5, 0), 'IT-ADMIN01', 'it-admin', 'powershell.exe', 'schtasks.exe', 'create task NightlyBackup runs C:\\Program Files\\Backup\\backup.exe')
add(hms(10, 40, 0), 'WS-012', 'SYSTEM', 'setup.exe', 'schtasks.exe', 'create task VendorUpdater runs C:\\Program Files\\Vendor\\update.exe')
add(hms(17, 0, 0), 'IT-ADMIN01', 'it-admin', 'taskeng.exe', '7z.exe', 'archive C:\\Logs to D:\\Backup\\logs.7z')
for (let i = 0; i < 45; i++) add(ri(hms(8, 0, 0), hms(17, 0, 0)), pick(hosts), 'SYSTEM', 'services.exe', 'MsMpEng.exe', 'read memory of lsass.exe')
// สายเหตุการณ์จริง
const V = 'WS-021', U = 'kanya'
const chain = [
  ['T1566.001', hms(13, 2, 10), V, U, 'explorer.exe', 'OUTLOOK.EXE', 'open attachment invoice-1207.docm from billing@supp1ier.example'],
  ['T1204.002', hms(13, 2, 41), V, U, 'OUTLOOK.EXE', 'WINWORD.EXE', 'open invoice-1207.docm macro enabled by user'],
  ['T1059.001', hms(13, 3, 5), V, U, 'WINWORD.EXE', 'powershell.exe', 'hidden window download C:\\Users\\kanya\\AppData\\Roaming\\od.ps1'],
  ['T1053.005', hms(13, 4, 20), V, U, 'powershell.exe', 'schtasks.exe', 'create task OneDriveSync runs C:\\Users\\kanya\\AppData\\Roaming\\od.ps1'],
  ['T1087.002', hms(13, 20, 12), V, U, 'powershell.exe', 'net.exe', 'user /domain'],
  ['T1003.001', hms(13, 41, 33), V, 'SYSTEM', 'powershell.exe', 'upd.exe', 'read memory of lsass.exe'],
  ['T1021.001', hms(14, 5, 2), V, 'svc-file', 'powershell.exe', 'mstsc.exe', 'RDP to FS-01'],
  ['T1560.001', hms(14, 22, 48), 'FS-01', 'svc-file', 'cmd.exe', '7z.exe', 'archive D:\\Finance to C:\\ProgramData\\f.7z with password'],
  ['T1567.002', hms(14, 40, 9), 'FS-01', 'svc-file', 'cmd.exe', 'rclone.exe', 'copy C:\\ProgramData\\f.7z to cloud storage remote'],
  ['T1685.005', hms(14, 58, 30), 'FS-01', 'svc-file', 'cmd.exe', 'wevtutil.exe', 'cl Security'],
]
for (const [, ...r] of chain) add(...r)
rows.sort((a, b) => a.t - b.t)
const events = 'time,host,user,parent,process,detail\n' + rows.map((r) => [clock(r.t), r.host, r.user, r.parent, r.proc, r.detail].join(',')).join('\n') + '\n'
// SIEM: แจ้งเตือนเฉพาะบางเทคนิค + false positive
const alerted = ['T1059.001', 'T1003.001', 'T1685.005']
const alerts = chain.filter((c) => alerted.includes(c[0])).map((c) => [clock(c[1]), c[2], c[0], 'high'])
alerts.push([clock(hms(9, 5, 1)), 'IT-ADMIN01', 'T1053.005', 'medium'], [clock(hms(17, 0, 2)), 'IT-ADMIN01', 'T1560.001', 'medium'], [clock(hms(11, 12, 40)), 'IT-ADMIN01', 'T1059.001', 'low'])
alerts.sort()
const siem = 'time,host,technique,severity\n' + alerts.map((a) => a.join(',')).join('\n') + '\n'
const ref = `ID|Tactic หลัก|ชื่อ  (ย่อจาก ATT&CK v20.1 เฉพาะที่ใช้ใน lab นี้ มีตัวเกินปนอยู่)
T1566.001|Initial Access|Spearphishing Attachment
T1190|Initial Access|Exploit Public-Facing Application
T1204.002|Execution|User Execution: Malicious File
T1059.001|Execution|PowerShell
T1053.005|Persistence|Scheduled Task
T1547.001|Persistence|Registry Run Keys / Startup Folder
T1087.002|Discovery|Account Discovery: Domain Account
T1003.001|Credential Access|LSASS Memory
T1110.003|Credential Access|Password Spraying
T1021.001|Lateral Movement|Remote Desktop Protocol
T1021.002|Lateral Movement|SMB/Windows Admin Shares
T1560.001|Collection|Archive via Utility
T1567.002|Exfiltration|Exfiltration to Cloud Storage
T1048|Exfiltration|Exfiltration Over Alternative Protocol
T1685.005|Defense Impairment|Clear Windows Event Logs (เดิม T1070.001)
T1486|Impact|Data Encrypted for Impact
`
const ids = chain.map((c) => c[0])
const tactics = ['Initial Access', 'Execution', 'Persistence', 'Discovery', 'Credential Access', 'Lateral Movement', 'Collection', 'Exfiltration', 'Defense Impairment']
const missing = ids.filter((i) => !alerted.includes(i))
const nTask = rows.filter((r) => r.detail.startsWith('create task')).length
const nLsass = rows.filter((r) => r.detail === 'read memory of lsass.exe' && r.proc !== 'MsMpEng.exe').length
console.log({ events: rows.length, nTask, nLsass, missing: missing.length })
build({
  id: 'D1-L01', module: 'D1', minutes: 60, title: 'Map เหตุการณ์จริงเข้า ATT&CK และหาช่องว่างการตรวจจับ', dirs: ['/home/somchai/evidence', '/home/somchai/report'],
  story: `ฝ่ายการเงินพบว่าข้อมูลอาจรั่ว คุณได้ endpoint events ทั้งวัน (evidence/events.csv ${rows.length} เหตุการณ์) แจ้งเตือนจาก SIEM (evidence/siem-alerts.csv) และตารางอ้างอิง (evidence/attack-ref.txt) งานของคุณ: ลำดับเหตุการณ์ → map เป็น technique ID → บอกว่าอะไรที่ SIEM มองไม่เห็น ระวัง: ทีม IT ใช้ PowerShell, RDP, schtasks และ 7-Zip ตามปกติ และ SIEM มีทั้ง false positive และช่องว่าง`,
  files: [{ path: '/home/somchai/evidence/events.csv', content: events }, { path: '/home/somchai/evidence/siem-alerts.csv', content: siem }, { path: '/home/somchai/evidence/attack-ref.txt', content: ref },
    { path: '/home/somchai/notes-README.txt', content: 'คอลัมน์ events.csv: $1 time, $2 host, $3 user, $4 parent, $5 process, $6 detail\nตัวอย่าง: awk -F, \'$4=="WINWORD.EXE"\' evidence/events.csv\n' }],
  goals: [
    T('g1', 'เริ่มจากจุดผิดสังเกต: หา process ที่ Word เป็นคนเปิด', { type: 'ran', re: 'WINWORD' }, ["awk -F, '$4==\"WINWORD.EXE\"' evidence/events.csv", '$4 คือ parent', 'Word ไม่ควรเปิด shell']),
    Q('q1', 'เครื่องแรกที่ถูกโจมตีคือเครื่องใด', V, ["awk -F, '$4==\"WINWORD.EXE\"' evidence/events.csv", 'ดูคอลัมน์ host', 'ขึ้นต้น WS-']),
    Q('q2', 'เทคนิค Initial Access คือ ID ใด', 'T1566.001', ['grep attachment evidence/events.csv', 'ดู attack-ref.txt', 'อีเมลมีไฟล์แนบ']),
    Q('q3', 'เหตุการณ์ create task ทั้งวันมีกี่ครั้ง (รวมของปกติ)', nTask, ["grep 'create task' evidence/events.csv | wc -l", 'นับทุกเครื่อง', 'น้อยกว่า 5']),
    Q('q4', 'ชื่อ task ที่ผู้โจมตีสร้างคือ', 'OneDriveSync', ["grep 'create task' evidence/events.csv", 'ดูว่ารันไฟล์จากโฟลเดอร์ไหน', 'ชื่อเลียนแบบโปรแกรมซิงก์ไฟล์']),
    Q('q5', 'มีการอ่าน memory ของ lsass.exe โดย process ที่ไม่ใช่ MsMpEng.exe กี่ครั้ง', nLsass, ["grep 'memory of lsass' evidence/events.csv | grep -v MsMpEng | wc -l", 'ตัด antivirus ออก', 'น้อยกว่า 3']),
    Q('q6', 'ผู้โจมตีย้ายไปเครื่องใด (lateral movement)', 'FS-01', ["grep 'WS-021' evidence/events.csv | grep mstsc", 'RDP จากเครื่องแรก', 'file server']),
    Q('q7', 'การล้าง Security log อยู่ใน tactic ใดของ ATT&CK ปัจจุบัน (ตอบภาษาอังกฤษ)', 'Defense Impairment', ['grep T1685 evidence/attack-ref.txt', 'ไม่ใช่ชื่อเก่า Defense Evasion', 'สองคำ ขึ้นต้น Defense']),
    Q('q8', 'สายเหตุการณ์นี้ครอบคลุมกี่ tactic (นับ tactic หลักตาม attack-ref.txt ไม่ซ้ำ)', tactics.length, ['map ครบก่อนแล้วนับ tactic', 'Execution มีสองเทคนิค นับครั้งเดียว', 'น้อยกว่า 10']),
    Q('q9', 'จากเทคนิคในสายเหตุการณ์ มีกี่เทคนิคที่ SIEM ไม่แจ้งเตือนเลยบนเครื่องที่โดน', missing.length, ['cat evidence/siem-alerts.csv', 'แจ้งเตือนบน IT-ADMIN01 ไม่นับ', 'สายมี 10 เทคนิค']),
    T('t1', 'เขียน report/attack-map.txt ให้มี technique ID ครบทั้ง 10 ตามหลักฐาน (หนึ่งบรรทัดต่อหนึ่งเทคนิค)', { type: 'fileHas', path: '/home/somchai/report/attack-map.txt', all: ids }, ['echo "T1566.001 WS-021 13:02 invoice-1207.docm" >> report/attack-map.txt', 'ใส่เครื่องและเวลาเป็นหลักฐาน', 'ไล่ตามเวลาของ WS-021 แล้วต่อด้วย FS-01']),
    T('t2', 'ใน attack-map.txt ต้องไม่มีเครื่อง IT-ADMIN01 (กิจกรรมปกติ)', { type: 'noText', path: '/home/somchai/report/attack-map.txt', text: 'IT-ADMIN01' }, ['ถ้าเผลอใส่ ให้เขียนไฟล์ใหม่ด้วย >', 'ดู parent และปลายทางของไฟล์', 'backup ไป D:\\Backup เป็นงานปกติ']),
    T('t3', 'เขียน report/gaps.txt ระบุช่องว่างอย่างน้อยสามข้อ: T1566.001, T1053.005, T1567.002', { type: 'fileHas', path: '/home/somchai/report/gaps.txt', all: ['T1566.001', 'T1053.005', 'T1567.002'] }, ['echo "T1053.005 ไม่มี alert: ควรจับ task ที่รันจาก AppData" >> report/gaps.txt', 'บอกด้วยว่าต้องเก็บ log อะไร', 'phishing, persistence, exfiltration']),
  ],
  debrief: `สรุป: ${V} เปิดไฟล์แนบ (T1566.001, T1204.002) → PowerShell (T1059.001) → task OneDriveSync (T1053.005) → สำรวจบัญชีโดเมน (T1087.002) → อ่าน LSASS (T1003.001) → RDP ไป FS-01 ด้วย svc-file (T1021.001) → บีบอัดข้อมูลการเงิน (T1560.001) → ส่งขึ้น cloud (T1567.002) → ล้าง Security log (T1685.005). SIEM แจ้งเตือนเพียง ${alerted.length} จาก ${ids.length} เทคนิค และการแจ้งเตือนบน IT-ADMIN01 เป็น false positive. ช่องว่างสำคัญ: ไฟล์แนบ macro, task ที่รันจาก AppData, RDP จาก workstation ไป server, เครื่องมือ sync ไป cloud. บทเรียน: เครื่องมือเดียวกันใช้ได้ทั้งงานปกติและการโจมตี ต้องดู parent, บัญชี, ปลายทาง และลำดับเหตุการณ์ (D1-03).`,
})
