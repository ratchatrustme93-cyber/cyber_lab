---
id: A1-10
title: ตัวแปรสภาพแวดล้อมและ PATH
minutes: 20
lab: A1-L02
sources:
  - "The Linux Command Line (2nd ed.) บทที่ 11 The Environment (printenv, set, echo, alias, Table 11-1, startup files), บทที่ 5 (type, which)"
  - "ส่วน PATH hijacking, secret ในตัวแปร, persistence ผ่าน .bashrc เป็นการต่อยอดของผู้เขียนหลักสูตร"
glossary:
  - { en: "environment variable", say: "เอ็นไวรอนเมนต์ แวริเอเบิล", th: "ตัวแปรที่ส่งต่อให้โปรแกรมลูก เช่น PATH, HOME", ex: "PATH is an environment variable." }
  - { en: "shell variable", say: "เชลล์ แวริเอเบิล", th: "ตัวแปรที่อยู่เฉพาะใน shell ไม่ส่งต่อถ้าไม่ export", ex: "A shell variable is not exported by default." }
  - { en: "export", say: "เอ็กซ์พอร์ต", th: "ทำให้ตัวแปรถูกส่งต่อให้โปรแกรมที่รันจาก shell", ex: "export makes the variable available to children." }
  - { en: "PATH", say: "พาธ", th: "รายการโฟลเดอร์ที่ shell ค้นหาโปรแกรมตามลำดับ", ex: "The shell searches the PATH from left to right." }
  - { en: "alias", say: "อะเลียส", th: "ชื่อลัดแทนคำสั่งยาว", ex: "ll is an alias for ls -l." }
  - { en: "startup file", say: "สตาร์ทอัป ไฟล์", th: "ไฟล์ที่ shell อ่านตอนเริ่ม เช่น ~/.bashrc", ex: "Edit the startup file to make changes permanent." }
  - { en: "hijack", say: "ไฮแจ็ก", th: "ยึดกลางทาง (เช่น แย่งให้ระบบรันโปรแกรมของเรา)", ex: "Attackers can hijack the PATH." }
---

## ตัวแปรสภาพแวดล้อมคืออะไร

**Environment** คือชุดข้อมูล "ชื่อ=ค่า" ที่ shell เก็บและ **ส่งต่อให้ทุกโปรแกรมที่มันรัน** ใช้บอกโปรแกรมว่า: คุณเป็นใคร (USER), บ้านอยู่ไหน (HOME), หาโปรแกรมที่ไหน (PATH), ใช้ editor อะไร (EDITOR)

คำสั่งดู:

| คำสั่ง | แสดง |
|---|---|
| `printenv` | ตัวแปรสภาพแวดล้อมทั้งหมด |
| `printenv USER` | ค่าตัวแปรเดียว |
| `set` | ตัวแปร shell + environment + ฟังก์ชัน (เรียงตามตัวอักษร) |
| `echo $HOME` | ค่าของตัวแปรหนึ่ง (ใส่ `$` นำหน้าเวลาอ่านค่า) |
| `alias` | alias ที่ตั้งไว้ (ไม่แสดงใน set/printenv) |

## ตัวแปรสำคัญ (Table 11-1)

| ตัวแปร | ความหมาย |
|---|---|
| `HOME` | โฟลเดอร์บ้าน |
| `USER` | ชื่อผู้ใช้ |
| `PWD` | โฟลเดอร์ปัจจุบัน |
| `OLDPWD` | โฟลเดอร์ก่อนหน้า |
| `SHELL` | โปรแกรม shell |
| `PATH` | **รายการโฟลเดอร์ที่ค้นหาโปรแกรม** (คั่นด้วย `:`) |
| `EDITOR` / `PAGER` | โปรแกรมแก้ไขข้อความ / เปิดอ่าน |
| `LANG` | ภาษาและการเรียงตัวอักษร |
| `TERM` | ชนิดเทอร์มินัล |
| `TZ` | เขตเวลา |
| `PS1` | หน้าตา prompt |

