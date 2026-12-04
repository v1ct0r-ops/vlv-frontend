// ─────────────────────────────────────────────────────────────────────────────
// NUEVA RENDICIÓN — formulario por pasos + BOLETA EN VIVO.
// Izquierda: el operador carga la rendición en 5 pasos (chofer, ventas, vales,
// pagos/gastos, cierre). Derecha: una boleta térmica que se va "imprimiendo"
// línea a línea y recalcula el efectivo a rendir con cada tecla.
//
// La boleta es una ESTIMACIÓN (lib/rendicion.js, espejo del backend). Al
// backend solo viaja el payload crudo; el resumen oficial que se muestra
// después de rendir es el que él devuelve.
//
// Se monta solo mientras está abierto (el padre lo renderiza condicionalmente):
// cada apertura parte con el formulario limpio sin resetear estado a mano.
// ─────────────────────────────────────────────────────────────────────────────

import { useMemo, useState } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import { Minus, Plus, Printer, TriangleAlert } from 'lucide-react'
import { productosOrdenados, productosVale } from '@/lib/productos'
import { estimarRendicion } from '@/lib/rendicion'
import { formatoCLP } from '@/lib/format'
import { cn } from '@/lib/utils'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog'
import AjustesDinamicos from '@/components/AjustesDinamicos'
import Cilindro from '@/components/brand/Cilindro'

const FORM_ID = 'form-nueva-rendicion'

function ventaVacia(p) {
  return { producto_id: p.id, formato: p.formato, cantidad: '', precio_unitario: String(p.precio_venta ?? '') }
}

// precio_venta y descuento_vale se guardan solo para la vista previa: al
// backend se le manda { producto_id, cantidad } y él calcula lo oficial.
function valeVacio(p) {
  return { producto_id: p.id, formato: p.formato, cantidad: '', precio_venta: p.precio_venta, descuento_vale: p.descuento_vale ?? 0 }
}

// ── Piezas de UI ─────────────────────────────────────────────────────────────

function Paso({ n, titulo, pista, children }) {
  return (
    <section className="flex flex-col gap-3">
      <div className="flex items-baseline gap-3">
        <span className="cifra text-xs font-semibold text-primary">{String(n).padStart(2, '0')}</span>
        <h3 className="text-sm font-semibold tracking-tight">{titulo}</h3>
        {pista && <p className="truncate text-xs text-muted-foreground">{pista}</p>}
      </div>
      {children}
    </section>
  )
}

// Contador − [n] +. Pensado para cargar cantidades rápido (mouse o touch)
// sin perder la opción de tipear. Solo enteros ≥ 0.
function Contador({ value, onChange, label }) {
  const n = Number(value) || 0
  return (
    <div className="inline-flex items-center rounded-lg bg-background ring-1 ring-input focus-within:ring-2 focus-within:ring-ring/50">
      <button
        type="button"
        onClick={() => onChange(n > 1 ? String(n - 1) : '')}
        disabled={n <= 0}
        className="grid size-8 place-items-center rounded-l-lg text-muted-foreground transition-colors hover:bg-muted hover:text-foreground disabled:opacity-30"
        aria-label={`Restar ${label}`}
      >
        <Minus className="size-3.5" />
      </button>
      <input
        inputMode="numeric"
        value={value}
        placeholder="0"
        onChange={(e) => onChange(e.target.value.replace(/\D/g, ''))}
        className="cifra w-10 bg-transparent text-center text-sm font-semibold outline-none placeholder:text-muted-foreground/50"
        aria-label={label}
      />
      <button
        type="button"
        onClick={() => onChange(String(n + 1))}
        className="grid size-8 place-items-center rounded-r-lg text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
        aria-label={`Sumar ${label}`}
      >
        <Plus className="size-3.5" />
      </button>
    </div>
  )
}

// Input monetario con prefijo $.
function InputMonto({ className, ...props }) {
  return (
    <div className={cn('relative', className)}>
      <span className="pointer-events-none absolute top-1/2 left-2.5 -translate-y-1/2 text-xs text-muted-foreground">$</span>
      <Input type="number" min="0" inputMode="numeric" className="cifra pl-6 text-right" {...props} />
    </div>
  )
}

// ── Boleta ───────────────────────────────────────────────────────────────────

