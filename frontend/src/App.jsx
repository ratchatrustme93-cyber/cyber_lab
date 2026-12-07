import { NavLink, Route, Routes } from 'react-router-dom'
import Dashboard from './pages/Dashboard.jsx'
import Lesson from './pages/Lesson.jsx'
import Cards from './pages/Cards.jsx'
import LabList from './pages/LabList.jsx'
import Lab from './pages/Lab.jsx'
import Workbench from './pages/Workbench.jsx'
import Login from './pages/Login.jsx'
import Search from './pages/Search.jsx'
import Bookmarks from './pages/Bookmarks.jsx'
import Quiz, { QuizReview } from './pages/Quiz.jsx'
import Ethics from './pages/Ethics.jsx'
import Attack from './pages/Attack.jsx'
import Portfolio from './pages/Portfolio.jsx'
import { useAuth } from './auth.jsx'
import ThemeToggle from './components/ThemeToggle.jsx'

const I = {
  home: <path d="M3 11l9-8 9 8M5 10v10h14V10" />,
  lab: <path d="M4 5h16v14H4zM7 9l3 3-3 3M12 15h5" />,
  wb: <path d="M4 4h16v16H4zM8 9h8M8 13h8M8 17h5" />,
  cards: <path d="M4 6h16v12H4zM8 10h8M8 14h5" />,
  search: <path d="M11 4a7 7 0 1 1 0 14 7 7 0 0 1 0-14zM20 20l-4-4" />,
  mark: <path d="M6 3h12v18l-6-4-6 4z" />,
  quiz: <path d="M4 4h16v16H4zM8 12l3 3 5-6" />,
  map: <path d="M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h6v6h-6z" />,
  file: <path d="M6 3h8l4 4v14H6zM14 3v4h4M9 13h6M9 17h6" />,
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
          <NavLink to="/search" className={({ isActive }) => (isActive ? 'on' : '')}><Icon d={I.search} />Search</NavLink>
          <NavLink to="/" end className={({ isActive }) => (isActive ? 'on' : '')}><Icon d={I.home} />Courses</NavLink>
          <NavLink to="/labs" className={({ isActive }) => (isActive ? 'on' : '')}><Icon d={I.lab} />Labs</NavLink>
          <NavLink to="/workbench" className={({ isActive }) => (isActive ? 'on' : '')}><Icon d={I.wb} />Log Workbench</NavLink>
          <NavLink to="/cards" className={({ isActive }) => (isActive ? 'on' : '')}><Icon d={I.cards} />Flashcard</NavLink>
          <NavLink to="/quiz" className={({ isActive }) => (isActive ? 'on' : '')}><Icon d={I.quiz} />Quiz Review</NavLink>
          <NavLink to="/bookmarks" className={({ isActive }) => (isActive ? 'on' : '')}><Icon d={I.mark} />Bookmarks</NavLink>
          <NavLink to="/attack" className={({ isActive }) => (isActive ? 'on' : '')}><Icon d={I.map} />Attack Map</NavLink>
          <NavLink to="/portfolio" className={({ isActive }) => (isActive ? 'on' : '')}><Icon d={I.file} />Portfolio</NavLink>
        </nav>
        <div className="who">
          <ThemeToggle />
          <span>Account: <b>{user.username}</b></span>
          <button className="link" onClick={logout}>Log out</button>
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
          <Route path="/search" element={<Search />} />
          <Route path="/bookmarks" element={<Bookmarks />} />
          <Route path="/quiz" element={<QuizReview />} />
          <Route path="/quiz/:id" element={<Quiz />} />
          <Route path="/ethics" element={<Ethics />} />
          <Route path="/attack" element={<Attack />} />
          <Route path="/portfolio" element={<Portfolio />} />
        </Routes>
      </main>
    </div>
  )
}
