import { getGramatica } from '../data/packs'
import { baraja, preguntaDeEjercicio } from './preguntas'
import type { NivelCurso, Pregunta } from '../types'

export interface ExamenTema {
  gramatica: Pregunta[]
}

export function construirExamenTema(tema: number, nivel: NivelCurso = 'A1'): ExamenTema {
  return { gramatica: baraja((getGramatica(tema, nivel)?.ejercicios ?? []).map(preguntaDeEjercicio)) }
}
