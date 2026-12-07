---
id: C8-02
title: "Persistence: วิธีทั่วไปและรอยที่ทิ้งไว้"
minutes: 35
sources:
  - "ไม่มีในหนังสือ PDF ที่มี — เขียนจากความรู้ทั่วไปของผู้เขียนหลักสูตร (ตรวจกับ MITRE ATT&CK และเอกสารผู้ผลิต) เขียนมุมร่องรอย การตรวจจับ และการตอบสนองเป็นหลัก ไม่มีคำสั่ง/โค้ดสำหรับสร้าง C2 หรือซ่อนร่องรอยที่ใช้งานได้จริง ไม่ได้รันจริงนอกจากที่ระบุไว้ในบท ฝึกในแล็บของตัวเองเท่านั้น"
glossary:
  - { en: "persistence", say: "เพอร์ซิสเทนซ์", th: "ทำให้เข้าถึงระบบได้ต่อแม้รีบูตหรือเปลี่ยนรหัสผ่าน", ex: "Persistence survives a reboot." }
  - { en: "autostart location", say: "ออโต้สตาร์ท โลเคชัน", th: "ที่ที่ระบบรันโปรแกรมให้อัตโนมัติ เช่น cron, service, registry Run", ex: "Check every autostart location." }
  - { en: "indicator of compromise (IoC)", say: "อินดิเคเตอร์ ออฟ คอมพรอมไมส์", th: "ร่องรอยที่บ่งว่าระบบถูกบุกรุก", ex: "A new cron job is an IoC." }
  - { en: "baseline", say: "เบสไลน์", th: "สภาพปกติที่ใช้เปรียบเทียบ", ex: "Compare against the baseline." }
  - { en: "least-privilege service account", say: "ลีสต์-พริวิเลจ เซอร์วิส แอคเคานต์", th: "บัญชีบริการที่มีสิทธิ์เท่าที่จำเป็น", ex: "Run services under a least-privilege account." }
---

## แนวคิด
Persistence คือ "ทำให้กลับมาได้" ทุกวิธีต้องฝากอะไรไว้ **ที่ที่ระบบจะรันให้เองอีก** จึงมีจำนวนที่จำกัดและตรวจได้ งานของ Blue คือ **รู้จักรายการ autostart ทั้งหมดและเทียบกับ baseline** บทนี้เรียงตามแพลตฟอร์ม พร้อมร่องรอยและวิธีตรวจ (บางส่วนต่อยอด lab A2-L01, A3-L01 ที่ทำไปแล้ว)

## Linux: ที่ฝากและร่องรอย
| ที่ฝาก | ร่องรอย / วิธีตรวจ |
|---|---|
| **cron** (`/etc/crontab`, `/etc/cron.*`, `crontab -l` ของแต่ละ user) | รายการใหม่ที่เรียกสคริปต์ใน /tmp หรือ path แปลก; ตรวจ `mtime` และเทียบ baseline (lab A2-L01) |
| **systemd service/timer** (`/etc/systemd/system`, `~/.config/systemd/user`) | unit ใหม่ที่ ExecStart ชี้ไปไฟล์ผิดที่; `systemctl list-unit-files` เทียบ baseline |
| **SSH authorized_keys** | คีย์ที่ไม่รู้จักใน `~/.ssh/authorized_keys` ของ user ใดก็ได้ (โดยเฉพาะ root); ตรวจ fingerprint ทุกบัญชี |
| **บัญชีใหม่/UID 0 ซ้ำ** | `awk -F: '$3==0' /etc/passwd` ต้องเหลือ root เดียว (lab B2-L01) |
| **Shell startup** (`~/.bashrc`, `/etc/profile.d/*`) | บรรทัดแปลกที่รันคำสั่ง/ดึงไฟล์เมื่อ login |
| **LD_PRELOAD / `/etc/ld.so.preload`** | ไฟล์นี้ปกติไม่มี มีแล้วต้องสงสัย |
| **SUID binary ใหม่** | `find / -perm -4000` เทียบ baseline (lab A1-L01) |
| **PAM / sudoers แก้ไข** | ไฟล์ใน `/etc/pam.d`, `/etc/sudoers.d` เปลี่ยนเวลาผิดปกติ |
| **Kernel module / rootkit** | `lsmod` เทียบ baseline, rkhunter/chkrootkit, ความไม่สอดคล้อง ระหว่างผลลัพธ์เครื่องมือต่างๆ |

## Windows: ที่ฝากและร่องรอย
| ที่ฝาก | ร่องรอย / วิธีตรวจ |
|---|---|
| **Registry Run/RunOnce** (HKCU/HKLM) | ค่าใหม่ชี้ไปไฟล์ใน AppData/Temp; Sysmon Event 13 |
| **Scheduled Task** | Event 4698 สร้างงานใหม่; task ที่รันคำสั่งเข้ารหัส/ไฟล์ผิดที่ |
| **Service ใหม่** | Event 7045 / 4697; ชื่อสุ่ม, ไบนารีนอก `System32` |
| **Startup folder** | ไฟล์ใหม่ใน `...\Startup` |
| **WMI event subscription** | consumer/filter ใน `root\subscription` ที่ไม่รู้จัก (Sysmon 19-21) |
| **DLL search order / hijacking** | DLL ที่ไม่ลงนามในโฟลเดอร์แอปที่ผู้ใช้เขียนได้ |
| **AD-level** (C5-06) | AdminSDHolder, SID history, GPO, บัญชีแฝง |

