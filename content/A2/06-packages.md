---
id: A2-06
title: จัดการแพ็กเกจและการอัปเดต — apt / dnf
minutes: 20
lab: A2-L01
sources:
  - "The Linux Command Line (2nd ed.) บทที่ 14 Package Management (ตระกูลแพ็กเกจ Debian/Red Hat, repository, dependency, high/low-level tools, Table 14-1 ถึง 14-3)"
  - "มุมมองความปลอดภัยของ patching และ supply chain เป็นการต่อยอดของผู้เขียนหลักสูตร"
glossary:
  - { en: "package", say: "แพ็กเกจ", th: "ชุดซอฟต์แวร์ที่บรรจุพร้อมติดตั้ง", ex: "Install the package." }
  - { en: "repository", say: "รีโพซิทอรี", th: "แหล่งเก็บแพ็กเกจกลางของดิสทริบิวชัน", ex: "Packages come from repositories." }
  - { en: "dependency", say: "ดีเพนเดนซี", th: "แพ็กเกจอื่นที่ต้องติดตั้งก่อน", ex: "The package has three dependencies." }
  - { en: "patch", say: "แพตช์", th: "การแก้ไข (มักแก้ช่องโหว่)", ex: "Apply the security patch." }
  - { en: "vulnerability", say: "วัลเนอราบิลิตี", th: "ช่องโหว่", ex: "A known vulnerability." }
  - { en: "upgrade", say: "อัปเกรด", th: "ยกเวอร์ชันแพ็กเกจที่ติดตั้งอยู่", ex: "Upgrade all packages." }
---

## ทำไมเรื่องนี้เป็นเรื่อง Security

ช่องโหว่ส่วนใหญ่ที่ถูกใช้โจมตีจริงเป็น **ช่องโหว่ที่รู้แล้วและมีแพตช์แล้ว** แต่เครื่องไม่ได้อัปเดต การจัดการแพ็กเกจจึงเป็นมาตรการป้องกันที่คุ้มค่าที่สุดอย่างหนึ่ง และเป็นพื้นฐานการ "ตรวจว่าเครื่องมีอะไรติดตั้งอยู่" ในงานสืบสวน

## แนวคิดหลักจากหนังสือ

**ตระกูลแพ็กเกจ** (Table 14-1)

| ตระกูล | ไฟล์ | ดิสทริบิวชัน |
|---|---|---|
| Debian-style | `.deb` | Debian, Ubuntu, Kali, Mint |
| Red Hat-style | `.rpm` | Fedora, RHEL, CentOS/Rocky/Alma, openSUSE |

**Repository** — ดิสทริบิวชันเก็บแพ็กเกจที่ตรวจสอบแล้วไว้ที่ศูนย์กลาง (อาจแยกเป็น testing/stable/development) มี repository ของ **บุคคลที่สาม** ด้วย ซึ่งอิสระจากดิสทริบิวชัน ใช้ต้องไว้ใจผู้ดูแลมัน (ประเด็นความเสี่ยงด้านล่าง)

**Dependency** — แพ็กเกจต้องการไลบรารีอื่น ระบบจัดการแพ็กเกจแก้ให้โดยอัตโนมัติ (dependency resolution): ติดตั้งสิ่งที่ต้องใช้ให้ครบ

**เครื่องมือ 2 ระดับ** (Table 14-2)

| ระดับ | Debian | Red Hat | หน้าที่ |
|---|---|---|---|
| ต่ำ (low-level) | **`dpkg`** | **`rpm`** | ติดตั้ง/ลบ/ตรวจไฟล์ `.deb`/`.rpm` ที่ระบุ (ไม่หาของให้) |
| สูง (high-level) | **`apt`** (`apt-get`) | **`dnf`** (เดิม `yum`) | ค้นหา แก้ dependency ดาวน์โหลดจาก repository |

## คำสั่งที่ใช้บ่อย (Debian/Ubuntu)

| ต้องการ | คำสั่ง | sudo? |
|---|---|---|
| ดึงรายการแพ็กเกจล่าสุดจาก repo | `apt update` | ใช่ |
| ดูที่รออัปเดต | `apt list --upgradable` | ไม่ |
| อัปเกรดทั้งหมด | `apt upgrade` | ใช่ |
| ค้นหา | `apt search คำ` | ไม่ |
| ข้อมูลแพ็กเกจ | `apt show ชื่อ` | ไม่ |
| ติดตั้ง / ลบ | `apt install ชื่อ` / `apt remove ชื่อ` | ใช่ |
| รายการที่ติดตั้ง | `dpkg -l` / `apt list --installed` | ไม่ |
| ไฟล์ของแพ็กเกจ | `dpkg -L ชื่อ` | ไม่ |
| ไฟล์นี้มาจากแพ็กเกจไหน | `dpkg -S /path/file` | ไม่ |
| ตรวจความสมบูรณ์ | `debsums` (ต้องติดตั้งเพิ่ม) | |

