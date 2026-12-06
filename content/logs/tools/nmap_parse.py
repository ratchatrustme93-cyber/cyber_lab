#!/usr/bin/env python3
"""อ่านผล nmap -oX แล้วสรุปเป็นตาราง inventory (host,port,service,product,flag) พร้อมธงที่ควรตรวจต่อ
ใช้: python3 nmap_parse.py scan.xml"""
import sys, xml.etree.ElementTree as ET
RISKY = {21: 'FTP ไม่เข้ารหัส', 23: 'Telnet ไม่เข้ารหัส', 445: 'SMB เปิดสู่เครือข่าย', 3389: 'RDP เปิดสู่เครือข่าย', 5432: 'ฐานข้อมูลเปิดรับ (ตรวจว่าผูก loopback/ไฟร์วอลล์)', 3306: 'ฐานข้อมูลเปิดรับ', 631: 'CUPS/IPP (ปิดถ้าไม่ใช้พิมพ์)'}
root = ET.parse(sys.argv[1]).getroot()
print('host,port,proto,state,service,product,flag')
for h in root.findall('host'):
    addr = h.find('address').get('addr')
    for p in h.findall('./ports/port'):
        st = p.find('state').get('state'); sv = p.find('service')
        port = int(p.get('portid'))
        name = sv.get('name') if sv is not None else ''
        prod = ((sv.get('product') or '') + ' ' + (sv.get('version') or '')).strip() if sv is not None else ''
        guess = 'เดาจากเลขพอร์ต' if sv is not None and sv.get('method') == 'table' else ''
        print(','.join([addr, str(port), p.get('protocol'), st, name, prod, '; '.join(x for x in (RISKY.get(port, ''), guess) if x)]))
