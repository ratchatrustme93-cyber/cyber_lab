---
id: B2-03
title: อ่าน web access log — หา SQLi, scanner, webshell
minutes: 35
sources:
  - "เขียนโดยผู้เขียนหลักสูตร อ้างอิงรูปแบบ Combined Log Format ของ Apache/nginx ตัวอย่างอ้างอิงลักษณะของชุด web-access.log สังเคราะห์ใน Log Workbench · ต่อยอด A4-L01 และ A6-01, A6-02"
glossary:
  - { en: "access log", say: "แอคเซส ล็อก", th: "บันทึกทุกคำขอ HTTP ที่เว็บเซิร์ฟเวอร์ได้รับ", ex: "Read the access log." }
  - { en: "user agent", say: "ยูสเซอร์ เอเจนต์", th: "ข้อความระบุโปรแกรมที่ส่งคำขอ (ปลอมได้)", ex: "The user agent says python-requests." }
  - { en: "status code", say: "สเตตัส โค้ด", th: "รหัสผลตอบกลับ HTTP เช่น 200 404", ex: "A burst of 404 status codes." }
  - { en: "directory scanning", say: "ไดเรกทอรี สแกนนิง", th: "ไล่ลองพาธจำนวนมากเพื่อหาหน้าที่ซ่อนอยู่", ex: "Directory scanning produces many 404s." }
  - { en: "webshell", say: "เว็บเชลล์", th: "สคริปต์ที่ถูกวางบนเว็บเพื่อสั่งการเครื่องจากระยะไกล", ex: "Find the webshell upload." }
  - { en: "URL encoding", say: "ยูอาร์แอล เอ็นโค้ดดิง", th: "การเข้ารหัสอักขระเป็น %XX ในลิงก์", ex: "Decode the URL encoding." }
  - { en: "reverse proxy", say: "รีเวิร์ส พร็อกซี", th: "เซิร์ฟเวอร์หน้าด่านที่ส่งต่อคำขอเข้าแอป", ex: "The proxy hides the real client IP." }
---

## อ่านหนึ่งบรรทัดให้ครบ (Combined Log Format)

```
198.51.100.23 - - [05/Dec/2026:03:12:44 +0700] "GET /products?id=1%27%20OR%201=1-- HTTP/1.1" 200 5312 "-" "python-requests/2.31"
```
ฟิลด์: **IP** · (ident, user) · **[เวลา]** · **"เมธอด พาธ โปรโตคอล"** · **สถานะ** · **ขนาดตอบกลับ (ไบต์)** · "referer" · **"user agent"**
คำสั่ง awk ที่ใช้บ่อย (ฟิลด์ตามช่องว่าง: `$1`=IP, `$7`=พาธ, `$9`=สถานะ, `$10`=ขนาด):
```bash
awk '{print $9}' access.log | sort | uniq -c | sort -rn          # สัดส่วนรหัสสถานะ
awk '{print $1}' access.log | sort | uniq -c | sort -rn | head    # IP ที่ยิงมากสุด
awk '$9==404 {print $1}' access.log | sort | uniq -c | sort -rn | head   # IP ที่ชนหน้าไม่มีบ่อย
```
บนชุดสังเคราะห์ใน Workbench: จาก ~2,900 บรรทัด มี 200 อยู่ราว 2,367, 404 อยู่ 335, 401 อยู่ 91 (นับด้วย `awk '{print $9}' | sort | uniq -c` ได้จริง) — **รู้สัดส่วนปกติก่อน** แล้วจึงเห็นว่าอะไรเกิน

## รูปแบบการโจมตีที่เห็นใน access log

### 1) สแกนหาหน้า/ช่องโหว่ (Reconnaissance)
ลักษณะ: IP เดียว **404 ติดกันจำนวนมาก** ในเวลาสั้น ไล่พาธเช่น `/admin`, `/.env`, `/.git/config`, `/wp-login.php`, `/phpmyadmin/`, `/backup.zip`, `/server-status` · user agent ของเครื่องมือ (`sqlmap`, `Nikto`, `gobuster`, `python-requests`, `curl`) แต่ผู้โจมตีเปลี่ยน UA ได้ จึง **ไม่ใช้ UA ตัดสินอย่างเดียว**
```bash
awk '$9==404 {c[$1]++} END{for(i in c) if(c[i]>20) print c[i], i}' access.log | sort -rn
grep -E '"[A-Z]+ /(\.env|\.git|wp-login|phpmyadmin|admin)' access.log | awk '{print $1,$7,$9}' | head
```

