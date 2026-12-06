---
id: B5-05
title: ตามรอย persistence — cron, systemd, ssh key, rc.local
minutes: 35
sources:
  - "เขียนโดยผู้เขียนหลักสูตรจากความรู้ทั่วไปและ MITRE ATT&CK (TA0003 Persistence: T1053.003 Cron, T1543.002 Systemd Service, T1098.004 SSH Authorized Keys, T1546.004 Unix Shell Configuration Modification, T1037 Boot or Logon Initialization Scripts) · สคริปต์ persist_audit.sh ในบทรันจริงแล้วบนต้นไม้ไฟล์จำลองที่สร้างขึ้นเองในโฟลเดอร์ชั่วคราว (ไม่ได้ตรวจเครื่องจริงใดๆ) · ต่อยอด A2-L01, A3-L01, B2-02"
glossary:
  - { en: "persistence", say: "เพอร์ซิสเทนซ์", th: "การที่ผู้โจมตีทิ้งช่องทางให้กลับเข้ามาหรือรันซ้ำได้หลังรีบูต/ถูกตัดการเชื่อมต่อ", ex: "Check every persistence mechanism." }
  - { en: "authorized_keys", say: "ออเธอไรซด์ คีย์ส", th: "ไฟล์รายการกุญแจสาธารณะที่ SSH อนุญาตให้ login ได้", ex: "Audit authorized_keys for unknown keys." }
  - { en: "systemd unit", say: "ซิสเต็มดี ยูนิต", th: "ไฟล์นิยามบริการ/ตัวตั้งเวลาของ systemd", ex: "A malicious systemd unit starts at boot." }
  - { en: "LD_PRELOAD", say: "แอลดี พรีโหลด", th: "กลไกบังคับโหลดไลบรารีก่อนโปรแกรมอื่น (ใช้ซ่อนมัลแวร์ได้)", ex: "Check /etc/ld.so.preload." }
  - { en: "autostart", say: "ออโต้สตาร์ต", th: "การที่โปรแกรมเริ่มเองตอนบูต/login", ex: "List all autostart entries." }
  - { en: "baseline diff", say: "เบสไลน์ ดิฟฟ์", th: "เทียบสถานะปัจจุบันกับสถานะปกติที่เก็บไว้", ex: "Do a baseline diff of cron files." }
  - { en: "living off the land", say: "ลิฟวิง ออฟ เดอะ แลนด์", th: "ใช้เครื่องมือที่มีในระบบแทนการนำมัลแวร์เข้ามา", ex: "Attackers live off the land." }
---

> ตรวจเฉพาะระบบที่คุณมีอำนาจดูแล สคริปต์ในบทนี้ **อ่านอย่างเดียว** ไม่ลบ/แก้อะไร (การลบทำใน B5-07 หลังเก็บหลักฐานแล้ว) ผมรันสคริปต์กับต้นไม้ไฟล์จำลองเท่านั้น ไม่ได้ตรวจเครื่องจริงของคุณ

## ทำไม persistence คือหัวใจของการ eradication

ผู้โจมตีไม่อยากเสียทางเข้าเมื่อเครื่องรีบูตหรือรหัสถูกเปลี่ยน จึงฝัง **กลไกให้ตัวเองกลับมา** ถ้าเราลบมัลแวร์ตัวเดียวแต่ไม่พบ persistence เขาก็กลับมาอีก (reinfection) ทุกเหตุการณ์จึงต้องถามว่า "ผู้โจมตีทิ้งทางกลับไว้ตรงไหนบ้าง" (ATT&CK TA0003) ใน Lab A2-L01 และ A3-L01 คุณเจอ cron, systemd, บัญชีสำรองมาแล้ว บทนี้ทำให้เป็นระบบ

## แผนที่ persistence บนลีนุกซ์

