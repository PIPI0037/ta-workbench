import { NavLink, Outlet } from 'react-router-dom'
import { useLiveQuery } from 'dexie-react-hooks'
import { db } from '../db'

const navigation = [
  { to: '/', label: '工作台', icon: '⌂', end: true },
  { to: '/courses', label: '课程', icon: '▦' },
  { to: '/schedule', label: '日程', icon: '◷' },
  { to: '/tasks', label: '任务', icon: '✓' },
  { to: '/resources', label: '资源', icon: '↗' },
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
        <nav aria-label="主导航">
          {navigation.map((item) => (
            <NavLink key={item.to} to={item.to} end={item.end} className={({ isActive }) => isActive ? 'nav-item nav-item--active' : 'nav-item'}>
              <span aria-hidden="true">{item.icon}</span>{item.label}
            </NavLink>
          ))}
        </nav>
        <div className="sidebar__bottom">
          <NavLink to="/settings" className={({ isActive }) => isActive ? 'nav-item nav-item--active' : 'nav-item'}><span aria-hidden="true">⚙</span>设置</NavLink>
          <p className="sidebar__hint">本地优先 · Asia/Hong_Kong</p>
        </div>
      </aside>
      <div className="app-main">
        <header className="topbar">
          <div>
            <p className="eyebrow">当前工作上下文</p>
            <strong>{currentSemester?.name ?? '还没有当前学期'}</strong>
          </div>
          <div className="topbar__actions"><NavLink className="button button--small" to="/schedule?new=1">＋ Session</NavLink><NavLink className="button button--small" to="/tasks?new=1">＋ Task</NavLink><NavLink className="button button--small" to="/resources?new=1">＋ Resource</NavLink><div className={currentSemester ? 'context-pill' : 'context-pill context-pill--empty'}><span className="status-dot" aria-hidden="true" />{currentSemester ? '数据已保存在本机' : '请先在设置中建立学期'}</div></div>
        </header>
        <main className="content"><Outlet /></main>
      </div>
    </div>
  )
}
