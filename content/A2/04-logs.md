---
id: A2-04
title: ระบบ Log ของ Linux — /var/log, rsyslog, journalctl
minutes: 25
lab: A2-L01
sources:
  - "How Linux Works (3rd ed.) หัวข้อ 7.1 System Logging (syslog/journald, journalctl -u/-S/-r/-k, ฟิลด์ _PID, สิทธิ์กลุ่ม adm)"
  - "การใช้ log เพื่อสืบสวนเหตุการณ์ เป็นการต่อยอดของผู้เขียนหลักสูตร"
glossary:
  - { en: "log", say: "ล็อก", th: "บันทึกเหตุการณ์ที่ระบบหรือโปรแกรมเขียนไว้", ex: "Check the log first." }
  - { en: "syslog", say: "ซิสล็อก", th: "มาตรฐาน/บริการรับ-เก็บข้อความ log", ex: "Programs send messages to syslog." }
  - { en: "journald", say: "เจอร์นัลดี", th: "บริการ log ของ systemd (เก็บแบบไบนารี)", ex: "journald stores logs in binary." }
  - { en: "facility", say: "เฟซิลิตี", th: "หมวดของข้อความ log เช่น auth, cron, kern", ex: "The facility is auth." }
  - { en: "severity", say: "เซเวอริตี", th: "ระดับความร้ายแรง (emerg ถึง debug)", ex: "Errors have higher severity." }
  - { en: "timestamp", say: "ไทม์สแตมป์", th: "เวลาที่บันทึก", ex: "Check the timestamp." }
  - { en: "log rotation", say: "ล็อก โรเทชัน", th: "การหมุนไฟล์ log เก่าเก็บและบีบอัด", ex: "Log rotation frees disk space." }
---

## ทำไม log สำคัญที่สุดสำหรับ Blue Team

เมื่อมีอะไรผิดปกติ log คือ "กล้องวงจรปิด" ของเซิร์ฟเวอร์ หนังสือย้ำว่า *"เมื่อมีอะไรผิดพลาดและไม่รู้จะเริ่มตรงไหน ให้เปิดดู log ก่อนเสมอ"* ทักษะอ่าน log เร็วคือแก่นของงาน SOC และ incident response

หน้าตาข้อความ log ทั่วไป:
```
Aug 19 17:59:48 duplex sshd[484]: Server listening on 0.0.0.0 port 22.
└── เวลา ──────┘ └host┘ └โปรแกรม[PID]┘ └─────── ข้อความ ───────────────┘
```
ทุกข้อความมี: **เวลา, ชื่อเครื่อง, โปรแกรม (และ PID), เนื้อความ** และอีก 2 ฟิลด์: **facility** (หมวด) กับ **severity** (ความร้ายแรง)

## สองระบบ log ที่อยู่ร่วมกัน

| ระบบ | เก็บอย่างไร | อ่านด้วย |
|---|---|---|
| **journald** (มากับ systemd) | ไบนารี `/var/log/journal` | `journalctl` |
| **syslog** แบบดั้งเดิม (`rsyslogd`) | ไฟล์ข้อความธรรมดาใน `/var/log` | `cat`, `less`, `grep`, `tail` |

หลายเครื่องใช้ **ทั้งสอง** (journald รับก่อน แล้วส่งต่อให้ rsyslog เขียนเป็นไฟล์) บางโปรแกรมข้ามทั้งสองและเขียนไฟล์ของตัวเอง (เช่น nginx เขียน `/var/log/nginx/access.log`)

**ตรวจว่าเครื่องคุณใช้อะไร:** รัน `journalctl` (ถ้ามีผลลัพธ์ = มี journald), หา `rsyslogd` ใน `ps aux`, ดู `/etc/rsyslog.conf`

## ไฟล์ใน /var/log ที่ต้องรู้

| ไฟล์/โฟลเดอร์ | เก็บอะไร | ใช้สืบสวนเรื่อง |
|---|---|---|
| `syslog` (Debian/Ubuntu) / `messages` (RHEL) | ข้อความทั่วไปของระบบ | ภาพรวม ลำดับเหตุการณ์ |
| **`auth.log`** (Debian) / `secure` (RHEL) | login, sudo, su, ssh | ใครเข้า ใครพยายามเข้า (บทถัดไป) |
| `kern.log`, `dmesg` | ข้อความ kernel | ฮาร์ดแวร์ ไดรเวอร์ firewall |
| `cron.log` / ใน syslog | การรัน cron | งานตั้งเวลา |
| `nginx/`, `apache2/` | access.log + error.log | คำขอเว็บ การโจมตีเว็บ |
| `mysql/`, `postgresql/` | log ฐานข้อมูล | |
| `wtmp`, `btmp`, `lastlog` | **ไบนารี** ประวัติ login | อ่านด้วย `last`, `lastb`, `lastlog` ไม่ใช่ cat |
| `journal/` | ที่เก็บของ journald | |

## journalctl: ตัวกรองที่ใช้จริง

เปล่าๆ จะได้ทุกข้อความตั้งแต่เก่าสุด (เหมือนก๊อกน้ำดับเพลิง) จึงต้องกรอง:

| ต้องการ | คำสั่ง |
|---|---|
| ของบริการ | `journalctl -u cron` (ไม่ต้องใส่ .service) |
| ย้อนหลัง 4 ชั่วโมง | `journalctl -S -4h` (`-S` = since) |
| ตั้งแต่เวลา/วันที่ | `journalctl -S 06:00:00` · `-S 2026-12-05` · `-S '2026-12-05 14:30'` |
| ถึงเวลา | `-U ...` (until) |
| ล่าสุดก่อน | `journalctl -r` (reverse) |
| N บรรทัดท้าย | `journalctl -n 20` |
| ตามสด | `journalctl -f` |
| ข้อความ kernel | `journalctl -k` |
| ของ PID เดียว | `journalctl _PID=8792` |
| ความร้ายแรง | `journalctl -p err` (err และสูงกว่า) |
| ดูค่าที่มีของฟิลด์ | `journalctl -F _SYSTEMD_UNIT` |

