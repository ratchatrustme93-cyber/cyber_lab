---
id: A2-05
title: อ่าน auth.log — ใคร login เมื่อไหร่ ผิดกี่ครั้ง
minutes: 25
lab: A2-L01
sources:
  - "How Linux Works (3rd ed.) หัวข้อ 7.1 System Logging และอ้างอิง /var/log/auth.log; The Linux Command Line บทที่ 6/17 (grep, sort, uniq, cut)"
  - "รูปแบบข้อความ sshd/sudo และขั้นตอนวิเคราะห์ brute force เป็นการต่อยอดของผู้เขียนหลักสูตร (ตัวอย่างใช้ IP ช่วงตัวอย่าง 198.51.100.x)"
glossary:
  - { en: "authentication", say: "ออเธนทิเคชัน", th: "การพิสูจน์ตัวตน (ยืนยันว่าคุณคือใคร)", ex: "Authentication failed." }
  - { en: "brute force", say: "บรูท ฟอร์ส", th: "เดารหัสผ่านซ้ำๆ จนกว่าจะถูก", ex: "Brute force attacks try many passwords." }
  - { en: "failed password", say: "เฟลด์ พาสเวิร์ด", th: "ใส่รหัสผ่านผิด", ex: "Many failed password messages appear." }
  - { en: "accepted", say: "แอกเซปเทด", th: "ผ่าน (login สำเร็จ)", ex: "Accepted password for admin." }
  - { en: "source IP", say: "ซอร์ส ไอพี", th: "ไอพีต้นทางที่เข้ามา", ex: "Block the source IP." }
  - { en: "privilege escalation", say: "พริวิเลจ เอสคาเลชัน", th: "การยกระดับสิทธิ์", ex: "sudo is a legitimate escalation." }
---

## auth.log คืออะไร

`/var/log/auth.log` (Debian/Ubuntu) หรือ `/var/log/secure` (RHEL/CentOS) เก็บทุกเหตุการณ์เกี่ยวกับ **การพิสูจน์ตัวตนและสิทธิ์**: SSH login, `sudo`, `su`, การสร้างผู้ใช้ (`useradd`), การเปลี่ยนรหัสผ่าน ฯลฯ ไฟล์นี้ปกติ **ผู้ใช้ทั่วไปอ่านไม่ได้** (เจ้าของ root:adm โหมด 640) ต้อง `sudo` หรืออยู่กลุ่ม `adm` เพราะมีข้อมูลละเอียดอ่อน (จำบทสิทธิ์ A1-02)

ถ้าเครื่องใช้ journald อย่างเดียวให้ใช้ `journalctl -u ssh` (บางระบบชื่อ `sshd`) แทน

## รูปแบบข้อความที่ต้องอ่านออก

| เหตุการณ์ | หน้าตาข้อความ (ย่อ) | ความหมาย |
|---|---|---|
| รหัสผ่านผิด | `sshd[2101]: Failed password for root from 198.51.100.7 port 41022 ssh2` | ล้มเหลว ผู้ใช้ root จาก IP นี้ |
| ผู้ใช้ที่ไม่มีจริง | `Failed password for invalid user admin from ...` | เดาชื่อผู้ใช้ (ที่ไม่มีในระบบ) |
| login สำเร็จ | `Accepted password for somchai from 192.168.1.20 port 51222 ssh2` | เข้าได้ ด้วยรหัสผ่าน |
| login ด้วยกุญแจ | `Accepted publickey for somchai from ...` | เข้าด้วย SSH key |
| ตัดการเชื่อมต่อ | `Disconnected from user somchai ...` / `session closed` | จบ session |
| sudo | `sudo: somchai : TTY=pts/0 ; PWD=/home/somchai ; USER=root ; COMMAND=/usr/bin/cat /etc/shadow` | ใครใช้สิทธิ์ root ทำคำสั่งอะไร |
| sudo ผิดสิทธิ์ | `sudo: somchai : user NOT in sudoers ; ...` | พยายามใช้ sudo แต่ไม่มีสิทธิ์ |
| su | `su: (to root) somchai on pts/0` | สลับเป็น root |
| สร้างผู้ใช้ | `useradd[3012]: new user: name=backup, UID=0, GID=0` | **UID=0 = แบ็กดอร์!** |

จุดสำคัญ: ข้อความ "sudo ... COMMAND=" คือบันทึกการตรวจสอบ (audit trail) ที่ดีที่สุดว่าใครทำอะไรด้วยสิทธิ์สูง

## เทคนิคสกัดข้อมูล (ต่อยอดจาก A1-05..07)

```bash
# 1) ล้มเหลวกี่ครั้ง
grep -c 'Failed password' /var/log/auth.log

# 2) IP ใดล้มเหลวมากที่สุด (นับความถี่ เรียงมากไปน้อย)
grep 'Failed password' /var/log/auth.log | grep -o 'from [0-9.]*' | sort | uniq -c | sort -rn | head

# 3) บัญชีที่ถูกเดามากที่สุด
grep 'Failed password' /var/log/auth.log | grep -o 'for [a-z]* ' | sort | uniq -c | sort -rn

# 4) login สำเร็จ ทั้งหมด (ใครเข้าได้บ้าง และจาก IP ไหน)
grep 'Accepted' /var/log/auth.log

# 5) การใช้ sudo
grep 'sudo:' /var/log/auth.log | grep COMMAND
```
(ปรับตามรูปแบบจริง: ใช้ `cut -d' ' -fN` เมื่อรู้ตำแหน่งคอลัมน์ ทดลองดูผลทีละขั้นด้วย `| head` เสมอ)

