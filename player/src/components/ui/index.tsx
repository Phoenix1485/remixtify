import { clsx } from 'clsx'
import { Check, ChevronDown } from 'lucide-react'
import { motion } from 'motion/react'
import { Dialog as D, DropdownMenu as M, Select as Sel, Slider as Sl, Switch as Sw, Tooltip as Tip } from 'radix-ui'
import { forwardRef, Fragment, useId, useState, type ButtonHTMLAttributes, type ReactNode } from 'react'
import { t } from '@/lib/i18n'
import { spring } from '@/lib/motion'

export function Hint({ label, keys, side = 'top', children }: { label: string; keys?: string; side?: 'top' | 'bottom' | 'left' | 'right'; children: ReactNode }) {
  return (
    <Tip.Root>
      <Tip.Trigger asChild>{children}</Tip.Trigger>
      <Tip.Portal>
        <Tip.Content className="tooltip" side={side} sideOffset={8} collisionPadding={10}>
          {label}
          {keys && <span className="kbd">{keys}</span>}
        </Tip.Content>
      </Tip.Portal>
    </Tip.Root>
  )
}

interface IconProps extends ButtonHTMLAttributes<HTMLButtonElement> { label: string; keys?: string; side?: 'top' | 'bottom' | 'left' | 'right' }

export const IconButton = forwardRef<HTMLButtonElement, IconProps>(function IconButton({ label, keys, side, className, children, ...rest }, ref) {
  return (
    <Hint label={label} keys={keys} side={side}>
      <button ref={ref} type="button" aria-label={label} className={clsx('icon-btn press', className)} {...rest}>
        {children}
      </button>
    </Hint>
  )
})

export function Switch({ checked, onChange, label, disabled }: { checked: boolean; onChange: (v: boolean) => void; label: string; disabled?: boolean }) {
  return (
    <Sw.Root className="switch" checked={checked} onCheckedChange={onChange} aria-label={label} disabled={disabled}>
      <Sw.Thumb />
    </Sw.Root>
  )
}

interface SliderProps { value: number; min: number; max: number; step?: number; onChange: (v: number) => void; onCommit?: (v: number) => void; label: string; text?: string; className?: string; disabled?: boolean }

export function Slider({ value, min, max, step = 1, onChange, onCommit, label, text, className, disabled }: SliderProps) {
  return (
    <Sl.Root className={clsx('slider', className)} value={[value]} min={min} max={max} step={step} disabled={disabled} onValueChange={([v]) => onChange(v!)} onValueCommit={([v]) => onCommit?.(v!)}>
      <Sl.Track className="slider-track">
        <Sl.Range className="slider-range" />
      </Sl.Track>
      <Sl.Thumb className="slider-thumb" aria-label={label} aria-valuetext={text} />
    </Sl.Root>
  )
}

export interface Option<T extends string> { value: T; label: string }

export function Segment<T extends string>({ value, options, onChange, label }: { value: T; options: readonly Option<T>[]; onChange: (v: T) => void; label: string }) {
  const id = useId()
  return (
    <div className="segment" role="radiogroup" aria-label={label}>
      {options.map((o) => (
        <button key={o.value} type="button" role="radio" aria-checked={o.value === value} onClick={() => onChange(o.value)}>
          {o.value === value && <motion.span layoutId={id} className="chip-mark" transition={spring.marker} />}
          {o.label}
        </button>
      ))}
    </div>
  )
}

/** Tauscht Inhalte beim Wechsel einer Auswahl. Sie kommen aus der Richtung, in der die neue Auswahl liegt. */
export function Swap({ id, order, className, children }: { id: string; order: number; className?: string; children: ReactNode }) {
  const [last, setLast] = useState({ id, order, dir: 0 })
  if (last.id !== id) setLast({ id, order, dir: order === last.order ? 0.001 : order > last.order ? 1 : -1 })
  return <div key={id} className={clsx(last.dir !== 0 && 'swap', className)} style={{ ['--dir' as string]: last.dir }}>{children}</div>
}

/** Markierung, die in Listen von Eintrag zu Eintrag gleitet. */
export const Marker = ({ group }: { group: string }) => <motion.span layoutId={group} className="marker" transition={spring.marker} aria-hidden />

/** Filterreihe mit wandernder Auswahlfläche. */
export function Chips<T extends string>({ value, options, onChange, label, clearable }: { value: T | null; options: readonly Option<T>[]; onChange: (v: T | null) => void; label: string; clearable?: boolean }) {
  const id = useId()
  return (
    <div role="group" aria-label={label} className="flex gap-2 overflow-x-auto [scrollbar-width:none]">
      {options.map((o) => {
        const on = o.value === value
        return (
          <button key={o.value} type="button" className="chip press" aria-pressed={on} onClick={() => onChange(on && clearable ? null : o.value)}>
            {on && <motion.span layoutId={id} className="chip-mark" transition={{ duration: 0.19, ease: [0.2, 0.8, 0.2, 1] }} />}
            {o.label}
          </button>
        )
      })}
    </div>
  )
}

