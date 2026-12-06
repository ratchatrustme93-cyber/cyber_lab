---
id: A1-05
title: อ่านและค้นข้อความ — cat less head tail grep
minutes: 20
lab: A1-L02
sources:
  - "The Linux Command Line (2nd ed.) บทที่ 3 (less), บทที่ 6 (cat, head, tail, grep, wc), บทที่ 19 Regular Expressions"
  - "ตัวอย่างงาน Security เป็นการต่อยอดของผู้เขียนหลักสูตร"
glossary:
  - { en: "pattern", say: "แพทเทิร์น", th: "รูปแบบข้อความที่ใช้ค้นหา", ex: "grep prints lines matching a pattern." }
  - { en: "case-insensitive", say: "เคส อินเซนซิทีฟ", th: "ไม่สนตัวพิมพ์เล็ก-ใหญ่ (grep -i)", ex: "Use -i for a case-insensitive search." }
  - { en: "regular expression", say: "เรกูลาร์ เอ็กซ์เพรสชัน", th: "ภาษาอธิบายรูปแบบข้อความ (regex)", ex: "A regular expression can describe an IP address." }
  - { en: "anchor", say: "แองเคอร์", th: "สัญลักษณ์ยึดตำแหน่ง ^ ต้นบรรทัด $ ท้ายบรรทัด", ex: "^root matches lines starting with root." }
  - { en: "failed login", say: "เฟล ล็อกอิน", th: "การเข้าสู่ระบบที่ล้มเหลว", ex: "Count the failed logins in the log." }
  - { en: "line", say: "ไลน์", th: "บรรทัด หน่วยพื้นฐานที่เครื่องมือข้อความอ่านทีละอัน", ex: "grep works line by line." }
---

## ทำไมต้องเก่งเรื่องข้อความ

เกือบทุกอย่างใน Linux เป็นข้อความ: config, log, สคริปต์, ผลลัพธ์ของคำสั่ง งานของ SOC analyst ส่วนใหญ่ คือ **หาเข็มในมัดฟาง** ในข้อความหลายหมื่นบรรทัด ทักษะในบทนี้ใช้ทุกวันตลอดอาชีพ

## เครื่องมือเปิดอ่าน

| คำสั่ง | ใช้เมื่อ | หมายเหตุ |
|---|---|---|
| `cat file` | ไฟล์สั้น ดูทั้งไฟล์ | มาจาก "concatenate" ต่อไฟล์เข้าด้วยกัน (`cat a b` แสดงต่อกัน) |
| `less file` | ไฟล์ยาว เลื่อนดู ค้นหาได้ | `/คำ` ค้น, `q` ออก |
| `head -n 5 file` | ดู 5 บรรทัดแรก | ค่าปริยายคือ 10 บรรทัด |
| `tail -n 5 file` | ดู 5 บรรทัดท้าย | log ใหม่อยู่ท้ายไฟล์เสมอ |
| `tail -f file` | **ตามดู log สดๆ** | เหมาะเฝ้า log ระหว่างทดสอบ (`Ctrl+C` หยุด) |
| `wc -l file` | นับบรรทัด | `-w` คำ, `-c` ไบต์ |
| `file name` | ดูว่าไฟล์ชนิดอะไร | ก่อนเปิดไฟล์แปลกๆ ควรใช้ก่อน |

ข้อควรระวัง: อย่า `cat` ไฟล์ไบนารี (โปรแกรม, รูปภาพ) จอเทอร์มินัลจะเพี้ยน ใช้ `file` เช็คก่อน

## grep: ค้นบรรทัดที่ตรงกับรูปแบบ

```bash
grep [ตัวเลือก] PATTERN [ไฟล์...]
```

อ่านออกเสียงว่า "เกร็พ" ทำงานทีละบรรทัด พิมพ์ทุกบรรทัดที่ **มี** pattern อยู่

| ตัวเลือก | ความหมาย | ตัวอย่าง |
|---|---|---|
| `-i` | ไม่สนตัวพิมพ์ | `grep -i error app.log` |
| `-v` | กลับด้าน: บรรทัดที่ **ไม่** ตรง | `grep -v '^#' config` ตัดบรรทัดคอมเมนต์ |
| `-c` | นับบรรทัดที่ตรง (ไม่แสดงเนื้อหา) | `grep -c 'Failed password' auth.log` |
| `-n` | แสดงเลขบรรทัด | |
| `-r` | ค้นลงไปในโฟลเดอร์ย่อยทั้งหมด | `grep -r password /var/www` |
| `-l` | แสดงแค่ชื่อไฟล์ที่เจอ | `grep -rl eval /var/www` |
| `-E` | ใช้ regex แบบขยาย (`|`, `+`, `?`) | `grep -E 'root|admin' passwd` |

**ใส่เครื่องหมายคำพูดครอบ pattern เสมอ** ถ้ามีช่องว่างหรืออักขระพิเศษ มิฉะนั้น shell จะตีความก่อน เช่น `grep 'Failed password' auth.log`

