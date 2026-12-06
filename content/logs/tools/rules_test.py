import sys; sys.path.insert(0,'.')
from sigma_lite import load_rule, matches
RULE = load_rule("""
title: sudo creates privileged account
detection:
  sel_cmd:
    event: sudo
    raw|contains:
      - useradd
      - adduser
  sel_grp:
    raw|contains: ' sudo '
  filter_change_window:
    user: ansible
  condition: sel_cmd and sel_grp and not filter_change_window
""")
pos = {"event":"sudo","user":"deploy","raw":"sudo: deploy : COMMAND=/usr/sbin/useradd -m -G sudo backup2"}
neg1 = {"event":"sudo","user":"deploy","raw":"sudo: deploy : COMMAND=/usr/bin/apt update"}
neg2 = {"event":"sudo","user":"ansible","raw":"sudo: ansible : COMMAND=/usr/sbin/useradd -m -G sudo svc1"}
assert matches(RULE,pos) is True
assert matches(RULE,neg1) is False
assert matches(RULE,neg2) is False
print("3/3 tests passed")
# ทดสอบกับ log จริงของโปรเจกต์
import sqlite3; from mini_siem import load
db=sqlite3.connect(":memory:"); load("../auth.log",db)
db.row_factory=sqlite3.Row
hits=[dict(r) for r in db.execute("select * from ev") if matches(RULE,dict(r))]
print(len(hits),"hit(s):",[h["ts"] for h in hits])
