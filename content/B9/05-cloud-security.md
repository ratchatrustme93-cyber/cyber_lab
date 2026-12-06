---
id: B9-05
title: Cloud security — IAM, logging, misconfiguration
minutes: 35
sources:
  - "เขียนโดยผู้เขียนหลักสูตรจากเอกสารสาธารณะของผู้ให้บริการคลาวด์ (AWS/Azure/GCP shared responsibility, IAM best practices, CIS Cloud Benchmarks) · ผมไม่มีบัญชีคลาวด์และไม่ได้เรียก API ใดทั้งสิ้น ตัวอย่าง policy เป็น JSON ที่สร้างเองแล้วตรวจด้วย iam_lint.py (รันจริงในเครื่อง ไม่แตะคลาวด์) ชื่อ service/Event ต้องตรวจกับเอกสารของผู้ให้บริการที่ใช้ · ต่อยอด B7-04, B8-08, B9-04"
glossary:
  - { en: "shared responsibility model", say: "แชร์ด เรสพอนซิบิลิตี โมเดล", th: "ผู้ให้บริการดูแลโครงสร้างพื้นฐาน ลูกค้าดูแลข้อมูล/สิทธิ์/การตั้งค่า", ex: "Understand the shared responsibility model." }
  - { en: "IAM", say: "ไอแอม", th: "Identity and Access Management ระบบจัดการตัวตนและสิทธิ์", ex: "Review IAM policies regularly." }
  - { en: "misconfiguration", say: "มิสคอนฟิกกูเรชัน", th: "การตั้งค่าผิดที่เปิดช่องโหว่ เช่น bucket สาธารณะ", ex: "Misconfiguration is the top cloud risk." }
  - { en: "audit log", say: "ออดิท ล็อก", th: "บันทึกการเรียก API/การจัดการ เช่น CloudTrail", ex: "Enable the audit log in all regions." }
  - { en: "least privilege", say: "ลีสต์ พริวิเลจ", th: "สิทธิ์น้อยที่สุดเท่าที่จำเป็น", ex: "Grant least privilege." }
  - { en: "access key", say: "แอ็กเซส คีย์", th: "ข้อมูลรับรองถาวรสำหรับ API", ex: "Rotate the access key." }
  - { en: "CSPM", say: "ซีเอสพีเอ็ม", th: "Cloud Security Posture Management เครื่องมือตรวจการตั้งค่าคลาวด์", ex: "CSPM flags public buckets." }
---

> ไม่ได้เรียกบริการคลาวด์ใดๆ ตัวอย่างอิงเอกสารสาธารณะและการตรวจไฟล์ JSON ในเครื่อง ชื่อ service และ Event ต้องตรวจกับผู้ให้บริการที่คุณใช้

## คลาวด์: ใครรับผิดชอบอะไร

**Shared responsibility:** ผู้ให้บริการดูแลฮาร์ดแวร์ ศูนย์ข้อมูล และชั้นพื้นฐาน; **คุณดูแล** ตัวตน/สิทธิ์ ข้อมูล การตั้งค่า เครือข่ายเสมือน แอป และ log (ยิ่งใช้ IaaS ยิ่งรับผิดชอบมาก ยิ่ง SaaS ยิ่งน้อย แต่ **ตัวตนและข้อมูลเป็นของคุณเสมอ**) เหตุการณ์คลาวด์ส่วนใหญ่ไม่ได้มาจากการแฮกผู้ให้บริการ แต่จาก **การตั้งค่าผิด** และ **ข้อมูลรับรองรั่ว**

## 1) IAM: จุดเริ่มต้นและจุดจบของความปลอดภัยคลาวด์
หลัก: **ทุกอย่างคือการเรียก API ที่ถูกอนุญาตด้วยตัวตน** ถ้าตัวตนมีสิทธิ์เกิน ผู้ยึดตัวตนนั้นได้ทุกอย่าง
- **ผู้ใช้ root/owner:** MFA เข้ม, ไม่ใช้งานประจำวัน, ไม่มี access key
- **MFA ทุกผู้ใช้ที่ล็อกอินคอนโซล**; ใช้ SSO กับ IdP ขององค์กร
- **ใช้ role/ข้อมูลรับรองอายุสั้น** แทน access key ถาวร (บริการ/เครื่อง/CI ใช้ role หรือ OIDC, B8-08)
- **สิทธิ์ต่ำสุด:** policy เจาะ Action และ Resource ไม่ใช้ `*`
- **ตรวจ privilege escalation:** สิทธิ์ที่ให้ผู้ใช้แก้ IAM เองได้ (`iam:PassRole`, `iam:CreateAccessKey`, `iam:AttachUserPolicy`, สร้าง/แก้ policy) ใช้ยกสิทธิ์ตัวเอง
- **ทบทวนเป็นรอบ:** ผู้ใช้/คีย์ที่ไม่ใช้งาน, สิทธิ์ที่ไม่เคยถูกใช้ (access advisor/last-used)
- **แยกบัญชี/โปรเจกต์ตามสภาพแวดล้อม** (prod/dev) และ SCP/Organization policy ตั้งเพดาน

