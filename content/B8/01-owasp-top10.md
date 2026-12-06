---
id: B8-01
title: OWASP Top 10 ฝั่งป้องกัน
minutes: 30
sources:
  - "เขียนโดยผู้เขียนหลักสูตรจากเอกสารสาธารณะของ OWASP (Top 10, ASVS, Cheat Sheet Series) · ชื่อและลำดับหมวดของ Top 10 เปลี่ยนตามรุ่น ตรวจรุ่นล่าสุดที่ owasp.org ก่อนอ้างอิง ตัวอย่างโค้ดในโมดูล B8 รันจริงด้วย Python/Node บนเครื่องนี้ (content/logs/tools/) ส่วน WAF/CSP/สแกนเนอร์ภายนอกไม่ได้ติดตั้ง · ต่อยอด A6, B2-03"
glossary:
  - { en: "OWASP", say: "โอวาสป์", th: "องค์กรไม่แสวงกำไรด้านความปลอดภัยเว็บแอป", ex: "Follow the OWASP guidelines." }
  - { en: "injection", say: "อินเจกชัน", th: "ช่องโหว่ที่ข้อมูลผู้ใช้ถูกตีความเป็นคำสั่ง", ex: "SQL injection is a classic injection." }
  - { en: "broken access control", say: "โบรเคน แอ็กเซส คอนโทรล", th: "การควบคุมสิทธิ์บกพร่อง ผู้ใช้เข้าถึงสิ่งที่ไม่ควร", ex: "Broken access control is very common." }
  - { en: "ASVS", say: "เอเอสวีเอส", th: "Application Security Verification Standard เกณฑ์ตรวจความปลอดภัยแอป", ex: "Use ASVS as a checklist." }
  - { en: "threat modeling", say: "เธรต โมเดลลิง", th: "การวิเคราะห์ภัยที่เป็นไปได้ตั้งแต่ขั้นออกแบบ", ex: "Do threat modeling early." }
  - { en: "secure by default", say: "ซีเคียว บาย ดีฟอลต์", th: "ค่าเริ่มต้นต้องปลอดภัย", ex: "Make the safe option the default." }
  - { en: "defense in depth", say: "ดีเฟนส์ อิน เดปธ์", th: "ป้องกันหลายชั้น", ex: "Use defense in depth." }
---

## Top 10 คืออะไร และใช้อย่างไร

OWASP Top 10 คือรายการความเสี่ยงเว็บแอปที่พบบ่อยและร้ายแรง จัดทำจากข้อมูลจริง ปรับทุกไม่กี่ปี **ไม่ใช่เช็กลิสต์ครบถ้วน** แต่เป็นจุดเริ่มต้นให้ทีมพัฒนาและทีมป้องกันคุยภาษาเดียวกัน (ตรวจชื่อ/ลำดับตามรุ่นล่าสุด) หมวดที่ปรากฏต่อเนื่องหลายรุ่นและควรรู้ฝั่งป้องกัน:

| หมวด | แก้ที่ต้นเหตุอย่างไร | บทที่ลงลึก |
|---|---|---|
| **Broken Access Control** (เข้าถึงข้อมูล/ฟังก์ชันที่ไม่มีสิทธิ์, IDOR) | ตรวจสิทธิ์ **ฝั่งเซิร์ฟเวอร์ทุกคำขอ** แบบ deny-by-default, ตรวจความเป็นเจ้าของข้อมูลทุก ID | ด้านล่าง |
| **Cryptographic Failures** (ข้อมูลไม่เข้ารหัส/เข้ารหัสอ่อน) | TLS ทุกที่, เก็บรหัสผ่านด้วย scrypt/argon2, ไม่ใช้ MD5/SHA1 | B8-03, A7 |
| **Injection** (SQL, OS command, LDAP, template) | parameterized query, หลีกเลี่ยงการต่อสตริง | B8-02, B8-04 |
| **Insecure Design** | threat modeling, abuse case, rate limit ตั้งแต่ออกแบบ | ด้านล่าง |
| **Security Misconfiguration** | ปิดค่าเริ่มต้นอันตราย, header, ไม่เปิด debug | B8-06 |
| **Vulnerable/Outdated Components** | สแกน dependency, อัปเดต | B8-08 |
| **Identification & Authentication Failures** | MFA, rate limit, session ปลอดภัย | B8-03 |
| **Software & Data Integrity Failures** | ตรวจลายเซ็น/แฮชของแพ็กเกจ, ป้องกัน CI/CD | B8-08 |
| **Security Logging & Monitoring Failures** | log เหตุการณ์ความปลอดภัย, แจ้งเตือน | B2, B6 |
| **SSRF** (เซิร์ฟเวอร์ถูกหลอกให้เรียก URL ภายใน) | allowlist ปลายทาง, บล็อกช่วง IP ภายใน, ไม่ตามเปลี่ยนเส้นทางไม่จำกัด | ด้านล่าง |
| **XSS** (ใน Top 10 รุ่นใหม่รวมใน Injection) | output encoding + CSP | B8-02, B8-05 |

