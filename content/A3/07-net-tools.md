---
id: A3-07
title: เครื่องมือเครือข่าย — ip, ss, ping, traceroute, dig, curl
minutes: 25
lab: A3-L01
sources:
  - "How Linux Works (3rd ed.) บทที่ 9 (ip, route, ICMP/ping/traceroute, host/DNS tools) และ 10.5 Diagnostic Tools (netstat, lsof)"
  - "แนวทางวินิจฉัยทีละชั้น (troubleshooting ladder) และการเก็บหลักฐานก่อนตอบสนอง เป็นการต่อยอดของผู้เขียนหลักสูตร"
glossary:
  - { en: "ICMP", say: "ไอซีเอ็มพี", th: "โปรโตคอลควบคุม/วินิจฉัยของ IP (ping ใช้)", ex: "ping uses ICMP." }
  - { en: "latency", say: "เลเทนซี", th: "เวลาที่แพ็กเก็ตเดินทางไป-กลับ", ex: "High latency slows the site." }
  - { en: "packet loss", say: "แพ็กเก็ต ลอสส์", th: "สัดส่วนแพ็กเก็ตที่หาย", ex: "100% packet loss." }
  - { en: "hop", say: "ฮ็อป", th: "จุดผ่านแต่ละ router ระหว่างทาง", ex: "The route has six hops." }
  - { en: "timeout", say: "ไทม์เอาต์", th: "หมดเวลารอ", ex: "The request timed out." }
  - { en: "connection refused", say: "คอนเนกชัน รีฟิวส์ด", th: "ปลายทางปฏิเสธ (พอร์ตปิด)", ex: "Connection refused on port 80." }
  - { en: "troubleshooting", say: "ทรับเบิลชูตติง", th: "การไล่หาและแก้ปัญหา", ex: "Start troubleshooting at the lowest layer." }
---

## กล่องเครื่องมือ: เครื่องมือ → ชั้น → คำถามที่ตอบได้

| เครื่องมือ | ชั้น | ตอบคำถาม |
|---|---|---|
| `ip addr` / `ip -br a` | L2/L3 | เครื่องฉันมี IP อะไร อินเทอร์เฟซไหน UP ไหม |
| `ip route` | L3 | แพ็กเก็ตไปทางไหน gateway คืออะไร |
| `ip neigh` | L2 | MAC ของเพื่อนบ้าน/gateway |
| `ping` | L3 | ปลายทาง "ตอบ" ไหม ช้าแค่ไหน |
| `traceroute` | L3 | ผ่าน router ไหนบ้าง ติดตรงไหน |
| `dig` / `nslookup` / `host` | L7 (DNS) | ชื่อ → IP อะไร |
| `ss` | L4 | พอร์ตไหนเปิด ใครเชื่อมกับใคร (โปรเซสอะไร) |
| `curl` | L7 (HTTP) | เว็บตอบอะไร header อะไร |
| `tcpdump` | ทุกชั้น | แพ็กเกจจริงที่ผ่านการ์ดมีอะไร |

(หนังสือแนะนำ `ip` แทน `ifconfig`/`route`/`arp` ที่เก่ากว่า, `ss` ของ `netstat`)

## ip

```bash
ip addr            # หรือ ip a        — ที่อยู่ของทุกอินเทอร์เฟซ
ip -br a           # สรุปบรรทัดเดียวต่ออินเทอร์เฟซ
ip route           # ตาราง route
ip neigh           # ตาราง ARP
ip link            # สถานะลิงก์/MAC
```
อ่าน `ip addr`: `eth0: <BROADCAST,MULTICAST,UP,LOWER_UP>` UP = เปิดใช้ · `LOWER_UP` = มีสัญญาณสาย · `inet 10.0.0.15/24` IPv4+prefix · `link/ether` MAC · `state DOWN` = ไม่เชื่อม/ปิด

## ping (ICMP echo)

```
$ ping -c 4 203.0.113.10
64 bytes from 203.0.113.10: icmp_seq=1 ttl=57 time=12.5 ms
--- ping statistics ---
4 packets transmitted, 4 received, 0% packet loss
```
- **time** = latency · **ttl** = นับถอยหลังต่อฮอป (ใช้เดา OS/จำนวนฮอป: 64 มักเป็น Linux, 128 Windows)
- `Destination Host Unreachable` — ไม่รู้เส้นทาง/ARP ไม่ตอบ (ปัญหาใกล้ตัว) · เงียบแล้ว **100% packet loss** — อาจถูก firewall ทิ้ง ICMP หรือเครื่องปิด (**ping ไม่ตอบ ≠ เครื่องดับ**) · `Name or service not known` — แปลงชื่อไม่ได้ (ปัญหา DNS ไม่ใช่เครือข่าย)
- `-c N` ส่ง N ครั้ง (ไม่ใส่จะส่งไม่หยุดบน Linux)

## traceroute

