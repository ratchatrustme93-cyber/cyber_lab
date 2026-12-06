---
id: A5-03
title: ผู้ใช้ กลุ่ม และสิทธิ์ใน Windows (NTFS, UAC)
minutes: 30
lab: A5-L01
sources:
  - "ไม่มีในหนังสือ PDF ที่มี — เขียนจากความรู้ทั่วไปของผู้เขียนหลักสูตร (ตรวจกับ Microsoft Learn: access control, UAC, NTFS permissions) · เทียบกับ A1-02 สิทธิ์ไฟล์ Linux"
glossary:
  - { en: "SID", say: "เอสไอดี", th: "รหัสประจำตัวของผู้ใช้/กลุ่มใน Windows (Security Identifier)", ex: "Each account has a SID." }
  - { en: "ACL / ACE", say: "เอซีแอล / เอซีอี", th: "รายการสิทธิ์ของวัตถุ / แต่ละบรรทัดในรายการ", ex: "The ACL has three ACEs." }
  - { en: "NTFS", say: "เอ็นทีเอฟเอส", th: "ระบบไฟล์ของ Windows ที่มีสิทธิ์ละเอียด", ex: "Set NTFS permissions on the folder." }
  - { en: "UAC", say: "ยูเอซี", th: "User Account Control — ถามยืนยันก่อนยกระดับสิทธิ์", ex: "UAC prompts for consent." }
  - { en: "least privilege", say: "ลีสต์ พริวิเลจ", th: "ให้สิทธิ์เท่าที่จำเป็นเท่านั้น", ex: "Apply least privilege." }
  - { en: "token", say: "โทเคน", th: "ข้อมูลสิทธิ์ที่ติดกับ process หลัง login", ex: "The process runs with an admin token." }
  - { en: "local administrator", say: "โลคัล แอดมินิสเตรเตอร์", th: "แอดมินประจำเครื่อง", ex: "Remove users from local administrators." }
---

> บทนี้เขียนจากความรู้ทั่วไป ไม่มีใน PDF ตรวจกับ Microsoft Learn ก่อนใช้งานจริง

## แนวคิด: Windows ใช้ SID ไม่ใช่ชื่อ

ทุกบัญชีและกลุ่มมี **SID** เช่น `S-1-5-21-...-1001` ชื่อเป็นแค่ป้ายที่แมปไปหา SID ตัวท้าย (RID) บอกชนิด: **500** = Administrator ในตัว, **501** = Guest, **512** = Domain Admins, **519** = Enterprise Admins (ในโดเมน) ผู้โจมตีเปลี่ยนชื่อบัญชีแอดมินได้ แต่ RID 500 ยังเป็นตัวเดิม

| Linux | Windows |
|---|---|
| UID/GID | SID |
| root (uid 0) | **SYSTEM** (สูงสุดในเครื่อง) และ Administrators |
| `/etc/passwd`, `/etc/shadow` | ฐานข้อมูล **SAM** (ท้องถิ่น) / **NTDS.dit** (โดเมน, บท A5-04) |
| rwx 3 ชุด | **ACL**: รายการ ACE ละเอียด (Allow/Deny ต่อผู้ใช้/กลุ่ม) |
| sudo | **UAC** + Run as administrator |

## บัญชีและกลุ่มที่ต้องรู้

- **Administrator (RID 500):** ควรปิดหรือเปลี่ยนชื่อ + รหัสผ่านไม่ซ้ำกันทุกเครื่อง (ใช้ LAPS)
- **SYSTEM**, **LocalService**, **NetworkService:** บัญชีของ service
- **กลุ่ม:** Administrators (แอดมินเครื่อง), Users, Remote Desktop Users (เข้า RDP ได้), Backup Operators (อ่านไฟล์ทุกอย่างผ่านสิทธิ์สำรอง = อันตราย), Power Users (เก่า)
```powershell
Get-LocalUser | Select Name,Enabled,LastLogon
Get-LocalGroupMember Administrators
whoami /all          # SID กลุ่ม และ privileges ของ token ปัจจุบัน
net user             # รายชื่อบัญชีท้องถิ่น (cmd เดิม)
```
**ตรวจเหตุการณ์:** **4720** สร้างบัญชี · **4722** เปิดใช้ · **4724/4723** ตั้ง/เปลี่ยนรหัส · **4732** เพิ่มเข้ากลุ่มท้องถิ่น · **4728/4756** เพิ่มเข้ากลุ่มโดเมน · ในแล็บ A5-L01 ผู้โจมตีสร้าง `support01` แล้วใส่กลุ่ม Administrators = *persistence ด้วยบัญชี* (T1136)

