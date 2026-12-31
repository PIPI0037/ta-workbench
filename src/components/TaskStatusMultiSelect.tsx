import { useEffect, useRef, useState } from 'react'
import type { TaskStatus } from '../types'

export function TaskStatusMultiSelect({
  statuses,
  value,
  onChange,
}: {
  statuses: TaskStatus[]
  value: TaskStatus[]
  onChange: (nextValue: TaskStatus[]) => void
}) {
  const [open, setOpen] = useState(false)
  const containerRef = useRef<HTMLDivElement>(null)
  const summary = value.length === 0 ? '全部状态' : value.length === 1 ? value[0] : `已选 ${value.length} 项`

  useEffect(() => {
    function closeOnOutsideClick(event: PointerEvent) {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) setOpen(false)
    }

    document.addEventListener('pointerdown', closeOnOutsideClick)
    return () => document.removeEventListener('pointerdown', closeOnOutsideClick)
  }, [])

  function toggleStatus(status: TaskStatus) {
    onChange(value.includes(status) ? value.filter((item) => item !== status) : [...value, status])
  }

  function clearStatuses() {
    onChange([])
  }

  return (
    <div className="toolbar-field multi-select" ref={containerRef}>
      <span className="multi-select__label">状态</span>
      <button className="multi-select__trigger" type="button" aria-haspopup="true" aria-expanded={open} aria-label={`状态：${summary}`} onClick={() => setOpen((current) => !current)}>
        <span>{summary}</span><span className="multi-select__chevron" aria-hidden="true" />
      </button>
      {open && <div className="multi-select__menu" role="group" aria-label="状态筛选">
        <label className="multi-select__option multi-select__option--all"><input type="checkbox" checked={value.length === 0} onChange={clearStatuses} />全部状态</label>
        {statuses.map((status) => <label className="multi-select__option" key={status}><input type="checkbox" checked={value.includes(status)} onChange={() => toggleStatus(status)} />{status}</label>)}
      </div>}
    </div>
  )
}
