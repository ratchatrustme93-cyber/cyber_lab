---
id: B6-07
title: Detection-as-code และการทดสอบ rule
minutes: 30
sources:
  - "เขียนโดยผู้เขียนหลักสูตรจากแนวปฏิบัติทั่วไปของ detection engineering (กฎเป็นโค้ด, version control, CI, ชุดทดสอบ) · ชุดทดสอบ rules_test.py รันจริง 3/3 ผ่านกับ sigma_lite.py ใน content/logs/tools · ตัวอย่าง CI และ git hook เป็นแนวคิด ไม่ได้รันบนระบบ CI จริง · ต่อยอด B6-03 ถึง B6-05"
glossary:
  - { en: "detection-as-code", say: "ดีเทคชัน แอส โค้ด", th: "จัดการกฎตรวจจับเหมือนซอฟต์แวร์ คือเก็บใน Git ทดสอบ รีวิว ปล่อยอัตโนมัติ", ex: "Detection-as-code makes rules reviewable." }
  - { en: "version control", say: "เวอร์ชัน คอนโทรล", th: "ระบบเก็บประวัติการแก้ไข เช่น Git", ex: "Keep rules under version control." }
  - { en: "unit test", say: "ยูนิต เทสต์", th: "การทดสอบหน่วยเล็ก เช่นกฎหนึ่งข้อกับตัวอย่างหนึ่งชุด", ex: "Write a unit test for every rule." }
  - { en: "regression", say: "รีเกรสชัน", th: "ของที่เคยใช้ได้กลับพังหลังแก้", ex: "A tuning change caused a regression." }
  - { en: "CI pipeline", say: "ซีไอ ไปป์ไลน์", th: "ขั้นตอนอัตโนมัติที่รันทดสอบทุกครั้งที่แก้", ex: "The CI pipeline runs the rule tests." }
  - { en: "staged rollout", say: "สเตจ โรลเอาต์", th: "ปล่อยทีละขั้น เช่น เงียบก่อนแล้วค่อยแจ้งเตือน", ex: "Use a staged rollout for new rules." }
  - { en: "purple team test", say: "เพอร์เพิล ทีม เทสต์", th: "จำลองเทคนิคโจมตีเพื่อดูว่ากฎจับได้ไหม", ex: "Validate the rule with a purple team test." }
---

## ทำไมกฎต้องเป็นโค้ด

กฎที่แก้กันในหน้าเว็บของ SIEM มีปัญหา: ไม่รู้ใครแก้อะไรเมื่อไร ย้อนกลับไม่ได้ ไม่มีใครรีวิว ไม่ได้ทดสอบ และพังเงียบๆ หลังจูน (B6-04) **Detection-as-code** คือจัดการกฎเหมือนซอฟต์แวร์: เก็บเป็นไฟล์ (Sigma YAML, B6-03) ใน Git, แก้ผ่าน pull request ที่มีคนรีวิว, **รันชุดทดสอบอัตโนมัติ** ก่อนปล่อย และปล่อยเป็นขั้น ผลคือ audit ได้ ย้อนได้ ทำงานร่วมกันได้ และมั่นใจว่ากฎยังทำงาน

## โครงโฟลเดอร์ที่แนะนำ
```
detections/
  rules/linux/ssh_success_after_bruteforce.yml
  rules/linux/sudo_create_privileged_account.yml
  tests/sudo_create_privileged_account/
      positive.json      # เหตุการณ์ที่ต้องตรง
      negative.json      # เหตุการณ์ปกติที่ต้องไม่ตรง
      filtered.json      # เหตุการณ์ที่ถูก filter ยกเว้น
  allowlists/            # รายการยกเว้น มีเจ้าของ+วันหมดอายุ (B6-04)
  README.md              # วิธีเพิ่มกฎ, เกณฑ์รีวิว
```

## ชุดทดสอบของกฎ: 3 ประเภทที่ต้องมี

