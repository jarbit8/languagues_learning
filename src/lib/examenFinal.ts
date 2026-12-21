import type { Pregunta, ListeningPack, ReadingPack, DialogoConTema, TextoReading, NivelCurso } from '../types'
import { vocabPacksPorNivel, getListening, getReading, getGramatica, dialogosDe, piezaDeExamen } from '../data/packs'
import { enunciadoListeningEnIngles, enunciadoReadingEnIngles, temasDeBloque } from './curriculum'
import { baraja, preguntaSignificadoEscrito, preguntaDeListening, preguntaDeEjercicio } from './preguntas'
import { db } from '../db'

// Examen final: ofrece tanto modo REPRESENTATIVO (200 palabras balanceadas por bloque, priorizando
// palabras con más fallos, ~65 min) como modo COMPLETO (todo el vocabulario del nivel con pausa).
export function construirVocabFinal(nivel: NivelCurso = 'A1'): Pregunta[] {
  const todos = vocabPacksPorNivel(nivel).flatMap((p) => p.conceptos)
  return baraja(todos).map(preguntaSignificadoEscrito)
}

export async function construirVocabFinalRepresentativo(
  nivel: NivelCurso = 'A1',
  porBloque = 50
): Promise<Pregunta[]> {
  const packs = vocabPacksPorNivel(nivel)
  const todosEstados = await db.palabras.toArray()
  const porId = new Map(todosEstados.map((p) => [p.id, p]))
  const elegidos = []
  for (const b of [1, 2, 3, 4]) {
    const temas = new Set(temasDeBloque(b))
    const delBloque = packs.filter((p) => temas.has(p.tema)).flatMap((p) => p.conceptos)
    // Prioriza palabras débiles/falladas y completa con muestra aleatoria balanceada del bloque.
    const ordenadas = [...delBloque].sort((a, b2) => {
      const ea = porId.get(a.id)
      const eb = porId.get(b2.id)
      const pa = (ea?.estado === 'fallada' ? 10 : 0) + (ea?.fallosTotales ?? 0) * 2
      const pb = (eb?.estado === 'fallada' ? 10 : 0) + (eb?.fallosTotales ?? 0) * 2
      if (pb !== pa) return pb - pa
      return Math.random() - 0.5
    })
    const debiles = ordenadas.slice(0, Math.min(20, Math.floor(porBloque / 2)))
    const resto = baraja(ordenadas.slice(debiles.length)).slice(0, Math.max(0, porBloque - debiles.length))
    elegidos.push(...debiles, ...resto)
  }
  return baraja(elegidos).map(preguntaSignificadoEscrito)
}

export function construirGramaticaFinal(cuantas = 40, nivel: NivelCurso = 'A1'): Pregunta[] {
  const ejercicios = vocabPacksPorNivel(nivel).flatMap((p) =>
    (getGramatica(p.tema, nivel)?.ejercicios ?? []).map(preguntaDeEjercicio)
  )
  return baraja(ejercicios).slice(0, cuantas)
}

export interface SeccionListening {
  dialogos: DialogoConTema[]
  preguntas: Pregunta[]
}

export function construirListeningFinal(nivel: NivelCurso = 'A1'): SeccionListening {
  // Temas distintos a los de examen de bloque (que usan 1,3,5 de cada bloque → 1,3,5,7,9,11,13,15,17,19,21,23).
  const packs = [2, 6, 10, 14, 18, 22]
    .map((tema) => getListening(tema, nivel))
    .filter((d): d is ListeningPack => !!d)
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

export function construirReadingFinal(nivel: NivelCurso = 'A1'): SeccionReading {
  // Temas impares (distintos a los de examen de bloque que usan 2,4,6 de cada bloque).
  const packs = [3, 7, 11, 15, 19, 23]
    .map((tema) => getReading(tema, nivel))
    .filter((p): p is ReadingPack => !!p)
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
