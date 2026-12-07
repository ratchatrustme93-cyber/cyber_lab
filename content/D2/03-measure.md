---
id: D2-03
title: "วัดผล rule: TP, FP, FN, Precision, Recall"
minutes: 35
sources:
  - "ไม่มีในหนังสือ PDF ที่มี — เขียนจากความรู้ทั่วไปของผู้เขียนหลักสูตรด้าน detection engineering อ้างอิงรูปแบบสาธารณะของ Sigma และ MITRE ATT&CK ตัวเลขในตัวอย่างเป็นข้อมูลสมมติของ lab"
glossary:
  - { en: "true positive", say: "ทรู โพสิทิฟ", th: "แจ้งเตือนและเป็นเรื่องจริง", ex: "We got four true positives." }
  - { en: "false negative", say: "ฟอลส์ เนกาทิฟ", th: "เรื่องจริงแต่ไม่แจ้งเตือน", ex: "A false negative is a missed attack." }
  - { en: "precision", say: "พรีซิชัน", th: "สัดส่วน alert ที่เป็นเรื่องจริง", ex: "Precision is very low." }
  - { en: "recall", say: "รีคอล", th: "สัดส่วนการโจมตีที่จับได้", ex: "Recall is one hundred percent." }
---

## สี่ช่อง
| | โจมตีจริง | ปกติ |
|---|---|---|
| **แจ้งเตือน** | TP | FP |
| **เงียบ** | FN | TN |

- **Precision** = TP ÷ (TP + FP) : alert ที่ได้ เชื่อได้แค่ไหน
- **Recall** = TP ÷ (TP + FN) : การโจมตีที่ทำ จับได้แค่ไหน

## ตัวอย่าง
ทดสอบโจมตี 5 ครั้ง rule แจ้ง 40 ครั้ง ในนั้นเป็นของทดสอบ 4 ครั้ง
- TP = 4, FP = 36, FN = 1
- Precision = 4 ÷ 40 = 10%
- Recall = 4 ÷ 5 = 80%

## ทำไมต้องดูคู่กัน
rule ที่แจ้งทุก process ได้ recall 100% แต่ใช้ไม่ได้ ส่วน rule ที่แคบมากได้ precision 100% แต่หลุดเกือบหมด

## ข้อจำกัดของตัวเลข
recall วัดได้เฉพาะกับ **กรณีที่เราทดสอบ** เราไม่รู้ว่าในข้อมูลจริงมีอะไรหลุดอีก จึงต้องเขียนว่า "จับได้ 4 จาก 5 รูปแบบที่ทดสอบ" ไม่ใช่ "จับ PowerShell อันตรายได้ 80%"

## ตัวชี้วัดฝั่งคน
จำนวน alert ต่อกะ เวลาตั้งแต่เกิดเหตุถึงแจ้งเตือน (MTTD) และถึงตอบสนอง (MTTR) ถ้า alert ล้นจนอ่านไม่ทัน precision ต่ำจะกลายเป็น recall ต่ำในทางปฏิบัติ

## ลองทำ
คำนวณ precision และ recall ของ SIEM ใน lab D1-L01 และบอกว่าใช้อะไรเป็นความจริง (ground truth)
