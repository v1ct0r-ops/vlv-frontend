// ─────────────────────────────────────────────────────────────────────────────
// SHELL PRIVADO — "consola de despacho".
// Reemplaza al antiguo Header horizontal. Estructura:
//   - ≥ lg: sidebar fijo en tinta oscura (continúa la estética del login) con
//     los módulos agrupados por área, reloj de turno, enlace API y usuario.
//   - < lg: topbar oscura + drawer lateral animado con el mismo contenido.
// El contenido vive sobre un "lienzo" claro con retícula de puntos.
// La nav sale de lib/navegacion.js (misma fuente que los PageHeader).
// ─────────────────────────────────────────────────────────────────────────────

import { useEffect, useState } from 'react'
import { NavLink, useLocation, useNavigate } from 'react-router-dom'
import { AnimatePresence, motion } from 'motion/react'
import { LogOut, Menu, X } from 'lucide-react'
import { useAuth } from '@/auth/useAuth'
import { navParaRol } from '@/lib/navegacion'
import HealthCheck from '@/components/HealthCheck'
import Marca from '@/components/brand/Marca'
import { cn } from '@/lib/utils'

// "Juan Pérez Soto" → "JP"
function iniciales(nombre = '') {
  return nombre
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase())
    .join('')
}

// Reloj de turno: fecha + hora local, se refresca cada 30 s (no hace falta más).
const fmtTurno = new Intl.DateTimeFormat('es-CL', {
  weekday: 'short',
  day: '2-digit',
  month: 'short',
  hour: '2-digit',
  minute: '2-digit',
})
function RelojTurno() {
  const [ahora, setAhora] = useState(() => new Date())
  useEffect(() => {
    const t = setInterval(() => setAhora(new Date()), 30_000)
    return () => clearInterval(t)
  }, [])
  return <span className="font-mono text-[0.68rem] uppercase tracking-[0.14em]">{fmtTurno.format(ahora)}</span>
}

