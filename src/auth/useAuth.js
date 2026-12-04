// Hook de consumo de la sesión. Falla ruidoso si se usa fuera del provider:
// error de programación, mejor explotar en desarrollo que devolver undefined.
import { useContext } from 'react'
import { AuthContext } from './authContextValue'

export function useAuth() {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuth debe usarse dentro de <AuthProvider>')
  return ctx
}