ผสมกันได้ เช่น `journalctl -u ssh -S -1d -p warning`

**สิทธิ์:** ต้องเป็น root หรืออยู่ในกลุ่ม **`adm`** หรือ `systemd-journal` ถึงจะเห็นของทุกคน ผู้ใช้ทั่วไปเห็นแค่ของตัวเอง นี่คือเหตุผลที่บัญชีนักวิเคราะห์มักอยู่กลุ่ม adm

## อ่านไฟล์ log ด้วยเครื่องมือจากบท A1

ทุกอย่างที่เรียนมาใช้ได้เต็มที่ เพราะ log คือไฟล์ข้อความ:
```bash
tail -n 50 /var/log/syslog                         # ล่าสุด
grep -i 'failed' /var/log/auth.log                 # หาคำ
grep -c 'Failed password' /var/log/auth.log        # นับ
grep 'Failed password' /var/log/auth.log | cut -d' ' -f11 | sort | uniq -c | sort -rn   # IP ไหนล้มบ่อย
```
รูปแบบ `sort | uniq -c | sort -rn` คือ **"นับความถี่เรียงมากไปน้อย"** ใช้ทุกวันใน SOC (คอลัมน์ที่ cut ขึ้นกับรูปแบบ log ต้องนับดูเอง)

## Log rotation

ไฟล์ log โตเรื่อยๆ จึงมี **logrotate** หมุนไฟล์: `syslog` → `syslog.1` → `syslog.2.gz` ... ตามรอบ (ปกติรายวัน/สัปดาห์) ลบเมื่อเกินกำหนด ผลทางความปลอดภัย: **หลักฐานเก่าหาย** ต้องส่ง log ไปเก็บที่ศูนย์กลางก่อนถูกหมุน/ลบ ไฟล์เก่าที่บีบอัดอ่านด้วย `zcat` / `zgrep`

## มุมมอง Security

### Blue Team
- **log คือหลักฐาน — ปกป้องมัน:** ส่งไปเครื่องกลาง (remote syslog/SIEM) ทันที ผู้โจมตีที่ได้ root มักลบหรือแก้ log ถ้าเก็บที่เดียว
- **สัญญาณที่ log บอก:** รหัสผ่านผิดซ้ำๆ จาก IP เดียว (brute force), login สำเร็จตามด้วย sudo, บริการเพิ่งถูกสร้าง/เริ่มใหม่, งาน cron แปลก, log ที่ "หายไปช่วงหนึ่ง" (ช่องว่างของเวลา = ถูกลบ/หยุด logging)
- **ไทม์ไลน์:** เรียงเหตุการณ์จากหลาย log ตามเวลา (ระวัง timezone) เพื่อเล่าเหตุการณ์: อัปโหลด 03:11 → บริการเริ่ม 03:14 → cron 03:20 (ใน lab ของเรา)
- ตรวจ `journalctl --disk-usage`, ตั้งค่าเก็บถาวร (`Storage=persistent`) มิฉะนั้นรีบูตแล้ว journal อาจหาย

### Red Team (lab ตัวเอง)
ฝ่ายโจมตีรู้ว่าการล้าง log (`> /var/log/auth.log`, `shred`) เป็นขั้นตอนมาตรฐาน ดังนั้นฝ่ายป้องกันต้อง (1) เก็บสำเนาไว้ที่อื่น (2) ตรวจ "ไฟล์ log ที่เล็กผิดปกติ/เวลาแก้ไขล่าสุดแต่ไม่มีเนื้อหา" (3) ใช้ `last`/`wtmp` เทียบกับ auth.log

## ลองทำ (Lab A2-L01)
1. `journalctl -u sysupdate` — เหตุการณ์แรกของบริการนี้เกิดเมื่อใด
2. `journalctl -u cron` — เห็นงานที่รันทุก 10 นาทีไหม และในนามผู้ใช้อะไร
3. `journalctl -n 5` แล้ว `journalctl -r`
4. ลองรัน `journalctl` ด้วยบัญชีที่ไม่มีกลุ่ม adm (ลองในเครื่อง Linux จริงของคุณ) สังเกตข้อความ hint

## ทดสอบตัวเอง
1. journald กับ rsyslog ต่างกันอย่างไร — **เฉลย** journald เก็บแบบไบนารี อ่านด้วย journalctl; rsyslog เขียนไฟล์ข้อความใน /var/log
2. ทำไม `cat /var/log/wtmp` อ่านไม่รู้เรื่อง — **เฉลย** เป็นไฟล์ไบนารี ใช้ `last`
3. `journalctl -S -2h -u ssh -p err` หมายถึง — **เฉลย** log ของ ssh ระดับ err ขึ้นไป ในรอบ 2 ชั่วโมงที่ผ่านมา
4. ทำไมต้องส่ง log ไปเครื่องอื่น — **เฉลย** ผู้โจมตีที่ยึดเครื่องมักลบ log; สำเนาที่อื่นคือหลักฐานที่ยังเชื่อถือได้
5. เวลา log ห่างหายไป 2 ชั่วโมงกลางเหตุการณ์ บอกอะไร — **เฉลย** อาจถูกลบ/หยุด logging หรือเครื่องดับ ต้องสืบต่อ
