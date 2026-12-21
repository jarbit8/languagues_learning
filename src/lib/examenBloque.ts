import type { Pregunta, ListeningPack, ReadingPack, DialogoConTema, TextoReading, NivelCurso } from '../types'
import { temasDeBloque, enunciadoListeningEnIngles, enunciadoReadingEnIngles } from './curriculum'
import { getListening, getReading, getVocabPack, getGramatica, dialogosDe, piezaDeExamen } from '../data/packs'
import { preguntaDeListening, preguntaSignificadoEscrito, preguntaDeEjercicio, baraja } from './preguntas'

// Temas reservados a los exámenes finales (ver examenFinal.ts), para evitar cualquier solapamiento
// entre exámenes de bloque semanales y el examen final del nivel.
const RESERVADOS_LISTENING_FINAL = new Set([2, 6, 10, 14, 18, 22])
const RESERVADOS_READING_FINAL = new Set([3, 7, 11, 15, 19, 23])

function elegirTemasUnicos(temas: number[], reservados: Set<number>, maxPiezas = 3): number[] {
  const libres = temas.filter((t) => !reservados.has(t))
  const unicos = [...new Set(libres.length > 0 ? libres : temas)]
  if (unicos.length <= maxPiezas) return unicos
  // Toma inicio, centro y fin para cubrir todo el bloque semanal sin repetir temas.
  return [unicos[0], unicos[Math.floor(unicos.length / 2)], unicos[unicos.length - 1]]
}

export function construirVocabBloque(bloque: number, nivel: NivelCurso = 'A1'): Pregunta[] {
  const conceptos = temasDeBloque(bloque, nivel).flatMap((t) => getVocabPack(t, nivel)?.conceptos ?? [])
  return baraja(conceptos).map(preguntaSignificadoEscrito)
}

export function construirGramaticaBloque(bloque: number, cuantas?: number, nivel: NivelCurso = 'A1'): Pregunta[] {
  const temas = temasDeBloque(bloque, nivel)
  const ejercicios = temas.flatMap((tema) =>
    (getGramatica(tema, nivel)?.ejercicios ?? []).map(preguntaDeEjercicio)
  )
  const meta = cuantas ?? Math.min(30, Math.max(12, temas.length * 6))
  return baraja(ejercicios).slice(0, meta)
}

export interface SeccionListening {
  dialogos: DialogoConTema[]
  preguntas: Pregunta[]
}

export function construirListeningBloque(bloque: number, nivel: NivelCurso = 'A1'): SeccionListening {
  const temas = temasDeBloque(bloque, nivel)
  const temasFuente = elegirTemasUnicos(temas, RESERVADOS_LISTENING_FINAL, 3)
  const packs = temasFuente
    .map((tema) => getListening(tema, nivel))
    .filter((d): d is ListeningPack => !!d)
  // En A2 (6 piezas/tema), índice 5 queda exclusivo para bloque/final sin repetir
  // el examen de tema (índice 4). En A1 (5 piezas), usa la pieza reservada de examen.
  const dialogos = packs.map((p) => {
    const lista = dialogosDe(p)
    return lista.length >= 6 ? lista[5] : piezaDeExamen(lista, 4)
  })
  const enIngles = enunciadoListeningEnIngles(nivel)
  const preguntas = baraja(dialogos.flatMap((d) => d.preguntas.map((q) => preguntaDeListening(q, enIngles))))
  return { dialogos, preguntas }
}

export interface SeccionReading {
  textos: TextoReading[]
  preguntas: Pregunta[]
}

export function construirReadingBloque(bloque: number, nivel: NivelCurso = 'A1'): SeccionReading {
  const temas = temasDeBloque(bloque, nivel)
  const fuente = elegirTemasUnicos(temas, RESERVADOS_READING_FINAL, 3)
  const packs = fuente.map((tema) => getReading(tema, nivel)).filter((p): p is ReadingPack => !!p)
  const textosConTema = packs.map((p) => ({
    tema: p.tema,
    texto: p.textos.length >= 6 ? p.textos[5] : piezaDeExamen(p.textos, 4)
  }))
  const textos: TextoReading[] = textosConTema.map((x) => x.texto)
  const preguntas = baraja(
    textosConTema.flatMap((x) => {
      const enIngles = enunciadoReadingEnIngles(nivel, x.tema)
      return x.texto.preguntas.map((p) => preguntaDeListening(p, enIngles))
    })
  )
  return { textos, preguntas }
}
