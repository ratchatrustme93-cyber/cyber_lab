// D5-L01 "ล่าไฟล์ปลอมชื่อระบบ" — process inventory 60 เครื่อง + network + logon; ของจริงซ่อนใต้ชื่อ svchost.exe และมีโปรแกรมหายากแต่ถูกต้อง
import { rng, build, Q, T, clock, hms, pad } from './lib.mjs'
const { ri, pick } = rng(4501)
const hosts = [...Array.from({ length: 57 }, (_, i) => `WS-0${pad(i + 1)}`), 'SRV-FILE', 'PRINT-01', 'SRV-APP']
const SYS = 'C:/Windows/System32', PF = 'C:/Program Files'
const common = [['svchost.exe', SYS, 'Microsoft', 'services.exe'], ['lsass.exe', SYS, 'Microsoft', 'wininit.exe'], ['explorer.exe', 'C:/Windows', 'Microsoft', 'userinit.exe'], ['chrome.exe', PF + '/Google', 'Google', 'explorer.exe'], ['WINWORD.EXE', PF + '/Office', 'Microsoft', 'explorer.exe'], ['MsMpEng.exe', PF + '/Defender', 'Microsoft', 'services.exe'], ['spoolsv.exe', SYS, 'Microsoft', 'services.exe']]
const bad = ['WS-023', 'WS-041', 'SRV-FILE']
const procs = []
for (const h of hosts) for (const p of common) for (let i = 0; i < (p[0] === 'svchost.exe' ? 8 : 2); i++) procs.push([h, ...p])
for (const h of bad) procs.push([h, 'svchost.exe', 'C:/Users/Public', 'unsigned', 'taskeng.exe'])
procs.push(['WS-012', 'xrayview.exe', PF + '/DentalImaging', 'DentalImaging Co', 'explorer.exe'])
procs.sort((a, b) => a[0].localeCompare(b[0]) || a[1].localeCompare(b[1]))
const C2 = '203.0.113.77'
const net = []
for (let i = 0; i < 2500; i++) net.push([ri(0, hms(23, 59, 0)), pick(hosts), pick(['chrome.exe', 'svchost.exe', 'MsMpEng.exe']), pick(['198.51.100.10', '198.51.100.11', '198.51.100.12', '192.0.2.50'])])
bad.forEach((h, k) => { for (let t = hms(2, 20, 0) + k * 1500; t < hms(23, 0, 0); t += 3600 + ri(-60, 60)) net.push([t, h, 'svchost.exe', C2]) })
for (let t = hms(0, 5, 0); t < hms(23, 0, 0); t += 3600) net.push([t, 'WS-012', 'xrayview.exe', '192.0.2.80'])
net.sort((a, b) => a[0] - b[0])
const logons = []
for (let d = 1; d <= 6; d++) for (let i = 0; i < 80; i++) logons.push([`2026-12-0${d}`, clock(ri(hms(7, 0, 0), hms(18, 0, 0))), pick(['anan', 'boy', 'chai', 'dao']), pick(hosts.slice(0, 57)), 'SRV-APP'])
for (let d = 1; d <= 6; d++) logons.push([`2026-12-0${d}`, '08:00:00', 'svc-print', 'SRV-APP', 'PRINT-01'])
logons.push(['2026-12-06', '02:15:44', 'svc-print', 'WS-023', 'WS-041'], ['2026-12-06', '02:38:10', 'svc-print', 'WS-041', 'SRV-FILE'])
logons.sort((a, b) => (a[0] + a[1]).localeCompare(b[0] + b[1]))
const csv = (head, rows) => head + '\n' + rows.map((r) => r.join(',')).join('\n') + '\n'
const nc2 = net.filter((r) => r[3] === C2).length
console.log({ procs: procs.length, net: net.length, logons: logons.length, nc2 })
build({
  id: 'D5-L01', module: 'D5', minutes: 60, title: 'Threat Hunt: ตัวปลอมที่ใช้ชื่อโปรแกรมระบบ', dirs: ['/home/somchai/hunt', '/home/somchai/report'],
  story: 'ไม่มี alert ใดดังเลย แต่หัวหน้าให้ล่าตามสมมติฐาน: "มีคนฝังตัวโดยใช้ชื่อเหมือนโปรแกรมระบบ (T1036.005) บนเครื่องของเรา" ใน /home/somchai/hunt มี processes.csv (host,image,folder,signer,parent) จาก 60 เครื่อง, netconn.csv (time,host,image,dest) ของวันนี้, logons.csv (date,time,user,from,to) 1-6 ธ.ค. และ assets.txt ระวัง: ของหายากไม่ได้ร้ายทุกตัว (path ใช้ / แทน \\ เพื่อให้ค้นง่าย)',
  files: [
    { path: '/home/somchai/hunt/processes.csv', content: csv('host,image,folder,signer,parent', procs) },
    { path: '/home/somchai/hunt/netconn.csv', content: csv('time,host,image,dest', net.map((r) => [clock(r[0]), ...r.slice(1)])) },
    { path: '/home/somchai/hunt/logons.csv', content: csv('date,time,user,from,to', logons) },
    { path: '/home/somchai/hunt/assets.txt', content: 'ทะเบียนซอฟต์แวร์/บัญชี\nWS-012: DentalImaging (xrayview.exe) โปรแกรมเอกซเรย์ของแผนกทันตกรรม ส่งภาพไป 192.0.2.80 ทุกชั่วโมง — อนุมัติแล้ว\nsvc-print: บัญชีบริการพิมพ์ ใช้จาก SRV-APP ไป PRINT-01 เท่านั้น\n' },
  ],
  goals: [
    T('g1', 'Stacking: นับคู่ image+folder แล้วดูของที่พบน้อย', { type: 'ran', re: 'awk.*c\\[.*sort' }, [`awk -F, '{c[$2" "$3]++} END{for(k in c) print c[k], k}' hunt/processes.csv | sort -n | head`, 'ดูบท D5-03', 'บรรทัดบนสุดคือพบน้อยสุด']),
    Q('q1', 'โปรแกรมใดรันจากมากกว่าหนึ่งโฟลเดอร์', 'svchost.exe', ['ดูผล stacking ว่าชื่อไหนซ้ำสองบรรทัด', 'ชื่อโปรแกรมระบบ', 'host ของ service']),
    Q('q2', 'โฟลเดอร์ที่ผิดปกติของมันคือ (ใช้ / )', 'C:/Users/Public', ['grep unsigned hunt/processes.csv', 'ไม่ใช่ System32', 'อยู่ใต้ C:/Users']),
    Q('q3', 'พบตัวปลอมบนกี่เครื่อง', bad.length, ['grep Users/Public hunt/processes.csv | wc -l', 'หนึ่งบรรทัดต่อเครื่อง', 'น้อยกว่า 5']),
    Q('q4', 'โปรแกรมที่หายาก (พบครั้งเดียว) แต่ถูกต้องตามทะเบียนคือ', 'xrayview.exe', ['cat hunt/assets.txt', 'เทียบกับบรรทัดบนของ stacking', 'ของแผนกทันตกรรม']),
    Q('q5', 'ตัวปลอมติดต่อออกไป IP ใด', C2, ["grep WS-023 hunt/netconn.csv | grep svchost | awk -F, '{print $4}' | sort | uniq -c", 'หา IP ที่เกิดซ้ำและเครื่องปกติไม่ใช้', 'ขึ้นต้น 203.0.113']),
    Q('q6', 'บัญชีใดถูกใช้ logon ในเส้นทางที่ไม่เคยมีมาก่อน', 'svc-print', ['grep -v SRV-APP,PRINT-01 hunt/logons.csv | grep svc-', 'เทียบกับทะเบียนบัญชี', 'บัญชีบริการ']),
    Q('q7', 'จาก logon ใหม่ เครื่องต้นทางแรกคือ', 'WS-023', ['grep 02:15 hunt/logons.csv', 'ดูคอลัมน์ from', 'เป็น workstation']),
    T('t1', 'เขียน report/iocs.txt ให้มี IP ปลายทาง และชื่อเครื่องที่พบครบ 3 เครื่อง', { type: 'fileHas', path: '/home/somchai/report/iocs.txt', all: [C2.replace(/\./g, '\\.'), ...bad] }, [`echo "${C2}" >> report/iocs.txt`, 'หนึ่งบรรทัดต่อหนึ่งรายการ', 'WS-023 WS-041 SRV-FILE']),
    T('t2', 'ห้ามใส่เครื่อง WS-012 (โปรแกรมถูกต้อง) ใน iocs.txt', { type: 'noText', path: '/home/somchai/report/iocs.txt', text: 'WS-012' }, ['ถ้าเผลอใส่ ให้เขียนใหม่ด้วย >', 'ตรวจกับ assets.txt', 'หายากไม่เท่ากับร้าย']),
    T('t3', 'บันทึกการล่าใน report/hunt.txt ให้มีหัวข้อ สมมติฐาน, ข้อมูล, ผลการค้นหา, ข้อจำกัด', { type: 'fileHas', path: '/home/somchai/report/hunt.txt', all: ['สมมติฐาน', 'ข้อมูล', 'ผลการค้นหา', 'ข้อจำกัด'] }, ['echo "สมมติฐาน: มีไฟล์ปลอมชื่อโปรแกรมระบบ" >> report/hunt.txt', 'ตามแบบในบท D5-04', 'ข้อจำกัด เช่น netconn มีวันเดียว']),
  ],
  debrief: `สรุป: svchost.exe ปลอมจาก C:/Users/Public (unsigned, แม่เป็น taskeng.exe) บน ${bad.join(', ')} ติดต่อ ${C2} ประมาณทุกชั่วโมง (${nc2} ครั้งวันนี้) และบัญชี svc-print ถูกใช้ไล่จาก WS-023 → WS-041 → SRV-FILE ตอนตีสอง. xrayview.exe หายากและติดต่อเป็นจังหวะเหมือนกัน แต่อยู่ในทะเบียน. ขั้นต่อไป: เข้าสู่ incident response (แยกเครื่อง, เก็บหลักฐาน, รีเซ็ต svc-print, บล็อกปลายทาง) แล้วเขียน rule "svchost.exe ที่ไม่ได้อยู่ใน System32" และ "บัญชีบริการ logon เส้นทางใหม่". ข้อจำกัด: netconn มีวันเดียว จึงยังไม่รู้ว่าเริ่มเมื่อใด และตัวปลอมที่ใช้ชื่ออื่นจะไม่ถูกพบด้วยสมมติฐานนี้.`,
})
