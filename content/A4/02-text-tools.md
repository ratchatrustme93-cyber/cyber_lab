---
id: A4-02
title: จัดการข้อความ — awk, sed, cut, sort, uniq
minutes: 35
lab: A4-L01
sources:
  - "The Linux Command Line (2nd ed.) บทที่ 20 Text Processing, บทที่ 21 Formatting Output, บทที่ 6 Redirection (cut, sort, uniq, sed, regular expressions); Linux Command Line and Shell Scripting Bible (บท sed และ gawk)"
  - "ตัวอย่างวิเคราะห์ access.log / auth.log และสูตร one-liner สำหรับ SOC เป็นการต่อยอดของผู้เขียนหลักสูตร"
glossary:
  - { en: "field", say: "ฟิลด์", th: "ช่อง/คอลัมน์ในบรรทัดข้อความ", ex: "The IP is the first field." }
  - { en: "delimiter", say: "ดีลิมิเตอร์", th: "ตัวคั่นช่อง", ex: "The delimiter is a comma." }
  - { en: "pattern", say: "แพตเทิร์น", th: "รูปแบบที่ใช้จับข้อความ", ex: "Match the pattern." }
  - { en: "substitute", say: "ซับสทิทิวต", th: "แทนที่", ex: "Substitute the IP with x." }
  - { en: "aggregate", say: "แอกกริเกต", th: "รวม/สรุปค่า", ex: "Aggregate counts per IP." }
  - { en: "one-liner", say: "วันไลน์เนอร์", th: "คำสั่งบรรทัดเดียวที่ทำงานครบ", ex: "A one-liner counts failed logins." }
  - { en: "frequency", say: "ฟรีเควนซี", th: "ความถี่", ex: "Sort by frequency." }
---

## ภาพรวม: เครื่องมือแต่ละตัวถนัดอะไร

| เครื่องมือ | ถนัด | ใช้เมื่อ |
|---|---|---|
| `grep` | **กรองบรรทัด** ที่ตรงรูปแบบ | หาบรรทัดที่เกี่ยวข้อง |
| `cut` | **ตัดคอลัมน์** ตามตัวคั่นตายตัว | ไฟล์รูปแบบเป๊ะ (CSV, /etc/passwd) |
| `sort` / `uniq` | **เรียง / นับซ้ำ** | หาความถี่ |
| `sed` | **แก้ข้อความ** ทีละบรรทัด (แทนที่ ลบ พิมพ์เฉพาะช่วง) | ปกปิด ทำความสะอาด แปลงรูปแบบ |
| `awk` | **ภาษาเล็กๆ ประมวลผลคอลัมน์** (เงื่อนไข ผลรวม ตัวนับ) | ทุกอย่างที่ cut ทำไม่ได้ |
| `tr`, `wc`, `head`, `tail` | แปลงตัวอักษร / นับ / ตัดช่วง | ประกอบ pipeline |

(ใน **เทอร์มินัลจำลองของแอป** ใช้ `awk` และ `sed` ได้แล้ว เป็นเวอร์ชันย่อ: awk รองรับ pattern, ฟิลด์, ตัวแปร, อาร์เรย์, ผลรวม, `printf`, `-F`; sed รองรับ `s///`, `d`, `p`, `-n`, ช่วงบรรทัด, `-E`, ไม่รองรับ `-i`)

## รู้จักรูปแบบ log ก่อนเสมอ

**nginx/apache (combined)**
```
198.51.100.7 - - [05/Dec/2026:03:11:48 +0700] "POST /uploads/img.php HTTP/1.1" 200 482 "-" "python-requests/2.31"
   $1                  $4            $5         $6    $7              $8       $9  $10   $11     $12
```
(awk แบ่งตามช่องว่าง: `$1`=IP, `$4`=เวลาที่มี `[`, `$6`=`"POST` (มีเครื่องหมายคำพูด), `$7`=path, `$9`=สถานะ, `$10`=ไบต์) ทดสอบด้วย `head -n 1 log | awk '{for(i=1;i<=NF;i++) print i": "$i}'` เพื่อดูว่าแต่ละคอลัมน์คืออะไร — **ทำเสมอก่อนเขียนสูตร**

## cut / sort / uniq (ทบทวน + จุดที่พลาดบ่อย)

```bash
cut -d: -f1,3 /etc/passwd                 # ชื่อผู้ใช้ และ UID
sort -n file | head                        # เรียงตามตัวเลข (ไม่ใส่ -n = เรียงแบบข้อความ "10" < "9")
sort file | uniq -c | sort -rn | head      # ความถี่มากสุด (uniq นับเฉพาะบรรทัดที่ติดกัน → ต้อง sort ก่อน!)
sort -u file                                # ไม่ซ้ำ (เทียบเท่า sort | uniq)
```
สูตรทอง **"นับความถี่"** = `... | sort | uniq -c | sort -rn | head`

