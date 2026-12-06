import { useEffect, useState } from 'react'
import { useParams, Link } from 'react-router-dom'
import { send } from '../api.js'
import Terminal from '../components/Terminal.jsx'

export default function Lab() {
  const { id } = useParams()
  const [v, setV] = useState(null)
  const [err, setErr] = useState(false)
  const [ans, setAns] = useState({}); const [wrong, setWrong] = useState(null)
  const [rk, setRk] = useState(0)

  useEffect(() => { setV(null); setErr(false); send(`/api/labs/${id}/start`, 'POST').then(setV).catch(() => setErr(true)) }, [id])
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

  return (
    <>
      <p className="sub"><Link to="/labs">← Lab ทั้งหมด</Link> · {v.lab.id} · ระดับ{v.lab.level}</p>
      <h1>{v.lab.title}</h1>
      <p className="story">{v.lab.story}</p>
      <div className="labgrid">
        <section>
          <div className="row" style={{ justifyContent: 'space-between' }}>
            <b>เป้าหมาย {doneN}/{v.goals.length}</b>
            <button className="btn ghost sm" onClick={reset}>รีเซ็ต lab</button>
          </div>
          <div className="bar" style={{ margin: '8px 0 14px' }}><i style={{ width: (doneN / v.goals.length) * 100 + '%' }} /></div>
          {v.goals.map((g) => (
            <div className={'goal' + (g.done ? ' done' : '')} key={g.id}>
              <div className="gtext"><span className="chk">{g.done ? '✓' : ''}</span>{g.text}</div>
              {g.kind === 'question' && !g.done && (
                <div className="row" style={{ marginTop: 6 }}>
                  <input className="txt" value={ans[g.id] ?? ''} onChange={(e) => setAns({ ...ans, [g.id]: e.target.value })}
                    onKeyDown={(e) => e.key === 'Enter' && submitAns(g)} placeholder="พิมพ์คำตอบ" maxLength={100} />
                  <button className="btn sm" onClick={() => submitAns(g)}>ตอบ</button>
                  {wrong === g.id && <span className="bad">ยังไม่ใช่ ลองใหม่</span>}
                </div>
              )}
              {g.hints.map((h, i) => <div className="hint" key={i}>ใบ้ {i + 1}: {h}</div>)}
              {!g.done && g.hintLevel < g.hintTotal && (
                <button className="link" onClick={() => hint(g.id)}>{g.hintLevel ? 'ใบ้เพิ่ม' : 'ขอคำใบ้'} ({g.hintLevel}/{g.hintTotal})</button>
              )}
            </div>
          ))}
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
