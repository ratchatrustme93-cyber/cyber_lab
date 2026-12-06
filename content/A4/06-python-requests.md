---
id: A4-06
title: Python — requests และการเรียก API
minutes: 30
lab: A3-L01
sources:
  - "Python for Security and Networking (3rd ed.), Python for Cybersecurity (Wiley), Black Hat Python (2nd ed.) ส่วน HTTP/requests · บท A3-06 (HTTP)"
  - "ตัวอย่างโค้ดใช้เซิร์ฟเวอร์จำลองในเครื่อง (http.server) เพื่อไม่ยิงบริการจริง · แนวปฏิบัติ API key/rate limit เป็นของผู้เขียนหลักสูตร"
glossary:
  - { en: "API", say: "เอพีไอ", th: "ช่องทางให้โปรแกรมคุยกับโปรแกรม", ex: "Call the threat intel API." }
  - { en: "endpoint", say: "เอ็นด์พอยต์", th: "URL หนึ่งของ API", ex: "The endpoint returns JSON." }
  - { en: "JSON", say: "เจสัน", th: "รูปแบบข้อมูลข้อความแบบคีย์-ค่า", ex: "Parse the JSON response." }
  - { en: "API key / token", say: "เอพีไอ คีย์", th: "รหัสลับยืนยันตัวตนเวลาเรียก API", ex: "Never commit the API key." }
  - { en: "rate limit", say: "เรท ลิมิต", th: "ขีดจำกัดจำนวนคำขอต่อช่วงเวลา", ex: "Respect the rate limit." }
  - { en: "status code", say: "สเตตัส โค้ด", th: "ตัวเลขผลของ HTTP", ex: "429 means too many requests." }
  - { en: "enrichment", say: "เอนริชเมนต์", th: "การเพิ่มข้อมูลบริบทให้ IOC", ex: "Enrich the IP with reputation data." }
---

## ทำไมต้องเรียก API

งาน SOC ส่วนใหญ่คือ "เอาข้อมูลหนึ่งไปถามอีกที่" — IP นี้มีชื่อเสียงไหม, ไฟล์ hash นี้เป็นมัลแวร์ไหม, ผู้ใช้นี้อยู่กลุ่มอะไร, เปิด ticket อัตโนมัติ **API** (ผ่าน HTTP + JSON ตามที่เรียนในบท A3-06) ทำให้สคริปต์ทำสิ่งเหล่านี้แทนคนได้ เรียกว่า **enrichment** และ **automation**

## ติดตั้งและใช้ requests

```bash
python3 -m venv .venv && source .venv/bin/activate
pip install requests
```
```python
import requests

r = requests.get("http://127.0.0.1:8000/ioc/198.51.100.7", timeout=5)   # timeout เสมอ!
print(r.status_code)          # 200
print(r.headers["Content-Type"])
data = r.json()               # แปลง JSON → dict
print(data["verdict"])
```
| ส่วน | ใช้ทำอะไร |
|---|---|
| `requests.get(url, params={...}, headers={...}, timeout=5)` | ขอข้อมูล (`params` ต่อ query string ให้ และ encode ถูกต้อง) |
| `requests.post(url, json={...})` | ส่ง JSON (ตั้ง Content-Type ให้เอง) · `data={...}` = ฟอร์ม |
| `r.status_code`, `r.ok`, `r.raise_for_status()` | ตรวจผล (ถ้า 4xx/5xx → exception) |
| `r.text`, `r.json()`, `r.content` | เนื้อหาเป็นข้อความ / JSON / ไบต์ |
| `requests.Session()` | ใช้ซ้ำการเชื่อมต่อ+cookie+header ร่วมกัน |

## เซิร์ฟเวอร์จำลองของตัวเอง (ไม่ยิงใครจริง)

