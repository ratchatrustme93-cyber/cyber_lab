---
id: B6-03
title: Sigma rule — เขียนครั้งเดียว ใช้ได้หลายระบบ
minutes: 35
sources:
  - "เขียนโดยผู้เขียนหลักสูตรจากข้อกำหนดสาธารณะของ Sigma (SigmaHQ sigma-specification) · ผมไม่ได้ติดตั้ง sigma-cli/pySigma ตัวแปลงตัวจริง จึงเขียนตัวประเมินกฎแบบย่อ sigma_lite.py (รองรับชุดย่อยของ Sigma) เพื่อฝึกและทดสอบเอง รันจริงกับ auth.log สังเคราะห์ ไฟล์อยู่ที่ content/logs/tools/ กฎ Sigma จริงต้องผ่านตัวแปลงทางการก่อนใช้ · ต่อยอด B4-07, B6-02"
glossary:
  - { en: "Sigma", say: "ซิกมา", th: "รูปแบบกฎตรวจจับที่เป็นกลางต่อผลิตภัณฑ์ เขียนเป็น YAML", ex: "Write the rule in Sigma." }
  - { en: "logsource", say: "ล็อกซอร์ส", th: "ส่วนของกฎที่ระบุว่ากฎนี้ใช้กับ log ชนิดใด", ex: "Set the logsource to process_creation." }
  - { en: "selection / filter", say: "ซีเลกชัน / ฟิลเตอร์", th: "เงื่อนไขที่ต้องตรง / เงื่อนไขที่ใช้ยกเว้น", ex: "Add a filter to exclude the admin tool." }
  - { en: "field modifier", say: "ฟีลด์ มอดิฟายเออร์", th: "ตัวปรับการเทียบค่า เช่น |contains |endswith |re", ex: "Use the |contains modifier." }
  - { en: "backend / pipeline", say: "แบ็กเอนด์ / ไปป์ไลน์", th: "ตัวแปลงกฎ Sigma ไปเป็น query ของระบบเป้าหมาย / ตัวแมปชื่อฟิลด์", ex: "Convert with the Splunk backend." }
  - { en: "falsepositives", say: "ฟอลส์โพสิทีฟส์", th: "ฟิลด์ของกฎที่ระบุสถานการณ์ปกติที่อาจทำให้ตรงกฎ", ex: "Document the false positives." }
  - { en: "level", say: "เลเวล", th: "ระดับความรุนแรงของกฎ (informational ถึง critical)", ex: "Set level to high." }
---

## ทำไมต้องมีรูปแบบกลาง

กฎตรวจจับที่เขียนเป็น SPL ใช้ใน Elastic ไม่ได้ ใช้ใน Sentinel ไม่ได้ ถ้าเปลี่ยน SIEM ต้องเขียนใหม่ทั้งหมด และแบ่งปันกับชุมชนไม่ได้ **Sigma** แก้ปัญหานี้: เขียน **กฎเป็น YAML ที่อธิบาย "สิ่งที่ตรวจ" ไม่ผูกกับภาษาค้น** แล้วใช้ **ตัวแปลง (backend)** สร้าง query ของแต่ละระบบ (เหมือน Snort/Suricata สำหรับเครือข่าย และ YARA สำหรับไฟล์ — Sigma คือของ log) ชุมชน SigmaHQ มีกฎหลายพันข้อให้ใช้และปรับ (ตรวจสิทธิ์การใช้งานของแต่ละกฎ)

## โครงของกฎ Sigma

```yaml
title: SSH Login After Many Failures (lab sample)
id: 00000000-0000-4000-8000-000000000010          # UUID ไม่ซ้ำ
status: experimental                               # stable / test / experimental
description: ตรวจ login สำเร็จที่ตามหลังการล้มเหลวจำนวนมาก (ต้องใช้ correlation: B6-05)
references: [https://attack.mitre.org/techniques/T1110/]
author: course
date: 2026-12-06
tags: [attack.credential_access, attack.t1110]
logsource: { product: linux, service: auth }
detection:
  selection:
    event: ssh_ok
  condition: selection
falsepositives:
  - ผู้ใช้พิมพ์รหัสผิดหลายครั้ง
level: medium
```
ส่วนสำคัญ: **logsource** (กฎนี้ใช้กับ log ชนิดใด — ตัวแปลงใช้แมปเป็นดัชนี/ฟิลด์จริง), **detection** (หัวใจ: เงื่อนไข) และ **tags/falsepositives/level** (ช่วยคนอื่นใช้และจัดลำดับ) · ข้อมูลเมตาคือสิ่งที่ทำให้กฎ "ดูแลได้" ไม่ใช่แค่ query

