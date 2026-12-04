// Indicador de enlace con el backend (GET /health). Caso especial documentado:
// /health no es un recurso de negocio, así que llama al cliente directo sin
// servicio ni hook propio. Las pantallas reales SIEMPRE van por página → hook
// → servicio. Diseñado para superficie oscura (sidebar): punto que "late"
// cuando hay enlace, ámbar mientras conecta, rojo si se cae.

import { useEffect, useState } from 'react'
import { api } from '@/api/client'
import { cn } from '@/lib/utils'

const ESTADOS = {
  loading: { texto: 'Conectando', punto: 'bg-warn', aro: 'bg-warn/40' },
  ok: { texto: 'API en línea', punto: 'bg-ok', aro: 'bg-ok/50' },
  error: { texto: 'Sin enlace', punto: 'bg-destructive', aro: 'bg-destructive/50' },
}

function HealthCheck({ className }) {
  const [status, setStatus] = useState('loading') // 'loading' | 'ok' | 'error'
  const [errorMsg, setErrorMsg] = useState('')

  useEffect(() => {
    api
      .get('/health')
      .then((data) => {
        if (data.status !== 'healthy') throw new Error('Respuesta inesperada')
        setStatus('ok')
      })
      .catch((err) => {
        setStatus('error')
        setErrorMsg(err.message)
      })
  }, [])

  const e = ESTADOS[status]
  return (
    <span
      className={cn('inline-flex items-center gap-2 font-mono text-[0.68rem] uppercase tracking-[0.14em]', className)}
      title={status === 'error' ? errorMsg : undefined}
    >
      <span className="relative flex size-2">
        {status !== 'error' && (
          <span className={cn('absolute inline-flex size-full animate-ping rounded-full', e.aro)} />
        )}
        <span className={cn('relative inline-flex size-2 rounded-full', e.punto)} />
      </span>
      {e.texto}
    </span>
  )
}

export default HealthCheck
