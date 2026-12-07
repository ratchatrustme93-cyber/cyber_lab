---
id: C4-01
title: "Python: Network Sniffer และ Packet Crafting (Scapy)"
minutes: 25
sources:
  - "ไม่ได้มาจากหนังสือ — เขียนจากความรู้ทั่วไปของผู้เขียนหลักสูตร (external drive Ebook ไม่ได้เสียบตอนเขียนบทนี้) ควรตรวจกับเอกสารทางการของ Scapy (scapy.net) ก่อนใช้งานจริง ไลบรารี scapy ไม่ได้ติดตั้งในเครื่องที่ใช้พัฒนาคอร์สนี้ จึงไม่มีการรันจริงประกอบบท ต่อยอดจาก A3-08 (tcpdump) ที่สอน packet capture แบบ passive ไปแล้ว"
glossary:
  - { en: "packet crafting", say: "แพ็กเกต คราฟติง", th: "สร้าง network packet เองทีละชั้น (header) แล้วส่งออกไปตามต้องการ", ex: "Scapy makes packet crafting straightforward in Python." }
  - { en: "raw socket", say: "รอว์ ซ็อกเก็ต", th: "socket ระดับต่ำที่เข้าถึง header ของ packet ได้ตรงๆ ต้องมีสิทธิ์สูง (root/CAP_NET_RAW)", ex: "Crafting packets requires a raw socket." }
  - { en: "layer (protocol layer)", say: "เลเยอร์", th: "ชั้นของ protocol ที่ซ้อนกัน (Ethernet/IP/TCP/HTTP) ตาม A3-01 OSI", ex: "Scapy lets you stack layers with the / operator." }
  - { en: "promiscuous mode", say: "โพรมิสคิวอัส โหมด", th: "โหมดที่ network interface รับ packet ทุกใบที่ผ่านมา ไม่ใช่แค่ที่ส่งถึงตัวเองเท่านั้น", ex: "Sniffing on a shared network requires promiscuous mode." }
  - { en: "ARP spoofing", say: "เออาร์พี สปูฟิง", th: "ส่ง ARP ปลอมหลอกให้เครื่องอื่นส่ง traffic มาผ่านเรา (ใช้โจมตี หรือใช้ demo ความเสี่ยงของ ARP ใน A3-03)", ex: "ARP spoofing is why switched networks still need protection." }
---

## Scapy คืออะไร ต่างจาก tcpdump อย่างไร
A3-08 สอน `tcpdump` ไปแล้ว ซึ่งเป็นเครื่องมือ **ดู** packet ที่ผ่านไปมา (passive capture) **Scapy** เป็นไลบรารี Python ที่ทำได้ทั้ง**ดูและสร้าง** packet เอง — คุณกำหนดได้ว่าจะให้ packet มี header แบบไหน ค่าอะไรบ้าง แล้วส่งออกไปจริง เหมาะกับการทดสอบว่าระบบ/firewall ตอบสนองต่อ packet รูปแบบต่างๆ อย่างไร (ไม่ใช่แค่ traffic ปกติที่แอปพลิเคชันสร้างให้)

## การสร้าง packet แบบซ้อนชั้น (concept, ไม่ได้รันจริงเพราะไม่มี scapy ติดตั้ง)
```python
from scapy.all import IP, TCP, ICMP, sr1, send

# สร้าง packet โดยซ้อนชั้นด้วยตัวดำเนินการ /  (เทียบ A3-01 OSI layers)
pkt = IP(dst="127.0.0.1") / TCP(dport=80, flags="S")   # SYN packet ไปยัง port 80
reply = sr1(pkt, timeout=2)   # ส่งแล้วรอรับ 1 คำตอบ (ต้องมีสิทธิ์ root/CAP_NET_RAW)

ping = IP(dst="127.0.0.1") / ICMP()
send(ping)
```
สังเกตว่าการเขียน `IP(...)/TCP(...)` คือการ "ซ้อนชั้น" protocol ตามโมเดล OSI ที่เรียนใน A3-01 — Scapy ทำให้แนวคิดที่เป็นนามธรรม (layer ซ้อนกัน) จับต้องได้เป็นโค้ดจริง

## Sniffing: ดักฟัง traffic ด้วย Python
```python
from scapy.all import sniff

def on_packet(pkt):
    if pkt.haslayer("TCP"):
        print(pkt.summary())

sniff(filter="tcp port 80", prn=on_packet, count=10)   # ต้องมีสิทธิ์สูง และ interface รองรับ promiscuous mode
```
หลักการเดียวกับ `tcpdump -i eth0 tcp port 80` ใน A3-08 แต่เขียนเป็นโค้ด Python ทำให้ประมวลผล/วิเคราะห์ packet ที่จับได้ต่อได้ง่ายกว่าการอ่านด้วยตา (เช่น เก็บสถิติ, ตรวจรูปแบบที่ผิดปกติแบบ real-time)

