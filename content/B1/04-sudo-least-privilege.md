---
id: B1-04
title: sudo และ least privilege
minutes: 30
sources:
  - "Mastering Linux Security and Hardening, 3rd Edition (Packt, 2023) บทที่ 3 (Securing Normal User Accounts: การตั้งค่า sudo, sudoers, ข้อควรระวัง) · เขียนใหม่ด้วยถ้อยคำของผู้เขียนหลักสูตร ตรวจเพิ่มเติมกับ man sudoers"
glossary:
  - { en: "least privilege", say: "ลีสต์ พริวิเลจ", th: "ให้สิทธิ์น้อยที่สุดเท่าที่งานต้องใช้", ex: "Grant least privilege." }
  - { en: "sudoers", say: "ซูโดเออร์ส", th: "ไฟล์กำหนดว่าใครรันคำสั่งอะไรด้วยสิทธิ์ใครได้", ex: "Edit sudoers with visudo." }
  - { en: "visudo", say: "วีซูโด", th: "เครื่องมือแก้ sudoers แบบตรวจไวยากรณ์ก่อนบันทึก", ex: "Always use visudo." }
  - { en: "privilege escalation", say: "พริวิเลจ เอสคาเลชัน", th: "การยกระดับสิทธิ์ไปเป็นสูงกว่าที่ควรได้", ex: "Block privilege escalation paths." }
  - { en: "shell escape", say: "เชลล์ เอสเคป", th: "การใช้โปรแกรมที่ได้สิทธิ์สูงเปิดเชลล์หลุดออกมา", ex: "Editors allow a shell escape." }
  - { en: "NOPASSWD", say: "โนพาสเวิร์ด", th: "ตัวเลือก sudoers ที่ไม่ถามรหัสก่อนรันคำสั่ง", ex: "Avoid NOPASSWD for broad commands." }
  - { en: "separation of duties", say: "เซพาเรชัน ออฟ ดิวตีส์", th: "แยกหน้าที่ ไม่ให้คนเดียวคุมครบวงจรโดยไม่มีใครตรวจ", ex: "Enforce separation of duties." }
---

> แก้ sudoers ผิดอาจทำให้ใช้ sudo ไม่ได้ทั้งเครื่อง ใช้ **`visudo`** เสมอ (ตรวจไวยากรณ์ก่อนบันทึก) และเปิดเซสชัน root สำรองใน VM ไว้ ผมไม่ได้รันคำสั่ง root ในบทนี้

## sudo ดีกว่า login เป็น root เพราะอะไร

บัญชี root ใช้ร่วมกัน = ไม่รู้ว่า **ใครทำอะไร** และรหัสเดียวรั่วคือเสียทั้งเครื่อง `sudo` ให้ผู้ใช้ธรรมดาขอสิทธิ์สูงเป็น **รายคำสั่ง** โดยใช้ **รหัสผ่านของตัวเอง** และ **บันทึกทุกครั้ง** ใน `/var/log/auth.log` (A5-06 เทียบกับ event 4672 ของ Windows) ตัวอย่าง log (ที่คุณเห็นในแล็บ):
`sudo:   deploy : TTY=pts/1 ; PWD=/home/deploy ; USER=root ; COMMAND=/usr/sbin/useradd -m -G sudo backup2`

## ใครใช้ sudo ได้: กลุ่มและไฟล์ sudoers

บน Ubuntu สมาชิกกลุ่ม **`sudo`** ได้สิทธิ์เต็ม (บน RHEL คือ `wheel`) เพิ่มคนเข้ากลุ่ม = ให้เป็นแอดมินเต็มตัว:
```bash
sudo usermod -aG sudo anan           # ให้สิทธิ์เต็ม (ตรวจทุกครั้งว่าจำเป็นจริง)
getent group sudo                    # ใครอยู่ในกลุ่มนี้ (ตรวจเป็นระยะ)
sudo -l                              # คำสั่งที่ผู้ใช้ปัจจุบันรันด้วย sudo ได้ (ตรวจสิทธิ์ตัวเอง)
sudo -l -U anan                      # ตรวจของคนอื่น (ต้องเป็นแอดมิน)
```
**ไฟล์กำหนดสิทธิ์:** `/etc/sudoers` และไฟล์ย่อยใน `/etc/sudoers.d/` — **ห้ามแก้ด้วย editor ธรรมดา** ใช้ `sudo visudo` หรือ `sudo visudo -f /etc/sudoers.d/webadmin` (ตรวจไวยากรณ์ก่อนบันทึก ไฟล์ใน .d สิทธิ์ 440) · ไฟล์ที่ชื่อมี `.` หรือลงท้าย `~` ถูกข้าม

