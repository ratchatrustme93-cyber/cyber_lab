"""iam_lint.py — ตรวจ IAM policy (รูปแบบ JSON แบบ AWS) หาสิทธิ์กว้างเกิน เพื่อการเรียนรู้"""
import json,sys
def lint(pol):
    out=[]
    for st in pol.get("Statement",[]):
        if st.get("Effect")!="Allow": continue
        A=st.get("Action"); A=[A] if isinstance(A,str) else A
        R=st.get("Resource"); R=[R] if isinstance(R,str) else R
        if "*" in A: out.append(("HIGH","Action *"))
        for a in A:
            if a.endswith(":*") and a!="*": out.append(("MED",f"service wildcard {a}"))
            if a in ("iam:PassRole","iam:CreateAccessKey","iam:AttachUserPolicy","sts:AssumeRole") : out.append(("MED",f"privilege-escalation-prone {a}"))
        if "*" in R and "*" not in A: out.append(("MED","Resource * with specific actions"))
        if "*" in R and "*" in A: out.append(("CRIT","Action * on Resource * (admin)"))
        if "Condition" not in st and any(a.startswith("iam:") for a in A): out.append(("LOW","iam action without Condition"))
    return out
if __name__=="__main__":
    for f in sys.argv[1:]:
        print(f); [print(" ",*x) for x in lint(json.load(open(f)))]
