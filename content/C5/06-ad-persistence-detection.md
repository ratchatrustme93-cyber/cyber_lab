---
id: C5-06
title: "Persistence ใน AD และการตรวจจับ"
minutes: 35
sources:
  - "ไม่มีในหนังสือ PDF ที่มี — เขียนจากความรู้ทั่วไปของผู้เขียนหลักสูตร (ตรวจกับเอกสาร Microsoft Learn และ MITRE ATT&CK) เชิงแนวคิดและการป้องกัน ไม่ได้รันจริงเพราะเครื่องนี้ไม่มี Windows AD lab ฝึกในโดเมนแล็บของตัวเองที่แยกเครือข่ายเท่านั้น ห้ามแตะ AD ขององค์กรโดยไม่ได้รับอนุญาตเป็นลายลักษณ์อักษร Event ID และชื่อ attribute ควรตรวจกับเอกสารทางการอีกครั้ง"
glossary:
  - { en: "persistence", say: "เพอร์ซิสเทนซ์", th: "ทำให้ผู้โจมตีกลับเข้าระบบได้อีกแม้ถูกเปลี่ยนรหัสหรือรีบูต", ex: "AD persistence survives password resets." }
  - { en: "krbtgt", say: "เคอร์บีทีจีที", th: "บัญชีพิเศษใน AD ที่กุญแจของมันใช้เซ็น TGT ทุกใบ", ex: "Reset krbtgt twice after a domain compromise." }
  - { en: "golden ticket", say: "โกลเดน ทิกเก็ต", th: "TGT ปลอมที่เซ็นด้วยกุญแจ krbtgt ที่ขโมยมา ใช้สวมตัวใครก็ได้", ex: "A golden ticket can last for years." }
  - { en: "DCSync", say: "ดีซี ซิงค์", th: "การเลียนแบบ DC ขอข้อมูลรหัสผ่านทั้งโดเมนผ่านกลไก replication", ex: "DCSync needs replication rights." }
  - { en: "AdminSDHolder", say: "แอดมินเอสดีโฮลเดอร์", th: "วัตถุเทมเพลต ACL ของบัญชีสิทธิ์สูง ที่ระบบคัดลอกไปใช้ซ้ำเป็นรอบ", ex: "A change to AdminSDHolder propagates every hour." }
  - { en: "eviction", say: "อีวิคชัน", th: "การขับผู้บุกรุกออกจากระบบให้หมดจริง", ex: "Eviction must remove every persistence mechanism." }
---

## จุดสำคัญ: ถ้ามี Domain Admin แล้ว ผู้โจมตีจะ "วางทางกลับ"
เมื่อยึด Domain Admin ได้ ผู้โจมตีที่มีประสบการณ์จะวางกลไกให้กลับมาได้แม้ทีม Blue เปลี่ยนรหัสผ่านและเตะ session ออกแล้ว บทนี้ชี้ **ว่ากลไกเหล่านั้นคืออะไร ตรวจเจออย่างไร และ eviction ต้องทำอะไร** ผู้ตอบเหตุการณ์ที่ไม่รู้เรื่องนี้จะ "ไล่ไม่หมด" และถูกบุกซ้ำ

## กลไก persistence หลักๆ (เชิงแนวคิด)
**1. DCSync / ขโมยฐานข้อมูลรหัส**
เลียนแบบ DC ขอข้อมูลรหัสผ่านทั้งโดเมนผ่าน replication ต้องมีสิทธิ์ "Replicating Directory Changes (All)" ได้ครบเกือบทุกแฮชโดยไม่ต้องแตะ DC โดยตรง
- ตรวจ: Event 4662 ที่มี property GUID ของ replication (DS-Replication-Get-Changes `1131f6aa-...` และ Get-Changes-All `1131f6ad-...` ควรตรวจ GUID เต็มกับเอกสารทางการ) จากบัญชีที่ **ไม่ใช่ DC** = เกือบแน่นอนว่าผิดปกติ
- กัน: จำกัดสิทธิ์ replication เฉพาะ DC, audit ACL ที่ root ของโดเมน

**2. Golden ticket (ปลอม TGT)**
ถ้าได้กุญแจของ `krbtgt` ก็สร้าง TGT ปลอมของใครก็ได้ อายุยาวหลายปี ไม่ต้องผ่าน DC ขั้นขอ TGT
- ตรวจ: 4769/4624 โดยไม่มี 4768 ที่สอดคล้อง, ticket ที่ lifetime ผิดปกติ, ผู้ใช้ที่ไม่มีอยู่จริง/ชื่อโดเมนผิดรูป, encryption type RC4 ในโดเมนที่ควรเป็น AES
- eviction: **reset รหัส krbtgt สองครั้ง** (เว้นช่วงให้ replication ทั่วถึงและเกินอายุ ticket สูงสุดระหว่างสองครั้ง) เพราะ AD เก็บรหัสปัจจุบันและก่อนหน้า ครั้งเดียวไม่พอ

**3. AdminSDHolder / SDProp**
ACL ของวัตถุ AdminSDHolder ถูกคัดลอกไปบัญชีสิทธิ์สูงทุก ~60 นาที ถ้าผู้โจมตีเพิ่ม ACE ให้บัญชีของตน มันจะ "งอกกลับมา" เองต่อให้ลบทีละบัญชี
- ตรวจ: 5136 บน CN=AdminSDHolder,CN=System; เทียบ ACL ปัจจุบันกับ baseline
- eviction: ลบ ACE ที่ตัว AdminSDHolder ก่อน แล้วค่อยล้างบัญชีที่ได้รับผล

