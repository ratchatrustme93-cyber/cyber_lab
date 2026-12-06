---
id: B7-02
title: Sysmon — เห็นสิ่งที่ log ปกติไม่เห็น
minutes: 30
sources:
  - "เขียนโดยผู้เขียนหลักสูตรจากเอกสารสาธารณะของ Microsoft Sysinternals (Sysmon) และแนวปฏิบัติทั่วไป · Sysmon เป็นของ Windows ผมไม่ได้ติดตั้งหรือรันที่นี่ (เครื่องเป็น Linux) ตัวอย่างคอนฟิกและ Event ID เป็นแนวคิดที่ต้องตรวจกับเอกสารและทดสอบใน VM ของคุณเอง · ต่อยอด B7-01, B6-03"
glossary:
  - { en: "Sysmon", say: "ไซส์มอน", th: "System Monitor เครื่องมือ Sysinternals ที่บันทึกเหตุการณ์ละเอียดลง Event Log", ex: "Deploy Sysmon on every endpoint." }
  - { en: "process creation", say: "โพรเซส ครีเอชัน", th: "การสร้างโปรเซส (Sysmon Event 1)", ex: "Log process creation with hashes." }
  - { en: "parent process", say: "แพเรนต์ โพรเซส", th: "โปรเซสที่เป็นผู้สร้าง", ex: "Word spawning cmd is suspicious." }
  - { en: "network connection", say: "เน็ตเวิร์ก คอนเนกชัน", th: "การเชื่อมต่อออก (Sysmon Event 3)", ex: "Log network connections per process." }
  - { en: "config file", say: "คอนฟิก ไฟล์", th: "ไฟล์ XML กำหนดว่าจะบันทึกอะไร", ex: "Tune the Sysmon config file." }
  - { en: "LSASS access", say: "แอลซาส แอ็กเซส", th: "การเปิดอ่านหน่วยความจำโปรเซส lsass (Event 10) ที่เกี่ยวกับขโมยรหัส", ex: "Alert on LSASS access." }
  - { en: "noise filtering", say: "นอยส์ ฟิลเตอริง", th: "การกรองเหตุการณ์ปกติออกเพื่อลดปริมาณ", ex: "Use noise filtering to cut volume." }
---

> บทนี้ไม่ได้รัน Sysmon จริง (เครื่องเป็น Linux) ใช้เป็นแนวคิดและแนวทางตั้งค่า ทดสอบเองใน VM Windows ที่เป็นของคุณ

## ทำไม log ปกติของ Windows ไม่พอ

จากบทก่อน: 4688 ใน win-security.csv มีแค่พาธของโปรเซส (เช่น `C:\Windows\System32\svchost.exe`) ไม่มี command line ไม่มีแฮช ไม่รู้ว่าใครเป็นแม่ **Sysmon** เติมช่องว่างนี้: เป็นไดรเวอร์+บริการของ Microsoft Sysinternals ที่เขียนเหตุการณ์ละเอียดลง Event Log (`Microsoft-Windows-Sysmon/Operational`) ตามไฟล์คอนฟิก XML

## Event ID ของ Sysmon ที่ใช้บ่อย (ตรวจกับเอกสารเวอร์ชันที่ติดตั้ง)
| ID | บันทึกอะไร | ตรวจอะไร |
|---|---|---|
| **1** | Process Create (command line, hash, parent) | PowerShell แปลก, Word → cmd |
| **3** | Network Connection | เชื่อมออกผิดปกติ, beacon (B3-05) |
| **7** | Image Loaded | DLL แปลก |
| **8** | CreateRemoteThread | process injection |
| **10** | ProcessAccess | เปิด `lsass.exe` ขโมยรหัส |
| **11** | FileCreate | ไฟล์ใหม่ในโฟลเดอร์น่าสงสัย |
| **12/13/14** | Registry | persistence ใน Run key |
| **22** | DNS Query | โดเมนแปลก (B2-04) |
| **255** | Sysmon error | สุขภาพ Sysmon |
ข้อดีเหนือ 4688: มี **parent-child**, **แฮช** (ใช้ B4-02, B4-07), command line เต็ม

## ตั้งค่า: คอนฟิกคือหัวใจ
Sysmon เปล่าๆ เปิดทุกอย่างจะท่วม คอนฟิกเขียนเป็น **include/exclude rule** ตามเงื่อนไข:
```xml
<Sysmon schemaversion="4.90">
  <EventFiltering>
    <RuleGroup name="proc" groupRelation="or">
      <ProcessCreate onmatch="exclude">
        <Image condition="is">C:\Windows\System32\conhost.exe</Image>
      </ProcessCreate>
    </RuleGroup>
    <RuleGroup name="lsass" groupRelation="or">
      <ProcessAccess onmatch="include">
        <TargetImage condition="is">C:\Windows\System32\lsass.exe</TargetImage>
      </ProcessAccess>
    </RuleGroup>
  </EventFiltering>
</Sysmon>
```
(โครงสร้างเป็นแนวคิด ตรวจ schemaversion และชื่อ element กับเอกสารจริง) ชุดคอนฟิกที่ชุมชนดูแล (เช่น SwiftOnSecurity, Olaf Hartong modular) เป็นจุดเริ่ม ตรวจสอบก่อนใช้และทดสอบปริมาณ
```
sysmon -accepteula -i sysmonconfig.xml      # ติดตั้ง (ผู้ดูแล)
sysmon -c sysmonconfig.xml                  # อัปเดตคอนฟิก
```
(คำสั่งจากเอกสาร ยังไม่ได้รันที่นี่)

