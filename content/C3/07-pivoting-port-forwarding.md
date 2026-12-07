---
id: C3-07
title: "Pivoting และ Port Forwarding"
minutes: 25
sources:
  - "ไม่ได้มาจากหนังสือ — เขียนจากความรู้ทั่วไปของผู้เขียนหลักสูตร (external drive Ebook ไม่ได้เสียบตอนเขียนบทนี้) ควรตรวจกับ man page ของ ssh และเอกสารทางการของเครื่องมือที่เกี่ยวข้องก่อนใช้งานจริง ต่อยอดจาก A3-10 (VPN/NAT/Proxy)"
glossary:
  - { en: "pivoting", say: "พิวอทติง", th: "การใช้เครื่องที่เจาะได้แล้วเป็นทางผ่านเพื่อเข้าถึงเครือข่ายภายในที่เข้าถึงจากภายนอกไม่ได้", ex: "After compromising the web server, the tester pivoted into the internal network." }
  - { en: "port forwarding", say: "พอร์ต ฟอร์เวิร์ดดิง", th: "ส่งต่อการเชื่อมต่อจาก port หนึ่งไปยังปลายทางอื่น ผ่านเครื่องกลาง", ex: "SSH local port forwarding tunnels traffic through a middle host." }
  - { en: "jump host / bastion host", say: "จัมป์ โฮสต์", th: "เครื่องกลางที่ใช้เป็นทางเข้าสู่เครือข่ายภายใน ควบคุม/ตรวจสอบการเข้าถึงได้จุดเดียว", ex: "All SSH access to internal servers goes through the jump host." }
  - { en: "dual-homed", say: "ดูอัล โฮมด์", th: "เครื่องที่มีการเชื่อมต่อเข้าสองเครือข่ายพร้อมกัน (เช่น DMZ และ internal)", ex: "A dual-homed server bridges the DMZ and internal network." }
  - { en: "lateral movement", say: "แลเทอรัล มูฟเมนต์", th: "การเคลื่อนตัวจากเครื่องหนึ่งไปยังเครื่องอื่นในเครือข่ายเดียวกันหลังเจาะสำเร็จจุดแรก", ex: "Lateral movement let the attacker reach the database server." }
---

## สถานการณ์ที่ต้องใช้ pivoting
สมมติเครือข่ายมี 3 ชั้น: internet → DMZ (web server, เข้าถึงได้จากนอก) → internal network (database, admin panel, เข้าถึงได้เฉพาะจากภายใน) ถ้าผู้ทดสอบเจาะ web server ใน DMZ สำเร็จ แต่ internal network **ไม่เปิดให้เข้าถึงจาก internet โดยตรง** การจะไปถึง database ต่อ ต้อง "เดินทางผ่าน" web server ที่เจาะได้แล้ว ซึ่งมันมองเห็น internal network ได้ (เพราะมันเป็น dual-homed) — นี่คือ **pivoting**: ใช้เครื่องที่ควบคุมได้แล้วเป็นทางผ่านไปยังเครือข่ายที่เข้าถึงตรงๆ ไม่ได้

## Port forwarding คือกลไกที่ทำให้ pivoting ใช้งานได้จริง
- **Local port forwarding (`ssh -L`):** เปิด port บนเครื่องของผู้ทดสอบเอง ที่ forward ไปยังปลายทางผ่านเครื่องกลาง ตัวอย่างแนวคิด: `ssh -L 8080:internal-db:5432 user@jumphost` ทำให้ `localhost:8080` บนเครื่องผู้ทดสอบ เชื่อมต่อไปถึง `internal-db:5432` ผ่าน `jumphost` เสมือนอยู่ในเครือข่ายภายในเอง
- **Remote port forwarding (`ssh -R`):** กลับทาง คือเปิด port บนเครื่องกลางที่ forward ย้อนมายังเครื่องผู้ทดสอบ ใช้เมื่อเครื่องเป้าหมายเข้าถึงเครื่องผู้ทดสอบได้ แต่กลับทางไม่ได้
- **Dynamic port forwarding / SOCKS proxy (`ssh -D`):** เปิด SOCKS proxy บนเครื่องผู้ทดสอบ ทำให้โปรแกรมใดๆ ที่รองรับ SOCKS (เช่น browser, `curl --socks5`) ส่ง traffic ผ่าน tunnel นี้ไปยังเครือข่ายภายในได้หลายปลายทาง ไม่ต้องเปิด forward ทีละ port

## ความสัมพันธ์กับงาน Blue Team: network segmentation
B3 (network defense) สอนเรื่อง **segmentation** ไปแล้ว — การแบ่งเครือข่ายเป็นโซน (DMZ/internal/management) พร้อม firewall rule ควบคุมว่าแต่ละโซนคุยกันได้แค่ไหน pivoting คือสิ่งที่พิสูจน์ว่า segmentation **ทำงานจริงหรือไม่**: ถ้าเจาะ DMZ ได้แล้วไปต่อ internal ได้ง่ายๆ แสดงว่า segmentation ไม่แน่นพอ (เช่น firewall rule เปิดกว้างเกินไประหว่างโซน หรือเครื่อง DMZ มี credential ที่ใช้ซ้ำกับ internal)

