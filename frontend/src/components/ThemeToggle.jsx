import { useState } from 'react'

// ปุ่มสลับธีมสว่าง/มืด — ค่าที่เลือกเก็บใน localStorage (index.html อ่านก่อนวาดหน้า กันจอกะพริบ)
export default function ThemeToggle({ className = '' }) {
  const [dark, setDark] = useState(() => document.documentElement.dataset.theme === 'dark')
  const flip = () => {
    const next = dark ? 'light' : 'dark'
    document.documentElement.dataset.theme = next
    try { localStorage.setItem('cla-theme', next) } catch { /* เก็บค่าไม่ได้ก็ยังสลับได้ */ }
    setDark(!dark)
  }
  const label = dark ? 'เปลี่ยนเป็นธีมสว่าง' : 'เปลี่ยนเป็นธีมมืด'
  return (
    <button type="button" className={'themebtn ' + className} onClick={flip} aria-label={label} title={label}>
      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        {dark
          ? <><circle cx="12" cy="12" r="4" /><path d="M12 2v2M12 20v2M2 12h2M20 12h2M5 5l1.4 1.4M17.6 17.6L19 19M19 5l-1.4 1.4M6.4 17.6L5 19" /></>
          : <path d="M21 13A9 9 0 1 1 11 3a7 7 0 0 0 10 10z" />}
      </svg>
      <span>{dark ? 'Light' : 'Dark'}</span>
    </button>
  )
}
