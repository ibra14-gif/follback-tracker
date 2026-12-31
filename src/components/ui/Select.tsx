import { ChevronDown } from 'lucide-react'
import { useId } from 'react'
import { cn } from '@/utils/cn'

export interface SelectOption<T extends string> {
  value: T
  label: string
  disabled?: boolean
}

interface SelectProps<T extends string> {
  label: string
  value: T
  options: readonly SelectOption<T>[]
  onChange: (value: T) => void
  /** Hide the label visually (still read by screen readers). */
  hideLabel?: boolean
  className?: string
}

export function Select<T extends string>({
  label,
  value,
  options,
  onChange,
  hideLabel = false,
  className,
}: SelectProps<T>) {
  const id = useId()

  return (
    <div className={cn('flex flex-col gap-1.5', className)}>
      <label htmlFor={id} className={cn('text-xs font-medium text-fg-muted', hideLabel && 'sr-only')}>
        {label}
      </label>
      <div className="relative">
        <select
          id={id}
          value={value}
          onChange={(event) => {
            const selected = options.find((option) => option.value === event.target.value)
            if (selected) onChange(selected.value)
          }}
          className={cn(
            'h-9 w-full cursor-pointer appearance-none rounded-lg border border-line bg-canvas/60 pr-9 pl-3 text-sm text-fg',
            'transition-colors hover:border-line-strong focus:border-accent/60 focus:ring-2 focus:ring-accent/20 focus:outline-none',
          )}
        >
          {options.map((option) => (
            <option key={option.value} value={option.value} disabled={option.disabled} className="bg-card">
              {option.label}
            </option>
          ))}
        </select>
        <ChevronDown
          className="pointer-events-none absolute top-1/2 right-3 size-4 -translate-y-1/2 text-fg-muted"
          aria-hidden="true"
        />
      </div>
    </div>
  )
}
