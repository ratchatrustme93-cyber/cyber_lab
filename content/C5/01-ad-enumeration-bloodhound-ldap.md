---
id: C5-01
title: "Enumeration ของ AD: BloodHound และ LDAP"
minutes: 30
sources:
  - "ไม่มีในหนังสือ PDF ที่มี — เขียนจากความรู้ทั่วไปของผู้เขียนหลักสูตร (ตรวจกับเอกสารทางการของ BloodHound/SpecterOps และ Microsoft Learn: LDAP) ทดลองใน โดเมนแล็บของตัวเอง (Windows Server VM แยกเครือข่าย) เท่านั้น ห้ามแตะ AD ขององค์กรโดยไม่ได้รับอนุญาตเป็นลายลักษณ์อักษร ต่อยอดจาก A5-04 (AD domain/OU/GPO) เครื่องที่ใช้พัฒนาคอร์สนี้ไม่มี Windows AD lab จึงไม่มีการรันจริงประกอบบท"
glossary:
  - { en: "LDAP", say: "แอลแดป", th: "โปรโตคอลค้นหา/อ่านข้อมูลใน directory เช่น AD (user, group, computer)", ex: "Query LDAP to list all domain admins." }
  - { en: "BloodHound", say: "บลัดฮาวด์", th: "เครื่องมือเก็บข้อมูล AD แล้ววาดเป็นกราฟความสัมพันธ์สิทธิ์ หาเส้นทางไปสู่ Domain Admin", ex: "BloodHound found an attack path to Domain Admin." }
  - { en: "attack path", say: "แอทแทค พาธ", th: "ลำดับขั้นของสิทธิ์/ความสัมพันธ์ที่นำจากบัญชีทั่วไปไปสู่สิทธิ์สูงสุด", ex: "The shortest attack path went through three groups." }
  - { en: "SharpHound", say: "ชาร์พฮาวด์", th: "ตัวเก็บข้อมูล (collector) ของ BloodHound ที่รันบนเครื่องในโดเมนเพื่อดึงข้อมูลจาก AD", ex: "Run SharpHound to collect data before opening BloodHound." }
  - { en: "edge (BloodHound)", say: "เอดจ์", th: "เส้นเชื่อมในกราฟ BloodHound ที่แสดงความสัมพันธ์ เช่น 'MemberOf', 'AdminTo', 'HasSession'", ex: "The GenericAll edge means full control over that object." }
---

## ทวนจาก A5-04: AD คือ "สมุดรายชื่อ" ที่ค้นหาได้
A5-04 สอนว่า AD เก็บ user, group, computer, OU ไว้ในฐานข้อมูลกลาง **LDAP** คือโปรโตคอลมาตรฐานที่ใช้ **ค้นหา/อ่าน** ข้อมูลนี้ — ทุกเครื่องในโดเมนคุยกับ DC ด้วย LDAP อยู่แล้วเป็นปกติ (เช่นตอน login ค้นหาว่าผู้ใช้อยู่กลุ่มไหน) ซึ่งหมายความว่า **บัญชีผู้ใช้ทั่วไปเพียงบัญชีเดียว (แม้ไม่มีสิทธิ์พิเศษ) ก็ query ข้อมูลโครงสร้างทั้งโดเมนได้** — นี่คือจุดเริ่มต้นของการ enumerate AD

## LDAP query พื้นฐาน (แนวคิด)
```
ldapsearch -x -H ldap://dc01.corp.test -D "user@corp.test" -w '<password>' \
  -b "DC=corp,DC=test" "(objectClass=user)" sAMAccountName memberOf
```
คำสั่งนี้ (แนวคิด ไม่ได้รันจริงเพราะไม่มี AD lab) ค้นหาผู้ใช้ทุกคนในโดเมนพร้อมกลุ่มที่เป็นสมาชิก — สิ่งที่ enumerate ได้จาก LDAP โดยผู้ใช้ทั่วไป มักรวม: รายชื่อผู้ใช้ทั้งหมด, กลุ่ม (รวม Domain Admins), computer object, Group Policy, และ attribute อื่นๆ ที่ admin ลืมจำกัดสิทธิ์อ่าน

## BloodHound: เปลี่ยนข้อมูลดิบเป็น "แผนที่เส้นทางสู่ Domain Admin"
ข้อมูลจาก LDAP ดิบๆ อ่านด้วยตาแล้วหาความสัมพันธ์ซับซ้อนยาก (ใครเป็น local admin ของเครื่องไหน ใครมี session อยู่บนเครื่องไหน กลุ่มไหนซ้อนกลุ่มไหน) **BloodHound** แก้ปัญหานี้โดย:
1. **SharpHound** (ตัวเก็บข้อมูล) รันบนเครื่องในโดเมน ดึงข้อมูลผ่าน LDAP + เรียก API อื่น (เช่น ถาม local admin group ของแต่ละเครื่อง, session ที่ login อยู่)
2. ข้อมูลถูกแปลงเป็น **กราฟ**: node คือ user/group/computer, **edge** คือความสัมพันธ์ เช่น `MemberOf` (เป็นสมาชิกกลุ่ม), `AdminTo` (เป็น admin ของเครื่องนั้น), `HasSession` (มี session login อยู่), `GenericAll`/`WriteDacl` (มีสิทธิ์ควบคุมวัตถุนั้นเต็มรูปแบบ)
3. BloodHound คำนวณ **attack path** ที่สั้นที่สุดจากบัญชีที่มีอยู่ (เช่นบัญชีผู้ใช้ทั่วไปที่เพิ่งเจาะได้) ไปถึง Domain Admin โดยไล่ตาม edge เหล่านี้

