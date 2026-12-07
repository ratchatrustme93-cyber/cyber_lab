import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { get } from '../api.js'

export default function LabList() {
  const [labs, setLabs] = useState([])
  useEffect(() => { get('/api/labs').then(setLabs) }, [])
  return (
    <>
      <h1>Lab ปฏิบัติ</h1>
      <p className="sub">ฝึกในเทอร์มินัลจำลอง ไม่มีคำสั่งใดรันบนเครื่องจริงของคุณ · <Link to="/ethics">ขอบเขตและจริยธรรม</Link></p>
      <div className="labcards">
        {labs.map((l) => (
          <Link className="mod" key={l.id} to={`/lab/${l.id}`}>
            <h3><span className="id">{l.id}</span>{l.title}</h3>
            <div className="meta"><span>ระดับ{l.level} · ประมาณ {l.minutes} นาที</span>{l.done && <span className="tag ok">ผ่านแล้ว</span>}</div>
          </Link>
        ))}
      </div>
    </>
  )
}