### ตรวจ policy ด้วย iam_lint.py (รันจริงกับไฟล์ในเครื่อง)
policy ดี `pol-good.json` (อ่านเฉพาะ `s3:GetObject` ของ bucket หนึ่ง) → **ไม่มีเตือน** ส่วน policy แย่ `pol-bad.json`:
```
HIGH  Action *
CRIT  Action * on Resource * (admin)
MED   privilege-escalation-prone iam:PassRole
MED   service wildcard s3:*
MED   Resource * with specific actions
LOW   iam action without Condition
```
`Action:"*", Resource:"*"` คือสิทธิ์ผู้ดูแลเต็ม ซึ่งไม่ควรอยู่กับบัญชีใดที่ไม่ใช่ผู้ดูแลจริง · ข้อจำกัดของตัวตรวจ: วิเคราะห์ statement เดี่ยวๆ ไม่คำนวณผลรวมของหลาย policy, `NotAction`, resource policy หรือ permission boundary เครื่องมือจริงคือ IAM Access Analyzer, Prowler, ScoutSuite, Cloudsplaining (ไม่ได้ติดตั้ง)

## 2) Logging: ต้องเปิดก่อนเกิดเหตุ
| บริการ (ตัวอย่าง AWS; มีเทียบเท่าใน Azure/GCP) | บันทึกอะไร |
|---|---|
| **CloudTrail** (Azure Activity Log, GCP Audit Logs) | การเรียก API/การจัดการทั้งหมด — **เปิดทุก region + เก็บในบัญชี log แยก + เปิด log file validation** |
| **VPC Flow Logs** | การสื่อสารเครือข่าย (B3) |
| **Object-level logging ของที่เก็บข้อมูล** (S3 data events) | ใครอ่าน/เขียนไฟล์ (เปิดเฉพาะที่สำคัญ ค่าใช้จ่ายสูง) |
| **DNS query logs, ELB/WAF logs** | B2-04, B8-07 |
| **GuardDuty/Defender for Cloud/Security Command Center** | การตรวจจับภัยที่ผู้ให้บริการทำให้ |
- ส่ง log เข้า SIEM (B6-01), เก็บ immutable ในบัญชีแยกที่ผู้ดูแลทั่วไปลบไม่ได้ (B2-07)
- ตั้งกฎสำคัญ: **การปิด/แก้ trail**, การล็อกอิน root, การสร้าง access key ใหม่, การเปลี่ยน policy IAM, การเปิด bucket เป็นสาธารณะ, การสร้างผู้ใช้/role ใหม่, การเรียก API จากประเทศ/IP แปลก, การสร้างทรัพยากรจำนวนมากผิดปกติ (ตัวขุดเหรียญ, A2-L01)

## 3) การตั้งค่าผิดที่พบบ่อย (misconfiguration)
| ปัญหา | ผลเสีย | แก้ |
|---|---|---|
| **ที่เก็บข้อมูล (bucket/blob) เปิดสาธารณะ** | ข้อมูลรั่ว | Block Public Access ระดับบัญชี, เข้ารหัส, ตรวจ ACL/policy |
| **Security group เปิด 0.0.0.0/0 ที่ SSH/RDP/DB** | โดนสแกน/เดารหัส (B2-02) | จำกัด IP/ใช้ VPN/bastion/SSM |
| **ฐานข้อมูลมี public IP** | เข้าถึงจากอินเทอร์เน็ต | วางใน subnet ส่วนตัว |
| **ไม่เข้ารหัสข้อมูล/ดิสก์/snapshot** | snapshot ที่แชร์ผิดรั่ว | เปิดการเข้ารหัสด้วย KMS |
| **ความลับในตัวแปร/ข้อมูลผู้ใช้ของเครื่อง (user-data)** | อ่านได้จาก metadata | secret manager, **บังคับ IMDSv2** (กัน SSRF ดึงข้อมูลรับรอง, B8-01) |
| **ไม่มี MFA/คีย์เก่าไม่หมุน** | ยึดบัญชีง่าย | B9-05 ข้อ 1 |
| **Log ปิด/ไม่ส่งออก** | ไม่มีหลักฐาน | ข้อ 2 |
| **Infrastructure as Code ที่ผิด** | ผิดซ้ำทุกการ deploy | สแกน IaC (Checkov, tfsec) ก่อน deploy (ไม่ได้ติดตั้ง) |
**CSPM** (Prowler, ScoutSuite, Security Hub, Defender for Cloud) สแกนการตั้งค่าเทียบ CIS Benchmark แล้วรายงาน → ใช้เป็น backlog จัดลำดับตามความเสี่ยง (ข้อมูลสาธารณะ > สิทธิ์ admin > อื่นๆ)

