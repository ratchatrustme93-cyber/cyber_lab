---
id: B8-02
title: Input validation และ output encoding
minutes: 30
sources:
  - "เขียนโดยผู้เขียนหลักสูตรจากแนวปฏิบัติสาธารณะ (OWASP Cheat Sheet: Input Validation, XSS Prevention) · ตัวอย่าง html.escape และ allowlist รันจริงด้วย Python 3 (content/logs/tools/xss.py, sqli.py) ผลลัพธ์ที่แสดงมาจากการรันจริง · ต่อยอด A6-01, B8-01"
glossary:
  - { en: "input validation", say: "อินพุต วาลิเดชัน", th: "ตรวจว่าข้อมูลเข้าตรงรูปแบบที่ยอมรับ", ex: "Validate input on the server." }
  - { en: "output encoding", say: "เอาต์พุต เอนโคดิง", th: "แปลงอักขระพิเศษให้ปลอดภัยตามบริบทตอนส่งออก", ex: "Encode output for HTML." }
  - { en: "allowlist", say: "อัลโลว์ลิสต์", th: "รายการที่ยอมรับเท่านั้น (ดีกว่า blocklist)", ex: "Use an allowlist for sort columns." }
  - { en: "canonicalization", say: "คาโนนิคัลไลเซชัน", th: "แปลงข้อมูลเป็นรูปแบบมาตรฐานก่อนตรวจ", ex: "Canonicalize before validating." }
  - { en: "context", say: "คอนเท็กซ์", th: "ที่ที่ข้อมูลถูกใช้ (HTML, attribute, URL, JS, SQL)", ex: "Encoding depends on context." }
  - { en: "sanitize", say: "แซนิไทซ์", th: "ล้าง/ตัดส่วนอันตรายออกจากข้อมูล", ex: "Sanitize HTML with a trusted library." }
  - { en: "type coercion", say: "ไทป์ โคเออร์ชัน", th: "การแปลงชนิดข้อมูลโดยอัตโนมัติ", ex: "Avoid unsafe type coercion." }
---

## สองงานที่ต่างกัน

| งาน | ทำเมื่อไร | เป้าหมาย |
|---|---|---|
| **Input validation** | ตอนรับข้อมูล | ปฏิเสธข้อมูลที่ผิดรูปแบบ/ธุรกิจ (อีเมลผิด, อายุติดลบ) |
| **Output encoding** | ตอนส่งข้อมูลไปใช้ในบริบทหนึ่ง | ทำให้ข้อมูลเป็น "ข้อมูล" ไม่ถูกตีความเป็น "คำสั่ง" |
**ข้อผิดพลาดใหญ่:** คิดว่า validation อย่างเดียวพอ ข้อมูลที่ผ่านการตรวจ (เช่น ชื่อ `O'Brien` หรือคอมเมนต์ที่มี `<`) ยังต้อง encode ตามบริบทตอนใช้ ส่วน encoding ทำไม่ได้แทน validation (ต้องปฏิเสธค่าที่ไม่สมเหตุสมผล) — ใช้ทั้งสอง

## Input validation ที่ถูกต้อง
1. **ตรวจฝั่งเซิร์ฟเวอร์เสมอ** (ฝั่งเบราว์เซอร์ผู้โจมตีข้ามได้ A6-01)
2. **Allowlist ไม่ใช่ blocklist:** กำหนดว่าอะไรยอมรับ (ตัวเลข 1-100, enum, regex ที่เข้มงวด) แทนไล่ห้ามคำอันตราย (ผู้โจมตีหาวิธีเลี่ยงได้เสมอ)
3. **ตรวจชนิด ความยาว ช่วง รูปแบบ** และ **ธุรกิจ** (ผู้ใช้ซื้อของราคาติดลบไม่ได้)
4. **Canonicalize ก่อนตรวจ:** ถอดการเข้ารหัส (URL, unicode) ครั้งเดียวแล้วตรวจ ไม่ถอดซ้ำหลังตรวจ
5. **ตรวจข้อมูลทุกทางเข้า:** body, query, header, cookie, ไฟล์อัปโหลด, ข้อมูลจาก API ภายนอก/ฐานข้อมูลที่ไม่น่าเชื่อถือ
6. **ใช้ schema** (JSON Schema, Zod/Joi, Pydantic) เพื่อให้กฎอยู่ที่เดียวและทดสอบได้ (A6-04)
7. **ปฏิเสธ ไม่ "แก้ให้"** ถ้าเป็นไปได้ (แก้ให้อาจซ่อนการโจมตีและเกิดช่องทางใหม่)
**ตัวอย่าง allowlist สำหรับคอลัมน์เรียงลำดับ** (ส่วนที่ parameter binding ทำไม่ได้ ผมรันจริง):
```python
COLS = {"name", "id"}
def sort(col):
    if col not in COLS: raise ValueError("bad col")
    return db.execute(f"select name from users order by {col}").fetchall()
sort("name")                    # [('admin',), ('anan',)]
sort("name; drop table users")  # ValueError: rejected
```

