---
id: B8-06
title: CSRF, CORS และ security headers
minutes: 30
sources:
  - "เขียนโดยผู้เขียนหลักสูตรจากแนวปฏิบัติสาธารณะ (OWASP CSRF Prevention Cheat Sheet, MDN เรื่อง CORS/SameSite/ security headers) · header ที่แสดงอ่านจากเซิร์ฟเวอร์ Node ทดสอบบน 127.0.0.1 ด้วย curl บนเครื่องนี้ และแอป cyber-lab-academy เองใช้ X-Requested-With กับ Origin check ซึ่งผมทดสอบด้วย curl ตอนสร้างระบบ login ส่วนพฤติกรรมเบราว์เซอร์จริงอธิบายจากข้อกำหนด · ต่อยอด A6-02, B8-03, B8-05"
glossary:
  - { en: "CSRF", say: "ซีเอสอาร์เอฟ", th: "Cross-Site Request Forgery หลอกเบราว์เซอร์ผู้ใช้ให้ส่งคำขอไปยังเว็บที่ล็อกอินอยู่", ex: "A CSRF token blocks forged requests." }
  - { en: "SameSite cookie", say: "เซมไซต์ คุกกี้", th: "แอตทริบิวต์ที่จำกัดการส่ง cookie ข้ามเว็บไซต์", ex: "Set SameSite=Lax." }
  - { en: "CORS", say: "คอร์ส", th: "Cross-Origin Resource Sharing กลไกที่เว็บหนึ่งอนุญาตให้อีก origin อ่านคำตอบ", ex: "Do not use a wildcard CORS policy with credentials." }
  - { en: "origin", say: "ออริจิน", th: "โปรโตคอล + โดเมน + พอร์ต", ex: "Different ports are different origins." }
  - { en: "HSTS", say: "เอชเอสทีเอส", th: "บังคับเบราว์เซอร์ใช้ HTTPS กับเว็บนี้", ex: "Enable HSTS after testing." }
  - { en: "clickjacking", say: "คลิกแจ็กกิง", th: "หลอกให้คลิกบนเว็บที่ซ้อนใน iframe", ex: "Block framing to stop clickjacking." }
  - { en: "preflight", say: "พรีไฟลต์", th: "คำขอ OPTIONS ที่เบราว์เซอร์ส่งตรวจ CORS ก่อน", ex: "The preflight request checks allowed methods." }
---

## CSRF: หลอกให้เบราว์เซอร์ส่งคำขอที่ผู้ใช้ไม่ได้ตั้งใจ

**หลักการ:** เบราว์เซอร์แนบ cookie ของเว็บ A ไปกับคำขอไปเว็บ A เสมอ แม้คำขอนั้นถูกสั่งจากหน้าเว็บ B ถ้า A เชื่อ cookie อย่างเดียว เว็บ B ก็ทำให้ผู้ใช้ที่ล็อกอิน A อยู่ "ส่งคำขอเปลี่ยนอีเมล/โอนเงิน" โดยไม่รู้ตัว (ผู้โจมตีไม่เห็นคำตอบ แต่ทำให้เกิดการกระทำ)

### ป้องกัน (ชั้นเรียงตามความสำคัญ)
1. **SameSite cookie:** `SameSite=Lax` (ค่าเริ่มต้นของเบราว์เซอร์รุ่นใหม่) หรือ `Strict` สำหรับ cookie ล็อกอิน — เบราว์เซอร์ไม่แนบ cookie ในคำขอข้ามเว็บบางประเภท (ตรวจพฤติกรรมของ Lax กับ GET/ลิงก์ในเอกสาร MDN)
2. **CSRF token:** โทเค็นสุ่มผูกกับ session แนบในฟอร์ม/ header ของทุกคำขอที่เปลี่ยนสถานะ (POST/PUT/PATCH/DELETE) แล้วเซิร์ฟเวอร์ตรวจ ผู้โจมตีไม่รู้โทเค็นจึงปลอมไม่ได้ (รูปแบบ synchronizer token หรือ double-submit cookie แบบ signed)
3. **ตรวจ `Origin`/`Referer`** ฝั่งเซิร์ฟเวอร์ว่าตรงกับโดเมนเรา
4. **Custom header:** API ที่รับเฉพาะคำขอที่มี header พิเศษ (เช่น `X-Requested-With`) เพราะเบราว์เซอร์ส่ง header แบบนี้ข้ามเว็บไม่ได้โดยไม่ผ่าน CORS preflight — **แอป cyber-lab-academy เองใช้วิธีนี้ร่วมกับตรวจ Origin** (ผมทดสอบด้วย curl ตอนสร้าง login: คำขอที่ไม่มี `X-Requested-With: cla` หรือ Origin ผิดถูกปฏิเสธ)
5. **อย่าเปลี่ยนสถานะด้วย GET** (ลิงก์/รูปฝังก็ยิงได้)
6. **ยืนยันซ้ำ** สำหรับการกระทำอ่อนไหว (รหัสผ่านปัจจุบัน/MFA)
ตรวจแอปที่ใช้ API + JWT ใน header `Authorization` (ไม่ใช้ cookie): ไม่เสี่ยง CSRF แบบคลาสสิก แต่เสี่ยง XSS ขโมยโทเค็นแทน (B8-05) ต้องเลือกให้เข้าใจแลกเปลี่ยน

