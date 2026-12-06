---
id: A6-04
title: REST API และ JSON
minutes: 35
sources:
  - "ไม่มีในหนังสือ PDF ที่มีโดยตรง — เขียนจากความรู้ทั่วไป (ตรวจกับ OWASP API Security Top 10, RFC 8259 JSON, RFC 9110 HTTP) · ต่อยอด A4-06 (requests/API)"
glossary:
  - { en: "REST", say: "เรสต์", th: "แนวทางออกแบบ API ผ่าน HTTP ที่มอง URL เป็นทรัพยากร", ex: "A REST API returns JSON." }
  - { en: "endpoint", say: "เอ็นด์พอยต์", th: "URL ปลายทางของ API", ex: "Protect every endpoint." }
  - { en: "JSON", say: "เจสัน", th: "รูปแบบข้อมูลข้อความ { key: value }", ex: "The response is JSON." }
  - { en: "rate limiting", say: "เรต ลิมิตติง", th: "จำกัดจำนวนคำขอต่อเวลา", ex: "Add rate limiting to login." }
  - { en: "mass assignment", say: "แมส แอสไซน์เมนต์", th: "รับ field จากผู้ใช้เข้าวัตถุโดยไม่กรอง (เช่น role)", ex: "Mass assignment lets users set role." }
  - { en: "BOLA", say: "โบลา", th: "Broken Object Level Authorization (คล้าย IDOR)", ex: "BOLA is the top API risk." }
  - { en: "schema validation", say: "สคีมา วาลิเดชัน", th: "ตรวจรูปร่างและชนิดข้อมูลเข้า", ex: "Validate the body against a schema." }
---

