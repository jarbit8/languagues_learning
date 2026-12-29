import type { Pregunta, ListeningPack, ReadingPack, DialogoConTema, TextoReading, NivelCurso } from '../types'
import { temasDeBloque, enunciadoListeningEnIngles, enunciadoReadingEnIngles } from './curriculum'
import { getListening, getReading, getVocabPack, getGramatica, dialogosDe, piezaDeExamen } from '../data/packs'
import { preguntaDeListening, preguntaSignificadoEscrito, preguntaDeEjercicio, baraja } from './preguntas'
import { db } from '../db'

export type ModoExamenBloque = 'intensivo' | 'exhaustivo'

// Temas reservados a los exámenes finales (ver examenFinal.ts), garantizando 0 solapamiento
// entre exámenes de bloque y el examen final del nivel.
export const RESERVADOS_LISTENING_FINAL = new Set([2, 6, 10, 14, 18, 22])
export const RESERVADOS_READING_FINAL = new Set([3, 7, 11, 15, 19, 23])

function elegirTemasUnicos(temas: number[], reservados: Set<number>, maxPiezas = 2): number[] {
  const libres = temas.filter((t) => !reservados.has(t))
  const unicos = [...new Set(libres.length > 0 ? libres : temas)]
  if (unicos.length <= maxPiezas) return unicos
  if (maxPiezas === 2) return [unicos[0], unicos[unicos.length - 1]]
  return [unicos[0], unicos[Math.floor(unicos.length / 2)], unicos[unicos.length - 1]]
}

// Exhaustivo: todo el vocabulario del bloque (~153–212 tarjetas).
export function construirVocabBloque(bloque: number, nivel: NivelCurso = 'A1'): Pregunta[] {
  const conceptos = temasDeBloque(bloque, nivel).flatMap((t) => getVocabPack(t, nivel)?.conceptos ?? [])
  return baraja(conceptos).map(preguntaSignificadoEscrito)
}

// Intensivo (recomendado · 60 tarjetas): muestra balanceada cubriendo TODOS los temas del bloque
// y priorizando las palabras falladas o con más errores previos.
export async function construirVocabBloqueRepresentativo(
  bloque: number,
  nivel: NivelCurso = 'A1',
  totalObjetivo = 60
): Promise<Pregunta[]> {
  const temas = temasDeBloque(bloque, nivel)
  const todosEstados = await db.palabras.toArray()
  const porId = new Map(todosEstados.map((p) => [p.id, p]))
  const elegidos = []
  let restantes = totalObjetivo

  for (let i = 0; i < temas.length; i++) {
    const conceptos = getVocabPack(temas[i], nivel)?.conceptos ?? []
    const cuota =
      i === temas.length - 1
        ? Math.min(conceptos.length, Math.max(1, restantes))
        : Math.min(conceptos.length, Math.round(totalObjetivo / temas.length))
    restantes -= cuota
    const ordenados = [...conceptos].sort((a, b) => {
      const ea = porId.get(a.id)
      const eb = porId.get(b.id)
      const pa = (ea?.estado === 'fallada' ? 10 : 0) + (ea?.fallosTotales ?? 0) * 2
      const pb = (eb?.estado === 'fallada' ? 10 : 0) + (eb?.fallosTotales ?? 0) * 2
      if (pb !== pa) return pb - pa
      return Math.random() - 0.5
    })
    const mitadDebiles = Math.min(Math.floor(cuota / 2), ordenados.length)
    const debiles = ordenados.slice(0, mitadDebiles)
    const resto = baraja(ordenados.slice(mitadDebiles)).slice(0, Math.max(0, cuota - debiles.length))
    elegidos.push(...debiles, ...resto)
  }

  return baraja(elegidos).map(preguntaSignificadoEscrito)
}

// Prioriza los ejercicios inéditos (`ejerciciosExamen`) de cada tema del bloque para no repetir
// práctica memorizada, repartiendo equitativamente entre todos los temas del bloque.
export function construirGramaticaBloque(
  bloque: number,
  cuantas?: number,
  nivel: NivelCurso = 'A1',
  modo: ModoExamenBloque = 'intensivo'
): Pregunta[] {
  const temas = temasDeBloque(bloque, nivel)
  const meta = cuantas ?? (modo === 'intensivo' ? 18 : 30)
  const elegidos: Pregunta[] = []
  let restantes = meta

  for (let i = 0; i < temas.length; i++) {
    const pack = getGramatica(temas[i], nivel)
    const ineditos = baraja((pack?.ejerciciosExamen ?? []).map(preguntaDeEjercicio))
    const practica = baraja((pack?.ejercicios ?? []).map(preguntaDeEjercicio))
    const pool = [...ineditos, ...practica]
    const cuota =
      i === temas.length - 1
        ? Math.min(pool.length, Math.max(1, restantes))
        : Math.min(pool.length, Math.max(1, Math.round(meta / temas.length)))
    restantes -= cuota
    elegidos.push(...pool.slice(0, cuota))
  }
  return baraja(elegidos).slice(0, meta)
}

export interface PiezaListeningExamen {
  dialogo: DialogoConTema
  preguntas: Pregunta[]
}

export interface SeccionListening {
  dialogos: DialogoConTema[]
  bloquesPreguntas: PiezaListeningExamen[]
  preguntas: Pregunta[]
}

export function construirListeningBloque(
  bloque: number,
  nivel: NivelCurso = 'A1',
  modo: ModoExamenBloque = 'intensivo'
): SeccionListening {
  const temas = temasDeBloque(bloque, nivel)
  const maxPiezas = modo === 'intensivo' ? 2 : 3
  const temasFuente = elegirTemasUnicos(temas, RESERVADOS_LISTENING_FINAL, maxPiezas)
  const packs = temasFuente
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

export interface PiezaReadingExamen {
  tema: number
  texto: TextoReading
  preguntas: Pregunta[]
}

export interface SeccionReading {
  textos: TextoReading[]
  bloquesPreguntas: PiezaReadingExamen[]
  preguntas: Pregunta[]
}

export function construirReadingBloque(
  bloque: number,
  nivel: NivelCurso = 'A1',
  modo: ModoExamenBloque = 'intensivo'
): SeccionReading {
  const temas = temasDeBloque(bloque, nivel)
  const maxPiezas = modo === 'intensivo' ? 2 : 3
  const fuente = elegirTemasUnicos(temas, RESERVADOS_READING_FINAL, maxPiezas)
  const packs = fuente.map((tema) => getReading(tema, nivel)).filter((p): p is ReadingPack => !!p)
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
