import type { Pregunta, ListeningPack, ReadingPack, DialogoConTema, TextoReading, NivelCurso } from '../types'
import { temasDeBloque, enunciadoListeningEnIngles, enunciadoReadingEnIngles } from './curriculum'
import { getListening, getReading, getVocabPack, getGramatica, dialogosDe, piezaDeExamen } from '../data/packs'
import { preguntaDeListening, preguntaSignificadoEscrito, preguntaDeEjercicio, baraja } from './preguntas'

export function construirVocabBloque(bloque: number, nivel: NivelCurso = 'A1'): Pregunta[] {
  const conceptos = temasDeBloque(bloque).flatMap((t) => getVocabPack(t, nivel)?.conceptos ?? [])
  return baraja(conceptos).map(preguntaSignificadoEscrito)
}

export function construirGramaticaBloque(bloque: number, cuantas = 30, nivel: NivelCurso = 'A1'): Pregunta[] {
  const ejercicios = temasDeBloque(bloque).flatMap((tema) =>
    (getGramatica(tema, nivel)?.ejercicios ?? []).map(preguntaDeEjercicio)
  )
  return baraja(ejercicios).slice(0, cuantas)
}

export interface SeccionListening {
  dialogos: DialogoConTema[]
  preguntas: Pregunta[]
}

export function construirListeningBloque(bloque: number, nivel: NivelCurso = 'A1'): SeccionListening {
  const temas = temasDeBloque(bloque)
  const temasFuente = [temas[0], temas[2] ?? temas[0], temas[4] ?? temas[0]]
  const packs = temasFuente
    .map((tema) => getListening(tema, nivel))
    .filter((d): d is ListeningPack => !!d)
  // En A2 (6 piezas/tema), índice 5 (penúltimo) queda exclusivo para bloque/final sin repetir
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
  const temas = temasDeBloque(bloque)
  const fuente = [temas[1] ?? temas[0], temas[3] ?? temas[0], temas[5] ?? temas[0]]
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