## ทำไมต้องมีสิทธิ์สูง (root/CAP_NET_RAW)
การสร้าง/ดัก packet ระดับ header ต้องใช้ **raw socket** ซึ่งระบบปฏิบัติการจำกัดให้เฉพาะ process ที่มีสิทธิ์สูงเท่านั้น (เทียบ C3-04 ที่สอนว่า `ping` มี capability `cap_net_raw` ติดตัวเพื่อทำสิ่งนี้ได้โดยไม่ต้องมี root เต็ม) นี่เป็นมาตรการป้องกันตามหลัก least privilege — ถ้าทุกโปรแกรมสร้าง packet ปลอมได้เสรี การปลอมแปลงข้อมูลเครือข่ายจะทำได้ง่ายเกินไป

## การใช้งานที่ถูกต้องตามขอบเขต (own-lab เท่านั้น)
- **ทดสอบ firewall/IDS ของตัวเอง:** ส่ง packet รูปแบบผิดปกติ (malformed header, flag combination แปลกๆ) ไปยังเครื่องทดสอบของตัวเอง ดูว่า firewall/IDS (B3) บล็อก/แจ้งเตือนหรือไม่
- **เข้าใจ ARP spoofing เพื่อป้องกัน:** A3-03 สอนแนวคิด ARP ไปแล้ว การใช้ Scapy demo การส่ง ARP reply ปลอมใน lab ของตัวเอง (isolated network) ช่วยให้เข้าใจว่าทำไมต้องมี Dynamic ARP Inspection บน switch จริง
- **เขียนเครื่องมือวัดประสิทธิภาพเครือข่ายเอง:** เช่นวัด latency/packet loss แบบกำหนดเองมากกว่า `ping` ธรรมดา

## มุมมอง Security
- **Blue:** เข้าใจว่า packet แปลกปลอมสร้างง่ายด้วยโค้ดไม่กี่บรรทัด ทำให้เห็นความสำคัญของ IDS/IPS ที่ตรวจ anomaly ระดับ packet (B3) ไม่ใช่เชื่อ header เพียงอย่างเดียว (เช่น source IP ปลอมแปลงได้เสมอใน packet ที่สร้างเอง)
- **Red (แนวคิด, lab ตัวเองเท่านั้น):** การ craft packet ที่ไม่ตรงกับพฤติกรรม stack เครือข่ายปกติ (malformed) ใช้ทดสอบความทนทานของ firewall/IDS — ต้องทำในเครือข่ายแยก (isolated) เท่านั้น เพราะอาจรบกวนอุปกรณ์เครือข่ายจริงได้

## ลองทำ
1. ติดตั้ง scapy ใน virtualenv แยก (`pip install scapy`) แล้วลองรัน `IP()/ICMP()` ส่งไปยัง `127.0.0.1` ของตัวเอง (ต้องใช้ `sudo`)
2. เขียนสคริปต์ sniff ที่กรองเฉพาะ `tcp port 443` แล้วนับจำนวน packet ที่จับได้ใน 10 วินาที
3. เปรียบเทียบผลลัพธ์ของ `tcpdump` (A3-08) กับ Scapy sniff บน traffic เดียวกัน ว่าให้ข้อมูลต่างกันอย่างไร

## ทดสอบตัวเอง
1. Scapy ต่างจาก tcpdump อย่างไร — **เฉลย** tcpdump ดักดู packet อย่างเดียว (passive) ส่วน Scapy ทำได้ทั้งดักดูและสร้าง/ส่ง packet เองได้ด้วย
2. ทำไมการสร้าง/ดัก packet ต้องมีสิทธิ์สูง — **เฉลย** เพราะต้องใช้ raw socket ซึ่ง OS จำกัดเฉพาะ process ที่มีสิทธิ์ root หรือ capability (เช่น CAP_NET_RAW) เพื่อป้องกันการปลอมแปลงข้อมูลเครือข่ายเสรี
3. `IP(dst=...)/TCP(dport=...)` ในโค้ด Scapy สื่อถึงแนวคิดอะไรจาก A3 — **เฉลย** การซ้อนชั้น protocol ตามโมเดล OSI/TCP-IP ที่เรียนใน A3-01
4. ทำไมการทดสอบ packet crafting ต้องทำใน lab แยกเครือข่ายเท่านั้น — **เฉลย** เพราะ packet ผิดปกติ/ปลอมแปลงอาจรบกวนอุปกรณ์เครือข่ายจริงหรือกระทบระบบที่ไม่เกี่ยวข้อง
5. ทำไมเข้าใจ packet crafting ช่วยงาน Blue ได้ — **เฉลย** เพราะเห็นว่า header ของ packet (เช่น source IP) ปลอมแปลงได้ง่าย ไม่ควรเชื่อถือเพียงอย่างเดียว ต้องมี IDS/IPS ตรวจ anomaly เพิ่ม