| กลไก | อยู่ที่ไหน | ทำไมผู้โจมตีชอบ | วิธีตรวจ |
|---|---|---|---|
| **cron** (T1053.003) | `/etc/crontab`, `/etc/cron.d/`, `/etc/cron.{hourly,daily,...}/`, `/var/spool/cron/crontabs/<user>` | ง่าย รันตามเวลา/ตอนบูต (`@reboot`) | ดูทุกไฟล์ เทียบ baseline; มองหาพาธ /tmp /dev/shm, `curl`/`wget` |
| **systemd** (T1543.002) | `/etc/systemd/system/*.service` และ `*.timer`, `/lib/systemd/system`, `~/.config/systemd/user/` | ดูเหมือนบริการถูกต้อง เริ่มตอนบูต | `systemctl list-unit-files --state=enabled`; ตรวจ `ExecStart=` |
| **SSH authorized keys** (T1098.004) | `~/.ssh/authorized_keys` (ทุกผู้ใช้รวม root), `AuthorizedKeysFile` ใน sshd_config | เข้าได้ตลอดแม้รหัสถูกเปลี่ยน | รายการกุญแจ เทียบกับกุญแจที่รู้จักทีละตัว (ดู comment/fingerprint) |
| **บัญชีใหม่/สิทธิ์** (T1136, T1078) | `/etc/passwd`, `/etc/shadow`, กลุ่ม sudo, `/etc/sudoers.d/` | บัญชีสำรอง (`backup2`) | บัญชีที่ UID≥1000 ใหม่, UID 0 ซ้ำ, สมาชิก sudo เปลี่ยน |
| **Shell startup** (T1546.004) | `~/.bashrc`, `~/.bash_profile`, `~/.profile`, `/etc/profile.d/*`, `/etc/bash.bashrc` | รันทุกครั้งที่ login | grep หา `curl`, `wget`, `nc`, `base64`, `/dev/tcp` |
| **rc.local/init** (T1037) | `/etc/rc.local`, `/etc/init.d/`, `/etc/rc*.d/` | ระบบเก่า/ยังรองรับ | ตรวจมีไฟล์/สิทธิ์ที่ไม่ควร |
| **ลิงก์ไลบรารี** (T1574.006) | `/etc/ld.so.preload`, ตัวแปร `LD_PRELOAD`, `/etc/ld.so.conf.d/` | ซ่อนโปรเซส/ไฟล์ทั้งระบบ (rootkit ระดับ userland) | ไฟล์ `ld.so.preload` ควรไม่มี/ว่าง |
| **SUID/SGID binary ที่วางไว้** (T1548.001) | ทั่วระบบ | ยกระดับสิทธิ์ภายหลัง | `find / -perm -4000` เทียบ baseline (A1-L02) |
| **PAM/โมดูล** (T1556.003) | `/etc/pam.d/*`, `/lib/security/` | ดักรหัสผ่านหรือ login ด้วยรหัสวิเศษ | เวลาแก้ไฟล์ PAM, โมดูลที่ไม่ได้มาจากแพ็กเกจ |
| **MOTD/APT hooks/udev/at jobs** | `/etc/update-motd.d/`, `/etc/apt/apt.conf.d/`, `/etc/udev/rules.d/`, `atq` | ที่ไม่ค่อยมีคนตรวจ | ตรวจเวลาแก้ไขและเนื้อหา |
| **เว็บ** | webshell ใน webroot, `.htaccess`, auto_prepend_file | ช่องทางกลับผ่าน HTTP | B2-03 |
| **โมดูลเคอร์เนล/ eBPF** | `/etc/modules-load.d/`, `lsmod` | ระดับสูงสุด (B5-06) | เทียบ lsmod กับที่คาดหวัง |
**หลักคิด:** กลไกที่ผู้โจมตีเลือกคือ "ที่ที่ผู้ดูแลไม่ค่อยดู" และ "ที่ที่ดูเป็นปกติ" (ชื่อไฟล์ว่า `update-check`, `sys-update`, `systemd-helper`) ดังนั้นอย่าเชื่อชื่อ ให้ดู **ผู้สร้าง เวลาสร้าง สิ่งที่รัน และตำแหน่งที่มันชี้ไป**

## สคริปต์ตรวจแบบอ่านอย่างเดียว (รันจริงกับต้นไม้จำลอง)

เก็บเป็น `persist_audit.sh` ใช้ได้ทั้งกับ **เครื่องสด** (`/`) และกับ **ภาพดิสก์ที่เมาท์แบบ read-only** (ใส่พาธราก) เพื่อไม่ต้องเชื่อคำสั่งบนเครื่องที่อาจถูก rootkit:
```bash
#!/bin/bash
# persist_audit.sh ROOT  — ตรวจจุด persistence แบบอ่านอย่างเดียว
R="${1:-/}"
echo "== cron";     grep -rnE '(/tmp|/dev/shm|/var/tmp|curl|wget|base64|nc |bash -i)' "$R"/etc/cron* "$R"/var/spool/cron 2>/dev/null
echo "== systemd";  grep -rnE '^ExecStart=.*(/tmp|/dev/shm|/var/tmp|curl|wget)' "$R"/etc/systemd/system "$R"/lib/systemd/system 2>/dev/null
echo "== ssh keys"; find "$R"/home "$R"/root -name authorized_keys -type f 2>/dev/null -exec sh -c 'echo "-- $1"; cut -c1-60 "$1"' _ {} \;
echo "== shell rc"; grep -nE '(curl|wget|base64|/dev/tcp|nc |python -c)' "$R"/home/*/.bashrc "$R"/home/*/.profile "$R"/etc/profile.d/* "$R"/etc/rc.local 2>/dev/null
echo "== suid";     find "$R" -xdev -perm -4000 -type f 2>/dev/null | head -20
```
ผมสร้างต้นไม้จำลอง (cron ชี้ `/tmp/.x/upd.sh`, service `update-check`, กุญแจ `attacker@kali` ใน authorized_keys, `.bashrc` ที่ `curl ... | sh`) แล้วรัน ผลที่ได้จริง: สคริปต์รายงานครบทั้ง 5 จุด — cron 2 รายการ (รวม `@reboot`), systemd 1, ssh key 1, shell rc 1 และกับต้นไม้ว่างได้ผลลัพธ์ว่าง ไม่มี error · **ข้อจำกัดที่ต้องรู้:** นี่คือ **ตัวช่วยคัดกรอง** ไม่ใช่เครื่องรับประกัน — ผู้โจมตีใช้ชื่อพาธที่ไม่ตรง regex ได้ (เช่นสคริปต์อยู่ใน `/opt/app/lib/` หรือใช้ base64 ซ้อน) จึงต้องอ่านผลด้วยตาและใช้ baseline diff ด้วย

