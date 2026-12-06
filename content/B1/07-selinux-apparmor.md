---
id: B1-07
title: SELinux และ AppArmor
minutes: 35
sources:
  - "Mastering Linux Security and Hardening, 3rd Edition (Packt, 2023) บทที่ 10 (Implementing Mandatory Access Control with SELinux and AppArmor) และบทที่ 8 (Mastering Discretionary Access Control) · เขียนใหม่ด้วยถ้อยคำของผู้เขียนหลักสูตร ตรวจเพิ่มกับเอกสาร Ubuntu AppArmor และ Red Hat SELinux · ผมรัน aa-status ได้บนเครื่องผู้เขียน (พบคำสั่งอยู่) แต่ไม่ได้ตั้งค่าอะไร"
glossary:
  - { en: "MAC (mandatory access control)", say: "แมค", th: "การควบคุมสิทธิ์แบบบังคับโดยนโยบายระบบ เจ้าของไฟล์เปลี่ยนไม่ได้", ex: "MAC limits even root." }
  - { en: "DAC (discretionary access control)", say: "แดค", th: "การควบคุมสิทธิ์ตามเจ้าของ (rwx ปกติ)", ex: "chmod is DAC." }
  - { en: "AppArmor profile", say: "แอปอาร์เมอร์ โปรไฟล์", th: "ไฟล์นโยบายผูกกับโปรแกรม ระบุไฟล์/สิทธิ์ที่ใช้ได้", ex: "Enforce the nginx profile." }
  - { en: "SELinux context", say: "เอสอีลินุกซ์ คอนเท็กซ์", th: "ป้ายกำกับ (user:role:type:level) ของไฟล์/โปรเซส", ex: "Check the SELinux context with ls -Z." }
  - { en: "enforcing / permissive", say: "เอนฟอร์ซิง / เพอร์มิซซีฟ", th: "บังคับตามนโยบาย / แค่บันทึกไม่บล็อก", ex: "Switch to permissive to debug." }
  - { en: "confinement", say: "คอนไฟน์เมนต์", th: "การจำกัดโปรแกรมให้อยู่ในขอบเขตที่กำหนด", ex: "Confine the service." }
  - { en: "AVC denial", say: "เอวีซี ดีนายอัล", th: "ข้อความที่ SELinux บันทึกเมื่อปฏิเสธการกระทำ", ex: "Check the AVC denials." }
---

> เปลี่ยนโหมด MAC ผิดอาจทำให้บริการไม่ขึ้นหรือเครื่องบูตไม่ได้ ทดลองใน **VM** ผมรัน `aa-status` (พบคำสั่งบนเครื่องผู้เขียน) แต่ไม่ได้เปลี่ยนค่าใดๆ และไม่ได้ทดลอง SELinux (เครื่องนี้ใช้ Ubuntu ซึ่งใช้ AppArmor)

## ปัญหาที่ MAC แก้

สิทธิ์ไฟล์แบบปกติ (rwx/owner/group, A1-02) เรียกว่า **DAC**: เจ้าของไฟล์ตัดสินใจเอง และ **root ข้ามได้ทุกอย่าง** ถ้าเว็บเซิร์ฟเวอร์ (รันเป็น `www-data`) ถูกเจาะ ผู้โจมตีได้สิทธิ์ของ `www-data` ซึ่งอ่านไฟล์ที่ www-data อ่านได้ทั้งหมด และถ้ายกระดับเป็น root ก็ได้ทุกอย่าง
**MAC** เพิ่มชั้นบังคับโดยนโยบายระบบ: ระบุว่า **โปรแกรมนี้** ทำได้เฉพาะอะไร (เข้าไฟล์ใด เปิดพอร์ตอะไร รันอะไร) แม้ถูกยึดหรือรันเป็น root ก็ยังถูกจำกัดด้วยนโยบายของโปรแกรมนั้น → ลดความเสียหายเมื่อบริการหนึ่งถูกเจาะ (เชื่อมแนวคิด least privilege ของ B1-04)

| | **AppArmor** | **SELinux** |
|---|---|---|
| distro หลัก | Ubuntu, Debian, SUSE | RHEL, AlmaLinux, Fedora |
| แนวคิด | โปรไฟล์ผูกกับ **พาธโปรแกรม** | **ป้ายกำกับ (label)** บนไฟล์/โปรเซสทุกตัว กฎบอกว่า label ไหนเข้า label ไหนได้ |
| เรียนรู้ | ง่ายกว่า อ่านโปรไฟล์เป็นข้อความได้ | ซับซ้อนกว่าแต่ละเอียดและทรงพลังกว่า |
| คำสั่งหลัก | `aa-status`, `aa-enforce`, `aa-complain`, `aa-genprof` | `getenforce`, `setenforce`, `ls -Z`, `ausearch -m avc`, `restorecon` |
**คำแนะนำสำคัญ:** อย่า "ปิด" MAC เพื่อแก้ปัญหา — ใช้โหมด permissive/complain หาสาเหตุ แล้วแก้นโยบาย ปิดทิ้ง = เปลี่ยนชั้นป้องกันเป็นศูนย์

