---
id: A8-03
title: Docker พื้นฐาน และเครือข่ายแยกวง (isolated)
minutes: 40
sources:
  - "เขียนจากความรู้ทั่วไปของผู้เขียนหลักสูตร (ตรวจกับ Docker Documentation, CIS Docker Benchmark) · Docker 29.x บนเครื่องผู้เขียน ตรวจแล้ว และทดสอบสร้าง/ลบเครือข่าย --internal จริง"
glossary:
  - { en: "container", say: "คอนเทนเนอร์", th: "โปรเซสที่ถูกแยกพื้นที่ให้เหมือนเครื่องเล็กๆ ใช้เคอร์เนลร่วมกับ host", ex: "Run the target as a container." }
  - { en: "image", say: "อิมเมจ", th: "แม่แบบแบบอ่านอย่างเดียวที่ใช้สร้างคอนเทนเนอร์", ex: "Pull the image." }
  - { en: "Docker Compose", say: "ดอกเกอร์ คอมโพส", th: "ไฟล์ YAML กำหนดหลายคอนเทนเนอร์ในที่เดียว", ex: "Define the lab in Compose." }
  - { en: "network namespace", say: "เน็ตเวิร์ก เนมสเปซ", th: "พื้นที่เครือข่ายแยกของแต่ละคอนเทนเนอร์", ex: "Each container has its own namespace." }
  - { en: "capability", say: "เคเพบิลิตี", th: "สิทธิ์ย่อยของ root ในลีนุกซ์ที่แบ่งให้ได้", ex: "Drop all capabilities." }
  - { en: "privileged", say: "พริวิเลจด์", th: "โหมดที่ให้คอนเทนเนอร์สิทธิ์เกือบเท่า host (อันตราย)", ex: "Never run --privileged casually." }
  - { en: "volume / bind mount", say: "วอลลุม / ไบนด์ เมาท์", th: "การเอาโฟลเดอร์จาก host เข้าไปในคอนเทนเนอร์", ex: "Avoid mounting the Docker socket." }
---

> คำสั่งในบทนี้ทดสอบกับ Docker 29.x บนเครื่องผู้เขียน (สร้าง/ตรวจ/ลบเครือข่าย `--internal` สำเร็จ) ส่วนการดึงอิมเมจเป้าหมายให้ทำบนเครื่องคุณ

## Container vs VM
| | VM | Container |
|---|---|---|
| แยกที่ระดับ | ฮาร์ดแวร์เสมือน (เคอร์เนลของตัวเอง) | โปรเซสบนเคอร์เนลเดียวกับ host |
| เริ่มต้น | วินาที-นาที | เสี้ยววินาที |
| ขนาด | GB | MB |
| การแยกด้านความปลอดภัย | **แข็งแรงกว่า** | อ่อนกว่า (ช่องโหว่เคอร์เนล = หลุดได้) |
เหมาะสำหรับแล็บ: **เป้าหมายเว็บเปราะ** (DVWA, Juice Shop), บริการต่างๆ ที่ต้องเปิด-ปิดเร็ว · **ไม่เหมาะ** รันมัลแวร์จริง/เครื่องมือที่ต้องการเคอร์เนลของตน (ใช้ VM)

## คำสั่งพื้นฐาน
```bash
docker version --format '{{.Server.Version}}'     # ตรวจว่า daemon ทำงาน
docker pull <image>                               # ดึงอิมเมจ (เฉพาะจากแหล่งที่เชื่อถือ)
docker run --rm -it <image> sh                    # รันแล้วลบเมื่อออก
docker ps -a                                      # รายการคอนเทนเนอร์
docker logs <ชื่อ>                                # ดู log
docker stop <ชื่อ> && docker rm <ชื่อ>            # หยุดและลบ
docker images                                     # อิมเมจในเครื่อง
docker system prune                               # ล้างของที่ไม่ใช้ (ระวัง อ่านคำเตือน)
```
กลุ่ม `docker` ให้สิทธิ์เทียบเท่า **root บนเครื่อง** (สั่งเมาต์ `/` เข้าคอนเทนเนอร์ได้) → ใส่เฉพาะผู้ที่ไว้ใจ (เหมือนให้ sudo)

