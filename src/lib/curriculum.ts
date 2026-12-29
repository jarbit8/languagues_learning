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

// Versión actual del mapa de bloques (2 = 5 bloques por nivel: 4+5+5+5+5, 2026-12-29).
export const VERSION_BLOQUES = 2

// Bloques semanales del plan verano 2026–2027 (10 semanas exactas: lun 28 dic → dom 7 mar):
//   - A1 (5 bloques = 24 temas, Semanas 1–5 · 28 dic → 31 ene): 4 + 5 + 5 + 5 + 5
//     (Sem 1: 28–31 dic [1 ene libre], Sem 2–4: 5 días + Sáb repaso + Dom examen, Sem 5: T20–T24 + Sáb Repaso/B5 + Dom 31 ene Final A1)
//   - A2 (5 bloques = 24 temas, Semanas 6–10 · 1 feb → 7 mar): 4 + 5 + 5 + 5 + 5
//     (Sem 6: 1, 3–5 feb [2 feb cumpleaños libre], Sem 7–9: 5 días + Sáb repaso + Dom examen, Sem 10: T20–T24 + Sáb Repaso/B5 + Dom 7 mar Final A2)
export const BLOQUES_POR_NIVEL: Record<NivelCurso, number[][]> = {
  A1: [
    [1, 2, 3, 4],
    [5, 6, 7, 8, 9],
    [10, 11, 12, 13, 14],
    [15, 16, 17, 18, 19],
    [20, 21, 22, 23, 24]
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

// Reserva dinámica de temas cuya consigna secundaria (índice 1 en A1 de 3 consignas)
// la usan el Examen de Bloque (último tema de cada bloque) o el Examen Final (tema 20).
// Así cambiar los bloques nunca deja visibles consignas oficiales en práctica libre.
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
