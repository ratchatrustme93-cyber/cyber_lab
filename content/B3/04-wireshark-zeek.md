---
id: B3-04
title: วิเคราะห์ traffic ด้วย Wireshark และ Zeek
minutes: 35
sources:
  - "เขียนโดยผู้เขียนหลักสูตรจากเอกสารของ Wireshark/tshark และ Zeek · tcpdump และ Wireshark พบบนเครื่องผู้เขียน แต่ผมไม่ได้เปิดการจับแพ็กเก็ตใดๆ บนเครือข่ายของคุณ ตัวอย่างฟิลเตอร์/คำสั่งตรวจกับเอกสาร ต่อยอด A3-03 (tcpdump ในเทอร์มินัลจำลอง) และ B3-02"
glossary:
  - { en: "packet capture (pcap)", say: "แพ็กเก็ต แคปเจอร์", th: "ไฟล์ที่เก็บแพ็กเก็ตดิบจากเครือข่าย", ex: "Open the pcap in Wireshark." }
  - { en: "display filter", say: "ดิสเพลย์ ฟิลเตอร์", th: "ตัวกรองของ Wireshark ที่ใช้กรองหลังจับแล้ว", ex: "Apply the display filter http.request." }
  - { en: "capture filter (BPF)", say: "แคปเจอร์ ฟิลเตอร์", th: "ตัวกรองก่อนจับ (ไวยากรณ์ BPF)", ex: "Use a BPF capture filter to limit the size." }
  - { en: "follow stream", say: "ฟอลโลว์ สตรีม", th: "ดูเนื้อหาการสนทนา TCP ทั้งเส้นต่อกัน", ex: "Follow the TCP stream." }
  - { en: "Zeek", say: "ซีก", th: "เครื่องมือวิเคราะห์เครือข่ายที่สร้าง log เชิงโปรโตคอลจากทราฟฟิก", ex: "Zeek writes conn.log and dns.log." }
  - { en: "conn.log", say: "คอนน์ ล็อก", th: "log สรุปทุกการเชื่อมต่อของ Zeek", ex: "Start from conn.log." }
  - { en: "TLS handshake", say: "ทีแอลเอส แฮนด์เชก", th: "ขั้นตอนเริ่มต้นของการเชื่อมต่อแบบเข้ารหัส", ex: "The SNI appears in the TLS handshake." }
---

> จับแพ็กเก็ตเฉพาะ **เครือข่ายของแล็บคุณ** (หรือที่ได้รับอนุญาตเป็นลายลักษณ์อักษร) pcap เก็บรหัสผ่านที่ไม่เข้ารหัสและข้อมูลส่วนบุคคลได้ ปฏิบัติกับไฟล์ pcap เหมือนข้อมูลลับ (A8-01)

## สองเครื่องมือ สองบทบาท

| | **Wireshark / tshark** | **Zeek** |
|---|---|---|
| ใช้ทำอะไร | ส่องแพ็กเก็ต **ทีละตัว/สตรีม** เจาะลึกรายเหตุการณ์ | **สรุปเป็น log เชิงโปรโตคอล** ทั้งเครือข่าย ค้นสถิติได้ |
| เหมาะกับ | วิเคราะห์ pcap ที่มีขอบเขตแคบ (หลายสิบ MB) | เฝ้าต่อเนื่อง ย้อนหลังหลายวัน หาแพทเทิร์น |
| ผลลัพธ์ | GUI/ข้อความ | ไฟล์ TSV/JSON (`conn.log`, `dns.log`, `http.log`, `ssl.log`, `files.log`) |
ใช้ร่วมกัน: Zeek บอก **ว่าที่ไหนน่าสงสัย** แล้วดึง pcap ช่วงนั้นมาเปิดใน Wireshark

## จับแพ็กเก็ต

