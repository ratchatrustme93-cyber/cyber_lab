---
id: C4-03
title: "Bash One-liners ของนักทดสอบ"
minutes: 20
sources:
  - "เขียนโดยผู้เขียนหลักสูตร — ทุกคำสั่งในบทนี้รันจริงบนเครื่องพัฒนาคอร์ส (Ubuntu) เพื่อยืนยัน syntax ต่อยอดจาก A4-01/02 (bash scripts, text tools) และ A1 (grep/find/pipe)"
glossary:
  - { en: "one-liner", say: "วัน-ไลเนอร์", th: "คำสั่งเดียวที่รวมหลายเครื่องมือเข้าด้วยกันด้วย pipe เพื่อทำงานซับซ้อนในบรรทัดเดียว", ex: "This one-liner finds all writable files owned by root." }
  - { en: "subshell", say: "ซับเชลล์", th: "เชลล์ย่อยที่ถูกเปิดภายในคำสั่ง เช่นด้วย $(...) หรือ backtick", ex: "Command substitution runs in a subshell." }
  - { en: "xargs", say: "เอ็กซ์อาร์กส์", th: "คำสั่งที่รับ input จาก pipe มาทำเป็น argument ให้คำสั่งถัดไป", ex: "Pipe find's output into xargs to run a command on each file." }
  - { en: "globbing", say: "โกลบบิง", th: "การขยายรูปแบบไฟล์ด้วยสัญลักษณ์ * ? [] โดย shell เอง ก่อนส่งให้คำสั่ง", ex: "The shell expands *.log through globbing before grep sees it." }
---

## หลักการ: ประกอบเครื่องมือเล็กๆ ด้วย pipe
A1-06 สอนเรื่อง pipe/redirection ไปแล้ว บทนี้รวบรวม one-liner ที่ใช้บ่อยในงานทดสอบ/ตรวจสอบระบบ โดยอ้างอิงคำสั่งที่เรียนมาแล้วทั้งหมด (`find`, `grep`, `awk`, `sed`, `sort`, `cut`) มาประกอบกันเป็นชุดคำสั่งที่ใช้งานได้จริง

## ชุดคำสั่งตรวจสอบระบบ (ผ่านมุม Blue hardening/audit — ต่อยอด C3-04)
```bash
# หา SUID binary ทั้งระบบ (เทียบ C3-04)
find / -perm -4000 -type f 2>/dev/null

# หาไฟล์ที่เขียนได้โดยใครก็ได้ (world-writable) ไม่รวม /proc, /sys
find / -xdev -type f -perm -0002 -not -path '/proc/*' -not -path '/sys/*' 2>/dev/null

# สิ่งที่ cron ของ root เรียก พร้อม permission ของไฟล์นั้น
crontab -l -u root 2>/dev/null | grep -v '^#' | awk '{for(i=6;i<=NF;i++) printf "%s ", $i; print ""}'

# ipv4 ที่ listen อยู่ พร้อม process ที่เป็นเจ้าของ (เทียบ A3-07 ss)
ss -tulnp 2>/dev/null | awk 'NR>1{print $1,$5,$7}'
```

## ชุดคำสั่งวิเคราะห์ log (ต่อยอด A2-05, B2, B6)
```bash
# นับจำนวนครั้งที่ IP แต่ละตัวพยายาม login ผิดใน auth.log เรียงจากมากไปน้อย
grep "Failed password" auth.log | awk '{print $(NF-3)}' | sort | uniq -c | sort -rn | head

# ดึง status code + path จาก access.log แบบ Common Log Format แล้วสรุปเป็นตาราง
awk '{print $9, $7}' access.log | sort | uniq -c | sort -rn | head -20

# หา request ที่อาจเป็น SQL injection อย่างง่าย (มีคำว่า union/select ใน query string)
grep -iE "union.*select|select.*from" access.log
```

## ชุดคำสั่งสำหรับ recon เว็บแบบง่าย (ต่อยอด C1, C2 — own-lab เท่านั้น)
```bash
# ไล่ดูว่า endpoint ไหนตอบ 200 จากรายการที่สงสัย (ใช้กับ lab ของตัวเองเท่านั้น)
while read -r path; do
  code=$(curl -s -o /dev/null -w '%{http_code}' "http://127.0.0.1:8765$path")
  echo "$code $path"
done < paths.txt | sort

# เทียบผลลัพธ์ของ endpoint สองเวอร์ชัน (ใส่เครื่องหมายคำพูดรอบ URL เสมอ กัน shell ตีความ ? เป็น glob)
diff <(curl -s "http://127.0.0.1:8765/v1/product?id=1") <(curl -s "http://127.0.0.1:8765/v2/product?id=1")
```

