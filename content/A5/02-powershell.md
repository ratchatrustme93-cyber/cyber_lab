---
id: A5-02
title: PowerShell พื้นฐานสำหรับ security
minutes: 35
lab: A5-L01
sources:
  - "ไม่มีในหนังสือ PDF ที่มี — เขียนจากความรู้ทั่วไปของผู้เขียนหลักสูตร (ตรวจกับ Microsoft Learn: about_* ของ PowerShell) · เทียบกับ Bash ที่เรียนในบท A4-01 และ A4-02"
glossary:
  - { en: "cmdlet", say: "คอมมันด์เล็ต", th: "คำสั่งของ PowerShell รูปแบบ Verb-Noun", ex: "Get-Process is a cmdlet." }
  - { en: "pipeline", say: "ไปป์ไลน์", th: "ส่งออบเจ็กต์ต่อกันด้วย |", ex: "Pipe the result to Where-Object." }
  - { en: "object", say: "ออบเจ็กต์", th: "ข้อมูลที่มีคุณสมบัติ (property) ไม่ใช่แค่ข้อความ", ex: "Each process is an object." }
  - { en: "execution policy", say: "เอ็กซิคิวชัน พอลิซี", th: "นโยบายว่าสคริปต์ชนิดใดรันได้ (ไม่ใช่ขอบเขตความปลอดภัยจริง)", ex: "Check the execution policy." }
  - { en: "script block logging", say: "สคริปต์ บล็อก ล็อกกิง", th: "การบันทึกเนื้อโค้ด PowerShell ที่รัน (event 4104)", ex: "Enable script block logging." }
  - { en: "encoded command", say: "เอนโค้ด คอมมานด์", th: "คำสั่งที่เข้ารหัส base64 ส่งให้ -EncodedCommand", ex: "An encoded command hides the intent." }
  - { en: "living off the land", say: "ลิฟวิง ออฟ เดอะ แลนด์", th: "ใช้เครื่องมือที่มีในระบบแทนนำมัลแวร์เข้ามา", ex: "PowerShell is a living-off-the-land tool." }
---

> บทนี้ไม่มีใน PDF ที่มี เขียนจากความรู้ทั่วไป ตรวจรายละเอียดกับ Microsoft Learn · ทดลองบน **Windows VM ของคุณ** (หรือ PowerShell 7 บน Linux ที่ติดตั้งเอง) การทำงานที่เปลี่ยนระบบให้ทดลองเฉพาะใน VM

## ทำไม PowerShell สำคัญสองด้าน

PowerShell คือเชลล์+ภาษาสคริปต์ของ Windows ที่ **เข้าถึงทุกส่วนของระบบ** (ไฟล์ registry service process WMI/CIM, Active Directory) จึงเป็นทั้ง **เครื่องมือผู้ดูแลที่ทรงพลังที่สุด** และ **เครื่องมือยอดนิยมของผู้โจมตี** (ไม่ต้องนำมัลแวร์เข้ามา = *living off the land*) SOC ต้องอ่านออกเพื่อแยก "งานผู้ดูแล" ออกจาก "การโจมตี"

## ต่างจาก Bash อย่างไร

| Bash | PowerShell |
|---|---|
| ส่ง **ข้อความ** ผ่าน pipe (ต้อง awk/cut ตัด) | ส่ง **ออบเจ็กต์** ผ่าน pipe (เข้าถึง property ตรงๆ) |
| คำสั่งสั้น (`ls`, `grep`) | cmdlet แบบ `Verb-Noun` (`Get-ChildItem`) + alias (`ls`, `dir`, `gci`) |
| ตัวแปร `$x` | ตัวแปร `$x` เช่นกัน |
| `grep pattern` | `Select-String pattern` / `Where-Object` |

```powershell
Get-Process | Where-Object { $_.CPU -gt 100 } | Sort-Object CPU -Descending |
  Select-Object -First 5 Name, Id, CPU
```
`$_` = ออบเจ็กต์ตัวปัจจุบันในท่อ · `Select-Object` เลือกคอลัมน์ (property) · ไม่ต้องนับตำแหน่งคอลัมน์เหมือน awk

## ค้นหาความช่วยเหลือ (ทักษะที่สำคัญที่สุด)
```powershell
Get-Command *service*          # หาคำสั่งจากคำ
Get-Help Get-Service -Examples # ตัวอย่างการใช้
Get-Process | Get-Member        # ดูว่าออบเจ็กต์มี property/method อะไร
```

