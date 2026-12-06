---
id: B2-05
title: รวม log ศูนย์กลาง (rsyslog, Filebeat)
minutes: 35
sources:
  - "เขียนโดยผู้เขียนหลักสูตรจากความรู้ทั่วไปและเอกสารของ rsyslog, systemd-journal-remote, Elastic Filebeat ตัวอย่างค่าตั้งเป็นแนวทาง ต้องทดสอบใน VM ของคุณเอง ผมไม่ได้ติดตั้งหรือรันบนเครื่องคุณ"
glossary:
  - { en: "log forwarding", say: "ล็อก ฟอร์เวิร์ดดิง", th: "การส่ง log จากเครื่องต้นทางไปเก็บที่ส่วนกลาง", ex: "Enable log forwarding." }
  - { en: "syslog", say: "ซิสล็อก", th: "มาตรฐานโปรโตคอลและรูปแบบ log ของยูนิกซ์", ex: "Send syslog over TCP." }
  - { en: "facility / severity", say: "เฟซิลิตี / เซเวอริตี", th: "หมวดที่มาและระดับความรุนแรงของ syslog", ex: "auth facility, warning severity." }
  - { en: "parsing", say: "พาร์สซิง", th: "แยกข้อความ log ออกเป็นฟิลด์", ex: "Parse the message into fields." }
  - { en: "normalization", say: "นอร์มัลไลเซชัน", th: "จัดฟิลด์จากหลายแหล่งให้ชื่อเหมือนกัน", ex: "Normalize the source IP field." }
  - { en: "buffering / queue", say: "บัฟเฟอริง / คิว", th: "พักข้อมูลไว้เมื่อปลายทางรับไม่ได้", ex: "Queue logs when the server is down." }
  - { en: "TLS", say: "ทีแอลเอส", th: "การเข้ารหัสการส่งข้อมูลระหว่างเครื่อง", ex: "Forward logs over TLS." }
---

> ตัวอย่างทั้งหมดทดลองใน **VM 2 เครื่องของคุณ** (เครื่องส่ง + เครื่องรับ) ตั้งผิดอาจส่ง log ไปผิดที่ ผมไม่ได้รันกับระบบจริง

## ปัญหา: log กระจัดกระจายและอยู่ในเครื่องที่อาจถูกยึด

ถ้ามี 20 เซิร์ฟเวอร์ การ SSH เข้าไป `grep` ทีละเครื่องไม่ทัน และเมื่อเครื่องใดถูกยึด ผู้โจมตีลบ log ในเครื่องนั้นได้ (B2-07) **การรวมศูนย์** แก้ทั้งสองข้อ: ค้นที่เดียว เรียง timeline ข้ามเครื่อง และมีสำเนานอกเครื่องที่ถูกยึด

## สถาปัตยกรรมพื้นฐาน

```
[เครื่องต้นทาง: app, sshd, nginx, auditd]
        │  agent/forwarder (rsyslog, Filebeat, journald-remote)
        ▼   (TLS)
[ตัวรวม (collector): รับ + คิว + parse]
        ▼
[ที่เก็บและค้นหา: Elasticsearch/OpenSearch, Loki, Splunk, หรือไฟล์ + grep]
        ▼
[การแจ้งเตือน / dashboard / SIEM (B6)]
```
ระดับเริ่มต้น (ฟรี เหมาะแล็บ): **rsyslog ส่งผ่าน TCP/TLS ไปเครื่องกลางที่เก็บเป็นไฟล์แยกตามเครื่อง** แล้วใช้ grep/awk/Workbench วิเคราะห์ ระดับถัดไป: ELK/OpenSearch/Graylog/Loki ให้ค้นเร็วและมี dashboard

## syslog: รูปแบบและ facility/severity

ทุกข้อความ syslog มี **facility** (ที่มา: `auth`, `authpriv`, `kern`, `daemon`, `local0`-`local7`) และ **severity** (0 emerg ... 3 err, 4 warning, 5 notice, 6 info, 7 debug) กฎใน rsyslog เลือกตามคู่นี้ เช่น `auth,authpriv.*` = ทุกระดับของการยืนยันตัวตน

## ตั้งค่า rsyslog (ตัวอย่าง)

