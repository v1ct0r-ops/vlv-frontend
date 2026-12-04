// ─────────────────────────────────────────────────────────────────────────────
// VISTA DEL CHOFER: PRECIOS DE VENTA
// Mobile-first. El chofer la abre en la calle, con una mano: cada formato es una
// tarjeta grande con su cilindro, precio destacado, cero ruido. Solo lectura —
// reusa useProductos (mismo GET /productos/ que el back-office) y
// productosOrdenados para el orden de negocio (5kg → gruas).
// El chofer recibe SOLO { id, formato, precio_venta } (sin stock), así que el
// cilindro se muestra lleno: es identidad visual, no un indicador.
// ─────────────────────────────────────────────────────────────────────────────

import { RefreshCw } from 'lucide-react'
import { useProductos } from '@/hooks/useProductos'
import { productosOrdenados } from '@/lib/productos'
import { formatoCLP } from '@/lib/format'
import { Button } from '@/components/ui/button'
import PageHeader from '@/components/PageHeader'
import Cilindro from '@/components/brand/Cilindro'
import FadeIn from '@/components/motion/FadeIn'
import { StaggerList, StaggerItem } from '@/components/motion/StaggerList'

function ChoferPreciosPage() {
  const { productos, loading, error, refetch } = useProductos()
  const ordenados = productosOrdenados(productos)

  return (
    <FadeIn>
      <PageHeader
        titulo="Precios de venta"
        descripcion="Precio por unidad vigente para cada formato de gas GLP."
        acciones={
          <Button variant="outline" onClick={refetch} disabled={loading}>
            <RefreshCw className={loading ? 'animate-spin' : ''} /> Actualizar
          </Button>
        }
      />

      {/* 1. LOADING */}
      {loading && ordenados.length === 0 && (
        <p className="py-16 text-center text-muted-foreground">Cargando precios…</p>
      )}

      {/* 2. ERROR — mensaje del ApiError + reintento */}
      {!loading && error && (
        <div className="flex flex-col items-center gap-3 py-12">
          <p className="text-destructive">⚠ {error.message}</p>
          <Button variant="secondary" onClick={refetch}>Reintentar</Button>
        </div>
      )}

      {/* 3. EMPTY */}
      {!loading && !error && ordenados.length === 0 && (
        <p className="py-16 text-center text-muted-foreground">No hay precios cargados todavía.</p>
      )}

      {/* 4. SUCCESS — 1 columna en móvil (dedo-friendly), 2 en pantallas anchas */}
      {!error && ordenados.length > 0 && (
        <StaggerList className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          {ordenados.map((p) => (
            <StaggerItem
              key={p.id}
              className="relative flex items-center gap-5 overflow-hidden rounded-2xl bg-card px-5 py-4 ring-1 ring-foreground/8"
            >
              {/* Halo de llama detrás del cilindro */}
              <div
                aria-hidden
                className="absolute -left-6 top-1/2 size-28 -translate-y-1/2 rounded-full opacity-50 blur-2xl"
                style={{ background: 'radial-gradient(circle, var(--flame-soft), transparent 70%)' }}
              />
              <div className="relative h-20 shrink-0">
                <Cilindro formato={p.formato} nivel={0.9} />
              </div>
              <div className="relative flex flex-1 items-end justify-between gap-3">
                <div>
                  <p className="eyebrow">Formato</p>
                  <p className="mt-1 text-2xl font-semibold leading-none tracking-tight">{p.formato}</p>
                </div>
                <p className="cifra text-[1.7rem] font-semibold leading-none text-primary">
                  {formatoCLP(p.precio_venta)}
                </p>
              </div>
            </StaggerItem>
          ))}
        </StaggerList>
      )}
    </FadeIn>
  )
}

export default ChoferPreciosPage
