---
id: A5-01
title: โครงสร้าง Windows — registry, service, process
minutes: 30
lab: A5-L01
sources:
  - "ไม่มีในหนังสือ PDF ที่มี — เขียนจากความรู้ทั่วไปของผู้เขียนหลักสูตร (ควรตรวจกับ Microsoft Learn: Windows internals / Sysinternals documentation) เทียบกับ Linux ที่เรียนมาในโมดูล A1-A2"
glossary:
  - { en: "registry", say: "เรจิสทรี", th: "ฐานข้อมูลการตั้งค่าของ Windows", ex: "Malware may add a registry Run key." }
  - { en: "service", say: "เซอร์วิส", th: "โปรแกรมเบื้องหลังที่ Windows เริ่มให้ (เทียบกับ daemon)", ex: "Install a service." }
  - { en: "process", say: "โพรเซส", th: "โปรแกรมที่กำลังรัน", ex: "Check the process tree." }
  - { en: "registry hive", say: "เรจิสทรี ไฮฟ์", th: "ไฟล์ก้อนใหญ่ของ registry (เช่น HKLM)", ex: "The SAM hive stores local accounts." }
  - { en: "DLL", say: "ดีแอลแอล", th: "ไลบรารีที่โปรแกรมโหลดมาใช้", ex: "DLL hijacking loads a malicious library." }
  - { en: "persistence", say: "เพอร์ซิสเทนซ์", th: "การฝังตัวให้รันซ้ำหลังรีบูต", ex: "Run keys give persistence." }
  - { en: "Task Manager / Process Explorer", say: "ทาสก์ เมเนเจอร์", th: "เครื่องมือดู process", ex: "Open Process Explorer." }
---

> **หมายเหตุ:** โมดูล A5 ไม่มีใน PDF ที่คุณมี บทนี้เขียนจากความรู้ทั่วไปและเทียบกับ Linux ที่เรียนแล้ว **ตรวจรายละเอียดกับ Microsoft Learn ก่อนใช้ในงานจริง** ส่วนฝึกเครื่องมือทำบน **Windows VM ของคุณเอง** (ในแอปนี้ฝึกด้วย log ที่ส่งออกเป็น CSV)

## ทำไมต้องรู้ Windows

องค์กรส่วนใหญ่ใช้ Windows ทั้งเครื่องพนักงานและเซิร์ฟเวอร์ ผู้โจมตีจึงเน้นตรงนี้ SOC ที่ดูแต่ Linux จะตาบอดครึ่งหนึ่ง เทคนิคการเรียน: **เทียบทุกอย่างกับ Linux ที่รู้แล้ว**

