---
id: E1-02
title: "คำถามพื้นฐานเทคนิค (ไทย + ตอบอังกฤษสั้นๆ)"
minutes: 45
sources:
  - "ไม่ได้อ้างจากหนังสือ Hack the Cybersecurity Interview ตามผังเดิม เพราะไดรฟ์ ebook ไม่ได้เสียบตอนเขียน — คำถามและคำตอบเขียนจากความรู้ทั่วไปของผู้เขียนหลักสูตร ควรเทียบกับหนังสือและประกาศงานจริงอีกครั้ง"
glossary:
  - { en: "encryption", say: "เอนคริปชัน", th: "การเข้ารหัสที่ถอดกลับได้ด้วยกุญแจ", ex: "Encryption is reversible with a key." }
  - { en: "hashing", say: "แฮชชิง", th: "แปลงเป็นค่าย่อยที่ย้อนกลับไม่ได้", ex: "Store passwords with slow hashing." }
  - { en: "least privilege", say: "ลีสต์ พริวิเลจ", th: "ให้สิทธิ์เท่าที่จำเป็น", ex: "Apply least privilege." }
  - { en: "vulnerability", say: "วัลเนอระบิลิตี", th: "ช่องโหว่", ex: "A vulnerability is a weakness." }
---

ลองตอบออกเสียงก่อนอ่านเฉลย

**CIA triad คืออะไร**  
> Confidentiality, integrity and availability: only the right people can read data, it is not changed improperly, and it is there when needed.

**Threat, vulnerability, risk ต่างกันอย่างไร**  
> A threat is something that can cause harm. A vulnerability is a weakness it can use. Risk combines likelihood and impact.

**Hashing กับ encryption ต่างกันอย่างไร**  
> Encryption can be reversed with a key. Hashing is one-way. Passwords should use a slow, salted hash such as Argon2 or bcrypt.

**TCP three-way handshake**  
> SYN, SYN-ACK, ACK. Many SYNs without the final ACK can indicate a scan or a SYN flood.

**พอร์ตที่ควรจำ**  
> 22 SSH, 53 DNS, 80 HTTP, 443 HTTPS, 445 SMB, 3389 RDP, 5432 PostgreSQL.

**IDS กับ IPS**  
> An IDS detects and alerts. An IPS sits inline and can block.

**SQL injection และวิธีป้องกัน**  
> Untrusted input changes the meaning of a query. Use parameterised queries and give the database account least privilege.

**XSS กับ CSRF**  
> XSS runs attacker script in the victim's browser on a trusted site. CSRF makes the victim's browser send an unwanted authenticated request.

**Authentication กับ authorization**  
> Authentication proves who you are. Authorization decides what you can do.

## ถ้าไม่รู้
> "I am not sure. My understanding is ..., and I would check ... to confirm."

คนสัมภาษณ์มักถามต่อจนสุดความรู้ การบอกขอบเขตของตัวเองตรงๆ คือส่วนหนึ่งของคำตอบที่ดี
