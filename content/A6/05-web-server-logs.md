---
id: A6-05
title: Web server — nginx/Apache และ log ของมัน
minutes: 40
lab: A4-L01
sources:
  - "ไม่มีในหนังสือ PDF ที่มีโดยตรง — เขียนจากความรู้ทั่วไป (ตรวจกับ nginx documentation, Apache httpd documentation, OWASP Logging Cheat Sheet) · ต่อยอด A4-02/A4-04 (awk, Python log parsing) และ lab A4-L01"
glossary:
  - { en: "reverse proxy", say: "รีเวิร์ส พร็อกซี", th: "เซิร์ฟเวอร์หน้าบ้านที่รับคำขอแล้วส่งต่อให้แอปด้านหลัง", ex: "nginx is a reverse proxy." }
  - { en: "virtual host", say: "เวอร์ชวล โฮสต์", th: "หลายเว็บบนเซิร์ฟเวอร์เดียว แยกตามชื่อโดเมน", ex: "Configure a virtual host." }
  - { en: "access log", say: "แอกเซส ล็อก", th: "บันทึกทุกคำขอ", ex: "Check the access log." }
  - { en: "error log", say: "เออเรอร์ ล็อก", th: "บันทึกความผิดพลาดของเซิร์ฟเวอร์", ex: "Read the error log." }
  - { en: "web shell", say: "เว็บ เชลล์", th: "สคริปต์ที่ผู้โจมตีวางไว้สั่งคำสั่งผ่านเว็บ", ex: "Find the web shell." }
  - { en: "directory traversal", say: "ไดเรกทอรี ทราเวอร์ซัล", th: "ใช้ ../ ออกนอกโฟลเดอร์เว็บเพื่ออ่านไฟล์อื่น", ex: "Block directory traversal." }
  - { en: "hardening", say: "ฮาร์เดนนิง", th: "ทำให้ระบบแข็งแรงขึ้นโดยปิดสิ่งไม่จำเป็น", ex: "Harden the web server." }
---

> เขียนจากความรู้ทั่วไป ตรวจกับเอกสาร nginx/Apache · ฝึกอ่าน log จริงได้ใน **Lab A4-L01** (access.log ที่มีการสแกนและ web shell)

## Web server ทำอะไร
รับ HTTP/HTTPS ส่งไฟล์สถิติ หรือ **ส่งต่อ (reverse proxy)** ให้แอป (Node/PHP/Python) แล้วตอบกลับ ตัวหลัก: **nginx** (เร็ว นิยมเป็นหน้าบ้าน/reverse proxy) และ **Apache httpd** (โมดูลเยอะ `.htaccess`) สถาปัตยกรรมทั่วไป:
```
ผู้ใช้ → [TLS + nginx (reverse proxy, WAF, rate limit)] → แอป (127.0.0.1:3000) → DB (localhost)
```
ข้อดีเชิงความปลอดภัย: แอปและ DB ไม่เปิดสู่ภายนอกโดยตรง, ที่เดียวจัดการ TLS/header/จำกัดอัตรา/บล็อก

## ตัวอย่างคอนฟิก nginx (เว็บ + reverse proxy แบบปลอดภัยขั้นต้น)
```nginx
server {
  listen 443 ssl http2;
  server_name example.test;
  ssl_certificate     /etc/ssl/example.crt;
  ssl_certificate_key /etc/ssl/example.key;
  ssl_protocols TLSv1.2 TLSv1.3;

  server_tokens off;                                  # ไม่เปิดเผยเวอร์ชัน
  client_max_body_size 5m;                            # จำกัดขนาดอัปโหลด
  add_header X-Content-Type-Options nosniff always;
  add_header X-Frame-Options DENY always;
  add_header Strict-Transport-Security "max-age=31536000" always;

  location / { proxy_pass http://127.0.0.1:3000; proxy_set_header Host $host; }
  location ~ /\.(?!well-known) { deny all; }          # ปิด .env, .git, .htaccess
  location /uploads/ { location ~ \.(php|phtml|jsp|aspx?)$ { deny all; } }   # ไม่ให้รันสคริปต์ในโฟลเดอร์อัปโหลด
}
limit_req_zone $binary_remote_addr zone=login:10m rate=5r/m;   # ใช้กับ location /login ด้วย limit_req
```
ตรวจคอนฟิกก่อนใช้: `nginx -t` · โหลดใหม่: `systemctl reload nginx` · ไฟล์ log มาตรฐาน `/var/log/nginx/access.log` และ `error.log` (Apache: `/var/log/apache2/`)

