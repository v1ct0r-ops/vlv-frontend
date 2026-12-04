// ─────────────────────────────────────────────────────────────────────────────
// MAPA DE NAVEGACIÓN — fuente única para el sidebar y los encabezados de página.
// Cada módulo declara: ruta, etiqueta, ícono, grupo, código de consola y roles.
// El código ("INV·01") es parte de la identidad visual "consola de despacho":
// aparece en el sidebar y como rótulo (eyebrow) del PageHeader.
// Los roles salen de roles.js, igual que en App.jsx: nav y rutas no se desfasan.
// ─────────────────────────────────────────────────────────────────────────────

import {
  ArrowLeftRight,
  Cylinder,
  FileInput,
  ReceiptText,
  Store,
  Tag,
  Users,
} from 'lucide-react'
import { ROLES, ROLES_ADMIN, ROLES_BACKOFFICE } from '@/auth/roles'

export const GRUPOS_NAV = [
  {
    id: 'operacion',
    label: 'Operación',
    items: [
      { to: '/rendiciones', label: 'Rendiciones', icon: ReceiptText, codigo: 'OPR·01', roles: ROLES_BACKOFFICE },
      { to: '/facturas', label: 'Facturas', icon: FileInput, codigo: 'OPR·02', roles: ROLES_BACKOFFICE },
      { to: '/ventas-revendedor', label: 'Revendedores', icon: Store, codigo: 'OPR·03', roles: ROLES_BACKOFFICE },
    ],
  },
  {
    id: 'inventario',
    label: 'Inventario',
    items: [
      { to: '/productos', label: 'Productos', icon: Cylinder, codigo: 'INV·01', roles: ROLES_BACKOFFICE },
      { to: '/movimientos', label: 'Movimientos', icon: ArrowLeftRight, codigo: 'INV·02', roles: ROLES_BACKOFFICE },
    ],
  },
  {
    id: 'administracion',
    label: 'Administración',
    items: [
      { to: '/choferes', label: 'Choferes', icon: Users, codigo: 'ADM·01', roles: ROLES_ADMIN },
    ],
  },
  {
    id: 'ruta',
    label: 'En ruta',
    items: [
      { to: '/chofer/precios', label: 'Precios', icon: Tag, codigo: 'RUT·01', roles: [ROLES.CHOFER, ROLES.ADMIN] },
    ],
  },
]

// Grupos filtrados para un rol: se omiten los grupos que quedan vacíos.
export function navParaRol(rol) {
  return GRUPOS_NAV
    .map((g) => ({ ...g, items: g.items.filter((i) => i.roles.includes(rol)) }))
    .filter((g) => g.items.length > 0)
}

// Metadatos del módulo de una ruta (para el eyebrow del PageHeader).
export function moduloDeRuta(pathname) {
  for (const g of GRUPOS_NAV) {
    const item = g.items.find((i) => i.to === pathname)
    if (item) return { ...item, grupo: g.label }
  }
  return null
}
