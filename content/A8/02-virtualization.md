---
id: A8-02
title: VM — VirtualBox/KVM, snapshot และเครือข่ายแล็บ
minutes: 40
sources:
  - "เขียนจากความรู้ทั่วไปของผู้เขียนหลักสูตร (ตรวจกับ QEMU/KVM, libvirt, VirtualBox manual) · เครื่องของผู้เขียนมี KVM พร้อมใช้ (/dev/kvm) และ virsh 11.x ตรวจแล้ว ส่วนคำสั่งสร้าง VM ไม่ได้รันสร้างเครื่องจริงใหม่"
glossary:
  - { en: "hypervisor", say: "ไฮเปอร์ไวเซอร์", th: "ซอฟต์แวร์ที่สร้างและรันเครื่องเสมือน", ex: "KVM is a hypervisor." }
  - { en: "virtual machine (VM)", say: "เวอร์ชวล แมชชีน", th: "เครื่องจำลองที่รันระบบปฏิบัติการของตัวเอง", ex: "Run the target in a VM." }
  - { en: "snapshot", say: "สแนปช็อต", th: "จุดบันทึกสถานะ VM ย้อนกลับได้", ex: "Take a snapshot before testing." }
  - { en: "host / guest", say: "โฮสต์ / เกสต์", th: "เครื่องจริง / เครื่องเสมือน", ex: "The guest cannot see the host." }
  - { en: "NAT / host-only / internal", say: "แนท / โฮสต์ออนลี / อินเทอร์นัล", th: "โหมดเครือข่ายของ VM", ex: "Use an internal network for malware." }
  - { en: "VM escape", say: "วีเอ็ม เอสเคป", th: "ช่องโหว่ที่ guest ออกมายึด host", ex: "Keep the hypervisor patched." }
  - { en: "golden image", say: "โกลเดน อิมเมจ", th: "VM ต้นแบบสะอาดที่ใช้โคลนซ้ำ", ex: "Clone from the golden image." }
---

> ฝึกบนเครื่องคุณเอง การตรวจสภาพเครื่องผู้เขียนทำจริงแล้ว (มี KVM, virsh 11.x, QEMU) ส่วนขั้นตอนสร้าง VM ให้ทำตามบนเครื่องคุณ

## ทำไมต้องใช้ VM ทำแล็บ
1. **ความปลอดภัย:** มัลแวร์/เครื่องมือโจมตี/ระบบเปราะอยู่ในกล่องแยก ไม่แตะเครื่องหลัก
2. **ย้อนกลับได้:** พังก็ย้อน snapshot ภายในวินาที กล้าลองมากขึ้น
3. **หลายระบบพร้อมกัน:** ผู้โจมตี (Kali) + เป้าหมาย (Linux/Windows) + เครื่องเฝ้าระวัง (SIEM) บนเครือข่ายจำลองเดียว
4. **ทำซ้ำได้:** ทุกคนได้สภาพแวดล้อมเหมือนกัน (golden image)

## ตัวเลือก hypervisor
| | KVM/QEMU + libvirt | VirtualBox | VMware Workstation Player |
|---|---|---|---|
| ระบบ | Linux (ฝังในเคอร์เนล) | ข้ามแพลตฟอร์ม | Windows/Linux |
| ประสิทธิภาพ | ใกล้เนทีฟ | ดี | ดี |
| เครื่องมือ | `virsh`, `virt-manager`, `virt-install` | GUI + `VBoxManage` | GUI |
| สิทธิ์ใช้ | ฟรี โอเพนซอร์ส | ฟรี (ส่วนขยายมีเงื่อนไข) | ตรวจเงื่อนไขปัจจุบัน |
เครื่องที่ใช้ Ubuntu แนะนำ **KVM + virt-manager** (ตรวจแล้วว่าเครื่องนี้พร้อม)

