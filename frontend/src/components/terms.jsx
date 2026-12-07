import { useEffect, useState } from 'react'

// ชี้คำศัพท์อังกฤษแล้วขึ้นคำอ่าน + ความหมาย
const SKIP = new Set(['code', 'pre', 'a', 'h1', 'h2', 'h3', 'h4'])
const esc = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')

// rehype plugin: ครอบคำแรกที่เจอของแต่ละศัพท์ในบท
export function rehypeTerms(terms) {
  const map = new Map()
  for (const t of terms) {
    const k = String(t.en).toLowerCase()
    if (k.length >= 3 && !map.has(k)) map.set(k, t)
  }
  return () => (tree) => {
    if (!map.size) return
    const keys = [...map.keys()].sort((a, b) => b.length - a.length)
    const re = new RegExp(`(?<![A-Za-z0-9_-])(${keys.map(esc).join('|')})(?![A-Za-z0-9_-])`, 'gi')
    const used = new Set()
    const walk = (node) => {
      if (!node.children || SKIP.has(node.tagName)) return
      node.children = node.children.flatMap((child) => {
        if (child.type !== 'text') { walk(child); return [child] }
        const out = []
        let last = 0
        for (const m of child.value.matchAll(re)) {
          const k = m[0].toLowerCase()
          if (used.has(k)) continue
          used.add(k)
          const t = map.get(k)
          out.push({ type: 'text', value: child.value.slice(last, m.index) })
          out.push({ type: 'element', tagName: 'span', properties: { className: ['vocab'], tabIndex: 0, 'data-tip': `${t.say} — ${t.th}` }, children: [{ type: 'text', value: m[0] }] })
          last = m.index + m[0].length
        }
        if (!out.length) return [child]
        out.push({ type: 'text', value: child.value.slice(last) })
        return out
      })
    }
    walk(tree)
  }
}

export function TermArea({ children, innerRef, ...props }) {
  const [tip, setTip] = useState(null)
  const show = (e) => {
    const el = e.target.closest?.('.vocab')
    if (!el) return setTip(null)
    const r = el.getBoundingClientRect(), w = Math.min(300, window.innerWidth - 16)
    setTip({ text: el.dataset.tip, width: w, left: Math.max(8, Math.min(r.left, window.innerWidth - w - 8)), top: r.bottom + 6 })
  }
  useEffect(() => {
    const hide = () => setTip(null)
    window.addEventListener('scroll', hide, { passive: true })
    return () => window.removeEventListener('scroll', hide)
  }, [])
  return (
    <article {...props} ref={innerRef} onMouseOver={show} onFocus={show} onClick={show} onBlur={() => setTip(null)} onMouseLeave={() => setTip(null)}>
      {children}
      {tip && <div className="tip" role="tooltip" style={{ left: tip.left, top: tip.top, maxWidth: tip.width }}>{tip.text}</div>}
    </article>
  )
}
