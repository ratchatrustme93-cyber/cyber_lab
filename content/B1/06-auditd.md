---
id: B1-06
title: Auditd — ตรวจจับการแก้ไขไฟล์สำคัญ
minutes: 35
sources:
  - "Mastering Linux Security and Hardening, 3rd Edition (Packt, 2023) บทที่ 12 (Scanning, Auditing, and Hardening: auditd, auditctl -w, ausearch, aureport, กฎ audit) · เขียนใหม่ด้วยถ้อยคำของผู้เขียนหลักสูตร ส่วนตัวอย่างกฎเป็นของผู้เขียนหลักสูตร (ตรวจกับ man auditctl, audit.rules)"
glossary:
  - { en: "auditd", say: "ออดิตดี", th: "ดีมอนของ Linux Audit ที่บันทึกเหตุการณ์ในระดับเคอร์เนล", ex: "auditd logs file access." }
  - { en: "audit rule", say: "ออดิต รูล", th: "กฎกำหนดว่าจะบันทึกเหตุการณ์ใด", ex: "Add an audit rule for /etc/passwd." }
  - { en: "watch", say: "วอตช์", th: "กฎเฝ้าไฟล์หรือไดเรกทอรี", ex: "Watch the file for writes." }
  - { en: "syscall", say: "ซิสคอล", th: "การเรียกใช้เคอร์เนลของโปรแกรม (เช่น openat, execve)", ex: "Audit the execve syscall." }
  - { en: "key (audit key)", say: "คีย์", th: "ป้ายชื่อติดกฎ ใช้ค้นย้อนหลัง", ex: "Search by the audit key." }
  - { en: "auid", say: "เอยูไอดี", th: "Audit UID ผู้ใช้ตอน login (คงเดิมแม้ใช้ sudo)", ex: "auid tells who really did it." }
  - { en: "immutable rules", say: "อิมมิวเทเบิล รูลส์", th: "ล็อกกฎ audit ไม่ให้แก้จนกว่ารีบูต", ex: "Make the audit rules immutable." }
---

> auditd ต้องใช้สิทธิ์ root และเขียน log จำนวนมากได้ ทดลองใน **VM** กฎที่กว้างเกินไปทำให้ดิสก์เต็มและเครื่องช้า ผมไม่ได้รัน auditd บนเครื่องคุณ (ยังไม่ได้ติดตั้ง) ตัวอย่างอิงจากหนังสือและคู่มือ

## auditd คืออะไร และต่างจาก log ปกติอย่างไร

`/var/log/auth.log` และ syslog บันทึกสิ่งที่ **โปรแกรมเลือกจะรายงาน** ส่วน **Linux Audit** อยู่ในเคอร์เนล บันทึก **ว่าใครเรียก syscall อะไรกับไฟล์ไหน** ได้โดยโปรแกรมนั้นเลี่ยงไม่ได้ เช่น "ผู้ใช้ auid=1006 เปิดไฟล์ /etc/passwd เพื่อเขียนด้วยโปรแกรม /usr/bin/vim สำเร็จ" นี่คือหลักฐานที่ไม่มีใน log ทั่วไป และเป็นแหล่งข้อมูลสำคัญสำหรับ B5 (forensics) และ B6 (SIEM)

**auid** (audit uid) คือผู้ใช้ตอน login จริง **ติดตัวไปแม้ใช้ `sudo`** — ใครขึ้นเป็น root ผ่าน sudo ก็ยังเห็น auid เดิม ต่างจาก uid ที่เปลี่ยนเป็น 0 นี่คือจุดที่ทำให้ระบุตัวบุคคลได้

## ติดตั้งและเริ่มใช้ (Ubuntu/Debian)
```bash
sudo apt install auditd audispd-plugins
sudo systemctl enable --now auditd
sudo auditctl -s                 # สถานะ (enabled=1)
sudo auditctl -l                 # กฎที่ใช้อยู่
sudo tail /var/log/audit/audit.log
```
ไฟล์ log: `/var/log/audit/audit.log` (อ่านได้เฉพาะ root) · ตั้งค่า daemon: `/etc/audit/auditd.conf` (ขนาดไฟล์, จำนวน rotate, `space_left_action`, `disk_full_action` — **กำหนดให้ชัดว่าถ้าดิสก์เต็มทำอย่างไร**: ระบบที่เน้นความปลอดภัยสูงสุดอาจสั่งหยุดเครื่องเมื่อ audit เขียนไม่ได้ ซึ่งแลกกับ availability)

## ชนิดกฎ

