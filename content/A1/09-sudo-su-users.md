---
id: A1-09
title: sudo, su และการจัดการผู้ใช้
minutes: 22
lab: A1-L02
sources:
  - "The Linux Command Line (2nd ed.) บทที่ 9 Permissions (Changing Identities: su, sudo, chown, chgrp, passwd) และบทที่ 10 Processes (ส่วนผู้ใช้/สิทธิ์)"
  - "เนื้อหา useradd/usermod/sudoers/last/lastlog/visudo ไม่ได้มาจากหนังสือเล่มนี้ — เขียนจากความรู้ทั่วไปของ Linux ควรตรวจกับ man page ของ distro ที่ใช้"
glossary:
  - { en: "least privilege", say: "ลีสต์ พริวิเลจ", th: "หลักการให้สิทธิ์น้อยที่สุดเท่าที่จำเป็น", ex: "Apply least privilege to every account." }
  - { en: "sudoers", say: "ซูโดเออร์ส", th: "ไฟล์ที่กำหนดว่าใครใช้ sudo รันอะไรได้", ex: "Edit the sudoers file with visudo." }
  - { en: "login shell", say: "ล็อกอิน เชลล์", th: "shell ที่เปิดตอนผู้ใช้ login (ฟิลด์ท้ายใน /etc/passwd)", ex: "nologin means the account cannot log in." }
  - { en: "service account", say: "เซอร์วิส แอคเคาต์", th: "บัญชีสำหรับโปรแกรม ไม่ใช่คน (เช่น www-data)", ex: "Service accounts should not have a login shell." }
  - { en: "authentication", say: "ออเธนทิเคชัน", th: "การพิสูจน์ว่าคุณคือใคร (รหัสผ่าน/กุญแจ)", ex: "Authentication failed." }
  - { en: "authorization", say: "ออโธไรเซชัน", th: "การตัดสินว่าคุณทำสิ่งนี้ได้ไหม", ex: "sudo checks authorization." }
  - { en: "audit trail", say: "ออดิต เทรล", th: "ร่องรอยบันทึกว่าใครทำอะไรเมื่อไร", ex: "sudo leaves an audit trail in auth.log." }
---

## เรื่องที่ต้องแยกให้ออก

| คำ | คำถามที่มันตอบ |
|---|---|
| **Authentication** | คุณคือใคร (พิสูจน์ตัวตน: รหัสผ่าน, SSH key) |
| **Authorization** | คุณมีสิทธิ์ทำสิ่งนี้ไหม (rwx, sudoers) |
| **Audit** | ใครทำอะไรเมื่อไร (log) |

สามเรื่องนี้คือโครงของ security ทั้งหมด และ Linux ทำสามอย่างนี้ด้วยไฟล์ข้อความธรรมดาที่คุณอ่านเองได้

## ผู้ใช้ใน Linux: อ่าน /etc/passwd ให้คล่อง

ทุกบรรทัดของ `/etc/passwd` มี **7 ฟิลด์** คั่นด้วย `:`

```
nong:x:1001:1001:Nong (sales):/home/nong:/bin/bash
 1   2   3    4        5          6           7
```

| # | ความหมาย |
|---|---|
| 1 | ชื่อผู้ใช้ |
| 2 | รหัสผ่าน (`x` = เก็บแฮชไว้ใน `/etc/shadow`) |
| 3 | **UID** (0 = root) |
| 4 | GID หลัก |
| 5 | ชื่อจริง/คำอธิบาย (GECOS) |
| 6 | โฟลเดอร์บ้าน |
| 7 | **shell** ตอน login (`/usr/sbin/nologin` หรือ `/bin/false` = login ไม่ได้) |

ฟิลด์ที่ 3 และ 7 คือที่ที่ต้องดูเมื่อตรวจ backdoor:
- UID 0 ที่ไม่ใช่ root → backdoor
- บัญชีบริการ (www-data, mysql) ที่ shell เป็น `/bin/bash` → ผิดปกติ ควรเป็น nologin

ชุดคำสั่งตรวจ:
```bash
grep ':0:' /etc/passwd             # บัญชี uid 0 (ควรเจอ root ตัวเดียว)
grep 'bash$' /etc/passwd           # ใครบ้างที่ login ด้วย bash ได้
grep -v 'nologin' /etc/passwd      # ตัดบัญชี login ไม่ได้ออก
```

