import React, {useState} from 'react'
import {createRoot} from 'react-dom/client'
import {groupWeek, sectionFor, type Task} from './weekly'
import './style.css'

const today = '2026-08-19'
const dates = [
  ['2026-08-18','Yesterday'], ['2026-08-21','This Friday'],
  ['2026-08-24','Next Monday'], ['', 'No deadline']
]
const sample: Task[] = [
  {id:'maps',title:'Print field maps',status:'In Progress',due:'2026-08-18'},
  {id:'kit',title:'Prepare workshop kits',status:'Not Started',due:'2026-08-20'},
  {id:'bus',title:'Confirm coach booking',status:'Waiting',due:'2026-08-25'}
]
const shortDate = (value?: string) => value ? new Date(value+'T00:00:00Z')
  .toLocaleDateString('en-GB',{weekday:'short',day:'numeric',month:'short',timeZone:'UTC'}) : 'No due date'
function App(){
  const [choice,setChoice] = useState(1)
  const [done,setDone] = useState(false)
  const task: Task = {id:'brief',title:'Confirm field trip brief',
    status:done?'Completed':'Waiting',due:dates[choice][0] || undefined}
  const placement = sectionFor(task,today)
  const board = groupWeek([task,...sample],today)
  return <>
    <header><b>TA Workbench</b><span>Interactive example · Fictional records</span></header>
    <main>
      <div className="intro"><div><small>WEEK OF 17–23 AUG 2026</small>
        <h1>Weekly view</h1></div><p>Today is Wed 19 Aug · Hong Kong</p></div>
      <section className="control">
        <h2>Confirm field trip brief</h2>
        <p>A lecturer has yet to reply. Change the deadline to see where this task appears.</p>
        <div className="choices" role="group" aria-label="Deadline">
          {dates.map(([value,label],i)=><button key={value} disabled={done}
            aria-pressed={choice===i} onClick={()=>setChoice(i)}>{label}</button>)}
          <button className="finish" onClick={()=>setDone(!done)}>{done?'Reopen task':'Mark complete'}</button>
        </div>
        <div className="result" aria-live="polite">Saved status <b>{task.status}</b>
           <span>Weekly group <b>{placement??'Hidden from active tasks'}</b></span></div>
      </section>
      <div className="board">
        {[...board].slice(0,3).map(([name,tasks])=><section key={name}>
          <h3>{name} <span>{tasks.length}</span></h3>
          {tasks.map(t=><article key={t.id} className={t.id==='brief'?'focus':''}>
            <strong>{t.title}</strong><p>{shortDate(t.due)} · {t.status}</p>
          </article>)}
        </section>)}
      </div>
      <footer><b>Why it moves</b><p>Overdue tasks come first, then tasks due before next Monday. Other open tasks are grouped by status. Completing a task hides it from this view.</p>
      <button className="reset" onClick={()=>{setDone(false);setChoice(1)}}>Reset example</button></footer>
    </main></>
}
createRoot(document.getElementById('root')!).render(<App/>)
