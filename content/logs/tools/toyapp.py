#!/usr/bin/env python3
"""แอปของเล่นสำหรับ lab ของตัวเอง: จงใจมีช่องโหว่ 3 แบบ (/v1/*) คู่กับเวอร์ชันที่แก้แล้ว (/v2/*)
ผูกกับ 127.0.0.1 เท่านั้น (ปฏิเสธการรันบนที่อยู่อื่น) ข้อมูลทั้งหมดสมมติ ใช้ sqlite ในหน่วยความจำ
รัน: python3 toyapp.py   แล้วทดลองด้วย curl ที่ http://127.0.0.1:8765  (กด Ctrl+C เพื่อหยุด)"""
import html, posixpath, re, sqlite3, sys
from http.server import BaseHTTPRequestHandler, HTTPServer
from urllib.parse import parse_qs, urlparse

HOST, PORT = '127.0.0.1', 8765
db = sqlite3.connect(':memory:', check_same_thread=False)
db.executescript("""
CREATE TABLE products(id INTEGER, name TEXT, price INT);
INSERT INTO products VALUES (1,'pen',10),(2,'notebook',45),(3,'lamp',320);
CREATE TABLE invoices(id INTEGER, owner TEXT, total INT, note TEXT);
INSERT INTO invoices VALUES (101,'alice',500,'alice order'),(102,'bob',900,'bob order (private)');
""")
# ระบบไฟล์/บริการภายในแบบ "จำลองในหน่วยความจำ" — ไม่มี endpoint ใดแตะไฟล์จริง รันคำสั่งจริง หรือเชื่อมต่อเครือข่ายจริง
VFS = {'/app/public/readme.txt': 'public readme', '/app/private/secret.txt': 'SIMULATED SECRET (dummy)'}
INTERNAL = {'internal-admin.local': 'SIMULATED ADMIN PANEL (dummy)'}
SESSION_USER = {'alice-token': 'alice', 'bob-token': 'bob'}  # โทเคนสมมติ

