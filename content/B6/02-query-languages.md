---
id: B6-02
title: ภาษา query — Elastic และ Splunk SPL เบื้องต้น
minutes: 35
sources:
  - "เขียนโดยผู้เขียนหลักสูตรจากเอกสารสาธารณะของ Elastic (KQL, EQL, ES|QL) และ Splunk (SPL) · ผมไม่ได้ติดตั้ง Elastic หรือ Splunk จึงไม่ได้รัน query ในบทนี้บนระบบเหล่านั้น เพื่อให้ฝึกได้จริง ผมจำลองแนวคิดเดียวกันด้วย SQL บน SQLite (รันจริงกับ auth.log สังเคราะห์) ไวยากรณ์ของ SPL/KQL ตรวจกับเอกสารของเวอร์ชันที่ใช้ · ต่อยอด B6-01"
glossary:
  - { en: "query", say: "เควียรี", th: "คำสั่งค้นข้อมูล", ex: "Write a query for failed logins." }
  - { en: "SPL", say: "เอสพีแอล", th: "Search Processing Language ภาษาค้นของ Splunk แบบท่อ (pipe)", ex: "SPL chains commands with pipes." }
  - { en: "KQL", say: "เคคิวแอล", th: "Kibana Query Language (Elastic) หรือ Kusto Query Language (Microsoft) ตามบริบท", ex: "Use KQL in Kibana." }
  - { en: "aggregation", say: "แอกเกรเกชัน", th: "การรวมกลุ่มและสรุป เช่น นับ/เฉลี่ย", ex: "Aggregate by source IP." }
  - { en: "time window", say: "ไทม์ วินโดว์", th: "ช่วงเวลาที่ค้น", ex: "Search the last 24 hours." }
  - { en: "field extraction", say: "ฟีลด์ เอ็กซ์แทรกชัน", th: "การดึงฟิลด์จากข้อความดิบตอนค้น", ex: "Use rex for field extraction." }
  - { en: "threshold query", say: "เทรชโฮลด์ เควียรี", th: "query ที่นับแล้วเทียบเกณฑ์", ex: "A threshold query counts failures per IP." }
---

> ไวยากรณ์ของแต่ละผลิตภัณฑ์เปลี่ยนตามเวอร์ชัน ตัวอย่าง SPL/KQL ในบทนี้เขียนจากเอกสารและ **ผมไม่ได้รัน** กับระบบจริง ตรวจกับเอกสารทางการก่อนใช้ ส่วนตัวอย่าง SQL รันจริงแล้ว

## หลักคิดที่ใช้ได้กับทุกภาษา

ไม่ว่า Splunk, Elastic, Sentinel, Wazuh, หรือ SQL คำถามทุกข้อประกอบจาก 5 ส่วน:
1. **ขอบเขตเวลา** (ช่วงที่ค้น — ใหญ่เกินช้าและแพง)
2. **กรอง** (เหตุการณ์ชนิดใด แหล่งใด) — ทำ **ก่อน** เสมอ
3. **ดึง/แปลงฟิลด์** (ถ้ายังไม่ได้ parse)
4. **รวมกลุ่มและนับ** (แจกแจงต่อ IP/บัญชี/เวลา)
5. **เรียง/จำกัด/ตีความ** (top 10, เกินเกณฑ์)
ถ้าคุณคิดเป็นขั้นนี้ได้ จะเขียนได้ทุกภาษาโดยเปิดเอกสารหาแค่ไวยากรณ์

## ภาษาแบบท่อ (pipe): Splunk SPL

SPL ต่อคำสั่งด้วย `|` เหมือนเชลล์ (A1, A4):
```spl
index=linux sourcetype=auth earliest=-24h "Failed password"
| rex "Failed password for (invalid user )?(?<user>\S+) from (?<src_ip>\S+)"
| stats count AS fails, dc(user) AS users BY src_ip
| where fails > 10
| sort - fails
```
อ่านทีละขั้น: กรองดัชนี/ชนิดข้อมูล/เวลา/ข้อความ → `rex` ดึงฟิลด์ด้วย regex → `stats` นับ (`dc` = distinct count) แยกตาม IP → `where` เกณฑ์ → `sort -` มากไปน้อย · คำสั่งที่ควรรู้: `search`, `where`, `eval` (คำนวณ/สร้างฟิลด์), `stats`, `timechart` (กราฟเวลา), `table`, `dedup`, `transaction` (จัดกลุ่มเหตุการณ์ต่อเนื่อง), `join`/`lookup` (เสริมข้อมูล เช่นรายการ IP ที่รู้จัก), `top/rare`
ตัวอย่างค้นหา "ล้มเหลวแล้วสำเร็จ":
```spl
index=linux sourcetype=auth (("Failed password") OR ("Accepted password"))
| rex "(?<outcome>Failed|Accepted) password for (invalid user )?(?<user>\S+) from (?<src_ip>\S+)"
| stats count(eval(outcome="Failed")) AS fails, count(eval(outcome="Accepted")) AS oks, min(_time) AS first, max(_time) AS last BY src_ip
| where fails >= 10 AND oks >= 1
```

