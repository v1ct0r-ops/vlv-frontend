// ─────────────────────────────────────────────────────────────────────────────
// LA PÁGINA — historial de rendiciones + registrar una rendición nueva.
// Desde v3 la rendición es un documento independiente: ya no existe la "cuenta
// del chofer" (recepciones acumuladas). El chofer se identifica solo por
// nombre al rendir, sin ningún paso previo.
// Dos vistas de historial: todas (general) y por chofer (seguimiento de
// ventas), cada una con su propia paginación.
// ─────────────────────────────────────────────────────────────────────────────

import { useState } from 'react'
import { useProductos } from '@/hooks/useProductos'
import { useRendiciones } from '@/hooks/useRendiciones'
import { useRendicionesChofer } from '@/hooks/useRendicionesChofer'
import { useRendicionDetalle } from '@/hooks/useRendicionDetalle'
import { useRendir } from '@/hooks/useRendir'
import { useChoferesSugeridos } from '@/hooks/useChoferesSugeridos'
import { useDashboardChofer } from '@/hooks/useDashboardChofer'
import { descargarRendicionPdf } from '@/api/rendiciones'
import { formatoCLP, formatoFecha } from '@/lib/format'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Badge } from '@/components/ui/badge'
import Pagination from '@/components/Pagination'
import NuevaRendicionDialog from '@/components/rendicion/NuevaRendicionDialog'
import { Tabs, TabsList, TabsTrigger, TabsContent } from '@/components/ui/tabs'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Banknote, Plus, ReceiptText, Scale, TrendingUp, Wallet, Coins } from 'lucide-react'
import PageHeader from '@/components/PageHeader'
import StatTile from '@/components/StatTile'
import FadeIn from '@/components/motion/FadeIn'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
  DialogClose,
} from '@/components/ui/dialog'
import {
  ResponsiveContainer,
  BarChart,
  CartesianGrid,
  XAxis,
  YAxis,
  Tooltip,
  Bar,
} from 'recharts'

// Detalle de vales en un resumen (post-rendir o "ver detalle"). El shape lo
// devuelve el backend en RendicionRead.vales; si no hubo vales, no renderiza.
function SeccionVales({ vales }) {
  if (!vales || vales.length === 0) return null
  return (
    <div className="flex flex-col gap-1 text-sm">
      <span className="font-medium">Vales de gas</span>
      {vales.map((v, i) => (
        <div key={i} className="flex justify-between">
          <span>{v.formato} — {v.cantidad} vale(s) · {formatoCLP(v.precio_unitario)} c/u</span>
          <span className="text-muted-foreground">{formatoCLP(v.monto)}</span>
        </div>
      ))}
    </div>
  )
}

// Líneas de totales de vales dentro del bloque de resumen. Solo se muestran si
// hubo vales. `total_comision` YA viene neto del backend (bruta − descuento).
function TotalesVales({ rendicion }) {
  if (!rendicion.total_vales) return null
  return (
    <>
      <div className="flex justify-between"><span>Vales</span><span>(-) {formatoCLP(rendicion.total_vales)}</span></div>
      <div className="flex justify-between text-muted-foreground">
        <span>Descuento sueldo por vales</span>
        <span>(-) {formatoCLP(rendicion.total_descuento_vales)}</span>
      </div>
    </>
  )
}

