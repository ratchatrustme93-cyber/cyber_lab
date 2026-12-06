---
id: A3-06
title: HTTP/HTTPS — request, response, header, cookie
minutes: 25
lab: A3-L01
sources:
  - "How Linux Works (3rd ed.) หัวข้อ 9.3 Application layer (HTTP, TLS → HTTPS), 10.3 Network Servers; ตัวอย่างคำขอ HTTP ใน tcpdump"
  - "ความรู้ HTTP: เมธอด รหัสสถานะ security header cookie flags เป็นการต่อยอดของผู้เขียนหลักสูตร (อ้างอิง RFC 9110, MDN) ควรตรวจกับเอกสารทางการ"
glossary:
  - { en: "request", say: "รีเควสต์", th: "คำขอจากไคลเอนต์", ex: "The browser sends a request." }
  - { en: "response", say: "เรสปอนส์", th: "คำตอบจากเซิร์ฟเวอร์", ex: "The response status is 200." }
  - { en: "status code", say: "สเตตัส โค้ด", th: "ตัวเลขบอกผล เช่น 200, 404", ex: "A 404 status code means not found." }
  - { en: "cookie", say: "คุกกี้", th: "ข้อมูลเล็กๆ ที่เบราว์เซอร์เก็บและส่งกลับ", ex: "A session cookie keeps you logged in." }
  - { en: "session", say: "เซสชัน", th: "ช่วงการใช้งานของผู้ใช้หนึ่งคน", ex: "The session expires." }
  - { en: "certificate", say: "เซอร์ทิฟิเคต", th: "ใบรับรองดิจิทัลยืนยันตัวเว็บ", ex: "The certificate is valid." }
  - { en: "TLS", say: "ทีแอลเอส", th: "การเข้ารหัสการสื่อสาร (หลังบ้านของ HTTPS)", ex: "TLS protects data in transit." }
---

## HTTP คือภาษาของเว็บ

HTTP เป็นโปรโตคอลชั้น Application แบบ **ข้อความ ถามแล้วตอบ (request → response)** วิ่งบน TCP (พอร์ต 80) **HTTPS** = HTTP ห่อด้วย **TLS** (พอร์ต 443) หนังสือระบุว่า TLS มักใช้ร่วมกับ HTTP เป็น HTTPS ข้อมูลก่อนเข้ารหัสอ่านได้ในแพ็กเก็ต แต่หลังเข้ารหัสอ่านไม่ออก

## รูปแบบ Request / Response

**Request:**
```
GET /products?id=5 HTTP/1.1          ← บรรทัดคำขอ: เมธอด เส้นทาง เวอร์ชัน
Host: shop.example.test              ← header (จำเป็นใน 1.1)
User-Agent: curl/8.5.0
Cookie: session=abc123
                                     ← บรรทัดว่าง
(body ถ้ามี เช่นข้อมูลฟอร์มใน POST)
```
**Response:**
```
HTTP/1.1 200 OK                      ← สถานะ
Server: nginx
Content-Type: text/html
Set-Cookie: session=abc123; HttpOnly; Secure
                                     ← บรรทัดว่าง
<html>... (body)
```

### เมธอด
| เมธอด | ใช้ทำอะไร | หมายเหตุ |
|---|---|---|
| GET | ขอข้อมูล | พารามิเตอร์อยู่ใน URL (ไม่ควรใส่รหัสผ่าน: ติด log) |
| POST | ส่งข้อมูล (ฟอร์ม, login) | อยู่ใน body |
| PUT / PATCH / DELETE | สร้าง-แก้-ลบ (API) | |
| HEAD | ขอเฉพาะ header | `curl -I` |
| OPTIONS | ถามว่าเมธอดอะไรใช้ได้ | |

