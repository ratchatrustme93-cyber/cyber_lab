---
id: B2-07
title: Log tampering — ผู้โจมตีลบร่องรอยอย่างไร
minutes: 30
sources:
  - "เขียนโดยผู้เขียนหลักสูตร อ้างอิง MITRE ATT&CK T1070 (Indicator Removal) และ T1562 (Impair Defenses) ตรวจกับเอกสารทางการ · คำสั่งที่แสดงเป็นเพื่อให้ฝั่งป้องกันเข้าใจ ให้ทดลองใน VM ของคุณเองเท่านั้น ผมไม่ได้รันคำสั่งลบ log บนเครื่องคุณ"
glossary:
  - { en: "anti-forensics", say: "แอนตี-ฟอเรนซิกส์", th: "เทคนิคขัดขวางการพิสูจน์หลักฐานดิจิทัล", ex: "Log deletion is anti-forensics." }
  - { en: "log wiping", say: "ล็อก ไวปิง", th: "การลบหรือล้างเนื้อหา log", ex: "Detect log wiping." }
  - { en: "timestomping", say: "ไทม์สตอมปิง", th: "การแก้เวลาของไฟล์เพื่อพรางไทม์ไลน์", ex: "Timestomping hides new files." }
  - { en: "append-only", say: "แอปเพนด์-โอนลี", th: "เขียนต่อท้ายได้อย่างเดียว แก้ของเดิมไม่ได้", ex: "Store logs in append-only storage." }
  - { en: "integrity", say: "อินทิกริตี", th: "ความถูกต้องไม่ถูกแก้ไข", ex: "Verify log integrity." }
  - { en: "gap analysis", say: "แกป แอนาลิซิส", th: "การหาช่องว่างของเวลา/ข้อมูลที่หายไป", ex: "Run a gap analysis on the log." }
  - { en: "tamper evident", say: "แทมเปอร์ เอวิเดนต์", th: "แก้แล้วตรวจพบได้", ex: "Use tamper-evident logging." }
---

## ผู้โจมตีทำไมต้องแตะ log

เมื่อผู้โจมตีได้สิทธิ์สูงแล้ว เขารู้ว่า log จะเปิดโปงเขา จึงพยายาม **ลบ แก้ ปิด หรือท่วม** ข้อมูลหลักฐาน ในกรอบ MITRE ATT&CK อยู่ในกลุ่ม *Defense Evasion*: **T1070** (ลบ indicator เช่น log, history, ไทม์สแตมป์) และ **T1562** (ทำให้เครื่องมือป้องกันอ่อนแอ เช่นปิด logging/AV) ฝั่ง Blue ต้องรู้ทุกวิธี เพราะ **การพยายามลบ log เป็นสัญญาณโจมตีที่ดีมากเอง**

> **อัปเดต ATT&CK v19+ (ตรวจ 2026-12-07):** tactic *Defense Evasion* ถูกแยกเป็น **Stealth** และ **Defense Impairment** การปิดหรือแก้เครื่องมือป้องกันอยู่ที่ **T1685** (Disable or Modify Tools) และการล้าง Windows Event Log อยู่ที่ **T1685.005** ชื่อและ ID เดิมในบทนี้ยังพบในเอกสารและ rule เก่า (ดู D1-01)

## วิธีที่พบบ่อยบนลีนุกซ์ (เพื่อให้ตรวจจับได้)

