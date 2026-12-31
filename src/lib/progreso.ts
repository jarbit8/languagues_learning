import { db } from '../db'
import { sincronizarPronto } from './autosync'
import { vocabPacksPorNivel, getVocabPack, nivelTieneContenido } from '../data/packs'
import { esHoy, inicioDeHoy, UN_DIA } from './fechas'
import { NIVELES, bloquesDeNivel, temasDeBloque, claveTema, claveBloque, VERSION_BLOQUES } from './curriculum'
import type {
  ProgresoTema,
  ProgresoBloque,
  ProgresoNivel,
  NotasBloque,
  EstadoTema,
  TipoExamenHistorial,
  HistorialExamen,
  NivelCurso
} from '../types'

// --- Porcentajes exactos (P0 2026-12-29: nunca redondear hacia arriba sobre un umbral) ---
// Ej.: 169/200 = 84.5% (< 85%, NO aprueba Final); promedio 74.5% (< 75%, NO aprueba Tema/Bloque).

export function porcentajeExacto(aciertos: number, total: number): number {
  if (total <= 0) return 0
  return Math.round(((aciertos * 100) / total) * 100) / 100
}

export function formatPct(n?: number): string {
  if (n === undefined || !Number.isFinite(n)) return '0%'
  const redondeado2 = Math.round(n * 100) / 100
  return Number.isInteger(redondeado2) ? `${redondeado2}%` : `${Number(redondeado2.toFixed(1))}%`
}

export function nuevoAttemptId(prefijo = 'att'): string {
  return `${prefijo}-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`
}

function combinarMejorHistorico(prev?: NotasBloque, actual?: NotasBloque): NotasBloque | undefined {
  if (!actual) return prev
  const out: NotasBloque = { ...(prev ?? {}) }
  for (const k of Object.keys(actual) as (keyof NotasBloque)[]) {
    const v = actual[k]
    if (v !== undefined) out[k] = Math.max(out[k] ?? 0, v)
  }
  return out
}

// --- Puerta estricta de nivel (decisión 2026-12-20): A2 se desbloquea SOLO al aprobar Final A1 ---

export async function nivelDesbloqueado(nivel: NivelCurso): Promise<boolean> {
  if (nivel === 'A1') return true
  if (!nivelTieneContenido(nivel)) return false
  const anteriores = NIVELES.slice(0, NIVELES.indexOf(nivel))
  const previos = await db.progresoNivel.bulkGet(anteriores)
  return anteriores.length > 0 && previos.every((p) => p?.estado === 'aprobado')
}

export async function nivelEnCurso(): Promise<NivelCurso> {
  const filas = await db.progresoNivel.bulkGet(NIVELES)
  const i = NIVELES.findIndex((n, idx) => !nivelTieneContenido(n) || filas[idx]?.estado !== 'aprobado')
  if (i === -1) return NIVELES[NIVELES.length - 1]
  return nivelTieneContenido(NIVELES[i]) ? NIVELES[i] : NIVELES[Math.max(0, i - 1)]
}

export async function temaEnCurso(nivel?: NivelCurso): Promise<number> {
  const n = nivel ?? (await nivelEnCurso())
  const packs = vocabPacksPorNivel(n)
  if (packs.length === 0) return 1
  const claves = packs.map((p) => claveTema(n, p.tema))
  const progresos = await db.progresoTema.bulkGet(claves)
  for (let i = 0; i < packs.length; i++) {
    const pr = progresos[i]
    if (!pr || pr.estado !== 'aprobado') return packs[i].tema
  }
  return packs.at(-1)?.tema ?? 1
}

