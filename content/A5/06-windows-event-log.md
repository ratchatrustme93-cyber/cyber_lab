---
id: A5-06
title: Windows Event Log — ID สำคัญที่ต้องจำ
minutes: 40
lab: A5-L01
sources:
  - "ไม่มีในหนังสือ PDF ที่มี — เขียนจากความรู้ทั่วไปของผู้เขียนหลักสูตร (ตรวจกับ Microsoft Learn: Windows security audit events; Sysmon documentation จาก Sysinternals)"
glossary:
  - { en: "event log", say: "อีเวนต์ ล็อก", th: "บันทึกเหตุการณ์ของ Windows (.evtx)", ex: "Export the event log." }
  - { en: "Event ID", say: "อีเวนต์ ไอดี", th: "เลขบอกชนิดเหตุการณ์", ex: "Filter by Event ID 4625." }
  - { en: "audit policy", say: "ออดิต พอลิซี", th: "นโยบายว่าจะบันทึกอะไร", ex: "Enable the audit policy." }
  - { en: "Sysmon", say: "ไซส์มอน", th: "เครื่องมือ Sysinternals บันทึกเหตุการณ์ละเอียด (process, network, file)", ex: "Install Sysmon with a good config." }
  - { en: "forwarding", say: "ฟอร์เวิร์ดดิง", th: "ส่ง log ไปเก็บเครื่องกลาง", ex: "Enable event forwarding." }
  - { en: "timeline", say: "ไทม์ไลน์", th: "เรียงเหตุการณ์ตามเวลา", ex: "Build a timeline." }
  - { en: "tamper", say: "แทมเปอร์", th: "แก้ไข/ลบให้เสียหลักฐาน", ex: "Attackers tamper with logs." }
---

> เขียนจากความรู้ทั่วไป ไม่มีใน PDF ตรวจกับ Microsoft Learn · บทนี้คือหัวใจของ Lab A5-L01

## ภาพรวม

Event Log คือแหล่งหลักฐานอันดับหนึ่งบน Windows เปิดดูด้วย **Event Viewer** (`eventvwr.msc`) หรือ PowerShell `Get-WinEvent` ไฟล์อยู่ที่ `C:\Windows\System32\winevt\Logs\*.evtx` ช่องทางหลัก:
| Log | เก็บอะไร |
|---|---|
| **Security** | login, การใช้สิทธิ์, การเปลี่ยนบัญชี/กลุ่ม, สร้าง process (ต้องเปิด audit) |
| **System** | service, ไดรเวอร์, การบูต/ปิดเครื่อง |
| **Application** | ข้อความจากแอป |
| **Microsoft-Windows-PowerShell/Operational** | PowerShell (4103, 4104) |
| **Microsoft-Windows-Sysmon/Operational** | Sysmon (ถ้าติดตั้ง) |
| **Microsoft-Windows-TaskScheduler/Operational** | งานตั้งเวลา (106, 200, 201) |
| **Microsoft-Windows-TerminalServices-*/Operational** | RDP |
| **Microsoft-Windows-Windows Defender/Operational** | การตรวจพบมัลแวร์ (1116/1117), ปิด real-time (5001) |

## ID ที่ต้องจำ (ตาราง SOC Tier 1)

### บัญชีและการเข้าสู่ระบบ
| ID | ความหมาย | ใช้ตรวจ |
|---|---|---|
| **4624** | login สำเร็จ | ดู LogonType, ต้นทาง IP, บัญชี |
| **4625** | login ล้มเหลว | brute force / spraying (นับต่อ IP/บัญชี) |
| **4634 / 4647** | logoff | ระยะเวลา session |
| **4648** | login ด้วยข้อมูลยืนยันที่ระบุเอง (runas) | lateral movement |
| **4672** | ได้สิทธิ์พิเศษ | ยกระดับ/แอดมินเข้า |
| **4740** | บัญชีถูกล็อก | spraying/brute force |
| **4720 / 4722 / 4726** | สร้าง / เปิดใช้ / ลบบัญชี | persistence |
| **4723 / 4724** | เปลี่ยน / ตั้งรหัสผ่านใหม่ | takeover |
| **4728 / 4732 / 4756** | เพิ่มสมาชิกกลุ่ม (global / local / universal) | ยกระดับสิทธิ์ |

