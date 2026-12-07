import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { get, send } from '../api.js'

// หน้ารวมข้อที่ยังตอบผิด
export function QuizReview() {
  const [list, setList] = useState(null)
  useEffect(() => { get('/api/quiz-misses').then(setList) }, [])
  return (
    <>
      <h1>ทบทวนข้อที่ผิด</h1>
      <p className="sub">ตอบถูกเมื่อไหร่ ข้อนั้นจะหายจากรายการ เริ่มทำ Quiz ได้จากท้ายบทเรียน</p>
      {!list && <p>กำลังโหลด…</p>}
      {list?.length === 0 && <p className="soon empty">ไม่มีข้อที่ค้างทบทวน</p>}
      {list?.map((m) => (
        <div className="lesson-row" key={m.lessonId}>
          <Link to={`/quiz/${m.lessonId}?only=missed`}>{m.lessonId} · {m.title}</Link>
          <span className="m">ค้าง {m.count} ข้อ</span>
        </div>
      ))}
    </>
  )
}

export default function Quiz() {
  const { id } = useParams()
  const onlyMissed = new URLSearchParams(location.search).get('only') === 'missed'
  const [quiz, setQuiz] = useState(null)
  const [err, setErr] = useState(false)
  const [done, setDone] = useState({}) // qid -> { ok, answer, picked }
  const [shown, setShown] = useState({})
  const [round, setRound] = useState(0)

  useEffect(() => {
    setQuiz(null); setDone({}); setShown({}); setErr(false)
    get('/api/quiz/' + id).then((d) => {
      const keep = (x) => !onlyMissed || d.missed.includes(x.id)
      setQuiz({ ...d, vocab: d.vocab.filter(keep), open: d.open.filter(keep) })
    }).catch(() => setErr(true))
  }, [id, round, onlyMissed])
  if (err) return <p>ไม่พบ quiz นี้ · <Link to="/">กลับหลักสูตร</Link></p>
  if (!quiz) return <p>กำลังโหลด…</p>

  const total = quiz.vocab.length + quiz.open.length
  const answered = Object.keys(done).length, score = Object.values(done).filter((d) => d.ok).length
  const answer = async (qid, body, picked) => {
    if (done[qid]) return
    const r = await send(`/api/quiz/${id}/answer`, 'POST', { qid, ...body })
    setDone((o) => ({ ...o, [qid]: { ...r, picked } }))
  }
  return (
    <div className="cardspage">
      <p className="sub"><Link to={'/lesson/' + id}>← กลับบทเรียน</Link> · {id}{onlyMissed ? ' · เฉพาะข้อที่ผิด' : ''}</p>
      <h1>Quiz: {quiz.title}</h1>
      <p className="sub">ตอบแล้ว {answered}/{total} · ได้ {score} คะแนน</p>
      <div className="bar"><i style={{ width: (total ? answered / total * 100 : 0) + '%' }} /></div>
      {total === 0 && <p className="soon empty">ไม่มีข้อให้ทำ</p>}

      {quiz.vocab.length > 0 && <h2>ศัพท์ — เลือกความหมาย</h2>}
      {quiz.vocab.map((v) => {
        const d = done[v.id]
        return (
          <div className="goal" key={v.id}>
            <b>{v.en}</b> <span className="soon">{v.say}</span>
            <div className="choices">
              {v.choices.map((c) => (
                <button key={c} disabled={!!d} onClick={() => answer(v.id, { choice: c }, c)}
                  className={'choice' + (d && c === d.answer ? ' right' : d && c === d.picked ? ' wrong' : '')}>{c}</button>
              ))}
            </div>
            {d && <p className={d.ok ? 'good' : 'bad'}>{d.ok ? 'ถูกต้อง' : 'ยังไม่ถูก คำตอบคือข้อที่มีกรอบเข้ม'}</p>}
          </div>
        )
      })}

      {quiz.open.length > 0 && <><h2>ความเข้าใจ — ตอบในใจแล้วเทียบเฉลย</h2><p className="soon">ข้อกลุ่มนี้คุณให้คะแนนตัวเอง</p></>}
      {quiz.open.map((o, n) => (
        <div className="goal" key={o.id}>
          <b>{n + 1}.</b> {o.q}
          {!shown[o.id] ? <div><button className="link" onClick={() => setShown({ ...shown, [o.id]: true })}>ดูเฉลย</button></div> : (
            <>
              <div className="why">{o.a}</div>
              {done[o.id] ? <p className={done[o.id].ok ? 'good' : 'bad'}>{done[o.id].ok ? 'นับว่าตอบได้' : 'เก็บไว้ทบทวน'}</p> : (
                <div className="row" style={{ marginTop: 8 }}>
                  <button className="btn sm" onClick={() => answer(o.id, { known: true })}>ตอบได้</button>
                  <button className="btn ghost sm" onClick={() => answer(o.id, { known: false })}>ยังตอบไม่ได้</button>
                </div>
              )}
            </>
          )}
        </div>
      ))}
      {total > 0 && answered === total && (
        <div className="win"><b>จบแล้ว ได้ {score}/{total} คะแนน</b>
          <div className="row" style={{ marginTop: 8 }}>
            <button className="btn sm" onClick={() => setRound(round + 1)}>ทำอีกครั้ง</button>
            <Link to="/quiz">ดูข้อที่ค้างทบทวน</Link>
          </div>
        </div>
      )}
    </div>
  )
}
