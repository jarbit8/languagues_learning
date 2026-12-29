import { activarBaseDeCuenta } from '../db'
import { observarCuenta, type Cuenta } from './cuenta'
import { sincronizar, ultimaSync, type ResultadoSync } from './sync'

// El sincronizador vive en la APP y coordina el aislamiento estricto por UID:
//   - Espera a resolver la sesión antes de montar las pantallas (`cargando: true` → `false`).
//   - Al cambiar de usuario (o desconectar), activa su propia IndexedDB (`idiomas_u_<uid>` o
//     `'idiomas'` para invitado) ANTES de pintar ninguna pantalla, evitando filtrar progreso ajeno.
//   - `scopeKey` cambia con cada sesión para que React remonte las pantallas con sus `useLiveQuery`
//     apuntando a la nueva base IndexedDB.

export interface EstadoSync {
  cuenta: Cuenta | null
  scopeKey: string
  cargando: boolean
  sincronizando: boolean
  ultima: number | null
  error: string | null
}

let estado: EstadoSync = {
  cuenta: null,
  scopeKey: 'guest',
  cargando: true,
  sincronizando: false,
  ultima: null,
  error: null
}

const oyentes = new Set<() => void>()

function cambiar(parcial: Partial<EstadoSync>): void {
  estado = { ...estado, ...parcial }
  for (const avisar of oyentes) avisar()
}

export const leerEstado = (): EstadoSync => estado

export function suscribir(avisar: () => void): () => void {
  oyentes.add(avisar)
  return () => {
    oyentes.delete(avisar)
  }
}

let enCurso: Promise<ResultadoSync> | null = null
let detenida = false
let cambioCuentaSeq = 0

export async function sincronizarAhora(): Promise<boolean> {
  const cuenta = estado.cuenta
  if (!cuenta || estado.cargando || estado.sincronizando || detenida) return false
  cambiar({ sincronizando: true })
  enCurso = sincronizar(cuenta.uid)
  const r = await enCurso
  enCurso = null
  // Si la cuenta cambió mientras sincronizaba, ignorar el resultado obsoleto.
  if (estado.cuenta?.uid !== cuenta.uid) return false
  cambiar({
    sincronizando: false,
    error: r.ok ? null : (r.error ?? 'No se pudo sincronizar'),
    ultima: r.ok ? r.cuando : estado.ultima
  })
  if (r.vaciado) location.reload()
  return r.ok
}

export async function detenerSincronizacion(): Promise<void> {
  detenida = true
  clearTimeout(temporizador)
  await enCurso
}

export function reanudarSincronizacion(): void {
  detenida = false
}

export function cuentaResuelta(): Promise<Cuenta | null> {
  if (!estado.cargando) return Promise.resolve(estado.cuenta)
  return new Promise((listo, fallo) => {
    const espera = setTimeout(() => {
      quitar()
      fallo(new Error('La sesión no respondió'))
    }, 10000)
    const quitar = suscribir(() => {
      if (estado.cargando) return
      clearTimeout(espera)
      quitar()
      listo(estado.cuenta)
    })
  })
}

let arrancado = false

export function arrancarSincronizacion(): void {
  if (arrancado) return
  arrancado = true

  observarCuenta((cuenta) => {
    const seq = ++cambioCuentaSeq
    clearTimeout(temporizador)
    cambiar({ cargando: true, sincronizando: false, error: null })
    void (async () => {
      // Espera cualquier sync en curso antes de cambiar la base IndexedDB activa.
      if (enCurso) await enCurso.catch(() => {})
      if (seq !== cambioCuentaSeq) return
      const uid = cuenta?.uid ?? null
      await activarBaseDeCuenta(uid)
      if (seq !== cambioCuentaSeq) return
      cambiar({
        cuenta,
        scopeKey: uid ?? 'guest',
        cargando: false,
        ultima: ultimaSync(uid),
        error: null
      })
      if (cuenta) void sincronizarAhora()
    })()
  })

  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) void sincronizarAhora()
  })
}

let temporizador: ReturnType<typeof setTimeout> | undefined

export function sincronizarPronto(): void {
  if (!estado.cuenta || estado.cargando) return
  clearTimeout(temporizador)
  temporizador = setTimeout(() => {
    void sincronizarAhora()
  }, 4000)
}
