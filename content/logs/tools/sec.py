import re,sys
PAT={"aws_key":r"AKIA[0-9A-Z]{16}","private_key":r"-----BEGIN (?:RSA |EC |OPENSSH )?PRIVATE KEY-----","generic":r"(?i)(password|secret|token|api[_-]?key)\s*[=:]\s*['\"][^'\"]{8,}['\"]"}
txt=sys.stdin.read()
for k,p in PAT.items():
    for m in re.finditer(p,txt): print(k,"->",m.group(0)[:12]+"...")
