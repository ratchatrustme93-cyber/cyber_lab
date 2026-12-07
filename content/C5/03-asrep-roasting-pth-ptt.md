---
id: C5-03
title: "AS-REP roasting และ pass-the-hash/ticket"
minutes: 35
sources:
  - "ไม่มีในหนังสือ PDF ที่มี — เขียนจากความรู้ทั่วไปของผู้เขียนหลักสูตร (ตรวจกับเอกสาร Microsoft Learn และ MITRE ATT&CK) เชิงแนวคิดและการป้องกัน ไม่ได้รันจริงเพราะเครื่องนี้ไม่มี Windows AD lab ฝึกในโดเมนแล็บของตัวเองที่แยกเครือข่ายเท่านั้น ห้ามแตะ AD ขององค์กรโดยไม่ได้รับอนุญาตเป็นลายลักษณ์อักษร Event ID และชื่อ attribute ควรตรวจกับเอกสารทางการอีกครั้ง"
glossary:
  - { en: "AS-REP roasting", say: "เอเอส-เรป โรสติ้ง", th: "โจมตีบัญชีที่ปิด Kerberos pre-authentication: ขอข้อมูลที่เข้ารหัสด้วยรหัสผ่านโดยไม่ต้องรู้รหัส แล้วเดาออฟไลน์", ex: "AS-REP roasting targets accounts without pre-auth." }
  - { en: "pre-authentication", say: "พรี-ออเธนติเคชัน", th: "ขั้นตอนที่ผู้ใช้พิสูจน์ว่ารู้รหัสผ่านก่อนที่ DC จะออก TGT", ex: "Pre-authentication should be enabled for every account." }
  - { en: "NTLM hash", say: "เอ็นทีแอลเอ็ม แฮช", th: "ค่าแฮชของรหัสผ่านที่ Windows ใช้ยืนยันตัวตนแบบ NTLM", ex: "The NTLM hash is enough to authenticate over NTLM." }
  - { en: "pass-the-hash", say: "พาส เดอะ แฮช", th: "ใช้ค่าแฮชแทนรหัสผ่านเพื่อยืนยันตัวตน โดยไม่ต้องรู้รหัสจริง", ex: "Pass-the-hash works because NTLM accepts the hash." }
  - { en: "pass-the-ticket", say: "พาส เดอะ ทิกเก็ต", th: "ขโมย Kerberos ticket ที่ใช้งานได้แล้วนำไปใช้ต่อจากเครื่องอื่น", ex: "Pass-the-ticket reuses a stolen TGT." }
  - { en: "LSASS", say: "แอลซาส", th: "โปรเซสของ Windows ที่เก็บข้อมูลรับรองของผู้ที่ login ไว้ในหน่วยความจำ", ex: "Credential theft often targets LSASS memory." }
---

## เรื่องเดียวกัน: "ข้อมูลรับรองที่ขโมยมา ใช้ได้โดยไม่ต้องรู้รหัสจริง"
ใน C5-02 เราได้รหัสผ่านมาด้วยการเดา บทนี้ดูสองกลุ่มเทคนิค: (1) AS-REP roasting ซึ่งคล้าย Kerberoasting และ (2) pass-the-hash / pass-the-ticket ซึ่ง **ไม่ต้องเดารหัสเลย** เพราะระบบยอมรับสิ่งที่ derive จากรหัสแทนตัวรหัสเอง

## AS-REP roasting
**พื้นหลัง:** ปกติเมื่อ login Kerberos ผู้ใช้ต้องทำ **pre-authentication** (เข้ารหัส timestamp ด้วยกุญแจจากรหัสผ่าน) ก่อน DC จะออกคำตอบ (AS-REP) ให้
**ช่องโหว่:** บัญชีที่ถูกตั้งค่า "Do not require Kerberos preauthentication" (มักตั้งไว้เพราะแอปเก่าต้องการ) ทำให้ **ใครก็ขอ AS-REP ของบัญชีนั้นได้โดยไม่ต้องรู้รหัส** และ AS-REP มีส่วนที่เข้ารหัสด้วยกุญแจจากรหัสผ่านของบัญชี นำไปเดาออฟไลน์ได้ (หลักการเดียวกับ Kerberoasting)
**ตรวจจับ:** Event 4768 (ขอ TGT) ที่ Pre-Authentication Type = 0 และ encryption RC4; ตรวจโดยค้นบัญชีที่มี flag นั้นเป็นประจำ (ค้น userAccountControl ที่มีบิต DONT_REQ_PREAUTH) ควรเป็นศูนย์หรือน้อยมาก
**ป้องกัน:** เปิด pre-auth กับทุกบัญชี, ถ้าจำเป็นต้องปิดจริงให้ใช้รหัสยาวสุ่ม และจัดอยู่ในรายการเฝ้าระวัง

