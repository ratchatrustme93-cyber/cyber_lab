---
id: A7-05
title: SSH key และ GPG
minutes: 35
sources:
  - "เขียนจากความรู้ทั่วไปของผู้เขียนหลักสูตร (ตรวจกับ OpenSSH manual pages (ssh-keygen, sshd_config), RFC 4251, GnuPG Manual) · ssh-keygen และ gpg รันทดสอบจริงแล้ว · ต่อยอด A3-07 (SSH)"
glossary:
  - { en: "SSH key pair", say: "เอสเอสเอช คีย์ แพร์", th: "คู่กุญแจ public/private สำหรับ login", ex: "Generate an SSH key pair." }
  - { en: "authorized_keys", say: "ออโธไรซ์ด คีย์ส", th: "ไฟล์รายการ public key ที่เซิร์ฟเวอร์ยอมให้ login", ex: "Add the key to authorized_keys." }
  - { en: "known_hosts", say: "โนว์น โฮสต์ส", th: "ไฟล์จำลายนิ้วมือเซิร์ฟเวอร์ที่เคยเชื่อ", ex: "Check known_hosts." }
  - { en: "fingerprint", say: "ฟิงเกอร์พริ้นต์", th: "แฮชของกุญแจ ใช้ตรวจว่าเป็นกุญแจเดียวกัน", ex: "Compare the fingerprint." }
  - { en: "passphrase", say: "พาสเฟรส", th: "รหัสผ่านยาวที่ปกป้องไฟล์ private key", ex: "Protect the key with a passphrase." }
  - { en: "web of trust", say: "เว็บ ออฟ ทรัสต์", th: "โมเดลที่ผู้ใช้เซ็นรับรองกุญแจกันเอง (GPG)", ex: "GPG uses a web of trust." }
  - { en: "revocation certificate", say: "เรโวเคชัน เซอร์ติฟิเคต", th: "ไฟล์ประกาศยกเลิกกุญแจ เก็บไว้ล่วงหน้า", ex: "Store the revocation certificate offline." }
---

> ทดลองกับ **กุญแจทดลองที่สร้างใหม่** ในโฟลเดอร์ทดลอง ไม่แตะ `~/.ssh` จริงของคุณ คำสั่งทดสอบรันจริงแล้ว

## SSH key: แทนรหัสผ่านด้วยคู่กุญแจ
SSH (A3-07) รองรับ login ด้วยรหัสผ่านหรือด้วย **คู่กุญแจ** แบบหลังปลอดภัยกว่ามาก: ไม่มีรหัสผ่านให้ถูกเดา/ดักได้, ปิดรหัสผ่านทิ้งได้เลย ขั้นตอน: สร้างคู่กุญแจที่เครื่องคุณ → ใส่ **public key** ไว้ที่เซิร์ฟเวอร์ → ตอน login เซิร์ฟเวอร์ท้า ด้วยการให้เซ็นด้วย private key ที่ไม่เคยออกจากเครื่องคุณ

```bash
mkdir ~/sshlab && cd ~/sshlab
ssh-keygen -t ed25519 -f ./id_lab -C "lab-key" -N ""          # -N "" ใช้แค่ในแล็บ; ของจริงให้ตั้ง passphrase
#  id_lab      = private key (ห้ามแชร์/อัปโหลด/ส่งผ่านแชท)
#  id_lab.pub  = public key  (วางบนเซิร์ฟเวอร์ได้)
ssh-keygen -lf id_lab.pub                                      # ดู fingerprint (SHA256:...)
chmod 600 id_lab
```
บนเซิร์ฟเวอร์เป้าหมาย: ต่อ public key เข้า `~/.ssh/authorized_keys` (โฟลเดอร์ `~/.ssh` สิทธิ์ 700, ไฟล์ 600) หรือใช้ `ssh-copy-id -i id_lab.pub user@host` จากนั้น `ssh -i id_lab user@host`
- **Ed25519** แนะนำ (เล็ก เร็ว ปลอดภัย) · RSA ใช้ ≥ 3072 บิตถ้าต้องความเข้ากันได้ · เลิก DSA
- **ตั้ง passphrase** ปกป้อง private key + ใช้ `ssh-agent` เก็บที่ปลดล็อกแล้ว ไม่ต้องพิมพ์ซ้ำ
- สำหรับระดับสูง: กุญแจฮาร์ดแวร์ (YubiKey, FIDO2 `ed25519-sk`) private key ไม่มีทางออกจากอุปกรณ์

