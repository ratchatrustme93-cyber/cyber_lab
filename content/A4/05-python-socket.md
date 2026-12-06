---
id: A4-05
title: Python — socket และการเขียน port scanner ใน lab
minutes: 35
lab: A3-L01
sources:
  - "Python for Security and Networking (3rd ed.), Black Hat Python (2nd ed.), Python Ethical Hacking from Scratch, Mastering Python Networking ในโฟลเดอร์ Ebook · How Linux Works หัวข้อ 10.9 Network Sockets"
  - "โค้ด socket / scanner และตัวป้องกัน allowlist เป็นของผู้เขียนหลักสูตร รันทดสอบกับ 127.0.0.1 จริง · หลักจริยธรรมอ้างอิงบท A3 และโมดูล C1"
glossary:
  - { en: "socket", say: "ซ็อกเก็ต", th: "ปลายทางการสื่อสาร (IP + พอร์ต) ที่โปรแกรมเปิดใช้", ex: "Open a TCP socket." }
  - { en: "connect", say: "คอนเนกต์", th: "เริ่มเชื่อมต่อไปยังปลายทาง", ex: "connect to port 22." }
  - { en: "timeout", say: "ไทม์เอาต์", th: "เวลารอสูงสุดก่อนยอมแพ้", ex: "Set a timeout of one second." }
  - { en: "banner", say: "แบนเนอร์", th: "ข้อความที่บริการส่งมาตอนเชื่อมต่อ (มักบอกเวอร์ชัน)", ex: "Grab the banner." }
  - { en: "port scan", say: "พอร์ต สแกน", th: "การไล่ลองเชื่อมต่อหลายพอร์ตเพื่อดูว่าอะไรเปิด", ex: "A port scan finds open ports." }
  - { en: "allowlist", say: "อัลโลว์ลิสต์", th: "รายการที่อนุญาตเท่านั้น", ex: "Only scan hosts on the allowlist." }
  - { en: "authorization", say: "ออเธอไรเซชัน", th: "การได้รับอนุญาต", ex: "You need written authorization." }
---

## ข้อบังคับก่อนเริ่ม (อ่านก่อนเขียนบรรทัดแรก)

การสแกนพอร์ตเครื่องที่ **ไม่ใช่ของคุณหรือไม่ได้รับอนุญาตเป็นลายลักษณ์อักษร อาจผิดกฎหมาย** (ไทย: พ.ร.บ.ว่าด้วยการกระทำความผิดเกี่ยวกับคอมพิวเตอร์ ฯ; ต่างประเทศมีกฎหมายคล้ายกัน) แม้ผู้สแกนไม่ได้ตั้งใจร้าย บทนี้จึงมีกติกาตายตัว:

1. สแกนได้เฉพาะ **`127.0.0.1` (เครื่องคุณเอง)**, VM/Docker ที่คุณสร้าง, หรือเครือข่ายที่มี **หนังสืออนุญาต** (Rules of Engagement)
2. โค้ดในบทนี้ **ฝังตัวกัน (allowlist)** ไว้ในตัวสคริปต์เอง — ถ้าจะแก้ ให้คิดก่อนว่ามีสิทธิ์จริงไหม
3. ห้ามใช้กับ IP ตัวอย่าง (`198.51.100.x`, `203.0.113.x`) — ไม่ใช่เครื่องจริง และห้ามใช้กับ IP ใดๆ ที่คุณไม่รู้ว่าใครเป็นเจ้าของ

จุดประสงค์ของบทนี้คือ **เข้าใจกลไกเพื่อป้องกัน**: รู้ว่า "ผู้สแกนเห็นอะไร" แล้วจะลดพื้นผิวและตรวจจับการสแกนได้ (บท A3-04, A3-09)

## socket คืออะไร

**socket** คือประตูที่โปรแกรมเปิดเพื่อคุยผ่านเครือข่าย (ตามหนังสือ How Linux Works เป็นหมวดวัตถุที่โปรแกรมใช้ส่ง-รับข้อมูลเครือข่าย) ใน Python โมดูล `socket` ห่อ API ระดับต่ำของระบบ

**เซิร์ฟเวอร์** = `bind` (ผูกที่อยู่:พอร์ต) → `listen` (รอรับ) → `accept` (รับการเชื่อมต่อ)
**ไคลเอนต์** = `connect` (เริ่มเชื่อมต่อ) → `send`/`recv` → `close`

