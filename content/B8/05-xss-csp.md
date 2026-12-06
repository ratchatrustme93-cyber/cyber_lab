---
id: B8-05
title: XSS และ CSP
minutes: 30
sources:
  - "เขียนโดยผู้เขียนหลักสูตรจากแนวปฏิบัติสาธารณะ (OWASP XSS Prevention Cheat Sheet, เอกสาร CSP ของ MDN/W3C) · header CSP ที่แสดงถูกส่งจริงจากเซิร์ฟเวอร์ Node ทดสอบบน 127.0.0.1 และอ่านด้วย curl บนเครื่องนี้ ส่วนพฤติกรรมการบล็อกในเบราว์เซอร์อธิบายจากข้อกำหนด ผมไม่ได้เปิดเบราว์เซอร์ทดสอบ CSP ในบทนี้ · ต่อยอด B8-02"
glossary:
  - { en: "XSS", say: "เอ็กซ์เอสเอส", th: "Cross-Site Scripting แทรกสคริปต์ที่ทำงานในเบราว์เซอร์ของผู้ใช้อื่น", ex: "XSS can steal session data." }
  - { en: "stored XSS", say: "สตอร์ด เอ็กซ์เอสเอส", th: "สคริปต์ถูกเก็บในระบบแล้วแสดงให้ทุกคน", ex: "A comment field caused stored XSS." }
  - { en: "reflected XSS", say: "รีเฟลกเทด เอ็กซ์เอสเอส", th: "สคริปต์สะท้อนจากคำขอกลับมาในหน้าตอบ", ex: "A search page had reflected XSS." }
  - { en: "DOM-based XSS", say: "ดอม-เบส เอ็กซ์เอสเอส", th: "เกิดจาก JavaScript ฝั่งไคลเอนต์เขียนข้อมูลลง DOM ไม่ปลอดภัย", ex: "Avoid innerHTML to prevent DOM XSS." }
  - { en: "CSP", say: "ซีเอสพี", th: "Content-Security-Policy header จำกัดแหล่งที่สคริปต์/ทรัพยากรโหลดได้", ex: "Deploy a strict CSP." }
  - { en: "nonce", say: "นอนซ์", th: "ค่าสุ่มต่อคำขอที่อนุญาตเฉพาะสคริปต์ที่มีค่านี้", ex: "Add a nonce to inline scripts." }
  - { en: "report-only", say: "รีพอร์ต-โอนลี", th: "โหมด CSP ที่รายงานการละเมิดแต่ไม่บล็อก", ex: "Start CSP in report-only mode." }
---

## XSS คืออะไร และทำไมอันตราย

XSS คือการที่ข้อมูลที่ผู้ใช้ควบคุมถูกแสดงในหน้าเว็บ **โดยไม่ถูก encode** จนเบราว์เซอร์รันเป็นสคริปต์ในนามของเว็บเรา ผลคือสคริปต์นั้นทำได้เท่าที่ผู้ใช้ทำได้: อ่านข้อมูลบนหน้า, ส่งคำขอในนามผู้ใช้, เปลี่ยนหน้าเป็นฟอร์มหลอก, (ถ้า cookie ไม่ HttpOnly) ขโมย session 3 ชนิดตามที่ข้อมูลไป:
| ชนิด | ข้อมูลมาจาก | ตัวอย่างสถานการณ์ |
|---|---|---|
| **Stored** | ถูกบันทึกในฐานข้อมูลแล้วแสดงให้ทุกคน | ช่องคอมเมนต์/ชื่อโปรไฟล์ (อันตรายสุด เพราะกระทบทุกคนที่เปิดหน้า) |
| **Reflected** | อยู่ใน URL/ฟอร์ม แล้วสะท้อนกลับในหน้า | หน้าค้นหา "ผลการค้นหาของ ..." |
| **DOM-based** | JS ฝั่งไคลเอนต์อ่านจาก URL/ข้อมูลแล้วเขียนลง DOM | `element.innerHTML = location.hash` |