## CORS: ไม่ใช่การป้องกัน แต่เป็นการ "ผ่อนผัน"

เบราว์เซอร์ใช้ **Same-Origin Policy**: สคริปต์จาก origin หนึ่งอ่านคำตอบจากอีก origin ไม่ได้ (origin = โปรโตคอล+โดเมน+พอร์ต เช่น `http://127.0.0.1:5196` ต่างจาก `:3022`) **CORS** คือ header ที่เซิร์ฟเวอร์ใช้ผ่อนผัน (`Access-Control-Allow-Origin` ฯลฯ) จึง **ตั้งให้กว้างเกินคือช่องโหว่** ไม่ใช่ตั้งไม่พอ
**ข้อผิดพลาดที่พบบ่อย:**
| ผิด | ผลเสีย | ถูก |
|---|---|---|
| `Access-Control-Allow-Origin: *` กับข้อมูลหลังล็อกอิน | เว็บใดก็อ่านข้อมูลผู้ใช้ได้ (ถ้าไม่ส่ง credentials เบราว์เซอร์ไม่ให้อ่าน แต่ API สาธารณะที่มีข้อมูลอ่อนไหวก็ไม่ควร `*`) | allowlist origin ที่ระบุชัด |
| สะท้อนค่า `Origin` ที่ส่งมาเข้า `Allow-Origin` + `Allow-Credentials: true` | ทุกเว็บอ่านข้อมูลผู้ใช้ได้ | เทียบกับ allowlist ก่อนสะท้อน |
| อนุญาต `null` origin | ถูกใช้ผ่าน iframe sandbox | ไม่อนุญาต |
| ตั้งผ่อนใน production เหมือน dev | เปิดกว้างเกิน | แยกค่าตามสภาพแวดล้อม |
Preflight (`OPTIONS`) ตรวจ method/header ที่อนุญาต ตั้งให้แคบและตั้ง `Access-Control-Max-Age` พอเหมาะ · **CORS ไม่ป้องกัน CSRF** (คำขอยังถูกส่งถึงเซิร์ฟเวอร์ได้ แค่อ่านคำตอบไม่ได้) และ **ไม่ใช่การยืนยันตัวตน** (curl ไม่สนใจ CORS)