function TablaRendiciones({ rendiciones, onVerDetalle }) {
  return (
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead>Chofer</TableHead>
          <TableHead>Fecha</TableHead>
          <TableHead className="text-right">Ventas</TableHead>
          <TableHead className="text-right">Kg</TableHead>
          <TableHead className="text-right">Comisión</TableHead>
          <TableHead className="text-right">Efectivo a rendir</TableHead>
          <TableHead className="text-right">Acciones</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {rendiciones.map((r) => (
          <TableRow key={r.id}>
            <TableCell className="font-medium">{r.chofer}</TableCell>
            <TableCell className="cifra text-muted-foreground">{formatoFecha(r.fecha)}</TableCell>
            <TableCell className="cifra text-right">{formatoCLP(r.total_ventas)}</TableCell>
            <TableCell className="cifra text-right">{r.total_kg}</TableCell>
            <TableCell className="text-right">
              <span className="cifra">{formatoCLP(r.total_comision)}</span>{' '}
              <Badge variant="outline" className={r.comision_pagada ? 'border-transparent bg-ok-soft text-ok' : 'border-warn/40 text-warn'}>
                {r.comision_pagada ? 'pagada' : 'retenida'}
              </Badge>
            </TableCell>
            <TableCell className="cifra text-right font-semibold">{formatoCLP(r.efectivo_a_rendir)}</TableCell>
            <TableCell className="text-right">
              <Button variant="outline" size="sm" onClick={() => onVerDetalle(r.id)}>
                Ver detalle
              </Button>
            </TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  )
}

function RendicionesPage() {
  const general = useRendiciones()
  const [nombreInput, setNombreInput] = useState('')
  const [nombreBuscado, setNombreBuscado] = useState('')
  const porChofer = useRendicionesChofer(nombreBuscado)

  const [periodo, setPeriodo] = useState(() => new Date().toISOString().slice(0, 7))
  const [nombreInputDashboard, setNombreInputDashboard] = useState('')
  const [nombreDashboard, setNombreDashboard] = useState('')
  const [anioStr, mesStr] = periodo.split('-')
  const dashboard = useDashboardChofer(nombreDashboard, Number(mesStr), Number(anioStr))

  const [idSeleccionado, setIdSeleccionado] = useState(null)
  const { rendicion: detalle, loading: cargandoDetalle } = useRendicionDetalle(idSeleccionado)

  function handleBuscar(e) {
    e.preventDefault()
    setNombreBuscado(nombreInput.trim())
  }

  function handleBuscarDashboard(e) {
    e.preventDefault()
    setNombreDashboard(nombreInputDashboard.trim())
  }

  // ── Nueva rendición (formulario + boleta en vivo en su propio componente) ──
  const { productos } = useProductos()
  const choferesSugeridos = useChoferesSugeridos()
  const [modalRendicion, setModalRendicion] = useState(false)
  const { rendir, enviando, resultado, limpiarResultado } = useRendir()
  const [errorDescarga, setErrorDescarga] = useState(null)

  // Lanza el POST; si falla, el error sube al diálogo (que lo muestra y no se
  // cierra). Si sale bien: cierra, refresca historiales y abre el resumen oficial.
  async function handleRendir(nombre, datos) {
    await rendir(nombre, datos)
    setModalRendicion(false)
    general.refetch()
    if (nombre === nombreBuscado) porChofer.refetch()
  }

  async function descargarPdf(id) {
    setErrorDescarga(null)
    try {
      await descargarRendicionPdf(id)
    } catch (e) {
      setErrorDescarga(e.message)
    }
  }

  return (
    <FadeIn>
      <PageHeader
        titulo="Rendiciones"
        descripcion="Cierre diario de cada chofer: ventas, medios de pago, comisión y efectivo a rendir."
        acciones={
          <Button onClick={() => setModalRendicion(true)} disabled={productos.length === 0}>
            <Plus /> Nueva rendición
          </Button>
        }
      />
      <Card>
        <CardContent>
          <Tabs defaultValue="general">
            <TabsList>
              <TabsTrigger value="general">Todas</TabsTrigger>
              <TabsTrigger value="chofer">Por chofer</TabsTrigger>
              <TabsTrigger value="dashboard">Dashboard</TabsTrigger>
            </TabsList>

            <TabsContent value="general" className="pt-4">
              {general.loading && (
                <p className="py-8 text-center text-muted-foreground">Cargando rendiciones…</p>
              )}
              {!general.loading && general.error && (
                <div className="flex flex-col items-center gap-3 py-8">
                  <p className="text-destructive">⚠ {general.error.message}</p>
                  <Button variant="secondary" onClick={general.refetch}>Reintentar</Button>
                </div>
              )}
              {!general.loading && !general.error && general.rendiciones.length === 0 && (
                <p className="py-8 text-center text-muted-foreground">No hay rendiciones registradas todavía.</p>
              )}
              {!general.loading && !general.error && general.rendiciones.length > 0 && (
                <>
                  <TablaRendiciones rendiciones={general.rendiciones} onVerDetalle={setIdSeleccionado} />
                  <Pagination
                    page={general.page}
                    totalPages={general.totalPages}
                    onPageChange={general.setPage}
                    disabled={general.loading}
                  />
                </>
              )}
            </TabsContent>

            <TabsContent value="chofer" className="flex flex-col gap-4 pt-4">
              <form onSubmit={handleBuscar} className="flex flex-wrap items-end gap-2">
                <div className="flex min-w-48 flex-1 flex-col gap-1">
                  <label htmlFor="nombre-rendicion" className="text-sm font-medium">Nombre del chofer</label>
                  <Input
                    id="nombre-rendicion"
                    value={nombreInput}
                    onChange={(e) => setNombreInput(e.target.value)}
                    placeholder="Ej: Juan Perez"
                    list="choferes-sugeridos"
                    required
                  />
                </div>
                <Button type="submit">Buscar</Button>
              </form>

              {!nombreBuscado && (
                <p className="py-8 text-center text-muted-foreground">Busca un chofer para ver su historial.</p>
              )}

              {nombreBuscado && porChofer.loading && (
                <p className="py-8 text-center text-muted-foreground">Cargando historial…</p>
              )}

              {nombreBuscado && !porChofer.loading && porChofer.error && (
                <div className="flex flex-col items-center gap-3 py-8">
                  <p className="text-destructive">⚠ {porChofer.error.message}</p>
                  <Button variant="secondary" onClick={porChofer.refetch}>Reintentar</Button>
                </div>
              )}

              {nombreBuscado && !porChofer.loading && !porChofer.error && porChofer.rendiciones.length === 0 && (
                <p className="py-8 text-center text-muted-foreground">
                  {nombreBuscado} no tiene rendiciones registradas.
                </p>
              )}

              {nombreBuscado && !porChofer.loading && !porChofer.error && porChofer.rendiciones.length > 0 && (
                <>
                  <TablaRendiciones rendiciones={porChofer.rendiciones} onVerDetalle={setIdSeleccionado} />
                  <Pagination
                    page={porChofer.page}
                    totalPages={porChofer.totalPages}
                    onPageChange={porChofer.setPage}
                    disabled={porChofer.loading}
                  />
                </>
              )}
            </TabsContent>

            <TabsContent value="dashboard" className="flex flex-col gap-4 pt-4">
              <form onSubmit={handleBuscarDashboard} className="flex flex-wrap items-end gap-2">
                <div className="flex min-w-48 flex-1 flex-col gap-1">
                  <label htmlFor="nombre-dashboard" className="text-sm font-medium">Nombre del chofer</label>
                  <Input
                    id="nombre-dashboard"
                    value={nombreInputDashboard}
                    onChange={(e) => setNombreInputDashboard(e.target.value)}
                    placeholder="Ej: Juan Perez"
                    list="choferes-sugeridos"
                    required
                  />
                </div>
                <div className="flex flex-col gap-1">
                  <label htmlFor="periodo-dashboard" className="text-sm font-medium">Mes</label>
                  <input
                    id="periodo-dashboard"
                    type="month"
                    value={periodo}
                    onChange={(e) => setPeriodo(e.target.value)}
                    className="h-9 rounded-md border border-input bg-transparent px-3 text-sm"
                  />
                </div>
                <Button type="submit">Buscar</Button>
              </form>

              {!nombreDashboard && (
                <p className="py-8 text-center text-muted-foreground">Busca un chofer para ver su dashboard.</p>
              )}

              {nombreDashboard && dashboard.loading && (
                <p className="py-8 text-center text-muted-foreground">Cargando dashboard…</p>
              )}

              {nombreDashboard && !dashboard.loading && dashboard.error && (
                <div className="flex flex-col items-center gap-3 py-8">
                  <p className="text-destructive">⚠ {dashboard.error.message}</p>
                  <Button variant="secondary" onClick={dashboard.refetch}>Reintentar</Button>
                </div>
              )}

              {nombreDashboard && !dashboard.loading && !dashboard.error && dashboard.rendiciones.length === 0 && (
                <p className="py-8 text-center text-muted-foreground">
                  {nombreDashboard} no tiene rendiciones ese mes.
                </p>
              )}

              {nombreDashboard && !dashboard.loading && !dashboard.error && dashboard.rendiciones.length > 0 && (
                <>
                  <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                    <StatTile label="Total ventas" valor={formatoCLP(dashboard.kpis.totalVentas)} icon={TrendingUp} />
                    <StatTile label="Kilos vendidos" valor={`${dashboard.kpis.totalKg.toLocaleString('es-CL')} kg`} icon={Scale} tono="flame" />
                    <StatTile label="Comisión" valor={formatoCLP(dashboard.kpis.totalComision)} icon={Coins} tono="warn" />
                    <StatTile label="Efectivo a rendir" valor={formatoCLP(dashboard.kpis.totalEfectivo)} icon={Banknote} tono="ok" />
                    <StatTile label="Rendiciones" valor={dashboard.kpis.cantidadRendiciones} icon={ReceiptText} />
                    <StatTile label="Promedio" valor={formatoCLP(dashboard.kpis.promedioPorRendicion)} pista="ventas por rendición" icon={Wallet} tono="flame" />
                  </div>

                  <Card>
                    <CardHeader>
                      <CardTitle className="eyebrow">Ventas por rendición</CardTitle>
                    </CardHeader>
                    <CardContent>
                      <ResponsiveContainer width="100%" height={300}>
                        <BarChart data={dashboard.datosGrafico}>
                          <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="var(--border)" />
                          <XAxis dataKey="fecha" tick={{ fontSize: 11, fill: 'var(--muted-foreground)' }} tickLine={false} axisLine={false} />
                          <YAxis tick={{ fontSize: 11, fill: 'var(--muted-foreground)' }} tickLine={false} axisLine={false} width={72} tickFormatter={(v) => formatoCLP(v)} />
                          <Tooltip formatter={(value) => formatoCLP(value)} cursor={{ fill: 'var(--accent)' }} contentStyle={{ borderRadius: 10, border: '1px solid var(--border)', fontSize: 12 }} />
                          <Bar dataKey="total_ventas" name="Ventas" fill="var(--primary)" radius={[6, 6, 0, 0]} maxBarSize={44} />
                        </BarChart>
                      </ResponsiveContainer>
                    </CardContent>
                  </Card>
                </>
              )}
            </TabsContent>
          </Tabs>
        </CardContent>
      </Card>

      {/* Datalist compartida por los inputs de nombre de chofer de esta página */}
      <datalist id="choferes-sugeridos">
        {choferesSugeridos.map((nombre) => (
          <option key={nombre} value={nombre} />
        ))}
      </datalist>

      <Dialog open={!!idSeleccionado} onOpenChange={(abierto) => { if (!abierto) setIdSeleccionado(null) }}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>Rendición de {detalle?.chofer}</DialogTitle>
            <DialogDescription>{formatoFecha(detalle?.fecha)}</DialogDescription>
          </DialogHeader>

          {cargandoDetalle && <p className="text-sm text-muted-foreground">Cargando…</p>}

          {!cargandoDetalle && detalle && (
            <>
              <div className="flex flex-col gap-1 text-sm">
                <span className="font-medium">Ventas</span>
                {detalle.ventas.map((v, i) => (
                  <div key={i} className="flex justify-between">
                    <span>{v.producto} — {v.cantidad} un.</span>
                    <span className="text-muted-foreground">{formatoCLP(v.subtotal)}</span>
                  </div>
                ))}
              </div>
              <SeccionVales vales={detalle.vales} />
              <div className="flex flex-col gap-1 text-sm">
                <div className="flex justify-between"><span>Total ventas</span><span>{formatoCLP(detalle.total_ventas)}</span></div>
                <div className="flex justify-between"><span>Total tarjetas</span><span>{formatoCLP(detalle.total_tarjetas)}</span></div>
                <div className="flex justify-between"><span>Total descuentos</span><span>{formatoCLP(detalle.total_descuentos)}</span></div>
                <div className="flex justify-between"><span>Bencina</span><span>{formatoCLP(detalle.bencina)}</span></div>
                <TotalesVales rendicion={detalle} />
                <div className="flex justify-between">
                  <span>Comisión ({detalle.comision_pagada ? 'pagada' : 'retenida'}{detalle.total_vales ? ' · neta de vales' : ''})</span>
                  <span>{formatoCLP(detalle.total_comision)}</span>
                </div>
                <div className="mt-2 flex items-end justify-between rounded-lg bg-ink px-3 py-2.5 text-ink-foreground"><span className="eyebrow text-ink-muted">Efectivo a rendir</span><span className="cifra text-lg font-semibold text-white">{formatoCLP(detalle.efectivo_a_rendir)}</span></div>
              </div>
            </>
          )}
          {errorDescarga && <p className="text-sm text-destructive">⚠ {errorDescarga}</p>}
          <DialogFooter>
            <DialogClose render={<Button variant="outline" type="button" />}>Cerrar</DialogClose>
            {idSeleccionado && (
              <Button type="button" onClick={() => descargarPdf((idSeleccionado))}>
                Descargar PDF
              </Button>
            )}
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {modalRendicion && (
        <NuevaRendicionDialog
          productos={productos}
          listaChoferesId="choferes-sugeridos"
          enviando={enviando}
          onRendir={handleRendir}
          onClose={() => setModalRendicion(false)}
        />
      )}

      {/* Resumen tras rendir (todo calculado por el backend) */}
      <Dialog open={!!resultado} onOpenChange={(abierto) => { if (!abierto) limpiarResultado() }}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Rendición de {resultado?.chofer}</DialogTitle>
            <DialogDescription>{formatoFecha(resultado?.fecha)}</DialogDescription>
          </DialogHeader>
          {resultado && (
            <div className="flex flex-col gap-3">
              <SeccionVales vales={resultado.vales} />
              <div className="flex flex-col gap-1 text-sm">
                <div className="flex justify-between"><span>Total ventas</span><span>{formatoCLP(resultado.total_ventas)}</span></div>
                <div className="flex justify-between"><span>Total tarjetas</span><span>{formatoCLP(resultado.total_tarjetas)}</span></div>
                <div className="flex justify-between"><span>Total descuentos</span><span>{formatoCLP(resultado.total_descuentos)}</span></div>
                <div className="flex justify-between"><span>Bencina</span><span>{formatoCLP(resultado.bencina)}</span></div>
                <TotalesVales rendicion={resultado} />
                <div className="flex justify-between">
                  <span>Comisión ({resultado.comision_pagada ? 'pagada' : 'retenida'}{resultado.total_vales ? ' · neta de vales' : ''})</span>
                  <span>{formatoCLP(resultado.total_comision)}</span>
                </div>
                <div className="mt-2 flex items-end justify-between rounded-lg bg-ink px-3 py-2.5 text-ink-foreground"><span className="eyebrow text-ink-muted">Efectivo a rendir</span><span className="cifra text-lg font-semibold text-white">{formatoCLP(resultado.efectivo_a_rendir)}</span></div>
              </div>
            </div>
          )}
          {errorDescarga && <p className="text-sm text-destructive">⚠ {errorDescarga}</p>}
          <DialogFooter>
            <DialogClose render={<Button variant="outline" type="button" />}>Cerrar</DialogClose>
            <Button type="button" onClick={() => descargarPdf((resultado.id))}>
              Descargar PDF
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </FadeIn>
  )
}

export default RendicionesPage
