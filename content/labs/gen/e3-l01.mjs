// E3-L01 "วางแผนสอบจากข้อมูลที่ตรวจสอบได้" — บทความเก่าขัดกับข้อมูลที่ตรวจเมื่อ 2026-12-07
import { build, Q, T } from './lib.mjs'
const certs = 'cert,price,currency,format,source\nSecurity+ SY0-801,439,USD,mcq+pbq,third-party-price\nBTL1,399,GBP,practical-24h,official\nISC2 CC,199,USD,mcq,third-party\nCEH v13,950,USD,mcq-125,third-party\n'
const old = 'บทความเก่า (บันทึกไว้เมื่อปี 2025)\n- ISC2 CC สอบฟรีผ่านโครงการ One Million\n- Security+ เวอร์ชันล่าสุดคือ SY0-701 ไม่มีกำหนดเลิก\n- BTL1 ออกโดย Security Blue Team\n'
const now = 'บันทึกการตรวจ 2026-12-07\n- SY0-801 เปิด 2026-11-17 (ทางการ)\n- SY0-701 เลิกสอบ: อังกฤษ 2027-06-11, ไทย 2027-08-13 (ทางการ)\n- ผู้ออก BTL1 เปลี่ยนชื่อเป็น Centri (ทางการ)\n- โครงการ CC ฟรีปิดรับผู้สมัครใหม่แล้ว (เว็บบุคคลที่สาม)\n'
const profile = 'ฉัน: นักพัฒนา อยากทำ SOC\nงบสอบปีนี้: 700 USD (ยังไม่รวมใบที่คิดเป็นปอนด์)\nอ่านได้สัปดาห์ละ 8 ชั่วโมง\nประมาณชั่วโมงอ่าน Security+ (สมมติฐานของฉัน): 120\n'
build({
  id: 'E3-L01', module: 'E3', level: 'กลาง', minutes: 25, host: 'my-laptop', title: 'วางแผนสอบ Cert จากข้อมูลที่ตรวจสอบได้', dirs: ['/home/somchai/cert', '/home/somchai/plan'],
  story: 'ก่อนจ่ายเงินสอบ คุณรวบรวมข้อมูลไว้ใน /home/somchai/cert: ตารางราคา (certs.csv) บทความเก่า (old-blog.txt) บันทึกการตรวจล่าสุด (checked.txt) และข้อจำกัดของคุณ (profile.txt) งาน: จับข้อมูลที่ล้าสมัย คำนวณงบและเวลา แล้วเขียนแผน ราคาใน lab เป็นข้อมูล ณ 7 ธ.ค. 2026 ต้องตรวจใหม่ก่อนใช้จริง',
  files: [{ path: '/home/somchai/cert/certs.csv', content: certs }, { path: '/home/somchai/cert/old-blog.txt', content: old }, { path: '/home/somchai/cert/checked.txt', content: now }, { path: '/home/somchai/cert/profile.txt', content: profile }],
  goals: [
    T('g1', 'อ่านบทความเก่าเทียบกับบันทึกล่าสุด', { type: 'ran', re: 'cat.*(old-blog|checked)' }, ['cat cert/old-blog.txt cert/checked.txt', 'ดูทีละข้อ', 'ข้อไหนขัดกัน']),
    Q('q1', 'รหัสข้อสอบ Security+ ล่าสุดคือ', 'SY0-801', ['grep SY0 cert/checked.txt', 'ดูวันเปิดสอบ', 'ลงท้าย 801']),
    Q('q2', 'ถ้าจะสอบ SY0-701 ภาษาไทย ต้องสอบภายในวันใด (YYYY-MM-DD)', '2027-08-13', ['grep 701 cert/checked.txt', 'วันของฉบับภาษาไทย', 'เดือนสิงหาคม']),
    Q('q3', 'ใบไหนในตารางที่ราคามาจากหน้าทางการ', 'BTL1', ['grep official cert/certs.csv', 'คอลัมน์ source', 'สาย blue team']),
    Q('q4', 'Security+ รวมกับ ISC2 CC ใช้เงินกี่ USD', 638, ["awk -F, '$1 ~ /Security|CC/ {s+=$2} END{print s}' cert/certs.csv", 'บวกคอลัมน์ price สองแถว', 'น้อยกว่า 700']),
    Q('q5', 'อ่าน 120 ชั่วโมง สัปดาห์ละ 8 ชั่วโมง เผื่อ 25% ต้องใช้กี่สัปดาห์ (ปัดขึ้น)', 19, ['120 หาร 8 ก่อน', 'คูณ 1.25', 'ปัด 18.75 ขึ้น']),
    T('t1', 'เขียน plan/plan.txt ให้มี SY0-801, BTL1, สัปดาห์, ตรวจ (จะตรวจราคาอีกครั้ง)', { type: 'fileHas', path: '/home/somchai/plan/plan.txt', all: ['SY0-801', 'BTL1', 'สัปดาห์', 'ตรวจ'] }, ['echo "1) Security+ SY0-801 อ่าน 19 สัปดาห์ 2) BTL1 ตรวจราคาทางการอีกครั้งก่อนจ่าย" >> plan/plan.txt', 'เขียนลำดับและเหตุผล', 'ใส่ค่าต่ออายุด้วยถ้ามี']),
    T('t2', 'แผนต้องไม่พึ่งข้อมูลเก่า: ห้ามมีคำว่า ฟรี', { type: 'noText', path: '/home/somchai/plan/plan.txt', text: 'ฟรี' }, ['เขียนใหม่ด้วย > ถ้าเผลอใส่', 'โครงการฟรีปิดแล้ว', 'ดู checked.txt']),
  ],
  debrief: 'ข้อมูลในบทความเก่าผิดสองเรื่อง (CC ฟรี และ SY0-701 เป็นรุ่นล่าสุดไม่มีกำหนดเลิก) และชื่อผู้ออก BTL1 เปลี่ยนแล้ว. Security+ + CC = 638 USD อยู่ในงบ 700 แต่ไม่จำเป็นต้องสอบทั้งสองใบ: เป้า SOC แนะนำ Security+ ก่อน (อ่านประมาณ 19 สัปดาห์) แล้ว BTL1. ราคาที่ติดป้าย third-party ต้องตรวจกับผู้ออกใบก่อนจ่ายทุกครั้ง (E3-02).',
})
