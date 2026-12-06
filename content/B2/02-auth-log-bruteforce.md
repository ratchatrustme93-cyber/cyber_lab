---
id: B2-02
title: อ่าน auth.log และตรวจ brute force
minutes: 30
sources:
  - "เขียนโดยผู้เขียนหลักสูตร ตัวเลขตัวอย่างมาจาก log สังเคราะห์ใน Log Workbench (ชุด auth.log) ที่สร้างขึ้นเอง ไม่ใช่ข้อมูลจริง · ต่อยอด A2-07, A4-08 และ B1-03"
glossary:
  - { en: "brute force", say: "บรูท ฟอร์ซ", th: "เดารหัสผ่านซ้ำๆ จำนวนมากกับบัญชีเดียว", ex: "Detect a brute force attack." }
  - { en: "password spraying", say: "พาสเวิร์ด สเปรย์อิง", th: "ลองรหัสยอดนิยมไม่กี่ตัวกับหลายบัญชี", ex: "Spraying avoids lockout." }
  - { en: "credential stuffing", say: "เครเดนเชียล สตัฟฟิง", th: "ใช้คู่ผู้ใช้/รหัสที่รั่วจากที่อื่นมาลอง", ex: "Credential stuffing uses leaked passwords." }
  - { en: "failed login", say: "เฟลด์ ล็อกอิน", th: "การ login ที่ไม่สำเร็จ", ex: "Count the failed logins." }
  - { en: "source IP", say: "ซอร์ส ไอพี", th: "ที่อยู่ต้นทางของการเชื่อมต่อ", ex: "Group by source IP." }
  - { en: "threshold", say: "เทรชโฮลด์", th: "ค่าเกณฑ์ที่เกินแล้วถือว่าผิดปกติ", ex: "Set a threshold of ten failures." }
  - { en: "baseline", say: "เบสไลน์", th: "ค่าปกติที่ใช้เทียบ", ex: "Compare against the baseline." }
---

## หน้าตาของ auth.log

บน Ubuntu/Debian บันทึกการยืนยันตัวตนอยู่ที่ `/var/log/auth.log` (RHEL ใช้ `/var/log/secure`; ระบบที่ใช้ journald ดูด้วย `journalctl -u ssh`) บรรทัดที่ต้องรู้จัก:
```
Dec  5 03:41:07 shop-server sshd[2210]: Failed password for root from 203.0.113.50 port 51122 ssh2
Dec  5 03:41:09 shop-server sshd[2212]: Failed password for invalid user admin from 203.0.113.50 port 51140 ssh2
Dec  5 03:41:19 shop-server sshd[2230]: Accepted password for deploy from 203.0.113.50 port 51200 ssh2
Dec  5 03:42:01 shop-server sudo:   deploy : TTY=pts/1 ; USER=root ; COMMAND=/usr/sbin/useradd -m backup2
```
(ตัวอย่างลักษณะเดียวกับชุดใน Workbench) แยกส่วน: เวลา · ชื่อเครื่อง · โปรแกรม[pid] · ข้อความ ข้อความที่ควรจำ:
| ข้อความ | ความหมาย |
|---|---|
| `Failed password for X` | รหัสผิดสำหรับบัญชีที่มีอยู่ |
| `Failed password for invalid user X` / `Invalid user X` | ชื่อบัญชีที่ไม่มีในระบบ (สแกนชื่อผู้ใช้) |
| `Accepted password` / `Accepted publickey` | login สำเร็จ (บอกวิธี) |
| `Connection closed by authenticating user ... [preauth]` | ตัดการเชื่อมต่อก่อนยืนยัน |
| `sudo: ... COMMAND=` | การใช้สิทธิ์สูง |
| `session opened/closed for user` | เซสชันเริ่ม/จบ |

## คำถามพื้นฐาน 5 ข้อ (ตอบด้วยคำสั่งได้ทั้งหมด)

```bash
# 1) ล้มเหลวทั้งหมดกี่ครั้ง
grep -c "Failed password" /var/log/auth.log
# 2) IP ไหนล้มเหลวมากสุด
grep "Failed password" /var/log/auth.log | awk '{for(i=1;i<=NF;i++) if($i=="from") print $(i+1)}' | sort | uniq -c | sort -rn | head
# 3) บัญชีไหนถูกเดามากสุด
grep "Failed password" /var/log/auth.log | sed -E 's/.*for (invalid user )?([^ ]+) from.*/\2/' | sort | uniq -c | sort -rn | head
# 4) IP ที่ล้มเหลวแล้วสำเร็จ (สัญญาณอันตรายที่สุด)
grep -E "Failed password|Accepted" /var/log/auth.log | grep 203.0.113.50 | tail
# 5) login สำเร็จทั้งหมด ใครมาจากไหน
grep "Accepted" /var/log/auth.log | awk '{print $9, $11}' | sort | uniq -c
```
บนชุดสังเคราะห์ใน Workbench คำสั่งแบบข้อ 2 ให้ผลชัดเจน: IP เดียวสร้าง log ล้มเหลวเกือบทั้งหมด (ชุดนี้มี 424 บรรทัด `Failed password` ซึ่ง 420 มาจาก IP เดียว) ตัวเลขนี้นับเองด้วย grep ได้จริง ไม่ใช่ตัวเลขสมมติ

## แยกให้ออก: brute force, spraying, stuffing

