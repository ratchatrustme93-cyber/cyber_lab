---
id: A4-03
title: Python พื้นฐานสำหรับสาย security
minutes: 40
lab: A4-L01
sources:
  - "Python for Beginners, Exploring Python Basics, Dead-Simple Python, Python for Security and Networking (3rd ed.), Python for Cybersecurity (Wiley) ในโฟลเดอร์ Ebook"
  - "โครงสร้างบทและตัวอย่างโค้ดเป็นของผู้เขียนหลักสูตร (รันทดสอบกับ Python 3 จริง) · รายละเอียดภาษาอ้างอิง docs.python.org"
glossary:
  - { en: "string", say: "สตริง", th: "ข้อความ", ex: "A string in quotes." }
  - { en: "list", say: "ลิสต์", th: "ชุดข้อมูลเรียงลำดับ", ex: "A list of IP addresses." }
  - { en: "dictionary", say: "ดิกชันนารี", th: "ชุดข้อมูลแบบคีย์-ค่า", ex: "Count in a dictionary." }
  - { en: "function", say: "ฟังก์ชัน", th: "ชุดคำสั่งที่ตั้งชื่อ", ex: "Write a function." }
  - { en: "module / import", say: "โมดูล / อิมพอร์ต", th: "ไฟล์โค้ดที่นำมาใช้", ex: "Import the re module." }
  - { en: "exception", say: "เอ็กเซ็ปชัน", th: "ข้อผิดพลาดตอนรัน", ex: "Handle the exception." }
  - { en: "virtual environment", say: "เวอร์ชวล เอ็นไวรอนเมนต์", th: "พื้นที่แยกแพ็กเกจของแต่ละโปรเจกต์", ex: "Create a venv." }
  - { en: "iterate", say: "อิเทอเรต", th: "วนผ่านทีละรายการ", ex: "Iterate over the lines." }
---

## ทำไมต้อง Python

Bash เก่งงานสั้น Python เก่ง **งานที่มีโครงสร้าง**: แยกข้อมูล, เรียก API, ทำตาราง/สถิติ, เครือข่าย, เขียนเครื่องมือที่ดูแลต่อได้ เครื่องมือความปลอดภัยจำนวนมาก (Scapy, Impacket, Volatility, ฯลฯ) เขียนด้วย Python ทักษะนี้แยกผู้ใช้เครื่องมือออกจากผู้สร้างเครื่องมือ

ตรวจเครื่อง: `python3 --version` · รันไฟล์: `python3 script.py` · ลองสด: `python3` (พิมพ์ `exit()` ออก)

> เช่นเดียวกับบท Bash: **ลองบนเครื่องจริงของคุณ** ในโฟลเดอร์ทดลอง

## 1) ค่า ตัวแปร และชนิดข้อมูล

```python
name = "somchai"            # str  (ข้อความ)
count = 5                   # int  (จำนวนเต็ม)
ratio = 0.75                # float
ok = True                   # bool
nothing = None
print(f"{name} มี {count} รายการ")      # f-string: ฝังตัวแปรใน {} (ใช้บ่อยที่สุด)
print(type(count))                       # <class 'int'>
```
ข้อความ: `s.upper()`, `s.lower()`, `s.strip()` (ตัดช่องว่างหัวท้าย), `s.split(",")` (ตัดเป็นลิสต์), `",".join(items)`, `s.replace("a","b")`, `s.startswith("GET")`, `"x" in s` (มีไหม), `s[0]`, `s[-1]`, `s[2:5]` (slicing)

## 2) ลิสต์ ดิกชันนารี เซต

```python
ips = ["10.0.0.5", "198.51.100.7", "10.0.0.5"]
ips.append("203.0.113.9")                 # เพิ่ม
print(len(ips), ips[0], ips[-1])
unique = set(ips)                          # เซต = ไม่ซ้ำ ({...}) ตรวจ "มีอยู่ไหม" เร็วมาก
bad = {"198.51.100.7", "203.0.113.9"}      # รายการ IOC
print([ip for ip in ips if ip in bad])     # list comprehension: กรองสั้นๆ

counts = {}                                # ดิกชันนารี: คีย์ → ค่า
for ip in ips:
    counts[ip] = counts.get(ip, 0) + 1     # .get(คีย์, ค่าเริ่มต้น) ไม่ error ถ้ายังไม่มี
print(counts)                              # {'10.0.0.5': 2, ...}
```
เครื่องมือสำเร็จรูป: `from collections import Counter; Counter(ips).most_common(3)` = "sort|uniq -c|sort -rn|head" ของ Python

