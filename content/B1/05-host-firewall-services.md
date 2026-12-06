---
id: B1-05
title: Firewall ฝั่ง host และปิด service ที่ไม่ใช้
minutes: 35
sources:
  - "Mastering Linux Security and Hardening, 3rd Edition (Packt, 2023) บทที่ 4-5 (firewalld, nftables, ufw, iptables) · เขียนใหม่ด้วยถ้อยคำของผู้เขียนหลักสูตร ต่อยอด A3-08 · ข้อควรระวังเรื่อง Docker กับ ufw เป็นความรู้ทั่วไปของผู้เขียนหลักสูตร"
glossary:
  - { en: "default deny", say: "ดีฟอลต์ ดีนาย", th: "นโยบายเริ่มต้นปฏิเสธทุกอย่าง แล้วอนุญาตเฉพาะที่ระบุ", ex: "Use default deny." }
  - { en: "ingress / egress", say: "อิงเกรส / อีเกรส", th: "ทิศทางเข้า / ออก", ex: "Filter egress traffic too." }
  - { en: "stateful firewall", say: "สเตตฟูล ไฟร์วอลล์", th: "ไฟร์วอลล์ที่จำสถานะการเชื่อมต่อ", ex: "A stateful firewall allows replies." }
  - { en: "rate limiting", say: "เรต ลิมิตติง", th: "จำกัดจำนวนการเชื่อมต่อต่อเวลา", ex: "Rate limit SSH." }
  - { en: "nftables", say: "เอ็นเอฟเทเบิลส์", th: "ระบบไฟร์วอลล์รุ่นใหม่ของเคอร์เนลที่แทน iptables", ex: "nftables replaces iptables." }
  - { en: "listening port", say: "ลิสเซนนิง พอร์ต", th: "พอร์ตที่โปรแกรมเปิดรอรับการเชื่อมต่อ", ex: "List listening ports." }
  - { en: "egress filtering", say: "อีเกรส ฟิลเตอริง", th: "จำกัดการเชื่อมต่อขาออกของเครื่อง", ex: "Egress filtering blocks reverse shells." }
---

> ไฟร์วอลล์ผิดอาจตัด SSH ที่คุณใช้อยู่ทันที ทดลองใน **VM**, ตั้ง **อนุญาต SSH ก่อนเปิดใช้เสมอ** และมีทางเข้าสำรอง (console) ผมไม่ได้รันคำสั่ง root บนเครื่องคุณ ต่อยอดจาก A3-08 (ufw/iptables ในเทอร์มินัลจำลอง)

## หลักคิด: ไฟร์วอลล์ฝั่ง host คือชั้นสุดท้ายของเครื่อง

ไฟร์วอลล์ที่ขอบเครือข่ายปกป้องจากภายนอก แต่ **ไฟร์วอลล์บนเครื่องเอง** ช่วยเมื่อ: ขอบหลุด, ผู้โจมตีอยู่ในเครือข่ายเดียวกันแล้ว, หรือบริการเปิดผิดพอร์ต โมเดลที่ใช้: **default deny** ขาเข้า → อนุญาตเฉพาะที่ต้องใช้ · ขาออก: ค่อยๆ จำกัด (egress filtering)

เชื่อมกับ B1-01: ทุกพอร์ตที่ฟังต้องมีเหตุผล — ปิดบริการก่อน แล้วค่อยกันด้วยไฟร์วอลล์ซ้ำอีกชั้น

## ค้นหาว่าอะไรกำลังฟังอยู่ (ทำก่อนตั้งกฎ)

```bash
sudo ss -tulpn                       # TCP/UDP ที่ฟัง พร้อมโปรเซสเจ้าของ
sudo ss -tulpn | awk 'NR==1 || $5 !~ /^(127\.|\[::1\])/'     # ดูเฉพาะที่ไม่ได้ผูก localhost
sudo lsof -i -P -n | grep LISTEN
systemctl list-units --type=service --state=running
```
อ่านผล: คอลัมน์ Local Address: `127.0.0.1:5432` = ฟังเฉพาะในเครื่อง (ปลอดภัยกว่า) · `0.0.0.0:3306` หรือ `*:3306` = ฟังทุกอินเทอร์เฟซ → ฐานข้อมูลเปิดสู่เครือข่าย (ปัญหา ถ้าไม่ได้ตั้งใจ) · ถ้าเห็นพอร์ตแปลกที่โปรเซสชื่อแปลก/อยู่ใน `/tmp` → เหมือนแล็บ A3-L01 (ตรวจ persistence)
จัดการบริการ: `sudo systemctl disable --now cups avahi-daemon` (ตัวอย่างที่มักไม่ต้องใช้บนเซิร์ฟเวอร์) หรือแก้ config ให้ผูก `127.0.0.1` (เช่น `bind-address` ของ MySQL, `listen_addresses` ของ PostgreSQL)

