import { useEffect, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { get } from '../api.js'

export default function Search() {
  const [params, setParams] = useSearchParams()
  const q = params.get('q') ?? ''
  const [r, setR] = useState(null)
  useEffect(() => {
    if (q.trim().length < 2) { setR(null); return }
    let live = true
    const t = setTimeout(() => get('/api/search?q=' + encodeURIComponent(q)).then((d) => live && setR(d)), 250)
    return () => { live = false; clearTimeout(t) }
  }, [q])
  const none = r && !r.lessons.length && !r.labs.length && !r.terms.length
  const group = (name, list, to) => list.length > 0 && (
    <section>
      <h2>{name} ({list.length}{list.length === 30 ? '+' : ''})</h2>
      {list.map((x) => (
        <Link className="mod hit" key={x.id} to={to + x.id}><b>{x.id} · {x.title}</b><p>{x.snippet}</p></Link>
      ))}
    </section>
  )
  return (
    <>
      <h1>ค้นหา</h1>
      <p className="sub">ค้นบทเรียน ศัพท์ และ Lab (พิมพ์อย่างน้อย 2 ตัวอักษร)</p>
      <input className="txt big" autoFocus value={q} maxLength={60} aria-label="คำค้น" placeholder="เช่น firewall, สิทธิ์ไฟล์, kerberos"
        onChange={(e) => setParams(e.target.value ? { q: e.target.value } : {}, { replace: true })} />
      {none && <p className="soon">ไม่พบผลลัพธ์</p>}
      {r && (
        <>
          {r.terms.length > 0 && (
            <section>
              <h2>ศัพท์ ({r.terms.length}{r.terms.length === 30 ? '+' : ''})</h2>
              {r.terms.map((t) => (
                <div className="lesson-row" key={t.en}><span><b>{t.en}</b> <span className="soon">{t.say}</span></span><span>{t.th}</span></div>
              ))}
            </section>
          )}
          {group('บทเรียน', r.lessons, '/lesson/')}
          {group('Lab', r.labs, '/lab/')}
        </>
      )}
    </>
  )
}