| Linux (ที่เรียนแล้ว) | Windows | หมายเหตุ |
|---|---|---|
| ทุกอย่างเป็นไฟล์ในต้นไม้ `/` | **ไดรฟ์** `C:\` `D:\` + ต้นไม้ในแต่ละไดรฟ์ | ตัวคั่น `\` และไม่สนตัวพิมพ์ใหญ่เล็ก (ปกติ) |
| `/etc` ไฟล์ตั้งค่าข้อความ | **Registry** (ฐานข้อมูลลำดับชั้น) + ไฟล์ config ของแอป | แก้ด้วย `regedit`/PowerShell |
| `/home/user` | `C:\Users\user` | |
| `/var/log` + journald | **Event Log** (`.evtx`) | บทที่ A5-06 |
| daemon + systemd | **Service** + Service Control Manager | `services.msc`, `sc`, PowerShell |
| `ps`, `top` | Task Manager, `tasklist`, `Get-Process` | |
| root / sudo | Administrator / **SYSTEM** / UAC | บท A5-03 |
| cron / systemd timer | **Task Scheduler** (scheduled task) | |
| `/proc` | WMI / ETW / `Get-CimInstance` | |
| SUID, capabilities | privileges (`SeDebugPrivilege` ฯลฯ), integrity levels | |

## ไฟล์และโฟลเดอร์ที่ต้องรู้

| ที่ | เก็บอะไร | มุมมอง Security |
|---|---|---|
| `C:\Windows\System32` | โปรแกรมและไลบรารีหลักของระบบ | มัลแวร์ปลอมตัวด้วยชื่อคล้าย (`svch0st.exe`) นอกโฟลเดอร์นี้ |
| `C:\Windows\System32\config` | ไฟล์ registry ของระบบ (SAM, SYSTEM, SECURITY, SOFTWARE) | **SAM** เก็บแฮชรหัสผ่านบัญชีท้องถิ่น (ล็อกขณะใช้งาน) |
| `C:\Windows\System32\winevt\Logs` | ไฟล์ log `.evtx` | เป้าหมายการลบหลักฐาน (event 1102) |
| `C:\Users\<ชื่อ>` | โปรไฟล์ผู้ใช้ (`AppData`, `Desktop`) | `AppData\Roaming` / `Local\Temp` ที่นิยมซ่อนมัลแวร์ |
| `C:\ProgramData` | ข้อมูลแอปร่วมทุกผู้ใช้ (ซ่อนเป็นค่าเริ่มต้น) | ใช้วางไฟล์ persistence (เช่น lab: `C:\ProgramData\wus.exe`) |
| `C:\Windows\Temp`, `%TEMP%` | ไฟล์ชั่วคราว | วางและรัน payload |
| `C:\Windows\Prefetch` | ร่องรอยโปรแกรมที่เคยรัน (forensics) | โมดูล B5 |
| Startup folder: `C:\ProgramData\Microsoft\Windows\Start Menu\Programs\StartUp` | โปรแกรมรันตอน login | persistence |

## Registry

โครงสร้าง "hive" (เหมือนต้นไม้โฟลเดอร์): **HKLM** (ทั้งเครื่อง) และ **HKCU** (ผู้ใช้ปัจจุบัน) เป็นหลัก

| Key | ใช้ทำอะไร |
|---|---|
| `HKLM\SOFTWARE\Microsoft\Windows\CurrentVersion\Run` | โปรแกรมที่รันตอนเครื่องบูต (ทุกผู้ใช้) |
| `HKCU\SOFTWARE\Microsoft\Windows\CurrentVersion\Run` | รันเมื่อผู้ใช้นี้ login (**เขียนได้โดยไม่ต้องแอดมิน**) |
| `...\RunOnce` | รันครั้งเดียว |
| `HKLM\SYSTEM\CurrentControlSet\Services\<ชื่อ>` | การตั้งค่าของ service แต่ละตัว (พาธโปรแกรม ผู้รัน) |
| `HKLM\SAM`, `HKLM\SECURITY` | บัญชีและนโยบาย (เข้าถึงปกติไม่ได้) |
| `HKLM\SOFTWARE\Policies` | ค่าที่ GPO ตั้ง |

ค่าชนิดต่างๆ: `REG_SZ` (ข้อความ), `REG_DWORD` (ตัวเลข), `REG_BINARY` ฯลฯ

**ตรวจ persistence ใน registry (PowerShell, เฉพาะอ่าน):**
```powershell
Get-ItemProperty 'HKLM:\SOFTWARE\Microsoft\Windows\CurrentVersion\Run'
Get-ItemProperty 'HKCU:\SOFTWARE\Microsoft\Windows\CurrentVersion\Run'
```
สัญญาณน่าสงสัย: path ไปที่ `AppData`, `Temp`, `ProgramData`; ชื่อกลมกลืนแต่ไม่รู้จัก; คำสั่งยาวที่มี `powershell -enc`; `mshta`, `rundll32`, `wscript` ชี้ไปที่ URL/ไฟล์แปลก

## Service

Service คือโปรแกรมเบื้องหลัง (เทียบ daemon) จัดการโดย **Service Control Manager** แต่ละตัวมี: ชื่อ, **พาธไฟล์** (ImagePath), **ชนิดเริ่ม** (Automatic/Manual/Disabled), **บัญชีที่รัน** (LocalSystem = สูงสุด, LocalService/NetworkService = ต่ำกว่า, หรือบัญชีเฉพาะ)

```powershell
Get-Service | Where-Object Status -eq Running          # service ที่กำลังรัน
Get-CimInstance Win32_Service | Select Name,State,StartMode,StartName,PathName
sc.exe qc WinUpdateSvc                                  # รายละเอียดการตั้งค่า (เหมือน systemctl cat)
```
**Event 7045** (System log) = มี service ถูกติดตั้ง — เหตุการณ์ระดับสูงสุดอย่างหนึ่งในการล่า persistence (ในแล็บ A5-L01: `WinUpdateSvc` ชี้ `C:\ProgramData\wus.exe`) เทียบกับ A2-02 (systemd unit ปลอม) — แนวคิดเดียวกัน
- **Unquoted service path:** `C:\Program Files\My App\svc.exe` ที่ไม่ใส่ "..." ทำให้ Windows ลองรัน `C:\Program.exe` ก่อน ผู้โจมตีวางไฟล์ดักได้ (ช่องโหว่ privilege escalation)
- บัญชี LocalSystem รัน service ที่เขียนไฟล์ได้โดยผู้ใช้ทั่วไป = ช่องทางยกระดับสิทธิ์

## Process

```powershell
Get-Process | Sort-Object CPU -Descending | Select -First 10
Get-CimInstance Win32_Process | Select ProcessId,ParentProcessId,Name,CommandLine
tasklist /svc                      # process และ service ที่อยู่ในนั้น
```
- **ต้นไม้ process (parent-child)** บอกเรื่องราว: ผู้ใช้เปิด Word → `winword.exe` → `cmd.exe` → `powershell.exe` = **สัญญาณมัลแวร์ในเอกสาร** (Word ไม่ควรสร้าง shell)
- ชื่อ process ระบบที่ต้องรู้พ่อ-ลูก: `smss.exe` → `csrss.exe`/`wininit.exe` → `services.exe` → `svchost.exe` (หลายตัว ปกติ) · **`svchost.exe` ที่พ่อไม่ใช่ `services.exe` หรืออยู่นอก System32 = ปลอม**
- **`lsass.exe`** จัดการ login เก็บข้อมูลยืนยันตัวตนในหน่วยความจำ → เป้าหมาย credential dumping (เทคนิค T1003) การเปิด handle ไปที่ lsass ผิดปกติ = เตือนระดับสูง (Sysmon event 10)
- เครื่องมือ: **Sysinternals** (Process Explorer, Autoruns, TCPView, Sysmon) จาก Microsoft — Autoruns แสดงที่ฝัง persistence ทั้งหมดในที่เดียว
- **DLL:** โปรแกรมโหลดไลบรารี `.dll` — ผู้โจมตีใช้ *DLL search-order hijacking* / *DLL side-loading* ให้โปรแกรมที่เชื่อถือได้โหลด DLL ของตน

## Task Scheduler (เทียบ cron)

`schtasks /query /fo LIST /v` หรือ `Get-ScheduledTask` · event **4698** = สร้าง task · ชื่อ task ที่ปลอมให้เหมือนของ Microsoft (`\Microsoft\Update\Sync`) แต่ action ชี้ไฟล์แปลก เป็นที่ซ่อนยอดนิยม (เหมือน cron.d ใน A2-03)

## ที่ฝัง persistence บน Windows (ฉบับตรวจ — เทียบกับ A2-08)

1. Registry Run / RunOnce (HKLM, HKCU) 2. Startup folder 3. **Services** (7045) 4. **Scheduled tasks** (4698) 5. WMI event subscription 6. บัญชีใหม่ในกลุ่มแอดมิน (4720+4732) 7. DLL hijacking / ไฟล์ใน PATH 8. Winlogon/Image File Execution Options (แก้ registry) 9. บูต/เฟิร์มแวร์ (ระดับสูง)
ใช้ **Autoruns** ตรวจ #1-#5 รวดเดียว และเก็บ baseline เทียบ

## มุมมอง Security
- **Blue:** รู้ "ปกติ" ของ process tree, service, startup เพื่อเห็น "ผิดปกติ"; เปิด logging ที่เกี่ยวข้อง (Sysmon, PowerShell script block logging, command line ใน 4688) บท A5-06
- **Red (lab ตัวเอง):** เทคนิคพวก Run key, service, task คือ MITRE ATT&CK Persistence (T1547, T1543, T1053) การเห็นว่ามัน "ทิ้งร่องรอยที่ไหน" คือประโยชน์ของการเรียน

## ลองทำ
- **ในแอป (Lab A5-L01):** ดูใน Security.csv ว่ามี event 7045 และ 4698 ไหม รายละเอียดชี้ไปไฟล์อะไร และผู้โจมตีใช้บัญชีใด
- **บน Windows VM ของคุณ:** เปิด Task Manager → แท็บ Details, รัน `Get-Process`, เปิด regedit ดู key `Run` (อ่านอย่างเดียว) ดาวน์โหลด Sysinternals Autoruns จากเว็บ Microsoft เท่านั้น

## ทดสอบตัวเอง
1. Registry คืออะไร เทียบกับ Linux — **เฉลย** ฐานข้อมูลลำดับชั้นเก็บการตั้งค่า คล้าย /etc แต่เป็นฐานข้อมูลเดียว
2. `HKCU\...\Run` ต่างจาก `HKLM\...\Run` อย่างไร — **เฉลย** HKCU ของผู้ใช้เดียว เขียนได้โดยไม่ต้องแอดมิน; HKLM ทั้งเครื่อง ต้องแอดมิน
3. Event 7045 คืออะไร — **เฉลย** มี service ถูกติดตั้ง ใช้ล่า persistence
4. `winword.exe` สร้าง `powershell.exe` น่าสงสัยเพราะ — **เฉลย** เอกสารไม่ควรสั่ง shell อาจเป็นมาโครมัลแวร์
5. ทำไม lsass เป็นเป้าหมาย — **เฉลย** เก็บข้อมูลยืนยันตัวตนในหน่วยความจำ ใช้ dump รหัสผ่าน/แฮช