### การทำงานและ persistence
| ID | ความหมาย | ใช้ตรวจ |
|---|---|---|
| **4688** | สร้าง process (ต้องเปิด command line) | PowerShell -enc, cmd แปลก, parent-child |
| **7045** (System) / **4697** | ติดตั้ง service | persistence/PsExec |
| **4698 / 4699 / 4702** | สร้าง / ลบ / แก้ scheduled task | persistence |
| **4104** (PowerShell) | เนื้อ script block | ถอดโค้ดที่ซ่อน |
| **4663 / 4656** | เข้าถึง object (ต้องตั้ง SACL) | ไฟล์/คีย์สำคัญ |
| **5140 / 5145** | เข้าถึงแชร์ SMB | lateral movement |
| **4657** | แก้ค่า registry | Run keys |
| **4768 / 4769 / 4771 / 4776** | Kerberos/NTLM (บน DC) | A5-05 |
| **5136** | แก้วัตถุ AD | แก้ GPO/กลุ่ม |

### การลบร่องรอยและป้องกัน
| ID | ความหมาย |
|---|---|
| **1102** (Security) | **ล้าง audit log** — น่าสงสัยเสมอ (ผู้โจมตีทำหลังเสร็จ) |
| **104** (System) | ล้าง log อื่น |
| **4719** | เปลี่ยนนโยบาย audit (ปิดการบันทึก) |
| **5001** (Defender) | ปิด real-time protection |

### Sysmon ที่ควรรู้ (ถ้าติดตั้ง — เห็นมากกว่า Security log มาก)
1 สร้าง process (พร้อม hash, parent) · 3 การเชื่อมต่อเครือข่าย · 7 โหลด image/DLL · 8 CreateRemoteThread · 10 เข้าถึง process (เช่น lsass) · 11 สร้างไฟล์ · 12/13 registry · 22 DNS query · 23 ลบไฟล์

## รูปแบบการวิเคราะห์ (ประยุกต์กับ Lab)
**สูตรอ่านเหตุการณ์:** ใคร (Account) · จากไหน (SourceIP/Workstation) · ทำอะไร (EventID) · เมื่อไร (Time) · สำเร็จไหม · ตามด้วยอะไร

### รูปแบบ 1: brute force แล้วสำเร็จ
`4625` ซ้ำๆ จาก IP เดียว → ตามด้วย `4624` จาก IP เดิม → ผู้โจมตีเข้าได้ (นี่คือส่วนแรกของ Lab) ใน awk: `awk -F, '$2==4625{print $4}' Security.csv | sort | uniq -c | sort -rn`
- Spraying ต่างกัน: หลาย *บัญชี* ที่ล้มเหลวเพียงไม่กี่ครั้งต่อบัญชี จาก IP เดียว

### รูปแบบ 2: ชุด persistence หลังเข้าได้
`4672` → `4688 powershell -enc` → `4720` สร้างบัญชี → `4732` ใส่แอดมิน → `7045` ติดตั้ง service → `4698` task → `1102` ล้าง log ทั้งชุดห่างกัน 2-10 นาที = สัญญาณแรง

### รูปแบบ 3: lateral movement
`4624 type 3` ไปหลายเครื่องด้วยบัญชีเดียวในช่วงสั้น + `7045`/`4697` (PsExec-style) หรือ `4648`

