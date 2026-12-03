import { DownChevronIcon } from './icons'
import './pillSelect.css'

export type PillOption = { value: string; text: string }

type PillSelectProps = {
  label: string
  options: PillOption[]
  value: string
  onChange: (value: string) => void
  isChosen?: boolean
}

export function PillSelect({ label, options, value, onChange, isChosen = false }: PillSelectProps) {
  return (
    <div className={isChosen ? 'pill pill-chosen menu-pill' : 'pill menu-pill'}>
      <span aria-hidden="true">{options.find((option) => option.value === value)?.text}</span>
      <DownChevronIcon className="menu-pill-chevron" />
      <select className="menu-pill-select" aria-label={label} value={value} onChange={(event) => onChange(event.target.value)}>
        {options.map((option) => (
          <option key={option.value} value={option.value}>
            {option.text}
          </option>
        ))}
      </select>
    </div>
  )
}