เพื่อหัดโดยไม่เสี่ยงและไม่ใช้โควตาบริการจริง ทำ "threat-intel API ปลอม" เองใน Python:
```python
# mock_ioc.py — API จำลอง (รันเฉพาะ loopback)
import json
from http.server import BaseHTTPRequestHandler, HTTPServer

BAD = {"198.51.100.7": {"verdict": "malicious", "tags": ["scanner", "webshell"]},
       "203.0.113.9":  {"verdict": "suspicious", "tags": ["tor-exit"]}}

class H(BaseHTTPRequestHandler):
    def do_GET(self):
        if self.headers.get("X-Api-Key") != "lab-key-123":
            return self._send(401, {"error": "missing or bad api key"})
        parts = self.path.strip("/").split("/")
        if len(parts) == 2 and parts[0] == "ioc":
            return self._send(200, BAD.get(parts[1], {"verdict": "unknown", "tags": []}))
        self._send(404, {"error": "not found"})
    def _send(self, code, obj):
        body = json.dumps(obj).encode()
        self.send_response(code)
        self.send_header("Content-Type", "application/json")
        self.send_header("Content-Length", str(len(body)))
        self.end_headers(); self.wfile.write(body)
    def log_message(self, *a): pass

HTTPServer(("127.0.0.1", 8000), H).serve_forever()
```
(คีย์ `lab-key-123` เป็นของจำลอง ไม่ใช่ความลับจริง) รันในเทอร์มินัล 1 แล้ว `curl -H 'X-Api-Key: lab-key-123' http://127.0.0.1:8000/ioc/198.51.100.7` ในเทอร์มินัล 2 (ใช้ `curl -i` ดู header; ลองไม่ใส่คีย์ได้ 401 — ตรงกับบท A3-06)

## ไคลเอนต์ enrichment ที่ใช้งานได้จริง

```python
#!/usr/bin/env python3
"""enrich.py — เติมข้อมูลชื่อเสียงให้ IP จากไฟล์ (หนึ่ง IP ต่อบรรทัด)"""
import os, sys, time, ipaddress
import requests

BASE = os.environ.get("IOC_BASE", "http://127.0.0.1:8000")
KEY = os.environ.get("IOC_API_KEY")           # อ่านจากสภาพแวดล้อม ไม่ใส่ในโค้ด
if not KEY:
    sys.exit("ตั้งค่า IOC_API_KEY ก่อน (export IOC_API_KEY=lab-key-123)")

def lookup(ip: str, session: requests.Session) -> dict:
    ipaddress.ip_address(ip)                  # ตรวจรูปแบบก่อนส่ง (กันอินพุตแปลกๆ ไปอยู่ใน URL)
    last = {"verdict": "error", "tags": ["rate limited"]}
    for attempt in range(3):
        try:
            r = session.get(f"{BASE}/ioc/{ip}", headers={"X-Api-Key": KEY}, timeout=5)
        except requests.RequestException as e:
            time.sleep(2 ** attempt)           # exponential backoff
            last = {"verdict": "error", "tags": [str(e)[:60]]}
            continue
        if r.status_code == 429:               # เกิน rate limit → รอแล้วลองใหม่
            time.sleep(int(r.headers.get("Retry-After", 2)))
            continue
        if r.ok:
            return r.json()
        return {"verdict": "error", "tags": [f"HTTP {r.status_code}"]}
    return last

def main():
    with requests.Session() as s, open(sys.argv[1]) as f:
        for ip in (ln.strip() for ln in f if ln.strip()):
            try:
                res = lookup(ip, s)
            except ValueError:
                print(f"{ip:18s} ข้าม (ไม่ใช่ IP)"); continue
            print(f"{ip:18s} {res['verdict']:11s} {','.join(res['tags'])}")
            time.sleep(0.2)                    # สุภาพกับ API (จำกัดอัตราเอง)

if __name__ == "__main__":
    main()
```
รัน: `printf '198.51.100.7\n203.0.113.9\n192.0.2.44\n' > ips.txt; IOC_API_KEY=lab-key-123 python3 enrich.py ips.txt`

## แนวปฏิบัติที่ต้องทำเป็นนิสัย

| เรื่อง | ทำ | เหตุผล |
|---|---|---|
| `timeout=` | ใส่ทุกคำขอ | ไม่ตั้งไว้ requests รอได้ไม่สิ้นสุด สคริปต์ค้างทั้งระบบ |
| ตรวจสถานะ | `raise_for_status()` / ดู `status_code` | อย่าสมมุติว่าสำเร็จ |
| **ความลับ** | API key ใน environment variable / secrets manager / ไฟล์ 600 | **ห้ามฝังในโค้ดและห้าม commit เข้า git** (บอทสแกน GitHub หาคีย์รั่วตลอดเวลา) |
| **rate limit** | จำกัดอัตราตัวเอง, ตอบ 429 ด้วย backoff | เคารพข้อกำหนด ไม่ถูกแบน |
| **ข้อมูลไม่น่าเชื่อ** | ตรวจโครงสร้าง JSON ก่อนใช้ (`res.get("verdict")`) | API ที่ล้มหรือถูกยึดอาจส่งอะไรก็ได้ |
| **TLS** | อย่าปิด `verify=` | ปิดแล้วถูก MITM ได้ (ปิดได้เฉพาะ lab ของตัวเอง และรู้ว่าทำไม) |
| **ข้อมูลที่ส่งออก** | อย่าส่งข้อมูลลูกค้า/ภายในไปบริการภายนอกโดยไม่ตรวจนโยบาย | การส่ง IP/hash ภายในไป API สาธารณะเปิดเผยว่าคุณกำลังสืบอะไร (OPSEC) และบางข้อมูลเป็นข้อมูลส่วนบุคคล |
| **URL จากผู้ใช้** | ห้ามให้ผู้ใช้กำหนดปลายทางที่เซิร์ฟเวอร์ของคุณจะไปเรียก | ช่องโหว่ **SSRF** ให้ผู้โจมตีใช้เซิร์ฟเวอร์คุณเรียกระบบภายใน |
| **ไม่ log ความลับ** | ระวังตอนพิมพ์ header/คำขอ | key รั่วลง log |