export async function resumenVocabTema(tema: number, nivel?: NivelCurso) {
  const n = nivel ?? (await nivelEnCurso())
  const pack = getVocabPack(tema, n)
  if (!pack) return { total: 0, aprendidas: 0, hoy: 0 }
  const ids = pack.conceptos.map((c) => c.id)
  const estados = await db.palabras.bulkGet(ids)
  const activas = estados.filter((e) => e && !e.descartada && e.estado !== 'nueva')
  const aprendidas = activas.length
  const hoy = activas.filter((e) => e && esHoy(e.fechaAprendida)).length
  return { total: ids.length, aprendidas, hoy }
}

function baseProgreso(tema: number, nivel: NivelCurso): ProgresoTema {
  return { temaId: claveTema(nivel, tema), nivel, estado: 'en_curso', intentos: 0 }
}

export async function getProgresoTema(tema: number, nivel?: NivelCurso): Promise<ProgresoTema | undefined> {
  const n = nivel ?? (await nivelEnCurso())
  return db.progresoTema.get(claveTema(n, tema))
}

export async function marcarGramaticaCompletada(tema: number, nivel?: NivelCurso) {
  const n = nivel ?? (await nivelEnCurso())
  const pr = (await db.progresoTema.get(claveTema(n, tema))) ?? baseProgreso(tema, n)
  pr.nivel = n
  pr.gramaticaCompletada = true
  await db.progresoTema.put(pr)
  sincronizarPronto()
}

export interface EstadoExamenTema {
  disponible: boolean
  faltaVocab: boolean
  faltaGramatica: boolean
  aprendidas: number
  minimoVocab: number
  total: number
}

export async function estadoExamenTema(tema: number, nivel?: NivelCurso): Promise<EstadoExamenTema> {
  const n = nivel ?? (await nivelEnCurso())
  const desbloqueado = await nivelDesbloqueado(n)
  const resumen = await resumenVocabTema(tema, n)
  const pr = await db.progresoTema.get(claveTema(n, tema))
  // Exige ver y marcar TODAS las palabras del tema + completar la gramática.
  const minimoVocab = resumen.total
  const faltaGramatica = !pr?.gramaticaCompletada
  const faltaVocab = resumen.aprendidas < minimoVocab
  return {
    disponible: desbloqueado && !faltaGramatica && !faltaVocab,
    faltaVocab,
    faltaGramatica,
    aprendidas: resumen.aprendidas,
    minimoVocab,
    total: resumen.total
  }
}

// --- Reglas únicas de calificación sin redondeo tramposo (DB === UI) ---

export function evaluarTema(notas: NotasBloque) {
  const v = notas.vocab
  const g = notas.gramatica
  const l = notas.listening
  const r = notas.reading
  const w = notas.writing
  const s = notas.speaking
  const completas =
    v !== undefined &&
    g !== undefined &&
    l !== undefined &&
    r !== undefined &&
    w !== undefined &&
    s !== undefined
  const promedioExacto = completas ? (l + r + w + s) / 4 : 0
  const notaExacta = completas ? (v + g + l + r + w + s) / 6 : 0
  const promedioHabilidades = Math.round(promedioExacto * 100) / 100
  const nota = Math.round(notaExacta * 100) / 100
  const aprobado =
    completas &&
    v >= 80 &&
    g >= 80 &&
    l >= 60 &&
    r >= 60 &&
    w >= 60 &&
    s >= 60 &&
    promedioExacto >= 75
  return { completas, promedioHabilidades, nota, aprobado }
}

export function evaluarBloque(notas: NotasBloque) {
  const v = notas.vocab
  const g = notas.gramatica
  const l = notas.listening
  const r = notas.reading
  const w = notas.writing
  const s = notas.speaking
  const completo =
    v !== undefined &&
    g !== undefined &&
    l !== undefined &&
    r !== undefined &&
    w !== undefined &&
    s !== undefined
  const promedioHabExacto = completo ? (l + r + w + s) / 4 : 0
  const promedioExacto = completo ? (v + g + l + r + w + s) / 6 : 0
  const promedioHabilidades = Math.round(promedioHabExacto * 100) / 100
  const promedio = Math.round(promedioExacto * 100) / 100
  const aprobado =
    completo &&
    v >= 80 &&
    g >= 80 &&
    l >= 65 &&
    r >= 65 &&
    w >= 65 &&
    s >= 65 &&
    promedioHabExacto >= 75
  return { completo, promedioHabilidades, promedio, aprobado }
}