| รูปแบบ | ลักษณะใน log | ทำไมหลบการล็อกบัญชี |
|---|---|---|
| **Brute force** | IP เดียว บัญชีเดียว (หรือไม่กี่บัญชี) รหัสต่างกันมาก | ไม่หลบ มักโดนล็อก/fail2ban |
| **Password spraying** | IP เดียว/หลาย IP **หลายบัญชี** บัญชีละไม่กี่ครั้ง | ต่อบัญชีผิดน้อยกว่าเกณฑ์ล็อก |
| **Credential stuffing** | หลายบัญชี หลาย IP คู่ชื่อ/รหัสเป็นของจริงจากที่อื่น อัตราสำเร็จสูงกว่า | ดูเหมือน login ปกติ |
| **Distributed** | หลาย IP (botnet) ผลัดกันคนละไม่กี่ครั้ง | นับต่อ IP ไม่เกินเกณฑ์ |
ดังนั้นต้องนับ **หลายมิติ**: ต่อ IP, ต่อบัญชี, ต่อช่วงเวลา และ **อัตราส่วนล้มเหลวต่อสำเร็จ** (เทรนด์ใน A5-L01 ที่ Windows event 4625 จำนวนมากแล้ว 4624)

## ตรวจแบบมีเกณฑ์ (threshold)

ตัวอย่างสคริปต์ง่ายๆ: แจ้งเมื่อ IP ล้มเหลวเกิน 10 ครั้งในไฟล์
```bash
grep "Failed password" /var/log/auth.log \
 | awk '{for(i=1;i<=NF;i++) if($i=="from") c[$(i+1)]++} END{for(ip in c) if(c[ip]>10) print c[ip], ip}' \
 | sort -rn
```
เกณฑ์ควรตั้งจาก **baseline**: ปกติเครื่องนี้มีคนพิมพ์รหัสผิดวันละกี่ครั้ง · ผู้ใช้จริงที่พิมพ์ผิด 3 ครั้งแล้วสำเร็จ ≠ การโจมตี

### ลำดับที่บอกว่า "สำเร็จ" (ต้องสืบทันที)
1. ล้มเหลวหลายครั้งจาก IP X
2. **`Accepted` จาก IP X** กับบัญชีใดบัญชีหนึ่ง
3. ตามด้วย `sudo`, `useradd`, `crontab`, เปลี่ยนไฟล์ใน `~/.ssh` ภายในไม่กี่นาที
ขั้นที่ 2 คือเส้นแบ่ง "ความพยายาม" กับ "เหตุการณ์" เมื่อเจอให้ไปสืบต่อทันที (บท B5)

## ข้อควรระวังการอ่าน
- **IP ต้นทางอาจเป็น proxy/VPN/Tor** หรือเครื่องที่ถูกยึดอีกที ไม่ใช่ตัวผู้โจมตีจริง
- บรรทัดที่ผู้โจมตีควบคุมได้: **ชื่อผู้ใช้** ที่ใส่ใน SSH ปรากฏใน log ตามที่พิมพ์ (อาจมีอักขระแปลก/ข้อความหลอก/พยายามฉีดเข้าตัวแสดงผล) ประมวลผลเป็นข้อมูล ไม่ใช่คำสั่ง
- log หลายบรรทัดซ้ำ ("message repeated N times") ต้องนับรวม
- การไม่มี log ก็คือข้อมูล: ช่องว่างของเวลา (เช่นหายไป 2 ชั่วโมง) อาจแปลว่าบริการหยุดหรือถูกลบ (B2-07)

## ตอบสนองเบื้องต้น (เมื่อเจอ brute force)
บล็อก IP (ไฟร์วอลล์/fail2ban, B1-03, B1-05) · ตรวจว่ามี `Accepted` ไหม · ถ้ามี: ถือเป็นเหตุการณ์ ตัดเซสชันและเริ่มตามรอย · บังคับเปลี่ยนรหัส/ถอนกุญแจบัญชีนั้น · ไล่ดูบัญชีอื่นที่ใช้รหัสซ้ำ · บันทึกเวลา IP และหลักฐานก่อนแก้ไขอะไร

## มุมมอง Security
- **Blue:** นับหลายมิติ + ดูจุด "ล้มเหลวแล้วสำเร็จ" + ผูกกับเหตุการณ์ต่อมา
- **Red (lab ตัวเอง):** ผู้โจมตีปรับความเร็วและกระจาย IP เพื่อหลบเกณฑ์ง่ายๆ ลองคำนวณว่าเกณฑ์ต่อ IP ของคุณถูกหลบอย่างไร แล้วออกแบบเกณฑ์ที่ครอบคลุมกว่า

## ลองทำ
1. เปิด **Log Workbench** ชุด auth.log ตอบคำถามให้ครบโดยใช้ตัวกรอง regex แล้วเทียบกับ grep ข้างบน
2. เขียนคำสั่งหา "บัญชีที่ถูกลองจาก IP ต่างกันมากกว่า 3 IP"
3. อธิบายด้วยคำพูดตัวเองว่าทำไมการล็อกบัญชีหลังผิด 5 ครั้งไม่ช่วยกับ spraying

## ทดสอบตัวเอง
1. `invalid user` ต่างจาก `Failed password` ของบัญชีที่มีจริงอย่างไร — **เฉลย** บัญชีไม่มีในระบบ = สแกน/เดาชื่อ
2. สัญญาณใดบอกว่าการเดารหัสสำเร็จ — **เฉลย** `Accepted` จาก IP เดียวกันหลังล้มเหลวหลายครั้ง
3. spraying ต่างจาก brute force อย่างไร — **เฉลย** spraying ลองรหัสน้อยตัวกับหลายบัญชี หลบการล็อกต่อบัญชี
4. ทำไมต้องนับหลายมิติ — **เฉลย** การโจมตีกระจาย IP หรือบัญชีหลบการนับมิติเดียว
5. ชื่อผู้ใช้ใน log เชื่อถือได้ไหม — **เฉลย** ไม่ ผู้โจมตีควบคุมข้อความนั้น ต้องจัดการเป็นข้อมูลไม่ใช่คำสั่ง
