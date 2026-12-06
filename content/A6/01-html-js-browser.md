---
id: A6-01
title: HTML, JavaScript และเบราว์เซอร์ทำงานอย่างไร
minutes: 35
sources:
  - "ไม่มีในหนังสือ PDF ที่มีโดยตรง — เขียนจากความรู้ทั่วไปของผู้เขียนหลักสูตร (ตรวจกับ MDN Web Docs, RFC 9110 HTTP Semantics) · ต่อยอดจาก A3 (HTTP/DNS/TLS)"
glossary:
  - { en: "DOM", say: "ดอม", th: "โครงสร้างต้นไม้ของหน้าเว็บที่เบราว์เซอร์สร้างจาก HTML", ex: "JavaScript changes the DOM." }
  - { en: "same-origin policy", say: "เซม ออริจิน พอลิซี", th: "กฎที่กันหน้าเว็บของเว็บหนึ่งอ่านข้อมูลของอีกเว็บ", ex: "The same-origin policy blocks the request." }
  - { en: "origin", say: "ออริจิน", th: "ชุด โปรโตคอล + โดเมน + พอร์ต", ex: "https://a.test:443 is an origin." }
  - { en: "XSS", say: "เอ็กซ์เอสเอส", th: "Cross-Site Scripting การทำให้เว็บรันสคริปต์ของผู้โจมตีในเบราว์เซอร์เหยื่อ", ex: "Output encoding prevents XSS." }
  - { en: "CORS", say: "คอร์ส", th: "กลไกที่เว็บอนุญาตให้ origin อื่นเรียกข้อมูลได้", ex: "Configure CORS carefully." }
  - { en: "CSP", say: "ซีเอสพี", th: "Content-Security-Policy ส่วนหัวที่จำกัดว่าหน้าเว็บโหลดสคริปต์จากไหนได้", ex: "CSP limits script sources." }
  - { en: "client-side", say: "ไคลเอนต์ ไซด์", th: "ทำงานในเบราว์เซอร์ของผู้ใช้ (ผู้ใช้ควบคุมได้)", ex: "Client-side checks can be bypassed." }
---

> เขียนจากความรู้ทั่วไป ไม่มีใน PDF โดยตรง ตรวจกับ MDN · ฝึกบนเว็บของคุณเองหรือ lab ใน localhost เท่านั้น

## ภาพรวม: จากพิมพ์ URL ถึงเห็นหน้าเว็บ

1. เบราว์เซอร์แปลงชื่อเป็น IP (DNS, บท A3-04) แล้วเปิด TCP + **TLS** (A3-06)
2. ส่ง **HTTP request** (`GET /index.html`) พร้อม header (Host, Cookie, User-Agent)
3. เซิร์ฟเวอร์ตอบ **HTTP response**: status (200/301/404/500), header, body (HTML)
4. เบราว์เซอร์อ่าน HTML สร้าง **DOM** แล้วขอไฟล์ที่อ้าง (CSS, JS, รูป, API) อีกหลายคำขอ
5. **JavaScript** รันในเบราว์เซอร์ แก้ DOM / เรียก API เพิ่ม

**หลักสำคัญที่สุดของ web security:** *ทุกอย่างที่อยู่ฝั่งไคลเอนต์ผู้ใช้ควบคุมได้* (แก้ HTML/JS, ปลอมคำขอ, ข้ามการตรวจในฟอร์ม) ดังนั้น **การตรวจสอบและสิทธิ์ต้องทำที่เซิร์ฟเวอร์เสมอ** การตรวจฝั่งไคลเอนต์มีไว้ให้ประสบการณ์ผู้ใช้ดีเท่านั้น

## HTML คืออะไร
ภาษามาร์กอัปบอกโครงสร้าง: `<h1>`, `<p>`, `<a href>`, `<img src>`, `<form>`, `<input>`, `<script>`
```html
<form action="/login" method="POST">
  <input name="username"> <input name="password" type="password">
  <button>เข้าสู่ระบบ</button>
</form>
```
- `method="GET"` ใส่ข้อมูลใน URL (ค้างใน log, ประวัติ, referrer — **ห้ามส่งรหัสผ่านทาง GET**) · `POST` ใส่ใน body
- ฟอร์มแค่สร้างคำขอ HTTP — ผู้โจมตีส่งคำขอเดียวกันได้โดยไม่ผ่านฟอร์ม (curl, Burp)
- `<input type="hidden">`, ค่าที่ซ่อน, `maxlength`, `disabled` ไม่ใช่การป้องกัน (แก้ได้ใน DevTools)

