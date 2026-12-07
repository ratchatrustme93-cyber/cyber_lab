---
id: C3-03
title: "Reverse Shell, Bind Shell และการทำให้ Shell เสถียร"
minutes: 25
sources:
  - "ไม่ได้มาจากหนังสือ — เขียนจากความรู้ทั่วไปของผู้เขียนหลักสูตร (external drive Ebook ไม่ได้เสียบตอนเขียนบทนี้) ควรตรวจกับเอกสารทางการ/man page ของ nc, socat, ssh ก่อนใช้งานจริง บทนี้อธิบายกลไกเพื่อให้เข้าใจสำหรับการตรวจจับ (Blue) ไม่มีการเปิด listener หรือรัน shell จริงประกอบบท"
glossary:
  - { en: "reverse shell", say: "รีเวิร์ส เชลล์", th: "เครื่องเป้าหมายเชื่อมต่อออกไปหาผู้โจมตีเอง แล้วส่ง shell กลับมาให้", ex: "The malware opened a reverse shell to the attacker." }
  - { en: "bind shell", say: "ไบนด์ เชลล์", th: "เครื่องเป้าหมายเปิด port รอรับการเชื่อมต่อ ผู้โจมตีค่อยต่อเข้าไปเอง", ex: "A bind shell listens on a fixed port." }
  - { en: "listener", say: "ลิสเซนเนอร์", th: "โปรแกรมที่รอรับการเชื่อมต่อเข้ามาที่ port หนึ่ง", ex: "Start a listener before triggering the shell." }
  - { en: "TTY upgrade / stabilize shell", say: "ทีทีวาย อัปเกรด", th: "ทำให้ shell พื้นฐานกลายเป็น interactive terminal เต็มรูปแบบ (รองรับ Ctrl+C, แก้ไขบรรทัด, สีสัน)", ex: "Stabilize the shell with a pty upgrade." }
  - { en: "egress filtering", say: "อีเกรส ฟิลเทอริง", th: "การกรอง/จำกัด traffic ที่ออกจากเครือข่าย ป้องกัน reverse shell เชื่อมต่อออกไปได้สำเร็จ", ex: "Egress filtering blocks unexpected outbound connections." }
---

## ความแตกต่างระหว่าง reverse shell กับ bind shell
ลองนึกถึงการโทรศัพท์:
- **Bind shell** = เครื่องเป้าหมาย "เปิดสายรอ" (เปิด port ฟังอยู่) ผู้โจมตีเป็นฝ่ายกดเบอร์โทรเข้าไป ปัญหาคือถ้าเป้าหมายอยู่หลัง firewall/NAT ที่บล็อก inbound connection ผู้โจมตีจะต่อเข้าไม่ได้เลย
- **Reverse shell** = เครื่องเป้าหมายเป็นฝ่าย "โทรออก" ไปหาผู้โจมตีเอง (ซึ่งเปิด listener รออยู่) วิธีนี้ได้ผลดีกว่าเพราะ firewall ส่วนใหญ่กรอง inbound เข้มกว่า outbound มาก (คนมักลืมกรอง traffic ที่ "ออกจาก" เครือข่ายตัวเอง)

นี่คือเหตุผลที่ reverse shell พบเจอบ่อยกว่าในเหตุการณ์จริง และเป็นเหตุผลที่ B3 (network defense) สอนเรื่อง **egress filtering** — การจำกัดว่าเครื่องในเครือข่ายออกไปเชื่อมต่อที่ไหนได้บ้าง ไม่ใช่กรองแค่ขาเข้า

## กลไกเบื้องหลัง (เพื่อเข้าใจสำหรับการตรวจจับ ไม่ใช่สำหรับปฏิบัติ)
รูปแบบทั่วไปของ reverse shell คือเครื่องเป้าหมายรันคำสั่งที่เปิด socket เชื่อมต่อออกไปยัง IP/port ของผู้โจมตี แล้วผูก (`redirect`) input/output ของ shell (`/bin/bash` หรือ `/bin/sh`) เข้ากับ socket นั้น ทำให้ทุกคำสั่งที่ผู้โจมตีพิมพ์จากฝั่งตัวเอง ถูกส่งไปรันบนเครื่องเป้าหมาย และผลลัพธ์ถูกส่งกลับมา

