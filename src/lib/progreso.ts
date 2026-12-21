import { db } from '../db'
import { sincronizarPronto } from './autosync'
import { vocabPacksPorNivel, getVocabPack, nivelTieneContenido } from '../data/packs'
import { esHoy, inicioDeHoy, UN_DIA } from './fechas'
import { bloquesDeNivel, temasDeBloque, claveTema, claveBloque } from './curriculum'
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

// --- Puerta estricta de nivel (decisión 2026-12-20): A2 se desbloquea SOLO al aprobar Final A1 ---

export async function nivelDesbloqueado(nivel: NivelCurso): Promise<boolean> {
  if (nivel === 'A1') return true
  if (!nivelTieneContenido(nivel)) return false
  const a1 = await db.progresoNivel.get('A1')
  return a1?.estado === 'aprobado'
}

export async function nivelEnCurso(): Promise<NivelCurso> {
  if (await nivelDesbloqueado('A2')) return 'A2'
  return 'A1'
}

// El "tema en curso" de un nivel es el primer tema aún no aprobado (el orden codifica dependencias).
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
  const aprendidas = estados.filter((e) => e && e.estado !== 'nueva').length
  const hoy = estados.filter((e) => e && esHoy(e.fechaAprendida)).length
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
}

export interface EstadoExamenTema {
  disponible: boolean
  faltaVocab: boolean
  faltaGramatica: boolean
  aprendidas: number
  total: number
}

export async function estadoExamenTema(tema: number, nivel?: NivelCurso): Promise<EstadoExamenTema> {
  const n = nivel ?? (await nivelEnCurso())
  const resumen = await resumenVocabTema(tema, n)
  const pr = await db.progresoTema.get(claveTema(n, tema))
  const faltaGramatica = !pr?.gramaticaCompletada
  return {
    disponible: !faltaGramatica,
    faltaVocab: false,
    faltaGramatica,
    aprendidas: resumen.aprendidas,
    total: resumen.total
  }
}

// --- Reglas únicas de calificación (usadas tanto en DB como en UI para 0 discrepancias) ---

export function evaluarTema(notas: NotasBloque) {
  const g = notas.gramatica
  const l = notas.listening
  const r = notas.reading
  const w = notas.writing
  const s = notas.speaking
  const completas =
    g !== undefined && l !== undefined && r !== undefined && w !== undefined && s !== undefined
  const promedioHabilidades = completas ? Math.round((l + r + w + s) / 4) : 0
  const nota = completas ? Math.round((g + l + r + w + s) / 5) : 0
  const aprobado =
    completas &&
    g >= 80 &&
    l >= 60 &&
    r >= 60 &&
    w >= 60 &&
    s >= 60 &&
    promedioHabilidades >= 75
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
  const promedioHabilidades = completo ? Math.round((l + r + w + s) / 4) : 0
  const promedio = completo ? Math.round((v + g + l + r + w + s) / 6) : 0
  const aprobado =
    completo &&
    v >= 80 &&
    g >= 80 &&
    l >= 65 &&
    r >= 65 &&
    w >= 65 &&
    s >= 65 &&
    promedioHabilidades >= 75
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
  const promedioHabilidades = completas ? Math.round((l + r + w + s) / 4) : 0
  const aprobado =
    completas &&
    notaVocab >= 85 &&
    notaGramatica >= 80 &&
    l >= 70 &&
    r >= 70 &&
    w >= 70 &&
    s >= 70 &&
    promedioHabilidades >= 80
  return { completas, promedioHabilidades, aprobado }
}

