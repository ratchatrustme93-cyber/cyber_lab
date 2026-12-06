---
id: A6-03
title: SQL พื้นฐานและโครงสร้างฐานข้อมูล
minutes: 40
sources:
  - "ไม่มีในหนังสือ PDF ที่มีโดยตรง — เขียนจากความรู้ทั่วไป (ตรวจกับ PostgreSQL Documentation, OWASP SQL Injection Prevention Cheat Sheet) · ใช้ PostgreSQL ที่ติดตั้งในเครื่องคุณ"
glossary:
  - { en: "table / row / column", say: "เทเบิล / โรว์ / คอลัมน์", th: "ตาราง / แถว / คอลัมน์", ex: "Each row is a user." }
  - { en: "primary key", say: "ไพรมารี คีย์", th: "คอลัมน์ที่ระบุแถวได้ไม่ซ้ำ", ex: "id is the primary key." }
  - { en: "foreign key", say: "ฟอเรน คีย์", th: "คอลัมน์ที่อ้างถึงตารางอื่น", ex: "orders.user_id is a foreign key." }
  - { en: "query", say: "เควียรี", th: "คำสั่งสอบถามข้อมูล", ex: "Run a query." }
  - { en: "SQL injection", say: "เอสคิวแอล อินเจคชัน", th: "ช่องโหว่ที่ข้อมูลผู้ใช้ถูกตีความเป็นคำสั่ง SQL", ex: "Prepared statements prevent SQL injection." }
  - { en: "prepared statement", say: "เพรแพร์ สเตตเมนต์", th: "คำสั่ง SQL ที่แยกโครงสร้างออกจากค่า (parameterized)", ex: "Use a prepared statement." }
  - { en: "least privilege (DB)", say: "ลีสต์ พริวิเลจ", th: "ให้บัญชีฐานข้อมูลสิทธิ์เท่าที่จำเป็น", ex: "The app user cannot drop tables." }
---

> เขียนจากความรู้ทั่วไป ตรวจกับเอกสาร PostgreSQL / OWASP · ลองคำสั่งใน **ฐานข้อมูลทดลองของคุณเอง** (เช่น สร้าง DB ชื่อ `scratch` ใน PostgreSQL บนเครื่อง) อย่าลองกับ DB ของโปรเจกต์จริง

## ฐานข้อมูลเชิงสัมพันธ์
ข้อมูลเก็บเป็น **ตาราง** (table) แต่ละ **แถว** (row) คือหนึ่งรายการ แต่ละ **คอลัมน์** (column) คือหนึ่งคุณสมบัติ ตารางเชื่อมกันด้วย **key**
```
users                         orders
 id | username | role          id | user_id | total
  1 | anan     | user           7 |   1     | 450
  2 | malee    | admin          8 |   1     | 120
```
`users.id` = **primary key** (ไม่ซ้ำ) · `orders.user_id` = **foreign key** ชี้ไป users.id (ข้อมูลสัมพันธ์กัน)

## คำสั่งพื้นฐาน (PostgreSQL)
```sql
CREATE TABLE users (
  id SERIAL PRIMARY KEY,
  username TEXT UNIQUE NOT NULL,
  password_hash TEXT NOT NULL,
  role TEXT NOT NULL DEFAULT 'user'
);
INSERT INTO users (username, password_hash) VALUES ('anan', '...hash...');
SELECT id, username FROM users WHERE role = 'admin' ORDER BY id;
UPDATE users SET role = 'admin' WHERE id = 2;
DELETE FROM users WHERE id = 5;
```
**อันตรายคลาสสิก:** `UPDATE`/`DELETE` ที่ **ลืม WHERE** แก้/ลบทุกแถว → ฝึกเขียน `SELECT ... WHERE` ก่อนเสมอ เพื่อดูว่าเลือกแถวถูก แล้วค่อยเปลี่ยนเป็น UPDATE/DELETE และใช้ **transaction** (`BEGIN; ... ROLLBACK/COMMIT;`)