## ตรรกะการวิเคราะห์ brute force

**สัญญาณ** (ดูที่ความถี่ เวลา และผลลัพธ์):
1. **ปริมาณ:** Failed password จาก IP เดียว หลายสิบ-หลายร้อยครั้งในเวลาสั้น
2. **ความหลากหลายของชื่อ:** ลองหลายชื่อ (`admin`, `test`, `oracle`) = สแกนเดาทั่วไป; ลองชื่อเดียว (`root`) หลายรหัส = เจาะเป้าหมาย
3. **ลำดับ "ล้มหลายครั้ง แล้ว Accepted"** จาก IP เดียวกัน = **สำเร็จแล้ว** นี่คือบรรทัดที่สำคัญที่สุด
4. **เวลา:** นอกเวลางาน, ตี 3
5. **หลัง Accepted:** มี sudo, useradd, หรือ session สั้นๆ ผิดปกติหรือไม่

**ลำดับคำถามที่นักวิเคราะห์ตอบ:**
> ใครพยายาม (IP) → กี่ครั้ง → ลองบัญชีอะไร → สำเร็จไหม → สำเร็จด้วยบัญชีอะไร → หลังเข้าได้ทำอะไร → ยังมี session ค้างอยู่ไหม

### เครื่องมือเสริม
- `last` อ่าน `/var/log/wtmp` — ประวัติ login สำเร็จ (ใคร, เมื่อไร, จาก IP, อยู่นานเท่าไร)
- `lastb` อ่าน `/var/log/btmp` — ประวัติ login **ล้มเหลว** (ต้อง root)
- `lastlog` — login ล่าสุดของทุกบัญชี (บัญชีที่ "ไม่เคย login" แต่มีกิจกรรม = น่าสงสัย)
- `who`, `w` — ใครล็อกอินอยู่ตอนนี้

## ป้องกัน (Blue Team)

| มาตรการ | ผล |
|---|---|
| ปิด root login ผ่าน SSH (`PermitRootLogin no`) | ตัดเป้าที่ถูกเดามากที่สุด |
| ใช้ **SSH key** แทนรหัสผ่าน (`PasswordAuthentication no`) | brute force รหัสผ่านไม่มีความหมาย |
| **fail2ban** | อ่าน auth.log แล้วบล็อก IP ที่ล้มหลายครั้งอัตโนมัติ |
| เปลี่ยนพอร์ต / จำกัดด้วย firewall | ลดเสียงรบกวน (ไม่ใช่การป้องกันหลัก) |
| MFA | รหัสถูกขโมยก็ยังเข้าไม่ได้ |
| ส่ง auth.log ไปศูนย์กลาง + ตั้ง alert | ตรวจจับทัน (บท B) |

**ข้อควรระวังด้านการวิเคราะห์:** IP ที่เห็นอาจเป็นเครื่องที่ถูกยึดหรือ proxy ไม่ใช่ตัวผู้โจมตีจริง และ log บอกเฉพาะสิ่งที่ระบบบันทึก ต้องดูหลักฐานอื่นประกอบ

## Red Team (lab ตัวเอง)
เข้าใจว่าการลองรหัสผ่านทิ้งร่อยรอยคือบรรทัด `Failed password` จำนวนมาก การโจมตีที่ "เบา" (ลองน้อยครั้ง กระจายเวลา กระจาย IP) ตรวจจับยากกว่ามาก จึงต้องมองข้ามบัญชีและช่วงเวลา ไม่ใช่แค่ IP เดียว

## ลองทำ
ใช้ lab **A1-L02** (เซิร์ฟเวอร์ถูกเจาะ) ซึ่งมี auth.log จริงจำลอง 39 บรรทัดล้มเหลว:
1. นับบรรทัด Failed password ทั้งหมด
2. หา IP ที่โจมตี และบัญชีที่ถูกเดา
3. หาบรรทัด Accepted ที่ตามหลังความล้มเหลว
4. หา useradd ที่สร้างบัญชี UID 0

## ทดสอบตัวเอง
1. `Failed password for invalid user` ต่างจาก `Failed password for root` อย่างไร — **เฉลย** แรก = ชื่อผู้ใช้ไม่มีในระบบ (เดาชื่อ); หลัง = บัญชีมีจริง
2. ลำดับใดน่ากลัวที่สุด — **เฉลย** ล้มหลายครั้ง จาก IP เดียว แล้ว Accepted
3. `sudo ... COMMAND=/usr/bin/cat /etc/shadow` บอกอะไร — **เฉลย** ผู้ใช้นั้นอ่านไฟล์รหัสผ่านด้วยสิทธิ์ root
4. ทำไม key-based SSH ลดความเสี่ยง brute force — **เฉลย** ไม่มีรหัสผ่านให้เดา
5. `last` กับ `lastb` ต่างกันอย่างไร — **เฉลย** last = login สำเร็จ; lastb = ล้มเหลว