### ตรวจว่าเครื่องพร้อม KVM
```bash
grep -cE 'vmx|svm' /proc/cpuinfo      # > 0 = CPU รองรับ virtualization (ต้องเปิดใน BIOS/UEFI)
ls -l /dev/kvm                         # ต้องมีไฟล์นี้
kvm-ok                                 # (แพ็กเกจ cpu-checker) "KVM acceleration can be used"
virsh --version                        # ตรวจ libvirt
```
ติดตั้ง (Ubuntu): `sudo apt install qemu-kvm libvirt-daemon-system virt-manager` · เพิ่มผู้ใช้เข้ากลุ่ม `libvirt` และ `kvm` แล้ว login ใหม่ (A1-02 เรื่องกลุ่ม)

## สร้าง VM (virt-manager แบบกราฟิก)
1. ดาวน์โหลด ISO **จากเว็บทางการเท่านั้น** แล้ว **ตรวจแฮช SHA-256 และลายเซ็น** (A7-01, A7-05) — ห้ามข้ามขั้นนี้ ISO ปลอมคือการโจมตี supply chain
2. New VM → เลือก ISO → ตั้ง RAM (ลีนุกซ์ 2–4 GB, Windows 4–8 GB), CPU 2, ดิสก์ 20–60 GB (แบบ thin) 
3. ตั้งเครือข่ายตามหัวข้อด้านล่าง ติดตั้งระบบ
4. ติดตั้งส่วนเสริมสำหรับ guest (`spice-vdagent`/`qemu-guest-agent` หรือ VirtualBox Guest Additions) — **แต่ปิด clipboard/ลากไฟล์ร่วมกับ host ในเครื่องที่มีมัลแวร์**
5. อัปเดตระบบ แล้ว **snapshot สถานะสะอาด** ตั้งชื่อชัด เช่น `clean-install-2026-12-06`

บรรทัดคำสั่ง (KVM):
```bash
virsh list --all                                  # รายชื่อ VM
virsh snapshot-create-as lab-target --name clean  # สร้าง snapshot (VM ที่มีดิสก์ qcow2)
virsh snapshot-list lab-target
virsh snapshot-revert lab-target clean            # ย้อนกลับ
virsh shutdown lab-target; virsh destroy lab-target   # ปิดปกติ / ตัดไฟทันที
```
VirtualBox: `VBoxManage snapshot lab-target take clean` / `restore clean`

## เครือข่ายของ VM — หัวใจความปลอดภัยของแล็บ
| โหมด | VM เห็นอะไร | ใช้เมื่อ |
|---|---|---|
| **NAT** | ออกอินเทอร์เน็ตได้ เครื่องอื่นเข้าหาไม่ได้ | อัปเดต/ดาวน์โหลดเครื่องมือ (ระวังมัลแวร์ออกเน็ต) |
| **Bridged** | อยู่วงเดียวกับเครือข่ายจริง | **ระวัง** ปล่อยเป้าหมายเปราะสู่เครือข่ายบ้าน/ที่ทำงาน — หลีกเลี่ยงสำหรับ VM อันตราย |
| **Host-only** | คุยกับ host และ VM อื่นในวงเดียวกันเท่านั้น ไม่มีเน็ต | ผู้โจมตี ↔ เป้าหมาย (แนะนำ) |
| **Internal / Isolated** | คุยกันเองเท่านั้น ไม่เห็น host | วิเคราะห์มัลแวร์/แล็บที่เข้มงวดสุด |
**ผังแล็บแนะนำ:**
```
[host: เครื่องจริง] ── (NAT ชั่วคราวตอนติดตั้ง/อัปเดตเท่านั้น)
      │
 [virbr-lab: เครือข่ายแยก 192.168.56.0/24, ไม่มี NAT ออกเน็ตขณะทดสอบ]
   ├─ kali-attacker   192.168.56.10
   ├─ target-linux    192.168.56.20   (เป้าหมายเปราะ)
   ├─ target-windows  192.168.56.30   (ถ้ามี, ไลเซนส์ evaluation ที่ถูกต้อง)
   └─ siem/monitor    192.168.56.40   (ฝั่ง Blue เก็บ log, A8 → Phase B)
```
กติกา: ติดตั้งและอัปเดตผ่าน NAT → **ตัดการเชื่อมต่อออกอินเทอร์เน็ต** (เปลี่ยนเป็น host-only/isolated) → ค่อยทดสอบโจมตี · ไฟร์วอลล์ host ไม่ให้ VM แล็บเข้าถึงเครือข่ายบ้านจริง

