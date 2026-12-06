---
id: B3-06
title: ป้องกัน DNS, ARP spoofing และ DDoS
minutes: 35
sources:
  - "เขียนโดยผู้เขียนหลักสูตรจากความรู้ทั่วไป (RFC ของ DNSSEC/DoT/DoH, เอกสาร arpwatch, แนวปฏิบัติ DDoS ของผู้ให้บริการ) อ้างอิง ATT&CK T1557 (Adversary-in-the-Middle) และ T1498/T1499 (Network/Endpoint DoS) · ต่อยอด A3-02, A3-04 · ไม่ได้รันการโจมตีใดบนเครือข่ายจริง"
glossary:
  - { en: "ARP spoofing", say: "เออาร์พี สปูฟฟิง", th: "ปลอมคำตอบ ARP เพื่อให้ทราฟฟิกวิ่งผ่านเครื่องผู้โจมตี", ex: "ARP spoofing enables man-in-the-middle." }
  - { en: "DNS cache poisoning", say: "ดีเอ็นเอส แคช พอยซันนิง", th: "ใส่คำตอบ DNS ปลอมลงในแคชของ resolver", ex: "Cache poisoning redirects users." }
  - { en: "DNSSEC", say: "ดีเอ็นเอสเซก", th: "ลายเซ็นดิจิทัลของข้อมูล DNS เพื่อพิสูจน์ความถูกต้อง", ex: "Enable DNSSEC validation." }
  - { en: "DDoS", say: "ดีดอส", th: "การโจมตีให้บริการล่มด้วยทราฟฟิกจากหลายแหล่ง", ex: "Mitigate the DDoS at the edge." }
  - { en: "amplification", say: "แอมพลิฟิเคชัน", th: "ใช้บริการที่ตอบใหญ่กว่าคำถามเพื่อขยายทราฟฟิกใส่เหยื่อ", ex: "DNS amplification uses open resolvers." }
  - { en: "rate limiting", say: "เรต ลิมิตติง", th: "จำกัดจำนวนคำขอต่อเวลา", ex: "Apply rate limiting at the proxy." }
  - { en: "DHCP snooping / DAI", say: "ดีเอชซีพี สนูปปิง / ดีเอไอ", th: "ฟีเจอร์สวิตช์ที่กัน DHCP ปลอมและ ARP ปลอม", ex: "Enable DAI on the access switches." }
---

> บทนี้เน้น **การป้องกันและตรวจจับ** การทดลองโจมตี (ARP spoof ฯลฯ) ทำได้เฉพาะ **VM ในวงแล็บของคุณ** ที่แยกจากเครือข่ายจริง (A8-02, A8-03) ห้ามทำบน Wi-Fi/เครือข่ายที่ไม่ใช่ของคุณ ผมไม่ได้รันการโจมตีใดๆ

## 1) ARP spoofing (ATT&CK T1557.002)

