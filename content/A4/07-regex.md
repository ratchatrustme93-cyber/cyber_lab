---
id: A4-07
title: Regular Expression ที่ใช้งานจริง
minutes: 30
lab: A4-L01
sources:
  - "The Linux Command Line (2nd ed.) บทที่ 19 Regular Expressions (BRE/ERE, anchors, bracket expressions, quantifiers, alternation); Python docs โมดูล re"
  - "ชุดรูปแบบสำหรับ IOC (IP, hash, URL, อีเมล) และข้อควรระวัง ReDoS เป็นของผู้เขียนหลักสูตร (ทดสอบรันกับ Python 3 จริง)"
glossary:
  - { en: "regular expression (regex)", say: "เรกูลาร์ เอ็กซ์เพรสชัน", th: "รูปแบบสำหรับจับข้อความ", ex: "Use a regex to find IP addresses." }
  - { en: "anchor", say: "แองเคอร์", th: "ตัวยึดตำแหน่ง (ต้นบรรทัด ^ / ท้ายบรรทัด $)", ex: "Anchor the pattern with ^." }
  - { en: "quantifier", say: "ควอนติไฟเออร์", th: "ตัวบอกจำนวนครั้ง (* + ? {n})", ex: "Use + as the quantifier." }
  - { en: "capture group", say: "แคปเจอร์ กรุ๊ป", th: "วงเล็บที่เก็บส่วนที่จับได้ไว้ใช้ต่อ", ex: "Capture the IP in a group." }
  - { en: "greedy / lazy", say: "กรีดี / เลซี", th: "จับมากที่สุด / จับน้อยที่สุด", ex: "Use a lazy match." }
  - { en: "escape", say: "เอสเคป", th: "ใช้ \\ ทำให้อักขระพิเศษเป็นตัวธรรมดา", ex: "Escape the dot." }
  - { en: "indicator of compromise (IOC)", say: "ไอโอซี", th: "ร่องรอยที่บ่งชี้ว่าถูกบุกรุก เช่น IP hash โดเมน", ex: "Extract IOCs from the report." }
---

## regex คือภาษาย่อสำหรับ "รูปแบบ"

grep, sed, awk, Python, ตัวกรองใน SIEM, กฎ IDS (Suricata/Snort), กฎ YARA, WAF — ทั้งหมดใช้ regex ถ้าอ่านออกจะอ่านกฎของคนอื่นได้ และเขียนกฎตรวจจับเองได้ บทนี้เน้น **รูปแบบที่ใช้งานจริง** พร้อมวิธีทดสอบ

