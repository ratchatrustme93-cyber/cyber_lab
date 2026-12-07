import { useEffect, useMemo, useState } from 'react'
import { get, send } from '../api.js'

const IP = /\b(?:\d{1,3}\.){3}\d{1,3}\b/g
// ดึงเวลา HH:MM(:SS) แรกในบรรทัด -> นาทีของวัน
const minuteOf = (l) => { const m = /\b(\d{2}):(\d{2}):\d{2}\b/.exec(l); return m ? +m[1] * 60 + +m[2] : null }
const hhmm = (n) => `${String(Math.floor(n / 60)).padStart(2, '0')}:${String(n % 60).padStart(2, '0')}`
const BUCKET = 10

function Timeline({ lines, range, setRange }) {
  const counts = useMemo(() => { const a = new Array(1440 / BUCKET).fill(0); for (const l of lines) { const m = minuteOf(l); if (m != null) a[Math.floor(m / BUCKET)]++ } return a }, [lines])
  const max = Math.max(1, ...counts)
  return (
    <div className="tl" role="img" aria-label="กราฟจำนวนบรรทัดตามเวลา">
      <svg viewBox={`0 0 ${counts.length * 4} 60`} preserveAspectRatio="none" width="100%" height="60">
        {counts.map((c, i) => {
          const on = range && i * BUCKET >= range[0] && i * BUCKET < range[1]
          return <rect key={i} x={i * 4} y={58 - (c / max) * 56} width="3.2" height={Math.max(0.6, (c / max) * 56)} fill={on ? '#e5484d' : 'var(--accent)'} opacity={range && !on ? 0.35 : 1}
            onClick={() => setRange(range && range[0] === i * BUCKET ? null : [i * BUCKET, (i + 1) * BUCKET])} style={{ cursor: 'pointer' }}><title>{hhmm(i * BUCKET)} · {c} บรรทัด</title></rect>
        })}
      </svg>
      <div className="tl-ax"><span>00:00</span><span>06:00</span><span>12:00</span><span>18:00</span><span>24:00</span></div>
    </div>
  )
}

