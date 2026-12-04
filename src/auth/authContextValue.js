// Objeto Context de la sesión, aislado en su propio módulo (sin componentes).
// Lo comparten AuthProvider (AuthContext.jsx) y el hook useAuth (useAuth.js).
// Separado así para que Fast Refresh funcione: un archivo .jsx que exporta
// componentes no debe exportar también hooks/constantes.
import { createContext } from 'react'

export const AuthContext = createContext(null)
