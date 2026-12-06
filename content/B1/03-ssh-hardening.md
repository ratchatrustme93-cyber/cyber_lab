---
id: B1-03
title: SSH แข็งแรง — key, ปิด root, fail2ban
minutes: 35
sources:
  - "Mastering Linux Security and Hardening, 3rd Edition (Packt, 2023) บทที่ 7 (SSH Hardening) · เขียนใหม่ด้วยถ้อยคำของผู้เขียนหลักสูตร ส่วน fail2ban ไม่มีในหนังสือ เขียนจากความรู้ทั่วไป (ตรวจกับ man sshd_config และเอกสาร fail2ban) · ต่อยอด A3-07 และ A7-05"
glossary:
  - { en: "sshd_config", say: "เอสเอสเอชดี คอนฟิก", th: "ไฟล์ตั้งค่าเซิร์ฟเวอร์ SSH", ex: "Edit sshd_config carefully." }
  - { en: "key-based authentication", say: "คีย์-เบส ออเธนติเคชัน", th: "login ด้วยคู่กุญแจแทนรหัสผ่าน", ex: "Enable key-based authentication." }
  - { en: "fail2ban", say: "เฟลทูแบน", th: "โปรแกรมอ่าน log แล้วบล็อก IP ที่ล้มเหลวซ้ำ", ex: "fail2ban bans repeated offenders." }
  - { en: "jump host / bastion", say: "จัมป์ โฮสต์ / บาสเตียน", th: "เครื่องด่านหน้าที่เป็นทางผ่านเข้าเครือข่ายใน", ex: "Connect through the bastion host." }
  - { en: "port forwarding", say: "พอร์ต ฟอร์เวิร์ดดิง", th: "การส่งต่อพอร์ตผ่านอุโมงค์ SSH", ex: "Disable port forwarding if unused." }
  - { en: "ban time", say: "แบน ไทม์", th: "ระยะเวลาที่บล็อก IP", ex: "Set a longer ban time for repeat offenders." }
  - { en: "lockout (self)", say: "ล็อกเอาต์", th: "ล็อกตัวเองออกจากเครื่องเพราะตั้งค่าผิด", ex: "Keep a second session open to avoid a lockout." }
---

> **กฎทองของบทนี้:** ก่อนแก้ SSH เปิดเซสชันสำรองไว้ หรือเข้าทางคอนโซลของ VM ได้ อย่าปิดจนกว่าจะทดสอบ login ใหม่ผ่านจริง คำสั่ง `sshd -t` ตรวจไวยากรณ์ได้ แต่ไม่รับประกันว่าคุณยังเข้าได้ ผมไม่ได้รันการแก้ที่ต้อง root บนเครื่องคุณ

## ทำไม SSH คือเป้าหมายอันดับต้น

SSH เปิดสู่อินเทอร์เน็ตได้บ่อยที่สุด และให้เชลล์เต็มรูปแบบเมื่อเข้าได้ ในแล็บ A3-L01 และบท A5-L01 คุณเห็นรูปแบบการโจมตีแล้ว: เดารหัสนับร้อยครั้ง → เข้าสำเร็จ → สร้างบัญชี/ฝัง cron เป้าหมายการ hardening SSH: **ทำให้การเดารหัสไม่มีความหมาย** (ปิดรหัสผ่านใช้แต่กุญแจ), **ลดคนที่เข้าได้**, **ลดสิ่งที่ทำได้หลังเข้า**, และ **เห็นความพยายามเข้า**

## ขั้นที่ 1: เปลี่ยนไปใช้กุญแจ (ทำก่อนปิดรหัสผ่าน!)