### รหัสสถานะ
| กลุ่ม | ความหมาย | ที่พบบ่อย |
|---|---|---|
| 1xx | ข้อมูล | |
| **2xx** | สำเร็จ | 200 OK, 201 Created, 204 No Content |
| **3xx** | เปลี่ยนเส้นทาง | 301/302 (Location header) |
| **4xx** | ฝั่งไคลเอนต์ผิด | 400, **401** ต้อง login, **403** ห้าม, **404** ไม่พบ, 429 เรียกถี่ |
| **5xx** | ฝั่งเซิร์ฟเวอร์พัง | 500, 502, 503 |

### Header ที่น่าสนใจ
| Header | ทิศทาง | ความหมาย / เกี่ยวข้อง Security |
|---|---|---|
| Host | ขอ | เว็บไหน (หลายเว็บใน IP เดียว) |
| User-Agent | ขอ | ซอฟต์แวร์ของไคลเอนต์ (ปลอมได้ ใช้จำแนกบอต) |
| Cookie / Set-Cookie | ขอ/ตอบ | session |
| Authorization | ขอ | token/รหัสผ่าน (Basic เป็น base64 ไม่ใช่การเข้ารหัส!) |
| Referer | ขอ | มาจากหน้าไหน (สะกดผิดเป็นประวัติศาสตร์) |
| Server / X-Powered-By | ตอบ | **เปิดเผยเวอร์ชัน** → ควรซ่อน |
| Location | ตอบ | เป้าหมาย redirect |
| Content-Type | ทั้งคู่ | ชนิดข้อมูล (ผิดชนิด = ช่องโหว่ได้) |

## Cookie และ Session

HTTP ไม่มีความจำ (stateless) เซิร์ฟเวอร์จึงออก **session ID** ใน cookie ให้ ทุกคำขอถัดมาแนบ cookie → "จำ" ว่าคือผู้ใช้คนไหน **ใครได้ cookie นี้ = เป็นคนนั้น** (session hijacking)

**Flag ของ cookie ที่ต้องมี:**
| Flag | ป้องกันอะไร |
|---|---|
| **HttpOnly** | JavaScript อ่านไม่ได้ (กัน XSS ขโมย cookie) |
| **Secure** | ส่งเฉพาะ HTTPS (กันดัก) |
| **SameSite=Lax/Strict** | ไม่ส่งข้ามเว็บ (กัน CSRF) |
| Expires/Max-Age | อายุ |

(แอปของคุณเองใช้ cookie `cla_session` แบบ HttpOnly + SameSite=Strict)

## HTTPS และ TLS

TLS ให้ 3 อย่าง: **เข้ารหัส** (ดักอ่านไม่ได้) **ความถูกต้องครบถ้วน (integrity)** (แก้ระหว่างทางไม่ได้โดยไม่ถูกจับ) **ยืนยันตัวเซิร์ฟเวอร์** (ใบรับรองลงนามโดย CA ที่เบราว์เซอร์เชื่อ) ลำดับย่อ: TCP handshake → TLS handshake (ตกลงเวอร์ชัน/ชุดเข้ารหัส, เซิร์ฟเวอร์ส่งใบรับรอง, แลกกุญแจเซสชัน) → ส่ง HTTP ที่เข้ารหัส (รายละเอียดในโมดูล A7)

ควรตรวจ: ใบรับรองหมดอายุ/ชื่อไม่ตรง, ใช้ TLS 1.2+ เท่านั้น, HSTS (บังคับ HTTPS)

## curl: เครื่องมือประจำของนักวิเคราะห์

| คำสั่ง | ทำอะไร |
|---|---|
| `curl URL` | ดึงเนื้อหา |
| `curl -I URL` | เฉพาะ header (HEAD) |
| `curl -i URL` | header + เนื้อหา |
| `curl -v URL` | ดูกระบวนการละเอียด (handshake, header ขอ-ตอบ) |
| `curl -s` | เงียบ (ไม่แสดงความคืบหน้า) |
| `curl -X POST -d 'a=1' URL` | ส่ง POST |
| `curl -H 'Cookie: x=y' URL` | แนบ header |
| `curl -k URL` | ข้ามการตรวจใบรับรอง (**ใช้เฉพาะ lab ตัวเอง**) |
| `curl -L URL` | ตาม redirect |

