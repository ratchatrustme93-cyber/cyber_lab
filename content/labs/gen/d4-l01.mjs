// D4-L01 "สร้าง coverage map ที่ซื่อตรง" — inventory ที่ล้าสมัย + ingest log 7 วัน (DNS หยุดส่ง) + rule ที่ปิด/ไม่เคยทดสอบ/ID เก่า
import { rng, build, Q, T, pad } from './lib.mjs'
const { ri } = rng(4401)
const SRC = { process: 'process', auth: 'auth', dns: 'dns', proxy: 'proxy', fileaudit: 'fileaudit', email: 'email' }
const stopped = 'dns', lastDay = '2026-12-02', none = 'email'
const days = Array.from({ length: 7 }, (_, i) => `2026-12-${pad(i + 1)}`)
const ingest = []
for (const d of days) for (let h = 0; h < 24; h++) for (const s of Object.keys(SRC)) {
  if (s === none || (s === stopped && d > lastDay)) continue
  ingest.push(`${d} ${pad(h)}:00 source=${s} events=${ri(200, 4000)}`)
}
// technique, name, priority, source
const tech = [
  ['T1566.001', 'Spearphishing Attachment', 'P1', 'email'], ['T1204.002', 'Malicious File', 'P1', 'process'], ['T1059.001', 'PowerShell', 'P1', 'process'], ['T1053.005', 'Scheduled Task', 'P1', 'process'],
  ['T1003.001', 'LSASS Memory', 'P1', 'process'], ['T1110.003', 'Password Spraying', 'P1', 'auth'], ['T1078', 'Valid Accounts', 'P1', 'auth'], ['T1021.001', 'Remote Desktop', 'P1', 'auth'],
  ['T1071.004', 'DNS C2', 'P1', 'dns'], ['T1048', 'Exfil Over Alternative Protocol', 'P1', 'dns'], ['T1567.002', 'Exfil to Cloud Storage', 'P1', 'proxy'], ['T1071.001', 'Web C2', 'P2', 'proxy'],
  ['T1560.001', 'Archive via Utility', 'P2', 'process'], ['T1087.002', 'Domain Account Discovery', 'P2', 'process'], ['T1486', 'Data Encrypted for Impact', 'P1', 'fileaudit'], ['T1685.005', 'Clear Windows Event Logs', 'P1', 'process'],
]
// rule, technique, enabled, last_test, result
const rules = [
  ['R01', 'T1204.002', 'yes', '2026-11-18', 'pass'], ['R02', 'T1059.001', 'yes', '2026-12-01', 'pass'], ['R03', 'T1059.001', 'yes', 'never', '-'], ['R04', 'T1053.005', 'no', '2026-10-02', 'pass'],
  ['R05', 'T1003.001', 'yes', '2026-11-05', 'pass'], ['R06', 'T1110.003', 'yes', '2026-05-12', 'pass'], ['R07', 'T1078', 'yes', 'never', '-'], ['R08', 'T1071.004', 'yes', '2026-10-20', 'pass'],
  ['R09', 'T1048', 'yes', '2026-11-11', 'pass'], ['R10', 'T1071.001', 'yes', 'never', '-'], ['R11', 'T1560.001', 'no', 'never', '-'], ['R12', 'T1486', 'yes', '2026-11-25', 'fail'],
  ['R13', 'T1070.001', 'yes', '2026-11-28', 'pass'], ['R14', 'T1566.001', 'yes', '2026-11-02', 'pass'], ['R15', 'T1021.001', 'no', '2026-03-01', 'fail'],
]
const remap = { 'T1070.001': 'T1685.005' }
const CUT = '2026-09-08'
const score = ([id, , , src]) => {
  if (src === none || src === stopped) return 0
  const on = rules.filter((r) => (remap[r[1]] ?? r[1]) === id && r[2] === 'yes')
  if (!on.length) return 1
  return on.some((r) => r[4] === 'pass' && r[3] >= CUT) ? 3 : 2
}
const sc = tech.map((t) => [t[0], score(t), t[2]])
const n = (v) => sc.filter((x) => x[1] === v).length
const p1gap = sc.filter((x) => x[2] === 'P1' && x[1] <= 1).map((x) => x[0])
const disabled = rules.filter((r) => r[2] === 'no').length
const neverOn = rules.filter((r) => r[2] === 'yes' && r[3] === 'never').length
const claimed = new Set(rules.map((r) => r[1])).size
console.log({ claimed, s0: n(0), s1: n(1), s2: n(2), s3: n(3), p1gap, disabled, neverOn, sc: sc.map((x) => x[0] + '=' + x[1]).join(' ') })
const csv = (head, rows) => head + '\n' + rows.map((r) => r.join(',')).join('\n') + '\n'
build({
  id: 'D4-L01', module: 'D4', minutes: 60, title: 'สร้าง Coverage Map ที่ซื่อตรง จากข้อมูลจริงไม่ใช่จากป้าย', dirs: ['/home/somchai/soc', '/home/somchai/report'],
  story: `ผู้บริหารได้สไลด์ว่า "เราตรวจจับได้ ${claimed} เทคนิค" ก่อนประชุมคุณต้องตรวจจากของจริง ใน /home/somchai/soc มี techniques.csv (ที่เราห่วง), rules.csv, sources.txt (เอกสาร inventory), ingest.log (ข้อมูลที่เข้าจริง 1-7 ธ.ค.) และ scoring.txt (เกณฑ์) วันนี้คือ 2026-12-07 ระวัง: เอกสารอาจไม่ตรงกับความจริง, rule อาจถูกปิด และป้าย ATT&CK อาจเก่า`,
  files: [
    { path: '/home/somchai/soc/techniques.csv', content: csv('technique,name,priority,source', tech) },
    { path: '/home/somchai/soc/rules.csv', content: csv('rule,technique,enabled,last_test,result', rules) },
    { path: '/home/somchai/soc/ingest.log', content: ingest.join('\n') + '\n' },
    { path: '/home/somchai/soc/sources.txt', content: 'inventory (แก้ล่าสุด 2026-09-30)\nprocess: ok\nauth: ok\ndns: ok\nproxy: ok\nfileaudit: ok\nemail: ยังไม่ส่ง log เข้า SIEM\n' },
    { path: '/home/somchai/soc/scoring.txt', content: `0 = แหล่ง log ของเทคนิคไม่มีหรือหยุดส่ง\n1 = มี log แต่ไม่มี rule ที่ enabled=yes\n2 = มี rule เปิด แต่ไม่เคยทดสอบ / fail / ผลเก่ากว่า ${CUT} (90 วัน)\n3 = มี rule เปิด ทดสอบ pass ตั้งแต่ ${CUT}\nหนึ่งเทคนิคหลาย rule: ใช้คะแนนสูงสุด\nATT&CK v19+: รายการ "Clear Windows Event Logs" อยู่ที่ T1685.005 (rule เก่าอาจติดป้าย T1070.001)\n` },
  ],
  goals: [
    T('g1', 'ตรวจว่าแหล่ง log ส่งจริงถึงวันไหน', { type: 'ran', re: 'ingest' }, ['grep source=dns soc/ingest.log | tail -3', 'ลองทีละแหล่ง', 'เทียบกับ sources.txt']),
    Q('q1', 'แหล่งใดที่ inventory บอกว่า ok แต่หยุดส่งแล้ว', stopped, ["grep 2026-12-07 soc/ingest.log | awk '{print $3}' | sort -u", 'เทียบกับรายชื่อใน sources.txt', 'เกี่ยวกับการแปลงชื่อโดเมน']),
    Q('q2', 'แหล่งนั้นส่งข้อมูลวันสุดท้ายเมื่อใด (YYYY-MM-DD)', lastDay, ['grep source=dns soc/ingest.log | tail -1', 'ดูวันที่หน้าบรรทัด', 'ต้นเดือนธันวาคม']),
    Q('q3', 'มี rule ที่ถูกปิด (enabled=no) กี่ตัว', disabled, ['grep ,no, soc/rules.csv | wc -l', 'คอลัมน์ที่สาม', 'น้อยกว่า 5']),
    Q('q4', 'มี rule ที่เปิดอยู่แต่ไม่เคยทดสอบกี่ตัว', neverOn, ['grep ,yes,never, soc/rules.csv | wc -l', 'enabled=yes และ last_test=never', 'น้อยกว่า 5']),
    Q('q5', 'rule ใดติดป้าย technique ID เก่า (ตอบรหัส rule)', 'R13', ['grep T1070 soc/rules.csv', 'อ่านบรรทัดท้ายของ scoring.txt', 'ขึ้นต้น R1']),
    Q('q6', 'ตามเกณฑ์ มีกี่เทคนิคที่ได้คะแนน 3 จริง', n(3), ['ไล่ทีละเทคนิคใน techniques.csv', 'แหล่งหยุดส่ง = 0 แม้ rule จะผ่าน; อย่าลืมแปลง ID เก่า', 'น้อยกว่าครึ่งของที่สไลด์อ้าง']),
    Q('q7', 'มีเทคนิค P1 กี่ข้อที่ได้คะแนน 0 หรือ 1', p1gap.length, ['เริ่มจากแหล่ง email และ dns', 'แล้วดู P1 ที่ rule ถูกปิด', 'มากกว่า 3']),
    T('t1', 'เขียน report/gaps-p1.txt ให้มีเทคนิค P1 ที่ได้ 0-1 ครบ (หนึ่งบรรทัดต่อข้อ)', { type: 'fileHas', path: '/home/somchai/report/gaps-p1.txt', all: p1gap.map((x) => x.replace('.', '\\.')) }, [`echo "${p1gap[0]} score=0 ยังไม่ส่ง email log" >> report/gaps-p1.txt`, 'บอกสาเหตุของแต่ละข้อ', 'คำตอบ q7 คือจำนวนบรรทัด']),
    T('t2', 'เขียน report/layer.json ให้มี techniqueID, score และ T1685.005', { type: 'fileHas', path: '/home/somchai/report/layer.json', all: ['techniqueID', 'score', 'T1685\\.005'] }, [`echo '{"domain":"enterprise-attack","techniques":[{"techniqueID":"T1685.005","score":3}]}' > report/layer.json`, 'ดูตัวอย่างในบท D4-02', 'ใส่เทคนิคอื่นเพิ่มได้']),
    T('t3', 'สรุปสำหรับผู้บริหารใน report/summary.txt ให้กล่าวถึง DNS และงานแรกที่ต้องทำ (ใช้คำว่า DNS และ ทดสอบ)', { type: 'fileHas', path: '/home/somchai/report/summary.txt', all: ['DNS', 'ทดสอบ'] }, ['echo "DNS log หยุดส่งตั้งแต่ 3 ธ.ค. ต้องซ่อมก่อน แล้วทดสอบ rule ที่ยังไม่เคยลอง" >> report/summary.txt', 'ภาษาที่ผู้บริหารเข้าใจ', 'บอกว่าตัวเลขจริงต่างจากสไลด์']),
  ],
  debrief: `สรุป: สไลด์อ้าง ${claimed} เทคนิค แต่ได้คะแนน 3 จริง ${n(3)} จาก ${tech.length} (0 = ${n(0)}, 1 = ${n(1)}, 2 = ${n(2)}). DNS หยุดส่งหลัง ${lastDay} ทั้งที่ inventory ยังเขียนว่า ok ทำให้ DNS C2 และ exfil มองไม่เห็นแม้ rule เคยผ่าน. P1 ที่ต้องปิด: ${p1gap.join(', ')}. ลำดับแนะนำ: ซ่อม DNS และตั้ง alert เมื่อแหล่ง log เงียบ → ตรวจ rule ที่ปิด (scheduled task, RDP) → ทดสอบ rule ที่ไม่เคยลองและ rule ransomware ที่ fail → ส่ง email log เข้า SIEM. R13 ยังทำงานได้ แต่ต้องแก้ป้ายเป็น T1685.005 ไม่อย่างนั้นหายจากแผนที่.`,
})
