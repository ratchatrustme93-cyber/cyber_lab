#!/usr/bin/env python3
"""สแกนพอร์ต TCP แบบ connect ขนาดเล็ก — ออกแบบให้สแกนได้เฉพาะ loopback (127.0.0.0/8) เท่านั้น
(ตัวอย่างของ "ข้อจำกัดในเครื่องมือ" ตามกฎ Rules of Engagement ใน C9: เครื่องมือของเราเองต้องไม่ยิงนอกขอบเขต)
ใช้: python3 portscan_lite.py 127.0.0.1 1-10000"""
import ipaddress, socket, sys, time
from concurrent.futures import ThreadPoolExecutor

def main():
    host, rng = sys.argv[1], sys.argv[2] if len(sys.argv) > 2 else '1-1024'
    ip = ipaddress.ip_address(socket.gethostbyname(host))
    if not ip.is_loopback:
        sys.exit(f'ปฏิเสธ: {ip} ไม่ใช่ loopback — เครื่องมือนี้สแกนได้แต่เครื่องตัวเอง (กฎ RoE)')
    lo, hi = map(int, rng.split('-'))
    def probe(p):
        s = socket.socket(); s.settimeout(0.3)
        try:
            return p if s.connect_ex((str(ip), p)) == 0 else None
        finally:
            s.close()
    t = time.time()
    with ThreadPoolExecutor(200) as ex:
        open_ports = sorted(p for p in ex.map(probe, range(lo, hi + 1)) if p)
    print(f'{ip} พอร์ตเปิด: {open_ports}  ({hi - lo + 1} พอร์ตใน {time.time() - t:.2f}s)')

main()
