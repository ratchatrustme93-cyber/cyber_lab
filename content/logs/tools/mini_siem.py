import re, sqlite3, sys
RX = re.compile(r'^(\w{3})\s+(\d+)\s+(\d\d:\d\d:\d\d)\s+(\S+)\s+([\w\-/]+)(?:\[\d+\])?:\s+(.*)$')
def load(path, db):
    db.execute("create table if not exists ev(ts text, host text, proc text, event text, user text, src_ip text, raw text)")
    for line in open(path):
        m = RX.match(line.rstrip("\n"))
        if not m: continue
        mon, day, t, host, proc, msg = m.groups()
        ts = f"2026-12-{int(day):02d}T{t}"          # ชุดสังเคราะห์: ธ.ค. 2026
        ev = user = ip = None
        f = re.match(r'Failed password for (?:invalid user )?(\S+) from (\S+)', msg)
        a = re.match(r'Accepted (\w+) for (\S+) from (\S+)', msg)
        if f: ev, user, ip = "ssh_fail", f.group(1), f.group(2)
        elif a: ev, user, ip = "ssh_ok", a.group(2), a.group(3)
        elif proc == "sudo" and "COMMAND=" in msg: ev, user = "sudo", msg.split(":")[0].strip()
        db.execute("insert into ev values(?,?,?,?,?,?,?)", (ts, host, proc, ev, user, ip, line.rstrip()))
    db.commit()
if __name__ == "__main__":
    db = sqlite3.connect(":memory:"); load(sys.argv[1], db)
    print(db.execute("select count(*), sum(event='ssh_fail'), sum(event='ssh_ok'), sum(event='sudo') from ev").fetchone())
