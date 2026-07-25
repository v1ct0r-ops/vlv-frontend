// ─────────────────────────────────────────────────────────────────────────────
// CAPA 4: PÁGINA — GESTIÓN DE CHOFERES (solo admin)
// CRUD completo: listar + crear + editar + activar/desactivar + resetear clave.
//
// Validación en DOS capas:
//   - cliente: largos (nombre 3-120, password 8-72) antes de pegarle al server,
//     feedback instantáneo.
//   - server: la verdad. 409 (email duplicado) marca el campo email; 422 y 400
//     se muestran tal cual vienen del `detail` de FastAPI (ya normalizado por
//     ApiError en client.js).
//
// NOTA: esta vista lista SOLO choferes (?rol=chofer). El admin logueado es
// rol=admin → su fila no aparece acá, así que el anti-lockout de "no
// desactivarte a ti mismo" no se dispara en esta pantalla (aplicaría en la
// pantalla general de usuarios). Aun así, si llegara un 400, se muestra su detail.
// ─────────────────────────────────────────────────────────────────────────────

import { useState } from 'react'
import { useChoferes } from '@/hooks/useChoferes'
import {
  crearUsuario,
  editarUsuario,
  desactivarUsuario,
  reactivarUsuario,
  resetPassword,
} from '@/api/usuarios'
import { ROLES } from '@/auth/roles'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Switch } from '@/components/ui/switch'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import FadeIn from '@/components/motion/FadeIn'

// Validación cliente de la contraseña (contrato: 8-72). Devuelve mensaje o null.
function validarPassword(p) {
  if (p.length < 8) return 'La contraseña debe tener al menos 8 caracteres.'
  if (p.length > 72) return 'La contraseña no puede superar 72 caracteres.'
  return null
}

// Validación cliente del nombre (contrato: 3-120). Devuelve mensaje o null.
function validarNombre(n) {
  const largo = n.trim().length
  if (largo < 3 || largo > 120) return 'El nombre debe tener entre 3 y 120 caracteres.'
  return null
}

// Badge de estado: verde=activo, gris=inactivo (contrato sección 8).
function EstadoBadge({ activo }) {
  return activo ? (
    <Badge className="border-transparent bg-emerald-100 text-emerald-700">Activo</Badge>
  ) : (
    <Badge variant="secondary">Inactivo</Badge>
  )
}

