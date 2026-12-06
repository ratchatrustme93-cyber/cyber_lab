---
id: A6-02
title: Session, cookie และ authentication ของเว็บ
minutes: 35
sources:
  - "ไม่มีในหนังสือ PDF ที่มีโดยตรง — เขียนจากความรู้ทั่วไป (ตรวจกับ OWASP Cheat Sheet Series: Session Management, Authentication, Password Storage; RFC 6265 Cookies) · ระบบ login ของแอปนี้ (scrypt + session cookie) เป็นตัวอย่างจริง"
glossary:
  - { en: "session", say: "เซสชัน", th: "ช่วงที่เซิร์ฟเวอร์จำว่าผู้ใช้คนนี้ login แล้ว", ex: "The session expires after 8 hours." }
  - { en: "cookie", say: "คุกกี้", th: "ข้อมูลเล็กๆ ที่เซิร์ฟเวอร์ฝากไว้ในเบราว์เซอร์ แล้วเบราว์เซอร์ส่งกลับทุกคำขอ", ex: "Set the cookie as HttpOnly." }
  - { en: "authentication", say: "ออเธนติเคชัน", th: "พิสูจน์ว่าคุณคือใคร", ex: "Authentication uses a password." }
  - { en: "authorization", say: "ออโธไรเซชัน", th: "ตรวจว่าคุณทำสิ่งนี้ได้ไหม", ex: "Authorization checks the role." }
  - { en: "salt", say: "ซอลต์", th: "ค่าสุ่มผสมก่อนแฮชรหัสผ่าน", ex: "Add a unique salt per password." }
  - { en: "JWT", say: "เจดับเบิลยูที", th: "JSON Web Token โทเคนที่ลายเซ็นรับรองข้อมูลในตัว", ex: "Verify the JWT signature." }
  - { en: "session fixation", say: "เซสชัน ฟิกเซชัน", th: "บังคับให้เหยื่อใช้ session ID ที่ผู้โจมตีรู้", ex: "Regenerate the ID after login." }
---

> เขียนจากความรู้ทั่วไป ตรวจกับ OWASP Cheat Sheets · แอปนี้ (Cyber Lab Academy) ใช้หลักการเหล่านี้จริง ลองดูใน DevTools

## HTTP ไม่มีความจำ
แต่ละคำขอ HTTP แยกกัน เซิร์ฟเวอร์ไม่รู้ว่าคำขอที่สองมาจากคนเดียวกับคำขอแรก วิธีแก้: หลัง login สำเร็จ เซิร์ฟเวอร์สร้าง **session** (เก็บฝั่งเซิร์ฟเวอร์) และฝาก **session ID** ที่เดาไม่ได้ไว้ใน **cookie** เบราว์เซอร์ส่ง cookie กลับทุกคำขอ → เซิร์ฟเวอร์จำได้
```
POST /login  user=anan&password=...
← 200  Set-Cookie: sid=9f3c...; HttpOnly; Secure; SameSite=Strict; Path=/; Max-Age=28800
GET /api/profile   Cookie: sid=9f3c...
```
**ใครมี session ID = เป็นผู้ใช้คนนั้น** (session hijacking) จึงต้องปกป้อง ID อย่างเต็มที่

## Cookie flags (ต้องตั้งทุกครั้ง)
| Flag | ป้องกัน |
|---|---|
| `HttpOnly` | JavaScript อ่าน cookie ไม่ได้ → XSS ขโมย session ยากขึ้น |
| `Secure` | ส่งเฉพาะทาง HTTPS (กันดักฟัง) |
| `SameSite=Strict/Lax` | ไม่แนบข้ามเว็บ → ลด CSRF |
| `Path`, `Domain` | จำกัดขอบเขต (อย่าตั้ง Domain กว้างเกินจำเป็น) |
| `Max-Age`/`Expires` | จำกัดอายุ |
ตั้งชื่อ cookie ด้วยคำนำหน้า `__Host-` เพื่อบังคับ Secure + Path=/ + ไม่มี Domain