## ป้องกันที่ต้นเหตุ (ชั้นที่ 1: encoding)
ตาม B8-02: encode ตามบริบททุกจุดที่แสดงข้อมูลผู้ใช้, ใช้ auto-escape ของเฟรมเวิร์ก, **หลีกเลี่ยง sink อันตราย** (`innerHTML`, `outerHTML`, `document.write`, `eval`, `setTimeout(string)`, `dangerouslySetInnerHTML`, `v-html`) ใช้ `textContent` แทน, ถ้าต้องแสดง HTML ที่ผู้ใช้เขียน ใช้ไลบรารี sanitize (DOMPurify) ด้วยรายการแท็กที่อนุญาตแคบ · ตรวจ URL ที่ผู้ใช้ให้มาด้วย allowlist โปรโตคอล (`https:`/`http:`) ก่อนใส่ใน `href`/`src`
ผลการ encode ที่รันจริงใน B8-02: `<img src=x onerror=alert(1)>` กลายเป็นข้อความธรรมดา `&lt;img ...&gt;`

## ชั้นที่ 2: Content-Security-Policy (CSP)
CSP คือ header ที่บอกเบราว์เซอร์ว่า **แหล่งใดโหลดสคริปต์/รูป/สไตล์ได้** ดังนั้นแม้ XSS หลุดเข้ามา สคริปต์ที่แทรกก็ถูกบล็อก (ชั้นสำรอง ไม่ใช่ตัวแทนของ encoding)
นโยบายที่ผมส่งจริงจากเซิร์ฟเวอร์ทดสอบและอ่านด้วย curl:
```
Content-Security-Policy: default-src 'self'; script-src 'self'; object-src 'none'; frame-ancestors 'none'
X-Content-Type-Options: nosniff
Referrer-Policy: no-referrer
```
| directive | ความหมาย |
|---|---|
| `default-src 'self'` | ค่าเริ่มต้น: โหลดได้จากโดเมนเราเท่านั้น |
| `script-src 'self'` | สคริปต์จากโดเมนเราเท่านั้น และ **บล็อกสคริปต์ inline** (`<script>...</script>`, `onclick=`) |
| `object-src 'none'` | ไม่ใช้ plugin/object |
| `frame-ancestors 'none'` | ห้ามถูกฝังใน iframe ของคนอื่น (กัน clickjacking, B8-06) |
| `base-uri 'self'`, `form-action 'self'` | จำกัด `<base>` และปลายทางฟอร์ม |
| `report-uri` / `report-to` | ส่งรายงานการละเมิด |
**ข้อผิดพลาดที่ทำให้ CSP ไร้ผล:** `script-src 'unsafe-inline'` (ยอมสคริปต์ inline = ยอมสคริปต์ที่แทรก), `'unsafe-eval'`, wildcard กว้าง (`*`, `https:`), โดเมน CDN ที่โฮสต์สคริปต์ของใครก็ได้ (JSONP/ไลบรารีที่ใช้ทำ bypass)
**ทางที่ดีกว่า unsafe-inline:** ใช้ **nonce** หรือ **hash**: เซิร์ฟเวอร์สร้างค่าสุ่มต่อคำขอ ใส่ทั้งใน header (`script-src 'nonce-R4nd0m'`) และแท็ก `<script nonce="R4nd0m">` เฉพาะสคริปต์ของเราจึงรันได้ (ค่า nonce ต้องสุ่มใหม่ทุกคำขอ) แนวทาง strict CSP ที่แนะนำ: `script-src 'nonce-...' 'strict-dynamic'; object-src 'none'; base-uri 'none'` (ตรวจรายละเอียดกับเอกสารเบราว์เซอร์)

