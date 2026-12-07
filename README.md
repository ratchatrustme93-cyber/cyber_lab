# Cyber Lab Academy

เว็บแอปเรียน Cybersecurity (Blue / Red / Purple) ภาษาไทย รันในเครื่องเท่านั้น
Spec เต็มอยู่ใน `MASTER_PROMPT.md`

## รัน
```bash
cd backend && npm run dev     # API  http://127.0.0.1:3022 (ผูก loopback เท่านั้น)
cd frontend && npm run dev    # Web  http://127.0.0.1:5196
```
DB: `cyber_lab_academy` (PostgreSQL) — `cd backend && npx prisma db push` ครั้งแรก

## โครงสร้าง
- `content/modules.json` รายการโมดูล · `content/<Module>/NN-*.md` บทเรียน (frontmatter: id, title, minutes, sources, glossary)
- เพิ่มบทใหม่ = เพิ่มไฟล์ .md เท่านั้น ไม่ต้องแก้โค้ด (id รูปแบบ `A1-03`)
- `backend/src/content.js` โหลดบทเรียน · `index.js` API · Prisma เก็บความคืบหน้า โน้ต flashcard

## Simulated Terminal + Lab
- Engine: `backend/src/sim/engine.js` — shell จำลองในหน่วยความจำ (ไม่มี child_process, ไม่แตะ fs จริง)
  คำสั่ง: ls cd pwd cat head tail wc grep find touch mkdir rm chmod chown id groups whoami sudo echo sort uniq cut cp mv tee umask env ps top kill killall systemctl journalctl crontab df mount who last uptime apt dpkg ip ss ping traceroute dig nslookup curl tcpdump ufw iptables awk sed (pipe `|`, `>`, `>>`, `2>/dev/null`, glob)
  สิทธิ์ไฟล์จำลองตามจริง (owner/group/other, root bypass, ต้องมี x บนโฟลเดอร์แม่ทุกชั้น, redirect ใช้สิทธิ์ผู้ใช้ ไม่ใช่ root ของ sudo)
- Lab spec = JSON ใน `content/labs/<Module>-L01.json` (ผู้ใช้, ไฟล์, เป้าหมาย, ใบ้ 3 ระดับ, debrief) ไม่ต้องแก้โค้ดเพื่อเพิ่ม lab
- เทสต์: `cd backend && node --test test/` (57 ข้อ)
- ตาราง `LabResult` — ดู `migrations/001_lab_result.sql`

## สถานะ
- Phase 1 เสร็จ: โครง, DB, ตัวอ่านบท, ความคืบหน้า, โน้ต, flashcard (Leitner)
- Phase 2 เสร็จ: Simulated Terminal + lab A1-L01 (เทสต์ engine ผ่าน, ทดสอบพิมพ์คำสั่งในเบราว์เซอร์จริงแล้ว)
- ความคืบหน้าเนื้อหาละเอียด: `docs/CONTENT_PLAN.md`
- ผังหลักสูตรเต็ม 36 โมดูล 221 บท (เริ่มต้น→Pro) อยู่ใน content/modules.json (`planned`); บทที่เขียนแล้ว: A1-01..10, A2-01..08, A3-01..10, A4-01..08, A5-01..06, A6-01..05, A7-01..05, A8-01..05 (โมดูล A1-A8 เสร็จ = Phase A ครบ), B1-01..09 (Hardening Linux), B2-01..07 (Logging), B3-01..07 (Network Defense), B4-01..07 (Threat Intelligence), B5-01..08 (Forensics และ IR), B6-01..08 (SIEM และ Detection Engineering), B7-01..06 (Windows/AD ฝั่งป้องกัน), B8-01..08 (Web Defense และ Secure Coding), B9-01..08 (SOC/Cloud/Container/BCP/กรอบมาตรฐาน; โมดูล B1-B9 เสร็จ = Phase B ครบ) · lab: A1-L01, A1-L02, A2-L01, A3-L01, A4-L01, A5-L01, B1-L01, B2-L01, B3-L01, B4-L01, B5-L01, B6-L01, B7-L01, B8-L01, B9-L01 (lab สถานการณ์จริง: log ปริมาณมาก ตัวหลอก และเฉลยคำนวณจากข้อมูล — สร้างด้วย `node content/labs/gen/<id>.mjs`)
- ถัดไป: C3 (Exploitation/Privesc บน Linux) ต่อด้วย C4-C9 — ฝึกกับ lab ของตัวเองเท่านั้น และ lab ของ A1-B9 เป็นแบบสถานการณ์จริงครบแล้ว (15 lab, ตั้งแต่ข้อมูลเยอะ+ตัวหลอก)
- เครื่องมือฝึก SIEM จำลอง: `content/logs/tools/` (mini_siem.py, sigma_lite.py, rules_test.py, tune.py, win_detect.py, sqli.py, xss.py, pw.py, waf.py, sec.py, container_lint.py, iam_lint.py, soar_demo.py, portscan_lite.py (สแกน loopback เท่านั้น), nmap_parse.py, osint_demo.py, toyapp.py (แอปของเล่นมีช่องโหว่ v1 และแก้แล้ว v2 ผูก 127.0.0.1) — Python + SQLite, ไม่ต้องติดตั้งอะไร)
- UI: ธีมสว่าง teal ดั้งเดิม + แถบไล่สีความคืบหน้าการอ่านตอนเลื่อนหน้าบท (read-progress) · dashboard มีการ์ด "เรียนต่อ" และโมดูลพับได้พร้อมแถบความคืบหน้า · หน้าบทมีสรุปหัวข้อ + ปุ่มบทก่อน/ถัดไป