export function evaluarFinal(
  notaVocab: number,
  notaGramatica: number,
  notasHab: { listening?: number; reading?: number; writing?: number; speaking?: number }
) {
  const l = notasHab.listening
  const r = notasHab.reading
  const w = notasHab.writing
  const s = notasHab.speaking
  const completas = l !== undefined && r !== undefined && w !== undefined && s !== undefined
  const promedioHabExacto = completas ? (l + r + w + s) / 4 : 0
  const promedioHabilidades = Math.round(promedioHabExacto * 100) / 100
  const aprobado =
    completas &&
    notaVocab >= 85 &&
    notaGramatica >= 80 &&
    l >= 70 &&
    r >= 70 &&
    w >= 70 &&
    s >= 70 &&
    promedioHabExacto >= 80
  return { completas, promedioHabilidades, aprobado }
}

// Registra un intento completo de examen de tema de forma atómica con validación de prerrequisitos.
export async function registrarExamenTema(
  tema: number,
  notas: NotasBloque,
  nivel?: NivelCurso,
  attemptId = nuevoAttemptId('tema')
): Promise<boolean> {
  const n = nivel ?? (await nivelEnCurso())
  const gate = await estadoExamenTema(tema, n)
  const { nota, aprobado: aprobadoPorNotas } = evaluarTema(notas)
  const aprobado = gate.disponible && aprobadoPorNotas
  const clave = claveTema(n, tema)
  const ahora = Date.now()

  await db.transaction('rw', [db.progresoTema, db.historialExamenes], async () => {
    const pr = (await db.progresoTema.get(clave)) ?? baseProgreso(tema, n)
    pr.nivel = n
    pr.intentos = (pr.intentos ?? 0) + 1
    pr.notaExamenTema = Math.max(pr.notaExamenTema ?? 0, nota)
    pr.mejorNotas = combinarMejorHistorico(pr.mejorNotas, notas)
    // Si ya estaba aprobado, conserva el intento aprobatorio intacto; si no, guarda el último intento.
    if (aprobado) {
      pr.estado = 'aprobado'
      pr.notas = notas
      pr.notasAprobacion = notas
      pr.attemptId = attemptId
      pr.ultimaFecha = ahora
    } else if (pr.estado !== 'aprobado') {
      pr.notas = notas
      pr.attemptId = attemptId
      pr.ultimaFecha = ahora
    }
    await db.progresoTema.put(pr)
    await db.historialExamenes.add({
      tipo: 'tema',
      ref: clave,
      fecha: ahora,
      nota: Math.round(nota * 100) / 100,
      aprobado,
      attemptId
    })
  })
  sincronizarPronto()
  return aprobado
}

// --- Mapa de temas (Progreso) ---

export async function mapaTemas(nivel?: NivelCurso): Promise<{ tema: number; estado: EstadoTema }[]> {
  const n = nivel ?? (await nivelEnCurso())
  const packs = vocabPacksPorNivel(n)
  const desbloqueado = await nivelDesbloqueado(n)
  if (!desbloqueado) {
    return packs.map((p) => ({ tema: p.tema, estado: 'bloqueado' as const }))
  }
  const actual = await temaEnCurso(n)
  const progresos = await db.progresoTema.bulkGet(packs.map((p) => claveTema(n, p.tema)))
  return packs.map((p, i) => {
    const pr = progresos[i]
    if (pr?.estado === 'aprobado') return { tema: p.tema, estado: 'aprobado' as const }
    if (p.tema === actual) return { tema: p.tema, estado: 'en_curso' as const }
    if (p.tema < actual) return { tema: p.tema, estado: 'aprobado' as const }
    return { tema: p.tema, estado: 'bloqueado' as const }
  })
}

