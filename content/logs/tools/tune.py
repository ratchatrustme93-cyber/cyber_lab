"""tune.py — ทดลองปรับเกณฑ์/หน้าต่างเวลาของกฎ "ล้มเหลวแล้วสำเร็จ" กับ auth.log สังเคราะห์"""
import sqlite3, sys; sys.path.insert(0,'.')
from mini_siem import load
db=sqlite3.connect(":memory:"); load("../auth.log",db)
def alerts(window, n):
    q=f"""select s.src_ip,s.user,s.ts,(select count(*) from ev f where f.event='ssh_fail' and f.src_ip=s.src_ip
      and f.ts<s.ts and f.ts>=strftime('%Y-%m-%dT%H:%M:%S',s.ts,'-{window}')) fails
      from ev s where s.event='ssh_ok'"""
    return [r for r in db.execute(q) if r[3]>=n]
print("window     thr  alerts  ips")
for w in ("1 minutes","30 minutes","6 hours","1 days"):
    for n in (1,3,10):
        a=alerts(w,n); print(f"{w:<10} >={n:<3} {len(a):<6} {sorted({r[0] for r in a})}")
