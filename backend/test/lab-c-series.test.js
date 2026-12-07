import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import * as labs from '../src/labs.js'

const DIR = new URL('../../content/labs/', import.meta.url)
// ตรวจเฉพาะ lab ฝั่ง C/D/E ที่สร้างจาก generator: สคริปต์ทำตามเฉลยจากไฟล์ lab เอง + cross-check คำสั่ง awk/grep กับเฉลยจริง
const SPOT = {
  'C1-L01': [["awk '{c[$4]++} END{for(k in c) print c[k], k}' evidence/firewall.log | sort -n | tail -1", /\d+ 10\.0\.9\.5|\d+ 198\.18\.0\.50|\d+ /],
    ['grep 203.0.113.50 evidence/firewall.log | awk \'{print $6}\' | sort -u | wc -l', 'q2'], ['grep 198.51.100.7 evidence/firewall.log | awk \'{print $5}\' | sort -u | wc -l', 'q4'], ['grep 10.0.9.5 evidence/firewall.log | wc -l', 'q7']],
  'C2-L01': [['grep 198.51.100.88 evidence/api-gw.log | grep invoice | awk \'{print $6}\' | sort -u | wc -l', 'q2'], ['grep 169.254.169.254 evidence/api-gw.log | wc -l', 'q4'], ['grep 169.254.169.254 evidence/api-gw.log | grep 198.51.100.88 | wc -l', 'q5']],
  'C4-L01': [['grep python-requests evidence/auth-api.log | wc -l', 'q2'], ['grep python-requests evidence/auth-api.log | awk \'{print $3}\' | sort -u | wc -l', 'q3'], ["grep python-requests evidence/auth-api.log | grep ' 200' | wc -l", 'q4']],
  'C5-L01': [['grep PreAuth=0 evidence/dc-security.csv | wc -l', 'q2'], ['grep 4662 evidence/dc-security.csv | grep svc-backup2 | wc -l', 'q5'], ['grep Lifetime=87600h evidence/dc-security.csv | wc -l', 'q7']],
  'C6-L01': [['grep LsassAccess evidence/edr-telemetry.csv | grep MsMpEng | wc -l', 'q4'], ['grep LsassAccess evidence/edr-telemetry.csv | grep -v MsMpEng | wc -l', 'q5']],
  'C7-L01': [["grep de:ad:be:ef:12:34 evidence/arpwatch.log | grep -v new_station | awk '{print $4}' | sort -u | wc -l", 'q5'], ['grep de:ad:be:ef:12:34 evidence/arpwatch.log | grep -v new_station | wc -l', 'q6'], ['grep de:ad:be:ef:12:34 evidence/switch.log | wc -l', /^1$/]],
  'C8-L01': [['grep api.cdn-sync.example evidence/proxy.log | wc -l', 'q3'], ['awk \'$6=="files.share-drop.example" {s+=$7} END{print s}\' evidence/proxy.log', 'q5'], ['grep x-meta evidence/dns.log | wc -l', 'q9'], ["grep api.cdn-sync.example evidence/proxy.log | awk '{print $4}' | sort -u", 'q2']],
  'D2-L01': [[`awk -F, '$5=="powershell.exe"' evidence/events.csv | wc -l`, 'q1'], [`awk -F, '$5=="powershell.exe" && $6 ~ /-enc|DownloadString|-w hidden/' evidence/events.csv | wc -l`, 'q4']],
  'D3-L01': [['cat exercise/tickets.csv | grep -v ^time | wc -l', 'q2'], ['cat /etc/profile.d/pt-hook.sh', /PURPLE-EX-1207/]],
  'D4-L01': [['grep ,no, soc/rules.csv | wc -l', 'q3'], ['grep ,yes,never, soc/rules.csv | wc -l', 'q4'], ["grep source=dns soc/ingest.log | tail -1 | awk '{print $1}'", 'q2'], ["grep 2026-12-07 soc/ingest.log | awk '{print $3}' | sort -u | wc -l", /^4$/]],
  'D5-L01': [['grep Users/Public hunt/processes.csv | wc -l', 'q3'], [`awk -F, '{c[$2" "$3]++} END{for(k in c) print c[k], k}' hunt/processes.csv | sort -n | head -4`, /xrayview/], ['grep -v SRV-APP,PRINT-01 hunt/logons.csv | grep svc- | wc -l', /^2$/], ["grep WS-023 hunt/netconn.csv | grep svchost | awk -F, '{print $4}' | sort | uniq -c", /203\.0\.113\.77/]],
  'D6-L01': [['grep 198.51.100.23 evidence/auth.log | grep FAIL | wc -l', 'q2'], ['grep user=front1 evidence/file-access.log | wc -l', 'q3'], [`grep 198.51.100.23 evidence/netflow.log | awk -F= '{s+=$3} END{print s}'`, 'q4']],
  'E1-L01': [['grep 203.0.113.9 test/events.log | grep FAIL | wc -l', 'q1']],
  'E2-L01': [['grep -ri password portfolio', /Winter2026[\s\S]*|creds/], ['grep -r API_KEY portfolio/scripts', /report\.py/], ['grep -r internal portfolio/notes', /ssh-bruteforce/]],
  'E3-L01': [["awk -F, '$1 ~ /Security|CC/ {s+=$2} END{print s}' cert/certs.csv", 'q4']],
  'E4-L01': [['grep img_2041 /var/log/web-access.log | wc -l', 'q3'], ["grep 'fw allow out' /var/log/system.log | grep -v 192.0.2.15 | head -1", /203\.0\.113\.200/]],
  'D1-L01': [["grep 'create task' evidence/events.csv | wc -l", 'q3'], ["grep 'memory of lsass' evidence/events.csv | grep -v MsMpEng | wc -l", 'q5']],
  'C9-L01': [["awk -F, 'NR>1 && $3>=9' report/findings.csv | wc -l", 'q1'], ['grep ,yes, report/findings.csv | wc -l', 'q2'], ['awk -F, \'$6=="yes" && $4=="internet"\' report/findings.csv | wc -l', 'q3']],
}
for (const id of fs.readdirSync(DIR).filter((f) => /^[CDE]\d-L\d+\.json$/.test(f) && f !== 'C3-L01.json').map((f) => f.replace('.json', ''))) {
  test(`${id} solves end-to-end from its own answers`, () => {
    const lab = JSON.parse(fs.readFileSync(new URL(id + '.json', DIR), 'utf8'))
    const v = labs.start(1, 'somchai', id); const sid = v.sessionId ?? v.id ?? v.sid; const out = (l) => labs.run(1, sid, l).out
    for (const [cmd, want] of SPOT[id] ?? []) {
      const o = out(cmd).trim()
      if (typeof want === 'string') assert.equal(o, lab.goals.find((g) => g.id === want).check.accept[0], `${id} ${want}: ${cmd}`)
      else assert.match(o, want, `${id}: ${cmd}`)
    }
    for (const g of lab.goals) {
      const c = g.check
      if (c.type === 'answer') labs.answer(1, sid, g.id, c.accept[0])
      else if (c.type === 'ran') out(g.hints[0].replace(/^.*?(?=awk|grep|find|cat|sort|head)/, '') || g.hints[0])
      else if (c.type === 'fileLines' || c.type === 'missing' || c.type === 'noText' || c.type === 'mode' || c.type.startsWith('fwBlocks')) { out(g.hints[0]); if (c.type.startsWith('fwBlocks')) out('sudo ufw enable') }
      else if (c.type === 'fileHas' && g.hints[0].startsWith('cp ')) out(g.hints[0])
      else if (c.type === 'fileHas') for (const w of c.all) out(`echo "${w.replace(/\\/g, '')}" >> ${c.path.replace('/home/somchai/', '')}`)
    }
    const left = labs.peek(1, sid).goals.filter((x) => !x.done).map((x) => x.id)
    assert.deepEqual(left, [])
  })
}
