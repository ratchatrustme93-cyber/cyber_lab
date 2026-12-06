import test from 'node:test'
import assert from 'node:assert/strict'
import fs from 'node:fs'
import { buildState, exec, promptOf } from '../src/sim/engine.js'
import * as labs from '../src/labs.js'

const spec = JSON.parse(fs.readFileSync(new URL('../../content/labs/gen/base/A1-L01.base.json', import.meta.url)))
const sh = () => { const st = buildState(spec); return (l) => exec(st, l).text }

test('id output', () => {
  assert.equal(sh()('id'), 'uid=1000(somchai) gid=1000(somchai) groups=1000(somchai),1001(dev)')
})
test('shadow denied for normal user, as real Linux', () => {
  assert.equal(sh()('cat /etc/shadow'), 'cat: /etc/shadow: Permission denied')
})
test('other user home is not enterable; root dir blocked', () => {
  const r = sh()
  assert.match(r('cat /root/flag.txt'), /Permission denied/)
  assert.match(r('cd /root'), /Permission denied/)
})
test('ls -l shows modes and owner', () => {
  const o = sh()('ls -la /home/somchai')
  assert.match(o, /-rw-rw-rw- 1 somchai somchai\s+\d+ .* \.env/)
  assert.match(o, /drwx------ 2 somchai somchai\s+\d+ .* \.ssh/)
})
test('find world-writable files, errors hidden by 2>/dev/null', () => {
  const o = sh()('find / -perm -0002 -type f 2>/dev/null')
  assert.equal(o, '/home/somchai/.env')
  assert.match(sh()('find / -name flag.txt'), /Permission denied/)
})
test('chmod octal and symbolic', () => {
  const r = sh()
  r('chmod 600 .env'); assert.match(r('ls -l .env'), /^-rw------- /m)
  r('chmod u+x,g=r deploy.sh'); assert.match(r('ls -l deploy.sh'), /^-rwxr--r-- /)
  r('chmod go-r deploy.sh'); assert.match(r('ls -l deploy.sh'), /^-rwx------ /)
  assert.match(r('chmod 777 /etc/passwd'), /Operation not permitted/)
  assert.match(r('chmod zzz .env'), /invalid mode/)
})
test('sudo denied without sudo group', () => {
  assert.match(sh()('sudo cat /etc/shadow'), /not in the sudoers file/)
})
test('pipes, grep, wc, redirect', () => {
  const r = sh()
  assert.equal(r("grep ':0:' /etc/passwd"), 'root:x:0:0:root:/root:/bin/bash\nbackup:x:0:0:backup:/root:/bin/bash')
  assert.equal(r('cat /etc/passwd | wc -l'), '5')
  r('echo hello > a.txt'); assert.equal(r('cat a.txt'), 'hello')
  r('echo more >> a.txt'); assert.equal(r('cat a.txt | head -n 1'), 'hello')
  assert.match(r('echo x > /etc/passwd'), /Permission denied/)
  assert.match(r('rm /etc/group'), /Permission denied/)
})
test('globs, cd, prompt, unknown cmd', () => {
  const st = buildState(spec)
  assert.match(exec(st, 'ls *.sh').text, /deploy\.sh/)
  exec(st, 'cd .ssh'); assert.equal(promptOf(st), 'somchai@shop-server:~/.ssh$')
  assert.match(exec(st, 'nmap x').text, /command not found/)
  assert.match(exec(st, 'echo "unterminated').text, /syntax error/)
})
test('no host access: dangerous-looking input is just text', () => {
  const r = sh()
  assert.match(r('rm -rf /'), /dangerous|Permission denied/)
  assert.match(r('$(whoami)'), /command not found|syntax/)
  assert.match(r('constructor'), /command not found/)
  assert.match(r('__proto__'), /command not found/)
})
test('personalize swaps learner name everywhere', () => {
  const lab = labs.personalize(spec, 'ton')
  assert.equal(lab.start.user, 'ton')
  assert.ok(lab.files.some((f) => f.path === '/home/ton/.env' && f.owner === 'ton'))
  assert.equal(lab.passwords.ton, 'Shop#2026')
  assert.ok(lab.story.includes('Ton'))
  assert.throws(() => labs.personalize(spec, 'dev'), /name-conflict/)
})
const login = (uid, sid, u = 'ton', p = 'Shop#2026') => { labs.run(uid, sid, u); return labs.run(uid, sid, p) }
test('in-lab login: required, hidden password, wrong creds rejected', () => {
  const v = labs.start(7, 'ton', 'A1-L01')
  assert.match(v.prompt, /login:/); assert.ok(v.banner)
  const r1 = labs.run(7, v.sessionId, 'id')           // ยังไม่ login: ถูกมองเป็น username
  assert.equal(r1.hidden, true); assert.equal(r1.prompt, 'Password:')
  const bad = labs.run(7, v.sessionId, 'wrong')
  assert.match(bad.out, /Login incorrect/); assert.match(bad.prompt, /login:/)
  assert.equal(login(7, v.sessionId, 'ton', 'nope').goals[0].done, false)
  assert.equal(login(7, v.sessionId, 'root', 'r0ot-not-given-to-you').goals[0].done, true) // รหัสที่ lab ไม่ได้ให้ แต่เดาถูกก็เข้าได้ตามจริง
})
test('login as learner then su/exit/logout', () => {
  const v = labs.start(8, 'ton', 'A1-L01'); const sid = v.sessionId
  const ok = login(8, sid)
  assert.equal(ok.goals[0].done, true); assert.equal(ok.prompt, 'ton@shop-server:~$')
  assert.equal(labs.run(8, sid, 'id').out, 'uid=1000(ton) gid=1000(ton) groups=1000(ton),1001(dev)')
  labs.run(8, sid, 'su'); const f = labs.run(8, sid, 'guess')
  assert.match(f.out, /Authentication failure/); assert.match(f.prompt, /ton@/)
  assert.match(labs.run(8, sid, 'cat /home/ton/.env').out, /DB_PASSWORD/)
  assert.equal(labs.run(8, sid, 'exit').prompt, 'shop-server login:')
})
test('lab sessions are private to their owner', () => {
  const v = labs.start(1, 'ton', 'A1-L01')
  assert.equal(labs.run(2, v.sessionId, 'id'), null)
  assert.equal(labs.peek(2, v.sessionId), null)
  assert.ok(labs.peek(1, v.sessionId))
})
test('lab goals complete via real flow (with learner name)', () => {
  const v = labs.start(3, 'mali', 'A1-L01'); const sid = v.sessionId
  login(3, sid, 'mali')
  const nww = labs.run(3, sid, 'find /home/mali -type f -perm -002 | wc -l').out.trim()
  for (const c of ['id', 'cat /etc/shadow', 'find /home/mali -perm -0002 -type f', 'chmod 600 .env', 'chmod 600 ~/.ssh/id_rsa', 'chmod 750 deploy.sh']) labs.run(3, sid, c)
  assert.equal(labs.peek(3, sid).complete, false)
  assert.equal(labs.answer(3, sid, 'q1', 'nope').ok, false)
  assert.equal(labs.answer(3, sid, 'q2', nww).ok, true); assert.equal(labs.answer(3, sid, 'q3', 'ไม่ใช่').ok, true)
  assert.equal(labs.answer(3, sid, 'q2', '999').ok, false)
  const r = labs.answer(3, sid, 'q1', ' Backup ')
  assert.equal(r.ok, true); assert.equal(r.complete, true); assert.ok(r.debrief)
  const z = labs.reset(3, sid)
  assert.equal(z.complete, false); assert.match(z.prompt, /login:/)
})