## awk ทีละขั้น

โครงสร้าง: **`awk 'เงื่อนไข { การกระทำ }' ไฟล์`** อ่านทีละบรรทัด แบ่งเป็น `$1 $2 ... $NF` (`$0` = ทั้งบรรทัด, `NF` = จำนวนช่อง, `NR` = เลขบรรทัด)

```bash
awk '{print $1}' access.log                      # คอลัมน์ 1 ทุกบรรทัด
awk '{print $1, $9}' access.log                  # หลายคอลัมน์ (คั่นด้วยช่องว่างตอนพิมพ์)
awk '$9 == 404' access.log                       # เงื่อนไข (ไม่ใส่ {} = พิมพ์ทั้งบรรทัด)
awk '$9 >= 400 && $6 ~ /POST/' access.log        # หลายเงื่อนไข; ~ = ตรงกับ regex
awk 'NR >= 10 && NR <= 20' access.log            # ช่วงบรรทัด
awk '/Failed password/ {print $NF}' auth.log     # pattern เป็น regex; $NF = ช่องสุดท้าย
awk -F: '$3 == 0 {print $1}' /etc/passwd         # -F กำหนดตัวคั่น → หาบัญชี UID 0 (ต้องเห็นแต่ root!)
awk -F: '$7 !~ /nologin|false/ {print $1}' /etc/passwd   # บัญชีที่ login ได้
```
### ตัวแปรสะสม และอาร์เรย์ (พลังที่แท้จริง)
```bash
awk '{s += $10} END {print s}' access.log                       # รวมไบต์ทั้งหมด (END ทำหลังอ่านจบ)
awk '$1=="198.51.100.7" {n++} END {print n+0}' access.log       # นับ (n+0 ให้ได้ 0 ถ้าไม่เจอ)
awk '{c[$1]++} END {for (ip in c) print c[ip], ip}' access.log | sort -rn | head   # นับต่อ IP ในคำสั่งเดียว
awk '{b[$1] += $10} END {for (ip in b) print b[ip], ip}' access.log | sort -rn    # ไบต์รวมต่อ IP (หา data exfiltration)
awk 'BEGIN {print "IP STATUS"} {print $1, $9}' access.log        # BEGIN ทำก่อนอ่าน
awk '{printf "%-16s %s\n", $1, $9}' access.log                   # จัดรูปแบบ
awk 'length($7) > 100' access.log                                # path ยาวผิดปกติ (payload ฝังใน URL)
```
`c[$1]++` อ่านว่า "ตัวนับของ IP นี้ +1" อาร์เรย์ใน awk ใช้ข้อความเป็นกุญแจ (associative) ไม่ต้องประกาศ

## sed ทีละขั้น

โครงสร้าง: **`sed 'คำสั่ง' ไฟล์`** ทำกับทีละบรรทัด และ **ไม่แก้ไฟล์ต้นฉบับ** (พิมพ์ผลออกจอ) ใช้ `> ไฟล์ใหม่` ถ้าต้องการเก็บ

```bash
sed 's/foo/bar/' f          # แทนที่ foo → bar ที่เจอ "ครั้งแรก" ของแต่ละบรรทัด
sed 's/foo/bar/g' f         # ทุกที่ในบรรทัด (g = global)
sed 's/foo/bar/I' f         # ไม่สนตัวพิมพ์ใหญ่เล็ก
sed '/^#/d' f               # ลบบรรทัดที่ขึ้นต้นด้วย # (ตัดคอมเมนต์ในไฟล์ config)
sed '/^$/d' f               # ลบบรรทัดว่าง
sed '1,3d' f                # ลบบรรทัด 1-3
sed -n '5,10p' f            # แสดงเฉพาะบรรทัด 5-10 (-n ปิดการพิมพ์อัตโนมัติ)
sed -n '/ERROR/p' f         # เหมือน grep
sed 's/[0-9]\+$/N/' f       # BRE: \+ คือ "หนึ่งตัวขึ้นไป"
sed -E 's/([0-9]+)\.([0-9]+)/\2.\1/' f    # -E = regex แบบขยาย ใช้ ( ) + ไม่ต้อง \  และ \1 \2 อ้างกลุ่มที่จับ
```
**ปกปิดข้อมูลก่อนแชร์ (anonymize)** — งานจริงที่ต้องทำบ่อย:
```bash
sed -E 's/^([0-9]+\.[0-9]+\.[0-9]+)\.[0-9]+ /\1.x /' access.log > anon.log      # IP → 1.2.3.x
sed -E 's/[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+/<email>/g' report.txt                 # ซ่อนอีเมล
sed -E 's/(password=)[^& ]+/\1***/g' app.log                                      # ซ่อนรหัสผ่านใน log
```
ตัวคั่นใน `s` เป็นอะไรก็ได้ ถ้ามี `/` ในข้อความ: `sed 's|/var/www|/srv|' f`