## ข้อควรระวังของ one-liner
- **`xargs` กับชื่อไฟล์ที่มีช่องว่าง:** ใช้ `find ... -print0 | xargs -0 ...` แทน `find ... | xargs ...` ธรรมดา ไม่งั้นไฟล์ที่มีช่องว่างในชื่อจะถูกตัดผิด
- **Globbing กับ `rm`:** ก่อนรัน one-liner ที่มี wildcard คู่กับคำสั่งทำลายข้อมูล (`rm`, `mv`) ให้ echo ดูผลลัพธ์ก่อนเสมอ (`echo rm *.tmp` ก่อน `rm *.tmp` จริง)
- **One-liner ยาวเกินไปอ่านไม่ออก:** ถ้า pipe เกิน 4-5 ขั้น ควรแยกเป็นสคริปต์ที่มีชื่อตัวแปร/comment (เทียบ A4-01) เพื่อให้คนอื่น (หรือตัวเองในอีก 6 เดือน) อ่านเข้าใจ

## มุมมอง Security
- **Blue:** ชุดคำสั่ง audit (SUID, world-writable, cron) ควรเก็บเป็นสคริปต์มาตรฐาน รันตามรอบ (เช่นทุกสัปดาห์) แล้วเทียบผลกับรอบก่อนหน้า (diff) เพื่อจับการเปลี่ยนแปลงที่ผิดปกติโดยเร็ว
- **Red (แนวคิด, lab ตัวเองเท่านั้น):** one-liner ด้าน recon ช่วยลดเวลาที่ใช้สำรวจเป้าหมาย แต่ต้องยืนยันขอบเขต (เป้าหมายที่ได้รับอนุญาต) ก่อนรันเสมอ เพราะ loop ที่ลองหลาย path ในเวลาสั้นมีผลเหมือน enumeration อัตโนมัติ (C4-02)

## ลองทำ
1. รันชุดคำสั่ง audit (SUID/world-writable) บนเครื่องตัวเอง แล้วอธิบายผลลัพธ์ทุกบรรทัดที่เจอว่าสมเหตุสมผลหรือไม่
2. เขียน one-liner ของตัวเองที่นับจำนวนบรรทัด log ต่อชั่วโมง จาก log ที่มี timestamp แบบ `[DD/Mon/YYYY:HH:MM:SS`
3. แปลง one-liner วิเคราะห์ log ข้างบนหนึ่งบรรทัด ให้เป็นสคริปต์ `.sh` ที่มี comment อธิบายทุกขั้น (ฝึกอ่านง่ายเทียบกับความกระชับ)

## ทดสอบตัวเอง
1. ทำไมควร `find ... -print0 | xargs -0` แทน `find ... | xargs` ธรรมดา — **เฉลย** เพื่อป้องกันปัญหาชื่อไฟล์ที่มีช่องว่าง ไม่ให้ xargs ตัดชื่อไฟล์ผิดเป็นหลาย argument
2. ทำไมควร `echo` คำสั่งที่มี wildcard ก่อนรันคำสั่งทำลายข้อมูลจริง — **เฉลย** เพื่อตรวจสอบว่า glob ขยายไปตรงกับไฟล์ที่ตั้งใจจะลบ/ย้ายจริงหรือไม่ ก่อนที่จะทำลายข้อมูลโดยไม่ได้ตั้งใจ
3. ชุดคำสั่ง audit ควรรันแบบไหนให้มีประโยชน์ต่อ Blue team มากที่สุด — **เฉลย** รันตามรอบสม่ำเสมอแล้วเทียบผล (diff) กับรอบก่อนหน้า เพื่อจับการเปลี่ยนแปลงผิดปกติโดยเร็ว ไม่ใช่รันครั้งเดียวแล้วจบ
4. ทำไม one-liner ที่ยาวเกินไปถึงเป็นปัญหา แม้จะทำงานถูกต้อง — **เฉลย** อ่านเข้าใจยาก ดูแล/แก้ไขในอนาคตลำบาก ควรแยกเป็นสคริปต์ที่มี comment เมื่อซับซ้อนเกินจุดหนึ่ง
5. ทำไม loop ที่ไล่ทดสอบหลาย path ต้องระวังเรื่องขอบเขต — **เฉลย** เพราะมีผลเหมือนการ enumeration อัตโนมัติ ต้องยืนยันว่าเป้าหมายเป็น lab ของตัวเองหรือได้รับอนุญาตก่อนรันเสมอ
