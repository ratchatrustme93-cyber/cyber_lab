// E1-L01 "ข้อสอบปฏิบัติรอบสัมภาษณ์ SOC L1" — คัดกรอง 6 alert ด้วยหลักฐาน แล้วเขียน ticket ภาษาอังกฤษ
import { rng, build, Q, T, clock, hms } from './lib.mjs'
const { ri, pick } = rng(5101)
const logs = []
const L = (t, line) => logs.push([t, line])
for (let i = 0; i < 2000; i++) L(ri(hms(6, 0, 0), hms(20, 0, 0)), pick([`auth ok user=${pick(['ann', 'ben', 'cat', 'don'])} src=10.1.1.${ri(2, 60)}`, `proxy user=${pick(['ann', 'ben', 'cat'])} url=intranet.corp.example status=200`, 'av scan completed result=clean', 'vpn tunnel keepalive']))
// A1 brute force สำเร็จ (จริง)
for (let i = 0; i < 60; i++) L(hms(7, 10, 0) + i * 4, 'auth FAIL user=ben src=203.0.113.9')
L(hms(7, 15, 2), 'auth ok user=ben src=203.0.113.9')
// A2 ผู้ใช้พิมพ์รหัสผิด (เท็จ)
for (let i = 0; i < 4; i++) L(hms(8, 30, 0) + i * 20, 'auth FAIL user=ann src=10.1.1.15')
L(hms(8, 31, 40), 'auth ok user=ann src=10.1.1.15')
// A3 vulnerability scanner ที่อนุมัติ (เท็จ)
for (let i = 0; i < 80; i++) L(hms(9, 0, 0) + i, `fw deny src=10.1.9.9 dport=${20 + i}`)
// A4 มัลแวร์ถูกกักกันสำเร็จ (จริงแต่ความรุนแรงต่ำ)
L(hms(10, 12, 0), 'av detected file=C:/Users/cat/Downloads/free-tool.exe action=quarantined host=PC-CAT')
// A5 phishing คลิกแล้วกรอก (จริง)
L(hms(11, 2, 0), 'proxy user=don url=login.micros0ft-support.example status=200')
L(hms(11, 2, 40), 'proxy user=don url=login.micros0ft-support.example method=POST status=302')
// A6 สำรองข้อมูลกลางคืนส่งออกมาก (เท็จ)
L(hms(1, 0, 0), 'fw allow src=10.1.1.5 dst=backup.vendor.example bytes=9000000000')
logs.sort((a, b) => a[0] - b[0])
const alerts = 'id,time,title\nA1,07:15,Successful login after many failures (ben)\nA2,08:31,Failed logins (ann)\nA3,09:00,Port scan from 10.1.9.9\nA4,10:12,Malware detected on PC-CAT\nA5,11:02,Visit to suspicious domain (don)\nA6,01:00,Large outbound transfer\n'
console.log({ lines: logs.length })
const hasAll = (p, all, hints, id, text) => T(id, text, { type: 'fileHas', path: p, all }, hints)
build({
  id: 'E1-L01', module: 'E1', level: 'กลาง', minutes: 40, title: 'ข้อสอบปฏิบัติ SOC L1: คัดกรอง 6 alert ใน 40 นาที', dirs: ['/home/somchai/test', '/home/somchai/answer'],
  story: 'รอบสัมภาษณ์: คุณมีเวลา 40 นาที คัดกรอง 6 alert (test/alerts.csv) ด้วย log (test/events.log) และข้อมูลองค์กร (test/context.txt) ตัดสินว่าอันไหนต้อง escalate แล้วเขียน ticket ภาษาอังกฤษของเรื่องที่ร้ายแรงที่สุด ลองจับเวลาเอง และอธิบายเหตุผลออกเสียงเหมือนมีคนสัมภาษณ์ฟังอยู่',
  files: [
    { path: '/home/somchai/test/alerts.csv', content: alerts }, { path: '/home/somchai/test/events.log', content: logs.map((r) => `${clock(r[0])} ${r[1]}`).join('\n') + '\n' },
    { path: '/home/somchai/test/context.txt', content: '10.1.1.0/24 = เครื่องพนักงานและเซิร์ฟเวอร์ภายใน\n10.1.9.9 = vulnerability scanner ของทีม IT (สแกนทุกจันทร์ 09:00)\n10.1.1.5 = backup server ส่งไป backup.vendor.example ทุกคืน 01:00\nben ทำงานในสำนักงานเท่านั้น ไม่มีสิทธิ์ VPN จากภายนอก\n' },
  ],
  goals: [
    T('g1', 'อ่านรายการ alert และข้อมูลองค์กร', { type: 'ran', re: 'cat.*context' }, ['cat test/context.txt', 'cat test/alerts.csv', 'อ่านบริบทก่อนตัดสิน']),
    Q('q1', 'A1: ก่อน login สำเร็จ มีความล้มเหลวจาก IP ภายนอกกี่ครั้ง', 60, ['grep 203.0.113.9 test/events.log | grep FAIL | wc -l', 'นับเฉพาะ FAIL', 'หลายสิบ']),
    Q('q2', 'A2: เป็นเหตุร้ายหรือไม่ (ตอบ ใช่ หรือ ไม่ใช่)', ['ไม่ใช่', 'ไม่', 'no'], ['grep 10.1.1.15 test/events.log', 'กี่ครั้ง จากเครื่องไหน', 'พิมพ์ผิดแล้วเข้าได้']),
    Q('q3', 'A3: ต้นทางของการสแกนคืออะไรตามข้อมูลองค์กร (ตอบคำเดียวภาษาอังกฤษ)', 'scanner', ['grep 10.1.9.9 test/context.txt', 'เครื่องมือของทีม IT', 'ลงท้าย -er']),
    Q('q4', 'A4: antivirus ทำอะไรกับไฟล์ (ตอบภาษาอังกฤษ)', ['quarantined', 'quarantine'], ['grep detected test/events.log', 'ดู action=', 'กักกัน']),
    Q('q5', 'A5: ผู้ใช้ส่งข้อมูลกลับไปที่เว็บปลอมด้วย HTTP method ใด', 'POST', ['grep micros0ft test/events.log', 'ดู method=', 'ใช้ส่งฟอร์ม']),
    Q('q6', 'มีกี่ alert ที่ต้อง escalate ทันที (บัญชีหรือข้อมูลอาจถูกยึด)', 2, ['แยก: ยึดบัญชี / เท็จ / จัดการแล้ว', 'malware ที่ถูกกักกันแล้วให้ติดตาม ไม่ใช่ด่วนสุด', 'A1 กับอีกหนึ่ง']),
    hasAll('/home/somchai/answer/escalate.txt', ['A1', 'A5'], ['echo "A1 A5" > answer/escalate.txt', 'ใส่รหัส alert ที่ต้องส่งต่อ', 'บัญชีที่อาจถูกยึด'], 't1', 'เขียนรหัส alert ที่ต้อง escalate ลง answer/escalate.txt'),
    T('t2', 'escalate.txt ต้องไม่มี A3 (สแกนเนอร์ที่อนุมัติ)', { type: 'noText', path: '/home/somchai/answer/escalate.txt', text: 'A3' }, ['เขียนใหม่ด้วย >', 'ตรวจกับ context.txt', 'สแกนของ IT']),
    hasAll('/home/somchai/answer/ticket.txt', ['Summary:', 'Evidence:', 'Impact:', 'Action:'], ['echo "Summary: account ben likely compromised from 203.0.113.9" >> answer/ticket.txt', 'เขียนภาษาอังกฤษสั้นๆ', 'หนึ่งบรรทัดต่อหนึ่งหัวข้อ'], 't3', 'เขียน ticket ภาษาอังกฤษใน answer/ticket.txt มีหัวข้อ Summary:, Evidence:, Impact:, Action:'),
  ],
  debrief: 'เฉลย: A1 จริง ด่วนสุด (ล้มเหลว 60 ครั้งจากภายนอกแล้วสำเร็จ ทั้งที่ ben ไม่มีสิทธิ์เข้าจากภายนอก); A5 จริง (POST ไปโดเมนเลียนแบบ น่าจะกรอกรหัสแล้ว ต้องรีเซ็ตและยกเลิก session); A4 จริงแต่ถูกกักกัน ให้ตรวจเครื่องต่อ ไม่ใช่ด่วนสุด; A2, A3, A6 เป็นกิจกรรมปกติตามบริบท. ตัวอย่าง ticket: "Summary: account ben likely compromised. Evidence: 60 failed logins then success from 203.0.113.9 at 07:15. Impact: attacker may access ben resources. Action: disable account, revoke sessions, review activity after 07:15, escalate to L2." สิ่งที่ผู้สัมภาษณ์ดูคือเหตุผลและบริบทที่ใช้ ไม่ใช่แค่คำตอบ.',
})