## ภาษาของ Elastic: KQL, EQL, ES|QL

- **KQL** (Kibana Query Language) — ค้นใน Discover/แดชบอร์ดเป็นรูปฟิลด์:ค่า:
  ```
  event.action : "ssh_fail" and source.ip : "203.0.113.50"
  event.category : "authentication" and event.outcome : "failure" and not user.name : "healthcheck"
  ```
- **EQL** (Event Query Language) — ตรวจ **ลำดับเหตุการณ์** ได้ในตัว เหมาะกับ correlation (B6-05):
  ```
  sequence by source.ip with maxspan=30m
    [ authentication where event.outcome == "failure" ] with runs=10
    [ authentication where event.outcome == "success" ]
  ```
  แปลว่า: ล้มเหลว 10 ครั้งแล้วสำเร็จจาก IP เดียวกันในเวลาไม่เกิน 30 นาที
- **ES|QL** (ภาษาท่อรุ่นใหม่ของ Elastic) คล้าย SPL:
  ```
  FROM logs-auth-* | WHERE event.action == "ssh_fail" | STATS fails = COUNT(*) BY source.ip | WHERE fails > 10 | SORT fails DESC
  ```
(ความสามารถและไวยากรณ์ของแต่ละภาษาต่างตามเวอร์ชัน ตรวจเอกสารที่ตรงกับที่ติดตั้ง)
อีกตัวที่ควรรู้: **KQL (Kusto)** ของ Microsoft Sentinel — ภาษาท่อ: `SecurityEvent | where EventID == 4625 | summarize fails=count() by IpAddress, bin(TimeGenerated, 10m) | where fails > 10`

## เทียบ SPL กับ SQL (ฝึกได้จริงบนเครื่องคุณ)

คิดแบบเดียวกัน เขียนต่างกัน — ผมเขียนคำถามเดียวกันเป็น SQL บน mini-SIEM (SQLite, B6-01) และรันจริงกับ auth.log ของ Workbench:
| ต้องการ | SPL (แนวคิด) | SQL (รันจริง) |
|---|---|---|
| ล้มเหลวต่อ IP | `... \| stats count BY src_ip` | `select src_ip, count(*) from ev where event='ssh_fail' group by src_ip` |
| เกินเกณฑ์ | `\| where count>10` | `... having count(*) > 10` |
| ผู้ใช้ไม่ซ้ำ | `dc(user)` | `count(distinct user)` |
| เรียงมาก→น้อย | `\| sort - count` | `order by c desc` |
| ช่วงเวลา | `earliest=-30m` | `ts >= datetime(x,'-30 minutes')` |
ผลที่ได้จริง (นำมาจากการรัน): IP `203.0.113.50` ล้มเหลว 420 ครั้งกับ 13 ชื่อบัญชี; IP `10.0.0.12` (ภายใน) ล้มเหลว 4 ครั้งกับ 1 บัญชี — ทั้งหมดเป็นคำถามเดียวกัน ต่างแค่ไวยากรณ์ ผู้ที่เขียน SQL ได้จะย้ายไป SPL/ES|QL ใน 1-2 ชั่วโมง

## ลวดลาย query ที่ใช้บ่อยใน security

| ลวดลาย | ใช้หาอะไร |
|---|---|
| **นับต่อ key เกินเกณฑ์** | brute force, สแกน, ท่วมคำขอ (B2-02, B3-05) |
| **distinct count** | spraying (บัญชีไม่ซ้ำต่อ IP), สแกนพอร์ต (พอร์ตไม่ซ้ำต่อต้นทาง) |
| **การหายากสุด (rare/least common)** | โปรเซสแม่-ลูกที่ไม่เคยเห็น, User-Agent ใหม่, โดเมนที่ถามน้อยมาก (B2-04) |
| **Time bucket** | beacon/จุดพุ่ง (นับต่อ 10 นาที, B2-06) |
| **Sequence/ก่อน-หลัง** | ล้มเหลว→สำเร็จ, สร้างบัญชี→เปลี่ยน sudo (B6-05) |
| **Lookup/Join กับ intel** | IP/โดเมนใน IOC list (B4-07) |
| **เทียบกับ baseline** | วันนี้เทียบค่าเฉลี่ย 30 วัน (B6-04) |