## cmdlet ที่ใช้บ่อยสำหรับงานตรวจสอบ (อ่านอย่างเดียว)

| ต้องการ | คำสั่ง |
|---|---|
| ไฟล์ในโฟลเดอร์ (รวมซ่อน, ไล่ย่อย) | `Get-ChildItem C:\Users -Force -Recurse -ErrorAction SilentlyContinue` |
| ค้นข้อความในไฟล์ | `Select-String -Path *.log -Pattern 'error' -CaseSensitive:$false` |
| ผู้ใช้/กลุ่มท้องถิ่น | `Get-LocalUser`, `Get-LocalGroupMember Administrators` |
| service / process / task | `Get-Service`, `Get-Process`, `Get-ScheduledTask` |
| การเชื่อมต่อเครือข่าย | `Get-NetTCPConnection -State Established \| Select RemoteAddress,RemotePort,OwningProcess` |
| ไฟล์ที่เปลี่ยนล่าสุด | `Get-ChildItem C:\ProgramData -Recurse -File \| Where LastWriteTime -gt (Get-Date).AddDays(-1)` |
| แฮชไฟล์ | `Get-FileHash C:\ProgramData\wus.exe -Algorithm SHA256` |
| ลายเซ็นดิจิทัล | `Get-AuthenticodeSignature C:\Windows\System32\notepad.exe` |
| อ่าน Event Log | `Get-WinEvent -FilterHashtable @{LogName='Security';Id=4625;StartTime=(Get-Date).AddHours(-24)}` |
| ส่งออก CSV | `... \| Export-Csv out.csv -NoTypeInformation` |

เชื่อมกับแล็บ A5-L01: ไฟล์ Security.csv ที่คุณวิเคราะห์ด้วย awk คือผลของ `Get-WinEvent ... | Select TimeCreated,Id,... | Export-Csv`

**ตัวอย่างล่า brute force ด้วย PowerShell (เทียบกับ awk ในแล็บ):**
```powershell
Get-WinEvent -FilterHashtable @{LogName='Security';Id=4625} |
  ForEach-Object { $_.Properties[19].Value } |        # ตำแหน่งฟิลด์ IP ต้นทางใน 4625 (ตรวจกับเวอร์ชันของคุณ)
  Group-Object | Sort-Object Count -Descending | Select -First 5 Count, Name
```
(`Group-Object` = `sort | uniq -c`)

## ตัวแปร เงื่อนไข ลูป ฟังก์ชัน
```powershell
$threshold = 10
$fails = Get-WinEvent -FilterHashtable @{LogName='Security';Id=4625} -ErrorAction SilentlyContinue
if ($fails.Count -gt $threshold) { Write-Host "สงสัย brute force: $($fails.Count) ครั้ง" -ForegroundColor Red }
foreach ($u in Get-LocalUser) { "$($u.Name)  Enabled=$($u.Enabled)" }
function Test-Admin { ([Security.Principal.WindowsPrincipal][Security.Principal.WindowsIdentity]::GetCurrent()).IsInRole('Administrators') }
```

## Execution Policy — ไม่ใช่เครื่องมือรักษาความปลอดภัย
`Get-ExecutionPolicy` (เช่น Restricted/RemoteSigned/AllSigned) ควบคุมว่าสคริปต์ `.ps1` ชนิดไหนรันได้ แต่ **เลี่ยงได้ง่าย** (`-ExecutionPolicy Bypass`, พิมพ์คำสั่งตรงๆ, ส่งผ่าน stdin) Microsoft เองระบุว่าไม่ใช่ขอบเขตความปลอดภัย — **อย่าพึ่งมันเป็นการป้องกัน** ให้ใช้ AppLocker/WDAC, Constrained Language Mode, การเฝ้าระวัง

## สัญญาณ PowerShell ร้ายที่ต้องจำ (อ่านออกจากบรรทัดคำสั่ง event 4688 / Sysmon 1)

