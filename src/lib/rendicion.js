// ─────────────────────────────────────────────────────────────────────────────
// ESTIMACIÓN DE RENDICIÓN — solo para la VISTA PREVIA (boleta en vivo).
// Espejo de vlv-backend/services/rendicion_service.py. La cifra OFICIAL siempre
// es la que devuelve el backend al rendir; esto existe para que el operador vea
// el efecto de cada dato mientras escribe. Si cambia la regla en el backend,
// actualizar acá también.
//
//   comisión bruta = Σ cantidad × comision_unitaria
//   comisión neta  = max(bruta − Σ vales × descuento_vale, 0)
//   efectivo       = ventas − tarjetas − bencina − descuentos − vales
//                    − (comisión neta, solo si se paga hoy)
//
// Función pura: recibe el borrador del formulario (strings) y el mapa de
// productos por id; devuelve números listos para pintar.
// ─────────────────────────────────────────────────────────────────────────────

const num = (v) => Number(v) || 0

export function estimarRendicion({ ventas, vales, tarjetas, descuentos, bencina, comisionPagada }, productosPorId) {
  const lineasVenta = ventas
    .filter((v) => num(v.cantidad) > 0)
    .map((v) => {
      const p = productosPorId.get(v.producto_id)
      const cantidad = num(v.cantidad)
      return {
        producto_id: v.producto_id,
        formato: v.formato,
        cantidad,
        precio: num(v.precio_unitario),
        subtotal: cantidad * num(v.precio_unitario),
        kg: cantidad * num(p?.kg_por_unidad),
        comision: cantidad * num(p?.comision_unitaria),
      }
    })

  const lineasVale = vales
    .filter((v) => num(v.cantidad) > 0)
    .map((v) => {
      const cantidad = num(v.cantidad)
      return {
        producto_id: v.producto_id,
        formato: v.formato,
        cantidad,
        monto: cantidad * num(v.precio_venta),
        descuento: cantidad * num(v.descuento_vale),
      }
    })

  const suma = (lista, campo) => lista.reduce((acc, x) => acc + num(x[campo]), 0)

  const totalVentas = suma(lineasVenta, 'subtotal')
  const totalKg = suma(lineasVenta, 'kg')
  const comisionBruta = suma(lineasVenta, 'comision')
  const totalVales = suma(lineasVale, 'monto')
  const totalDescuentoVales = suma(lineasVale, 'descuento')
  const totalTarjetas = suma(tarjetas, 'monto')
  const totalDescuentos = suma(descuentos, 'monto')
  const totalBencina = num(bencina)
  const comisionNeta = Math.max(comisionBruta - totalDescuentoVales, 0)

  let efectivo = totalVentas - totalTarjetas - totalBencina - totalDescuentos - totalVales
  if (comisionPagada) efectivo -= comisionNeta

  return {
    lineasVenta,
    lineasVale,
    totalVentas,
    totalKg,
    comisionBruta,
    comisionNeta,
    totalVales,
    totalDescuentoVales,
    totalTarjetas,
    totalDescuentos,
    totalBencina,
    efectivo,
  }
}