## เขียน query ให้เร็วและถูก
1. **กรองเวลาและดัชนีก่อนเสมอ** แล้วค่อยกรองข้อความ ปัญหาประสิทธิภาพส่วนใหญ่มาจากการค้นกว้างเกิน
2. **ตรวจจำนวนผลลัพธ์ด้วยตา** เทียบกับวิธีอื่น (ตัวเลข grep/ SQL) ก่อนไว้ใจ (เหมือน parser B6-01)
3. **ระวังเวลา:** `_time` เป็น UTC หรือท้องถิ่น? ช่วง `earliest/latest` ตรงกับ timezone ที่ตั้งใจไหม (B2-06)
4. **ระวัง case-sensitivity และการเว้นวรรค** ของฟิลด์ (บางภาษาแยกตัวพิมพ์เล็กใหญ่)
5. **อย่าใส่ข้อมูลอ่อนไหวในคำค้น** เก็บไว้ในประวัติการค้น (ใคร เมื่อไร ค้นอะไร มี audit)
6. **บันทึก query ที่ใช้ได้ผล** เป็นไลบรารี (saved search/ใน git) พร้อมคำอธิบายและตัวอย่างผล
7. **ทดสอบด้วยข้อมูลที่รู้คำตอบ** (log ที่ฝังเหตุการณ์ไว้ — Workbench ชุดนี้ทำหน้าที่นั้น)

## ข้อควรระวัง
- query ที่ **ไม่เจออะไร** ไม่ได้แปลว่า "ปลอดภัย" อาจไม่มี log, ฟิลด์ผิดชื่อ, หรือช่วงเวลาผิด
- ค้นกว้างเกินทำให้ระบบช้าส่งผลต่อทีมอื่น (มีโควตา/สิทธิ์)
- สิทธิ์การค้น: ข้อมูลบางชุด (HR, สุขภาพ) จำกัดเฉพาะผู้ได้รับอนุญาต (PDPA)

## มุมมอง Security
- **Blue:** ความสามารถ query คือ "ทักษะพื้นฐานของนักวิเคราะห์ SOC" เร็วและแม่นเท่าไร การตอบสนองเร็วเท่านั้น
- **Red (lab ตัวเอง):** หลังทดสอบ lab ของตัวเอง เขียน query หาสิ่งที่คุณเพิ่งทำ ถ้าหาไม่เจอ แปลว่าฝั่งป้องกันก็จะไม่เจอเช่นกัน — ช่องว่างของการตรวจจับ (D2, D4)

## ลองทำ
1. รัน `python3 tune.py` และ `python3 mini_siem.py ../auth.log` (ใน `content/logs/tools`) แล้วเขียน SQL ใหม่ 3 ข้อของคุณเอง เช่น "บัญชีที่ถูกลองมากกว่า 1 IP", "sudo ที่เกิดภายใน 5 นาทีหลัง login สำเร็จ"
2. แปลง SQL ทั้ง 3 ข้อเป็น SPL และ ES|QL ด้วยตัวเอง (ตรวจจากเอกสาร) แล้วบันทึกข้อแตกต่าง
3. เขียน query แบบ "rare" สำหรับชื่อบัญชีที่ปรากฏเพียงครั้งเดียวใน auth.log และดูว่ามีความหมายหรือเป็น noise
4. เขียน query EQL แนวคิด "ล้มเหลว 10 ครั้งแล้วสำเร็จ แล้ว useradd ภายใน 10 นาที" (ข้อมูลใน Workbench มีเหตุการณ์นี้)

## ทดสอบตัวเอง
1. ลำดับขั้นการคิด query คืออะไร — **เฉลย** กำหนดเวลา กรอง ดึงฟิลด์ รวมกลุ่ม แล้วเรียง/เทียบเกณฑ์
2. ทำไมต้องกรองเวลาและดัชนีก่อน — **เฉลย** ลดข้อมูลที่ต้องสแกน ทำให้เร็วและไม่แย่งทรัพยากร
3. EQL ได้เปรียบอะไรเมื่อเทียบกับ KQL — **เฉลย** ตรวจ sequence/ลำดับเหตุการณ์ในเวลาที่กำหนดได้ในตัว
4. query ไม่พบผล แปลว่าปลอดภัยหรือไม่ — **เฉลย** ไม่ อาจไม่มี log ฟิลด์ผิด หรือช่วงเวลาผิด
5. distinct count ช่วยตรวจอะไรเป็นพิเศษ — **เฉลย** spraying (หลายบัญชีต่อ IP) และสแกนพอร์ต (หลายพอร์ตต่อต้นทาง)