| ประเภท | ถามว่า | ถ้าขาด |
|---|---|---|
| **Positive** | ข้อมูลโจมตีทำให้กฎดังไหม | กฎเงียบตอนจำเป็น (FN) |
| **Negative** | ข้อมูลปกติทำให้กฎเงียบไหม | กฎท่วม (FP) |
| **Filter/edge** | ข้อยกเว้นทำงานและไม่กว้างเกินไหม | ช่องโหว่ให้ผู้โจมตีหลบ หรือยกเว้นไม่ทำงาน |
ตัวอย่างที่รันจริงแล้ว (`rules_test.py`):
```python
pos  = {"event":"sudo","user":"deploy","raw":"sudo: deploy : COMMAND=/usr/sbin/useradd -m -G sudo backup2"}
neg1 = {"event":"sudo","user":"deploy","raw":"sudo: deploy : COMMAND=/usr/bin/apt update"}
neg2 = {"event":"sudo","user":"ansible","raw":"sudo: ansible : COMMAND=/usr/sbin/useradd -m -G sudo svc1"}
assert matches(RULE,pos)  is True
assert matches(RULE,neg1) is False
assert matches(RULE,neg2) is False
```
ผลจริง: `3/3 tests passed` และกับ auth.log ทั้งไฟล์ได้ **1 hit** (03:42:30) ถ้ามีคนแก้ filter แล้ว neg2 กลับตรง ชุดทดสอบจะล้มทันที (regression) — นี่คือคุณค่าหลัก

### ทดสอบกับข้อมูลย้อนหลัง (backtest)
นอกจาก unit test ให้รันกฎกับ log ปกติย้อนหลัง 30 วันของจริง: นับแจ้งเตือนที่จะเกิดต่อวัน เพื่อประมาณภาระ analyst **ก่อน** เปิดใช้ — ทำใน B6-04 ด้วยการกวาดพารามิเตอร์ (`tune.py`) เช่นเดียวกัน

### ทดสอบกับการโจมตีจริงใน lab (purple test)
ข้อมูลสังเคราะห์พิสูจน์ว่าตรรกะถูก แต่ **ไม่พิสูจน์ว่า log จริงมีฟิลด์นั้น** ใน lab ของตัวเอง (VM ที่คุณเป็นเจ้าของ) ให้จำลองเทคนิคจริง (เช่นสร้างบัญชี sudo) แล้วดูว่า log ถูกเก็บ ถูก parse เข้า SIEM และกฎดัง ครบทั้งสาย (end-to-end) การทดสอบนี้บอกช่องว่างของ log source/parse ที่ unit test ไม่เห็น (D2, D4)

## CI: ให้เครื่องตรวจทุกครั้งที่แก้
ขั้นตอนมาตรฐานเมื่อมี pull request (แนวคิด ไม่ได้รันบน CI จริงที่นี่):
1. **ตรวจรูปแบบ:** YAML ถูกต้อง มีฟิลด์บังคับ (title, id ไม่ซ้ำ, logsource, tags, falsepositives, level)
2. **รัน unit test** ทุกกฎที่เปลี่ยน (และกฎทั้งหมดเป็นระยะ)
3. **แปลงด้วยตัวแปลง** (B6-03: `sigma check/convert`) ให้แน่ใจว่าแปลงได้
4. **ตรวจนโยบาย:** ไม่มี allowlist แบบ wildcard กว้าง, ทุกยกเว้นมีเจ้าของ+วันหมดอายุ, level สอดคล้องกับ ATT&CK
5. **รีวิวโดยคนอย่างน้อยหนึ่งคน** (four-eyes) โดยเฉพาะการแก้ allowlist
ตัวอย่าง script ตรวจฟิลด์บังคับ (ทดสอบแล้วว่ารันได้กับกฎตัวอย่างใน B6-03 ที่คัดลอกลงไฟล์):
```python
import sys, yaml
REQ = ["title","id","status","logsource","detection","level"]
for p in sys.argv[1:]:
    r = yaml.safe_load(open(p))
    miss = [k for k in REQ if k not in r]
    if miss: print(f"FAIL {p}: missing {miss}"); sys.exit(1)
print("ok")
```
(ใช้ `yaml.safe_load` เสมอ ไม่ใช่ `yaml.load` — ไฟล์กฎที่มาจากคนอื่นอาจมีโครงสร้างอันตราย)