## วิธีตรวจรอบด้าน (ไม่พึ่ง regex อย่างเดียว)

### 1) เทียบกับ baseline / แพ็กเกจ
```bash
# ไฟล์ใน /etc ที่ไม่ได้มาจากแพ็กเกจ (Debian/Ubuntu): ตรวจว่าไฟล์นี้เป็นของแพ็กเกจใดหรือไม่
dpkg -S /etc/cron.d/sys-update 2>&1                 # "no path found" = ไม่ได้มาจากแพ็กเกจ น่าสงสัย
debsums -c 2>/dev/null                              # ไฟล์แพ็กเกจที่ถูกแก้ (ต้องติดตั้ง debsums)
# RHEL: rpm -Va
# ไฟล์ที่เปลี่ยนใน 7 วันล่าสุดตามจุดสำคัญ
find /etc /usr/local /root /home -xdev -type f -mtime -7 -printf '%TY-%Tm-%Td %TH:%TM  %u  %p\n' 2>/dev/null | sort | tail -50
```
### 2) ดูว่ากลไกชี้ไปที่อะไร แล้วตามต่อ
เจอ `/tmp/.x/upd.sh` → อ่านเนื้อหา แฮช (`sha256sum`) สอบ B4 → ดูว่าใครสร้าง (`stat` เจ้าของ/เวลา, `auth.log` เวลา login ใกล้กัน) → ไฟล์นั้นเรียกอะไรต่อ (โดเมน/IP = IOC) → ค้นย้อนหลังใน log (B4-07)
### 3) บัญชีและกุญแจ
```bash
awk -F: '$3==0 {print "UID0:",$1}' /etc/passwd                     # ต้องมีแค่ root
awk -F: '$3>=1000 && $7 !~ /nologin|false/ {print $1,$3,$7}' /etc/passwd   # บัญชีที่ login ได้
getent group sudo                                                   # ใครมีสิทธิ์ sudo
for f in /home/*/.ssh/authorized_keys /root/.ssh/authorized_keys; do [ -f "$f" ] && { echo "== $f"; ssh-keygen -lf "$f"; }; done   # fingerprint ของแต่ละกุญแจ (เทียบกับรายการที่รู้จัก)
```
`ssh-keygen -lf` บน authorized_keys แสดง fingerprint ทีละกุญแจ เทียบกับรายการกุญแจที่ทีมอนุมัติ (B1-03) กุญแจที่ไม่มีใครรู้จักคือ IOC
### 4) บริการและตัวตั้งเวลา
```bash
systemctl list-unit-files --state=enabled --no-pager | head -60
systemctl list-timers --all --no-pager | head
systemctl cat suspicious.service                  # ดูเนื้อหาไฟล์ unit จริง
journalctl -u suspicious.service --no-pager | head     # เริ่มทำงานเมื่อไร
atq; ls -la /var/spool/cron/atjobs 2>/dev/null     # at jobs
```
### 5) ลิงก์ไลบรารีและการโหลดเข้าโปรเซส
```bash
cat /etc/ld.so.preload 2>/dev/null                 # ควรไม่มี
grep -l LD_PRELOAD /proc/*/environ 2>/dev/null     # โปรเซสที่ตั้ง LD_PRELOAD (ต้อง root)
```
### 6) เวลาและเหตุการณ์ที่ตรงกัน
สร้างไทม์ไลน์ (B5-03): ไฟล์ persistence ถูกสร้างกี่นาทีหลัง login สำเร็จที่ผิดปกติ? ใน Workbench: `backup2` ถูกเพิ่ม 03:42 ตามด้วย `crontab -e` 03:44 หลัง login 03:41 — **ลำดับเวลานี้เองคือหลักฐานว่า persistence มาจากเซสชันนั้น**