### known_hosts: ตรวจว่าคุยกับเซิร์ฟเวอร์ที่ถูกต้อง
ครั้งแรกที่ต่อ SSH ถามว่าเชื่อ fingerprint ของเซิร์ฟเวอร์ไหม (TOFU — trust on first use) เมื่อตอบ yes จะบันทึกใน `known_hosts` ครั้งถัดไปถ้า fingerprint เปลี่ยน SSH เตือนดัง `REMOTE HOST IDENTIFICATION HAS CHANGED!` → **อย่ากดข้าม** อาจเป็น MITM หรือเครื่องถูกติดตั้งใหม่ ตรวจกับผู้ดูแลผ่านช่องทางอื่น (`ssh-keygen -lf /etc/ssh/ssh_host_ed25519_key.pub` บนเซิร์ฟเวอร์)

## เสริมความแข็งแรงให้ sshd (`/etc/ssh/sshd_config` — ทดลองใน VM)
```
PermitRootLogin no
PasswordAuthentication no            # หลังยืนยันว่ากุญแจใช้ได้แล้ว!
PubkeyAuthentication yes
AllowUsers anan malee                # จำกัดผู้ใช้
MaxAuthTries 3
LoginGraceTime 30
ClientAliveInterval 300
X11Forwarding no
```
`sshd -t` ตรวจไวยากรณ์ → `systemctl reload ssh` (เปิดเซสชันสำรองไว้ก่อนเสมอ ไม่งั้นล็อกตัวเองออก) · เสริม: เปลี่ยนพอร์ตไม่ใช่ความปลอดภัย (แค่ลดสัญญาณรบกวน), **fail2ban** บล็อกผู้เดารหัส, จำกัดที่ไฟร์วอลล์ให้เฉพาะ IP/VPN, **MFA สำหรับ SSH** (PAM + TOTP) ในระบบสำคัญ

### ตรวจร่องรอย Blue (เชื่อมกับ A2-05, A3-L01)
`/var/log/auth.log`: `Failed password for ...` (เดารหัส), `Accepted publickey for ...` (login สำเร็จ), `Invalid user ...` (เดาชื่อ) · สัญญาณอันตราย: **authorized_keys ที่มี key ที่ไม่รู้จัก** (ผู้โจมตีวาง key เพื่อ persistence — T1098.004) ตรวจ `~/.ssh/authorized_keys` ของทุกบัญชีเป็นระยะ และเฝ้าไฟล์นี้ด้วย file integrity monitoring

### ความเสี่ยงของ private key
ถูกขโมยจาก: เครื่องที่ติดมัลแวร์, backup ที่ไม่เข้ารหัส, ผลักเข้า git โดยไม่ตั้งใจ, ส่งผ่านแชท · มาตรการ: passphrase, สิทธิ์ 600, ไม่เก็บในที่ซิงก์คลาวด์ธรรมดา, ใช้กุญแจแยกต่อเครื่อง/วัตถุประสงค์, เพิกถอน (ลบออกจาก authorized_keys) ทันทีเมื่อเครื่องหาย · **agent forwarding** (`-A`) ให้เฉพาะเครื่องที่เชื่อถือ (ผู้ดูแลเซิร์ฟเวอร์กลางใช้ agent คุณได้)

## GPG (GnuPG): เข้ารหัสและเซ็นไฟล์/อีเมล
GPG = ชุดเครื่องมือเข้ารหัสแบบ OpenPGP ใช้: เข้ารหัสไฟล์, **เซ็นไฟล์/commit/แพ็กเกจ**, ตรวจลายเซ็นที่ผู้พัฒนาเผยแพร่ (เช่น ตรวจว่า ISO/ซอฟต์แวร์มาจากผู้พัฒนาจริง)
```bash
gpg --version | head -1                            # gpg (GnuPG) 2.4.x
gpg --quick-generate-key "Lab User <lab@example.test>" ed25519 sign,cert 1y   # สร้างกุญแจ (ทดลอง; จะถาม passphrase)
gpg --list-keys                                    # รายชื่อกุญแจสาธารณะ
gpg --armor --export lab@example.test > lab.pub    # ส่งออก public key
gpg --armor --export-secret-keys lab@example.test > lab.sec   # private key เก็บลับสุด
gpg --symmetric --cipher-algo AES256 secret.txt    # เข้ารหัสด้วยรหัสผ่าน → secret.txt.gpg
gpg --encrypt -r lab@example.test secret.txt       # เข้ารหัสให้ผู้รับด้วย public key ของเขา
gpg --decrypt secret.txt.gpg                       # ถอด
gpg --detach-sign --armor file.iso                 # เซ็น → file.iso.asc
gpg --verify file.iso.asc file.iso                 # ตรวจ (ต้องมี public key ของผู้เซ็น + ตรวจ fingerprint ผ่านช่องทางอื่น)
```
**จุดอ่อนที่แท้จริงคือการยืนยันว่า public key เป็นของใคร** — ถ้าคุณนำเข้า public key ปลอมที่ผู้โจมตีสร้าง ลายเซ็นของเขาก็ "ผ่าน" · ต้องตรวจ **fingerprint** กับแหล่งที่เชื่อถือ (หน้าเว็บทางการ, พบตัวต่อตัว) · GPG ใช้ **web of trust** (คนเซ็นรับรองกุญแจกัน) แทนโครงสร้าง CA ของ TLS

