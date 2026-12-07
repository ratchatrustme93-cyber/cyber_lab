// ยกระดับ A1-L01 และ A1-L02 (อ่านจาก gen/base/*.base.json) เติมไฟล์/ล็อกปกติ + ตัวหลอก แล้วคำนวณเฉลยใหม่
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
const D = path.dirname(fileURLToPath(import.meta.url))
let seed = 20261215
const rnd = () => { seed |= 0; seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296 }
const ri = (a, b) => a + Math.floor(rnd() * (b - a + 1))
const pick = (a) => a[Math.floor(rnd() * a.length)]
const pad = (n) => String(n).padStart(2, '0')
const load = (n) => JSON.parse(fs.readFileSync(path.join(D, 'base', n + '.base.json'), 'utf8'))
const G = (lab, id) => lab.goals.find((g) => g.id === id)
const SYS = ['daemon:x:1:1:daemon:/usr/sbin:/usr/sbin/nologin', 'bin:x:2:2:bin:/bin:/usr/sbin/nologin', 'sys:x:3:3:sys:/dev:/usr/sbin/nologin', 'sync:x:4:65534:sync:/bin:/bin/sync', 'games:x:5:60:games:/usr/games:/usr/sbin/nologin', 'man:x:6:12:man:/var/cache/man:/usr/sbin/nologin', 'lp:x:7:7:lp:/var/spool/lpd:/usr/sbin/nologin', 'mail:x:8:8:mail:/var/mail:/usr/sbin/nologin', 'news:x:9:9:news:/var/spool/news:/usr/sbin/nologin', 'uucp:x:10:10:uucp:/var/spool/uucp:/usr/sbin/nologin', 'proxy:x:13:13:proxy:/bin:/usr/sbin/nologin', 'list:x:38:38:Mailing List Manager:/var/list:/usr/sbin/nologin', 'irc:x:39:39:ircd:/run/ircd:/usr/sbin/nologin', '_apt:x:42:65534::/nonexistent:/usr/sbin/nologin', 'nobody:x:65534:65534:nobody:/nonexistent:/usr/sbin/nologin', 'systemd-network:x:998:998:systemd Network Management:/:/usr/sbin/nologin', 'systemd-resolve:x:997:997:systemd Resolver:/:/usr/sbin/nologin', 'messagebus:x:100:104::/nonexistent:/usr/sbin/nologin', 'sshd:x:101:65534::/run/sshd:/usr/sbin/nologin', 'postfix:x:102:105::/var/spool/postfix:/usr/sbin/nologin', 'mysql:x:103:106:MySQL Server:/nonexistent:/bin/false', 'ntp:x:104:107::/nonexistent:/usr/sbin/nologin', 'redis:x:105:108::/var/lib/redis:/usr/sbin/nologin']
const ph = () => `<?php // ${pick(['cart', 'order', 'user', 'mail', 'search'])} helper ${ri(1, 999)}\nfunction f${ri(1, 9999)}() { return ${ri(1, 99)}; }\n`
// ================= A1-L01 =================
{
  const lab = load('A1-L01')
  const pw = lab.files.find((f) => f.path === '/etc/passwd'); const lines = pw.content.split('\n').filter(Boolean)
  const merged = [lines[0], ...SYS, ...lines.slice(1)]; pw.content = merged.join('\n') + '\n'
  const dirs = ['/home/somchai/projects', '/home/somchai/projects/shop', '/home/somchai/projects/shop/src', '/home/somchai/projects/shop/docs', '/home/somchai/backup', '/home/somchai/Downloads']
  for (const d of dirs) lab.files.push({ path: d, type: 'd', owner: 'somchai', group: 'somchai', mode: '755' })
  for (let i = 0; i < 90; i++) lab.files.push({ path: `${pick(dirs.slice(1))}/${pick(['index', 'cart', 'order', 'notes', 'todo', 'report', 'util'])}-${i}.${pick(['php', 'js', 'txt', 'md'])}`, owner: 'somchai', group: 'somchai', mode: pick(['644', '644', '644', '664', '600']), content: ph() })
  // world-writable จริง 4 ไฟล์ (เพิ่มจาก .env เดิม) + ตัวหลอก: ไฟล์ 664 (กลุ่มเขียนได้ ไม่ใช่ใครก็ได้) และโฟลเดอร์ 777 ที่ find -type f ไม่นับ
  for (const p of ['/home/somchai/projects/shop/src/tmp-upload.php', '/home/somchai/projects/shop/docs/shared-notes.txt', '/home/somchai/backup/restore.sh', '/home/somchai/Downloads/setup.sh']) lab.files.push({ path: p, owner: 'somchai', group: 'somchai', mode: pick(['666', '777']), content: '# placeholder\n' })
  lab.files.push({ path: '/home/somchai/Downloads/open-folder', type: 'd', owner: 'somchai', group: 'somchai', mode: '777' })
  lab.files.push({ path: '/home/somchai/.env.example', owner: 'somchai', group: 'somchai', mode: '644', content: 'DB_USER=\nDB_PASS=\n' })
  const ww = lab.files.filter((f) => f.type !== 'd' && f.path.startsWith('/home/somchai') && (parseInt(f.mode, 8) & 2)).length
  console.log('A1-L01', { files: lab.files.length, passwd: merged.length, ww })
  lab.goals.push({ id: 'q2', text: 'คำถามเพิ่ม: ใน /home/somchai มีไฟล์ปกติ (ไม่นับโฟลเดอร์) ที่ใครก็เขียนได้กี่ไฟล์ (นับตอนนี้ ก่อนที่คุณจะลงมือแก้สิทธิ์อะไร เพราะการแก้ทำให้จำนวนเปลี่ยน) (find /home/somchai -type f -perm -002 | wc -l)', check: { type: 'answer', accept: [String(ww)] }, hints: ['find /home/somchai -type f -perm -002', 'ต่อท้ายด้วย | wc -l', 'โฟลเดอร์ open-folder เป็น 777 แต่ -type f ไม่นับ'] },
    { id: 'q3', text: 'คำถามเพิ่ม: ไฟล์ .env.example เป็น 644 ถือเป็นช่องโหว่หรือไม่ (ตอบ ใช่ หรือ ไม่ใช่) — ดูเนื้อหาในไฟล์', check: { type: 'answer', accept: ['ไม่ใช่', 'ไม่', 'no'] }, hints: ['cat /home/somchai/.env.example', 'ไม่มีรหัสผ่านจริง เป็นแม่แบบ', '.env จริง (666 มีรหัส) คือปัญหา แต่ .env.example เปิดอ่านได้ปกติ'] })
  lab.story += ' (เซิร์ฟเวอร์จริงมีผู้ใช้ระบบหลายสิบบัญชีและไฟล์งานจำนวนมาก ต้องแยกของจริงออกจากสิ่งที่ปกติ)'
  fs.writeFileSync(path.join(D, '../A1-L01.json'), JSON.stringify(lab))
}
// ================= A1-L02 =================
{
  const lab = load('A1-L02'); const F = (p) => lab.files.find((f) => f.path === p)
  F('/etc/passwd').content = ['root:x:0:0:root:/root:/bin/bash', ...SYS, 'somchai:x:1000:1000:Somchai:/home/somchai:/bin/bash', 'nong:x:1001:1001:Nong (sales):/home/nong:/bin/bash'].join('\n') + '\n'
  const base = F('/var/log/auth.log').content.split('\n').filter(Boolean)
  const T = (t) => `2026-12-05T${pad(Math.floor(t / 3600))}:${pad(Math.floor(t / 60) % 60)}:${pad(t % 60)}.${ri(100000, 999999)}+07:00`
  const noise = []; const N = (t, msg) => noise.push({ t, line: `${T(t)} shop-server ${msg}` })
  for (let t = 600; t < 86400; t += 600) N(t + ri(0, 20), `CRON[${ri(1000, 9999)}]: pam_unix(cron:session): session ${pick(['opened', 'closed'])} for user root(uid=0) by (uid=0)`)
  for (let i = 0; i < 40; i++) { const t = ri(8 * 3600, 18 * 3600); const u = pick(['somchai', 'nong']); N(t, `sshd[${ri(1000, 9999)}]: Accepted publickey for ${u} from 192.168.1.${ri(20, 40)} port ${ri(30000, 60000)} ssh2`); N(t + ri(60, 3000), `sudo:     ${u} : TTY=pts/0 ; PWD=/home/${u} ; USER=root ; COMMAND=${pick(['/usr/bin/apt update', '/usr/bin/systemctl status nginx', '/usr/bin/tail /var/log/syslog'])}`) }
  for (let i = 0; i < 12; i++) N(ri(8 * 3600, 18 * 3600), `sshd[${ri(1000, 9999)}]: Failed password for ${pick(['somchai', 'nong'])} from 192.168.1.${ri(20, 40)} port ${ri(30000, 60000)} ssh2`)
  // ตัวหลอก: สแกนเนอร์ภายนอก 198.51.100.77 รัวรหัส 140 ครั้ง ไม่เคยสำเร็จ
  const SC = '198.51.100.77'; for (let i = 0; i < 140; i++) N(1 * 3600 + i * 11, `sshd[${ri(1000, 9999)}]: Failed password for ${pick(['root', 'admin', 'oracle', 'postgres', 'ubuntu', 'test', 'user', 'git'])} from ${SC} port ${ri(30000, 60000)} ssh2`)
  for (let i = 0; i < 25; i++) N(ri(0, 86399), `sshd[${ri(1000, 9999)}]: Invalid user ${pick(['pi', 'ftp', 'guest', 'tomcat'])} from ${pick(['203.0.113.201', '203.0.113.202'])} port ${ri(30000, 60000)}`)
  const tOf = (l) => { const m = l.match(/T(\d\d):(\d\d):(\d\d)/); return +m[1] * 3600 + +m[2] * 60 + +m[3] }
  const all = [...base, ...noise.map((n) => n.line)].sort((a, b) => tOf(a) - tOf(b)); F('/var/log/auth.log').content = all.join('\n') + '\n'
  // ไฟล์: SUID ปกติเพิ่ม, เว็บไซต์ใหญ่ขึ้น พร้อมตัวหลอก "eval" ที่ไม่ใช่ web shell
  for (const b of ['gpasswd', 'newgrp', 'chfn', 'pkexec', 'umount', 'fusermount3', 'expiry', 'chage']) lab.files.push({ path: `/usr/bin/${b}`, owner: 'root', group: 'root', mode: '4755', content: 'ELF\n' })
  for (const b of ['cat', 'cp', 'grep', 'find', 'awk', 'sed', 'tar', 'gzip', 'sort', 'uniq']) lab.files.push({ path: `/usr/bin/${b}`, owner: 'root', group: 'root', mode: '755', content: 'ELF\n' })
  for (const d of ['/var/www/html/lib', '/var/www/html/assets', '/var/www/html/vendor']) lab.files.push({ path: d, type: 'd', owner: 'www-data', group: 'www-data', mode: '755' })
  for (let i = 0; i < 60; i++) lab.files.push({ path: `/var/www/html/${pick(['lib', 'assets', 'vendor'])}/${pick(['cart', 'order', 'mail', 'util', 'view'])}-${i}.${pick(['php', 'js', 'css'])}`, owner: 'www-data', group: 'www-data', mode: '644', content: ph() })
  lab.files.push({ path: '/var/www/html/lib/retrieval.php', owner: 'www-data', group: 'www-data', mode: '644', content: '<?php\n// document retrieval helper (no dynamic code execution here)\nfunction retrieval($id) { return $id; }\n' })
  lab.files.push({ path: '/var/www/html/assets/app.js', owner: 'www-data', group: 'www-data', mode: '644', content: '// evaluate cart total\nfunction evaluateCart(c) { return c.length; }\n' })
  const f = (l) => l
  const fails = all.filter((l) => l.includes('Failed password'))
  const byIp = {}; fails.forEach((l) => { const ip = l.match(/from (\S+) port/)[1]; byIp[ip] = (byIp[ip] ?? 0) + 1 })
  const top = Object.entries(byIp).sort((a, b) => b[1] - a[1])[0]
  console.log('A1-L02', { auth: all.length, fails: fails.length, top, files: lab.files.length })
  G(lab, 'q2').check.accept = [String(fails.length)]; G(lab, 'q3').check.accept = [top[0]]
  G(lab, 'q3').text = 'คำถาม: IP ใดล้มเหลว (Failed password) มากที่สุดในไฟล์ log'
  G(lab, 'q3').hints = ["grep Failed /var/log/auth.log | awk '{print $(NF-3)}' | sort | uniq -c | sort -rn | head", 'IP อยู่ก่อนคำว่า port ในแต่ละบรรทัด', 'เลขหน้า = จำนวนครั้ง อันดับแรกคือคำตอบ']
  G(lab, 'q4').text = 'คำถาม: IP ภายนอกที่ล็อกอินสำเร็จ (บรรทัด Accepted) ใช้ชื่อบัญชีอะไร (ตอบชื่อบัญชี)'
  G(lab, 'q4').hints = ['grep Accepted /var/log/auth.log | grep -v 192.168', 'IP ที่ไม่ขึ้นต้นด้วย 192.168 คือ IP ภายนอก', 'ชื่อบัญชีอยู่หลังคำว่า "for"']
  const i4 = lab.goals.findIndex((g) => g.id === 'q4')
  lab.goals.splice(i4, 1)  // ย้าย q4 ไปไว้หลัง q6 เพื่อให้เรียงเป็นขั้นตอน
  const q4goal = G(lab, 'q4') || null
  const orderedQ4 = { id: 'q4', text: 'คำถาม: IP ภายนอกที่ล็อกอินสำเร็จ (บรรทัด Accepted) ใช้ชื่อบัญชีอะไร (ตอบชื่อบัญชี)', check: { type: 'answer', accept: ['nong'] }, hints: ['grep Accepted /var/log/auth.log | grep -v 192.168', 'IP ที่ไม่ขึ้นต้นด้วย 192.168 คือ IP ภายนอก', 'ชื่อบัญชีอยู่หลังคำว่า for'] }
  const i3 = lab.goals.findIndex((g) => g.id === 'q3')
  lab.goals.splice(i3 + 1, 0,
    { id: 'q7', text: 'คำถาม: IP ที่ล้มเหลวมากที่สุด (จากข้อก่อนหน้า) เคยล็อกอินสำเร็จ (Accepted) หรือไม่ (ตอบ เคย หรือ ไม่เคย)', check: { type: 'answer', accept: ['ไม่เคย'] }, hints: ['grep Accepted /var/log/auth.log | grep IPที่ได้จากข้อก่อน', 'ถ้าไม่มีผลลัพธ์ = ไม่เคย', 'สแกนเนอร์ที่ไม่เคยเข้าได้ ไม่ใช่ผู้บุกที่น่ากังวลที่สุด'] },
    { id: 'q6', text: 'คำถาม: ดูบรรทัด Accepted ที่มาจากภายนอก (ไม่ใช่ 192.168.x.x) แล้วตอบว่า IP ใดคือผู้บุกจริง (ตอบเป็น IP)', check: { type: 'answer', accept: ['203.0.113.45'] }, hints: ['grep Accepted /var/log/auth.log | grep -v 192.168', 'IP ภายนอกที่ปรากฏในบรรทัด Accepted', 'ลองตามต่อด้วย grep IPนั้น /var/log/auth.log | head'] },
    orderedQ4)
  G(lab, 'q5').text = 'คำถาม: path เต็มของ web shell คืออะไร (grep -r eval อาจเจอไฟล์ที่ไม่ใช่ เช่น retrieval.php — ต้องเปิดดูเนื้อหา)'
  lab.story += ' หมายเหตุ: log และเว็บไซต์ในโจทย์นี้มีข้อมูลปกติปนอยู่เยอะ รวมถึงสแกนเนอร์ที่เข้าไม่ได้และไฟล์ที่ดูน่าสงสัยแต่ไม่ใช่ จึงต้องตรวจให้แน่ใจก่อนสรุป'
  fs.writeFileSync(path.join(D, '../A1-L02.json'), JSON.stringify(lab))
}