## เก็บ log ให้ใช้ได้จริง
- **เปิด audit ให้พอ:** Advanced Audit Policy (Logon, Account Management, Process Creation + command line, Object Access ตามต้องการ) ผ่าน GPO
- **ขนาด log:** Security log เต็มเร็ว (ค่าเริ่มต้นเล็ก) เพิ่มขนาดเป็นหลักร้อย MB–GB ตามเครื่อง
- **ส่งไปเก็บส่วนกลางทันที:** Windows Event Forwarding หรือ agent ไป SIEM — เพราะผู้โจมตีลบ log ในเครื่องได้ (1102) แต่ลบ log ที่ส่งไปแล้วไม่ได้
- **เวลาต้องตรงกัน** (NTP) ไม่งั้นไทม์ไลน์เพี้ยน
- ติดตั้ง **Sysmon** พร้อมไฟล์ตั้งค่าที่ชุมชนดูแล (ทดสอบก่อนใช้) ช่วยได้มาก

## ส่งออกมาวิเคราะห์ (เหมือนในแล็บ)
```powershell
Get-WinEvent -FilterHashtable @{LogName='Security';StartTime=(Get-Date).AddDays(-1)} |
  Select TimeCreated, Id, @{n='Detail';e={$_.Message.Split("`n")[0]}} |
  Export-Csv Security.csv -NoTypeInformation
```
แล้ววิเคราะห์ด้วย awk/Python (โมดูล A4) หรือ SIEM · ระวัง: ข้อมูล log มี **ข้อมูลส่วนบุคคล** (ชื่อ IP) เก็บอย่างระมัดระวัง · เมื่อเป็นเหตุจริง **สำเนาไฟล์ .evtx ต้นฉบับ + คำนวณ SHA-256** ก่อนวิเคราะห์ (หลักฐานดิจิทัลโมดูล B5)

## มุมมอง Security
- **Blue:** ไม่มี log = ไม่มีการสืบสวน ลงทุนที่การเก็บให้ครบก่อนซื้อเครื่องมือราคาแพง; ทำ detection จากรูปแบบ (ไม่ใช่เหตุการณ์เดี่ยว)
- **Red (lab ตัวเอง):** ผู้โจมตีรู้ว่า log เป็นหลักฐาน จึงลบ (1102), ปิด audit (4719), หรือใช้เทคนิคที่ไม่ทิ้งร่องรอยใน log ปกติ → ฝั่งป้องกันต้องมีหลายชั้น (Sysmon, ส่งออกทันที, EDR)

## ลองทำ (ปิดโมดูล A5 — ทำ Lab A5-L01 ให้ครบ)
1. ตอบ q1–q7 และเป้าหมาย g1–g4 ให้ครบ
2. เขียนไทม์ไลน์ 8-10 บรรทัดเป็นภาษาของคุณเอง (เวลา – เหตุการณ์ – ความหมาย) แล้วเทียบกับสรุปท้ายแล็บ
3. เขียนกฎตรวจจับ 3 ข้อด้วยภาษาธรรมดา เช่น "4625 ≥ 10 ครั้งใน 5 นาทีจาก IP เดียว" "4720 ตามด้วย 4732 ภายใน 10 นาที" "1102 ที่ใดก็ตาม" (ใช้ต่อใน Sigma โมดูล B6)

4. **ฝึกกับ Log Workbench** ชุด "Windows Security events" (~1,450 แถว): password spraying → Kerberoasting → สร้างแอดมินหลังบ้าน → ล้าง log ตอบ 7 ข้อและทำเครื่องหมาย IOC

## ทดสอบตัวเอง
1. 4624 กับ 4625 ต่างกันอย่างไร — **เฉลย** สำเร็จ / ล้มเหลว
2. 1102 สำคัญเพราะ — **เฉลย** บ่งชี้การล้าง audit log มักเป็นการลบร่องรอย
3. ทำไมต้องส่ง log ไปเครื่องกลาง — **เฉลย** ผู้โจมตีลบ log ในเครื่องได้ แต่ที่ส่งไปแล้วลบไม่ได้
4. 7045 และ 4698 ใช้ตรวจอะไร — **เฉลย** persistence ผ่าน service และ scheduled task
5. ชุดเหตุการณ์ใดบอกว่าบัญชีถูกยึดแล้วตั้งหลักแน่น — **เฉลย** 4625 ซ้ำ → 4624 → 4672 → 4720/4732 → 7045/4698 → 1102