## Session ที่ดีมีคุณสมบัติ
1. **ID สุ่มด้วยตัวสร้างสุ่มที่ปลอดภัย** ยาวพอ (≥ 128 บิต) เดาไม่ได้ (ไม่ใช้ลำดับ/วันที่/ชื่อผู้ใช้)
2. **สร้าง ID ใหม่หลัง login** (กัน session fixation) และหลังเปลี่ยนสิทธิ์
3. **หมดอายุ** ทั้ง idle timeout และ absolute timeout · **logout ต้องทำลาย session ฝั่งเซิร์ฟเวอร์** (ไม่ใช่แค่ลบ cookie)
4. ผูกกับเซิร์ฟเวอร์ ไม่ใส่ข้อมูลสำคัญใน cookie ตรงๆ
5. ไม่ใส่ ID ใน URL (รั่วใน log/Referer)

## เก็บรหัสผ่านอย่างไร
**ห้ามเก็บรหัสผ่านจริง และห้ามใช้แฮชเร็ว (MD5/SHA-1/SHA-256 ตรงๆ)** ใช้ฟังก์ชันแฮชรหัสผ่านที่ **ช้าโดยเจตนา + มี salt**: **Argon2id** (แนะนำ), **bcrypt**, **scrypt**, PBKDF2
- salt สุ่มต่อผู้ใช้ → รหัสเดียวกันได้แฮชต่างกัน, rainbow table ใช้ไม่ได้
- ความช้า (cost) → ผู้โจมตีที่ขโมยฐานข้อมูลแคร็กได้ช้ามาก
- ตรวจด้วยฟังก์ชันเปรียบเทียบเวลาคงที่ (`timingSafeEqual`)
แอปนี้ใช้ **scrypt** + salt (ดู `backend/src/auth.js`)
```js
import { scryptSync, randomBytes, timingSafeEqual } from 'node:crypto'
const salt = randomBytes(16)
const hash = scryptSync(password, salt, 64)       // เก็บ salt+hash
// ตรวจ: scryptSync(input, salt, 64) แล้ว timingSafeEqual กับ hash ที่เก็บ
```
(ในการใช้งานจริงให้ใช้ไลบรารีที่ผ่านการตรวจสอบ และตั้งพารามิเตอร์ cost ตามคำแนะนำปัจจุบันของ OWASP)

## Authentication vs Authorization
- **Authentication (AuthN):** คุณคือใคร (รหัสผ่าน, MFA, passkey)
- **Authorization (AuthZ):** คุณทำสิ่งนี้ได้ไหม (บทบาท, ความเป็นเจ้าของข้อมูล)
ช่องโหว่ AuthZ เป็นอันดับต้นของ OWASP Top 10: **Broken Access Control** — เช่น **IDOR** (Insecure Direct Object Reference) เข้า `/api/invoices/1002` แล้วเปลี่ยนเป็น `1003` ได้เห็นของคนอื่น → แก้: ตรวจ *ทุกคำขอ* ว่าวัตถุนั้นเป็นของผู้ใช้นี้ (`WHERE id=? AND user_id=?`) ที่เซิร์ฟเวอร์ ไม่พึ่งการซ่อนลิงก์

## MFA และทางเลือกใหม่
ปัจจัย: **สิ่งที่รู้** (รหัสผ่าน) · **สิ่งที่มี** (แอป TOTP, กุญแจฮาร์ดแวร์) · **สิ่งที่เป็น** (ชีวมิติ) · SMS OTP ดีกว่าไม่มี แต่ถูกหลอกเอา SIM/ฟิชชิงได้ · **FIDO2/WebAuthn/passkey** ทนฟิชชิงที่สุด (ผูกกับโดเมน)

## ทางเลือก: JWT
JWT = โทเคนที่มี payload + ลายเซ็น เซิร์ฟเวอร์ไม่ต้องเก็บ session (stateless) ข้อควรระวัง: ต้อง **ตรวจลายเซ็นและอัลกอริทึม** (ห้ามยอม `alg: none`), ตรวจ `exp`, เก็บลับ key ให้ดี, **เพิกถอนยาก** (ต้องมีรายการเพิกถอนหรืออายุสั้น + refresh token), อย่าใส่ข้อมูลลับใน payload (แค่ base64 ไม่ได้เข้ารหัส), เก็บใน cookie HttpOnly ดีกว่า localStorage (XSS อ่านได้)

