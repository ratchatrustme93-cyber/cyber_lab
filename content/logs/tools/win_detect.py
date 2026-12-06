"""win_detect.py — ตัวตรวจจับ 4 รูปแบบบน win-security.csv (ข้อมูลสังเคราะห์) เพื่อการเรียนรู้"""
import csv, collections as C
from datetime import datetime as D
T = lambda s: D.strptime(s, "%Y-%m-%d %H:%M:%S")
R = list(csv.DictReader(open("../win-security.csv")))
# 1) password spray: 4625 จาก IP เดียว หลายบัญชี
f = C.defaultdict(set); n = C.Counter()
for r in R:
    if r["EventID"] == "4625": f[r["SourceIP"]].add(r["Account"]); n[r["SourceIP"]] += 1
for ip, a in f.items():
    if len(a) >= 10: print("SPRAY", ip, "fails", n[ip], "accounts", len(a))
# 2) kerberoasting: 4769 enc=0x17 หลาย SPN ต่อบัญชีใน 5 นาที
k = [r for r in R if r["EventID"] == "4769" and "enc=0x17" in r["Detail"]]
by = C.defaultdict(list)
for r in k: by[(r["Account"], r["SourceIP"])].append(r)
for (acct, ip), L in by.items():
    spn = {r["Detail"].split()[2] for r in L}
    span = (T(L[-1]["Time"]) - T(L[0]["Time"])).seconds
    if len(spn) >= 5: print("KERBEROAST", acct, ip, "spn", len(spn), "span_s", span, "first", L[0]["Time"])
# 3) บัญชีใหม่เข้ากลุ่มสิทธิ์สูงภายใน 5 นาที
cr = {r["Detail"].split()[-1]: r for r in R if r["EventID"] == "4720"}
for r in R:
    if r["EventID"] == "4728":
        u = r["Detail"].split()[0]
        if u in cr: print("NEWADMIN", u, "gap_s", (T(r["Time"]) - T(cr[u]["Time"])).seconds)
# 4) ล้าง audit log
for r in R:
    if r["EventID"] == "1102": print("LOGCLEAR", r["Time"], r["Account"])