## เครื่องมือไฟร์วอลล์บนลีนุกซ์

| ชั้น | ตัวอย่าง | หมายเหตุ |
|---|---|---|
| เคอร์เนล | **nftables** (รุ่นใหม่), iptables (เก่า; ปัจจุบันมักเป็น nft ใต้ฝา) | หัวใจจริง |
| ตัวจัดการง่าย | **ufw** (Ubuntu/Debian), **firewalld** (RHEL/AlmaLinux) | อ่านง่าย เหมาะเครื่องเดี่ยว |
| ศูนย์กลาง | Ansible/ระบบจัดการคอนฟิก | ใช้เมื่อหลายเครื่อง |
อย่าเปิดหลายตัวพร้อมกันที่แย่งกันจัดการกฎ เลือกตัวเดียวต่อเครื่อง

## ตัวอย่างด้วย ufw (Ubuntu)

```bash
sudo ufw status verbose                       # ตรวจก่อน
sudo ufw default deny incoming
sudo ufw default allow outgoing               # (ขั้นต้น) แล้วค่อยเข้มขึ้นภายหลัง
sudo ufw allow from 192.168.56.0/24 to any port 22 proto tcp     # SSH เฉพาะวงที่เชื่อถือ
sudo ufw limit 22/tcp                         # หรือ: อนุญาต SSH พร้อม rate limit (ผิดบ่อยถูกบล็อกชั่วคราว)
sudo ufw allow 443/tcp comment 'web https'
sudo ufw logging medium
sudo ufw enable                               # เปิดหลังแน่ใจว่าอนุญาต SSH แล้ว
sudo ufw status numbered                      # ดูพร้อมเลขกฎ ใช้ลบ: ufw delete 3
```
ถ้าต้องการบันทึกการถูกปฏิเสธ: `/var/log/ufw.log` (หรือ journald) ใช้ดูสแกน: `grep "UFW BLOCK" /var/log/ufw.log | awk '{print $12}' | sort | uniq -c | sort -rn | head` (ฟิลด์เปลี่ยนตามรูปแบบ — ตรวจรูปแบบก่อน)

## ตัวอย่างด้วย firewalld (RHEL/AlmaLinux)

```bash
sudo firewall-cmd --state
sudo firewall-cmd --get-active-zones
sudo firewall-cmd --zone=public --list-all
sudo firewall-cmd --permanent --zone=public --add-service=https
sudo firewall-cmd --permanent --zone=public --remove-service=cockpit        # ปิดสิ่งที่ไม่ใช้
sudo firewall-cmd --permanent --add-rich-rule='rule family="ipv4" source address="192.168.56.0/24" service name="ssh" accept'
sudo firewall-cmd --reload
```
แนวคิด **zone**: จัดกลุ่มอินเทอร์เฟซตามความเชื่อถือ (public, internal, dmz, drop) แล้วผูกกฎกับ zone · `--permanent` เก็บถาวร ต้อง `--reload` ใช้

## nftables: ของจริงที่อยู่ใต้ฝา (ภาพรวม)

```bash
sudo nft list ruleset
```
โครง: **table → chain → rule** เช่นตาราง `inet filter` มี chain `input` (นโยบาย drop) มีกฎ `ct state established,related accept`, `iif lo accept`, `tcp dport 22 accept` ข้อดีของ nftables: ชุดกฎเดียวรองรับ IPv4+IPv6, ใช้ **set** รวมรายการ IP จำนวนมากได้เร็ว · ไฟล์ตั้งค่าถาวร: `/etc/nftables.conf` (ถ้าเปิดใช้ `nftables.service`) — ตรวจกับเอกสาร distro ว่าเครื่องคุณใช้ตัวใดจริง

## Egress filtering: ลดความเสียหายเมื่อถูกยึด

ขาออกเปิดหมด = มัลแวร์โทรกลับ C2/reverse shell (A3-09) ได้ง่าย แนวทาง: เครื่องเซิร์ฟเวอร์ปกติต้องออกไปที่ใดบ้าง (DNS, NTP, อัปเดต, ฐานข้อมูล) อนุญาตเฉพาะนั้น เช่น `sudo ufw default deny outgoing` แล้วอนุญาต `53`, `123`, `443` ไปยังปลายทางที่จำเป็น (ทดสอบเข้มข้น เพราะอาจทำให้อัปเดต/ติดตั้งพัง) — ผลที่เห็นในแล็บ A3-L01 กฎ `fwBlocks` คือบล็อกขาออกไป IP ผู้โจมตี