```bash
sudo tcpdump -i eth1 -w /tmp/lab.pcap                      # จับทั้งหมด (กด Ctrl+C หยุด)
sudo tcpdump -i eth1 -w /tmp/web.pcap 'tcp port 80 or tcp port 443' -c 2000   # capture filter (BPF) จำกัดชนิด/จำนวน
sudo tcpdump -i eth1 -nn 'host 10.0.0.31 and not port 22' -c 50   # ดูสดบนจอ ไม่แปลงชื่อ (-nn)
sudo tcpdump -r /tmp/lab.pcap -nn 'dst port 53' | head     # อ่านไฟล์ที่จับไว้
```
- **Capture filter (BPF)** ใช้ตอนจับ กรองไม่ให้ไฟล์ใหญ่เกินจำเป็น (`host`, `net`, `port`, `tcp/udp`, `and/or/not`) · ตั้งค่าผิดจะ **ไม่เห็นสิ่งที่ต้องการ** และกู้คืนไม่ได้ ระวังตอนเตรียม
- `-s 0`/ค่าเริ่มต้นรุ่นใหม่จับทั้งแพ็กเก็ต · `-C 100 -W 10` หมุนไฟล์ 100 MB × 10 (จับต่อเนื่อง)
- จับที่ไหน: ที่เครื่องปลายทาง หรือที่ SPAN/TAP (B3-02) · ต้องสิทธิ์ root (หรือ capability) จึงทำใน VM แล็บเท่านั้น
- ข้อมูลส่วนตัว: จำกัดสิทธิ์ไฟล์ (600) ลบเมื่อใช้เสร็จ ตามนโยบาย

## Wireshark: ฟิลเตอร์ที่ใช้ทุกวัน

**Display filter** (ใช้หลังจับ ไวยากรณ์ต่างจาก BPF):
| เป้าหมาย | ฟิลเตอร์ |
|---|---|
| ทราฟฟิกของ IP หนึ่ง | `ip.addr == 10.0.0.31` |
| เฉพาะ HTTP request | `http.request` |
| POST ทั้งหมด | `http.request.method == "POST"` |
| URI มีสตริง | `http.request.uri contains "/admin"` |
| DNS query | `dns.qry.name contains "evil"` |
| DNS ที่ตอบ NXDOMAIN | `dns.flags.rcode == 3` |
| TLS handshake (ดู SNI) | `tls.handshake.type == 1` แล้วดู `tls.handshake.extensions_server_name` |
| การเชื่อมต่อเริ่มต้น (SYN) | `tcp.flags.syn == 1 && tcp.flags.ack == 0` |
| การรีเซ็ต/ปฏิเสธ | `tcp.flags.reset == 1` |
| ทราฟฟิกที่ไม่ใช่เสียงรบกวน | `!(arp \|\| dns \|\| icmp \|\| mdns)` |
| สัญญาณผิดปกติจาก Wireshark เอง | **Analyze → Expert Information** |
ฟีเจอร์ที่ควรใช้:
- **Statistics → Conversations / Endpoints:** ใครคุยกับใครมากสุด (ตรวจ exfiltration, ผู้ที่ส่งไบต์ผิดปกติ)
- **Statistics → Protocol Hierarchy:** สัดส่วนโปรโตคอล (เห็นโปรโตคอลที่ไม่ควรมี)
- **Follow → TCP Stream:** อ่านบทสนทนาทั้งเส้น (เห็นคำสั่ง/ข้อมูลที่ไม่เข้ารหัส เช่น Telnet/FTP/HTTP)
- **File → Export Objects → HTTP:** ดึงไฟล์ที่ดาวน์โหลดผ่าน HTTP ออกมาตรวจ (วิเคราะห์ในแซนด์บ็อกซ์เท่านั้น! มัลแวร์จริงอาจอยู่ในนั้น)
- **Time Display Format:** เป็น UTC/ตามวันที่ เพื่อทำ timeline (B2-06)
- ถอดรหัส TLS: ต้องมีกุญแจเซสชัน (`SSLKEYLOGFILE` ตั้งที่ฝั่งไคลเอนต์ที่คุณควบคุมในแล็บ) ถ้าไม่มี จะเห็นแค่ metadata

