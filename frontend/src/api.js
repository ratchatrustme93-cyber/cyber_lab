// คำขอทั้งหมดส่ง cookie (same-origin ผ่าน Vite proxy) + header กัน CSRF
let onUnauth = () => {}
export const setUnauthHandler = (f) => { onUnauth = f }
async function call(u, method, body) {
  const r = await fetch(u, {
    method, credentials: 'same-origin',
    headers: { 'Content-Type': 'application/json', 'X-Requested-With': 'cla' },
    body: body ? JSON.stringify(body) : undefined,
  })
  const data = await r.json().catch(() => ({}))
  if (r.status === 401 && !u.startsWith('/api/auth/')) onUnauth()
  if (!r.ok) throw Object.assign(new Error(data.error || r.statusText), { status: r.status })
  return data
}
export const get = (u) => call(u, 'GET')
export const send = (u, method, body) => call(u, method, body)