| เทคนิค | ร่องรอยที่ยังเหลือ / วิธีตรวจจับ |
|---|---|
| ล้างไฟล์: `> /var/log/auth.log`, `truncate -s 0`, `rm` | ขนาดไฟล์เป็น 0 หรือเล็กผิดปกติ; ช่องว่างของเวลา; inode เปลี่ยน; auditd เห็นการเขียน/ลบไฟล์ใต้ `/var/log` (กฎ watch, B1-06); สำเนาที่ส่งออกไปแล้วยังอยู่ |
| ลบเฉพาะบรรทัดของตน (`sed -i '/203.0.113.50/d' auth.log`) | เลขลำดับ/ช่วงเวลามีรู; เวลาแก้ไขไฟล์ (mtime) ใหม่กว่าบรรทัดสุดท้าย; ไม่ตรงกับสำเนากลาง; บรรทัดที่เกี่ยวพัน (เช่น `session closed` ไม่มีคู่ `session opened`) |
| ล้างประวัติคำสั่ง: `history -c`, `unset HISTFILE`, `ln -sf /dev/null ~/.bash_history` | `.bash_history` ว่าง/เป็น symlink ไป /dev/null; บัญชีที่ login แต่ไม่มีประวัติเลย; auditd execve ยังบันทึก (ที่เป็น "ความจริง" ของคำสั่ง) |
| หยุดบริการ log: `systemctl stop rsyslog auditd`, `service ... disable` | **การหยุดเองก็ถูกบันทึก** (journal/auditd บรรทัดสุดท้ายก่อนเงียบ); heartbeat จากเครื่องกลางหาย; เหตุการณ์ `systemd: Stopping ...` |
| แก้ค่า logging: ลดระดับ, `LogLevel QUIET`, ลบกฎ audit `auditctl -D` | กฎ audit แบบ immutable (`-e 2`) ป้องกันได้ (B1-06); ตรวจ config drift; เฝ้าไฟล์ `/etc/audit`, `/etc/rsyslog.d` |
| แก้เวลาไฟล์ (timestomping): `touch -d`, `touch -r` | mtime ไม่ตรงกับ ctime (เปลี่ยนไม่ได้โดย `touch`), เวลาไฟล์ที่ผิดลำดับ; auditd เห็น syscall `utimensat`; เปรียบเทียบกับ metadata ของระบบไฟล์/ที่เก็บกลาง |
| ท่วม log (flooding) ให้ของจริงจมหรือหมุนไฟล์ทิ้ง | ปริมาณพุ่งผิดปกติ; logrotate หมุนเร็วเกินไป; ดิสก์เต็ม; ที่เก็บกลางยังเก็บสำเนาไว้ |
| แก้ตัว binary (`rootkit` แทน `ps`, `ls`, `netstat`) | ตรวจ integrity ด้วย AIDE/แฮชแพ็กเกจ (`debsums`, `rpm -V`); เปรียบเทียบผลจากเครื่องมือที่เชื่อถือ (live USB/memory image) (B5) |
| ลบ journal: `journalctl --vacuum-time=1s`, `rm /var/log/journal/*` | รอยหาย; auditd; การเรียกคำสั่งนั้นถูก log ถ้า auditd รัน |

## บน Windows (ย่อ — รายละเอียดใน B7)
- ล้าง Security log: `wevtutil cl Security` หรือ PowerShell `Clear-EventLog` → ก่อนล้างจะเกิด **Event 1102** (Security log cleared) หรือ **104** (System log cleared) ซึ่งเป็นสัญญาณตรวจจับที่ดีมาก (ใน Workbench ชุด Windows คุณเห็นรหัสเหตุการณ์ชุดอื่นของ A5-06 แล้ว)
- ปิด Event Log service / แก้ audit policy (4719 แจ้งการเปลี่ยน audit policy)
- PowerShell: เปิด Script Block Logging (4104) ผู้โจมตีพยายามปิด

## หลักการป้องกัน (ทำให้ "ลบแล้วหายไม่ได้" และ "ลบแล้วถูกจับได้")

1. **ส่งออกทันที** ไปที่เก็บส่วนกลางที่ผู้โจมตีบนเครื่องเดิมเข้าไม่ถึง (B2-05) → ที่ลบได้คือสำเนาในเครื่องเท่านั้น
2. **Append-only / immutable storage:** ที่เก็บกลางที่ไม่ให้แก้หรือลบย้อนหลัง (WORM, object lock, สิทธิ์ที่บัญชีส่งไม่มีสิทธิ์ลบ) · บนเครื่อง: `chattr +a /var/log/auth.log` (append-only; root ยังถอดแอตทริบิวต์ได้ จึงเป็นเพียงชั้นหนึ่ง) · ผสมกับ `-e 2` ของ auditd
3. **ตรวจความสมบูรณ์:** บันทึกแฮช log ที่หมุนแล้ว (signed/chain) ส่งแฮชไปที่อื่น; ระบบ log ที่ hash-chain ทำให้การแก้กลางไฟล์ตรวจพบได้ (tamper-evident) — `journalctl --verify` ตรวจ Forward Secure Sealing ของ journal ได้ถ้าตั้งค่าไว้
4. **แยกสิทธิ์:** ผู้ดูแลระบบของเครื่องไม่ควรเป็นผู้ดูแลที่เก็บ log กลาง (separation of duties, B1-04)
5. **เฝ้า log ที่ "เงียบ":** แจ้งเตือนเมื่อแหล่งหยุดส่ง, ขนาดไฟล์ลด, บริการ logging หยุด, ล้าง event log (1102/104), `auditctl -D`/แก้กฎ
6. **หลายชั้นของหลักฐาน:** auth.log + auditd + ไฟร์วอลล์/เครือข่าย + endpoint — ลบชั้นเดียวไม่พอสำหรับผู้โจมตี ฝั่งอื่นยังเห็นการเชื่อมต่อ (B2-04)

