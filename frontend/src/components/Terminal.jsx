import { useEffect, useRef, useState } from 'react'

// เทอร์มินัลจำลอง: ส่งคำสั่งไป API (engine ฝั่ง server ไม่รันคำสั่งจริง)
const INTRO = { k: 'sys', s: 'เทอร์มินัลจำลอง — พิมพ์ help เพื่อดูคำสั่งที่ใช้ได้ (Up/Down = ประวัติ, Ctrl+L = ล้างจอ)' }
const withBanner = (b) => (b ? [INTRO, { k: 'out', s: b }] : [INTRO])

export default function Terminal({ prompt, hidden, banner, onRun, resetKey }) {
  const [lines, setLines] = useState(() => withBanner(banner))
  const [val, setVal] = useState('')
  const [hist, setHist] = useState([])
  const [hi, setHi] = useState(-1)
  const [busy, setBusy] = useState(false)
  const box = useRef(null)
  const inp = useRef(null)
  const first = useRef(true)

  useEffect(() => {
    if (first.current) { first.current = false; return }
    setLines([{ k: 'sys', s: 'รีเซ็ตแล้ว — เริ่มใหม่' }, ...(banner ? [{ k: 'out', s: banner }] : [])]); setHist([]); setHi(-1)
  }, [resetKey])
  useEffect(() => { box.current?.scrollTo(0, box.current.scrollHeight) }, [lines])
  useEffect(() => { if (!busy) inp.current?.focus() }, [busy])

  const submit = async () => {
    const cmd = val
    setVal(''); setHi(-1)
    if (cmd.trim() && !hidden && !/login:$/.test(prompt)) setHist((h) => [...h, cmd])
    setBusy(true)
    try {
      const r = await onRun(cmd)
      setLines((L) => {
        const next = r.clear ? [] : [...L, { k: 'cmd', s: r.echo }]
        return r.out ? [...next, { k: 'out', s: r.out }] : next
      })
    } catch {
      setLines((L) => [...L, { k: 'err', s: 'เชื่อมต่อ server ไม่ได้ หรือ session หมดอายุ — กดรีเซ็ต lab' }])
    }
    setBusy(false)
  }
  const key = (e) => {
    if (e.key === 'Enter' && !busy) submit()
    else if (e.key === 'ArrowUp') {
      e.preventDefault()
      const i = hi < 0 ? hist.length - 1 : Math.max(0, hi - 1)
      if (hist[i] != null) { setHi(i); setVal(hist[i]) }
    } else if (e.key === 'ArrowDown') {
      e.preventDefault()
      const i = hi + 1
      if (hi >= 0 && i < hist.length) { setHi(i); setVal(hist[i]) } else { setHi(-1); setVal('') }
    } else if (e.key === 'l' && e.ctrlKey) { e.preventDefault(); setLines([]) }
  }
  return (
    <div className="term" onClick={() => inp.current?.focus()} ref={box} role="log" aria-label="เทอร์มินัลจำลอง">
      {lines.map((l, i) => <pre key={i} className={'t-' + l.k}>{l.s}</pre>)}
      <div className="t-line">
        <span className="t-prompt">{prompt}</span>
        <input ref={inp} type={hidden ? 'password' : 'text'} value={val} onChange={(e) => setVal(e.target.value)} onKeyDown={key} autoFocus spellCheck="false"
          autoComplete="off" autoCapitalize="off" maxLength={500} aria-label="คำสั่ง" readOnly={busy} />
      </div>
    </div>
  )
}
