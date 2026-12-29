import { getGramatica, getVocabPack } from '../data/packs'
import { baraja, preguntaSignificadoEscrito, preguntaDeEjercicio } from './preguntas'
import type { NivelCurso, Pregunta } from '../types'

export type ModoExamenTema = 'intensivo' | 'exhaustivo'

export interface ExamenTema {
  vocab: Pregunta[]
  gramatica: Pregunta[]
}

// Examen del tema al día siguiente:
//   - Vocabulario: TODAS las palabras del tema (EN → ES escrito).
//   - Gramática: prioriza los ejercicios inéditos (`ejerciciosExamen`) hasta 15 preguntas.
export function construirExamenTema(
  tema: number,
  nivel: NivelCurso = 'A1',
  modo: ModoExamenTema = 'intensivo'
): ExamenTema {
  const vocabPack = getVocabPack(tema, nivel)
  const vocab = baraja(vocabPack?.conceptos ?? []).map(preguntaSignificadoEscrito)
  const pack = getGramatica(tema, nivel)
  if (!pack) return { vocab, gramatica: [] }
  const ineditos = baraja((pack.ejerciciosExamen ?? []).map(preguntaDeEjercicio))
  const practica = baraja((pack.ejercicios ?? []).map(preguntaDeEjercicio))
  const combinado = [...ineditos, ...practica]
  const limite = modo === 'intensivo' ? Math.min(15, combinado.length) : combinado.length
  return { vocab, gramatica: combinado.slice(0, limite) }
}
