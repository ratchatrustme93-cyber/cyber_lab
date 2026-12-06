---
id: A2-02
title: Service และ systemd — systemctl และ unit file
minutes: 25
lab: A2-L01
sources:
  - "How Linux Works (3rd ed.) บทที่ 6 How User Space Starts, หัวข้อ 6.3 systemd (units, systemctl status/start/stop/restart/enable, journalctl --unit)"
  - "ตัวอย่าง unit file ของมัลแวร์ และการตรวจ persistence เป็นการต่อยอดของผู้เขียนหลักสูตร"
glossary:
  - { en: "init", say: "อินิต", th: "process แรกของระบบ (PID 1) ที่ปลุก process อื่นทั้งหมด", ex: "systemd is the init system." }
  - { en: "unit", say: "ยูนิต", th: "หน่วยงานที่ systemd จัดการ เช่น service, timer, mount", ex: "Each service is a unit." }
  - { en: "dependency", say: "ดีเพนเดนซี", th: "สิ่งที่ต้องทำงานก่อน (ความสัมพันธ์ระหว่าง unit)", ex: "The unit has a dependency on the network." }
  - { en: "enable / disable", say: "เอนเนเบิล / ดิสเอนเนเบิล", th: "ตั้งให้เริ่ม/ไม่เริ่มอัตโนมัติตอนบูต", ex: "Enable the service at boot." }
  - { en: "persistence", say: "เพอร์ซิสเทนซ์", th: "การฝังตัวให้กลับมาทำงานได้แม้ถูกปิดหรือรีบูต", ex: "A new service is a form of persistence." }
  - { en: "restart policy", say: "รีสตาร์ต พอลิซี", th: "กฎว่าจะเปิด service ใหม่เมื่อมันตายหรือไม่", ex: "Restart=always revives the process." }
---

## จาก process ธรรมดา สู่ "บริการ"

บทก่อนรู้แล้วว่า process คืออะไร แต่ระบบต้องมี process จำนวนมากที่ **ควรรันเสมอ** (SSH, web server, database, log) ใครเป็นคนเปิดพวกมันตอนบูต? ใครเปิดใหม่เมื่อมันล้ม? คำตอบคือ **init system** และ Linux ยุคนี้เกือบทั้งหมดใช้ **systemd**

หนังสือ *How Linux Works* อธิบายว่า systemd ต่างจาก init รุ่นเก่าตรงที่มัน:
- **ติดตามแต่ละ daemon หลังเริ่มทำงาน** และจัดกลุ่ม process ที่เกี่ยวกับบริการเดียวกัน ทำให้เห็นชัดว่าอะไรกำลังรันอยู่
- **มุ่งเป้าหมาย (goal-oriented)** งานแต่ละอย่างคือ *unit* มีคำสั่งเริ่มต้นและ *dependency* (unit อื่นที่ต้องมาก่อน) systemd ไม่ได้เริ่มตามลำดับตายตัว แต่เริ่ม unit เมื่อมันพร้อม
- ครอบคลุมมากกว่า service: จัดการ mount, timer (แทน cron), socket ฯลฯ

**ชนิดของ unit ที่พบบ่อย**

| ชนิด | นามสกุล | ใช้ทำอะไร |
|---|---|---|
| service | `.service` | daemon/โปรแกรมเบื้องหลัง |
| timer | `.timer` | ตั้งเวลา (ทางเลือกแทน cron) |
| mount | `.mount` | จุดเมาท์ระบบไฟล์ |
| socket | `.socket` | เปิดตามเมื่อมีคนเชื่อมต่อ port |
| target | `.target` | กลุ่มของ unit (เช่น `multi-user.target` = สถานะระบบพร้อมใช้งานหลายผู้ใช้) |

## systemctl: รีโมตคอนโทรลของบริการ

| คำสั่ง | ทำอะไร | ต้อง root? |
|---|---|---|
| `systemctl status ชื่อ` | **สถานะเต็ม**: เปิดอยู่ไหม PID เท่าไร log ล่าสุด | ไม่ |
| `systemctl list-units` | unit ที่กำลัง active (เพิ่ม `--all` เห็นทั้งหมด) | ไม่ |
| `systemctl list-unit-files` | ไฟล์ unit ทั้งหมดและสถานะ enabled/disabled | ไม่ |
| `systemctl is-active ชื่อ` / `is-enabled ชื่อ` | ตอบสั้นๆ | ไม่ |
| `systemctl cat ชื่อ` | แสดงไฟล์ unit | ไม่ |
| `systemctl start / stop / restart ชื่อ` | สั่งเริ่ม/หยุด/เริ่มใหม่ **ตอนนี้** | **ใช่** |
| `systemctl enable / disable ชื่อ` | ตั้ง/ยกเลิก **เริ่มอัตโนมัติตอนบูต** | **ใช่** |
| `systemctl reload ชื่อ` | โหลด config ใหม่โดยไม่หยุดบริการ | ใช่ |
| `systemctl daemon-reload` | อ่านไฟล์ unit ที่แก้ใหม่ทั้งหมด | ใช่ |