### detection: selection, filter, condition
```yaml
detection:
  selection_img:
    Image|endswith: '\powershell.exe'
  selection_enc:
    CommandLine|contains: [' -enc ', ' -EncodedCommand ']     # รายการ = OR
  filter_admin:
    ParentImage|endswith: '\ansible_runner.exe'
  condition: selection_img and selection_enc and not filter_admin
```
กฎการอ่าน:
- ใน selection เดียว **หลายฟิลด์ = AND**, **ค่าที่เป็นลิสต์ = OR**
- `condition` ผสมด้วย `and`, `or`, `not`, วงเล็บ, และ `1 of sel_*` / `all of sel_*`
- **modifier ของค่า:** `|contains`, `|startswith`, `|endswith`, `|re` (regex), `|all` (ทุกค่าในลิสต์ต้องตรง), `|base64`, `|cidr` (ช่วง IP) ฯลฯ — ใช้ให้ตรงกับจุดประสงค์ ไม่เทียบกว้างเกินไป
- **filter** คือที่ที่ใส่ "ข้อยกเว้นที่รู้แล้ว" (เครื่องมือจัดการระบบ) — นี่คือวิธีทำ tuning อย่างมีเอกสาร (B6-04)

## ทดลองจริง: ตัวประเมิน sigma_lite.py

เพื่อให้เห็นกลไก ผมเขียนตัวประเมิน Sigma ชุดย่อยด้วย Python (~50 บรรทัด `content/logs/tools/sigma_lite.py`) รองรับ `|contains/startswith/endswith/re`, ค่าลิสต์, และ condition ที่มี `and/or/not/วงเล็บ/1 of/all of` **ไม่ใช่ตัวแปลงจริง** และไม่รองรับ `count`/`near`/timeframe ของ Sigma ทางการ แต่ทำให้ **ทดสอบกฎกับ log จริงได้ทันที**:
```yaml
title: sudo creates privileged account
detection:
  sel_cmd:
    event: sudo
    raw|contains: [useradd, adduser]
  sel_grp:
    raw|contains: ' sudo '
  filter_change_window:
    user: ansible
  condition: sel_cmd and sel_grp and not filter_change_window
```
ชุดทดสอบ (3 ข้อ ใน `rules_test.py`): (1) `deploy` รัน `useradd -m -G sudo backup2` → **ต้องตรง** (2) `deploy` รัน `apt update` → **ต้องไม่ตรง** (3) `ansible` รัน `useradd ... sudo` → **ต้องไม่ตรง** (ถูกกรองด้วย filter)
```
$ python3 rules_test.py
3/3 tests passed
1 hit(s): ['2026-12-05T03:42:30']
```
(รันจริงแล้ว) กับ auth.log ทั้งไฟล์ (613 เหตุการณ์) กฎตรง **เพียง 1 ครั้ง** คือบรรทัด `useradd -m -G sudo backup2` ตอน 03:42:30 ซึ่งเป็นเหตุการณ์ฝังตัวของผู้โจมตีพอดี และ **ไม่ตรงกับ sudo อีก 11 ครั้งปกติ** (เช่น `apt update`) — พิสูจน์ได้ทั้ง "ดังเมื่อควรดัง" และ "ไม่ดังเมื่อไม่ควร" นี่คือรูปแบบการทดสอบกฎที่ต้องทำทุกครั้ง (B6-07)

## แปลงเป็นระบบจริง: sigma-cli / pySigma

```bash
pip install sigma-cli
sigma plugin list                                    # backend ที่ติดตั้งได้ (splunk, elasticsearch, microsoft365defender ...)
sigma plugin install splunk
sigma convert -t splunk -p splunk_windows rule.yml   # แปลงเป็น SPL
sigma check rule.yml                                 # ตรวจโครงสร้าง/ความถูกต้องของกฎ
```
(ตรวจชื่อ backend/ pipeline กับเอกสารของเวอร์ชันที่ติดตั้ง ผมยังไม่ได้ติดตั้งและยังไม่ได้รันคำสั่งเหล่านี้) **Pipeline** แมปชื่อฟิลด์ใน Sigma (`CommandLine`, `Image`) ไปเป็นชื่อฟิลด์จริงของ SIEM ของคุณ — ขั้นนี้ต้องสอดคล้องกับ **normalization** ใน B6-01 ถ้าฟิลด์ใน SIEM ไม่ตรง กฎแปลงแล้วก็เงียบ

## เขียนกฎ Sigma ที่ดี

