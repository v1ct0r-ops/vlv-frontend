// ─────────────────────────────────────────────────────────────────────────────
// CILINDRO — pieza de identidad visual de VLV.
// Dibuja un cilindro de gas en SVG con proporciones reales entre formatos
// (5kg bajito → 45kg alto) y un nivel de llenado animado (0..1) que la página
// usa para representar stock. `alerta` pinta el líquido en ámbar (stock bajo).
// Puramente presentacional: no sabe de API ni de productos.
// ─────────────────────────────────────────────────────────────────────────────

import { useId } from 'react'
import { motion, useReducedMotion } from 'motion/react'
import { cn } from '@/lib/utils'

// Ancho / alto del cuerpo dentro de un lienzo 48×100. Proporciones aproximadas
// a los envases reales para que la diferencia de tamaño se lea de un vistazo.
const FORMA = {
  '5kg': { w: 24, h: 46 },
  '11kg': { w: 29, h: 62 },
  '15kg': { w: 31, h: 70 },
  '45kg': { w: 36, h: 92 },
  gruas: { w: 31, h: 66, grua: true },
}

const LIENZO_W = 48
const LIENZO_H = 100

export default function Cilindro({ formato, nivel = 1, alerta = false, className }) {
  const id = useId()
  const sinMovimiento = useReducedMotion()
  const { w, h, grua } = FORMA[formato] ?? FORMA['15kg']

  // Geometría del cuerpo (apoyado en la base del lienzo, centrado en X).
  const cuello = 7
  const x = (LIENZO_W - w) / 2
  const y = LIENZO_H - h
  const radio = w * 0.32
  const n = Math.min(Math.max(nivel, 0), 1)
  const yLiquido = y + cuello + (h - cuello) * (1 - n)

  const colorLiquido = alerta ? 'var(--warn)' : 'var(--primary)'

  return (
    <svg
      viewBox={`0 0 ${LIENZO_W} ${LIENZO_H}`}
      className={cn('h-full w-auto overflow-visible', className)}
      role="img"
      aria-label={`Cilindro ${formato}, nivel ${Math.round(n * 100)}%`}
    >
      <defs>
        <clipPath id={`${id}-cuerpo`}>
          <rect x={x} y={y + cuello} width={w} height={h - cuello} rx={radio} />
        </clipPath>
        <linearGradient id={`${id}-brillo`} x1="0" x2="1">
          <stop offset="0" stopColor="white" stopOpacity="0.0" />
          <stop offset="0.22" stopColor="white" stopOpacity="0.55" />
          <stop offset="0.4" stopColor="white" stopOpacity="0.0" />
        </linearGradient>
        <linearGradient id={`${id}-liquido`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={colorLiquido} stopOpacity="0.95" />
          <stop offset="1" stopColor={colorLiquido} stopOpacity="0.7" />
        </linearGradient>
      </defs>

      {/* Válvula + asa (collar) */}
      <rect x={LIENZO_W / 2 - w * 0.22} y={y} width={w * 0.44} height={cuello} rx={1.6}
        className="fill-muted stroke-foreground/35" strokeWidth={1} />
      <rect x={LIENZO_W / 2 - 2} y={y - 3} width={4} height={4} rx={1}
        className="fill-foreground/45" />

      {/* Cuerpo vacío */}
      <rect x={x} y={y + cuello} width={w} height={h - cuello} rx={radio}
        className="fill-card stroke-foreground/30" strokeWidth={1.2} />

      {/* Líquido (nivel de stock) */}
      <g clipPath={`url(#${id}-cuerpo)`}>
        <motion.rect
          x={x - 1}
          width={w + 2}
          height={LIENZO_H}
          fill={`url(#${id}-liquido)`}
          initial={sinMovimiento ? false : { y: LIENZO_H }}
          animate={{ y: yLiquido }}
          transition={{ duration: 1.1, ease: [0.16, 1, 0.3, 1] }}
        />
        {/* Bandas del envase: la grúa lleva doble banda, el resto una. */}
        <rect x={x} y={y + cuello + (h - cuello) * 0.18} width={w} height={2.2} className="fill-foreground/12" />
        {grua && (
          <rect x={x} y={y + cuello + (h - cuello) * 0.78} width={w} height={2.2} className="fill-foreground/12" />
        )}
        {/* Reflejo vertical: da volumen sin sombras pesadas */}
        <rect x={x} y={y} width={w} height={h} fill={`url(#${id}-brillo)`} />
      </g>

      {/* Contorno encima del líquido para que el borde quede nítido */}
      <rect x={x} y={y + cuello} width={w} height={h - cuello} rx={radio}
        fill="none" className="stroke-foreground/30" strokeWidth={1.2} />
      {/* Base */}
      <rect x={x + 2} y={LIENZO_H - 1.5} width={w - 4} height={1.5} rx={0.75} className="fill-foreground/30" />
    </svg>
  )
}