**ARP** (A3-02) แปลง IP เป็น MAC ในวง LAN เดียวกัน และ **ไม่มีการยืนยันตัวตน** ใครตอบก่อน/ตอบบ่อยก็ถูกจำ ผู้โจมตีในวง LAN ส่ง ARP ปลอมบอกเหยื่อว่า "IP ของเกตเวย์คือ MAC ของฉัน" ทราฟฟิกจึงผ่านเครื่องผู้โจมตีก่อนออกเน็ต (**man-in-the-middle**): ดักอ่านข้อมูลที่ไม่เข้ารหัส, แก้ไขข้อมูล, ลงมัลแวร์ผ่านการดาวน์โหลด
**ตรวจจับ:**
- `ip neigh` / `arp -a`: **IP เดียวมีหลาย MAC** หรือ **MAC เดียวถูกอ้างโดยหลาย IP** โดยเฉพาะ MAC ของเกตเวย์เปลี่ยน
- เครื่องมือ: **arpwatch** (log การเปลี่ยนคู่ IP-MAC ส่งอีเมล), Suricata/Zeek (`arp` ผิดปกติ), กฎเฝ้า ARP reply ที่ไม่มีคำถาม (gratuitous ARP จำนวนมาก)
- อาการผู้ใช้: ใบรับรอง TLS เตือน (ถ้าผู้โจมตีพยายามสลับ HTTPS), เครือข่ายช้า, มี hop เพิ่มใน `traceroute`
```bash
ip neigh show                                # ตารางเพื่อนบ้าน: ดูซ้ำ MAC
ip neigh show | awk '{print $5}' | sort | uniq -d     # MAC ที่ถูกใช้กับมากกว่าหนึ่ง IP
```
**ป้องกัน:**
- **ที่สวิตช์ (ดีที่สุด):** *DHCP snooping* (จำว่าใครได้ IP อะไร) + **Dynamic ARP Inspection (DAI)** ทิ้ง ARP ที่ไม่ตรงตารางนั้น + *port security* (จำกัด MAC ต่อพอร์ต) + แยก VLAN (B3-01) ให้วงกว้างน้อยลง
- **เข้ารหัสทุกอย่าง:** HTTPS ที่ตรวจใบรับรองจริง, SSH ตรวจ fingerprint, VPN ขั้นต่ำสำหรับ Wi-Fi สาธารณะ · MITM จึงได้แค่ทราฟฟิกที่ไม่เข้ารหัส (HSTS ช่วยกัน downgrade)
- ตาราง ARP แบบ static สำหรับเกตเวย์ของเซิร์ฟเวอร์สำคัญ (จัดการยากในวงใหญ่)
- Wi-Fi: เปิด client isolation บน guest SSID

## 2) การโจมตี DNS และการป้องกัน

DNS เดิมไม่ได้ออกแบบให้ปลอดภัย (UDP, ไม่ยืนยันตัวตน) ภัยหลัก:
| ภัย | อธิบาย | ป้องกัน |
|---|---|---|
| **Cache poisoning** | ใส่คำตอบปลอมในแคช resolver ผู้ใช้ถูกพาไปเว็บปลอม | DNSSEC validation, ใช้ resolver ที่ patch และสุ่ม source port/transaction ID (มาตรฐานปัจจุบัน), ไม่ใช้ resolver สาธารณะที่ไม่รู้จัก |
| **DNS hijack / เปลี่ยนเรคคอร์ด** | ยึดบัญชี registrar/DNS แล้วเปลี่ยนเรคคอร์ดจริง | MFA ที่ registrar/DNS provider, registry lock, ตรวจ record เปลี่ยนด้วยการเฝ้า (monitor), จำกัดผู้เข้าถึง |
| **Dangling DNS / subdomain takeover** | CNAME ชี้บริการที่ปล่อยทิ้ง (S3, Heroku ฯลฯ) ผู้โจมตีไปจองแล้วได้ซับโดเมนของเรา | ตรวจรายการ DNS เป็นรอบ ลบเรคคอร์ดที่ชี้ปลายทางที่ไม่มีแล้ว |
| **DNS tunneling / C2** | ข้อมูลซ่อนใน query/answer (B2-04, B3-05) | บังคับใช้ resolver ภายใน, ตรวจชื่อยาว/ปริมาณ TXT, บล็อก DNS ตรงออกนอก (egress) |
| **DNS ทำให้เกิด amplification** | resolver เปิด (open resolver) ถูกใช้ขยายทราฟฟิก DDoS | อย่าเปิด recursive resolver ให้ทั้งอินเทอร์เน็ต จำกัดเฉพาะเครือข่ายตัวเอง (`allow-recursion`), ใช้ Response Rate Limiting (RRL) |
| **ดักอ่าน DNS** | ผู้ให้บริการ/ผู้ดักเห็นว่าเข้าเว็บไหน | DNS over TLS (DoT) / HTTPS (DoH) ระหว่างไคลเอนต์กับ resolver |
**ข้อควรระวัง DoH:** ผู้ใช้/มัลแวร์ที่ใช้ DoH ไปยัง resolver สาธารณะ **ข้ามการตรวจ DNS ขององค์กร** (B2-04) → องค์กรควรตั้งนโยบายให้ใช้ DoH/DoT ไปยัง resolver ภายในหรือบล็อก DoH ภายนอกที่ไม่ได้รับอนุญาต
**DNSSEC:** เซ็นโซนด้วยกุญแจ ผู้ตรวจ (validating resolver) ตรวจลายเซ็นได้ว่าคำตอบไม่ถูกแก้ ป้องกัน poisoning แต่ **ไม่เข้ารหัส** และ **ไม่ใช่ทุกโดเมนเซ็น** · ตรวจ: `dig +dnssec example.com` และดูแฟล็ก `ad` (authenticated data) เมื่อถาม validating resolver · ตั้งค่าและหมุนกุญแจผิดทำให้โดเมนล่มได้ จึงต้องวางแผนดี
ตรวจสุขภาพ DNS ของตัวเอง: เรคคอร์ด SPF/DKIM/DMARC ป้องกันปลอมอีเมลโดเมนเรา (ปลอมอีเมลเป็นภัยแยกที่เกี่ยวพัน), CAA จำกัดว่าใครออกใบรับรองให้โดเมนเราได้