### เครื่องส่ง: `/etc/rsyslog.d/90-forward.conf`
```
# ส่ง auth และ kern (และ local6 ที่แอปใช้) ไปเครื่องกลางผ่าน TCP; @@ = TCP, @ = UDP
auth,authpriv.*   action(type="omfwd" target="10.0.0.200" port="514" protocol="tcp"
                         action.resumeRetryCount="-1"
                         queue.type="LinkedList" queue.filename="fwdq" queue.maxDiskSpace="500m"
                         queue.saveOnShutdown="on")
```
- `action.resumeRetryCount="-1"` + คิวบนดิสก์ = ถ้าเครื่องกลางล่ม log ถูกพักไว้และส่งต่อเมื่อกลับมา (ไม่หาย)
- **UDP ไม่รับประกันการส่งถึง ไม่ควรใช้กับ log ความปลอดภัย** ใช้ TCP และเข้ารหัสด้วย TLS (`StreamDriver` เป็น `gtls` + ใบรับรอง) ข้ามเครือข่ายที่ไม่เชื่อถือ

### เครื่องรับ: `/etc/rsyslog.d/10-receive.conf`
```
module(load="imtcp")
input(type="imtcp" port="514")
template(name="PerHost" type="string" string="/var/log/central/%HOSTNAME%/%PROGRAMNAME%.log")
*.* action(type="omfile" dynaFile="PerHost")
```
- จำกัดไฟร์วอลล์ให้รับพอร์ต 514 เฉพาะจากเครื่องที่รู้จัก (B1-05) · สิทธิ์ไฟล์ log ให้ root/กลุ่มวิเคราะห์เท่านั้น
- ตรวจไวยากรณ์ก่อนรีสตาร์ท: `sudo rsyslogd -N1` แล้ว `sudo systemctl restart rsyslog`
- ทดสอบ: ที่เครื่องส่ง `logger -p auth.warning "test from $(hostname)"` แล้วดูไฟล์ในเครื่องรับ

## ส่งไฟล์ log ของแอป (Filebeat / ตัวติดตามไฟล์)

บริการอย่าง nginx/แอปของคุณเขียนไฟล์เอง ใช้ forwarder ที่ "ตามไฟล์" (tail) ส่งต่อ ตัวอย่าง `filebeat.yml` (แนวคิด):
```yaml
filebeat.inputs:
  - type: filestream
    id: nginx-access
    paths: ["/var/log/nginx/access.log"]
    fields: { source_app: nginx, env: lab }
output.logstash:                 # หรือ output.elasticsearch
  hosts: ["10.0.0.200:5044"]
  ssl.certificate_authorities: ["/etc/filebeat/ca.crt"]
```
Filebeat เก็บ **ตำแหน่งที่อ่านถึง** (registry) จึงส่งต่อจากจุดเดิมเมื่อรีสตาร์ท มี module สำเร็จรูปสำหรับ nginx, auditd, system ที่ parse ให้ · ทางเลือก: Fluent Bit (เบา), Vector, Promtail (Loki), Windows: Winlogbeat / Windows Event Forwarding (B7)

## systemd journal
`journalctl` เก็บแบบไบนารี ถ้าต้องส่ง: ให้ rsyslog อ่านจาก journal (`imjournal`) หรือใช้ `systemd-journal-upload`/`journal-remote` · ตรวจว่าเก็บถาวร (`Storage=persistent` ใน `/etc/systemd/journald.conf`) ไม่ใช่หายตอนรีบูต

## Parse และ normalize: ทำให้ค้นข้ามแหล่งได้

ข้อความดิบ `Failed password for root from 203.0.113.50 port 51122` ค้นด้วย regex ได้ แต่ถ้า **แยกเป็นฟิลด์** `event=ssh_failed user=root src_ip=203.0.113.50 dst_port=22` จะค้น/รวมสถิติ/เชื่อมข้ามแหล่งง่ายมาก (เช่นค้น `src_ip=203.0.113.50` ทั้ง ssh, web, firewall ในครั้งเดียว) หลักการ **normalization**: ใช้ชื่อฟิลด์เดียวกัน (`src_ip`, `user`, `dst_port`, `action`, `timestamp` แบบ UTC) ทุกแหล่ง หลายระบบมีมาตรฐานชื่อฟิลด์ (เช่น Elastic Common Schema) ให้ยึดตามแทนคิดเอง
เครื่องมือ parse: Grok (Logstash), ingest pipeline (Elasticsearch), `rsyslog mmnormalize`, regex ใน Vector/Fluent Bit เก็บ **ข้อความดิบต้นฉบับไว้ด้วยเสมอ** (หลักฐาน) และเก็บฟิลด์ที่ parse เพิ่ม

