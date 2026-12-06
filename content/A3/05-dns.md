---
id: A3-05
title: DNS — การแปลงชื่อ และทำไมถึงเป็นเป้าโจมตี
minutes: 25
lab: A3-L01
sources:
  - "How Linux Works (3rd ed.) หัวข้อ 9.8.2 DNS and host, 9.15 Name resolution (/etc/hosts, /etc/resolv.conf, systemd-resolved, ลำดับการแปลงชื่อ)"
  - "ชนิด record, DNS tunneling/poisoning/hijack เป็นการต่อยอดของผู้เขียนหลักสูตร"
glossary:
  - { en: "DNS", say: "ดีเอ็นเอส", th: "ระบบแปลงชื่อโดเมนเป็น IP", ex: "DNS maps names to addresses." }
  - { en: "resolver", say: "รีโซลเวอร์", th: "ผู้ถาม DNS แทนเรา", ex: "The resolver asks the name server." }
  - { en: "record", say: "เรคคอร์ด", th: "รายการข้อมูลใน DNS", ex: "An A record holds an IPv4 address." }
  - { en: "domain", say: "โดเมน", th: "ชื่อเว็บ เช่น example.com", ex: "Register a domain." }
  - { en: "name server", say: "เนม เซิร์ฟเวอร์", th: "เซิร์ฟเวอร์ที่ตอบคำถาม DNS", ex: "Use a trusted name server." }
  - { en: "cache", say: "แคช", th: "ที่เก็บคำตอบไว้ใช้ซ้ำ", ex: "The answer is in the cache." }
  - { en: "TTL", say: "ทีทีแอล", th: "เวลาที่คำตอบใช้ได้ก่อนต้องถามใหม่", ex: "A TTL of 300 seconds." }
  - { en: "tunneling", say: "ทันเนลลิง", th: "ซ่อนข้อมูลในโปรโตคอลอื่น", ex: "DNS tunneling hides data." }
---

## DNS = สมุดโทรศัพท์ของอินเทอร์เน็ต

มนุษย์จำชื่อ (`shop.example.test`) แต่เครือข่ายใช้ IP DNS (Domain Name System) แปลงชื่อเป็นที่อยู่ ผ่านโปรโตคอลชั้น Application (ปกติ UDP พอร์ต 53, TCP เมื่อคำตอบใหญ่)

หนังสือชี้ว่า DNS ต่างจากองค์ประกอบเครือข่ายก่อนหน้า: **ไม่ใช่เรื่องของ "การเดินทาง" แต่ถ้าตั้งค่าผิด อินเทอร์เน็ตก็ใช้ไม่ได้ในทางปฏิบัติ**

## ลำดับที่เครื่อง Linux แปลงชื่อ (สำคัญมาก)

โปรแกรมทั่วไป (ping, curl, เบราว์เซอร์) เรียกฟังก์ชันของระบบ ซึ่งทำตามลำดับ:

1. ดู **`/etc/hosts`** ก่อน (override ด้วยมือ) — ถ้าพบชื่อ ใช้ IP นั้นเลย **ไม่ถาม DNS**
2. (แคชในเครื่อง เช่น systemd-resolved ถ้ามี)
3. ถาม **name server** ที่ระบุใน `/etc/resolv.conf` (หรือ `resolvectl status`)

ตัวอย่าง `/etc/resolv.conf`:
```
nameserver 127.0.0.53     # ตัวแคชในเครื่อง (systemd-resolved) ซึ่งต่อไปถามเซิร์ฟเวอร์จริง
search example.test       # ต่อท้ายชื่อสั้นๆ ให้
```
ถ้าเห็น `127.0.0.53` หรือ `127.0.0.1` แปลว่ามีตัวแคชในเครื่อง ดูเซิร์ฟเวอร์ต้นทางจริงด้วย `resolvectl status`

**ข้อสำคัญสำหรับนักวิเคราะห์:** `dig` และ `nslookup` ถาม **DNS โดยตรง ข้าม /etc/hosts** แต่ `ping`, `curl`, เบราว์เซอร์ **อ่าน hosts ก่อน** ดังนั้นถ้าสองเครื่องมือให้คำตอบ **ไม่ตรงกัน** = มีอะไรแก้ชื่อในเครื่อง (hosts ถูกแก้ หรือ cache ถูกวางยา) — นี่คือเทคนิคที่ใช้ใน lab

## Record ที่ต้องรู้

| ชนิด | เก็บอะไร | ตัวอย่าง |
|---|---|---|
| **A** | ชื่อ → IPv4 | `shop.example.test. A 203.0.113.5` |
| **AAAA** | ชื่อ → IPv6 | |
| **CNAME** | ชื่อเล่นชี้ไปอีกชื่อ | `www → shop` |
| **MX** | เซิร์ฟเวอร์รับเมล (พร้อมลำดับความสำคัญ) | `10 mail.shop.example.test.` |
| **TXT** | ข้อความ (SPF/DKIM/DMARC, ยืนยันโดเมน) | `v=spf1 -all` |
| **NS** | name server ของโดเมน | |
| **PTR** | IP → ชื่อ (reverse lookup) | ใช้ใน log/ตรวจสแปม |
| **SOA** | ข้อมูลโซน | |

**TTL:** เวลา (วินาที) ที่แคชเก็บคำตอบก่อนต้องถามใหม่ TTL สั้น = เปลี่ยนเร็ว แต่ก็ถูกใช้ใน fast-flux ของมัลแวร์ด้วย