## Hardening web server (เช็กลิสต์)
- [ ] ปิด version banner (`server_tokens off` / `ServerTokens Prod`)
- [ ] รันด้วยบัญชีสิทธิ์ต่ำ (`www-data`), ไฟล์เว็บเจ้าของเป็นผู้ใช้อื่น อ่านอย่างเดียว (A1-02)
- [ ] ปิดการแสดงรายการไดเรกทอรี (`autoindex off` / `Options -Indexes`)
- [ ] ปิด/ป้องกัน path ที่ไม่ควรเปิด: `.git`, `.env`, `backup`, `*.sql`, `phpinfo`, หน้า admin จำกัด IP/VPN
- [ ] อัปโหลดไฟล์: ตรวจชนิดจริง (ไม่ใช่แค่นามสกุล), เก็บนอกโฟลเดอร์เว็บ, ห้ามรันสคริปต์ในโฟลเดอร์อัปโหลด, สุ่มชื่อไฟล์
- [ ] TLS สมัยใหม่ + HSTS + ปล่อยใบรับรองด้วย ACME (Let's Encrypt)
- [ ] จำกัดขนาด/เวลา/อัตราคำขอ (กัน slowloris/สแกน)
- [ ] ปะเวอร์ชัน web server และแอปสม่ำเสมอ
- [ ] ไฟร์วอลล์เปิดเฉพาะ 80/443 (A3-08) · SSH ใช้กุญแจ

## Log มีสองชนิด
### Access log (combined format)
```
198.51.100.7 - - [05/Dec/2026:02:21:15 +0700] "POST /uploads/img.php HTTP/1.1" 200 41 "-" "python-requests/2.31"
```
`IP · - · user · [เวลา] · "METHOD PATH PROTO" · status · bytes · "referer" · "user-agent"` (คุณเขียน parser นี้ใน A4-04 แล้ว)
### Error log
บอกสิ่งที่ผิดพลาดฝั่งเซิร์ฟเวอร์: ไฟล์ไม่พบ, สิทธิ์ถูกปฏิเสธ, upstream ล่ม, ข้อผิดพลาดของสคริปต์ — มักเผย **ผลของการโจมตีที่ไม่สำเร็จ** (path traversal ถูกบล็อก) หรือ **ข้อมูลเกี่ยวกับโครงสร้าง** ที่ผู้โจมตีอยากรู้ (อย่าให้ผู้ใช้เห็นเนื้อหานี้)

## ล่าการโจมตีใน access log (สูตร SOC)
| พฤติกรรม | รูปแบบใน log | สูตรหา (เทียบ A4) |
|---|---|---|
| สแกนหาไฟล์/หน้า | 404 จำนวนมากจาก IP เดียว, path แปลกๆ (`/admin`, `/.env`, `/wp-login.php`) | `awk '$9==404{print $1}' access.log \| sort \| uniq -c \| sort -rn` |
| Brute force หน้า login | `POST /login` ซ้ำๆ จาก IP เดียว (401/200 ปน) | `awk '$6=="\"POST" && $7=="/login"{print $1}'` ฯลฯ |
| Directory traversal | `../`, `%2e%2e%2f`, `/etc/passwd` | ค้นข้อความ `..%2f`, `etc/passwd` |
| SQL injection | `'`, `%27`, `UNION`, `SELECT`, `sleep(` ใน query | ดู A6-03 |
| XSS | `<script`, `%3Cscript`, `onerror=` ใน query | ค้นข้อความ |
| Web shell | `POST` ไปไฟล์สคริปต์ในโฟลเดอร์อัปโหลดหรือไฟล์ใหม่, `?cmd=`, ไฟล์ขนาดเล็กถูกเรียกซ้ำด้วย POST | lab A4-L01: `/uploads/img.php` |
| ดึงข้อมูลปริมาณมาก | ผลรวม bytes ต่อ IP สูง | `awk '{b[$1]+=$10} END{for(i in b) print b[i],i}'` |
| เครื่องมือสแกนอัตโนมัติ | UA: `sqlmap`, `nikto`, `nmap`, `python-requests`, `curl`, `masscan` | แต่ UA ปลอมได้ — ใช้เป็นเบาะแสเสริม |
| DoS แบบ flood | คำขอต่อวินาทีสูงจากหลาย IP | นับต่อนาที `cut -c...|uniq -c` |

### ลำดับเรื่องราวที่พบบ่อย (kill chain บนเว็บ)
สแกน (404 ถล่ม) → พบช่องโหว่ upload (POST สำเร็จ 200/201) → วาง web shell → เรียก shell (`?cmd=id`) → อ่านไฟล์ลับ (`cat /etc/passwd`) → ขยายผล (ดาวน์โหลดเครื่องมือ, เปิด reverse shell — A3-09/A3-L01) เหตุที่ใน Lab A4-L01 คุณเห็นครบเกือบทุกขั้นนี้
- **สำคัญ:** log เห็นเฉพาะ **คำขอ** ไม่เห็น **ผลลัพธ์ภายในเซิร์ฟเวอร์** — ตรวจร่วมกับ log ระบบ/โปรเซส (A2) เพื่อดูว่าการโจมตีสำเร็จไหม (เช่น process แปลกลูกของ php-fpm/nginx)
- ระวัง **false positive**: บอตค้นหาที่เป็นมิตร (Googlebot), เครื่องสแกนช่องโหว่ของฝ่าย IT เอง, เครื่องมือตรวจสุขภาพ (health check) ที่ยิงถี่

## มุมมองของผู้โจมตีต่อ web server (เพื่อให้ป้องกันตรงจุด)
สิ่งที่ผู้โจมตีมองหา: เวอร์ชันซอฟต์แวร์เก่า (CVE), หน้า admin/เครื่องมือ debug, ไฟล์สำรอง/คอนฟิกที่เปิด (`.env`, `.git`), ฟอร์มอัปโหลด, API ที่ไม่ตรวจสิทธิ์, สัญญาณจาก header (`Server`, `X-Powered-By`) → นี่คือเหตุผลของ hardening ทุกข้อด้านบน

## ตั้งค่า log ให้ใช้ได้จริง
- ใช้รูปแบบที่มี **เวลาแม่นยำ + IP จริง** (หลัง reverse proxy ต้องส่ง `X-Forwarded-For`/`real_ip` ไม่งั้น log เห็นแต่ IP ของพร็อกซี)
- **log rotation** (logrotate) และเก็บตามนโยบาย (เช่น 90 วัน) · ส่งไปส่วนกลางทันที (กันผู้โจมตีลบ)
- **อย่าให้ผู้ใช้ฉีดบรรทัดปลอมลง log** (log injection: ข้อมูลผู้ใช้ที่มีขึ้นบรรทัดใหม่) — encode/ตัดอักขระควบคุมก่อนบันทึก (OWASP Logging Cheat Sheet)
- ห้ามบันทึกรหัสผ่าน/โทเคนใน URL หรือ body

## มุมมอง Security
- **Blue:** web server = ด่านหน้า ตั้ง hardening + เก็บ log + ตรวจรูปแบบ + แยกสิทธิ์; ตั้ง WAF (ModSecurity/Cloud WAF) เป็นชั้นเสริม
- **Red (lab ตัวเอง):** ฝึกสแกน/โจมตีเฉพาะเว็บใน Docker ของคุณ แล้วดู log ของตัวเอง เพื่อเรียนรู้ว่า "ร่องรอยหน้าตาเป็นอย่างไร"

## ลองทำ
1. **ทำ Lab A4-L01 ซ้ำ** โดยใช้ตารางสูตรด้านบนเป็น checklist: หา IP สแกน, POST แปลก, web shell, ปริมาณข้อมูลที่ออก
2. เขียนกฎ 5 ข้อด้วยภาษาธรรมดาสำหรับตรวจ access.log (เช่น "404 ≥ 10 ครั้งใน 1 นาทีจาก IP เดียว") แล้วโปรแกรมด้วย Python จาก A4-04/08
3. ติดตั้ง nginx ใน VM/Docker ของคุณ ใช้คอนฟิกตัวอย่าง แล้ว `curl -sI` ตรวจ header ตามเช็กลิสต์ A6-01

4. **ฝึกกับ Log Workbench** (เมนูซ้าย): ชุด "Web access log" มี ~2,900 บรรทัดที่ฝังการสแกน SQL injection เดารหัสแอดมิน และ web shell ไว้ ตอบคำถามทั้ง 7 ข้อ (มีตัวหลอกคือบอตค้นหาที่ไม่ใช่ผู้โจมตี)

## ทดสอบตัวเอง
1. reverse proxy ช่วยด้านความปลอดภัยอย่างไร — **เฉลย** แอปและ DB ไม่เปิดสู่ภายนอก จัดการ TLS/header/จำกัดอัตราที่จุดเดียว
2. ทำไมต้องห้ามรันสคริปต์ในโฟลเดอร์อัปโหลด — **เฉลย** กัน web shell ที่อัปโหลดเข้ามาถูกรัน
3. 404 จำนวนมากจาก IP เดียวบอกอะไร — **เฉลย** สงสัยสแกนหาไฟล์/หน้า
4. ทำไม log ต้องส่งไปส่วนกลาง — **เฉลย** ผู้โจมตีที่ยึดเครื่องได้จะลบ log ในเครื่อง
5. หลังมี reverse proxy ทำไม log อาจเห็น IP ผิด — **เฉลย** เห็น IP ของพร็อกซี ต้องใช้ X-Forwarded-For/real_ip
