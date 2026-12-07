// C8-L01 "ข้อมูลออกไปกับ DNS และ cloud?" — proxy.log + dns.log: beacon jitter, DNS tunneling, exfil + ตัวหลอก (Windows Update, backup approved, telemetry)
import { rng, hms, clock, build, Q, T } from './lib.mjs'
const { rnd, ri, pick } = rng(20261213)
const px = [], dn = [] // proxy: t,user,src,method,host,out,in ; dns: t,src,q
const P = (t, u, s, m, h, o, i) => px.push([Math.min(86399, t), u, s, m, h, o, i])
const D = (t, s, q) => dn.push([Math.min(86399, t), s, q])
const USERS = Array.from({ length: 24 }, (_, i) => ({ u: 'emp' + String(i + 1).padStart(2, '0'), ip: `10.0.2.${20 + i}`, ws: 'WS-' + String(10 + i * 2).padStart(3, '0') }))
const SITES = ['www.news.example', 'mail.corp.example', 'intranet.corp.example', 'cdn.assets.example', 'docs.vendor.example', 'git.corp.example', 'search.example', 'video.example']
for (const x of USERS) {
  const s = hms(ri(7, 9), ri(0, 59), 0), e = hms(ri(17, 19), ri(0, 59), 0)
  for (let i = 0; i < ri(120, 190); i++) { const h = pick(SITES); P(ri(s, e), x.u, x.ip, pick(['GET', 'GET', 'GET', 'POST']), h, ri(200, 4000), ri(2000, 90000)); if (rnd() < 0.5) D(ri(s, e), x.ip, h) }
}
// ตัวหลอก: Windows Update ทุก 300 วินาทีเป๊ะ จากทุกเครื่อง (ขนาดคงที่)
for (const x of USERS.slice(0, 6)) for (let t = hms(6, 0, 0); t < hms(20, 0, 0); t += 300) P(t, 'SYSTEM', x.ip, 'GET', 'download.update.example', 600, 40000)
// ตัวหลอก: telemetry ผู้ผลิตทุก 60 วินาที จาก emp09
for (let t = hms(7, 0, 0); t < hms(19, 0, 0); t += 60) P(t, 'SYSTEM', USERS[8].ip, 'POST', 'telemetry.vendor.example', 1200, 200)
// ตัวหลอก: backup ขนาดใหญ่ไป cloud ที่ได้รับอนุญาต
const BK = 'backup.cloudvendor.example'; P(hms(1, 0, 0), 'svc-backup', '10.0.2.5', 'PUT', BK, 812345678, 500)
// ผู้โจมตีที่ 1: เครื่อง emp14 (10.0.2.33) beacon api.cdn-sync.example ทั้งวัน jitter ±25% ประมาณ 120s
const BX = USERS[13], BH = 'api.cdn-sync.example'; let bt = hms(2, 0, 0), beacons = 0
while (bt < hms(23, 0, 0)) { P(bt, BX.u, BX.ip, 'POST', BH, ri(300, 340), ri(180, 260)); beacons++; bt += Math.round(120 * (0.75 + rnd() * 0.5)) }
// exfil 3 ก้อนไป files.share-drop.example ตี 3 จากเครื่องเดียวกัน
const EX = 'files.share-drop.example'; const exfil = [ri(55, 65) * 1e6 + ri(0, 99999), ri(70, 90) * 1e6 + ri(0, 99999), ri(40, 50) * 1e6 + ri(0, 99999)]
exfil.forEach((b, i) => P(hms(3, 5, 0) + i * 400, BX.u, BX.ip, 'POST', EX, b, 400))
const exSum = exfil.reduce((a, b) => a + b, 0)
// ผู้โจมตีที่ 2: DNS tunneling จาก emp20 (10.0.2.39) ไปโดเมน t.x-meta.example 400 query ชื่อยาวสุ่ม
const DX = USERS[19]; const rs = () => Array.from({ length: ri(40, 55) }, () => 'abcdefghijklmnopqrstuvwxyz0123456789'[ri(0, 35)]).join('')
for (let i = 0; i < 400; i++) D(hms(4, 0, 0) + i * 5 + ri(0, 3), DX.ip, `${rs()}.t.x-meta.example`)
px.sort((a, b) => a[0] - b[0]); dn.sort((a, b) => a[0] - b[0])
const pxTxt = '# time user src_ip method host bytes_out bytes_in (proxy, 2026-12-06)\n' + px.map((r) => `2026-12-06 ${clock(r[0])} ${r[1]} ${r[2]} ${r[3]} ${r[4]} ${r[5]} ${r[6]}`).join('\n') + '\n'
const dnTxt = '# time src_ip query (dns, 2026-12-06)\n' + dn.map((r) => `2026-12-06 ${clock(r[0])} ${r[1]} ${r[2]}`).join('\n') + '\n'
const dnsTun = dn.filter((r) => r[2].endsWith('.t.x-meta.example')).length
const avgLen = Math.round(dn.filter((r) => r[2].endsWith('.t.x-meta.example')).reduce((a, r) => a + r[2].length, 0) / dnsTun)
console.log({ proxy: px.length, dns: dn.length, beacons, exSum, dnsTun, avgLen })
build({
  id: 'C8-L01', module: 'C8', level: 'ยาก', minutes: 75, title: `ข้อมูลออกไปทางไหน? (proxy ${px.length} + dns ${dn.length} บรรทัด)`, dirs: ['/home/somchai/evidence'],
  story: 'DLP แจ้งว่ามีข้อมูลลูกค้าบางส่วนปรากฏบนเว็บภายนอก คุณมี proxy log และ DNS log ทั้งวัน (/home/somchai/evidence/proxy.log, dns.log) ของพนักงาน 24 คน ต้องหา (1) เครื่องที่ beacon ไป C2 (2) การส่งข้อมูลออกก้อนใหญ่ (exfiltration) (3) การลักลอบส่งข้อมูลผ่าน DNS (DNS tunneling) โดยแยกออกจากกิจกรรมปกติที่คล้ายกัน (Windows Update ทุก 5 นาทีเป๊ะ, telemetry ผู้ผลิต, backup ขนาดใหญ่ไป cloud ที่อนุมัติใน approved-domains.txt) คอลัมน์ proxy: วันที่ เวลา user src_ip method host bytes_out bytes_in | dns: วันที่ เวลา src_ip query',
  files: [{ path: '/home/somchai/evidence/proxy.log', mode: '640', content: pxTxt }, { path: '/home/somchai/evidence/dns.log', mode: '640', content: dnTxt }, { path: '/home/somchai/approved-domains.txt', content: '# ปลายทางที่อนุมัติสำหรับ upload ขนาดใหญ่\nbackup.cloudvendor.example   (backup รายคืน 01:00 โดย svc-backup)\ndownload.update.example   (Windows Update)\ntelemetry.vendor.example   (ซอฟต์แวร์บัญชี)\n' }, { path: '/home/somchai/notes-README.txt', content: 'proxy ฟิลด์: $3 user, $4 src, $5 method, $6 host, $7 bytes_out, $8 bytes_in | dns ฟิลด์: $3 src, $4 query\nbeacon = ช่วงเวลาสม่ำเสมอ (แต่ jitter) ไปปลายทางเดียว ขนาดคงที่ | DNS tunneling = ชื่อโดเมนยาว สุ่ม จำนวนมากใต้โดเมนเดียว\n' }],
  goals: [
    T('g1', 'จัดอันดับ host ปลายทางตามจำนวนคำขอ: awk \'{c[$6]++} END{for(k in c) print c[k], k}\' evidence/proxy.log | sort -n', { type: 'ran', re: 'awk.*c\\[\\$6\\]' }, ['awk \'{c[$6]++} END{for(k in c) print c[k], k}\' evidence/proxy.log | sort -n', '$6 = host', 'ดู host ที่มีจำนวนมากแต่ไม่ใช่เว็บทั่วไป']),
    Q('q1', 'โดเมนปลายทางของ beacon (ไม่ใช่ Windows Update/telemetry) คืออะไร', BH, ['ดูผล g1 หา host แปลกที่มีหลายร้อยครั้ง', 'grep api. evidence/proxy.log | head', 'ขึ้นต้น api.']),
    Q('q2', 'เครื่องใด (src_ip) beacon ไปโดเมนนั้น', BX.ip, ['grep ' + BH + ' evidence/proxy.log | awk \'{print $4}\' | sort -u', 'ฟิลด์ 4', 'มีเครื่องเดียว']),
    Q('q3', 'มี beacon ไปโดเมนนั้นกี่ครั้ง', beacons, ['grep ' + BH + ' evidence/proxy.log | wc -l', 'นับบรรทัด', 'ประมาณ 600-700']),
    Q('q4', 'โดเมนที่ได้รับข้อมูลก้อนใหญ่จาก exfiltration (ไม่ใช่ backup ที่อนุมัติ) คืออะไร', EX, ['awk \'{s[$6]+=$7} END{for(k in s) print s[k], k}\' evidence/proxy.log | sort -n | tail -4', 'ผลรวม bytes_out ต่อ host', 'ไม่อยู่ใน approved-domains.txt']),
    Q('q5', 'ผลรวม bytes_out (ไบต์) ไปโดเมน exfiltration ทั้งหมดเป็นเท่าไร', exSum, ['awk \'$6=="' + EX + '" {s+=$7} END{print s}\' evidence/proxy.log', 'ใช้ฟิลด์ $7', 'ประมาณ 160-200 ล้านไบต์']),
    Q('q6', 'โดเมน backup ขนาดใหญ่ที่ได้รับอนุมัติ (ตัวหลอก) คืออะไร', BK, ['cat approved-domains.txt', 'เปรียบเทียบกับ q4', 'มีเวลา 01:00 และ user svc-backup']),
    Q('q7', 'โดเมนแม่ที่ใช้ทำ DNS tunneling คืออะไร (ตอบ x-meta.example หรือ t.x-meta.example ก็ได้ ให้ตอบโดเมนเต็มที่ลงท้ายของ query: t.x-meta.example)', ['t.x-meta.example', 'x-meta.example'], ['awk \'{print length($4), $4}\' evidence/dns.log | sort -n | tail -3', 'ชื่อยาวและสุ่ม', 'ลงท้ายด้วย .example']),
    Q('q8', 'เครื่องใดเป็นต้นทาง DNS tunneling (ตอบ src_ip)', DX.ip, ['grep x-meta evidence/dns.log | awk \'{print $3}\' | sort -u', 'ฟิลด์ 3 ของ dns.log', 'ไม่ใช่เครื่องเดียวกับ beacon']),
    Q('q9', 'มี query ไปโดเมน x-meta.example กี่ครั้ง', dnsTun, ['grep x-meta evidence/dns.log | wc -l', 'นับ', 'ประมาณ 400']),
    T('t1', 'เขียนรายชื่อ IOC ลง /home/somchai/ioc.txt ให้มีโดเมน/IP ที่เป็นอันตรายทั้งหมด 4 รายการ (ห้ามใส่ตัวหลอก)', { type: 'fileHas', path: '/home/somchai/ioc.txt', all: [BH.replace(/\./g, '\\.'), EX.replace(/\./g, '\\.'), 'x-meta\\.example', BX.ip.replace(/\./g, '\\.')] }, ['echo "' + BH + '" >> ioc.txt', 'ใส่ทั้ง beacon, exfil, dns tunnel และ IP ต้นทาง beacon', 'ตรวจ approved-domains.txt ก่อน']),
    T('t2', 'ตัวหลอกต้องไม่ถูกใส่ใน IOC: ioc.txt ต้องไม่มี backup.cloudvendor.example', { type: 'noText', path: '/home/somchai/ioc.txt', text: BK }, ['ถ้าใส่ไปให้เขียนไฟล์ใหม่', 'download.update และ telemetry ก็ไม่ใช่ IOC', 'ตรวจกับ approved-domains.txt']),
    T('t3', 'รายงาน: เขียน /home/somchai/findings.txt ให้กล่าวถึง beacon, exfiltration, DNS tunneling, egress', { type: 'fileHas', path: '/home/somchai/findings.txt', all: ['beacon', 'exfiltration', 'DNS tunneling', 'egress'] }, ['echo "beacon ..." >> findings.txt', 'เสนอ egress filtering', 'ระบุ 2 เครื่องที่ต้องแยก']),
  ],
  debrief: `สรุป: (1) emp14 (${BX.ip}) beacon ไป ${BH} ${beacons} ครั้งทั้งวัน ช่วง ~120 วินาที jitter ±25% ขนาดคำขอคงที่ ~300-340 ไบต์ (2) ตี 3 เครื่องเดียวกันอัปโหลด 3 ก้อน (${exfil.map((x) => (x / 1e6).toFixed(0) + 'MB').join(', ')} รวม ${exSum} ไบต์) ไป ${EX} = exfiltration (3) emp20 (${DX.ip}) DNS tunneling ${dnsTun} query ไป t.x-meta.example ชื่อยาวเฉลี่ย ${avgLen} ตัวอักษร. ตัวหลอก: Windows Update ทุก 300 วินาทีเป๊ะ (นิ่งกว่า beacon จริงเพราะไม่มี jitter และเป็นโดเมนที่อนุมัติ), telemetry ทุก 60 วินาที, backup ${BK} 812MB ตอน 01:00 (อนุมัติ, user svc-backup). บทเรียน: ความสม่ำเสมออย่างเดียวไม่พอ ต้องดู allowlist ปลายทาง ผู้เป็นเจ้าของการเชื่อมต่อ และขนาด (C8-03); ปริมาณขาออกต่อปลายทางใหม่เป็นสัญญาณ exfiltration (C8-04); DNS ชื่อยาว/สุ่ม/โดเมนเดียวจำนวนมาก = tunneling. ตอบสนอง: แยกเครื่อง emp14 และ emp20, บล็อก 3 โดเมนที่ proxy/DNS, ตรวจข้อมูลที่ถูกส่งออก (PDPA แจ้งตามกำหนด), egress filtering default deny, DNS filtering, reset บัญชีบนเครื่องเหล่านั้น.`,
})