## ข้อควรระวังจริงที่พลาดบ่อย

- **Docker ข้ามกฎ ufw:** Docker แก้ iptables/nft เอง การ `-p 8080:80` เปิดพอร์ตสู่ภายนอกแม้ ufw ปิด ให้ผูก `127.0.0.1:8080:80` หรือจัดการผ่านโซ่ `DOCKER-USER` (A8-03)
- **IPv6:** ลืมตั้งกฎ IPv6 ทำให้ปิดแต่ v4 ส่วน v6 เปิดโล่ง (ufw ตั้ง `IPV6=yes` ใน `/etc/default/ufw`)
- **กฎลำดับ:** ไฟร์วอลล์ตรวจตามลำดับ กฎ allow กว้างๆ ก่อนกฎ deny ที่ละเอียดจะทำให้ deny ไม่ทำงาน
- **ล็อกตัวเอง:** ใช้ `at now + 5 minutes <<< "ufw disable"` เป็นตาข่ายนิรภัยขณะทดสอบ (ยกเลิกเมื่อมั่นใจ) หรือทดลองบน VM ที่เข้า console ได้
- **ไฟร์วอลล์ไม่แก้ช่องโหว่ของแอป:** พอร์ต 443 ที่เปิดอยู่ยังโดน SQLi ได้ — ไฟร์วอลล์เป็นชั้นหนึ่งเท่านั้น

## ตรวจสอบด้วยการสแกนตัวเอง

จากเครื่องอื่นในวงแล็บ (ไม่ใช่เครื่องผู้อื่น): `nmap -sT -p- <IP ของ VM>` (เฉพาะแล็บของคุณ) แล้วเทียบกับ `ss -tulpn` ในเครื่อง — ต้องเห็นเฉพาะพอร์ตที่ตั้งใจเปิด ถ้าเห็นเกิน แปลว่าไฟร์วอลล์ไม่ทำงานตามที่คิด (เช่นกรณี Docker ข้างบน) · ฝึก nmap เพิ่มในโมดูล C1

## มุมมอง Security
- **Blue:** default deny + allowlist ต้นทางสำหรับ SSH + egress จำกัด + log การบล็อก + สแกนตรวจตัวเองเป็นรอบ
- **Red (lab ตัวเอง):** ผู้โจมตีสำรวจพอร์ตเปิดเป็นอย่างแรก เห็นกฎของคุณคือการเห็นว่าอะไรถูกปล่อยผ่านและอะไรไม่

## ลองทำ (ใน VM)
1. `ss -tulpn` จดทุกพอร์ต ระบุเจ้าของและเหตุผล ปิดอันที่ไม่ต้องใช้
2. ตั้ง ufw: default deny incoming, allow SSH เฉพาะวงแล็บ, allow 443 แล้ว `ufw status verbose`
3. จากเครื่องอื่นในวงแล็บรัน `nmap -p 1-1000 <IP VM>` เทียบกับสิ่งที่ตั้งใจ
4. ลอง `ufw default deny outgoing` ทดสอบว่า `apt update` พัง แล้วเปิดเฉพาะที่จำเป็น (เรียนรู้ว่าทำไม egress จึงยาก)

## ทดสอบตัวเอง
1. default deny คืออะไร — **เฉลย** ปฏิเสธทุกอย่างตามค่าเริ่มต้น แล้วอนุญาตเฉพาะที่ระบุ
2. `127.0.0.1:5432` ต่างจาก `0.0.0.0:5432` อย่างไร — **เฉลย** แรกฟังเฉพาะในเครื่อง ส่วนหลังฟังทุกอินเทอร์เฟซ เปิดสู่เครือข่าย
3. ทำไม Docker อาจข้ามกฎ ufw — **เฉลย** Docker จัดการ iptables/nft เอง ทำให้พอร์ตที่ publish เปิดแม้ ufw ปิด
4. egress filtering ช่วยอะไร — **เฉลย** ลดความสามารถของมัลแวร์ในการเรียก C2/reverse shell ออกไป
5. ไฟร์วอลล์ปกป้องจาก SQL injection ได้ไหม — **เฉลย** ไม่ พอร์ตที่อนุญาตยังเป็นช่องโจมตีแอปได้
