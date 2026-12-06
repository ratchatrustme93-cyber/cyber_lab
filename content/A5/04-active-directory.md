---
id: A5-04
title: Active Directory — domain, OU, GPO
minutes: 35
lab: A5-L01
sources:
  - "ไม่มีในหนังสือ PDF ที่มี — เขียนจากความรู้ทั่วไปของผู้เขียนหลักสูตร (ตรวจกับ Microsoft Learn: Active Directory Domain Services, Group Policy)"
glossary:
  - { en: "domain controller (DC)", say: "โดเมน คอนโทรลเลอร์", th: "เซิร์ฟเวอร์ที่ถือฐานข้อมูล AD และยืนยันตัวตน", ex: "Protect the domain controller." }
  - { en: "forest / domain", say: "ฟอเรสต์ / โดเมน", th: "ขอบเขตของ AD (ฟอเรสต์ = กลุ่มโดเมน)", ex: "The forest has two domains." }
  - { en: "organizational unit (OU)", say: "ออร์กาไนเซชันนัล ยูนิต", th: "โฟลเดอร์จัดกลุ่มวัตถุใน AD", ex: "Put laptops in an OU." }
  - { en: "group policy (GPO)", say: "กรุ๊ป พอลิซี", th: "นโยบายตั้งค่าเครื่อง/ผู้ใช้จากส่วนกลาง", ex: "Apply a GPO to the OU." }
  - { en: "NTDS.dit", say: "เอ็นทีดีเอส ดอต ดิต", th: "ไฟล์ฐานข้อมูล AD (มีแฮชรหัสผ่านทุกบัญชี)", ex: "NTDS.dit is a crown jewel." }
  - { en: "domain admin", say: "โดเมน แอดมิน", th: "กลุ่มที่คุมทั้งโดเมน", ex: "Limit domain admins." }
  - { en: "lateral movement", say: "แลเทอรัล มูฟเมนต์", th: "การขยับจากเครื่องหนึ่งไปอีกเครื่อง", ex: "Detect lateral movement." }
---

> เขียนจากความรู้ทั่วไป ไม่มีใน PDF ตรวจกับ Microsoft Learn · ทดลองใน **โดเมนแล็บของคุณเอง** (Windows Server VM) เท่านั้น ห้ามแตะ AD ขององค์กรโดยไม่ได้รับอนุญาตเป็นลายลักษณ์อักษร

## AD คืออะไร

Active Directory Domain Services (AD DS) คือ **สมุดรายชื่อกลาง + ระบบยืนยันตัวตน** ขององค์กร: ผู้ใช้, กลุ่ม, คอมพิวเตอร์, นโยบาย อยู่ในที่เดียว ผู้ใช้ login ครั้งเดียวเข้าได้ทุกเครื่อง/แชร์ที่มีสิทธิ์ (SSO) ข้อดีด้านบริหาร = ข้อได้เปรียบของผู้โจมตี: **ยึด AD ได้ = ยึดทั้งองค์กร**

## โครงสร้าง
- **Domain controller (DC):** เซิร์ฟเวอร์ที่เก็บฐานข้อมูล (`NTDS.dit`) และให้บริการ Kerberos/LDAP/DNS ควรมีหลายตัว
- **Domain** (`corp.example.test`) ขอบเขตการบริหารและยืนยันตัวตน · **Forest** กลุ่มโดเมนที่เชื่อใจกัน · **Trust** ความเชื่อใจระหว่างโดเมน/ฟอเรสต์
- **Objects:** user, computer, group, OU, GPO · **OU** จัดกลุ่มเพื่อมอบหมายสิทธิ์/ผูก GPO
- **Schema** กำหนดชนิดวัตถุ · **Global Catalog** ดัชนีค้นหาข้ามโดเมน
- **DNS** สำคัญมาก: เครื่องหา DC ผ่าน DNS (เทียบ A3-04)

กลุ่มสิทธิ์สูง (ต้องเฝ้าที่สุด): **Domain Admins**, **Enterprise Admins**, **Schema Admins**, **Administrators**(โดเมน), **Account Operators**, **Backup Operators**, **Server Operators**

## Group Policy (GPO)
GPO = ชุดการตั้งค่าที่ผูกกับ site/domain/OU ใช้กับเครื่องหรือผู้ใช้ เช่น นโยบายรหัสผ่าน, ล็อกบัญชี, ปิด USB, เปิด audit, ตั้ง PowerShell logging (A5-02), ไฟร์วอลล์, จำกัดโปรแกรมที่รันได้ ลำดับการใช้: **Local → Site → Domain → OU** (หลังทับก่อน) · `gpupdate /force`, `gpresult /r`
**ความเสี่ยง:** ผู้ที่แก้ GPO ได้ = สั่งทุกเครื่องในขอบเขตได้ (ผู้โจมตีใช้แจกมัลแวร์/ปิด AV) → ตรวจสิทธิ์แก้ GPO และตรวจ event 5136 (แก้วัตถุ AD)

