#!/usr/bin/env python3
"""จัดระเบียบรายชื่อ subdomain จากแหล่ง passive (ข้อมูลสังเคราะห์) — ตัดซ้ำ, ตัด wildcard, จัดกลุ่มตามความน่าสนใจ"""
import sys, re
seen = set()
for l in open(sys.argv[1] if len(sys.argv) > 1 else 'osint_sample.txt'):
    l = l.strip().lower()
    if not l or l.startswith('#') or l.startswith('*'): continue
    seen.add(l)
KEY = re.compile(r'(dev|admin|staging|old|backup|git|jira|vpn)')
inter = sorted(h for h in seen if KEY.search(h.split('.')[0]))
other = sorted(seen - set(inter))
print(f'ไม่ซ้ำ {len(seen)} ชื่อ | น่าสนใจ (ชื่อบอกว่าไม่ใช่หน้าเว็บสาธารณะ) {len(inter)}:')
for h in inter: print('  *', h)
print('ที่เหลือ:'); [print('   ', h) for h in other]