### 1) File watch: `-w พาธ -p สิทธิ์ -k คีย์`
```bash
sudo auditctl -w /etc/passwd  -p wa -k identity       # w=write a=attribute change
sudo auditctl -w /etc/shadow  -p wa -k identity
sudo auditctl -w /etc/sudoers -p wa -k sudoers
sudo auditctl -w /etc/sudoers.d/ -p wa -k sudoers
sudo auditctl -w /etc/ssh/sshd_config -p wa -k sshd_config
sudo auditctl -w /var/spool/cron/ -p wa -k cron
sudo auditctl -w /etc/cron.d/ -p wa -k cron
sudo auditctl -w /secretcats/ -p rwxa -k secretcats_watch      # ตัวอย่างโฟลเดอร์ลับ
```
สิทธิ์ `-p`: `r` อ่าน, `w` เขียน, `x` รัน, `a` เปลี่ยน attribute · **`-k`** คือ key ตั้งชื่อให้ค้นง่าย (ตั้งตามหัวข้อ ไม่ใช่ตามไฟล์)
ถ้าสั่งด้วย `auditctl` ตรงๆ กฎ **หายเมื่อรีบูต** — เก็บถาวรใน `/etc/audit/rules.d/*.rules` (ไฟล์ตามลำดับตัวเลข เช่น `30-identity.rules`) แล้วโหลดด้วย `sudo augenrules --load`

### 2) Syscall rule: `-a action,list -S syscall -F เงื่อนไข -k คีย์`
```bash
# บันทึกทุกการรันโปรแกรม (execve) ที่ผู้ใช้ปกติทำ — ได้ร่องรอยว่ารันอะไร (มีปริมาณมาก ใช้เฉพาะที่ต้องการ)
sudo auditctl -a always,exit -F arch=b64 -S execve -F auid>=1000 -F auid!=unset -k exec
# บันทึกการเปิดไฟล์ทั้งหมดของผู้ใช้เดียว (ตัวอย่างในหนังสือใช้ auid เจาะจง; ปริมาณมหาศาล ใช้ตามช่วงสืบสวนสั้นๆ)
sudo auditctl -a always,exit -F arch=b64 -S openat -F auid=1006 -k user_files
# การเปลี่ยนเวลาเครื่อง (ผู้โจมตีแก้เวลาเพื่อพรางไทม์ไลน์)
sudo auditctl -a always,exit -F arch=b64 -S adjtimex,settimeofday,clock_settime -k time_change
# เมาท์/อันเมาท์
sudo auditctl -a always,exit -F arch=b64 -S mount,umount2 -F auid>=1000 -k mount
```
อ่านโครง: `-a always,exit` = บันทึกทุกครั้งตอน syscall จบ · `-F arch=b64` = สถาปัตยกรรม (คู่ b32 ถ้ามีโปรแกรม 32 บิต) · `-S` = syscall · `-F` = ตัวกรอง

### 3) ล็อกกฎให้แก้ไม่ได้
บรรทัดสุดท้ายของไฟล์กฎ: `-e 2` ทำให้กฎ **immutable** แก้ไม่ได้จนกว่ารีบูต → ผู้โจมตีที่ได้ root หยุด/ลบกฎ audit ไม่ได้ (แต่ต้องรีบูตเมื่อต้องการแก้กฎ จึงใช้หลังทดสอบเสร็จ)

## ค้นและสรุป log: `ausearch` และ `aureport`
```bash
sudo ausearch -k identity -i              # ค้นตาม key แปลค่า uid/ชื่อให้อ่านได้ (-i)
sudo ausearch -k identity --start today -i
sudo ausearch -f /etc/passwd -i           # ค้นตามไฟล์
sudo ausearch -m USER_LOGIN -sv no -i     # login ที่ล้มเหลว
sudo ausearch -ua 1006 -i                 # ตามผู้ใช้
sudo aureport --summary                   # สรุปภาพรวม
sudo aureport -au --failed --summary      # สรุป authentication ที่ล้มเหลว
sudo aureport -x --summary                # โปรแกรมที่รันบ่อย
sudo aureport -f -i --summary             # ไฟล์ที่ถูกเข้าถึงมากสุด
sudo aureport --start yesterday --end today -n   # รายงานตามช่วงเวลา
```
**อ่าน record เดียว (ตัวอย่างโครงสร้าง):** `type=SYSCALL msg=audit(1733425123.456:789): arch=c000003e syscall=257 success=yes exit=3 ... auid=1006 uid=0 ... comm="vim" exe="/usr/bin/vim" key="identity"` + `type=PATH ... name="/etc/passwd"` + `type=PROCTITLE ...` — หนึ่งเหตุการณ์มีหลายบรรทัดผูกด้วยหมายเลข `:789` เดียวกัน · `auid=1006 uid=0` = "คน 1006 ที่เป็น root ผ่าน sudo"

## ชุดกฎเริ่มต้นที่ใช้จริง

ไม่ต้องคิดเอง: ใช้ชุดสำเร็จรูปของชุมชน (เช่นของ Neo23x0/auditd, ของ CIS, `audit-rules` ใน Ubuntu `/usr/share/doc/auditd/examples/rules/`) แล้ว **ทดสอบและปรับให้ปริมาณพอเหมาะ** ลำดับที่ควรเริ่ม (ผลตอบแทนสูงสุด ปริมาณน้อย):
1. ไฟล์ identity/สิทธิ์: passwd, shadow, group, sudoers(.d)
2. การตั้งค่าบริการเข้าถึง: sshd_config, `~/.ssh/authorized_keys` (ใช้ watch ที่ /root/.ssh และ /home), PAM (`/etc/pam.d/`)
3. persistence: cron, systemd units (`/etc/systemd/system/`), rc, `/etc/ld.so.preload`
4. การโหลดโมดูลเคอร์เนล (`-S init_module,finit_module,delete_module`)
5. การรัน (execve) ของผู้ใช้ — เมื่อมีที่เก็บและทีมวิเคราะห์พอ
ระวังกฎที่ไม่มีเงื่อนไข เช่น `-S openat` ทั้งระบบ = log ท่วม