## หลักป้องกันที่ใช้ได้กับทุกหมวด
1. **ไม่เชื่อข้อมูลจากผู้ใช้** — ตรวจฝั่งเซิร์ฟเวอร์เสมอ (การตรวจฝั่งเบราว์เซอร์เป็นแค่ UX, A6-01)
2. **Deny by default** — ถ้าไม่ได้อนุญาตชัดเจน ให้ปฏิเสธ
3. **Least privilege** — ผู้ใช้ บัญชีฐานข้อมูล คีย์ API ได้สิทธิ์เท่าที่จำเป็น
4. **Defense in depth** — หลายชั้น (validation + parameterized query + สิทธิ์ DB ต่ำ + WAF + log)
5. **Secure by default** — ค่าตั้งต้นต้องปลอดภัย ไม่ต้องรอให้ผู้ใช้เปิดเอง
6. **Fail securely** — เมื่อผิดพลาด ปฏิเสธและไม่ปล่อยรายละเอียดภายใน (stack trace, SQL error) ออกไป
7. **มี log และ monitor** (B2, B6)

## Broken Access Control: ตัวอย่างที่เจอบ่อยที่สุด
```
GET /api/invoices/1042      <- ผู้ใช้ A เปลี่ยนเลขเป็น 1043 เห็นใบแจ้งหนี้ของผู้ใช้ B (IDOR)
```
ป้องกัน: ทุก query ต้องผูกกับผู้ใช้ที่ล็อกอิน เช่น `WHERE id = ? AND owner_id = ?` (ใช้ `req.user.id` จาก session ไม่ใช่จาก body), ใช้ ID ที่เดายาก (UUID) เป็นแค่ชั้นเสริม ไม่ใช่การควบคุม, แยกสิทธิ์ตามบทบาทที่ middleware กลาง, ทดสอบสิทธิ์เป็นชุดทดสอบอัตโนมัติ (ผู้ใช้ A ขอข้อมูล B ต้องได้ 403/404) · ฝั่งตรวจจับ: log ที่พบ 403/404 จำนวนมากจากบัญชีเดียวที่ไล่ ID (B2-03)

## SSRF และ Insecure Design (ย่อ)
- **SSRF:** ฟีเจอร์ที่รับ URL (ดึงรูป, webhook, preview) อาจถูกหลอกให้ยิงเข้าบริการภายในหรือ metadata ของคลาวด์ ป้องกัน: allowlist โดเมน/พอร์ตปลายทาง, แปลง DNS แล้วตรวจว่าไม่ใช่ IP ภายใน/loopback/link-local, ไม่ตาม redirect ไปปลายทางใหม่โดยไม่ตรวจซ้ำ, แยกเครือข่ายของบริการที่ดึง URL
- **Insecure Design:** ข้อบกพร่องที่โค้ดดีแค่ไหนก็แก้ไม่ได้ เช่น ฟังก์ชันรีเซ็ตรหัสผ่านที่ตอบคำถามความลับง่ายๆ ไม่มี rate limit แก้ด้วย **threat modeling** ก่อนเขียนโค้ด: ใคร เป้าหมายอะไร เข้าทางไหน เราตรวจ/ป้องกันที่ใด (STRIDE เป็นกรอบหนึ่ง: Spoofing, Tampering, Repudiation, Information disclosure, DoS, Elevation of privilege)