## ข้อควรระวังที่พลาดบ่อย

- **ความลับของการส่ง:** log มีชื่อผู้ใช้ IP และบางครั้งข้อมูลอ่อนไหว → TLS + จำกัดผู้เข้าถึงที่เก็บกลาง
- **เครื่องรับกลายเป็นเป้าหมายใหญ่:** ยึดมันได้ = ลบหลักฐานทั้งองค์กร → harden เข้ม, แยกสิทธิ์, สำรอง/เก็บแบบ append-only, จำกัดผู้ดูแล (B1)
- **เวลา:** ทุกเครื่องซิงก์ NTP และเก็บ timestamp ต้นทาง ไม่ใช่เวลาที่ได้รับ
- **ปริมาณและต้นทุน:** ประมาณ GB ต่อวัน × วัน retention; กรอง noise ที่ต้นทาง (เช่นไม่ส่ง health check) แต่ **อย่ากรองสิ่งที่อาจเป็นหลักฐาน** (auth, sudo, audit)
- **ตรวจว่ายังส่งอยู่:** แจ้งเตือนเมื่อเครื่องต้นทางเงียบเกินกำหนด (heartbeat) — เงียบ = ผู้โจมตีปิด forwarder หรือเครื่องล่ม
- **ล็อกที่แอปเขียน:** ให้แอปเขียนเป็น JSON ต่อบรรทัด (structured logging) parse ง่ายกว่า regex ชุดใหญ่ (B8)

## มุมมอง Security
- **Blue:** รวมศูนย์ + ส่งออกทันที + เครื่องกลางแข็งแรง = ผู้โจมตีลบร่องรอยในเครื่องที่ยึดได้ แต่ไม่ได้ลบสำเนาที่ส่งออกไปแล้ว
- **Red (lab ตัวเอง):** ผู้โจมตีที่ฉลาดจะหยุด forwarder ก่อนทำกิจกรรมสำคัญ ดังนั้นฝั่งป้องกันต้องเฝ้า "การหยุดส่ง" ด้วย

## ลองทำ (VM 2 เครื่อง)
1. ตั้ง rsyslog ส่ง auth ไปเครื่องกลาง ทดสอบด้วย `logger -p auth.warning "hello"` และลอง SSH ผิดรหัสเพื่อดูว่า log ไปถึงเครื่องกลาง
2. หยุดเครื่องกลาง 2 นาที ส่งข้อความหลายอัน แล้วเปิดเครื่องกลาง ดูว่าข้อความที่พักไว้มาถึงครบไหม
3. เขียนตารางแมปฟิลด์ของ 3 แหล่ง (auth.log, nginx, ufw) เป็นชื่อฟิลด์กลาง `timestamp, src_ip, user, action`

## ทดสอบตัวเอง
1. เหตุใดควรส่ง log ออกจากเครื่องต้นทาง — **เฉลย** ผู้โจมตีที่ยึดเครื่องลบ log ในเครื่องได้ สำเนาส่วนกลางยังอยู่ และค้นข้ามเครื่องได้
2. ทำไมไม่ใช้ UDP กับ log ความปลอดภัย — **เฉลย** ไม่รับประกันการส่งถึง ข้อความอาจหาย
3. normalization ทำเพื่ออะไร — **เฉลย** ให้ฟิลด์ชื่อเดียวกันทุกแหล่ง ค้นและเชื่อมข้ามแหล่งได้
4. ทำไมต้องมี heartbeat — **เฉลย** ตรวจว่าเครื่องต้นทางยังส่ง ถ้าเงียบอาจถูกปิด forwarder
5. ทำไมเครื่องรวม log ต้องแข็งแรงเป็นพิเศษ — **เฉลย** เป็นเป้าสำคัญ ยึดแล้วลบหลักฐานทั้งองค์กรได้