## Authentication ใน AD (ภาพรวม — รายละเอียดบท A5-05)
ผู้ใช้ login → ยืนยันกับ DC ด้วย **Kerberos** (ค่าเริ่มต้น) หรือ **NTLM** (สำรอง) → ได้ตั๋วไปใช้กับ service ต่างๆ

## ข้อมูลที่เก็บและความเสี่ยง
- **NTDS.dit** มีแฮชของทุกบัญชี → ผู้โจมตีที่ได้สิทธิ์ DC ขโมยไปแคร็กนอกเครื่อง (T1003.003); ตรวจ: process แปลกเข้าไฟล์นี้, การสร้าง shadow copy (`vssadmin`, `ntdsutil`)
- **SYSVOL** แชร์ที่เก็บ GPO/สคริปต์ — ห้ามใส่รหัสผ่านในสคริปต์หรือ GPP เก่า (เข้ารหัสด้วยกุญแจที่ Microsoft เปิดเผย = ใครก็ถอดได้)
- **สิทธิ์ที่ตั้งผิด (misconfiguration)** คือช่องโหว่หลัก: บัญชีธรรมดามีสิทธิ์แก้กลุ่ม, delegated สิทธิ์เกิน, service account รหัสอ่อน/แอดมินเกินจำเป็น

## เทคนิคโจมตี AD ที่ต้องรู้ชื่อ (เพื่อการตรวจจับ — ฝึกใน lab ตัวเองเท่านั้น)
| เทคนิค | แนวคิดสั้นๆ | จับได้จาก |
|---|---|---|
| Password spraying | ลองรหัสเดียวกับหลายบัญชี หลบการล็อกบัญชี (T1110.003) | 4625/4771 หลายบัญชีจาก IP เดียว ช่วงสั้น |
| Kerberoasting | ขอตั๋วของ service account แล้วแคร็กรหัสนอกเครื่อง (T1558.003) | 4769 จำนวนมาก encryption type 0x17 |
| AS-REP roasting | บัญชีที่ปิด pre-auth (T1558.004) | 4768 ผิดปกติ |
| Pass-the-hash | ใช้แฮช NTLM แทนรหัส (T1550.002) | 4624 type 3 NTLM แปลก |
| DCSync | แกล้งเป็น DC ขอจำลองแฮช (T1003.006) | 4662 + การจำลองจากเครื่องที่ไม่ใช่ DC |
| Golden ticket | ปลอมตั๋ว Kerberos ด้วยกุญแจ krbtgt (T1558.001) | ตั๋วอายุผิดปกติ ไม่มี 4768 ตรงกัน |
| Lateral movement | PsExec/WMI/WinRM/RDP ไปเครื่องอื่น | 4624 type 3/10 + 7045 + 4688 |
อ่านชื่อและร่องรอย **ไม่ใช่สูตรโจมตี** — การลงมือจริงทำใน AD แล็บของคุณเองในโมดูล C เท่านั้น

## แนวป้องกัน (tiering + hygiene)
1. **Tier model:** แยกบัญชี/เครื่องผู้ดูแล DC (Tier 0) ออกจากเครื่องผู้ใช้ — Domain Admin ไม่ควร login เครื่องผู้ใช้ทั่วไป
2. ลดจำนวนสมาชิกกลุ่มสิทธิ์สูง ตรวจเป็นระยะ · **Protected Users** group · **LAPS**
3. รหัสผ่าน service account ยาวมาก (หรือ **gMSA**) กัน Kerberoasting
4. นโยบายรหัสผ่านยาว + MFA · ปิด NTLM เท่าที่ทำได้ · เปิด **SMB signing**
5. เปิด audit ที่ DC (บัญชี, Kerberos, การเปลี่ยนแปลง AD) ส่ง log ไปเก็บส่วนกลาง
6. สำรอง DC และทดสอบกู้ · เฝ้า **krbtgt** (หมุนรหัสสองครั้งหลังเหตุร้าย)
7. ใช้เครื่องมือตรวจสุขภาพ AD (เช่น PingCastle, BloodHound ในการประเมินที่ได้รับอนุญาต)

## ตัวอย่างข้อมูลใน AD (ภาพให้เห็น)
```
corp.example.test
 ├─ OU=Staff
 │   ├─ OU=Finance  (user: malee, anan · GPO: Finance-Lockdown)
 │   └─ OU=IT       (user: it-admin · GPO: IT-Logging)
 ├─ OU=Servers      (computer: WIN-FS01, WIN-DB01 · GPO: Server-Baseline)
 ├─ OU=Workstations (computer: PC-001..PC-120 · GPO: Workstation-Baseline)
 └─ CN=Users        (Domain Admins, Domain Users, ...)
```
หลักออกแบบ OU: **จัดตามการบริหาร ไม่ใช่ตามผังองค์กรอย่างเดียว** (GPO และสิทธิ์ผูกกับ OU) · แยก OU ของเครื่องกับผู้ใช้ · แยกบัญชีผู้ดูแลไว้ OU เฉพาะที่เข้มงวด