### /etc/shadow: เก็บแฮชรหัสผ่าน
`/etc/shadow` อ่านได้เฉพาะ root (และกลุ่ม shadow) แต่ละบรรทัดคือ `ชื่อ:แฮช:วันที่เปลี่ยนล่าสุด:...` ถ้าฟิลด์แฮชเป็น `!` หรือ `*` = บัญชีถูกล็อก (รหัสผ่านใช้ login ไม่ได้) ย้ายแฮชแยกไฟล์นี้เพื่อให้คนทั่วไปอ่าน `/etc/passwd` ได้โดยไม่เห็นแฮช

## เปลี่ยนตัวตน: su vs sudo

หนังสือแนะนำสองคำสั่งนี้ในส่วน Changing Identities

| | `su` (substitute user) | `sudo` |
|---|---|---|
| ทำอะไร | **เปลี่ยนตัว** เป็นผู้ใช้อื่นทั้ง session | รัน **คำสั่งเดียว** ด้วยสิทธิ์ผู้อื่น (ปกติ root) |
| ต้องรู้รหัสผ่านของ | **ผู้ใช้เป้าหมาย** (เช่น root) | **ตัวเอง** (ถ้ามีสิทธิ์ใน sudoers) |
| ตัวอย่าง | `su -` (เป็น root พร้อม environment ของ root), `su - nong` | `sudo cat /etc/shadow` |
| log | บันทึกว่า su สำเร็จ/ล้มเหลว | บันทึก **ทุกคำสั่ง** พร้อมผู้รัน |
| ความเสี่ยง | ต้องแชร์รหัสผ่าน root | ถ้ากำหนดสิทธิ์หลวม = ได้ root ทั้งเครื่อง |

เหตุผลที่โลกสมัยใหม่ใช้ `sudo`: **ไม่ต้องแชร์รหัสผ่าน root, จำกัดได้ว่าใครรันอะไร, และมี audit trail** ทุกคำสั่ง

`su -` (มีขีด) = login shell เต็มรูปแบบ (ตัวแปร PATH และโฟลเดอร์บ้านเปลี่ยนตามผู้ใช้ใหม่) ส่วน `su` เฉยๆ เปลี่ยนแค่ตัวตน

ใน Ubuntu สมาชิกกลุ่ม `sudo` ใช้ sudo ได้ (Red Hat/CentOS ใช้กลุ่ม `wheel`)

### sudoers: ใครรันอะไรได้
ไฟล์ `/etc/sudoers` (และ `/etc/sudoers.d/*`) กำหนดกฎ แก้ด้วย **`visudo`** เท่านั้น (มันตรวจ syntax ก่อนบันทึก ถ้าไฟล์พังคุณอาจ sudo ไม่ได้อีก)

```
%sudo   ALL=(ALL:ALL) ALL                      # กลุ่ม sudo ทำได้ทุกอย่าง
deploy  ALL=(root) NOPASSWD: /usr/bin/systemctl restart shop   # เฉพาะคำสั่งเดียว ไม่ถามรหัส
```
ตามหลัก least privilege ให้ **ระบุคำสั่งที่จำเป็นเท่านั้น** ไม่ใช่ `ALL`

ดูสิทธิ์ตัวเอง: `sudo -l` (list)

## จัดการบัญชี (ต้องใช้ root/sudo)

| คำสั่ง | ทำอะไร |
|---|---|
| `useradd -m -s /bin/bash ชื่อ` | สร้างผู้ใช้ + โฟลเดอร์บ้าน + shell |
| `passwd ชื่อ` | ตั้ง/เปลี่ยนรหัสผ่าน |
| `usermod -aG sudo ชื่อ` | **เพิ่ม** เข้ากลุ่ม sudo (`-a` สำคัญมาก ถ้าลืมจะลบกลุ่มอื่นทิ้ง) |
| `usermod -L ชื่อ` | ล็อกบัญชี |
| `userdel -r ชื่อ` | ลบผู้ใช้และโฟลเดอร์บ้าน |
| `chown ผู้ใช้:กลุ่ม ไฟล์` | เปลี่ยนเจ้าของ (หนังสือ: root เท่านั้น) |
| `chgrp กลุ่ม ไฟล์` | เปลี่ยนกลุ่ม |
| `id`, `groups` | ดูตัวตน/กลุ่ม |

(`useradd`, `usermod`, `userdel`, `sudoers` ไม่ได้อยู่ในหนังสือ เป็นความรู้ทั่วไปที่ใช้จริง)

## ใครเข้ามา? ดูร่องรอย

| คำสั่ง | บอกอะไร |
|---|---|
| `who`, `w` | ใครกำลัง login อยู่ตอนนี้ |
| `last` | ประวัติ login ย้อนหลัง |
| `lastb` | ประวัติ login ที่ **ล้มเหลว** (ต้อง root) |
| `/var/log/auth.log` | (Debian/Ubuntu) ทุกเหตุการณ์ยืนยันตัวตน: ssh, sudo, su |

