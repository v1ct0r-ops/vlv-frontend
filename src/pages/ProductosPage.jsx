// ─────────────────────────────────────────────────────────────────────────────
// CAPA 4: LA PÁGINA — PLANILLA DE PRECIOS (ADMIN)
// v2: los 5 productos vienen por seed. Solo lectura + edición parcial. El admin
// edita EN LÍNEA (tipo planilla), sin modal:
//   - precio_compra (costo) y ganancia (margen) → el back guarda ambos.
//   - precio_venta se calcula EN VIVO = compra + ganancia redondeado hacia
//     arriba a la centena (lib/productos.js). NO es editable a mano.
//   - Guardar por fila = un PUT parcial. Al refetch, el chofer (mismo GET
//     /productos/) ve el precio nuevo: consistencia gratis.
//
// RESPONSIVE: la planilla tiene 8 columnas con inputs — inservible en un
// teléfono aun con scroll. Por eso hay DOS layouts del mismo dato:
//   - móvil  (< md): cada producto es una CARD apilada, inputs grandes.
//   - desktop (md+): la tabla/planilla clásica.
// La lógica de edición NO se duplica: vive en el hook useEdicionProducto y
// tanto la card como la fila la consumen.
//
// El operador entra en modo consulta (ve todo, sin inputs). La seguridad real
// la impone el backend (403 al PUT); acá solo ocultamos lo que no aplica.
// ─────────────────────────────────────────────────────────────────────────────

