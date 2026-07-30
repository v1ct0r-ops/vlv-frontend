// ─────────────────────────────────────────────────────────────────────────────
// CAPA 3: CUSTOM HOOK — maestro de revendedores (lista + CRUD admin).
// La lista trae activos e inactivos; `activos` sale derivado para el selector
// de venta (a un revendedor inactivo no se le puede vender: el backend lo
// rechaza con 400).
// ─────────────────────────────────────────────────────────────────────────────

import { useCallback, useEffect, useMemo, useState } from 'react'
import {
  getRevendedores,
  crearRevendedor,
  editarRevendedor,
  eliminarRevendedor,
} from '@/api/revendedores'

export function useRevendedores() {
  const [revendedores, setRevendedores] = useState([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState(null)

  const refetch = useCallback(async () => {
    setLoading(true)
    setError(null)
    try {
      const data = await getRevendedores()
      setRevendedores(data)
    } catch (err) {
      setError(err)
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    refetch()
  }, [refetch])

  const activos = useMemo(() => revendedores.filter((r) => r.activo), [revendedores])

  // Las mutaciones NO capturan el error: la página lo necesita para mostrar
  // el detail del backend (409 nombre duplicado, 400 con ventas asociadas).
  const crear = useCallback(async (datos) => {
    const nuevo = await crearRevendedor(datos)
    await refetch()
    return nuevo
  }, [refetch])

  const editar = useCallback(async (id, cambios) => {
    await editarRevendedor(id, cambios)
    await refetch()
  }, [refetch])

  const eliminar = useCallback(async (id) => {
    await eliminarRevendedor(id)
    await refetch()
  }, [refetch])

  return { revendedores, activos, loading, error, refetch, crear, editar, eliminar }
}
