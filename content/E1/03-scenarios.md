---
id: E1-03
title: "คำถามสถานการณ์: แสดงวิธีคิด"
minutes: 45
sources:
  - "ไม่ได้อ้างจากหนังสือ Hack the Cybersecurity Interview ตามผังเดิม เพราะไดรฟ์ ebook ไม่ได้เสียบตอนเขียน — คำถามและคำตอบเขียนจากความรู้ทั่วไปของผู้เขียนหลักสูตร ควรเทียบกับหนังสือและประกาศงานจริงอีกครั้ง"
glossary:
  - { en: "contain", say: "คอนเทน", th: "จำกัดไม่ให้ลุกลาม", ex: "First, contain the host." }
  - { en: "escalate", say: "เอสคาเลต", th: "ส่งเรื่องต่อระดับสูงขึ้น", ex: "I would escalate to level two." }
  - { en: "preserve evidence", say: "พรีเซิร์ฟ เอวิเดนซ์", th: "รักษาหลักฐาน", ex: "Preserve evidence before rebuilding." }
  - { en: "assumption", say: "อะซัมชัน", th: "ข้อสมมติ", ex: "State your assumptions." }
---

## โครงตอบ
ถามข้อมูลเพิ่ม → ตรวจว่าจริงไหม → ประเมินผลกระทบ → จำกัดความเสียหาย → บันทึกและส่งต่อ

## ผู้ใช้บอกว่าคลิกลิงก์แปลกและกรอกรหัสผ่านไปแล้ว
> I would thank them for reporting, reset the password, revoke active sessions, check MFA, and review sign-in logs for access from new locations. Then I would find who else received the email and block the sender and URL.

## มี login ล้มเหลวหลายร้อยครั้งแล้วสำเร็จ
> I would treat it as a likely account compromise: check the source, whether the user recognises it, what happened after the login, then disable or reset the account and escalate.

## เครื่องหนึ่งติดต่อ IP แปลกทุกๆ ชั่วโมง
> It could be beaconing or a legitimate updater. I would find the process behind it, check its signature and path, look at other hosts, and compare with the software inventory before deciding.

## server โดนยึด จะปิดเครื่องทันทีไหม
> Not by default. Powering off loses memory evidence. I would isolate it from the network if possible, then follow the incident response plan. If damage is actively spreading, containment comes first.

## สิ่งที่คนสัมภาษณ์ฟัง
ลำดับการคิด, การรักษาหลักฐาน, รู้ว่าเมื่อไรต้องส่งต่อ, และไม่สรุปเกินข้อมูล
