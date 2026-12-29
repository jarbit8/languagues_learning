import type { Pregunta, ListeningPack, ReadingPack, DialogoConTema, TextoReading, NivelCurso } from '../types'
import { vocabPacksPorNivel, getListening, getReading, getGramatica, dialogosDe, piezaDeExamen } from '../data/packs'
import { enunciadoListeningEnIngles, enunciadoReadingEnIngles, bloquesDeNivel, temasDeBloque } from './curriculum'
import { baraja, preguntaSignificadoEscrito, preguntaDeListening, preguntaDeEjercicio } from './preguntas'
import type { PiezaListeningExamen, PiezaReadingExamen } from './examenBloque'
import { db } from '../db'

export type ModoExamenFinal = 'intensivo' | 'exhaustivo' | 'completo'

export function construirVocabFinal(nivel: NivelCurso = 'A1'): Pregunta[] {
  const todos = vocabPacksPorNivel(nivel).flatMap((p) => p.conceptos)
  return baraja(todos).map(preguntaSignificadoEscrito)
}

// Intensivo = 100 tarjetas (~35 min vocab, total examen ~2 h); Exhaustivo = 200 tarjetas.
export async function construirVocabFinalRepresentativo(
  nivel: NivelCurso = 'A1',
  totalObjetivo = 100
): Promise<Pregunta[]> {
  const packs = vocabPacksPorNivel(nivel)
  const totalTemasNivel = packs.length || 24
  const todosEstados = await db.palabras.toArray()
  const porId = new Map(todosEstados.map((p) => [p.id, p]))
  const elegidos = []
  const bloques = bloquesDeNivel(nivel)
  let restantes = totalObjetivo
  for (let i = 0; i < bloques.length; i++) {
    const b = bloques[i]
    const temasLista = temasDeBloque(b, nivel)
    const temas = new Set(temasLista)
    const delBloque = packs.filter((p) => temas.has(p.tema)).flatMap((p) => p.conceptos)
    const cuota =
      i === bloques.length - 1
        ? Math.min(delBloque.length, Math.max(1, restantes))
        : Math.min(delBloque.length, Math.round((temasLista.length / totalTemasNivel) * totalObjetivo))
    restantes -= cuota
    const ordenadas = [...delBloque].sort((a, b2) => {
      const ea = porId.get(a.id)
      const eb = porId.get(b2.id)
      const pa = (ea?.estado === 'fallada' ? 10 : 0) + (ea?.fallosTotales ?? 0) * 2
      const pb = (eb?.estado === 'fallada' ? 10 : 0) + (eb?.fallosTotales ?? 0) * 2
      if (pb !== pa) return pb - pa
      return Math.random() - 0.5
    })
    const debiles = ordenadas.slice(0, Math.min(Math.floor(cuota / 2), delBloque.length))
    const resto = baraja(ordenadas.slice(debiles.length)).slice(0, Math.max(0, cuota - debiles.length))
    elegidos.push(...debiles, ...resto)
  }
  return baraja(elegidos).map(preguntaSignificadoEscrito)
}

// Intensivo = 24 ejercicios (1 inédito por cada uno de los 24 temas); Exhaustivo = 40 ejercicios.
export function construirGramaticaFinal(cuantas = 24, nivel: NivelCurso = 'A1'): Pregunta[] {
  const packs = vocabPacksPorNivel(nivel)
  const elegidos: Pregunta[] = []
  const sobrantes: Pregunta[] = []
  for (const p of packs) {
    const gram = getGramatica(p.tema, nivel)
    if (!gram) continue
    const ineditos = baraja((gram.ejerciciosExamen ?? []).map(preguntaDeEjercicio))
    const practica = baraja((gram.ejercicios ?? []).map(preguntaDeEjercicio))
    const pool = [...ineditos, ...practica]
    if (pool.length > 0) {
      elegidos.push(pool[0])
      sobrantes.push(...pool.slice(1))
    }
  }
  if (elegidos.length < cuantas) {
    elegidos.push(...baraja(sobrantes).slice(0, cuantas - elegidos.length))
  }
  return baraja(elegidos).slice(0, cuantas)
}

export interface SeccionListening {
  dialogos: DialogoConTema[]
  bloquesPreguntas: PiezaListeningExamen[]
  preguntas: Pregunta[]
}

export const TEMAS_LISTENING_FINAL_INTENSIVO = [2, 10, 18]
export const TEMAS_LISTENING_FINAL_EXHAUSTIVO = [2, 6, 10, 14, 18, 22]

export function construirListeningFinal(
  nivel: NivelCurso = 'A1',
  modo: ModoExamenFinal = 'intensivo'
): SeccionListening {
  const listaTemas = modo === 'intensivo' ? TEMAS_LISTENING_FINAL_INTENSIVO : TEMAS_LISTENING_FINAL_EXHAUSTIVO
  const packs = listaTemas
    .map((tema) => getListening(tema, nivel))
    .filter((d): d is ListeningPack => !!d)
  const dialogos = packs.map((p) => {
    const lista = dialogosDe(p)
    return lista.length >= 6 ? lista[5] : piezaDeExamen(lista, 4)
  })
  const enIngles = enunciadoListeningEnIngles(nivel)
  const bloquesPreguntas: PiezaListeningExamen[] = dialogos.map((d) => ({
    dialogo: d,
    preguntas: d.preguntas.map((q) => preguntaDeListening(q, enIngles))
  }))
  const preguntas = bloquesPreguntas.flatMap((b) => b.preguntas)
  return { dialogos, bloquesPreguntas, preguntas }
}

export interface SeccionReading {
  textos: TextoReading[]
  bloquesPreguntas: PiezaReadingExamen[]
  preguntas: Pregunta[]
}

export const TEMAS_READING_FINAL_INTENSIVO = [3, 11, 19]
export const TEMAS_READING_FINAL_EXHAUSTIVO = [3, 7, 11, 15, 19, 23]

export function construirReadingFinal(
  nivel: NivelCurso = 'A1',
  modo: ModoExamenFinal = 'intensivo'
): SeccionReading {
  const listaTemas = modo === 'intensivo' ? TEMAS_READING_FINAL_INTENSIVO : TEMAS_READING_FINAL_EXHAUSTIVO
  const packs = listaTemas
    .map((tema) => getReading(tema, nivel))
    .filter((p): p is ReadingPack => !!p)
  const bloquesPreguntas: PiezaReadingExamen[] = packs.map((p) => {
    const texto = p.textos.length >= 6 ? p.textos[5] : piezaDeExamen(p.textos, 4)
    const enIngles = enunciadoReadingEnIngles(nivel, p.tema)
    return {
      tema: p.tema,
      texto,
      preguntas: texto.preguntas.map((q) => preguntaDeListening(q, enIngles))
    }
  })
  const textos = bloquesPreguntas.map((b) => b.texto)
  const preguntas = bloquesPreguntas.flatMap((b) => b.preguntas)
  return { textos, bloquesPreguntas, preguntas }
}