// --- Examen de bloque (atómico por attemptId: 0 mezcla entre intentos) ---

export interface EstadoExamenBloque {
  disponible: boolean
  temasFaltantes: number[]
  vocabFaltantes: number
  vocabTotal: number
}

export async function estadoExamenBloque(
  bloque: number,
  nivel?: NivelCurso
): Promise<EstadoExamenBloque> {
  const n = nivel ?? (await nivelEnCurso())
  const temas = temasDeBloque(bloque, n)
  const idsBloque = temas.flatMap((t) => (getVocabPack(t, n)?.conceptos ?? []).map((c) => c.id))
  const vocabTotal = idsBloque.length
  if (!(await nivelDesbloqueado(n))) {
    return { disponible: false, temasFaltantes: temas, vocabFaltantes: vocabTotal, vocabTotal }
  }
  const progresos = await db.progresoTema.bulkGet(temas.map((t) => claveTema(n, t)))
  const temasFaltantes = temas.filter((_, i) => progresos[i]?.estado !== 'aprobado')
  const estadosVocab = await db.palabras.bulkGet(idsBloque)
  const marcadas = estadosVocab.filter((e) => e && !e.descartada && e.estado !== 'nueva').length
  const vocabFaltantes = Math.max(0, vocabTotal - marcadas)
  return {
    disponible: temasFaltantes.length === 0 && vocabFaltantes === 0,
    temasFaltantes,
    vocabFaltantes,
    vocabTotal
  }
}

function baseProgresoBloque(bloque: number, nivel: NivelCurso): ProgresoBloque {
  return {
    bloqueId: claveBloque(nivel, bloque),
    nivel,
    estado: 'en_curso',
    intentos: 0,
    versionBloques: VERSION_BLOQUES
  }
}

export async function getProgresoBloque(
  bloque: number,
  nivel?: NivelCurso
): Promise<ProgresoBloque | undefined> {
  const n = nivel ?? (await nivelEnCurso())
  return db.progresoBloque.get(claveBloque(n, bloque))
}

export async function bloqueEnCurso(nivel?: NivelCurso): Promise<number> {
  const n = nivel ?? (await nivelEnCurso())
  const bloques = bloquesDeNivel(n)
  const claves = bloques.map((b) => claveBloque(n, b))
  const progresos = await db.progresoBloque.bulkGet(claves)
  for (let i = 0; i < bloques.length; i++) {
    const pr = progresos[i]
    if (!pr || pr.estado !== 'aprobado') return bloques[i]
  }
  return bloques.at(-1) ?? 1
}

// Registra un examen de bloque COMPLETO en una única transacción atómica (1 intento = 1 registro).
export async function registrarExamenBloque(
  bloque: number,
  notas: NotasBloque,
  nivel?: NivelCurso,
  attemptId = nuevoAttemptId('bloque')
): Promise<{ notas: NotasBloque; promedio: number; promedioHabilidades: number; aprobado: boolean }> {
  const n = nivel ?? (await nivelEnCurso())
  const gate = await estadoExamenBloque(bloque, n)
  const { promedio, promedioHabilidades, aprobado: aprobadoPorNotas } = evaluarBloque(notas)
  const aprobado = gate.disponible && aprobadoPorNotas
  const clave = claveBloque(n, bloque)
  const ahora = Date.now()

  await db.transaction('rw', [db.progresoBloque, db.historialExamenes], async () => {
    const pr = (await db.progresoBloque.get(clave)) ?? baseProgresoBloque(bloque, n)
    pr.nivel = n
    pr.versionBloques = VERSION_BLOQUES
    pr.intentos = (pr.intentos ?? 0) + 1
    pr.mejorNotas = combinarMejorHistorico(pr.mejorNotas, notas)
    if (aprobado) {
      pr.estado = 'aprobado'
      pr.notas = notas
      pr.notasAprobacion = notas
      pr.attemptId = attemptId
      pr.ultimaFecha = ahora
    } else if (pr.estado !== 'aprobado') {
      pr.notas = notas
      pr.attemptId = attemptId
      pr.ultimaFecha = ahora
    }
    await db.progresoBloque.put(pr)
    await db.historialExamenes.add({
      tipo: 'bloque',
      ref: clave,
      fecha: ahora,
      nota: promedio,
      aprobado,
      attemptId
    })
  })
  sincronizarPronto()
  return { notas, promedio, promedioHabilidades, aprobado }
}