1. สร้างกุญแจที่เครื่องของคุณ (A7-05): `ssh-keygen -t ed25519 -C "anan@laptop"` พร้อม passphrase
2. วาง public key บนเซิร์ฟเวอร์: `ssh-copy-id -i ~/.ssh/id_ed25519.pub anan@server`
3. ตรวจสิทธิ์บนเซิร์ฟเวอร์: `~/.ssh` = 700, `authorized_keys` = 600, เจ้าของเป็นผู้ใช้นั้น (sshd ปฏิเสธถ้าสิทธิ์หลวม เมื่อ `StrictModes yes`)
4. **เปิดอีกเทอร์มินัล** ทดสอบ `ssh anan@server` ด้วยกุญแจ ต้องผ่านโดยไม่ถามรหัสผ่านของเครื่อง (ถามแค่ passphrase ของกุญแจ)
5. เมื่อมั่นใจแล้วค่อยปิดรหัสผ่าน (ขั้นที่ 2)

## ขั้นที่ 2: ตั้งค่า sshd (ตัวอย่างฐานที่ปลอดภัย)

บน Ubuntu/Debian แนะนำวางไว้ในไฟล์แยก `/etc/ssh/sshd_config.d/10-hardening.conf` (ไม่แตะไฟล์หลัก; ไฟล์ที่เรียงก่อนมีผลก่อนสำหรับค่าเดียวกัน — ตรวจด้วย `sshd -T`)
```
PermitRootLogin no
PasswordAuthentication no
KbdInteractiveAuthentication no
PubkeyAuthentication yes
PermitEmptyPasswords no
AllowUsers anan malee            # หรือ AllowGroups sshusers
MaxAuthTries 3
LoginGraceTime 30
MaxSessions 3
ClientAliveInterval 300
ClientAliveCountMax 2
X11Forwarding no
AllowAgentForwarding no
AllowTcpForwarding no            # เปิดเฉพาะถ้าจำเป็น (ใช้ทำอุโมงค์ผ่านเครื่อง)
Banner /etc/issue.net
LogLevel VERBOSE
```
ตรวจและใช้งาน:
```bash
sudo sshd -t                          # ตรวจไวยากรณ์ (ไม่ต้องมี output = ผ่าน)
sudo sshd -T | grep -iE 'permitroot|passwordauth|allowusers'   # ดูค่าที่มีผลจริง
sudo systemctl reload ssh             # (ชื่อบริการ: ssh บน Ubuntu / sshd บน RHEL)
```
**อธิบายเหตุผลทีละค่า:**
| ค่า | เหตุผล |
|---|---|
| `PermitRootLogin no` | ผู้โจมตีรู้ชื่อบัญชี root แน่นอน ให้ใช้บัญชีธรรมดา + sudo เพื่อให้มีร่องรอยว่า "ใคร" |
| `PasswordAuthentication no` | ตัด brute force รหัสผ่านทั้งหมด (ใช้ได้หลังตั้งกุญแจเสร็จ) |
| `AllowUsers/AllowGroups` | allowlist ผู้ที่ login ได้ บัญชีบริการถูกตัดออกแม้มีรหัส |
| `MaxAuthTries`, `LoginGraceTime` | จำกัดจำนวนครั้งและเวลาต่อการเชื่อมต่อ |
| `ClientAlive*` | ตัดเซสชันที่ทิ้งไว้ (ลดเซสชันที่ถูกขโมยใช้) |
| `AllowTcpForwarding no` | กันใช้เซิร์ฟเวอร์เป็นทางผ่านไปเครือข่ายใน (pivoting) |
| `LogLevel VERBOSE` | บันทึก fingerprint ของกุญแจที่ใช้ login — บอกได้ว่า **กุญแจไหน** เข้า (มีค่ามากในการสืบสวน) |
- **เปลี่ยนพอร์ตจาก 22?** ลดสัญญาณรบกวนใน log จากบอตง่ายๆ แต่ **ไม่ใช่ความปลอดภัย** (nmap เจอ) อย่าพึ่งมันแทนของจริง
- **MFA:** เพิ่ม TOTP ผ่าน PAM (`libpam-google-authenticator`) สำหรับเซิร์ฟเวอร์สำคัญ หรือใช้กุญแจฮาร์ดแวร์ FIDO2 (`ed25519-sk`)
- **Algorithms:** ใช้ค่าเริ่มต้นของ OpenSSH รุ่นใหม่ที่ปลอดภัยแล้ว อย่าตั้ง Ciphers/MACs แบบเก่าเองโดยไม่จำเป็น และอัปเดต OpenSSH สม่ำเสมอ · ตรวจกุญแจ host ของเซิร์ฟเวอร์: `ssh-keygen -lf /etc/ssh/ssh_host_ed25519_key.pub`
- **SFTP เท่านั้น:** บัญชีที่ใช้แค่ถ่ายไฟล์ ใช้ `Match User xxx` + `ForceCommand internal-sftp` + `ChrootDirectory` ไม่ให้เชลล์

