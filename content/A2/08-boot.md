---
id: A2-08
title: จากเปิดเครื่องถึงหน้า login — boot process ที่ผู้ป้องกันต้องรู้
minutes: 20
lab: A2-L01
sources:
  - "How Linux Works (3rd ed.) บทที่ 5 How the Linux Kernel Boots (5.1 Startup Messages, 5.2 Kernel Initialization, 5.3 Kernel Parameters, 5.4 Boot Loaders, 5.5 GRUB, 5.6 UEFI Secure Boot) และบทที่ 6 (init/systemd)"
  - "มุมมองการโจมตี/ป้องกันช่วงบูต (bootkit, single-user mode, GRUB password) เป็นการต่อยอดของผู้เขียนหลักสูตร"
glossary:
  - { en: "boot", say: "บูต", th: "กระบวนการเริ่มเครื่องจนระบบพร้อมใช้", ex: "The boot takes ten seconds." }
  - { en: "firmware (BIOS/UEFI)", say: "เฟิร์มแวร์", th: "โปรแกรมในเมนบอร์ดที่ทำงานเป็นอย่างแรก", ex: "UEFI firmware starts the boot loader." }
  - { en: "boot loader", say: "บูต โหลดเดอร์", th: "โปรแกรมที่โหลด kernel เข้าหน่วยความจำ (เช่น GRUB)", ex: "GRUB is a boot loader." }
  - { en: "kernel", say: "เคอร์เนล", th: "แกนกลางของระบบปฏิบัติการ", ex: "The kernel manages hardware." }
  - { en: "kernel parameter", say: "เคอร์เนล พารามิเตอร์", th: "ค่าที่ส่งให้ kernel ตอนบูต", ex: "Add a kernel parameter." }
  - { en: "secure boot", say: "ซีเคียว บูต", th: "กลไกที่ยอมให้บูตเฉพาะซอฟต์แวร์ที่เซ็นรับรอง", ex: "Secure Boot blocks unsigned loaders." }
  - { en: "rescue / single-user mode", say: "เรสคิว โหมด", th: "โหมดกู้ระบบ มักได้ root ทันที", ex: "Boot into rescue mode." }
---

## ลำดับการบูต 7 ขั้น

จากหนังสือ (ฉบับย่อ):

1. **เฟิร์มแวร์ (BIOS หรือ UEFI)** ทำงานก่อนอย่างอื่น แล้วโหลดและรัน **boot loader**
2. **Boot loader** (GRUB) หา kernel บนดิสก์ โหลดเข้าหน่วยความจำ และสตาร์ตพร้อมพารามิเตอร์
3. **Kernel** เริ่มต้นอุปกรณ์และไดรเวอร์
4. Kernel **เมานต์ root filesystem**
5. Kernel สตาร์ตโปรแกรมแรกชื่อ **init** ที่ **PID 1** (ตรงนี้คือจุดเริ่ม "user space")
6. init (ทุกวันนี้ **systemd**) ปลุกบริการอื่นทั้งหมด (บท A2-02)
7. ท้ายสุดสตาร์ตกระบวนการให้ **login** (หน้าจอหรือ sshd)

| ขั้น | ผู้ทำ | ไฟล์/ที่ที่เกี่ยวข้อง |
|---|---|---|
| 1 | เฟิร์มแวร์ | ชิปในเมนบอร์ด, ESP (`/boot/efi`) สำหรับ UEFI |
| 2 | GRUB | `/boot/grub/grub.cfg` (สร้างจาก `/etc/default/grub`) |
| 3–4 | kernel | `/boot/vmlinuz-*`, initramfs (ระบบไฟล์ชั่วคราวช่วยหา root) |
| 5–6 | systemd | `/sbin/init` → systemd, `/etc/systemd/system` |
| 7 | getty/sshd | |

**ข้อความช่วงบูต:** อ่านได้ด้วย `dmesg` หรือ `journalctl -k -b` (`-b` = บูตรอบนี้, `-b -1` = รอบก่อน) หนังสือระบุว่าข้อความเหล่านี้บางส่วนถูกซ่อนด้วยหน้าจอ splash และเร็วจนผ่านไปหมด จึงต้องดูย้อนหลังจาก log

## BIOS กับ UEFI

- **BIOS** แบบเก่า: อ่านบูตเซกเตอร์ (MBR) ของดิสก์แล้วรันโค้ดในนั้น
- **UEFI** แบบใหม่: อ่านโปรแกรมจากพาร์ติชัน ESP (รูปแบบ FAT) และมี **Secure Boot** ตรวจลายเซ็นต์ดิจิทัลของ boot loader/kernel (ตรวจว่าเครื่องบูต UEFI ไหมด้วย `ls /sys/firmware/efi` หรือ `efibootmgr`)

## Kernel parameters