## JavaScript และ DOM
JS รันในเบราว์เซอร์ อ่าน/แก้ DOM ได้ ส่งคำขอ (`fetch`) ได้ อ่าน cookie (ถ้าไม่ใช่ HttpOnly) ได้
```js
document.querySelector('#msg').textContent = 'สวัสดี';     // ปลอดภัย: เป็นข้อความล้วน
document.querySelector('#msg').innerHTML = userInput;       // อันตราย: ตีความเป็น HTML (XSS)
fetch('/api/me').then(r => r.json()).then(console.log);
```
**กฎ:** ใช้ `textContent` ไม่ใช่ `innerHTML` กับข้อมูลที่มาจากผู้ใช้ · อย่า `eval()` ข้อความที่ควบคุมไม่ได้

## เครื่องมือผู้พัฒนา (DevTools) — เพื่อนที่ดีที่สุดของ security
กด F12: **Elements** (DOM), **Network** (ทุกคำขอ/ตอบ, header, cookie), **Console**, **Application/Storage** (cookie, localStorage), **Sources** (โค้ด JS) · ฝึกดูคำขอ login ของเว็บ localhost ของคุณ: ส่งอะไรไป ตอบ cookie อะไรกลับ

## Same-Origin Policy (SOP)
**Origin = โปรโตคอล + โดเมน + พอร์ต** `https://a.test` กับ `https://b.test` คนละ origin · `http://a.test` กับ `https://a.test` คนละ origin · SOP กันสคริปต์จาก origin หนึ่ง **อ่านผลตอบกลับ** ของอีก origin (แต่ยังส่งคำขอไปได้ — เป็นที่มาของ CSRF)
- **CORS:** เซิร์ฟเวอร์ปลายทางบอกด้วย header `Access-Control-Allow-Origin` ว่า origin ไหนอ่านได้ ตั้งเป็น `*` พร้อม credentials หรือสะท้อน Origin ที่ส่งมาแบบไม่ตรวจ = ช่องโหว่
- **CSRF:** หลอกให้เบราว์เซอร์ผู้ใช้ที่ login อยู่ ส่งคำขอไปเว็บเป้าหมาย (เบราว์เซอร์แนบ cookie อัตโนมัติ) ป้องกัน: CSRF token, cookie `SameSite`, ตรวจ Origin/Referer

## ช่องโหว่ฝั่งไคลเอนต์ที่ต้องรู้ชื่อ

| ช่องโหว่ | เกิดเมื่อ | ผลกระทบ | แก้ที่ต้นเหตุ |
|---|---|---|---|
| **Reflected XSS** | เว็บสะท้อนค่าจาก URL กลับในหน้าโดยไม่ encode | สคริปต์รันในเบราว์เซอร์เหยื่อที่คลิกลิงก์ | output encoding ตามบริบท |
| **Stored XSS** | เก็บข้อความอันตรายลง DB แล้วแสดงให้ผู้อื่น | กระทบทุกคนที่เปิดหน้า | encode ตอนแสดง + sanitize |
| **DOM XSS** | JS ฝั่งไคลเอนต์เอาค่าไปใส่ `innerHTML`/`eval` | เหมือนข้างบน | ใช้ `textContent`, หลีกเลี่ยง sink อันตราย |
| **CSRF** | เซิร์ฟเวอร์เชื่อ cookie อย่างเดียว | ทำรายการแทนผู้ใช้ | token + SameSite |
| **Clickjacking** | ซ้อนเว็บใน iframe โปร่งใส | ผู้ใช้คลิกสิ่งที่ไม่ตั้งใจ | `frame-ancestors`/`X-Frame-Options` |
| **Open redirect** | `?next=` ชี้ไปที่ใดก็ได้ | ฟิชชิงจากโดเมนที่น่าเชื่อถือ | allowlist ปลายทาง |