## Regular Expression เบื้องต้น (regex)

regex คือภาษาย่อสำหรับอธิบาย "รูปแบบ" ข้อความ ในหนังสือมีทั้งบท (บทที่ 19) นี่คือแกนที่ต้องรู้ก่อน:

| สัญลักษณ์ | ความหมาย | ตัวอย่าง |
|---|---|---|
| `.` | อักขระใดก็ได้ 1 ตัว | `r..t` ตรง root, rest |
| `^` | ต้นบรรทัด | `^root` |
| `$` | ท้ายบรรทัด | `bash$` |
| `[abc]` | หนึ่งตัวในชุด | `[Ee]rror` |
| `[^abc]` | หนึ่งตัวที่ไม่อยู่ในชุด | `[^0-9]` |
| `*` | ตัวหน้านี้ซ้ำ 0 ครั้งขึ้นไป | `ab*` |
| `\|` (ใน -E) | หรือ | `Failed\|Invalid` |

ตัวอย่างใช้จริง:

```bash
grep '^root' /etc/passwd          # บรรทัดที่ขึ้นต้นด้วย root
grep 'bash$' /etc/passwd          # ผู้ใช้ที่ shell เป็น bash (login ได้)
grep -v 'nologin' /etc/passwd     # ตัดบัญชีที่ login ไม่ได้ออก
grep ':0:' /etc/passwd            # หาบัญชี uid 0 (ฟิลด์ที่ 3 เป็น 0)
```

> หมายเหตุ: เทอร์มินัลจำลองของหลักสูตรนี้รองรับ pattern แบบ ข้อความตรงๆ + `^` `$` และ `|` เท่านั้น (ไม่ใช่ regex เต็มรูปแบบ เพื่อความปลอดภัยของระบบ) ใน Linux จริงใช้ regex ได้เต็มที่ ตามบทที่ 19 ของหนังสือ

## Workflow จริงของนักวิเคราะห์

1. **ดูหน้าตาไฟล์ก่อน:** `head -n 3 /var/log/auth.log` เพื่อดูรูปแบบบรรทัด
2. **ค้นแบบกว้างแล้วค่อยแคบ:** `grep 'Failed' auth.log` → `grep 'Failed password for root' auth.log`
3. **นับ:** `grep -c ...` ดูขนาดปัญหา
4. **ตัดเสียงรบกวน:** `grep -v` ตัดสิ่งที่ปกติออก
5. **ต่อ pipeline** กับ `sort | uniq -c` เพื่อสรุป (บทถัดไป)

## มุมมอง Security

**Blue Team**
- หา brute force: `grep -c 'Failed password' /var/log/auth.log`
- หา web shell: `grep -rl 'eval(base64_decode' /var/www` (ไฟล์ที่มี `eval` + `base64_decode` มักผิดปกติ)
- ตรวจ config: `grep -v '^#' /etc/ssh/sshd_config | grep -v '^$'` ดูเฉพาะบรรทัดที่ใช้งานจริง (ตัดคอมเมนต์และบรรทัดว่าง)

**Red Team** (ใน lab ตัวเองเท่านั้น)
- ล่าความลับที่หลุดอยู่ในไฟล์: `grep -ri 'password' /var/www 2>/dev/null` ผลลัพธ์พวกนี้คือเหตุผลที่ห้ามฝังรหัสผ่านในโค้ด

**ข้อควรระวังเรื่อง Permission denied:** `grep -r` ผ่านโฟลเดอร์ที่อ่านไม่ได้จะพิมพ์ error เยอะ ใส่ `2>/dev/null` เพื่อซ่อน (เรียนในบทถัดไป)

## ลองทำ

ไปที่ **Lab A1-L02** แล้วหลัง login:
1. `head -n 3 /var/log/auth.log` ดูหน้าตา log
2. `grep -c 'Failed password' /var/log/auth.log` นับ
3. `grep Accepted /var/log/auth.log` ดูใครเข้าสำเร็จ
4. `grep -r eval /var/www/html 2>/dev/null` หา web shell

## ทดสอบตัวเอง

1. `grep -v '^#'` ทำอะไร — **เฉลย** แสดงบรรทัดที่ไม่ได้ขึ้นต้นด้วย #
2. `grep -c` ต่างจาก `grep | wc -l` อย่างไร — **เฉลย** ผลเหมือนกัน (นับบรรทัดที่ตรง) แต่ `-c` สั้นกว่า
3. ทำไมต้องใส่ quote ครอบ `'Failed password'` — **เฉลย** ไม่งั้น shell แยกเป็น 2 อาร์กิวเมนต์ `password` จะถูกตีเป็นชื่อไฟล์
4. ต้องการดูเฉพาะชื่อไฟล์ที่มีคำว่า eval ใช้ตัวเลือกอะไร — **เฉลย** `-l` (ร่วมกับ `-r`)