**4. บัญชี/สิทธิ์แอบแฝง**
สร้างบัญชีใหม่ที่ชื่อกลมกลืน (เช่น `svc-print2`) หรือเพิ่มสมาชิกกลุ่มสิทธิ์สูงอย่างเงียบ, ตั้ง SIDHistory ให้บัญชีธรรมดามีสิทธิ์ admin แฝง
- ตรวจ: 4720 (สร้างบัญชี), 4728/4732/4756 (เพิ่มกลุ่ม), 4738 (แก้บัญชี), 4765/4766 (SID History)
- eviction: เทียบรายชื่อบัญชีและสมาชิกกลุ่มสิทธิ์สูงกับ baseline ที่ไว้ใจได้ (สำรองก่อนเกิดเหตุ)

**5. GPO และ logon script**
แก้ GPO (หรือ script ใน SYSVOL) เพื่อรันโค้ดบนทุกเครื่องเมื่อบูต/login
- ตรวจ: 5136 บนวัตถุ GPO, การเปลี่ยนแปลงไฟล์ใน SYSVOL, GPO ใหม่ที่ไม่มีใน change record
- eviction: ตรวจทุก GPO และ script เทียบ baseline

**6. Rogue DC / DCShadow (ขั้นสูง)**
ลงทะเบียนเครื่องเป็น DC ชั่วคราวเพื่อดันการเปลี่ยนแปลงเข้า AD โดยเลี่ยง log ปกติ
- ตรวจ: object ใหม่ใน CN=Sites/Servers ที่ไม่ใช่ DC จริง, ทราฟฟิก replication จากเครื่องที่ไม่ใช่ DC

## Detection engineering: ตัวเด่นที่ false positive ต่ำ
- DCSync จากเครื่องที่ไม่ใช่ DC (4662 + replication GUID)
- เพิ่มสมาชิก Domain Admins / Enterprise Admins / Schema Admins นอกช่วง change window
- แก้ AdminSDHolder
- ใช้ **honeytoken**: บัญชีหลอกที่ดูมีสิทธิ์สูง ไม่มีใครใช้จริง ถ้ามี logon/ขอ ticket = สัญญาณทันที
- 1102 (audit log ถูกล้าง) บน DC (เจอใน dataset lab B7-L01)

## แผน eviction แบบสรุป (ผู้ตอบเหตุการณ์ต้องจำ)
1. **ประเมินขอบเขต** — ถ้ามี Domain Admin ถูกยึด ให้สมมติว่าทั้งโดเมนถูกยึด (assume breach)
2. **อย่าเปลี่ยนรหัสทีละส่วนโดยไม่วางแผน** เพราะผู้โจมตีจะเห็นแล้วใช้ persistence เข้าใหม่ วางแผนให้ทำพร้อมกัน
3. reset `krbtgt` สองครั้ง, reset รหัส Domain Admin/บัญชีบริการ/บัญชีเครื่องที่เกี่ยวข้อง
4. ลบ persistence ทุกชนิดข้างบน (บัญชีแปลก, ACE, GPO, SIDHistory, scheduled task/service)
5. ตรวจ DC ทุกตัว และพิจารณา **rebuild DC / ฟื้นจาก backup ที่สะอาด** ถ้าความเชื่อมั่นต่ำ
6. เฝ้าระวังต่อเนื่อง 30-90 วัน เพราะผู้โจมตีมักกลับมาทดสอบ

## ลองทำ
1. เขียนกฎตรวจจับ DCSync เป็น pseudo-code (เงื่อนไข: event, property GUID, ผู้ทำไม่อยู่ในรายการ DC)
2. ใน lab B7-L01 หา Event 1102 และ helpdesk2 → Domain Admins แล้วเขียนว่าถ้าเป็นเหตุจริง ต้อง eviction อะไรบ้างตามรายการข้างบน
3. ทำ checklist ตรวจ "AD ปลอดภัยหรือยังหลังเหตุ" 10 ข้อ

## ทดสอบตัวเอง
1. ทำไมต้อง reset krbtgt สองครั้ง — **เฉลย** AD เก็บรหัสปัจจุบันและรหัสก่อนหน้า ticket ที่เซ็นด้วยกุญแจเก่ายังใช้ได้หลังรีเซ็ตครั้งแรก ต้องรีเซ็ตครั้งที่สองเพื่อทิ้งกุญแจเก่าด้วย
2. DCSync ตรวจจับอย่างไร — **เฉลย** Event 4662 พร้อม property GUID ของ replication จากบัญชีหรือเครื่องที่ไม่ใช่ DC
3. AdminSDHolder ทำให้ persistence ฝังแน่นอย่างไร — **เฉลย** ACE ที่เพิ่มถูกคัดลอกไปบัญชีสิทธิ์สูงอัตโนมัติทุกราว 60 นาที ลบทีละบัญชีจึงงอกกลับ
4. ทำไมการเปลี่ยนรหัสเฉพาะผู้ใช้ที่ถูกยึดจึงไม่พอเมื่อ Domain Admin ถูกยึด — **เฉลย** ผู้โจมตีอาจมีกลไกอื่นที่ไม่ผูกกับรหัสนั้น เช่น golden ticket, ACE, บัญชีแฝง
5. honeytoken ช่วยอย่างไร — **เฉลย** ไม่มีผู้ใช้จริงแตะ ดังนั้นการใช้งานใดๆ เป็นสัญญาณผู้บุกรุกที่ false positive ต่ำมาก