> ในเครื่องจริง `sed -i 's/a/b/' file` **แก้ไฟล์ต้นฉบับทันที** (ย้อนไม่ได้) ใช้ `-i.bak` เพื่อเก็บสำเนา หรือทดสอบผลโดยไม่ใส่ `-i` ก่อน ใน IR หลักฐานต้นฉบับห้ามแก้ — ทำงานกับสำเนา

## pipeline สูตรที่ใช้ใน SOC (ท่องไว้)

| คำถาม | one-liner |
|---|---|
| IP ไหนยิงมากสุด | `awk '{print $1}' access.log \| sort \| uniq -c \| sort -rn \| head` |
| มีสถานะอะไรบ้าง กี่ครั้ง | `awk '{print $9}' access.log \| sort \| uniq -c` |
| IP ไหนโดน 404 มากสุด (สแกน) | `awk '$9==404 {print $1}' access.log \| sort \| uniq -c \| sort -rn \| head` |
| path ที่ถูก POST | `grep POST access.log \| awk '{print $7}' \| sort -u` |
| ไบต์ต่อ IP (ข้อมูลออก) | `awk '{b[$1]+=$10} END{for(i in b) print b[i], i}' access.log \| sort -rn \| head` |
| ล้มเหลวต่อ IP ใน auth.log | `grep 'Failed password' auth.log \| grep -o 'from [0-9.]*' \| sort \| uniq -c \| sort -rn` |
| ชั่วโมงไหนมีคำขอมาก | `awk '{print substr($4,14,2)}' access.log \| sort \| uniq -c` |
| บัญชีที่ login สำเร็จ | `grep 'Accepted' auth.log \| awk '{print $9, $11}' \| sort \| uniq -c` |

(ตำแหน่งคอลัมน์ต่างกันตามรูปแบบ log ของแต่ละระบบ — ตรวจด้วย `head` ก่อน)

## มุมมอง Security
- **Blue:** สูตรเหล่านี้คือ "SIEM แบบมือ" เมื่อยังไม่มีเครื่องมือ — แต่ **ข้อจำกัด:** ผู้โจมตีใช้ User-Agent ปลอม, กระจาย IP, หรือส่งช้าๆ ไม่ให้ถึงเกณฑ์ ต้องดูหลายมิติ (IP, path, เวลา, ขนาดตอบ)
- **ระวัง log injection:** ข้อความจากผู้ใช้ (User-Agent, username) อาจมีอักขระควบคุม/ขึ้นบรรทัดใหม่ปลอมบรรทัด log ได้ ตรวจรูปแบบก่อนเชื่อ
- **ความถูกต้องของหลักฐาน:** คำสั่งกรอง/แปลงไม่ควรเขียนทับต้นฉบับ เก็บผลเป็นไฟล์ใหม่ พร้อมบันทึกคำสั่งที่ใช้ และ `sha256sum` ของต้นฉบับ
- **Red (lab ตัวเอง):** ผู้โจมตีใช้ `sed`/`awk` ลบบรรทัดของตัวเองออกจาก log (`sed -i '/198.51.100.7/d' access.log`) — สัญญาณ: ไฟล์ log เล็กลง/เวลาแก้ไขไม่ตรง/ลำดับเลขบรรทัดกระโดด จึงต้องส่ง log ไปที่อื่นทันที (บท A2-04)

## ลองทำ (Lab A4-L01)
เทอร์มินัลจำลองมี access.log 39 บรรทัด ทำตามเป้าหมายในแล็บ: นับ, หา IP ที่ยิงมากสุด, นับ 404, รวมไบต์ของ IP ผู้โจมตีด้วย awk, เก็บหลักฐาน, ปกปิด IP ด้วย sed

## ทดสอบตัวเอง
1. ทำไมต้อง `sort` ก่อน `uniq -c` — **เฉลย** uniq นับเฉพาะบรรทัดที่ติดกัน
2. `awk '$9==404{n++} END{print n+0}'` ทำอะไร — **เฉลย** นับบรรทัดที่คอลัมน์ 9 เป็น 404 และพิมพ์ผล (0 ถ้าไม่มี)
3. `sed 's/a/b/'` กับ `sed 's/a/b/g'` ต่างกัน — **เฉลย** แรกแทนที่ตัวแรกของแต่ละบรรทัด; หลังแทนทุกตัว
4. ทำไมไม่ควร `sed -i` กับ log หลักฐาน — **เฉลย** แก้ต้นฉบับย้อนไม่ได้ ทำลายหลักฐาน
5. `awk -F: '$3==0{print $1}' /etc/passwd` ควรเห็นอะไรบนเครื่องปกติ — **เฉลย** เห็นแค่ `root` ถ้าเห็นบัญชีอื่น = แบ็กดอร์