1. **หนึ่งกฎ หนึ่งพฤติกรรม** ตั้งชื่อบอกสิ่งที่ตรวจ (ไม่ใช่ชื่อเครื่องมือ)
2. **ผูกกับ ATT&CK** (`tags: attack.t1053.003`) เพื่อวัดความครอบคลุม (D4)
3. **ตรวจที่ชั้นสูงของพีระมิด (B4-03)** — พฤติกรรม/ชื่อพารามิเตอร์ ไม่ใช่แค่แฮช
4. **คิด false positive ล่วงหน้า:** ใส่ `falsepositives` ที่รู้ และ `filter_*` ที่จำเป็น
5. **ระบุ logsource ให้ตรงและตรวจว่ามี log จริง** (กฎ process_creation ต้องมี Sysmon/4688 พร้อม command line)
6. **เลือก level ตามความมั่นใจและผลกระทบ** ไม่ใช่ตามความตื่นเต้น
7. **อย่าใช้ regex หนักเมื่อ contains/endswith พอ** (ประสิทธิภาพ + อ่านง่าย)
8. **เขียนคำอธิบายให้คนที่มา triage ใช้ต่อได้** (B6-06)
9. **ตั้ง `status: experimental` จนผ่านทดสอบ** แล้วค่อยยกเป็น test/stable

## ใช้กฎของชุมชนอย่างปลอดภัย
ดึงกฎจาก SigmaHQ เป็นจุดเริ่มต้น แต่ **ห้ามนำเข้าทั้งก้อนแล้วเปิดแจ้งเตือน** (noise ท่วม): คัดเฉพาะกฎที่ตรงกับ log source ที่คุณมีและภัยที่สนใจ → ทดสอบกับ log ย้อนหลังของคุณ → ปรับ filter → ปล่อยแบบเงียบก่อน (B6-07) · ตรวจสิทธิ์การใช้งานของกฎ (License) และเก็บแหล่งที่มา/เวอร์ชันของกฎในเมตาดาตา

## ข้อจำกัดของ Sigma
- กฎที่ต้อง **correlation/นับ/ลำดับ** (เช่น ล้มเหลวแล้วสำเร็จ) ถูกจำกัดในรูปแบบต้นฉบับ (Sigma Correlation rules เพิ่มเข้ามารุ่นใหม่ ตรวจเวอร์ชัน) หลายครั้งต้องเขียน logic ฝั่ง SIEM เสริม (B6-05)
- การแปลงไม่สมบูรณ์เสมอ บางความสามารถของ SIEM ไม่มีใน Sigma
- กฎดีแต่ฟิลด์ไม่ถูก parse = เงียบ

## มุมมอง Security
- **Blue:** Sigma ทำให้ความรู้ตรวจจับ "พกพาได้" และทำ detection-as-code ได้ (B6-07) ลดการผูกกับผู้ขาย
- **Red (lab ตัวเอง):** อ่านกฎ Sigma ของเทคนิคที่คุณฝึก จะบอกว่าฝั่งป้องกัน "เห็น" อะไรของคุณ (ชื่อพารามิเตอร์ พาธ ลำดับโปรเซส) ซึ่งใช้ออกแบบการทดสอบ Purple (D2)

## ลองทำ
1. รัน `python3 rules_test.py` ใน `content/logs/tools` ตรวจว่าผ่าน 3/3 และ 1 hit
2. เขียนกฎใหม่ (YAML) ตรวจ `crontab -e` ที่รันผ่าน sudo นอกบัญชีที่อนุญาต ตั้ง filter และเพิ่มชุดทดสอบ 3 ข้อ (ตรง/ไม่ตรง/ถูกกรอง) ใน `rules_test.py`
3. ทำให้กฎล้มเหลวโดยตั้งใจ (ลบ filter) และดูว่าชุดทดสอบจับได้ไหม
4. อ่านกฎ Sigma สาธารณะ 2 ข้อของ T1053.003 (cron) แล้วเขียนว่า logsource ต้องมีอะไรในระบบคุณ

## ทดสอบตัวเอง
1. ในกฎ Sigma หลายฟิลด์ใน selection เดียวและค่าที่เป็นลิสต์ ต่างกันอย่างไร — **เฉลย** หลายฟิลด์ = AND ค่าลิสต์ในฟิลด์เดียว = OR
2. filter ใน detection มีไว้ทำอะไร — **เฉลย** ยกเว้นสถานการณ์ปกติที่รู้แล้ว (เป็นการ tuning ที่มีเอกสาร)
3. pipeline ของตัวแปลงทำอะไร — **เฉลย** แมปชื่อฟิลด์ใน Sigma ไปเป็นชื่อฟิลด์จริงของ SIEM
4. ทำไมกฎตรวจ sudo useradd ของเราไม่ตรงกับ sudo 11 ครั้งปกติ — **เฉลย** เงื่อนไขต้องมี useradd/adduser และ sudo ในคำสั่ง ส่วนคำสั่งอื่นเช่น apt update ไม่ตรง
5. ทำไมไม่ควรนำกฎชุมชนมาเปิดทั้งก้อน — **เฉลย** อาจไม่ตรงกับ log/ภัยของเรา และท่วม noise ต้องคัด ทดสอบ ปรับก่อน