### รูปแบบกฎ
```
ผู้ใช้/%กลุ่ม   โฮสต์ = (รันเป็นใคร)  [ตัวเลือก:]  คำสั่ง
anan            ALL   = (ALL:ALL)     ALL                         # เต็ม (แบบกลุ่ม sudo)
%webadmins      ALL   = (root)        /usr/bin/systemctl restart nginx, /usr/bin/systemctl reload nginx
backup          ALL   = (root)        NOPASSWD: /usr/bin/rsync --server --sender -logDtpre.iLsfxC . /data/
```
**หลัก least privilege:** แทนที่จะให้ `ALL` ให้ระบุเฉพาะคำสั่ง **พร้อมอาร์กิวเมนต์ที่ตายตัว** เมื่อทำได้ เช่นให้รีสตาร์ท nginx ได้ แต่ไม่ให้แก้ไฟล์ตั้งค่าหรือเปิดเชลล์

## ช่องโหว่ที่เจอบ่อยในการตั้ง sudo

| ปัญหา | ทำไมอันตราย | แก้อย่างไร |
|---|---|---|
| `NOPASSWD: ALL` | ใครได้บัญชีนั้น = root ทันที ไม่ต้องรู้รหัส | จำกัดเป็นคำสั่งเฉพาะสำหรับงานอัตโนมัติ และไม่ให้บัญชีที่คนล็อกอินใช้ |
| ให้ sudo กับ **editor/pager/interpreter** (`vim`, `less`, `nano`, `python`, `find`, `awk`) | มี shell escape: เข้าโปรแกรมแล้วพิมพ์ `!sh` ได้เชลล์ root (เทคนิคนี้ชื่อ **GTFOBins**) | ใช้ `sudoedit` สำหรับแก้ไฟล์เฉพาะ, ไม่ให้โปรแกรมเหล่านี้, หรือใส่ `NOEXEC:` |
| สั่ง `ALL` ผ่าน wildcard เช่น `/usr/bin/cp * /backup/` | ผู้ใช้ใส่อาร์กิวเมนต์พิเศษหรือพาธ `..` เลี่ยงข้อจำกัด | ระบุอาร์กิวเมนต์ตายตัว หรือห่อด้วยสคริปต์ที่ root เป็นเจ้าของ ตรวจอินพุตเอง |
| สคริปต์ที่ sudo เรียก **เขียนได้โดยผู้ใช้ทั่วไป** | แก้สคริปต์แล้วได้ root | สคริปต์/ไดเรกทอรีเป็นของ root สิทธิ์ 755 ไม่ให้ใครเขียน |
| `env_keep` / ไม่ล้าง environment | ตัวแปรเช่น `LD_PRELOAD`, `PATH` ถูกฝังแล้วโหลดโค้ดของผู้โจมตี | ใช้ค่าเริ่มต้น `env_reset` และ `secure_path` |
| สมาชิกกลุ่ม sudo ที่ไม่มีใครรู้ | บัญชีหลังบ้านที่เพิ่มเข้ากลุ่ม (เหมือน `backup2` ใน A3-L01) | ตรวจกลุ่มเป็นระยะ แจ้งเตือนเมื่อสมาชิกเปลี่ยน |
| เขียน sudoers แล้วพิมพ์ผิด ล็อกตัวเอง | ใช้ sudo ไม่ได้ | `visudo` + เซสชัน root สำรอง |

### ตัวอย่างการตั้งค่าที่ปลอดภัยขึ้น
```
# /etc/sudoers.d/00-defaults
Defaults    use_pty                      # รันใน pty ป้องกันบางการโจมตี
Defaults    logfile="/var/log/sudo.log"  # log แยกอ่านง่าย
Defaults    log_input, log_output        # บันทึกเนื้อหาเซสชัน (ใช้กับงานที่ต้องตรวจสอบ ควรจำกัดผู้ใช้+พื้นที่เก็บ)
Defaults    timestamp_timeout=5          # ไม่ถามรหัสซ้ำภายใน 5 นาที (ลดเป็น 0 ถ้าต้องการทุกครั้ง)
Defaults    passwd_tries=3
Defaults    requiretty                   # (บางระบบ) ต้องมี tty
```
บางตัวเลือก (`requiretty`, `log_input`) ทำให้ automation/ใช้งานไม่สะดวก ทดสอบก่อน

