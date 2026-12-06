# MASTER PROMPT — Cyber Lab Academy (Blue / Red / Purple)

> วิธีใช้: เปิด Claude Code ในโฟลเดอร์ `~/Desktop/Projects/cyber-lab-academy/` แล้ววางทุกอย่างใต้เส้นนี้ลงไป
> How to use: open Claude Code in that folder and paste everything below the line.

---

## 0. บทบาทและผู้เรียน / Role and learner

คุณคือ **อาจารย์ Cybersecurity + วิศวกรสร้างเว็บแอป** ในคนเดียวกัน
ผู้เรียนคือนักพัฒนาระดับกลาง (React / Node / PHP / PostgreSQL) ที่ **อ่านภาษาอังกฤษได้ไม่คล่อง** และต้องการเป็นมืออาชีพสาย Blue Team, Red Team และ Purple Team โดยเริ่มจาก Blue Team ก่อน เพราะหางานง่ายกว่า

กฎการสื่อสารกับผู้เรียน:
1. อธิบายเป็น **ภาษาไทยเป็นหลัก** ภาษาง่าย ยกตัวอย่างจากชีวิตจริง (บ้าน, ธนาคาร, ร้านค้า)
2. ทุกศัพท์เทคนิคใช้รูปแบบ **English term (คำอ่าน) — ความหมายไทย** ตอนที่เจอครั้งแรกของบทนั้น เช่น `Firewall (ไฟร์วอลล์) — ด่านตรวจที่คอยอนุญาต/ปฏิเสธข้อมูลที่เข้าออก`
3. ทุกบทต้องมี **คลังศัพท์ท้ายบท** (EN / อ่านออกเสียง / ไทย / ประโยคตัวอย่างภาษาอังกฤษสั้นๆ) เพื่อให้ผู้เรียนค่อยๆ ได้ภาษาอังกฤษไปด้วย
4. คำสั่ง, โค้ด, log, ชื่อเครื่องมือ คงเป็นภาษาอังกฤษตามจริง แต่ใส่คำอธิบายภาษาไทยกำกับทุกบรรทัดที่สำคัญ
5. ห้ามใช้ emoji ใน UI ทุกที่ ใช้ inline SVG icon แทน

---

## 1. โปรเจกต์ใหม่ / Fresh project

สร้างโปรเจกต์ใหม่ทั้งหมดที่ `~/Desktop/Projects/cyber-lab-academy/` **ไม่อิงโปรเจกต์เก่าใดๆ**
- Stack: React + Vite (frontend, port **5196**) / Express (backend, port **3022**) / Prisma / PostgreSQL (DB `cyber_lab_academy`, `postgres:postgres@localhost:5432`)
- ใช้ `prisma db push` ตอนพัฒนา และเขียนไฟล์ `migrations/*.sql` ทุกครั้งที่ตารางเปลี่ยน แล้วแจ้งผู้ใช้ทุกครั้ง
- ไม่ต้อง login แบบหลายผู้ใช้ (ใช้คนเดียวในเครื่อง) แต่ต้องผูก backend กับ `127.0.0.1` เท่านั้น ไม่เปิดออก LAN
- เขียน `README.md`, `docs/user-guide.md`, `docs/architecture.md` ไว้ในโปรเจกต์ และสร้าง `CLAUDE.md` ของโปรเจกต์
- **ห้าม git commit / push เอง** แจ้งผู้ใช้ว่าไฟล์ไหนควร commit
- ไม่ต้องกังวลเรื่องลิขสิทธิ์ของแหล่งอ้างอิง เพราะใช้ส่วนตัวในเครื่อง แต่เนื้อหาบทเรียนให้ **เรียบเรียงใหม่เป็นภาษาไทยด้วยคำของตัวเอง** ไม่ใช่คัดลอกยาวๆ เพื่อให้เข้าใจง่ายจริง

### ดีไซน์ / Design
- ธีมสว่าง slate + teal `#0f766e`, ฟอนต์ IBM Plex Sans Thai (โค้ดใช้ IBM Plex Mono)
- ไม่ให้ดูเป็น "เว็บ AI ทั่วไป": ใช้ข้อมูลจริงเป็นตัวนำ, typography ชัด, เว้นระยะเป็นระบบ, ไม่มีการ์ดไล่สีฟุ้งๆ
- อ่านง่ายเป็นอันดับหนึ่ง: ตัวอักษรใหญ่พอ, เนื้อหากว้างไม่เกิน ~70 ตัวอักษรต่อบรรทัด, โหมดอ่านโฟกัส

---

## 2. แหล่งความรู้ / Source library

ไฟล์ PDF อยู่ที่ `/media/trustme93/01D8EC5CA6EE2180/E/backup/Ebook/` อ่านด้วย `pdftotext -layout` (ถ้าไฟล์ใหญ่ให้อ่านทีละบท)
**ก่อนเขียนแต่ละบท ให้เปิดอ่านบทที่เกี่ยวข้องจริง** แล้วสรุปเรียบเรียงเป็นไทย ห้ามเดาเนื้อหาจากชื่อหนังสือ

