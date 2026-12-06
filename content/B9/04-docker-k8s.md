---
id: B9-04
title: Docker/Kubernetes security พื้นฐาน
minutes: 35
sources:
  - "เขียนโดยผู้เขียนหลักสูตรจากเอกสารสาธารณะ (Docker security, CIS Docker Benchmark, Kubernetes security docs, Pod Security Standards) · เครื่องนี้มี Docker 29.1.3 แต่ผมไม่ได้รันคอนเทนเนอร์ในบทนี้ ส่วน Kubernetes/Trivy ไม่ได้ติดตั้ง ผมเขียนตัวตรวจ container_lint.py (อ่านไฟล์ YAML เท่านั้น ไม่แตะ Docker) และรันกับ sample-compose.yml ที่สร้างเอง ผลที่แสดงมาจากการรันจริง · ต่อยอด A8, B1, B8-08"
glossary:
  - { en: "container", say: "คอนเทนเนอร์", th: "โปรเซสที่แยกด้วย namespace/cgroup ใช้เคอร์เนลร่วมกับโฮสต์", ex: "A container is not a VM." }
  - { en: "image", say: "อิมเมจ", th: "แม่แบบอ่านอย่างเดียวที่ใช้สร้างคอนเทนเนอร์", ex: "Scan the image before deploy." }
  - { en: "privileged container", say: "พริวิเลจด์ คอนเทนเนอร์", th: "คอนเทนเนอร์ที่ได้สิทธิ์เกือบเท่าโฮสต์", ex: "Avoid privileged containers." }
  - { en: "docker.sock", say: "ด็อกเกอร์ ซ็อก", th: "ซ็อกเก็ตควบคุม Docker daemon (เข้าถึงได้ = เป็น root ของโฮสต์)", ex: "Never mount docker.sock." }
  - { en: "Pod / RBAC", say: "พ็อด / อาร์แบ็ก", th: "หน่วยรันใน Kubernetes / การควบคุมสิทธิ์ตามบทบาท", ex: "Limit RBAC for service accounts." }
  - { en: "NetworkPolicy", say: "เน็ตเวิร์ก พอลิซี", th: "กฎจำกัดการสื่อสารระหว่าง Pod", ex: "Apply a default-deny NetworkPolicy." }
  - { en: "capability", say: "เคแพบิลิตี", th: "สิทธิ์ย่อยของ root ใน Linux ที่แบ่งให้ทีละอัน", ex: "Drop all capabilities." }
---

> ไม่ได้รันคอนเทนเนอร์/Kubernetes ในบทนี้ ตัวอย่างคำสั่ง Docker/kubectl เป็นแนวคิดจากเอกสาร ทดสอบใน lab ของคุณเอง

## คอนเทนเนอร์ไม่ใช่เครื่องเสมือน

คอนเทนเนอร์คือโปรเซสบนเคอร์เนล **เดียวกับโฮสต์** ถูกแยกด้วย namespaces/cgroups/capabilities/seccomp การแยกจึง **อ่อนกว่า VM** ช่องโหว่เคอร์เนลหรือการตั้งค่าสิทธิ์เกินทำให้ "หลุดออกโฮสต์" (container escape) ได้ → หลักการ: **ให้คอนเทนเนอร์มีสิทธิ์น้อยที่สุด** (ต่อยอด least privilege B1-01)

## ตรวจ docker-compose ด้วยตัวตรวจที่ผมเขียน (รันจริง)
`container_lint.py` อ่าน YAML แล้วเตือนการตั้งค่าเสี่ยง (ไม่ได้แตะ Docker) ตัวอย่าง `sample-compose.yml` ที่สร้างเองมี 3 service ผลจริง:
```
web   MED  port exposed on all interfaces: 8080:80
web   MED  no user: (runs as image default, often root)
web   LOW  no cap_drop
web   LOW  unpinned image tag               (nginx:latest)
web   HIGH secret in environment: DB_PASSWORD
agent HIGH privileged: true
agent HIGH mount docker.sock
agent MED  no user / LOW no cap_drop
db    (ไม่มีข้อความ: ใช้ user ไม่ใช่ root, cap_drop ALL, ผูก 127.0.0.1)
```
ตีความ: `agent` ที่ `privileged` + mount `docker.sock` ถือว่า **เท่ากับให้ root ของโฮสต์** (สั่งสร้างคอนเทนเนอร์ใหม่ที่ mount `/` ได้) เป็นรูปแบบที่ผู้โจมตีชอบ เพราะยึดคอนเทนเนอร์เดียวก็ยึดเครื่อง · `db` คือตัวอย่างที่ตั้งค่าถูก (ผูก localhost, ไม่ใช่ root, ทิ้ง capability) ข้อจำกัดของตัวตรวจ: ตรวจเฉพาะ compose ตรงๆ ไม่ครอบคลุม extends/override, ไม่ตรวจเนื้อ image และมี FP/FN เครื่องมือจริงคือ **Docker Bench for Security, Trivy, Hadolint, Dockle** (ไม่ได้ติดตั้ง ตรวจเอกสาร)

