---
id: B3-02
title: IDS/IPS — Suricata และ Snort
minutes: 30
sources:
  - "เขียนโดยผู้เขียนหลักสูตรจากความรู้ทั่วไปและเอกสารของ Suricata/Snort · ผมไม่ได้ติดตั้งหรือรัน Suricata บนเครื่องคุณ (ตรวจแล้วว่าไม่มี) ค่าตั้งและผลลัพธ์เป็นแนวทางที่ต้องทดสอบใน VM ของคุณเอง · ต่อยอด B2-04"
glossary:
  - { en: "IDS", say: "ไอดีเอส", th: "Intrusion Detection System ระบบตรวจจับการบุกรุก (แจ้งเตือนอย่างเดียว)", ex: "The IDS raised an alert." }
  - { en: "IPS", say: "ไอพีเอส", th: "Intrusion Prevention System ระบบป้องกัน (บล็อกได้)", ex: "The IPS blocked the packet." }
  - { en: "signature-based", say: "ซิกเนเจอร์-เบส", th: "ตรวจจับด้วยแพทเทิร์นของการโจมตีที่รู้จัก", ex: "Signature-based detection misses new attacks." }
  - { en: "anomaly-based", say: "อโนมาลี-เบส", th: "ตรวจจับจากความผิดปกติเทียบกับปกติ", ex: "Anomaly-based tools learn a baseline." }
  - { en: "false positive / negative", say: "ฟอลส์ โพสิทีฟ / เนกาทีฟ", th: "แจ้งผิด / พลาดไม่แจ้ง", ex: "Tune rules to reduce false positives." }
  - { en: "SPAN / TAP", say: "สแปน / แท็ป", th: "การทำสำเนาทราฟฟิกจากสวิตช์/สายไปให้เครื่องตรวจ", ex: "Mirror the traffic to the sensor with a SPAN port." }
  - { en: "EVE JSON", say: "อีฟ เจสัน", th: "ไฟล์ผลลัพธ์รูปแบบ JSON ของ Suricata", ex: "Read eve.json for alerts." }
---

> ติดตั้ง/ทดลองใน **VM** และตรวจเฉพาะทราฟฟิกของแล็บคุณ การดักทราฟฟิกของผู้อื่นโดยไม่ได้รับอนุญาตผิดกฎหมาย (A8-01) ผมไม่ได้ติดตั้ง Suricata บนเครื่องคุณ

## IDS ต่างจากไฟร์วอลล์อย่างไร

ไฟร์วอลล์ตัดสินจาก **ที่อยู่/พอร์ต/สถานะ** (ชั้น 3-4) ส่วน **IDS/IPS** อ่าน **เนื้อหาของแพ็กเก็ต** (deep packet inspection ชั้น 7) แล้วเทียบกับกฎ เช่น "คำขอ HTTP ที่มีสตริง `UNION SELECT`" หรือ "SMB handshake แบบที่ใช้ exploit รุ่นหนึ่ง" ผ่านพอร์ต 443 ที่ไฟร์วอลล์อนุญาตก็ถูกจับได้ (ถ้าไม่เข้ารหัส)

| | **IDS** | **IPS** |
|---|---|---|
| ตำแหน่ง | ข้างทาง (รับสำเนาทราฟฟิกจาก SPAN/TAP) | **ในเส้นทาง** (inline) |
| ทำอะไร | แจ้งเตือน/บันทึก | แจ้งเตือน **และ drop/reject** |
| ความเสี่ยง | พลาดไม่บล็อก | **false positive = บล็อกผู้ใช้จริง/ระบบล่ม** |
| เหมาะ | เริ่มต้น เรียนรู้ ปรับแต่ง | หลังกฎนิ่งแล้ว เฉพาะกฎความมั่นใจสูง |
Suricata ทำได้ทั้งสองโหมด (IDS ผ่าน AF_PACKET/pcap, IPS ผ่าน NFQUEUE/AF_PACKET inline) · Snort (เวอร์ชัน 3) เป็นอีกตัวหลัก · ทั้งคู่ใช้รูปแบบกฎคล้ายกัน

## วิธีตรวจจับ

- **Signature-based:** เทียบกับแพทเทิร์นของการโจมตีที่รู้จัก แม่นยำสูงเมื่อกฎดี แต่ **ไม่เห็นของใหม่/ที่ถูกดัดแปลง**
- **Anomaly/behavior-based:** เรียนรู้ค่าปกติแล้วแจ้งสิ่งผิดปกติ จับของใหม่ได้ แต่ false positive สูง ต้องปรับ
- **Protocol analysis:** ตรวจว่าโปรโตคอลถูกใช้ผิดมาตรฐาน (เช่น HTTP บนพอร์ต 53)
- **Reputation/IOC:** จับคู่กับ IP/โดเมนอันตราย (B4)
- ข้อจำกัดใหญ่: **ทราฟฟิกที่เข้ารหัส (TLS)** IDS อ่านเนื้อหาไม่ได้ ตรวจได้เพียง metadata (SNI, ใบรับรอง, JA3/JA4 fingerprint, ขนาด/จังหวะ) หรือต้องถอดรหัสที่จุดสิ้นสุด (TLS inspection มีประเด็นความเป็นส่วนตัวและกฎหมาย)