class H(BaseHTTPRequestHandler):
    def send(self, code, body, ctype='text/html; charset=utf-8'):
        b = body.encode(); self.send_response(code); self.send_header('Content-Type', ctype)
        self.send_header('Content-Length', str(len(b))); self.end_headers(); self.wfile.write(b)
    def user(self):
        c = self.headers.get('Cookie', ''); t = c.split('token=')[-1] if 'token=' in c else ''
        return SESSION_USER.get(t)
    def do_GET(self):
        u = urlparse(self.path); q = {k: v[0] for k, v in parse_qs(u.query).items()}
        try:
            if u.path == '/v1/product':       # ช่องโหว่ 1: ต่อสตริงเข้า SQL
                rows = db.execute("SELECT name,price FROM products WHERE id = " + q.get('id', '0')).fetchall()
                return self.send(200, str(rows)) if rows else self.send(404, 'not found')
            if u.path == '/v2/product':       # แก้แล้ว: พารามิเตอร์ผูก + ตรวจชนิด
                if not q.get('id', '').isdigit(): return self.send(400, 'bad id')
                rows = db.execute("SELECT name,price FROM products WHERE id = ?", (int(q['id']),)).fetchall()
                return self.send(200, str(rows)) if rows else self.send(404, 'not found')
            if u.path == '/v1/search':        # ช่องโหว่ 2: สะท้อนค่าโดยไม่ escape
                return self.send(200, '<p>ผลค้นหา: ' + q.get('q', '') + '</p>')
            if u.path == '/v2/search':        # แก้แล้ว: escape เมื่อแสดง
                return self.send(200, '<p>ผลค้นหา: ' + html.escape(q.get('q', '')) + '</p>')
            if u.path.startswith('/v1/invoice/'):   # ช่องโหว่ 3: ไม่ตรวจเจ้าของ (IDOR)
                r = db.execute("SELECT * FROM invoices WHERE id = ?", (int(u.path.rsplit('/', 1)[1]),)).fetchone()
                return self.send(200, str(r)) if r else self.send(404, 'not found')
            if u.path.startswith('/v2/invoice/'):   # แก้แล้ว: ตรวจเจ้าของ (ตอบ 404 เหมือนไม่มี)
                me = self.user()
                r = db.execute("SELECT * FROM invoices WHERE id = ? AND owner = ?", (int(u.path.rsplit('/', 1)[1]), me)).fetchone()
                return self.send(200, str(r)) if r else self.send(404, 'not found')
            if u.path == '/v1/file':          # ช่องโหว่ 4 (จำลอง): path traversal — เอาชื่อไปต่อพาธแล้ว normalize
                path = posixpath.normpath('/app/public/' + q.get('name', ''))
                return self.send(200, VFS[path]) if path in VFS else self.send(404, 'not found: ' + path)
            if u.path == '/v2/file':          # แก้แล้ว: allowlist ชื่อ + ตรวจว่าผลลัพธ์ยังอยู่ใต้โฟลเดอร์ที่อนุญาต
                name = q.get('name', '')
                path = posixpath.normpath('/app/public/' + name)
                if not re.fullmatch(r'[A-Za-z0-9._-]+', name) or not path.startswith('/app/public/'): return self.send(400, 'bad name')
                return self.send(200, VFS[path]) if path in VFS else self.send(404, 'not found')
            if u.path == '/v1/ping':          # ช่องโหว่ 5 (จำลอง): ต่อสตริงเป็นคำสั่ง — แสดงคำสั่งที่ "จะ" รัน ไม่รันจริง
                return self.send(200, 'จะรันคำสั่ง (จำลอง ไม่ได้รันจริง): ping -c1 ' + q.get('host', ''), 'text/plain; charset=utf-8')
            if u.path == '/v2/ping':          # แก้แล้ว: ตรวจรูปแบบ hostname + ส่งเป็น argument list แยก ไม่ผ่าน shell
                h = q.get('host', '')
                if not re.fullmatch(r'[A-Za-z0-9.-]{1,253}', h): return self.send(400, 'bad host')
                return self.send(200, 'จะรัน (จำลอง) argv = ' + str(['ping', '-c1', h]), 'text/plain; charset=utf-8')
            if u.path == '/v1/fetch':         # ช่องโหว่ 6 (จำลอง): SSRF — เซิร์ฟเวอร์ดึง URL ที่ผู้ใช้ระบุ รวมถึงบริการภายใน
                host = urlparse(q.get('url', '')).hostname or ''
                return self.send(200, INTERNAL[host]) if host in INTERNAL else self.send(200, 'จำลอง: ดึงจากอินเทอร์เน็ตสาธารณะ ' + host)
            if u.path == '/v2/fetch':         # แก้แล้ว: allowlist โฮสต์ปลายทาง
                host = urlparse(q.get('url', '')).hostname or ''
                return self.send(200, 'จำลอง: ดึงจาก ' + host) if host in ('cdn.example.test', 'images.example.test') else self.send(403, 'host not allowed')
            if u.path in ('/v1/upload', '/v2/upload'):   # จำลองการตัดสินใจรับไฟล์จากชื่อ+ชนิดที่ผู้ใช้ส่งมา (ไม่รับไฟล์จริง)
                name, ctype = q.get('name', ''), q.get('type', '')
                if u.path == '/v1/upload':    # ช่องโหว่ 7: เชื่อ Content-Type และไม่ตรวจนามสกุลจริง
                    return self.send(200, 'accepted as ' + name) if ctype.startswith('image/') else self.send(400, 'not image')
                ext = name.rsplit('.', 1)[-1].lower() if '.' in name else ''
                if ext not in ('png', 'jpg', 'jpeg') or name.count('.') != 1 or ctype not in ('image/png', 'image/jpeg'): return self.send(400, 'rejected')
                return self.send(200, 'accepted, stored as random-name.' + ext)
            return self.send(404, 'not found')
        except Exception as e:                # v1 เปิดเผยข้อความ error ออกไป (ข้อมูลรั่วอีกชั้น)
            return self.send(500, 'error: ' + str(e))
    def log_message(self, f, *a): sys.stderr.write('%s %s\n' % (self.address_string(), f % a))

if __name__ == '__main__':
    if HOST != '127.0.0.1': sys.exit('ผูกได้เฉพาะ 127.0.0.1')
    HTTPServer((HOST, PORT), H).serve_forever()
