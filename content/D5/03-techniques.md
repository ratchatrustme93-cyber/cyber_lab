---
id: D5-03
title: "เทคนิคการล่า: Stacking, First-seen, Parent-Child"
minutes: 40
sources:
  - "ไม่มีในหนังสือ PDF ที่มี — เขียนจากความรู้ทั่วไปของผู้เขียนหลักสูตรด้าน threat hunting อ้างอิงแนวคิดสาธารณะ เช่น hypothesis-driven hunting และ MITRE ATT&CK"
glossary:
  - { en: "stacking", say: "สแตกกิง", th: "นับความถี่แล้วดูของที่พบน้อย", ex: "Stacking reveals outliers." }
  - { en: "outlier", say: "เอาต์ไลเออร์", th: "ค่าที่ผิดจากพวก", ex: "That host is an outlier." }
  - { en: "first seen", say: "เฟิร์สต์ ซีน", th: "สิ่งที่เพิ่งพบครั้งแรก", ex: "This is a first-seen logon path." }
  - { en: "masquerading", say: "แมสเคอเรดดิง", th: "ปลอมตัวให้ดูเป็นของปกติ", ex: "Masquerading uses a trusted name." }
---

## Stacking (นับความถี่น้อยสุด)
```bash
awk -F, '{c[$2" "$3]++} END{for(k in c) print c[k], k}' processes.csv | sort -n | head
```
ของที่มีบนเกือบทุกเครื่องมักเป็นปกติ ของที่มีสองสามเครื่องควรดู

**หายากไม่เท่ากับร้าย:** โปรแกรมเฉพาะของแผนกเดียวก็หายาก ต้องตรวจกับทะเบียนซอฟต์แวร์ ลายเซ็น และเจ้าของเครื่อง

## ชื่อเดียวกัน ที่อยู่ต่างกัน
`svchost.exe` ของจริงอยู่ใน System32 ตัวที่รันจากโฟลเดอร์ผู้ใช้คือสัญญาณของการปลอมตัว (T1036.005)

## Parent-Child
คู่ที่ผิดธรรมชาติ เช่นโปรแกรมเอกสารเปิด shell หรือ `svchost.exe` ที่แม่ไม่ใช่ `services.exe`

## First-seen
เก็บ baseline ช่วงก่อนหน้า แล้วหาคู่ใหม่ เช่น (บัญชี, เครื่องปลายทาง) ที่ไม่เคยมี

## จังหวะสม่ำเสมอ
การติดต่อออกที่ห่างเท่าๆ กันอาจเป็น beacon (C8-03) แต่ตัวอัปเดตโปรแกรมก็ทำแบบเดียวกัน ต้องดูปลายทางและ process ประกอบ