| รูปแบบ | ความหมาย |
|---|---|
| `-enc` / `-EncodedCommand <base64>` | คำสั่งถูกเข้ารหัส base64 (UTF-16LE) ซ่อนเจตนา |
| `-nop` / `-NoProfile`, `-w hidden` / `-WindowStyle Hidden` | ไม่โหลดโปรไฟล์ ซ่อนหน้าต่าง |
| `-ep bypass` | ข้าม execution policy |
| `IEX` / `Invoke-Expression`, `iex (New-Object Net.WebClient).DownloadString(...)` | ดาวน์โหลดโค้ดจากเน็ตมารันในหน่วยความจำ (fileless) |
| `Invoke-WebRequest`/`curl`/`bitsadmin`/`certutil -urlcache` | ดาวน์โหลดไฟล์ |
| `FromBase64String`, `-bxor`, `[char]` ต่อกัน | บังตา (obfuscation) |
| `Add-MpPreference -ExclusionPath` / `Set-MpPreference -DisableRealtimeMonitoring` | ปิด/ข้าม Defender |
| `Get-Process lsass`, `rundll32 comsvcs.dll MiniDump` | dump หน่วยความจำ lsass |
| พ่อของ powershell คือ `winword`/`excel`/`wmiprvse`/`w3wp` | เอกสาร/WMI/เว็บเซิร์ฟเวอร์สั่ง shell |

**ถอด base64 เพื่ออ่าน (ฝั่งป้องกัน, ในเครื่องที่ปลอดภัย):**
```powershell
[Text.Encoding]::Unicode.GetString([Convert]::FromBase64String('<ข้อความ base64>'))
```
หรือบน Linux: `echo '<base64>' | base64 -d | iconv -f UTF-16LE -t UTF-8` — **อ่านเท่านั้น ไม่รัน** (ในแล็บ: `SQBFAFgA...` ถอดได้ขึ้นต้นเป็น `IEX (...)`)

## การบันทึก (สิ่งที่ Blue Team ต้องเปิด)
| การตั้งค่า | ได้อะไร |
|---|---|
| **Module logging** | event 4103 รายละเอียดการใช้ cmdlet |
| **Script Block Logging** | **event 4104** เนื้อโค้ดจริงที่รัน แม้ถูกถอดรหัสแล้ว (มีค่ามาก) |
| **Transcription** | ไฟล์บันทึกอินพุต/เอาต์พุตของ session |
| **Command line ใน 4688** | ต้องเปิดนโยบาย "Include command line in process creation events" |
| **Sysmon** event 1 | process + command line + hash + parent |
ตั้งค่าผ่าน **Group Policy** (บท A5-04): Administrative Templates → Windows Components → Windows PowerShell

## แนวป้องกัน
- ใช้ **PowerShell 5.1+ / 7** และถอด PowerShell 2.0 (ไม่มี logging) · **Constrained Language Mode** + **AppLocker/WDAC** บนเครื่องที่ไม่ต้องเขียนสคริปต์ · **AMSI** ให้ Defender สแกนสคริปต์ก่อนรัน · ลงลายเซ็นสคริปต์ผู้ดูแล (`AllSigned`) · ใช้ **Just Enough Administration (JEA)** จำกัดคำสั่งที่ผู้ดูแลเรียกได้ · เก็บ log ไปเครื่องกลาง

## ลองทำ
- **ในแอป (Lab A5-L01):** หา event 4688 ในไฟล์ แล้วอ่านบรรทัด Detail — อ่านแฟล็กที่น่าสงสัยให้ครบ (`-nop -w hidden -enc`)
- **บน Windows VM:** รัน `Get-Process | Get-Member`, `Get-Help Get-WinEvent -Examples`; ถอด base64 ตัวอย่างที่คุณเขียนเองด้วย `[Convert]::ToBase64String([Text.Encoding]::Unicode.GetBytes('Write-Host hi'))` แล้วถอดกลับ

## ทดสอบตัวเอง
1. PowerShell ต่างจาก Bash ตรงจุดสำคัญ — **เฉลย** ส่งออบเจ็กต์ผ่านท่อ ไม่ใช่ข้อความ
2. Execution policy ป้องกันมัลแวร์ได้ไหม — **เฉลย** ไม่ ข้ามได้ง่าย ไม่ใช่ขอบเขตความปลอดภัย
3. `-nop -w hidden -enc` บอกอะไร — **เฉลย** ไม่โหลดโปรไฟล์ ซ่อนหน้าต่าง คำสั่งถูกเข้ารหัส → ต้องสงสัย
4. event 4104 คืออะไร — **เฉลย** เนื้อโค้ด PowerShell ที่รันจริง (script block logging)
5. ทำไม "living off the land" ตรวจยาก — **เฉลย** ใช้เครื่องมือที่มีในระบบ ไม่มีไฟล์มัลแวร์ให้ AV จับ
