// ─────────────────────────────────────────────────────────────────────────────
// LA PÁGINA — venta a revendedor (solo back-office: admin + operador).
// Arriba el formulario: revendedor (maestro con CRUD, nada de texto libre),
// líneas de productos con kilos/subtotal en vivo, descuento por kilo y el
// resumen con desglose neto/IVA. Abajo el historial paginado con detalle y
// eliminación (borrado definitivo que repone stock — siempre con confirmación).
// Los totales del formulario son preview: la cifra oficial la devuelve el POST.
// ─────────────────────────────────────────────────────────────────────────────

import { useState } from 'react'
import { FileDown, Pencil, Plus, RefreshCw, Settings2, Trash2 } from 'lucide-react'
import { useAuth } from '@/auth/AuthContext'
import { ROLES } from '@/auth/roles'
import { useProductos } from '@/hooks/useProductos'
import { useRevendedores } from '@/hooks/useRevendedores'
import { useVentaRevendedor } from '@/hooks/useVentaRevendedor'
import { useVentasRevendedor } from '@/hooks/useVentasRevendedor'
import { useVentaRevendedorDetalle } from '@/hooks/useVentaRevendedorDetalle'
import { descargarVentaRevendedorPdf } from '@/api/revendedores'
import { formatoCLP, formatoFecha } from '@/lib/format'
import Pagination from '@/components/Pagination'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { Badge } from '@/components/ui/badge'
import { Switch } from '@/components/ui/switch'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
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

// Desglose de una venta calculada por el backend (respuesta del POST o del
// GET /{id}): líneas + totales + neto/IVA. Lo comparten el modal de detalle
// y el resumen post-registro.
function DesgloseVenta({ venta }) {
  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-col gap-1 text-sm">
        <span className="font-medium">Productos</span>
        {venta.lineas.map((l, i) => (
          <div key={i} className="flex justify-between">
            <span>
              {l.formato} — {l.cantidad} un. · {formatoCLP(l.precio_unitario)} c/u · {l.kg} kg
            </span>
            <span className="text-muted-foreground">{formatoCLP(l.subtotal)}</span>
          </div>
        ))}
      </div>
      <div className="flex flex-col gap-1 text-sm">
        <div className="flex justify-between"><span>Total kilos</span><span>{venta.total_kg} kg</span></div>
        <div className="flex justify-between"><span>Subtotal (bruto)</span><span>{formatoCLP(venta.subtotal_bruto)}</span></div>
        <div className="flex justify-between">
          <span>Descuento ({formatoCLP(venta.descuento_por_kilo)}/kg)</span>
          <span>(-) {formatoCLP(venta.descuento_total)}</span>
        </div>
        <div className="flex justify-between border-t pt-1 font-semibold">
          <span>Total a pagar</span><span>{formatoCLP(venta.total_bruto)}</span>
        </div>
        <div className="flex justify-between text-muted-foreground"><span>Neto</span><span>{formatoCLP(venta.neto)}</span></div>
        <div className="flex justify-between text-muted-foreground"><span>IVA (19%)</span><span>{formatoCLP(venta.iva)}</span></div>
      </div>
      {venta.observaciones && (
        <p className="text-sm text-muted-foreground">Obs: {venta.observaciones}</p>
      )}
    </div>
  )
}

