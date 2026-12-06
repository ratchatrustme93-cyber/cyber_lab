---
id: A4-08
title: เขียนเครื่องมือเล็กๆ ที่ใช้ได้จริง — log parser และ IOC checker
minutes: 40
lab: A4-L01
sources:
  - "ต่อยอดบท A4-01 ถึง A4-07 · Python for Cybersecurity (Wiley), Python for Security and Networking (3rd ed.) เป็นแนวทางการจัดโครงสร้างเครื่องมือ"
  - "โค้ดเป็นของผู้เขียนหลักสูตร ทดสอบรันจริงกับข้อมูลตัวอย่าง (IOC จำลองช่วง 198.51.100.x / 203.0.113.x ไม่ใช่ข้อมูลจริง)"
glossary:
  - { en: "tool", say: "ทูล", th: "เครื่องมือ (โปรแกรมที่ทำงานเฉพาะอย่าง)", ex: "Build a small tool." }
  - { en: "IOC checker", say: "ไอโอซี เช็กเกอร์", th: "เครื่องมือเทียบข้อมูลกับรายการ IOC", ex: "The IOC checker flags known bad IPs." }
  - { en: "unit test", say: "ยูนิต เทสต์", th: "การทดสอบหน่วยโค้ดเล็กๆ อัตโนมัติ", ex: "Add a unit test for the parser." }
  - { en: "exit code", say: "เอ็กซิต โค้ด", th: "เลขผลลัพธ์ของโปรแกรม (0 = ปกติ)", ex: "Exit with code 2 when a match is found." }
  - { en: "false positive", say: "ฟอลส์ โพสิทีฟ", th: "เตือนผิด", ex: "Tune the rule to reduce false positives." }
  - { en: "baseline", say: "เบสไลน์", th: "ค่าปกติที่ใช้เทียบ", ex: "Compare to the baseline." }
  - { en: "pipeline", say: "ไปป์ไลน์", th: "ลำดับขั้นตอนต่อกัน", ex: "Add the checker to the pipeline." }
---

## จุดประสงค์

บท A4-01 ถึง A4-07 ให้ชิ้นส่วนแล้ว: bash, awk/sed, Python, log parsing, socket, API, regex บทนี้ **ประกอบเป็นเครื่องมือเล็กๆ ที่ใช้งานจริง** 2 ชิ้นที่นักวิเคราะห์ Tier 1 ใช้ทุกวัน แล้วฝึกนิสัยของ "เครื่องมือที่เชื่อถือได้": อินพุตชัดเจน เอาต์พุตอ่านง่าย exit code ถูกต้อง มีเทสต์ ไม่แก้ข้อมูลต้นฉบับ

**หลักออกแบบเครื่องมือความปลอดภัย (ท่องไว้)**
1. ทำสิ่งเดียวให้ดี รับอินพุตจากไฟล์/stdin ส่งผลออก stdout (ต่อ pipe ได้)
2. **อ่านอย่างเดียว** ห้ามแก้หลักฐานต้นฉบับ
3. **บอกผลด้วย exit code** (0 = ไม่พบ, 1 = พบ, 2 = ผิดพลาดของเครื่องมือ) เพื่อให้ cron/CI/SOAR เรียกต่อได้
4. ผลต้อง **อธิบายได้** (บรรทัดไหน กฎข้อไหน)
5. อินพุตทุกอย่างถือว่าไม่น่าเชื่อ (log อาจถูกปลอม) · ไม่ฝังความลับ · จัดการ error ชัดเจน
6. มีเทสต์ อย่างน้อยกรณีปกติ + กรณีขอบ

## เครื่องมือ 1: `ioccheck.py` — เทียบ log กับรายการ IOC