(ชื่อใส่หรือไม่ใส่ `.service` ก็ได้)

**จุดที่ต้องจำ: `start/stop` กับ `enable/disable` เป็นคนละเรื่อง**

| | ตอนนี้ | ตอนบูตครั้งหน้า |
|---|---|---|
| `start` |  รัน | ไม่เปลี่ยน |
| `stop` |  หยุด | ไม่เปลี่ยน (ถ้า enable ไว้ จะกลับมา) |
| `enable` | ไม่เปลี่ยน |  เริ่มอัตโนมัติ |
| `disable` | ไม่เปลี่ยน |  ไม่เริ่ม |

ถ้าต้องการให้บริการหายจริง ต้องทำ **ทั้ง stop และ disable** (และ mask ถ้าอยากห้ามเปิดโดยบังเอิญ)

### อ่าน `systemctl status`
```
● sshd.service - OpenBSD Secure Shell server
     Loaded: loaded (/usr/lib/systemd/system/sshd.service; enabled; preset: enabled)
     Active: active (running) since Fri 2021-04-16 08:15:41; 1 month 1 day ago
   Main PID: 1110 (sshd)
      Tasks: 1
     CGroup: /system.slice/sshd.service
             └─1110 /usr/sbin/sshd -D
```
| บรรทัด | บอกอะไร |
|---|---|
| Loaded | ไฟล์ unit อยู่ที่ไหน และ **enabled/disabled** |
| Active | สถานะตอนนี้และเริ่มมานานแค่ไหน |
| Main PID | PID หลัก (เอาไปเทียบกับ `ps`) |
| CGroup | กลุ่มของ process ทั้งหมดของบริการ |
| ท้ายสุด | log ล่าสุดของบริการ |

หนังสือชี้ว่า ผู้ที่คุ้นกับ init เก่าจะประหลาดใจกับข้อมูลที่ได้จากคำสั่งเดียว ดู log เต็มด้วย `journalctl --unit=ชื่อ` (หรือ `-u`) ซึ่งบทถัดๆ ไปจะลงลึก

## ไฟล์ unit หน้าตาเป็นอย่างไร

อยู่ใน `/usr/lib/systemd/system/` (ของแพ็กเกจ) และ `/etc/systemd/system/` (ของผู้ดูแล **มีลำดับความสำคัญสูงกว่า**) ตัวอย่างบริการธรรมดา:

```ini
[Unit]
Description=Shop Web App
After=network.target

[Service]
User=shop
ExecStart=/opt/shop/server
Restart=on-failure

[Install]
WantedBy=multi-user.target
```

| ส่วน | ความหมาย |
|---|---|
| `[Unit]` | คำอธิบายและ dependency (`After=`, `Requires=`) |
| `[Service]` | **`ExecStart=`** คำสั่งที่รัน, **`User=`** รันเป็นใคร, **`Restart=`** กฎการเปิดใหม่ |
| `[Install]` | `WantedBy=` ผูกกับ target ใด (เมื่อ `enable`) |

ค่า `Restart=` ที่พบ: `no` (ไม่เปิดใหม่), `on-failure` (เปิดใหม่เมื่อล้ม), **`always`** (เปิดใหม่เสมอแม้ถูกฆ่า)

หลังแก้ไฟล์ unit ต้องสั่ง `sudo systemctl daemon-reload` แล้ว `restart`

## มุมมอง Security

