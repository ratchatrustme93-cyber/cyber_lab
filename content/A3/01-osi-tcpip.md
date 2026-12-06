---
id: A3-01
title: โมเดล OSI และ TCP/IP แบบเข้าใจง่าย
minutes: 20
lab: A3-L01
sources:
  - "How Linux Works (3rd ed.) บทที่ 9 Understanding Your Network and Its Configuration หัวข้อ 9.1-9.3 (Network Basics, Packets, Network Layers)"
  - "ตาราง OSI 7 ชั้น และการจับคู่การโจมตี/การป้องกันกับแต่ละชั้น เป็นการต่อยอดของผู้เขียนหลักสูตร"
glossary:
  - { en: "network", say: "เน็ตเวิร์ก", th: "เครือข่าย กลุ่มอุปกรณ์ที่สื่อสารกัน", ex: "A home network has a router." }
  - { en: "packet", say: "แพ็กเก็ต", th: "ข้อมูลที่ถูกตัดเป็นก้อนเล็กเพื่อส่งผ่านเครือข่าย", ex: "Data travels in packets." }
  - { en: "protocol", say: "โปรโตคอล", th: "ข้อตกลงรูปแบบการสื่อสาร", ex: "HTTP is a protocol." }
  - { en: "layer", say: "เลเยอร์", th: "ชั้น (ของระบบเครือข่าย)", ex: "Each layer has one job." }
  - { en: "header", say: "เฮดเดอร์", th: "ส่วนหัวของแพ็กเก็ตที่บอกที่อยู่และข้อมูลควบคุม", ex: "The header contains the address." }
  - { en: "encapsulation", say: "เอนแคปซูเลชัน", th: "การห่อข้อมูลทีละชั้นก่อนส่ง", ex: "Encapsulation adds headers." }
  - { en: "host", say: "โฮสต์", th: "เครื่องที่อยู่ในเครือข่าย", ex: "Each host has an address." }
---

## ทำไมต้องเข้าใจ "ชั้น" ของเครือข่าย

เวลามีเหตุผิดปกติ นักวิเคราะห์ต้องบอกให้ได้ว่า "ปัญหาอยู่ชั้นไหน" สายหลุด (ชั้นล่าง) ต่างจาก IP ผิด ต่างจากพอร์ตถูกปิด ต่างจากแอปตอบ 500 และการโจมตีแต่ละแบบก็เล็งแต่ละชั้นต่างกัน หนังสือ *How Linux Works* อธิบายว่าเครือข่ายที่ใช้งานได้ทุกตัวมี **network stack** (ชั้นซ้อนกัน) และข้อมูลต้องไหลผ่านชั้นเหล่านี้อย่างน้อย 2 ครั้ง (ลงที่ผู้ส่ง ขึ้นที่ผู้รับ)

## แพ็กเก็ต: ข้อมูลถูกหั่นเป็นชิ้น

ข้อมูลไม่เดินทางเป็นก้อนใหญ่ แต่ถูกหั่นเป็น **แพ็กเก็ต** แต่ละอันมี **header** (ใครส่ง ถึงใคร ชนิดอะไร) + **payload** (ข้อมูลจริง) ข้อดี: แชร์สายร่วมกันได้, ถ้าแพ็กเก็ตใดหายส่งซ้ำเฉพาะชิ้นนั้น

**Encapsulation (ห่อทีละชั้น):** เหมือนใส่จดหมายในซองแล้วใส่ซองใหญ่ซ้อนอีกชั้น
```
แอป:         [ ข้อมูล HTTP ]
ชั้น TCP:    [TCP hdr][ ข้อมูล HTTP ]
ชั้น IP:     [IP hdr][TCP hdr][ ข้อมูล HTTP ]
ชั้น Ethernet:[Eth hdr][IP hdr][TCP hdr][ ข้อมูล HTTP ][trailer]
```
ผู้รับแกะซองเข้าไปทีละชั้น

## โมเดล TCP/IP (4 ชั้น) — ที่ใช้จริงและตรงกับหนังสือ

| ชั้น | หน้าที่ | ตัวอย่าง โปรโตคอล | ที่อยู่/ตัวระบุ | ตัวอย่างเครื่องมือ |
|---|---|---|---|---|
| **Application** (แอปพลิเคชัน) | "ภาษา" ที่โปรแกรมคุยกัน | HTTP, HTTPS(TLS), DNS, SSH, FTP, SMTP | ชื่อโดเมน/URL | `curl`, `dig`, `ssh` |
| **Transport** (ทรานสปอร์ต) | ส่งให้ถึง *โปรแกรมที่ถูกตัว* ตรวจความครบถ้วน | **TCP, UDP** | **พอร์ต** | `ss`, `nc` |
| **Internet/Network** (อินเทอร์เน็ต) | พาแพ็กเก็ตจากเครื่องต้นทางไปปลายทางข้ามเครือข่าย | **IP**, ICMP | **IP address** | `ip`, `ping`, `traceroute` |
| **Link/Physical** (ลิงก์) | ส่งบิตบนสื่อจริง (สาย, Wi-Fi) ภายในเครือข่ายเดียว | Ethernet, Wi-Fi, ARP | **MAC address** | `ip link`, `ip neigh` |

