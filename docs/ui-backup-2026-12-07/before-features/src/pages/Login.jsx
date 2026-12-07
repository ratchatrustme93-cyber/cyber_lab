import { useState } from 'react'
import { useAuth } from '../auth.jsx'
import ThemeToggle from '../components/ThemeToggle.jsx'

export default function Login() {
  const { login, register } = useAuth()
  const [mode, setMode] = useState('login')
  const [u, setU] = useState(''); const [p, setP] = useState('')
  const [err, setErr] = useState(''); const [busy, setBusy] = useState(false)

  const submit = async (e) => {
    e.preventDefault(); setErr(''); setBusy(true)
    try { await (mode === 'login' ? login(u, p) : register(u, p)) } catch (x) { setErr(x.message) }
    setBusy(false)
  }
  return (
    <div className="loginwrap">
      <ThemeToggle className="floating" />
      <form className="loginbox" onSubmit={submit}>
        <span className="logo" aria-hidden="true">
          <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d="M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6z" /><path d="M8.5 12l2.5 2.5 4.5-5" /></svg>
        </span>
        <h1>Cyber Lab Academy</h1>
        <p className="sub">{mode === 'login' ? 'เข้าสู่ระบบเพื่อเรียนต่อ' : 'สร้างบัญชีผู้เรียน'}</p>
        <label>ชื่อผู้ใช้
          <input value={u} onChange={(e) => setU(e.target.value.toLowerCase())} autoFocus autoComplete="username" maxLength={20} />
        </label>
        {mode === 'register' && (
          <p className="soon">ชื่อนี้จะเป็นชื่อบัญชีของคุณในเซิร์ฟเวอร์จำลองของทุก Lab (a-z ตัวเลข _ ยาว 3–20 ตัว)</p>
        )}
        <label>รหัสผ่าน
          <input type="password" value={p} onChange={(e) => setP(e.target.value)} autoComplete={mode === 'login' ? 'current-password' : 'new-password'} maxLength={128} />
        </label>
        {mode === 'register' && <p className="soon">อย่างน้อย 8 ตัวอักษร</p>}
        {err && <p className="bad" role="alert">{err}</p>}
        <button className="btn" disabled={busy || !u || !p}>{mode === 'login' ? 'เข้าสู่ระบบ' : 'สมัครและเข้าใช้งาน'}</button>
        <button type="button" className="link" onClick={() => { setMode(mode === 'login' ? 'register' : 'login'); setErr('') }}>
          {mode === 'login' ? 'ยังไม่มีบัญชี? สมัครใหม่' : 'มีบัญชีแล้ว? เข้าสู่ระบบ'}
        </button>
      </form>
    </div>
  )
}