## Login (Phase 3)
- บัญชีผู้เรียน: สมัคร/เข้าสู่ระบบที่หน้าแรก (scrypt + session cookie HttpOnly/SameSite=Strict, ล็อก 60 วิหลังผิด 5 ครั้ง, header `X-Requested-With: cla` กัน CSRF)
- ชื่อบัญชี = ชื่อผู้ใช้ในเซิร์ฟเวอร์จำลองของทุก Lab (lab spec ใช้ `"learner": "somchai"` แล้วระบบแทนที่ชื่อทั้งหมด)
- ใน Lab มีหน้า login ของเซิร์ฟเวอร์จำลอง (`"login": true`, `"passwords": {...}`) รองรับ `su` และ `exit`
- ผู้ใช้คนแรกที่สมัครจะรับข้อมูลเดิมที่มีก่อนมีระบบ login (userId = 0)
- Migration: `migrations/002_auth_users.sql`

## Log Workbench และ Flashcard
- **Log Workbench** (`/workbench`): log สังเคราะห์ 3 ชุด (web access ~2,900 บรรทัด, Linux auth.log, Windows Security CSV) ที่ฝังเหตุการณ์โจมตี มีตัวกรองข้อความ/regex/invert, กราฟไทม์ไลน์ (คลิกแท่งเพื่อกรองช่วงเวลา), คลิกบรรทัดเพื่อเก็บ IOC (IP/พาธ/บัญชี), คำถามพร้อมเฉลยฝั่ง server (บันทึกใน `WorkbenchDone`) · สร้างข้อมูลใหม่ด้วย `node content/logs/generate.mjs` (seed คงที่)
- **Flashcard**: มีชุด "Log และ Event ID" (`content/cards/log-deck.json` 42 ใบ) แยกจากศัพท์ในบท, สลับชุดได้, แท็บ "ประวัติการทบทวน" (ตาราง `ReviewLog`) · เพิ่มชุดใหม่ = เพิ่มไฟล์ .json ใน `content/cards/`
- Lab A1-L01 และ A3-L01 มี `/var/log/auth.log` และ `syslog` ให้ฝึกอ่าน
- Migration: `migrations/004_review_log_workbench.sql`

## ความคืบหน้า Lab
- เป้าหมายที่ทำสำเร็จแล้วเก็บรายข้อในตาราง `LabGoalDone` (`migrations/003_lab_goal_done.sql`) — รีเฟรชหน้า/เปิดใหม่/รีเซ็ตเทอร์มินัลแล้วยังติ๊กไว้ · lab ที่เคยผ่านก่อนมีตารางนี้จะถูกย้อนบันทึกให้ทุกเป้าหมายอัตโนมัติ
# cyber_lab
