import { useEffect, useRef, useState } from 'react'
import { useParams, Link } from 'react-router-dom'
import ReactMarkdown from 'react-markdown'
import remarkGfm from 'remark-gfm'
import { get, send } from '../api.js'
import { rehypeTerms, TermArea } from '../components/terms.jsx'


export default function Lesson() {
  const { id } = useParams()
  const [l, setL] = useState(null)
  const [err, setErr] = useState(false)
  const [note, setNote] = useState('')
  const [saved, setSaved] = useState(false)
  const [pct, setPct] = useState(0)
  const artRef = useRef(null)
  const [order, setOrder] = useState([])
  const [terms, setTerms] = useState([])
  const [marked, setMarked] = useState(false)
  useEffect(() => { get('/api/glossary').then(setTerms).catch(() => {}) }, [])
  useEffect(() => { setMarked(false); get('/api/bookmarks').then((b) => setMarked(b.some((x) => x.lessonId === id))).catch(() => {}) }, [id])
  useEffect(() => { get('/api/modules').then((m) => setOrder(m.flatMap((x) => x.lessons).filter((x) => !x.planned))) }, [id])

  useEffect(() => {
    setL(null); setErr(false)
    get(`/api/lessons/${id}`).then((d) => { setL(d); setNote(d.note) }).catch(() => setErr(true))
    window.scrollTo(0, 0)
  }, [id])

  useEffect(() => {
    const on = () => {
      const el = artRef.current; if (!el) return
      const r = el.getBoundingClientRect(), total = r.height - window.innerHeight + 120
      setPct(Math.max(0, Math.min(100, Math.round((-r.top + 60) / Math.max(1, total) * 100))))
    }
    window.addEventListener('scroll', on, { passive: true }); window.addEventListener('resize', on); on()
    return () => { window.removeEventListener('scroll', on); window.removeEventListener('resize', on) }
  }, [l])

  if (err) return <p>ไม่พบบทเรียนนี้ · <Link to="/">กลับหลักสูตร</Link></p>
  if (!l) return <p>กำลังโหลด…</p>

  const idx = order.findIndex((x) => x.id === id)
  const prev = idx > 0 ? order[idx - 1] : null, nxt = idx >= 0 ? order[idx + 1] : null
  const heads = [...l.body.matchAll(/^## (.+)$/gm)].map((m) => m[1])
  // ศัพท์ของบทนี้มาก่อน แล้วค่อยศัพท์จากบทอื่น
  const plugin = rehypeTerms([...(l.glossary ?? []), ...terms.filter((t) => t.lessonId !== 'LOG')])
  const bookmark = async () => { const r = await send(`/api/bookmarks/${id}`, 'POST', { on: !marked }); setMarked(r.on) }
  const toggle = async () => { const r = await send(`/api/lessons/${id}/toggle`, 'POST'); setL({ ...l, done: r.done }) }
  const saveNote = async () => { await send(`/api/notes/${id}`, 'PUT', { body: note }); setSaved(true); setTimeout(() => setSaved(false), 1500) }

  return (
    <>
      <div className="read-progress"><span style={{ width: pct + '%' }} /></div>
      <p className="sub"><Link to="/">← หลักสูตร</Link> · {l.id} · อ่านประมาณ {l.minutes} นาที</p>
      <h1>{l.title}</h1>
      <div className="row lessonbar">
        <button className={'chip' + (marked ? ' on' : '')} aria-pressed={marked} onClick={bookmark}>{marked ? 'คั่นไว้แล้ว' : 'คั่นบทนี้'}</button>
        <Link className="chip" to={`/quiz/${l.id}`}>ทำ Quiz</Link>
        <span className="soon">ชี้หรือแตะคำที่ขีดเส้นประเพื่อดูคำแปล</span>
      </div>
      {heads.length > 2 && <div className="outline"><b>ในบทนี้</b> {heads.join(' · ')}</div>}
      <TermArea className="prose" innerRef={artRef}>
        <ReactMarkdown remarkPlugins={[remarkGfm]} rehypePlugins={[plugin]}>{l.body}</ReactMarkdown>

        {l.glossary?.length > 0 && (
          <>
            <h2>คลังศัพท์ท้ายบท</h2>
            <table>
              <thead><tr><th>English</th><th>อ่านว่า</th><th>ความหมาย</th><th>ตัวอย่างประโยค</th></tr></thead>
              <tbody>
                {l.glossary.map((g) => (
                  <tr key={g.en}><td><b>{g.en}</b></td><td>{g.say}</td><td>{g.th}</td><td><i>{g.ex}</i></td></tr>
                ))}
              </tbody>
            </table>
          </>
        )}
        {l.sources?.length > 0 && <p className="soon">อ้างอิง: {l.sources.join(' · ')}</p>}
      </TermArea>
      <p><Link className="btn ghost" to={`/quiz/${l.id}`}>ทำ Quiz ท้ายบท</Link></p>
      {l.lab && (
        <div className="win" style={{ margin: '20px 0' }}>
          <b>พร้อมลองจริงแล้ว</b>
          <p>บทนี้มี Lab ในเทอร์มินัลจำลอง</p>
          <Link className="btn" to={`/lab/${l.lab}`} style={{ display: 'inline-block' }}>ไปทำ Lab {l.lab}</Link>
        </div>
      )}

      <div className="pn">
        {prev ? <Link to={`/lesson/${prev.id}`}>← {prev.title}</Link> : <span />}
        {nxt ? <Link to={`/lesson/${nxt.id}`}>{nxt.title} →</Link> : <span />}
      </div>

      <h2>โน้ตของฉัน</h2>
      <textarea value={note} onChange={(e) => setNote(e.target.value)} placeholder="จดสิ่งที่ผิดพลาดหรือสิ่งที่ยังไม่เข้าใจ" />
      <div className="row" style={{ marginTop: 10 }}>
        <button className="btn ghost" onClick={saveNote}>{saved ? 'บันทึกแล้ว' : 'บันทึกโน้ต'}</button>
        <button className="btn" onClick={toggle}>{l.done ? 'ยกเลิกเรียนจบ' : 'ทำเครื่องหมายเรียนจบ'}</button>
      </div>
    </>
  )
}
