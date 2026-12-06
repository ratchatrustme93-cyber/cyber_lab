---
id: B7-05
title: GPO ด้านความปลอดภัย
minutes: 30
sources:
  - "เขียนโดยผู้เขียนหลักสูตรจากความรู้ทั่วไปและเอกสารสาธารณะของ Microsoft (Group Policy, Security Baselines, CIS Benchmarks สำหรับ Windows) · ไม่มี AD/Windows จริงในแล็บนี้ ผมไม่ได้สร้างหรือทดสอบ GPO ใดๆ ชื่อ policy และเส้นทางเมนูต้องตรวจกับเวอร์ชัน Windows ที่ใช้ · ต่อยอด B7-01, B7-04"
glossary:
  - { en: "Group Policy Object", say: "กรุ๊ป พอลิซี ออบเจ็กต์", th: "ชุดนโยบายที่ AD ใช้กำหนดค่าเครื่อง/ผู้ใช้จากส่วนกลาง (GPO)", ex: "Link the GPO to the OU." }
  - { en: "OU", say: "โอยู", th: "Organizational Unit กลุ่มย่อยใน AD ที่ผูก GPO ได้", ex: "Put servers in their own OU." }
  - { en: "security baseline", say: "ซีเคียวริตี เบสไลน์", th: "ชุดค่าตั้งความปลอดภัยมาตรฐาน", ex: "Start from a security baseline." }
  - { en: "inheritance", say: "อินเฮอริแทนซ์", th: "การที่นโยบายส่งต่อจาก OU แม่ลงลูก", ex: "Policies follow inheritance." }
  - { en: "AppLocker / WDAC", say: "แอปล็อกเกอร์ / ดับเบิลยูดีเอซี", th: "กลไกจำกัดว่าโปรแกรมใดรันได้", ex: "Use WDAC to allow only signed apps." }
  - { en: "SYSVOL", say: "ซิสโวล", th: "โฟลเดอร์บน DC ที่เก็บไฟล์ GPO และสคริปต์", ex: "Never store passwords in SYSVOL." }
  - { en: "gpresult", say: "จีพีรีซัลต์", th: "คำสั่งดูว่าเครื่องนี้ได้รับ GPO อะไรบ้าง", ex: "Run gpresult to verify." }
---

> แนวคิดและแนวปฏิบัติ ไม่ได้ทดสอบกับ AD จริง ตรวจชื่อ policy กับเวอร์ชันที่ใช้ และทดสอบกับ OU ทดลองก่อน GPO ผิดพลาดกระทบทั้งองค์กร

## GPO คืออะไร

GPO คือวิธีที่ AD **ตั้งค่าความปลอดภัยให้หลายร้อยเครื่องพร้อมกัน** ผูกกับ **Site / Domain / OU** (ลำดับการใช้: Local → Site → Domain → OU ตัวหลังชนะเมื่อขัดแย้ง ยกเว้น Enforced) ข้อดีคือสม่ำเสมอ ข้อเสียคือผิดครั้งเดียวกระทบทั้งหมด และ **ผู้ที่แก้ GPO ได้ = ควบคุมทุกเครื่องที่ GPO นั้นครอบ** จึงเป็นเป้าสำคัญ (Tier 0, B7-04)