## NTFS permissions

สิทธิ์พื้นฐาน: Full control, Modify, Read & execute, List folder contents, Read, Write และสิทธิ์พิเศษละเอียดกว่า สิทธิ์ **สืบทอด (inherit)** จากโฟลเดอร์แม่ **Deny ชนะ Allow เสมอ**
```powershell
Get-Acl C:\Data | Format-List
icacls C:\Data                  # ดู ACL (cmd)
icacls C:\Data /grant "Sales:(OI)(CI)R"   # ให้ Sales อ่านได้ ทั้งโฟลเดอร์ย่อย (ทดลองใน VM เท่านั้น)
```
สัญญาณอันตราย: `Everyone:(F)` หรือ `Users:(M)` บนโฟลเดอร์โปรแกรม/service = ผู้ใช้ทั่วไปแก้ไฟล์ที่ SYSTEM รันได้ → ยกระดับสิทธิ์ (ดู unquoted path ใน A5-01) · **Share permission** ของโฟลเดอร์แชร์ทับซ้อนกับ NTFS — ผลจริงคือส่วนที่เข้มงวดกว่า

## UAC

แอดมินที่ login ได้ **สอง token**: token ปกติ (สิทธิ์ผู้ใช้) และ token เต็ม (สิทธิ์แอดมิน) UAC ถามยืนยันก่อนใช้ token เต็ม ระดับ **integrity**: Low < Medium < High < System UAC ช่วยลดความเสียหาย แต่ **ไม่ใช่ขอบเขตความปลอดภัยสมบูรณ์** (มีวิธีเลี่ยง UAC bypass ที่รู้จัก) บัญชีที่ไม่ใช่แอดมินเลยปลอดภัยกว่าเสมอ

## Privileges ที่ต้องเฝ้า
`SeDebugPrivilege` (อ่านหน่วยความจำ process อื่น รวม lsass) · `SeImpersonatePrivilege` (แอบอ้าง token — ต้นทางของเทคนิคยกระดับสิทธิ์จาก service ไป SYSTEM) · `SeBackupPrivilege` (อ่านไฟล์ข้าม ACL) · `SeLoadDriverPrivilege` · event **4672** = login ที่ได้สิทธิ์พิเศษ (ในแล็บ: it-admin ได้ 4672 ทันทีหลังเข้า RDP)

## Logon types (ใช้ตีความ 4624/4625)
| ชนิด | ความหมาย |
|---|---|
| 2 | Interactive (หน้าเครื่อง) |
| 3 | Network (แชร์ไฟล์, SMB) |
| 4 / 5 | Batch / Service |
| 7 | ปลดล็อกหน้าจอ |
| 10 | **RemoteInteractive (RDP)** |
| 9 | NewCredentials (runas /netonly) |
login type 10 จาก IP ภายนอก = สิ่งที่ต้องสงสัยทันที

## ตัวอย่างอ่าน ACL จริง (ฝึกตา)
```
C:\Data\HR  BUILTIN\Administrators:(OI)(CI)(F)
             NT AUTHORITY\SYSTEM:(OI)(CI)(F)
             CORP\HR-Staff:(OI)(CI)(M)
             CORP\Interns:(OI)(CI)(DENY)(W)
             Everyone:(RX)
```
อ่าน: แอดมินและ SYSTEM ทำได้ทุกอย่าง · HR-Staff แก้ไขได้ · Interns **ห้ามเขียน** (Deny ชนะ) · แต่บรรทัดสุดท้าย `Everyone:(RX)` ทำให้ **ทุกคนอ่านข้อมูล HR ได้** นี่คือช่องโหว่ที่เจอบ่อยที่สุดในแชร์ไฟล์ขององค์กร ตัวย่อ: F=Full, M=Modify, RX=Read&Execute, R=Read, W=Write · (OI)=สืบทอดไปไฟล์, (CI)=สืบทอดไปโฟลเดอร์ย่อย