ไฟล์ IOC (ข้อความธรรมดา หนึ่งรายการต่อบรรทัด, `#` = คอมเมนต์, รองรับ IP/CIDR/โดเมน/hash):
```
# iocs.txt — IOC จากการสืบสวนเหตุการณ์ (ตัวอย่างจำลอง)
198.51.100.7         # ผู้โจมตีสแกน + web shell
203.0.113.0/28       # ช่วงที่เกี่ยวข้อง
evil-updates.example.test
d41d8cd98f00b204e9800998ecf8427e
```
```python
#!/usr/bin/env python3
"""ioccheck.py — เทียบไฟล์ log/ข้อความกับรายการ IOC (อ่านอย่างเดียว)
ใช้:  ioccheck.py IOC_FILE LOG_FILE [LOG_FILE ...]
exit: 0 = ไม่พบ · 1 = พบ IOC · 2 = ข้อผิดพลาดของเครื่องมือ
"""
import argparse, ipaddress, re, sys

IPV4 = re.compile(r'\b(?:\d{1,3}\.){3}\d{1,3}\b')
WORD = re.compile(r'[A-Za-z0-9.\-]{4,}')

def load_iocs(path):
    nets, exact = [], {}
    with open(path, encoding="utf-8", errors="replace") as f:
        for n, raw in enumerate(f, 1):
            s = raw.split("#", 1)[0].strip().lower()
            if not s:
                continue
            try:
                nets.append((ipaddress.ip_network(s, strict=False), s))
            except ValueError:
                exact[s] = n                      # โดเมน / hash / ข้อความตรงๆ
    return nets, exact

def scan(path, nets, exact):
    hits = []
    with open(path, encoding="utf-8", errors="replace") as f:
        for ln, line in enumerate(f, 1):
            low = line.lower()
            for tok in IPV4.findall(line):
                try:
                    ip = ipaddress.ip_address(tok)
                except ValueError:
                    continue                       # รูปแบบเหมือน IP แต่ไม่ใช่ (เช่น 999.1.1.1)
                for net, src in nets:
                    if ip in net:
                        hits.append((ln, f"IP {tok} ตรงกับ {src}", line.rstrip()))
            for tok in set(WORD.findall(low)):
                if tok in exact:
                    hits.append((ln, f"ตรงกับ IOC '{tok}'", line.rstrip()))
    return hits

def main(argv=None):
    ap = argparse.ArgumentParser(description="เทียบ log กับ IOC")
    ap.add_argument("iocs"); ap.add_argument("logs", nargs="+")
    ap.add_argument("--max", type=int, default=50, help="จำนวนผลสูงสุดที่แสดงต่อไฟล์")
    a = ap.parse_args(argv)
    try:
        nets, exact = load_iocs(a.iocs)
        total = 0
        for p in a.logs:
            hits = scan(p, nets, exact)
            total += len(hits)
            print(f"== {p}: พบ {len(hits)} รายการ")
            for ln, why, text in hits[: a.max]:
                print(f"  บรรทัด {ln}: {why}\n    {text[:140]}")
        return 1 if total else 0
    except OSError as e:
        print(f"ioccheck: {e}", file=sys.stderr)
        return 2

if __name__ == "__main__":
    sys.exit(main())
```
ใช้กับ log ตัวอย่างจากแล็บ A4-L01 (ถ้าคัดลอกออกมาเป็นไฟล์บนเครื่องจริง): `python3 ioccheck.py iocs.txt access.log; echo "exit=$?"`

**ข้อสังเกตด้านการออกแบบ:**
- โหลด IOC เป็น **โครงสร้างค้นหาเร็ว** (`ip_network` สำหรับ CIDR, dict สำหรับข้อความตรงๆ) ไม่ใช่วนเทียบทุกบรรทัดกับทุกค่าแบบช้า
- `errors="replace"` + `try/except ValueError`: log ที่มีไบต์เสียหรือเลขเกินช่วงไม่ทำให้เครื่องมือล้ม
- ใช้ `ipaddress` ตัดสิน ไม่ใช่ regex อย่างเดียว (บท A4-07)
- **ข้อจำกัดที่ต้องรู้:** IOC ที่เป็น IP เปลี่ยนง่าย (Pyramid of Pain ระดับต่ำ) และ IP อาจถูกใช้ร่วม (CDN/NAT) → เจอ IOC ≠ ยืนยันว่าถูกบุกรุก เป็น "จุดเริ่มสืบ" ต้องดูบริบท (ทำไมถึงตรง? ทำอะไรไป? สำเร็จไหม?)