## Docker: เช็กลิสต์ฝั่งป้องกัน
| หมวด | ทำอย่างไร |
|---|---|
| **Image** | ใช้ base เล็กและทางการ (distroless/alpine/slim), **ปักเวอร์ชัน/digest** (ไม่ใช้ `latest`), build แบบ multi-stage ลดเครื่องมือ, สแกนช่องโหว่ (Trivy) ใน CI, ตรวจลายเซ็น (cosign) เมื่อมี |
| **Dockerfile** | `USER` ไม่ใช่ root, ไม่ `ADD` URL (ใช้ `curl` + ตรวจ checksum), ไม่ฝังความลับ (ใช้ build secrets/runtime secrets, B8-08), ไม่ `curl \| sh`, `HEALTHCHECK`, ลบแคช package |
| **Runtime flags** | `--read-only`, `--cap-drop=ALL` เพิ่มเฉพาะที่ต้องใช้, `--security-opt=no-new-privileges`, จำกัด `--memory/--cpus/--pids-limit`, ไม่ใช้ `--privileged`, ไม่ mount `docker.sock`/`/`/`/etc`, seccomp/AppArmor profile |
| **Network** | ไม่ใช้ `network_mode: host`, ผูกพอร์ตกับ `127.0.0.1` ถ้าไม่ต้องเปิดภายนอก, แยก network ต่อแอป, ใช้ `--internal` สำหรับ lab (ที่ผมทดสอบใน A8) |
| **Daemon/โฮสต์** | อัปเดตเคอร์เนล/Docker, **rootless Docker** หรือ user namespace remapping, จำกัดกลุ่ม `docker` (สมาชิก = root เทียบเท่า), ตรวจ log/audit daemon, อย่าเปิด Docker API (2375) สู่เครือข่าย |
| **Registry** | registry ส่วนตัว ยืนยันตัวตน สแกน อนุญาตเฉพาะ image ที่ผ่านเกณฑ์ |

## Kubernetes: ภาพรวมที่ฝั่งป้องกันต้องรู้
K8s เพิ่มชั้นควบคุม (API server, etcd, kubelet) ซึ่งเป็นเป้าสำคัญ:
- **RBAC สิทธิ์ต่ำสุด:** หลีกเลี่ยง `cluster-admin`, ตรวจ ClusterRoleBinding, service account ต่อแอป (ปิด auto-mount token ถ้าไม่ใช้: `automountServiceAccountToken: false`)
- **Pod Security Standards:** ระดับ `restricted` สำหรับแอปทั่วไป (บังคับ non-root, ห้าม privileged/hostPath/hostNetwork, seccomp, ทิ้ง capability) ผ่าน Pod Security Admission หรือ policy engine (Kyverno/OPA Gatekeeper)
- **NetworkPolicy:** เริ่ม **default-deny** ทั้ง ingress/egress ต่อ namespace แล้วอนุญาตเฉพาะที่ต้องใช้ (ค่าเริ่มต้นคือ Pod คุยกันได้หมด)
- **Secrets:** Secret ใน etcd ค่าเริ่มต้นเป็น base64 ไม่ใช่การเข้ารหัส → เปิด encryption at rest + ใช้ secret manager ภายนอก (B8-08), จำกัดใครอ่าน Secret ได้
- **API server/kubelet:** ไม่เปิดสู่อินเทอร์เน็ต, ปิด anonymous auth, ใช้ TLS/ยืนยันตัวตนเข้ม, audit log เปิด
- **Image admission:** อนุญาตเฉพาะ image จาก registry ที่เชื่อถือและผ่านการสแกน
- **การแยก workload:** namespace/node pool แยกตามความไว, ResourceQuota/LimitRange
- **อัปเกรดสม่ำเสมอ** (K8s ออกรุ่นบ่อยและมีช่วงสนับสนุนจำกัด)
ตัวอย่าง NetworkPolicy default-deny (แนวคิดจากเอกสาร ตรวจ API เวอร์ชันและทดสอบใน lab):
```yaml
apiVersion: networking.k8s.io/v1
kind: NetworkPolicy
metadata: { name: default-deny-all }
spec:
  podSelector: {}
  policyTypes: [Ingress, Egress]
```