## หมวด GPO ความปลอดภัยที่ควรมี
| หมวด | ตัวอย่างการตั้งค่า | ปัญหาที่ป้องกัน |
|---|---|---|
| **Advanced Audit Policy** | Logon/Logoff, Account Management, Process Creation + command line, Kerberos Service Ticket, Directory Service Changes | ให้มี log ตามบท B7-01 |
| **ขนาด/การเก็บ Event Log** | Security log ใหญ่พอ (เช่น 1 GB+ ตามปริมาณ) ส่งต่อเข้า SIEM | log ทับเร็ว/ถูกลบ (B2-07) |
| **นโยบายรหัสผ่าน/ล็อกบัญชี** | ยาวขั้นต่ำ 12-14+, lockout threshold สมเหตุผล | brute force, spray (ระวัง lockout DoS) |
| **User Rights Assignment** | Deny log on locally/through RDP สำหรับบัญชี tier สูงบนเครื่อง tier ต่ำ | tiering (B7-04) |
| **Security Options** | จำกัด NTLM, SMB signing, LDAP signing, ปิดแคชข้อมูลรับรอง | relay, PtH |
| **Windows Defender Firewall** | เปิดทุก profile, บล็อก inbound โดยปริยาย, จำกัด RDP/SMB ระหว่างเวิร์กสเตชัน | lateral movement |
| **Windows Defender/ASR** | เปิด real-time, Attack Surface Reduction rules (ทดสอบโหมด audit ก่อน) | มัลแวร์/แมโคร |
| **PowerShell** | Script block + module + transcription logging (B7-06), Constrained Language Mode ตามความเหมาะสม | ซ่อนคำสั่ง |
| **Application control** | AppLocker/WDAC จำกัดโปรแกรมที่รันได้ | มัลแวร์ที่ไม่รู้จัก |
| **Remote Desktop** | ต้อง NLA, MFA/Gateway, จำกัดกลุ่มที่ใช้ RDP, ตั้งเวลา idle | RDP brute force (A5) |
| **LAPS** | เปิดและกำหนดความยาว/รอบ | แอดมินท้องถิ่นรหัสซ้ำ |
| **Removable media/Autorun** | ปิด autorun, จำกัด USB ตามความเสี่ยง | มัลแวร์ผ่าน USB |
| **Windows Update** | กำหนดวงแหวนอัปเดต | ช่องโหว่ที่รู้แล้ว |

## เริ่มจาก baseline ไม่ใช่เริ่มจากศูนย์
ใช้ **Microsoft Security Baselines** (ผ่าน Security Compliance Toolkit) หรือ **CIS Benchmarks** เป็นต้นแบบ แล้ว **ทดสอบ → ปรับ → บันทึกส่วนที่เบี่ยงและเหตุผล** (เหมือน B1-01 ฝั่ง Linux) · อย่าเปิดทุกอย่างพร้อมกัน เพราะแอปเก่าอาจพัง (โดยเฉพาะ SMB/NTLM/LDAP signing) ใช้โหมด audit/OU ทดลอง/ทยอย

## กระบวนการเปลี่ยน GPO อย่างปลอดภัย
1. **สร้างในสภาพแวดล้อมทดสอบหรือ OU ทดลอง** (ตั้ง security filtering กลุ่มทดสอบ)
2. **ตรวจผลด้วย `gpresult /r` (หรือ `/h report.html`) และ Group Policy Modeling/Results** ดูว่าเครื่องได้นโยบายจริงหรือไม่ และ "Winning GPO" ของแต่ละค่า
3. **ทดสอบแอปสำคัญ** (ล็อกอิน แชร์ พิมพ์ ระบบเก่า)
4. **ปล่อยเป็นกลุ่ม** (pilot → ทั้งหมด) และมีแผนย้อนกลับ (**สำรอง GPO** ก่อนแก้)
5. **บันทึกการเปลี่ยน** (ใคร/อะไร/ทำไม) และตั้งแจ้งเตือนเมื่อ GPO ถูกแก้ (Event 5136 ถ้าเปิด Directory Service Changes, 4739 สำหรับการเปลี่ยนนโยบายโดเมน) (ตรวจ Event ID กับเอกสาร)
(คำสั่ง `gpresult` และชื่อ event ตามเอกสาร Microsoft ยังไม่ได้รันที่นี่)