## ปล่อยเป็นขั้น (staged rollout)
1. **Experimental / เงียบ:** กฎทำงานแต่ **ไม่แจ้งเตือนคน** บันทึกเฉพาะจำนวนและตัวอย่าง (1-2 สัปดาห์)
2. **ทบทวนผล:** ดูแจ้งเตือนที่จะเกิด จูน (B6-04)
3. **เปิดแจ้งเตือนระดับต่ำ** แล้วค่อยยกระดับเมื่อ precision ดี
4. **ผูก playbook** (B6-06) ก่อนยกเป็น high/critical
5. **ทบทวนเป็นรอบ:** กฎที่ไม่ดังเลยนาน ตรวจว่ายังมี log ไหม (กฎเงียบ) หรือภัยนี้หมดไปหรือไม่
กฎ **ที่ใช้เหตุจริงใน IR (B5)** ให้เขียนกลับเป็นกฎใหม่เสมอ (lessons learned → detection)

## วัดสุขภาพของคลังกฎ
- จำนวนกฎต่อเทคนิค ATT&CK (ความครอบคลุม, D4) และต่อขั้น kill chain
- สัดส่วนกฎที่มีชุดทดสอบ ควรเป็น 100%
- กฎที่ **ไม่ดังเลย 90 วัน** (เงียบเพราะไม่มีภัย หรือเพราะพัง?)
- กฎที่ FP สูงสุด 10 อันดับ
- อายุของ allowlist ที่หมดอายุ
- เวลาตั้งแต่เกิดเหตุใหม่ถึงกฎถูกปล่อย (detection lead time)

## ความปลอดภัยของไปป์ไลน์กฎ
- repo กฎเป็นเป้าหมาย: ผู้โจมตีที่แก้กฎหรือ allowlist ได้ = ทำให้ตาบอด → จำกัดสิทธิ์ push, บังคับรีวิว, ลงลายเซ็น commit (ถ้าทำได้), เปิด audit
- **อย่าใส่ความลับ** (token API, รหัสผ่าน) ในไฟล์กฎหรือ repo
- กฎที่ดึงจากชุมชนคือโค้ดภายนอก: ตรวจก่อนรวม ไม่รันสคริปต์ใดอัตโนมัติจากต้นทางที่ไม่เชื่อถือ

## มุมมอง Security
- **Blue:** การตรวจจับที่ไม่ถูกทดสอบคือความเชื่อ ไม่ใช่ความสามารถ ชุดทดสอบทำให้ "ปรับกฎ" ปลอดภัยพอจะทำบ่อยๆ
- **Red (lab ตัวเอง):** เทคนิคที่คุณฝึกกลายเป็นชุดทดสอบ positive ของฝั่งป้องกัน (Purple, D1) ทุกรอบการฝึก ควรจบด้วย "กฎใดจับได้ กฎใดพลาด และเพิ่มกฎ/log อะไร"

## ลองทำ
1. เพิ่มกฎ YAML ใหม่ (เช่นตรวจ `crontab -e` ผ่าน sudo จากบัญชีนอกรายการ) ลง `rules_test.py` พร้อม positive/negative/filtered อย่างละ 1 และให้ผ่าน
2. ตั้งใจทำให้ฟิลเตอร์พัง (ลบ `filter_change_window`) ดูว่าชุดทดสอบล้มที่ข้อไหน
3. เขียน script ตรวจฟิลด์บังคับข้างบนไว้เป็นไฟล์ แล้วลองกับกฎที่ขาด `level`
4. วางแผน staged rollout ของกฎ "ssh success after bruteforce" ใน 4 สัปดาห์ พร้อมเกณฑ์ผ่านแต่ละขั้น

## ทดสอบตัวเอง
1. ประโยชน์หลักของการเก็บกฎใน Git — **เฉลย** ประวัติ รีวิว ย้อนกลับ ตรวจสอบได้ และทดสอบอัตโนมัติ
2. ชุดทดสอบ 3 ประเภทของกฎ — **เฉลย** positive, negative, filter/edge
3. ทำไม unit test ยังไม่พอ ต้องมี purple test — **เฉลย** ข้อมูลสังเคราะห์ไม่พิสูจน์ว่า log จริงมีฟิลด์ และถูก parse เข้า SIEM
4. staged rollout ช่วยอะไร — **เฉลย** ทดสอบภาระ/FP กับข้อมูลจริงโดยยังไม่รบกวนคน ก่อนเปิดแจ้งเตือน
5. ทำไม repo กฎต้องป้องกัน — **เฉลย** ผู้โจมตีที่แก้กฎหรือ allowlist ได้จะทำให้ฝั่งป้องกันตาบอด