## 3) DDoS (ATT&CK T1498/T1499)

**ประเภท:**
| ชั้น | ตัวอย่าง | เป้า |
|---|---|---|
| **Volumetric** | UDP flood, amplification (DNS, NTP, memcached) | กินแบนด์วิดท์ |
| **Protocol/State** | SYN flood, ACK flood | กินตารางสถานะของไฟร์วอลล์/เซิร์ฟเวอร์ |
| **Application (L7)** | HTTP flood, slowloris, ยิง endpoint หนัก (ค้นหา, login) | กิน CPU/DB ด้วยคำขอที่ "ดูถูกต้อง" |
**ตรวจจับ:** ทราฟฟิกขาเข้าพุ่ง (bps/pps/คำขอต่อวินาที), จำนวนการเชื่อมต่อค้าง (`ss -s`, `SYN-RECV` จำนวนมาก), log เว็บมีคำขอซ้ำจาก IP/UA จำนวนมาก, CPU/DB พุ่ง, latency เพิ่ม — **ใช้กราฟตัวชี้วัดเทียบ baseline** (ถ้าไม่มี baseline ไม่รู้ว่าผิดปกติแค่ไหน) เส้นแบ่งจาก "ผู้ใช้จริงเยอะขึ้นเพราะแคมเปญการตลาด" ต้องดูบริบท (flash crowd ไม่เหมือน DDoS: แหล่งกระจายตามภูมิศาสตร์ธรรมชาติ ทำธุรกรรมต่อเนื่อง)
**ป้องกัน (หลายชั้น):**
1. **ขอบเครือข่าย/ผู้ให้บริการ:** บริการ DDoS protection/CDN/WAF (เช่นที่มีกับคลาวด์/CDN) ซับแรงขนาดใหญ่ได้เกินที่องค์กรเดียวทำเองได้ — volumetric ใหญ่ **ต้องแก้ที่ upstream**
2. **เซิร์ฟเวอร์/ไฟร์วอลล์:** SYN cookies (`net.ipv4.tcp_syncookies=1`), จำกัด connection ต่อ IP (`nft ... ct count`), ปรับ timeout, rate limiting (เช่น ufw limit, nginx `limit_req`/`limit_conn`)
3. **แอป:** แคช, หน้าคงที่สำหรับเนื้อหาที่ไม่ต้องเปลี่ยน, queue/backpressure, จำกัดการค้นหาหนัก, CAPTCHA/ตรวจตัวตนก่อนทำงานหนัก, จำกัดขนาด body/จำนวนเรียก API ต่อคีย์
4. **สถาปัตยกรรม:** ซ่อน origin จริง (รับผ่าน CDN เท่านั้น ไฟร์วอลล์อนุญาตเฉพาะ IP ของ CDN), scale แนวนอน, หลายภูมิภาค
5. **อย่าเป็นผู้ถูกใช้ขยาย:** ปิด open resolver / NTP monlist / memcached บน UDP · ใช้ BCP38 (ตรวจ source address ขาออก) ที่ขอบของคุณ
6. **แผนรับมือ (runbook):** ใครตัดสินใจเปิดโหมดป้องกัน ติดต่อผู้ให้บริการอย่างไร หน้าสถานะสื่อสารกับลูกค้า (B5)
ตัวอย่าง nginx (แนวคิด ต้องทดสอบ):
```
limit_req_zone $binary_remote_addr zone=login:10m rate=5r/s;
server { location /admin/login { limit_req zone=login burst=10 nodelay; } }
```
**ข้อจำกัดสำคัญ:** DDoS ขนาดใหญ่ **ป้องกันเองจากเครื่องเดียวไม่ได้** ต้องมี upstream · rate limiting ต่อ IP ไม่ช่วยเมื่อโจมตีจากหลายแสน IP (botnet) และอาจกระทบผู้ใช้ที่อยู่หลัง NAT เดียวกัน