## ส่ง audit log ไปตรวจต่อ
- ส่งไปส่วนกลางทันที (B2-05): audit log ในเครื่องที่ถูกยึดอาจถูกลบหรือแก้ได้ (ถึงจะ immutable ก็ตัวไฟล์ลบได้) · ใช้ `audisp-remote`/rsyslog/Filebeat (module auditd)
- ผูกกับ SIEM กฎ: "การแก้ไฟล์ที่มี key `identity` นอกช่วงบำรุงรักษา", "execve จาก /tmp, /dev/shm", "การแก้ authorized_keys" (โมดูล B6)
- ตรวจสุขภาพ audit เอง: ถ้า log หยุดมาหลายชั่วโมงบนเครื่องที่ควรมีกิจกรรม → น่าสงสัย (ผู้โจมตีปิด auditd?) แจ้งเตือนเรื่อง **ความเงียบ** ด้วย

## ข้อจำกัดและต้นทุน
- ปริมาณ log สูง ต้องวางแผนดิสก์ การหมุนไฟล์ และค่า `backlog_limit` · ประสิทธิภาพลดลงเมื่อกฎกว้าง
- auditd เห็นเฉพาะ **ฝั่งเคอร์เนลของเครื่องนั้น** ไม่เห็นเนื้อหาข้อมูลเต็ม (เห็นชื่อไฟล์/คำสั่ง ไม่เห็นข้อความในไฟล์) · ผู้โจมตีสิทธิ์ root ปิดได้ถ้ากฎไม่ immutable และ log ไม่ถูกส่งออก
- ทางเลือกสมัยใหม่/เสริม: **Sysmon for Linux**, **eBPF-based** (Falco, Tetragon) เห็นลึกและรวดเร็วกว่าในบางกรณี ไม่ได้แทนที่ audit ทั้งหมด

## มุมมอง Security
- **Blue:** auditd คือกล้องวงจรปิดของเครื่อง: เลือกจุดที่ผู้โจมตีต้องแตะ (identity, persistence, authorized_keys) แล้วเฝ้าอย่างตรงจุด
- **Red (lab ตัวเอง):** การแก้ไฟล์สำคัญ การเพิ่มบัญชี การวาง cron ทั้งหมดทิ้งร่องรอยใน audit — เข้าใจว่า "ทำแล้วเห็นจากฝั่งป้องกันอย่างไร" เป็นพื้นฐาน Purple Team (D2)

## ลองทำ (ใน VM)
1. ติดตั้ง auditd เพิ่ม `-w /etc/passwd -p wa -k identity` แล้ว `sudo useradd labtest` จากนั้น `sudo ausearch -k identity -i` ดู record ที่ได้ แล้วลบบัญชี
2. ใช้ `sudo -i` ขึ้น root แล้วแก้ไฟล์ที่เฝ้า สังเกต `auid` เทียบ `uid`
3. สร้างไฟล์กฎถาวร `/etc/audit/rules.d/30-identity.rules` ใส่ watch ของ passwd/shadow/sudoers แล้ว `sudo augenrules --load` และตรวจด้วย `sudo auditctl -l` หลังรีบูต
4. เทียบกับ Workbench ชุด auth.log: ถ้ามี auditd อยู่ในเหตุการณ์ `useradd backup2` และ `crontab -e` ในชุดนั้น จะเห็นเพิ่มอะไรจากที่ auth.log บอก (ใบ้: โปรแกรมที่รัน, ผู้ใช้ตัวจริง, ไฟล์ที่ถูกแก้)

## ทดสอบตัวเอง
1. auid ต่างจาก uid อย่างไร — **เฉลย** auid คือผู้ใช้ตอน login จริงคงเดิมแม้ใช้ sudo ส่วน uid เปลี่ยนตามสิทธิ์ที่ใช้
2. กฎ `-w /etc/passwd -p wa -k identity` แปลว่า — **เฉลย** เฝ้าไฟล์ passwd การเขียนและการเปลี่ยน attribute ติดป้าย identity
3. ทำไมกฎที่สั่งด้วย auditctl หายหลังรีบูต แก้อย่างไร — **เฉลย** อยู่ในหน่วยความจำ เก็บถาวรใน `/etc/audit/rules.d/*.rules` แล้ว `augenrules --load`
4. `-e 2` ทำอะไร — **เฉลย** ล็อกกฎ audit ไม่ให้แก้จนกว่ารีบูต
5. ทำไมต้องส่ง audit log ออกจากเครื่อง — **เฉลย** ผู้โจมตีที่ยึดเครื่องลบ/แก้ log ในเครื่องได้ ที่ส่งออกไปแล้วแก้ไม่ได้