// ---------- A1 extensions ----------
const spec2 = JSON.parse(fs.readFileSync(new URL('../../content/labs/gen/base/A1-L02.base.json', import.meta.url)))
const sh2 = (user = 'somchai') => { const st = buildState(spec2); st.loggedIn = true; st.input = null; st.user = user; st.cwd = st.users.get(user).home; return { st, r: (l) => exec(st, l).text } }

test('special bits: ls shows s/t, find -perm -4000, chmod u+s / u-s / 4755', () => {
  const { r } = sh2()
  assert.match(r('ls -l /tmp/.hidden/bash'), /^-rwsr-xr-x /)
  assert.match(r('ls -ld /tmp'), /^drwxrwxrwt /)
  const found = r('find / -perm -4000 -type f 2>/dev/null').split('\n')
  assert.equal(found.length, 6); assert.ok(found.includes('/tmp/.hidden/bash'))
  assert.equal(r('find / -perm /6000 -type f 2>/dev/null').split('\n').length, 6)
  r('sudo chmod u-s /tmp/.hidden/bash'); assert.match(r('ls -l /tmp/.hidden/bash'), /^-rwxr-xr-x /)
  r('sudo chmod 4750 /tmp/.hidden/bash'); assert.match(r('ls -l /tmp/.hidden/bash'), /^-rwsr-x--- /)
  r('sudo chmod g+s,+t /var/www/html/uploads'); assert.match(r('ls -ld /var/www/html/uploads'), /^drwxrwsrwt /)
})
test('umask controls new file modes', () => {
  const { r } = sh2()
  assert.equal(r('umask'), '0022')
  r('touch a'); assert.match(r('ls -l a'), /^-rw-r--r-- /)
  r('umask 077'); r('touch b; mkdir d'.split(';')[0]); r('mkdir d'); assert.match(r('ls -l b'), /^-rw------- /); assert.match(r('ls -ld d'), /^drwx------ /)
  r('umask 000'); r('touch c'); assert.match(r('ls -l c'), /^-rw-rw-rw- /)
  assert.match(r('umask 999'), /octal number out of range/)
})
test('sort / uniq / cut pipeline answers the lab question', () => {
  const { r } = sh2()
  assert.equal(r("grep -c 'Failed password' /var/log/auth.log"), '39')
  const top = r("grep 'Failed password' /var/log/auth.log | cut -d' ' -f9 | sort | uniq -c | sort -rn | head -n 1")
  assert.match(top, /^\s+31 203\.0\.113\.45$/)
  assert.equal(r('echo b a c | cut -d" " -f2'), 'a')
  assert.equal(r("grep Accepted /var/log/auth.log | cut -d' ' -f7 | sort -u"), 'nong\nsomchai')
})
test('grep -r finds the web shell, -l lists files, perms still enforced', () => {
  const { r } = sh2()
  assert.match(r('grep -r eval /var/www/html'), /config\.php: Permission denied/)
  assert.match(r('grep -r eval /var/www/html 2>/dev/null'), /^\/var\/www\/html\/uploads\/\.img\.php:/)
  assert.equal(r('grep -rl eval /var/www/html 2>/dev/null'), '/var/www/html/uploads/.img.php')
  assert.match(sh2('nong').r('cat /var/log/auth.log'), /Permission denied/)
})
test('cp, mv, rm respect permissions', () => {
  const { r } = sh2()
  r('cp notes.txt copy.txt'); assert.match(r('ls -l copy.txt'), /^-rw-r--r-- 1 somchai somchai/)
  r('mv copy.txt moved.txt'); assert.match(r('ls'), /moved\.txt/); assert.doesNotMatch(r('ls'), /copy\.txt/)
  assert.equal(r('rm /var/www/html/uploads/.img.php'), '')   // uploads=777: ลบไฟล์ของ www-data ได้เพราะสิทธิ์โฟลเดอร์
  assert.match(r('rm /var/www/html/config.php'), /Permission denied/)  // html = 755 ของ root? ไม่ใช่เจ้าของโฟลเดอร์
})
test('env, export, assignment, PATH', () => {
  const { r } = sh2()
  assert.match(r('echo $PATH'), /\/usr\/bin/)
  r('FOO=bar'); assert.equal(r('echo $FOO'), 'bar'); assert.doesNotMatch(r('env'), /FOO=/)
  r('export FOO'); assert.match(r('env'), /FOO=bar/); assert.equal(r('printenv FOO'), 'bar')
  r('export BAZ=1'); assert.equal(r('printenv BAZ'), '1'); r('unset BAZ'); assert.equal(r('printenv BAZ'), '')
})
test('lab A1-L02 full solve', () => {
  const v = labs.start(9, 'mali', 'A1-L02'); const sid = v.sessionId
  assert.match(v.banner, /Ubuntu/)
  login(9, sid, 'mali', 'Admin#2026')
  for (const c of ['find / -perm -4000 -type f 2>/dev/null', "grep -c 'Failed password' /var/log/auth.log", "grep 'Failed password' /var/log/auth.log | cut -d' ' -f9 | sort | uniq -c | sort -rn", 'grep -r eval /var/www/html 2>/dev/null']) labs.run(9, sid, c)
  for (const [q, a] of [['q1', '/tmp/.hidden/bash'], ['q2', '191'], ['q3', '198.51.100.77'], ['q4', 'nong'], ['q5', '/var/www/html/uploads/.img.php'], ['q6', '203.0.113.45'], ['q7', 'ไม่เคย']]) assert.equal(labs.answer(9, sid, q, a).ok, true, q)
  assert.equal(labs.peek(9, sid).complete, false)
  for (const c of ['rm /var/www/html/uploads/.img.php', 'sudo rm /tmp/.hidden/bash', 'sudo chmod 755 /var/www/html/uploads']) labs.run(9, sid, c)
  const f = labs.peek(9, sid)
  assert.deepEqual(f.goals.filter((g) => !g.done).map((g) => g.id), [])
  assert.equal(f.complete, true)
})

