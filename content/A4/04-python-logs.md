---
id: A4-04
title: Python — อ่านไฟล์ log และสรุปผล
minutes: 35
lab: A4-L01
sources:
  - "Python for Cybersecurity (Wiley), Python for Security and Networking (3rd ed.) — ส่วนวิเคราะห์ log และ parsing"
  - "ตัวอย่างโค้ด logparse.py เป็นของผู้เขียนหลักสูตร ออกแบบให้รันได้จริงกับ nginx combined log และ auth.log (ทดสอบรูปแบบตามบท A4-02)"
glossary:
  - { en: "parse", say: "พาร์ส", th: "แยกข้อความดิบเป็นข้อมูลมีโครงสร้าง", ex: "Parse each log line." }
  - { en: "regular expression", say: "เรกูลาร์ เอ็กซ์เพรสชัน", th: "รูปแบบสำหรับจับข้อความ", ex: "Use a regular expression." }
  - { en: "threshold", say: "เธรสโฮลด์", th: "ค่าเกณฑ์ที่เกินแล้วเตือน", ex: "The alert threshold is five." }
  - { en: "false positive", say: "ฟอลส์ โพสิทีฟ", th: "แจ้งเตือนผิด (ปกติแต่ถูกเตือน)", ex: "A false positive wastes time." }
  - { en: "report", say: "รีพอร์ต", th: "รายงานสรุป", ex: "Write a report file." }
  - { en: "timeline", say: "ไทม์ไลน์", th: "ลำดับเหตุการณ์ตามเวลา", ex: "Build a timeline of events." }
---

## เป้าหมาย: จาก "ข้อความดิบ" เป็น "คำตอบ"

บท A4-02 ใช้ awk/sed ได้เร็ว ข้อจำกัดคือรูปแบบซับซ้อนหรืองานที่ต้องเก็บหลายอย่างพร้อมกัน (เวลา, IP, path, สถานะ) ทำยาก Python ให้โครงสร้างข้อมูลจริง: แยกบรรทัดเป็น **record** (ดิกชันนารี) แล้วถามอะไรก็ได้

**ลำดับการทำงานของ log analyzer ทุกตัว:**
`อ่านทีละบรรทัด → parse (แยกฟิลด์) → ตรวจ/กรอง → รวมสถิติ → ตัดสิน (เกณฑ์) → รายงาน`

## ขั้น 1: parse ด้วย regex

รูปแบบ nginx combined (จากบท A4-02):
```
198.51.100.7 - - [05/Dec/2026:03:11:48 +0700] "POST /uploads/img.php HTTP/1.1" 200 482 "-" "python-requests/2.31"
```
```python
import re
LOG_RE = re.compile(
    r'^(?P<ip>\S+) \S+ \S+ \[(?P<ts>[^\]]+)\] '
    r'"(?P<method>[A-Z]+) (?P<path>\S+) [^"]*" '
    r'(?P<status>\d{3}) (?P<bytes>\d+|-) '
    r'"(?P<ref>[^"]*)" "(?P<ua>[^"]*)"'
)

def parse(line: str):
    m = LOG_RE.match(line)
    return m.groupdict() if m else None     # None = บรรทัดรูปแบบแปลก (นับแยก ไม่ทิ้งเงียบ ๆ)
```
`(?P<ชื่อ>...)` = named group ทำให้เรียกใช้ด้วยชื่อ ไม่ต้องจำลำดับ (regex ละเอียดอยู่บท A4-07)

## ขั้น 2: อ่านและรวมสถิติ

