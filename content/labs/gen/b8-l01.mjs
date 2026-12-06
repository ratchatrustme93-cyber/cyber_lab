// สร้าง lab B8-L01 "หน้าสินค้าถูก SQL injection" — nginx access.log สังเคราะห์ + โค้ด PHP ที่มีช่องโหว่ให้แพตช์
// รัน: node content/labs/gen/b8-l01.mjs
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
const OUT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../B8-L01.json')
let seed = 20261208
const rnd = () => { seed |= 0; seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296 }
const ri = (a, b) => a + Math.floor(rnd() * (b - a + 1))
const pick = (a) => a[Math.floor(rnd() * a.length)]
const pad = (n) => String(n).padStart(2, '0')
const hms = (h, m, s) => h * 3600 + m * 60 + s
const stamp = (t) => `05/Dec/2026:${pad(Math.floor(t / 3600))}:${pad(Math.floor(t / 60) % 60)}:${pad(t % 60)} +0700`
const ev = []
const L = (t, ip, req, st, size, ua) => ev.push({ t: Math.min(86399, t), line: `${ip} - - [${stamp(Math.min(86399, t))}] "${req} HTTP/1.1" ${st} ${size} "-" "${ua}"` })
const UA = ['Mozilla/5.0 (Windows NT 10.0; Win64; x64) Chrome/120.0', 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_1) Safari/604.1', 'Mozilla/5.0 (X11; Linux x86_64) Firefox/121.0', 'Mozilla/5.0 (Macintosh; Intel Mac OS X 14_1) Safari/605.1']
// ---- ลูกค้าปกติ 40 IP
const cust = Array.from({ length: 40 }, (_, i) => `203.0.113.${100 + i}`)
for (const ip of cust) {
  const ua = pick(UA)
  for (let s = 0; s < ri(2, 5); s++) {
    let t = ri(hms(7, 0, 0), hms(22, 0, 0))
    L(t, ip, 'GET / ', 200, ri(2000, 3500), ua); t += ri(3, 40)
    L(t, ip, 'GET /static/app.css', 304, 0, ua); L(t + 1, ip, 'GET /static/app.js', 304, 0, ua)
    for (let k = 0; k < ri(2, 7); k++) { t += ri(5, 90); L(t, ip, `GET /products.php?id=${ri(1, 60)}`, 200, ri(1100, 5900), ua) }
    if (rnd() < 0.4) { t += 20; L(t, ip, 'GET /cart', 200, ri(1000, 2000), ua) }
    if (rnd() < 0.2) { t += 30; L(t, ip, 'POST /checkout', 302, 0, ua) }
    if (rnd() < 0.15) L(t + 5, ip, `GET /products.php?id=${ri(61, 90)}`, 404, 162, ua)
  }
}
// ตัวหลอก 1: ลูกค้าจริงค้นหาชื่อที่มีเครื่องหมายคำพูด (O'Brien) -> %27 ปรากฏใน URL แต่ไม่ใช่การโจมตี
const OB = '10.0.0.45'
for (const t of [hms(10, 15, 3), hms(10, 15, 40), hms(16, 2, 11)]) L(t, OB, "GET /search.php?q=O%27Brien+jacket", 200, ri(1800, 2400), UA[0])
// ตัวหลอก 2: Googlebot (ปริมาณคำขอสูงสุดในวัน แต่ไม่ใช่ตัวร้าย)
const BOT = '192.0.2.200'
for (let i = 0; i < 700; i++) L(hms(0, 5, 0) + i * 120 + ri(0, 40), BOT, `GET /products.php?id=${(i % 90) + 1}`, i % 90 > 60 ? 404 : 200, i % 90 > 60 ? 162 : ri(1200, 5800), 'Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)')
// monitor ภายใน
for (let i = 0; i < 288; i++) L(i * 300, '10.0.0.5', 'GET /health', 200, 15, 'UptimeMonitor/1.0')
// ตัวหลอก 3: สแกนเนอร์ทั่วไปที่ล้มเหลวทั้งหมด (404)
for (const [i, p] of ['/wp-login.php', '/.env', '/phpmyadmin/', '/admin/', '/.git/config', '/backup.zip', '/xmlrpc.php', '/config.php.bak'].entries()) for (let k = 0; k < 4; k++) L(hms(11, 40, 0) + i * 9 + k, '203.0.113.9', `GET ${p}`, 404, 162, 'Mozilla/5.0 zgrab/0.x')
// ---- ผู้โจมตีจริง 198.51.100.23 (sqlmap)
const ATK = '198.51.100.23', AUA = 'sqlmap/1.7.8#stable (https://sqlmap.org)'
const probe = ["1'", "1' OR '1'='1", "1' AND 1=1-- ", "1' AND 1=2-- ", "1' ORDER BY 1-- ", "1' ORDER BY 3-- ", "1' ORDER BY 5-- ", "1' ORDER BY 4-- ", "1' AND SLEEP(5)-- "]
const enc = (s) => encodeURIComponent(s).replace(/'/g, '%27')
const T0 = hms(3, 12, 5); let k = 0; const atk = []
const A = (req, st, size) => { const t = T0 + k * 7 + ri(0, 4); k++; L(t, ATK, req, st, size, AUA); atk.push({ t, req, st, size }) }
probe.forEach((p, i) => A(`GET /products.php?id=${enc(p)}`, i === 0 ? 500 : [200, 200, 200, 500, 200, 500, 500, 200, 200][i], i === 0 ? 540 : ri(900, 5200)))
for (let n = 1; n <= 4; n++) A(`GET /products.php?id=${enc("-1' UNION SELECT " + Array(n).fill('NULL').join(',') + '-- ')}`, n === 3 ? 200 : 500, n === 3 ? 1400 : 540)
for (const q of ['database(),user(),version()', 'table_name,2,3 FROM information_schema.tables WHERE table_schema=database()', 'column_name,2,3 FROM information_schema.columns WHERE table_name=0x7573657273']) A(`GET /products.php?id=${enc("-1' UNION SELECT " + q + '-- ')}`, 200, ri(3000, 9000))
// ขโมยตาราง users (หลายหน้า ขนาดใหญ่)
for (let off = 0; off < 6; off++) A(`GET /products.php?id=${enc("-1' UNION SELECT 1,concat(email,0x3a,pass_hash),3 FROM users LIMIT " + off * 50 + ',50-- ')}`, 200, ri(19000, 52000))
for (let i = 0; i < 60; i++) A(`GET /products.php?id=${enc("1' AND " + pick(['ASCII(SUBSTRING((SELECT pass_hash FROM users LIMIT 1),' + (i + 1) + ',1))>' + ri(32, 120), 'IF(1=1,SLEEP(3),0)']) + '-- ')}`, pick([200, 200, 500]), ri(900, 5000))
ev.sort((a, b) => a.t - b.t)
const log = ev.map((e) => e.line).join('\n') + '\n'
// ---- เฉลย
const Ls = log.split('\n').filter(Boolean)
const byIp = {}; Ls.forEach((l) => { const ip = l.split(' ')[0]; byIp[ip] = (byIp[ip] ?? 0) + 1 })
const topIp = Object.entries(byIp).sort((a, b) => b[1] - a[1])[0]
const atkL = Ls.filter((l) => l.includes('sqlmap'))
const atk200 = atkL.filter((l) => l.split('"')[2].trim().startsWith('200')).length
const atk500 = atkL.filter((l) => l.split('"')[2].trim().startsWith('500')).length
const sizes = atkL.map((l) => parseInt(l.split('"')[2].trim().split(' ')[1], 10))
const maxSize = Math.max(...sizes)
const big = atkL.filter((l) => parseInt(l.split('"')[2].trim().split(' ')[1], 10) > 15000).length
const hh = (l) => l.split('[')[1].slice(12, 20)
console.log({ lines: Ls.length, topIp, atk: atkL.length, atk200, atk500, maxSize, big, first: hh(atkL[0]), last: hh(atkL[atkL.length - 1]) })
const VULN = `<?php\n// products.php — แสดงสินค้าตามรหัส\nrequire 'config.php';\n$id = $_GET['id'];\n$sql = "SELECT id,name,price,description FROM products WHERE id = " . $id;\n$res = $db->query($sql);\n$row = $res->fetch(PDO::FETCH_ASSOC);\nif (!$row) { http_response_code(404); exit('not found'); }\necho '<h1>' . htmlspecialchars($row['name']) . '</h1>';\n`
const lab = {
  id: 'B8-L01', module: 'B8', level: 'กลาง-ยาก', minutes: 60, learner: 'somchai',
  title: 'หน้าสินค้าถูก SQL injection (ไล่ log → ประเมินความเสียหาย → แพตช์โค้ด)',
  story: 'ทีมได้รับแจ้งว่าฐานข้อมูลลูกค้าอาจรั่ว คุณ (somchai) เป็นผู้ตอบสนองเหตุบนเว็บเซิร์ฟเวอร์ นี่คือ access log ทั้งวัน (/var/log/nginx/access.log ~' + Ls.length + ' บรรทัด) ที่มีลูกค้าปกติ บอตค้นหา Google ตัวตรวจสุขภาพ สแกนเนอร์ที่ไม่ได้ผล และการโจมตีจริงอย่างน้อย 1 เหตุ ต้องแยกให้ออก ประเมินว่าข้อมูลอะไรถูกอ่าน แล้วแก้โค้ด /var/www/app/products.php ให้ปลอดภัยและกักกัน ระวัง: IP ที่คำขอมากที่สุดและคำขอที่มีเครื่องหมาย \' ไม่จำเป็นต้องเป็นผู้โจมตี',
  host: 'web01', login: false, uptime: '30 days, 2:00', nextPid: 5000,
  groups: { somchai: 1000, sudo: 27, adm: 4, 'www-data': 33 },
  users: { somchai: { uid: 1000, primary: 'somchai', groups: ['sudo', 'adm'], home: '/home/somchai' }, 'www-data': { uid: 33, primary: 'www-data', groups: [], home: '/var/www' } },
  passwords: { somchai: 'Admin#2026', root: 'not-given' },
  start: { user: 'somchai', cwd: '/home/somchai' },
  files: [
    { path: '/home/somchai', type: 'd', owner: 'somchai', mode: '750' },
    { path: '/var', type: 'd', owner: 'root', mode: '755' }, { path: '/var/log', type: 'd', owner: 'root', mode: '755' }, { path: '/var/log/nginx', type: 'd', owner: 'root', group: 'adm', mode: '750' },
    { path: '/var/log/nginx/access.log', owner: 'root', group: 'adm', mode: '640', content: log },
    { path: '/var/www', type: 'd', owner: 'root', mode: '755' }, { path: '/var/www/app', type: 'd', owner: 'root', group: 'www-data', mode: '775' },
    { path: '/var/www/app/products.php', owner: 'root', group: 'www-data', mode: '664', content: VULN },
    { path: '/var/www/app/config.php', owner: 'root', group: 'www-data', mode: '644', content: "<?php\n$db = new PDO('mysql:host=127.0.0.1;dbname=shop', 'shop_admin', 'S3cretDbPass!');\n" },
    { path: '/tmp', type: 'd', owner: 'root', mode: '1777' },
  ],
  processes: [{ pid: 1, user: 'root', cmd: '/sbin/init', cpu: 0, mem: 0.3, ppid: 0, stat: 'Ss', start: 'Nov05', time: '0:10', vsz: 168000, rss: 11800 }],
  services: [], journal: [], crontabs: { somchai: '' },
  last: ['somchai  pts/0        192.168.1.20     Sat Dec  5 06:40   still logged in'], who: ['somchai pts/0        2026-12-05 06:40 (192.168.1.20)'],
  goals: [
    { id: 'g1', text: 'ดูรูปแบบ log: head -n 5 /var/log/nginx/access.log', check: { type: 'ran', re: '^head\\s.*access\\.log' }, hints: ['head -n 5 ไฟล์', 'log อยู่ใน /var/log/nginx', 'head -n 5 /var/log/nginx/access.log'] },
    { id: 'q1', text: 'คำถาม: IP ใดส่งคำขอมากที่สุดทั้งวัน (awk \'{print $1}\' | sort | uniq -c | sort -rn)', check: { type: 'answer', accept: [topIp[0]] }, hints: ["awk '{print $1}' ไฟล์ | sort | uniq -c | sort -rn | head", 'ดู User-Agent ของ IP นั้นด้วย', 'IP อันดับหนึ่งคือ Googlebot (บอตค้นหา) ไม่ใช่ผู้โจมตี'] },
    { id: 'q2', text: 'คำถาม: IP ใดใช้เครื่องมือโจมตีฐานข้อมูล (User-Agent มีคำว่า sqlmap)', check: { type: 'answer', accept: [ATK] }, hints: ['grep sqlmap ไฟล์ | head', 'IP อยู่คอลัมน์แรก', 'อยู่ในช่วงตี 3'] },
    { id: 'q3', text: 'คำถาม: ผู้โจมตีส่งคำขอทั้งหมดกี่รายการ (บรรทัดที่มี sqlmap)', check: { type: 'answer', accept: [String(atkL.length)] }, hints: ['grep -c sqlmap ไฟล์', 'ใช้ -c นับบรรทัด', 'grep -c sqlmap /var/log/nginx/access.log'] },
    { id: 'q4', text: 'คำถาม: ในคำขอของผู้โจมตี ได้สถานะ 200 (สำเร็จ) กี่รายการ (สถานะอยู่คอลัมน์ $9 ของ awk)', check: { type: 'answer', accept: [String(atk200)] }, hints: ["grep sqlmap ไฟล์ | awk '$9==200' | wc -l", 'ใช้ $9 เป็นรหัสสถานะ', 'ลองดูด้วย 500 เพื่อเทียบ'] },
    { id: 'q5', text: 'คำถาม: การตอบกลับที่ใหญ่ที่สุดให้ผู้โจมตีมีขนาดกี่ไบต์ ($10 คือขนาด) — นี่คือหลักฐานว่าข้อมูลถูกดึงออกไป', check: { type: 'answer', accept: [String(maxSize)] }, hints: ["grep sqlmap ไฟล์ | awk '{print $10}' | sort -n | tail -n 1", 'sort -n เรียงตามตัวเลข', 'ตัวเลขใหญ่สุดคือหน้าที่ถูกยัดข้อมูลมา'] },
    { id: 'q6', text: 'คำถาม: ผู้โจมตีดึงตารางใดออกไป (ดู FROM ... ในคำขอที่ตอบ 200 และขนาดใหญ่; ตอบชื่อตาราง)', check: { type: 'answer', accept: ['users'] }, hints: ['grep sqlmap ไฟล์ | grep concat', 'URL ถูก encode: ดูคำว่า FROM+users หรือ FROM%20users', 'ตารางผู้ใช้'] },
    { id: 'q7', text: 'คำถาม: การโจมตีเริ่มเวลา HH:MM:SS (บรรทัดแรกของ sqlmap)', check: { type: 'answer', accept: [hh(atkL[0])] }, hints: ['grep sqlmap ไฟล์ | head -n 1', 'เวลาอยู่ในวงเล็บเหลี่ยม [05/Dec/2026:HH:MM:SS', 'ตัดเอาส่วนเวลา'] },
    { id: 'q8', text: 'คำถาม: คำขอที่มี %27 จาก 10.0.0.45 (ค้นหา O\'Brien) เป็นการโจมตีหรือไม่ (ตอบ ใช่ หรือ ไม่ใช่)', check: { type: 'answer', accept: ['ไม่ใช่', 'ไม่', 'no'] }, hints: ['grep 10.0.0.45 ไฟล์', 'ดู path และ User-Agent และขนาดตอบกลับ', 'ลูกค้าจริงค้นหาชื่อ O\'Brien หน้า /search.php ตอบ 200 ขนาดปกติ ไม่มี UNION/sleep'] },
    { id: 'q9', text: 'คำถาม: 203.0.113.9 ที่ลองหา /.env /wp-login.php ฯลฯ ได้ผลหรือไม่ (ดูสถานะ; ตอบ ได้ผล หรือ ไม่ได้ผล)', check: { type: 'answer', accept: ['ไม่ได้ผล', 'no'] }, hints: ['grep 203.0.113.9 ไฟล์', 'ดูคอลัมน์สถานะ ($9)', 'ทั้งหมด 404 — สแกนทั่วไปที่ไม่เจออะไร'] },
    { id: 't1', text: 'แพตช์ 1/3: แก้ /var/www/app/products.php ให้ไม่ต่อ $id เข้า SQL ตรงๆ (ใช้ prepared statement: prepare + execute) — ตัวอย่างขั้นตอนอยู่ในใบ้', check: { type: 'fileHas', path: '/var/www/app/products.php', all: ['prepare\\(', 'execute\\('] }, hints: ["เขียนไฟล์ใหม่ด้วย echo ทีละบรรทัดแล้ว cp ทับ", "บรรทัดสำคัญ: $st = $db->prepare('SELECT id,name,price,description FROM products WHERE id = ?'); $st->execute([$id]); $row = $st->fetch(PDO::FETCH_ASSOC);", "ตัวอย่างเต็ม: sed '/\\$sql =/d' /var/www/app/products.php | sed 's/\\$res = .*/$st = $db->prepare(\"SELECT id,name,price,description FROM products WHERE id = ?\"); $st->execute([$id]);/' | sed 's/\\$res->fetch/$st->fetch/' > /tmp/p.php แล้ว sudo cp /tmp/p.php /var/www/app/products.php"] },
    { id: 't2', text: 'แพตช์ 2/3: ต้องไม่มีการต่อสตริง "WHERE id = " . $id เหลืออยู่ในไฟล์ (ลบบรรทัด $sql ที่ต่อสตริงออก)', check: { type: 'noText', path: '/var/www/app/products.php', text: 'WHERE id = " . $id' }, hints: ['ลบบรรทัดที่มี $sql = ... ด้วย sed', "sed '/\\$sql =/d' ไฟล์ > /tmp/p.php", 'รวม t1 และ t2: เขียนไฟล์ใหม่ทั้งไฟล์ด้วย echo แล้ว sudo cp /tmp/p.php /var/www/app/products.php'] },
    { id: 't3', text: 'กักกัน: ปิดกั้น IP ผู้โจมตี (sudo ufw enable; sudo ufw deny from IP) — ห้ามบล็อก 192.0.2.200 (Googlebot) หรือ 10.0.0.45 (ลูกค้า)', check: { type: 'fwBlocksIn', ip: ATK }, hints: ['ufw deny from IP', 'ต้อง sudo และ ufw enable', `sudo ufw enable && sudo ufw deny from ${ATK}`] },
    { id: 't4', text: 'ลดผลกระทบ: ไฟล์ config.php มีรหัสผ่านฐานข้อมูลแต่ใครก็อ่านได้ (644) — ตั้งให้ other อ่านไม่ได้ (chmod 640)', check: { type: 'mode', path: '/var/www/app/config.php', noBits: '004' }, hints: ['ls -l /var/www/app', 'chmod ต้องใช้ sudo (เจ้าของคือ root)', 'sudo chmod 640 /var/www/app/config.php'] },
    { id: 't5', text: 'รายงาน: บันทึก IOC ลงไฟล์ /home/somchai/ioc.txt ให้มี IP ผู้โจมตีและคำว่า sqlmap และตาราง users', check: { type: 'fileHas', path: '/home/somchai/ioc.txt', all: ['198\\.51\\.100\\.23', 'sqlmap', 'users'] }, hints: ['echo ... >> ioc.txt', 'IP, User-Agent, ตารางที่ถูกดึง', 'echo "198.51.100.23 sqlmap users" > /home/somchai/ioc.txt'] },
  ],
  debrief: `สรุปเหตุ: ${ATK} ใช้ sqlmap (User-Agent ระบุเอง) ยิง ${atkL.length} คำขอเข้า /products.php?id= ระหว่าง ${hh(atkL[0])}-${hh(atkL[atkL.length - 1])}: ทดสอบ ' (500 = ข้อผิดพลาดฐานข้อมูลรั่วออกมา) → boolean/ORDER BY หาจำนวนคอลัมน์ → UNION SELECT ดึง database()/ตาราง/คอลัมน์ → ดึงตาราง users (email:pass_hash) หลายหน้า ขนาดตอบ 19-52 KB ได้ 200 รวม ${big} คำขอขนาดใหญ่ → blind/time-based ต่ออีก (SLEEP) สถานะ 200 ทั้งหมด ${atk200} รายการ ตัวหลอก: ${topIp[0]} (Googlebot, ${topIp[1]} คำขอ) ปริมาณสูงสุดแต่ปกติ; 10.0.0.45 ค้นหา O'Brien มี %27 แต่เป็นลูกค้า; 203.0.113.9 สแกน /.env ฯลฯ ได้ 404 ทั้งหมด การประเมิน: ข้อมูล email + pass_hash ของลูกค้าถูกอ่านแล้ว = เหตุข้อมูลส่วนบุคคล ต้องเริ่มกระบวนการแจ้ง PDPA (B9-08) เปลี่ยนรหัสผ่านผู้ใช้ทั้งหมด (บังคับรีเซ็ต) ตรวจว่า pass_hash ใช้ scrypt/argon2 หรืออ่อน (B8-03) ต้นเหตุ: products.php ต่อสตริง $id เข้า SQL (B8-04) แก้ด้วย prepared statement + ตรวจว่า id เป็นตัวเลข + บัญชี DB สิทธิ์ต่ำ + ไม่แสดงข้อความ error (500) ชั้นเสริม: WAF กฎ SQLi ตั้งแต่ ${hh(atkL[0])} (B8-07: ดูข้อจำกัดว่า ' เดี่ยวๆ หลุดได้) กฎ SIEM "sqlmap UA / 500 ซ้ำจาก IP เดียว / ขนาดตอบผิดปกติ" จะดังภายในไม่กี่นาที (B6-05) และ config.php ไม่ควรอ่านได้ทุกคน (B1-01) หลังกักกัน: เก็บ log เป็นหลักฐาน, ตรวจ DB log ว่ามีการเขียน/แก้ข้อมูลไหม, ตรวจ webshell/ไฟล์ใหม่, เขียนรายงาน (B5-08)`,
}
fs.writeFileSync(OUT, JSON.stringify(lab))
console.log('wrote', OUT, fs.statSync(OUT).size, 'bytes')