## Security headers ที่ควรมี
ตัวอย่างที่ส่งจริงจากเซิร์ฟเวอร์ทดสอบ (อ่านด้วย curl):
```
Content-Security-Policy: default-src 'self'; script-src 'self'; object-src 'none'; frame-ancestors 'none'
X-Content-Type-Options: nosniff
Referrer-Policy: no-referrer
Set-Cookie: sid=abc; HttpOnly; Secure; SameSite=Strict; Path=/
```
| Header | หน้าที่ |
|---|---|
| **Content-Security-Policy** | จำกัดแหล่งทรัพยากร (B8-05) |
| **Strict-Transport-Security (HSTS)** | บังคับ HTTPS (เริ่ม max-age สั้นแล้วเพิ่ม; `includeSubDomains` ตรวจให้ทุกซับโดเมนรองรับ HTTPS ก่อน; preload ย้อนยาก) |
| **X-Content-Type-Options: nosniff** | กันเบราว์เซอร์เดาชนิดไฟล์ (กันไฟล์อัปโหลดถูกรันเป็นสคริปต์) |
| **X-Frame-Options / CSP frame-ancestors** | กัน clickjacking (ห้ามฝังเว็บเราใน iframe ของเว็บอื่น) |
| **Referrer-Policy** | ควบคุมข้อมูล URL ที่รั่วไปเว็บอื่น |
| **Permissions-Policy** | ปิดฟีเจอร์เบราว์เซอร์ที่ไม่ใช้ (กล้อง, ตำแหน่ง) |
| **Cache-Control: no-store** | หน้าที่มีข้อมูลอ่อนไหว (กันแคช) |
| **ลบ `X-Powered-By`/`Server` ละเอียด** | ลดการเปิดเผยเวอร์ชัน (ประโยชน์น้อย แต่ไม่เสียอะไร; Express: `app.disable('x-powered-by')` หรือ helmet) |
ใน Express ใช้ **helmet** ตั้งชุดนี้ให้ (ตรวจค่าตั้งของแต่ละเวอร์ชัน) · ตรวจผลด้วย `curl -sI https://your-site | sort` และเครื่องมือประเมินสาธารณะ (ตรวจกับเว็บของตัวเองเท่านั้น)

## HTTPS/TLS
บังคับ HTTPS ทั้งเว็บ (redirect 301 + HSTS), ใบรับรองจาก CA ที่เชื่อถือได้ (Let's Encrypt), ปิดโปรโตคอล/ชุดเข้ารหัสเก่า (TLS 1.0/1.1, SSLv3) ใช้ Mozilla SSL Configuration Generator เป็นต้นแบบ (ตรวจเวอร์ชัน) · ต่อยอด A7

## ตรวจจับ
- 403/ปฏิเสธจาก Origin/โทเค็นผิดซ้ำๆ: มีคนทดสอบหรือโจมตี CSRF
- คำขอที่เปลี่ยนสถานะจาก Referer ภายนอก
- รายงาน CSP/ละเมิด framing
- การเปลี่ยนค่า header โดยไม่มีการเปลี่ยนแปลงที่อนุมัติ (drift)

## มุมมอง Security
- **Blue:** SameSite + token/header ตรวจ + CORS allowlist แคบ + header ชุดมาตรฐานคือพื้นฐานที่ราคาถูกและได้ผล
- **Red (lab ตัวเอง):** ใน lab ของคุณ ทดลองสร้างหน้าเว็บคนละ origin เรียก API ของคุณเอง และดูว่าการป้องกันแต่ละชั้นบล็อกอะไร (D2)

## ลองทำ
1. ทดสอบ API ของแอปตัวเองด้วย curl: ส่ง POST ที่เปลี่ยนสถานะโดยไม่มีโทเค็น/header ที่ต้องมี ต้องถูกปฏิเสธ
2. เขียนตาราง "ใช้ cookie หรือ Bearer ใน header" ของแอปคุณ และความเสี่ยงที่ตามมา (CSRF vs XSS)
3. ตั้ง CORS ใน Express ให้อนุญาตเฉพาะ `http://127.0.0.1:5196` และทดสอบด้วย curl ว่า origin อื่นไม่ได้ header อนุญาต
4. สร้างเช็กลิสต์ header 8 ตัวและตรวจเว็บของตัวเองกับเช็กลิสต์

## ทดสอบตัวเอง
1. CSRF ป้องกันด้วยอะไร — **เฉลย** SameSite cookie, CSRF token, ตรวจ Origin/Referer, custom header, ไม่เปลี่ยนสถานะด้วย GET
2. CORS ป้องกัน CSRF ไหม — **เฉลย** ไม่ เพียงจำกัดการอ่านคำตอบข้าม origin
3. `Allow-Origin: *` ร่วมกับข้อมูลหลังล็อกอินผิดอย่างไร — **เฉลย** เปิดให้เว็บอื่นอ่านข้อมูลผู้ใช้ ต้องใช้ allowlist
4. nosniff ช่วยอะไร — **เฉลย** กันเบราว์เซอร์เดาชนิดไฟล์จนรันไฟล์ที่อัปโหลดเป็นสคริปต์
5. ทำไม HSTS ต้องทดสอบก่อน — **เฉลย** บังคับ HTTPS ทั้งโดเมน ถ้ามีซับโดเมนที่ไม่รองรับจะเข้าไม่ได้ และย้อนยาก
