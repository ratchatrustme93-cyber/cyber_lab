import { useEffect, useState } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { get, send } from '../api.js'

const RULES = [
  'ฝึกเฉพาะในระบบจำลองของแอปนี้ หรือเครื่องและเครือข่ายที่ฉันเป็นเจ้าของเท่านั้น',
  'จะไม่สแกน ทดสอบ หรือเข้าถึงระบบของผู้อื่น หากไม่มีหนังสืออนุญาตที่ระบุขอบเขตและช่วงเวลาชัดเจน',
  'เข้าใจว่าการเข้าถึงระบบหรือข้อมูลโดยไม่ได้รับอนุญาตเป็นความผิดตาม พ.ร.บ. คอมพิวเตอร์ และข้อมูลส่วนบุคคลได้รับความคุ้มครองตาม PDPA',
  'ถ้าพบช่องโหว่ จะแจ้งเจ้าของระบบอย่างรับผิดชอบ ไม่นำไปใช้ประโยชน์หรือเผยแพร่',
]

export default function Ethics() {
  const nav = useNavigate()
  const [params] = useSearchParams()
  const next = /^[A-E][0-9]-L[0-9]{2}$/.test(params.get('next') ?? '') ? params.get('next') : null
  const [ok, setOk] = useState(null)
  const [checked, setChecked] = useState(RULES.map(() => false))
  useEffect(() => { get('/api/ethics').then((d) => setOk(d.accepted)) }, [])
  const accept = async () => {
    await send('/api/ethics', 'POST', { agree: true })
    if (next) nav('/lab/' + next, { replace: true }); else setOk(true)
  }
  return (
    <div className="cardspage">
      <h1>ขอบเขตและจริยธรรม</h1>
      <p className="sub">ต้องยอมรับก่อนเปิด Lab สายแดงและสายม่วง (Phase C และ D)</p>
      {RULES.map((r, i) => (
        <label className="goal rule" key={i}>
          <input type="checkbox" disabled={ok === true} checked={ok === true || checked[i]} onChange={(e) => setChecked(checked.map((c, j) => (j === i ? e.target.checked : c)))} />
          <span>{r}</span>
        </label>
      ))}
      <p className="soon">เป็นข้อตกลงสำหรับการเรียน ไม่ใช่คำปรึกษาทางกฎหมาย</p>
      {ok === true && <div className="win"><b>คุณยอมรับแล้ว</b> · <Link to="/labs">ไปหน้า Lab</Link></div>}
      {ok === false && <button className="btn" disabled={!checked.every(Boolean)} onClick={accept}>ยอมรับและดำเนินการต่อ</button>}
    </div>
  )
}