## ความเสี่ยงเฉพาะของ GPO
- **ผู้ที่แก้ GPO ได้:** จำกัดสิทธิ์ Edit/Modify ให้ทีมน้อยที่สุด; ตรวจ ACL ของ GPO และ OU เป็นรอบ
- **ห้ามเก็บรหัสผ่านใน GPO/สคริปต์ใน SYSVOL:** ใครก็ในโดเมนอ่าน SYSVOL ได้ (การตั้งรหัสผ่านผ่าน Group Policy Preferences แบบเก่าเป็นช่องโหว่ที่รู้จักและถูกปิดแล้ว ตรวจให้แน่ใจว่าไม่มีตกค้างใน SYSVOL ของคุณ)
- **GPO ที่ผูกกับ OU ของ DC:** กระทบ Tier 0 ทันที ตรวจเข้มที่สุด
- **การใช้ GPO เป็นเครื่องมือโจมตี:** ผู้โจมตีที่ได้สิทธิ์แก้ GPO ใช้เผยแพร่มัลแวร์/ransomware ทั่วองค์กร → แจ้งเตือนการแก้ GPO, แยกสิทธิ์, สำรอง
- **สืบทอด/ขัดแย้ง:** นโยบายที่ "ดูเหมือนตั้งแล้ว" แต่ไม่ถูกใช้ (โดนทับ, security filtering, WMI filter, replication ล้าหลัง) → ตรวจผลจริงบนเครื่อง ไม่ใช่ดูจากหน้าจัดการ

## ตรวจว่า GPO ทำงานจริง (verification เหมือน audit ของ Linux B1-09)
ทุกค่าที่ตั้ง ต้องมีวิธีตรวจ: เช่น "SMB signing บังคับ" ตรวจจากคำสั่ง/รีจิสทรีบนเครื่องตัวอย่าง "Audit Process Creation" ตรวจว่ามี 4688 พร้อม command line จริงใน SIEM · สร้าง **เช็กลิสต์ GPO ↔ วิธีตรวจ ↔ เจ้าของ ↔ วันทบทวน**

## มุมมอง Security
- **Blue:** GPO คือ "เครื่องมือบังคับใช้นโยบายระดับองค์กร" และ "เป้าหมายยึดอันดับต้น" ใช้ให้เข้มแต่ควบคุมสิทธิ์และเปลี่ยนแปลงอย่างมีระเบียบ
- **Red (lab ตัวเอง):** ใน AD lab ของตัวเอง ลองดูว่านโยบายใดทำให้เทคนิคที่ฝึกใช้ไม่ได้ผล และเส้นทางใดยังเหลือ (D2) เพื่อจัดลำดับ GPO ที่คุ้มค่า

## ลองทำ
1. เลือก 10 ค่าจากตารางข้างบนแล้วเขียนวิธีตรวจว่าเครื่องได้รับจริง (คำสั่ง/Event/รีจิสทรี) โดยตรวจกับเอกสาร
2. วางผัง OU ของบริษัทสมมติ (DC, Servers, Workstations, Admins) และระบุ GPO ที่ผูกแต่ละ OU พร้อมเหตุผล
3. เขียนแผนปล่อย GPO "บังคับ SMB signing" 3 ขั้น พร้อมวิธีย้อนกลับ
4. ออกแบบการแจ้งเตือนเมื่อ GPO ถูกแก้ (ฟิลด์, กฎ, ใครรับ)

## ทดสอบตัวเอง
1. ลำดับการใช้ GPO เป็นอย่างไร — **เฉลย** Local → Site → Domain → OU (ตัวหลังชนะเมื่อขัดแย้ง ยกเว้น Enforced)
2. ทำไมไม่เก็บรหัสผ่านใน SYSVOL — **เฉลย** ผู้ใช้โดเมนอ่านได้ทุกคน
3. ก่อนปล่อย GPO ใหม่ควรทำอะไร — **เฉลย** ทดสอบใน OU ทดลอง ตรวจด้วย gpresult สำรอง GPO ปล่อยเป็นกลุ่ม มีแผนย้อนกลับ
4. ทำไมสิทธิ์แก้ GPO ต้องจำกัด — **เฉลย** ผู้แก้ได้ควบคุมทุกเครื่องที่ GPO ครอบ รวมถึงใช้ปล่อยมัลแวร์ทั่วองค์กร
5. ทำไมต้องตรวจผลจริงบนเครื่อง — **เฉลย** นโยบายอาจไม่ถูกใช้เพราะการทับ/ฟิลเตอร์/การจำลองล่าช้า