## เครื่องมือ 2: `weblog_report.py` — รายงานสรุปพร้อมกฎตรวจจับ

ใช้ `LOG_RE` จากบท A4-04 รวมกฎจาก A4-02/07 และเขียนรายงาน Markdown (แนวคิดเดียวกับ SIEM แบบพกพา):
```python
#!/usr/bin/env python3
"""weblog_report.py ACCESS_LOG > report.md  — อ่านอย่างเดียว"""
import hashlib, re, sys
from collections import Counter, defaultdict

LOG_RE = re.compile(r'^(?P<ip>\S+) \S+ \S+ \[(?P<ts>[^\]]+)\] "(?P<method>[A-Z]+) (?P<path>\S+) [^"]*" (?P<status>\d{3}) (?P<bytes>\d+|-) "[^"]*" "(?P<ua>[^"]*)"')
SENSITIVE = re.compile(r'(\.env|\.git/|wp-login|phpmyadmin|/etc/passwd|\.\./|cmd=|backup\.|\.sql)', re.I)
UPLOAD_EXEC = re.compile(r'/uploads?/[^?\s]*\.(php\d?|phtml|jsp|aspx?)', re.I)

def sha256(path):
    h = hashlib.sha256()
    with open(path, "rb") as f:
        for chunk in iter(lambda: f.read(65536), b""):
            h.update(chunk)
    return h.hexdigest()

def main(path):
    per_ip = Counter(); n404 = Counter(); sent = defaultdict(int)
    findings = []; bad = 0; total = 0; first = last = None
    with open(path, encoding="utf-8", errors="replace") as f:
        for ln, line in enumerate(f, 1):
            total += 1
            m = LOG_RE.match(line)
            if not m:
                bad += 1; continue
            d = m.groupdict()
            first = first or d["ts"]; last = d["ts"]
            per_ip[d["ip"]] += 1
            if d["status"] == "404": n404[d["ip"]] += 1
            if d["bytes"] != "-": sent[d["ip"]] += int(d["bytes"])
            if d["method"] == "POST" and UPLOAD_EXEC.search(d["path"]):
                findings.append(("CRITICAL", ln, d["ip"], f"POST ถึงสคริปต์ในโฟลเดอร์อัปโหลด {d['path']} (สงสัย web shell)"))
            elif UPLOAD_EXEC.search(d["path"]) and "cmd=" in d["path"]:
                findings.append(("CRITICAL", ln, d["ip"], f"สั่งคำสั่งผ่านสคริปต์อัปโหลด {d['path']}"))
            elif SENSITIVE.search(d["path"]):
                findings.append(("MEDIUM", ln, d["ip"], f"ขอ path อ่อนไหว {d['path']} → {d['status']}"))
    scanners = [ip for ip, n in n404.items() if n >= 10]
    for ip in scanners:
        findings.append(("HIGH", 0, ip, f"404 รวม {n404[ip]} ครั้ง (สงสัยสแกนหาไฟล์)"))
    order = {"CRITICAL": 0, "HIGH": 1, "MEDIUM": 2}
    findings.sort(key=lambda x: (order[x[0]], x[1]))

    print(f"# รายงาน access log\n")
    print(f"- ไฟล์: `{path}`  \n- SHA-256: `{sha256(path)}`")
    print(f"- คำขอ {total} (parse ไม่ได้ {bad}) · ช่วงเวลา {first} → {last}\n")
    print("## IP ที่ยิงมากสุด\n\n| IP | คำขอ | 404 | ไบต์ที่ส่งออก |\n|---|---|---|---|")
    for ip, n in per_ip.most_common(5):
        print(f"| {ip} | {n} | {n404[ip]} | {sent[ip]} |")
    print("\n## ข้อค้นพบ\n")
    if not findings:
        print("ไม่พบรูปแบบต้องสงสัยตามกฎที่มี (ไม่ได้แปลว่าปลอดภัย)")
    for sev, ln, ip, msg in findings:
        print(f"- **{sev}** `{ip}` — {msg}" + (f" (บรรทัด {ln})" if ln else ""))
    return 1 if any(s == "CRITICAL" for s, *_ in findings) else 0

if __name__ == "__main__":
    if len(sys.argv) != 2:
        sys.exit(f"ใช้: {sys.argv[0]} access.log")
    sys.exit(main(sys.argv[1]))
```
**สิ่งที่เครื่องมือนี้แสดงให้เห็น:** รายงานมี **SHA-256 ของต้นฉบับ** (พิสูจน์ว่าวิเคราะห์ไฟล์ไหน), เรียงความร้ายแรง, ระบุบรรทัดอ้างอิง, ยอมรับข้อจำกัด ("ไม่พบ ≠ ปลอดภัย"), exit code 1 เมื่อพบ CRITICAL → ผูกกับ cron/แจ้งเตือนได้