### เวอร์ชันบรรทัดคำสั่ง: tshark
```bash
tshark -r lab.pcap -Y 'dns.flags.response==0' -T fields -e frame.time -e ip.src -e dns.qry.name | head
tshark -r lab.pcap -q -z conv,tcp                  # สรุป conversation TCP
tshark -r lab.pcap -q -z io,phs                    # protocol hierarchy
tshark -r lab.pcap -Y 'http.request' -T fields -e ip.src -e http.host -e http.request.uri
```
(ฟิลด์ตรวจกับ `tshark -G fields | grep ...` ตามเวอร์ชัน)

## Zeek: log ที่ได้ และวิธีอ่าน

Zeek อ่านทราฟฟิกสดหรือ pcap (`zeek -r lab.pcap`) แล้วเขียน log ในโฟลเดอร์ปัจจุบัน แต่ละ log มีคอลัมน์เป็นฟิลด์ ใช้ `zeek-cut` เลือกคอลัมน์:
| log | ใช้ตอบอะไร |
|---|---|
| `conn.log` | **ทุกการเชื่อมต่อ**: เวลา, src/dst, พอร์ต, service, duration, **orig_bytes / resp_bytes**, สถานะ (conn_state) |
| `dns.log` | คำถามและคำตอบ DNS |
| `http.log` | host, uri, method, user_agent, status, ขนาด |
| `ssl.log` | เวอร์ชัน TLS, **SNI (server_name)**, ใบรับรอง, JA3 |
| `files.log` | ไฟล์ที่ส่งผ่านเครือข่าย พร้อมแฮช |
| `notice.log`, `weird.log` | สิ่งผิดปกติที่ Zeek พบเอง |
ตัวอย่าง (บน conn.log):
```bash
cat conn.log | zeek-cut ts id.orig_h id.resp_h id.resp_p proto duration orig_bytes resp_bytes | head
# ผู้ที่ส่งข้อมูลออกมากสุด (exfiltration เบื้องต้น)
cat conn.log | zeek-cut id.orig_h id.resp_h orig_bytes | awk '$3!="-"{s[$1" "$2]+=$3} END{for(k in s) print s[k],k}' | sort -rn | head
# เครื่องที่สแกน: ปลายทางไม่ซ้ำเยอะ
cat conn.log | zeek-cut id.orig_h id.resp_h id.resp_p | sort -u | awk '{c[$1]++} END{for(i in c) if(c[i]>100) print c[i],i}'
```
**เหตุที่ Zeek ดี:** มันแปลงทราฟฟิกเป็น "เหตุการณ์ที่มนุษย์อ่านได้" ครบทั้งเครือข่าย ใช้เวลาน้อย ประหยัดที่เก็บ (ไม่เก็บ payload) แล้วค้นด้วย grep/awk/SIEM ได้ — เหมาะเป็นแหล่ง log ของ B2/B6 และใช้ **ล่าภัยคุกคาม** (D5) ได้มาก

## ขั้นตอนสืบสวนจาก pcap (ตัวอย่างวิธีคิด)

1. **ภาพรวม:** Protocol Hierarchy + Conversations: มีโปรโตคอลอะไร IP ไหนส่งมากสุด
2. **DNS:** `dns.qry.name` มีโดเมนแปลกไหม (B2-04) NXDOMAIN เยอะไหม
3. **HTTP/TLS:** host / SNI ที่ไม่คุ้น, User-Agent แปลก, `POST` ไปที่ไม่เคยเห็น
4. **ตามสตรีมที่สงสัย:** Follow TCP Stream เห็นเนื้อหาไหม ไฟล์ที่ถูกส่ง
5. **สกัด IOC:** IP โดเมน URL แฮชไฟล์ (B4) บันทึก **เวลา** และ **หลักฐานดิบ** (หมายเลขเฟรม)
6. **ตอบ 4 คำถาม:** ใคร (เครื่อง/บัญชี) ทำอะไร เมื่อไร ผลอย่างไร (B2-01) แล้วเขียนรายงาน