> เรียกบริการสาธารณะจริง (เช่น บริการชื่อเสียง IP/hash) ให้สมัครบัญชีของตัวเอง อ่านข้อกำหนด/โควตา ทำตามนั้น และอย่าใส่ key ของคุณลงในข้อความแชท/ไฟล์ที่แชร์

## รูปแบบข้อมูลที่เจอบ่อย
```python
import json
body = json.dumps({"ip": "198.51.100.7", "reason": "scanner"})   # dict → ข้อความ JSON
obj = json.loads(body)                                            # ข้อความ → dict
page = 1
while True:                                                      # API แบ่งหน้า (pagination)
    r = requests.get(url, params={"page": page}, timeout=5); r.raise_for_status()
    items = r.json()["items"]
    if not items: break
    ...; page += 1
```

## มุมมอง Security
- **Blue:** ใช้ API ทำ enrichment (ชื่อเสียง IP/โดเมน/hash), เปิด ticket, บล็อก IP ที่ firewall (ผ่าน API ของ firewall), ดึงรายชื่อผู้ใช้ — **ทุกคำสั่งที่ "เปลี่ยนแปลงระบบ" ผ่าน API ต้องมีการยืนยันและบันทึก** (บทบาท SOAR ในโมดูล B6)
- **การโจมตีฝั่ง API:** key รั่ว, ไม่มี rate limit (brute force), authorization ผิด (IDOR), ข้อมูลเกิน (excessive data exposure) — เรียนในโมดูล B8/C2 ตอนนี้ให้เก็บแนวคิด "เรียก API อย่างเป็นผู้ใหญ่"
- **Red (lab ตัวเอง):** requests ใช้เขียนตัวทดสอบเว็บของตัวเอง (เช่นยิง login ผิดซ้ำ ๆ กับแอป lab เพื่อดูว่า lockout ทำงานไหม — เหมือนที่ระบบ login ของแอปนี้มี lockout 5 ครั้ง)

## ลองทำ
1. รัน `mock_ioc.py` และ `enrich.py` กับ `ips.txt` ให้ได้ผลครบ 3 บรรทัด
2. ลองไม่ตั้ง `IOC_API_KEY` และลองใส่คีย์ผิด สังเกตพฤติกรรม (401)
3. ใส่ IP ที่ผิดรูปแบบ (`999.1.1.1`) ในไฟล์ ดูว่าสคริปต์ข้ามอย่างเรียบร้อย
4. ปรับให้เขียนผลเป็น CSV (`csv.writer`) สำหรับเปิดในสเปรดชีต

## ทดสอบตัวเอง
1. ทำไมต้องใส่ `timeout` — **เฉลย** ไม่ใส่ อาจรอไม่สิ้นสุด สคริปต์ค้าง
2. API key ควรเก็บที่ไหน — **เฉลย** environment variable / secrets manager / ไฟล์สิทธิ์ 600 ไม่ใช่ในโค้ดหรือ git
3. HTTP 429 หมายถึง — **เฉลย** เรียกถี่เกิน (rate limit) ควรรอแล้วลองใหม่
4. SSRF คืออะไร — **เฉลย** ผู้โจมตีใช้เซิร์ฟเวอร์ของเราไปเรียก URL ที่เขากำหนด (เช่น ระบบภายใน)
5. ทำไมต้องระวังข้อมูลที่ส่งไป API สาธารณะ — **เฉลย** อาจรั่วข้อมูลภายใน/ข้อมูลส่วนบุคคล และเปิดเผยว่าเรากำลังสืบเรื่องอะไร