// Registra el resultado del examen de tema con pisos mínimos individuales en TODAS las secciones.
export async function registrarExamenTema(
  tema: number,
  notas: NotasBloque,
  nivel?: NivelCurso
): Promise<boolean> {
  const n = nivel ?? (await nivelEnCurso())
  const { nota, aprobado } = evaluarTema(notas)
  const clave = claveTema(n, tema)
  const pr = (await db.progresoTema.get(clave)) ?? baseProgreso(tema, n)
  pr.nivel = n
  pr.intentos = (pr.intentos ?? 0) + 1
  pr.notaExamenTema = Math.max(pr.notaExamenTema ?? 0, nota)
  pr.notas = notas
  if (aprobado) pr.estado = 'aprobado'
  await db.progresoTema.put(pr)
  await registrarHistorial('tema', clave, nota, aprobado)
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

// --- Examen de bloque ---

export interface EstadoExamenBloque {
  disponible: boolean
  temasFaltantes: number[]
}

export async function estadoExamenBloque(
  bloque: number,
  nivel?: NivelCurso
): Promise<EstadoExamenBloque> {
  const n = nivel ?? (await nivelEnCurso())
  if (!(await nivelDesbloqueado(n))) {
    return { disponible: false, temasFaltantes: temasDeBloque(bloque, n) }
  }
  const temas = temasDeBloque(bloque, n)
  const progresos = await db.progresoTema.bulkGet(temas.map((t) => claveTema(n, t)))
  const temasFaltantes = temas.filter((_, i) => progresos[i]?.estado !== 'aprobado')
  return { disponible: temasFaltantes.length === 0, temasFaltantes }
}

function baseProgresoBloque(bloque: number, nivel: NivelCurso): ProgresoBloque {
  return { bloqueId: claveBloque(nivel, bloque), nivel, estado: 'en_curso', intentos: 0, notas: {} }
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

export async function registrarNotaBloque(
  bloque: number,
  habilidad: keyof NotasBloque,
  nota: number,
  nivel?: NivelCurso
): Promise<{ notas: NotasBloque; aprobado: boolean; completo: boolean }> {
  const n = nivel ?? (await nivelEnCurso())
  const clave = claveBloque(n, bloque)
  const pr = (await db.progresoBloque.get(clave)) ?? baseProgresoBloque(bloque, n)
  pr.nivel = n
  pr.notas = { ...(pr.notas ?? {}), [habilidad]: nota }
  const notas = pr.notas
  const { completo, promedio, aprobado } = evaluarBloque(notas)
  if (completo) {
    pr.intentos += 1
    if (aprobado) pr.estado = 'aprobado'
    await registrarHistorial('bloque', clave, promedio, aprobado)
  }
  await db.progresoBloque.put(pr)
  return { notas, aprobado, completo }
}

export async function reiniciarNotasBloque(bloque: number, nivel?: NivelCurso) {
  const n = nivel ?? (await nivelEnCurso())
  const clave = claveBloque(n, bloque)
  const pr = (await db.progresoBloque.get(clave)) ?? baseProgresoBloque(bloque, n)
  pr.nivel = n
  pr.notas = {}
  await db.progresoBloque.put(pr)
}

// --- Examen final por nivel ---

export async function estadoExamenFinal(
  nivel?: NivelCurso
): Promise<{ disponible: boolean; bloquesFaltantes: number[] }> {
  const n = nivel ?? (await nivelEnCurso())
  const bloques = bloquesDeNivel(n)
  if (!(await nivelDesbloqueado(n))) return { disponible: false, bloquesFaltantes: bloques }
  const progresos = await db.progresoBloque.bulkGet(bloques.map((b) => claveBloque(n, b)))
  const bloquesFaltantes = bloques.filter((_, i) => progresos[i]?.estado !== 'aprobado')
  return { disponible: bloquesFaltantes.length === 0, bloquesFaltantes }
}

function baseProgresoNivel(nivel: NivelCurso): ProgresoNivel {
  return { id: nivel, estado: 'en_curso', intentos: 0 }
}

export async function getProgresoNivel(nivel?: NivelCurso): Promise<ProgresoNivel | undefined> {
  const n = nivel ?? (await nivelEnCurso())
  return db.progresoNivel.get(n)
}

// Gate: 85% vocabulario, 80% gramática, ≥70% en cada destreza y ≥80% promedio habilidades.
export async function registrarExamenFinal(
  notaVocab: number,
  notaGramatica: number,
  notasHab: { listening?: number; reading?: number; writing?: number; speaking?: number },
  nivel?: NivelCurso
): Promise<boolean> {
  const n = nivel ?? (await nivelEnCurso())
  const { promedioHabilidades, aprobado } = evaluarFinal(notaVocab, notaGramatica, notasHab)
  const pr = (await db.progresoNivel.get(n)) ?? baseProgresoNivel(n)
  pr.intentos += 1
  pr.notaVocab = Math.max(pr.notaVocab ?? 0, notaVocab)
  pr.notaGramatica = Math.max(pr.notaGramatica ?? 0, notaGramatica)
  pr.notaHabilidades = Math.max(pr.notaHabilidades ?? 0, promedioHabilidades)
  pr.notasHab = {
    listening: Math.max(pr.notasHab?.listening ?? 0, notasHab.listening ?? 0),
    reading: Math.max(pr.notasHab?.reading ?? 0, notasHab.reading ?? 0),
    writing: Math.max(pr.notasHab?.writing ?? 0, notasHab.writing ?? 0),
    speaking: Math.max(pr.notasHab?.speaking ?? 0, notasHab.speaking ?? 0)
  }
  if (aprobado) pr.estado = 'aprobado'
  await db.progresoNivel.put(pr)
  await registrarHistorial(
    'final',
    n,
    Math.round((notaVocab + notaGramatica + promedioHabilidades) / 3),
    aprobado
  )
  return aprobado
}

// --- Historial y racha ---

export async function registrarHistorial(
  tipo: TipoExamenHistorial,
  ref: number | string,
  nota: number,
  aprobado: boolean
) {
  await db.historialExamenes.add({ tipo, ref, fecha: Date.now(), nota, aprobado })
  sincronizarPronto()
}

export async function obtenerHistorial(): Promise<HistorialExamen[]> {
  return db.historialExamenes.orderBy('fecha').reverse().toArray()
}

export async function resumenPalabrasGlobal() {
  const todas = await db.palabras.toArray()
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
    if (p.fechaAprendida) dias.add(inicioDeHoy(p.fechaAprendida))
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