XSS ทำอะไรได้ (เหตุผลที่ร้ายแรง): อ่านข้อมูลบนหน้า, ส่งคำขอในนามผู้ใช้, ขโมย cookie ที่ไม่ใช่ HttpOnly, แก้หน้าให้หลอกกรอกรหัส

## Security headers ที่ต้องตั้ง
| Header | ทำอะไร |
|---|---|
| `Content-Security-Policy` | จำกัดแหล่งสคริปต์/สไตล์/รูป ลดผลของ XSS |
| `Strict-Transport-Security` | บังคับ HTTPS |
| `X-Content-Type-Options: nosniff` | กันเบราว์เซอร์เดาชนิดไฟล์ |
| `X-Frame-Options` / `frame-ancestors` | กัน clickjacking |
| `Referrer-Policy` | จำกัดข้อมูลใน Referer |
| `Permissions-Policy` | ปิดฟีเจอร์ที่ไม่ใช้ (กล้อง ไมค์) |
| `Set-Cookie: HttpOnly; Secure; SameSite` | บท A6-02 |
ตรวจเว็บตัวเอง: `curl -sI http://localhost:3000` (ดู header) · เครื่องมือประเมิน เช่น securityheaders.com (สำหรับเว็บสาธารณะของคุณเอง)

## Encoding ตามบริบท (หัวใจการกัน XSS)
ข้อความเดียวกันต้อง encode ต่างกันตามที่ที่จะวาง: ในเนื้อ HTML → HTML-encode (`<` เป็น `&lt;`) · ในค่า attribute → encode + ใส่ quote · ใน JavaScript → JS-encode/ส่งเป็น JSON · ใน URL → URL-encode · ใช้ไลบรารี/เฟรมเวิร์ก (React ทำ encode ให้ในเนื้อหา แต่ `dangerouslySetInnerHTML` ข้ามการป้องกัน) · **อย่าเขียน regex กรอง `<script>` เอง** (ถูกเลี่ยงได้ง่าย)

## มุมมอง Security
- **Blue:** ตั้ง security headers, CSP, cookie flags; ตรวจ log หาค่า `<script`, `%3Cscript`, `javascript:` ใน query (ดู A6-05); ใช้ WAF เป็นชั้นเสริม ไม่ใช่ชั้นเดียว
- **Red (lab ตัวเอง):** เรียนรู้ผ่านเว็บฝึกที่ตั้งใจเปราะ (DVWA ใน Docker บนเครื่องคุณ, โมดูล C) ห้ามทดสอบกับเว็บของผู้อื่นโดยไม่ได้รับอนุญาต

## ลองทำ
1. เปิดเว็บ localhost ของคุณเอง (เช่น แอปนี้ http://127.0.0.1:5196) ใช้ DevTools → Network ดูคำขอ login และ header ตอบกลับ
2. รัน `curl -sI http://127.0.0.1:3022/api/modules` ดูว่ามี security headers ไหมบ้าง จดรายการที่ขาด
3. เขียนหน้า HTML เล็กๆ ที่แสดงค่าจาก `?name=` ด้วย `textContent` แล้วลองเปลี่ยนเป็น `innerHTML` (เฉพาะ localhost) สังเกตความต่าง และกลับไปแก้ให้ปลอดภัย

## ทดสอบตัวเอง
1. ทำไมการตรวจ input ฝั่งไคลเอนต์อย่างเดียวไม่พอ — **เฉลย** ผู้ใช้แก้/ข้ามได้ ต้องตรวจที่เซิร์ฟเวอร์
2. Origin ประกอบด้วยอะไร — **เฉลย** โปรโตคอล + โดเมน + พอร์ต
3. `textContent` กับ `innerHTML` ต่างกันอย่างไรด้านความปลอดภัย — **เฉลย** textContent ไม่ตีความ HTML; innerHTML ตีความ → เสี่ยง XSS
4. CSRF ต่างจาก XSS อย่างไร — **เฉลย** CSRF หลอกส่งคำขอโดยใช้ cookie เหยื่อ; XSS ทำให้สคริปต์ผู้โจมตีรันในหน้าเว็บ
5. CSP ช่วยอะไร — **เฉลย** จำกัดแหล่งสคริปต์ ลดผลเมื่อมี XSS
