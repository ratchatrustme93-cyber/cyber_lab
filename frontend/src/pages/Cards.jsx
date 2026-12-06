import { useEffect, useState } from 'react'
import { get, send } from '../api.js'

const DECKS = [['', 'ทั้งหมด'], ['lesson', 'ศัพท์ในบทเรียน'], ['LOG', 'Log และ Event ID']]
const fmt = (d) => new Date(d).toLocaleString('th-TH', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })

export default function Cards() {
  const [q, setQ] = useState([])
  const [show, setShow] = useState(false)
  const [ready, setReady] = useState(false)
  const [deck, setDeck] = useState('')
  const [tab, setTab] = useState('review')
  const [log, setLog] = useState(null)

  const load = async (d = deck) => { await send('/api/glossary/sync', 'POST'); setQ(await get('/api/cards/due' + (d ? `?deck=${d}` : ''))); setReady(true); setShow(false) }
  useEffect(() => { load() }, [])
  useEffect(() => { if (tab === 'log') get('/api/cards/log').then(setLog) }, [tab])

  const pick = (d) => { setDeck(d); setReady(false); load(d) }
  const answer = async (correct) => {
    await send(`/api/cards/${q[0].id}/answer`, 'POST', { correct })
    setQ(q.slice(1)); setShow(false)
  }
  const c = q[0]
  const pct = log && log.week ? Math.round((log.weekOk / log.week) * 100) : 0
  return (
    <>
      <h1>Flashcard</h1>
      <p className="sub">ทบทวนตามระบบ Leitner — ตอบได้จะห่างขึ้น ตอบไม่ได้จะกลับมาเร็ว</p>
      <div className="row" style={{ marginBottom: 14 }}>
        <button className={'btn sm ' + (tab === 'review' ? '' : 'ghost')} onClick={() => setTab('review')}>ทบทวน</button>
        <button className={'btn sm ' + (tab === 'log' ? '' : 'ghost')} onClick={() => setTab('log')}>ประวัติการทบทวน</button>
      </div>

      {tab === 'review' && (
        <>
          <div className="row" style={{ marginBottom: 12 }}>
            {DECKS.map(([k, name]) => <button key={k} className={'chip' + (deck === k ? ' on' : '')} onClick={() => pick(k)}>{name}</button>)}
          </div>
          {!ready && <p>กำลังโหลด…</p>}
          {ready && !c && <div className="card"><b>ไม่มีการ์ดที่ต้องทบทวนในชุดนี้ตอนนี้</b><span className="say">เรียนบทใหม่ หรือสลับไปชุดอื่น</span></div>}
          {c && (
            <>
              <p className="sub">เหลือ {q.length} ใบในรอบนี้ · ชุด: {c.lessonId === 'LOG' ? 'Log และ Event ID' : 'บท ' + c.lessonId} · กล่อง {c.box}/5</p>
              <div className="card">
                <div className="en">{c.en}</div>
                <div className="say">อ่านว่า {c.say}</div>
                {show ? (<><div>{c.th}</div><i className="say">{c.example}</i></>) : null}
              </div>
              <div className="row" style={{ marginTop: 14, justifyContent: 'center' }}>
                {!show ? <button className="btn" onClick={() => setShow(true)}>ดูความหมาย</button> : (
                  <>
                    <button className="btn ghost" onClick={() => answer(false)}>ยังจำไม่ได้</button>
                    <button className="btn" onClick={() => answer(true)}>จำได้</button>
                  </>
                )}
              </div>
            </>
          )}
        </>
      )}

      {tab === 'log' && (
        !log ? <p>กำลังโหลด…</p> : (
          <>
            <div className="stats">
              <div className="stat"><b>{log.total}</b><span>ครั้งที่ทบทวนทั้งหมด</span></div>
              <div className="stat"><b>{log.week}</b><span>ใน 7 วันที่ผ่านมา</span></div>
              <div className="stat"><b>{log.week ? pct + '%' : '-'}</b><span>จำได้ใน 7 วัน</span></div>
            </div>
            {log.recent.length === 0 && <p className="soon">ยังไม่มีประวัติ — เริ่มทบทวนที่แท็บแรก</p>}
            {log.recent.map((r) => (
              <div className="lesson-row" key={r.id}>
                <span><b>{r.en}</b> <span className="tag">{r.deck === 'LOG' ? 'Log' : r.deck}</span></span>
                <span className="m">{fmt(r.at)} · {r.correct ? 'จำได้' : 'ยังไม่ได้'} → กล่อง {r.box}</span>
              </div>
            ))}
          </>
        )
      )}
    </>
  )
}