## เทสต์ — ทำให้เชื่อถือได้

เครื่องมือความปลอดภัยที่ผิดคือสิ่งที่อันตรายที่สุด เพราะสร้าง **ความมั่นใจปลอม** ใช้ `unittest` (มีใน Python):
```python
# test_ioccheck.py
import os, tempfile, unittest
import ioccheck

class T(unittest.TestCase):
    def setUp(self):
        self.d = tempfile.mkdtemp()
        self.ioc = os.path.join(self.d, "i.txt"); self.log = os.path.join(self.d, "l.log")
        open(self.ioc, "w").write("198.51.100.7\n203.0.113.0/28  # ช่วง\nevil.example.test\n")

    def run_tool(self, text):
        open(self.log, "w").write(text)
        return ioccheck.main([self.ioc, self.log])

    def test_exact_ip(self):
        self.assertEqual(self.run_tool("198.51.100.7 GET /\n"), 1)
    def test_cidr(self):
        self.assertEqual(self.run_tool("203.0.113.9 GET /\n"), 1)
    def test_outside_cidr(self):
        self.assertEqual(self.run_tool("203.0.113.99 GET /\n"), 0)
    def test_domain(self):
        self.assertEqual(self.run_tool("lookup EVIL.example.test\n"), 1)
    def test_invalid_ip_is_ignored(self):
        self.assertEqual(self.run_tool("999.999.1.1 GET /\n"), 0)
    def test_missing_file_is_tool_error(self):
        self.assertEqual(ioccheck.main([self.ioc, "/nonexistent.log"]), 2)

if __name__ == "__main__":
    unittest.main()
```
รัน: `python3 test_ioccheck.py -v` — ต้องทดสอบ **ทั้งกรณีที่ควรพบและควรไม่พบ** (negative test) กรณีขอบ (CIDR ขอบเขต, IP ผิดรูป) และความผิดพลาดของเครื่องมือ