## ตั้งค่าตัวแปร

```bash
MYVAR=hello            # ตัวแปร shell (ไม่มีช่องว่างรอบ =)
echo $MYVAR            # hello
export MYVAR           # ทำให้เป็นตัวแปรสภาพแวดล้อม (โปรแกรมลูกเห็น)
export API_URL=http://localhost:3000   # ตั้งและ export ในบรรทัดเดียว
unset MYVAR            # ลบตัวแปร
```

ข้อต่าง: ตัวแปรที่ **ไม่** export จะหายไปเมื่อรันโปรแกรมลูก (`env` ไม่แสดง) ใน lab ลอง `FOO=bar; env` กับ `export FOO; env` เปรียบเทียบ

## PATH: ทำไมพิมพ์ `ls` แล้วรันได้

เมื่อพิมพ์ชื่อคำสั่งที่ไม่มี `/` เช่น `ls` shell จะไล่หาในโฟลเดอร์ใน `PATH` **จากซ้ายไปขวา** และใช้ตัวแรกที่เจอ

```bash
$ echo $PATH
/usr/local/sbin:/usr/local/bin:/usr/sbin:/usr/bin:/sbin:/bin
$ type ls          # หรือ which ls: บอกว่าจะรันตัวไหน
ls is /usr/bin/ls
```

ถ้าไม่เจอ: `bash: xxx: command not found`. ต้องการรันโปรแกรมในโฟลเดอร์ปัจจุบัน ต้องเขียน `./xxx` (ไม่ใช่ `xxx`) เพราะโดยค่าปริยาย `.` ไม่อยู่ใน PATH และนั่นคือ **ข้อดีด้านความปลอดภัย**

เพิ่มโฟลเดอร์ใน PATH: `export PATH="$PATH:$HOME/bin"` (ต่อท้าย) หรือ `export PATH="$HOME/bin:$PATH"` (นำหน้า = **ชนะ** โปรแกรมระบบที่ชื่อซ้ำ)

## ไฟล์เริ่มต้น (Startup Files)

ตัวแปรที่ตั้งในเทอร์มินัลหายเมื่อปิด ถ้าต้องการถาวรต้องใส่ในไฟล์ที่ shell อ่านตอนเริ่ม:

| ไฟล์ | อ่านเมื่อ |
|---|---|
| `/etc/profile`, `/etc/profile.d/*` | login shell ของทุกผู้ใช้ |
| `~/.profile`, `~/.bash_profile` | login shell ของผู้ใช้นั้น |
| `~/.bashrc` | shell แบบโต้ตอบที่ไม่ใช่ login (เปิดเทอร์มินัลใหม่) |

(Debian/Ubuntu มักให้ `.profile` เรียก `.bashrc` ต่อ)
**alias** ถาวร ก็ใส่ที่ `~/.bashrc`: `alias ll='ls -l'`

## มุมมอง Security

### 1) PATH hijacking (ยึดลำดับการค้นหา)
ถ้า **โฟลเดอร์ที่ใครก็เขียนได้** อยู่ใน PATH ก่อนโฟลเดอร์ระบบ ผู้โจมตีวางไฟล์ชื่อ `ls` (หรือโปรแกรมที่ผู้ดูแลเรียกบ่อย) ไว้ที่นั่น แล้วรอให้ root เรียกโดยไม่รู้ตัว โปรแกรมของผู้โจมตีจะถูกรันด้วยสิทธิ์ root
- ตัวร้ายสุด: มี `.` หรือโฟลเดอร์ว่าง (`::` หรือ `:` ท้ายสุด) ใน PATH
- สคริปต์ที่ root รัน (cron/sudo) แล้วเรียกคำสั่งแบบไม่ใส่ path เต็ม
- **ป้องกัน:** ใช้ path เต็มในสคริปต์ที่มีสิทธิ์สูง (`/usr/bin/tar` ไม่ใช่ `tar`), อย่าใส่โฟลเดอร์ที่เขียนได้ใน PATH ของ root, sudo ใช้ `secure_path` ใน sudoers ทำให้ PATH ของ root ไม่ถูกกระทบจากผู้เรียก
- **ตรวจ:** `echo $PATH | tr ':' '\n'` แล้วเช็คสิทธิ์แต่ละโฟลเดอร์ด้วย `ls -ld`

