---
id: B3-03
title: เขียน rule ตรวจจับของ Suricata
minutes: 35
sources:
  - "เขียนโดยผู้เขียนหลักสูตรจากเอกสารรูปแบบกฎของ Suricata (Suricata Rules documentation) และความรู้ทั่วไป · กฎตัวอย่างเขียนเอง ไม่ได้ทดสอบกับ Suricata จริงบนเครื่องคุณ (ไม่ได้ติดตั้ง) ต้องตรวจด้วย suricata -T ใน VM ก่อนใช้ · ต่อยอด B3-02, B2-03"
glossary:
  - { en: "rule header", say: "รูล เฮดเดอร์", th: "ส่วนหัวของกฎ: action โปรโตคอล ต้นทาง ปลายทาง", ex: "The rule header defines the traffic." }
  - { en: "rule option", say: "รูล ออปชัน", th: "ส่วนในวงเล็บของกฎ: msg, content, sid ฯลฯ", ex: "Add options to match the payload." }
  - { en: "sid", say: "เอสไอดี", th: "Signature ID รหัสประจำกฎ", ex: "Use sid 1000001 for local rules." }
  - { en: "content match", say: "คอนเทนต์ แมตช์", th: "จับสตริง/ไบต์ในข้อมูล", ex: "Match the content UNION SELECT." }
  - { en: "sticky buffer", say: "สติกกี บัฟเฟอร์", th: "ตัวเลือกที่ระบุว่าจะจับในส่วนใดของโปรโตคอล เช่น http.uri", ex: "Use the http.uri sticky buffer." }
  - { en: "PCRE", say: "พีซีอาร์อี", th: "regex แบบ Perl ที่ใช้ในกฎ", ex: "Add a pcre for flexibility." }
  - { en: "threshold", say: "เทรชโฮลด์", th: "จำกัดการแจ้งเตือนตามจำนวน/เวลา", ex: "Alert after 10 hits in 60 seconds." }
---

> กฎด้านล่างเป็นตัวอย่างเพื่อการเรียนรู้ ใช้กับ **ทราฟฟิกของแล็บคุณ** ผมไม่ได้รันกับ Suricata ตรวจรูปแบบด้วย `sudo suricata -T -c /etc/suricata/suricata.yaml` ทุกครั้งหลังแก้

## โครงของกฎ

```
action  proto  src_ip src_port  direction  dst_ip dst_port  (option; option; ...)
```
ตัวอย่าง:
```
alert http $EXTERNAL_NET any -> $HOME_NET any (msg:"LOCAL SQLi union select in URI"; flow:established,to_server; http.uri; content:"union"; nocase; content:"select"; nocase; distance:0; classtype:web-application-attack; sid:1000001; rev:1;)
```
| ส่วน | ความหมาย |
|---|---|
| `alert` | action: `alert` แจ้งเตือน, `drop` (IPS) ทิ้ง, `reject`, `pass` ข้าม |
| `http` | โปรโตคอลชั้นแอป (Suricata รู้จัก http, dns, tls, smb, ssh, ...) หรือ tcp/udp/icmp/ip |
| `$EXTERNAL_NET any -> $HOME_NET any` | ต้นทาง/ปลายทางและพอร์ต (ตัวแปรจาก suricata.yaml) ทิศทาง `->` หรือ `<>` |
| `msg` | ข้อความในการแจ้งเตือน |
| `flow:established,to_server` | เฉพาะการเชื่อมต่อที่ตั้งแล้ว ทิศจากไคลเอนต์ไปเซิร์ฟเวอร์ |
| `http.uri;` | **sticky buffer**: คำสั่ง `content` ถัดไปจะจับเฉพาะ URI |
| `content:"union"; nocase;` | จับสตริง (ไม่สนตัวเล็กใหญ่) |
| `distance:0` | `select` ต้องตามหลัง `union` |
| `classtype` | หมวด (กำหนด priority) |
| `sid:1000001; rev:1;` | รหัสกฎ (1,000,000 ขึ้นไปสำหรับกฎของเราเอง) และเวอร์ชัน |
**ตำแหน่งกฎของเรา:** วางในไฟล์ เช่น `/var/lib/suricata/rules/local.rules` แล้วเพิ่มใน `rule-files:` ของ suricata.yaml ไม่แก้ไฟล์ที่ `suricata-update` จัดการ (จะถูกทับ)

## หลักการเขียนกฎที่ดี

