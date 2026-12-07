import { createContext, useContext, useEffect, useState } from 'react'
import { get, send, setUnauthHandler } from './api.js'

const Ctx = createContext(null)
export const useAuth = () => useContext(Ctx)

export function AuthProvider({ children }) {
  const [user, setUser] = useState(undefined) // undefined = กำลังเช็ค, null = ยังไม่ login
  useEffect(() => {
    setUnauthHandler(() => setUser(null))
    get('/api/auth/me').then(setUser).catch(() => setUser(null))
  }, [])
  const login = async (username, password) => setUser(await send('/api/auth/login', 'POST', { username, password }))
  const register = async (username, password) => setUser(await send('/api/auth/register', 'POST', { username, password }))
  const logout = async () => { await send('/api/auth/logout', 'POST').catch(() => {}); setUser(null) }
  return <Ctx.Provider value={{ user, login, register, logout }}>{children}</Ctx.Provider>
}