## ความปลอดภัยของ VM เอง
- **VM escape** เกิดได้ยากแต่มีจริง → อัปเดต hypervisor เสมอ, อย่ารันมัลแวร์จริงบนเครื่องที่มีข้อมูลสำคัญ, ปิด shared folder/clipboard/USB passthrough ใน VM ที่ไม่ไว้ใจ
- **Snapshot ไม่ใช่ backup** ของข้อมูลสำคัญ (อยู่ดิสก์เดียวกัน)
- **ไลเซนส์:** Windows ใช้ evaluation จาก Microsoft อย่างถูกต้อง (มีวันหมดอายุ ใช้ซ้ำได้ด้วย snapshot) ไม่ใช้ของเถื่อน
- เข้ารหัสดิสก์ของเครื่อง host (VM ที่มีเครื่องมือโจมตีถูกขโมยไปอาจเป็นปัญหา)
- ล็อก VM ที่ไม่ใช้ (ปิด ไม่ปล่อยทิ้งไว้ในเครือข่าย)

## ทรัพยากร
16 เธรด CPU ของเครื่องนี้เพียงพอสำหรับ 3–4 VM พร้อมกัน RAM เป็นตัวจำกัดหลัก: วางแผนรวมไม่เกิน ~70% ของ RAM เครื่อง · ใช้ดิสก์ SSD · ใช้ **linked clone**/qcow2 backing file ประหยัดที่

## มุมมอง Security
- **Blue:** แล็บของฝั่งป้องกัน: เป้าหมายส่ง log ไปเครื่อง monitor (rsyslog/Beats) เพื่อฝึกตรวจจับการโจมตีที่คุณปล่อยเอง (Purple)
- **Red:** แยกเครือข่ายเป็นหลักประกันว่าเครื่องมือโจมตีไม่หลุดไปเครื่องจริง

## ลองทำ
1. ตรวจ KVM ตามคำสั่งด้านบนบนเครื่องคุณ จดผล
2. ติดตั้ง VM ลีนุกซ์ (เช่น Ubuntu Server) ตรวจแฮช ISO ก่อน แล้วสร้าง snapshot `clean`
3. ลองทำลาย VM (ลบ `/etc` ใน VM เท่านั้น!) แล้วย้อน snapshot เห็นว่ากลับมาปกติ
4. วาดผังเครือข่ายแล็บของคุณลงสมุด พร้อมใส่ IP และระบุว่าอันไหนออกเน็ตได้

## ทดสอบตัวเอง
1. ทำไมต้องตรวจแฮช ISO — **เฉลย** กัน ISO ปลอม/ถูกแก้ (supply chain)
2. โหมด host-only เหมาะกับแล็บเพราะ — **เฉลย** VM คุยกันเองได้แต่ไม่ออกเน็ต ไม่ปล่อยเป้าหมายเปราะสู่เครือข่ายจริง
3. snapshot ใช้ทำอะไร และไม่ใช่อะไร — **เฉลย** ย้อนสถานะ VM; ไม่ใช่ backup ข้อมูลสำคัญ
4. VM escape คืออะไร — **เฉลย** ช่องโหว่ที่ guest ยึด host ได้ ต้องอัปเดต hypervisor
5. ทำไมควรปิด clipboard/shared folder ใน VM วิเคราะห์มัลแวร์ — **เฉลย** กันมัลแวร์ข้ามมา host