## ปิดช่องไม่ให้เกิดซ้ำ (ป้องกัน/ตรวจจับล่วงหน้า)
- **auditd watch** (B1-06): `-w /etc/cron.d -p wa`, `-w /etc/systemd/system -p wa`, `-w /root/.ssh -p wa`, `-w /home -p wa -k authkeys` (ใช้ regex/ตัวกรองให้ไม่ท่วม), `-w /etc/ld.so.preload -p wa`
- **FIM (AIDE/Wazuh)** ตรวจการเปลี่ยนไฟล์ในพาธเหล่านี้และแจ้งเตือน
- **จำกัดผู้เขียน:** `/etc/cron.allow`, สิทธิ์ `~/.ssh` 700, ไฟล์ `authorized_keys` เป็นของ root (`AuthorizedKeysFile /etc/ssh/authorized_keys/%u`) ให้ผู้ใช้เองเขียนไม่ได้
- **/tmp noexec** (B1-01) ทำให้สคริปต์/ไบนารีจาก /tmp รันไม่ได้
- **กฎ SIEM:** บัญชีใหม่ + แก้ cron/systemd/ssh key ภายใน X นาทีหลัง login จากแหล่งผิดปกติ (B6)

## ข้อควรระวังตอนกำจัด
**อย่าลบทิ้งทันที:** คัดลอกไฟล์ persistence (พร้อมเมตาดาตา) เป็นหลักฐานและบันทึกแฮชก่อน (B5-02) · ผู้โจมตีอาจมี persistence **หลายชั้น** ลบชั้นเดียวแล้วกลับมาใหม่ · การ "ลบแล้วรีสตาร์ท" ไม่ใช่การแก้ ถ้ายังไม่รู้ทางเข้า (B5-07)

## มุมมอง Security
- **Blue:** ทำเช็กลิสต์นี้เป็นรอบ (threat hunting, D5) ไม่ใช่รอให้เกิดเหตุ — พบกุญแจ/cron แปลกในเวลาไม่กี่นาทีเมื่อมี baseline
- **Red (lab ตัวเอง):** ใน VM แล็บ ลองวาง persistence แต่ละแบบแล้วตรวจด้วยสคริปต์/auditd ของตัวเอง ดูว่ากลไกใดตรวจเจอยาก (เช่นกุญแจที่ใส่ในไฟล์ของผู้ใช้อื่น, ld.so.preload) และฝั่งป้องกันควรเพิ่มอะไร (C8, D2)

## ลองทำ
1. สร้างโฟลเดอร์ทดลองตามโครงข้างบน (cron, service, authorized_keys, .bashrc) แล้วรัน `persist_audit.sh` ดูว่าเจอครบไหม
2. เพิ่มสิ่งที่สคริปต์ **พลาด** (เช่นสคริปต์อยู่ใน `/opt/lib/x.sh` ที่ cron เรียก) แล้วแก้ regex/วิธีตรวจ (เช่นรายงานทุก `ExecStart` และทุกคำสั่ง cron ที่ไม่ได้มาจากแพ็กเกจ)
3. ใน Lab A2-L01/A3-L01 บันทึกรายการ persistence ที่คุณพบพร้อมพาธ ผู้สร้าง เวลา
4. เขียนกฎ auditd 5 ข้อสำหรับเฝ้าจุด persistence ที่ยังไม่ได้ครอบคลุม

## ทดสอบตัวเอง
1. ทำไมต้องตรวจ authorized_keys ของทุกบัญชี — **เฉลย** ผู้โจมตีใส่กุญแจของตัวเองไว้ให้เข้าได้ตลอดแม้เปลี่ยนรหัสผ่านแล้ว
2. `dpkg -S` ช่วยหาอะไร — **เฉลย** ไฟล์นั้นเป็นของแพ็กเกจใดหรือไม่ ไฟล์ใน /etc ที่ไม่มีแพ็กเกจเจ้าของน่าสงสัย
3. ทำไมวิเคราะห์ดิสก์ที่เมาท์แบบ read-only ดีกว่าเครื่องสด — **เฉลย** ไม่เชื่อคำสั่งบนเครื่องที่อาจถูก rootkit และไม่เปลี่ยนหลักฐาน
4. ทำไมไม่ควรลบ persistence ทันทีที่เจอ — **เฉลย** ต้องเก็บหลักฐานก่อน และอาจมีหลายชั้น ลบชั้นเดียวไม่พอ
5. สคริปต์ regex ตรวจ persistence มีข้อจำกัดอะไร — **เฉลย** ผู้โจมตีเลี่ยงรูปแบบได้ ต้องใช้ baseline และการอ่านด้วยตาร่วมด้วย