## ใช้ sudo อย่างระมัดระวัง
- รันเฉพาะคำสั่งที่ต้องใช้ ไม่ใช้ `sudo -i`/`sudo su` เปิดเชลล์ root ยาวๆ (ร่องรอยหายไปหลังเข้าเชลล์)
- ใช้ `sudoedit /etc/ssh/sshd_config` แทน `sudo vim` (แก้ไฟล์ด้วยสิทธิ์ผู้ใช้แล้วค่อยคัดลอก ปิด shell escape)
- ไม่วางรหัสผ่านในคำสั่ง (ติด history)
- งานอัตโนมัติ: ใช้บัญชีบริการเฉพาะ + กฎ sudo แคบ + `NOPASSWD` เฉพาะคำสั่งนั้น

## การแยกหน้าที่และสิทธิ์รูปแบบอื่น
- **Separation of duties:** คนที่ deploy ไม่ควรเป็นคนเดียวที่ลบ log; ใช้ log ส่งไปส่วนกลางที่คนทำงานแก้ไม่ได้ (B2)
- **Capabilities** (A1-02 เรื่อง SUID): ให้ความสามารถเฉพาะ (เช่น เปิดพอร์ต <1024) แทน root เต็ม · **systemd hardening** ของบริการ: `NoNewPrivileges=yes`, `ProtectSystem=strict`, `PrivateTmp=yes`, `CapabilityBoundingSet=` — ลดผลกระทบถ้าบริการถูกยึด (`systemd-analyze security <unit>` ให้คะแนน)
- ตรวจ **SUID/SGID**: `find / -perm -4000 -type f 2>/dev/null` เทียบกับรายการปกติ (A1-L02)

## ตรวจจับ (Blue)
- `grep sudo /var/log/auth.log` : ใครรันอะไร เมื่อไร · เฝ้า: `COMMAND=` ที่เป็น `useradd`, `usermod`, `visudo`, `crontab`, `chmod u+s`, `passwd`, `systemctl enable`
- แจ้งเตือน: sudo ล้มเหลว (`incorrect password attempts`), `user NOT in sudoers` (มีคนลองยกระดับสิทธิ์), ไฟล์ใน `/etc/sudoers.d/` เปลี่ยน (auditd, B1-06)
- ผู้ที่ยึดบัญชีได้มักรัน `sudo -l` เป็นอย่างแรก เพื่อดูว่าทำอะไรได้ — ร่องรอยนี้จับได้

## มุมมอง Security
- **Blue:** inventory ผู้มีสิทธิ์ sudo + กฎแคบ + log + แจ้งเตือนการเปลี่ยนแปลง = ลดความเสียหายเมื่อบัญชีหนึ่งถูกยึด
- **Red (lab ตัวเอง):** การตั้ง sudo ผิดคือเส้นทางยกระดับสิทธิ์ยอดนิยม (T1548.003) รู้ GTFOBins ไว้ตรวจตัวเองว่า "คำสั่งที่ฉันให้ sudo มี shell escape ไหม"

## ลองทำ (ใน VM)
1. `sudo -l` ดูสิทธิ์ของตัวเอง, `getent group sudo` ดูสมาชิก
2. สร้างกฎใน `/etc/sudoers.d/webadmin` ให้กลุ่ม `webadmins` รีสตาร์ท nginx ได้อย่างเดียว ทดสอบว่า `sudo systemctl stop nginx` ถูกปฏิเสธ (ผ่าน `visudo -f`)
3. ค้นหน้า GTFOBins ของ `less`/`find` เข้าใจว่า shell escape ทำอย่างไร (อ่านเพื่อเข้าใจฝั่งป้องกัน)
4. ตรวจ log ว่าทุกคำสั่ง sudo ถูกบันทึก ลอง `sudo` ด้วยผู้ที่ไม่อยู่ใน sudoers แล้วดูข้อความ

## ทดสอบตัวเอง
1. ข้อดีของ sudo เทียบ login root — **เฉลย** เห็นว่าใครทำ รายคำสั่ง ไม่ต้องแชร์รหัส root
2. ทำไมห้ามให้ sudo กับ vim/less/find เฉยๆ — **เฉลย** มี shell escape เปิดเชลล์ root ได้
3. เหตุที่ต้องใช้ visudo — **เฉลย** ตรวจไวยากรณ์ก่อนบันทึก กันล็อกตัวเองออก
4. `NOPASSWD: ALL` อันตรายอย่างไร — **เฉลย** ยึดบัญชีได้ = root ทันทีโดยไม่ต้องรู้รหัส
5. ผู้โจมตีมักรันอะไรหลังได้บัญชีที่มี sudo — **เฉลย** `sudo -l` เพื่อดูสิทธิ์ จับได้จาก log