/** Aufeinanderfolgende Optionen mit gleicher `group` stehen unter einer gemeinsamen Überschrift. */
export function Select<T extends string>({ value, options, onChange, label, className }: { value: T; options: readonly (Option<T> & { group?: string })[]; onChange: (v: T) => void; label: string; className?: string }) {
  return (
    <Sel.Root value={value} onValueChange={(v) => onChange(v as T)}>
      <Sel.Trigger aria-label={label} className={clsx('field press inline-flex items-center justify-between gap-3 font-semibold', className)}>
        <span className="clip"><Sel.Value /></span>
        <ChevronDown size={16} aria-hidden className="shrink-0" />
      </Sel.Trigger>
      <Sel.Portal>
        <Sel.Content className="menu" position="popper" sideOffset={6} collisionPadding={12}>
          <Sel.Viewport>
            {options.map((o, i) => (
              <Fragment key={o.value}>
              {o.group && o.group !== options[i - 1]?.group && <Sel.Group><Sel.Label className="menu-label">{o.group}</Sel.Label></Sel.Group>}
              <Sel.Item value={o.value} className="menu-item">
                <span className="w-4">
                  <Sel.ItemIndicator><Check size={15} aria-hidden /></Sel.ItemIndicator>
                </span>
                <Sel.ItemText>{o.label}</Sel.ItemText>
              </Sel.Item>
              </Fragment>
            ))}
          </Sel.Viewport>
        </Sel.Content>
      </Sel.Portal>
    </Sel.Root>
  )
}

export interface MenuEntry { label: string; icon?: ReactNode; run?: () => void; disabled?: boolean; danger?: boolean; checked?: boolean; sub?: MenuItems; hint?: string }
export type MenuItems = (MenuEntry | 'line' | { heading: string })[]

type Parts = Pick<typeof M, 'Item' | 'Sub' | 'SubTrigger' | 'SubContent' | 'Separator' | 'Label' | 'Portal'>

export function MenuList({ items, parts: P }: { items: MenuItems; parts: Parts }) {
  return items.map((it, i) => {
    if (it === 'line') return <P.Separator key={i} className="menu-sep" />
    if ('heading' in it) return <P.Label key={i} className="menu-label">{it.heading}</P.Label>
    if (it.sub) {
      return (
        <P.Sub key={i}>
          <P.SubTrigger className="menu-item" disabled={it.disabled}>
            {it.icon}
            <span className="clip flex-1">{it.label}</span>
            <ChevronDown size={14} className="-rotate-90" aria-hidden />
          </P.SubTrigger>
          <P.Portal>
            <P.SubContent className="menu" sideOffset={6} collisionPadding={12}>
              <MenuList items={it.sub} parts={P} />
            </P.SubContent>
          </P.Portal>
        </P.Sub>
      )
    }
    return (
      <P.Item key={i} className="menu-item" disabled={it.disabled} data-tone={it.danger ? 'danger' : undefined} onSelect={() => it.run?.()}>
        {it.icon}
        <span className="clip flex-1">{it.label}</span>
        {it.checked && <Check size={15} aria-label={t('Ausgewählt')} />}
        {it.hint && <span className="kbd">{it.hint}</span>}
      </P.Item>
    )
  })
}

export function Menu({ trigger, items, align = 'end', side, open, onOpenChange }: { trigger: ReactNode; items: MenuItems; align?: 'start' | 'center' | 'end'; side?: 'top' | 'bottom'; open?: boolean; onOpenChange?: (o: boolean) => void }) {
  return (
    <M.Root modal={false} open={open} onOpenChange={onOpenChange}>
      <M.Trigger asChild>{trigger}</M.Trigger>
      <M.Portal>
        <M.Content className="menu" align={align} side={side} sideOffset={8} collisionPadding={12}>
          <MenuList items={items} parts={M} />
        </M.Content>
      </M.Portal>
    </M.Root>
  )
}

export function Dialog({ open, onClose, title, text, wide, children }: { open: boolean; onClose: () => void; title: string; text?: string; wide?: boolean; children: ReactNode }) {
  return (
    <D.Root open={open} onOpenChange={(o) => !o && onClose()}>
      <D.Portal>
        <D.Overlay className="scrim" />
        <D.Content className="dialog" data-wide={wide} aria-describedby={text ? undefined : undefined}>
          <D.Title className="h2 mb-1">{title}</D.Title>
          <D.Description className={text ? 'mb-4 text-soft' : 'sr'}>{text ?? title}</D.Description>
          {children}
        </D.Content>
      </D.Portal>
    </D.Root>
  )
}

export function Field({ label, children, hint }: { label: string; children: (id: string) => ReactNode; hint?: string }) {
  const id = useId()
  return (
    <div className="mb-4">
      <label htmlFor={id} className="mb-1.5 block text-[0.8125rem] font-semibold">{label}</label>
      {children(id)}
      {hint && <p className="sub mt-1.5">{hint}</p>}
    </div>
  )
}

export const Provider = ({ children }: { children: ReactNode }) => <Tip.Provider delayDuration={450} skipDelayDuration={300}>{children}</Tip.Provider>
