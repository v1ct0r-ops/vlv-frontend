// ─────────────────────────────────────────────────────────────────────────────
// CAPA 4: LA PÁGINA — kardex de movimientos de inventario, solo lectura.
// Diseño "libro mayor": cada fila declara su sentido (entra / sale stock) con
// ícono, color y cantidad firmada (+ / −), para leer el flujo de un vistazo.
// ─────────────────────────────────────────────────────────────────────────────

import { useMemo } from 'react'
import { ArrowDownToLine, ArrowUpFromLine, RefreshCw, Truck, Undo2 } from 'lucide-react'
import { useMovimientos } from '@/hooks/useMovimientos'
import { useProductos } from '@/hooks/useProductos'
import { formatoCLP, formatoFecha } from '@/lib/format'
import { cn } from '@/lib/utils'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import Pagination from '@/components/Pagination'
import PageHeader from '@/components/PageHeader'
import FadeIn from '@/components/motion/FadeIn'
import { StaggerTableBody, StaggerTableRow } from '@/components/motion/StaggerList'
import { Table, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table'

// Semántica de cada tipo: sentido del stock (+1 entra, −1 sale), etiqueta e
// identidad visual. RECEPCION_CHOFER es legacy (v2) y solo aparece en filas antiguas.
const TIPOS = {
  INGRESO_FACTURA: { signo: 1, label: 'Ingreso factura', icon: ArrowDownToLine, tono: 'text-ok bg-ok-soft' },
  DEVOLUCION: { signo: 1, label: 'Devolución', icon: Undo2, tono: 'text-warn bg-warn-soft' },
  VENTA: { signo: -1, label: 'Venta', icon: ArrowUpFromLine, tono: 'text-primary bg-accent' },
  RECEPCION_CHOFER: { signo: -1, label: 'Recepción chofer', icon: Truck, tono: 'text-muted-foreground bg-muted' },
}
const TIPO_DESCONOCIDO = { signo: 0, label: '', icon: ArrowUpFromLine, tono: 'text-muted-foreground bg-muted' }

function MovimientosPage() {
  const { movimientos, page, totalPages, setPage, loading, error, refetch } = useMovimientos()
  // El kardex trae solo `producto_id`. Lo traducimos a formato (5kg, 11kg...)
  // con los productos ya cargados; si aún no llegan o el id no existe, se
  // muestra el id crudo como respaldo.
  const { productos } = useProductos()
  const formatoPorId = useMemo(
    () => new Map(productos.map((p) => [p.id, p.formato])),
    [productos]
  )

  return (
    <FadeIn>
      <PageHeader
        titulo="Movimientos"
        descripcion="Kardex de inventario: cada entrada y salida de cilindros, más recientes primero."
        acciones={
          <Button variant="outline" onClick={refetch} disabled={loading}>
            <RefreshCw className={loading ? 'animate-spin' : ''} /> Actualizar
          </Button>
        }
      />

      <Card className="py-0">
        {loading && (
          <p className="py-16 text-center text-muted-foreground">Cargando movimientos…</p>
        )}

        {!loading && error && (
          <div className="flex flex-col items-center gap-3 py-12">
            <p className="text-destructive">⚠ {error.message}</p>
            <Button variant="secondary" onClick={refetch}>Reintentar</Button>
          </div>
        )}

        {!loading && !error && movimientos.length === 0 && (
          <p className="py-16 text-center text-muted-foreground">No hay movimientos registrados todavía.</p>
        )}

        {!loading && !error && movimientos.length > 0 && (
          <>
            <Table>
              <TableHeader className="bg-muted/60">
                <TableRow className="hover:bg-transparent">
                  <TableHead className="eyebrow h-10 pl-4">Movimiento</TableHead>
                  <TableHead className="eyebrow">Formato</TableHead>
                  <TableHead className="eyebrow text-right">Cantidad</TableHead>
                  <TableHead className="eyebrow hidden text-right sm:table-cell">Unitario</TableHead>
                  <TableHead className="eyebrow pr-4 text-right">Total</TableHead>
                </TableRow>
              </TableHeader>
              <StaggerTableBody>
                {movimientos.map((m) => {
                  const t = TIPOS[m.tipo] ?? { ...TIPO_DESCONOCIDO, label: m.tipo }
                  const Icon = t.icon
                  return (
                    <StaggerTableRow key={m.id}>
                      <TableCell className="py-3 pl-4">
                        <div className="flex items-center gap-3">
                          <span className={cn('grid size-8 shrink-0 place-items-center rounded-lg', t.tono)}>
                            <Icon className="size-4" />
                          </span>
                          <div className="leading-tight">
                            <p className="font-medium">{t.label}</p>
                            <p className="cifra mt-0.5 text-xs text-muted-foreground">{formatoFecha(m.fecha)}</p>
                          </div>
                        </div>
                      </TableCell>
                      <TableCell>
                        <span className="rounded-md bg-muted px-2 py-0.5 font-mono text-xs font-medium">
                          {formatoPorId.get(m.producto_id) ?? `#${m.producto_id}`}
                        </span>
                      </TableCell>
                      <TableCell className={cn(
                        'cifra text-right text-base font-semibold',
                        t.signo > 0 && 'text-ok',
                        t.signo < 0 && 'text-foreground',
                      )}>
                        {t.signo > 0 ? '+' : t.signo < 0 ? '−' : ''}{m.cantidad}
                      </TableCell>
                      <TableCell className="cifra hidden text-right text-muted-foreground sm:table-cell">
                        {formatoCLP(m.precio_unitario)}
                      </TableCell>
                      <TableCell className="cifra pr-4 text-right font-medium">{formatoCLP(m.total)}</TableCell>
                    </StaggerTableRow>
                  )
                })}
              </StaggerTableBody>
            </Table>
            <div className="border-t px-4 pb-3">
              <Pagination page={page} totalPages={totalPages} onPageChange={setPage} disabled={loading} />
            </div>
          </>
        )}
      </Card>
    </FadeIn>
  )
}

export default MovimientosPage
