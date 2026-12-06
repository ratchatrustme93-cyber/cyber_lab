---
id: A7-03
title: TLS และ certificate — HTTPS ทำงานอย่างไร
minutes: 40
sources:
  - "เขียนจากความรู้ทั่วไปของผู้เขียนหลักสูตร (ตรวจกับ RFC 8446 (TLS 1.3), RFC 5280 (X.509), Mozilla SSL Configuration Guidelines) · ต่อยอด A3-06 · คำสั่ง openssl รันทดสอบกับเซิร์ฟเวอร์ localhost จริงแล้ว"
glossary:
  - { en: "certificate", say: "เซอร์ติฟิเคต", th: "เอกสารดิจิทัลที่ผูก public key กับตัวตน (โดเมน) โดยมีผู้ออกลงนาม", ex: "The certificate expired." }
  - { en: "certificate authority (CA)", say: "เซอร์ติฟิเคต ออเทอริตี", th: "องค์กรที่ลงนามรับรองใบรับรอง", ex: "A trusted CA signed it." }
  - { en: "chain of trust", say: "เชน ออฟ ทรัสต์", th: "สายความเชื่อถือ: ใบเว็บ → CA กลาง → CA ราก", ex: "Verify the chain of trust." }
  - { en: "handshake", say: "แฮนด์เชก", th: "ขั้นตอนตกลงกุญแจก่อนเริ่มส่งข้อมูล", ex: "The TLS handshake takes one round trip." }
  - { en: "SAN", say: "แซน", th: "Subject Alternative Name รายชื่อโดเมนที่ใบรับรองใช้ได้", ex: "Check the SAN field." }
  - { en: "man-in-the-middle (MITM)", say: "แมน อิน เดอะ มิดเดิล", th: "ผู้โจมตีแทรกกลางการสื่อสาร", ex: "TLS defends against MITM." }
  - { en: "certificate pinning", say: "เซอร์ติฟิเคต พินนิง", th: "ผูกแอปให้เชื่อเฉพาะใบ/กุญแจที่กำหนด", ex: "Mobile apps use pinning." }
---

> ทดลองกับเซิร์ฟเวอร์ **localhost ของคุณเอง** (สร้างใบรับรอง self-signed ในโฟลเดอร์ทดลอง) ผลลัพธ์ในบทนี้มาจากการรันจริง

## TLS แก้ปัญหาอะไร
TLS (สืบทอด SSL) ให้สามอย่างกับการเชื่อมต่อ: **ความลับ** (เข้ารหัส), **ความถูกต้อง** (ตรวจว่าข้อมูลไม่ถูกแก้), **การยืนยันตัวตนเซิร์ฟเวอร์** (ว่าคุยกับเว็บจริง ไม่ใช่ตัวปลอม) HTTPS = HTTP บน TLS (พอร์ต 443) เวอร์ชัน: **TLS 1.3** (แนะนำ), TLS 1.2 (ยังรับได้ถ้าตั้งค่าดี) · **SSL 2/3, TLS 1.0/1.1 เลิกใช้**

## Handshake แบบเข้าใจง่าย (TLS 1.3)
1. **ClientHello:** เบราว์เซอร์บอกเวอร์ชัน/ชุดเข้ารหัสที่รองรับ + ส่งครึ่งหนึ่งของการแลกกุญแจ (ECDHE) + ชื่อเว็บ (SNI)
2. **ServerHello:** เซิร์ฟเวอร์เลือกชุดเข้ารหัส + ครึ่งของตน → ทั้งสองฝ่ายคำนวณ **กุญแจ session** เดียวกันได้ (A7-02)
3. เซิร์ฟเวอร์ส่ง **ใบรับรอง** + **ลายเซ็น** พิสูจน์ว่าถือ private key ของใบนั้นจริง
4. เบราว์เซอร์ **ตรวจใบรับรอง** (ด้านล่าง) ถ้าผ่านเริ่มส่ง HTTP ที่เข้ารหัสด้วยกุญแจ session (symmetric, AES-GCM/ChaCha20)
ผลเชิงออกแบบ: ใช้ asymmetric เพื่อตกลงกุญแจและพิสูจน์ตัวตน แล้วใช้ symmetric เข้ารหัสข้อมูลจริง (เร็ว) · **forward secrecy** เพราะกุญแจ session ชั่วคราว