### ข้อควรทำกับกุญแจ GPG
- ตั้ง passphrase ที่แข็ง · **สร้างใบเพิกถอนไว้ล่วงหน้า** (`gpg --gen-revoke`) เก็บออฟไลน์ ใช้เมื่อกุญแจรั่ว/หาย
- สำรอง private key ที่เข้ารหัส เก็บแยกที่ · ตั้งวันหมดอายุและต่อได้
- ใช้ **กุญแจย่อย (subkey)** สำหรับงานประจำ เก็บกุญแจหลักออฟไลน์
- ลายเซ็น git commit: `git config commit.gpgsign true` ให้ผู้อื่นยืนยันได้ว่า commit มาจากคุณ

## เปรียบเทียบ SSH key / GPG / TLS cert
| | ใช้ทำอะไร | ยืนยันตัวตนด้วย |
|---|---|---|
| SSH key | login เซิร์ฟเวอร์ | เจ้าของวาง public key ไว้เอง + fingerprint ครั้งแรก |
| GPG | เข้ารหัส/เซ็นไฟล์-อีเมล-แพ็กเกจ | web of trust / ตรวจ fingerprint |
| TLS cert | เว็บ/บริการ | CA ที่ในเครื่องเชื่อถือ |
หลักการเดียวกันทั้งสาม: **คู่กุญแจ + ปัญหา "กุญแจนี้เป็นของใคร" คือส่วนสำคัญที่สุด**

## มุมมอง Security
- **Blue:** ตรวจ authorized_keys, ปิด password login, จัดการวงจรชีวิตกุญแจพนักงาน (ออกจากงาน = ลบกุญแจ), ตรวจลายเซ็นของซอฟต์แวร์ที่ดาวน์โหลด (ห่วงโซ่อุปทาน)
- **Red (lab ตัวเอง):** ฝึกกับ VM ของคุณ: ผู้โจมตีที่ได้เครื่องหนึ่งมักหากุญแจ private ใน `~/.ssh` และ `known_hosts` เพื่อขยับไปเครื่องอื่น → เหตุผลของ passphrase, กุญแจแยก, hashed known_hosts

## ลองทำ
1. สร้างกุญแจ Ed25519 ในโฟลเดอร์ทดลอง ดู fingerprint ด้วย `ssh-keygen -lf` และอธิบายว่าส่วนใดแชร์ได้
2. ตั้ง VM (A8) แล้ว login ด้วยกุญแจ จากนั้นปิด `PasswordAuthentication` และทดสอบจากเซสชันที่สอง
3. (ถ้าติดตั้ง GPG) เซ็นไฟล์ทดลอง ตรวจลายเซ็น แล้วแก้ไฟล์หนึ่งตัวอักษรตรวจอีกครั้งให้เห็นว่าล้มเหลว
4. เขียนขั้นตอนเมื่อ "แล็ปท็อปหายและมี private key SSH ในนั้น" (ห้าขั้น)

## ทดสอบตัวเอง
1. ไฟล์ใดแชร์ได้ — **เฉลย** public key (`.pub`); private key ห้ามแชร์
2. ทำไม SSH ปลอดภัยกว่ารหัสผ่านเมื่อใช้กุญแจ — **เฉลย** ไม่มีรหัสให้เดา/ดัก private key ไม่ออกจากเครื่อง
3. ข้อความ "REMOTE HOST IDENTIFICATION HAS CHANGED" ควรทำอย่างไร — **เฉลย** อย่าข้าม ตรวจ fingerprint กับผู้ดูแลก่อน อาจเป็น MITM
4. จุดอ่อนที่แท้จริงของ GPG — **เฉลย** การยืนยันว่า public key เป็นของใครจริง
5. ทำไมต้องสร้างใบเพิกถอนล่วงหน้า — **เฉลย** ถ้ากุญแจรั่ว/หาย จะประกาศยกเลิกได้
