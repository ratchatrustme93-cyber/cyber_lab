import { NavLink, Route, Routes } from 'react-router-dom'
import Dashboard from './pages/Dashboard.jsx'
import Lesson from './pages/Lesson.jsx'
import Cards from './pages/Cards.jsx'
import LabList from './pages/LabList.jsx'
import Lab from './pages/Lab.jsx'
import Workbench from './pages/Workbench.jsx'
import Login from './pages/Login.jsx'
import { useAuth } from './auth.jsx'
import ThemeToggle from './components/ThemeToggle.jsx'

const I = {
  home: <path d="M3 11l9-8 9 8M5 10v10h14V10" />,
  lab: <path d="M4 5h16v14H4zM7 9l3 3-3 3M12 15h5" />,
  wb: <path d="M4 4h16v16H4zM8 9h8M8 13h8M8 17h5" />,
  cards: <path d="M4 6h16v12H4zM8 10h8M8 14h5" />,
}
const Icon = ({ d }) => (
  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">{d}</svg>
)

export default function App() {
  const { user, logout } = useAuth()
  if (user === undefined) return <p style={{ padding: 40 }}>กำลังโหลด…</p>
  if (!user) return <Login />
  return (
    <div className="shell">
      <aside className="side">
        <div className="brand">
          <Icon d={<path d="M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6z" />} /> Cyber Lab Academy
        </div>
        <nav className="nav">
          <NavLink to="/" end className={({ isActive }) => (isActive ? 'on' : '')}><Icon d={I.home} />หลักสูตร</NavLink>
          <NavLink to="/labs" className={({ isActive }) => (isActive ? 'on' : '')}><Icon d={I.lab} />Lab ปฏิบัติ</NavLink>
          <NavLink to="/workbench" className={({ isActive }) => (isActive ? 'on' : '')}><Icon d={I.wb} />Log Workbench</NavLink>
          <NavLink to="/cards" className={({ isActive }) => (isActive ? 'on' : '')}><Icon d={I.cards} />Flashcard</NavLink>
        </nav>
        <div className="who">
          <ThemeToggle />
          <span>บัญชี: <b>{user.username}</b></span>
          <button className="link" onClick={logout}>ออกจากระบบ</button>
        </div>
      </aside>
      <main className="main">
        <Routes>
          <Route path="/" element={<Dashboard />} />
          <Route path="/lesson/:id" element={<Lesson />} />
          <Route path="/labs" element={<LabList />} />
          <Route path="/lab/:id" element={<Lab />} />
          <Route path="/workbench" element={<Workbench />} />
          <Route path="/cards" element={<Cards />} />
        </Routes>
      </main>
    </div>
  )
}
