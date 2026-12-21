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

// Bloques semanales del plan verano 2026–2027 (11 semanas: 22 dic → 7 mar):
//   - A1 (6 bloques = 24 temas, Semanas 1–6): 3 + 4 + 5 + 5 + 5 + 2
//     (Sem 1: 22–24 dic [25 dic libre], Sem 2: 28–31 dic [1 ene libre], Sem 3–5: 5 días, Sem 6: T23–T24 + Final A1)
//   - A2 (5 bloques = 24 temas, Semanas 7–11): 4 + 5 + 5 + 5 + 5
//     (Sem 7: 1–5 feb [2 feb cumpleaños libre], Sem 8–11: 5 días, cierre Final A2 el 7 mar)
export const BLOQUES_POR_NIVEL: Record<NivelCurso, number[][]> = {
  A1: [
    [1, 2, 3],
    [4, 5, 6, 7],
    [8, 9, 10, 11, 12],
    [13, 14, 15, 16, 17],
    [18, 19, 20, 21, 22],
    [23, 24]
  ],
  A2: [
    [1, 2, 3, 4],
    [5, 6, 7, 8, 9],
    [10, 11, 12, 13, 14],
    [15, 16, 17, 18, 19],
    [20, 21, 22, 23, 24]
  ]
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

// Los archivos físicos /data/writing/bloque-1..4-en.json siguen organizados de 6 en 6.
export function bloqueArchivoWriting(tema: number): number {
  return Math.ceil(tema / 6)
}
