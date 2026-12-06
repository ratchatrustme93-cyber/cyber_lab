// สร้าง lab B4-L01 "จับคู่ IOC feed กับ proxy log" — feed ~300 รายการ (คุณภาพต่างกัน) + proxy log ~3,000 บรรทัด
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
const OUT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../B4-L01.json')
let seed = 20261212
const rnd = () => { seed |= 0; seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296 }
const ri = (a, b) => a + Math.floor(rnd() * (b - a + 1))
const pick = (a) => a[Math.floor(rnd() * a.length)]
const pad = (n) => String(n).padStart(2, '0')
const ts = (t) => `${pad(Math.floor(t / 3600))}:${pad(Math.floor(t / 60) % 60)}:${pad(t % 60)}`
// ---- feed: indicator,type,source,confidence,expires,note
const feed = []
const word = () => pick(['alpha', 'beta', 'gamma', 'delta', 'omega', 'sigma', 'nova', 'zeta', 'kilo', 'echo']) + ri(10, 99)
for (let i = 0; i < 240; i++) feed.push([`${word()}-${pick(['cdn', 'api', 'sync', 'login', 'mail'])}.bad-${ri(100, 999)}.example`, 'domain', pick(['osint-a', 'osint-b', 'vendor-x']), ri(30, 75), pick(['2027-03-01', '2027-02-01']), 'generic'])
for (let i = 0; i < 40; i++) feed.push([`192.0.2.${ri(1, 250)}`.replace(/^/, ''), 'ip', 'osint-a', ri(30, 75), '2027-02-01', 'generic'])
// รายการคุณภาพสูง ยังไม่หมดอายุ (ที่ควรสนใจ)
const HI = [['cdn-update-check.example', 'domain'], ['pay-secure-login.example', 'domain'], ['203.0.113.77', 'ip'], ['drop-files-sync.example', 'domain'], ['198.51.100.140', 'ip']]
for (const [x, t] of HI) feed.push([x, t, 'vendor-x', ri(90, 99), '2027-06-01', 'active campaign'])
// ตัวหลอก: หมดอายุแล้ว (ความเชื่อมั่นสูงแต่ล้าสมัย)
const STALE = 'old-campaign-host.example'; feed.push([STALE, 'domain', 'vendor-x', 95, '2026-09-30', 'expired campaign'])
// ตัวหลอก: IP ของ CDN ร่วม ความเชื่อมั่นต่ำ
const CDN = '198.18.77.1'; feed.push([CDN, 'ip', 'osint-b', 25, '2027-02-01', 'shared CDN IP; many benign sites'])
// ตัวหลอก: sinkhole ของนักวิจัยในบริษัทเอง
const SINK = 'research-sinkhole.example'; feed.push([SINK, 'domain', 'internal', 92, '2027-06-01', 'internal red-team test, benign'])
feed.sort(() => rnd() - 0.5)
const feedCsv = 'indicator,type,source,confidence,expires,note\n' + feed.map((r) => r.join(',')).join('\n') + '\n'
// ---- proxy log: time|user|src|domain|dst_ip|bytes|action
const users = Array.from({ length: 25 }, (_, i) => [`user${pad(i + 1)}`, `10.0.0.${20 + i}`])
const OKD = [['news.example', '198.18.1.5'], ['docs.example', '198.18.1.6'], ['mail.example', '198.18.1.7'], ['search.example', '198.18.1.8'], ['video.example', '198.18.1.9'], ['shop.example', '198.18.1.10'], ['cdn-shared.example', CDN]]
const rows = []
const R = (t, u, ip, d, dip, b, a) => rows.push({ t, line: `${ts(t)}|${u}|${ip}|${d}|${dip}|${b}|${a}` })
for (const [u, ip] of users) for (let i = 0; i < ri(90, 150); i++) { const [d, dip] = pick(OKD); R(ri(7 * 3600, 20 * 3600), u, ip, d, dip, ri(500, 400000), 'ALLOW') }
// ตัวหลอก hits
for (let i = 0; i < 9; i++) R(ri(9 * 3600, 17 * 3600), 'user05', '10.0.0.24', STALE, '198.18.9.9', ri(900, 3000), 'ALLOW')
for (let i = 0; i < 6; i++) R(ri(9 * 3600, 17 * 3600), 'user11', '10.0.0.30', SINK, '10.0.0.99', 120, 'ALLOW')
// hits จริง: wipa/10.0.0.29 ติด cdn-update-check (beacon เล็ก) + ดึง drop-files-sync ใหญ่
const V = 'wipa', VIP = '10.0.0.29'
let beacons = 0; for (let t = 10 * 3600 + 14 * 60 + 9; t < 16 * 3600; t += 300 + ri(-20, 20)) { R(t, V, VIP, 'cdn-update-check.example', '203.0.113.77', ri(300, 380), 'ALLOW'); beacons++ }
R(14 * 3600 + 3 * 60, V, VIP, 'drop-files-sync.example', '198.51.100.140', 41800000, 'ALLOW')
// อีกคนพยายามเข้า pay-secure-login แต่ถูกบล็อก
R(11 * 3600 + 27 * 60 + 2, 'user17', '10.0.0.36', 'pay-secure-login.example', '203.0.113.150', 0, 'BLOCK')
rows.sort((a, b) => a.t - b.t)
const log = rows.map((r) => r.line).join('\n') + '\n'
const Ls = log.split('\n').filter(Boolean); const f = (l) => l.split('|')
const hiSet = new Set(HI.map((x) => x[0]))
const hit = Ls.filter((l) => hiSet.has(f(l)[3]) || hiSet.has(f(l)[4]))
const hitAllow = hit.filter((l) => f(l)[6] === 'ALLOW')
const hitUsers = [...new Set(hitAllow.map((l) => f(l)[1]))]
const first = f(hitAllow[0])[0]
const bigB = Math.max(...hitAllow.map((l) => Number(f(l)[5])))
const hiCount = feed.filter((r) => r[3] >= 90 && r[4] >= '2026-12-06').length
console.log({ feed: feed.length, lines: Ls.length, hit: hit.length, hitAllow: hitAllow.length, hitUsers, first, bigB, beacons, hiCount })
const lab = {
  id: 'B4-L01', module: 'B4', level: 'กลาง', minutes: 45, learner: 'somchai',
  title: 'จับคู่ IOC feed กับ proxy log (แยก hit จริงออกจากตัวหลอก)',
  story: 'ทีมสมัคร threat feed ซึ่งมีรายการ ' + feed.length + ' รายการ คุณภาพต่างกัน (feed.csv: indicator,type,source,confidence,expires,note) และมี proxy log วันนี้ ' + Ls.length + ' บรรทัด (proxy.log: เวลา|ผู้ใช้|IP|โดเมน|IP ปลายทาง|ไบต์|ผล) คุณ (somchai) ต้องจับคู่ แล้วตัดสินใจว่า hit ไหนจริง ระวัง: IOC ที่หมดอายุ IP ของ CDN ที่ใช้ร่วมกัน และโดเมนทดสอบภายในจะทำให้เกิด false positive วันนี้วันที่ 2026-12-06 (รายการหมดอายุถ้า expires ก่อนวันนี้) ข้อมูลทั้งหมดสังเคราะห์',
  host: 'ti-workstation', login: false, uptime: '5 days', nextPid: 2000,
  groups: { somchai: 1000 }, users: { somchai: { uid: 1000, primary: 'somchai', groups: [], home: '/home/somchai' } },
  passwords: { somchai: 'Admin#2026', root: 'not-given' }, start: { user: 'somchai', cwd: '/home/somchai' },
  files: [{ path: '/home/somchai', type: 'd', owner: 'somchai', mode: '750' }, { path: '/home/somchai/feed.csv', owner: 'somchai', mode: '644', content: feedCsv }, { path: '/home/somchai/proxy.log', owner: 'somchai', mode: '644', content: log },
    { path: '/home/somchai/notes.txt', owner: 'somchai', mode: '644', content: 'นโยบาย: ใช้เฉพาะ indicator ที่ confidence >= 90 และยังไม่หมดอายุ (expires >= 2026-12-06) เป็นเหตุเรียกใช้ IR\nIP 10.0.0.99 คือเครื่องทดสอบของทีม red team ภายใน\n' }],
  processes: [{ pid: 1, user: 'root', cmd: '/sbin/init', cpu: 0, mem: 0.3, ppid: 0, stat: 'Ss', start: 'Dec01', time: '0:10', vsz: 168000, rss: 11800 }],
  services: [], journal: [], crontabs: { somchai: '' }, last: ['somchai  pts/0        192.168.1.20     Sat Dec  5 06:40   still logged in'], who: ['somchai pts/0        2026-12-05 06:40 (192.168.1.20)'],
  goals: [
    { id: 'g1', text: 'ดูหน้าตา feed: head -n 5 feed.csv', check: { type: 'ran', re: '^head\\s.*feed\\.csv' }, hints: ['head -n 5 feed.csv', 'คอลัมน์คั่นด้วยจุลภาค', 'head -n 5 feed.csv'] },
    { id: 'q1', text: 'คำถาม: ตามนโยบายใน notes.txt มี indicator ที่ confidence >= 90 และ expires >= 2026-12-06 กี่รายการ (awk -F, ; ข้ามบรรทัดหัวตาราง)', check: { type: 'answer', accept: [String(hiCount)] }, hints: ["awk -F, 'NR>1 && $4>=90 && $5>=\"2026-12-06\"' feed.csv | wc -l", 'ฟิลด์ 4 = confidence, 5 = expires', 'ลองดูรายการก่อนนับ: ... | head'] },
    { id: 'q2', text: 'คำถาม: ผู้ใช้ใดเข้าถึง IOC ที่ผ่านนโยบายแล้วได้ผล ALLOW โดยไม่นับ indicator ที่ note บอกว่าเป็นของทดสอบภายใน (ตอบ username) — ใช้ grep รวมหลายโดเมน/IP ด้วย | เช่น grep "a.example|b.example"', check: { type: 'answer', accept: [V] }, hints: ["awk -F, 'NR>1 && $4>=90 && $5>=\"2026-12-06\" {print $1}' feed.csv  เพื่อดูรายการ", 'grep "ส่วนสั้นของโดเมน1|โดเมน2|ip" proxy.log | grep ALLOW (ตัวกรองยาวเกินไม่ได้ ใช้ชื่อย่อ เช่น update-check)', 'ผู้ใช้คนเดียว'] },
    { id: 'q3', text: 'คำถาม: เครื่องของผู้ใช้นั้นมี IP อะไร', check: { type: 'answer', accept: [VIP] }, hints: ['grep wipa proxy.log | head -n 1', 'ฟิลด์ที่ 3', 'อยู่ติดกับชื่อผู้ใช้'] },
    { id: 'q4', text: 'คำถาม: การติดต่อ IOC ครั้งแรกของผู้ใช้นั้นเวลา HH:MM:SS (ALLOW เท่านั้น)', check: { type: 'answer', accept: [first] }, hints: ['grep wipa proxy.log | grep "cdn-update|drop-files" | head', 'บรรทัดแรกตามเวลา', 'ฟิลด์แรกคือเวลา'] },
    { id: 'q5', text: 'คำถาม: ไบต์สูงสุดที่ผู้ใช้นั้นส่ง/รับกับ IOC เป็นเท่าไร (ฟิลด์ 6) — บ่งบอกการ exfiltration หรือดาวน์โหลดไฟล์', check: { type: 'answer', accept: [String(bigB)] }, hints: ["grep wipa proxy.log | awk -F'|' '{print $6}' | sort -n | tail -n 1", 'sort -n เรียงตามตัวเลข', 'ค่ามากสุดคือหน้าไฟล์ใหญ่'] },
    { id: 'q6', text: 'คำถาม: จำนวนครั้งที่ wipa ติดต่อ cdn-update-check.example (รูปแบบเป็นระยะ = beacon)', check: { type: 'answer', accept: [String(beacons)] }, hints: ['grep -c cdn-update-check proxy.log', 'นับบรรทัด', 'ทุก ~5 นาที'] },
    { id: 'q7', text: 'คำถาม: user05 ติดต่อ old-campaign-host.example 9 ครั้ง ควรเปิด IR หรือไม่ (ตอบ ใช่ หรือ ไม่ใช่) — ดู expires ใน feed', check: { type: 'answer', accept: ['ไม่ใช่', 'ไม่', 'no'] }, hints: ['grep old-campaign feed.csv', 'expires ก่อนวันนี้ = หมดอายุแล้ว', 'ควรลดลำดับ ไม่ใช่เหตุเร่งด่วน (แต่ตรวจเครื่องภายหลังได้)'] },
    { id: 'q8', text: 'คำถาม: user11 ติดต่อ research-sinkhole.example ที่ confidence 92 เป็นภัยจริงหรือไม่ (ตอบ ใช่ หรือ ไม่ใช่) — อ่าน note ใน feed และ notes.txt', check: { type: 'answer', accept: ['ไม่ใช่', 'ไม่', 'no'] }, hints: ['grep sinkhole feed.csv', 'IP ปลายทาง 10.0.0.99 อยู่ใน notes.txt', 'เป็นของ red team ภายใน'] },
    { id: 'q9', text: 'คำถาม: user17 พยายามเข้า pay-secure-login.example แต่ผลเป็นอะไร (ALLOW หรือ BLOCK)', check: { type: 'answer', accept: ['block'] }, hints: ['grep pay-secure proxy.log', 'ฟิลด์สุดท้าย', 'ถูกบล็อก — ยังควรตรวจว่าผู้ใช้คลิกลิงก์ฟิชชิงจากไหน'] },
    { id: 't1', text: 'รายงาน: เขียน /home/somchai/ioc-hits.txt ให้มี host ที่ติด (10.0.0.29), โดเมน cdn-update-check.example, drop-files-sync.example, และ 203.0.113.77', check: { type: 'fileHas', path: '/home/somchai/ioc-hits.txt', all: ['10\\.0\\.0\\.29', 'cdn-update-check\\.example', 'drop-files-sync\\.example', '203\\.0\\.113\\.77'] }, hints: ['echo ... >> ioc-hits.txt', 'ใส่ host โดเมน และ IP', 'echo "10.0.0.29 cdn-update-check.example drop-files-sync.example 203.0.113.77" > ioc-hits.txt'] },
    { id: 't2', text: 'รายงาน: เขียน /home/somchai/false-positives.txt ระบุตัวหลอกที่ตัดทิ้งพร้อมเหตุผล (old-campaign-host, research-sinkhole, 198.18.77.1)', check: { type: 'fileHas', path: '/home/somchai/false-positives.txt', all: ['old-campaign-host', 'research-sinkhole', '198\\.18\\.77\\.1'] }, hints: ['เหตุผล: หมดอายุ / ทดสอบภายใน / CDN ใช้ร่วม', 'ทีละบรรทัด', 'echo "old-campaign-host expired" >> false-positives.txt'] },
  ],
  debrief: `สรุป: feed ${feed.length} รายการ แต่ผ่านนโยบาย (>=90, ไม่หมดอายุ) เพียง ${hiCount}. หลังจับคู่ proxy ${Ls.length} บรรทัด มี hit จริงจาก ${V}/${VIP}: beacon ไป cdn-update-check.example (203.0.113.77) ${beacons} ครั้งเริ่ม ${first} ทุก ~5 นาที และดาวน์โหลด/ส่งไฟล์ ${bigB} ไบต์ (~${Math.round(bigB / 1e6)} MB) กับ drop-files-sync.example (198.51.100.140) ตัวหลอกที่ควรตัด: old-campaign-host (หมดอายุ 2026-09-30), research-sinkhole (red team ภายใน 10.0.0.99), ${CDN} (CDN ใช้ร่วม ความเชื่อมั่น 25 — บล็อกไม่ได้เพราะกระทบเว็บปกติ) และ pay-secure-login ที่ถูก BLOCK แล้ว (ไม่ต้องกักกันเครื่อง แต่ตามหาอีเมลฟิชชิง). บทเรียน: IOC ไม่ใช่คำตัดสิน ต้องดู confidence/อายุ/บริบท (B4-02, B4-04), เก็บ whitelist ของทีมภายใน, และ hit จริงต้องตามด้วยกักกัน 10.0.0.29 + หาไฟล์ที่ดึง (B5-02) ประเมินข้อมูลที่ถูกส่งออก (B9-08)`,
}
fs.writeFileSync(OUT, JSON.stringify(lab)); console.log('wrote', fs.statSync(OUT).size)
