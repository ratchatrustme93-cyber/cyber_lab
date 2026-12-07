// D6-L01 "แก้ร่างรายงานเหตุการณ์" — ร่างมีเวลาผิดเขต, อ้างเกินหลักฐาน, รหัสผ่าน/HN หลุด, โทษบุคคล; ผู้เรียนตรวจจาก log (UTC) แล้วแก้
import { rng, build, Q, T, clock, hms, pad } from './lib.mjs'
const { ri, pick } = rng(4601)
const IP = '198.51.100.23'
const auth = [], files = [], net = []
const L = (arr, d, t, line) => arr.push([`2026-12-0${d} ${clock(t)}`, line])
for (let i = 0; i < 900; i++) L(auth, ri(4, 5), ri(0, hms(23, 59, 0)), `login ok user=${pick(['nurse1', 'nurse2', 'dentist1', 'front1'])} src=10.0.3.${ri(10, 40)}`)
for (let i = 0; i < 140; i++) L(auth, 5, hms(18, 0, 0) + i * 17 + ri(0, 5), `login FAIL user=front1 src=${IP}`)
L(auth, 5, hms(18, 42, 7), `login ok user=front1 src=${IP}`)
for (let i = 0; i < 1200; i++) L(files, ri(4, 5), ri(0, hms(23, 59, 0)), `read user=${pick(['nurse1', 'nurse2', 'dentist1'])} file=chart-${ri(1000, 9999)}.pdf`)
const nread = 37
for (let i = 0; i < nread; i++) L(files, 5, hms(18, 50, 0) + i * 9, `read user=front1 file=chart-${4500 + i}.pdf`)
for (let i = 0; i < 1500; i++) L(net, ri(4, 5), ri(0, hms(23, 59, 0)), `out dst=192.0.2.${ri(1, 60)} bytes=${ri(500, 90000)}`)
const sent = [4210, 3980, 4105]
sent.forEach((b, i) => L(net, 5, hms(18, 43, 0) + i * 300, `out dst=${IP} bytes=${b}`))
const out = (a) => a.sort((x, y) => x[0].localeCompare(y[0])).map((r) => r.join(' ')).join('\n') + '\n'
const bytes = sent.reduce((a, b) => a + b, 0)
const draft = `ร่างรายงานเหตุการณ์ (ยังไม่ตรวจทาน)

สรุป
เมื่อ 18:42 ICT วันที่ 5 ธ.ค. คนร้ายเข้าระบบด้วยบัญชี front1
ข้อมูลคนไข้ถูกขโมยทั้งหมด
คุณมาลีประมาทเลินเล่อ ตั้งรหัสผ่านง่าย
รหัสผ่านที่ถูกเดาได้คือ Front@1234
ตัวอย่างไฟล์ที่โดน: HN004512 ผู้ป่วยชื่อสมมติ

ข้อเสนอแนะ
ควรระวังมากขึ้น
`
console.log({ auth: auth.length, files: files.length, net: net.length, bytes })
const D = '/home/somchai/report/draft.txt'
const F = '/home/somchai/report/final.txt'
const CLEAN = "grep -v 'Front@' report/draft.txt | grep -v HN004512 | grep -v 'ประมาท' | grep -v 'ถูกขโมยทั้งหมด' | grep -v '18:42 ICT' > report/final.txt"
const del = (word) => CLEAN
build({
  id: 'D6-L01', module: 'D6', level: 'กลาง', minutes: 45, title: 'ตรวจทานรายงานเหตุการณ์ก่อนส่งผู้บริหาร', dirs: ['/home/somchai/evidence', '/home/somchai/report'],
  story: 'เพื่อนร่วมทีมร่างรายงานไว้ (report/draft.txt) พรุ่งนี้ต้องส่งผู้บริหารคลินิก คุณต้องตรวจกับหลักฐานใน evidence/ (เวลาใน log เป็น UTC) แล้วแก้: เวลาและเขตเวลา, ข้อความที่อ้างเกินหลักฐาน, ความลับและข้อมูลคนไข้ที่หลุด, ภาษาที่โทษคน และเพิ่มข้อเสนอแนะที่ทำได้จริง สร้างฉบับจริงที่ report/final.txt (เก็บร่างเดิมไว้) โดยกรองบรรทัดที่มีปัญหาด้วย grep -v แล้วเติมข้อความที่ถูกต้องด้วย echo >>',
  files: [
    { path: '/home/somchai/evidence/auth.log', content: out(auth) }, { path: '/home/somchai/evidence/file-access.log', content: out(files) }, { path: '/home/somchai/evidence/netflow.log', content: out(net) },
    { path: D, content: draft },
  ],
  goals: [
    T('g1', 'หา login สำเร็จจาก IP ภายนอกใน auth.log', { type: 'ran', re: 'grep.*auth' }, [`grep ${IP} evidence/auth.log | grep ' ok '`, 'ดู src ที่ไม่ใช่ 10.0.', 'IP ขึ้นต้น 198.51']),
    Q('q1', 'เวลาที่ผู้โจมตี login สำเร็จ เป็นเวลา ICT (HH:MM)', '01:42', [`grep ${IP} evidence/auth.log | grep ' ok '`, 'ICT = UTC + 7', 'ข้ามไปวันที่ 6']),
    Q('q2', 'ก่อนสำเร็จ มี login ล้มเหลวจาก IP นั้นกี่ครั้ง', 140, [`grep ${IP} evidence/auth.log | grep FAIL | wc -l`, 'นับบรรทัด FAIL', 'มากกว่า 100']),
    Q('q3', 'บัญชีนั้นเปิดอ่านไฟล์กี่ไฟล์', nread, ['grep user=front1 evidence/file-access.log | wc -l', 'นับเฉพาะ front1', 'น้อยกว่า 50']),
    Q('q4', 'ส่งข้อมูลออกไป IP นั้นรวมกี่ byte', bytes, [`grep ${IP} evidence/netflow.log | awk -F= '{s+=$3} END{print s}'`, 'บวกค่า bytes ของสามบรรทัด', 'ประมาณหมื่นกว่า']),
    Q('q5', 'หลักฐานยืนยันว่า "ข้อมูลคนไข้ถูกขโมยทั้งหมด" หรือไม่ (ตอบ ใช่ หรือ ไม่ใช่)', ['ไม่ใช่', 'ไม่', 'no'], ['ดูจำนวนไฟล์ที่อ่านและ byte ที่ส่งออก', 'ยืนยันได้แค่การเข้าถึง', '12 KB เทียบกับ PDF 37 ไฟล์']),
    T('f1', 'final.txt ต้องไม่มีรหัสผ่าน', { type: 'noText', path: F, text: 'Front@1234' }, [del('Front@'), 'grep -v คือเก็บทุกบรรทัดที่ไม่ตรง', 'รายงานห้ามมีความลับ']),
    T('f2', 'final.txt ต้องไม่มีข้อมูลคนไข้ (HN)', { type: 'noText', path: F, text: 'HN004512' }, [del('HN004512'), 'ใช้รหัสอ้างอิงแทนถ้าจำเป็น', 'PDPA']),
    T('f3', 'final.txt ต้องไม่มีภาษาที่โทษบุคคล', { type: 'noText', path: F, text: 'ประมาท' }, [del('ประมาท'), 'เขียนเป็นจุดอ่อนของระบบแทน', 'ดูบท D6-02']),
    T('f4', 'final.txt ต้องไม่มีข้อความ "ถูกขโมยทั้งหมด"', { type: 'noText', path: F, text: 'ถูกขโมยทั้งหมด' }, [del('ถูกขโมยทั้งหมด'), 'อ้างเกินหลักฐาน', 'แทนด้วยสิ่งที่ยืนยันได้']),
    T('f5', 'final.txt ต้องไม่มีเวลาที่ผิดเขตเวลา (18:42 ICT)', { type: 'noText', path: F, text: '18:42 ICT' }, [del('18:42 ICT'), '18:42 เป็น UTC', 'เขียนบรรทัดใหม่ด้วยเวลา ICT']),
    T('t1', 'เติมข้อความที่ถูกต้องใน final.txt: เวลา 01:42 ICT, จำนวนไฟล์, สถานะ "ยังไม่ยืนยัน" ว่าข้อมูลถูกส่งออก และหัวข้อ ข้อจำกัด', { type: 'fileHas', path: F, all: ['01:42 ICT', '37', 'ยังไม่ยืนยัน', 'ข้อจำกัด'] }, ['echo "01:42 ICT วันที่ 6 ธ.ค. บัญชี front1 login จาก IP ภายนอก และอ่านไฟล์ 37 รายการ" >> report/final.txt', 'echo "ยังไม่ยืนยันว่ามีข้อมูลถูกส่งออก" >> report/final.txt', 'เพิ่มหัวข้อ ข้อจำกัด']),
    T('t2', 'เขียนข้อเสนอแนะใน report/actions.txt ให้มี MFA, เจ้าของ, กำหนด', { type: 'fileHas', path: '/home/somchai/report/actions.txt', all: ['MFA', 'เจ้าของ', 'กำหนด'] }, ['echo "เปิด MFA | เจ้าของ: ทีมระบบ | กำหนด: 14 ธ.ค." >> report/actions.txt', 'หนึ่งบรรทัดต่อหนึ่งงาน', 'รวมจำกัดจำนวนครั้ง login ผิด และแจ้ง DPO']),
  ],
  debrief: `สรุปที่ถูกต้อง: 01:42 ICT (18:42 UTC วันที่ 5) บัญชี front1 ถูกเข้าจาก ${IP} หลังล้มเหลว 140 ครั้ง และอ่านเวชระเบียน ${nread} ไฟล์ ส่งออกไป IP นั้นเพียง ${bytes} byte ซึ่งน้อยเกินกว่าจะเป็นไฟล์ทั้งหมด แต่ยังตัดช่องทางอื่นไม่ได้ จึงเขียนว่า "ยังไม่ยืนยันว่ามีข้อมูลถูกส่งออก". เนื่องจากมีการเข้าถึงเวชระเบียน ต้องแจ้ง DPO/ฝ่ายกฎหมายทันที (PDPA). ข้อเสนอ: MFA, จำกัดการเดารหัส, จำกัดสิทธิ์บัญชีหน้าเคาน์เตอร์ไม่ให้อ่านเวชระเบียน, alert เมื่ออ่านไฟล์จำนวนมากผิดปกติ.`,
})