หนังสือ TLCL แยก regex เป็น **BRE** (พื้นฐาน; `grep`, `sed` ปกติ) และ **ERE** (ขยาย; `grep -E`, `egrep`, `sed -E`, `awk`) ความต่างหลัก: ใน ERE `+ ? { } | ( )` เป็นตัวพิเศษ ส่วน BRE ต้องใส่ `\` นำหน้าจึงพิเศษ (ดูบท A4-02) Python ใช้ไวยากรณ์คล้าย ERE (+ ส่วนขยาย `\d \w \s`, named group)

## ตัวประกอบพื้นฐาน

| รูปแบบ | จับอะไร | ตัวอย่าง |
|---|---|---|
| `abc` | ข้อความตรงๆ | `root` จับ "root" |
| `.` | **อักขระใดก็ได้ 1 ตัว** | `a.c` จับ abc, a-c |
| `\.` | จุดจริงๆ (escape) | `1\.2` จับ "1.2" เท่านั้น |
| `[abc]` | หนึ่งตัวจากชุด | `[Ff]ail` |
| `[a-z]` `[0-9]` | ช่วง | `[0-9]` |
| `[^abc]` | **ไม่ใช่**ตัวในชุด | `[^"]` = ไม่ใช่เครื่องหมายคำพูด |
| `^` / `$` | ต้นบรรทัด / ท้ายบรรทัด | `^root` |
| `*` | 0 ครั้งขึ้นไป | `ab*` |
| `+` | 1 ครั้งขึ้นไป | `[0-9]+` |
| `?` | 0 หรือ 1 ครั้ง | `colou?r` |
| `{n}` `{n,m}` | ตรง n / n ถึง m ครั้ง | `[0-9]{1,3}` |
| `a\|b` (ERE: `a|b`) | หรือ | `GET|POST` |
| `( )` | จัดกลุ่ม / จับไว้ | `(ab)+` |
| `\b` | ขอบคำ (Python/GNU) | `\bcat\b` |
| `\d \w \s` | ตัวเลข / ตัวอักษร+เลข+_ / ช่องว่าง (Python, `grep -P`) | |

**ข้อผิดพลาดอันดับหนึ่ง:** ลืม escape `.` — `1.2.3.4` ใน regex จับ "1x2y3z4" ได้ด้วย ต้องเป็น `1\.2\.3\.4`

## Greedy vs Lazy

`.*` โลภ จับให้ยาวที่สุด: กับ `"a" and "b"` ด้วย `".*"` จะได้ทั้งก้อน `"a" and "b"` ใช้ **lazy** `".*?"` (ได้ `"a"` ก่อน) หรือดีกว่า **ระบุสิ่งที่ไม่ใช่**: `"[^"]*"` (เร็วกว่าและชัดเจนกว่า)

## ทดลองด้วย grep / sed / awk (บนเครื่องจริง · เทอร์มินัลจำลองในแอป: `grep` รองรับเฉพาะข้อความตรงๆ จึงใช้ `awk '$7 ~ /regex/'` และ `sed -E` แทน)

```bash
grep -E '^[0-9]{1,3}(\.[0-9]{1,3}){3} ' access.log       # บรรทัดที่ขึ้นต้นด้วย IP
grep -oE '[0-9]{1,3}(\.[0-9]{1,3}){3}' auth.log | sort | uniq -c | sort -rn   # ดึงเฉพาะ IP (-o พิมพ์เฉพาะส่วนที่ตรง)
grep -E 'GET|POST' access.log
grep -E ' (4|5)[0-9]{2} ' access.log                      # สถานะ 4xx หรือ 5xx (เฉพาะรูปแบบนี้ ต้องตรวจคอลัมน์)
sed -E 's/([0-9]+\.[0-9]+\.[0-9]+)\.[0-9]+/\1.x/g' f     # เก็บ 3 ส่วนแรก แทนส่วนที่ 4 ด้วย x
awk '$7 ~ /\.(php|jsp|asp)$/' access.log                 # path ที่ลงท้ายด้วยสคริปต์
```

## ใน Python (พร้อมเก็บส่วนที่จับ)

```python
import re
IP = re.compile(r'\b(?:\d{1,3}\.){3}\d{1,3}\b')
text = "from 198.51.100.7 port 22, then 203.0.113.9"
print(IP.findall(text))                 # ['198.51.100.7', '203.0.113.9']

line = "Failed password for invalid user admin from 198.51.100.7 port 41022 ssh2"
m = re.search(r'Failed password for (?:invalid user )?(?P<user>\S+) from (?P<ip>\S+)', line)
if m:
    print(m["user"], m["ip"])            # ใช้ชื่อกลุ่ม
```
`re.match` ตรวจเฉพาะ **ต้นสตริง** · `re.search` หาที่ใดก็ได้ · `re.findall` ได้ลิสต์ทั้งหมด · `re.sub(pat, rep, s)` แทนที่ · `re.compile` ทำล่วงหน้าเมื่อใช้ซ้ำ · flag `re.I` ไม่สนตัวพิมพ์

### IP ใน regex: ตรวจรูปแบบ ≠ ตรวจความถูกต้อง
`(?:\d{1,3}\.){3}\d{1,3}` ยอมรับ `999.999.999.999` ด้วย — ใช้ regex **จับตัวเลือก** แล้วตรวจจริงด้วย `ipaddress.ip_address()` ซึ่งโยน exception ถ้าไม่ใช่ IP จริง

## รูปแบบที่ใช้จริงในงาน SOC (ชุดสูตร)

| จับอะไร | regex (Python/ERE) | หมายเหตุ |
|---|---|---|
| IPv4 | `\b(?:\d{1,3}\.){3}\d{1,3}\b` | ตรวจต่อด้วย `ipaddress` |
| MD5 / SHA-1 / SHA-256 | `\b[a-fA-F0-9]{32}\b` / `{40}` / `{64}` | แยกด้วยความยาว |
| อีเมล (หยาบ) | `[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}` | ใช้สกัดเท่านั้น ไม่ใช้ตรวจความถูกต้อง |
| URL | `https?://[^\s"'<>]+` | |
| โดเมน (หยาบ) | `\b(?:[a-z0-9-]+\.)+[a-z]{2,}\b` | |
| CVE | `CVE-\d{4}-\d{4,7}` | |
| พอร์ตต่อท้าย IP | `((?:\d{1,3}\.){3}\d{1,3}):(\d{1,5})` | |
| เวลา syslog | `^[A-Z][a-z]{2}\s+\d{1,2} \d{2}:\d{2}:\d{2}` | |
| ลองเดา base64 (ยาว) | `[A-Za-z0-9+/]{40,}={0,2}` | หา payload ที่ซ่อนใน cmd |
| path traversal | `(\.\./|%2e%2e%2f)` | ใน URL |
| ลงท้ายสคริปต์อันตราย | `\.(php\d?|phtml|jsp|aspx?)(\?|$)` | |

**ตัวอย่าง: สกัด IOC จากรายงานข่าวภัยคุกคาม (ข้อความที่คัดลอกมา)**
```python
import re, ipaddress
text = open("report.txt", encoding="utf-8", errors="replace").read()
ips = {i for i in re.findall(r'\b(?:\d{1,3}\.){3}\d{1,3}\b', text) if _ok(i)}
```
```python
def _ok(s):
    try: ipaddress.ip_address(s); return True
    except ValueError: return False
```
ข้อควรระวังเมื่อดึง IOC จากรายงานภายนอก: รายงานมักเขียน `198[.]51[.]100[.]7` หรือ `hxxp://` ป้องกันคนกดโดยบังเอิญ (**defang**) ต้องแปลงกลับก่อนค้น (`s.replace("[.]", ".").replace("hxxp", "http")`) และเมื่อเผยแพร่ IOC เอง ควร defang เช่นกัน

## ปัญหาประสิทธิภาพ: ReDoS

regex บางแบบใช้เวลา **ทวีคูณ** กับอินพุตที่ออกแบบมา (Regular expression Denial of Service) เช่น `(a+)+$` กับ `"aaaaaaaaaaaaaaaaaaaaaaaa!"` ทำให้โปรแกรมค้าง ผู้โจมตีส่งข้อความแบบนี้เข้า WAF/แอปที่ใช้ regex ได้
- หลีกเลี่ยง quantifier ซ้อน (`(x+)+`, `(.*)*`, `(a|aa)+`)
- ใช้คลาสอักขระจำกัด (`[^"]*`) แทน `.*`
- จำกัดความยาวอินพุตก่อน match · ตั้ง timeout (ถ้าไลบรารีรองรับ)
- ทดสอบกับอินพุตแย่ที่สุดก่อนใช้ในระบบที่ผู้อื่นส่งข้อมูลเข้ามา

## มุมมอง Security
- **Blue:** regex คือภาษาของ detection — กฎ Sigma/Suricata/YARA/WAF ใช้ทั้งหมด; กฎที่กว้างไป = false positive มาก แคบไป = พลาด (และผู้โจมตีเลี่ยงด้วยการเข้ารหัส/ตัวพิมพ์/ช่องว่าง เช่น `%2e%2e/`, `UNION/**/SELECT`) → ทำให้ข้อมูลเป็นรูปแบบมาตรฐาน (normalize: decode URL, ตัวพิมพ์เล็ก) ก่อน match
- **ห้ามใช้ regex เป็นกลไกป้องกันเดียว** กับ SQL injection/XSS — ใช้ prepared statements และ output encoding (โมดูล B8)
- **Red (lab ตัวเอง):** ผู้โจมตีเขียน payload ให้หลุดกฎ regex ของ WAF (obfuscation) จึงรู้ว่ากฎแบบ blacklist มีจุดอ่อน

## ลองทำ
1. ใน Lab A4-L01 ใช้ `awk '$7 ~ /\.php/'` หา path ที่เป็น `.php` (ในเครื่องจริงลอง `grep -E` และ `grep -oE` ด้วย)
2. ใน Python เขียน regex จับ `Accepted password for X from IP` และ `Failed password ...` ทดสอบกับบรรทัดตัวอย่างจากบท A2-05
3. เขียนฟังก์ชัน `extract_iocs(text)` คืน dict ของ IP, โดเมน, SHA-256 (ตรวจ IP ด้วย `ipaddress`)
4. ทดลอง ReDoS แบบปลอดภัย: รัน `re.match(r'(a+)+$', 'a'*26+'!')` พร้อม `time` ที่ค่าเล็กๆ (24-26 ตัว) แล้วดูว่าเวลาโตเร็วแค่ไหน (อย่าใส่ตัวเลขใหญ่)

## ทดสอบตัวเอง
1. `.` กับ `\.` ต่างกัน — **เฉลย** `.` คืออักขระใดก็ได้; `\.` คือจุดจริงๆ
2. `^` และ `$` ใช้ทำอะไร — **เฉลย** ยึดต้นบรรทัด/ท้ายบรรทัด
3. ทำไมต้องตรวจ IP ที่ regex จับได้ด้วย `ipaddress` — **เฉลย** regex ยอมรับเลขเกินช่วง เช่น 999.1.1.1
4. defang คืออะไร — **เฉลย** ทำให้ IOC กดไม่ได้ (`[.]`, `hxxp`) กันคลิกพลาด ต้องแปลงกลับก่อนค้น
5. ReDoS เกิดจากอะไร — **เฉลย** regex ที่ quantifier ซ้อนทำให้ backtrack ทวีคูณกับอินพุตที่จงใจสร้าง