## ทำไมนี่คือจุดเปลี่ยนสำคัญของการโจมตี AD
ก่อนมี BloodHound ผู้โจมตีต้องค้นหาเส้นทางยกสิทธิ์ด้วยมือ (เดา/ลองทีละขั้น) ซึ่งช้าและพลาดง่าย BloodHound ทำให้เห็น **ภาพรวมทั้งโดเมนในครั้งเดียว** และบ่อยครั้งเจอเส้นทางที่ admin ไม่เคยรู้ตัว เช่น "ผู้ใช้ทั่วไป A เป็นสมาชิกกลุ่ม B ซึ่งเป็น local admin ของเครื่อง C ที่มี session ของ Domain Admin login ทิ้งไว้" — ความสัมพันธ์ 3-4 ชั้นแบบนี้ admin มักมองไม่เห็นด้วยการตรวจมือทีละวัตถุ

## มุมมอง Security (Blue ใช้ BloodHound ตรวจตัวเองได้เหมือนกัน)
- **รัน BloodHound กับโดเมนตัวเองเป็นประจำ:** ทีม Blue ควรรัน SharpHound/BloodHound บนโดเมนขององค์กร (ด้วยสิทธิ์ที่ได้รับอนุญาต) เพื่อหาเส้นทางยกสิทธิ์ที่ซ่อนอยู่ **ก่อน** ผู้โจมตีเจอ แล้วตัด edge ที่ไม่จำเป็น (ลด group membership ที่ไม่ต้องใช้, จำกัด local admin, บังคับ logoff หลังงาน admin เสร็จเพื่อลด `HasSession`)
- **จำกัดสิทธิ์อ่าน LDAP ที่ไม่จำเป็น:** แม้ปิดไม่ได้ทั้งหมด (ผู้ใช้ปกติต้อง query บางส่วนเสมอ) แต่ attribute ที่อ่อนไหว (เช่น password ใน custom attribute ที่ตั้งผิดพลาด) ควรจำกัดสิทธิ์อ่านเฉพาะกลุ่มที่จำเป็น
- **ตรวจจับการ enumerate ขนาดใหญ่:** SharpHound สร้าง LDAP query จำนวนมากในเวลาสั้นจากเครื่องเดียว เป็นสัญญาณผิดปกติที่ log LDAP/Event ID ตรวจจับได้ (เทียบ pattern การตรวจ enumeration ใน C4-02/B6)

## มุมมอง Red (แนวคิด, lab โดเมนของตัวเองที่ได้รับอนุญาตเท่านั้น)
Enumeration คือขั้นแรกเสมอก่อนตัดสินใจว่าจะโจมตีต่อด้วยวิธีใด (password spraying C5-02, Kerberoasting C5-02, ACL abuse C5-05) — BloodHound ช่วยเลือก **เส้นทางที่สั้นที่สุดและเสี่ยงถูกจับได้น้อยที่สุด** แทนที่จะลองสุ่มไปเรื่อยๆ

## ลองทำ
1. วาดกราฟง่ายๆ บนกระดาษ: user A → member of group B → group B is AdminTo computer C → Domain Admin has session on computer C แล้วอธิบายว่าทำไมนี่คือ "attack path"
2. ค้นหา (อ่านเอกสาร ไม่ต้องรัน) ว่า edge ประเภท `GenericAll`, `WriteDacl`, `ForceChangePassword` ของ BloodHound หมายถึงสิทธิ์อะไรแต่ละแบบ
3. เขียน checklist 3 ข้อที่ทีม Blue ควรทำหลังรัน BloodHound กับโดเมนตัวเองแล้วเจอ attack path

## ทดสอบตัวเอง
1. ทำไมผู้ใช้ทั่วไปในโดเมน (ไม่มีสิทธิ์พิเศษ) สามารถ enumerate โครงสร้าง AD ได้มาก — **เฉลย** เพราะการ query LDAP พื้นฐานเป็นการทำงานปกติที่ทุกเครื่องในโดเมนต้องใช้ (เช่นตอน login) จึงเปิดให้ผู้ใช้ทั่วไป query ได้โดย default
2. BloodHound ทำงานอย่างไรในภาพรวม — **เฉลย** SharpHound เก็บข้อมูล AD ผ่าน LDAP/API แล้วแปลงเป็นกราฟ node/edge ที่คำนวณ attack path ที่สั้นที่สุดไปสู่ Domain Admin ได้
3. edge `HasSession` ในกราฟ BloodHound หมายถึงอะไร เสี่ยงอย่างไร — **เฉลย** หมายถึงมีบัญชีนั้น login/มี session อยู่บนเครื่องนั้น ถ้าเป็น session ของ Domain Admin บนเครื่องที่ผู้โจมตีควบคุมได้ จะนำไปสู่การขโมย credential ของ Domain Admin ได้
4. ทำไมทีม Blue ควรรัน BloodHound กับโดเมนตัวเองด้วย ไม่ใช่แค่ผู้โจมตีใช้ — **เฉลย** เพื่อหาและปิดเส้นทางยกสิทธิ์ที่ซ่อนอยู่ก่อนที่ผู้โจมตีจะเจอและใช้ประโยชน์
5. สัญญาณที่บอกว่ามีคนกำลังรัน SharpHound/enumeration ขนาดใหญ่ในโดเมนคืออะไร — **เฉลย** LDAP query จำนวนมากในเวลาสั้นจากเครื่องเดียว ซึ่งต่างจาก pattern การใช้งานปกติ