ตัวอย่างบรรทัด sudo ใน auth.log (จาก Lab A1-L02):
```
sudo: nong : TTY=pts/0 ; PWD=/home/nong ; USER=root ; COMMAND=/bin/chmod u+s /tmp/.hidden/bash
```
อ่านว่า: ผู้ใช้ `nong` ใช้ sudo รันเป็น `root` สั่ง `chmod u+s ...` เมื่อไรก็ตามที่ผู้ใช้ฝ่ายขายสั่งเปิด SUID บน bash ถือเป็นเหตุผิดปกติแน่นอน นี่คือ **audit trail** ทำงาน

## มุมมอง Security

**Blue Team**
- **ตรวจรายชื่อกลุ่ม sudo เป็นประจำ:** `grep '^sudo' /etc/group`
- ตรวจ `/etc/sudoers.d/` ว่ามีไฟล์แปลกๆ ไหม
- ตั้งนโยบาย: ห้าม login root ผ่าน SSH, ใช้ key แทนรหัสผ่าน (บท B1)
- เฝ้า log: `grep 'sudo:' auth.log | grep -v 'ผู้ที่ควรใช้'`, `COMMAND=` ที่ไม่เคยเห็น
- **ล็อกบัญชีที่ไม่ใช้:** พนักงานลาออก = `usermod -L` ทันที

**Red Team (lab ตัวเอง)**
- เมื่อเข้าเครื่องได้ทำ `id` และ `sudo -l` ก่อนเสมอ ถ้าเห็นคำสั่งที่รัน sudo ได้แบบไม่ใส่รหัส (`NOPASSWD`) นั่นคือเส้นทางสู่ root
- `NOPASSWD: ALL` หรือการอนุญาตโปรแกรมที่เปิด shell ได้ (editor, pager) คือช่องโหว่คลาสสิก
- รหัสผ่านใช้ซ้ำ: บัญชี `nong` ใน lab ถูกยึดด้วยรหัสอ่อน แล้วใช้ sudo ที่มีอยู่ต่อ

**หลักสำคัญ — Least Privilege:** ทุกบัญชีและทุกโปรแกรมควรได้สิทธิ์น้อยที่สุดที่ทำงานได้ ผู้ใช้ทั่วไปไม่ควรอยู่กลุ่ม sudo ถ้าไม่จำเป็น และบัญชีบริการไม่ควร login ได้

## ลองทำ

**Lab A1-L01 และ A1-L02**
1. `id` แล้ว `sudo -l` (L02 สำเร็จ ส่วน L01 ผู้ใช้ไม่มี sudo ได้ข้อความปฏิเสธ)
2. `cat /etc/passwd` แล้วลองตอบ: บัญชีไหน login ได้? บัญชีไหน uid 0?
3. ใน L02 ลอง `su` โดยพิมพ์รหัสผิด สังเกต "Authentication failure" แล้ว `grep` หาใน auth.log ในโลกจริง (ใน lab ข้อความ su ไม่บันทึกลงไฟล์)
4. `sudo cat /etc/shadow` เปรียบเทียบกับ `cat /etc/shadow`
5. เขียนไว้ในโน้ต: ถ้าคุณเป็นเจ้าของร้าน จะให้พนักงานขายมี sudo ไหม เพราะอะไร

## ทดสอบตัวเอง

1. `su` ต่างจาก `sudo` ตรงไหน — **เฉลย** su เปลี่ยนตัวทั้ง session ใช้รหัสผ่านเป้าหมาย; sudo รันคำสั่งเดียว ใช้รหัสผ่านตัวเอง และมี log ต่อคำสั่ง
2. ทำไมแก้ sudoers ต้องใช้ visudo — **เฉลย** ตรวจ syntax ก่อนบันทึก กันไฟล์พังจน sudo ไม่ได้
3. ฟิลด์ที่ 7 ของ `/etc/passwd` คืออะไรและทำไมสำคัญ — **เฉลย** login shell; บัญชีบริการควรเป็น nologin
4. `usermod -G sudo nong` ต่างจาก `-aG` อย่างไร — **เฉลย** `-G` เดี่ยวๆ แทนที่กลุ่มเสริมทั้งหมด `-aG` เพิ่มเข้าไป
5. เห็น `NOPASSWD: ALL` ในผู้ใช้ทั่วไป ควรทำอย่างไร — **เฉลย** ถือเป็นความเสี่ยงสูง ปรับให้ระบุเฉพาะคำสั่งที่จำเป็น