## Pass-the-hash (PtH)
**พื้นหลัง:** NTLM ยืนยันตัวตนแบบ challenge-response โดยใช้ **NTLM hash** ของรหัสผ่านเป็นกุญแจ ไม่ใช่ตัวรหัส ดังนั้นใครมีแฮชก็ตอบ challenge ได้เหมือนรู้รหัส
**แฮชมาจากไหน (เชิงแนวคิด):** หน่วยความจำของ **LSASS** บนเครื่องที่ผู้ใช้ login, ฐานข้อมูล SAM ของเครื่อง local, ntds.dit บน DC — ทั้งหมดต้องมีสิทธิ์ผู้ดูแลบนเครื่องนั้นก่อน
**ผลกระทบ:** ถ้า local administrator ใช้รหัสเดียวกันทุกเครื่อง แฮชเดียวเปิดได้ทั้งองค์กร (lateral movement ใน C5-04)
**ตรวจจับ:** Event 4624 logon type 3 (network) ที่ใช้ NTLM จากเครื่องที่ไม่เคยใช้ผู้ใช้นั้น, บัญชี admin login ผ่าน NTLM ทั้งที่ปกติใช้ Kerberos, Event 4672 (special privileges assigned) ตามมา; EDR เห็นการอ่านหน่วยความจำ LSASS
**ป้องกัน:** **LAPS** (รหัส local admin ไม่ซ้ำต่อเครื่อง หมุนอัตโนมัติ), **Credential Guard** (แยก secret ออกจาก LSASS ด้วย virtualization), ปิด/จำกัด NTLM, **Protected Users** group, ไม่ login ด้วย admin สูงบนเครื่องที่ความเสี่ยงสูง (tiered admin model), ASR rule กันการอ่าน LSASS

## Pass-the-ticket (PtT)
**แนวคิด:** Kerberos ticket (TGT/TGS) ที่ใช้งานได้ เป็น "ตั๋วถือไว้ใช้" ถ้าขโมยจากหน่วยความจำเครื่องหนึ่งแล้วนำไปโหลดใช้ในอีก session ก็สวมตัวผู้ใช้ได้ตลอดอายุตั๋ว (ปกติ 10 ชม. ต่ออายุได้ 7 วัน)
**ตรวจจับ:** ticket ถูกใช้จาก IP/เครื่องที่ไม่ตรงกับที่ขอ, ความผิดปกติของ 4768/4769 กับ 4624 (ใช้บริการโดยไม่มีการขอ TGT ที่สอดคล้องกัน), ticket ที่อายุยาวผิดปกติ (เชื่อมกับ golden ticket C5-06)
**ป้องกัน:** Credential Guard, ลดเวลาชีวิตของ ticket สำหรับบัญชีสิทธิ์สูง, Protected Users (ไม่ cache credential, ไม่ใช้ NTLM/RC4), ลด admin session ทิ้งค้างบนเครื่อง

## ภาพรวม: ทำไมองค์กรเดียวกันต้องใช้ทั้งหมดร่วมกัน
ไม่มีมาตรการเดียวหยุดได้หมด: pre-auth หยุด AS-REP, LAPS ตัดการแพร่ของ PtH, Credential Guard ทำให้ขโมย secret ยาก, tiering ทำให้ Domain Admin ไม่เคยไปอยู่บนเครื่องที่ถูกยึดง่าย และการตรวจจับจับสิ่งที่หลุดมา

## ลองทำ
1. ในโดเมนแล็บของตัวเอง ใช้ PowerShell ค้นบัญชีที่ปิด pre-auth (ตัวกรอง userAccountControl) และตรวจว่ามีกี่บัญชี
2. เขียนตารางว่า Event ID 4624/4672/4768/4769 แต่ละตัว บอกอะไรเกี่ยวกับ PtH และ PtT
3. อธิบายด้วยคำพูดตัวเองว่าทำไมการเปลี่ยนรหัสผ่านผู้ใช้จึงทำให้แฮชที่ขโมยไปใช้ไม่ได้ แต่ ticket ที่ขโมยไปยังใช้ได้จนหมดอายุ

## ทดสอบตัวเอง
1. AS-REP roasting ต่างจาก Kerberoasting อย่างไร — **เฉลย** AS-REP roasting ใช้ได้โดยไม่ต้องมีบัญชีโดเมนก่อน ตราบที่รู้ชื่อบัญชีที่ปิด pre-auth ส่วน Kerberoasting ต้องมีผู้ใช้โดเมนก่อนแล้วขอ TGS ของบัญชีที่มี SPN
2. ทำไม PtH ใช้ได้ทั้งที่ไม่รู้รหัสผ่าน — **เฉลย** NTLM ใช้แฮชเป็นกุญแจตอบ challenge จึงยืนยันตัวตนได้ด้วยแฮชเอง
3. มาตรการใดตัดการแพร่ของ PtH เมื่อ local admin รหัสซ้ำกัน — **เฉลย** LAPS ทำให้รหัส local admin ไม่ซ้ำต่อเครื่องและหมุนอัตโนมัติ
4. สัญญาณของ PtH ใน log คืออะไร — **เฉลย** 4624 type 3 ด้วย NTLM จากเครื่องที่ไม่ปกติ โดยเฉพาะบัญชี admin ที่ปกติใช้ Kerberos
5. Credential Guard ช่วยอะไร — **เฉลย** แยก secret ออกจาก LSASS ด้วย virtualization ทำให้อ่านแฮช/ticket จากหน่วยความจำยากขึ้น