หนังสือชี้ว่า: การประมวลผลชั้น Application อยู่ใน **user space** ส่วน Transport ลงไปจัดการโดย **kernel** เป็นหลัก (จำจากบทก่อนว่า kernel กับ user space ต่างกัน)

## โมเดล OSI (7 ชั้น) — ภาษาที่ทั้งวงการใช้คุย

OSI แตกชั้นละเอียดกว่า คนในวงการมักพูดว่า "ปัญหา Layer 2/3/4/7" เทียบกับ TCP/IP:

| OSI | ชื่อ | ตรงกับ TCP/IP | ตัวอย่าง |
|---|---|---|---|
| 7 | Application | Application | HTTP, DNS, SMTP |
| 6 | Presentation | Application | TLS (เข้ารหัส), รูปแบบข้อมูล |
| 5 | Session | Application | การจัดการ session |
| 4 | **Transport** | Transport | TCP, UDP, พอร์ต |
| 3 | **Network** | Internet | IP, ICMP, router |
| 2 | **Data Link** | Link | Ethernet, MAC, switch |
| 1 | Physical | Link | สาย, สัญญาณ, Wi-Fi |

ท่องจำง่าย (บนลงล่าง): **A**ll **P**eople **S**eem **T**o **N**eed **D**ata **P**rocessing (7→1) แต่จำสำคัญคือ **L2 = MAC/switch, L3 = IP/router, L4 = TCP/UDP/พอร์ต, L7 = แอป**

อุปกรณ์ตามชั้น: **switch** ทำงาน L2 (ดู MAC) · **router** ทำงาน L3 (ดู IP) · **firewall** ตั้งแต่ L3-L4 (IP/พอร์ต) ไปจนถึง L7 (WAF) · **load balancer** L4 หรือ L7

## ตัวอย่าง: เปิดเว็บ 1 ครั้ง ทำอะไรบ้าง
เปิด `http://shop.example.test/` :
1. **L7** เบราว์เซอร์ต้องการ IP ของชื่อ → ถาม DNS (บท A3-05)
2. **L3** ได้ IP แล้ว สร้างแพ็กเก็ตถึง IP นั้น ถ้าอยู่นอกเครือข่ายเดียวกัน ส่งให้ **default gateway** (router)
3. **L2** ถาม ARP หา MAC ของ gateway (บท A3-03) แล้วห่อเฟรม Ethernet
4. **L4** เปิด TCP ที่พอร์ต 80 ด้วย handshake 3 ทาง (บท A3-04)
5. **L7** ส่งคำขอ `GET / HTTP/1.1` ได้รับตอบกลับ (บท A3-06)

## มุมมอง Security: การโจมตีและการป้องกันตามชั้น

| ชั้น | ตัวอย่างการโจมตี | แนวป้องกัน |
|---|---|---|
| L1 | ตัดสาย, ดักสัญญาณ, เสียบอุปกรณ์แปลกปลอม | ควบคุมการเข้าถึงทางกายภาพ |
| L2 | **ARP spoofing**, MAC flooding | port security, dynamic ARP inspection, VLAN |
| L3 | IP spoofing, สแกนเครือข่าย, ICMP flood | firewall, ingress/egress filtering |
| L4 | **SYN flood**, สแกนพอร์ต | rate limit, SYN cookies, firewall |
| L7 | **SQL injection, XSS**, brute force, DNS poisoning | WAF, TLS, input validation, MFA |

**Blue Team:** ระบุให้ได้ว่าอาการอยู่ชั้นไหน แล้วเลือกเครื่องมือที่ตรงชั้น: `ping` (L3), `ss` (L4), `curl`/log เว็บ (L7), `tcpdump` (ทุกชั้นที่แพ็กเก็ตผ่าน) · **Red Team (lab ตัวเอง):** เครื่องมือสแกน/โจมตีก็แยกตามชั้นเช่นกัน การรู้ชั้นช่วยให้รู้ว่าอุปกรณ์ป้องกันตัวใดควรเห็นเหตุการณ์

## ลองทำ (Lab A3-L01)
1. `ip addr` อ่านว่าชั้นไหนเห็น MAC (`link/ether`) และชั้นไหนเห็น IP (`inet`)
2. `ip route` หา default gateway
3. จัดหมวด: `ping` `ss` `curl` `ip neigh` `dig` แต่ละตัวทำงานชั้นไหน

## ทดสอบตัวเอง
1. switch กับ router ต่างกันที่ชั้นใด — **เฉลย** switch L2 (MAC) · router L3 (IP)
2. พอร์ตอยู่ชั้นใด — **เฉลย** Transport (L4)
3. encapsulation คืออะไร — **เฉลย** ห่อข้อมูลด้วย header ทีละชั้นก่อนส่ง
4. TLS อยู่ OSI ชั้นไหน (โดยทั่วไป) — **เฉลย** 6 (Presentation) แต่ใน TCP/IP นับรวมใน Application
5. ARP spoofing เล็งชั้นใด — **เฉลย** L2
