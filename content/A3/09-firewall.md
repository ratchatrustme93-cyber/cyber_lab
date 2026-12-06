---
id: A3-09
title: Firewall พื้นฐาน — iptables / nftables / ufw
minutes: 25
lab: A3-L01
sources:
  - "How Linux Works (3rd ed.) หัวข้อ 10.7 Network Security (firewall, iptables, หลักการ), 9.x (routes), บทที่ 10 (servers)"
  - "ufw/iptables/nftables, นโยบาย default deny, egress filtering เป็นการต่อยอดของผู้เขียนหลักสูตร (ตรวจกับ man ufw, man iptables ของระบบจริง)"
glossary:
  - { en: "firewall", say: "ไฟร์วอลล์", th: "ระบบกรองแพ็กเก็ตตามกฎ", ex: "The firewall blocks the port." }
  - { en: "rule", say: "รูล", th: "กฎหนึ่งข้อ", ex: "Add a rule." }
  - { en: "chain", say: "เชน", th: "ลำดับกฎของ iptables (INPUT, OUTPUT, FORWARD)", ex: "The INPUT chain." }
  - { en: "policy", say: "พอลิซี", th: "นโยบายเริ่มต้นเมื่อไม่ตรงกฎใด", ex: "The default policy is DROP." }
  - { en: "allow / deny", say: "อัลลาว / ดีไน", th: "อนุญาต / ปฏิเสธ", ex: "Allow SSH, deny the rest." }
  - { en: "ingress / egress", say: "อินเกรส / อีเกรส", th: "ขาเข้า / ขาออก", ex: "Filter egress traffic too." }
  - { en: "stateful", say: "สเตตฟูล", th: "จำสถานะการเชื่อมต่อ", ex: "A stateful firewall tracks connections." }
---

## Firewall คืออะไร

Firewall ตัดสินใจกับ **แต่ละแพ็กเก็ต** ตามกฎ: ผ่าน (ACCEPT/allow), ทิ้งเงียบ (DROP), หรือปฏิเสธพร้อมแจ้ง (REJECT) หนังสือจัดให้อยู่ในหัวข้อ Network Security: ลดพื้นผิวการโจมตีโดยปิดสิ่งที่ไม่ต้องใช้ (จุดที่ต้องบริการรับ-ส่งเท่านั้น)

| การกระทำ | ผู้ส่งเห็น | ใช้เมื่อ |
|---|---|---|
| ACCEPT | ปกติ | อนุญาต |
| **DROP** | **เงียบ → timeout** | ค่าเริ่มต้นแนะนำ (ไม่บอกอะไรผู้สแกน) |
| **REJECT** | `Connection refused` ทันที | เครือข่ายภายในที่อยากให้ผู้ใช้รู้เร็ว |

**Stateful:** firewall สมัยใหม่จำการเชื่อมต่อ (conntrack) จึงอนุญาต "คำตอบของการเชื่อมต่อที่เราเริ่มเอง" (`ESTABLISHED,RELATED`) อัตโนมัติ ต้องเขียนกฎเฉพาะ "ขาเข้าใหม่"

## หลักการออกแบบที่ถูก

1. **Default deny (ปฏิเสธเป็นค่าเริ่มต้น):** ขาเข้าปิดหมดแล้วเปิดเฉพาะที่ต้องการ (SSH จากไอพีผู้ดูแล, 80/443)
2. **Least privilege ของเครือข่าย:** เปิดเท่าที่จำเป็น ระบุต้นทาง (`from 192.168.1.0/24`) ไม่ใช่ "ทั้งโลก"
3. **จำกัดขาออก (egress filtering):** เซิร์ฟเวอร์เว็บไม่จำเป็นต้องออกพอร์ตใดก็ได้ — อนุญาต 53/80/443 ไปปลายทางที่จำเป็น ผู้โจมตีจะต่อ reverse shell ออกพอร์ต 4444 ไม่ได้ **นี่คือสิ่งที่ lab แสดงให้เห็น**
4. **บันทึก (logging)** การถูกปฏิเสธ → ข้อมูลตรวจจับการสแกน
5. จัดการ **IPv6 ด้วย** (กฎ IPv4 อย่างเดียว = IPv6 เปิดโล่ง)
6. **ทดสอบก่อนใช้งานจริงกับ SSH:** อย่าปิดประตูที่ใช้ล็อกอินอยู่ (ล็อกตัวเองออกจากเซิร์ฟเวอร์ระยะไกล)

## โครงสร้าง Linux firewall

| ชั้น | อะไร |
|---|---|
| **netfilter** | ส่วนใน kernel ที่กรองแพ็กเก็ตจริง |
| **iptables** | เครื่องมือ (รุ่นเก่า) เขียนกฎให้ netfilter ประกอบด้วย *table* (filter, nat) และ *chain* |
| **nftables (`nft`)** | รุ่นใหม่แทน iptables |
| **ufw** (Ubuntu) / **firewalld** (RHEL) | หน้ากากใช้ง่ายครอบอีกที |

**Chains ของตาราง filter:** `INPUT` (เข้าสู่เครื่องนี้) · `OUTPUT` (ออกจากเครื่องนี้) · `FORWARD` (ผ่านเครื่องนี้เมื่อเป็น router) กฎอ่านจากบนลงล่าง **ตรงข้อไหนก่อนใช้ข้อนั้น** ถ้าไม่ตรงข้อใด ใช้ policy

## ufw (ใช้ง่ายที่สุด)