รูปแบบคำสั่งลักษณะนี้ (เพื่อให้จำรูปแบบไว้ "ตรวจจับ" ไม่ใช่เพื่อนำไปรันจริง) มักมีจุดร่วมที่สังเกตได้จาก log/EDR:
- มีการ "fork" shell (`/bin/sh`, `/bin/bash`) จาก process ที่ไม่ใช่ terminal ปกติ (เช่นจาก web server process, cron, หรือ script)
- มีการเชื่อมต่อ TCP ออกไปยัง IP ปลายทางที่ไม่คุ้นเคย ในช่วงเวลาติดกันกับที่ process แปลกเกิดขึ้น
- shell ตัวแรกที่ได้มักเป็น **non-interactive / ไม่มี TTY เต็มรูปแบบ** (กด Ctrl+C แล้ว shell หลุด, autocomplete ไม่ทำงาน) ผู้โจมตีจึงมักต้อง "stabilize" ด้วยเทคนิค TTY upgrade

## การตรวจจับฝั่ง Blue
- **Process ancestry:** shell ที่มี parent process เป็น web server (เช่น `nginx` → `sh`) หรือ service ที่ไม่ควรมีการ spawn shell เลย เป็นสัญญาณผิดปกติชัดเจน (EDR/auditd ตรวจ process tree ได้ ดู B6)
- **Network baseline:** การเชื่อมต่อ outbound จาก server ไปยัง IP/port ที่ไม่อยู่ใน allowlist ปกติ (เซิร์ฟเวอร์เว็บไม่ควรเชื่อมต่อออกไปสุ่มๆ)
- **Beaconing pattern:** ถ้า shell ถูกใช้ต่อเนื่อง จะเห็น connection คงอยู่นาน (long-lived) หรือเชื่อมต่อซ้ำเป็นช่วงเวลาสม่ำเสมอ (คล้าย pattern ที่สอนใน B4 threat intel)
- **Egress filtering + allowlist:** วิธีป้องกันเชิงโครงสร้าง คือกำหนดว่า server แต่ละตัวเชื่อมต่อออกไปได้เฉพาะปลายทางที่จำเป็นจริงๆ (least privilege เครือข่าย เทียบ B1/B3)

## มุมมอง Security
- **Blue:** เขียนกฎ detection ที่จับ "process ที่ไม่ควร spawn shell" (เช่น web server user รัน `/bin/bash`) เป็นหนึ่งใน high-value alert ที่ SOC ควรมีเสมอ (B6)
- **Red (แนวคิด, lab ตัวเองเท่านั้น):** ในสภาพแวดล้อมที่ได้รับอนุญาตเท่านั้น ผู้ทดสอบเจาะระบบใช้ reverse/bind shell เพื่อพิสูจน์ผลกระทบของช่องโหว่ command injection (C2-08) หรือ exploit (C3-01/02) — ต้องปิด listener และ shell ทุกครั้งหลังพิสูจน์เสร็จ ไม่ปล่อยทิ้งไว้

## ลองทำ
1. เขียน diagram ง่ายๆ (บนกระดาษ/ในโน้ต) เปรียบเทียบ reverse shell กับ bind shell ว่า "ใครโทรหาใคร" และ "firewall rule แบบไหนที่หยุดแต่ละแบบได้"
2. ลองคิดว่า server ของโปรเจกต์ที่คุณทำอยู่ (เช่น `cyber-lab-academy` เอง) ควรเชื่อมต่อ outbound ไปที่ไหนได้บ้างตามปกติ แล้วเขียน allowlist สมมติ 3-5 ปลายทาง
3. อ่านเอกสาร auditd (B1-06) ทบทวนว่าจะตั้ง rule จับ "process spawn ที่ผิดปกติ" ได้อย่างไร

## ทดสอบตัวเอง
1. reverse shell กับ bind shell ต่างกันอย่างไร — **เฉลย** reverse shell เครื่องเป้าหมายเชื่อมต่อออกไปหาผู้โจมตี ส่วน bind shell เครื่องเป้าหมายเปิด port รอให้ผู้โจมตีเชื่อมต่อเข้ามา
2. ทำไม reverse shell พบเจอบ่อยกว่าในการโจมตีจริง — **เฉลย** เพราะ firewall ส่วนใหญ่กรอง inbound เข้มกว่า outbound egress filtering มักถูกมองข้าม
3. สัญญาณที่บอกว่ามี shell แปลกปลอมเกิดขึ้นคืออะไร — **เฉลย** process ancestry ผิดปกติ (เช่น web server spawn shell), connection outbound ไปปลายทางไม่คุ้นเคย, beaconing pattern
4. egress filtering ช่วยป้องกันอะไร — **เฉลย** จำกัดว่าเครื่องในเครือข่ายเชื่อมต่อออกไปที่ไหนได้บ้าง ลดโอกาสที่ reverse shell จะเชื่อมต่อออกไปสำเร็จ
5. ทำไม shell แรกที่ได้มักต้อง "stabilize" — **เฉลย** เพราะมักเป็น shell พื้นฐานที่ไม่มี TTY เต็มรูปแบบ ใช้ Ctrl+C หรือแก้ไขบรรทัดไม่ได้