## ASVS: เช็กลิสต์ที่ตรวจได้จริง
OWASP **ASVS** แบ่งข้อกำหนดเป็นหมวด (authentication, session, access control, validation, crypto, logging, API ฯลฯ) และ 3 ระดับความเข้ม ใช้เป็น "ข้อกำหนดการยอมรับ" ของโปรเจกต์: ระดับ 1 สำหรับแอปทั่วไป, ระดับ 2 สำหรับข้อมูลอ่อนไหว, ระดับ 3 สำหรับระบบวิกฤต (ตรวจรุ่นล่าสุดจากเว็บไซต์ทางการ)

## ตัวอย่างจากข้อมูลจริงของเรา
web-access.log สังเคราะห์ของ Workbench (2,901 บรรทัด) มีผู้โจมตีจาก `198.51.100.23` ยิง `sqlmap` 28 คำขอเข้า `/products.php?id=` และ 22 คำขอได้ **200** พร้อมขนาดตอบกลับ 9-52 KB (คำขอปกติของ `products.php` ที่ได้ 200 อยู่ที่ 189 ไบต์ ถึง ~6 KB) หมายถึงแอปรั่วข้อมูลตารางจริง นี่คือ Injection + Security Misconfiguration (ไม่ใช้ prepared statement, error 500 ให้ผู้โจมตีใช้เป็นสัญญาณ) + Logging ที่ **เห็นได้** แต่ไม่มีใครตอบสนอง ทั้งสามหมวดในเหตุการณ์เดียว

## มุมมอง Security
- **Blue:** หมวดที่คุ้มสุดคือ Access Control และ Injection แก้ที่ต้นเหตุก่อนพึ่ง WAF (B8-07)
- **Red (lab ตัวเอง):** ฝึกกับแอปที่ตั้งใจให้มีช่องโหว่ (DVWA ใน lab ที่แยกเครือข่ายของคุณ) แล้วเขียนแพตช์ที่ถูกต้องเทียบกัน (Phase C, D)

## ลองทำ
1. ไล่ 10 หมวดข้างบน เลือกโปรเจกต์ของคุณเอง 1 ตัว ประเมินแต่ละหมวด ผ่าน/ไม่ผ่าน/ไม่รู้ พร้อมหลักฐานในโค้ด
2. ในโค้ด API ของคุณ หา endpoint ที่รับ ID แล้วตรวจว่า query ผูกกับเจ้าของไหม
3. ทำ threat model ของฟีเจอร์ "ลืมรหัสผ่าน" ด้วย STRIDE 6 ข้อ
4. นับจาก web-access.log: คำขอ `products.php` ที่ไม่ใช่ sqlmap มีกี่รายการ (grep -c) แล้วเทียบกับ 28

## ทดสอบตัวเอง
1. หมวดที่พบบ่อยและควรแก้ก่อน — **เฉลย** Broken Access Control และ Injection
2. IDOR ป้องกันอย่างไร — **เฉลย** ตรวจความเป็นเจ้าของทุกคำขอฝั่งเซิร์ฟเวอร์ (id + owner_id จาก session)
3. defense in depth หมายถึงอะไร — **เฉลย** ป้องกันหลายชั้น ชั้นหนึ่งพลาดอีกชั้นยังกัน
4. SSRF ป้องกันอย่างไร — **เฉลย** allowlist ปลายทาง บล็อก IP ภายใน ตรวจ redirect แยกเครือข่าย
5. Top 10 ต่างจาก ASVS อย่างไร — **เฉลย** Top 10 คือความตระหนัก ASVS คือเกณฑ์ตรวจที่ละเอียดและวัดได้