```bash
sudo ufw status                          # สถานะ + กฎ  (ถ้า inactive จะไม่แสดงกฎ)
sudo ufw default deny incoming           # นโยบายเริ่มต้น
sudo ufw default allow outgoing
sudo ufw allow 22/tcp                    # เปิด SSH
sudo ufw allow from 192.168.1.0/24 to any port 3306   # ฐานข้อมูลจากวงนี้เท่านั้น
sudo ufw deny from 203.0.113.77          # บล็อก IP
sudo ufw deny out to 198.51.100.99       # บล็อกขาออกไป IP นี้
sudo ufw enable                          # เปิดใช้งาน (กฎมีผลเมื่อ enable เท่านั้น)
sudo ufw delete deny out to 198.51.100.99 # ลบกฎ
sudo ufw status numbered
```
(เทอร์มินัลจำลองรองรับ status | enable | disable | allow PORT | allow/deny from IP | deny out to IP)

## iptables / nftables (ย่อ)

```bash
sudo iptables -L -n -v                    # แสดงกฎ (-n ตัวเลข -v ปริมาณ)
sudo iptables -A INPUT -p tcp --dport 22 -s 192.168.1.0/24 -j ACCEPT
sudo iptables -A INPUT -m state --state ESTABLISHED,RELATED -j ACCEPT
sudo iptables -P INPUT DROP               # policy เริ่มต้น
sudo iptables -A OUTPUT -d 198.51.100.99 -j DROP
sudo nft list ruleset                     # nftables
```
**ระวัง:** กฎ iptables ที่ไม่ได้บันทึกจะหายเมื่อรีบูต (ใช้ `iptables-persistent`/`netfilter-persistent`) และลำดับกฎสำคัญ (ข้อ DROP มาก่อน ACCEPT อาจบล็อกทุกอย่าง)

## ชนิดของ firewall อื่น
| ชนิด | ทำงานชั้น | ตัวอย่าง |
|---|---|---|
| Packet filter / stateful | L3-L4 | iptables, ufw |
| **Next-Gen Firewall (NGFW)** | ถึง L7 (รู้จักแอป/ผู้ใช้/มัลแวร์) | Palo Alto, Fortinet |
| **WAF** | L7 เว็บเท่านั้น (SQLi/XSS) | ModSecurity, Cloudflare |
| Host-based vs Network | ติดที่เครื่อง vs ที่ขอบเครือข่าย | ufw vs appliance |

## มุมมอง Security

### Blue Team
- **ตรวจ:** `sudo ss -tlnp` เทียบกับ `ufw status`: พอร์ตที่รอรับแต่ firewall เปิด = ถูกเปิดสู่โลกจริงๆ ไหม? ฐานข้อมูลที่ `0.0.0.0:3306` ต่อให้ firewall ปิดอยู่ก็ควรผูก `127.0.0.1` (defense in depth)
- **egress:** ปิดขาออกที่ไม่จำเป็น เป็นมาตรการที่ตัดวงจร C2/reverse shell (แต่ผู้โจมตีใช้ 443 ได้ → ต้องใช้ proxy + บัญชีรายชื่อปลายทาง + ตรวจ DNS)
- **การตอบสนองเหตุการณ์:** บล็อก IOC (indicator of compromise) ที่ firewall เป็นการ "กั้น" ชั่วคราว ไม่ใช่การแก้ — ต้องหาและปิดต้นเหตุ (ใน lab ทำทั้ง kill + เอา hosts ออก + บล็อก)
- **logging:** `ufw logging on` แล้วดู `/var/log/ufw.log`; จำนวน `[UFW BLOCK]` จาก IP เดียวไปหลายพอร์ต = สแกน
- **เปลี่ยนกฎต้องมีการควบคุม:** บันทึกผู้แก้ + ตรวจ drift (ผู้โจมตีที่ได้ root จะ `ufw disable`/เปิดช่องหลัง)

### Red Team (lab ตัวเอง)
เรียนรู้ว่ากฎแบบไหนถูกเลี่ยงได้: เชื่อมออกพอร์ตที่อนุญาต (443/53), ใช้โปรโตคอลที่ไม่ถูกกรอง (ICMP/DNS tunnel), ผ่านบริการที่ได้รับอนุญาต (พร็อกซี/คลาวด์) — ดังนั้น firewall คือชั้นหนึ่งไม่ใช่ทั้งหมด

## ลองทำ (Lab A3-L01)
1. `ufw status` (ไม่ sudo) → ข้อความปฏิเสธ แล้ว `sudo ufw status` (inactive)
2. `sudo ufw deny out to 198.51.100.99` แล้ว `sudo ss -tunap` ESTAB หายไหม? (ยังไม่ได้ enable จึงไม่) แล้ว `sudo ufw enable`
3. `ping -c 1 198.51.100.99` ผล, `curl -I http://198.51.100.99/` ผล (timed out = DROP)
4. `sudo iptables -L -n` ดูกฎที่ตรงกัน

## ทดสอบตัวเอง
1. DROP กับ REJECT ต่างกัน — **เฉลย** DROP เงียบ (timeout); REJECT ตอบกลับทันที (refused)
2. ทำไมต้อง default deny — **เฉลย** ลืมเปิดโดยพลาดปลอดภัยกว่าลืมปิด
3. ทำไมควรจำกัดขาออกบนเซิร์ฟเวอร์ — **เฉลย** ตัด reverse shell/C2 และการนำข้อมูลออก
4. `ufw deny` แล้วไม่มีผลเพราะ — **เฉลย** ยังไม่ `ufw enable`
5. firewall เครือข่ายกับ WAF ต่างกัน — **เฉลย** เครือข่ายกรอง IP/พอร์ต (L3-4); WAF กรองเนื้อหาเว็บ (L7)
