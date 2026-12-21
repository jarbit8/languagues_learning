import { db } from '../db'
import { sincronizarPronto } from './autosync'
import { getListening, getReading, getWriting, getGramatica } from '../data/packs'
import { bloqueDeTema, claveTema } from './curriculum'
import { nivelEnCurso } from './progreso'
import { itemsDisponibles } from './deletreo'
import { porDia } from './porDia'
import type { NivelCurso } from '../types'

export type ModuloTema = 'gramatica' | 'escuchar' | 'leer' | 'escribir' | 'hablar'

export interface AvanceModulo {
  id: ModuloTema
  nombre: string
  icono: string
  hechas: number
  total: number
  ruta: string
}

export interface AvanceTema {
  pct: number
  modulos: AvanceModulo[]
  completo: boolean
}

export function claveEscuchar(indice: number) {
  return `escuchar:${indice}`
}
export function claveDeletreo(dia: 1 | 2) {
  return `deletreo:${dia}`
}
export function claveLeer(indice: number) {
  return `leer:${indice}`
}
export function claveEscribir(indice: number) {
  return `escribir:${indice}`
}
export function claveHablar(dia: 1 | 2) {
  return `hablar:${dia}`
}
export function claveGramatica(dia: number) {
  return `gramatica:${dia}`
}

export async function marcarHecho(tema: number, clave: string, nivel?: NivelCurso) {
  const n = nivel ?? (await nivelEnCurso())
  const id = claveTema(n, tema)
  const pr = (await db.progresoTema.get(id)) ?? { temaId: id, nivel: n, estado: 'en_curso' as const, intentos: 0 }
  const hechos = pr.hechos ?? []
  if (hechos.includes(clave)) return
  pr.nivel = n
  pr.hechos = [...hechos, clave]
  await db.progresoTema.put(pr)
  sincronizarPronto()
}

export async function estaHecho(tema: number, clave: string, nivel?: NivelCurso): Promise<boolean> {
  const n = nivel ?? (await nivelEnCurso())
  const pr = await db.progresoTema.get(claveTema(n, tema))
  return !!pr?.hechos?.includes(clave)
}

function piezas(tema: number, nivel: NivelCurso) {
  const consignas = getWriting(bloqueDeTema(tema), nivel)?.consignas.filter((c) => c.tema === tema) ?? []
  // El dictado de deletreo es transversal de A1; en A2 el módulo de escuchar son los diálogos del tema.
  const incluyeDeletreo = nivel === 'A1' && itemsDisponibles(tema).length > 0 ? 1 : 0
  return {
    gramatica: getGramatica(tema, nivel) ? 1 : 0,
    escuchar: porDia(getListening(tema, nivel)?.dialogos ?? [], 1).length + incluyeDeletreo,
    leer: porDia(getReading(tema, nivel)?.textos ?? [], 1).length,
    escribir: Math.min(1, consignas.length),
    hablar: 1
  }
}

export async function avanceTema(tema: number, nivel?: NivelCurso): Promise<AvanceTema> {
  const n = nivel ?? (await nivelEnCurso())
  const pr = await db.progresoTema.get(claveTema(n, tema))
  const hechos = pr?.hechos ?? []
  const c = piezas(tema, n)
  const cuenta = (prefijo: string) => hechos.filter((h) => h.startsWith(`${prefijo}:`)).length

  const todos: AvanceModulo[] = [
    { id: 'gramatica', nombre: 'Gramática', icono: '📐', hechas: cuenta('gramatica'), total: c.gramatica, ruta: '/aprender' },
    { id: 'escuchar', nombre: 'Escuchar', icono: '🎧', hechas: cuenta('escuchar') + (n === 'A1' ? cuenta('deletreo') : 0), total: c.escuchar, ruta: '/hablar' },
    { id: 'leer', nombre: 'Leer', icono: '📖', hechas: cuenta('leer'), total: c.leer, ruta: '/hablar' },
    { id: 'escribir', nombre: 'Escribir', icono: '✍️', hechas: cuenta('escribir'), total: c.escribir, ruta: '/hablar' },
    { id: 'hablar', nombre: 'Hablar', icono: '🗣️', hechas: cuenta('hablar'), total: c.hablar, ruta: '/hablar' }
  ]

  const modulos = todos
    .filter((m) => m.total > 0)
    .map((m) => ({ ...m, hechas: Math.min(m.hechas, m.total) }))
  const pct = modulos.length
    ? Math.round(modulos.reduce((s, m) => s + m.hechas / m.total, 0) * (100 / modulos.length))
    : 0
  return { pct, modulos, completo: modulos.every((m) => m.hechas >= m.total) }
}