## ติดตั้งและตั้งค่าเบื้องต้น (Ubuntu VM)

```bash
sudo apt install suricata
sudo suricata --build-info | head          # ตรวจเวอร์ชัน/ความสามารถ
sudo nano /etc/suricata/suricata.yaml
```
ค่าที่ต้องตั้ง (ชื่อคีย์ตามเวอร์ชัน 6-7):
- `vars: address-groups: HOME_NET: "[192.168.56.0/24]"` — **กำหนดเครือข่ายที่ปกป้อง** (ผิดตรงนี้ กฎจำนวนมากไม่ทำงานเลย)
- `af-packet: - interface: eth1` — อินเทอร์เฟซที่รับทราฟฟิก (ที่เห็นทราฟฟิกจริง เช่นพอร์ต mirror/บริดจ์)
- `outputs: eve-log: enabled: yes` — ผลลัพธ์ JSON ที่ `/var/log/suricata/eve.json` (ส่งเข้า SIEM B6)
- กฎ: `suricata-update` ดาวน์โหลดกฎ **Emerging Threats Open** (ฟรี) ไปที่ `/var/lib/suricata/rules/suricata.rules`
```bash
sudo suricata-update                       # อัปเดตกฎ
sudo suricata -T -c /etc/suricata/suricata.yaml -v    # ทดสอบไฟล์ตั้งค่าและกฎ
sudo systemctl enable --now suricata
sudo tail -f /var/log/suricata/fast.log    # การแจ้งเตือนแบบบรรทัดเดียว
```
ทดสอบทราฟฟิกจากไฟล์ pcap (ปลอดภัย ทำซ้ำได้): `sudo suricata -r sample.pcap -l /tmp/suri-out` แล้วอ่าน `/tmp/suri-out/fast.log` (ใช้ pcap ที่คุณสร้างจากแล็บเอง ด้วย `tcpdump -w`)

## อ่านการแจ้งเตือน

`fast.log` ตัวอย่างรูปแบบ:
```
12/05/2026-03:12:44.123456  [**] [1:2100498:7] GPL ATTACK_RESPONSE id check returned root [**] [Classification: Potentially Bad Traffic] [Priority: 2] {TCP} 10.0.0.20:80 -> 203.0.113.50:51200
```
แยกส่วน: เวลา · `[gid:sid:rev]` (**sid** = รหัสกฎที่ใช้อ้างอิง/ปิด) · ข้อความกฎ · classification · priority · โปรโตคอล · ต้นทาง → ปลายทาง
`eve.json` มีรายละเอียดมากกว่า (ค้นด้วย `jq`):
```bash
jq -c 'select(.event_type=="alert") | {t:.timestamp, sig:.alert.signature, sid:.alert.signature_id, src:.src_ip, dst:.dest_ip, sev:.alert.severity}' /var/log/suricata/eve.json | head
jq -r 'select(.event_type=="alert") | .alert.signature' /var/log/suricata/eve.json | sort | uniq -c | sort -rn | head    # กฎที่ดังบ่อยสุด
```
นอกจาก alert ยังมี `event_type` อื่นที่ให้ metadata ค้นย้อนหลัง: `dns`, `http`, `tls` (SNI, ใบรับรอง), `flow`, `fileinfo` — มีค่ามากสำหรับ forensics แม้ไม่มีการแจ้งเตือน (ใช้ตรวจ beaconing/ DNS ใน B2-04 และ B3-05)

## ปรับแต่ง (tuning) — งานจริงของ IDS