## ใบรับรอง X.509 ประกอบด้วยอะไร
| ฟิลด์ | ความหมาย |
|---|---|
| Subject | ใบนี้ออกให้ใคร (CN) |
| **SAN** | รายชื่อโดเมนที่ใช้ได้จริง (เบราว์เซอร์ดูฟิลด์นี้ ไม่ใช่ CN) |
| Issuer | CA ผู้ออก |
| Validity (notBefore/notAfter) | ช่วงเวลา (ปัจจุบัน ≤ ~13 เดือน; Let's Encrypt 90 วัน) |
| Public key | กุญแจสาธารณะของเจ้าของ |
| Signature | ลายเซ็นของ CA |
| Key Usage / Basic Constraints | ใช้ทำอะไรได้ / เป็น CA ได้ไหม |
ดูใบรับรองในเครื่อง:
```bash
openssl x509 -in s.crt -noout -subject -issuer -dates -ext subjectAltName
# subject=CN=localhost  issuer=CN=localhost  notAfter=...  DNS:localhost
```
`subject` = `issuer` หมายถึง **self-signed** (ลงนามเอง ไม่มีบุคคลที่สามรับรอง)

## เบราว์เซอร์ตรวจใบรับรองอย่างไร
1. **สาย trust:** ใบเว็บ ← CA กลาง (intermediate) ← **Root CA** ที่อยู่ใน trust store ของระบบ/เบราว์เซอร์ (ลายเซ็นแต่ละชั้นถูกต้อง)
2. **ชื่อตรง:** โดเมนที่เข้าตรงกับ SAN
3. **ยังไม่หมดอายุ** และยังไม่ถูก **เพิกถอน** (CRL / OCSP / OCSP stapling)
4. ใช้งานตามวัตถุประสงค์ (Key Usage)
ถ้าข้อใดล้มเหลว เบราว์เซอร์ขึ้นคำเตือน — **อย่าสอนผู้ใช้ให้กดข้ามคำเตือนจนเป็นนิสัย** นี่คือเหตุที่ MITM ได้ผล

### ทดลองกับเซิร์ฟเวอร์ localhost ของคุณ
```bash
mkdir ~/tlslab && cd ~/tlslab
openssl req -x509 -newkey rsa:2048 -nodes -keyout s.key -out s.crt -days 30 \
  -subj "/CN=localhost" -addext "subjectAltName=DNS:localhost"
openssl s_server -accept 8443 -cert s.crt -key s.key -www &            # เซิร์ฟเวอร์ทดสอบ (เฉพาะ localhost)

echo | openssl s_client -connect 127.0.0.1:8443 -servername localhost 2>&1 | grep -E "Protocol|Cipher is|Verify return"
#  Protocol: TLSv1.3   Cipher is TLS_AES_256_GCM_SHA384   Verify return code: 18 (self-signed certificate)

echo | openssl s_client -connect 127.0.0.1:8443 -CAfile s.crt -verify_hostname localhost 2>&1 | grep Verif
#  Verification: OK   Verify return code: 0 (ok)      ← เมื่อบอกว่าเชื่อใบนี้
kill %1
```
สิ่งที่เรียนรู้: (ก) เจรจาได้ TLS 1.3 + AES-256-GCM (ข) เมื่อไม่ได้เชื่อ CA นี้ ได้ error 18 ตรงกับคำเตือนในเบราว์เซอร์ (ค) เมื่อเพิ่มใบนี้เป็นที่เชื่อถือ ตรวจผ่าน → ความเชื่อถือมาจาก trust store ไม่ใช่การเข้ารหัสอย่างเดียว

## Certificate Authority และ Let's Encrypt
CA ที่ดีตรวจว่าผู้ขอเป็นเจ้าของโดเมนจริงก่อนออกใบ **Let's Encrypt** ออกใบฟรีอัตโนมัติผ่านโปรโตคอล ACME อายุ 90 วัน (ต่ออายุอัตโนมัติด้วย certbot) · **Certificate Transparency (CT):** CA ต้องบันทึกใบที่ออกลงบัญชีสาธารณะ ตรวจได้ (เช่น crt.sh) ว่ามีใครออกใบปลอมให้โดเมนเราไหม (เครื่องมือ Blue)

## ข้อผิดพลาดและการโจมตีที่เกี่ยวข้อง
| ปัญหา | อธิบาย | ป้องกัน |
|---|---|---|
| ใบหมดอายุ | บริการล่ม/ผู้ใช้ชินกับการกดข้าม | ต่ออายุอัตโนมัติ + แจ้งเตือนก่อนหมด |
| ชื่อไม่ตรง SAN | ใบผิดโดเมน | ออกใบให้ครบทุกชื่อ |
| **Private key รั่ว** | ใครก็ปลอมเป็นเว็บเราได้ | ปกป้อง key (สิทธิ์ 600), ออกใหม่+เพิกถอน |
| TLS เวอร์ชัน/ชุดเข้ารหัสเก่า | เสี่ยง downgrade (POODLE, BEAST ในอดีต) | ปิด TLS<1.2, ใช้ชุดที่ทันสมัย (Mozilla config) |
| **TLS stripping / MITM** | ผู้โจมตีลดระดับจาก HTTPS เป็น HTTP | **HSTS** + preload, redirect |
| CA ถูกเจาะ/ออกใบปลอม | ใบปลอมที่ถูกต้องตามกฎ | CT monitoring, CAA record, pinning (ใช้ระวัง) |
| Mixed content | หน้า HTTPS โหลดสคริปต์ HTTP | โหลดทุกอย่างผ่าน HTTPS |
| **TLS inspection ขององค์กร** | ไฟร์วอลล์ถอดรหัสแล้วเข้ารหัสใหม่ด้วย CA ขององค์กร | ถูกต้องตามนโยบายเท่านั้น ต้องแจ้งผู้ใช้ และปกป้อง CA นี้อย่างสูง |
- **คำเตือนของเบราว์เซอร์ = ข้อมูลความปลอดภัยจริง** ไม่ใช่รำคาญ
- **ข้อจำกัด:** TLS ปกป้องเส้นทาง ไม่ได้ปกป้องปลายทาง (เว็บที่มีช่องโหว่ยังโดนเจาะ, ผู้โจมตีก็ใช้ HTTPS ได้ — ใบรับรองไม่ได้รับรองว่าเว็บ "ดี" แค่ว่าเจ้าของโดเมนนี้จริง ฟิชชิงจำนวนมากมีรูปแม่กุญแจเช่นกัน)

## ตั้งค่าเซิร์ฟเวอร์ (หลักการ)
ใช้ตัวสร้างคอนฟิกของ Mozilla (ssl-config.mozilla.org) เลือกระดับ "Intermediate" หรือ "Modern" · เปิด TLS 1.2+1.3, HSTS, OCSP stapling · ตรวจเว็บของคุณเอง: `openssl s_client -connect host:443`, หรือเครื่องมือประเมินออนไลน์ (เฉพาะโดเมนของตน)

## มุมมอง Security
- **Blue:** จัดทำบัญชีใบรับรองและวันหมดอายุ, เฝ้า CT log, ต่ออายุอัตโนมัติ, ปกป้อง private key, ตรวจ TLS version/cipher ในการสแกนช่องโหว่; ในการวิเคราะห์เครือข่าย TLS ปิดเนื้อหา แต่ยังเห็น SNI, JA3/JA3S fingerprint, ขนาด/เวลา (A3-10)
- **Red (lab ตัวเอง):** ฝึกทำ MITM กับ lab ของตัวเองเพื่อเห็นว่าทำไมการเตือนใบรับรอง/HSTS สำคัญ

## ลองทำ
1. ทำการทดลอง `s_server` + `s_client` ด้านบนครบ สังเกต error 18 แล้วเปลี่ยนเป็นผ่านด้วย `-CAfile`
2. เปิดใบรับรองของเว็บที่คุณใช้ (คลิกแม่กุญแจ) บันทึก Issuer, Validity, SAN, และสาย trust
3. เปลี่ยนวันที่ใน `-days 1` ทดสอบว่ามีวิธีดูวันหมดอายุอย่างไร (`openssl x509 -enddate`)
4. ค้นโดเมนของตัวเอง (ถ้ามี) ใน crt.sh ดูว่ามีใบรับรองที่คุณไม่รู้จักไหม

## ทดสอบตัวเอง
1. HTTPS ให้สามอย่างอะไร — **เฉลย** ความลับ ความถูกต้อง การยืนยันตัวตนเซิร์ฟเวอร์
2. self-signed ต่างจากที่ CA ออกให้อย่างไร — **เฉลย** ไม่มีบุคคลที่สามที่เชื่อถือรับรอง เบราว์เซอร์เตือน
3. เบราว์เซอร์ตรวจใบรับรองอะไรบ้าง — **เฉลย** สาย trust, ชื่อตรง SAN, วันหมดอายุ/เพิกถอน, วัตถุประสงค์
4. ทำไมแม่กุญแจไม่ได้แปลว่าเว็บปลอดภัย — **เฉลย** แค่ยืนยันโดเมนและเข้ารหัสเส้นทาง เว็บฟิชชิงก็มีใบได้
5. HSTS กันอะไร — **เฉลย** กัน TLS stripping/ถูกลดระดับเป็น HTTP