## ช่องโหว่สิทธิ์ที่พบบ่อย (checklist ตรวจ)
| ปัญหา | ทำไมอันตราย | วิธีตรวจ |
|---|---|---|
| `Everyone`/`Authenticated Users` มีสิทธิ์เขียนบนแชร์ | ใครก็วางไฟล์/ไวรัสได้ | `icacls` / `Get-SmbShareAccess` |
| ผู้ใช้ทั่วไปเขียนในโฟลเดอร์ที่ service รัน | แทนที่ไฟล์ → ได้สิทธิ์ SYSTEM | `icacls "C:\Program Files\App"` |
| Unquoted service path + เขียนได้ | ดักรันไฟล์ของผู้โจมตี | `wmic service get name,pathname` |
| บัญชีแอดมินท้องถิ่นรหัสเดียวกันทั้งองค์กร | ยึดเครื่องเดียวได้ทุกเครื่อง | ใช้ LAPS |
| ผู้ใช้ทั่วไปอยู่ใน Administrators | มัลแวร์ได้สิทธิ์สูงทันที | `Get-LocalGroupMember Administrators` |
| Backup Operators/Server Operators มีคนเกิน | อ่านไฟล์ทุกอย่าง/แก้ service | ตรวจสมาชิกเป็นรอบ |
| รหัสผ่านไม่หมดอายุ + บัญชีเก่าไม่ปิด | บัญชีพนักงานที่ลาออกถูกใช้ | `Get-LocalUser` ดู LastLogon |

## เส้นทางยกระดับสิทธิ์ (Privilege Escalation) แบบภาพรวม
ผู้โจมตีที่ได้เครื่องในฐานะผู้ใช้ธรรมดามักหาทางไปแอดมิน/SYSTEM ด้วย: (1) service หรือ task ที่ตั้งค่าผิด (2) ไฟล์/คีย์ registry ที่เขียนได้ (3) รหัสผ่านที่ตกค้างในไฟล์/สคริปต์ (4) ช่องโหว่ที่ยังไม่ปะ (5) สิทธิ์เกิน เช่น SeImpersonate บน service ฝั่งป้องกัน: ปะระบบ, ตรวจ ACL ตามตารางด้านบน, ไม่เก็บรหัสผ่านในไฟล์, ใช้บัญชี service สิทธิ์ต่ำ, เฝ้า event 4672/4688 จากบัญชีที่ไม่ควรมีสิทธิ์นี้ (T1068, T1548)

## แนวป้องกัน
ลดสมาชิก Administrators (least privilege) · แยกบัญชีทำงานประจำกับบัญชีแอดมิน · **LAPS** (รหัสแอดมินท้องถิ่นไม่ซ้ำและหมุนเวียน) · ปิด RDP จากอินเทอร์เน็ต ใช้ VPN+MFA · นโยบายล็อกบัญชี · ตรวจกลุ่มสิทธิ์สูงเป็นระยะ · เปิด audit นโยบายบัญชี

## ลองทำ
1. ในแล็บ A5-L01 หา event 4672 และ 4732 แล้วอธิบายลำดับกับ 4624
2. บน VM: `whoami /all` ในหน้าต่างปกติ vs "Run as administrator" เทียบจำนวน privilege ที่เปิด
3. ตรวจสมาชิก Administrators ของ VM ว่ามีบัญชีที่ไม่คาดคิดไหม

## ทดสอบตัวเอง
1. SID ลงท้าย 500 คืออะไร — **เฉลย** Administrator ในตัว ต่อให้เปลี่ยนชื่อก็ยังเป็นตัวเดิม
2. Deny กับ Allow ใน ACL ใครชนะ — **เฉลย** Deny
3. LogonType 10 คืออะไร — **เฉลย** RDP
4. ทำไมไม่ควรพึ่ง UAC อย่างเดียว — **เฉลย** ไม่ใช่ขอบเขตความปลอดภัยสมบูรณ์ มีวิธีเลี่ยง
5. 4732 บอกอะไร — **เฉลย** มีบัญชีถูกเพิ่มเข้ากลุ่มท้องถิ่น (เช่น Administrators)
