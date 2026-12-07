---
id: D1-01
title: "MITRE ATT&CK คืออะไร: Tactic, Technique, Procedure"
minutes: 30
sources:
  - "ไม่มีในหนังสือ PDF ที่มี — เขียนจากความรู้ทั่วไปของผู้เขียนหลักสูตร อ้างอิงเอกสารสาธารณะของ MITRE ATT&CK (attack.mitre.org)"
  - "ตรวจเมื่อ 2026-12-07: ATT&CK v20.1 (13 ต.ค. 2026), Enterprise มี 15 tactic, T1685 = Disable or Modify Tools — หน้าเว็บเปลี่ยนได้ ให้ตรวจเวอร์ชันล่าสุดเสมอ"
glossary:
  - { en: "tactic", say: "แทคติก", th: "เป้าหมายของผู้โจมตีในขั้นนั้น (ทำไปเพื่ออะไร)", ex: "Persistence is a tactic." }
  - { en: "technique", say: "เทคนีค", th: "วิธีที่ใช้ให้บรรลุเป้าหมาย (ทำอย่างไร)", ex: "Scheduled Task is a technique." }
  - { en: "procedure", say: "โพรซีเจอร์", th: "การลงมือจริงของกลุ่มหรือมัลแวร์หนึ่ง", ex: "The report describes the exact procedure." }
  - { en: "adversary", say: "แอดเวอร์ซารี", th: "ฝ่ายตรงข้าม ผู้โจมตี", ex: "We model adversary behaviour." }
---

## ทำไมต้องมีภาษากลาง
Red บอกว่า "ฝังตัวไว้แล้ว" ส่วน Blue บอกว่า "เห็น task แปลก" ถ้าไม่มีภาษากลางจะเทียบกันไม่ได้ว่าตรวจจับอะไรได้บ้าง **ATT&CK** คือคลังความรู้พฤติกรรมผู้โจมตีที่เก็บจากเหตุการณ์จริง และให้ **ID** กับแต่ละพฤติกรรม ทำให้ Red, Blue และผู้บริหารคุยเรื่องเดียวกันได้ นี่คือแกนของงาน Purple Team

## สามชั้นที่ต้องแยกให้ออก
| ชั้น | ตอบคำถาม | ตัวอย่าง |
|---|---|---|
| **Tactic** | ทำไปเพื่ออะไร | Persistence (TA0003) |
| **Technique / Sub-technique** | ทำอย่างไร | Scheduled Task/Job (T1053) → Scheduled Task (T1053.005) |
| **Procedure** | ครั้งนี้ทำจริงอย่างไร | สร้าง task ชื่อคล้ายโปรแกรมปกติ ให้รันสคริปต์ตอน logon |

## 15 tactic ของ Enterprise (v20.1)
| ลำดับ | Tactic | ความหมายสั้นๆ |
|---|---|---|
| 1 | Reconnaissance (TA0043) | สืบข้อมูลเป้าหมาย |
| 2 | Resource Development (TA0042) | เตรียมโครงสร้างและเครื่องมือ |
| 3 | Initial Access (TA0001) | เข้าครั้งแรก |
| 4 | Execution (TA0002) | ทำให้โค้ดทำงาน |
| 5 | Persistence (TA0003) | อยู่ต่อหลังรีบูต |
| 6 | Privilege Escalation (TA0004) | ยกสิทธิ์ |
| 7 | Stealth (TA0005) | ทำให้ดูเหมือนกิจกรรมปกติ |
| 8 | Defense Impairment (TA0112) | ปิดหรือบั่นทอนเครื่องมือป้องกันและ log |
| 9 | Credential Access (TA0006) | ขโมยรหัสผ่านหรือ token |
| 10 | Discovery (TA0007) | สำรวจจากข้างใน |
| 11 | Lateral Movement (TA0008) | ย้ายไปเครื่องอื่น |
| 12 | Collection (TA0009) | รวบรวมข้อมูล |
| 13 | Command and Control (TA0011) | สั่งการจากระยะไกล |
| 14 | Exfiltration (TA0010) | นำข้อมูลออก |
| 15 | Impact (TA0040) | ทำลาย เข้ารหัส ทำให้ใช้ไม่ได้ |

> **ระวังเอกสารเก่า:** ก่อน v19 (เมษายน 2026) tactic ที่ 7 ชื่อ **Defense Evasion** และมี 14 tactic ปัจจุบันถูกแยกเป็น **Stealth** กับ **Defense Impairment** หนังสือ ข้อสอบ และ rule เก่าจำนวนมากยังใช้ชื่อเดิม และบาง technique ถูกย้าย ID ด้วย

## ไม่ใช่ลำดับขั้นบังคับ
Matrix เรียงจากซ้ายไปขวาเพื่อให้อ่านง่าย ผู้โจมตีจริงข้ามขั้น วนกลับ หรือทำหลายอย่างพร้อมกัน และ technique หนึ่งอาจอยู่ได้หลาย tactic เช่น Scheduled Task อยู่ทั้ง Execution, Persistence และ Privilege Escalation

## มี matrix อะไรบ้าง
**Enterprise** (Windows, Linux, macOS, cloud, container, network device), **Mobile** และ **ICS** หลักสูตรนี้ใช้ Enterprise

## ลองทำ
เลือกบทที่คุณเรียนแล้ว 3 เรื่อง (เช่น Kerberoasting จาก C5, ARP spoofing จาก C7, DNS tunneling จาก C8) แล้วตอบว่าแต่ละเรื่องอยู่ tactic ใด จากนั้นค้นใน attack.mitre.org เพื่อตรวจคำตอบ