// --- Examen final por nivel (atómico + integrado con el último bloque) ---
// Para evitar rendir dos exámenes largos el mismo domingo (cierre de B4/B5 + Final), el Examen
// Final se habilita en cuanto estén aprobados los bloques previos (B1..B(N-1)) Y TODOS los temas
// del último bloque (o el último bloque ya aprobado). Al aprobar el Final, el último bloque queda
// certificado en la misma transacción atómica.

export async function estadoExamenFinal(
  nivel?: NivelCurso
): Promise<{ disponible: boolean; bloquesFaltantes: number[]; temasUltimoBloqueFaltantes: number[] }> {
  const n = nivel ?? (await nivelEnCurso())
  const bloques = bloquesDeNivel(n)
  const ultimoBloque = bloques[bloques.length - 1]
  if (!(await nivelDesbloqueado(n))) {
    return { disponible: false, bloquesFaltantes: bloques, temasUltimoBloqueFaltantes: [] }
  }
  const previos = bloques.slice(0, -1)
  const progPrevios = await db.progresoBloque.bulkGet(previos.map((b) => claveBloque(n, b)))
  const bloquesFaltantes = previos.filter((_, i) => progPrevios[i]?.estado !== 'aprobado')

  const progUltimo = await db.progresoBloque.get(claveBloque(n, ultimoBloque))
  let temasUltimoBloqueFaltantes: number[] = []
  if (progUltimo?.estado !== 'aprobado') {
    const temasUlt = temasDeBloque(ultimoBloque, n)
    const progTemas = await db.progresoTema.bulkGet(temasUlt.map((t) => claveTema(n, t)))
    temasUltimoBloqueFaltantes = temasUlt.filter((_, i) => progTemas[i]?.estado !== 'aprobado')
  }

  return {
    disponible: bloquesFaltantes.length === 0 && temasUltimoBloqueFaltantes.length === 0,
    bloquesFaltantes,
    temasUltimoBloqueFaltantes
  }
}

function baseProgresoNivel(nivel: NivelCurso): ProgresoNivel {
  return { id: nivel, estado: 'en_curso', intentos: 0 }
}

export async function getProgresoNivel(nivel?: NivelCurso): Promise<ProgresoNivel | undefined> {
  const n = nivel ?? (await nivelEnCurso())
  return db.progresoNivel.get(n)
}