## AppArmor (Ubuntu)

```bash
sudo aa-status                        # โปรไฟล์ที่โหลด: enforce / complain และโปรเซสที่ถูกจำกัด
ls /etc/apparmor.d/                   # ไฟล์โปรไฟล์ (ชื่อตามพาธ เช่น usr.sbin.nginx)
sudo aa-enforce /etc/apparmor.d/usr.sbin.nginx      # บังคับ (บล็อก+บันทึก)
sudo aa-complain /etc/apparmor.d/usr.sbin.nginx     # บันทึกอย่างเดียวไม่บล็อก (ใช้ปรับโปรไฟล์)
sudo apparmor_parser -r /etc/apparmor.d/usr.sbin.nginx   # โหลดซ้ำหลังแก้
sudo journalctl -k | grep -i 'apparmor="DENIED"'    # ดูสิ่งที่ถูกปฏิเสธ (หรือ /var/log/kern.log)
```
โปรไฟล์ตัวอย่างโครง (แนวคิด):
```
/usr/sbin/nginx {
  #include <abstractions/base>
  capability net_bind_service,
  /etc/nginx/** r,
  /var/log/nginx/* w,
  /var/www/html/** r,
  deny /etc/shadow r,
  network inet stream,
}
```
อ่าน: nginx อ่าน config และเว็บได้ เขียนได้เฉพาะ log, bind พอร์ตต่ำได้, **ห้ามอ่าน /etc/shadow** แม้ถูกยึด · เขียนโปรไฟล์ด้วย `aa-genprof` / `aa-logprof` (เรียนรู้จากการใช้งานแล้วเสนอกฎ) แล้วตรวจก่อนบังคับ
- Ubuntu มีโปรไฟล์สำเร็จรูปหลายตัว (เช่น cups, snap, ตัวเบราว์เซอร์) ที่ **อยู่ในโหมด enforce อยู่แล้ว** · คอนเทนเนอร์ Docker ก็มีโปรไฟล์ `docker-default`

## SELinux (RHEL/AlmaLinux) — ภาพรวม

```bash
getenforce                  # Enforcing / Permissive / Disabled
sestatus                    # รายละเอียด
sudo setenforce 0           # ชั่วคราว: permissive (ใช้ดีบักเท่านั้น หายหลังรีบูต)
ls -Z /var/www/html         # ดู label ของไฟล์: system_u:object_r:httpd_sys_content_t:s0
ps -eZ | grep httpd         # label ของโปรเซส: system_u:system_r:httpd_t:s0
sudo ausearch -m avc -ts recent       # สิ่งที่ถูกปฏิเสธ (AVC denial)
sudo restorecon -Rv /var/www/html     # คืน label ตามนโยบายเริ่มต้น (แก้ปัญหาไฟล์ที่ย้ายมาแล้ว label ผิด)
getsebool -a | grep httpd             # booleans: สวิตช์เปิด/ปิดพฤติกรรมที่ปรับได้
sudo setsebool -P httpd_can_network_connect on     # -P = ถาวร
```
**อ่าน label:** `user:role:type:level` — ส่วนที่ใช้มากที่สุดคือ **type** (เช่น `httpd_t` โปรเซส, `httpd_sys_content_t` ไฟล์เว็บ) นโยบายบอกว่า `httpd_t` อ่านไฟล์ type ไหนได้ · ปัญหาที่พบบ่อย: ย้ายไฟล์มาโฟลเดอร์ใหม่แล้ว label ผิด (แก้ด้วย `restorecon` หรือ `semanage fcontext`) · เก็บข้อมูลเว็บที่พอร์ตแปลก (ต้อง `semanage port -a -t http_port_t -p tcp 8080`)
**ขั้นตอนแก้ปัญหา SELinux ที่ถูกต้อง:** (1) ดู AVC ใน audit log (`ausearch -m avc`) (2) ใช้ `audit2why` อธิบาย (3) ดูว่าควรแก้ label/boolean/ port (4) ถ้าจำเป็นต้องสร้างโมดูลนโยบายจึงใช้ `audit2allow` — **อย่าสร้างโมดูลอนุญาตทุกอย่างที่ถูกปฏิเสธโดยไม่อ่าน** เพราะจะอนุญาตสิ่งที่ผู้โจมตีทำด้วย · อย่าตั้ง `SELINUX=disabled` ใน `/etc/selinux/config` (เปิดกลับต้อง relabel ทั้งระบบ)