GRUB ส่งพารามิเตอร์ให้ kernel (ดูของรอบนี้ที่ `cat /proc/cmdline`) ตัวอย่าง: `root=` ที่อยู่ root filesystem, `quiet splash` ซ่อนข้อความบูต, `single` หรือ `systemd.unit=rescue.target` เข้าโหมดกู้ระบบ

## มุมมอง Security

ช่วงบูตคือช่วงที่ **ทุกการป้องกันระดับผู้ใช้ยังไม่ทำงาน** ใครควบคุมได้ ควบคุมทั้งเครื่อง

### ช่องโหว่ที่ต้องรู้ (เมื่อเข้าถึงเครื่องได้ทางกายภาพ)
| ปัญหา | ผล | วิธีป้องกัน |
|---|---|---|
| แก้พารามิเตอร์ใน GRUB (`init=/bin/bash`, `single`) | ได้เชลล์ root โดยไม่ต้องใส่รหัสผ่าน | ตั้ง **รหัสผ่าน GRUB**, ล็อก edit |
| บูตจาก USB/Live CD | เมานต์ดิสก์ แก้ `/etc/shadow` ได้ | ตั้งรหัสผ่านเฟิร์มแวร์, ปิดบูตภายนอก, **เข้ารหัสดิสก์ (LUKS)** |
| Boot loader/kernel ถูกแทนที่ (bootkit) | มัลแวร์ทำงานก่อน OS ตรวจไม่เจอจากในระบบ | **Secure Boot**, TPM/measured boot |
| initramfs ถูกแก้ | ฝังโค้ดก่อนระบบ | ตรวจ hash ของ /boot, จำกัดสิทธิ์เขียน /boot |

### Blue Team: ตรวจความผิดปกติช่วงบูต
- **`last reboot`** และ `journalctl --list-boots` — เครื่องรีบูตเมื่อไร (รีบูตไม่มีการแจ้ง = สงสัย: อัปเดตเคอร์เนลที่ผู้โจมตีใส่? ฝัง persistence?)
- `cat /proc/cmdline` — มีพารามิเตอร์แปลก ๆ ไหม
- เทียบ hash ไฟล์ใน `/boot` กับ baseline
- `systemctl list-unit-files --state=enabled` — สิ่งที่เริ่มตอนบูต (persistence; ย้อนดู A2-02)
- ตรวจ cron `@reboot` (A2-03), ไฟล์ `rc.local`, `~/.bashrc` / `/etc/profile.d`
- ตรวจ kernel module ที่โหลด (`lsmod`) หา rootkit ในรูปแบบโมดูล

### จุดเริ่มต้นการทำงานอัตโนมัติทั้งหมด (checklist persistence ฝั่ง Linux)
1. systemd service/timer (`/etc/systemd/system`)
2. cron (user, `/etc/crontab`, `/etc/cron.d`, `@reboot`)
3. `rc.local`, init scripts เก่า
4. shell startup: `.bashrc`, `.profile`, `/etc/profile.d/`
5. SSH `authorized_keys` ของบัญชี (กุญแจแอบเพิ่ม)
6. บัญชีใหม่ UID 0 / SUID ไบนารี (A1-08)
7. kernel module / LD_PRELOAD (`/etc/ld.so.preload`)
8. boot loader / initramfs

(ตารางนี้จะกลายเป็นส่วนหนึ่งของ playbook ในโมดูล B)

### Red Team (lab ตัวเอง)
เข้าใจว่า "การเข้าถึงทางกายภาพ = จบ" ถ้าไม่เข้ารหัสดิสก์ จึงต้องลองเองบน VM: แก้พารามิเตอร์ GRUB ใน VM ของตัวเองเพื่อเห็นผล แล้วตั้งรหัสผ่าน GRUB เพื่อเห็นการป้องกัน

## ลองทำ
1. ในเครื่องจริงของคุณ: `cat /proc/cmdline`, `journalctl --list-boots`, `ls /boot`
2. ใน lab A2-L01: `last` — หา `reboot` ล่าสุด และ `uptime`
3. เขียนสรุป 1 ย่อหน้า: บริการ `sysupdate` และ cron ที่เจอ ตรงกับข้อใดใน checklist persistence

## ทดสอบตัวเอง
1. PID 1 คืออะไรและเกิดเมื่อไร — **เฉลย** init/systemd โปรแกรมแรกใน user space ที่ kernel สตาร์ตหลังเมานต์ root
2. GRUB ทำอะไร — **เฉลย** หาและโหลด kernel พร้อมพารามิเตอร์
3. ทำไมควรตั้งรหัสผ่าน GRUB — **เฉลย** กันแก้พารามิเตอร์เข้าโหมดกู้ระบบ/`init=/bin/bash`
4. Secure Boot ป้องกันอะไร — **เฉลย** boot loader/kernel ปลอมที่ไม่มีลายเซ็นต์
5. บอกที่ฝัง persistence อย่างน้อย 4 แห่ง — **เฉลย** systemd, cron, rc.local/profile, authorized_keys, SUID, kernel module
