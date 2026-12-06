---
id: A3-10
title: VPN, NAT และ proxy
minutes: 20
lab: A3-L01
sources:
  - "How Linux Works (3rd ed.) หัวข้อ 9.x NAT/private networks (IP masquerading), 9.6 default gateway, 10.7 Network Security (SSH tunnels, VPN)"
  - "ภาพรวม VPN (WireGuard/OpenVPN), forward/reverse proxy, jump host, และการใช้ในการโจมตี/ป้องกัน เป็นการต่อยอดของผู้เขียนหลักสูตร"
glossary:
  - { en: "NAT", say: "แนต", th: "การแปลง IP ภายในเป็น IP ภายนอก", ex: "NAT shares one public address." }
  - { en: "port forwarding", say: "พอร์ต ฟอร์เวิร์ดดิง", th: "ส่งต่อพอร์ตจากภายนอกเข้าเครื่องภายใน", ex: "Forward port 443 to the server." }
  - { en: "VPN", say: "วีพีเอ็น", th: "อุโมงค์เข้ารหัสเชื่อมเครือข่ายผ่านอินเทอร์เน็ต", ex: "Connect through the VPN." }
  - { en: "proxy", say: "พร็อกซี", th: "ตัวกลางส่งต่อคำขอแทน", ex: "Traffic goes through a proxy." }
  - { en: "tunnel", say: "ทันเนล", th: "การห่อทราฟฟิกหนึ่งไว้ในอีกโปรโตคอล", ex: "An SSH tunnel." }
  - { en: "bastion / jump host", say: "บาสเตียน", th: "เครื่องด่านหน้าสำหรับเข้าเครือข่ายภายใน", ex: "Log in to the jump host first." }
  - { en: "lateral movement", say: "แลทเทอรัล มูฟเมนต์", th: "การขยับข้ามเครื่องภายในเครือข่าย", ex: "Segmentation limits lateral movement." }
---

## NAT: หลาย IP ภายใน ใช้ IP ภายนอกร่วมกัน

IP ส่วนตัว (10.x, 192.168.x, 172.16-31.x) **ไม่ถูก route บนอินเทอร์เน็ต** แต่คอมพิวเตอร์ในบ้าน/ออฟฟิศอยากออกเน็ต → router ทำ **NAT** (Network Address Translation) แปลงต้นทางเป็น IP สาธารณะของ router หนังสือเรียกรูปแบบนี้ว่า IP masquerading และมันทำให้ "ภาพ" ของแพ็กเก็ตสับสนเล็กน้อยเมื่อดูที่ปลายต่างๆ

```
10.0.0.15:41822 ─▶ [router NAT] ─▶ 203.0.113.1:60112 ─▶ 198.51.100.99:443
  (ภายใน)          จดตาราง: 60112 ↔ 10.0.0.15:41822      (เซิร์ฟเวอร์ปลายทางเห็นแค่ 203.0.113.1)
```
ขากลับ router ดูตารางแล้วแปลงกลับ

| ประเภท | หมายถึง |
|---|---|
| **SNAT / masquerade** | แปลง *ต้นทาง* ขาออก (เครื่องในออกเน็ต) |
| **DNAT / port forwarding** | แปลง *ปลายทาง* ขาเข้า (เปิดเว็บเซิร์ฟเวอร์ภายในสู่ภายนอก) |
| **PAT** | NAT ที่ใช้ "พอร์ต" แยกการเชื่อมต่อ (แบบที่ใช้จริงส่วนใหญ่) |

### ผลทางความปลอดภัย
- NAT **ไม่ใช่ firewall** แต่มีผลข้างเคียงที่เครื่องภายนอกเริ่มเชื่อมเข้ามาเองไม่ได้ ถ้าไม่ตั้ง port forwarding (อย่าพึ่งเป็นการป้องกันหลัก)
- **ใน log เซิร์ฟเวอร์ปลายทางเห็น IP ของ NAT** ไม่ใช่เครื่องจริง ต้องอาศัย log ของ NAT/firewall (ที่มี timestamp + พอร์ต) เพื่อสืบว่าเครื่องภายในไหน
- **Port forwarding** เปิดช่องจากภายนอกเข้าภายใน ทุกกฎต้องมีเหตุผลและตรวจเป็นระยะ (หลายเหตุการณ์เริ่มจากกล้อง/NAS ที่ถูกเปิดไว้)
- เครื่องภายในที่ **ต่อออก** (reverse shell) ผ่าน NAT ได้โดยไม่ต้องเปิดอะไรเลย นั่นเป็นเหตุผลที่ผู้โจมตีนิยม reverse มากกว่า bind

## VPN: อุโมงค์เข้ารหัส

VPN ห่อทราฟฟิกด้วยการเข้ารหัสผ่านอินเทอร์เน็ต ทำให้เสมือนอยู่ในเครือข่ายเดียวกัน

| ใช้ทำอะไร | ตัวอย่าง |
|---|---|
| **Remote access** | พนักงานเข้าเครือข่ายบริษัทจากบ้าน |
| **Site-to-site** | เชื่อมสองสาขา |
| VPN ผู้บริโภค | ซ่อน IP จาก ISP/เว็บ (ย้ายความไว้ใจไปที่ผู้ให้บริการ VPN) |

โปรโตคอลที่พบ: **WireGuard** (ใหม่ เร็ว โค้ดเล็ก), **OpenVPN** (TLS), **IPsec/IKEv2** (องค์กร), L2TP/PPTP (เก่า PPTP ไม่ปลอดภัย)

