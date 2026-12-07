---
id: C4-05
title: "Burp Extension และการทำ Automation"
minutes: 20
sources:
  - "ไม่ได้มาจากหนังสือ — เขียนจากความรู้ทั่วไปของผู้เขียนหลักสูตร (external drive Ebook ไม่ได้เสียบตอนเขียนบทนี้) ควรตรวจกับเอกสารทางการของ PortSwigger (Burp Suite) ก่อนใช้งานจริง Burp Suite ติดตั้งอยู่ที่ ~/.BurpSuite/ ในเครื่องผู้เรียนแต่ไม่ได้เปิดใช้ประกอบบทนี้ (ไม่มีการรันจริง) ต่อยอดจาก C2-01 (Burp Proxy/Repeater พื้นฐาน)"
glossary:
  - { en: "Burp extension", say: "เบิร์พ เอ็กซ์เทนชัน", th: "โปรแกรมเสริมที่เพิ่มความสามารถให้ Burp Suite เขียนด้วย Java/Python/Kotlin", ex: "Install a Burp extension from the BApp Store." }
  - { en: "Montoya API", say: "มอนโทยา เอพีไอ", th: "ชุด API เวอร์ชันใหม่ (ตั้งแต่ Burp 2023+) สำหรับเขียน extension แทน API เก่า (extender)", ex: "New extensions should use the Montoya API." }
  - { en: "BApp Store", say: "บีแอป สโตร์", th: "แหล่งรวม extension สำเร็จรูปสำหรับ Burp Suite ติดตั้งผ่านหน้า Extender ในโปรแกรม", ex: "Many useful scanners are free on the BApp Store." }
  - { en: "REST API (Burp)", say: "เรสต์ เอพีไอ", th: "ช่องทางควบคุม Burp จากภายนอกโปรแกรม (เช่นสั่งสแกนอัตโนมัติ) โดยไม่ต้องคลิกในโปรแกรมเอง", ex: "Trigger a scan via Burp's REST API from a CI pipeline." }
  - { en: "intruder (Burp)", say: "อินทรูเดอร์", th: "เครื่องมือใน Burp สำหรับยิง request ซ้ำหลายครั้งโดยเปลี่ยนค่าตามรายการที่กำหนด", ex: "Use Intruder to test many parameter values automatically." }
---

## ทวนจาก C2-01: Burp คือตัวกลางระหว่างเบราว์เซอร์กับเซิร์ฟเวอร์
C2-01 สอน Proxy/Repeater พื้นฐานไปแล้ว — Burp ดัก request/response ทุกตัวที่ผ่านมันไป ทำให้แก้ไข/ส่งซ้ำได้ บทนี้มองต่อไปอีกขั้น: เมื่อการทดสอบมีจำนวนมาก (หลายร้อย endpoint, ต้องทดสอบซ้ำทุก release) การคลิกทำมือใน Burp ไม่พอ ต้อง **ต่อยอดด้วย extension หรือ automation**

## Burp Extension คืออะไร
extension คือโปรแกรมเสริมที่เพิ่มความสามารถให้ Burp โดยเขียนด้วย Java, Python (ผ่าน Jython) หรือ Kotlin extension ทำได้หลายอย่าง เช่น:
- เพิ่ม scanner ตรวจช่องโหว่ชนิดเฉพาะที่ Burp เวอร์ชันพื้นฐานไม่มี (เช่น ตรวจรูปแบบ API เฉพาะของบริษัท)
- ปรับแต่ง request อัตโนมัติก่อนส่ง (เช่น เติม token ยืนยันตัวตนที่หมดอายุเร็ว แทนที่ต้องคัดลอกมือทุกครั้ง)
- export ผลการทดสอบในรูปแบบที่ใช้กับระบบรายงานขององค์กรได้ตรงๆ

**BApp Store** (เข้าถึงผ่านแท็บ Extensions ในโปรแกรม) มี extension สำเร็จรูปจำนวนมากที่ชุมชนเขียนไว้แล้ว — ก่อนเขียนเองควรเช็กว่ามีคนทำไว้แล้วหรือไม่

## โครงสร้างเบื้องต้นของ extension (แนวคิด, Montoya API — ยังไม่ได้ทดสอบรันจริงในคอร์สนี้)
```java
import burp.api.montoya.BurpExtension;
import burp.api.montoya.MontoyaApi;

public class MyExtension implements BurpExtension {
    @Override
    public void initialize(MontoyaApi api) {
        api.extension().setName("ตัวอย่าง extension ของคอร์ส");
        // ลงทะเบียน handler ที่จะถูกเรียกทุกครั้งที่มี request ส่งออกไป
        api.http().registerHttpHandler(new MyHttpHandler());
    }
}
```
หลักการคือ extension "ลงทะเบียน" ตัวเองเข้ากับจุดเกี่ยวข้องของ Burp (HTTP handler, scan check, context menu) แล้ว Burp จะเรียกโค้ดของเราเองในจังหวะที่เหมาะสม (เช่น ทุกครั้งที่ request จะถูกส่งออก)

