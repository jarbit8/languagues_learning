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
// en A1 se conservan los números 1..24 y 1..4; en A2+ van prefijadas ('A2:1'..'A2:24').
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

// 1 nivel = 4 bloques de 6 temas (skill curriculum).
export function bloqueDeTema(tema: number): number {
  return Math.ceil(tema / 6)
}

export function temasDeBloque(bloque: number): number[] {
  const inicio = (bloque - 1) * 6 + 1
  return Array.from({ length: 6 }, (_, i) => inicio + i)
}