### ทดลอง: เซิร์ฟเวอร์ echo ในเครื่องคุณเอง
เทอร์มินัล 1 (เซิร์ฟเวอร์):
```python
# echo_server.py
import socket
with socket.socket(socket.AF_INET, socket.SOCK_STREAM) as s:      # TCP over IPv4
    s.setsockopt(socket.SOL_SOCKET, socket.SO_REUSEADDR, 1)
    s.bind(("127.0.0.1", 9000))                                   # ผูกเฉพาะ loopback (ไม่เปิดให้เครื่องอื่น)
    s.listen()
    print("รออยู่ที่ 127.0.0.1:9000")
    conn, addr = s.accept()
    with conn:
        print("มีคนต่อเข้ามาจาก", addr)
        data = conn.recv(1024)
        conn.sendall(b"echo: " + data)
```
เทอร์มินัล 2 (ไคลเอนต์):
```python
# echo_client.py
import socket
with socket.create_connection(("127.0.0.1", 9000), timeout=3) as c:
    c.sendall(b"hello")
    print(c.recv(1024))          # b'echo: hello'
```
ระหว่างที่เซิร์ฟเวอร์รออยู่ ลองในเทอร์มินัล 3: `ss -tlnp | grep 9000` — คุณจะเห็น `LISTEN 127.0.0.1:9000` พร้อมชื่อ python3 (ย้อนดูบท A3-04)

**Security สำคัญ:** `bind(("0.0.0.0", ...))` เปิดให้ทุกเครื่องเข้าถึง; `127.0.0.1` เปิดเฉพาะในเครื่อง ใช้ loopback เป็นค่าเริ่มต้นเสมอเว้นแต่จำเป็น

## TCP connect scan: ตรรกะ

จากบท A3-04: ถ้าพอร์ตเปิด การเชื่อมต่อ TCP สำเร็จ (handshake เสร็จ), ถ้าปิด ได้ **refused** ทันที (RST), ถ้า firewall DROP จะ **timeout** `connect_ex()` คืนค่า 0 เมื่อสำเร็จ (ไม่ throw exception) จึงเหมาะกับสแกน

| ผลของ `connect_ex` | แปลว่า |
|---|---|
| `0` | **เปิด** (open) |
| `ECONNREFUSED` (111 บน Linux) | **ปิด** (closed) — มีเครื่องอยู่ แต่ไม่มีโปรแกรมรอ |
| timeout / `EAGAIN` | **ถูกกรอง** (filtered) — firewall ทิ้งแพ็กเก็ตเงียบ หรือเครื่องไม่อยู่ |

## port scanner สำหรับ lab (มี allowlist และจำกัดอัตรา)

```python
#!/usr/bin/env python3
"""lab_scan.py — TCP connect scanner สำหรับ lab ของตัวเองเท่านั้น
ใช้: python3 lab_scan.py 127.0.0.1 1-1024
"""
import errno, ipaddress, socket, sys, time

# ปลายทางที่อนุญาต "เท่านั้น" เพิ่มเมื่อมีสิทธิ์จริง (เช่น VM ใน lab network ของคุณ)
ALLOWED = [ipaddress.ip_network("127.0.0.0/8")]

def check_target(host: str) -> str:
    ip = ipaddress.ip_address(socket.gethostbyname(host))
    if not any(ip in net for net in ALLOWED):
        sys.exit(f"ปฏิเสธ: {ip} ไม่อยู่ใน ALLOWED — สแกนได้เฉพาะ lab ของตัวเอง")
    return str(ip)

def parse_ports(spec: str) -> range:
    a, _, b = spec.partition("-")
    lo, hi = int(a), int(b or a)
    if not (1 <= lo <= hi <= 65535) or hi - lo > 5000:
        sys.exit("ช่วงพอร์ตไม่ถูกต้อง (1-65535 และกว้างไม่เกิน 5000 พอร์ต)")
    return range(lo, hi + 1)

def scan_port(ip: str, port: int, timeout: float = 0.5) -> str:
    with socket.socket(socket.AF_INET, socket.SOCK_STREAM) as s:
        s.settimeout(timeout)
        code = s.connect_ex((ip, port))
        if code == 0:
            return "open"
        if code == errno.ECONNREFUSED:
            return "closed"
        return "filtered"

def grab_banner(ip: str, port: int) -> str:
    try:
        with socket.create_connection((ip, port), timeout=1) as s:
            s.settimeout(1)
            return s.recv(120).decode("utf-8", "replace").strip()
    except OSError:
        return ""

def main():
    if len(sys.argv) != 3:
        sys.exit(f"ใช้: {sys.argv[0]} HOST START-END")
    ip = check_target(sys.argv[1])
    ports = parse_ports(sys.argv[2])
    print(f"สแกน {ip} พอร์ต {ports.start}-{ports.stop - 1} (lab)")
    found = 0
    for p in ports:
        if scan_port(ip, p) == "open":
            found += 1
            b = grab_banner(ip, p)
            print(f"  {p:5d}/tcp  open   {b[:60]}")
        time.sleep(0.002)               # จำกัดอัตรา ไม่ยิงถี่เกินจำเป็น
    print(f"พบพอร์ตเปิด {found} พอร์ต")

if __name__ == "__main__":
    main()
```
ทดสอบ: เปิด `echo_server.py` (พอร์ต 9000) แล้วรัน `python3 lab_scan.py 127.0.0.1 8990-9010` ควรเห็น 9000 open ส่วนพอร์ตอื่นปิด และทดสอบ **การปฏิเสธ**: `python3 lab_scan.py 8.8.8.8 1-10` ต้องถูกปฏิเสธก่อนส่งแพ็กเก็ตใดๆ