## Automation ผ่าน REST API (ไม่ต้องเขียน extension)
Burp Suite Professional มี **REST API** ที่สั่งงานจากภายนอกได้โดยไม่ต้องเขียน extension เลย เหมาะกับการ "สั่งสแกนอัตโนมัติ" เป็นส่วนหนึ่งของ CI/CD pipeline เช่น ทุกครั้งที่ deploy เวอร์ชันใหม่ไปยัง staging ให้สั่ง Burp สแกน automation scan ของ endpoint หลักแล้วส่งผลเข้า Slack/email — แนวคิดนี้เชื่อมโยงกับ B9 (SOC operations, automation) ที่สอนเรื่อง pipeline อัตโนมัติไปแล้ว

## เมื่อไรควรเขียน extension เอง เมื่อไรควรใช้ automation ภายนอก
| สถานการณ์ | แนวทางที่เหมาะกว่า |
|---|---|
| ต้องปรับพฤติกรรมการส่ง/รับ request ภายใน Burp เอง (เช่น แก้ header อัตโนมัติ) | เขียน extension |
| ต้องสั่งสแกน/ดึงผลลัพธ์จากระบบอื่น (CI/CD, ticketing) | ใช้ REST API จากสคริปต์ภายนอก (Python/Go ตาม C4-01 ถึง C4-04) |
| ช่องโหว่ที่ต้องตรวจซับซ้อน ใช้ตรรกะเฉพาะแอป | เขียน extension ที่เพิ่ม scan check เอง |
| ทดสอบ parameter ซ้ำหลายค่า (เช่น wordlist) | ใช้ Intruder ที่มีอยู่แล้ว ไม่ต้องเขียนอะไรเพิ่ม |

## มุมมอง Security
- **Blue:** การ automation การสแกนช่องโหว่เว็บเป็นส่วนหนึ่งของ "shift-left security" — ตรวจพบช่องโหว่ตั้งแต่ก่อน deploy production แทนที่จะรอให้ pentest ประจำปีเจอ เชื่อมกับ B9 CI/CD security
- **Red (แนวคิด, lab ตัวเองเท่านั้น):** extension ที่เขียนเองต้องทดสอบให้แน่ใจว่าไม่ส่ง request ไปยังเป้าหมายที่ไม่ได้รับอนุญาตโดยไม่ตั้งใจ (เช่น hardcode URL ผิดพลาด) — ตรวจ scope ของ Burp project ให้ตรงกับขอบเขตที่ได้รับอนุญาตเสมอก่อนรัน automation

## ลองทำ
1. เปิด Burp Suite (จาก `~/.BurpSuite/`) แล้วสำรวจแท็บ Extensions → BApp Store ดูว่ามี extension อะไรที่น่าสนใจสำหรับงานที่ทำอยู่
2. เขียนแผน (ไม่ต้องเขียนโค้ดจริง) ว่าจะ automate การสแกน toyapp.py (C2) ด้วย Burp REST API อย่างไร ถ้าต้องรันทุกครั้งที่แก้โค้ด
3. อ่านเอกสาร Montoya API เปรียบเทียบกับ API เก่า (extender) ว่าต่างกันอย่างไร

## ทดสอบตัวเอง
1. Burp extension ทำอะไรได้ที่การคลิกใช้งานเองทำไม่ได้/ไม่สะดวก — **เฉลย** เพิ่ม scan check เฉพาะทาง, ปรับแต่ง request อัตโนมัติ, export ผลลัพธ์ในรูปแบบที่ต้องการ — งานที่ต้องทำซ้ำหรือซับซ้อนเกินคลิกมือ
2. BApp Store คืออะไร ควรเช็กก่อนทำอะไร — **เฉลย** แหล่งรวม extension สำเร็จรูป ควรเช็กก่อนเขียน extension เองว่ามีคนทำไว้แล้วหรือไม่
3. Burp REST API เหมาะกับงานแบบไหน — **เฉลย** สั่งงาน Burp จากระบบภายนอก เช่นสั่งสแกนอัตโนมัติเป็นส่วนหนึ่งของ CI/CD pipeline โดยไม่ต้องคลิกในโปรแกรมเอง
4. ทำไมควรตรวจ scope ของ Burp project ก่อนรัน automation — **เฉลย** เพื่อป้องกันไม่ให้ automation ส่ง request ไปยังเป้าหมายที่ไม่ได้รับอนุญาตโดยไม่ตั้งใจ
5. ตัวอย่างงานที่เหมาะกับ Intruder มากกว่าการเขียน extension เอง — **เฉลย** การทดสอบ parameter ซ้ำหลายค่าจาก wordlist ซึ่ง Burp มีเครื่องมือสำเร็จรูปอยู่แล้ว ไม่จำเป็นต้องเขียนเพิ่ม
