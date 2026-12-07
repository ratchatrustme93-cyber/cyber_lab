// E2-L01 "ตรวจ portfolio ก่อนเผยแพร่" — ค่าลับทั้งหมดเป็นของปลอมสำหรับ lab
import { build, Q, T } from './lib.mjs'
const P = '/home/somchai/portfolio'
const note = (t) => `# ${t}\n## Goal\nฝึกอ่าน log\n## Method\nใช้ grep และ awk\n## Result\nพบเหตุการณ์ตามโจทย์\n## Lessons\nต้องดูบริบท\n`
const files = ['linux-basics', 'dns-lab', 'firewall-lab', 'phishing-triage', 'log-hunting', 'ad-audit', 'web-hardening', 'backup-restore', 'sigma-rules', 'incident-timeline'].map((n) => ({ path: `${P}/notes/${n}.md`, content: note(n) }))
const writeup = `# SSH brute force investigation
## Goal
หาว่าบัญชีใดถูกเดารหัสผ่าน
## Method
นับ Failed password ต่อ IP แล้วดู Accepted ที่ตามมา
password ของเครื่องจริงที่ใช้ทดสอบ: Winter2026!
เซิร์ฟเวอร์: db01.smile-corp.internal (10.20.30.40) ของบริษัท Smile Corp
## Result
พบ IP เดียวเดารหัสแล้วเข้าได้หนึ่งบัญชี
## Lessons
ปิด password login และใช้ key
`
files.push(
  { path: `${P}/notes/ssh-bruteforce.md`, content: writeup },
  { path: `${P}/.env`, content: 'DB_PASSWORD=FAKE-lab-only-123\nAPI_KEY=FAKEKEY_not_real_0000\n' },
  { path: `${P}/.env.example`, content: 'DB_PASSWORD=\nAPI_KEY=\n' },
  { path: `${P}/scripts/report.py`, content: 'import requests\nAPI_KEY = "FAKEKEY_not_real_1111"\n' },
  { path: `${P}/scripts/parse.py`, content: 'import sys\nprint(len(sys.stdin.readlines()))\n' },
  { path: `${P}/git-log.txt`, content: 'commit c3 "remove password file"\n  deleted: scripts/creds.txt\ncommit c2 "add helper"\n  added: scripts/creds.txt (password=FAKE-old-secret)\ncommit c1 "init"\n  added: README.md\n' },
  { path: `${P}/README.md`, content: '# Security portfolio\nlab notes\n' },
)
const W = '/home/somchai/publish/ssh-bruteforce.md'
const CLEAN = "grep -v 'Winter2026' portfolio/notes/ssh-bruteforce.md | grep -v 'smile-corp' > publish/ssh-bruteforce.md"
build({
  id: 'E2-L01', module: 'E2', level: 'กลาง', minutes: 35, host: 'my-laptop', title: 'ตรวจ Portfolio ก่อนกด Publish', dirs: [P, P + '/notes', P + '/scripts', '/home/somchai/publish'],
  story: 'คุณกำลังจะเปิด repo /home/somchai/portfolio เป็นสาธารณะ ตรวจหา secret ข้อมูลภายใน และชื่อองค์กรก่อน แล้วทำฉบับที่ปลอดภัยของ write-up ไว้ใน publish/ (ค่าลับทุกค่าใน lab เป็นของปลอม)',
  files,
  goals: [
    T('g1', 'ค้นคำว่า password ทั้ง portfolio', { type: 'ran', re: 'grep.*-r' }, ['grep -ri password portfolio', '-r ค้นทุกโฟลเดอร์ -i ไม่สนตัวพิมพ์', 'อ่านผลทีละบรรทัด']),
    Q('q1', 'สคริปต์ไฟล์ใดฝัง API key ไว้ในโค้ด (ตอบชื่อไฟล์)', 'report.py', ['grep -r API_KEY portfolio/scripts', 'ดูใน scripts/', 'ภาษา Python']),
    Q('q2', 'ไฟล์ใดใช้เป็นตัวอย่างที่เผยแพร่ได้เพราะไม่มีค่าจริง', '.env.example', ['cat portfolio/.env.example', 'ค่าหลัง = ว่าง', 'ลงท้าย example']),
    Q('q3', 'write-up ใดมีชื่อองค์กรและเครื่องภายใน (ตอบชื่อไฟล์)', 'ssh-bruteforce.md', ['grep -r internal portfolio/notes', 'ดูใน notes/', 'เกี่ยวกับ SSH']),
    Q('q4', 'commit c3 ลบไฟล์รหัสผ่านแล้ว secret หมดจากประวัติหรือไม่ (ตอบ ใช่ หรือ ไม่ใช่)', ['ไม่ใช่', 'ไม่', 'no'], ['cat portfolio/git-log.txt', 'commit c2 ยังอยู่', 'git เก็บประวัติ']),
    Q('q5', 'secret ที่เคย push ไปแล้ว ต้องทำอะไรก่อน (ตอบคำภาษาอังกฤษ)', ['rotate', 'revoke'], ['อ่านบท E2-03', 'ล้างประวัติอย่างเดียวไม่พอ', 'เปลี่ยนค่าใหม่']),
    T('t1', 'ลบ portfolio/.env ออกจากสิ่งที่จะเผยแพร่', { type: 'missing', path: P + '/.env' }, ['rm portfolio/.env', 'ของจริงให้ย้ายไปเก็บนอก repo ไม่ใช่ลบทิ้ง', 'เก็บ .env.example ไว้']),
    T('t2', 'สร้าง .gitignore ใน portfolio ให้กัน .env', { type: 'fileHas', path: P + '/.gitignore', all: ['\\.env'] }, ['echo ".env" >> portfolio/.gitignore', 'หนึ่งบรรทัดต่อหนึ่งรูปแบบ', 'ใส่ตั้งแต่ commit แรก']),
    T('t3', 'ทำฉบับเผยแพร่ publish/ssh-bruteforce.md ให้ยังมีหัวข้อ Goal, Method, Result, Lessons', { type: 'fileHas', path: W, all: ['Goal', 'Method', 'Result', 'Lessons'] }, [CLEAN, 'กรองบรรทัดที่อ่อนไหวด้วย grep -v', 'ไม่แก้ไฟล์ต้นฉบับ']),
    T('t4', 'ฉบับเผยแพร่ต้องไม่มีรหัสผ่าน', { type: 'noText', path: W, text: 'Winter2026' }, [CLEAN, 'กรองทั้งบรรทัด', 'ตรวจด้วย cat อีกครั้ง']),
    T('t5', 'ฉบับเผยแพร่ต้องไม่มีชื่อเครื่องหรือองค์กรจริง', { type: 'noText', path: W, text: 'smile' }, [CLEAN, 'บรรทัดเซิร์ฟเวอร์', 'ใช้ชื่อสมมติแทนถ้าต้องการ']),
  ],
  debrief: 'ก่อนเผยแพร่: เอา .env ออกและใส่ .gitignore; ย้าย API key ใน report.py ไปอ่านจาก environment และเปลี่ยน key ใหม่; ใช้ฉบับ sanitised ของ write-up; ประวัติ git ยังมี creds.txt จาก commit c2 จึงต้องเพิกถอนรหัสนั้นและพิจารณาสร้าง repo ใหม่จากไฟล์ที่สะอาด. การกรองด้วย grep จับได้เฉพาะคำที่เรารู้ ต้องอ่านทั้งไฟล์และใช้ตัวสแกน secret ร่วมด้วย (E2-03).',
})
