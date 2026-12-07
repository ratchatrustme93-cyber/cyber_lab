import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { get, send } from '../api.js'

export default function Bookmarks() {
  const [list, setList] = useState(null)
  useEffect(() => { get('/api/bookmarks').then(setList) }, [])
  const remove = async (id) => { await send('/api/bookmarks/' + id, 'POST', { on: false }); setList((o) => o.filter((x) => x.lessonId !== id)) }
  return (
    <>
      <h1>ที่คั่นบทเรียน</h1>
      <p className="sub">บทที่คุณเก็บไว้กลับมาอ่าน</p>
      {!list && <p>กำลังโหลด…</p>}
      {list?.length === 0 && <p className="soon empty">ยังไม่มีที่คั่น กดปุ่ม "คั่นบทนี้" ในหน้าบทเรียน</p>}
      {list?.map((b) => (
        <div className="lesson-row" key={b.lessonId}>
          <Link to={'/lesson/' + b.lessonId}>{b.lessonId} · {b.title}</Link>
          <button className="link" onClick={() => remove(b.lessonId)}>เอาออก</button>
        </div>
      ))}
    </>
  )
}
