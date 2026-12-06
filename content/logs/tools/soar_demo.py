"""soar_demo.py — playbook อัตโนมัติจำลอง (dry-run): enrich -> ตัดสิน -> เสนอ action ที่ต้องอนุมัติ"""
import csv
ALLOW={"10.0.0.12","10.0.0.54"}
def enrich(ip): return {"ip":ip,"internal":ip.startswith("10."),"allowlisted":ip in ALLOW}
def playbook(alert,approve=lambda a:False,dry_run=True):
    e=enrich(alert["src_ip"]); log=[("enrich",e)]
    if e["allowlisted"]: log.append(("close","benign: allowlisted")); return log
    action={"type":"block_ip","ip":alert["src_ip"],"ttl_min":60}
    if e["internal"]: action["needs"]="human (internal host)"
    if action.get("needs") or not approve(action): log.append(("proposed",action)); return log
    log.append(("DRYRUN" if dry_run else "EXEC",action)); return log
if __name__=="__main__":
    for a in ({"src_ip":"10.0.0.12"},{"src_ip":"203.0.113.50"},{"src_ip":"10.0.0.99"}):
        print(a["src_ip"],"->",playbook(a))
    print("approved:",playbook({"src_ip":"203.0.113.50"},approve=lambda x:True))