### 2) SQL injection (A6-02)
ค้นแพทเทิร์นใน query string (จำไว้ว่า **ถูก URL-encode**: `'`=%27, space=%20 หรือ `+`, `=`=%3D):
```bash
grep -iE "(%27|'|%22)|union(%20|\+)+select|or(%20|\+)+1(%3D|=)1|sleep\(|information_schema|--(%20|\+| )" access.log | awk '{print $1,$7,$9}' | head
```
อ่านผลสถานะ: ชุดคำขอ injection ส่วนใหญ่ได้ **500** (error จาก SQL) หรือ **200 ขนาดผิดปกติ** (ได้ข้อมูลมา) ถ้ามีคำขอเดียวกันที่ขนาดตอบกลับต่างจากปกติมาก = อาจดึงข้อมูลออกได้ (ดูคอลัมน์ขนาด)
ตัว decode URL ในเชลล์: `python3 -c "import sys,urllib.parse as u;print(u.unquote(sys.argv[1]))" '/p?id=1%27%20OR%201=1--'`

### 3) Path traversal / LFI
`../`, `..%2f`, `%2e%2e/`, `/etc/passwd`, `php://filter` ในพาธ/พารามิเตอร์:
`grep -iE "(\.\./|%2e%2e|/etc/passwd|php://)" access.log`

### 4) อัปโหลดและเรียกใช้ webshell
ลำดับสัญญาณ (ตามเวลา):
1. `POST /upload` หรือ `/wp-content/uploads/...` สถานะ 200/302 จาก IP ที่ไม่คุ้น
2. ต่อมา `GET /uploads/xxx.php?cmd=id` (หรือพารามิเตอร์ `c=`, `x=`, `exec=`) — **ไฟล์สคริปต์ในโฟลเดอร์ที่ควรเก็บแต่รูปภาพ**
3. คำขอซ้ำจาก IP เดียวกันไปยังไฟล์นั้นหลายครั้ง ขนาดตอบกลับแปรผัน (ผลลัพธ์ของคำสั่ง)
```bash
awk '$7 ~ /\/uploads\/.*\.(php|phtml|jsp|aspx?)/ {print $1,$4,$6,$7,$9,$10}' access.log
```
เทียบกับระบบไฟล์: `find /var/www -newer /var/www/index.php -name '*.php' -mtime -2` (ไฟล์สคริปต์ใหม่ในที่ที่ไม่ควรมี) · ใน A4-L01 คุณฝึกเรื่องนี้แล้ว

### 5) Brute force หน้า login
`POST /admin/login` จำนวนมากจาก IP เดียว (ในชุด Workbench มี 56 ครั้ง ตรวจด้วย `grep -c "POST /admin/login"`) สถานะ 401/200 (ขึ้นกับแอปที่ตอบอย่างไร) แล้วเปลี่ยนเป็น 302 (redirect ไปหน้าหลังล็อกอิน = สำเร็จ) → สัญญาณเดียวกับ B2-02
```bash
awk '$6=="\"POST" && $7=="/admin/login" {print $1,$9}' access.log | sort | uniq -c | sort -rn
```

### 6) ขนาดผิดปกติ = ข้อมูลออกไปมาก (Exfiltration)
เรียงตามขนาดตอบกลับ: `sort -k10 -rn access.log | head` · IP หนึ่งดาวน์โหลดไฟล์ใหญ่หรือ API ที่คืนข้อมูลลูกค้าทีละหน้าติดต่อกัน (วนพารามิเตอร์ `page=1,2,3...` หรือ `id=1001,1002,...` = **enumeration/ IDOR**, A6)