1. **จับเฉพาะส่วน** ที่ต้องการด้วย sticky buffer (`http.uri`, `http.method`, `http.header`, `http.user_agent`, `http.request_body`, `dns.query`, `tls.sni`, `file.data`) ไม่ใช่จับทั้งแพ็กเก็ต (แม่นกว่า เร็วกว่า)
2. **เริ่มจาก content ที่เฉพาะเจาะจงที่สุด** (fast pattern) เพื่อให้ engine กรองเร็ว
3. **ใช้ `flow`** ระบุทิศทาง/สถานะเสมอ ลดความผิดพลาดมาก
4. **PCRE เป็นทางเลือกสุดท้าย:** ช้ากว่า ใช้คู่กับ content ก่อนกรองเสมอ
5. **คำนึงถึงการเข้ารหัสซ้อน:** URI ถูกแปลงให้ปกติก่อนจับ (Suricata normalize ให้) ส่วน body ที่ base64 ต้องจัดการเพิ่ม
6. **แยก "ความตั้งใจ" ออกจาก "รูปแบบ":** ตั้ง `msg`, `reference`, `metadata` (เช่น MITRE ID) ให้คนอ่านเข้าใจ
7. **ทดสอบกับทราฟฟิกจริง** ทั้งฝั่งโจมตี (ต้องดัง) และฝั่งปกติ (ต้องไม่ดัง)

## ตัวอย่างกฎชุดเล็ก (ต่อยอดจากบท B2)