## คำสั่งสำรวจ AD (อ่านอย่างเดียว — ใน AD แล็บของคุณเอง)
```powershell
Get-ADUser -Filter * -Properties LastLogonDate,Enabled | Select Name,Enabled,LastLogonDate
Get-ADGroupMember "Domain Admins" -Recursive | Select Name,SamAccountName
Get-ADComputer -Filter * -Properties OperatingSystem | Select Name,OperatingSystem
Get-ADUser -Filter {ServicePrincipalName -like "*"} -Properties ServicePrincipalName   # บัญชีที่มี SPN
Get-GPO -All | Select DisplayName,GpoStatus
```
(ต้องมีโมดูล ActiveDirectory จาก RSAT) · ฝั่ง Blue ใช้ตรวจ hygiene สม่ำเสมอ: บัญชีที่ไม่ได้ login นาน, สมาชิก Domain Admins ที่เกิน, OS เก่า, บัญชีที่มี SPN รหัสอ่อน

## เช็กลิสต์ AD hygiene รายเดือน
- [ ] สมาชิก Domain/Enterprise/Schema Admins ตรงกับรายชื่อที่อนุมัติ
- [ ] บัญชีที่ไม่ได้ login > 90 วัน ถูกปิด (ไม่ลบทันที)
- [ ] ไม่มีบัญชีที่ "รหัสผ่านไม่หมดอายุ" นอกจาก service ที่จำเป็น (ควรเป็น gMSA)
- [ ] ไม่มีเครื่อง Windows รุ่นหมดอายุ (เช่น Server 2008) ในโดเมน
- [ ] GPO มี baseline ครบ (audit, PowerShell logging, ไฟร์วอลล์) และรายการแก้ไขถูกตรวจสอบ
- [ ] DC สำรองข้อมูลและกู้คืนทดสอบแล้ว · log DC ส่งไปส่วนกลาง
- [ ] ปิด SMBv1, ตั้ง SMB/LDAP signing

## เหตุการณ์ใน AD ที่ต้องเฝ้า (ที่ DC)
| ID | ความหมาย |
|---|---|
| 4728 / 4756 | เพิ่มสมาชิกกลุ่มโดเมน (โดยเฉพาะ Domain Admins) |
| 4662 | เข้าถึง object AD (DCSync เจอสิทธิ์ replicate) |
| 5136 / 5137 / 5141 | แก้ / สร้าง / ลบวัตถุ AD |
| 4741 / 4742 | สร้าง/แก้บัญชีเครื่อง |
| 4794 | ตั้ง DSRM password |
| 4765 / 4766 | SID History |

## มุมมอง Security
- **Blue:** รู้ว่า "ปกติ" ของ AD คือ อะไร (ใครอยู่กลุ่มใด, เครื่องไหน login ที่ไหน) เพื่อเห็นความเบี่ยงเบน
- **Red:** เส้นทางโจมตีทั่วไป = ยึดเครื่องผู้ใช้ → ขโมยข้อมูลยืนยัน → ขยับข้างเคียง → ถึง Domain Admin → ยึด DC; BloodHound แสดงเส้นทางนี้เป็นกราฟ (ใช้กับ lab/การประเมินที่อนุญาต)

## ลองทำ
- ในแล็บ A5-L01 เป็นเครื่องเดี่ยว (ไม่ใช่ DC) ลองตอบ: ถ้า `it-admin` เป็นบัญชีโดเมน ผลกระทบต่างอย่างไร (คำตอบ: ผู้โจมตีขยับไปเครื่องอื่นได้ ต้องหมุนรหัสบัญชีใน AD และตรวจ DC)
- ตั้ง AD แล็บ (Windows Server evaluation บน VM ที่แยกเครือข่าย) ตามโมดูล A8 แล้วสร้าง OU, ผู้ใช้, GPO ที่เปิด PowerShell logging

## ทดสอบตัวเอง
1. DC ทำหน้าที่อะไร — **เฉลย** เก็บฐานข้อมูล AD และยืนยันตัวตน (Kerberos/LDAP)
2. ทำไม NTDS.dit สำคัญต่อผู้โจมตี — **เฉลย** มีแฮชรหัสผ่านทุกบัญชี
3. GPO ผูกที่ไหนได้บ้าง — **เฉลย** site, domain, OU
4. Kerberoasting ตั้งเป้าที่ใด — **เฉลย** ตั๋ว service account (รหัสอ่อนถูกแคร็กนอกเครื่อง)
5. Tier model ช่วยอะไร — **เฉลย** กันข้อมูลยืนยันตัวตนผู้ดูแลระดับสูงรั่วไปเครื่องที่เสี่ยง
