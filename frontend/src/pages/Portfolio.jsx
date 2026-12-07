import { useEffect, useState } from 'react'
import ReactMarkdown from 'react-markdown'
import remarkGfm from 'remark-gfm'
import { get } from '../api.js'

export default function Portfolio() {
  const [debrief, setDebrief] = useState(false)
  const [md, setMd] = useState(null)
  useEffect(() => { get('/api/portfolio' + (debrief ? '?debrief=1' : '')).then((d) => setMd(d.markdown)) }, [debrief])
  const download = () => {
    const url = URL.createObjectURL(new Blob([md], { type: 'text/markdown;charset=utf-8' }))
    const a = Object.assign(document.createElement('a'), { href: url, download: 'portfolio-cybersecurity.md' })
    a.click()
    setTimeout(() => URL.revokeObjectURL(url), 1000)
  }
  return (
    <>
      <div className="noprint">
        <h1>Export portfolio</h1>
        <p className="sub">สรุปผลจาก Lab ที่ผ่าน อ่านทวนก่อนส่งให้ใคร (โน้ตส่วนตัวไม่ถูกรวม)</p>
        <div className="row" style={{ marginBottom: 14 }}>
          <button className="btn" disabled={!md} onClick={download}>ดาวน์โหลด Markdown</button>
          <button className="btn ghost" disabled={!md} onClick={() => window.print()}>พิมพ์ / บันทึกเป็น PDF</button>
          <label className="chk2"><input type="checkbox" checked={debrief} onChange={(e) => setDebrief(e.target.checked)} /> รวมสรุปเฉลยของ Lab</label>
        </div>
      </div>
      {md == null ? <p>กำลังโหลด…</p> : <article className="prose"><ReactMarkdown remarkPlugins={[remarkGfm]}>{md}</ReactMarkdown></article>}
    </>
  )
}