```python
#!/usr/bin/env python3
"""logparse.py — สรุป access log: IP ที่ยิงมากสุด, 404, POST ต้องสงสัย, ไบต์ต่อ IP"""
import re, sys
from collections import Counter, defaultdict

LOG_RE = re.compile(r'^(?P<ip>\S+) \S+ \S+ \[(?P<ts>[^\]]+)\] "(?P<method>[A-Z]+) (?P<path>\S+) [^"]*" (?P<status>\d{3}) (?P<bytes>\d+|-) "(?P<ref>[^"]*)" "(?P<ua>[^"]*)"')

def analyze(path: str):
    per_ip = Counter(); n404 = Counter(); sent = defaultdict(int)
    posts = Counter(); bad_lines = 0; total = 0
    with open(path, encoding="utf-8", errors="replace") as f:
        for line in f:
            total += 1
            m = LOG_RE.match(line)
            if not m:
                bad_lines += 1
                continue
            d = m.groupdict()
            per_ip[d["ip"]] += 1
            if d["status"] == "404":
                n404[d["ip"]] += 1
            if d["bytes"] != "-":
                sent[d["ip"]] += int(d["bytes"])
            if d["method"] == "POST":
                posts[d["path"]] += 1
    return total, bad_lines, per_ip, n404, sent, posts

def main():
    if len(sys.argv) != 2:
        sys.exit(f"ใช้: {sys.argv[0]} access.log")
    total, bad, per_ip, n404, sent, posts = analyze(sys.argv[1])
    print(f"คำขอทั้งหมด {total} (รูปแบบแปลก {bad})")
    print("\nIP ที่ยิงมากสุด")
    for ip, n in per_ip.most_common(5):
        print(f"  {n:5d}  {ip:15s}  404={n404[ip]:3d}  bytes={sent[ip]}")
    print("\nPOST ไปยัง path:")
    for p, n in posts.most_common():
        print(f"  {n:3d}  {p}")

if __name__ == "__main__":
    main()
```
ผลที่ได้กับ log ในแล็บจะตรงกับตัวเลขที่ awk ได้ (22 คำขอจาก 198.51.100.7, 404 จำนวนมาก, POST `/uploads/img.php`) — **การตรวจสอบสองวิธีให้ตรงกัน = ความมั่นใจในผล**

## ขั้น 3: ตัดสิน — กฎตรวจจับ (detection rules)

เปลี่ยนสถิติเป็นการเตือนด้วยกฎที่อธิบายได้:
```python
SCAN_THRESHOLD = 10          # 404 จาก IP เดียวเกินนี้ = สแกนหาไฟล์
SENSITIVE = re.compile(r'(\.env|\.git|wp-login|phpmyadmin|/etc/passwd|\.\./|shell|cmd=)', re.I)

def alerts(per_ip, n404, records):
    out = []
    for ip, n in n404.items():
        if n >= SCAN_THRESHOLD:
            out.append(("HIGH", ip, f"404 {n} ครั้ง (สงสัยสแกนไฟล์)"))
    for r in records:
        if r["method"] == "POST" and r["path"].endswith(".php") and "/uploads/" in r["path"]:
            out.append(("CRITICAL", r["ip"], f"POST ไฟล์ PHP ในโฟลเดอร์อัปโหลด: {r['path']}"))
        if SENSITIVE.search(r["path"]):
            out.append(("MED", r["ip"], f"path ต้องสงสัย: {r['path']}"))
    return out
```
**แนวคิดสำคัญ:**
- **ผูกกับ ATT&CK** (ภาพรวม โมดูล D1): สแกน = Reconnaissance/Discovery; อัปโหลด web shell = Persistence (T1505.003)
- **Threshold ต้องปรับ:** ต่ำเกินไป = *false positive* (เตือนผิด ผู้วิเคราะห์เหนื่อย) สูงเกินไป = *false negative* (พลาดของจริง) เริ่มจากข้อมูลปกติของระบบ
- **อย่าตัดสินจาก IP อย่างเดียว:** ผู้โจมตีกระจาย IP ได้ ใช้ **ลายนิ้วมือ** อื่นประกอบ เช่น User-Agent, ลำดับ path
- **ผลต้องอธิบายได้:** แต่ละการเตือนต้องบอกว่า *ทำไม* (กฎข้อไหน หลักฐานบรรทัดไหน)

## ขั้น 4: ไทม์ไลน์ + เขียนรายงาน

```python
from datetime import datetime

def when(ts: str) -> datetime:
    return datetime.strptime(ts, "%d/%b/%Y:%H:%M:%S %z")

events = sorted((when(r["ts"]), r) for r in records if r["ip"] == suspect)
for t, r in events:
    print(t.isoformat(), r["method"], r["path"], r["status"])
first, last = events[0][0], events[-1][0]
print("ระยะเวลาของการโจมตี:", last - first)
```
- เก็บเวลาเป็น **UTC หรือมี timezone ติดเสมอ** (`%z`) ผสมโซนเวลาแล้วไทม์ไลน์ผิด
- เขียนรายงานลงไฟล์ (ไม่ใช่แค่จอ): `with open("report.md","w") as f:` + แนบ SHA-256 ของ log ต้นฉบับ (`hashlib`) ให้ตรวจย้อนได้
- ส่งออก JSON/CSV (`json.dump`, `csv.writer`) เพื่อให้เครื่องมืออื่น (SIEM, สเปรดชีต) ใช้ต่อ

## auth.log: ตัวอย่างอีกรูปแบบ

