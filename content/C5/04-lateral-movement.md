---
id: C5-04
title: "Lateral movement"
minutes: 30
sources:
  - "ไม่มีในหนังสือ PDF ที่มี — เขียนจากความรู้ทั่วไปของผู้เขียนหลักสูตร (ตรวจกับเอกสาร Microsoft Learn และ MITRE ATT&CK) เชิงแนวคิดและการป้องกัน ไม่ได้รันจริงเพราะเครื่องนี้ไม่มี Windows AD lab ฝึกในโดเมนแล็บของตัวเองที่แยกเครือข่ายเท่านั้น ห้ามแตะ AD ขององค์กรโดยไม่ได้รับอนุญาตเป็นลายลักษณ์อักษร Event ID และชื่อ attribute ควรตรวจกับเอกสารทางการอีกครั้ง"
glossary:
  - { en: "lateral movement", say: "แลเทอรัล มูฟเมนต์", th: "การขยับจากเครื่องที่ยึดได้ไปยังเครื่องอื่นในเครือข่าย เพื่อไปให้ถึงเป้าหมาย", ex: "Lateral movement uses legitimate admin tools." }
  - { en: "living off the land", say: "ลิฟวิ่ง ออฟ เดอะ แลนด์", th: "ใช้เครื่องมือที่มีอยู่ในระบบอยู่แล้วแทนมัลแวร์ เพื่อกลมกลืนกับงานปกติ", ex: "Living off the land makes detection harder." }
  - { en: "remote service", say: "รีโมท เซอร์วิส", th: "บริการที่เปิดให้ควบคุมเครื่องจากระยะไกล เช่น RDP, SMB, WinRM", ex: "WinRM is a remote service for administration." }
  - { en: "tiered administration", say: "เทียร์ แอดมินนิสเตรชัน", th: "แยกระดับบัญชีผู้ดูแล (DC / เซิร์ฟเวอร์ / เครื่องผู้ใช้) ไม่ให้ข้ามชั้นกัน", ex: "Tiered administration limits credential exposure." }
  - { en: "choke point", say: "โชค พอยท์", th: "จุดคอขวดที่ทราฟฟิกต้องผ่าน เหมาะวางการตรวจจับ/กั้น", ex: "Segmentation creates choke points for monitoring." }
---

## หลักคิด
เมื่อยึดเครื่องแรกได้ (workstation ของพนักงาน) เป้าหมายจริงมักอยู่ที่อื่น (file server, DC) การเคลื่อนไปเครื่องอื่นด้วย **ข้อมูลรับรองที่ได้มา** (C5-02/03) เรียกว่า lateral movement สิ่งสำคัญสำหรับ Blue: **มันใช้ช่องทางบริหารปกติ** (RDP, SMB, WinRM, scheduled task, WMI) จึงแยกจากงาน admin จริงยาก ต้องดูบริบท: ใคร จากไหน ไปไหน เวลาใด

## ช่องทางที่พบบ่อย (ระดับแนวคิด) และร่องรอย
| ช่องทาง | ใช้ทำอะไร | ร่องรอยหลัก |
|---|---|---|
| RDP (3389) | ได้หน้าจอเต็มบนเครื่องเป้าหมาย | 4624 type 10 (RemoteInteractive), 4778/4779 |
| SMB admin share (C$, ADMIN$) | คัดลอกไฟล์/สั่งงานผ่าน service | 5140/5145 การเข้าถึง share, 7045 (service ใหม่) |
| WinRM / PowerShell remoting (5985/5986) | สั่งคำสั่งระยะไกล | 4624 type 3, PowerShell logging 4103/4104 |
| Scheduled task ระยะไกล | รันงานบนเครื่องอื่น | 4698 (task ใหม่), 4624 type 3 |
| WMI / DCOM | รันคำสั่งระยะไกลแบบไม่ทิ้งไฟล์ | process ลูกของ WmiPrvSE.exe ใน Sysmon (Event 1) |
| SSH (Linux/Win ใหม่) | เข้าเครื่อง | auth.log / OpenSSH operational log |

**ความจริงสำคัญ:** logon type 3 เกิดทุกวันเป็นพันๆ ครั้ง ตัวเดียวไม่บอกอะไร ต้องดู **แพตเทิร์น** เช่น workstation ของพนักงานฝ่ายขายเริ่ม login ไปหา 20 เครื่องใน 5 นาที ซึ่งปกติไม่เคยทำ