## เครือข่ายใน Docker (หัวใจของแล็บปลอดภัย)
| ชนิด | พฤติกรรม |
|---|---|
| `bridge` (ค่าเริ่มต้น) | คอนเทนเนอร์ออกเน็ตได้ผ่าน NAT, เปิดพอร์ตออกด้วย `-p` |
| `--internal` | **เครือข่ายที่ไม่มีทางออกอินเทอร์เน็ต** คอนเทนเนอร์คุยกันเองเท่านั้น |
| `none` | ไม่มีเครือข่ายเลย |
| `host` | ใช้เครือข่ายเดียวกับเครื่อง host (**ไม่แยก** — หลีกเลี่ยง) |
สร้างเครือข่ายแล็บแยก (ทดสอบแล้ว: `Internal=true`, subnet 172.18.0.0/16):
```bash
docker network create --internal cla-lab-net
docker network inspect cla-lab-net --format '{{.Internal}} {{(index .IPAM.Config 0).Subnet}}'
docker network rm cla-lab-net            # ลบเมื่อเลิกใช้
```
**ข้อควรระวังเรื่อง `-p`:** `docker run -p 8080:80` เปิดพอร์ตบน **ทุกอินเทอร์เฟซ** (0.0.0.0) = เครื่องอื่นในเครือข่ายเข้าหาเป้าหมายเปราะของคุณได้ ผูกกับ localhost เสมอ: `-p 127.0.0.1:8080:80` (แอปเก่าๆ ในโปรเจกต์นี้ก็ผูก loopback เช่นกัน) · และ Docker ปรับ iptables เอง จึงอาจ **ข้ามกฎ ufw** ของคุณ (A3-08) — ตรวจจริงด้วยการสแกนตัวเองจากอีกเครื่อง

## ตัวอย่างแล็บ: เป้าหมายเว็บเปราะ + เครื่องโจมตี ในเครือข่ายภายใน
`compose.yaml` (ใช้ imageเป้าหมายที่คุณเลือกจากแหล่งทางการ เช่น DVWA/Juice Shop; ตรวจชื่ออิมเมจกับเอกสารของโครงการก่อน):
```yaml
services:
  target:                               # เป้าหมายเปราะ — ไม่เปิดพอร์ตสู่ภายนอกเลย
    image: bkimminich/juice-shop        # ตรวจชื่ออิมเมจจากเว็บทางการของโครงการ
    networks: [labnet]
    read_only: false
    cap_drop: [ALL]
    security_opt: ["no-new-privileges:true"]
    mem_limit: 1g
  attacker:                             # เครื่องที่คุณใช้ทดสอบ (เปลี่ยนเป็นอิมเมจที่คุณเชื่อถือ)
    image: alpine:3
    command: sleep infinity
    networks: [labnet]
    mem_limit: 512m
  proxy:                                # ทางเดียวที่ host เข้าถึงเป้าหมาย (ผูก localhost เท่านั้น)
    image: nginx:alpine
    ports: ["127.0.0.1:3100:80"]
    networks: [labnet, default]
networks:
  labnet: { internal: true }
```
ใช้: `docker compose up -d` · `docker compose exec attacker sh` · `docker compose down -v` (ทิ้งแล็บหมด) — **เป้าหมายออกเน็ตไม่ได้ และเข้าจากนอกเครื่องไม่ได้**
(หากอิมเมจบางตัวต้องดึงจากอินเทอร์เน็ตตอนติดตั้ง ให้ `docker pull` ก่อน แล้วค่อยรันบนเครือข่าย internal)

