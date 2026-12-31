import { NavLink, Outlet } from 'react-router-dom'
import { useLiveQuery } from 'dexie-react-hooks'
import { db } from '../db'

const navigation = [
  { to: '/', label: 'Dashboard', icon: '⌂', end: true },
  { to: '/courses', label: 'Courses', icon: '▦' },
  { to: '/schedule', label: 'Schedule', icon: '◷' },
  { to: '/tasks', label: 'Tasks', icon: '✓' },
  { to: '/resources', label: 'Resources', icon: '↗' },
]

export function AppShell() {
  const currentSemester = useLiveQuery(() => db.semesters.toCollection().filter((semester) => semester.is_current).first())

  return (
    <div className="app-shell">
      <aside className="sidebar">
        <div className="brand">
          <div className="brand__mark">TA</div>
          <div><strong>TA Workbench</strong><span>Teaching Assistant OS</span></div>
        </div>
        <nav aria-label="Main navigation">
          {navigation.map((item) => (
            <NavLink key={item.to} to={item.to} end={item.end} className={({ isActive }) => isActive ? 'nav-item nav-item--active' : 'nav-item'}>
              <span aria-hidden="true">{item.icon}</span>{item.label}
            </NavLink>
          ))}
        </nav>
        <div className="sidebar__bottom">
          <NavLink to="/settings" className={({ isActive }) => isActive ? 'nav-item nav-item--active' : 'nav-item'}><span aria-hidden="true">⚙</span>Settings</NavLink>
          <p className="sidebar__hint">Local storage · Hong Kong time</p>
        </div>
      </aside>
      <div className="app-main">
        <header className="topbar">
          <div>
            <p className="eyebrow">Current semester</p>
            <strong>{currentSemester?.name ?? 'No current semester'}</strong>
          </div>
          <div className="topbar__actions"><NavLink className="button button--small" to="/schedule?new=1">+ Session</NavLink><NavLink className="button button--small" to="/tasks?new=1">+ Task</NavLink><NavLink className="button button--small" to="/resources?new=1">+ Resource</NavLink><div className={currentSemester ? 'context-pill' : 'context-pill context-pill--empty'}><span className="status-dot" aria-hidden="true" />{currentSemester ? 'Saved locally' : 'Create a semester in Settings first'}</div></div>
        </header>
        <main className="content"><Outlet /></main>
      </div>
    </div>
  )
}