**ผลต่อ Blue Team:** ทราฟฟิกใน VPN อ่านไม่ออก (เห็นแต่ปลายทาง VPN) → ต้องมี log ที่ VPN gateway (ใคร ต่อเมื่อไร จาก IP ไหน) และ MFA ที่ทางเข้า บัญชี VPN คือ "กุญแจหน้าบ้าน" ที่ถูกโจมตีบ่อยมาก (credential stuffing, ช่องโหว่ VPN appliance ที่ไม่อัปเดต)

## SSH tunnel (ในหนังสือเรื่อง network security)

SSH ใช้ห่อทราฟฟิกอื่นได้:
```bash
ssh -L 8080:db.internal:3306 user@bastion   # local forward: เปิดพอร์ต 8080 เครื่องเรา → ไป db.internal:3306 ผ่าน bastion
ssh -R 9000:localhost:22 user@public-host   # remote forward: เปิดพอร์ต 9000 บนปลายทาง ย้อนกลับมาที่เรา
ssh -D 1080 user@host                       # SOCKS proxy ผ่านเซิร์ฟเวอร์นั้น
ssh -J bastion user@internal                # jump host
```
ใช้ถูกต้อง: เข้าฐานข้อมูลภายในอย่างปลอดภัย · ใช้ผิด: **ผู้โจมตีใช้ SSH tunnel ทะลุ firewall และ pivot** เข้าเครือข่ายภายใน ตรวจด้วย `ss -tnp | grep ssh`, ดู `sshd_config` (`AllowTcpForwarding no` ถ้าไม่ต้องใช้), และ log

## Proxy

| ชนิด | อยู่ฝั่งใด | หน้าที่ |
|---|---|---|
| **Forward proxy** | ฝั่งผู้ใช้ | ผู้ใช้ออกอินเทอร์เน็ตผ่านมัน: กรอง URL, ล็อก, แคช (เช่น Squid) → ควบคุม **egress** |
| **Reverse proxy** | ฝั่งเซิร์ฟเวอร์ | รับคำขอแทนเว็บเซิร์ฟเวอร์: TLS termination, load balance, WAF, ซ่อนโครงสร้างภายใน (nginx, HAProxy, Cloudflare) |
| **SOCKS proxy** | ทั่วไป | ส่งต่อ TCP ทั่วไป |
| **Transparent proxy** | บังคับผ่านโดยผู้ใช้ไม่รู้ | |

**ใน nginx ของแล็บ:** เว็บเซิร์ฟเวอร์ที่ฟังพอร์ต 80 และ worker `www-data` คือรูปแบบเดียวกับ reverse proxy

### Security
- **Reverse proxy/WAF:** จุดเดียวที่ตรวจทราฟฟิกเข้าและซ่อนเซิร์ฟเวอร์จริง · ต้องส่ง IP จริงของผู้ใช้ต่อด้วย header `X-Forwarded-For` (ระวัง: ปลอมได้ ถ้าเชื่อ header นี้จากแหล่งที่ไม่ใช่ proxy ของเรา)
- **Forward proxy ของฝ่ายป้องกัน:** บังคับทุกเครื่องออกผ่านที่เดียว + allowlist ปลายทาง = ตัดช่องทาง C2 ไป IP ตรงๆ
- **ผู้โจมตีใช้ proxy/Tor/VPN** ซ่อนต้นทาง ดังนั้น IP ใน log ไม่ใช่ตัวตน → อย่าสรุปผู้กระทำจาก IP เดียว

## ภาพรวม: เส้นทางเข้าสู่เครือข่ายองค์กรที่ต้องตรวจ
อินเทอร์เน็ต → [firewall + NAT/port forward] → DMZ (reverse proxy/เว็บ) → [firewall] → เครือข่ายภายใน (แบ่ง VLAN: แอป, ฐานข้อมูล, พนักงาน, ผู้ดูแล) · VPN เป็นทางเข้าอีกทาง · **Bastion/jump host** เป็นประตูผู้ดูแลเพียงบานเดียว (มี MFA + บันทึกเซสชัน)

**Segmentation + Zero Trust:** ไม่เชื่อใจเพราะ "อยู่ในเครือข่ายเดียวกัน" ตรวจทุกคำขอ ลด lateral movement

## ลองทำ (Lab A3-L01)
1. `ip route` — default via อะไร (นั่นคือ gateway/NAT ของเครื่อง)
2. `sudo ss -tunap` — มีการเชื่อมต่อขาเข้าจาก IP ภายนอก (`203.0.113.77` → พอร์ต 80) และ SSH จากภายใน (`192.168.1.20`) แยกกลุ่มให้ได้ไหม
3. เขียนแผนภาพ (ด้วยมือ/ข้อความ) ว่าแพ็กเก็ตจาก reverse shell เดินทางจากเซิร์ฟเวอร์ออกไป 198.51.100.99 ผ่านอะไรบ้าง และจุดใดที่จะตัดได้ (egress firewall, proxy allowlist, DNS)

## ทดสอบตัวเอง
1. ทำไมปลายทางไม่เห็น IP ภายในของเรา — **เฉลย** NAT แปลงต้นทางเป็น IP สาธารณะของ router
2. DNAT ใช้ทำอะไร — **เฉลย** ส่งต่อทราฟฟิกขาเข้าไปเครื่องภายใน (port forwarding)
3. ทำไมผู้โจมตีชอบ reverse shell มากกว่า bind shell — **เฉลย** เริ่มเชื่อมต่อออก ผ่าน NAT/firewall ขาเข้าได้โดยไม่ต้องเปิดพอร์ต
4. forward proxy กับ reverse proxy ต่างกัน — **เฉลย** forward: ฝั่งผู้ใช้ออกเน็ต; reverse: ฝั่งเซิร์ฟเวอร์รับคำขอ
5. VPN gateway ควรมีอะไรเป็นพื้นฐาน — **เฉลย** MFA, log การเชื่อมต่อ, แพตช์ล่าสุด