## ขั้นที่ 3: fail2ban บล็อก IP ที่เดาซ้ำ

(หนังสือเล่มที่อ้างอิงไม่ได้พูดถึง fail2ban บทนี้เขียนจากความรู้ทั่วไป ตรวจกับเอกสารของโครงการ)

fail2ban อ่าน log (เช่น `/var/log/auth.log` หรือ journald) หาแพทเทิร์นความล้มเหลว แล้วเพิ่มกฎไฟร์วอลล์บล็อก IP ชั่วคราว เมื่อปิดรหัสผ่านแล้ว การเดารหัสไม่มีผลต่อการเข้าเครื่อง แต่ fail2ban ยังช่วย **ลด log รก ลดภาระ และบล็อกบอต**
```bash
sudo apt install fail2ban
sudo nano /etc/fail2ban/jail.local         # อย่าแก้ jail.conf ตรงๆ
```
```ini
[DEFAULT]
bantime  = 1h
findtime = 10m
maxretry = 5
ignoreip = 127.0.0.1/8 192.168.56.0/24     # ไม่บล็อกวงที่เชื่อถือ (กันบล็อกตัวเอง)

[sshd]
enabled = true
```
```bash
sudo systemctl enable --now fail2ban
sudo fail2ban-client status sshd           # รายชื่อ IP ที่ถูกบล็อก
sudo fail2ban-client set sshd unbanip 203.0.113.9   # ปลดบล็อก
```
**ข้อจำกัด (ต้องรู้):**
- ผู้โจมตีกระจายหลาย IP (botnet) หลบได้ — fail2ban ไม่ใช่เกราะสมบูรณ์
- บล็อกตาม IP เสี่ยงบล็อกผู้ใช้จริงที่อยู่หลัง NAT เดียวกัน
- ต้องตั้ง `ignoreip` ให้ตัวเอง · ตรวจว่าเลือก backend ถูก (`backend = systemd` ถ้าไม่มี auth.log)
- เป็น **ชั้นเสริม** ไม่ใช่ตัวแทนของ "ปิดรหัสผ่าน"

## ขั้นที่ 4: ลดการเปิดสู่เครือข่าย

- จำกัดที่ไฟร์วอลล์ (B1-05): `ufw allow from 192.168.56.0/24 to any port 22 proto tcp` หรือผ่าน VPN เท่านั้น
- ใช้ **bastion/jump host**: เซิร์ฟเวอร์ภายในไม่เปิด SSH สู่เน็ต เข้าผ่านเครื่องด่านหน้าเครื่องเดียว (`ssh -J bastion server`) ปกป้องและเฝ้าระวังที่เดียว
- ปิด SSH บนเครื่องที่ไม่ต้องการ: ถ้าใช้ console/ระบบจัดการอื่นแทนได้

