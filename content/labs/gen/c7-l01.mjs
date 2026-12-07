// C7-L01 "ใครเป็น gateway ปลอม" — arpwatch.log + switch.log + dhcp.log; ARP spoofing + ตัวหลอก (VRRP virtual MAC, DHCP renewal)
import { rng, hms, clock, build, Q, T } from './lib.mjs'
const { rnd, ri, pick } = rng(20261212)
const mac = (n) => `00:1b:21:aa:${n.toString(16).padStart(2, '0')}:${ri(16, 255).toString(16)}`
const GW = '10.0.5.1', GWMAC = 'aa:bb:cc:00:00:01', EVIL = 'de:ad:be:ef:12:34'
const arp = [], sw = [], dh = []
const A = (t, k, ip, o, n) => arp.push([t, k, ip, o, n])
const hosts = Array.from({ length: 36 }, (_, i) => ({ ip: `10.0.5.${20 + i}`, mac: `00:1b:21:aa:${(i + 16).toString(16)}:${(i * 7 % 200 + 16).toString(16)}`, port: `Gi0/${i + 1}`, name: 'pc-' + String(i + 1).padStart(2, '0') }))
// ปกติ: เครื่องเรียนรู้ MAC (new station) ตอนเช้า + DHCP renewal
for (const h of hosts) { const t = hms(ri(7, 9), ri(0, 59), ri(0, 59)); A(t, 'new station', h.ip, '-', h.mac); sw.push([t, `${h.port} learned ${h.mac} vlan 5`]); dh.push([t, `DHCPACK ${h.ip} ${h.mac} ${h.name}`]); for (let k = 1; k <= 3; k++) dh.push([t + k * 14400, `DHCPACK(renew) ${h.ip} ${h.mac} ${h.name}`]) }
A(0, 'new station', GW, '-', GWMAC); sw.push([5, `Gi0/48 learned ${GWMAC} vlan 5`])
// ตัวหลอก: VRRP virtual router 10.0.5.2 สลับ MAC สองตัวบ่อย (เอกสารอนุญาต)
const VR = '10.0.5.2', V1 = '00:00:5e:00:01:0a', V2 = '00:00:5e:00:01:0b'
for (let i = 0; i < 18; i++) A(hms(0, 30, 0) + i * 4200 + ri(0, 60), 'flip flop', VR, i % 2 ? V1 : V2, i % 2 ? V2 : V1)
// ตัวหลอก: laptop เปลี่ยน port (ย้ายโต๊ะ) MAC เดิม port ใหม่
sw.push([hms(13, 10, 0), `Gi0/7 learned ${hosts[6].mac} vlan 5`]); sw.push([hms(13, 10, 1), `Gi0/30 learned ${hosts[6].mac} vlan 5 (moved from Gi0/7)`])
// ผู้โจมตี: MAC EVIL ต่อที่ Gi0/17 ได้ IP 10.0.5.77 hostname kali ผ่าน DHCP, ARP spoof ตั้งแต่ 15:02
const T0 = hms(15, 0, 0)
dh.push([T0 - 120, `DHCPACK 10.0.5.77 ${EVIL} kali`]); sw.push([T0 - 130, `Gi0/17 learned ${EVIL} vlan 5`]); A(T0 - 120, 'new station', '10.0.5.77', '-', EVIL)
const victims = [GW, '10.0.5.21', '10.0.5.22', '10.0.5.25']
let evilClaims = 0
for (let r = 0; r < 20; r++) for (const v of victims) { const old = v === GW ? GWMAC : hosts.find((h) => h.ip === v).mac; A(T0 + r * 60 + ri(0, 5), r % 2 ? 'flip flop' : 'changed ethernet address', v, old, EVIL); evilClaims++ }
arp.sort((a, b) => a[0] - b[0]); sw.sort((a, b) => a[0] - b[0]); dh.sort((a, b) => a[0] - b[0])
const fa = (r) => `2026-12-06 ${clock(r[0])} ${r[1].replace(/ /g, '_')} ${r[2]} ${r[3]} ${r[4]}`
const arpTxt = '# time event ip old_mac new_mac (arpwatch, vlan 5)\n' + arp.map(fa).join('\n') + '\n'
const swTxt = '# time message (sw-core-01 mac-learning)\n' + sw.map((r) => `2026-12-06 ${clock(r[0])} ${r[1]}`).join('\n') + '\n'
const dhTxt = '# time message (dhcpd)\n' + dh.map((r) => `2026-12-06 ${clock(r[0])} ${r[1]}`).join('\n') + '\n'
const gwFlips = arp.filter((r) => r[2] === GW && r[1] !== 'new_station' && r[1] !== 'new station').length
const evilIps = new Set(arp.filter((r) => r[4] === EVIL && r[1] !== 'new station').map((r) => r[2])).size
const evilEvents = arp.filter((r) => r[4] === EVIL && r[1] !== 'new station').length
const vrEv = arp.filter((r) => r[2] === VR).length
console.log({ arp: arp.length, sw: sw.length, dh: dh.length, gwFlips, evilIps, evilEvents, vrEv })
build({
  id: 'C7-L01', module: 'C7', level: 'ยาก', minutes: 60, title: `ใครเป็น gateway ปลอม? (arpwatch ${arp.length} / switch ${sw.length} / dhcp ${dh.length} บรรทัด)`, dirs: ['/home/somchai/evidence'],
  story: 'ช่วงบ่ายผู้ใช้ใน VLAN 5 แจ้งว่าอินเทอร์เน็ตช้าและเจอคำเตือนใบรับรองเป็นระยะ arpwatch แจ้งเตือน "changed ethernet address" ที่ gateway 10.0.5.1 คุณมี log 3 ชุด (/home/somchai/evidence): arpwatch.log, switch.log (MAC learning), dhcp.log ใช้ประกอบกันหาว่าใครเป็นผู้โจมตี (MAC, port บนสวิตช์, IP/hostname จาก DHCP) แยกจากเหตุปกติที่ดูคล้ายกัน (VRRP ที่สลับ MAC ได้ตามเอกสาร, laptop ที่ย้าย port) แล้วเสนอมาตรการหยุดและป้องกัน (ตามบท C7-01)',
  files: [{ path: '/home/somchai/evidence/arpwatch.log', mode: '640', content: arpTxt }, { path: '/home/somchai/evidence/switch.log', mode: '640', content: swTxt }, { path: '/home/somchai/evidence/dhcp.log', mode: '640', content: dhTxt }, { path: '/home/somchai/network-notes.txt', content: 'VLAN 5: 10.0.5.0/24\nGateway จริง 10.0.5.1 MAC aa:bb:cc:00:00:01 (port Gi0/48)\n10.0.5.2 = VRRP virtual router สลับ MAC 00:00:5e:00:01:0a/0b ได้ตามปกติ (ตามเอกสาร HA)\nคอลัมน์ arpwatch: $3 event $4 ip $5 old_mac $6 new_mac\n' }],
  goals: [
    T('g1', 'หา ARP ที่เปลี่ยน MAC ของ gateway: grep 10.0.5.1 evidence/arpwatch.log', { type: 'ran', re: 'grep.*10\\.0\\.5\\.1' }, ['grep 10.0.5.1 evidence/arpwatch.log', 'ดู new_mac คอลัมน์สุดท้าย', 'ไม่ตรงกับ network-notes.txt']),
    Q('q1', 'MAC ที่แอบอ้างเป็น gateway 10.0.5.1 คืออะไร', EVIL, ['grep 10.0.5.1 evidence/arpwatch.log | tail -3', 'ค่าที่ไม่ใช่ aa:bb:cc:00:00:01', 'ขึ้นต้น de:ad']),
    Q('q2', 'MAC ปลอมนั้นถูกเรียนรู้ที่ port ใดของสวิตช์', 'Gi0/17', ['grep ' + EVIL + ' evidence/switch.log', 'ดูข้อความ learned', 'ขึ้นต้นด้วย Gi0/']),
    Q('q3', 'MAC เดียวกันได้ IP อะไรจาก DHCP (ตอบ IP)', '10.0.5.77', ['grep ' + EVIL + ' evidence/dhcp.log', 'DHCPACK', 'อยู่ในซับเน็ต 10.0.5.x']),
    Q('q4', 'hostname ที่เครื่องนั้นแจ้งใน DHCP คืออะไร', 'kali', ['grep ' + EVIL + ' evidence/dhcp.log', 'คอลัมน์สุดท้าย', 'ชื่อชุดเครื่องมือทดสอบเจาะ']),
    Q('q5', 'MAC ปลอมแอบอ้างเป็น IP กี่หมายเลขที่ต่างกัน (นับ distinct ip ในบรรทัด arpwatch ที่ new_mac เป็นตัวนี้ ไม่รวม new_station)', evilIps, ["grep " + EVIL + " evidence/arpwatch.log | grep -v new_station | awk '{print $4}' | sort -u | wc -l", 'ฟิลด์ 4 = ip', 'gateway + 3 เครื่อง']),
    Q('q6', 'มีเหตุการณ์ ARP ที่ new_mac เป็นตัวปลอม (ไม่รวม new_station) กี่ครั้ง', evilEvents, ['grep ' + EVIL + ' evidence/arpwatch.log | grep -v new_station | wc -l', 'นับบรรทัด', 'ประมาณ 80']),
    Q('q7', 'IP ใดที่ arpwatch แจ้ง flip flop บ่อยแต่เป็นเหตุปกติ (VRRP virtual router)', '10.0.5.2', ['cat network-notes.txt', 'ดูบรรทัด VRRP', 'อย่าตัดสินว่าเป็นผู้โจมตี']),
    Q('q8', 'การที่ laptop pc-07 ย้ายจาก Gi0/7 ไป Gi0/30 เป็นสัญญาณโจมตีหรือไม่ (ตอบ ใช่ หรือ ไม่ใช่)', ['ไม่ใช่', 'ไม่', 'no'], ['MAC เดิม IP เดิม port เปลี่ยน', 'ไม่มีการแอบอ้าง IP ของคนอื่น', 'ย้ายโต๊ะ']),
    T('t1', 'เขียนแผนตอบสนองลง /home/somchai/response.txt ให้กล่าวถึง Gi0/17, shutdown, DAI, DHCP snooping, TLS', { type: 'fileHas', path: '/home/somchai/response.txt', all: ['Gi0/17', 'shutdown', 'DAI', 'DHCP snooping', 'TLS'] }, ['echo "shutdown port Gi0/17" >> response.txt', 'ใส่มาตรการถาวร DAI + DHCP snooping', 'ผู้ใช้ควรใช้ TLS/VPN เพราะข้อมูลอาจถูกดักไปแล้ว']),
    T('t2', 'ตัวหลอกต้องไม่ถูกปิด: เขียน /home/somchai/do-not-block.txt ให้กล่าวถึง 10.0.5.2 และ Gi0/30', { type: 'fileHas', path: '/home/somchai/do-not-block.txt', all: ['10\\.0\\.5\\.2', 'Gi0/30'] }, ['VRRP 10.0.5.2 ปกติ', 'Gi0/30 คือ pc-07 ที่ย้ายโต๊ะ', 'echo ... >> do-not-block.txt']),
  ],
  debrief: `สรุป: เครื่องที่ต่อ port Gi0/17 ด้วย MAC ${EVIL} (DHCP ให้ IP 10.0.5.77 hostname kali) เริ่ม ARP spoofing 15:00 แอบอ้างเป็น gateway 10.0.5.1 และ 10.0.5.21/22/25 รวม ${evilIps} IP ${evilEvents} เหตุการณ์ ทำให้ทราฟฟิกผ่านเครื่องผู้โจมตี (MITM) ตัวหลอก: VRRP 10.0.5.2 (${vrEv} flip ตามปกติ HA), pc-07 ย้าย Gi0/7 → Gi0/30 (MAC/IP เดิม), DHCP renewal ปกติ. สัญญาณ: gateway เปลี่ยน MAC จาก aa:bb:cc:00:00:01 เป็นค่าที่ไม่รู้จัก, MAC เดียวถือหลาย IP, MAC ตรงกับเครื่องที่ DHCP ให้ hostname kali. ตอบสนอง: shutdown Gi0/17 (เก็บหลักฐาน/ระบุตัวเจ้าของ port), เปิด DHCP snooping + Dynamic ARP Inspection บน VLAN 5, port security/802.1X, แจ้งผู้ใช้ VLAN 5 ว่ารหัสผ่านที่ไม่ได้ผ่าน TLS อาจรั่ว (เปลี่ยนรหัส), ตรวจคำเตือนใบรับรองที่ผู้ใช้กดผ่าน (C7-01, C7-02, B3).`,
})