const fmtBoleta = new Intl.DateTimeFormat('es-CL', { dateStyle: 'short', timeStyle: 'short' })

function LineaBoleta({ izq, der, tenue, resta }) {
  return (
    <div className={cn('flex justify-between gap-3', tenue && 'text-muted-foreground')}>
      <span className="truncate">{izq}</span>
      <span className="shrink-0">{resta && der ? '−' : ''}{der}</span>
    </div>
  )
}

function Separador({ doble }) {
  return <div className={cn('my-2.5 border-t border-dashed border-foreground/25', doble && 'border-double border-t-[3px]')} />
}

// Entrada de cada línea: como si la impresora térmica la acabara de escupir.
const lineaAnim = {
  initial: { opacity: 0, height: 0, y: -4 },
  animate: { opacity: 1, height: 'auto', y: 0 },
  exit: { opacity: 0, height: 0 },
  transition: { duration: 0.22, ease: [0.16, 1, 0.3, 1] },
}

function Boleta({ chofer, est, comisionPagada }) {
  const [emitida] = useState(() => fmtBoleta.format(new Date()))
  const negativo = est.efectivo < 0

  return (
    <div
      className="relative bg-card px-5 pt-5 pb-7 font-mono text-[0.72rem] leading-relaxed text-foreground shadow-[0_20px_50px_-20px_rgb(0_0_0/0.6)]"
      style={{
        // Borde inferior dentado: el corte de papel de la boleta.
        WebkitMask: 'conic-gradient(from -45deg at bottom, #0000, #000 1deg 89deg, #0000 90deg) 50% / 12px 100%',
        mask: 'conic-gradient(from -45deg at bottom, #0000, #000 1deg 89deg, #0000 90deg) 50% / 12px 100%',
      }}
    >
      <div className="text-center">
        <p className="text-[0.8rem] font-semibold tracking-[0.2em]">VLV · DESPACHO GLP</p>
        <p className="mt-0.5 tracking-[0.18em] text-muted-foreground">RENDICIÓN · BORRADOR</p>
        <p className="mt-0.5 text-muted-foreground">{emitida}</p>
      </div>

      <Separador />
      <LineaBoleta izq="CHOFER" der={chofer.trim() ? chofer.trim().toUpperCase() : '—'} />
      <Separador />

      <p className="mb-1 tracking-[0.18em] text-muted-foreground">VENTAS</p>
      {est.lineasVenta.length === 0 && <p className="text-muted-foreground/70">· sin ventas cargadas</p>}
      <AnimatePresence initial={false}>
        {est.lineasVenta.map((l) => (
          <motion.div key={l.producto_id} {...lineaAnim} className="overflow-hidden">
            <LineaBoleta izq={`${l.formato} ×${l.cantidad} @${formatoCLP(l.precio)}`} der={formatoCLP(l.subtotal)} />
          </motion.div>
        ))}
      </AnimatePresence>

      <AnimatePresence initial={false}>
        {est.lineasVale.length > 0 && (
          <motion.div key="vales" {...lineaAnim} className="overflow-hidden">
            <p className="mt-2 mb-1 tracking-[0.18em] text-muted-foreground">VALES DE GAS</p>
            {est.lineasVale.map((l) => (
              <LineaBoleta key={l.producto_id} izq={`${l.formato} ×${l.cantidad}`} der={formatoCLP(l.monto)} resta />
            ))}
          </motion.div>
        )}
      </AnimatePresence>

      <Separador />
      <LineaBoleta izq="TOTAL VENTAS" der={formatoCLP(est.totalVentas)} />
      {est.totalTarjetas > 0 && <LineaBoleta izq="Tarjetas" der={formatoCLP(est.totalTarjetas)} resta />}
      {est.totalDescuentos > 0 && <LineaBoleta izq="Descuentos" der={formatoCLP(est.totalDescuentos)} resta />}
      {est.totalBencina > 0 && <LineaBoleta izq="Bencina" der={formatoCLP(est.totalBencina)} resta />}
      {est.totalVales > 0 && <LineaBoleta izq="Vales" der={formatoCLP(est.totalVales)} resta />}
      <LineaBoleta
        izq={comisionPagada ? 'Comisión (se paga hoy)' : 'Comisión (retenida)'}
        der={formatoCLP(est.comisionNeta)}
        resta={comisionPagada}
        tenue={!comisionPagada}
      />
      {est.totalDescuentoVales > 0 && (
        <LineaBoleta izq="  ↳ neta de vales" der={`−${formatoCLP(est.totalDescuentoVales)}`} tenue />
      )}

      <Separador doble />
      <div className="flex items-end justify-between gap-3">
        <span className="tracking-[0.18em]">EFECTIVO A RENDIR</span>
        <span className="relative h-7 overflow-hidden">
          <AnimatePresence mode="popLayout" initial={false}>
            <motion.span
              key={est.efectivo}
              initial={{ y: 14, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              exit={{ y: -14, opacity: 0 }}
              transition={{ duration: 0.18 }}
              className={cn('block text-xl font-semibold tabular-nums', negativo && 'text-destructive')}
            >
              {formatoCLP(est.efectivo)}
            </motion.span>
          </AnimatePresence>
        </span>
      </div>
      <LineaBoleta izq="Kilos despachados" der={`${est.totalKg.toLocaleString('es-CL')} kg`} tenue />

      {negativo && (
        <p className="mt-2 flex items-start gap-1.5 text-destructive">
          <TriangleAlert className="mt-0.5 size-3 shrink-0" /> Los descuentos superan lo vendido. Revisa los montos.
        </p>
      )}
      <p className="mt-3 text-center text-[0.62rem] leading-snug text-muted-foreground">
        ESTIMACIÓN · el monto oficial lo calcula el servidor al rendir
      </p>
    </div>
  )
}

// ── Diálogo ──────────────────────────────────────────────────────────────────

export default function NuevaRendicionDialog({ productos, listaChoferesId, enviando, onRendir, onClose }) {
  const ordenados = useMemo(() => productosOrdenados(productos), [productos])
  const productosPorId = useMemo(() => new Map(productos.map((p) => [p.id, p])), [productos])

  const [chofer, setChofer] = useState('')
  const [ventas, setVentas] = useState(() => ordenados.map(ventaVacia))
  const [vales, setVales] = useState(() => productosVale(productos).map(valeVacio))
  const [tarjetas, setTarjetas] = useState([])
  const [descuentos, setDescuentos] = useState([])
  const [bencina, setBencina] = useState('')
  const [comisionPagada, setComisionPagada] = useState(false)
  const [observaciones, setObservaciones] = useState('')
  const [error, setError] = useState(null)

  const est = useMemo(
    () => estimarRendicion({ ventas, vales, tarjetas, descuentos, bencina, comisionPagada }, productosPorId),
    [ventas, vales, tarjetas, descuentos, bencina, comisionPagada, productosPorId],
  )

  function editarLista(setter, index, campo, valor) {
    setter((lista) => lista.map((x, i) => (i === index ? { ...x, [campo]: valor } : x)))
  }

  async function handleSubmit(e) {
    e.preventDefault()
    const nombre = chofer.trim()
    if (!nombre) return setError('Ingresa el nombre del chofer.')

    const ventasValidas = ventas
      .filter((v) => Number(v.cantidad) > 0)
      .map((v) => ({ producto_id: v.producto_id, cantidad: Number(v.cantidad), precio_unitario: Number(v.precio_unitario) }))
    if (ventasValidas.length === 0) return setError('Registra al menos una venta.')

    const ajustes = (lista) =>
      lista.filter((a) => a.monto !== '').map((a) => ({ monto: Number(a.monto), descripcion: a.descripcion || undefined }))

    setError(null)
    try {
      await onRendir(nombre, {
        ventas: ventasValidas,
        tarjetas: ajustes(tarjetas),
        descuentos: ajustes(descuentos),
        // Solo { producto_id, cantidad }: montos y descuentos los calcula el backend.
        vales: vales.filter((v) => Number(v.cantidad) > 0).map((v) => ({ producto_id: v.producto_id, cantidad: Number(v.cantidad) })),
        bencina: Number(bencina) || 0,
        comision_pagada: comisionPagada,
        observaciones: observaciones || undefined,
      })
    } catch (err) {
      setError(err.message)
    }
  }

  const botonRendir = (
    <Button type="submit" form={FORM_ID} size="lg" disabled={enviando} className="w-full">
      <Printer />
      {enviando ? 'Rindiendo…' : `Rendir · ${formatoCLP(est.efectivo)}`}
    </Button>
  )

  return (
    <Dialog open onOpenChange={(abierto) => { if (!abierto) onClose() }}>
      <DialogContent showCloseButton={false} className="gap-0 overflow-hidden p-0 sm:max-w-5xl">
        <div className="scroll-oculto grid max-h-[90vh] overflow-y-auto lg:grid-cols-[minmax(0,1fr)_380px] lg:overflow-hidden">
          {/* ── Formulario ─────────────────────────────────────────────── */}
          <form id={FORM_ID} onSubmit={handleSubmit} className="scroll-oculto flex flex-col gap-7 p-5 sm:p-7 lg:max-h-[90vh] lg:overflow-y-auto">
            <div>
              <p className="eyebrow">Operación / OPR·01</p>
              <DialogTitle className="mt-1.5 text-xl font-semibold tracking-tight">Nueva rendición</DialogTitle>
              <DialogDescription className="mt-1 text-sm">
                Carga el cierre del chofer; la boleta se arma sola mientras escribes.
              </DialogDescription>
            </div>

            <Paso n={1} titulo="Chofer" pista="mismo nombre que en sus rendiciones anteriores">
              <Input
                value={chofer}
                onChange={(e) => setChofer(e.target.value)}
                placeholder="Ej: Juan Pérez"
                list={listaChoferesId}
                required
                autoFocus
                className="h-10 text-base"
              />
            </Paso>

            <Paso n={2} titulo="Ventas" pista="cilindros vendidos y precio cobrado">
              <div className="flex flex-col gap-2">
                {ventas.map((v, i) => {
                  const p = productosPorId.get(v.producto_id)
                  const activo = Number(v.cantidad) > 0
                  return (
                    <div
                      key={v.producto_id}
                      className={cn(
                        'grid grid-cols-[auto_1fr_auto] items-center gap-x-3 gap-y-2 rounded-xl p-2.5 ring-1 transition-colors sm:grid-cols-[auto_1fr_auto_8rem_6.5rem]',
                        activo ? 'bg-accent/50 ring-primary/30' : 'ring-foreground/8',
                      )}
                    >
                      <div className="h-10 w-7"><Cilindro formato={v.formato} nivel={activo ? 0.85 : 0.15} /></div>
                      <div className="min-w-0 leading-tight">
                        <p className="font-semibold">{v.formato}</p>
                        <p className="cifra text-[0.68rem] text-muted-foreground">comisión {formatoCLP(p?.comision_unitaria)} c/u</p>
                      </div>
                      <Contador label={`cantidad ${v.formato}`} value={v.cantidad} onChange={(val) => editarLista(setVentas, i, 'cantidad', val)} />
                      <InputMonto
                        aria-label={`precio ${v.formato}`}
                        value={v.precio_unitario}
                        onChange={(e) => editarLista(setVentas, i, 'precio_unitario', e.target.value)}
                        className="col-span-2 sm:col-span-1"
                      />
                      <p className={cn('cifra text-right text-sm font-semibold', !activo && 'text-muted-foreground/50')}>
                        {formatoCLP((Number(v.cantidad) || 0) * (Number(v.precio_unitario) || 0))}
                      </p>
                    </div>
                  )
                })}
              </div>
            </Paso>

            {vales.length > 0 && (
              <Paso n={3} titulo="Vales de gas" pista="medio de pago · solo 11 / 15 / 45 kg">
                <div className="grid gap-2 sm:grid-cols-3">
                  {vales.map((v, i) => {
                    const activo = Number(v.cantidad) > 0
                    return (
                      <div key={v.producto_id} className={cn('flex items-center justify-between gap-2 rounded-xl p-2.5 ring-1 transition-colors', activo ? 'bg-warn-soft ring-warn/40' : 'ring-foreground/8')}>
                        <div className="leading-tight">
                          <p className="font-semibold">{v.formato}</p>
                          <p className="cifra text-[0.68rem] text-muted-foreground">{formatoCLP(v.precio_venta)} c/u</p>
                        </div>
                        <Contador label={`vales ${v.formato}`} value={v.cantidad} onChange={(val) => editarLista(setVales, i, 'cantidad', val)} />
                      </div>
                    )
                  })}
                </div>
              </Paso>
            )}

            <Paso n={vales.length > 0 ? 4 : 3} titulo="Pagos y gastos" pista="lo que no llega en efectivo">
              <div className="flex flex-col gap-4 rounded-xl p-3 ring-1 ring-foreground/8">
                <AjustesDinamicos titulo="Tarjetas" items={tarjetas} onChange={setTarjetas} placeholderDescripcion="Ej: Transbank 12:30" />
                <AjustesDinamicos titulo="Descuentos" items={descuentos} onChange={setDescuentos} placeholderDescripcion="Ej: cliente frecuente" />
                <div className="flex items-center justify-between gap-3">
                  <span className="text-sm font-medium">Bencina</span>
                  <InputMonto aria-label="bencina" value={bencina} onChange={(e) => setBencina(e.target.value)} placeholder="0" className="w-36" />
                </div>
              </div>
            </Paso>

            <Paso n={vales.length > 0 ? 5 : 4} titulo="Cierre">
              {/* Segmentado: decisión binaria visible, no un switch escondido */}
              <div role="radiogroup" aria-label="Comisión" className="grid grid-cols-2 gap-1 rounded-xl bg-muted p-1">
                {[
                  { v: false, t: 'Comisión retenida', d: 'se paga después' },
                  { v: true, t: 'Comisión se paga hoy', d: 'se descuenta del efectivo' },
                  
                ].map((op) => (
                  <button
                    key={String(op.v)}
                    type="button"
                    role="radio"
                    aria-checked={comisionPagada === op.v}
                    onClick={() => setComisionPagada(op.v)}
                    className={cn(
                      'rounded-lg px-3 py-2 text-left transition-all',
                      comisionPagada === op.v ? 'bg-card shadow-sm ring-1 ring-foreground/10' : 'text-muted-foreground hover:text-foreground',
                    )}
                  >
                    <p className="text-sm font-medium">{op.t}</p>
                    <p className="text-[0.7rem] text-muted-foreground">{op.d}</p>
                  </button>
                ))}
              </div>
              <Textarea
                value={observaciones}
                onChange={(e) => setObservaciones(e.target.value)}
                rows={2}
                placeholder="Observaciones (opcional)"
              />
            </Paso>

            {error && (
              <p className="flex items-start gap-2 rounded-lg bg-destructive/10 px-3 py-2 text-sm text-destructive">
                <TriangleAlert className="mt-0.5 size-4 shrink-0" /> {error}
              </p>
            )}
          </form>

          {/* ── Boleta en vivo ──────────────────────────────────────────── */}
          <aside className="relative flex flex-col gap-4 bg-ink p-5 sm:p-6 lg:max-h-[90vh] lg:overflow-y-auto scroll-oculto">
            <div
              aria-hidden
              className="pointer-events-none absolute inset-x-0 top-0 h-40 opacity-60"
              style={{ background: 'radial-gradient(ellipse 80% 100% at 70% 0%, color-mix(in oklch, var(--flame) 25%, transparent), transparent 70%)' }}
            />
            <div className="relative flex items-center justify-between">
              <p className="font-mono text-[0.62rem] uppercase tracking-[0.22em] text-ink-muted">Vista previa</p>
              <span className="inline-flex items-center gap-1.5 font-mono text-[0.62rem] uppercase tracking-[0.18em] text-flame">
                <span className="size-1.5 animate-pulse rounded-full bg-flame" /> en vivo
              </span>
            </div>
            <div className="relative">
              <Boleta chofer={chofer} est={est} comisionPagada={comisionPagada} />
            </div>
            <div className="relative mt-auto hidden flex-col gap-2 lg:flex">
              {botonRendir}
              <Button type="button" variant="ghost" onClick={onClose} className="text-ink-muted hover:bg-white/[0.06] hover:text-white">
                Cancelar
              </Button>
            </div>
          </aside>

          {/* Barra fija móvil: total + acción siempre a mano */}
          <div className="sticky bottom-0 z-10 flex items-center gap-3 border-t bg-card/95 p-3 backdrop-blur lg:hidden">
            <Button type="button" variant="ghost" onClick={onClose}>Cancelar</Button>
            <div className="flex-1">{botonRendir}</div>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  )
}