## จัดการกุญแจในองค์กร
- **ตรวจ `authorized_keys`** ของทุกบัญชีเป็นระยะ: กุญแจที่ไม่รู้จักคือสัญญาณ persistence (A7-05, T1098.004) · ใช้ `AuthorizedKeysFile` ที่เจ้าของเป็น root หรือ `AuthorizedKeysCommand` ดึงจากส่วนกลาง
- กุญแจพนักงานที่ออกจากงาน = ลบทันที · ใช้ **SSH certificates** (CA ออกใบอายุสั้น) แทนกุญแจถาวรเมื่อองค์กรโต
- บันทึก: ใคร ใช้กุญแจไหน เมื่อไร (`LogLevel VERBOSE`) ส่งไปส่วนกลาง (B2)

## ตรวจจับ (Blue) — อ่านร่องรอย SSH
```bash
sudo grep "Failed password" /var/log/auth.log | awk '{print $(NF-3)}' | sort | uniq -c | sort -rn | head
sudo grep "Accepted" /var/log/auth.log | tail
sudo journalctl -u ssh --since "1 hour ago"
```
สัญญาณ: `Failed password` จำนวนมากแล้ว `Accepted password` จาก IP เดียวกัน (ในแล็บ Workbench ชุด auth.log) · `Accepted publickey` จาก IP/เวลาที่ผิดปกติ · `Invalid user` จำนวนมาก (สแกนชื่อผู้ใช้) · login ใหม่แล้วตามด้วย `useradd`/`crontab` ทันที

## มุมมอง Security
- **Blue:** กุญแจ + allowlist + ไม่มี root login + log ละเอียด + จำกัดแหล่งเข้า = ผู้โจมตีเหลือทางเดียวคือขโมยกุญแจ (ซึ่งยากกว่ามาก)
- **Red (lab ตัวเอง):** เมื่อ SSH แข็ง ผู้โจมตีหันไปหา: กุญแจที่ลืมไว้ในเครื่องผู้ใช้/git, บริการอื่นที่เปิด, ช่องโหว่เวอร์ชัน OpenSSH เก่า — จึงต้องอัปเดตและค้นหากุญแจหลุด

## ลองทำ (ใน VM — เปิดเซสชันสำรอง!)
1. ตั้งกุญแจและเข้าด้วยกุญแจให้ได้ก่อน แล้วเขียน `10-hardening.conf` ตามตัวอย่าง รัน `sudo sshd -t` และ `sudo sshd -T | grep passwordauth`
2. ทดสอบจากเครื่องอื่น: `ssh -o PubkeyAuthentication=no anan@server` ต้องถูกปฏิเสธ
3. ติดตั้ง fail2ban ตั้ง `maxretry=3` ลองใส่ผิดจากเครื่องที่ **ไม่ใช่เครื่องหลักของคุณ** ดู `fail2ban-client status sshd` แล้ว `unbanip`
4. เปิด Workbench ชุด auth.log: อ่านเหตุการณ์ใดที่ config ข้างบนจะป้องกันได้ และข้อใดที่ป้องกันไม่ได้ (ใบ้: ผู้โจมตีได้บัญชี deploy ด้วยรหัสผ่าน)

## ทดสอบตัวเอง
1. ทำไมต้องตั้งกุญแจให้ทำงานก่อนปิด `PasswordAuthentication` — **เฉลย** ถ้าปิดก่อน คุณอาจล็อกตัวเองออก
2. `PermitRootLogin no` ช่วยอย่างไร — **เฉลย** ผู้โจมตีรู้ชื่อ root แน่นอน และการใช้บัญชีปกติ+sudo ทิ้งร่องรอยว่าใคร
3. เปลี่ยนพอร์ต SSH เป็นความปลอดภัยจริงไหม — **เฉลย** ไม่ แค่ลดบอตง่ายๆ (nmap ยังเจอ)
4. ข้อจำกัดของ fail2ban — **เฉลย** botnet หลาย IP หลบได้ อาจบล็อกผู้ใช้จริงหลัง NAT เป็นชั้นเสริมเท่านั้น
5. `LogLevel VERBOSE` ให้ประโยชน์อะไร — **เฉลย** บันทึกว่ากุญแจ (fingerprint) ไหน login ใช้สืบสวนได้