## ช่องโหว่/การโจมตี authentication ที่ต้องรู้
| ปัญหา | อธิบาย | ป้องกัน |
|---|---|---|
| Brute force / credential stuffing | ลองรหัสจำนวนมาก / ใช้รหัสที่รั่วจากเว็บอื่น | จำกัดอัตรา, ล็อกชั่วคราว (แอปนี้ล็อก 60 วิหลังผิด 5), MFA, ตรวจรหัสที่รั่ว |
| Username enumeration | ข้อความต่างกันระหว่าง "ไม่มีผู้ใช้" กับ "รหัสผิด" | ข้อความเดียวกัน เวลาตอบใกล้เคียง |
| Session fixation/hijack | ยึด/เดา session ID | สร้างใหม่หลัง login, flags, HTTPS |
| Weak reset flow | ลิงก์รีเซ็ตเดาได้/ไม่หมดอายุ | โทเคนสุ่ม ใช้ครั้งเดียว หมดอายุสั้น |
| Default/hardcoded credentials | `admin/admin` | บังคับเปลี่ยน, ไม่ฝังในโค้ด |
| Missing authZ | ตรวจแค่หน้าล็อกอิน | ตรวจทุกคำขอฝั่งเซิร์ฟเวอร์ |

## ตรวจจากฝั่ง Blue
log ของ endpoint login: ล้มเหลวจำนวนมากจาก IP เดียว/หลายบัญชี, สำเร็จหลังล้มเหลว (เหมือน A5-L01 แต่เว็บ), login จากประเทศ/เวลาผิดปกติ, การเปลี่ยนรหัส/อีเมลทันทีหลัง login ใหม่, การใช้ session เดียวจากหลาย IP

## มุมมอง Security
- **ความผิดพลาดที่พบบ่อยที่สุด:** เก็บรหัสผ่านแฮชอ่อน/ไม่มี salt, ไม่จำกัดจำนวนครั้งล็อกอิน, ไม่ตรวจสิทธิ์ที่เซิร์ฟเวอร์, session ไม่หมดอายุ
- **Red (lab ตัวเอง):** ฝึกกับแอปเปราะที่ตั้งเองใน Docker; ห้ามลองรหัสกับบัญชีจริงของผู้อื่น

## ลองทำ
1. เข้าแอปนี้ แล้วใช้ DevTools → Application → Cookies ตรวจ cookie session: HttpOnly? SameSite? Secure (ไม่มีเพราะ localhost ไม่ใช่ HTTPS — อธิบายว่าทำไมใน production ต้องมี)
2. ลองใส่รหัสผิด 5 ครั้งกับบัญชีทดสอบของคุณ สังเกตการล็อก 60 วินาที
3. เขียนผังขั้นตอน "ลืมรหัสผ่าน" ที่ปลอดภัย 6 ขั้น (โทเคน, อายุ, ใช้ครั้งเดียว, ไม่เปิดเผยว่ามีบัญชีไหม)

## ทดสอบตัวเอง
1. ทำไม cookie session ต้อง HttpOnly — **เฉลย** กัน JavaScript (เช่น XSS) อ่าน cookie
2. ทำไมใช้ SHA-256 ตรงๆ เก็บรหัสผ่านไม่ดี — **เฉลย** เร็วเกินไป แคร็กง่าย ควรใช้ Argon2id/bcrypt/scrypt พร้อม salt
3. IDOR คืออะไรและแก้อย่างไร — **เฉลย** เปลี่ยน ID เพื่อเข้าข้อมูลคนอื่นได้ แก้ด้วยตรวจความเป็นเจ้าของทุกคำขอที่เซิร์ฟเวอร์
4. ทำไมต้องสร้าง session ID ใหม่หลัง login — **เฉลย** กัน session fixation
5. JWT เพิกถอนยากเพราะอะไร — **เฉลย** เซิร์ฟเวอร์ไม่เก็บสถานะ โทเคนใช้ได้จนหมดอายุ ต้องมีกลไกเสริม