## Output encoding: ต้องตรงบริบท
ข้อมูลเดียวกันต้อง encode ต่างกันตามที่ที่นำไปใช้:
| บริบท | วิธี |
|---|---|
| **เนื้อหา HTML** | แปลง `& < > " '` เป็น entity |
| **attribute ใน HTML** | encode + ใส่เครื่องหมายคำพูดครอบ attribute เสมอ |
| **URL (query parameter)** | percent-encode (`encodeURIComponent`/`urllib.parse.quote`) |
| **JavaScript (ในสคริปต์)** | อย่าแทรกข้อมูลลงในสคริปต์; ส่งเป็น JSON ใน data attribute หรือ endpoint แยก |
| **CSS** | หลีกเลี่ยง, ใช้ allowlist ของค่า |
| **SQL** | ไม่ใช้ encoding ใช้ **parameterized query** (B8-04) |
| **คำสั่ง OS** | ไม่ต่อสตริง ใช้ API ที่รับ array ของอาร์กิวเมนต์ |
ผลการรันจริง (`xss.py`) กับ payload `<img src=x onerror=alert(1)>"'`:
```
&lt;img src=x onerror=alert(1)&gt;&quot;&#x27;
```
เบราว์เซอร์แสดงเป็นข้อความธรรมดา ไม่สร้างแท็ก ข้อควรระวัง: `html.escape` เหมาะกับ **เนื้อหา/attribute ที่มีเครื่องหมายคำพูด** แต่ **ไม่เพียงพอสำหรับ URL หรือ JavaScript** ต้อง encode แยกบริบท และ **ค่า `href` ที่ผู้ใช้ให้มา** ต้องตรวจโปรโตคอลด้วย allowlist (`http`/`https`) เพราะ `javascript:` ผ่าน HTML encoding ได้

## ใช้เฟรมเวิร์กให้ถูก
React/Vue/Angular encode ให้โดยค่าเริ่มต้นเมื่อใช้ `{value}`; จุดอันตรายคือที่ที่ **ข้ามกลไกนี้** เช่น `dangerouslySetInnerHTML`, `v-html`, `innerHTML`, `document.write` → ถ้าต้องแสดง HTML จากผู้ใช้จริง ใช้ไลบรารี sanitize ที่ผู้ดูแลจริงจัง (เช่น DOMPurify) พร้อมนโยบายที่เข้ม และยัง **ต้องมี CSP** (B8-05) เป็นชั้นสอง · เทมเพลตฝั่งเซิร์ฟเวอร์ (EJS, Jinja2, Blade) ก็มี auto-escape ตรวจว่าเปิดอยู่และไม่ใช้โหมด raw โดยไม่จำเป็น

## การอัปโหลดไฟล์ (ตัวอย่างวินัยของ validation)
ตรวจ **ชนิดจากเนื้อหา** (magic bytes) ไม่ใช่นามสกุลหรือ Content-Type ที่ผู้ใช้ส่ง, จำกัดขนาด, **เปลี่ยนชื่อไฟล์เป็นค่าสุ่ม**, เก็บ **นอก web root** หรือในที่เก็บอ็อบเจ็กต์ที่ไม่รันสคริปต์, ตั้ง `Content-Disposition`/`nosniff`, สแกนมัลแวร์ถ้าจำเป็น (B2-03 ฝั่งตรวจ: คำขอ `.php` ใต้ `/uploads/`)

## ทดสอบว่าทำงานจริง
ชุดทดสอบอัตโนมัติควรมีค่าชายขอบและค่า "ร้าย" ของแต่ละช่องกรอก: ว่าง ยาวมาก อักขระพิเศษ unicode ค่าเครื่องหมายคำพูด/มุมแหลม ค่าลบ/ศูนย์ ชนิดผิด (ส่งอาร์เรย์แทนสตริง) แล้วยืนยันว่าถูกปฏิเสธหรือถูก encode ถูกต้อง · ฝั่งตรวจจับ: log ที่มีรูปแบบการสแกน (B8-07 WAF-lite ในบทนี้)

## มุมมอง Security
- **Blue:** validate ตอนเข้า encode ตอนออก parameterize ตอนส่งไปฐานข้อมูล สามจุดนี้ปิดช่องโหว่ฉีดส่วนใหญ่ได้
- **Red (lab ตัวเอง):** ผู้โจมตีทดลองส่งอักขระพิเศษไปทุกช่อง ฝั่งป้องกันที่ validate/encode ครบทุกจุดทำให้ผลตอบสนองไม่เปลี่ยนซึ่งเป็นสัญญาณว่าปลอดภัย

## ลองทำ
1. รัน `python3 xss.py` และ `python3 sqli.py` (ใน `content/logs/tools`) แล้วเปลี่ยน payload ทดสอบเอง
2. เขียนฟังก์ชัน validate ชื่อผู้ใช้ (3-20 ตัว a-z0-9_) ด้วย regex เข้มงวดและเขียนชุดทดสอบ 10 ค่า
3. หาในโค้ดของโปรเจกต์ตัวเอง (ใน repo ของคุณ) ว่ามี `innerHTML`/`dangerouslySetInnerHTML`/`v-html` ที่ไหน (ใช้ grep) และตัดสินว่าจำเป็นไหม
4. เขียนขั้นตอนตรวจไฟล์อัปโหลด 7 ข้อสำหรับฟีเจอร์รูปโปรไฟล์

## ทดสอบตัวเอง
1. validation ต่างจาก encoding อย่างไร — **เฉลย** validation ปฏิเสธข้อมูลผิดรูปแบบตอนเข้า encoding ทำให้ข้อมูลเป็นแค่ข้อมูลตามบริบทตอนออก
2. ทำไม allowlist ดีกว่า blocklist — **เฉลย** blocklist ไล่ห้ามไม่ครบและเลี่ยงได้ allowlist กำหนดสิ่งที่ยอมรับ
3. ทำไม html.escape ไม่พอสำหรับ URL — **เฉลย** URL ต้อง percent-encode และตรวจโปรโตคอลแยกต่างหาก
4. จุดที่เฟรมเวิร์กไม่ encode ให้คืออะไร — **เฉลย** dangerouslySetInnerHTML, v-html, innerHTML, โหมด raw ของเทมเพลต
5. ตรวจไฟล์อัปโหลดด้วยอะไร — **เฉลย** เนื้อหา (magic bytes) ไม่ใช่นามสกุล พร้อมจำกัดขนาด สุ่มชื่อ เก็บนอก web root
