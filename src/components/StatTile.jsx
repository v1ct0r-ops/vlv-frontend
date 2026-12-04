// Tile de métrica (KPI). Rótulo mono + cifra grande tabular + pista opcional.
// `tono` pinta un acento lateral: primary (default), flame, ok, warn.
import { cn } from '@/lib/utils'

const TONOS = {
  primary: 'before:bg-primary',
  flame: 'before:bg-flame',
  ok: 'before:bg-ok',
  warn: 'before:bg-warn',
}

export default function StatTile({ label, valor, pista, tono = 'primary', icon: Icon, className }) {
  return (
    <div
      className={cn(
        'relative overflow-hidden rounded-xl bg-card p-4 ring-1 ring-foreground/8',
        'before:absolute before:inset-y-3 before:left-0 before:w-[3px] before:rounded-r-full',
        TONOS[tono],
        className,
      )}
    >
      <div className="flex items-start justify-between gap-2">
        <p className="eyebrow">{label}</p>
        {Icon && <Icon className="size-4 text-muted-foreground/70" />}
      </div>
      <p className="cifra mt-2.5 text-xl font-semibold text-foreground sm:text-2xl">{valor}</p>
      {pista && <p className="mt-1 text-xs text-muted-foreground">{pista}</p>}
    </div>
  )
}