## Hardening การรันคอนเทนเนอร์ (เช็กลิสต์)
- **ไม่ใช้ `--privileged`** · ไม่เมาต์ `/var/run/docker.sock` เข้าคอนเทนเนอร์ (เท่ากับให้ root ของ host) · ไม่เมาต์ `/` หรือโฟลเดอร์สำคัญ
- `--cap-drop ALL` แล้วเพิ่มเท่าที่จำเป็น · `--security-opt no-new-privileges` · `--read-only` ถ้าแอปรองรับ
- รันด้วยผู้ใช้ไม่ใช่ root (`USER` ใน Dockerfile / `--user 1000`)
- จำกัดทรัพยากร (`--memory`, `--cpus`, `--pids-limit`) กัน fork bomb/กินเครื่อง
- ใช้อิมเมจจากแหล่งที่เชื่อถือ **ระบุเวอร์ชัน/digest** ไม่ใช้ `latest` ในงานจริง สแกนช่องโหว่ (Trivy)
- ไม่ใส่ความลับใน `Dockerfile`/อิมเมจ/ตัวแปร ENV ที่ถูก commit
- อัปเดตอิมเมจและ Docker สม่ำเสมอ

## ตรวจ log และร่องรอย (Blue)
`docker logs`, `docker events`, `docker inspect` · สัญญาณน่าสงสัย: คอนเทนเนอร์ที่ไม่ได้ตั้งใจรัน, `--privileged`, เมาต์ docker.sock, การเชื่อมต่อออกไปยัง IP แปลก, ขุดเหรียญ (ใช้ CPU สูงเหมือน A2-L01) — Docker daemon ที่เปิดพอร์ต TCP 2375 โดยไม่ยืนยันตัวตนคือช่องโหว่ยอดนิยมที่ถูกสแกนบนอินเทอร์เน็ต

## มุมมอง Security
- **Blue:** แล็บเป้าหมายแยก + เก็บ log ที่เครื่อง monitor
- **Red:** อย่าให้เครื่องมือโจมตีมี `--network host` + อิมเมจเปราะบน bridge ที่ออกเน็ตได้พร้อมกัน; ทดสอบเฉพาะบนวง `internal`

## ลองทำ
1. รัน `docker version` และ `docker network create --internal` / `inspect` / `rm` ตามตัวอย่าง
2. รัน `docker run --rm --network none alpine:3 ping -c1 8.8.8.8` สังเกตว่าล้มเหลว (ตรวจว่าไม่มีเน็ต) แล้วลอง `--network cla-lab-net` ก็ควรออกเน็ตไม่ได้เช่นกัน
3. เขียน `compose.yaml` ของคุณเอง แล้วใช้ `docker ps` และ `ss -tlnp` ตรวจว่าไม่มีพอร์ตไหนเปิด 0.0.0.0 โดยไม่ตั้งใจ

## ทดสอบตัวเอง
1. ทำไม `-p 8080:80` อันตรายกว่า `-p 127.0.0.1:8080:80` — **เฉลย** แบบแรกเปิดให้ทุกเครื่องในเครือข่ายเข้าถึงเป้าหมายเปราะ
2. เครือข่าย `--internal` ให้อะไร — **เฉลย** คอนเทนเนอร์คุยกันเองได้ แต่ไม่ออกอินเทอร์เน็ต
3. ทำไมห้ามเมาต์ docker.sock — **เฉลย** เท่ากับให้สิทธิ์ root ของ host
4. container ต่างจาก VM ด้านความปลอดภัยอย่างไร — **เฉลย** ใช้เคอร์เนลร่วมกัน การแยกอ่อนกว่า
5. ทำไมใครอยู่ในกลุ่ม docker ถึงเท่ากับ root — **เฉลย** สั่งเมาต์ระบบไฟล์ host เข้าคอนเทนเนอร์แล้วแก้ไฟล์ได้