## 3) เงื่อนไข และลูป

```python
status = 404
if status == 200:
    print("ok")
elif status in (401, 403):
    print("ถูกปฏิเสธ")
elif status >= 500:
    print("ฝั่งเซิร์ฟเวอร์พัง")
else:
    print("อื่นๆ")

for i, ip in enumerate(ips, start=1):      # enumerate = ได้ลำดับมาด้วย
    print(i, ip)
while count > 0:
    count -= 1
```
**การเยื้อง (indentation) คือไวยากรณ์** ใช้ 4 ช่องว่างต่อชั้น ห้ามผสม tab กับ space

## 4) ฟังก์ชัน

```python
def is_private(ip: str) -> bool:
    """IP ภายใน (RFC1918) ไหม"""
    a, b = (int(x) for x in ip.split(".")[:2])
    return a == 10 or (a == 172 and 16 <= b <= 31) or (a == 192 and b == 168)

print(is_private("10.0.0.5"), is_private("198.51.100.7"))   # True False
```
ใช้ type hint (`ip: str`) และ docstring เพื่อให้คนอ่าน (รวมตัวคุณในอนาคต) เข้าใจ

## 5) ไฟล์ และการจัดการข้อผิดพลาด

```python
from pathlib import Path

def read_lines(path: str) -> list[str]:
    try:
        with open(path, encoding="utf-8", errors="replace") as f:   # with = ปิดไฟล์ให้เองเสมอ
            return [ln.rstrip("\n") for ln in f]
    except FileNotFoundError:
        print(f"ไม่พบไฟล์ {path}")
        return []
    except PermissionError:
        print(f"ไม่มีสิทธิ์อ่าน {path} (ลอง sudo หรือเช็คกลุ่ม adm)")
        return []
```
- `errors="replace"` กัน log ที่มีไบต์แปลก ๆ (หรือจงใจใส่มา) ทำสคริปต์ล้ม
- เขียนไฟล์: `with open("out.txt","w") as f: f.write("...\n")` (`"a"` = ต่อท้าย)
- `Path("/var/log").glob("*.log")` ไล่ไฟล์; `Path(p).stat().st_size` ขนาด

อ่านไฟล์ใหญ่ **ทีละบรรทัด** (`for ln in f`) ไม่ใช่ `f.read()` ทั้งก้อน ไม่เปลืองหน่วยความจำ

## 6) โมดูลที่ใช้บ่อยในงาน security (ใน standard library ไม่ต้องติดตั้ง)

| โมดูล | ใช้ทำอะไร |
|---|---|
| `sys` | `sys.argv` อาร์กิวเมนต์, `sys.exit(2)` |
| `argparse` | รับอาร์กิวเมนต์/ตัวเลือกแบบมืออาชีพ |
| `re` | regex (บท A4-07) |
| `collections` | `Counter`, `defaultdict` |
| `json`, `csv` | อ่าน/เขียน JSON, CSV |
| `datetime` | เวลา (`datetime.strptime`) |
| `hashlib` | แฮช (`hashlib.sha256(data).hexdigest()`) |
| `ipaddress` | ตรวจ IP/CIDR อย่างถูกต้อง |
| `socket` | เครือข่ายระดับต่ำ (บท A4-05) |
| `subprocess` | เรียกคำสั่งภายนอก (ระวัง!) |
| `pathlib`, `os`, `shutil` | ไฟล์/โฟลเดอร์ |

```python
import ipaddress, hashlib
net = ipaddress.ip_network("10.0.0.0/24")
print(ipaddress.ip_address("10.0.0.77") in net, net.num_addresses)   # True 256
print(hashlib.sha256(b"hello").hexdigest())
```
(เชื่อมกับบท A3-02: ให้ Python คำนวณ CIDR แทนคิดมือ)

## 7) สคริปต์ที่มีโครงสร้าง

```python
#!/usr/bin/env python3
"""count_ips.py — นับ IP ที่ขึ้นต้นบรรทัดของไฟล์ log"""
import argparse, sys
from collections import Counter

def main() -> int:
    ap = argparse.ArgumentParser(description="นับ IP ใน log")
    ap.add_argument("logfile")
    ap.add_argument("-n", "--top", type=int, default=5)
    args = ap.parse_args()
    try:
        with open(args.logfile, encoding="utf-8", errors="replace") as f:
            c = Counter(ln.split(" ", 1)[0] for ln in f if ln.strip())
    except OSError as e:
        print(f"อ่านไฟล์ไม่ได้: {e}", file=sys.stderr)
        return 1
    for ip, n in c.most_common(args.top):
        print(f"{n:6d}  {ip}")
    return 0

if __name__ == "__main__":     # รันเฉพาะเมื่อเรียกเป็นสคริปต์ ไม่ใช่ตอน import
    sys.exit(main())
```
รัน: `python3 count_ips.py /var/log/nginx/access.log -n 3`