### ทำไมโค้ดนี้ออกแบบแบบนี้
- **ตรวจปลายทางก่อนทุกอย่าง** (หลัก "fail closed": ไม่แน่ใจ = ไม่ทำ)
- **timeout สั้น** กันค้าง · **จำกัดช่วงและอัตรา** กันทำเครือข่ายล้นโดยไม่ตั้งใจ (การสแกนอาจทำให้บริการเล็กๆ ล่มได้)
- **ไม่มีโหมดซ่อนตัว (stealth/spoofing)** ในโค้ดเรียนรู้นี้ และไม่มีเหตุผลต้องมี
- เครื่องมือจริงที่ใช้ในงานที่ได้รับอนุญาต (Nmap) ดีกว่ามาก — โค้ดนี้มีไว้ **เข้าใจกลไก** (โมดูล C1 จะใช้ Nmap ใน lab)

## มองจากฝั่งป้องกัน: การสแกนมีหน้าตาอย่างไร

เมื่อมีคนรัน scanner ข้างบนใส่เครื่องเป้าหมาย ฝั่งป้องกันเห็น:
- **log firewall:** SYN จาก IP เดียวไปหลายพอร์ตในเวลาสั้น (`[UFW BLOCK]` ซ้ำ ๆ) · `tcpdump` เห็นลำดับ `[S]` แล้ว `[R.]` (ปิด) หรือ `[S]` เงียบ (filtered)
- **log แอป:** การเชื่อมต่อที่เปิดแล้วปิดทันทีโดยไม่ส่งข้อมูล (banner grab)
- **ตัวชี้วัด:** จำนวนพอร์ตปลายทางไม่ซ้ำต่อ IP ต้นทางต่อนาที เกินเกณฑ์ = สแกน

```python
# ตรวจแบบง่าย: ใน log ที่แยกฟิลด์ได้ (src, dport) นับพอร์ตปลายทางต่อ src
from collections import defaultdict
ports_by_src = defaultdict(set)
for src, dport in events:
    ports_by_src[src].add(dport)
suspects = [s for s, p in ports_by_src.items() if len(p) >= 20]
```
**มาตรการ:** ปิดบริการที่ไม่ใช้, firewall default deny (บท A3-09), rate-limit/fail2ban, ซ่อนเวอร์ชันใน banner, IDS (Suricata/Zeek — โมดูล B3) ที่มีกฎ "port scan"

> นักโจมตีที่เก่งสแกนช้า/กระจายแหล่ง/สุ่มลำดับ เพื่อเลี่ยงเกณฑ์ ดังนั้นต้องเก็บ **log การเชื่อมต่อทั้งหมด** (NetFlow/firewall) และวิเคราะห์ย้อนหลัง ไม่ใช่พึ่งการเตือนทันทีอย่างเดียว

## ลองทำ
1. รัน `echo_server.py` แล้วดู `ss -tlnp | grep 9000`
2. รัน `lab_scan.py 127.0.0.1 8990-9010` แล้วรัน `sudo tcpdump -n -i lo port 9000` ในอีกหน้าต่าง สังเกตแฟล็ก `[S]`, `[S.]`, `[R.]`
3. ทดสอบการปฏิเสธเป้าหมายนอก allowlist
4. เขียนกฎตรวจจับ "หลายพอร์ตต่อ IP" กับข้อมูล `tcpdump -n` ที่บันทึกไว้
5. (Lab A3-L01 ในแอป) ดูข้อมูลจริงจำลองของ `tcpdump` และ `ss` ว่าฝั่งเหยื่อเห็นการเชื่อมต่อแบบไหน

## ทดสอบตัวเอง
1. `connect_ex` คืน 0 หมายถึง — **เฉลย** เชื่อมต่อสำเร็จ พอร์ตเปิด
2. refused กับ timeout ต่างกัน — **เฉลย** refused = เครื่องตอบว่าไม่มีโปรแกรม (ปิด); timeout = ถูกทิ้งเงียบ (filtered)
3. ทำไม `bind("127.0.0.1")` ปลอดภัยกว่า `"0.0.0.0"` — **เฉลย** รับเฉพาะจากเครื่องตัวเอง
4. ทำไมตรวจ allowlist ก่อนส่งแพ็กเก็ต — **เฉลย** กันสแกนเครื่องที่ไม่มีสิทธิ์ (fail closed)
5. ฝั่งป้องกันเห็นการสแกนได้จากอะไร — **เฉลย** SYN จาก IP เดียวไปหลายพอร์ตในเวลาสั้น ตัวนับพอร์ตปลายทางไม่ซ้ำต่อ IP