## ตารางสรุปสิ่งที่ควรเปิดใช้ (เช็กลิสต์ B3-06)
- [ ] สวิตช์: DHCP snooping + DAI + port security + แยก VLAN
- [ ] arpwatch/IDS เฝ้าการเปลี่ยน IP-MAC ของเกตเวย์
- [ ] HTTPS+HSTS ทุกเว็บ, SSH ตรวจ fingerprint, VPN บน Wi-Fi สาธารณะ
- [ ] resolver ภายใน validating DNSSEC, ไม่เปิด recursion ให้ภายนอก, จำกัด/บล็อก DNS และ DoH ขาออกที่ไม่ได้รับอนุญาต
- [ ] MFA + lock ที่ registrar/DNS, ตรวจ dangling DNS เป็นรอบ
- [ ] CDN/WAF/DDoS protection หน้าเว็บสำคัญ, ซ่อน origin
- [ ] SYN cookies, rate limit/limit_conn, ตัวชี้วัด baseline และแจ้งเตือน
- [ ] runbook DDoS และรายชื่อผู้ติดต่อ

## มุมมอง Security
- **Blue:** ป้องกันชั้นล่าง (L2, DNS) ด้วยฟีเจอร์สวิตช์/การเข้ารหัส เพราะโปรโตคอลเดิมไม่มีการยืนยันตัวตน · DDoS ต้องวางแผนก่อนเกิดเหตุเสมอ
- **Red (lab ตัวเอง):** ใน VM แล็บที่แยก ลอง ARP spoof ระหว่าง VM 2 เครื่องแล้วดูว่า `ip neigh` เปลี่ยนอย่างไร และการเข้ารหัสทำให้ผู้ดักอ่านอะไรไม่ได้ (เรียนจริงใน C7) — สังเกตว่าฝั่งตรวจเห็นอะไร

## ลองทำ
1. ใน VM แล็บ: ตรวจ `ip neigh show` ของเครื่องคุณ จดคู่ IP-MAC ของเกตเวย์เก็บเป็น baseline แล้วเขียนคำสั่งตรวจ MAC ซ้ำ
2. `dig +dnssec cloudflare.com` ดูแฟล็ก `ad` เมื่อถาม resolver ที่ validate และ `dig +short TXT yourdomain` ตรวจเรคคอร์ดความปลอดภัยอีเมลของโดเมนที่คุณเป็นเจ้าของ
3. ตั้ง `limit_req` บน nginx ในแล็บ ทดสอบด้วย `ab`/`curl` loop (เฉพาะเครื่องของคุณ) ดูผลเมื่อเกิน rate
4. เขียน runbook DDoS 1 หน้า: ตัวชี้วัดที่ดู ใครตัดสินใจ ติดต่อใคร ขั้นตอน

## ทดสอบตัวเอง
1. ทำไม ARP spoofing ทำได้ — **เฉลย** ARP ไม่มีการยืนยันตัวตน เครื่องจำคำตอบที่ได้รับ
2. DAI ทำอะไร — **เฉลย** สวิตช์ตรวจ ARP เทียบกับตารางจาก DHCP snooping แล้วทิ้งอันที่ไม่ตรง
3. DNSSEC ป้องกันอะไร และไม่ป้องกันอะไร — **เฉลย** ป้องกันคำตอบถูกแก้/ปลอม แต่ไม่เข้ารหัสและไม่ครอบคลุมทุกโดเมน
4. ทำไมไม่เปิด open resolver — **เฉลย** ถูกใช้ขยายทราฟฟิก DDoS ใส่เหยื่อ
5. DDoS volumetric ขนาดใหญ่ต้องรับมืออย่างไร — **เฉลย** แก้ที่ upstream (CDN/ผู้ให้บริการ) เครื่องเดียวรับไม่ไหว
