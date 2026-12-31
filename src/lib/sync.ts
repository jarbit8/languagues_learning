import { doc, getDoc, setDoc, writeBatch } from 'firebase/firestore/lite'
import { db, uidActivo } from '../db'
import { getDbRemota } from './firebase'
import type {
  AbreviacionSabida,
  ErrorPropio,
  HistorialExamen,
  HojaVocab,
  NotasBloque,
  PalabraEstado,
  PlanEstudio,
  PracticaPron,
  ProgresoBloque,
  ProgresoNivel,
  ProgresoTema
} from '../types'

// Sincronización del progreso por UID (cada cuenta tiene su propia IndexedDB `idiomas_u_<uid>`).
//
// REGLAS DE FUSIÓN (endurecidas 2026-12-29):
//   1) Palabras SRS: manda la mutación/examen MÁS RECIENTE (`actualizado` / `ultimoExamen`),
//      respetando tombstones de desmarcado (`descartada: true`) y sin dejar que un `dominada`
//      viejo pise un fallo reciente.
//   2) Exámenes (Tema, Bloque, Final): JAMÁS se combinan máximos de secciones de intentos
//      distintos (eliminado `mezclaNotas()`). Cada intento se conserva como unidad atómica por
//      `attemptId`. Un intento aprobatorio completo vence a uno en curso; a igualdad de estado,
//      gana el intento más reciente (`ultimaFecha`). `mejorNotas` es solo histórico informativo.
//   3) El orden es siempre: leer remoto → fusionar con local → guardar en ambas partes.

const RAMAS = [
  'palabras',
  'progresoTema',
  'progresoBloque',
  'progresoNivel',
  'historialExamenes',
  'practicaPron',
  'plan',
  'abreviaciones',
  'hojasVocab',
  'erroresPropios'
] as const
type Rama = (typeof RAMAS)[number]

export interface Paquete {
  palabras: PalabraEstado[]
  progresoTema: ProgresoTema[]
  progresoBloque: ProgresoBloque[]
  progresoNivel: ProgresoNivel[]
  historialExamenes: HistorialExamen[]
  practicaPron: PracticaPron[]
  abreviaciones: AbreviacionSabida[]
  plan: PlanEstudio[]
  hojasVocab: HojaVocab[]
  erroresPropios: ErrorPropio[]
}

const vacio = (): Paquete => ({
  palabras: [],
  progresoTema: [],
  progresoBloque: [],
  progresoNivel: [],
  historialExamenes: [],
  practicaPron: [],
  plan: [],
  abreviaciones: [],
  hojasVocab: [],
  erroresPropios: []
})

// --- reglas de fusión, una por tabla ---

const ORDEN_PALABRA = { nueva: 0, marcada: 1, fallada: 1, aprendida: 2, dominada: 3 } as const
const marcaTiempoPalabra = (p: PalabraEstado) =>
  Math.max(p.actualizado ?? 0, p.ultimoExamen ?? 0, p.fechaAprendida ?? 0)

export function mezclaPalabra(a: PalabraEstado, b: PalabraEstado): PalabraEstado {
  const tsA = marcaTiempoPalabra(a)
  const tsB = marcaTiempoPalabra(b)
  const examA = a.ultimoExamen ?? 0
  const examB = b.ultimoExamen ?? 0

  let mejor: PalabraEstado
  // Si alguna copia fue explícitamente desmarcada (tombstone) o modificada más tarde, manda
  // la mutación más reciente para que desmarcar/fallar nunca sea pisado por estado viejo.
  if (a.descartada !== b.descartada && tsA !== tsB) {
    mejor = tsA > tsB ? a : b
  } else if (examA !== examB) {
    mejor = examA > examB ? a : b
  } else if (tsA !== tsB && (a.actualizado || b.actualizado)) {
    mejor = tsA > tsB ? a : b
  } else {
    const rangoA = ORDEN_PALABRA[a.estado] ?? 0
    const rangoB = ORDEN_PALABRA[b.estado] ?? 0
    mejor =
      rangoA !== rangoB
        ? rangoA > rangoB
          ? a
          : b
        : a.cajaSRS !== b.cajaSRS
          ? a.cajaSRS > b.cajaSRS
            ? a
            : b
          : tsA >= tsB
            ? a
            : b
  }
  const otra = mejor === a ? b : a
  return {
    ...mejor,
    fallosTotales: Math.max(a.fallosTotales ?? 0, b.fallosTotales ?? 0),
    fechaAprendida:
      a.fechaAprendida && b.fechaAprendida
        ? Math.min(a.fechaAprendida, b.fechaAprendida)
        : (mejor.fechaAprendida ?? otra.fechaAprendida),
    ultimoExamen: Math.max(examA, examB) || undefined,
    actualizado: Math.max(tsA, tsB) || undefined
  }
}

