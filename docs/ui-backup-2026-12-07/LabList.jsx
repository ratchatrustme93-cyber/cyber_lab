import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { get } from '../api.js'

export default function LabList() {
  const [labs, setLabs] = useState([])
  useEffect(() => { get('/api/labs').then(setLabs) }, [])
  return (
    <>
      <h1>Lab ปฏิบัติ</h1>
      <p className="sub">ฝึกในเทอร์มินัลจำลอง ไม่มีคำสั่งใดรันบนเครื่องจริงของคุณ</p>
      {labs.map((l) => (
        <div className="mod" key={l.id}>
          <h3><Link to={`/lab/${l.id}`}>{l.id} · {l.title}</Link></h3>
          <p>ระดับ{l.level} · ประมาณ {l.minutes} นาที {l.done && <span className="tag">ผ่านแล้ว</span>}</p>
        </div>
      ))}
    </>
  )
}
