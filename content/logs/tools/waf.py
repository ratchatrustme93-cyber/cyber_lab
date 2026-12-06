import re,collections as C
LOG="../web-access.log"
RULES={"sqli":re.compile(r"(?i)(union(%20|\+|\s)+select|'(%20|\s)*or(%20|\s)|order(%20|\s)+by|sleep\(|--)"),
       "traversal":re.compile(r"(?i)(\.\./|%2e%2e)"),
       "xss":re.compile(r"(?i)(<script|%3cscript|onerror=)")}
hit=C.Counter(); ips=C.defaultdict(set); n=0; ua=C.Counter()
for l in open(LOG):
    m=re.search(r'"(?:GET|POST) (\S+)',l)
    if not m: continue
    n+=1
    for k,rx in RULES.items():
        if rx.search(m.group(1)):
            hit[k]+=1; ips[k].add(l.split()[0])
print("requests",n,dict(hit),{k:sorted(v) for k,v in ips.items()})