const ORDEN_TEMA = { bloqueado: 0, en_curso: 1, aprobado: 2 } as const

// Solo para el resumen histórico informativo (`mejorNotas`). JAMÁS se usa para `notas` ni `estado`.
function mezclaMejorHistorico(a?: NotasBloque, b?: NotasBloque): NotasBloque | undefined {
  if (!a) return b
  if (!b) return a
  const claves = new Set([...Object.keys(a), ...Object.keys(b)]) as Set<keyof NotasBloque>
  const out: NotasBloque = {}
  for (const k of claves) {
    const va = a[k]
    const vb = b[k]
    if (va !== undefined && vb !== undefined) out[k] = Math.max(va, vb)
    else if (va !== undefined) out[k] = va
    else if (vb !== undefined) out[k] = vb
  }
  return out
}

function elegirIntentoGanador<
  T extends { estado: 'bloqueado' | 'en_curso' | 'aprobado'; ultimaFecha?: number; intentos?: number }
>(a: T, b: T): T {
  const ra = ORDEN_TEMA[a.estado] ?? 0
  const rb = ORDEN_TEMA[b.estado] ?? 0
  if (ra !== rb) return ra > rb ? a : b
  const fa = a.ultimaFecha ?? 0
  const fb = b.ultimaFecha ?? 0
  if (fa !== fb) return fa > fb ? a : b
  return (a.intentos ?? 0) >= (b.intentos ?? 0) ? a : b
}

function mezclaHechos(a?: string[], b?: string[]): string[] | undefined {
  const unidos = [...new Set([...(a ?? []), ...(b ?? [])])]
  return unidos.length ? unidos : undefined
}

export function mezclaTema(a: ProgresoTema, b: ProgresoTema): ProgresoTema {
  const ganador = elegirIntentoGanador(a, b)
  const otro = ganador === a ? b : a
  return {
    temaId: a.temaId,
    nivel: a.nivel ?? b.nivel,
    estado: ganador.estado,
    notaExamenTema: Math.max(a.notaExamenTema ?? 0, b.notaExamenTema ?? 0) || undefined,
    intentos: Math.max(a.intentos ?? 0, b.intentos ?? 0),
    gramaticaCompletada: a.gramaticaCompletada || b.gramaticaCompletada || undefined,
    // Conserva las notas completas del intento ganador SIN mezclar secciones de otro intento.
    notas: ganador.notas,
    notasAprobacion: ganador.notasAprobacion ?? otro.notasAprobacion,
    mejorNotas: mezclaMejorHistorico(a.mejorNotas ?? a.notas, b.mejorNotas ?? b.notas),
    attemptId: ganador.attemptId,
    ultimaFecha: ganador.ultimaFecha ?? otro.ultimaFecha,
    hechos: mezclaHechos(a.hechos, b.hechos)
  }
}

export function mezclaBloque(a: ProgresoBloque, b: ProgresoBloque): ProgresoBloque {
  // Si un dispositivo trae bloques de una versión de esquema más nueva (v2 = 5 bloques), prevalece.
  const va = a.versionBloques ?? 1
  const vb = b.versionBloques ?? 1
  if (va !== vb) return va > vb ? a : b

  const ganador = elegirIntentoGanador(a, b)
  const otro = ganador === a ? b : a
  return {
    bloqueId: a.bloqueId,
    nivel: a.nivel ?? b.nivel,
    estado: ganador.estado,
    intentos: Math.max(a.intentos ?? 0, b.intentos ?? 0),
    // Atómico por intento: nunca combina vocab de intento 1 con speaking de intento 2.
    notas: ganador.notas,
    notasAprobacion: ganador.notasAprobacion ?? otro.notasAprobacion,
    mejorNotas: mezclaMejorHistorico(a.mejorNotas ?? a.notas, b.mejorNotas ?? b.notas),
    attemptId: ganador.attemptId,
    ultimaFecha: ganador.ultimaFecha ?? otro.ultimaFecha,
    versionBloques: Math.max(va, vb)
  }
}

export function mezclaNivel(a: ProgresoNivel, b: ProgresoNivel): ProgresoNivel {
  const ganador = elegirIntentoGanador(a, b)
  const otro = ganador === a ? b : a
  return {
    id: a.id,
    estado: ganador.estado,
    intentos: Math.max(a.intentos ?? 0, b.intentos ?? 0),
    notaVocab: ganador.notaVocab,
    notaGramatica: ganador.notaGramatica,
    notaHabilidades: ganador.notaHabilidades,
    notasHab: ganador.notasHab,
    mejorNotas: mezclaMejorHistorico(a.mejorNotas, b.mejorNotas),
    attemptId: ganador.attemptId,
    ultimaFecha: ganador.ultimaFecha ?? otro.ultimaFecha
  }
}

