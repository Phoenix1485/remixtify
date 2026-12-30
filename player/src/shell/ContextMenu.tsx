import { DropdownMenu as M } from 'radix-ui'
import { MenuList } from '@/components/ui'
import { useMenu } from '@/state/menu'

/** Ein einziges Kontextmenü für die ganze App, verankert am Auslösepunkt. */
export function ContextMenu() {
  const { open, x, y, items, close } = useMenu()
  return (
    <M.Root open={open} onOpenChange={(o) => !o && close()} modal={false} key={`${x}:${y}`}>
      <M.Trigger asChild><span aria-hidden style={{ position: 'fixed', left: x, top: y, width: 0, height: 0 }} /></M.Trigger>
      <M.Portal>
        <M.Content className="menu" align="start" sideOffset={2} collisionPadding={10} onCloseAutoFocus={(e) => e.preventDefault()}>
          <MenuList items={items} parts={M} />
        </M.Content>
      </M.Portal>
    </M.Root>
  )
}
