import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { get } from '../api.js'

const PHASES = {
  A: ['Phase A — Foundations (พื้นฐาน)', '#64748b'],
  B: ['Phase B — Blue Team (ป้องกัน)', '#1d4ed8'],
  C: ['Phase C — Red Team (โจมตีใน lab)', '#b42318'],
  D: ['Phase D — Purple Team (ผสาน)', '#6d28d9'],
  E: ['Phase E — เตรียมงานจริง', '#b45309'],
}

export default function Dashboard() {
  const [mods, setMods] = useState([])
  const [stats, setStats] = useState(null)
  useEffect(() => { get('/api/modules').then(setMods); get('/api/stats').then(setStats) }, [])
  const flat = mods.flatMap((m) => m.lessons).filter((l) => !l.planned)
  const next = flat.find((l) => !l.done)
  const pct = stats && stats.total ? Math.round((stats.done / stats.total) * 100) : 0
  return (
    <>
      <h1>หลักสูตร Cybersecurity</h1>
      <p className="sub">เรียนเป็นภาษาไทย พร้อมศัพท์อังกฤษที่ต้องรู้ในแต่ละบท</p>
      {stats && (
        <>
          <div className="stats">
            <div className="stat"><b>{stats.done}/{stats.written}</b><span>บทที่เรียนแล้ว (จากที่เขียนเสร็จ {stats.written} / แผนทั้งหมด {stats.total})</span></div>
            <div className="stat"><b>{stats.cards}</b><span>ศัพท์ใน flashcard</span></div>
            <div className="stat"><b>{stats.due}</b><span>ศัพท์ถึงเวลาทบทวน</span></div>
          </div>
          <div className="bar"><i style={{ width: pct + '%' }} /></div>
          {next && (
            <div className="next"><div><span className="soon">เรียนต่อ</span><br /><b>{next.id} · {next.title}</b></div>
              <Link className="btn" to={`/lesson/${next.id}`}>เปิดบทนี้</Link></div>
          )}
        </>
      )}
      {Object.entries(PHASES).map(([k, [name, color]]) => (
        <section key={k}>
          <div className="phase"><i style={{ background: color }} />{name}</div>
          {mods.filter((m) => m.phase === k).map((m) => {
            const w = m.lessons.filter((l) => !l.planned), dn = w.filter((l) => l.done).length
            return (
            <details className="mod" key={m.id} open={w.length > 0 && dn < w.length}>
              <summary><h3>{m.id} · {m.title} {m.level && <span className="tag">{m.level}</span>}</h3>
                <span className="m">{w.length ? `เรียนแล้ว ${dn}/${w.length} (แผนทั้งหมด ${m.lessons.length})` : `แผน ${m.lessons.length} บท`}</span></summary>
              {w.length > 0 && <div className="bar sm"><i style={{ width: (dn / w.length * 100) + '%' }} /></div>}
              {m.summary && <p>{m.summary}</p>}
              {m.lessons.map((l) => (
                <div className="lesson-row" key={l.id}>
                  {l.planned ? <span className="soon">{l.id} · {l.title}</span> : <Link to={`/lesson/${l.id}`}>{l.title}</Link>}
                  <span className="m">{l.planned ? 'กำลังจะมา' : l.done ? <span className="tag ok">เรียนแล้ว</span> : `${l.minutes} นาที`}</span>
                </div>
              ))}
            </details>
          )})}
        </section>
      ))}
    </>
  )
}
