---
id: D2-02
title: "กายวิภาคของ Detection Rule และ Sigma"
minutes: 35
sources:
  - "ไม่มีในหนังสือ PDF ที่มี — เขียนจากความรู้ทั่วไปของผู้เขียนหลักสูตรด้าน detection engineering อ้างอิงรูปแบบสาธารณะของ Sigma และ MITRE ATT&CK ตัวเลขในตัวอย่างเป็นข้อมูลสมมติของ lab"
glossary:
  - { en: "selection", say: "ซีเลกชัน", th: "เงื่อนไขที่ต้องการจับ", ex: "The selection matches PowerShell." }
  - { en: "filter", say: "ฟิลเตอร์", th: "เงื่อนไขที่ยกเว้น", ex: "Add a narrow filter." }
  - { en: "severity", say: "ซีเวียริตี", th: "ระดับความรุนแรงของ alert", ex: "Severity is high." }
  - { en: "log source", say: "ล็อก ซอร์ส", th: "ชนิด log ที่ rule ใช้", ex: "The log source is process creation." }
---

## rule ที่ดีตอบได้ว่า
จับ **พฤติกรรม** อะไร ใช้ **log** อะไร ยกเว้นอะไรเพราะอะไร และคนที่รับ alert ต้อง **ทำอะไรต่อ**

## Sigma: รูปแบบกลางที่แปลงไปใช้กับ SIEM ได้
```yaml
title: PowerShell ที่ซ่อนคำสั่งหรือดาวน์โหลดโค้ด
status: experimental
logsource:
  category: process_creation
  product: windows
detection:
  selection:
    Image|endswith: '\powershell.exe'
    CommandLine|contains:
      - '-enc'
      - 'DownloadString'
      - '-w hidden'
  filter_mgmt_agent:
    ParentImage|endswith: '\ccmexec.exe'
    User: 'NT AUTHORITY\SYSTEM'
  condition: selection and not filter_mgmt_agent
falsepositives:
  - สคริปต์ของระบบจัดการเครื่อง
level: high
tags:
  - attack.execution
  - attack.t1059.001
```
ใน filter เงื่อนไขสองบรรทัดต้องจริง **พร้อมกัน** ส่วนรายการใต้ `CommandLine|contains` จริง **ข้อใดข้อหนึ่ง** ก็พอ

## ระดับของสิ่งที่จับ
| จับจาก | ผู้โจมตีเปลี่ยนง่ายแค่ไหน |
|---|---|
| hash ของไฟล์ | ง่ายมาก |
| IP หรือ domain | ง่าย |
| ชื่อเครื่องมือ | ปานกลาง |
| พฤติกรรม (โปรแกรมเอกสารเปิด shell) | ยาก |

แนวคิดนี้เรียกว่า Pyramid of Pain ยิ่งจับที่พฤติกรรม ยิ่งทนต่อการเปลี่ยนแปลง

## จุดที่ rule จับข้อความมักพลาด
PowerShell รับพารามิเตอร์แบบย่อได้ เช่น `-e` หรือ `-ec` แทน `-EncodedCommand` และสลับตัวพิมพ์เล็กใหญ่ได้ จึงควรทดสอบหลายรูปแบบ และใช้ Script Block Logging (event 4104) เสริม

## ลองทำ
เขียน rule แบบเดียวกันสำหรับ "task ใหม่ที่รันไฟล์จาก AppData"
