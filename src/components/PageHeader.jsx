// Encabezado estándar de cada módulo. El rótulo superior (eyebrow) sale solo
// del mapa de navegación según la ruta: "INVENTARIO · INV·01". Así todas las
// páginas comparten jerarquía tipográfica sin repetir strings.
import { useLocation } from 'react-router-dom'
import { moduloDeRuta } from '@/lib/navegacion'
import { cn } from '@/lib/utils'

export default function PageHeader({ titulo, descripcion, acciones, className }) {
  const { pathname } = useLocation()
  const modulo = moduloDeRuta(pathname)

  return (
    <header className={cn('mb-6 flex flex-col gap-4 sm:mb-8 sm:flex-row sm:items-end sm:justify-between', className)}>
      <div className="min-w-0">
        {modulo && (
          <p className="eyebrow flex items-center gap-2">
            <span className="inline-block size-1.5 rounded-full bg-flame shadow-[0_0_8px_var(--flame)]" />
            {modulo.grupo} <span className="text-foreground/25">/</span> {modulo.codigo}
          </p>
        )}
        <h1 className="mt-2 text-2xl font-semibold tracking-tight text-foreground sm:text-[2rem] sm:leading-tight">
          {titulo}
        </h1>
        {descripcion && <p className="mt-1.5 max-w-2xl text-sm text-muted-foreground">{descripcion}</p>}
      </div>
      {acciones && <div className="flex shrink-0 flex-wrap gap-2 [&>*]:flex-1 sm:[&>*]:flex-none">{acciones}</div>}
    </header>
  )
}