## ข้อจำกัดและข้อควรระวัง
- **TLS/QUIC** ทำให้เนื้อหาอ่านไม่ได้ ใช้ metadata: SNI, JA3/JA4, ขนาดและจังหวะแพ็กเก็ต
- จับได้เฉพาะ **สิ่งที่ผ่านจุดที่จับ**: ทราฟฟิกภายใน VLAN เดียวกันอาจไม่ผ่าน SPAN ที่ขอบ
- แพ็กเก็ตหายขณะจับ (CPU/ดิสก์ไม่พอ) → ดูสถิติ dropped; ตั้ง buffer ใหญ่ขึ้น
- ไฟล์ pcap จากผู้อื่น/จากมัลแวร์ **ไม่ใช่ของปลอดภัย** ช่องโหว่ใน parser ของ Wireshark เคยมี เปิดใน VM แยกและอัปเดตโปรแกรมเสมอ
- เวลาในแพ็กเก็ตมาจากเครื่องที่จับ (ซิงก์เวลาด้วย, B2-06)

## มุมมอง Security
- **Blue:** pcap เป็นหลักฐานที่ "เห็นความจริง" สูงสุด แต่แพงที่เก็บ → ใช้ Zeek เป็นหลักต่อเนื่อง และจับ pcap เต็มเมื่อต้องสืบสวน
- **Red (lab ตัวเอง):** จับทราฟฟิกของเครื่องมือที่คุณใช้ใน lab แล้วดูว่า "ฝั่งป้องกันเห็นอะไร" (User-Agent, จังหวะ, พอร์ต) — พื้นฐานของการเข้าใจว่าเหตุใด C2 ต้องพรางตัว (C8)

## ลองทำ
1. ใน VM จับทราฟฟิกด้วย tcpdump ขณะ `curl http://<เว็บแล็บ>/` และ `dig example.test @<DNS แล็บ>` แล้วเปิดใน Wireshark ตั้งฟิลเตอร์ `http.request || dns`
2. ใช้ Follow TCP Stream กับ HTTP แล้วเทียบกับ HTTPS ว่าต่างกันอย่างไร
3. (ถ้าติดตั้ง Zeek) `zeek -r lab.pcap` แล้วเปิด `conn.log` หาการเชื่อมต่อที่ใช้เวลานาน/ไบต์มาก
4. เขียนรายการขั้นตอน 6 ข้อสืบสวน pcap ใหม่ด้วยคำของคุณ

## ทดสอบตัวเอง
1. capture filter ต่างจาก display filter อย่างไร — **เฉลย** capture (BPF) กรองก่อนจับ จำกัดข้อมูลที่เก็บ; display กรองหลังจับในโปรแกรม
2. Zeek ต่างจาก Wireshark อย่างไร — **เฉลย** Zeek สรุปเป็น log เชิงโปรโตคอลทั้งเครือข่ายต่อเนื่อง Wireshark เจาะแพ็กเก็ตทีละตัว
3. ฟิลด์ใดใน conn.log ช่วยดู exfiltration — **เฉลย** orig_bytes/resp_bytes กับ duration ต่อคู่ IP
4. ทำไมไม่ควรเปิด pcap ที่มาจากมัลแวร์บนเครื่องหลัก — **เฉลย** อาจมีไฟล์/เพย์โหลดอันตรายและ parser อาจมีช่องโหว่ ใช้ VM แยก
5. เมื่อทราฟฟิกเข้ารหัสยังตรวจอะไรได้ — **เฉลย** metadata เช่น SNI ใบรับรอง JA3 ขนาด/จังหวะ
