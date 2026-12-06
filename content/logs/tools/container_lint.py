"""container_lint.py — ตรวจ docker-compose.yml/Dockerfile ว่ามีการตั้งค่าเสี่ยง (ตัวอย่างเพื่อเรียนรู้ ไม่ใช่ทดแทน Trivy/Docker Bench)"""
import sys, yaml
def lint_compose(doc):
    out=[]
    for name,s in (doc.get("services") or {}).items():
        if s.get("privileged"): out.append((name,"HIGH","privileged: true"))
        for v in s.get("volumes",[]) or []:
            if "docker.sock" in str(v): out.append((name,"HIGH","mount docker.sock"))
            if str(v).startswith("/:") or str(v).startswith("/etc"): out.append((name,"HIGH",f"mount host path {v}"))
        if s.get("network_mode")=="host": out.append((name,"MED","network_mode: host"))
        for p in s.get("ports",[]) or []:
            ps=str(p)
            if ps.count(":")==1 or ps.startswith("0.0.0.0"): out.append((name,"MED",f"port exposed on all interfaces: {ps}"))
        if "user" not in s: out.append((name,"MED","no user: (runs as image default, often root)"))
        if "cap_drop" not in s: out.append((name,"LOW","no cap_drop"))
        if str(s.get("image","")).endswith(":latest") or ":" not in str(s.get("image","x:y")): out.append((name,"LOW","unpinned image tag"))
        for e in (s.get("environment") or []):
            if any(k in str(e).upper() for k in ("PASSWORD=","SECRET=","TOKEN=")): out.append((name,"HIGH",f"secret in environment: {str(e).split('=')[0]}"))
    return out
def lint_dockerfile(text):
    out=[]; user=False
    for i,l in enumerate(text.splitlines(),1):
        t=l.strip()
        if t.upper().startswith("USER ") and t.split()[1] not in ("root","0"): user=True
        if t.upper().startswith("FROM ") and (":latest" in t or ":" not in t.split()[1]): out.append((i,"LOW","unpinned base image"))
        if t.upper().startswith("ADD http"): out.append((i,"MED","ADD from URL (use curl + checksum)"))
        if "curl" in t and "| sh" in t or "| bash" in t: out.append((i,"HIGH","pipe to shell"))
    if not user: out.append((0,"MED","no non-root USER"))
    return out
if __name__=="__main__":
    for r in lint_compose(yaml.safe_load(open(sys.argv[1]))): print(*r)
