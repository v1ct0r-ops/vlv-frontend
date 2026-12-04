// Marca de VLV para superficies oscuras (sidebar, topbar móvil): llama
// estilizada dentro de un sello + nombre y bajada en mono.
import { Flame } from 'lucide-react'
import { cn } from '@/lib/utils'

export default function Marca({ className }) {
  return (
    <div className={cn('flex items-center gap-3', className)}>
      <div className="relative grid size-9 place-items-center rounded-lg bg-flame/15 ring-1 ring-flame/40 shadow-[0_0_22px_-4px_var(--flame)]">
        <Flame className="size-4.5 text-flame" strokeWidth={2.2} />
      </div>
      <div className="leading-none">
        <p className="text-[0.95rem] font-semibold tracking-tight text-ink-foreground">VLV</p>
        <p className="mt-1 font-mono text-[0.6rem] uppercase tracking-[0.22em] text-ink-muted">
          Despacho GLP
        </p>
      </div>
    </div>
  )
}