## ต่อไปได้ถึงไหน (ขยายเมื่อพร้อม)
- รวม `enrich.py` (บท A4-06) ให้เติมชื่อเสียงของ IP ที่เจอ · เขียนผลเป็น JSON/CSV
- ตั้ง cron (บท A2-03) รันตอนเช้า ส่งผลไปที่ที่ปลอดภัย (ไม่ใช่เมลธรรมดาถ้ามีข้อมูลละเอียดอ่อน)
- เก็บ IOC ในที่เดียว มีวันที่เพิ่ม/แหล่งที่มา/วันหมดอายุ (IOC เก่าทำให้ false positive)
- เขียนกฎเป็นไฟล์ตั้งค่า (YAML/JSON) แยกจากโค้ด ปรับ threshold ได้ — ก้าวต่อไปคือ Sigma rules (โมดูล B6)
- เก็บโปรเจกต์ใน git (ในเครื่องของคุณ) พร้อม README ว่าทำอะไร ทดสอบอย่างไร — กลายเป็นชิ้นงานใน portfolio (โมดูล E2)

## มุมมอง Security
- **เครื่องมือของเราเองเป็นพื้นผิวโจมตี:** ไฟล์ log ที่ผู้โจมตีควบคุมเนื้อหาได้ (User-Agent ยาวมาก, อักขระควบคุม, regex bomb) ถูกป้อนเข้าเครื่องมือ → ใส่ขีดจำกัดความยาวบรรทัด, จัดการ encoding, อย่า `eval` อะไรจาก log, อย่าเรียก shell ด้วยข้อความจาก log
- **ความลับ/ข้อมูลส่วนบุคคล:** รายงานมี IP ผู้ใช้ — เก็บด้วยสิทธิ์ที่เหมาะ (บท A1-02) ลบเมื่อไม่ต้องใช้
- **ห่วงโซ่อุปทาน:** อย่าพึ่งพาไลบรารีภายนอกโดยไม่จำเป็น (เครื่องมือข้างบนใช้เฉพาะ standard library)
- **Red (lab ตัวเอง):** ลองเขียนบรรทัด log ปลอมที่หลบกฎ (เช่นเข้ารหัส path เป็น `%2e%2e`) แล้วดูว่าเครื่องมือพลาดตรงไหน → ปรับกฎ (normalize ก่อน match) นี่คือวงจร detection engineering ย่อส่วน (โมดูล D2)

## ลองทำ (ปิดโมดูล A4)
1. ใน **Lab A4-L01** ให้ผ่านทุกเป้าหมาย แล้วสรุปไทม์ไลน์ 5 บรรทัด
2. พิมพ์/วางโค้ด `ioccheck.py` และ `test_ioccheck.py` บนเครื่องจริง รันเทสต์ให้ผ่านทั้งหมด
3. สร้างไฟล์ `access.sample.log` จากแล็บ (พิมพ์เนื้อหาด้วย `cat` ในเทอร์มินัลจำลองแล้วคัดลอก) แล้วรัน `weblog_report.py` เทียบผลกับตัวเลขที่ตอบในแล็บ
4. เพิ่มกฎหนึ่งข้อเอง (เช่น User-Agent ที่ขึ้นต้นด้วย `python-requests` เข้าถึง path ที่ไม่ใช่ API) และเขียนเทสต์ให้กฎนั้น

## ทดสอบตัวเอง
1. ทำไมเครื่องมือวิเคราะห์ควร "อ่านอย่างเดียว" — **เฉลย** กันทำลายหลักฐาน
2. exit code 0/1/2 ในเครื่องมือข้างบนหมายถึง — **เฉลย** ไม่พบ / พบ IOC / ข้อผิดพลาดของเครื่องมือ
3. ทำไมต้องมี negative test — **เฉลย** ยืนยันว่าไม่เตือนผิด และไม่สร้างความมั่นใจปลอม
4. เจอ IP ตรง IOC แปลว่าถูกบุกรุกแน่ไหม — **เฉลย** ไม่แน่ ต้องดูบริบท (IP ใช้ร่วมได้, IOC เก่า, สำเร็จหรือไม่)
5. ทำไมใส่ SHA-256 ของไฟล์ในรายงาน — **เฉลย** ยืนยันว่ารายงานมาจากไฟล์ต้นฉบับใด และไฟล์ไม่ถูกแก้ภายหลัง
