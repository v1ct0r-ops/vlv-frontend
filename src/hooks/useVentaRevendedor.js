// ─────────────────────────────────────────────────────────────────────────────
// CAPA 3: CUSTOM HOOK — formulario de venta a revendedor.
// Aísla TODO el estado del formulario (revendedor, líneas, descuento por kilo,
// observaciones), los totales derivados en tiempo real y el envío.
//
// Los totales de acá son un PREVIEW para que el operador vea lo que va a
// cobrar; el backend recalcula al recibir el POST y su respuesta (201) es la
// cifra oficial que se muestra en el resumen final.
//
// Recibe `productos` (del useProductos de la página) porque los kilos salen
// de kg_por_unidad de cada producto — nunca hardcodeados ("gruas" pesa 15 kg,
// no lo que sugiere el nombre del formato.)
// ─────────────────────────────────────────────────────────────────────────────

import { useCallback, useMemo, useState } from 'react'
import { crearVentaRevendedor } from '@/api/revendedores'

// IVA chileno. Los precios YA lo incluyen: el desglose parte del bruto
// (neto = bruto / 1.19 redondeado) — nunca neto * 1.19.
const FACTOR_IVA = 1.19

function lineaVacia() {
  return { producto_id: '', cantidad: '', precio_unitario: '' }
}

export function useVentaRevendedor(productos) {
  const [revendedorId, setRevendedorId] = useState('')
  const [descuentoPorKilo, setDescuentoPorKilo] = useState('0')
  const [lineas, setLineas] = useState([lineaVacia()])
  const [observaciones, setObservaciones] = useState('')
  const [enviando, setEnviando] = useState(false)
  const [error, setError] = useState(null) // string listo para mostrar (detail del 400 incluido)
  const [resultado, setResultado] = useState(null) // respuesta 201: la cifra oficial

  const porId = useMemo(() => {
    const mapa = new Map()
    productos.forEach((p) => mapa.set(p.id, p))
    return mapa
  }, [productos])

  // ── Manejo de líneas ───────────────────────────────────────────────────────

  const agregarLinea = useCallback(() => {
    setLineas((prev) => [...prev, lineaVacia()])
  }, [])

  // Mínimo 1 línea: la última no se quita, se limpia.
  const quitarLinea = useCallback((index) => {
    setLineas((prev) =>
      prev.length > 1 ? prev.filter((_, i) => i !== index) : [lineaVacia()]
    )
  }, [])

  const actualizarLinea = useCallback((index, campo, valor) => {
    setLineas((prev) => {
      const copia = [...prev]
      copia[index] = { ...copia[index], [campo]: valor }
      // Al elegir producto se autocompleta el precio de lista (negociable:
      // el input queda editable).
      if (campo === 'producto_id') {
        const producto = porId.get(Number(valor))
        copia[index].precio_unitario = producto ? String(producto.precio_venta) : ''
      }
      return copia
    })
  }, [porId])

  // ── Totales derivados (preview en vivo) ────────────────────────────────────

  // Cada línea sale enriquecida con { producto, kilos, subtotal } para que la
  // tabla pinte las columnas calculadas sin repetir esta aritmética.
  const lineasCalculadas = useMemo(
    () =>
      lineas.map((linea) => {
        const producto = porId.get(Number(linea.producto_id)) ?? null
        const cantidad = Number(linea.cantidad) || 0
        const precio = Number(linea.precio_unitario) || 0
        return {
          ...linea,
          producto,
          kilos: producto ? cantidad * producto.kg_por_unidad : 0,
          subtotal: cantidad * precio,
        }
      }),
    [lineas, porId]
  )

  const totales = useMemo(() => {
    const totalKilos = lineasCalculadas.reduce((acc, l) => acc + l.kilos, 0)
    const subtotal = lineasCalculadas.reduce((acc, l) => acc + l.subtotal, 0)
    const descuento = totalKilos * (Number(descuentoPorKilo) || 0)
    const totalBruto = subtotal - descuento
    const neto = Math.round(totalBruto / FACTOR_IVA)
    return {
      totalKilos,
      subtotal,
      descuento,
      totalBruto,
      neto,
      iva: totalBruto - neto,
      // Misma regla que el backend: el descuento no puede comerse el subtotal.
      descuentoInvalido: subtotal > 0 && descuento >= subtotal,
    }
  }, [lineasCalculadas, descuentoPorKilo])

  // ── Validación + envío ─────────────────────────────────────────────────────

  function validar() {
    if (!revendedorId) return 'Selecciona un revendedor.'
    const validas = lineas.filter((l) => l.producto_id !== '')
    if (validas.length === 0) return 'Agrega al menos una línea con producto.'
    for (const l of validas) {
      const cantidad = Number(l.cantidad)
      const precio = Number(l.precio_unitario)
      if (!Number.isInteger(cantidad) || cantidad <= 0)
        return 'Cada línea necesita una cantidad entera mayor a 0.'
      if (!Number.isInteger(precio) || precio <= 0)
        return 'Cada línea necesita un precio entero mayor a 0.'
    }
    const descuento = Number(descuentoPorKilo)
    if (!Number.isInteger(descuento) || descuento < 0)
      return 'El descuento por kilo debe ser un entero mayor o igual a 0.'
    if (totales.descuentoInvalido)
      return 'El descuento no puede ser igual o mayor al subtotal.'
    if (observaciones.length > 500)
      return 'Las observaciones no pueden superar 500 caracteres.'
    return null
  }

  const reset = useCallback(() => {
    setRevendedorId('')
    setDescuentoPorKilo('0')
    setLineas([lineaVacia()])
    setObservaciones('')
    setError(null)
  }, [])

  // Devuelve la venta creada si todo salió bien, o null si algo la frenó
  // (validación local o error de la API); el motivo queda en `error`.
  const registrar = useCallback(async () => {
    const errorLocal = validar()
    if (errorLocal) {
      setError(errorLocal)
      return null
    }
    setEnviando(true)
    setError(null)
    try {
      const venta = await crearVentaRevendedor({
        revendedor_id: Number(revendedorId),
        descuento_por_kilo: Number(descuentoPorKilo) || 0,
        lineas: lineas
          .filter((l) => l.producto_id !== '')
          .map((l) => ({
            producto_id: Number(l.producto_id),
            cantidad: Number(l.cantidad),
            precio_unitario: Number(l.precio_unitario),
          })),
        observaciones: observaciones.trim() || undefined,
      })
      setResultado(venta)
      reset()
      return venta
    } catch (err) {
      // Errores de negocio (stock insuficiente, revendedor inactivo, descuento
      // excesivo) llegan como 400 con detail: se muestra tal cual.
      setError(err.message)
      return null
    } finally {
      setEnviando(false)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [revendedorId, descuentoPorKilo, lineas, observaciones, totales, reset])

  const limpiarResultado = useCallback(() => setResultado(null), [])

  return {
    // estado del formulario
    revendedorId, setRevendedorId,
    descuentoPorKilo, setDescuentoPorKilo,
    observaciones, setObservaciones,
    lineas: lineasCalculadas,
    agregarLinea, quitarLinea, actualizarLinea,
    // derivados + operación
    totales,
    registrar, enviando, error, setError,
    resultado, limpiarResultado,
    reset,
  }
}