## วิเคราะห์เมื่อสงสัยว่าถูกแก้: gap analysis

```bash
# 1) ขนาดและเวลาไฟล์
ls -l --time=ctime /var/log/auth.log; stat /var/log/auth.log
# 2) หาช่องว่างของเวลา: เทียบเวลาแต่ละบรรทัดกับบรรทัดก่อนหน้า (ตัวอย่างด้วย awk กับ epoch)
awk '{ "date -d \""$1" "$2" "$3"\" +%s" | getline t; close("date -d \""$1" "$2" "$3"\" +%s"); if (p && t-p>1800) print "GAP", t-p, "sec before:", $0; p=t }' /var/log/auth.log
# 3) ตรวจ symlink/ประวัติ
ls -la ~/.bash_history /root/.bash_history
# 4) เทียบกับสำเนาส่วนกลาง (ถ้ามี) หาบรรทัดที่อยู่ที่ส่วนกลางแต่ไม่อยู่ในเครื่อง
diff <(sort /var/log/central/host1/sshd.log) <(sort /var/log/auth.log) | head
```
ข้อสังเกตเวลา: ช่องว่าง 30 นาทีในเครื่องที่คึกคักคือสัญญาณ แต่เครื่องที่เงียบตามธรรมชาติ (กลางคืน) ก็ว่างได้ → เทียบกับ baseline · ช่องว่างตรงกับ "ช่วงที่มีเหตุการณ์สำคัญ" ยิ่งน่าสงสัย (ใน B2-06 ช่องว่าง 27 นาที)

## ผลต่อการสืบสวนและกฎหมาย
- **อย่าเขียนทับหลักฐาน:** ก่อนแก้ไขหรือรีบูตเครื่อง ทำสำเนา log และ snapshot (B5) บันทึกแฮช
- การลบ log เองไม่ได้พิสูจน์ว่ามีการบุกรุก แต่เป็น **ข้อบ่งชี้ที่หนักแน่น** ร่วมกับหลักฐานอื่น
- หลักฐานที่ใช้ทางกฎหมายต้องมี chain of custody (ใคร เก็บ เมื่อไร ที่ไหน) — ฝึกใน B5

## มุมมอง Security
- **Blue:** ออกแบบโดยสมมติว่า "เครื่องหนึ่งจะถูกยึด" → หลักฐานต้องอยู่นอกเครื่องและตรวจจับการลบได้ · เขียนกฎแจ้งเตือน: 1102/104, `auditctl -D`, การหยุด rsyslog/auditd, ไฟล์ log ขนาดลด, แหล่งที่เงียบ
- **Red (lab ตัวเอง):** ใน VM ของคุณ ลองล้าง auth.log แล้วตรวจว่าฝั่งป้องกันที่คุณตั้งไว้ (ส่งออก, auditd, heartbeat) จับได้ไหม (การทดสอบแบบ Purple, โมดูล D2) — ทำเฉพาะเครื่องของคุณ

## ลองทำ (ใน VM)
1. ตั้งส่ง log ตาม B2-05 แล้วลอง `sudo truncate -s 0 /var/log/auth.log` ที่เครื่องส่ง เปรียบเทียบกับเครื่องกลาง
2. เพิ่มกฎ auditd เฝ้า `/var/log/` และ `/etc/rsyslog.d/` ตรวจว่า `ausearch -k` เห็นการลบอย่างไร
3. ทดลอง `sudo chattr +a /var/log/auth.log` แล้วลองล้าง สังเกตผล และถอดด้วย `chattr -a` ตรวจว่ายังเป็นแค่ชั้นหนึ่ง
4. เขียนกฎแจ้งเตือน 5 ข้อสำหรับ "การพยายามลบ/ปิด log" ที่คุณจะใส่ใน SIEM

## ทดสอบตัวเอง
1. เหตุใดผู้โจมตีจึงลบ log — **เฉลย** เพื่อลบหลักฐานและชะลอการตรวจจับ (Defense Evasion T1070/T1562)
2. ป้องกันที่ได้ผลที่สุดคืออะไร — **เฉลย** ส่ง log ออกส่วนกลางทันทีและเก็บแบบแก้/ลบไม่ได้
3. Windows Event ใดบอกว่า Security log ถูกล้าง — **เฉลย** 1102 (Security) และ 104 (System)
4. `chattr +a` เพียงพอไหม — **เฉลย** ไม่ root ถอดได้ เป็นเพียงชั้นหนึ่ง ต้องผสมกับส่งออกและ auditd immutable
5. gap analysis คืออะไร — **เฉลย** หาช่วงเวลา/ข้อมูลที่หายไปใน log เทียบกับ baseline และสำเนาอื่น
