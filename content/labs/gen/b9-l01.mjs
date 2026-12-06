// สร้าง lab B9-L01 "คีย์คลาวด์รั่ว → ขุดเหรียญ" — cloud audit log สังเคราะห์ (รูปแบบ ts|principal|keyid|ip|api|target|region|result)
// รัน: node content/labs/gen/b9-l01.mjs  (ข้อมูลทั้งหมดสังเคราะห์ ไม่เกี่ยวกับบัญชีคลาวด์จริง)
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
const OUT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../B9-L01.json')
let seed = 20261209
const rnd = () => { seed |= 0; seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296 }
const ri = (a, b) => a + Math.floor(rnd() * (b - a + 1))
const pick = (a) => a[Math.floor(rnd() * a.length)]
const pad = (n) => String(n).padStart(2, '0')
const hms = (h, m, s) => h * 3600 + m * 60 + s
const ts = (t) => `2026-12-05T${pad(Math.floor(t / 3600))}:${pad(Math.floor(t / 60) % 60)}:${pad(t % 60)}Z`
const ev = []
const E = (t, who, key, ip, api, target, region, res) => ev.push({ t: Math.min(86399, t), line: `${ts(Math.min(86399, t))}|${who}|${key}|${ip}|${api}|${target}|${region}|${res}` })
const READ = ['DescribeInstances', 'ListBuckets', 'GetObject', 'DescribeSecurityGroups', 'GetMetricData', 'ListFunctions', 'DescribeVolumes']
const R = 'ap-southeast-1'
// ผู้ใช้ปกติ + บทบาทอัตโนมัติ
const people = [['anan', 'AKIAEXAMPLEANAN0001', '203.0.113.10'], ['orn', 'AKIAEXAMPLEORN00002', '203.0.113.10'], ['dev-tom', 'AKIAJ5EXAMPLEKEYTOM', '203.0.113.10'], ['nida', 'AKIAEXAMPLENIDA0004', '203.0.113.11']]
for (const [u, k, ip] of people) for (let i = 0; i < ri(60, 110); i++) E(ri(hms(8, 0, 0), hms(19, 0, 0)), u, k, ip, pick(READ), pick(['i-0a1', 'shop-assets', 'shop-logs', 'sg-web', 'fn-resize']), R, 'Success')
for (let i = 0; i < 288; i++) E(i * 300 + ri(0, 20), 'role/lambda-nightly', 'ASIAEXAMPLELAMBDA', '10.1.0.5', pick(['GetObject', 'PutObject']), 'shop-reports', R, 'Success')
// ตัวหลอก 1: สแกนเนอร์ความปลอดภัยของบริษัท (read-only) ปริมาณสูงสุด
for (let i = 0; i < 650; i++) E(hms(2, 0, 0) + i * 6, 'role/sec-audit', 'ASIAEXAMPLESECAUD', '10.1.0.9', pick(['DescribeInstances', 'ListBuckets', 'DescribeSecurityGroups', 'ListUsers', 'GetAccountSummary']), '*', pick([R, 'us-east-1', 'eu-west-1']), 'Success')
// ตัวหลอก 2: CI สร้างเครื่องเล็กตามปกติ (RunInstances ที่ชอบธรรม)
for (const t of [hms(10, 5, 0), hms(14, 30, 0), hms(16, 45, 0)]) for (let i = 0; i < 3; i++) E(t + i, 'role/ci-deploy', 'ASIAEXAMPLECIDEPLY', '203.0.113.50', 'RunInstances', 't3.small', R, 'Success')
// ---- ผู้โจมตี: คีย์ของ dev-tom ถูกใช้จาก 198.51.100.77 (ไม่ใช่ IP สำนักงาน)
const ATK = '198.51.100.77', KEY = 'AKIAJ5EXAMPLEKEYTOM'
const T0 = hms(4, 12, 9); let k = 0
const A = (api, target, region, res = 'Success', dt = 6) => { E(T0 + k, 'dev-tom', KEY, ATK, api, target, region, res); k += dt + ri(0, 4) }
A('GetCallerIdentity', '-', 'us-east-1'); A('ListBuckets', '-', R); A('ListUsers', '-', R); A('ListAttachedUserPolicies', 'dev-tom', R)
for (const api of ['GetAccountSummary', 'ListRoles', 'DescribeInstances']) A(api, '-', R, pick(['Success', 'AccessDenied']))
for (let i = 0; i < 6; i++) A(pick(['DeleteBucket', 'PutBucketPolicy', 'GetSecretValue', 'CreateLoginProfile']), pick(['shop-backups', 'prod/db-password']), R, 'AccessDenied', 3)
A('GetObject', 's3://shop-backups/db-dump-2026-12-04.sql.gz', R)
A('CreateUser', 'backup-svc2', R); A('AttachUserPolicy', 'backup-svc2:AdministratorAccess', R); A('CreateAccessKey', 'backup-svc2', R)
A('StopLogging', 'trail/main-trail', R)  // ปิด CloudTrail (ทำลายหลักฐาน)
const regions = ['us-east-1', 'ap-southeast-1', 'eu-west-1', 'us-west-2']
let n = 0; for (const rg of regions) for (let i = 0; i < 10; i++) { E(T0 + k + 40 + n * 3, 'backup-svc2', 'AKIAEVILNEWKEYSVC2', ATK, 'RunInstances', 'p3.8xlarge', rg, 'Success'); n++ }
ev.sort((a, b) => a.t - b.t)
const log = ev.map((e) => e.line).join('\n') + '\n'
const Ls = log.split('\n').filter(Boolean)
const f = (l) => l.split('|')
const byWho = {}; Ls.forEach((l) => { const w = f(l)[1]; byWho[w] = (byWho[w] ?? 0) + 1 })
const top = Object.entries(byWho).sort((a, b) => b[1] - a[1])[0]
const nonOffice = Ls.filter((l) => f(l)[1] === 'dev-tom' && f(l)[3] !== '203.0.113.10')
const first = f(nonOffice[0])[0].slice(11, 19)
const denied = nonOffice.filter((l) => f(l)[7] === 'AccessDenied').length
const gpu = Ls.filter((l) => f(l)[4] === 'RunInstances' && f(l)[5] === 'p3.8xlarge').length
const runLegit = Ls.filter((l) => f(l)[4] === 'RunInstances' && f(l)[5] === 't3.small').length
console.log({ lines: Ls.length, top, atkEvents: nonOffice.length + gpu, first, denied, gpu, runLegit })
const lab = {
  id: 'B9-L01', module: 'B9', level: 'กลาง-ยาก', minutes: 50, learner: 'somchai',
  title: 'คีย์คลาวด์รั่วแล้วถูกใช้ขุดเหรียญ (วิเคราะห์ audit log → กักกัน → แก้ policy)',
  story: 'บิลคลาวด์ของวันนี้พุ่งผิดปกติ ผู้ดูแลระบบ (somchai) ได้ audit log การเรียก API ทั้งวัน (/home/somchai/cloud-audit.log รูปแบบ เวลา|ผู้เรียก|key|IP|API|เป้าหมาย|region|ผล) ~' + Ls.length + ' บรรทัด ผสมพนักงาน 4 คน บทบาทอัตโนมัติ สแกนเนอร์ความปลอดภัยของบริษัท (ปริมาณสูงสุดแต่เป็นของจริง) CI ที่สร้างเครื่องเล็กตามปกติ และการใช้คีย์ที่รั่ว ข้อมูลทั้งหมดสังเคราะห์ ไม่เกี่ยวกับบัญชีคลาวด์จริง ตอบคำถามจากข้อมูล แล้วเขียนแผนกักกัน และแก้ policy ที่กว้างเกิน (/home/somchai/iam/ci-policy.json)',
  host: 'ops-laptop', login: false, uptime: '2 days', nextPid: 3000,
  groups: { somchai: 1000 }, users: { somchai: { uid: 1000, primary: 'somchai', groups: [], home: '/home/somchai' } },
  passwords: { somchai: 'Admin#2026', root: 'not-given' }, start: { user: 'somchai', cwd: '/home/somchai' },
  files: [
    { path: '/home/somchai', type: 'd', owner: 'somchai', mode: '750' },
    { path: '/home/somchai/cloud-audit.log', owner: 'somchai', mode: '640', content: log },
    { path: '/home/somchai/iam', type: 'd', owner: 'somchai', mode: '750' },
    { path: '/home/somchai/iam/ci-policy.json', owner: 'somchai', mode: '644', content: '{\n  "Version": "2012-10-17",\n  "Statement": [\n    {\n      "Effect": "Allow",\n      "Action": "*",\n      "Resource": "*"\n    }\n  ]\n}\n' },
    { path: '/home/somchai/notes.txt', owner: 'somchai', mode: '644', content: 'คีย์ปกติของ dev-tom ใช้จาก IP สำนักงาน 203.0.113.10 เท่านั้น\nคอลัมน์: เวลา|ผู้เรียก|key|IP|API|เป้าหมาย|region|ผล\n' },
  ],
  processes: [{ pid: 1, user: 'root', cmd: '/sbin/init', cpu: 0, mem: 0.3, ppid: 0, stat: 'Ss', start: 'Dec03', time: '0:10', vsz: 168000, rss: 11800 }],
  services: [], journal: [], crontabs: { somchai: '' }, last: ['somchai  pts/0        192.168.1.20     Sat Dec  5 06:40   still logged in'], who: ['somchai pts/0        2026-12-05 06:40 (192.168.1.20)'],
  goals: [
    { id: 'g1', text: 'ดูรูปแบบ log: head -n 5 cloud-audit.log', check: { type: 'ran', re: '^head\\s.*cloud-audit\\.log' }, hints: ['head -n 5 ไฟล์', 'ไฟล์อยู่ใน home', 'head -n 5 cloud-audit.log'] },
    { id: 'q1', text: 'คำถาม: ผู้เรียกใดมีเหตุการณ์มากที่สุดทั้งวัน (ฟิลด์ที่ 2; ใช้ awk -F"|")', check: { type: 'answer', accept: [top[0]] }, hints: ["awk -F'|' '{print $2}' ไฟล์ | sort | uniq -c | sort -rn | head", 'ฟิลด์ที่ 2 คือผู้เรียก', 'ดูว่าเป็นคนหรือระบบ — อย่าเพิ่งสรุปว่าเป็นผู้โจมตี'] },
    { id: 'q2', text: 'คำถาม: IP ใดที่ dev-tom ไม่ได้ใช้ตามปกติ (ปกติ 203.0.113.10) — ตอบ IP ที่ใช้ key ของ dev-tom', check: { type: 'answer', accept: [ATK] }, hints: ["grep dev-tom ไฟล์ | awk -F'|' '{print $4}' | sort | uniq -c", 'เปรียบเทียบ IP ที่ปรากฏ', 'IP ที่ไม่ใช่สำนักงาน'] },
    { id: 'q3', text: 'คำถาม: การใช้ key ที่รั่วครั้งแรกเวลาใด (HH:MM:SS UTC) จาก IP นั้น', check: { type: 'answer', accept: [first] }, hints: [`grep ${ATK} ไฟล์ | head -n 1`, 'เวลาอยู่ฟิลด์แรก รูปแบบ ...T04:12:09Z', 'ตัดเอาส่วนเวลา'] },
    { id: 'q4', text: 'คำถาม: จาก IP นั้น มีการเรียกที่ถูกปฏิเสธ (AccessDenied) กี่ครั้งก่อนจะเจอทางสำเร็จ (นับเฉพาะ key ของ dev-tom)', check: { type: 'answer', accept: [String(denied)] }, hints: [`grep ${ATK} ไฟล์ | grep dev-tom | grep -c AccessDenied`, 'AccessDenied อยู่ฟิลด์ผล', 'ผู้โจมตีลองสิทธิ์ที่ตัวเองไม่มี'] },
    { id: 'q5', text: 'คำถาม: ผู้โจมตีสร้างผู้ใช้ใหม่ชื่ออะไร (API CreateUser)', check: { type: 'answer', accept: ['backup-svc2'] }, hints: ['grep CreateUser ไฟล์', 'ดูฟิลด์เป้าหมาย', 'ชื่อพยายามเลียนแบบงานสำรอง'] },
    { id: 'q6', text: 'คำถาม: ผู้โจมตีทำให้ audit ตาบอดด้วย API ใด (ตอบชื่อ API)', check: { type: 'answer', accept: ['stoplogging'] }, hints: ['grep -i logging ไฟล์', 'API ที่ปิดการบันทึกของ trail', 'StopLogging'] },
    { id: 'q7', text: 'คำถาม: ผู้โจมตีสร้างเครื่องขนาดใหญ่ (p3.8xlarge) กี่เครื่อง', check: { type: 'answer', accept: [String(gpu)] }, hints: ['grep -c p3.8xlarge ไฟล์', 'นับบรรทัด RunInstances ขนาด p3.8xlarge', `grep -c p3.8xlarge cloud-audit.log`] },
    { id: 'q8', text: 'คำถาม: ผู้โจมตีสร้างเครื่องใน region ได้กี่ region (ไม่ซ้ำ) — เครื่องมือสแกน region เดียวอาจพลาด', check: { type: 'answer', accept: ['4'] }, hints: ["grep p3.8xlarge ไฟล์ | awk -F'|' '{print $7}' | sort -u | wc -l", 'ฟิลด์ที่ 7 คือ region', 'นับค่าไม่ซ้ำ'] },
    { id: 'q9', text: 'คำถาม: ผู้โจมตีอ่านไฟล์อะไรจาก S3 ที่น่ากังวลที่สุด (ตอบชื่อไฟล์ db-dump...)', check: { type: 'answer', accept: ['db-dump-2026-12-04.sql.gz'] }, hints: ['grep GetObject ไฟล์ | grep ' + ATK, 'ดูฟิลด์เป้าหมาย', 'ไฟล์ dump ฐานข้อมูล = เหตุข้อมูลส่วนบุคคลที่ต้องประเมิน PDPA (B9-08)'] },
    { id: 'q10', text: 'คำถาม: CI (role/ci-deploy) สร้าง t3.small 9 เครื่องในวันนี้เป็นการโจมตีหรือไม่ (ตอบ ใช่ หรือ ไม่ใช่)', check: { type: 'answer', accept: ['ไม่ใช่', 'ไม่', 'no'] }, hints: ['grep ci-deploy ไฟล์', 'ดู IP/ขนาดเครื่อง/เวลา เทียบกับ p3.8xlarge', 'เป็นบทบาทอัตโนมัติจาก IP ของบริษัท ขนาดเล็ก ในเวลางาน'] },
    { id: 't1', text: 'แก้ policy: /home/somchai/iam/ci-policy.json มี "Action": "*" (สิทธิ์ผู้ดูแลเต็ม) ต้องไม่มีเหลืออยู่ และให้มีสิทธิ์เจาะจง เช่น ec2:RunInstances', check: { type: 'fileHas', path: '/home/somchai/iam/ci-policy.json', all: ['ec2:RunInstances'] }, hints: ['เขียนไฟล์ใหม่ด้วย echo', 'ใช้ Action เจาะจง (ec2:RunInstances) และจำกัด Resource', "echo '{\"Statement\":[{\"Effect\":\"Allow\",\"Action\":[\"ec2:RunInstances\"],\"Resource\":\"arn:aws:ec2:ap-southeast-1:*:instance/*\"}]}' > iam/ci-policy.json"] },
    { id: 't2', text: 'ตรวจ: ใน ci-policy.json ต้องไม่มี "Action": "*" เหลืออยู่', check: { type: 'noText', path: '/home/somchai/iam/ci-policy.json', text: '"Action": "*"' }, hints: ['ไฟล์เดิมมี "Action": "*"', 'ไฟล์ใหม่ไม่ควรมีข้อความนี้', 'เขียนทับทั้งไฟล์ (t1)'] },
    { id: 't3', text: 'แผนกักกัน: เขียน /home/somchai/actions.txt ให้ระบุอย่างน้อย: ปิดใช้งาน key AKIAJ5EXAMPLEKEYTOM (deactivate), ลบผู้ใช้ backup-svc2, terminate เครื่อง p3.8xlarge, และเปิด CloudTrail ใหม่ (StartLogging)', check: { type: 'fileHas', path: '/home/somchai/actions.txt', all: ['AKIAJ5EXAMPLEKEYTOM', '[Dd]eactivate', 'backup-svc2', '[Tt]erminate', '[Ss]tart[Ll]ogging'] }, hints: ['เขียนเป็นบรรทัดสั้นๆ ทีละขั้น', 'ลำดับสำคัญ: ปิดคีย์ก่อน แล้วลบผู้ใช้/คีย์ที่ผู้โจมตีสร้าง แล้วหยุดเครื่อง แล้วเปิด log', 'echo "1 deactivate AKIAJ5EXAMPLEKEYTOM" >> actions.txt ฯลฯ'] },
  ],
  debrief: `สรุปเหตุ: key ของ dev-tom (AKIAJ5…) ที่ปกติใช้จากสำนักงาน 203.0.113.10 ถูกใช้จาก ${ATK} ตอน ${first} UTC → สำรวจ (GetCallerIdentity, List*) พร้อม AccessDenied ${denied} ครั้งตอนลองสิ่งที่สิทธิ์ไม่พอ → อ่าน s3://shop-backups/db-dump-2026-12-04.sql.gz (ข้อมูลส่วนบุคคลอาจรั่ว → PDPA B9-08) → สร้างผู้ใช้ backup-svc2 + AdministratorAccess + access key ใหม่ (persistence) → StopLogging ปิด CloudTrail (ทำลายหลักฐาน) → สร้าง p3.8xlarge ${gpu} เครื่องใน 4 region (ขุดเหรียญ ทำให้บิลพุ่ง) ตัวหลอก: ${top[0]} (${top[1]} เหตุการณ์ สูงสุด) คือสแกนเนอร์ความปลอดภัยของบริษัทอ่านอย่างเดียว; ci-deploy สร้าง t3.small ${runLegit} เครื่องเป็นงานปกติ; ผู้ใช้อื่นเรียกจาก IP สำนักงาน บทเรียน: (1) key ถาวรรั่วได้ ใช้ role/อายุสั้น+MFA (B9-05, B8-08) (2) กฎ "key ถูกใช้จาก IP ใหม่", "CreateUser+AttachUserPolicy Admin", "StopLogging" จะดังภายใน ~1 นาทีแรก (B6-05) (3) ต้องส่ง audit log ออกนอกบัญชีทันที ให้ StopLogging ไม่ทำให้ตาบอด (B2-07) (4) ตั้ง budget alert และกำหนดเพดาน region/ประเภทเครื่องด้วย policy (5) ci-policy.json ที่เป็น Action:* คือสาเหตุให้ความเสียหายกว้าง ลำดับตอบสนองจริง: deactivate key ก่อน → ลบ backup-svc2 และ key ของมัน → terminate เครื่องทุก region → StartLogging → ตรวจทรัพยากรอื่นที่สร้าง/แก้ (Lambda, role, snapshot) → รีเซ็ตข้อมูลรับรองที่อยู่ใน dump → แจ้ง PDPA ตามการประเมิน → รายงาน (B9-02)`,
}
fs.writeFileSync(OUT, JSON.stringify(lab))
console.log('wrote', OUT, fs.statSync(OUT).size, 'bytes')