const mezclaPron = (a: PracticaPron, b: PracticaPron): PracticaPron => ({
  id: a.id,
  fecha: a.fecha >= b.fecha ? a.fecha : b.fecha,
  ultimoPct: Math.max(a.ultimoPct ?? 0, b.ultimoPct ?? 0) || undefined,
  claro: a.claro || b.claro || undefined
})

function une<T>(local: T[], remoto: T[], clave: (x: T) => string | number, mezcla: (a: T, b: T) => T): T[] {
  const mapa = new Map<string | number, T>()
  for (const x of local) mapa.set(clave(x), x)
  for (const x of remoto) {
    const k = clave(x)
    const y = mapa.get(k)
    mapa.set(k, y ? mezcla(y, x) : x)
  }
  return [...mapa.values()]
}

const claveExamen = (h: HistorialExamen) =>
  h.attemptId ? `att:${h.attemptId}` : `${h.tipo}|${h.ref}|${h.fecha}|${h.nota}`

export function mezclaPaquetes(local: Paquete, remoto: Paquete): Paquete {
  return {
    palabras: une(local.palabras, remoto.palabras, (x) => x.id, mezclaPalabra),
    progresoTema: une(local.progresoTema, remoto.progresoTema, (x) => x.temaId, mezclaTema),
    progresoBloque: une(local.progresoBloque, remoto.progresoBloque, (x) => x.bloqueId, mezclaBloque),
    progresoNivel: une(local.progresoNivel, remoto.progresoNivel, (x) => x.id, mezclaNivel),
    practicaPron: une(local.practicaPron, remoto.practicaPron, (x) => x.id, mezclaPron),
    abreviaciones: une(local.abreviaciones, remoto.abreviaciones, (x) => x.id, (a, b) => (a.sabida ? a : b)),
    historialExamenes: une(local.historialExamenes, remoto.historialExamenes, claveExamen, (a) => a).map(
      ({ id: _id, ...resto }) => resto as HistorialExamen
    ),
    plan: une(local.plan, remoto.plan, (x) => x.id, (a, b) => {
      const va = a.versionPlan ?? 1
      const vb = b.versionPlan ?? 1
      if (va !== vb) return va > vb ? a : b
      return (a.actualizado ?? 0) >= (b.actualizado ?? 0) ? a : b
    }),
    hojasVocab: une(local.hojasVocab, remoto.hojasVocab, (x) => x.id, (a, b) =>
      a.calificada ? a : b.calificada ? b : a.impresa >= b.impresa ? a : b
    ),
    erroresPropios: une(local.erroresPropios, remoto.erroresPropios, (x) => x.id, (a, b) =>
      (a.actualizado ?? a.fecha) >= (b.actualizado ?? b.fecha) ? a : b
    )
  }
}

// --- lectura y escritura ---

async function leerLocal(): Promise<Paquete> {
  const [
    palabras,
    progresoTema,
    progresoBloque,
    progresoNivel,
    historialExamenes,
    practicaPron,
    plan,
    abreviaciones,
    hojasVocab,
    erroresPropios
  ] = await Promise.all([
    db.palabras.toArray(),
    db.progresoTema.toArray(),
    db.progresoBloque.toArray(),
    db.progresoNivel.toArray(),
    db.historialExamenes.toArray(),
    db.practicaPron.toArray(),
    db.plan.toArray(),
    db.abreviaciones.toArray(),
    db.hojasVocab.toArray(),
    db.erroresPropios.toArray()
  ])
  return {
    palabras,
    progresoTema,
    progresoBloque,
    progresoNivel,
    historialExamenes,
    practicaPron,
    plan,
    abreviaciones,
    hojasVocab,
    erroresPropios
  }
}

async function escribirLocal(p: Paquete): Promise<void> {
  await db.transaction(
    'rw',
    [
      db.palabras,
      db.progresoTema,
      db.progresoBloque,
      db.progresoNivel,
      db.historialExamenes,
      db.practicaPron,
      db.plan,
      db.abreviaciones,
      db.hojasVocab,
      db.erroresPropios
    ],
    async () => {
      await db.palabras.bulkPut(p.palabras)
      await db.progresoTema.bulkPut(p.progresoTema)
      await db.progresoBloque.bulkPut(p.progresoBloque)
      await db.progresoNivel.bulkPut(p.progresoNivel)
      await db.practicaPron.bulkPut(p.practicaPron)
      await db.plan.bulkPut(p.plan)
      await db.abreviaciones.bulkPut(p.abreviaciones)
      await db.hojasVocab.bulkPut(p.hojasVocab)
      await db.erroresPropios.bulkPut(p.erroresPropios)
      await db.historialExamenes.clear()
      await db.historialExamenes.bulkAdd(p.historialExamenes)
    }
  )
}

