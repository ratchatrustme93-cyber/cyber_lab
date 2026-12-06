---
id: B7-01
title: Event ID ที่ต้องเฝ้า (4624, 4625, 4688, 4768...)
minutes: 30
sources:
  - "เขียนโดยผู้เขียนหลักสูตรจากความรู้ทั่วไปเกี่ยวกับ Windows Security Auditing (เอกสารสาธารณะของ Microsoft เรื่อง Security Auditing และ Event ID) · ผมไม่มีเครื่อง Windows/AD ในแล็บนี้ ตัวอย่างทุกอันรันกับ win-security.csv สังเคราะห์ของ Log Workbench ด้วย Python (content/logs/tools/win_detect.py) ความหมายของ Event ID ตรวจกับเอกสาร Microsoft ของเวอร์ชันที่ใช้ · ต่อยอด A5, B2-01"
glossary:
  - { en: "Event ID", say: "อีเวนต์ ไอดี", th: "เลขระบุชนิดเหตุการณ์ใน Windows Event Log", ex: "Event ID 4625 is a failed logon." }
  - { en: "logon type", say: "ล็อกออน ไทป์", th: "ตัวเลขบอกวิธีล็อกอิน (2 หน้าจอ, 3 เครือข่าย, 10 RDP ฯลฯ)", ex: "Logon type 3 is a network logon." }
  - { en: "audit policy", say: "ออดิท พอลิซี", th: "นโยบายที่กำหนดว่า Windows จะบันทึกเหตุการณ์ใดบ้าง", ex: "Enable the audit policy first." }
  - { en: "Domain Controller", say: "โดเมน คอนโทรลเลอร์", th: "เซิร์ฟเวอร์ AD ที่ยืนยันตัวตน (DC)", ex: "Collect logs from every DC." }
  - { en: "Kerberos ticket", say: "เคอร์เบอรอส ทิกเก็ต", th: "ตั๋วที่ใช้พิสูจน์ตัวตนกับบริการ", ex: "A ticket request is event 4769." }
  - { en: "privileged logon", say: "พริวิเลจด์ ล็อกออน", th: "การล็อกอินที่ได้สิทธิ์พิเศษ (Event 4672)", ex: "Alert on privileged logons from new hosts." }
  - { en: "log cleared", say: "ล็อก เคลียร์ด", th: "เหตุการณ์ล้าง log (Event 1102)", ex: "A cleared log is a red flag." }
---

## ก่อนอื่น: ต้องเปิด audit ก่อนจึงจะมี log

Windows ไม่บันทึกทุกอย่างโดยค่าเริ่มต้น ต้องตั้ง **Advanced Audit Policy** (ผ่าน GPO, B7-05) เช่น Logon, Account Management, Process Creation (พร้อม **Include command line**), Kerberos Service Ticket Operations กฎตรวจจับที่ดีแค่ไหนก็เงียบถ้าไม่มี log (B6-01) · ข้อมูลในบทนี้อิง win-security.csv สังเคราะห์ (1,450 เหตุการณ์) ไม่ใช่เครื่อง Windows จริง

## ตาราง Event ID สำคัญ (ตรวจกับเอกสาร Microsoft ของเวอร์ชันที่ใช้)

| ID | ความหมาย | ใช้ตรวจ |
|---|---|---|
| **4624** | ล็อกอินสำเร็จ | login จากที่/เวลาผิดปกติ, logon type |
| **4625** | ล็อกอินล้มเหลว | brute force / password spray |
| **4634/4647** | ล็อกออฟ | ประกอบไทม์ไลน์ |
| **4648** | ล็อกอินด้วยข้อมูลรับรองที่ระบุชัด | lateral movement (runas, psexec) |
| **4672** | กำหนดสิทธิ์พิเศษให้ล็อกอิน | การใช้บัญชีผู้ดูแล |
| **4688** | สร้างโปรเซส | ตรวจคำสั่ง (ต้องเปิด command line) |
| **4720** | สร้างบัญชี | ฝังตัว |
| **4728/4732/4756** | เพิ่มสมาชิกกลุ่ม (global/local/universal) | ยกสิทธิ์ เช่น Domain Admins |
| **4768** | ขอ TGT (Kerberos) | AS-REP roasting, login |
| **4769** | ขอ service ticket | Kerberoasting |
| **4771/4776** | pre-auth ล้มเหลว / NTLM validation | spray บน DC |
| **7045** | ติดตั้งบริการใหม่ (System log) | psexec, ฝังตัว |
| **4698** | สร้าง scheduled task | ฝังตัว |
| **1102 / 104** | ล้าง Security / System log | ลบร่องรอย |

## Logon Type ที่ต้องจำ
| Type | ความหมาย | ข้อสังเกต |
|---|---|---|
| 2 | Interactive (หน้าจอ) | ผู้ใช้นั่งหน้าเครื่อง |
| 3 | Network | เข้าถึงแชร์/บริการ, spray มักเห็น type 3 |
| 4 / 5 | Batch / Service | งานตั้งเวลา/บริการ |
| 7 | Unlock | ปลดล็อกจอ |
| 10 | RemoteInteractive | **RDP** |
| 9 | NewCredentials | runas /netonly |
ใน win-security.csv: 4624 จำนวน 522 ครั้ง แยกเป็น type 3 = 268, type 7 = 128, type 2 = 126 (นับจริงด้วย Python)