```
Dec  5 03:02:11 shop-server sshd[2101]: Failed password for invalid user admin from 198.51.100.7 port 41022 ssh2
```
```python
FAIL = re.compile(r'Failed password for (?:invalid user )?(?P<user>\S+) from (?P<ip>\S+) port')
OK   = re.compile(r'Accepted (?P<how>\w+) for (?P<user>\S+) from (?P<ip>\S+)')
fails = Counter(); first_ok_after_fail = {}
for line in open("auth.log", errors="replace"):
    if m := FAIL.search(line):
        fails[m["ip"]] += 1
    elif m := OK.search(line):
        if fails[m["ip"]] >= 5:                       # ล้มเหลวมาก่อนแล้วสำเร็จ = น่ากลัวที่สุด
            first_ok_after_fail.setdefault(m["ip"], (m["user"], line[:15]))
```
`:=` (walrus) ให้ตรวจและเก็บผลในบรรทัดเดียว — ผลลัพธ์ `first_ok_after_fail` คือรายการ "สำเร็จหลังล้มเหลว" ที่ต้องสืบทันที (ตรงกับตรรกะบท A2-05)

## ประสิทธิภาพและความทนทาน
- ไฟล์ใหญ่ (GB): อ่านทีละบรรทัด, compile regex ครั้งเดียวนอกลูป, ไม่เก็บทุกบรรทัดในหน่วยความจำถ้าไม่จำเป็น
- ไฟล์ gz: `import gzip; gzip.open(p, "rt", errors="replace")`
- log ที่ถูกหมุน: ไล่ `access.log`, `access.log.1`, `access.log.2.gz` ตามลำดับ
- **อย่าเชื่ออินพุต:** บรรทัดที่ parse ไม่ได้ต้องนับและรายงาน (อาจเป็นความพยายามหลบการตรวจ) ไม่ใช่ข้ามเงียบๆ
- regex ที่เขียนไม่ดีอาจ **ช้าแบบทวีคูณ (ReDoS)** กับอินพุตที่จงใจสร้าง — หลีกเลี่ยง `(.*)*` ซ้อนกัน

## มุมมอง Security
- **Blue:** logparse คือต้นแบบของ detection rule ใน SIEM (โมดูล B6); ทุกกฎควรมีเอกสาร: ตรวจอะไร, แหล่งข้อมูล, เกณฑ์, ผลบวกลวงที่คาด, ขั้นตอนตอบสนอง
- **ความเป็นส่วนตัว:** log มีข้อมูลส่วนบุคคล (IP, ชื่อผู้ใช้) เก็บและแชร์เท่าที่จำเป็น ใช้ anonymize (บท A4-02) ก่อนส่งภายนอก
- **ความสมบูรณ์:** สคริปต์วิเคราะห์ควร *อ่านอย่างเดียว* และไม่แก้ log ต้นฉบับ
- **Red (lab ตัวเอง):** ผู้โจมตีรู้ว่า log ถูกตรวจด้วยเกณฑ์ → "low and slow" ดังนั้นเพิ่มมิติ เช่น นับ **จำนวน path ที่ไม่ซ้ำต่อ IP**, อัตราคำขอต่อนาที, สัดส่วน 404

## ลองทำ
1. บนเครื่องจริง: สร้างไฟล์ `access.sample.log` ด้วยบรรทัดตามรูปแบบข้างบน (ใช้ IP ตัวอย่าง 198.51.100.x) 20-30 บรรทัด รัน `logparse.py`
2. เทียบผลกับ awk one-liner จากบท A4-02 ให้ตรงกัน
3. เพิ่มกฎ: IP เดียวขอ path ไม่ซ้ำเกิน 15 path ใน 5 นาที = สแกน
4. ใน **Lab A4-L01** ตอบคำถามด้วย awk แล้วคิดว่า Python เวอร์ชันของแต่ละข้อหน้าตาเป็นอย่างไร

## ทดสอบตัวเอง
1. ทำไมนับ "บรรทัดที่ parse ไม่ได้" แยก — **เฉลย** อาจเป็นรูปแบบเปลี่ยนหรือความพยายามหลบการตรวจ ห้ามหายเงียบ
2. false positive กับ false negative ต่างกัน — **เฉลย** FP เตือนผิดทั้งที่ปกติ; FN พลาดเหตุจริง
3. ทำไมเก็บเวลาพร้อม timezone — **เฉลย** ผสมโซนแล้วลำดับเหตุการณ์ผิด
4. "ล้มเหลวหลายครั้งแล้วสำเร็จ" บอกอะไร — **เฉลย** อาจเดารหัสผ่านสำเร็จ ต้องสืบ session นั้นทันที
5. ทำไมสคริปต์วิเคราะห์ควรอ่านอย่างเดียว — **เฉลย** กันทำลายหลักฐาน
