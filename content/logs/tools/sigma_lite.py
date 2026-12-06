"""sigma_lite.py — ตัวประเมินกฎสไตล์ Sigma แบบย่อ (เพื่อการเรียนรู้ ไม่ใช่ sigma-cli)
รองรับ: field, field|contains, field|startswith, field|endswith, field|re, ค่าเป็น list (OR),
        condition: selection and not filter / 1 of sel_* / all of sel_*"""
import re, yaml
def _match(ev, key, want):
    field, _, mod = key.partition("|")
    got = str(ev.get(field, ""))
    vals = want if isinstance(want, list) else [want]
    def one(v):
        v = str(v)
        if mod == "contains":   return v.lower() in got.lower()
        if mod == "startswith": return got.lower().startswith(v.lower())
        if mod == "endswith":   return got.lower().endswith(v.lower())
        if mod == "re":         return re.search(v, got) is not None
        return got.lower() == v.lower()
    return any(one(v) for v in vals)
def _sel(ev, sel):
    return all(_match(ev, k, w) for k, w in sel.items())
def _cond(ev, det, cond):
    toks = re.findall(r'\(|\)|\w+(?:\*)?|\S', cond)
    pos = 0
    def peek(): return toks[pos] if pos < len(toks) else None
    def eat():
        nonlocal pos; pos += 1; return toks[pos-1]
    def atom():
        t = eat()
        if t == "(":
            v = expr(); eat(); return v
        if t == "not": return not atom()
        if t in ("1", "all") and peek() == "of":
            eat(); pat = eat()
            names = [n for n in det if n != "condition" and re.fullmatch(pat.replace("*", ".*"), n)]
            res = [_sel(ev, det[n]) for n in names]
            return any(res) if t == "1" else (all(res) and bool(res))
        return _sel(ev, det[t])
    def conj():
        v = atom()
        while peek() == "and": eat(); v = atom() and v
        return v
    def expr():
        v = conj()
        while peek() == "or": eat(); v = conj() or v
        return v
    return expr()
def load_rule(text): return yaml.safe_load(text)
def matches(rule, ev):
    det = rule["detection"]
    return _cond(ev, det, det["condition"])