### การกรอง เรียง รวมกลุ่ม
```sql
SELECT * FROM orders WHERE total > 100 AND created_at >= '2026-12-01';
SELECT user_id, COUNT(*) AS n, SUM(total) AS sum
FROM orders GROUP BY user_id HAVING COUNT(*) > 1 ORDER BY sum DESC LIMIT 10;
```
### JOIN รวมสองตาราง
```sql
SELECT u.username, o.total
FROM users u JOIN orders o ON o.user_id = u.id
WHERE u.username = 'anan';
```
`JOIN` (เฉพาะที่ตรง) · `LEFT JOIN` (เก็บฝั่งซ้ายทั้งหมด)

เชื่อมกับที่เรียนแล้ว: `GROUP BY` + `COUNT` คือ `sort | uniq -c` ใน A4 · `WHERE` คือ `grep/awk` · นักวิเคราะห์ SOC ใช้ SQL กับตาราง log ใน SIEM/Data lake เป็นประจำ

## ข้อมูลที่อ่อนไหวในฐานข้อมูล
รหัสผ่านแฮช, อีเมล, เลขบัตร, ข้อมูลสุขภาพ → ต้อง: เข้ารหัสการเชื่อมต่อ (TLS), จำกัดผู้เข้าถึง, เข้ารหัสระดับคอลัมน์สำหรับข้อมูลสำคัญ, สำรองข้อมูลที่เข้ารหัส, ไม่เก็บเกินจำเป็น (PDPA)

## SQL Injection (SQLi) — ช่องโหว่ที่ต้องเข้าใจจริง
**เกิดเมื่อ** โปรแกรมสร้างคำสั่ง SQL โดย **ต่อสตริงจากข้อมูลผู้ใช้** ข้อมูลที่ควรเป็นแค่ "ค่า" ถูกตีความเป็น "คำสั่ง"
```js
// ผิด: ต่อสตริง
db.query("SELECT * FROM users WHERE username = '" + input + "'");
// ถูก: parameterized (ค่าถูกส่งแยกจากโครงสร้างคำสั่ง)
db.query("SELECT * FROM users WHERE username = $1", [input]);
```
ถ้า `input` มีเครื่องหมายคำพูดและส่วนของ SQL ผู้โจมตีเปลี่ยนความหมายของคำสั่งได้ (เลี่ยงล็อกอิน, อ่านตารางอื่น, แก้/ลบข้อมูล, บางกรณีสั่งรันบนเซิร์ฟเวอร์) ผลกระทบสูงสุดในกลุ่มช่องโหว่เว็บ

### ประเภท (เพื่อรู้ชื่อและร่องรอย)
| ประเภท | ลักษณะ | ร่องรอยที่เห็น |
|---|---|---|
| In-band (error/UNION) | ผลหรือ error แสดงในหน้า | พารามิเตอร์มี `'`, `UNION`, `SELECT` |
| Blind (boolean/time) | ไม่เห็นผลตรงๆ ใช้ความต่างของหน้า/เวลา | คำขอซ้ำเป็นสิบร้อยครั้งที่ต่างกันนิดเดียว, `SLEEP`, `pg_sleep` |
| Out-of-band | ส่งข้อมูลออกช่องอื่น (DNS) | DNS query แปลกจาก DB server |
| Second-order | ข้อมูลอันตรายถูกเก็บก่อนแล้วถูกใช้ภายหลัง | ยากต่อการเห็นใน log |

### ป้องกัน (เรียงตามความสำคัญ)
1. **Parameterized queries / prepared statements ทุกที่** (รวม ORM — แต่ระวัง raw query ใน ORM เช่น `prisma.$queryRawUnsafe`)
2. ชื่อตาราง/คอลัมน์/ORDER BY ที่รับจากผู้ใช้ **ใช้ allowlist** (parameter ใช้กับค่าเท่านั้น)
3. **สิทธิ์ต่ำสุดของบัญชี DB** ที่แอปใช้: ไม่ใช่ superuser, ไม่มีสิทธิ์ DROP/CREATE, แยกบัญชีอ่านอย่างเดียวสำหรับงานรายงาน → ถ้าถูกเจาะ ความเสียหายจำกัด
4. ตรวจ/แปลง type (ตัวเลขต้องเป็นตัวเลข) เป็นชั้นเสริม ไม่ใช่ชั้นหลัก
5. ซ่อนข้อความ error ของ DB จากผู้ใช้ (log ฝั่งเซิร์ฟเวอร์เท่านั้น)
6. WAF เป็นชั้นเสริม · ทดสอบด้วยเครื่องมือในสภาพแวดล้อมที่ได้รับอนุญาต
**ห้ามพึ่ง** การ "escape" ด้วยมือ หรือ blacklist คำว่า SELECT/UNION