**ตัวเทียบ RHEL:** `dnf check-update`, `dnf upgrade`, `dnf install`, `rpm -qa`, `rpm -ql ชื่อ`, `rpm -qf /path`, `rpm -V ชื่อ` (ตรวจว่าไฟล์ถูกแก้ไขจากต้นฉบับ)

**สำคัญ:** `apt update` ≠ `apt upgrade` — update แค่ **ดึงรายชื่อ** ยังไม่ได้อัปเดตซอฟต์แวร์ ต้อง upgrade ต่อ

(เทอร์มินัลจำลองรองรับ `apt list [--upgradable]`, `apt update`, `apt upgrade`, `dpkg -l`)

## มุมมอง Security

### Blue Team
- **Patch management:** อัปเดตความปลอดภัยสม่ำเสมอ ตั้ง `unattended-upgrades` สำหรับแพตช์ความปลอดภัยอัตโนมัติ; เซิร์ฟเวอร์สำคัญทดสอบก่อน
- **Inventory:** `dpkg -l` / `rpm -qa` คือรายการซอฟต์แวร์ที่ใช้เทียบกับฐานข้อมูลช่องโหว่ (CVE) และหาซอฟต์แวร์ที่ไม่ควรมี (เช่น `nmap`, `netcat`, คอมไพเลอร์บนเซิร์ฟเวอร์ production = ผู้โจมตีอาจติดตั้งไว้)
- **ตรวจความสมบูรณ์ของไฟล์ระบบ:** `rpm -V` / `debsums` หรือ `dpkg -V` พบว่า `/bin/ls` ถูกแก้ = rootkit
- **ไฟล์ที่ไม่ได้มาจากแพ็กเกจ:** `dpkg -S /usr/bin/xxx` ตอบ "no path found" = มาจากนอกระบบแพ็กเกจ ควรสงสัย
- **ลบสิ่งที่ไม่ใช้:** แต่ละแพ็กเกจคือพื้นที่โจมตี (attack surface)
- ตรวจลายเซ็นต์ (GPG) ของ repository อย่าปิดการตรวจ

### ความเสี่ยง supply chain
- repository บุคคลที่สาม / PPA / `curl ... | sudo bash` ให้สิทธิ์ root กับผู้เขียนสคริปต์เลย
- แพ็กเกจชื่อล้อเลียน (typosquatting) บน pip/npm (บท D)
- ใช้เฉพาะ repo ที่ไว้ใจ ตรวจ checksum/ลายเซ็นต์ ดูสคริปต์ก่อนรัน

### Red Team (lab ตัวเอง)
เวอร์ชันซอฟต์แวร์ที่เก่าคือเป้าหมาย: เครื่องมือสแกนช่องโหว่อ่านเวอร์ชันจาก banner/แพ็กเกจแล้วจับคู่กับ CVE ฝ่ายป้องกันต้องมองเครื่องตัวเองแบบเดียวกัน

## ลองทำ (Lab A2-L01)
1. `dpkg -l` ดูแพ็กเกจที่ติดตั้ง
2. `apt list --upgradable` มีอะไรรออัปเดต (openssh-server)
3. `apt upgrade` โดยไม่ sudo — อ่านข้อความผิดพลาด (Permission denied: ต้อง root)
4. `sudo apt update` แล้ว `sudo apt upgrade` และตรวจ `dpkg -l | grep openssh`

## ทดสอบตัวเอง
1. dpkg กับ apt ต่างกันอย่างไร — **เฉลย** dpkg จัดการไฟล์ .deb ตรงๆ (ไม่หา dependency/ไม่โหลด); apt มี repository และแก้ dependency
2. `apt update` ทำให้ซอฟต์แวร์ใหม่ขึ้นไหม — **เฉลย** ไม่ แค่รีเฟรชรายการ ต้อง `apt upgrade`
3. ไฟล์ `/usr/bin/foo` `dpkg -S` ไม่พบ บอกอะไร — **เฉลย** ไม่ได้มาจากแพ็กเกจ อาจถูกวางเอง ควรตรวจ
4. ทำไมไม่ควร `curl ... | sudo bash` จากแหล่งที่ไม่รู้จัก — **เฉลย** รันโค้ดไม่ทราบที่มาด้วยสิทธิ์ root
5. ทำไมการอัปเดตจึงลดความเสี่ยงได้มาก — **เฉลย** ปิดช่องโหว่ที่รู้จักแล้วซึ่งถูกใช้โจมตีจริง