// Modal de alta de revendedor (solo lo ve el admin). El 409 de nombre
// duplicado llega como ApiError con el detail del backend y se muestra tal cual.
function ModalNuevoRevendedor({ abierto, onClose, onCrear }) {
  const [nombre, setNombre] = useState('')
  const [rut, setRut] = useState('')
  const [telefono, setTelefono] = useState('')
  const [guardando, setGuardando] = useState(false)
  const [error, setError] = useState(null)

  function cerrar() {
    setNombre('')
    setRut('')
    setTelefono('')
    setError(null)
    onClose()
  }

  async function submit(e) {
    e.preventDefault()
    const limpio = nombre.trim()
    if (limpio.length < 3) {
      setError('El nombre debe tener al menos 3 caracteres.')
      return
    }
    setGuardando(true)
    setError(null)
    try {
      await onCrear({
        nombre: limpio,
        rut: rut.trim() || undefined,
        telefono: telefono.trim() || undefined,
      })
      cerrar()
    } catch (err) {
      setError(err.message)
    } finally {
      setGuardando(false)
    }
  }

  return (
    <Dialog open={abierto} onOpenChange={(a) => { if (!a) cerrar() }}>
      <DialogContent>
        <form onSubmit={submit} className="flex flex-col gap-4">
          <DialogHeader>
            <DialogTitle>Nuevo revendedor</DialogTitle>
            <DialogDescription>Cliente del maestro de revendedores (no texto libre).</DialogDescription>
          </DialogHeader>

          <div className="flex flex-col gap-1">
            <Label htmlFor="revendedor-nombre">Nombre</Label>
            <Input
              id="revendedor-nombre"
              required
              minLength={3}
              value={nombre}
              onChange={(e) => setNombre(e.target.value)}
              placeholder="Ej: Distribuidora El Sol"
            />
          </div>
          <div className="flex flex-col gap-1">
            <Label htmlFor="revendedor-rut">RUT (opcional)</Label>
            <Input
              id="revendedor-rut"
              value={rut}
              onChange={(e) => setRut(e.target.value)}
              placeholder="Ej: 76.123.456-7"
            />
          </div>
          <div className="flex flex-col gap-1">
            <Label htmlFor="revendedor-telefono">Teléfono (opcional)</Label>
            <Input
              id="revendedor-telefono"
              value={telefono}
              onChange={(e) => setTelefono(e.target.value)}
              placeholder="Ej: +56 9 1234 5678"
            />
          </div>

          {error && <p className="text-sm text-destructive">⚠ {error}</p>}

          <DialogFooter>
            <DialogClose render={<Button variant="outline" type="button" />}>Cancelar</DialogClose>
            <Button type="submit" disabled={guardando}>
              {guardando ? 'Guardando…' : 'Crear'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}

// Sub-modal de edición de un revendedor. rut/telefono vacíos se mandan como
// null (limpiar el dato); el PUT es parcial así que `activo` no se toca acá.
function ModalEditarRevendedor({ revendedor, onClose, onGuardar }) {
  const [nombre, setNombre] = useState(revendedor.nombre)
  const [rut, setRut] = useState(revendedor.rut ?? '')
  const [telefono, setTelefono] = useState(revendedor.telefono ?? '')
  const [guardando, setGuardando] = useState(false)
  const [error, setError] = useState(null)

  async function submit(e) {
    e.preventDefault()
    const limpio = nombre.trim()
    if (limpio.length < 3) {
      setError('El nombre debe tener al menos 3 caracteres.')
      return
    }
    setGuardando(true)
    setError(null)
    try {
      await onGuardar(revendedor.id, {
        nombre: limpio,
        rut: rut.trim() || null,
        telefono: telefono.trim() || null,
      })
      onClose()
    } catch (err) {
      // 409 si el nombre nuevo choca con otro revendedor
      setError(err.message)
    } finally {
      setGuardando(false)
    }
  }

  return (
    <Dialog open onOpenChange={(a) => { if (!a) onClose() }}>
      <DialogContent>
        <form onSubmit={submit} className="flex flex-col gap-4">
          <DialogHeader>
            <DialogTitle>Editar revendedor</DialogTitle>
            <DialogDescription>ID #{revendedor.id}</DialogDescription>
          </DialogHeader>

          <div className="flex flex-col gap-1">
            <Label htmlFor="editar-rev-nombre">Nombre</Label>
            <Input
              id="editar-rev-nombre"
              required
              minLength={3}
              value={nombre}
              onChange={(e) => setNombre(e.target.value)}
            />
          </div>
          <div className="flex flex-col gap-1">
            <Label htmlFor="editar-rev-rut">RUT (opcional)</Label>
            <Input id="editar-rev-rut" value={rut} onChange={(e) => setRut(e.target.value)} />
          </div>
          <div className="flex flex-col gap-1">
            <Label htmlFor="editar-rev-telefono">Teléfono (opcional)</Label>
            <Input id="editar-rev-telefono" value={telefono} onChange={(e) => setTelefono(e.target.value)} />
          </div>

          {error && <p className="text-sm text-destructive">⚠ {error}</p>}

          <DialogFooter>
            <DialogClose render={<Button variant="outline" type="button" />}>Cancelar</DialogClose>
            <Button type="submit" disabled={guardando}>
              {guardando ? 'Guardando…' : 'Guardar'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}

function VentasRevendedorPage() {
  const { usuario } = useAuth()
  const esAdmin = usuario?.rol === ROLES.ADMIN

  const { productos, refetch: refetchProductos } = useProductos()
  const revendedores = useRevendedores()
  const historial = useVentasRevendedor()
  const form = useVentaRevendedor(productos)

  const [modalRevendedor, setModalRevendedor] = useState(false)

  // Gestión del maestro (solo admin): tabla completa + editar + activar/
  // desactivar + eliminar. El estado de cada sub-modal vive acá, no en el modal.
  const [modalGestion, setModalGestion] = useState(false)
  const [revendedorEditar, setRevendedorEditar] = useState(null)
  const [revendedorEliminar, setRevendedorEliminar] = useState(null)
  const [eliminandoRev, setEliminandoRev] = useState(false)
  const [errorEliminarRev, setErrorEliminarRev] = useState(null) // ApiError completo: trae .status
  const [errorGestion, setErrorGestion] = useState(null)
  const [togglingId, setTogglingId] = useState(null)

  async function toggleActivoRevendedor(r) {
    setErrorGestion(null)
    setTogglingId(r.id)
    try {
      await revendedores.editar(r.id, { activo: !r.activo })
    } catch (err) {
      setErrorGestion(err.message)
    } finally {
      setTogglingId(null)
    }
  }

  async function confirmarEliminarRevendedor() {
    if (!revendedorEliminar) return
    setEliminandoRev(true)
    setErrorEliminarRev(null)
    try {
      await revendedores.eliminar(revendedorEliminar.id)
      setRevendedorEliminar(null)
    } catch (err) {
      // 400 = tiene ventas asociadas → el diálogo ofrece desactivar en su lugar
      setErrorEliminarRev(err)
    } finally {
      setEliminandoRev(false)
    }
  }

  async function desactivarEnVezDeEliminar() {
    if (!revendedorEliminar) return
    setEliminandoRev(true)
    setErrorEliminarRev(null)
    try {
      await revendedores.editar(revendedorEliminar.id, { activo: false })
      setRevendedorEliminar(null)
    } catch (err) {
      setErrorEliminarRev(err)
    } finally {
      setEliminandoRev(false)
    }
  }

  const [idDetalle, setIdDetalle] = useState(null)
  const detalle = useVentaRevendedorDetalle(idDetalle)

  // Eliminación en dos pasos: guardar el id abre el diálogo de confirmación.
  const [ventaAEliminar, setVentaAEliminar] = useState(null)
  const [eliminando, setEliminando] = useState(false)
  const [errorHistorial, setErrorHistorial] = useState(null)
  const [mensajeHistorial, setMensajeHistorial] = useState(null)
  const [errorDescarga, setErrorDescarga] = useState(null)

  async function descargarPdf(id) {
    setErrorDescarga(null)
    try {
      await descargarVentaRevendedorPdf(id)
    } catch (err) {
      setErrorDescarga(err.message)
    }
  }

  async function handleSubmit(e) {
    e.preventDefault()
    const venta = await form.registrar()
    if (venta) {
      // La venta descontó stock: historial y productos quedaron viejos.
      historial.refetch()
      refetchProductos()
    }
  }

  async function confirmarEliminar() {
    if (!ventaAEliminar) return
    setEliminando(true)
    setErrorHistorial(null)
    setMensajeHistorial(null)
    try {
      await historial.eliminar(ventaAEliminar.id)
      refetchProductos()
      setMensajeHistorial('Venta eliminada — stock repuesto.')
      setVentaAEliminar(null)
    } catch (err) {
      setErrorHistorial(err.message)
      setVentaAEliminar(null)
    } finally {
      setEliminando(false)
    }
  }

  return (
    <div className="flex flex-col gap-6">
      {/* ── Formulario de venta ─────────────────────────────────────────── */}
      <Card>
        <CardHeader>
          <CardTitle>Venta a revendedor</CardTitle>
          <CardDescription>
            Los totales son una vista previa — la cifra oficial la calcula el backend al registrar.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit} className="flex flex-col gap-5">
            {/* Cliente */}
            <div className="flex flex-col gap-1">
              <Label>Revendedor</Label>
              <div className="flex flex-col gap-2 sm:flex-row">
                <Select value={form.revendedorId} onValueChange={form.setRevendedorId}>
                  <SelectTrigger className="w-full sm:flex-1">
                    {/* Base UI pinta el value crudo (el id) — se resuelve el label a mano */}
                    <SelectValue>
                      {(id) => {
                        const r = revendedores.activos.find((x) => String(x.id) === id)
                        if (!r) return 'Selecciona un revendedor'
                        return r.rut ? `${r.nombre} — ${r.rut}` : r.nombre
                      }}
                    </SelectValue>
                  </SelectTrigger>
                  <SelectContent>
                    {revendedores.activos.map((r) => (
                      <SelectItem key={r.id} value={String(r.id)}>
                        {r.nombre}{r.rut ? ` — ${r.rut}` : ''}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                {esAdmin && (
                  <div className="flex gap-2">
                    <Button type="button" variant="outline" onClick={() => setModalRevendedor(true)}>
                      <Plus className="h-4 w-4" /> Nuevo revendedor
                    </Button>
                    <Button
                      type="button"
                      variant="outline"
                      aria-label="Gestionar revendedores"
                      onClick={() => setModalGestion(true)}
                    >
                      <Settings2 className="h-4 w-4" /> Gestionar
                    </Button>
                  </div>
                )}
              </div>
              {!revendedores.loading && revendedores.activos.length === 0 && (
                <p className="text-sm text-muted-foreground">
                  No hay revendedores activos. {esAdmin ? 'Crea uno con el botón.' : 'Pide a un admin que cree uno.'}
                </p>
              )}
            </div>

            {/* Líneas de productos */}
            <div className="flex flex-col gap-2">
              <span className="text-sm font-medium">Detalle de productos</span>
              <div className="overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Producto</TableHead>
                      <TableHead>Cantidad</TableHead>
                      <TableHead>Precio/cilindro</TableHead>
                      <TableHead className="text-right">Kilos</TableHead>
                      <TableHead className="text-right">Subtotal</TableHead>
                      <TableHead />
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {form.lineas.map((linea, index) => (
                      <TableRow key={index}>
                        <TableCell>
                          <Select
                            value={linea.producto_id}
                            onValueChange={(v) => form.actualizarLinea(index, 'producto_id', v)}
                          >
                            <SelectTrigger className="w-36">
                              <SelectValue>
                                {() => linea.producto?.formato ?? 'Producto'}
                              </SelectValue>
                            </SelectTrigger>
                            <SelectContent>
                              {productos.map((p) => (
                                <SelectItem key={p.id} value={String(p.id)}>
                                  {p.formato}
                                </SelectItem>
                              ))}
                            </SelectContent>
                          </Select>
                        </TableCell>
                        <TableCell>
                          <Input
                            type="number"
                            min="1"
                            step="1"
                            value={linea.cantidad}
                            onChange={(e) => form.actualizarLinea(index, 'cantidad', e.target.value)}
                            className="w-24"
                          />
                          {linea.producto && (
                            <p className="pt-1 text-xs text-muted-foreground">
                              stock: {linea.producto.stock_actual}
                            </p>
                          )}
                        </TableCell>
                        <TableCell>
                          <Input
                            type="number"
                            min="1"
                            step="1"
                            value={linea.precio_unitario}
                            onChange={(e) => form.actualizarLinea(index, 'precio_unitario', e.target.value)}
                            className="w-28"
                          />
                        </TableCell>
                        <TableCell className="text-right tabular-nums">{linea.kilos} kg</TableCell>
                        <TableCell className="text-right tabular-nums">{formatoCLP(linea.subtotal)}</TableCell>
                        <TableCell className="text-right">
                          <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            aria-label="Quitar línea"
                            onClick={() => form.quitarLinea(index)}
                          >
                            <Trash2 className="h-4 w-4" />
                          </Button>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
              <div>
                <Button type="button" variant="secondary" size="sm" onClick={form.agregarLinea}>
                  <Plus className="h-4 w-4" /> Agregar línea
                </Button>
              </div>
            </div>

            {/* Descuento + observaciones */}
            <div className="grid gap-3 sm:grid-cols-2">
              <div className="flex flex-col gap-1">
                <Label htmlFor="descuento-por-kilo">Descuento ($ por kg)</Label>
                <Input
                  id="descuento-por-kilo"
                  type="number"
                  min="0"
                  step="1"
                  value={form.descuentoPorKilo}
                  onChange={(e) => form.setDescuentoPorKilo(e.target.value)}
                />
              </div>
              <div className="flex flex-col gap-1">
                <Label htmlFor="observaciones-venta">Observaciones (opcional)</Label>
                <Textarea
                  id="observaciones-venta"
                  rows={2}
                  maxLength={500}
                  value={form.observaciones}
                  onChange={(e) => form.setObservaciones(e.target.value)}
                />
              </div>
            </div>

            {/* Resumen en tiempo real */}
            <div className="rounded-lg border bg-muted/40 p-4">
              <div className="flex flex-col gap-1 text-sm">
                <div className="flex justify-between"><span>Total kilos</span><span className="tabular-nums">{form.totales.totalKilos} kg</span></div>
                <div className="flex justify-between"><span>Subtotal (bruto)</span><span className="tabular-nums">{formatoCLP(form.totales.subtotal)}</span></div>
                <div className="flex justify-between">
                  <span>Descuento</span>
                  <span className={`tabular-nums ${form.totales.descuentoInvalido ? 'text-destructive' : ''}`}>
                    (-) {formatoCLP(form.totales.descuento)}
                  </span>
                </div>
                <div className="flex justify-between border-t pt-1 font-semibold">
                  <span>Total a pagar</span>
                  <span className="tabular-nums">{formatoCLP(form.totales.totalBruto)}</span>
                </div>
                <div className="flex justify-between text-muted-foreground"><span>Neto</span><span className="tabular-nums">{formatoCLP(form.totales.neto)}</span></div>
                <div className="flex justify-between text-muted-foreground"><span>IVA (19%)</span><span className="tabular-nums">{formatoCLP(form.totales.iva)}</span></div>
              </div>
              {form.totales.descuentoInvalido && (
                <p className="pt-2 text-sm text-destructive">
                  ⚠ El descuento no puede ser igual o mayor al subtotal.
                </p>
              )}
            </div>

            {form.error && <p className="text-sm text-destructive">⚠ {form.error}</p>}

            <div className="flex justify-end">
              <Button type="submit" disabled={form.enviando || form.totales.descuentoInvalido}>
                {form.enviando ? 'Registrando…' : 'Registrar venta'}
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>

      {/* ── Historial ───────────────────────────────────────────────────── */}
      <Card>
        <CardHeader>
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <CardTitle>Historial de ventas</CardTitle>
              <CardDescription>Ventas a revendedor, recientes primero</CardDescription>
            </div>
            <Button
              variant="outline"
              size="sm"
              onClick={historial.refetch}
              disabled={historial.loading}
            >
              <RefreshCw className="h-4 w-4" /> Refrescar
            </Button>
          </div>
        </CardHeader>
        <CardContent>
          {mensajeHistorial && <p className="pb-3 text-sm text-green-600">✓ {mensajeHistorial}</p>}
          {errorHistorial && <p className="pb-3 text-sm text-destructive">⚠ {errorHistorial}</p>}
          {errorDescarga && <p className="pb-3 text-sm text-destructive">⚠ {errorDescarga}</p>}

          {historial.loading && (
            <p className="py-8 text-center text-muted-foreground">Cargando ventas…</p>
          )}
          {!historial.loading && historial.error && (
            <div className="flex flex-col items-center gap-3 py-8">
              <p className="text-destructive">⚠ {historial.error.message}</p>
              <Button variant="secondary" onClick={historial.refetch}>Reintentar</Button>
            </div>
          )}
          {!historial.loading && !historial.error && historial.ventas.length === 0 && (
            <p className="py-8 text-center text-muted-foreground">No hay ventas registradas todavía.</p>
          )}
          {!historial.loading && !historial.error && historial.ventas.length > 0 && (
            <>
              <div className="overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Fecha</TableHead>
                      <TableHead>Revendedor</TableHead>
                      <TableHead className="text-right">Kg</TableHead>
                      <TableHead className="text-right">Descuento</TableHead>
                      <TableHead className="text-right">Total bruto</TableHead>
                      <TableHead className="text-right">Acciones</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {historial.ventas.map((v) => (
                      <TableRow key={v.id}>
                        <TableCell>{formatoFecha(v.fecha)}</TableCell>
                        <TableCell className="font-medium">{v.revendedor}</TableCell>
                        <TableCell className="text-right tabular-nums">{v.total_kg}</TableCell>
                        <TableCell className="text-right tabular-nums">{formatoCLP(v.descuento_total)}</TableCell>
                        <TableCell className="text-right font-medium tabular-nums">{formatoCLP(v.total_bruto)}</TableCell>
                        <TableCell className="text-right">
                          <div className="flex justify-end gap-2">
                            <Button variant="outline" size="sm" onClick={() => setIdDetalle(v.id)}>
                              Ver detalle
                            </Button>
                            <Button
                              variant="outline"
                              size="sm"
                              aria-label="Descargar PDF"
                              onClick={() => descargarPdf(v.id)}
                            >
                              <FileDown className="h-4 w-4" />
                            </Button>
                            <Button
                              variant="outline"
                              size="sm"
                              aria-label="Eliminar venta"
                              onClick={() => setVentaAEliminar(v)}
                            >
                              <Trash2 className="h-4 w-4" />
                            </Button>
                          </div>
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
              <Pagination
                page={historial.page}
                totalPages={historial.totalPages}
                onPageChange={historial.setPage}
                disabled={historial.loading}
              />
            </>
          )}
        </CardContent>
      </Card>

      {/* Modal alta de revendedor (solo admin) */}
      <ModalNuevoRevendedor
        abierto={modalRevendedor}
        onClose={() => setModalRevendedor(false)}
        onCrear={revendedores.crear}
      />

      {/* Gestión del maestro de revendedores (solo admin) */}
      <Dialog open={modalGestion} onOpenChange={(a) => { if (!a) { setModalGestion(false); setErrorGestion(null) } }}>
        <DialogContent className="sm:max-w-2xl">
          <DialogHeader>
            <DialogTitle>Gestionar revendedores</DialogTitle>
            <DialogDescription>
              Desactivar saca al revendedor del selector de venta sin borrar su historial.
            </DialogDescription>
          </DialogHeader>

          {revendedores.loading && (
            <p className="py-4 text-center text-sm text-muted-foreground">Cargando…</p>
          )}
          {!revendedores.loading && revendedores.revendedores.length === 0 && (
            <p className="py-4 text-center text-sm text-muted-foreground">No hay revendedores registrados.</p>
          )}
          {!revendedores.loading && revendedores.revendedores.length > 0 && (
            <div className="max-h-[55vh] overflow-y-auto overflow-x-auto">
              <Table>
                <TableHeader>
                  <TableRow>
                    <TableHead>Nombre</TableHead>
                    <TableHead>RUT</TableHead>
                    <TableHead>Teléfono</TableHead>
                    <TableHead>Estado</TableHead>
                    <TableHead className="text-right">Acciones</TableHead>
                  </TableRow>
                </TableHeader>
                <TableBody>
                  {revendedores.revendedores.map((r) => (
                    <TableRow key={r.id}>
                      <TableCell className="font-medium">{r.nombre}</TableCell>
                      <TableCell>{r.rut || '—'}</TableCell>
                      <TableCell>{r.telefono || '—'}</TableCell>
                      <TableCell>
                        <div className="flex items-center gap-2">
                          <Switch
                            checked={r.activo}
                            disabled={togglingId === r.id}
                            onCheckedChange={() => toggleActivoRevendedor(r)}
                            aria-label={r.activo ? 'Desactivar' : 'Activar'}
                          />
                          <Badge variant={r.activo ? 'default' : 'outline'}>
                            {r.activo ? 'activo' : 'inactivo'}
                          </Badge>
                        </div>
                      </TableCell>
                      <TableCell className="text-right">
                        <div className="flex justify-end gap-2">
                          <Button
                            variant="outline"
                            size="sm"
                            aria-label="Editar revendedor"
                            onClick={() => setRevendedorEditar(r)}
                          >
                            <Pencil className="h-4 w-4" />
                          </Button>
                          <Button
                            variant="outline"
                            size="sm"
                            aria-label="Eliminar revendedor"
                            onClick={() => { setErrorEliminarRev(null); setRevendedorEliminar(r) }}
                          >
                            <Trash2 className="h-4 w-4" />
                          </Button>
                        </div>
                      </TableCell>
                    </TableRow>
                  ))}
                </TableBody>
              </Table>
            </div>
          )}

          {errorGestion && <p className="text-sm text-destructive">⚠ {errorGestion}</p>}

          <DialogFooter>
            <DialogClose render={<Button variant="outline" type="button" />}>Cerrar</DialogClose>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Sub-modal editar revendedor */}
      {revendedorEditar && (
        <ModalEditarRevendedor
          revendedor={revendedorEditar}
          onClose={() => setRevendedorEditar(null)}
          onGuardar={revendedores.editar}
        />
      )}

      {/* Confirmación de borrado de revendedor. Si el backend responde 400
          (tiene ventas asociadas), se muestra el detail y se ofrece la
          alternativa que él mismo sugiere: desactivarlo. */}
      <Dialog open={!!revendedorEliminar} onOpenChange={(a) => { if (!a) setRevendedorEliminar(null) }}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>¿Eliminar revendedor?</DialogTitle>
            <DialogDescription>
              Se eliminará definitivamente a {revendedorEliminar?.nombre}. Solo es posible si no
              tiene ventas asociadas; si las tiene, conviene desactivarlo.
            </DialogDescription>
          </DialogHeader>

          {errorEliminarRev && (
            <p className="text-sm text-destructive">⚠ {errorEliminarRev.message}</p>
          )}

          <DialogFooter>
            <DialogClose render={<Button variant="outline" type="button" />}>Cancelar</DialogClose>
            {errorEliminarRev?.status === 400 && (
              <Button
                type="button"
                variant="secondary"
                onClick={desactivarEnVezDeEliminar}
                disabled={eliminandoRev || !revendedorEliminar?.activo}
              >
                {revendedorEliminar?.activo ? 'Desactivar en su lugar' : 'Ya está inactivo'}
              </Button>
            )}
            <Button
              variant="destructive"
              onClick={confirmarEliminarRevendedor}
              disabled={eliminandoRev}
            >
              {eliminandoRev ? 'Procesando…' : 'Eliminar'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Modal detalle de venta */}
      <Dialog open={!!idDetalle} onOpenChange={(a) => { if (!a) setIdDetalle(null) }}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>Venta a {detalle.venta?.revendedor}</DialogTitle>
            <DialogDescription>{formatoFecha(detalle.venta?.fecha)}</DialogDescription>
          </DialogHeader>
          {detalle.loading && <p className="text-sm text-muted-foreground">Cargando…</p>}
          {!detalle.loading && detalle.error && (
            <p className="text-sm text-destructive">⚠ {detalle.error.message}</p>
          )}
          {!detalle.loading && detalle.venta && <DesgloseVenta venta={detalle.venta} />}
          {errorDescarga && <p className="text-sm text-destructive">⚠ {errorDescarga}</p>}
          <DialogFooter>
            <DialogClose render={<Button variant="outline" type="button" />}>Cerrar</DialogClose>
            {idDetalle && (
              <Button type="button" onClick={() => descargarPdf(idDetalle)}>
                <FileDown className="h-4 w-4" /> Descargar PDF
              </Button>
            )}
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Confirmación de eliminación: borrado definitivo, no anulación */}
      <Dialog open={!!ventaAEliminar} onOpenChange={(a) => { if (!a) setVentaAEliminar(null) }}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>¿Eliminar venta?</DialogTitle>
            <DialogDescription>
              Se eliminará definitivamente la venta a {ventaAEliminar?.revendedor} del{' '}
              {formatoFecha(ventaAEliminar?.fecha)} por {formatoCLP(ventaAEliminar?.total_bruto)} y
              se repondrá el stock. Esta acción no se puede deshacer.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <DialogClose render={<Button variant="outline" type="button" />}>Cancelar</DialogClose>
            <Button variant="destructive" onClick={confirmarEliminar} disabled={eliminando}>
              {eliminando ? 'Eliminando…' : 'Eliminar y reponer stock'}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Resumen oficial tras registrar (respuesta del backend) */}
      <Dialog open={!!form.resultado} onOpenChange={(a) => { if (!a) form.limpiarResultado() }}>
        <DialogContent className="sm:max-w-lg">
          <DialogHeader>
            <DialogTitle>Venta registrada — {form.resultado?.revendedor}</DialogTitle>
            <DialogDescription>{formatoFecha(form.resultado?.fecha)}</DialogDescription>
          </DialogHeader>
          {form.resultado && <DesgloseVenta venta={form.resultado} />}
          <DialogFooter>
            <DialogClose render={<Button type="button" />}>Cerrar</DialogClose>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  )
}

export default VentasRevendedorPage