## 4) เหตุการณ์ที่พบบ่อยและการตอบสนอง (เชื่อม B5)
- **access key รั่ว** (เช่นใน GitHub): **ปิด/หมุนคีย์ทันที** → ดู CloudTrail ว่าคีย์ถูกใช้ทำอะไรบ้าง (ทรัพยากรที่สร้าง, ข้อมูลที่อ่าน) → ลบทรัพยากรที่ผู้โจมตีสร้าง → ตรวจ persistence (ผู้ใช้/role/คีย์ใหม่, Lambda, schedule) → แจ้งตามกฎ (B9-08)
- **ตัวขุดเหรียญ:** บิลพุ่ง + อินสแตนซ์ขนาดใหญ่ผิดปกติ → ตั้ง **budget alert** เป็นสัญญาณความปลอดภัยด้วย
- **bucket สาธารณะ:** ปิดสาธารณะ → ตรวจ access log ว่าถูกดาวน์โหลดโดยใคร → ประเมินข้อมูลที่รั่ว
หลักฐานในคลาวด์ **ระเหยเร็ว** (instance ถูกลบ) → snapshot ก่อน, เก็บ log, ใช้บัญชี forensics แยก (B5-02)

## ข้อจำกัด
- ชื่อ service/Event/ค่าตั้งต่างกันมากในแต่ละผู้ให้บริการและเปลี่ยนเร็ว
- ผมไม่ได้ทดสอบบนคลาวด์จริง (ไม่มีบัญชี) แนวคิดทั้งหมดต้องทดสอบในบัญชีทดลองของคุณ (ตั้ง budget alert ก่อนเสมอเพื่อกันค่าใช้จ่าย)
- ตัวตรวจ iam_lint เป็นเครื่องมือเรียนรู้ ไม่ใช่ทดแทน Access Analyzer

## มุมมอง Security
- **Blue:** เริ่มจาก MFA + ปิดคีย์ถาวร + CloudTrail ครบ + Block Public Access ก่อนเครื่องมือใหญ่
- **Red (lab ตัวเอง):** ในบัญชีคลาวด์ทดลองของคุณเอง ลองประเมินว่าสิทธิ์ของแต่ละ role ทำให้ยกสิทธิ์ไปถึง admin ได้ไหม (ผ่านการวิเคราะห์ policy ก่อน ไม่ใช่โจมตีบัญชีคนอื่น, D)

## ลองทำ
1. รัน `python3 iam_lint.py pol-good.json pol-bad.json` (ใน `content/logs/tools`) แล้วเขียน policy ที่สามที่ให้ "อ่านและเขียนเฉพาะ prefix `app/` ใน bucket หนึ่ง" ให้ผ่านโดยไม่มีเตือน
2. เพิ่มกฎตรวจ `NotAction` และ `Principal: "*"` ลง iam_lint.py
3. เขียนกฎ SIEM 6 ข้อสำหรับ log คลาวด์ (ข้อ 2) พร้อมระดับความรุนแรง
4. เขียน playbook "access key หลุดใน repo สาธารณะ" 8 ขั้น พร้อมเวลาที่ควรทำแต่ละขั้น

## ทดสอบตัวเอง
1. คลาวด์ลูกค้ารับผิดชอบอะไรเสมอ — **เฉลย** ตัวตน/สิทธิ์ ข้อมูล และการตั้งค่า
2. ทำไมเลี่ยง access key ถาวร — **เฉลย** รั่วแล้วใช้ได้นาน ใช้ role/ข้อมูลรับรองอายุสั้นแทน
3. สิทธิ์ใดเสี่ยง privilege escalation — **เฉลย** iam:PassRole, CreateAccessKey, AttachUserPolicy ฯลฯ ที่ให้แก้สิทธิ์ตัวเอง
4. ควรเก็บ audit log คลาวด์ที่ไหน — **เฉลย** บัญชีแยกที่ผู้ดูแลทั่วไปลบไม่ได้ พร้อมส่งเข้า SIEM
5. misconfiguration อันดับต้นที่ควรแก้ก่อน — **เฉลย** ที่เก็บข้อมูลสาธารณะ, สิทธิ์ admin เกิน, พอร์ตจัดการเปิดสู่ทุกที่, log ปิด
