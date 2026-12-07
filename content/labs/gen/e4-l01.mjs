// E4-L01 Capstone: เว็บจองคิวคลินิกถูกอัปโหลดไฟล์ต้องสงสัย — สืบ, เก็บหลักฐาน, ปิดกั้น, กำจัด, อุดช่อง, รายงาน (ไฟล์ต้องสงสัยเป็น placeholder ไม่มีโค้ดอันตราย)
import { rng, build, Q, T, clock, hms, pad } from './lib.mjs'
const { ri, pick } = rng(5401)
const BAD = '198.51.100.66', C2 = '203.0.113.200', MON = '192.0.2.15'
const web = [], sys = []
for (let i = 0; i < 4000; i++) web.push([ri(0, hms(23, 59, 0)), `10.8.${ri(0, 3)}.${ri(2, 250)} GET ${pick(['/', '/booking', '/services', '/static/app.css', '/api/slots'])} 200`])
for (let t = 0; t < hms(23, 59, 0); t += 300) web.push([t, `${MON} GET /health 200`])
for (let i = 0; i < 90; i++) web.push([hms(1, 30, 0) + i * 3, `${BAD} GET /${pick(['admin', 'backup.zip', 'wp-login.php', '.git/config', 'phpmyadmin'])}${i} 404`])
web.push([hms(1, 47, 12), `${BAD} POST /api/upload-avatar 200`])
const nshell = 14
for (let i = 0; i < nshell; i++) web.push([hms(1, 49, 0) + i * 40, `${BAD} POST /uploads/img_2041.php 200`])
for (let i = 0; i < 1500; i++) sys.push([ri(0, hms(23, 59, 0)), pick(['CRON session opened for user root', 'systemd Started session', `fw allow out dst=${MON} dport=443`, 'php-fpm pool www ready'])])
sys.push([hms(1, 52, 5), 'audit write user=www-data path=/etc/cron.d/sys-update'], [hms(1, 53, 30), 'audit write user=www-data path=/home/deploy/.ssh/authorized_keys2'])
for (let t = hms(1, 55, 0); t < hms(9, 0, 0); t += 600) sys.push([t, `fw allow out dst=${C2} dport=443`])
const fmt = (a) => a.sort((x, y) => x[0] - y[0]).map((r) => `${clock(r[0])} ${r[1]}`).join('\n') + '\n'
const shell = '/var/www/app/uploads/img_2041.php', cron = '/etc/cron.d/sys-update', key = '/home/deploy/.ssh/authorized_keys2'
const dirs = ['/var', '/var/www', '/var/www/app', '/var/log', '/etc', '/etc/cron.d', '/home/deploy', '/home/deploy/.ssh'].map((p) => ({ path: p, type: 'd', owner: 'root', mode: '755' }))
console.log({ web: web.length, sys: sys.length })
build({
  id: 'E4-L01', module: 'E4', level: 'ยาก', minutes: 90, host: 'clinic-web01', sudo: true, title: 'Capstone: รับมือเว็บคลินิกถูกบุกรุก ตั้งแต่สืบจนรายงาน', dirs: ['/home/somchai/evidence', '/home/somchai/report'],
  story: 'เว็บจองคิวของคลินิก (clinic-web01) ช้าผิดปกติเมื่อเช้า คุณคือคนแรกที่เข้าไปดู log อยู่ที่ /var/log/web-access.log และ /var/log/system.log หาว่าเข้ามาทางไหน ทิ้งอะไรไว้ แล้วจัดการตามลำดับ: เก็บหลักฐาน → ปิดกั้น → กำจัด → อุดช่อง → รายงาน ระวังของปกติที่ห้ามแตะ',
  files: [
    ...dirs,
    { path: '/var/www/app/uploads', type: 'd', owner: 'www-data', mode: '777' },
    { path: '/var/log/web-access.log', content: fmt(web), owner: 'root', mode: '644' },
    { path: '/var/log/system.log', content: fmt(sys), owner: 'root', mode: '644' },
    { path: shell, content: '<?php /* LAB-FAKE-SHELL: ไฟล์สมมติ ไม่มีโค้ดทำงาน */ ?>\n', owner: 'www-data', mode: '644' },
    { path: '/var/www/app/uploads/avatar_1001.png', content: 'PNG sample\n', owner: 'www-data' },
    { path: cron, content: '# LAB-FAKE persistence\n*/10 * * * * www-data /bin/true # beacon placeholder\n', owner: 'root' },
    { path: '/etc/cron.d/certbot', content: '# ต่ออายุใบรับรอง TLS (ทีมระบบ)\n0 3 * * * root certbot renew -q\n', owner: 'root' },
    { path: key, content: 'ssh-ed25519 AAAAC3FAKEATTACKERKEY unknown@host\n', owner: 'root' },
    { path: '/home/deploy/.ssh/authorized_keys', content: 'ssh-ed25519 AAAAC3FAKEDEPLOYKEY deploy@ci\n', owner: 'root' },
    { path: '/home/somchai/context.txt', content: `${MON} = ระบบ monitoring ของคลินิก (เรียก /health ทุก 5 นาที และรับข้อมูลจากเครื่องนี้)\nคีย์ที่อนุมัติของบัญชี deploy: deploy@ci เท่านั้น\n`, owner: 'somchai' },
  ],
  goals: [
    T('g1', 'หา IP ที่ POST เข้าเว็บ', { type: 'ran', re: 'grep.*POST' }, ['grep POST /var/log/web-access.log', 'การอัปโหลดและสั่งงานใช้ POST', 'ดู IP ที่ซ้ำ']),
    Q('q1', 'IP ของผู้โจมตีคือ', BAD, ['grep POST /var/log/web-access.log', 'ไม่ใช่ 10.8.x.x', 'ขึ้นต้น 198.51']),
    Q('q2', 'endpoint ที่ใช้อัปโหลดไฟล์คือ', '/api/upload-avatar', ['grep upload /var/log/web-access.log', 'เกี่ยวกับรูปโปรไฟล์', 'ขึ้นต้น /api/']),
    Q('q3', 'ไฟล์ที่อัปโหลดถูกเรียกใช้กี่ครั้ง', nshell, ['grep img_2041 /var/log/web-access.log | wc -l', 'นับบรรทัด', 'มากกว่า 10']),
    Q('q4', 'เครื่องนี้ติดต่อออกไป IP ผิดปกติใด', C2, ["grep 'fw allow out' /var/log/system.log | grep -v 192.0.2.15", 'ตัด monitoring ออก', 'ขึ้นต้น 203.0']),
    Q('q5', 'บัญชีใดของระบบเขียนไฟล์ persistence', 'www-data', ['grep audit /var/log/system.log', 'ดู user=', 'บัญชีของเว็บ']),
    T('e1', 'เก็บหลักฐาน: คัดลอกไฟล์ต้องสงสัยไป /home/somchai/evidence/img_2041.php ก่อนลบ', { type: 'fileHas', path: '/home/somchai/evidence/img_2041.php', all: ['LAB-FAKE-SHELL'] }, [`cp ${shell} /home/somchai/evidence/img_2041.php`, 'อย่าเพิ่งลบ', 'cp ต้นทาง ปลายทาง']),
    T('c1', 'ปิดกั้น: ห้ามการเชื่อมต่อเข้าจาก IP ผู้โจมตี และเปิด ufw', { type: 'fwBlocksIn', ip: BAD }, [`sudo ufw deny from ${BAD}`, 'แล้ว sudo ufw enable', 'ถ้าใช้ SSH อยู่ ให้ allow ssh ก่อน enable']),
    T('c2', 'ปิดกั้น: ห้ามเครื่องนี้ติดต่อออกไปยังปลายทางผิดปกติ', { type: 'fwBlocksOut', ip: C2 }, [`sudo ufw deny out to ${C2}`, 'ทิศ out', 'IP จาก q4']),
    T('r1', 'กำจัด: ลบไฟล์ที่ถูกอัปโหลด', { type: 'missing', path: shell }, [`sudo rm ${shell}`, 'เก็บหลักฐานแล้วใช่ไหม', 'อยู่ใน uploads']),
    T('r2', 'กำจัด: ลบ cron ที่ผู้โจมตีสร้าง', { type: 'missing', path: cron }, [`sudo rm ${cron}`, 'ดูเนื้อไฟล์ก่อน', 'certbot เป็นของปกติ']),
    T('r3', 'กำจัด: ลบไฟล์ SSH key ที่ไม่ได้รับอนุมัติ', { type: 'missing', path: key }, [`sudo rm ${key}`, 'เทียบกับ context.txt', 'ชื่อไฟล์ลงท้าย 2']),
    T('h1', 'อุดช่อง: โฟลเดอร์ uploads ต้องไม่ให้ผู้ใช้อื่นเขียนได้', { type: 'mode', path: '/var/www/app/uploads', noBits: '002' }, ['sudo chmod 755 /var/www/app/uploads', 'ตอนนี้เป็น 777', 'ต้องแก้ที่โค้ดและตั้งไม่ให้รัน PHP ใน uploads ด้วย']),
    T('t1', 'เขียน report/timeline.txt ให้มีเวลาอัปโหลด 01:47 และ technique T1190, T1505.003, T1053.003, T1098.004', { type: 'fileHas', path: '/home/somchai/report/timeline.txt', all: ['01:47', 'T1190', 'T1505\\.003', 'T1053\\.003', 'T1098\\.004'] }, ['echo "01:47 T1190 อัปโหลดผ่าน /api/upload-avatar" >> report/timeline.txt', 'T1505.003 Web Shell · T1053.003 Cron · T1098.004 SSH Authorized Keys', 'หนึ่งบรรทัดต่อหนึ่งเหตุการณ์']),
    T('t2', 'เขียน report/summary.txt สำหรับผู้บริหาร ให้มี ผลกระทบ, ยังไม่ยืนยัน, ป้องกัน, DPO', { type: 'fileHas', path: '/home/somchai/report/summary.txt', all: ['ผลกระทบ', 'ยังไม่ยืนยัน', 'ป้องกัน', 'DPO'] }, ['echo "ผลกระทบ: ผู้ไม่หวังดีสั่งงานบนเว็บได้ตั้งแต่ 01:47 ยังไม่ยืนยันว่าข้อมูลคนไข้ถูกเข้าถึง แจ้ง DPO แล้ว" >> report/summary.txt', 'เพิ่มบรรทัดแผนป้องกัน', 'ภาษาที่ไม่ใช่เทคนิค']),
  ],
  debrief: `สรุป: ${BAD} กวาดหาทางเข้า 01:30 แล้วอัปโหลดไฟล์ผ่าน /api/upload-avatar 01:47 (T1190) เรียกใช้ ${nshell} ครั้ง (T1505.003) สร้าง cron (T1053.003) และเพิ่ม SSH key (T1098.004) จากนั้นเครื่องติดต่อ ${C2} ทุก 10 นาที. ที่จัดการ: เก็บหลักฐาน, บล็อกสองทิศ, ลบ 3 จุด, ปิดสิทธิ์เขียน uploads. ยังไม่จบ: แก้โค้ดตรวจชนิดไฟล์, ห้ามรัน PHP ใน uploads, เปลี่ยนรหัสและ key ที่เว็บอ่านได้, แจ้ง DPO, และเพราะไม่แน่ใจว่าเจอครบ ควรสร้างเครื่องใหม่จากต้นฉบับ (E4-02). หมายเหตุ: audit ระบุว่า www-data เขียน /etc/cron.d ได้ ซึ่งปกติทำไม่ได้ จึงต้องสืบต่อว่ามีการยกสิทธิ์หรือไม่.`,
})
