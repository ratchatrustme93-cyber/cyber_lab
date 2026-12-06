import sqlite3
db=sqlite3.connect(":memory:")
db.execute("create table users(id integer primary key, name text, pw text)")
db.executemany("insert into users(name,pw) values(?,?)",[("anan","h1"),("admin","h2")])
def bad(name):  return db.execute("select id,name from users where name='"+name+"'").fetchall()
def good(name): return db.execute("select id,name from users where name=?",(name,)).fetchall()
for v in ("anan","x' OR '1'='1"):
    print(repr(v),"bad:",len(bad(v)),"good:",len(good(v)))
# ORDER BY ไม่ bind ได้ -> allowlist
COLS={"name","id"}
def sort(col):
    if col not in COLS: raise ValueError("bad col")
    return db.execute(f"select name from users order by {col}").fetchall()
print(sort("name"))
try: sort("name; drop table users")
except ValueError as e: print("rejected:",e)