> เขียนจากความรู้ทั่วไป ตรวจกับ OWASP API Security · ทดลองกับ API ของแอปนี้ (http://127.0.0.1:3022) หรือ API ที่คุณเขียนเอง

## API คืออะไร
ส่วนที่โปรแกรมคุยกับโปรแกรมผ่าน HTTP: เว็บ SPA (React) คุยกับ backend ผ่าน API เดียวกับที่แอปมือถือหรือผู้โจมตีใช้ได้ **หน้าจอไม่ใช่ขอบเขตความปลอดภัย — API คือขอบเขต** ถ้าซ่อนปุ่มแต่ API ยังอนุญาต ใครก็เรียกตรงได้

## REST: ทรัพยากร + กริยา HTTP
| กริยา | ความหมาย | ตัวอย่าง |
|---|---|---|
| GET | อ่าน (ไม่ควรเปลี่ยนข้อมูล) | `GET /api/invoices/12` |
| POST | สร้าง | `POST /api/invoices` |
| PUT/PATCH | แก้ทั้งชุด/บางส่วน | `PATCH /api/invoices/12` |
| DELETE | ลบ | `DELETE /api/invoices/12` |
**Status code:** 200 OK · 201 Created · 204 No Content · 400 คำขอไม่ถูกต้อง · **401 ยังไม่ยืนยันตัวตน** · **403 ไม่มีสิทธิ์** · 404 ไม่พบ · 409 ขัดแย้ง · 422 ข้อมูลไม่ผ่านการตรวจ · **429 เรียกถี่เกินไป** · 500 ผิดพลาดฝั่งเซิร์ฟเวอร์

## JSON
```json
{ "id": 12, "customer": "สมชาย", "items": [{"sku": "A1", "qty": 2}], "paid": false, "note": null }
```
ชนิด: string, number, boolean, null, array, object · ใช้ `JSON.parse`/`json.loads` ไม่ใช้ `eval` · ระวังตัวเลขใหญ่/ทศนิยม (เงินควรเป็นจำนวนเต็มสตางค์) · เซิร์ฟเวอร์ตั้ง `Content-Type: application/json`
ทดลอง: `curl -s http://127.0.0.1:3022/api/modules` · `jq` ช่วยกรอง: `curl -s ... | jq '.[0].title'`

## ทดลองเรียก API ด้วยเครื่องมือ
```bash
curl -i -X POST http://127.0.0.1:3022/api/auth/login \
  -H 'Content-Type: application/json' -H 'X-Requested-With: cla' \
  -d '{"username":"tester","password":"..."}'          # ดู header Set-Cookie
```
(แอปนี้ต้องมี header `X-Requested-With: cla` กัน CSRF) · Python: `requests.post(url, json={...})` (A4-06) · เครื่องมือ: Postman, Insomnia, Burp Suite (ฝั่งทดสอบของคุณเอง)

## OWASP API Security Top 10 (ย่อ — ภาษาของเรา)
| อันดับต้น | ปัญหา | ตัวอย่าง | ป้องกัน |
|---|---|---|---|
| **BOLA** | เข้าวัตถุของคนอื่นด้วยการเปลี่ยน ID | `/api/orders/1002` → `1003` | ตรวจความเป็นเจ้าของทุกคำขอ |
| **Broken authentication** | โทเคนอ่อน/ไม่หมดอายุ/เดาได้ | login ไม่จำกัดครั้ง | MFA, rate limit, โทเคนสุ่ม |
| **Broken property-level authz / Mass assignment** | ผู้ใช้ส่ง `"role":"admin"` แล้วระบบรับ | `PATCH /me {"role":"admin"}` | allowlist field ที่แก้ได้, DTO |
| **Unrestricted resource consumption** | ไม่จำกัดคำขอ/ขนาด/หน้า | ดึง 1 ล้านแถว, อัปโหลดใหญ่มาก | rate limit, page size สูงสุด, ขนาด body |
| **Broken function-level authz** | ผู้ใช้ทั่วไปเรียก endpoint แอดมิน | `DELETE /api/users/5` | ตรวจบทบาทที่ทุก endpoint |
| **Sensitive business flows** | ใช้ flow ซื้อ/สมัครแบบอัตโนมัติ | กวาดซื้อของ | ตรวจพฤติกรรม, CAPTCHA/โควตา |
| **SSRF** | API ไปดึง URL ที่ผู้ใช้ส่ง → ถึงเครือข่ายภายใน | `?url=http://169.254.169.254/` | allowlist ปลายทาง, บล็อก IP ภายใน |
| **Security misconfiguration** | CORS กว้าง, debug เปิด, header ขาด | `Access-Control-Allow-Origin: *` | baseline config |
| **Improper inventory** | API เก่า/ซ่อนยังเปิดอยู่ | `/api/v1/` ที่ไม่มีใครดูแล | ทำบัญชีรายการ API, ปิดของเก่า |
| **Unsafe consumption of APIs** | เชื่อข้อมูลจาก API ภายนอกโดยไม่ตรวจ | ใช้ผลตอบกลับใน SQL ตรงๆ | ตรวจข้อมูลทุกแหล่ง |

### Mass assignment — ตัวอย่างโค้ด
```js
// ผิด: รับทั้งก้อน
await prisma.user.update({ where: { id }, data: req.body });
// ถูก: เลือกเฉพาะ field ที่อนุญาต
const { displayName, email } = req.body;
await prisma.user.update({ where: { id }, data: { displayName, email } });
```

## หลักออกแบบ API ที่ปลอดภัย
1. **ยืนยันตัวตนและตรวจสิทธิ์ทุก endpoint** (ค่าเริ่มต้นคือปฏิเสธ)
2. **ตรวจ input ด้วย schema** (ชนิด, ความยาว, ช่วง, รูปแบบ; ปฏิเสธ field ที่ไม่รู้จัก) เช่น zod/Joi/JSON Schema
3. **ตอบเท่าที่จำเป็น** — อย่าส่งทั้งแถวจาก DB (เช่น password_hash) ใช้ DTO/select เฉพาะคอลัมน์
4. **rate limit** ที่ endpoint สำคัญ (login, reset, ค้นหา) + จำกัดขนาด body/จำนวนต่อหน้า
5. **ข้อความ error ทั่วไป** ไม่เปิดเผย stack trace/ชื่อตาราง
6. **HTTPS เสมอ**, CORS แคบ (ระบุ origin ที่เชื่อถือ), header ความปลอดภัย
7. **บันทึก log** (ใคร เรียกอะไร ผลอะไร) โดยไม่ใส่รหัสผ่าน/โทเคนลง log
8. **เวอร์ชัน API** และปิดของเก่า · **คีย์ API** ไม่ฝังในโค้ด/ไม่ส่งใน URL

## เอกสาร API (OpenAPI/Swagger)
OpenAPI คือไฟล์ YAML/JSON บอก endpoint ทั้งหมด ใช้สร้างเอกสารและทดสอบอัตโนมัติ มีประโยชน์ต่อ Blue (บัญชีรายการ endpoint) และ Red (แผนที่การโจมตี) — **อย่าเปิดเอกสาร API ภายในสู่สาธารณะ** โดยไม่ตั้งใจ

## ตรวจ API ผิดปกติจาก log (Blue)
คำขอ `4xx` จำนวนมากจาก IP/โทเคนเดียว (สแกน/เดา ID ต่อเนื่อง `…/1001, 1002, 1003…`) · endpoint แอดมินถูกเรียกโดยบัญชีทั่วไป (403 ซ้ำ) · อัตราคำขอสูงผิดปกติ · User-Agent แปลก (`python-requests`, `curl`) กับ endpoint ที่ปกติเรียกจากเบราว์เซอร์ · การดึงข้อมูลปริมาณมาก (ขนาดตอบสะสมสูง เหมือน A4-L01)

## มุมมอง Security
- **Blue:** แผนที่ API ครบ + auth ทุกจุด + schema + rate limit + log ที่ใช้งานได้
- **Red (lab ตัวเอง):** ใช้เครื่องมือสำรวจ API ของแอปที่ตั้งเอง ทดสอบ BOLA/mass assignment เพื่อเห็นช่องโหว่ แล้วเขียนแก้

## ลองทำ
1. เรียก `GET /api/modules` ด้วย curl โดยไม่ล็อกอิน แล้วอธิบายรหัสสถานะที่ได้ (401 หรือไม่) และเหตุผล
2. เปิดโค้ด route หนึ่งของแอปนี้ใน `backend/src/index.js` ตรวจว่ามี: auth, การเลือกฟิลด์, ตรวจความเป็นเจ้าของหรือไม่
3. เขียน API เล็กๆ (Express) ที่ `PATCH /me` รับเฉพาะ `displayName` และปฏิเสธ field อื่นด้วย 400

## ทดสอบตัวเอง
1. 401 กับ 403 ต่างกัน — **เฉลย** 401 ยังไม่ยืนยันตัวตน; 403 ยืนยันแล้วแต่ไม่มีสิทธิ์
2. BOLA คืออะไร — **เฉลย** เปลี่ยน ID เพื่อเข้าข้อมูลของคนอื่น เพราะไม่ตรวจความเป็นเจ้าของ
3. Mass assignment ป้องกันอย่างไร — **เฉลย** รับเฉพาะ field ที่ allowlist
4. ทำไมไม่ควรส่งทั้งแถวจาก DB กลับ — **เฉลย** อาจรั่วข้อมูลลับ เช่น password_hash
5. SSRF คืออะไร — **เฉลย** ทำให้เซิร์ฟเวอร์ไปเรียก URL ที่ผู้โจมตีกำหนด เพื่อเข้าถึงเครือข่ายภายใน
