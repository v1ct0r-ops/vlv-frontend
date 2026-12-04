import { Navigate, Route, Routes } from 'react-router-dom'
import AppShell from '@/components/shell/AppShell'
import ProductosPage from '@/pages/ProductosPage'
import FacturasPage from '@/pages/FacturasPage'
import RendicionesPage from '@/pages/RendicionesPage'
import MovimientosPage from '@/pages/MovimientosPage'
import VentasRevendedorPage from '@/pages/VentasRevendedorPage'
import ChoferPreciosPage from '@/pages/ChoferPreciosPage'
import ChoferesPage from '@/pages/ChoferesPage'
import LoginPage from '@/pages/LoginPage'
import ProtectedRoute from '@/auth/ProtectedRoute'
import { useAuth } from '@/auth/useAuth'
import { ROLES, ROLES_BACKOFFICE, ROLES_ADMIN, rutaInicial } from '@/auth/roles'

// Las rutas privadas comparten el shell (sidebar de consola) y van todas detrás del gate de sesión.
// Cada ruta declara qué roles la pueden ver; "/" y "*" mandan a la home del rol.
function AppPrivada() {
  const { usuario } = useAuth() // garantizado no-null: estamos dentro del gate de auth

  return (
    <AppShell>
      <Routes>
        <Route path="/" element={<Navigate to={rutaInicial(usuario.rol)} replace />} />

        {/* Back-office: admin + operador */}
        <Route path="/productos" element={<ProtectedRoute rolesPermitidos={ROLES_BACKOFFICE}><ProductosPage /></ProtectedRoute>} />
        <Route path="/facturas" element={<ProtectedRoute rolesPermitidos={ROLES_BACKOFFICE}><FacturasPage /></ProtectedRoute>} />
        <Route path="/rendiciones" element={<ProtectedRoute rolesPermitidos={ROLES_BACKOFFICE}><RendicionesPage /></ProtectedRoute>} />
        <Route path="/movimientos" element={<ProtectedRoute rolesPermitidos={ROLES_BACKOFFICE}><MovimientosPage /></ProtectedRoute>} />
        <Route path="/ventas-revendedor" element={<ProtectedRoute rolesPermitidos={ROLES_BACKOFFICE}><VentasRevendedorPage /></ProtectedRoute>} />

        {/* Gestión de cuentas: solo admin */}
        <Route path="/choferes" element={<ProtectedRoute rolesPermitidos={ROLES_ADMIN}><ChoferesPage /></ProtectedRoute>} />

        {/* Chofer (admin también, útil para soporte) */}
        <Route path="/chofer/precios" element={<ProtectedRoute rolesPermitidos={[ROLES.CHOFER, ROLES.ADMIN]}><ChoferPreciosPage /></ProtectedRoute>} />

        <Route path="*" element={<Navigate to={rutaInicial(usuario.rol)} replace />} />
      </Routes>
    </AppShell>
  )
}

function App() {
  return (
    <Routes>
      {/* Pública */}
      <Route path="/login" element={<LoginPage />} />
      {/* Todo lo demás: protegido */}
      <Route
        path="/*"
        element={
          <ProtectedRoute>
            <AppPrivada />
          </ProtectedRoute>
        }
      />
    </Routes>
  )
}

export default App