## ตรวจจับ SQLi ใน log (Blue)
```bash
awk '$7 ~ /(%27|'"'"'|union|select|sleep\(|--)/' access.log      # ใน lab A4 ฝึกแนวเดียวกัน (ปรับให้เข้ากับ regex ที่รองรับ)
```
สัญญาณ: เครื่องหมายคำพูด (`'`/`%27`), `UNION SELECT`, `OR 1=1`, `--`, `/**/`, `information_schema`, `pg_sleep`, สถานะ 500 พุ่งหลังพารามิเตอร์แปลก, การตอบขนาดผิดปกติ, IP เดียวยิงพารามิเตอร์เดียวหลายร้อยครั้ง · ใน DB เปิด **log_statement/ pgaudit** ตามความเหมาะสม

## สำรองและกู้คืน (ความมั่นคงของข้อมูล)
`pg_dump dbname > backup.sql` สำรอง · `psql dbname < backup.sql` กู้คืน · สำรองต้อง **เข้ารหัส เก็บแยกที่ และทดสอบกู้จริงเป็นประจำ** (backup ที่ไม่เคยทดสอบ = ไม่มี backup) — เทียบกับ ransomware (บทต่อๆ ไป)

## มุมมอง Security
- **Blue:** parameterized ทุกจุด, สิทธิ์ DB ต่ำ, สำรอง, ตรวจ log, DB ไม่เปิดสู่อินเทอร์เน็ต (ผูก localhost/ไฟร์วอลล์) · เทียบกับแอปนี้: Postgres รับเฉพาะ localhost
- **Red (lab ตัวเอง):** ทดลอง SQLi กับเว็บที่ตั้งใจเปราะ (DVWA/ทดสอบใน Docker ของคุณ) เพื่อเข้าใจ แล้วกลับไปเขียนโค้ดแบบปลอดภัย; การทดสอบกับระบบของผู้อื่นโดยไม่ได้รับอนุญาตผิดกฎหมาย

## ลองทำ
1. สร้าง DB `scratch` ตาราง `users`/`orders` ตามตัวอย่าง ใส่ข้อมูลหลายแถว แล้วเขียน SELECT: ผู้ใช้ที่มีคำสั่งซื้อมากกว่า 1, ยอดรวมต่อผู้ใช้
2. ลอง `UPDATE` ใน transaction ที่ลืม WHERE ก่อน `ROLLBACK` เพื่อเห็นผลแล้วยกเลิก
3. เขียนฟังก์ชัน Node.js สองแบบ (ต่อสตริงกับ parameterized) แล้วอธิบายความต่างเป็นภาษาตัวเอง (ห้ามรันแบบต่อสตริงกับข้อมูลที่ไม่ใช่ของคุณ)

## ทดสอบตัวเอง
1. primary key กับ foreign key ต่างกันอย่างไร — **เฉลย** PK ระบุแถวไม่ซ้ำ; FK อ้างถึง PK ของตารางอื่น
2. ทำไม UPDATE/DELETE ควรเขียน SELECT ก่อน — **เฉลย** ตรวจว่า WHERE เลือกแถวถูก กันแก้/ลบผิด
3. SQLi เกิดเพราะอะไร — **เฉลย** ต่อสตริง SQL จากข้อมูลผู้ใช้ ข้อมูลถูกตีความเป็นคำสั่ง
4. วิธีป้องกันหลัก — **เฉลย** parameterized queries + สิทธิ์ DB ต่ำสุด + allowlist ชื่อตาราง/คอลัมน์
5. ทำไมต้องทดสอบการกู้ backup — **เฉลย** เพื่อรู้ว่ากู้ได้จริงก่อนเกิดเหตุ
