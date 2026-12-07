import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { get } from '../api.js'

const LABEL = { practiced: 'ฝึกผ่าน Lab แล้ว', studied: 'อ่านบทแล้ว', none: 'ยังไม่ได้ฝึก' }

export default function Attack() {
  const [d, setD] = useState(null)
  const [sel, setSel] = useState(null)
  useEffect(() => { get('/api/attack').then(setD) }, [])
  if (!d) return <p>กำลังโหลด…</p>
  const count = (s) => d.techniques.filter((t) => t.status === s).length
  const t = d.techniques.find((x) => x.id === sel)
  return (
    <div className="attackpage">
      <h1>แผนที่เทคนิคโจมตี (MITRE ATT&amp;CK)</h1>
      <div className="brief">
        <b>ATT&amp;CK คืออะไร</b>
        อ่านว่า "แอทแทค" ย่อจาก Adversarial Tactics, Techniques &amp; Common Knowledge คือคลังความรู้เรื่องวิธีที่ผู้โจมตีใช้ จัดทำโดยองค์กร MITRE
        แต่ละคอลัมน์คือเป้าหมายของผู้โจมตี (Tactic) แต่ละกล่องคือวิธีที่ใช้ (Technique) พร้อมรหัสขึ้นต้นด้วย T
      </div>
      <p className="sub">เฉพาะเทคนิคที่หลักสูตรนี้พูดถึง ({d.techniques.length} เทคนิค) คลิกเพื่อดูบทและ Lab</p>
      <div className="stats">
        {['practiced', 'studied', 'none'].map((s) => <div className="stat" key={s}><b>{count(s)}</b><span><i className={'dot ' + s} />{LABEL[s]}</span></div>)}
      </div>
      {t && (
        <div className="win detail">
          <div className="row" style={{ justifyContent: 'space-between' }}><b>{t.id} · {t.name}</b><button className="link" onClick={() => setSel(null)}>ปิด</button></div>
          <p className="soon">{t.tactic} · {LABEL[t.status]} · <a href={`https://attack.mitre.org/techniques/${t.id.replace('.', '/')}/`} target="_blank" rel="noreferrer noopener">เปิดใน attack.mitre.org</a></p>
          {t.labs.map((l) => <div key={l.id}><Link to={'/lab/' + l.id}>Lab {l.id}</Link>{l.done && <span className="tag ok" style={{ marginLeft: 8 }}>ผ่านแล้ว</span>}</div>)}
          {t.lessons.map((l) => <div key={l.id}><Link to={'/lesson/' + l.id}>{l.id} · {l.title}</Link>{l.done && <span className="tag ok" style={{ marginLeft: 8 }}>เรียนแล้ว</span>}</div>)}
          {!t.labs.length && !t.lessons.length && <p className="soon">มีการอ้างถึงในโจทย์ Lab เท่านั้น</p>}
        </div>
      )}
      <div className="matrix">
        {d.tactics.map((name) => {
          const list = d.techniques.filter((x) => x.tactic === name)
          return list.length > 0 && (
            <section key={name}>
              <h3>{name}</h3>
              {list.map((x) => (
                <button key={x.id} className={`tech ${x.status}${sel === x.id ? ' sel' : ''}`} onClick={() => { setSel(x.id); window.scrollTo({ top: 0, behavior: 'smooth' }) }} title={LABEL[x.status]}>
                  <small>{x.id}</small>{x.name}
                </button>
              ))}
            </section>
          )
        })}
      </div>
      <p className="soon">{d.note}</p>
    </div>
  )
}