แสดงทุก router ระหว่างทางโดยส่งแพ็กเก็ต TTL ต่ำๆ ทีละค่า ให้ router แต่ละตัวตอบ `time exceeded`:
```
 1  10.0.0.1  0.4 ms
 2  172.16.0.1  3.2 ms
 3  * * *             ← ไม่ตอบ (อาจ firewall ทิ้ง ไม่จำเป็นว่าเสีย)
 4  198.51.100.99  182.0 ms
```
ใช้หา "ติดที่ฮอปไหน" และ latency พุ่งตรงไหน

## ไล่ปัญหาแบบ "บันไดเครือข่าย" (ล่างขึ้นบน)

เมื่อ "เข้าเว็บไม่ได้" เรียงตรวจ:
1. `ip -br a` — อินเทอร์เฟซ UP มี IP ไหม? (ไม่มี = DHCP/สายเสีย)
2. `ip route` — มี default route ไหม?
3. `ping <gateway>` — คุยกับ router ได้ไหม?
4. `ping 8.8.8.8` (IP ตรง) — ออกอินเทอร์เน็ตได้ไหม?
5. `ping google.com` / `dig` — ถ้าข้อ 4 ผ่านแต่ข้อนี้ไม่ผ่าน = **DNS**
6. `curl -v https://...` — HTTP/TLS ตอบไหม?
7. `ss -tlnp` (บนเซิร์ฟเวอร์ปลายทาง) — โปรแกรมรอรับพอร์ตนั้นอยู่ไหม? firewall บล็อกไหม?

**อ่านอาการของ curl/telnet/nc ต่อพอร์ต:**
| อาการ | ความหมายส่วนใหญ่ |
|---|---|
| `Connection refused` (ทันที) | เครื่องถึงได้ แต่ **ไม่มีโปรแกรมรอพอร์ตนั้น** (หรือ firewall REJECT) |
| `Connection timed out` (นาน) | แพ็กเก็ต **ถูกทิ้งเงียบ** (firewall DROP) หรือ route ผิด |
| `Could not resolve host` | DNS |

## มุมมอง Security: ใช้เครื่องมือเดียวกันเป็นเข็มทิศ Incident Response

| สถานการณ์ | คำสั่งแรก | มองหาอะไร |
|---|---|---|
| IDS แจ้งการเชื่อมต่อแปลก | `sudo ss -tunap` | ESTAB ขาออกไป IP/พอร์ตแปลก + โปรเซส |
| สงสัย backdoor | `sudo ss -tlnp` | พอร์ต LISTEN นอกรายการ |
| ชื่อบริการพาไปเว็บแปลก | `dig` เทียบ `ping`/`curl` | hosts/DNS ถูกเปลี่ยน |
| เครื่องในเครือข่ายใหม่ | `ip neigh` | อุปกรณ์ที่ไม่รู้จัก, MAC ซ้ำ |
| ตรวจเส้นทางผิดปกติ | `traceroute` | route ถูกเบี่ยง (MITM/BGP hijack ระดับใหญ่) |
| เก็บหลักฐาน | `sudo tcpdump -w` | บันทึก pcap ก่อนตัดการเชื่อมต่อ |

**หลักปฏิบัติ IR:** **เก็บหลักฐานก่อนตัด** (บันทึกผล `ss`, `ps`, pcap สั้นๆ) → **ตัดการเชื่อมต่อ/กั้น** (kill + firewall) → **หาต้นเหตุและ persistence** → **กู้คืน** (ลำดับนี้ใน lab)

### Red Team (lab ตัวเอง)
เครื่องมือเหล่านี้คือชุดเดียวกับที่ผู้โจมตีใช้ "หลังเข้ามาได้" เพื่อสำรวจ (`ip a`, `ss -tlnp`, `ip neigh`, `cat /etc/hosts`) การตรวจจับคือจับ **ลำดับคำสั่งสำรวจ** ที่ผู้ใช้ปกติไม่รัน (บท A2-04 audit log, โมดูล B6)

## ลองทำ (Lab A3-L01)
ทำบันไดข้อ 1-7 ในแล็บ (ที่มี) แล้วสังเกตว่า `ping 198.51.100.99` ตอบ ~182 ms ทั้งที่เป็นเซิร์ฟเวอร์ผู้โจมตี — ping ตอบ ≠ ปลอดภัย แล้วลอง `traceroute 198.51.100.99` เทียบกับ `traceroute 203.0.113.10`

## ทดสอบตัวเอง
1. `Connection refused` กับ `timed out` ต่างกันอย่างไร — **เฉลย** refused = ไปถึงแต่ไม่มีโปรแกรมรอ; timed out = แพ็กเก็ตถูกทิ้ง/ไม่ถึง
2. ping ไม่ตอบแปลว่าเครื่องดับไหม — **เฉลย** ไม่เสมอไป ICMP อาจถูกบล็อก
3. ถ้า `ping 8.8.8.8` ได้แต่ `ping google.com` ไม่ได้ ปัญหาอยู่ที่ — **เฉลย** DNS
4. ทำไมใช้ `-n` กับ ss — **เฉลย** ไม่แปลงชื่อ เร็วและไม่ถูกหลอกด้วย DNS
5. เก็บหลักฐานอะไรก่อน kill โปรเซสที่ต้องสงสัย — **เฉลย** `ss -p`, `ps`, pcap สั้นๆ, path ไฟล์ของโปรเซส