(เทอร์มินัลจำลองรองรับ `curl [-I|-i] URL` กับเซิร์ฟเวอร์ในแล็บ)

ข้อควรระวัง: รหัสข้อผิดพลาดของ curl: `(6)` แปลงชื่อไม่ได้ · `(7)` เชื่อมต่อไม่ได้/ถูกปฏิเสธ · `(28)` หมดเวลา (มักถูก firewall ทิ้งแพ็กเก็ตเงียบๆ) · `(60)` ใบรับรองไม่น่าเชื่อถือ

## มุมมอง Security

### Blue Team: อ่าน access log
บรรทัด log เว็บ (nginx/apache รูปแบบ combined):
```
203.0.113.77 - - [05/Dec/2026:03:11:48 +0700] "POST /uploads/img.php HTTP/1.1" 200 482 "-" "Mozilla/5.0"
└ IP ─────────────────────────── เวลา ─────────  └ เมธอด/เส้นทาง ──┘ สถานะ ขนาด Referer User-Agent
```
จุดสงสัย: **POST ไปไฟล์ .php ในโฟลเดอร์ uploads** (web shell), สถานะ 200 หลัง 404 หลายครั้ง (สแกนเจอ), `../` ใน URL (path traversal), `' OR 1=1` / `UNION SELECT` (SQLi), `<script>` (XSS), User-Agent แปลก (sqlmap, nikto), ขนาดตอบใหญ่ผิดปกติ (ข้อมูลรั่ว), 5xx พุ่ง
```bash
awk '{print $9}' access.log | sort | uniq -c | sort -rn      # การกระจายสถานะ
grep ' 404 ' access.log | cut -d' ' -f1 | sort | uniq -c | sort -rn | head   # IP ที่สแกน
```
(ใช้ cut/sort/uniq ตามบท A1; awk ไม่มีในเทอร์มินัลจำลอง แต่มีในเครื่องจริง)

### Security headers ที่ควรตั้ง
`Strict-Transport-Security`, `Content-Security-Policy`, `X-Frame-Options: DENY` (กัน clickjacking), `X-Content-Type-Options: nosniff`, `Referrer-Policy` — ตรวจด้วย `curl -I` (ตัวอย่างใน lab: เว็บจริงมี X-Frame-Options)

### Red Team (lab ตัวเอง)
HTTP เป็นพื้นผิวโจมตีหลักของงานเว็บ (โมดูล C2): ทุกฟิลด์ที่ผู้ใช้ควบคุมได้ — URL, query, header, cookie, body — คือจุดฉีดข้อมูล ฝั่งป้องกันต้อง validate, encode, ใช้ prepared statements (โมดูล B8)

## ลองทำ (Lab A3-L01)
1. `curl -I http://updates.shop.example.test/` ก่อนแก้ hosts: ดู `Server:` (SimpleHTTP คืออะไรผิดปกติ?) แล้วหลังแก้ hosts เทียบ
2. `curl http://updates.shop.example.test/` เนื้อหาก่อน-หลัง
3. `curl -I http://203.0.113.5/` อ่านทุกบรรทัด header

## ทดสอบตัวเอง
1. 401 กับ 403 ต่างกันอย่างไร — **เฉลย** 401 ยังไม่ยืนยันตัวตน (ต้อง login); 403 ยืนยันแล้วแต่ไม่มีสิทธิ์
2. cookie flag HttpOnly กันอะไร — **เฉลย** สคริปต์ฝั่งเบราว์เซอร์ (XSS) อ่าน cookie ไม่ได้
3. ทำไมไม่ควรใส่รหัสผ่านใน query string ของ GET — **เฉลย** ติด log เซิร์ฟเวอร์/ประวัติเบราว์เซอร์/Referer
4. `curl: (28)` มักหมายถึง — **เฉลย** หมดเวลา (แพ็กเก็ตถูกทิ้ง เช่น firewall DROP)
5. POST ไป `/uploads/x.php` แล้วได้ 200 น่ากลัวเพราะ — **เฉลย** อาจเป็น web shell ที่ทำงานอยู่