export default function Workbench() {
  const [sets, setSets] = useState(null)
  const [cur, setCur] = useState(0)
  const [text, setText] = useState({})
  const [filter, setFilter] = useState('')
  const [isRe, setIsRe] = useState(false)
  const [invert, setInvert] = useState(false)
  const [range, setRange] = useState(null)
  const [sel, setSel] = useState(null)
  const [iocs, setIocs] = useState([])
  const [ans, setAns] = useState({}); const [wrong, setWrong] = useState(null); const [hint, setHint] = useState({})

  useEffect(() => { get('/api/workbench').then(setSets) }, [])
  const s = sets?.[cur]
  useEffect(() => {
    if (!s || text[s.id] != null) return
    fetch(`/api/workbench/${s.id}/log`, { credentials: 'same-origin' }).then((r) => r.text()).then((t) => setText((o) => ({ ...o, [s.id]: t })))
  }, [s?.id])
  useEffect(() => { setFilter(''); setRange(null); setSel(null); setWrong(null); try { setIocs(JSON.parse(localStorage.getItem('cla-ioc-' + (s?.id ?? '')) ?? '[]')) } catch { setIocs([]) } }, [s?.id])
  const saveIocs = (v) => { setIocs(v); localStorage.setItem('cla-ioc-' + s.id, JSON.stringify(v)) }

  const all = useMemo(() => (s && text[s.id] ? text[s.id].split('\n').filter(Boolean) : []), [s?.id, text])
  const header = s?.kind === 'win' ? all[0] : null
  const body = header ? all.slice(1) : all
  const re = useMemo(() => { if (!filter) return null; try { return isRe ? new RegExp(filter, 'i') : null } catch { return false } }, [filter, isRe])
  const match = useMemo(() => body.filter((l) => {
    if (range) { const m = minuteOf(l); if (m == null || m < range[0] || m >= range[1]) return false }
    if (!filter) return true
    const hit = re === false ? false : re ? re.test(l) : l.toLowerCase().includes(filter.toLowerCase())
    return invert ? !hit : hit
  }), [body, filter, re, invert, range])
  const rangeBase = useMemo(() => (filter ? body.filter((l) => (re === false ? false : re ? re.test(l) : l.toLowerCase().includes(filter.toLowerCase())) !== invert) : body), [body, filter, re, invert])

  const tokens = (l) => [...new Set([...(l.match(IP) ?? []), ...(l.match(/\s(\/[\w./%?=&:-]{2,60})/g) ?? []).map((x) => x.trim()), ...(l.match(/(?:for|user) (?:invalid user )?([a-z][\w-]{2,20})/g) ?? []).map((x) => x.split(' ').pop())])]
  const submit = async (q) => {
    const r = await send(`/api/workbench/${s.id}/answer`, 'POST', { qid: q.id, text: ans[q.id] ?? '' })
    setWrong(r.ok ? null : q.id)
    if (r.ok) setSets((o) => o.map((x, i) => (i === cur ? { ...x, questions: x.questions.map((y) => (y.id === q.id ? { ...y, done: true } : y)) } : x)))
  }
  if (!sets) return <p>กำลังโหลด…</p>
  const score = s.questions.filter((q) => q.done).reduce((a, q) => a + q.points, 0), full = s.questions.reduce((a, q) => a + q.points, 0)

  return (
    <>
      <h1>Log Workbench</h1>
      <p className="sub">สืบสวน log สังเคราะห์ที่ฝังเหตุการณ์โจมตีไว้ — กรอง ค้นหา ดูไทม์ไลน์ ทำเครื่องหมาย IOC แล้วตอบคำถาม (ข้อมูลจำลองทั้งหมด)</p>
      <div className="row" style={{ marginBottom: 10 }}>
        {sets.map((x, i) => <button key={x.id} className={'chip' + (i === cur ? ' on' : '')} onClick={() => setCur(i)}>{x.title} <span className="m">{x.questions.filter((q) => q.done).length}/{x.questions.length}</span></button>)}
      </div>
      <div className="brief"><b>สถานการณ์</b>{s.story}</div>
      <div className="wbgrid">
        <section className="wbmain">
          <div className="row" style={{ marginBottom: 6 }}>
            <input className="txt" value={filter} onChange={(e) => setFilter(e.target.value)} placeholder={isRe ? 'regex เช่น 4625|4624' : 'ค้นข้อความ เช่น IP, ชื่อบัญชี, 404'} />
            <label className="chk2"><input type="checkbox" checked={isRe} onChange={(e) => setIsRe(e.target.checked)} /> regex</label>
            <label className="chk2"><input type="checkbox" checked={invert} onChange={(e) => setInvert(e.target.checked)} /> ไม่ตรง (invert)</label>
            {(filter || range) && <button className="link" onClick={() => { setFilter(''); setRange(null) }}>ล้างตัวกรอง</button>}
          </div>
          {re === false && <p className="bad">regex ไม่ถูกต้อง</p>}
          <Timeline lines={rangeBase} range={range} setRange={setRange} />
          <p className="sub" style={{ margin: '6px 0' }}>พบ {match.length.toLocaleString()} จาก {body.length.toLocaleString()} บรรทัด{range ? ` · ช่วง ${hhmm(range[0])}-${hhmm(range[1])}` : ' · คลิกแท่งกราฟเพื่อดูช่วงเวลา'}{match.length > 400 ? ' · แสดง 400 บรรทัดแรก' : ''}</p>
          <div className="logbox">
            {header && <div className="ll hd">{header}</div>}
            {match.slice(0, 400).map((l, i) => (
              <div key={i} className={'ll' + (sel === l ? ' sel' : '')} onClick={() => setSel(sel === l ? null : l)}>{l}</div>
            ))}
          </div>
          {sel && (
            <div className="selbar">
              <b>ทำเครื่องหมายเป็น IOC:</b>
              {tokens(sel).map((t) => <button key={t} className="chip" onClick={() => !iocs.includes(t) && saveIocs([...iocs, t])}>+ {t}</button>)}
              {tokens(sel).length === 0 && <span className="soon">ไม่พบ IP/พาธ/ชื่อบัญชีในบรรทัดนี้</span>}
              <button className="link" onClick={() => { setFilter(tokens(sel)[0] ?? ''); setIsRe(false) }}>กรองด้วยค่าแรก</button>
            </div>
          )}
        </section>
        <aside className="wbside">
          <div className="row" style={{ justifyContent: 'space-between' }}><b>คำถาม</b><span className="tag">{score}/{full} คะแนน</span></div>
          {s.questions.map((q, n) => (
            <div className={'goal' + (q.done ? ' done' : '')} key={q.id}>
              <div className="gtext"><span className="chk">{q.done ? '✓' : n + 1}</span>{q.text}</div>
              {!q.done && (
                <div className="row" style={{ marginTop: 6 }}>
                  <input className="txt" value={ans[q.id] ?? ''} onChange={(e) => setAns({ ...ans, [q.id]: e.target.value })} onKeyDown={(e) => e.key === 'Enter' && submit(q)} placeholder="คำตอบ" maxLength={100} />
                  <button className="btn sm" onClick={() => submit(q)}>ตอบ</button>
                  {wrong === q.id && <span className="bad">ยังไม่ใช่</span>}
                </div>
              )}
              {!q.done && (hint[q.id] ? <div className="hint">ใบ้: {q.hint}</div> : <button className="link" onClick={() => setHint({ ...hint, [q.id]: 1 })}>ขอคำใบ้</button>)}
            </div>
          ))}
          <div className="row" style={{ justifyContent: 'space-between', marginTop: 14 }}><b>IOC ที่ทำเครื่องหมาย ({iocs.length})</b>
            {iocs.length > 0 && <button className="link" onClick={() => navigator.clipboard?.writeText(iocs.join('\n'))}>คัดลอก</button>}</div>
          {iocs.length === 0 && <p className="soon empty">คลิกบรรทัดใน log แล้วเลือกค่าที่จะเก็บ</p>}
          <div className="row" style={{ gap: 6 }}>
            {iocs.map((t) => <button key={t} className="chip" title="ลบ" onClick={() => saveIocs(iocs.filter((x) => x !== t))}>{t} ×</button>)}
          </div>
          {score === full && <div className="win"><b>สืบสวนครบทุกข้อ</b><p>ลองเขียนไทม์ไลน์ของเหตุการณ์ด้วยคำของคุณเอง แล้วเทียบกับแนวทางในบท A5-06 และ A6-05</p></div>}
        </aside>
      </div>
    </>
  )
}