// Gate: 85% vocabulario, 80% gramática, ≥70% en cada destreza y ≥80% promedio habilidades (sin redondeo).
// Valida todos los bloques previos + todos los temas del último bloque; al aprobar certifica también el último bloque.
export async function registrarExamenFinal(
  notaVocab: number,
  notaGramatica: number,
  notasHab: { listening?: number; reading?: number; writing?: number; speaking?: number },
  nivel?: NivelCurso,
  attemptId = nuevoAttemptId('final')
): Promise<boolean> {
  const n = nivel ?? (await nivelEnCurso())
  const gate = await estadoExamenFinal(n)
  const { promedioHabilidades, aprobado: aprobadoPorNotas } = evaluarFinal(notaVocab, notaGramatica, notasHab)
  const aprobado = gate.disponible && aprobadoPorNotas
  const ahora = Date.now()
  const notasCompletas: NotasBloque = {
    vocab: notaVocab,
    gramatica: notaGramatica,
    listening: notasHab.listening,
    reading: notasHab.reading,
    writing: notasHab.writing,
    speaking: notasHab.speaking
  }
  const ultimoBloque = bloquesDeNivel(n).at(-1)

  await db.transaction('rw', [db.progresoNivel, db.progresoBloque, db.historialExamenes], async () => {
    const pr = (await db.progresoNivel.get(n)) ?? baseProgresoNivel(n)
    pr.intentos = (pr.intentos ?? 0) + 1
    pr.mejorNotas = combinarMejorHistorico(pr.mejorNotas, notasCompletas)
    if (aprobado) {
      pr.estado = 'aprobado'
      pr.notaVocab = notaVocab
      pr.notaGramatica = notaGramatica
      pr.notaHabilidades = promedioHabilidades
      pr.notasHab = { ...notasHab }
      pr.attemptId = attemptId
      pr.ultimaFecha = ahora
      if (ultimoBloque) {
        const claveUlt = claveBloque(n, ultimoBloque)
        const prB = (await db.progresoBloque.get(claveUlt)) ?? baseProgresoBloque(ultimoBloque, n)
        if (prB.estado !== 'aprobado') {
          prB.estado = 'aprobado'
          prB.notas = notasCompletas
          prB.notasAprobacion = notasCompletas
          prB.mejorNotas = combinarMejorHistorico(prB.mejorNotas, notasCompletas)
          prB.attemptId = attemptId
          prB.ultimaFecha = ahora
          prB.versionBloques = VERSION_BLOQUES
          prB.intentos = Math.max(1, prB.intentos ?? 0)
          await db.progresoBloque.put(prB)
        }
      }
    } else if (pr.estado !== 'aprobado') {
      pr.notaVocab = notaVocab
      pr.notaGramatica = notaGramatica
      pr.notaHabilidades = promedioHabilidades
      pr.notasHab = { ...notasHab }
      pr.attemptId = attemptId
      pr.ultimaFecha = ahora
    }
    await db.progresoNivel.put(pr)
    await db.historialExamenes.add({
      tipo: 'final',
      ref: n,
      fecha: ahora,
      nota: Math.round(((notaVocab + notaGramatica + promedioHabilidades) / 3) * 100) / 100,
      aprobado,
      attemptId
    })
  })
  sincronizarPronto()
  return aprobado
}

// --- Historial y racha ---

export async function registrarHistorial(
  tipo: TipoExamenHistorial,
  ref: number | string,
  nota: number,
  aprobado: boolean,
  attemptId?: string
) {
  await db.historialExamenes.add({ tipo, ref, fecha: Date.now(), nota, aprobado, attemptId })
  sincronizarPronto()
}

export async function obtenerHistorial(): Promise<HistorialExamen[]> {
  return db.historialExamenes.orderBy('fecha').reverse().toArray()
}

export async function resumenPalabrasGlobal() {
  const todas = (await db.palabras.toArray()).filter((p) => !p.descartada && p.estado !== 'nueva')
  return {
    dominadas: todas.filter((p) => p.estado === 'dominada').length,
    enRepaso: todas.filter((p) => p.estado === 'aprendida' || p.estado === 'fallada').length,
    debiles: todas.filter((p) => p.fallosTotales >= 2).length,
    totalMarcadas: todas.length
  }
}

export async function calcularRacha(): Promise<number> {
  const [palabras, examenes] = await Promise.all([db.palabras.toArray(), db.historialExamenes.toArray()])
  const dias = new Set<number>()
  palabras.forEach((p) => {
    if (!p.descartada && p.estado !== 'nueva' && p.fechaAprendida) dias.add(inicioDeHoy(p.fechaAprendida))
  })
  examenes.forEach((e) => dias.add(inicioDeHoy(e.fecha)))
  let racha = 0
  let cursor = inicioDeHoy()
  while (dias.has(cursor)) {
    racha++
    cursor -= UN_DIA
  }
  return racha
}