## ลองอ่านข้อมูลจริง (win-security.csv)

คอลัมน์: `Time, EventID, Account, SourceIP, LogonType, Detail` สรุปชนิดเหตุการณ์ที่นับได้: 4624 = 522, 4688 = 420, 4769 = 250, 4634 = 150, 4625 = 96, 4672 = 9, และอย่างละ 1 ของ 4720, 4728, 1102 — **3 เหตุการณ์ที่มีอย่างละ 1 ครั้งคือหัวใจของเรื่อง** ผู้โจมตีสร้างบัญชี ยกสิทธิ์ และลบร่องรอย ซึ่งถูกฝังไว้ท่ามกลาง log ปกติ
เรื่องราวที่ฝังไว้ (สรุปผลจาก `win_detect.py` ที่รันจริง): ผู้โจมตีจาก `192.0.2.99` ลองรหัส 28 บัญชี (56 ครั้ง) เวลา 05:15-05:27 → login สำเร็จด้วย `hr-temp` 05:28:29 → ขอ service ticket แบบ RC4 หลาย SPN 05:52 (B7-03) → บัญชี `svc-sql` ได้สิทธิ์พิเศษ 06:20 → สร้าง `helpdesk2` 06:24:03 → เพิ่มเข้า Domain Admins 06:24:20 (ห่าง 17 วินาที) → ล้าง audit log 06:31:40

## รูปแบบที่ควรเฝ้า
1. **4625 จาก IP เดียว หลายบัญชี** (spray) ไม่ใช่แค่นับจำนวน
2. **4624 สำเร็จหลัง 4625 จำนวนมาก** (B6-05)
3. **4672 กับบัญชีที่ไม่ควรมีสิทธิ์พิเศษ** หรือจากเครื่องใหม่
4. **4720 → 4728 ใกล้กัน** (สร้างบัญชีแล้วยกสิทธิ์ภายในไม่กี่วินาที = ไม่ใช่งานคนปกติ)
5. **1102/104** แทบไม่มีเหตุผลปกติ → ระดับ high ทันที
6. **เหตุการณ์ที่ควรมีแต่หายไป** (log เงียบจากเครื่อง = ผู้โจมตีปิด agent, B6-05)

## ข้อควรระวัง
- DC ทุกตัวต้องส่ง log (ล็อกอินโดเมนกระจายตาม DC ที่ตอบ) ถ้าเก็บไม่ครบจะเห็นเรื่องไม่ครบ
- ปริมาณ 4624/4634 สูงมาก กรองตาม logon type และบัญชีเครื่อง (ลงท้าย `$`)
- ชุดข้อมูลของเรา 4688 มีเพียงพาธ ไม่มี command line → ตรวจ PowerShell ไม่ได้จากข้อมูลนี้ ต้องเปิด command-line auditing หรือ Sysmon (B7-02)

## มุมมอง Security
- **Blue:** เริ่มจาก 10 Event ID ข้างบนและ audit policy ที่ถูกต้อง ก่อนไล่ซื้อเครื่องมือ
- **Red (lab ตัวเอง):** ทุกการกระทำใน AD lab ของคุณทิ้ง Event ID ลองไล่ดูว่าเทคนิคใดเงียบ ใดดัง (D2)

## ลองทำ
1. รัน `python3 win_detect.py` (ใน `content/logs/tools`) และยืนยันตัวเลขทั้ง 4 ข้อ
2. นับ 4624 แยก logon type และ IP ต้นทางของ type 3 ที่ไม่ใช่ 10.0.0.x
3. เขียนไทม์ไลน์ 7 บรรทัดของเหตุการณ์ทั้งหมดจาก 192.0.2.99 ถึง 06:31:40
4. เลือก Event ID 5 ตัวที่คุณจะเปิด audit ก่อนในองค์กรเล็ก พร้อมเหตุผล

## ทดสอบตัวเอง
1. Event ID ล็อกอินล้มเหลวและสำเร็จคืออะไร — **เฉลย** 4625 และ 4624
2. RDP คือ logon type อะไร — **เฉลย** 10 (RemoteInteractive)
3. ทำไม 4720 ตามด้วย 4728 ในไม่กี่วินาทีน่าสงสัย — **เฉลย** คนปกติไม่สร้างบัญชีแล้วยกเป็น Domain Admin ทันที เป็นรูปแบบการฝังตัว
4. 1102 บอกอะไร — **เฉลย** audit log ถูกล้าง ซึ่งเป็นการลบร่องรอย ระดับสูง
5. ไม่มี command line ใน 4688 เสียอะไร — **เฉลย** ตรวจ PowerShell/คำสั่งอันตรายไม่ได้ ต้องเปิด auditing หรือใช้ Sysmon