## 8) Virtual environment และแพ็กเกจ

```bash
python3 -m venv .venv            # สร้างพื้นที่แยก
source .venv/bin/activate        # เปิดใช้ (พรอมต์ขึ้น (.venv))
pip install requests             # ติดตั้งเฉพาะในนี้
pip freeze > requirements.txt    # บันทึกเวอร์ชัน
deactivate
```
ทำไมสำคัญด้าน security: แยกแพ็กเกจแต่ละโปรเจกต์ ไม่ปนกับระบบ · **ระวัง supply chain:** ตรวจชื่อแพ็กเกจให้ถูก (typosquatting เช่น `reqeusts`), ปักเวอร์ชัน, ติดตั้งจากแหล่งที่ไว้ใจ, อย่า `pip install` สคริปต์ที่ไม่ได้อ่านด้วย sudo

## มุมมอง Security: ข้อควรระวังตอนเขียน Python

| ความเสี่ยง | อย่าทำ | ทำแทน |
|---|---|---|
| **Command injection** | `os.system("ping " + host)`, `subprocess.run(cmd, shell=True)` | `subprocess.run(["ping","-c","1",host], check=True)` (ลิสต์ ไม่ใช้ shell) + ตรวจ `host` ด้วย `ipaddress` |
| **Code injection** | `eval(input())`, `exec(data)` | `json.loads`, `ast.literal_eval` |
| **Deserialization** | `pickle.loads(ข้อมูลจากภายนอก)` (รันโค้ดได้) | `json` |
| **Path traversal** | `open(base + user_input)` | `Path(base,u).resolve()` แล้วตรวจว่ายังอยู่ใน base |
| **ความลับในโค้ด** | ใส่รหัสผ่าน/API key ในไฟล์ | `os.environ["API_KEY"]` / ไฟล์สิทธิ์ 600 / ไม่ commit เข้า git |
| **TLS** | `verify=False` ทิ้งไว้ | ใช้ใบรับรองจริง (ปิดเฉพาะ lab) |
| **ข้อมูลไม่น่าเชื่อ** | เชื่อ log/อินพุตว่ารูปแบบถูก | ตรวจและจับ exception |

- **Blue:** ระบบอัตโนมัติ (enrichment, รายงาน, ตรวจ IOC) ส่วนใหญ่ทำด้วย Python
- **Red (lab ตัวเอง):** ผู้โจมตีเขียน Python ง่ายๆ ได้เร็ว (ซ็อกเก็ต, requests) การอ่านโค้ดแบบนี้ออก = วิเคราะห์ได้ว่ามัลแวร์ทำอะไร

## ลองทำ (เครื่องจริง)
1. สร้าง `.venv` และ `count_ips.py` ข้างบน ทดสอบกับไฟล์ log ตัวอย่างที่สร้างเอง
2. เขียนฟังก์ชัน `is_private(ip)` ใหม่ด้วย `ipaddress` (`ip_address(ip).is_private`) แล้วเทียบผล
3. อ่าน `/etc/passwd` ด้วย Python แล้วพิมพ์บัญชีที่ UID = 0

## ทดสอบตัวเอง
1. ต่างกันอย่างไรระหว่าง list กับ set — **เฉลย** list เรียงลำดับ ซ้ำได้; set ไม่ซ้ำ ค้นหาเร็ว
2. ทำไมใช้ `with open(...)` — **เฉลย** ปิดไฟล์ให้เองแม้เกิดข้อผิดพลาด
3. `subprocess.run(cmd, shell=True)` อันตรายเพราะ — **เฉลย** ข้อมูลภายนอกในคำสั่งทำให้เกิด command injection
4. `if __name__ == "__main__":` ใช้ทำไม — **เฉลย** แยกโค้ดที่รันเมื่อเป็นสคริปต์ออกจากตอนถูก import
5. venv ให้อะไร — **เฉลย** แยกแพ็กเกจต่อโปรเจกต์ ลดความขัดแย้งและความเสี่ยง
