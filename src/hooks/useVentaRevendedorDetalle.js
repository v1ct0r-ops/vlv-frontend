// ─────────────────────────────────────────────────────────────────────────────
// CAPA 3: CUSTOM HOOK — detalle de UNA venta a revendedor, bajo demanda.
// id null = modal cerrado → no se pide nada y se limpia el dato anterior.
// ─────────────────────────────────────────────────────────────────────────────

import { useCallback, useEffect, useState } from 'react'
import { getVentaRevendedor } from '@/api/revendedores'

export function useVentaRevendedorDetalle(id) {
  const [venta, setVenta] = useState(null)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState(null)

  const refetch = useCallback(async () => {
    if (id == null) {
      setVenta(null)
      return
    }
    setLoading(true)
    setError(null)
    try {
      const data = await getVentaRevendedor(id)
      setVenta(data)
    } catch (err) {
      setError(err)
    } finally {
      setLoading(false)
    }
  }, [id])

  useEffect(() => {
    refetch()
  }, [refetch])

  return { venta, loading, error, refetch }
}