### 1) systemd คือที่ซ่อน persistence ยอดนิยม
ผู้โจมตีที่ได้สิทธิ์พอ (root หรือ เขียน `/etc/systemd/system` ได้) จะสร้าง unit ใหม่เพื่อ "ฝังตัว" ให้กลับมาหลังรีบูตและหลังถูกฆ่า ลักษณะที่ต้องสงสัย:
- ชื่อ **กลมกลืน** (`sysupdate`, `systemd-helper`, `dbus-agent`) แต่ `Description` ไม่ตรงงาน
- `ExecStart=` ชี้ไป **`/tmp`, `/dev/shm`, `/var/tmp`, `/home/...`** หรือไฟล์ซ่อน
- `Restart=always` ร่วมกับ `User=` ที่เป็นบัญชีบริการเว็บ
- ไฟล์ unit **ใหม่** ใน `/etc/systemd/system/` ที่ไม่ได้มาจากแพ็กเกจ

**วิธีตรวจ (Blue Team):**
```bash
systemctl list-unit-files --type=service | grep enabled     # บริการที่เปิดตอนบูต
ls -lt /etc/systemd/system/ | head                          # ไฟล์ unit ที่แก้ล่าสุด
find /etc/systemd /usr/lib/systemd -newer /etc/hostname -name '*.service'   # ใหม่กว่าระบบ
systemctl cat ชื่อ                                          # อ่านเนื้อไฟล์
```
เก็บ **baseline** รายชื่อ unit ของเครื่องสะอาดไว้เทียบ (แนวคิดเดียวกับ SUID ในบท A1-08)

### 2) ปิดตัวควบคุมก่อน ฆ่าลูกทีหลัง
ถ้า process ถูก systemd ดูแลด้วย `Restart=always` การ `kill` เฉยๆ จะแค่ทำให้ systemd เปิดตัวใหม่ (PID ใหม่) ลำดับที่ถูก:
1. `systemctl status` ดู unit และ PID
2. `systemctl cat` อ่าน `ExecStart` เก็บเป็นหลักฐาน
3. `sudo systemctl stop` + `sudo systemctl disable`
4. ลบไฟล์ unit + `sudo systemctl daemon-reload`
5. ลบไฟล์โปรแกรม และหา persistence อื่น (cron — บทถัดไป)

### 3) Hardening บริการด้วย systemd (ระดับกลาง ควรรู้ไว้)
ใน `[Service]` ใส่ตัวเลือกจำกัดสิทธิ์ได้ เช่น `NoNewPrivileges=true`, `PrivateTmp=true`, `ProtectSystem=strict`, `ProtectHome=true` ลดความเสียหายหากบริการถูกยึด (หัวข้อนี้ไม่ได้ลงรายละเอียดในหนังสือ เป็นความรู้ทั่วไป ตรวจ `man systemd.exec`)

### Red Team (lab ตัวเอง)
สร้างบริการตัวเองใน lab เพื่อเข้าใจว่าฝ่ายป้องกันจะเห็นอะไร: ไฟล์ unit, log "Started ...", PID ใหม่ใน `ps` สิ่งเหล่านี้คือ detection ที่เขียนเป็นกฎได้ (บท B6)

## ลองทำ (Lab A2-L01)

1. `systemctl list-units` แล้วหาบริการที่ "ฟังดูแปลก"
2. `systemctl status sysupdate` อ่านทุกบรรทัด เทียบ Main PID กับ `ps aux`
3. `systemctl cat sysupdate` ดู `ExecStart` และ `Restart`
4. `systemctl stop sysupdate` (ไม่มี sudo) ได้อะไร? แล้วลอง `sudo systemctl stop sysupdate`
5. `systemctl is-enabled sysupdate` แล้ว `sudo systemctl disable sysupdate`

## ทดสอบตัวเอง

1. `stop` กับ `disable` ต่างกันอย่างไร — **เฉลย** stop หยุดตอนนี้; disable ไม่ให้เริ่มตอนบูต ต้องทำทั้งคู่ถ้าจะเอาออก
2. ไฟล์ unit ที่แก้ไขแล้ว ต้องสั่งอะไรก่อนมีผล — **เฉลย** `systemctl daemon-reload`
3. `Restart=always` ทำให้เกิดอะไร — **เฉลย** ถูกฆ่าแล้วเปิดใหม่ทันที (PID ใหม่)
4. unit ชื่อ `sysupdate` ชี้ ExecStart ไป `/tmp/...` น่าสงสัยเพราะอะไร — **เฉลย** ชื่อหลอก, รันจาก /tmp ซึ่งใครก็เขียนได้, ไม่ใช่โปรแกรมของระบบ
5. ทำไมผู้ใช้ทั่วไปรัน `systemctl stop` ไม่ได้ — **เฉลย** ต้องใช้สิทธิ์ผู้ดูแล (Interactive authentication required)
