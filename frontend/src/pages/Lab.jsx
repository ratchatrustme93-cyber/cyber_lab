import { useEffect, useState } from 'react'
import { useParams, Link, useNavigate } from 'react-router-dom'
import { send } from '../api.js'
import Terminal from '../components/Terminal.jsx'

export default function Lab() {
  const { id } = useParams()
  const nav = useNavigate()
  const [v, setV] = useState(null)
  const [err, setErr] = useState(false)
  const [ans, setAns] = useState({}); const [wrong, setWrong] = useState(null)
  const [rk, setRk] = useState(0)
  const [showAll, setShowAll] = useState(false)

  useEffect(() => { setV(null); setErr(false); send(`/api/labs/${id}/start`, 'POST').then(setV).catch((e) => (e.message === 'ethics' ? nav(`/ethics?next=${id}`, { replace: true }) : setErr(true))) }, [id])
  if (err) return <p>ไม่พบ lab นี้ · <Link to="/labs">กลับรายการ lab</Link></p>
  if (!v) return <p>กำลังเตรียม lab…</p>

  const base = `/api/sessions/${v.sessionId}`
  const run = async (cmd) => { const r = await send(`${base}/exec`, 'POST', { cmd }); setV((o) => ({ ...o, ...r, banner: o.banner })); return r }
  const hint = async (gid) => setV(await send(`${base}/hint`, 'POST', { goalId: gid }))
  const reset = async () => { setV(await send(`${base}/reset`, 'POST')); setRk((k) => k + 1); setAns({}); setWrong(null) }
  const submitAns = async (g) => {
    const r = await send(`${base}/answer`, 'POST', { qid: g.id, text: ans[g.id] ?? '' })
    setWrong(r.ok ? null : g.id); setV((o) => ({ ...o, ...r }))
  }
  const doneN = v.goals.filter((g) => g.done).length
  const cur = v.goals.find((g) => !g.done)?.id
  const isCmd = (h) => /^[a-z]+ |[|]/.test(h) && !/[ก-๙]/.test(h)

  return (
    <>
      <div className="labhead">
        <p className="sub"><Link to="/labs">← Lab ทั้งหมด</Link> · {v.lab.id} · ระดับ{v.lab.level}</p>
        <h1>{v.lab.title}</h1>
        <details className="story"><summary>อ่านโจทย์</summary><p>{v.lab.story}</p></details>
        <details className="howto">
          <summary>วิธีเล่น ({v.lab.login ? 4 : 3} ขั้น)</summary>
          <ol>
            <li><b>ซ้าย</b> คือรายการสิ่งที่ต้องทำ ทำทีละข้อจากบนลงล่าง ข้อที่กำลังทำจะมีกรอบสีเขียว</li>
            <li><b>ขวา</b> คือเทอร์มินัลจำลอง คลิกในกรอบดำแล้วพิมพ์ได้เลย (ไม่กระทบเครื่องจริง)</li>
            {v.lab.login && <li>ข้อแรกคือ <b>ล็อกอิน</b>: พิมพ์ชื่อผู้ใช้ กด Enter แล้วพิมพ์รหัสผ่านที่ระบุในโจทย์ กด Enter (ตอนพิมพ์รหัสจะไม่เห็นตัวอักษร เป็นเรื่องปกติ)</li>}
            <li>ข้อ <b>"คำถาม"</b>: พิมพ์คำสั่งหาคำตอบในเทอร์มินัล แล้วเอาคำตอบมาพิมพ์ใต้ข้อนั้นฝั่งซ้าย กด "ตอบ" ถ้าติดกด "ขอคำใบ้" ใบ้แรกเป็นแนวทางกว้างๆ ใบ้สุดท้ายเกือบบอกคำสั่งตรงๆ</li>
          </ol>
        </details>
      </div>
      <div className="labgrid">
        <section>
          <div className="row" style={{ justifyContent: 'space-between' }}>
            <b>เป้าหมาย {doneN}/{v.goals.length}</b>
            <button className="btn ghost sm" onClick={reset}>รีเซ็ต lab</button>
          </div>
          <div className="bar" style={{ margin: '8px 0 14px' }}><i style={{ width: (doneN / v.goals.length) * 100 + '%' }} /></div>
          {v.goals.map((g, n) => {
            const open = g.id === cur || showAll
            return (
            <div className={'goal' + (g.done ? ' done' : '') + (g.id === cur ? ' cur' : '')} key={g.id}>
              <div className="gtext"><span className="chk">{g.done ? '✓' : n + 1}</span>
                <span>{g.kind === 'question' && <em className="tag q">คำถาม</em>}{g.kind !== 'question' && <em className="tag a">ลงมือ</em>}{g.text.replace(/^คำถามเพิ่ม: |^คำถาม: /, '')}</span></div>
              {open && g.why && <div className="why"><b>อธิบายง่ายๆ</b> {g.why}</div>}
              {open && g.parts && <table className="parts"><tbody>{g.parts.map(([c, m], i) => <tr key={i}><td><code>{c}</code></td><td>{m}</td></tr>)}</tbody></table>}
              {open && g.kind === 'question' && !g.done && (
                <div className="row" style={{ marginTop: 8 }}>
                  <input className="txt" value={ans[g.id] ?? ''} onChange={(e) => setAns({ ...ans, [g.id]: e.target.value })}
                    onKeyDown={(e) => e.key === 'Enter' && submitAns(g)} placeholder="พิมพ์คำตอบที่หาได้จากเทอร์มินัล" maxLength={100} />
                  <button className="btn sm" onClick={() => submitAns(g)}>ตอบ</button>
                  {wrong === g.id && <span className="bad">ยังไม่ใช่ ลองใหม่</span>}
                </div>
              )}
              {open && g.hints.map((h, i) => <div className="hint" key={i}><b>ใบ้ {i + 1}</b> {isCmd(h) ? <code>{h}</code> : h}</div>)}
              {open && !g.done && g.hintLevel < g.hintTotal && (
                <button className="link" onClick={() => hint(g.id)}>ติดอยู่? {g.hintLevel ? 'ขอใบ้ถัดไป' : 'ขอคำใบ้'} ({g.hintLevel}/{g.hintTotal})</button>
              )}
            </div>
          )})}
          {v.lab.cheat && <details className="cheat"><summary>สรุปคำสั่งที่ใช้ใน lab นี้ (ดูได้ตลอด)</summary><table className="parts"><tbody>{v.lab.cheat.map(([c, m], i) => <tr key={i}><td><code>{c}</code></td><td>{m}</td></tr>)}</tbody></table></details>}
          <button className="link" onClick={() => setShowAll(!showAll)}>{showAll ? 'ย่อ: แสดงเฉพาะข้อปัจจุบัน' : 'ขยายทุกข้อ'}</button>
          {v.complete && (
            <div className="win">
              <b>ผ่าน lab แล้ว</b> · ใช้คำใบ้ {v.hintsUsed} ครั้ง
              <p>{v.debrief}</p>
              <Link to="/labs">กลับรายการ lab</Link>
            </div>
          )}
        </section>
        <Terminal prompt={v.prompt} hidden={v.hidden} banner={v.banner} onRun={run} resetKey={rk} />
      </div>
    </>
  )
}