## สิ่งที่ Blue ต้องตรวจเพื่อจำกัด pivoting
- **Segmentation ที่เข้มงวด:** DMZ ควรเชื่อมต่อ internal ได้เฉพาะ port/service ที่จำเป็นจริงๆ เท่านั้น ไม่ใช่เปิดทุก port ระหว่างโซน
- **ไม่ใช้ credential ซ้ำข้ามโซน:** ถ้า web server ใน DMZ ใช้รหัสผ่าน/key เดียวกับเครื่อง internal การเจาะ DMZ จะนำไปสู่ internal ทันทีโดยไม่ต้องหาช่องโหว่เพิ่ม
- **Monitoring การเชื่อมต่อข้ามโซนที่ผิดปกติ:** connection จาก DMZ ไปยัง internal ในรูปแบบ/เวลาที่ไม่ตรงกับ pattern ปกติของแอป เป็นสัญญาณ lateral movement (เทียบ B6 detection engineering)
- **Jump host / bastion host ที่มี log ครบ:** บังคับให้การเข้าถึง internal ทุกครั้งต้องผ่านจุดเดียวที่ตรวจสอบได้ ไม่ใช่เปิดทางตรงจากหลายจุด

## มุมมอง Security
- **Blue:** ทดสอบ segmentation ของตัวเองเป็นประจำ (ผ่านทีม Red/pentest ที่ได้รับอนุญาต) เพื่อยืนยันว่า "เจาะจุดหนึ่งได้ ไม่ได้แปลว่าทั้งเครือข่ายเสีย" ถ้า pivoting ทำได้ง่าย แสดงว่าต้องแก้ segmentation ก่อนสิ่งอื่น
- **Red (แนวคิด, lab ตัวเองเท่านั้น):** pivoting ต้องมีการบันทึก (documentation) ทุกขั้นว่าใช้ tunnel ไหนไปถึงเครื่องไหนบ้าง เพื่อให้รายงาน (C9) อธิบาย "เส้นทาง" การเข้าถึงได้ชัดเจน และปิด tunnel ทุกตัวหลังทดสอบเสร็จ

## ลองทำ
1. วาด diagram เครือข่าย 3 ชั้น (internet/DMZ/internal) แล้ววาดเส้นทาง pivoting ที่เป็นไปได้ถ้า web server ใน DMZ ถูกเจาะ
2. อธิบายความแตกต่างของ `ssh -L`, `ssh -R`, `ssh -D` ด้วยคำพูดตัวเอง พร้อมสถานการณ์ที่เหมาะกับแต่ละแบบ
3. เขียน firewall rule สมมติ 3 ข้อ ที่จะจำกัดไม่ให้ DMZ เชื่อมต่อ internal ได้แบบเปิดกว้าง (ตามหลัก least privilege ของ B3)

## ทดสอบตัวเอง
1. pivoting คืออะไร เกิดขึ้นตอนไหน — **เฉลย** การใช้เครื่องที่เจาะได้แล้วเป็นทางผ่านเพื่อเข้าถึงเครือข่ายภายในที่เข้าถึงจากภายนอกไม่ได้โดยตรง
2. local port forwarding กับ remote port forwarding ต่างกันอย่างไร — **เฉลย** local (`-L`) forward จาก port บนเครื่องผู้ทดสอบไปยังปลายทางผ่านเครื่องกลาง, remote (`-R`) ทำกลับทาง คือเปิด port บนเครื่องกลางที่ forward มายังเครื่องผู้ทดสอบ
3. dynamic port forwarding (SOCKS proxy) มีข้อดีอย่างไรเทียบกับ forward ทีละ port — **เฉลย** เปิดครั้งเดียวแล้วส่ง traffic ผ่าน tunnel ไปยังปลายทางได้หลายจุด ไม่ต้องตั้ง forward ใหม่ทุกครั้งที่เปลี่ยนปลายทาง
4. pivoting สำเร็จง่ายบอกอะไรเกี่ยวกับ network segmentation — **เฉลย** แสดงว่า segmentation ไม่แน่นพอ เช่น firewall เปิดกว้างเกินไประหว่างโซน หรือมีการใช้ credential ซ้ำข้ามโซน
5. jump host/bastion host ช่วยอะไรในการป้องกัน lateral movement — **เฉลย** บังคับให้การเข้าถึงเครือข่ายภายในทุกครั้งผ่านจุดเดียวที่ตรวจสอบและบันทึก log ได้ ลดจุดเข้าถึงที่ควบคุมไม่ได้
