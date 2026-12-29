import { getGramatica } from '../data/packs'
import { baraja, preguntaDeEjercicio } from './preguntas'
import type { NivelCurso, Pregunta } from '../types'

export type ModoExamenTema = 'intensivo' | 'exhaustivo'

export interface ExamenTema {
  gramatica: Pregunta[]
}

// Prioriza los ejercicios inéditos (`ejerciciosExamen`) para que el examen del tema no pueda
// aprobarse memorizando exactamente los mismos enunciados de la práctica.
// En modalidad intensiva limita a 15 preguntas (~35–40 min total del examen de tema).
export function construirExamenTema(
  tema: number,
  nivel: NivelCurso = 'A1',
  modo: ModoExamenTema = 'intensivo'
): ExamenTema {
  const pack = getGramatica(tema, nivel)
  if (!pack) return { gramatica: [] }
  const ineditos = baraja((pack.ejerciciosExamen ?? []).map(preguntaDeEjercicio))
  const practica = baraja((pack.ejercicios ?? []).map(preguntaDeEjercicio))
  const combinado = [...ineditos, ...practica]
  const limite = modo === 'intensivo' ? Math.min(15, combinado.length) : combinado.length
  return { gramatica: combinado.slice(0, limite) }
}