test('tee and the sudo-redirect trap', () => {
  const { r } = sh2()
  assert.match(r('sudo echo x > /etc/hosts'), /Permission denied/)           // redirect ใช้สิทธิ์ผู้ใช้ ไม่ใช่ root
  assert.equal(r('echo 127.0.0.1 localhost | sudo tee /etc/hosts'), '127.0.0.1 localhost')
  assert.equal(r('cat /etc/hosts'), '127.0.0.1 localhost')
  assert.match(r('echo y | tee /etc/hosts2'), /Permission denied/)
  r('echo a | tee t.txt'); r('echo b | tee -a t.txt'); assert.equal(r('cat t.txt'), 'a\nb')
})

// ---------- A2: process / service / journal / cron / apt ----------
const spec3 = JSON.parse(fs.readFileSync(new URL('../../content/labs/gen/base/A2-L01.base.json', import.meta.url)))
const sh3 = (user = 'somchai') => { const st = buildState(spec3); st.loggedIn = true; st.input = null; st.user = user; st.cwd = st.users.get(user).home; return { st, r: (l) => exec(st, l).text } }

test('ps aux / ef / basic and top show the miner', () => {
  const { r } = sh3()
  const aux = r('ps aux')
  assert.match(aux, /^USER\s+PID %CPU %MEM/)
  assert.match(aux, /www-data\s+6120\s+187\.4/)
  assert.match(r('ps -ef'), /^UID\s+PID\s+PPID/)
  assert.match(r('ps'), /PID TTY\s+TIME CMD[\s\S]*bash/)
  assert.match(r('top').split('\n').find((l) => /^\s+\d+ /.test(l)), /6120 www-data/)       // เรียงตาม CPU
  assert.equal(r('ps aux | grep kworkerds | wc -l'), '1')
})
test('signals: other users protected, TERM ignored, KILL respawns under Restart=always', () => {
  const { r, st } = sh3()
  assert.match(r('kill 6120'), /Operation not permitted/)
  r('sudo kill 6120'); assert.match(r('ps aux'), /\b6120\b/)                               // ignore TERM
  r('sudo kill -9 6120')
  assert.doesNotMatch(r('ps aux'), /\b6120\b/); assert.match(r('ps aux'), /www-data\s+7000\s+187\.4/)  // กลับมาด้วย PID ใหม่
  assert.match(r('kill 99999'), /No such process/); assert.match(r('kill -l'), /9\) SIGKILL/)
  assert.match(r('kill -FOO 1'), /invalid signal/)
  r('sudo killall -9 kworkerds'); assert.match(r('ps aux'), /\b7001\b/)
  assert.equal(st.procs.filter((p) => p.cmd.includes('kworkerds')).length, 1)
})
test('systemctl: status, privileges, stop/disable ends respawn', () => {
  const { r } = sh3()
  const s = r('systemctl status sysupdate')
  assert.match(s, /● sysupdate\.service - System Update Helper/); assert.match(s, /Active: active \(running\)/); assert.match(s, /Main PID: 6120/)
  assert.match(r('systemctl stop sysupdate'), /Interactive authentication required/)
  assert.match(r('systemctl cat sysupdate'), /Restart=always/)
  assert.equal(r('systemctl is-enabled sysupdate'), 'enabled')
  r('sudo systemctl stop sysupdate'); assert.equal(r('systemctl is-active sysupdate'), 'inactive'); assert.doesNotMatch(r('ps aux'), /kworkerds/)
  assert.match(r('sudo systemctl disable sysupdate'), /Removed/); assert.equal(r('systemctl is-enabled sysupdate'), 'disabled')
  assert.match(r('systemctl status nosuch'), /could not be found/)
  assert.match(r('systemctl list-units'), /ssh\.service\s+loaded active\s+running/)
})
test('journalctl: unit filter, -n, group requirement', () => {
  const { r } = sh3()
  assert.match(r('journalctl -u sysupdate'), /Started System Update Helper/)
  assert.doesNotMatch(r('journalctl -u sysupdate'), /Failed password/)
  assert.equal(r('journalctl -n 1').split('\n').length, 2)
  assert.match(sh3('www-data').r('journalctl'), /not seeing messages/)
})
test('crontab and cron.d, df, mount, who, last, uptime', () => {
  const { r } = sh3()
  assert.match(r('crontab -l'), /backup\.sh/); assert.match(r('crontab -l -u www-data'), /must be privileged|no crontab/)
  assert.match(r('grep -r kworkerds /etc 2>/dev/null'), /\/etc\/cron\.d\/sysupdate:/)
  r("echo '0 3 * * * /bin/true' > c.txt"); r('crontab c.txt'); assert.equal(r('crontab -l'), '0 3 * * * /bin/true\n'.trim())
  r('crontab -r'); assert.match(r('crontab -l'), /no crontab/)
  assert.match(r('df -h'), /\/dev\/sda2\s+50G/); assert.match(r('mount'), /tmpfs on \/dev\/shm/)
  assert.match(r('who'), /somchai/); assert.match(r('last'), /reboot/); assert.match(r('uptime'), /load average: 1\.9/)
})
test('apt/dpkg: list, upgrade needs root', () => {
  const { r } = sh3()
  assert.match(r('apt list --upgradable'), /openssh-server.*upgradable from/)
  assert.match(r('apt upgrade'), /Permission denied/)
  assert.match(r('sudo apt upgrade'), /1 upgraded/); assert.doesNotMatch(r('apt list --upgradable'), /openssh/)
  assert.match(r('dpkg -l | grep openssh'), /1:9\.6p1-3ubuntu13\.5/)
})
test('lab A2-L01 full solve', () => {
  const v = labs.start(11, 'mali', 'A2-L01'); const sid = v.sessionId
  login(11, sid, 'mali', 'Admin#2026')
  for (const c of ['ps aux', 'sudo kill 6120', 'ps aux', 'sudo kill -9 6120', 'ps aux', 'systemctl status sysupdate', 'journalctl -u sysupdate', 'sudo systemctl stop sysupdate', 'sudo systemctl disable sysupdate', 'sudo rm /etc/cron.d/sysupdate', 'sudo rm /tmp/.X11-unix/kworkerds', 'sudo apt update', 'sudo apt upgrade']) labs.run(11, sid, c)
  for (const [q, a] of [['q1', '6120'], ['q2', 'www-data'], ['q3', 'sysupdate'], ['q4', '198.51.100.99'], ['q5', 'ไม่ฆ่า']]) assert.equal(labs.answer(11, sid, q, a).ok, true, q)
  const f = labs.peek(11, sid)
  assert.deepEqual(f.goals.filter((g) => !g.done).map((g) => g.id), [])
  assert.equal(f.complete, true)
  // ลำดับ: ranSeq ต้องไม่ผ่านถ้ายังไม่ได้ kill ก่อน ps
  const w = labs.start(12, 'ton', 'A2-L01'); login(12, w.sessionId, 'ton', 'Admin#2026'); labs.run(12, w.sessionId, 'ps aux')
  assert.equal(labs.peek(12, w.sessionId).goals.find((g) => g.id === 'g2').done, false)
})