### โครงสร้างชื่อและการ resolve
`www.shop.example.test.` อ่านจากขวา: root (`.`) → `test` (TLD) → `example` → `shop` → `www` resolver ถามไล่จาก root → TLD → name server ของโดเมน แล้วแคชคำตอบไว้ (คนละเรื่องกับ *recursive* ที่ resolver ทำให้เรา และ *authoritative* ที่ตอบเป็นเจ้าของโซน)

## เครื่องมือ

```bash
dig shop.example.test              # ถามแบบเต็ม (ดูหัวข้อ ANSWER)
dig shop.example.test +short       # เฉพาะคำตอบ
dig shop.example.test MX           # ระบุชนิด
dig @8.8.8.8 shop.example.test     # ถาม server ที่เลือก
dig -x 203.0.113.5                 # reverse (PTR)
nslookup shop.example.test
host shop.example.test             # (หนังสือแนะนำ)
cat /etc/hosts; cat /etc/resolv.conf
```
`status: NOERROR` พบ · `NXDOMAIN` ไม่มีชื่อนี้ · `SERVFAIL` เซิร์ฟเวอร์มีปัญหา

## มุมมอง Security — ทำไม DNS เป็นเป้าและช่องทาง

| ภัย | อธิบาย | ตรวจ/ป้องกัน |
|---|---|---|
| **hosts file hijack** | มัลแวร์แก้ `/etc/hosts` ให้ชื่อสำคัญ (อัปเดต, ธนาคาร) ชี้ไปเครื่องผู้โจมตี | ตรวจ hosts ว่ามีบรรทัดแปลก; เทียบ `dig` กับ `ping`; FIM บน /etc/hosts (lab นี้) |
| **DNS spoofing / cache poisoning** | ยัดคำตอบปลอมเข้าแคชของ resolver | DNSSEC, resolver ที่อัปเดต, ใช้ TLS ตรวจใบรับรอง |
| **DNS hijack ที่ router** | แก้ DNS server ใน router บ้าน/องค์กร | ล็อกการตั้งค่า router, ตรวจ `resolv.conf`/DHCP |
| **DNS tunneling** | ซ่อนข้อมูล/คำสั่งในชื่อโดเมน (`aGVsbG8.evil.test`) ผ่านพอร์ต 53 ที่ firewall มักเปิด | ดู query ชื่อ **ยาวผิดปกติ/ถี่/สุ่ม**, ปริมาณ TXT, โดเมนที่เพิ่งจดทะเบียน |
| **DGA (domain generation algorithm)** | มัลแวร์สร้างโดเมนสุ่มจำนวนมาก (`xk3ja9.test`) เพื่อหา C2 | NXDOMAIN พุ่ง, ชื่อไม่เป็นคำ |
| **Phishing/typosquatting** | โดเมนเลียนแบบ `examp1e.test` | เฝ้าระวังโดเมนคล้าย, DMARC |
| **Subdomain takeover** | CNAME ชี้ไปบริการที่ถูกลบ ผู้อื่นยึดได้ | ตรวจ DNS record ที่ค้างเป็นระยะ |
| **DNS amplification DDoS** | UDP spoof + คำตอบใหญ่ | ปิด open resolver |

### Blue Team: Logging DNS
เก็บ DNS query log ที่ resolver (แหล่งข้อมูลทรงคุณค่าที่สุดแหล่งหนึ่ง): เครื่องไหนถามชื่ออะไร เมื่อใด ค้นหา IOC (โดเมนอันตรายที่รู้) ได้ย้อนหลัง และใช้เป็นฐานตรวจ tunneling/DGA ในบท B

### Red Team (lab ตัวเอง)
การแก้ hosts เป็นเทคนิค persistence/redirect ง่ายๆ ที่ไม่ต้องแตะเครือข่าย ฝ่ายป้องกันตอบด้วย **ตรวจความเสมอภาคของคำตอบ** (hosts vs DNS) และตรวจความสมบูรณ์ไฟล์

## ลองทำ (Lab A3-L01)
1. `cat /etc/hosts` และ `cat /etc/resolv.conf`
2. `dig updates.shop.example.test +short` แล้ว `ping -c 1 updates.shop.example.test` เทียบ IP (q6, q7)
3. แก้ hosts โดยไม่มีตัวแก้ไข: `grep -v 198.51.100.99 /etc/hosts > /tmp/h` แล้ว `sudo cp /tmp/h /etc/hosts`
4. ตรวจซ้ำด้วย ping และ curl

## ทดสอบตัวเอง
1. ทำไม dig กับ ping ให้ IP ต่างกันได้ — **เฉลย** ping อ่าน /etc/hosts ก่อน dig ถาม DNS ตรง
2. `NXDOMAIN` แปลว่า — **เฉลย** ไม่มีชื่อนี้ในระบบ DNS
3. record ใดบอกที่รับเมล — **เฉลย** MX
4. DNS tunneling ตรวจจากอะไร — **เฉลย** ชื่อโดเมนยาว/สุ่ม ปริมาณถามถี่ไปยังโดเมนเดียว TXT ขนาดใหญ่
5. ทำไมพอร์ต 53 ขาออกจึงต้องควบคุม — **เฉลย** ผู้โจมตีใช้ลักลอบข้อมูล/C2 เพราะมักถูกเปิดไว้