## ใช้ Sysmon ตรวจอะไร (เชื่อม Sigma B6-03)
```yaml
title: Office spawning shell (concept)
logsource: { product: windows, category: process_creation }
detection:
  sel:
    ParentImage|endswith: [\winword.exe, \excel.exe]
    Image|endswith: [\cmd.exe, \powershell.exe]
  condition: sel
level: high
```
กฎแนวนี้ต้องมีฟิลด์ `ParentImage` ซึ่งมีเฉพาะเมื่อมี Sysmon 1 (หรือ 4688 + ตั้งค่าเพิ่ม) — ตัวอย่างชัดของ "กฎต้องมีข้อมูลรองรับ" (B6-01) ·  ตรวจ `ProcessAccess` ต่อ `lsass.exe` ด้วยสิทธิ์ที่ใช้ dump ได้ (ผู้ป้องกันดู `GrantedAccess`) แต่ระวัง FP จาก AV/EDR ให้ยกเว้นเฉพาะเจาะจง (B6-04)

## ต้นทุนและความเสี่ยง
- **ปริมาณ:** เหตุการณ์ 1/3/22 เยอะ ต้องกรองและวัด GB/เครื่อง/วัน ก่อนขยาย
- **ผู้โจมตีรู้จัก Sysmon:** ผู้โจมตีขั้นสูงพยายามหยุด/ลบคอนฟิก ให้เฝ้า Event 255, การหยุดบริการ, และการเปลี่ยนคอนฟิก (absence rule B6-05) และ **ไม่เปิดเผยชื่อไฟล์คอนฟิก** ถ้าทำได้
- **อัปเดต:** Sysmon เวอร์ชันใหม่แก้บั๊กและเพิ่มชนิดเหตุการณ์
- **ทางเลือก:** EDR เชิงพาณิชย์/Wazuh/Elastic Defend ให้ข้อมูลคล้ายกัน บางครั้งดีกว่า

## มุมมอง Security
- **Blue:** Sysmon (หรือเทียบเท่า) คือ "กล้องวงจรปิดฝั่ง endpoint" เปิดก่อนเกิดเหตุเท่านั้น ย้อนหลังไม่ได้
- **Red (lab ตัวเอง):** เทคนิคที่ "เงียบ" ใน log ปกติมักดังใน Sysmon ลองดูใน VM ของคุณเองว่าผู้ป้องกันเห็นอะไรจากการกระทำของคุณ (D2)

## ลองทำ
1. ใน VM Windows ของคุณเอง ติดตั้ง Sysmon ด้วยคอนฟิกชุมชน แล้วเปิด Event Viewer ดู Event 1 ของ `notepad.exe` เทียบกับ 4688 (ถ้าติดตั้งได้)
2. เขียนรายการ 5 กฎ Sigma ที่ต้องใช้ฟิลด์ที่ 4688 ไม่มี
3. ประเมินปริมาณ: เครื่องละ 50,000 เหตุการณ์/วัน × 200 เครื่อง × 500 ไบต์ = ? GB/วัน
4. เขียนกฎ absence: เครื่องที่ไม่ส่ง Sysmon เกิน 30 นาที

## ทดสอบตัวเอง
1. Sysmon เพิ่มอะไรเมื่อเทียบกับ 4688 — **เฉลย** command line เต็ม แฮช parent process และเหตุการณ์อื่นเช่น network/DNS/registry
2. ทำไมต้องกรองคอนฟิก — **เฉลย** เปิดทุกอย่างปริมาณท่วมและ noise สูง
3. Sysmon Event 10 ตรวจอะไร — **เฉลย** ProcessAccess เช่นการเปิดอ่าน lsass เพื่อขโมยรหัส
4. ผู้โจมตีทำอะไรกับ Sysmon — **เฉลย** พยายามหยุด/แก้คอนฟิก จึงต้องเฝ้าสุขภาพและการเปลี่ยนแปลง
5. ทำไมกฎ "Word → cmd" ต้องมี Sysmon หรือการตั้งค่าเพิ่ม — **เฉลย** ต้องมีฟิลด์ parent process ที่ 4688 ปกติไม่มีโดยดีฟอลต์ในชุดข้อมูลของเรา