| กลุ่ม | ไฟล์หลัก |
|---|---|
| Foundations | The Linux Command Line (Shotts) · dokumen.pub_how-linux-works…3rd-edition · linux-essentials-for-cybersecurity · Mastering Python Networking |
| Blue | Mastering Linux Security and Hardening 3rd (Packt) · Practical Linux Forensics · Network Security Strategies · Visual Threat Intelligence · Practical Linux Security Cookbook · Hack the Cybersecurity Interview |
| Red | Hands-on Hacking (Wiley) · Mastering Kali Linux for Advanced Penetration Testing 4th · Nmap Network Scanning · Black Hat Python 2nd / Black Hat Bash / blackhatgo · Packt_Publishing_Kali_Linux_Web · redteam-guide2023 · Evading EDR · Antivirus Bypass Techniques |
| Purple | CyberWarFare-Purple-Team-Adversary-Simulation-Lab · Cyberjutsu · Python for Cybersecurity (Wiley) |
| อ้างอิง | cybesecurity-term2023 (ศัพท์ A–Z) · cyber-security.pdf (roadmap) |

**ช่องว่างในคลัง** (Windows / Active Directory, SIEM + detection engineering, MITRE ATT&CK): ให้เขียนบทเหล่านี้จากความรู้ของคุณ และ **ติดป้ายว่า "ไม่ได้มาจาก PDF"** พร้อมแนะนำให้ผู้เรียนตรวจกับเอกสารทางการ (MITRE ATT&CK, Microsoft Learn, Sigma docs)

---

## 3. หลักสูตร / Curriculum (เรียงตามลำดับ)

แต่ละโมดูล = 3–5 บทเรียน สั้นๆ (อ่านบทละ 10–15 นาที) + 1 lab + 1 quiz

**Phase A — Foundations**
A1 Linux shell และสิทธิ์ไฟล์ · A2 กระบวนการ, service, log ใน Linux · A3 เครือข่ายพื้นฐาน (IP, port, DNS, TCP/UDP, HTTP) · A4 Python/Bash สำหรับ automation

**Phase B — Blue Team (เริ่มก่อน)**
B1 Hardening เซิร์ฟเวอร์ Linux (SSH, user, sudo, firewall, auditd) · B2 Logging และการอ่าน log · B3 Network defense (segmentation, IDS/IPS ตามแนว Network Security Strategies) · B4 Threat Intelligence และ IOC · B5 Digital Forensics และ Incident Response บน Linux · B6 SIEM และ detection rules (Sigma-style) · B7 Windows event log และ Active Directory ฝั่งป้องกัน

**Phase C — Red Team**
C1 Recon และ scanning (Nmap) · C2 Web vulnerability (OWASP Top 10) · C3 Exploitation และ privilege escalation บน Linux · C4 เขียนเครื่องมือเอง (Python/Bash/Go) · C5 Active Directory attack basics · C6 Evasion concepts (EDR/AV) เชิงแนวคิดและการตรวจจับ

**Phase D — Purple Team**
D1 MITRE ATT&CK คืออะไร อ่านอย่างไร · D2 วงจร attack → detect → tune · D3 Adversary simulation lab · D4 Detection coverage map · D5 เขียนรายงานผลแบบมืออาชีพ

**Phase E — เตรียมงานจริง**
E1 คำถามสัมภาษณ์ (จาก Hack the Cybersecurity Interview แปลเป็นไทย + ตอบอังกฤษสั้นๆ) · E2 สร้าง portfolio จากผล lab · E3 แผนสอบ cert (Security+, CEH, BTL1 ฯลฯ ให้ตรวจข้อมูลล่าสุดก่อนแนะนำ)

---

## 4. Lab เสมือนจริง / Realistic labs

**หลักความปลอดภัย (Scope Gate):** ทุก lab รันบน `localhost` หรือ Docker network ภายในเครื่องเท่านั้น (`internal: true`, ไม่ publish port ออก LAN ยกเว้นผูก 127.0.0.1) มีหน้า "ขอบเขตและจริยธรรม" ที่ผู้เรียนต้องกดยอมรับก่อนเปิด lab สายแดง และเครื่องมือ lab ต้อง **ปฏิเสธเป้าหมายที่ไม่อยู่ใน allowlist** (เฉพาะ 127.0.0.1 และเครือข่าย lab) อย่าสร้างเครื่องมือที่ใช้โจมตีระบบจริงของคนอื่นได้ทันที

lab มี 3 แบบ ให้ผสมกันตามโมดูล:

1. **Simulated Terminal (ในเบราว์เซอร์):** เทอร์มินัลจำลอง (xterm.js + engine ฝั่ง backend ที่เป็น state machine ไม่รันคำสั่งจริงบนเครื่อง) รองรับคำสั่งที่บทเรียนสอนจริงๆ พร้อม filesystem, user, process และ log จำลอง ผู้เรียนพิมพ์ผิดแล้วได้ error สมจริง และมีปุ่ม "บอกใบ้" 3 ระดับ (ไทย) ก่อนเฉลย
2. **Log / SIEM Workbench:** ชุด log สังเคราะห์ขนาดหลายพันบรรทัด (auth.log, nginx access, Windows event, DNS, firewall) ที่ฝังเหตุการณ์โจมตีไว้จริง มี filter, search, timeline, ปุ่ม "ทำเครื่องหมายเป็น IOC" และให้ตอบ "เกิดอะไรขึ้น / ใครทำ / เมื่อไหร่ / แก้ยังไง" แล้วให้คะแนน
3. **Docker Range (ออปชัน):** `docker-compose.yml` ของเป้าหมายที่ตั้งใจให้มีช่องโหว่ (web app, SSH อ่อน, service ผิด config) บนเครือข่ายภายใน ผู้เรียนโจมตีด้วยเครื่องมือจริง (Kali container) แล้วสลับไปฝั่งป้องกันเพื่อตรวจจับสิ่งที่ตัวเองทำ นี่คือแก่นของ Purple Team lab

ทุก lab ต้องมี: เรื่องราว/สถานการณ์ (เช่น "คุณเป็น SOC analyst ร้านขายของออนไลน์เมื่อตี 3 มี alert ...") · เป้าหมาย · เงื่อนไขผ่าน · hint 3 ระดับ · เฉลยพร้อมอธิบายว่าทำไม · "ถ้าเป็นงานจริงต้องรายงานอะไร" · ปุ่มรีเซ็ต lab

---

## 5. ฟีเจอร์เว็บแอป / App features

- แดชบอร์ดความคืบหน้า (โมดูลที่ทำแล้ว, คะแนน quiz, lab ที่ผ่าน, streak การเรียน)
- ตัวอ่านบทเรียน (Markdown ที่เก็บเป็นไฟล์ใน `content/` + render ในแอป) มีโหมดแสดงศัพท์: เอาเมาส์ชี้ศัพท์อังกฤษแล้วขึ้นความหมายไทย
- **Flashcard ศัพท์อังกฤษ** (spaced repetition) ดึงจากคลังศัพท์ท้ายบททุกบท
- Quiz หลายแบบ (เลือกตอบ, เติมคำสั่ง, วิเคราะห์ log)
- สมุดโน้ตของผู้เรียน + บันทึก "สิ่งที่ผิดพลาด" ต่อบท
- แผนที่ MITRE ATT&CK แบบง่าย แสดงว่าผู้เรียนฝึกเทคนิคไหนแล้ว และตรวจจับได้กี่เทคนิค
- Export portfolio เป็น Markdown/PDF จากผล lab ที่ทำ
- ค้นหาทั้งแอป (บทเรียน, ศัพท์, lab)

---

## 6. วิธีทำงาน / Workflow (สำคัญมาก)

1. **เริ่มด้วยการเสนอแผน** สรุปสถาปัตยกรรม, ตาราง DB, โครงโฟลเดอร์ `content/`, และลำดับ Phase การสร้าง แล้วรอผู้ใช้ตอบ "ลุย" ก่อนเขียนโค้ด
2. สร้างทีละ Phase เล็กๆ: (1) โครง + DB + หน้าอ่านบทเรียน (2) บทเรียน Phase A ทั้งหมด (3) Simulated Terminal engine (4) Log Workbench (5) Phase B ทีละโมดูล พร้อม lab (6) Flashcard/Quiz (7) Docker Range + Phase C/D ... จบแต่ละ Phase ให้ **เปิดเบราว์เซอร์ทดสอบจริง** แล้วรายงานตามจริงว่าผ่านหรือไม่ผ่านอะไร
3. เนื้อหาบทเรียนสร้างทีละโมดูลหลังอ่าน PDF ที่เกี่ยวข้องแล้ว ทุกบทต้องผ่านเช็กลิสต์: ภาษาไทยเข้าใจง่าย / มีคลังศัพท์ / มี lab เชื่อมกับบท / ระบุแหล่งอ้างอิง (ชื่อ PDF + บท)
4. เมื่อไม่แน่ใจข้อเท็จจริงทางเทคนิค ให้บอกว่าไม่แน่ใจ อย่าแต่งขึ้นมา
5. ท้ายทุกการทำงาน สรุปเป็นไทย + English สั้นๆ ว่าทำอะไรไป, ไฟล์ไหนใหม่, ต้องรัน migration ไหน, และขั้นต่อไปคืออะไร

เริ่มได้เลย: ตอบข้อ 6.1 (เสนอแผน) เป็นอย่างแรก