### 2) Alias ปลอมและไฟล์เริ่มต้นเป็นที่ซ่อน persistence
ผู้โจมตีใส่ `alias sudo='...'` หรือคำสั่งฝังใน `~/.bashrc` ให้ทำงานทุกครั้งที่เจ้าของเปิดเทอร์มินัล (เช่น ขโมยรหัสผ่านที่พิมพ์) Blue Team ต้องตรวจ `~/.bashrc`, `~/.profile`, `/etc/profile.d/` ตอนสอบสวน (บท B5)
`type sudo` แสดงว่าเป็น alias หรือไม่

### 3) ความลับในตัวแปรและ history
- **รหัสผ่านที่พิมพ์ในคำสั่ง** (`mysql -pSecret`) ถูกบันทึกใน `~/.bash_history` และเห็นใน `ps` ของคนอื่น
- ตัวแปรสภาพแวดล้อมของโปรเซสอ่านได้จาก `/proc/PID/environ` โดยเจ้าของโปรเซสและ root ดังนั้น API key ใน environment ไม่ได้ลับสนิท
- ไฟล์ `.env` ของเว็บแอปต้องสิทธิ์ 600 (ดู lab A1-L01)
- แนวปฏิบัติ: อย่าฝังความลับในคำสั่งหรือ repo ใช้ secret manager หรือไฟล์ที่สิทธิ์เข้ม

### 4) Blue Team: ใช้ environment ในการตรวจ
- `env` ของบริการที่น่าสงสัย, ตัวแปร `LD_PRELOAD` (ตัวแปรที่ทำให้โหลดไลบรารีของผู้โจมตีก่อน ถ้ามีค่า = น่าสงสัย; เรียนต่อในบท C3/B5 เนื้อหาตรงนี้ไม่ได้มาจากหนังสือ)
- ตั้ง `HISTSIZE`/`HISTFILE` และส่ง history ไปเก็บกลาง (ในบริบทองค์กร)

## ลองทำ (Lab A1-L02 หลัง login)

1. `echo $PATH`, `printenv HOME`, `env`
2. `FOO=bar` แล้ว `echo $FOO`, `env` (ไม่มี FOO) แล้ว `export FOO`, `env` (มี FOO)
3. `export PROJECT=shop; echo $PROJECT; unset PROJECT; echo $PROJECT`
4. `printenv USER` ก่อนและหลัง `su` (ถ้ามีรหัส) สังเกตว่าตัวตนเปลี่ยน
5. เขียนในโน้ต: ถ้า PATH ของ root เป็น `/tmp:/usr/bin:/bin` จะเกิดอะไรเมื่อผู้ดูแลพิมพ์ `ls`

## ทดสอบตัวเอง

1. ตัวแปรที่ไม่ได้ export โปรแกรมลูกเห็นไหม — **เฉลย** ไม่เห็น
2. ทำไมต้องพิมพ์ `./script.sh` — **เฉลย** เพราะ `.` ไม่ได้อยู่ใน PATH (ซึ่งปลอดภัยกว่า)
3. PATH เป็น `/home/ton/bin:/usr/bin` และมีไฟล์ `ls` ใน `/home/ton/bin` รัน `ls` จะได้ตัวไหน — **เฉลย** ตัวใน `/home/ton/bin` (ซ้ายสุดชนะ)
4. ทำไมไม่ควรใส่รหัสผ่านในคำสั่ง — **เฉลย** ถูกบันทึกใน history และเห็นใน ps
5. จะตั้งตัวแปรให้ถาวรทำอย่างไร — **เฉลย** ใส่ใน `~/.bashrc` หรือ `~/.profile`
