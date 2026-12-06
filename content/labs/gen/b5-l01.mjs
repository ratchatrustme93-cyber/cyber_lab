// สร้าง lab B5-L01 "ไฟล์เซิร์ฟเวอร์ถูกเข้ารหัสตอนตี 2" — samba audit log สังเคราะห์ + ไฟล์ในแชร์ + backup 2 รุ่น (รุ่นหนึ่งสะอาด อีกรุ่นถูกเข้ารหัสแล้ว)
// รัน: node content/labs/gen/b5-l01.mjs
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
const OUT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../B5-L01.json')
let seed = 20261207
const rnd = () => { seed |= 0; seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296 }
const ri = (a, b) => a + Math.floor(rnd() * (b - a + 1))
const pick = (a) => a[Math.floor(rnd() * a.length)]
const pad = (n) => String(n).padStart(2, '0')
const hms = (h, m, s) => h * 3600 + m * 60 + s
const stamp = (t) => `Dec  5 ${pad(Math.floor(t / 3600))}:${pad(Math.floor(t / 60) % 60)}:${pad(t % 60)}`
const ev = []
const A = (t, user, ip, op, ok, p1, p2 = '') => ev.push({ t: Math.min(86399, t), line: `${stamp(Math.min(86399, t))} fs01 smbd_audit: ${user}|${ip}|${op}|${ok}|${p1}${p2 ? '|' + p2 : ''}` })
// ---- ไฟล์ในแชร์
const DEPTS = { finance: 60, hr: 40, sales: 30, ops: 30 }
const NAMEBASE = ['q1-report', 'q2-report', 'q3-report', 'budget', 'invoice', 'payroll', 'contract', 'minutes', 'forecast', 'summary', 'roster', 'leave', 'order', 'quote', 'plan', 'audit', 'policy', 'notes']
const files = {} // dept -> [name]
for (const [d, n] of Object.entries(DEPTS)) { files[d] = []; for (let i = 0; files[d].length < n; i++) { const nm = `${pick(NAMEBASE)}-${pad(ri(1, 40))}.${pick(['xlsx', 'docx', 'pdf'])}`; if (!files[d].includes(nm)) files[d].push(nm) } }
files.finance[0] = 'q3-report.xlsx'; files.hr[0] = 'payroll.xlsx'
const clean = (d, f) => `CLEAN-${d.toUpperCase()}: ${f}\nTOTAL ${ri(1000, 99999)}\n`
const junk = () => Array.from({ length: 4 }, () => Array.from({ length: 48 }, () => String.fromCharCode(ri(33, 126))).join('')).join('\n')
const spec = [
  { path: '/srv', type: 'd', owner: 'root', mode: '755' }, { path: '/srv/share', type: 'd', owner: 'root', group: 'smbusers', mode: '775' },
  { path: '/backup', type: 'd', owner: 'root', mode: '755' }, { path: '/backup/2026-12-04', type: 'd', owner: 'root', mode: '755' }, { path: '/backup/2026-12-05', type: 'd', owner: 'root', mode: '755' },
  { path: '/var', type: 'd', owner: 'root', mode: '755' }, { path: '/var/log', type: 'd', owner: 'root', mode: '755' }, { path: '/var/log/samba', type: 'd', owner: 'root', group: 'adm', mode: '750' },
  { path: '/home/somchai', type: 'd', owner: 'somchai', mode: '750' },
]
const content = {}
for (const [d, list] of Object.entries(files)) {
  spec.push({ path: `/srv/share/${d}`, type: 'd', owner: 'root', group: 'smbusers', mode: '775' })
  const enc = d === 'finance' || d === 'hr'
  if (enc) { spec.push({ path: `/backup/2026-12-04/${d}`, type: 'd', owner: 'root', mode: '755' }, { path: `/backup/2026-12-05/${d}`, type: 'd', owner: 'root', mode: '755' }) }
  for (const f of list) {
    const c = clean(d, f); content[`${d}/${f}`] = c
    if (enc) {
      spec.push({ path: `/srv/share/${d}/${f}.locked`, owner: 'root', group: 'smbusers', mode: '664', content: junk() })
      spec.push({ path: `/backup/2026-12-04/${d}/${f}`, owner: 'root', mode: '644', content: c })
      spec.push({ path: `/backup/2026-12-05/${d}/${f}.locked`, owner: 'root', mode: '644', content: junk() })
    } else spec.push({ path: `/srv/share/${d}/${f}`, owner: 'root', group: 'smbusers', mode: '664', content: c })
  }
  if (enc) spec.push({ path: `/srv/share/${d}/README_RESTORE.txt`, owner: 'root', group: 'smbusers', mode: '664', content: 'Your files are encrypted. (lab simulation — this is a training note, no real malware)\nContact: lockbit-demo@example.invalid\n' })
}
// ---- audit log ปกติ
const USERS = [['anan', 21], ['orn', 22], ['tee', 23], ['malee', 24], ['prasert', 25], ['niran', 26], ['kanya', 27], ['somsak', 28], ['wipa', 29], ['chai', 30], ['pim', 31], ['noi', 32], ['ploy', 33], ['mint', 34], ['bank', 35], ['fah', 36], ['nok', 37]]
const allPaths = Object.entries(files).flatMap(([d, l]) => l.map((f) => `/srv/share/${d}/${f}`))
for (const [u, n] of USERS) {
  const ip = `10.0.0.${n}`; const t0 = hms(ri(7, 9), ri(0, 59), 0); const t1 = hms(ri(16, 18), ri(0, 59), 0)
  for (let i = 0; i < ri(60, 110); i++) { const t = ri(t0, t1); const p = pick(allPaths); A(t, u, ip, pick(['open', 'read', 'read', 'write', 'close']), 'ok', p) }
  for (let i = 0; i < ri(1, 3); i++) { const p = pick(allPaths); A(ri(t0, t1), u, ip, 'rename', 'ok', p, p.replace(/\.(\w+)$/, '-v2.$1')) }
}
// ตัวหลอก 1: งานสำรองข้อมูลอ่านทุกไฟล์ตอนตี 1 (เหตุการณ์จำนวนมากสุด แต่ปกติ)
for (let i = 0; i < 700; i++) A(hms(1, 0, 0) + Math.floor(i * 2.4), 'svc-backup', '10.0.0.30', 'read', 'ok', allPaths[i % allPaths.length])
// ตัวหลอก 2: wipa เปลี่ยนชื่อ draft->final 40 ไฟล์ตอนบ่าย (rename พุ่ง แต่ไม่มี .locked)
for (let i = 0; i < 40; i++) { const p = files.sales[i % 30]; A(hms(15, 30, 0) + i * 6, 'wipa', '10.0.0.29', 'rename', 'ok', `/srv/share/sales/${p}`, `/srv/share/sales/final-${p}`) }
// ---- ผู้โจมตีผ่านเครื่อง nok (10.0.0.88 ไม่ใช่ IP ปกติของ nok = 10.0.0.37) ใช้บัญชี acc-nok
const AT = 'acc-nok', AIP = '10.0.0.88'
const targets = [...files.finance.map((f) => `/srv/share/finance/${f}`), ...files.hr.map((f) => `/srv/share/hr/${f}`)]
A(hms(1, 31, 50), AT, AIP, 'connect', 'ok', '/srv/share')
targets.forEach((p, i) => A(hms(1, 32, 0) + i * 20 + ri(0, 9), AT, AIP, 'read', 'ok', p)) // อ่านทุกไฟล์ก่อน (เก็บข้อมูล)
const E0 = hms(2, 10, 41)
targets.forEach((p, i) => { A(E0 + Math.floor(i * 1.6), AT, AIP, 'write', 'ok', p); A(E0 + Math.floor(i * 1.6), AT, AIP, 'rename', 'ok', p, p + '.locked') })
for (const d of ['finance', 'hr']) A(E0 + 170, AT, AIP, 'create', 'ok', `/srv/share/${d}/README_RESTORE.txt`)
ev.sort((a, b) => a.t - b.t)
const audit = ev.map((e) => e.line).join('\n') + '\n'
const L = audit.split('\n').filter(Boolean)
const byUser = {}; L.forEach((l) => { const u = l.split(': ')[1].split('|')[0]; byUser[u] = (byUser[u] ?? 0) + 1 })
const topUser = Object.entries(byUser).sort((a, b) => b[1] - a[1])[0]
const ren = L.filter((l) => l.includes('|rename|'))
const rByUser = {}; ren.forEach((l) => { const u = l.split(': ')[1].split('|')[0]; rByUser[u] = (rByUser[u] ?? 0) + 1 })
const topRen = Object.entries(rByUser).sort((a, b) => b[1] - a[1])[0]
const locked = L.filter((l) => l.includes('|rename|') && l.includes('.locked'))
const firstLocked = locked[0].slice(7, 15)
const atkReads = L.filter((l) => l.includes(`${AT}|${AIP}|read|`)).length
console.log({ lines: L.length, topUser, topRen, locked: locked.length, firstLocked, atkReads, rUsers: Object.keys(rByUser).length })
const lab = {
  id: 'B5-L01', module: 'B5', level: 'กลาง-ยาก', minutes: 60, learner: 'somchai',
  title: 'ไฟล์เซิร์ฟเวอร์ถูกเข้ารหัสตอนตี 2 (triage → กักกัน → กู้คืนจาก backup ที่ถูกรุ่น)',
  story: 'พนักงานบัญชีเปิดไฟล์ในแชร์ไม่ได้เช้านี้ — ไฟล์ใน finance และ hr กลายเป็น .locked และมี README_RESTORE.txt คุณคือผู้ตอบสนองเหตุ (somchai) บน fs01 มี Samba audit log (/var/log/samba/audit.log รูปแบบ user|ip|op|result|path[|path2]) ทั้งวันที่ผสมกิจกรรมปกติ งานสำรองข้อมูลตอนตี 1 และพนักงานเปลี่ยนชื่อไฟล์ปกติ ต้องระบุบัญชี/เครื่องต้นทาง ขอบเขตความเสียหาย ข้อมูลถูกอ่านก่อนเข้ารหัสหรือไม่ แล้วกักกันและกู้คืน ระวัง: backup ของวันนี้ (12-05, ทำตอนตี 3) อาจไม่ใช่ตัวที่ควรกู้',
  host: 'fs01', login: false, uptime: '41 days, 6:02', nextPid: 6000,
  groups: { somchai: 1000, sudo: 27, adm: 4, smbusers: 1100 },
  users: { somchai: { uid: 1000, primary: 'somchai', groups: ['sudo', 'adm', 'smbusers'], home: '/home/somchai' } },
  passwords: { somchai: 'Admin#2026', root: 'not-given' },
  start: { user: 'somchai', cwd: '/home/somchai' },
  files: [...spec, { path: '/var/log/samba/audit.log', owner: 'root', group: 'adm', mode: '640', content: audit }],
  processes: [
    { pid: 1, user: 'root', cmd: '/sbin/init', cpu: 0, mem: 0.3, ppid: 0, stat: 'Ss', start: 'Oct25', time: '0:30', vsz: 168000, rss: 11800 },
    { pid: 880, user: 'root', cmd: '/usr/sbin/smbd --foreground --no-process-group', cpu: 0.2, mem: 1.1, ppid: 1, stat: 'Ss', start: 'Oct25', time: '3:10', vsz: 90000, rss: 24000, unit: 'smbd' },
  ],
  services: [{ name: 'smbd', desc: 'Samba SMB Daemon', file: '/usr/lib/systemd/system/smbd.service', enabled: true, active: true, pid: 880, restart: true, proc: { user: 'root', cmd: '/usr/sbin/smbd --foreground', cpu: 0.2, mem: 1.1, stat: 'Ss' } }],
  journal: [], crontabs: { somchai: '' },
  last: ['somchai  pts/0        192.168.1.20     Sat Dec  5 06:10   still logged in'], who: ['somchai pts/0        2026-12-05 06:10 (192.168.1.20)'],
  goals: [
    { id: 'g1', text: 'ดูรูปแบบ log: head -n 5 /var/log/samba/audit.log', check: { type: 'ran', re: '^(sudo\\s+)?head\\s.*audit\\.log' }, hints: ['head -n 5 ไฟล์', 'log อยู่ /var/log/samba/audit.log (อ่านได้เพราะอยู่กลุ่ม adm)', 'head -n 5 /var/log/samba/audit.log'] },
    { id: 'q1', text: 'คำถาม: ไฟล์ .locked ใน /srv/share มีกี่ไฟล์ (find ... -name "*.locked" | wc -l)', check: { type: 'answer', accept: [String(locked.length)] }, hints: ['find /srv/share -name "*.locked" | wc -l', 'ใส่เครื่องหมายคำพูดครอบ *.locked', 'find /srv/share -name "*.locked" | wc -l'] },
    { id: 'q2', text: 'คำถาม: บัญชีใดมีจำนวนเหตุการณ์ใน audit.log มากที่สุด (awk -F"|" ... ระวัง: อาจไม่ใช่ตัวร้าย)', check: { type: 'answer', accept: [topUser[0]] }, hints: ['ฟิลด์แรกคือ "เวลา เครื่อง smbd_audit: user" — ตัดด้วย awk -F": " หรือ cut', "awk -F'|' '{print $1}' ไฟล์ | awk '{print $NF}' | sort | uniq -c | sort -rn | head", 'บัญชีบริการสำรองข้อมูลอ่านทุกไฟล์ตอนตี 1'] },
    { id: 'q3', text: 'คำถาม: บัญชีใดทำ rename มากที่สุด (กรองบรรทัดที่มี |rename| ก่อน)', check: { type: 'answer', accept: [topRen[0]] }, hints: ["awk -F'|' '$3==\"rename\"' ไฟล์ (ฟิลด์ที่ 3 คือชนิดการกระทำ)", 'นับต่อบัญชีเหมือน q2 (user คือคำสุดท้ายของฟิลด์ที่ 1)', 'ดูอันดับสอง (wipa) ด้วย แล้วเทียบว่าปลายทางลงท้าย .locked หรือไม่ (q4, q8)'] },
    { id: 'q4', text: 'คำถาม: บัญชีใดเปลี่ยนชื่อไฟล์เป็น .locked (กรอง rename ที่ลงท้าย .locked)', check: { type: 'answer', accept: ['acc-nok'] }, hints: ['grep rename ไฟล์ | grep locked | head', 'ดูชื่อหลัง smbd_audit:', 'บัญชีที่ไม่ใช่พนักงานปกติ'] },
    { id: 'q5', text: 'คำถาม: IP ต้นทางของบัญชีนั้นคืออะไร (พนักงาน nok ปกติใช้ 10.0.0.37)', check: { type: 'answer', accept: [AIP] }, hints: ['grep acc-nok ไฟล์ | head -n 3', 'ฟิลด์ที่ 2 หลังชื่อ user', 'เครื่องนี้ไม่ใช่เครื่องปกติของ nok'] },
    { id: 'q6', text: 'คำถาม: การเข้ารหัส (rename เป็น .locked) เริ่มเวลา HH:MM:SS', check: { type: 'answer', accept: [firstLocked] }, hints: ['grep locked ไฟล์ | head -n 1', 'ดูเวลาต้นบรรทัด (คอลัมน์ที่ 3)', 'รูปแบบ HH:MM:SS'] },
    { id: 'q7', text: 'คำถาม: ก่อนเริ่มเข้ารหัส บัญชีนั้น "อ่าน" (read) ไฟล์ไปกี่ครั้ง (นับ read จาก acc-nok)', check: { type: 'answer', accept: [String(atkReads)] }, hints: ["awk -F'|' '$3==\"read\"' ไฟล์ | grep -c acc-nok", 'กรองฟิลด์ที่ 3 เป็น read แล้วนับบรรทัดที่มี acc-nok', 'ตีความ: ถ้าอ่านทุกไฟล์ก่อนเข้ารหัส ต้องสมมติว่าข้อมูลถูกคัดลอกออก (double extortion, PDPA B9-08)'] },
    { id: 'q8', text: 'คำถาม: wipa เปลี่ยนชื่อไฟล์ 40 ครั้งตอนบ่ายเป็นการโจมตีหรือไม่ (ตอบ ใช่ หรือ ไม่ใช่)', check: { type: 'answer', accept: ['ไม่ใช่', 'ไม่', 'no'] }, hints: ['ดูชื่อปลายทางว่าลงท้าย .locked ไหม', 'grep wipa ไฟล์ | head', 'เปลี่ยนเป็น final-... ใน sales ด้วยเครื่องปกติ 10.0.0.29'] },
    { id: 'q9', text: 'คำถาม: ควรกู้คืนจาก backup รุ่นวันที่ใด (ตอบ YYYY-MM-DD) — ตรวจเนื้อไฟล์ใน /backup ก่อน', check: { type: 'answer', accept: ['2026-12-04'] }, hints: ['ls /backup/*/finance | head', 'เปิดไฟล์จาก backup ทั้งสองรุ่นด้วย head', 'รุ่น 12-05 ทำหลังเหตุ ไฟล์เป็น .locked เหมือนกัน — สำรองของที่เสียแล้ว'] },
    { id: 't1', text: 'กักกัน 1/4: ตัดเครื่องต้นทางออกจากเซิร์ฟเวอร์ (sudo ufw enable; sudo ufw deny from IP ของเครื่องที่ติด)', check: { type: 'fwBlocksIn', ip: AIP }, hints: ['ufw deny from IP', 'ต้องมี sudo และ ufw enable ก่อน', `sudo ufw enable && sudo ufw deny from ${AIP}`] },
    { id: 't2', text: 'กักกัน 2/4: ลบโน้ตค่าไถ่ /srv/share/finance/README_RESTORE.txt และ /srv/share/hr/README_RESTORE.txt (เก็บสำเนาไว้เป็นหลักฐานใน /home/somchai ก่อนลบ: cp ... แล้ว rm)', check: { type: 'ranSeq', res: ['cp\\s+.*README_RESTORE\\.txt\\s+/home/somchai', 'rm\\s+.*README_RESTORE\\.txt'] }, hints: ['เก็บหลักฐานก่อนลบ (B5-02)', 'sudo cp /srv/share/finance/README_RESTORE.txt /home/somchai/ แล้ว sudo rm ทั้งสองไฟล์', 'sudo cp /srv/share/finance/README_RESTORE.txt /home/somchai/note-finance.txt'] },
    { id: 't3', text: 'กู้คืน 1/2: คืน /srv/share/finance/q3-report.xlsx จาก backup รุ่นที่สะอาด', check: { type: 'fileHas', path: '/srv/share/finance/q3-report.xlsx', all: ['^CLEAN-FINANCE: q3-report\\.xlsx'] }, hints: ['cp จาก /backup/2026-12-04/finance/', 'ต้องใช้ sudo เพราะแชร์เป็นของ root:smbusers (แต่ somchai อยู่กลุ่ม smbusers เขียนได้)', 'cp /backup/2026-12-04/finance/q3-report.xlsx /srv/share/finance/'] },
    { id: 't4', text: 'กู้คืน 2/2: คืน /srv/share/hr/payroll.xlsx จาก backup รุ่นที่สะอาด', check: { type: 'fileHas', path: '/srv/share/hr/payroll.xlsx', all: ['^CLEAN-HR: payroll\\.xlsx'] }, hints: ['รุ่น 2026-12-04', 'cp ไปยังโฟลเดอร์ hr', 'cp /backup/2026-12-04/hr/payroll.xlsx /srv/share/hr/'] },
  ],
  debrief: `สรุปเหตุ: บัญชี ${AT} (ที่ไม่ใช่พฤติกรรมปกติของ nok = 10.0.0.37) จากเครื่อง ${AIP} เชื่อมต่อแชร์ 01:31:50 แล้ว อ่านไฟล์ทั้ง ${atkReads} ไฟล์ใน finance และ hr (01:32-02:05) → เริ่มเขียนทับ+เปลี่ยนชื่อเป็น .locked ตอน ${firstLocked} จน ${locked.length} ไฟล์ใน ~3 นาที → วางโน้ตค่าไถ่ในสองโฟลเดอร์ ตัวหลอก: svc-backup (10.0.0.30) มีเหตุการณ์มากสุด (${topUser[1]}) เพราะงานสำรองอ่านทุกไฟล์ตี 1; wipa (10.0.0.29) rename 40 ครั้งเป็นงานปกติใน sales (ลงท้าย final-… ไม่มี .locked) บทเรียน: (1) ตัวชี้วัด "อ่านจำนวนมากแล้วตามด้วย write+rename .locked ติดกัน จากเครื่อง/บัญชีที่ไม่ใช่ปกติ" ดังได้ตั้งแต่ 01:32 (ก่อนเข้ารหัส ~38 นาที) ถ้ามีกฎ (B9-06) (2) การอ่านทุกไฟล์ก่อนเข้ารหัสบ่งว่าอาจมีการขโมยข้อมูล = เหตุข้อมูลส่วนบุคคล ต้องประเมินแจ้งตาม PDPA (B9-08) แม้กู้ไฟล์ได้ (3) backup 12-05 ถูกทำตอนตี 3 หลังเข้ารหัส เนื้อเป็นไฟล์ที่เสียแล้ว — กู้จาก 12-04 เท่านั้น และควรมี retention หลายรุ่น+ทดสอบกู้จริง (B9-07) (4) กักกันเครื่องต้นทางโดยไม่ปิด smbd ทั้งหมด เพื่อให้แผนกอื่นยังทำงานได้ ขั้นต่อไปในเหตุจริง: เก็บหลักฐานเครื่อง ${AIP} (B5-02/04) หาทางเข้า (ฟิชชิง/RDP/รหัสที่รั่วของ acc-nok), เปลี่ยนรหัส acc-nok, ตรวจเครื่องอื่นหา IOC, กู้ไฟล์ทั้งหมดตามลำดับความสำคัญ และเขียนรายงาน (B5-08)`,
}
fs.writeFileSync(OUT, JSON.stringify(lab))
console.log('wrote', OUT, fs.statSync(OUT).size, 'bytes; fs entries', lab.files.length)
