import { Children, isValidElement, useEffect, useId, useRef, useState, type ButtonHTMLAttributes, type KeyboardEvent, type ReactNode } from 'react'

type OptionProps = { value?: string; children?: ReactNode; disabled?: boolean }
export type DropdownSelectChangeEvent = { target: { value: string } }

type DropdownSelectProps = Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'children' | 'value' | 'onChange'> & {
  value: string
  onChange?: (event: DropdownSelectChangeEvent) => void
  children: ReactNode
}

function getOptions(children: ReactNode) {
  return Children.toArray(children).flatMap((child) => {
    if (!isValidElement<OptionProps>(child) || child.type !== 'option') return []
    return [{ value: String(child.props.value ?? ''), label: child.props.children, disabled: child.props.disabled }]
  })
}

export function DropdownSelect({ value, onChange, children, className, disabled = false, ...buttonProps }: DropdownSelectProps) {
  const options = getOptions(children)
  const selectedIndex = Math.max(0, options.findIndex((option) => option.value === value))
  const selectedOption = options.find((option) => option.value === value)
  const [open, setOpen] = useState(false)
  const [activeIndex, setActiveIndex] = useState(selectedIndex)
  const containerRef = useRef<HTMLDivElement>(null)
  const triggerRef = useRef<HTMLButtonElement>(null)
  const optionRefs = useRef<Array<HTMLButtonElement | null>>([])
  const menuId = useId()

  useEffect(() => {
    function closeOnOutsideClick(event: PointerEvent) {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) setOpen(false)
    }

    document.addEventListener('pointerdown', closeOnOutsideClick)
    return () => document.removeEventListener('pointerdown', closeOnOutsideClick)
  }, [])

  useEffect(() => {
    if (open) optionRefs.current[activeIndex]?.focus()
  }, [activeIndex, open])

  function selectOption(nextValue: string) {
    onChange?.({ target: { value: nextValue } })
    setOpen(false)
    triggerRef.current?.focus()
  }

  function moveActive(direction: 1 | -1) {
    if (options.length === 0) return
    let nextIndex = activeIndex
    for (let step = 0; step < options.length; step += 1) {
      nextIndex = (nextIndex + direction + options.length) % options.length
      if (!options[nextIndex]?.disabled) break
    }
    setActiveIndex(nextIndex)
  }

  function openMenu() {
    if (disabled) return
    setActiveIndex(selectedIndex)
    setOpen(true)
  }

  function handleTriggerKeyDown(event: KeyboardEvent<HTMLButtonElement>) {
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp' || event.key === 'Enter' || event.key === ' ') {
      event.preventDefault()
      if (!open) openMenu()
      else if (event.key === 'ArrowDown') moveActive(1)
      else if (event.key === 'ArrowUp') moveActive(-1)
    } else if (event.key === 'Escape' && open) {
      event.preventDefault()
      setOpen(false)
    }
  }

  function handleMenuKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    if (event.key === 'ArrowDown') {
      event.preventDefault()
      moveActive(1)
    } else if (event.key === 'ArrowUp') {
      event.preventDefault()
      moveActive(-1)
    } else if (event.key === 'Home') {
      event.preventDefault()
      setActiveIndex(0)
    } else if (event.key === 'End') {
      event.preventDefault()
      setActiveIndex(Math.max(0, options.length - 1))
    } else if (event.key === 'Escape') {
      event.preventDefault()
      setOpen(false)
      triggerRef.current?.focus()
    }
  }

  return (
    <div className={`dropdown-select${className ? ` ${className}` : ''}`} ref={containerRef}>
      <button
        {...buttonProps}
        ref={triggerRef}
        className="dropdown-select__trigger"
        type="button"
        disabled={disabled}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={menuId}
        onClick={() => (open ? setOpen(false) : openMenu())}
        onKeyDown={handleTriggerKeyDown}
      >
        <span className="dropdown-select__value">{selectedOption?.label ?? value}</span>
        <span className="dropdown-select__chevron" aria-hidden="true" />
      </button>
      {open && <div className="dropdown-select__menu" id={menuId} role="listbox" aria-label={buttonProps['aria-label']} onKeyDown={handleMenuKeyDown}>
        {options.map((option, index) => <button
          className={`dropdown-select__option${option.value === value ? ' dropdown-select__option--selected' : ''}`}
          key={`${option.value}-${index}`}
          type="button"
          role="option"
          aria-selected={option.value === value}
          disabled={option.disabled}
          ref={(element) => { optionRefs.current[index] = element }}
          onClick={() => selectOption(option.value)}
        >
          <span className="dropdown-select__option-check" aria-hidden="true">✓</span>
          <span>{option.label}</span>
        </button>)}
      </div>}
    </div>
  )
}