## การตรวจจับที่ได้ผล
1. **Baseline ของ "ใครไปไหน":** สร้างตาราง (ผู้ใช้, เครื่องต้นทาง, เครื่องปลายทาง) จาก 30 วันที่ผ่านมา แล้วแจ้งคู่ใหม่ โดยเฉพาะบัญชี admin และเครื่องต้นทางที่เป็น workstation (เทคนิคเดียวกับ beacon/baseline ใน B3, B6)
2. **Fan-out:** เครื่องเดียว authenticate ไปหลายเครื่องในเวลาสั้น
3. **Admin share + service ใหม่:** 5145 ตามด้วย 7045 บนเครื่องปลายทางภายในไม่กี่วินาที
4. **บัญชีเกิน tier:** บัญชี Domain Admin login บน workstation = ผิดโมเดล tier ต้องแจ้งเตือนทันที
5. **Sysmon + command line logging:** บันทึกกระบวนการ ต้นตอ และ parent-child เช่น `WmiPrvSE.exe` → `cmd.exe`

## การป้องกันที่ลดพื้นที่ให้เคลื่อนที่
- **Tiered administration:** บัญชี Domain Admin ใช้ได้เฉพาะ DC (Tier 0) ไม่เคยแตะ workstation; ตั้งผ่าน "Deny log on" GPO
- **Host firewall:** workstation ไม่ควรรับ SMB/RDP/WinRM จาก workstation อื่น (client-to-client) เปิดเฉพาะจาก jump host/ระบบจัดการ
- **LAPS + ปิด local admin ซ้ำรหัส** (ตัดทางของ PtH)
- **Network segmentation:** แบ่ง VLAN ให้การเคลื่อนที่ผ่าน choke point ที่มี firewall และ log (เชื่อม B3)
- **Privileged Access Workstation (PAW)** และ **Just-in-time admin** ให้สิทธิ์ชั่วคราว
- **ปิดบริการที่ไม่ใช้:** SMBv1, WMI remote, WinRM บนเครื่องผู้ใช้
- **EDR + การตรวจพฤติกรรม** เพราะ signature จับเครื่องมือ admin ปกติไม่ได้

## ตัวอย่างการวิเคราะห์ (เชิงสมมติ)
เหตุการณ์: 02:10 บัญชี `helpdesk2` login (type 3, NTLM) จาก WS-114 ไป SRV-FILE01, 02:11 มี 5145 เข้า ADMIN$ แล้ว 7045 สร้าง service ชื่อสุ่ม, 02:12 login ต่อไป SRV-DB01 ทำซ้ำ
ข้อสังเกต: helpdesk ไม่เคยแตะ server ฝั่ง DB; เวลา 02:xx ผิดปกติ; ชื่อ service แบบสุ่ม; ลำดับ "share → service" เกิดซ้ำข้ามเครื่อง
การตอบสนอง: แยก WS-114 ออกจากเครือข่าย, reset รหัส helpdesk2 และ revoke session, ตามหา ทุกเครื่องที่บัญชีนี้ login ใน 24 ชม. (scope), ตรวจ service ที่ถูกสร้าง

## ลองทำ
1. ใน lab B7-L01 หา timeline ที่บัญชี helpdesk2 ขยับสิทธิ์ แล้ววาดเป็น chain (ต้นทาง → ปลายทาง → เหตุการณ์)
2. เขียน baseline query แบบ pseudo-SQL สำหรับ "คู่ (user, src, dst) ใหม่ใน 24 ชม."
3. ออกแบบ GPO ที่ห้าม Domain Admin login บน workstation โดยระบุตัวแปรและกลุ่มที่เกี่ยวข้อง

## ทดสอบตัวเอง
1. ทำไม lateral movement ตรวจจับยาก — **เฉลย** ใช้ช่องทางบริหารปกติและข้อมูลรับรองจริง แต่ละเหตุการณ์ดูไม่ผิดปกติเมื่อมองแยก ต้องดูแพตเทิร์นและบริบท
2. logon type 10 คืออะไร — **เฉลย** RemoteInteractive คือ login ผ่าน RDP
3. ลำดับ 5145 ตามด้วย 7045 บ่งอะไร — **เฉลย** มีการเข้า admin share แล้วสร้าง service บนเครื่องปลายทาง ซึ่งเป็นแพตเทิร์นของการรันคำสั่งระยะไกลผ่าน service
4. Tiered administration ลดความเสี่ยงอย่างไร — **เฉลย** ป้องกันไม่ให้ข้อมูลรับรองสิทธิ์สูงไปค้างบนเครื่องสิทธิ์ต่ำที่ถูกยึดง่าย
5. ทำไมต้องใช้ firewall ระหว่าง workstation ด้วยกัน — **เฉลย** ผู้ใช้ปกติไม่ต้องเชื่อมถึงกัน การปิดช่องทางนี้ตัดการเคลื่อนที่ข้างเคียงทั้งหมดและทำให้ทราฟฟิกผิดปกติเด่นขึ้น