## ปล่อย CSP แบบไม่ทำเว็บพัง
1. เริ่มด้วย **`Content-Security-Policy-Report-Only`** (รายงานแต่ไม่บล็อก) 1-2 สัปดาห์ รวบรวมรายงาน
2. ย้าย inline script/style ไปไฟล์ภายนอกหรือใช้ nonce
3. แก้นโยบายตามสิ่งที่ใช้จริง (เช่น แหล่งฟอนต์ แผนที่ วิเคราะห์)
4. สลับเป็นโหมดบังคับ แล้วเฝ้ารายงาน
5. รายงาน CSP เข้า SIEM: การละเมิดซ้ำจากหน้าเดียวอาจเป็นสัญญาณ XSS ที่มีคนพยายาม (B6)
เฟรมเวิร์กที่สร้างด้วย Vite/React มักมีสคริปต์ไฟล์เดียว (build แล้ว) ทำให้ CSP เข้มทำได้ง่ายกว่า (ยกเว้น dev server ที่ต้องผ่อนผัน)

## ปกป้อง session ไม่ให้ถูกขโมยแม้มี XSS
- cookie `HttpOnly` (สคริปต์อ่านไม่ได้ แต่ยังส่งคำขอในนามผู้ใช้ได้ ดังนั้นไม่แทน encoding)
- ใช้ `SameSite` และตรวจ CSRF token (B8-06)
- หลีกเลี่ยงเก็บโทเค็นใน `localStorage`
- การดำเนินการสำคัญ (เปลี่ยนรหัส โอนเงิน) ขอยืนยันซ้ำ

## ตรวจจับ XSS
ฝั่ง log: parameter ที่มี `<script`, `onerror=`, `javascript:` (WAF-lite B8-07) — แต่ข้อมูลสังเคราะห์ของเรา **ไม่มี** รูปแบบ XSS เลย (ผมค้นด้วย grep แล้ว ได้ 0 รายการ) การตรวจ XSS ที่แท้จริงมักมาจาก: รายงาน CSP, การทดสอบเชิงรุก (DAST/ทดสอบเจาะใน lab ที่ได้รับอนุญาต), และรีวิวโค้ดหา sink

## มุมมอง Security
- **Blue:** encode ที่ต้นเหตุ + CSP เป็นชั้นสำรอง + cookie flags คือชุดที่ใช้งานจริง
- **Red (lab ตัวเอง):** ใน lab ที่คุณเป็นเจ้าของ ทดสอบว่านโยบาย CSP ของคุณบล็อกสคริปต์ที่แทรกได้จริงด้วยเบราว์เซอร์ และดูรายงานการละเมิดในฝั่งรับ (D2)

## ลองทำ
1. ใช้ `srv.mjs` แนวเดียวกับในบท (Node, 127.0.0.1) เพิ่ม `Content-Security-Policy` ที่เข้มขึ้น ตรวจด้วย `curl -si`
2. ตรวจเว็บของคุณเอง (ที่ดูแล) ด้วยเครื่องมือประเมิน header ในเบราว์เซอร์ (DevTools → Network → Response Headers) บันทึกว่ามี/ขาด header ใด
3. หา sink อันตรายใน repo ของคุณด้วย grep (`innerHTML|dangerouslySetInnerHTML|v-html|eval\(`) และจัดกลุ่มว่าจำเป็นหรือไม่
4. เขียนแผน 5 ขั้นเปลี่ยนจาก CSP ที่มี `unsafe-inline` เป็น nonce

## ทดสอบตัวเอง
1. XSS 3 ชนิดคืออะไร — **เฉลย** Stored, Reflected, DOM-based
2. CSP ช่วยอะไรเมื่อ XSS หลุดเข้ามา — **เฉลย** บล็อกสคริปต์ที่ไม่ได้มาจากแหล่ง/nonce ที่อนุญาต ลดความเสียหาย
3. ทำไม `unsafe-inline` ทำลายประโยชน์ของ CSP — **เฉลย** ยอมสคริปต์ inline ซึ่งเป็นรูปแบบที่ XSS ใช้
4. report-only ใช้ทำอะไร — **เฉลย** ทดสอบนโยบายและเก็บรายงานโดยไม่บล็อกเว็บจริง
5. HttpOnly กัน XSS ได้ครบไหม — **เฉลย** ไม่ กันแค่การอ่าน cookie สคริปต์ยังส่งคำขอในนามผู้ใช้ได้
