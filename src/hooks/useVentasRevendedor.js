// ─────────────────────────────────────────────────────────────────────────────
// CAPA 3: CUSTOM HOOK — historial paginado de ventas a revendedor + eliminar.
// Mismo esquema que useFacturas: el backend pagina de a 10; acá solo vive
// `page`, el resto (total, total_pages) llega en la respuesta.
// ─────────────────────────────────────────────────────────────────────────────

import { useCallback, useEffect, useState } from 'react'
import { getVentasRevendedor, eliminarVentaRevendedor } from '@/api/revendedores'

export function useVentasRevendedor() {
  const [page, setPage] = useState(1)
  const [pagina, setPagina] = useState(null) // Pagina<VentaResumen> completa
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)

  const refetch = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const data = await getVentasRevendedor(page)
      setPagina(data)
    } catch (err) {
      setError(err)
    } finally {
      setLoading(false)
    }
  }, [page])

  useEffect(() => {
    refetch()
  }, [refetch])

  // DELETE definitivo (repone stock). La confirmación es responsabilidad de la
  // página; el error tampoco se captura acá para poder mostrar el detail.
  const eliminar = useCallback(async (id) => {
    await eliminarVentaRevendedor(id)
    await refetch()
  }, [refetch])

  return {
    ventas: pagina?.items ?? [],
    total: pagina?.total ?? 0,
    page,
    totalPages: pagina?.total_pages ?? 1,
    setPage,
    loading,
    error,
    refetch,
    eliminar,
  }
}