## ตรวจจับ (เชื่อม B2, B6)
สิ่งที่ควรมี log และกฎ: การสร้างคอนเทนเนอร์ที่ `privileged`/mount โฮสต์ · `exec` เข้าคอนเทนเนอร์ใน production · การเปลี่ยน RBAC/ClusterRoleBinding · คอนเทนเนอร์ที่รันโปรเซสไม่คาดคิด (shell, ตัวขุดเหรียญ — เทียบ A2-L01) หรือเชื่อมออกไป IP แปลก · การดึง image จาก registry ที่ไม่ใช่ของเรา · K8s API audit log (ใครทำอะไรกับ resource ใด) · เครื่องมือรันไทม์: Falco (กฎตรวจพฤติกรรมคอนเทนเนอร์) — ไม่ได้ติดตั้งที่นี่ ตรวจเอกสารก่อนใช้

## ข้อจำกัด
การแยกคอนเทนเนอร์ไม่ใช่ขอบเขตความปลอดภัยแข็งเท่า VM สำหรับ workload ที่ไม่น่าเชื่อถือควรใช้ VM/gVisor/Kata · สแกนเนอร์ image เจอเฉพาะช่องโหว่ที่รู้แล้ว (B8-08) · ค่าเริ่มต้นของ K8s ไม่ปลอดภัยพอ ต้องตั้งค่าเอง

## มุมมอง Security
- **Blue:** สามอย่างที่คุ้มสุด: ไม่รันเป็น root + ทิ้ง capability, ไม่ mount docker.sock/privileged, และ NetworkPolicy default-deny
- **Red (lab ตัวเอง):** ใน lab Docker ที่แยกเครือข่ายของคุณ ทดลองดูว่าการตั้งค่าเสี่ยงแต่ละอย่างทำให้ "หลุดออกโฮสต์" ง่ายแค่ไหน แล้วเทียบกับหลังแก้ (Phase C-D; ไม่ทำบนระบบจริงของใคร)

## ลองทำ
1. รัน `python3 container_lint.py sample-compose.yml` (ใน `content/logs/tools`) แล้วแก้ `web` ให้ไม่มีเตือน HIGH/MED และรันซ้ำ
2. เพิ่มกฎตรวจ `pid: host` และ `cap_add: [SYS_ADMIN]` ลงตัวตรวจ พร้อมตัวอย่าง compose ทดสอบ
3. เขียน Dockerfile สำหรับแอป Node ที่ถูกหลัก 6 ข้อ (multi-stage, USER, pin, ไม่มีความลับ ฯลฯ) และตรวจด้วย `lint_dockerfile`
4. ออกแบบ NetworkPolicy สำหรับสถาปัตยกรรม web → api → db (ใครคุยกับใครได้)

## ทดสอบตัวเอง
1. ทำไมคอนเทนเนอร์แยกอ่อนกว่า VM — **เฉลย** ใช้เคอร์เนลร่วมกับโฮสต์
2. mount docker.sock อันตรายอย่างไร — **เฉลย** ควบคุม Docker daemon ได้ = สิทธิ์ root ของโฮสต์
3. NetworkPolicy ค่าเริ่มต้นของ K8s เป็นอย่างไรและแก้อย่างไร — **เฉลย** Pod คุยกันได้หมด แก้ด้วย default-deny แล้วอนุญาตเฉพาะที่ต้องใช้
4. Secret ใน K8s ค่าเริ่มต้นปลอดภัยไหม — **เฉลย** ไม่ เป็น base64 ใน etcd ต้องเปิด encryption at rest และจำกัดสิทธิ์
5. สามมาตรการพื้นฐานที่คุ้มสุด — **เฉลย** non-root + drop capabilities, ไม่ privileged/ไม่ mount docker.sock, default-deny network
