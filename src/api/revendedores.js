
import { api, download } from './client'

// ── Revendedores (maestro) ───────────────────────────────────────────────────

// GET /revendedores/ → [{ id, nombre, rut, telefono, activo, empresa_id }]
export function getRevendedores() {
  return api.get('/revendedores/')
}

// POST /revendedores/ { nombre, rut?, telefono? } → 201 (409 si nombre repetido)
export function crearRevendedor(datos) {
  return api.post('/revendedores/', datos)
}

// PUT /revendedores/{id} parcial { nombre?, rut?, telefono?, activo? }.
// activo:false = baja lógica (el revendedor deja de aparecer para vender).
export function editarRevendedor(id, cambios) {
  return api.put(`/revendedores/${id}`, cambios)
}

// DELETE /revendedores/{id} → 400 si tiene ventas asociadas (desactivar en vez de borrar)
export function eliminarRevendedor(id) {
  return api.delete(`/revendedores/${id}`)
}

// ── Ventas a revendedor ──────────────────────────────────────────────────────

// POST /ventas-revendedor/ → 201 con el documento completo calculado por el
// backend (lineas con kg/subtotal, total_kg, descuento_total, neto, iva…).
// { revendedor_id, descuento_por_kilo, lineas: [{producto_id, cantidad, precio_unitario}], observaciones? }
export function crearVentaRevendedor(datos) {
  return api.post('/ventas-revendedor/', datos)
}

// GET /ventas-revendedor/?page=N → Pagina<VentaResumen> (10 por página)
export function getVentasRevendedor(page = 1) {
  return api.get(`/ventas-revendedor/?page=${page}`)
}

// GET /ventas-revendedor/{id} → detalle completo (mismo shape que el 201)
export function getVentaRevendedor(id) {
  return api.get(`/ventas-revendedor/${id}`)
}

// DELETE /ventas-revendedor/{id} → borrado DEFINITIVO + repone stock.
// La UI debe pedir confirmación antes de llamar acá.
export function eliminarVentaRevendedor(id) {
  return api.delete(`/ventas-revendedor/${id}`)
}

// GET /ventas-revendedor/{id}/pdf → 200 application/pdf. El nombre final lo
// decide el Content-Disposition del backend (venta_revendedor_{id}_{nombre}.pdf);
// el segundo argumento es solo el fallback si el header no llega.
export function descargarVentaRevendedorPdf(id) {
  return download(`/ventas-revendedor/${id}/pdf`, `venta_revendedor_${id}.pdf`)
}