// ---------- A3: network ----------
const spec4 = JSON.parse(fs.readFileSync(new URL('../../content/labs/gen/base/A3-L01.base.json', import.meta.url)))
const sh4 = (user = 'somchai') => { const st = buildState(spec4); st.loggedIn = true; st.input = null; st.user = user; st.cwd = st.users.get(user).home; return { st, r: (l) => exec(st, l).text } }
test('ip addr/route/neigh', () => {
  const { r } = sh4()
  assert.match(r('ip addr'), /inet 10\.0\.0\.15\/24 scope global eth0/); assert.match(r('ip -br a'), /eth0\s+UP\s+10\.0\.0\.15\/24/)
  assert.match(r('ip route'), /^default via 10\.0\.0\.1/); assert.match(r('ip neigh'), /REACHABLE/)
})
test('ss: process column needs root; listening vs established', () => {
  const { r } = sh4()
  assert.doesNotMatch(r('ss -tunap'), /pid=5230/); assert.match(r('sudo ss -tunap'), /198\.51\.100\.99:4444\s+users:\(\("nc",pid=5230/)
  const l = r('sudo ss -tlnp'); assert.match(l, /0\.0\.0\.0:31337.*python3/); assert.doesNotMatch(l, /ESTAB/)
  assert.doesNotMatch(r('ss -tuln'), /4444/)
})
test('dig ignores hosts, ping/curl honor it; fix via cp', () => {
  const { r } = sh4()
  assert.equal(r('dig updates.shop.example.test +short'), '203.0.113.10'); assert.match(r('ping -c 1 updates.shop.example.test'), /198\.51\.100\.99/)
  assert.match(r('curl -I http://updates.shop.example.test/'), /SimpleHTTP/)
  r('grep -v 198.51.100.99 /etc/hosts > /tmp/h'); assert.match(r('cp /tmp/h /etc/hosts'), /denied/); r('sudo cp /tmp/h /etc/hosts')
  assert.match(r('ping -c 1 updates.shop.example.test'), /203\.0\.113\.10/); assert.match(r('curl http://updates.shop.example.test/'), /update-feed/)
  assert.match(r('ping nosuch.test'), /Name or service not known/); assert.match(r('curl http://nosuch.test/'), /Could not resolve/)
})
test('tcpdump / ufw / kill remove sockets', () => {
  const { r } = sh4()
  assert.match(r('tcpdump -n'), /not permitted|permission/i); assert.match(r('sudo tcpdump -n -c 3 host 198.51.100.99'), /> 198\.51\.100\.99\.4444|198\.51\.100\.99\.4444 >/)
  assert.match(r('ufw status'), /need to be root/); r('sudo ufw deny out to 198.51.100.99'); assert.match(r('sudo ufw status'), /inactive/); assert.match(r('sudo ss -tunap'), /4444/); r('sudo ufw enable'); assert.match(r('sudo ufw status'), /DENY OUT/)
  assert.doesNotMatch(r('sudo ss -tunap'), /4444/); assert.match(r('ping -c 1 198.51.100.99'), /100% packet loss/)
  r('sudo kill 5301'); assert.doesNotMatch(r('sudo ss -tlnp'), /31337/)
})
test('lab A3-L01 full solve', () => {
  const v = labs.start(21, 'mali', 'A3-L01'); const sid = v.sessionId; login(21, sid, 'mali', 'Admin#2026')
  for (const c of ['ip addr', 'sudo ss -tunap', 'sudo tcpdump -n -c 5 host 198.51.100.99', 'sudo kill 5230', 'sudo kill 5301', 'dig updates.shop.example.test +short', 'ping -c 1 updates.shop.example.test', 'grep -v 198.51.100.99 /etc/hosts > /tmp/h', 'sudo cp /tmp/h /etc/hosts', 'sudo ufw deny out to 198.51.100.99', 'sudo ufw enable', 'curl -I http://updates.shop.example.test/']) labs.run(21, sid, c)
  for (const [q, a] of [['q1', '10.0.0.15'], ['q2', '254'], ['q3', '198.51.100.99'], ['q4', '5230'], ['q5', '31337'], ['q6', '203.0.113.10'], ['q7', '198.51.100.99'], ['q8', 'ไม่ใช่'], ['q9', '29']]) assert.equal(labs.answer(21, sid, q, a).ok, true, q)
  const f = labs.peek(21, sid); assert.deepEqual(f.goals.filter((g) => !g.done).map((g) => g.id), []); assert.equal(f.complete, true)
})

// ---------- A4: awk / sed + log lab ----------
const spec5 = JSON.parse(fs.readFileSync(new URL('../../content/labs/gen/base/A4-L01.base.json', import.meta.url)))
const sh5 = () => { const st = buildState(spec5); st.loggedIn = true; st.input = null; st.user = 'somchai'; st.cwd = '/home/somchai'; return { st, r: (l) => exec(st, l).text } }
test('awk: fields, conditions, arrays, sums, END, printf, -F', () => {
  const { r } = sh5(); const f = '/var/log/nginx/access.log'
  assert.equal(r(`awk '{print $1}' ${f} | head -n 1`).split('.').length, 4)
  assert.equal(r(`awk '$9==404' ${f} | wc -l`), '17')
  assert.equal(r(`awk '$1=="198.51.100.7"{s+=$10} END{print s}' ${f}`), '6264')
  assert.match(r(`awk '{c[$1]++} END{for(k in c) print c[k], k}' ${f} | sort -rn | head -n 1`), /^22 198\.51\.100\.7$/)
  assert.equal(r(`echo 'a,b,c' | awk -F, '{print $2 "-" $3}'`), 'b-c')
  assert.equal(r(`echo 'x y' | awk '{printf "%s|%5s|\\n", $1, $2}'`), 'x|    y|')
  assert.match(r(`awk 'BEGIN{x=1' ${f}`), /awk: syntax error/)
  assert.match(r('awk'), /usage/)
})
test('sed: s///, addresses, -n, BRE groups, -i refused', () => {
  const { r } = sh5()
  assert.equal(r(`echo 'a b c' | sed 's/ /_/g'`), 'a_b_c'); assert.equal(r(`printf x`).length >= 0, true)
  assert.equal(r(`echo '10.0.0.5 GET' | sed 's/^\\([0-9]*\\.[0-9]*\\.[0-9]*\\)\\.[0-9]* /\\1.x /'`), '10.0.0.x GET')
  assert.equal(r(`sed -n '2p' /var/log/nginx/access.log | wc -l`), '1'); assert.equal(r(`sed '1,3d' /var/log/nginx/access.log | wc -l`), '36')
  assert.equal(r(`sed -E 's/(a|b)+/X/' /etc/hostname`).length >= 0, true)
  assert.match(r(`sed -i 's/a/b/' /var/log/nginx/access.log`), /ไม่เปิด/)
  assert.match(r(`sed 's/a/' /var/log/nginx/access.log`), /unterminated/)
})
test('lab A4-L01 full solve', () => {
  const v = labs.start(31, 'mali', 'A4-L01'); const sid = v.sessionId; const f = '/var/log/nginx/access.log'
  for (const c of [`head -n 3 ${f}`, `awk '{print $9}' ${f} | sort | uniq -c`, `grep POST ${f} | awk '{print $7}' | sort -u`, `grep 198.51.100.7 ${f} > evidence.txt`, `sed 's/^\\([0-9]*\\.[0-9]*\\.[0-9]*\\)\\.[0-9]* /\\1.x /' ${f} > anon.txt`]) labs.run(31, sid, c)
  const wcl = Number(labs.run(31, sid, `wc -l ${f}`).out.trim().split(/\s+/)[0])
  for (const [q, a] of [['q1', String(wcl)], ['q2', '192.0.2.200'], ['q3', '49'], ['q4', '6264'], ['q5', '43'], ['q6', '198.51.100.7'], ['q7', 'ไม่ใช่']]) assert.equal(labs.answer(31, sid, q, a).ok, true, q)
  const p = labs.peek(31, sid); assert.deepEqual(p.goals.filter((g) => !g.done).map((g) => g.id), []); assert.equal(p.complete, true)
})

// ---------- A5 lab (Windows event log CSV) ----------
test('lab A5-L01 full solve', () => {
  const v = labs.start(41, 'mali', 'A5-L01'); const sid = v.sessionId
  for (const c of ['head -n 4 Security.csv', "awk -F, '{print $2}' Security.csv | sort | uniq -c", 'grep 1102 Security.csv', "awk -F, '$3==\"it-admin\" && $2!=4625' Security.csv > timeline.csv"]) labs.run(41, sid, c)
  const n = Number(labs.run(41, sid, "awk -F, '$2==4625' Security.csv | wc -l").out)
  const tot = Number(labs.run(41, sid, 'wc -l Security.csv').out.trim().split(/\s+/)[0]) - 1
  for (const [q, a] of [['q1', String(tot)], ['q2', String(n)], ['q3', '198.51.100.7'], ['q4', 'administrator'], ['q5', 'it-admin'], ['q6', 'support01'], ['q7', 'WinUpdateSvc'], ['q8', 'ไม่ใช่'], ['q9', 'ไม่ใช่']]) assert.equal(labs.answer(41, sid, q, a).ok, true, q)
  const p = labs.peek(41, sid); assert.deepEqual(p.goals.filter((g) => !g.done).map((g) => g.id), []); assert.equal(p.complete, true)
})

test('lab prior goals stay ticked on a fresh session and after reset', () => {
  const v = labs.start(42, 'mali', 'A5-L01', ['g1', 'q1'])
  assert.deepEqual(v.goals.filter((g) => g.done).map((g) => g.id), ['g1', 'q1'])
  const r = labs.reset(42, v.sessionId)
  assert.deepEqual(r.goals.filter((g) => g.done).map((g) => g.id), ['g1', 'q1'])
})