import { useMemo, useState } from 'react'
import { Cylinder, RefreshCw, TriangleAlert } from 'lucide-react'
import { useProductos } from '@/hooks/useProductos'
import { useAuth } from '@/auth/useAuth'
import { ROLES } from '@/auth/roles'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Card } from '@/components/ui/card'
import {
  Table,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import FadeIn from '@/components/motion/FadeIn'
import { StaggerList, StaggerItem, StaggerTableBody, StaggerTableRow } from '@/components/motion/StaggerList'
import { formatoCLP } from '@/lib/format'
import { calcularPrecioVenta, sumarPrecio, admiteVale, productosOrdenados } from '@/lib/productos'
import PageHeader from '@/components/PageHeader'
import StatTile from '@/components/StatTile'
import Cilindro from '@/components/brand/Cilindro'

// ─────────────────────────────────────────────────────────────────────────────
// HOOK DE EDICIÓN — el "cerebro" de una fila/card, sin nada de UI.
// Cada instancia maneja el borrador de UN producto: estado local aislado, así
// escribir en una fila no re-renderiza ni ensucia a las demás. Card y fila de
// tabla comparten este hook para no duplicar la fórmula ni el payload.
// Solo maneja PRECIO y STOCK. Lo del chofer (comisión, descuento por vale)
// vive en useEdicionRemuneracion: cada área guarda sus propios campos.
// ─────────────────────────────────────────────────────────────────────────────
function useEdicionProducto(producto, onGuardar) {
  // Los inputs manejan strings; seedeamos con String() y convertimos a Number
  // solo al calcular/enviar. precio_venta NO es un campo: siempre se deriva.
  const [form, setForm] = useState({
    precio_compra: String(producto.precio_compra ?? ''),
    ganancia: String(producto.ganancia ?? ''),
    stock_actual: String(producto.stock_actual ?? ''),
  })
  const [guardando, setGuardando] = useState(false)
  const [error, setError] = useState(null)

  // Cálculo EN VIVO: compra + ganancia redondeado hacia arriba a la centena.
  const suma = sumarPrecio(form.precio_compra, form.ganancia)
  const venta = calcularPrecioVenta(form.precio_compra, form.ganancia)
  const redondeado = venta !== suma

  function cambiar(campo, valor) {
    setForm((f) => ({ ...f, [campo]: valor }))
  }

  // Guardar se habilita si algo cambió — incluido el caso de un precio de
  // venta guardado sin redondear (datos previos a la regla): así se normaliza.
  const modificado =
    Number(form.precio_compra) !== producto.precio_compra ||
    Number(form.ganancia) !== producto.ganancia ||
    Number(form.stock_actual) !== producto.stock_actual ||
    venta !== producto.precio_venta

  async function guardar() {
    setGuardando(true)
    setError(null)
    // PUT PARCIAL. precio_venta va SIEMPRE explícito y redondeado: si no lo
    // mandamos, el backend guardaría la suma cruda (ej. 205 en vez de 300).
    const payload = {
      precio_compra: Number(form.precio_compra),
      ganancia: Number(form.ganancia),
      precio_venta: venta,
      stock_actual: Number(form.stock_actual),
    }
    try {
      await onGuardar(producto.id, payload)
    } catch (err) {
      setError(err.message)
    } finally {
      setGuardando(false)
    }
  }

  return { form, venta, suma, redondeado, guardando, error, modificado, cambiar, guardar }
}

// Pista bajo el precio de venta: de dónde sale el número.
function PistaVenta({ suma, redondeado }) {
  return (
    <span className="font-mono text-[0.65rem] text-muted-foreground">
      {redondeado ? <>suma {formatoCLP(suma)} → ↑ centena</> : '= compra + ganancia'}
    </span>
  )
}

// ── MÓVIL: card editable (admin) ─────────────────────────────────────────────
function CardEditable({ producto, onGuardar }) {
  const ed = useEdicionProducto(producto, onGuardar)
  // Campo con label arriba. inputMode numeric → teclado numérico en el teléfono.
  // El Input de shadcn ya usa text-base en móvil (evita el zoom de iOS al foco).
  const campo = (label, node) => (
    <label className="flex flex-col gap-1 text-xs font-medium text-muted-foreground">
      {label}
      {node}
    </label>
  )
  return (
    <StaggerItem className="flex flex-col gap-4 rounded-xl bg-card p-4 ring-1 ring-foreground/8">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-lg font-bold leading-none">{producto.formato}</p>
          <p className="mt-1 text-sm text-muted-foreground">{producto.nombre}</p>
        </div>
        <div className="text-right">
          <p className="text-xs text-muted-foreground">Venta</p>
          <p className="cifra text-xl font-bold text-primary">
            {formatoCLP(ed.venta)}
          </p>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3">
        {campo('Precio compra',
          <Input type="number" inputMode="numeric" min="0" value={ed.form.precio_compra}
            onChange={(e) => ed.cambiar('precio_compra', e.target.value)}
            className="text-right cifra" />,
        )}
        {campo('Ganancia',
          <Input type="number" inputMode="numeric" min="0" value={ed.form.ganancia}
            onChange={(e) => ed.cambiar('ganancia', e.target.value)}
            className="text-right cifra" />,
        )}
        <div className="col-span-2 flex items-center justify-between rounded-lg bg-accent/60 px-3 py-2">
          <span className="text-xs font-medium text-muted-foreground">Precio venta</span>
          <span className="flex flex-col items-end">
            <span className="cifra text-lg font-semibold text-primary">{formatoCLP(ed.venta)}</span>
            <PistaVenta suma={ed.suma} redondeado={ed.redondeado} />
          </span>
        </div>
        {campo('Stock',
          <Input type="number" inputMode="numeric" min="0" value={ed.form.stock_actual}
            onChange={(e) => ed.cambiar('stock_actual', e.target.value)}
            className="text-right cifra" />,
        )}
      </div>

      <Button size="lg" className="w-full" onClick={ed.guardar} disabled={!ed.modificado || ed.guardando}>
        {ed.guardando ? 'Guardando…' : 'Guardar'}
      </Button>
      {ed.error && <p className="text-sm text-destructive">{ed.error}</p>}
    </StaggerItem>
  )
}

// ── MÓVIL: card de solo lectura (operador) ───────────────────────────────────
function CardLectura({ producto }) {
  const fila = (label, valor) => (
    <div className="flex justify-between">
      <span className="text-muted-foreground">{label}</span>
      <span className="tabular-nums">{valor}</span>
    </div>
  )
  return (
    <StaggerItem className="flex flex-col gap-2 rounded-xl bg-card p-4 ring-1 ring-foreground/8">
      <div className="flex items-start justify-between">
        <div>
          <p className="text-lg font-bold leading-none">{producto.formato}</p>
          <p className="mt-1 text-sm text-muted-foreground">{producto.nombre}</p> 
        </div>
        <p className="cifra text-xl font-bold text-primary">{formatoCLP(producto.precio_venta)}</p>
      </div>
      <div className="flex flex-col gap-1 text-sm">
        {fila('Precio compra', formatoCLP(producto.precio_compra))}
        {fila('Ganancia', formatoCLP(producto.ganancia))}
        {fila('Stock', <span className={producto.stock_actual === 0 ? 'text-destructive font-semibold' : ''}>{producto.stock_actual}</span>)}
      </div>
    </StaggerItem>
  )
}

// ── DESKTOP: fila editable (admin) ───────────────────────────────────────────
function FilaEditable({ producto, onGuardar }) {
  const ed = useEdicionProducto(producto, onGuardar)
  const inputNum = (value, onChange, width, extra = '') => (
    <Input type="number" inputMode="numeric" min="0" value={value} onChange={onChange}
      className={`${width} text-right cifra ml-auto ${extra}`} />
  )
  return (
    <StaggerTableRow>
      <TableCell className="font-medium">{producto.formato}</TableCell>
      <TableCell className="text-muted-foreground">{producto.nombre}</TableCell>
      <TableCell className="text-right cifra">{producto.kg_por_unidad}</TableCell>
      <TableCell className="text-right">
        {inputNum(ed.form.precio_compra, (e) => ed.cambiar('precio_compra', e.target.value), 'w-28')}
      </TableCell>
      <TableCell className="text-right">
        {inputNum(ed.form.ganancia, (e) => ed.cambiar('ganancia', e.target.value), 'w-28')}
      </TableCell>
      <TableCell className="text-right">
        <p className="cifra font-semibold text-primary">{formatoCLP(ed.venta)}</p>
        <p className="mt-0.5"><PistaVenta suma={ed.suma} redondeado={ed.redondeado} /></p>
      </TableCell>
      <TableCell className="text-right">
        {inputNum(ed.form.stock_actual, (e) => ed.cambiar('stock_actual', e.target.value), 'w-20')}
      </TableCell>
      <TableCell className="text-right">
        <div className="flex flex-col items-end gap-1">
          <Button size="sm" onClick={ed.guardar} disabled={!ed.modificado || ed.guardando}>
            {ed.guardando ? 'Guardando…' : 'Guardar'}
          </Button>
          {ed.error && <span className="text-xs text-destructive">{ed.error}</span>}
        </div>
      </TableCell>
    </StaggerTableRow>
  )
}

// ── DESKTOP: fila de solo lectura (operador) ─────────────────────────────────
function FilaLectura({ producto }) {
  return (
    <StaggerTableRow>
      <TableCell className="font-medium">{producto.formato}</TableCell>
      <TableCell>{producto.nombre}</TableCell>
      <TableCell className="text-right cifra">{producto.kg_por_unidad}</TableCell>
      <TableCell className="text-right cifra">{formatoCLP(producto.precio_compra)}</TableCell>
      <TableCell className="text-right cifra">{formatoCLP(producto.ganancia)}</TableCell>
      <TableCell className="text-right font-semibold tabular-nums">{formatoCLP(producto.precio_venta)}</TableCell>
      <TableCell className="text-right">
        <span className={producto.stock_actual === 0 ? 'text-destructive font-semibold' : 'tabular-nums'}>
          {producto.stock_actual}
        </span>
      </TableCell>
    </StaggerTableRow>
  )
}

// ─────────────────────────────────────────────────────────────────────────────
// REMUNERACIÓN DEL CHOFER — área separada de la planilla de precios.
// Comisión por unidad vendida y descuento de sueldo por vale recibido no son
// "precio": son plata del chofer. Su propio hook y su propio Guardar; el PUT
// parcial manda SOLO estos campos (sin compra/ganancia el backend no toca el
// precio de venta). El descuento por vale solo existe en 11/15/45 kg.
// ─────────────────────────────────────────────────────────────────────────────
function useEdicionRemuneracion(producto, onGuardar) {
  const admite = admiteVale(producto.formato)
  const [form, setForm] = useState({
    comision_unitaria: String(producto.comision_unitaria ?? ''),
    descuento_vale: String(producto.descuento_vale ?? ''),
  })
  const [guardando, setGuardando] = useState(false)
  const [error, setError] = useState(null)

  const modificado =
    Number(form.comision_unitaria) !== producto.comision_unitaria ||
    (admite && Number(form.descuento_vale) !== producto.descuento_vale)

  function cambiar(campo, valor) {
    setForm((f) => ({ ...f, [campo]: valor }))
  }

  async function guardar() {
    setGuardando(true)
    setError(null)
    const payload = { comision_unitaria: Number(form.comision_unitaria) }
    if (admite) payload.descuento_vale = Number(form.descuento_vale)
    try {
      await onGuardar(producto.id, payload)
    } catch (err) {
      setError(err.message)
    } finally {
      setGuardando(false)
    }
  }

  return { form, admite, modificado, guardando, error, cambiar, guardar }
}

function CampoMonto({ label, value, onChange, editable }) {
  return (
    <div className="flex items-center justify-between gap-3">
      <span className="text-xs text-muted-foreground">{label}</span>
      {editable ? (
        <div className="relative">
          <span className="pointer-events-none absolute top-1/2 left-2.5 -translate-y-1/2 text-xs text-muted-foreground">$</span>
          <Input type="number" inputMode="numeric" min="0" value={value} onChange={onChange}
            className="cifra h-8 w-24 pl-6 text-right" />
        </div>
      ) : (
        <span className="cifra text-sm font-semibold">{formatoCLP(Number(value))}</span>
      )}
    </div>
  )
}

function TarjetaRemuneracion({ producto, onGuardar, editable }) {
  const ed = useEdicionRemuneracion(producto, onGuardar)
  const desc = Number(ed.form.descuento_vale) || 0
  return (
    <StaggerItem className="flex flex-col gap-3 rounded-xl bg-card p-4 ring-1 ring-foreground/8">
      <div className="flex items-center gap-2.5">
        <div className="h-8 w-6 shrink-0"><Cilindro formato={producto.formato} nivel={0.6} /></div>
        <p className="text-base font-semibold tracking-tight">{producto.formato}</p>
      </div>

      <CampoMonto
        label="Comisión c/u"
        value={ed.form.comision_unitaria}
        onChange={(e) => ed.cambiar('comision_unitaria', e.target.value)}
        editable={editable}
      />

      {ed.admite ? (
        <>
          <CampoMonto
            label="Desc. por vale"
            value={ed.form.descuento_vale}
            onChange={(e) => ed.cambiar('descuento_vale', e.target.value)}
            editable={editable}
          />
          <p className="rounded-md bg-warn-soft px-2 py-1 text-[0.68rem] leading-snug text-warn">
            Cada vale descuenta {formatoCLP(desc)} de la comisión del día.
          </p>
        </>
      ) : (
        <p className="rounded-md bg-muted px-2 py-1 text-[0.68rem] leading-snug text-muted-foreground">
          No admite vales de gas.
        </p>
      )}

      {editable && (
        <div className="mt-auto flex flex-col gap-1">
          <Button size="sm" variant={ed.modificado ? 'default' : 'outline'} onClick={ed.guardar} disabled={!ed.modificado || ed.guardando}>
            {ed.guardando ? 'Guardando…' : 'Guardar'}
          </Button>
          {ed.error && <span className="text-xs text-destructive">{ed.error}</span>}
        </div>
      )}
    </StaggerItem>
  )
}

// ── BODEGA: un cilindro por formato, nivel = stock relativo al mayor ─────────
// Lectura de un vistazo de qué formato se está quedando corto. El umbral de
// alerta es relativo (15% del formato con más stock) o stock en cero.
function Bodega({ productos }) {
  const maxStock = Math.max(1, ...productos.map((p) => p.stock_actual))
  return (
    <StaggerList className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
      {productos.map((p) => {
        const alerta = p.stock_actual === 0 || p.stock_actual < maxStock * 0.15
        return (
          <StaggerItem
            key={p.id}
            className={`group relative flex items-end gap-3 overflow-hidden rounded-xl bg-card p-4 ring-1 transition-shadow hover:shadow-lg hover:shadow-primary/5 ${alerta ? 'ring-warn/50' : 'ring-foreground/8'}`}
          >
            <div className="h-24 shrink-0 transition-transform duration-500 group-hover:-translate-y-0.5">
              <Cilindro formato={p.formato} nivel={p.stock_actual / maxStock} alerta={alerta} />
            </div>
            <div className="min-w-0 flex-1 pb-0.5">
              <p className="text-lg font-semibold leading-none tracking-tight">{p.formato}</p>
              <p className="cifra mt-3 text-2xl font-semibold leading-none">{p.stock_actual}</p>
              <p className="mt-1 font-mono text-[0.62rem] uppercase tracking-[0.14em] text-muted-foreground">
                unid · {p.stock_actual * (p.kg_por_unidad ?? 0)} kg
              </p>
              {alerta && (
                <p className="mt-2 inline-flex items-center gap-1 rounded-full bg-warn-soft px-2 py-0.5 text-[0.65rem] font-medium text-warn">
                  <TriangleAlert className="size-3" /> {p.stock_actual === 0 ? 'Sin stock' : 'Stock bajo'}
                </p>
              )}
            </div>
          </StaggerItem>
        )
      })}
    </StaggerList>
  )
}

function ProductosPage() {
  const { productos, loading, error, refetch, actualizar } = useProductos()
  const { usuario } = useAuth()
  // Solo admin muta precios. El operador ve la planilla en modo consulta.
  const esAdmin = usuario.rol === ROLES.ADMIN
  const ordenados = useMemo(() => productosOrdenados(productos), [productos])

  // Totales de bodega: derivados de lo ya cargado (no hay endpoint propio).
  const totales = useMemo(() => ordenados.reduce(
    (acc, p) => ({
      unidades: acc.unidades + p.stock_actual,
      kg: acc.kg + p.stock_actual * (p.kg_por_unidad ?? 0),
      costo: acc.costo + p.stock_actual * (p.precio_compra ?? 0),
      venta: acc.venta + p.stock_actual * (p.precio_venta ?? 0),
    }),
    { unidades: 0, kg: 0, costo: 0, venta: 0 },
  ), [ordenados])

  return (
    <FadeIn>
      <PageHeader
        titulo="Bodega y precios"
        descripcion={esAdmin
          ? 'Stock por formato y planilla de precios. Editá costo y ganancia: la venta se calcula sola y se redondea a la centena.'
          : 'Stock por formato y precios vigentes (modo consulta).'}
        acciones={
          <Button variant="outline" onClick={refetch} disabled={loading}>
            <RefreshCw className={loading ? 'animate-spin' : ''} /> Actualizar
          </Button>
        }
      />

      {/* 1. LOADING */}
      {loading && productos.length === 0 && (
        <p className="py-16 text-center text-muted-foreground">Cargando bodega…</p>
      )}

      {/* 2. ERROR — el mensaje viene del `detail` de FastAPI vía ApiError */}
      {!loading && error && (
        <div className="flex flex-col items-center gap-3 rounded-xl bg-card py-12 ring-1 ring-foreground/8">
          <p className="text-destructive">⚠ {error.message}</p>
          <Button variant="secondary" onClick={refetch}>Reintentar</Button>
        </div>
      )}

      {/* 3. EMPTY */}
      {!loading && !error && productos.length === 0 && (
        <p className="py-16 text-center text-muted-foreground">No hay productos registrados todavía.</p>
      )}

      {/* 4. SUCCESS */}
      {!error && ordenados.length > 0 && (
        <div className="flex flex-col gap-8">
          <section className="flex flex-col gap-3">
            <Bodega productos={ordenados} />
            <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
              <StatTile label="Unidades" valor={totales.unidades.toLocaleString('es-CL')} pista="cilindros en bodega" icon={Cylinder} />
              <StatTile label="Kilos GLP" valor={`${totales.kg.toLocaleString('es-CL')} kg`} pista="capacidad total en stock" tono="flame" />
              <StatTile label="Valor a costo" valor={formatoCLP(totales.costo)} pista="stock × precio compra" tono="warn" />
              <StatTile label="Valor a venta" valor={formatoCLP(totales.venta)} pista={`margen potencial ${formatoCLP(totales.venta - totales.costo)}`} tono="ok" />
            </div>
          </section>

          <section>
            <div className="mb-3 flex items-baseline justify-between gap-4">
              <h2 className="text-base font-semibold tracking-tight">Planilla de precios</h2>
              {esAdmin && (
                <p className="hidden text-xs text-muted-foreground sm:block">
                  Venta = compra + ganancia, redondeada hacia arriba a la centena
                </p>
              )}
            </div>

            {/* MÓVIL: cards apiladas (< md) */}
            <StaggerList className="flex flex-col gap-3 md:hidden">
              {ordenados.map((p) =>
                esAdmin ? (
                  <CardEditable key={p.id} producto={p} onGuardar={actualizar} />
                ) : (
                  <CardLectura key={p.id} producto={p} />
                )
              )}
            </StaggerList>

            {/* DESKTOP: planilla (md+) */}
            <Card className="hidden py-0 md:flex">
              <div className="scroll-oculto overflow-x-auto">
                <Table>
                  <TableHeader className="bg-muted/60">
                    <TableRow className="hover:bg-transparent">
                      <TableHead className="eyebrow h-10">Formato</TableHead>
                      <TableHead className="eyebrow">Nombre</TableHead>
                      <TableHead className="eyebrow text-right">Kg</TableHead>
                      <TableHead className="eyebrow text-right">Compra</TableHead>
                      <TableHead className="eyebrow text-right">Ganancia</TableHead>
                      <TableHead className="eyebrow text-right">Venta</TableHead>
                      <TableHead className="eyebrow text-right">Stock</TableHead>
                      {esAdmin && <TableHead className="eyebrow text-right">Acción</TableHead>}
                    </TableRow>
                  </TableHeader>
                  <StaggerTableBody>
                    {ordenados.map((p) =>
                      // key: SIEMPRE el id del dato, nunca el índice.
                      esAdmin ? (
                        <FilaEditable key={p.id} producto={p} onGuardar={actualizar} />
                      ) : (
                        <FilaLectura key={p.id} producto={p} />
                      )
                    )}
                  </StaggerTableBody>
                </Table>
              </div>
            </Card>
          </section>

          <section>
            <div className="mb-3 flex flex-col gap-1 sm:flex-row sm:items-baseline sm:justify-between sm:gap-4">
              <h2 className="text-base font-semibold tracking-tight">Remuneración del chofer</h2>
              <p className="text-xs text-muted-foreground">
                Comisión por cilindro vendido y descuento de sueldo por cada vale recibido.
              </p>
            </div>
            <StaggerList className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5">
              {ordenados.map((p) => (
                <TarjetaRemuneracion key={p.id} producto={p} onGuardar={actualizar} editable={esAdmin} />
              ))}
            </StaggerList>
          </section>
        </div>
      )}
    </FadeIn>
  )
}

export default ProductosPage