```
# 1) สแกนเนอร์ที่แสดงตัว (UA ปลอมได้ แต่บอตง่ายๆ ไม่ปลอม)
alert http $EXTERNAL_NET any -> $HOME_NET any (msg:"LOCAL Scanner user-agent sqlmap/nikto"; flow:established,to_server; http.user_agent; content:"sqlmap"; nocase; classtype:web-application-attack; sid:1000002; rev:1;)

# 2) Path traversal
alert http $EXTERNAL_NET any -> $HOME_NET any (msg:"LOCAL Path traversal ../ in URI"; flow:established,to_server; http.uri; content:"../"; classtype:web-application-attack; sid:1000003; rev:1;)

# 3) ไฟล์สคริปต์ถูกเรียกใต้ /uploads/ (webshell, B2-03)
alert http $EXTERNAL_NET any -> $HOME_NET any (msg:"LOCAL Script executed from uploads dir"; flow:established,to_server; http.uri; content:"/uploads/"; startswith; pcre:"/\.(php|phtml|jsp|aspx?)(\?|$)/i"; classtype:web-application-attack; sid:1000004; rev:1;)

# 4) POST login ถี่ (brute force): 10 ครั้ง/60 วินาที ต่อ IP ต้นทาง
alert http $EXTERNAL_NET any -> $HOME_NET any (msg:"LOCAL Login brute force /admin/login"; flow:established,to_server; http.method; content:"POST"; http.uri; content:"/admin/login"; threshold:type threshold, track by_src, count 10, seconds 60; classtype:attempted-admin; sid:1000005; rev:1;)

# 5) DNS ชื่อยาวผิดปกติ (สงสัย tunneling) จับด้วยความยาว
alert dns $HOME_NET any -> any any (msg:"LOCAL Very long DNS query (tunneling?)"; dns.query; bsize:>60; classtype:bad-unknown; sid:1000006; rev:1;)

# 6) TLS ไปโดเมนที่ติดบัญชีดำของเรา
alert tls $HOME_NET any -> $EXTERNAL_NET any (msg:"LOCAL TLS to blocked domain"; tls.sni; content:"evil-update.test"; nocase; classtype:trojan-activity; sid:1000007; rev:1;)

# 7) ทราฟฟิกที่ควรเป็นไปไม่ได้ตาม segmentation (B3-01): ผู้ใช้เปิด SMB ไปเครื่องผู้ใช้อื่น
alert tcp 10.10.10.0/24 any -> 10.10.10.0/24 445 (msg:"LOCAL Client-to-client SMB (lateral movement?)"; flow:to_server; flags:S,12; classtype:policy-violation; sid:1000008; rev:1;)
```
อธิบายบางจุด: `startswith` ผูก content ต้นบัฟเฟอร์ · `bsize:>60` ขนาดบัฟเฟอร์ที่จับอยู่ (dns.query) เกิน 60 ไบต์ · `threshold ... track by_src` นับต่อ IP ต้นทาง (คีย์เวิร์ด `threshold` ระดับกฎยังใช้ได้ แต่เอกสารรุ่นใหม่ชอบ `detection_filter`/threshold.config: ตรวจเอกสารของเวอร์ชันที่ติดตั้ง) · `flags:S,12` จับแพ็กเก็ต SYN (ignore bits สำรอง)
**ข้อควรระวัง:** บางกฎ (เช่น #4, #5) เสี่ยง false positive (login จริงที่ถี่ ชื่อ DNS ยาวของ CDN/อีเมลความปลอดภัย) → ทดสอบ baseline ก่อน

## ทดสอบกฎ (ขั้นตอน)

```bash
echo 'alert http ... sid:1000001; rev:1;)' | sudo tee -a /var/lib/suricata/rules/local.rules
sudo suricata -T -c /etc/suricata/suricata.yaml -v     # ต้องผ่าน ไม่มี error
sudo systemctl reload suricata     # หรือ kill -USR2 (reload rule) ตามเวอร์ชัน
# สร้างทราฟฟิกทดสอบจากเครื่องอื่นในแล็บของคุณ
curl -s "http://<IP เว็บแล็บ>/products?id=1%20UNION%20SELECT%201,2--" -o /dev/null
sudo tail -n5 /var/log/suricata/fast.log
```
ถ้าไม่ดัง: ตรวจ `HOME_NET`, interface ที่เห็นทราฟฟิกจริง, ว่าทราฟฟิกเป็น http ที่ถูกจำแนกถูกไหม (`jq 'select(.event_type=="http")' eve.json`), `suricata -r test.pcap` เพื่อตัดปัญหาเครือข่ายออก · ใช้ `-S custom.rules` โหลดเฉพาะกฎที่ทดสอบ (เร็ว) ได้
**สร้างชุดทดสอบถาวร:** เก็บ pcap ที่ควรดัง (ฝั่งโจมตี) และที่ไม่ควรดัง (ฝั่งปกติ) พร้อมผลคาดหวังใน git ใช้เป็น regression test ทุกครั้งที่แก้กฎ (แนวเดียวกับ detection-as-code ใน B6)

## กฎสำเร็จรูปกับกฎของเรา
ET Open ให้ครอบคลุมกว้าง (มัลแวร์/exploit/นโยบาย) ส่วนกฎของเราเขียนเพื่อ **ลักษณะเฉพาะขององค์กร**: ทราฟฟิกที่ผิดกฎโซน (B3-01), ชื่อบริการภายใน, พฤติกรรมที่เราไม่ต้องการ (เช่น SSH ขาออกจากเซิร์ฟเวอร์เว็บ) · เก็บทุกกฎพร้อมเหตุผลและวันที่แก้ · กฎของเราเองใช้ sid ≥ 1000000 ไม่ชนกับ ET

## มุมมอง Security
- **Blue:** กฎที่ตรวจพฤติกรรม **ที่ไม่ควรเกิด** ในเครือข่ายของเรา (นโยบายโซน) มีค่าสูงและ false positive ต่ำกว่ากฎจับ exploit ทั่วไป
- **Red (lab ตัวเอง):** ลองดัดแปลงคำขอ (เข้ารหัสแบบต่างๆ ตัวพิมพ์ แยกส่วน) ว่ากฎของคุณพลาดตรงไหน — นี่คือวงจร Attack→Detect→Tune ของ D2 และเหตุผลที่ต้องจับ "พฤติกรรม" ไม่ใช่แค่สตริงเดียว

## ลองทำ (VM)
1. ใส่กฎ #2 ใน local.rules ตรวจ `suricata -T` แล้วทดสอบด้วย `curl "http://<IP>/a?f=../../etc/passwd"` (กับเว็บแล็บของคุณ) ดู fast.log
2. เขียนกฎจับ `User-Agent` ว่างเปล่า (หลายบอตทำ) และอธิบายความเสี่ยง false positive
3. เขียนกฎ DNS จับโดเมน TLD ที่องค์กรคุณไม่มีธุรกิจด้วย แล้วคิดว่าจะใช้ allowlist แทนได้ไหม
4. เขียนกฎสำหรับ "เซิร์ฟเวอร์เว็บในโซน DMZ เริ่มการเชื่อมต่อ SSH ออกนอก" (ผิดปกติ ไม่ควรเกิด) แล้วทำชุดทดสอบ pcap

## ทดสอบตัวเอง
1. sticky buffer ใช้ทำอะไร — **เฉลย** กำหนดส่วนของโปรโตคอลที่ content ถัดไปจะจับ เช่น http.uri ทำให้แม่นและเร็ว
2. ทำไมกฎของเราควรมี sid ตั้งแต่ 1,000,000 ขึ้นไป — **เฉลย** ไม่ชนกับชุดกฎของผู้พัฒนา/ET และ suricata-update ไม่ทับ
3. จะทดสอบว่ากฎทำงานอย่างไร — **เฉลย** `suricata -T` ตรวจไวยากรณ์ แล้วส่งทราฟฟิกทดสอบ/ใช้ pcap ดู fast.log และ eve.json
4. เหตุใดกฎ "ไม่ควรเกิดตามนโยบายโซน" ดี — **เฉลย** ทราฟฟิกนั้นผิดปกติโดยนิยาม false positive ต่ำ
5. ทำไมควรเก็บ pcap ทดสอบ — **เฉลย** ใช้เป็น regression test กันกฎเสียเมื่อแก้ และพิสูจน์ว่ากฎจับได้/ไม่จับของปกติ
