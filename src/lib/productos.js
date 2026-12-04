// ─────────────────────────────────────────────────────────────────────────────
// Los 5 formatos son la regla central del negocio, pero sus `id` son de BD
// y NO se pueden fijar en el código (cambian si se recrea la base). Esta
// utilidad construye un mapa formato → producto a partir de un
// `GET /productos/` ya cargado, para que los formularios (factura, recepción,
// venta) siempre resuelvan el id correcto.
// ─────────────────────────────────────────────────────────────────────────────

// Orden fijo en el que se muestran los formatos en tablas y formularios.
export const ORDEN_FORMATOS = ['5kg', '11kg', '15kg', '45kg', 'gruas']

// Formatos que admiten vales de gas (medio de pago). Regla del contrato:
// solo 11/15/45; cualquier otro formato el backend lo rechaza con 400.
export const FORMATOS_VALE = ['11kg', '15kg', '45kg']

// Fuente única para no repartir la lista por el código.
export function admiteVale(formato) {
  return FORMATOS_VALE.includes(formato)
}

// Productos que admiten vales, en el orden de FORMATOS_VALE (si el backend no
// devolviera alguno, simplemente no aparece).
export function productosVale(productos) {
  const mapa = mapaPorFormato(productos)
  return FORMATOS_VALE.map((formato) => mapa.get(formato)).filter(Boolean)
}

export function mapaPorFormato(productos) {
  const mapa = new Map()
  for (const p of productos) mapa.set(p.formato, p)
  return mapa
}

// Devuelve los productos ordenados según ORDEN_FORMATOS (si faltara alguno
// en la respuesta del backend, simplemente no aparece en la lista).
export function productosOrdenados(productos) {
  const mapa = mapaPorFormato(productos)
  return ORDEN_FORMATOS.map((formato) => mapa.get(formato)).filter(Boolean)
}

// ─────────────────────────────────────────────────────────────────────────────
// FÓRMULA DE PRECIO — fuente única de verdad en el front.
// Regla de negocio: precio_venta = compra + ganancia, REDONDEADO HACIA ARRIBA
// a la centena (205 → 300, 550 → 600, 600 → 600). Así el chofer cobra siempre
// montos cerrados. El precio de venta NO se edita a mano: siempre sale de acá
// y se envía explícito al backend (que sin él guardaría la suma sin redondear).
//
// `Number(x) || 0`: los inputs de un formulario siempre son strings, y un campo
// vacío ('') o a medio escribir ('-') da NaN. NaN contamina toda suma. Lo
// colapsamos a 0 para que el precio mostrado nunca sea "NaN".
// ─────────────────────────────────────────────────────────────────────────────
export const PASO_REDONDEO = 100

export function redondearPrecio(valor) {
  const n = Number(valor) || 0
  if (n <= 0) return 0
  return Math.ceil(n / PASO_REDONDEO) * PASO_REDONDEO
}

// Suma cruda compra + ganancia (sin redondear). Útil para mostrar de dónde
// sale el precio cuando el redondeo lo sube.
export function sumarPrecio(precioCompra, ganancia) {
  return (Number(precioCompra) || 0) + (Number(ganancia) || 0)
}

export function calcularPrecioVenta(precioCompra, ganancia) {
  return redondearPrecio(sumarPrecio(precioCompra, ganancia))
}