// ── Diálogo CREAR ────────────────────────────────────────────────────────────
// rol fijo "chofer". Client valida largos; el server manda con
// 409 (email dup → marca el campo) y 422 (validación → mensaje general).
function CrearChoferDialog({ onClose, onDone }) {
  const [email, setEmail] = useState('')
  const [nombre, setNombre] = useState('')
  const [password, setPassword] = useState('')
  const [emailError, setEmailError] = useState(null)
  const [error, setError] = useState(null)
  const [guardando, setGuardando] = useState(false)

  async function submit(e) {
    e.preventDefault()
    setError(null)
    setEmailError(null)

    const errNombre = validarNombre(nombre)
    if (errNombre) return setError(errNombre)
    const errPass = validarPassword(password)
    if (errPass) return setError(errPass)

    setGuardando(true)
    try {
      await crearUsuario({
        email: email.trim(),
        nombre: nombre.trim(),
        rol: ROLES.CHOFER,
        password,
      })
      await onDone()
      onClose()
    } catch (err) {
      // 409 = email ya existe en la empresa → marcamos el campo email.
      if (err.status === 409) setEmailError(err.message)
      else setError(err.message)
    } finally {
      setGuardando(false)
    }
  }

  return (
    <Dialog open onOpenChange={(abierto) => { if (!abierto) onClose() }}>
      <DialogContent>
        <form onSubmit={submit} className="flex flex-col gap-4">
          <DialogHeader>
            <DialogTitle>Nuevo chofer</DialogTitle>
            <DialogDescription>
              Usa el mismo nombre con que se registran sus rendiciones.
            </DialogDescription>
          </DialogHeader>

          <div className="flex flex-col gap-1">
            <Label htmlFor="crear-email">Email</Label>
            <Input
              id="crear-email"
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              aria-invalid={Boolean(emailError)}
            />
            {emailError && <p className="text-xs text-destructive">{emailError}</p>}
          </div>

          <div className="flex flex-col gap-1">
            <Label htmlFor="crear-nombre">Nombre</Label>
            <Input
              id="crear-nombre"
              required
              value={nombre}
              onChange={(e) => setNombre(e.target.value)}
            />
          </div>

          <div className="flex flex-col gap-1">
            <Label htmlFor="crear-password">Contraseña</Label>
            <Input
              id="crear-password"
              type="password"
              required
              minLength={8}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
            <p className="text-xs text-muted-foreground">Mínimo 8 caracteres.</p>
          </div>

          {error && <p className="text-sm text-destructive">⚠ {error}</p>}

          <DialogFooter>
            <DialogClose render={<Button variant="outline" type="button" />}>
              Cancelar
            </DialogClose>
            <Button type="submit" disabled={guardando}>
              {guardando ? 'Creando…' : 'Crear chofer'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}


// PATCH PARCIAL: solo mandamos los campos que cambiaron respecto al original,
// así no pisamos lo que el admin no tocó (criterio de aceptación).
function EditarChoferDialog({ chofer, onClose, onDone }) {
  const [nombre, setNombre] = useState(chofer.nombre)
  const [rol, setRol] = useState(chofer.rol)
  const [activo, setActivo] = useState(chofer.activo)
  const [error, setError] = useState(null)
  const [guardando, setGuardando] = useState(false)

  async function submit(e) {
    e.preventDefault()
    setError(null)

    const errNombre = validarNombre(nombre)
    if (errNombre) return setError(errNombre)

    // Diff: solo lo que cambió. Si nada cambió, cerramos sin llamar al server.
    const cambios = {}
    if (nombre.trim() !== chofer.nombre) cambios.nombre = nombre.trim()
    if (rol !== chofer.rol) cambios.rol = rol
    if (activo !== chofer.activo) cambios.activo = activo
    if (Object.keys(cambios).length === 0) return onClose()

    setGuardando(true)
    try {
      await editarUsuario(chofer.id, cambios)
      await onDone()
      onClose()
    } catch (err) {
      setError(err.message)
    } finally {
      setGuardando(false)
    }
  }

  return (
    <Dialog open onOpenChange={(abierto) => { if (!abierto) onClose() }}>
      <DialogContent>
        <form onSubmit={submit} className="flex flex-col gap-4">
          <DialogHeader>
            <DialogTitle>Editar chofer</DialogTitle>
            <DialogDescription>{chofer.email}</DialogDescription>
          </DialogHeader>

          <div className="flex flex-col gap-1">
            <Label htmlFor="editar-nombre">Nombre</Label>
            <Input
              id="editar-nombre"
              required
              value={nombre}
              onChange={(e) => setNombre(e.target.value)}
            />
          </div>

          <div className="flex flex-col gap-1">
            <Label>Rol</Label>
            <Select value={rol} onValueChange={setRol}>
              <SelectTrigger className="w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value={ROLES.CHOFER}>Chofer</SelectItem>
                <SelectItem value={ROLES.OPERADOR}>Operador</SelectItem>
                <SelectItem value={ROLES.ADMIN}>Admin</SelectItem>
              </SelectContent>
            </Select>
          </div>

          <div className="flex items-center justify-between">
            <Label htmlFor="editar-activo">Activo</Label>
            <Switch id="editar-activo" checked={activo} onCheckedChange={setActivo} />
          </div>

          {error && <p className="text-sm text-destructive">⚠ {error}</p>}

          <DialogFooter>
            <DialogClose render={<Button variant="outline" type="button" />}>
              Cancelar
            </DialogClose>
            <Button type="submit" disabled={guardando}>
              {guardando ? 'Guardando…' : 'Guardar'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}

// ── Diálogo RESETEAR CLAVE ──
// POST /usuarios/{id}/password (204). No afecta la lista → no hace refetch.
function ResetPasswordDialog({ chofer, onClose }) {
  const [password, setPassword] = useState('')
  const [error, setError] = useState(null)
  const [guardando, setGuardando] = useState(false)

  async function submit(e) {
    e.preventDefault()
    setError(null)
    const errPass = validarPassword(password)
    if (errPass) return setError(errPass)

    setGuardando(true)
    try {
      await resetPassword(chofer.id, password)
      onClose()
    } catch (err) {
      setError(err.message)
    } finally {
      setGuardando(false)
    }
  }

  return (
    <Dialog open onOpenChange={(abierto) => { if (!abierto) onClose() }}>
      <DialogContent>
        <form onSubmit={submit} className="flex flex-col gap-4">
          <DialogHeader>
            <DialogTitle>Resetear contraseña</DialogTitle>
            <DialogDescription>
              {chofer.nombre} — la clave anterior deja de servir de inmediato.
            </DialogDescription>
          </DialogHeader>

          <div className="flex flex-col gap-1">
            <Label htmlFor="reset-password">Nueva contraseña</Label>
            <Input
              id="reset-password"
              type="password"
              required
              minLength={8}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
            <p className="text-xs text-muted-foreground">Mínimo 8 caracteres.</p>
          </div>

          {error && <p className="text-sm text-destructive">⚠ {error}</p>}

          <DialogFooter>
            <DialogClose render={<Button variant="outline" type="button" />}>
              Cancelar
            </DialogClose>
            <Button type="submit" disabled={guardando}>
              {guardando ? 'Guardando…' : 'Cambiar clave'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}

export default function ChoferesPage() {
  const { choferes, loading, error, refetch } = useChoferes()

  // Intención de acción con diálogo: { tipo: 'crear'|'editar'|'reset', chofer? }
  const [accion, setAccion] = useState(null)
  const cerrar = () => setAccion(null)

  // Estado de la mutación por fila (Activar/Desactivar).
  const [busyId, setBusyId] = useState(null)
  const [errorAccion, setErrorAccion] = useState(null)

  // Baja/alta lógica. Un solo camino de datos: mutar y refetch.
  async function toggleActivo(chofer) {
    setBusyId(chofer.id)
    setErrorAccion(null)
    try {
      if (chofer.activo) await desactivarUsuario(chofer.id)
      else await reactivarUsuario(chofer.id)
      await refetch()
    } catch (err) {
      setErrorAccion(err.message)
    } finally {
      setBusyId(null)
    }
  }

  return (
    <FadeIn>
      <Card>
        <CardHeader>
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div>
              <CardTitle>Choferes</CardTitle>
              <CardDescription>Cuentas de chofer de tu empresa.</CardDescription>
            </div>
            <div className="flex gap-2">
              <Button variant="outline" onClick={refetch} disabled={loading}>
                Actualizar
              </Button>
              <Button onClick={() => setAccion({ tipo: 'crear' })}>Nuevo chofer</Button>
            </div>
          </div>
        </CardHeader>

        <CardContent>
          {errorAccion && (
            <p className="mb-4 rounded-md bg-destructive/10 px-3 py-2 text-sm text-destructive">
              ⚠ {errorAccion}
            </p>
          )}

          {/* 1. LOADING */}
          {loading && (
            <p className="py-8 text-center text-muted-foreground">Cargando choferes…</p>
          )}

          {/* 2. ERROR */}
          {!loading && error && (
            <div className="flex flex-col items-center gap-3 py-8">
              <p className="text-destructive">⚠ {error.message}</p>
              <Button variant="secondary" onClick={refetch}>Reintentar</Button>
            </div>
          )}

          {/* 3. EMPTY */}
          {!loading && !error && choferes.length === 0 && (
            <p className="py-8 text-center text-muted-foreground">
              No hay choferes registrados todavía.
            </p>
          )}

          {/* 4. SUCCESS */}
          {!loading && !error && choferes.length > 0 && (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Nombre</TableHead>
                  <TableHead>Email</TableHead>
                  <TableHead>Estado</TableHead>
                  <TableHead className="text-right">Acciones</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {choferes.map((c) => (
                  <TableRow key={c.id} className={c.activo ? '' : 'opacity-60'}>
                    <TableCell className="font-medium">{c.nombre}</TableCell>
                    <TableCell className="text-muted-foreground">{c.email}</TableCell>
                    <TableCell><EstadoBadge activo={c.activo} /></TableCell>
                    <TableCell>
                      <div className="flex justify-end gap-2">
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => setAccion({ tipo: 'editar', chofer: c })}
                        >
                          Editar
                        </Button>
                        <Button
                          variant="outline"
                          size="sm"
                          disabled={busyId === c.id}
                          onClick={() => toggleActivo(c)}
                        >
                          {busyId === c.id ? '…' : c.activo ? 'Desactivar' : 'Activar'}
                        </Button>
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => setAccion({ tipo: 'reset', chofer: c })}
                        >
                          Resetear clave
                        </Button>
                      </div>
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>

      {/* Diálogos: montados solo cuando hay intención. Al cerrar, se desmontan
          (resetean su form). onDone = refetch para reflejar el cambio en la lista. */}
      {accion?.tipo === 'crear' && (
        <CrearChoferDialog onClose={cerrar} onDone={refetch} />
      )}
      {accion?.tipo === 'editar' && (
        <EditarChoferDialog chofer={accion.chofer} onClose={cerrar} onDone={refetch} />
      )}
      {accion?.tipo === 'reset' && (
        <ResetPasswordDialog chofer={accion.chofer} onClose={cerrar} />
      )}
    </FadeIn>
  )
}