## ข้อจำกัดของ access log
- **ไม่เห็น body ของ POST** (ข้อมูลฟอร์ม/JSON ที่ส่งมา) ผู้โจมตีส่ง payload ใน body จะหลุด → ต้องมี WAF log / แอป log / `mod_security` audit log
- **ไม่รู้ว่าสำเร็จหรือไม่** แน่ชัด: สถานะ 200 ไม่ได้แปลว่าช่องโหว่ถูกใช้ได้ ต้องดูผลข้างเคียง (ขนาด error ใน log ของแอป ข้อมูลในฐานข้อมูล)
- **หลัง reverse proxy / CDN / load balancer:** IP ใน log อาจเป็นของ proxy (ในชุด Workbench มี `10.0.0.5` เป็นระบบ health check ภายใน) ต้องใช้ `X-Forwarded-For` (ตั้ง log format ให้บันทึก และ **เชื่อได้เฉพาะ header ที่เพิ่มโดย proxy ของเราเอง** เพราะผู้โจมตีส่งปลอมได้)
- UA และ Referer **ปลอมได้ทั้งหมด**
- การโจมตีที่เข้ารหัสซ้อนหรือแตกขอบเขตหลายคำขอ ต้องดูเป็นเซสชัน ไม่ใช่รายบรรทัด
- log ไม่เก็บ query string บนบาง reverse proxy ตามค่าเริ่มต้น หรือตัดความยาว → ตรวจการตั้งค่า

## แยก "ปกติ" ออกจาก "โจมตี": ตัวอย่างที่ทำให้ตื่นตูมผิด
- `/health`, `/robots.txt`, `/favicon.ico` ที่ยิงถี่ = ระบบเฝ้าระวัง/บอตเสิร์ชเอนจิน
- Googlebot/Bingbot (**ตรวจ reverse DNS ของ IP** ก่อนเชื่อ UA)
- 404 จากลิงก์เสียหรือโค้ดหน้าเว็บ ไม่ใช่การสแกน
- ผู้ใช้จริงที่ซ้ำคำขอเพราะกดรีเฟรช
แนวทาง: เริ่มจากแหล่งที่มี **พฤติกรรมผิดสัดส่วน** (IP ที่ 404 มาก, พาธไม่เคยเห็น, สถานะ 500 พุ่ง) แล้วค่อยขุดลึก

## มุมมอง Security
- **Blue:** ใช้ access log ตอบ "มีคนสำรวจเรา → พยายามโจมตี → สำเร็จหรือไม่" ตามลำดับเวลา ผูกกับ log แอป/ฐานข้อมูลเพื่อยืนยัน
- **Red (lab ตัวเอง):** ทุกคำขอที่คุณทดสอบกับ lab ของตัวเองจะอยู่ใน log แบบนี้ เปิดดู log ของ lab หลังทดสอบเพื่อเข้าใจว่าฝั่งป้องกันเห็นอะไร (และอะไรที่มองไม่เห็น)

## ลองทำ
1. เปิด Workbench ชุด web access: หา IP ที่สแกน หา IP ที่ยิง login และหาไฟล์ที่ถูกอัปโหลด (ใช้ regex filter)
2. ประกอบ timeline ของผู้โจมตี 1 IP: สแกน → ลอง login → อัปโหลด → เรียกใช้ → ดึงข้อมูล
3. เขียน one-liner ที่แจ้งเตือนเมื่อมีไฟล์ `.php` ถูกเรียกใต้ `/uploads/`

## ทดสอบตัวเอง
1. 404 จำนวนมากจาก IP เดียวบอกอะไร — **เฉลย** น่าจะเป็นการสแกนหาพาธ/หน้าที่ซ่อนอยู่
2. ทำไมค้นแพทเทิร์น SQLi ต้องคิดเรื่อง URL encoding — **เฉลย** ตัวอักษรอย่าง `'` ถูกบันทึกเป็น `%27` ค้นแบบดิบจะพลาด
3. ลำดับสัญญาณของ webshell คืออะไร — **เฉลย** อัปโหลดไฟล์ → เรียกไฟล์สคริปต์ในโฟลเดอร์อัปโหลดซ้ำๆ (มักมีพารามิเตอร์คำสั่ง)
4. access log มองไม่เห็นอะไร — **เฉลย** body ของ POST และผลสำเร็จจริงของการโจมตี
5. ทำไมห้ามเชื่อ User-Agent — **เฉลย** ผู้ส่งกำหนดเองได้ ปลอมได้ง่าย
