import type { NivelCurso, NivelExpresion } from '../types'

// Niveles implementados en el curso, en orden estricto de progresión.
export const NIVELES: NivelCurso[] = ['A1', 'A2']

// Compatibilidad con código legado que referenciaba un nivel constante.
export const NIVEL_DEL_CURSO: NivelExpresion = 'A1'

export function nivelAnterior(nivel: NivelCurso): NivelCurso | undefined {
  const idx = NIVELES.indexOf(nivel)
  return idx > 0 ? NIVELES[idx - 1] : undefined
}

export function nivelSiguiente(nivel: NivelCurso): NivelCurso | undefined {
  const idx = NIVELES.indexOf(nivel)
  return idx >= 0 && idx + 1 < NIVELES.length ? NIVELES[idx + 1] : undefined
}

// Claves compuestas sin romper las filas legadas de A1 en Dexie ni en Firestore:
// en A1 se conservan los números 1..24 y 1..6; en A2+ van prefijadas ('A2:1'..'A2:24').
export function claveTema(nivel: NivelCurso, tema: number): number | string {
  return nivel === 'A1' ? tema : `${nivel}:${tema}`
}

export function claveBloque(nivel: NivelCurso, bloque: number): number | string {
  return nivel === 'A1' ? bloque : `${nivel}:${bloque}`
}

export function idPlanDe(nivel: NivelCurso): string {
  return nivel.toLowerCase()
}

// En A1 los enunciados de reading pasan a inglés en el T9 y listening sigue en español.
// En A2+ tanto listening como reading van en inglés desde el Tema 1 (estilo IELTS/CELPIP).
export function enunciadoReadingEnIngles(nivel: NivelCurso, tema: number): boolean {
  return nivel !== 'A1' || tema >= 9
}

export function enunciadoListeningEnIngles(nivel: NivelCurso): boolean {
  return nivel !== 'A1'
}

// Versión actual del mapa de bloques (3 = plan 9 semanas: A1 4 bloques 19 jornadas + A2 5 bloques 24 jornadas, 2026-12-29).
export const VERSION_BLOQUES = 3

// Bloques semanales del plan verano de 9 semanas (mar 29 dic 2026 → dom 28 feb 2027):
//   - A1 (4 bloques = 24 temas en 19 jornadas · Semanas 1–4 · 29 dic → 24 ene):
//       * B1 (4 jornadas · 29 dic–1 ene): T1, T2, T3, T4 → Sáb 2 Repaso · Dom 3 Ex. B1
//       * B2 (5 jornadas · 4–8 ene):      T5, T6, [T7+T8], T9, [T10+T11] → Sáb 9 Repaso · Dom 10 Ex. B2
//       * B3 (5 jornadas · 11–15 ene):    T12, [T13+T14], T15, [T16+T17], T18 → Sáb 16 Repaso · Dom 17 Ex. B3
//       * B4 (5 jornadas · 18–22 ene):    T19, [T20+T21], T22, T23, T24 → Sáb 23 Repaso · Dom 24 FINAL A1 (integrado con B4)
//   - A2 (5 bloques = 24 temas en 24 jornadas · Semanas 5–9 · 25 ene → 28 feb, 2 feb 🎂 libre):
//       * B1 (5 días · 25–29 ene):        T1–T5 → Sáb 30 Repaso · Dom 31 Ex. B1
//       * B2 (4 días · 1, 3–5 feb):       T6–T9 → Sáb 6 Repaso · Dom 7 Ex. B2
//       * B3 (5 días · 8–12 feb):         T10–T14 → Sáb 13 Repaso · Dom 14 Ex. B3
//       * B4 (5 días · 15–19 feb):        T15–T19 → Sáb 20 Repaso · Dom 21 Ex. B4
//       * B5 (5 días · 22–26 feb):        T20–T24 → Sáb 27 Repaso · Dom 28 FINAL A2 (integrado con B5)
export const BLOQUES_POR_NIVEL: Record<NivelCurso, number[][]> = {
  A1: [
    [1, 2, 3, 4],
    [5, 6, 7, 8, 9, 10, 11],
    [12, 13, 14, 15, 16, 17, 18],
    [19, 20, 21, 22, 23, 24]
  ],
  A2: [
    [1, 2, 3, 4, 5],
    [6, 7, 8, 9],
    [10, 11, 12, 13, 14],
    [15, 16, 17, 18, 19],
    [20, 21, 22, 23, 24]
  ]
}

// Jornadas semanales por bloque en modo 9 semanas (cada elemento es un día con 1 o 2 temas afines).
// En A1 solo se emparejan 5 duplas temáticas ligeras (T7+T8, T10+T11, T13+T14, T16+T17, T20+T21);
// Semana 1 (T1–T4), pasado/futuro (T22–T24) y todo A2 van estrictamente a 1 tema por día.
export const JORNADAS_POR_BLOQUE: Record<NivelCurso, number[][][]> = {
  A1: [
    [[1], [2], [3], [4]],
    [[5], [6], [7, 8], [9], [10, 11]],
    [[12], [13, 14], [15], [16, 17], [18]],
    [[19], [20, 21], [22], [23], [24]]
  ],
  A2: [
    [[1], [2], [3], [4], [5]],
    [[6], [7], [8], [9]],
    [[10], [11], [12], [13], [14]],
    [[15], [16], [17], [18], [19]],
    [[20], [21], [22], [23], [24]]
  ]
}

export function jornadasDeBloque(bloque: number, nivel: NivelCurso = 'A1'): number[][] {
  return JORNADAS_POR_BLOQUE[nivel][bloque - 1] ?? temasDeBloque(bloque, nivel).map((t) => [t])
}

export function totalJornadasSemanales(nivel: NivelCurso = 'A1'): number {
  return JORNADAS_POR_BLOQUE[nivel].reduce((s, b) => s + b.length, 0)
}

export function bloquesDeNivel(nivel: NivelCurso = 'A1'): number[] {
  return BLOQUES_POR_NIVEL[nivel].map((_, i) => i + 1)
}

export function totalBloquesDeNivel(nivel: NivelCurso = 'A1'): number {
  return BLOQUES_POR_NIVEL[nivel].length
}

export function temasDeBloque(bloque: number, nivel: NivelCurso = 'A1'): number[] {
  return BLOQUES_POR_NIVEL[nivel][bloque - 1] ?? []
}

export function bloqueDeTema(tema: number, nivel: NivelCurso = 'A1'): number {
  const lista = BLOQUES_POR_NIVEL[nivel]
  const idx = lista.findIndex((temas) => temas.includes(tema))
  return idx >= 0 ? idx + 1 : lista.length
}

// Reserva dinámica de temas cuya consigna secundaria (índice 1 en A1 de 3 consignas)
// la usan el Examen de Bloque (último tema de cada bloque) o el Examen Final (tema 20).
export function temasReservadosWritingExamen(nivel: NivelCurso = 'A1'): Set<number> {
  const reservados = new Set<number>([20])
  for (const b of bloquesDeNivel(nivel)) {
    const ultimo = temasDeBloque(b, nivel).at(-1)
    if (ultimo) reservados.add(ultimo)
  }
  return reservados
}

// Los archivos físicos /data/writing/bloque-1..4-en.json siguen organizados de 6 en 6.
export function bloqueArchivoWriting(tema: number): number {
  return Math.ceil(tema / 6)
}