## ผลในโลกจริง
- เว็บถูกเจาะ แต่ตัวแปล PHP/nginx ถูกจำกัดให้ **อ่าน /etc/shadow ไม่ได้ เขียนนอกโฟลเดอร์อัปโหลดไม่ได้ เชื่อมต่อออกไปพอร์ตแปลกไม่ได้** → web shell ในแล็บ A4-L01 ทำอะไรได้น้อยลงมาก
- คอนเทนเนอร์: SELinux/AppArmor + seccomp ลดความเสี่ยง container escape (A8-03)
- ข้อจำกัด: MAC ป้องกันไม่ได้ทุกอย่าง — ช่องโหว่เคอร์เนล, นโยบายหลวม, บริการที่ถูกตั้งเป็น `unconfined`; ต้องทำร่วมกับการอัปเดตและ least privilege

## ตรวจจับ (Blue)
- ข้อความปฏิเสธ (`apparmor="DENIED"`, `type=AVC`) ที่ **ผิดปกติ**: โปรไฟล์ nginx พยายามอ่าน `/etc/shadow` หรือรันเชลล์ = มีการโจมตีกำลังเกิด (เป็นสัญญาณเตือนที่ดีมาก มี false positive น้อย) · ส่งเข้า SIEM (B6)
- ตรวจว่า **ไม่มีใครปิดหรือสลับโหมด**: `getenforce` ไม่ใช่ Enforcing, `aa-status` มีโปรไฟล์ซึ่งเคยเป็น enforce กลายเป็น complain/ไม่โหลด (ใช้ auditd เฝ้า `/etc/selinux/config`, `/etc/apparmor.d/` ด้วย — B1-06)

## มุมมอง Security
- **Blue:** เปิด MAC ไว้เสมอบนเซิร์ฟเวอร์ที่มีบริการเปิดสู่เครือข่าย และเรียนรู้แก้ปัญหาแบบถูกวิธี ไม่ปิดทิ้ง
- **Red (lab ตัวเอง):** การได้ shell ในบริการที่มี MAC เข้มต่างจากเครื่องที่ไม่มีมาก — ต้องหาทางหนีจากขอบเขต (confinement escape) หรือใช้ช่องโหว่เคอร์เนล ซึ่งเป็นข้อมูลที่ฝั่งป้องกันใช้ตัดสินใจเรื่องการอัปเดต

## ลองทำ (ใน VM)
1. Ubuntu: `sudo aa-status` จดจำนวนโปรไฟล์ enforce/complain และโปรเซสที่ถูกจำกัด
2. ตั้งโปรไฟล์ของโปรแกรมทดลองเป็น complain ทำงานปกติแล้วดู `journalctl -k | grep apparmor`
3. (ถ้ามี AlmaLinux VM) `getenforce`, `ls -Z /var/www`, ย้ายไฟล์มาแล้วเกิดปัญหา label แก้ด้วย `restorecon`
4. ตอบ: ถ้า nginx ถูกเจาะแล้วพยายามอ่าน `/etc/shadow` จะเห็นอะไรใน log และถ้ามีโปรไฟล์เข้มจะเกิดอะไร

## ทดสอบตัวเอง
1. DAC กับ MAC ต่างกันอย่างไร — **เฉลย** DAC เจ้าของกำหนดสิทธิ์ (root ข้ามได้) MAC นโยบายระบบบังคับแม้เป็น root
2. เหตุใดไม่ควรปิด SELinux เมื่อบริการมีปัญหา — **เฉลย** ควรใช้ permissive หา AVC แล้วแก้นโยบาย/label การปิดคือเลิกป้องกัน
3. `aa-complain` ต่างจาก `aa-enforce` อย่างไร — **เฉลย** complain แค่บันทึก enforce บล็อกด้วย
4. `restorecon` ใช้เมื่อไร — **เฉลย** label ไฟล์ไม่ตรงนโยบาย เช่น ย้ายไฟล์มาจากที่อื่น
5. ข้อความปฏิเสธจาก MAC ช่วย Blue อย่างไร — **เฉลย** เป็นสัญญาณเตือนการกระทำผิดปกติของโปรแกรมที่ถูกยึด (false positive น้อย)