## แอปเว็บและคลาวด์
- **Web shell:** ไฟล์สคริปต์ใหม่ในโฟลเดอร์ที่เว็บรันได้ (uploads); ตรวจ file integrity และคำขอ POST ไปไฟล์ที่ไม่ควรมี (lab B8-L01)
- **บัญชี/คีย์คลาวด์ใหม่:** IAM user/key ใหม่, role trust policy ที่ถูกแก้, backup-svc2 ใน lab B9-L01
- **OAuth app/consent ที่ไม่รู้จัก**, forwarding rule ในกล่องจดหมาย

## วิธีตรวจแบบมีระบบ (autostart audit)
1. **ทำ baseline หลังติดตั้งเครื่องสะอาด:** รายการ cron/unit/registry run/task/service/คีย์/SUID พร้อม hash เก็บไว้ที่อ่านอย่างเดียว
2. **เปรียบเทียบเป็นระยะ** (diff) และเตือนเมื่อมีรายการใหม่ (osquery, Wazuh FIM, AIDE, auditd rules — เชื่อม B1/B2)
3. **เน้นเวลา:** ใช้ timeline ของไฟล์/log (B5) หาว่ารายการใหม่ถูกสร้างพร้อมเหตุการณ์ใด
4. **ตรวจ "ผู้สร้าง"**: ใครหรือโปรเซสไหนสร้าง ตรงกับ change ticket หรือไม่
5. ใช้เครื่องมือรวมรายการเช่น Sysinternals Autoruns (Windows), `systemctl`/`crontab`/`find` (Linux)

## หลักป้องกันที่ลดผล
- สิทธิ์น้อยที่สุด: ผู้ใช้ปกติเขียนลง autostart ระดับระบบไม่ได้
- แยกบัญชีบริการ, ไม่ให้เว็บรันด้วย root, โฟลเดอร์ uploads ห้ามรันสคริปต์ (`noexec`)
- เปลี่ยนการ deploy เป็น immutable/infrastructure as code: เครื่องที่ถูกแก้ผิดกับ config จะ drift และถูกทับ
- **Application allowlisting** ลดผลของไบนารีฝังตัวใหม่
- ตรวจ integrity ของไฟล์สำคัญ (FIM) และส่ง log ออกนอกเครื่อง

## ลองทำ
1. ใน lab A2-L01 เขียนรายการทุกที่ฝากที่คุณตรวจ (cron, systemd, ...) พร้อมคำสั่งที่ใช้ แล้วเทียบกับตารางด้านบนว่าตรวจครบไหม
2. เขียนสคริปต์ bash/Python สั้นๆ ในเครื่องแล็บของตัวเองที่สร้าง baseline รายชื่อ cron/unit/authorized_keys/SUID ออกเป็นไฟล์ และอีกอันที่ diff กับของปัจจุบัน
3. จัดลำดับตารางตามความเสี่ยงที่ "ตรวจเจอยาก" ในสภาพแวดล้อมของคุณ และบอกว่าจะลงทุนตรวจจับตัวไหนก่อน

## ทดสอบตัวเอง
1. ทำไม persistence ทั้งหมดจึงตรวจจับได้ในหลักการ — **เฉลย** เพราะต้องฝากไว้ที่ที่ระบบรันให้อัตโนมัติ ซึ่งเป็นรายการจำกัดที่ตรวจและเทียบ baseline ได้
2. Event ID ใดบ่งการสร้าง service ใหม่และ scheduled task ใหม่บน Windows — **เฉลย** 7045 (หรือ 4697) สำหรับ service และ 4698 สำหรับ scheduled task
3. ไฟล์ `/etc/ld.so.preload` สำคัญอย่างไร — **เฉลย** ปกติไม่มีไฟล์นี้ ถ้ามีเนื้อหาอาจเป็นการดักโหลดไลบรารีของโปรเซสทุกตัว ควรสงสัยทันที
4. ทำไมต้องมี baseline — **เฉลย** เพื่อให้เห็นว่าอะไรเพิ่มหรือเปลี่ยนจากสภาพปกติ ไม่เช่นนั้นแยกของปกติกับของแปลกปลอมไม่ได้
5. มาตรการลดโอกาสฝัง web shell — **เฉลย** ห้ามรันสคริปต์ในโฟลเดอร์ uploads (noexec), ไม่รันเว็บด้วย root, ตรวจ file integrity และ log คำขอไปยังไฟล์ที่ไม่ควรมี