// Contenido del panel lateral (compartido por sidebar y drawer). `id` separa
// el layoutId de la barra activa: ambos paneles pueden estar montados a la vez.
function PanelNavegacion({ id, onNavegar }) {
  const { usuario, cerrarSesion } = useAuth()
  const navigate = useNavigate()
  const grupos = navParaRol(usuario?.rol)

  function salir() {
    cerrarSesion()
    navigate('/login', { replace: true })
  }

  return (
    <div className="flex h-full flex-col bg-ink text-ink-foreground">
      {/* Brillo superior sutil: eco del aurora del login */}
      <div
        aria-hidden
        className="pointer-events-none absolute inset-x-0 top-0 h-48 opacity-60"
        style={{ background: 'radial-gradient(ellipse 80% 100% at 20% 0%, color-mix(in oklch, var(--flame) 22%, transparent), transparent 70%)' }}
      />

      <div className="relative px-5 pt-6 pb-5">
        <Marca />
      </div>

      <div className="relative mx-5 flex items-center justify-between border-y border-ink-line py-2.5 text-ink-muted">
        <RelojTurno />
        <HealthCheck />
      </div>

      <nav className="scroll-oculto relative flex-1 overflow-y-auto px-3 py-5">
        {grupos.map((g) => (
          <div key={g.id} className="mb-6 last:mb-0">
            <p className="px-3 pb-2 font-mono text-[0.62rem] uppercase tracking-[0.22em] text-ink-muted/70">
              {g.label}
            </p>
            <ul className="flex flex-col gap-0.5">
              {g.items.map(({ to, label, icon: Icon, codigo }) => (
                <li key={to}>
                  <NavLink
                    to={to}
                    onClick={onNavegar}
                    className={({ isActive }) =>
                      cn(
                        'group relative flex items-center gap-3 rounded-lg px-3 py-2 text-sm transition-colors',
                        isActive
                          ? 'bg-white/[0.07] text-white'
                          : 'text-ink-foreground/70 hover:bg-white/[0.04] hover:text-white',
                      )
                    }
                  >
                    {({ isActive }) => (
                      <>
                        {/* Barra de "llama" del ítem activo */}
                        {isActive && (
                          <motion.span
                            layoutId={`nav-activo-${id}`}
                            className="absolute inset-y-1.5 -left-3 w-[3px] rounded-r-full bg-flame shadow-[0_0_12px_var(--flame)]"
                            transition={{ type: 'spring', stiffness: 500, damping: 40 }}
                          />
                        )}
                        <Icon className={cn('size-4 shrink-0', isActive ? 'text-flame' : 'text-ink-muted group-hover:text-ink-foreground')} />
                        <span className="flex-1">{label}</span>
                        <span className="font-mono text-[0.6rem] tracking-wider text-ink-muted/60">{codigo}</span>
                      </>
                    )}
                  </NavLink>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </nav>

      {/* Usuario */}
      {usuario && (
        <div className="relative m-3 flex items-center gap-3 rounded-xl bg-white/[0.04] p-3 ring-1 ring-ink-line">
          <div className="grid size-9 shrink-0 place-items-center rounded-lg bg-gradient-to-br from-flame/80 to-primary text-xs font-semibold text-white">
            {iniciales(usuario.nombre)}
          </div>
          <div className="min-w-0 flex-1 leading-tight">
            <p className="truncate text-sm font-medium text-white">{usuario.nombre}</p>
            <p className="mt-0.5 font-mono text-[0.62rem] uppercase tracking-[0.18em] text-ink-muted">{usuario.rol}</p>
          </div>
          <button
            type="button"
            onClick={salir}
            className="grid size-8 place-items-center rounded-md text-ink-muted transition-colors hover:bg-white/[0.08] hover:text-white"
            aria-label="Cerrar sesión"
            title="Cerrar sesión"
          >
            <LogOut className="size-4" />
          </button>
        </div>
      )}
    </div>
  )
}

export default function AppShell({ children }) {
  const [drawerAbierto, setDrawerAbierto] = useState(false)
  const location = useLocation()

  // Bloquea el scroll del fondo mientras el drawer móvil está abierto.
  useEffect(() => {
    document.body.style.overflow = drawerAbierto ? 'hidden' : ''
    return () => { document.body.style.overflow = '' }
  }, [drawerAbierto])

  return (
    <div className="lienzo min-h-screen">
      {/* Sidebar fijo (≥ lg) */}
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-64 overflow-hidden lg:block">
        <PanelNavegacion id="sidebar" />
      </aside>

      {/* Topbar móvil (< lg) */}
      <header className="sticky top-0 z-30 flex items-center justify-between bg-ink px-4 py-3 lg:hidden">
        <Marca />
        <button
          type="button"
          onClick={() => setDrawerAbierto(true)}
          className="grid size-9 place-items-center rounded-lg text-ink-foreground ring-1 ring-ink-line hover:bg-white/[0.06]"
          aria-label="Abrir menú"
          aria-expanded={drawerAbierto}
        >
          <Menu className="size-5" />
        </button>
      </header>

      {/* Drawer móvil */}
      <AnimatePresence>
        {drawerAbierto && (
          <>
            <motion.div
              key="velo"
              className="fixed inset-0 z-40 bg-ink/60 backdrop-blur-sm lg:hidden"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setDrawerAbierto(false)}
            />
            <motion.aside
              key="drawer"
              className="fixed inset-y-0 left-0 z-50 w-72 max-w-[85vw] overflow-hidden shadow-2xl lg:hidden"
              initial={{ x: '-100%' }}
              animate={{ x: 0 }}
              exit={{ x: '-100%' }}
              transition={{ type: 'spring', stiffness: 380, damping: 38 }}
            >
              <button
                type="button"
                onClick={() => setDrawerAbierto(false)}
                className="absolute top-5 right-4 z-10 grid size-8 place-items-center rounded-md text-ink-muted hover:bg-white/[0.08] hover:text-white"
                aria-label="Cerrar menú"
              >
                <X className="size-4" />
              </button>
              <PanelNavegacion id="drawer" onNavegar={() => setDrawerAbierto(false)} />
            </motion.aside>
          </>
        )}
      </AnimatePresence>

      {/* Área de trabajo */}
      <main className="lg:pl-64">
        <div key={location.pathname} className="mx-auto max-w-6xl px-4 py-6 sm:px-8 sm:py-10">
          {children}
        </div>
      </main>
    </div>
  )
}