IDS ที่ปล่อยค่าเริ่มต้นจะท่วมด้วยการแจ้งเตือนจนไม่มีใครอ่าน วงจรที่ใช้:
1. **รันโหมด IDS ก่อน** 1-2 สัปดาห์ เก็บการแจ้งเตือน
2. จัดกลุ่มตาม sid ดูตัวที่ดังสุด: อะไรเป็นทราฟฟิกปกติของเรา (false positive) → **ปิด/ลดระดับ/ยกเว้นเฉพาะ IP** (`threshold.config`, `suppress gen_id 1, sig_id 2100498, track by_src, ip 10.0.0.5`) ไม่ปิดทั้งกลุ่ม
3. ตัวที่เป็นการโจมตีจริงและความมั่นใจสูง → เป็นตัวเลือกยกขึ้น **drop** (IPS)
4. ปิดกฎของบริการที่เราไม่มี (ไม่มี Windows? ปิดกฎ SMB เก่าที่ไม่เกี่ยว ลดภาระ)
5. บันทึกเหตุผลของทุกการเปลี่ยน และรีวิวทุกเดือน (กฎอัปเดตตลอด)
ตัวชี้วัดสุขภาพ: จำนวนการแจ้งเตือนต่อวัน, สัดส่วนที่ตรวจแล้วเป็นจริง (precision), เวลาเฉลี่ยในการตอบ, drop rate ของแพ็กเก็ต (CPU ไม่พอ = พลาดทราฟฟิก, ดู `stats.log`)

## วางตำแหน่งเซนเซอร์

- **ขอบเครือข่าย (หลังไฟร์วอลล์):** เห็นสิ่งที่ผ่านเข้ามาและออกไป
- **ระหว่างโซนภายใน** (B3-01): เห็น lateral movement ซึ่งมีค่ามากกว่ามองแต่ขอบ
- **หน้าเซิร์ฟเวอร์สำคัญ/DMZ**
- วิธีรับทราฟฟิก: SPAN/mirror port บนสวิตช์, network TAP, หรือบริดจ์ inline (IPS) · บนคลาวด์ใช้ traffic mirroring ของผู้ให้บริการ
- ระวังเรื่อง **ความเป็นส่วนตัวและกฎหมาย** (PDPA): ทราฟฟิกมีข้อมูลบุคคล จำกัดผู้เข้าถึง เก็บเท่าที่จำเป็น และแจ้งนโยบายองค์กร

## IDS ไม่ใช่เวทมนตร์
- ผู้โจมตีหลบด้วยการเข้ารหัส การแยกส่วน (fragmentation) การเปลี่ยนรูป payload — IDS มีตัวช่วย normalize แต่ไม่ครบ
- การแจ้งเตือน ≠ การถูกเจาะ: ต้องตรวจสอบกับ log เครื่องปลายทาง (ตอบสนองได้ผลหรือไม่: เซิร์ฟเวอร์ตอบ 200 หรือ 404?)
- เป็น **ชั้นหนึ่งของ defense in depth** ร่วมกับไฟร์วอลล์ EDR และ log (B2)

## มุมมอง Security
- **Blue:** IDS ที่ปรับแต่งดีให้ "สายตา" บนเครือข่ายที่ไม่มี agent เช่น IoT, เครื่องเก่า · ใช้ metadata (dns/http/tls) เป็นหลักฐานย้อนหลัง
- **Red (lab ตัวเอง):** รัน `nmap`/เครื่องมือทดสอบกับ lab ของคุณขณะเปิด Suricata แล้วดูว่ากฎใดดังและอะไรหลุด → ข้อมูลสำหรับปรับกฎ (D2)

## ลองทำ (VM)
1. ติดตั้ง Suricata ตั้ง `HOME_NET` และ interface แล้ว `suricata-update` + `suricata -T`
2. จาก VM อื่นในแล็บเดียวกันรัน `nmap -sV <IP เป้าหมายในแล็บ>` แล้วดู `fast.log`
3. ใช้ `jq` นับกฎที่ดังบ่อยสุด และตัดสินใจว่าอันไหนควร suppress เพราะอะไร
4. จับทราฟฟิกด้วย `sudo tcpdump -i eth1 -w /tmp/t.pcap -c 500` แล้วให้ Suricata อ่านไฟล์นั้น

## ทดสอบตัวเอง
1. IDS ต่างจาก IPS อย่างไร — **เฉลย** IDS แจ้งเตือนอย่างเดียว (อยู่ข้างทาง) IPS อยู่ในเส้นทางและบล็อกได้
2. ทำไม IPS เสี่ยงกว่า — **เฉลย** false positive จะบล็อกทราฟฟิกจริง/ระบบล่ม
3. เหตุที่ต้องตั้ง HOME_NET ให้ถูก — **เฉลย** กฎจำนวนมากอ้างอิงตัวแปรนี้ ผิดแล้วกฎไม่ทำงานตามที่คิด
4. ข้อจำกัดเรื่อง TLS — **เฉลย** อ่านเนื้อหาที่เข้ารหัสไม่ได้ เห็นเพียง metadata เช่น SNI ใบรับรอง
5. กระบวนการ tuning คืออะไร — **เฉลย** รันแบบ IDS เก็บการแจ้งเตือน จัดกลุ่มตาม sid ปิด/ยกเว้น false positive ยกกฎมั่นใจสูงเป็น drop แล้วรีวิวสม่ำเสมอ