const ref = (uid: string, rama: Rama | 'reinicio') => doc(getDbRemota()!, 'usuarios', uid, 'estado', rama)

const claveReinicio = (uid: string) => `idiomas:reinicio:${uid}`
const reinicioConocido = (uid: string) => Number(localStorage.getItem(claveReinicio(uid)) ?? 0)
const apuntarReinicio = (uid: string, fecha: number) => localStorage.setItem(claveReinicio(uid), String(fecha))

const claveUltimo = (uid?: string | null) => (uid ? `idiomas:ultimaSync:${uid}` : 'idiomas:ultimaSync')

async function vaciarLocal(uid?: string): Promise<void> {
  const scope = uid ?? uidActivo() ?? 'guest'
  try {
    localStorage.removeItem(`idiomas:examenFinal:progreso:${scope}:A1`)
    localStorage.removeItem(`idiomas:examenFinal:progreso:${scope}:A2`)
    localStorage.removeItem(`idiomas:examenFinal:progreso:${scope}:B1`)
    if (!uid) {
      localStorage.removeItem('idiomas:examenFinal:progreso')
      localStorage.removeItem('idiomas:examenFinal:progreso:A1')
      localStorage.removeItem('idiomas:examenFinal:progreso:A2')
    }
  } catch {
    // noop
  }
  await db.transaction('rw', db.tables, async () => {
    await Promise.all(db.tables.map((t) => t.clear()))
  })
}

export async function reiniciarRemoto(uid: string): Promise<number> {
  const fecha = Date.now()
  const lote = writeBatch(getDbRemota()!)
  lote.set(ref(uid, 'reinicio'), { fecha })
  for (const rama of RAMAS) lote.set(ref(uid, rama), { items: [], actualizado: fecha, reinicio: fecha })
  await lote.commit()
  return fecha
}

export async function reiniciarLocal(uid?: string, fecha?: number): Promise<void> {
  await vaciarLocal(uid)
  if (uid && fecha) apuntarReinicio(uid, fecha)
}

interface Remoto {
  paquete: Paquete
  reinicio: number
}

async function leerRemoto(uid: string): Promise<Remoto> {
  const out = vacio()
  const [marca, ...docs] = await Promise.all([
    getDoc(ref(uid, 'reinicio')),
    ...RAMAS.map((r) => getDoc(ref(uid, r)))
  ])
  const reinicio = marca.exists() ? Number(marca.data().fecha ?? 0) : 0
  RAMAS.forEach((rama, i) => {
    const d = docs[i]
    if (d.exists() && Number(d.data().reinicio ?? 0) === reinicio) out[rama] = (d.data().items ?? []) as never[]
  })
  return { paquete: out, reinicio }
}

async function escribirRemoto(uid: string, p: Paquete, reinicio: number): Promise<void> {
  const ahora = Date.now()
  await Promise.all(RAMAS.map((rama) => setDoc(ref(uid, rama), { items: p[rama], actualizado: ahora, reinicio })))
}

export interface ResultadoSync {
  ok: boolean
  cuando: number
  error?: string
  /** Se reinició el curso en otro aparato y aquí se acaba de vaciar la base. */
  vaciado?: boolean
}

export async function sincronizar(uid: string): Promise<ResultadoSync> {
  if (!getDbRemota()) return { ok: false, cuando: Date.now(), error: 'Firebase no está configurado' }
  // Protección extra: nunca sincronizar si la base IndexedDB activa no corresponde a este `uid`.
  if (uidActivo() !== uid) {
    return { ok: false, cuando: Date.now(), error: 'Base local aún no aislada para esta cuenta' }
  }
  let vaciado = false
  try {
    const remoto = await leerRemoto(uid)
    if (remoto.reinicio !== reinicioConocido(uid)) {
      if (remoto.reinicio) {
        await vaciarLocal(uid)
        vaciado = true
      }
      apuntarReinicio(uid, remoto.reinicio)
    }
    const unido = mezclaPaquetes(await leerLocal(), remoto.paquete)
    await escribirLocal(unido)
    await escribirRemoto(uid, unido, remoto.reinicio)
    const cuando = Date.now()
    localStorage.setItem(claveUltimo(uid), String(cuando))
    return { ok: true, cuando, vaciado }
  } catch (e) {
    return { ok: false, cuando: Date.now(), error: e instanceof Error ? e.message : String(e), vaciado }
  }
}

export function ultimaSync(uid?: string | null): number | null {
  const v = localStorage.getItem(claveUltimo(uid))
  return v ? Number(v) : null
}
