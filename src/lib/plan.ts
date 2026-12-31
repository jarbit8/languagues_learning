import { db } from '../db'
import { vocabPacksPorNivel } from '../data/packs'
import { UN_DIA, inicioDeHoy } from './fechas'
import { idPlanDe, bloquesDeNivel, totalBloquesDeNivel, temasDeBloque, jornadasDeBloque, totalJornadasSemanales } from './curriculum'
import { PLAN_B1_2027, esSemestre, calendarioSemestreB1, tareaDelDiaB1 } from './semestre'
import { sincronizarPronto } from './autosync'
import type { NivelCurso, PausaPlan, PlanEstudio } from '../types'

// Plan de Estudio 2027 definitivo (A1 → A2 → B1).
// Sigue siendo una GUÍA: nunca bloquea ni desbloquea temas ni exámenes (regla 1: avance por dominio).
//
//   - A1 (Verano · 4 semanas · 0 descansos · lun 4 ene → dom 31 ene 2027):
//       4 bloques × 5 días L–V = 20 jornadas (B1 y B4 a 1 tema/día; 4 pares ligeros en B2–B3).
//       Sáb = Repaso Semanal (3 h), Dom = Examen de Bloque; Dom 31 ene = Final A1 (integrado con B4).
//   - A2 (Verano · 5 semanas · 0 descansos · lun 1 feb → dom 7 mar 2027):
//       5 bloques × 5 días L–V = 25 jornadas (24 temas a 1/día + vie 5 mar consolidación pre-Final).
//       Sáb = Repaso Semanal (3 h), Dom = Examen de Bloque; Dom 7 mar = Final A2 (integrado con B5).
//   - B1 (Semestre UCSP · lun 8 mar → dom 20 jun 2027 · 60 min L–V):
//       5 bloques en 69 sesiones L–V con break de parciales UCSP del dom 2 may al lun 10 may.
//       Dom 20 jun = Final B1 (integrado con B5).

export const ID_PLAN = 'a1'
export const VERSION_PLAN = 6

// Arranque definitivo del plan 2027: lunes 4 de enero de 2027.
export const INICIO_A1 = new Date(2027, 0, 4).getTime()

export const DIAS_POR_TEMA = 1
export const DIAS_FINAL = 2

// Días sin tema en verano (1ra semana de 4 días en A1 y A2): vie 8 ene + mar 2 feb (Cumpleaños 🎂).
export const PAUSAS_VERANO_POR_DEFECTO: PausaPlan[] = [
  { desde: new Date(2027, 0, 8).getTime(), hasta: new Date(2027, 0, 8).getTime(), motivo: 'Sin tema · cierre Sem 1 A1' },
  { desde: new Date(2027, 1, 2).getTime(), hasta: new Date(2027, 1, 2).getTime(), motivo: 'Cumpleaños 🎂' }
]

export const totalTemas = (nivel: NivelCurso = 'A1') => vocabPacksPorNivel(nivel).length || 24
export const totalBloques = (nivel: NivelCurso = 'A1') => totalBloquesDeNivel(nivel)

export function diasPorTemaDe(plan: Pick<PlanEstudio, 'diasPorTema'>): number {
  return Math.max(1, Math.round(plan.diasPorTema || 1))
}

export function esModoSemanal(plan: Pick<PlanEstudio, 'diasPorTema' | 'findesSoloVocab'>): boolean {
  return Boolean(plan.findesSoloVocab && diasPorTemaDe(plan) === 1)
}

export function diasDeTemasYBloques(
  plan: Pick<PlanEstudio, 'diasPorTema' | 'findesSoloVocab' | 'bloqueEnDiaTema'> = PLAN_POR_DEFECTO,
  nivel: NivelCurso = 'A1'
): number {
  if (esSemestre(nivel)) return totalJornadasSemanales(nivel)
  const dpt = diasPorTemaDe(plan)
  if (esModoSemanal(plan)) return totalJornadasSemanales(nivel)
  return totalTemas(nivel) * dpt + (plan.bloqueEnDiaTema ? 0 : totalBloques(nivel))
}

export function diasDelPlan(
  plan: Pick<PlanEstudio, 'diasPorTema' | 'findesSoloVocab' | 'bloqueEnDiaTema'> = PLAN_POR_DEFECTO,
  nivel: NivelCurso = 'A1'
): number {
  return diasDeTemasYBloques(plan, nivel) + DIAS_FINAL
}

// Pausas legadas que generaban dos sistemas automáticos viejos (sep 2026). Se filtran al leer.
const MOTIVOS_AUTOMATICOS = new Set([
  'Pausa antes del bloque 4',
  'Descanso antes de la semana final',
  'Para empezar el último bloque en lunes',
  'Para empezar la semana final en lunes'
])

const laPusoElUsuario = (p: PausaPlan) => !p.auto && !(p.motivo && MOTIVOS_AUTOMATICOS.has(p.motivo))

export const PLAN_POR_DEFECTO: PlanEstudio = {
  id: ID_PLAN,
  fechaInicio: INICIO_A1,
  diasPorTema: 1,
  findesSoloVocab: true,
  bloqueEnDiaTema: false,
  pausas: PAUSAS_VERANO_POR_DEFECTO,
  versionPlan: VERSION_PLAN
}

export function esFinDeSemana(t: number): boolean {
  const dow = new Date(t).getDay()
  return dow === 0 || dow === 6
}

export function esSabado(t: number): boolean {
  return new Date(t).getDay() === 6
}

export function esDomingo(t: number): boolean {
  return new Date(t).getDay() === 0
}

type PlanCalendario = Pick<PlanEstudio, 'fechaInicio' | 'pausas' | 'findesSoloVocab' | 'diasPorTema' | 'bloqueEnDiaTema'>

export function enPausa(plan: Pick<PlanEstudio, 'pausas'>, t: number): boolean {
  const dia = inicioDeHoy(t)
  return (plan.pausas ?? []).some((p) => dia >= inicioDeHoy(p.desde) && dia <= inicioDeHoy(p.hasta))
}

export function esDiaSoloVocab(plan: Pick<PlanEstudio, 'pausas' | 'findesSoloVocab'>, t: number): boolean {
  return Boolean(plan.findesSoloVocab && esFinDeSemana(t) && !enPausa(plan, t))
}

export function esDiaHabil(plan: Pick<PlanEstudio, 'pausas' | 'findesSoloVocab'>, t: number): boolean {
  return !enPausa(plan, t) && (!plan.findesSoloVocab || !esFinDeSemana(t))
}

function siguienteNoPausa(plan: Pick<PlanEstudio, 'pausas'>, t: number): number {
  let f = inicioDeHoy(t) + UN_DIA
  for (let i = 0; i < 60 && enPausa(plan, f); i++) f += UN_DIA
  return f
}

function siguienteHabil(plan: Pick<PlanEstudio, 'pausas' | 'findesSoloVocab'>, t: number): number {
  let f = inicioDeHoy(t) + UN_DIA
  for (let i = 0; i < 60 && !esDiaHabil(plan, f); i++) f += UN_DIA
  return f
}

// Fecha real del día N (1-based) hábil del plan, saltando pausas y fines de semana (si findesSoloVocab).
export function fechaDeDia(plan: PlanCalendario, dia: number): number {
  let fecha = inicioDeHoy(plan.fechaInicio)
  for (let i = 0; i < 60 && !esDiaHabil(plan, fecha); i++) fecha += UN_DIA
  let contados = 1
  for (let i = 0; i < 2000 && contados < dia; i++) {
    fecha += UN_DIA
    if (esDiaHabil(plan, fecha)) contados++
  }
  return fecha
}

// Cuántos días hábiles del plan van hasta hoy (descontando pausas y fines de semana).
export function diaActual(plan: PlanCalendario, ahora = Date.now()): number {
  const hoy = inicioDeHoy(ahora)
  const primerHabil = fechaDeDia(plan, 1)
  if (hoy <= primerHabil) return 1
  let dia = 1
  for (let f = primerHabil + UN_DIA; f <= hoy; f += UN_DIA) {
    if (esDiaHabil(plan, f)) dia++
  }
  return dia
}

export interface SesionSemestre {
  bloque: number
  tema: number
  paso: number
  total: number
}

export interface FechasBloque {
  /** Día hábil dedicado a consolidación/repaso general antes del fin de semana (ej. vie 5 mar en A2 B5). */
  consolidacion?: number
  repaso?: number
  examen: number
  /** El último bloque del nivel se integra con el Examen Final del domingo. */
  integradoEnFinal?: boolean
}

export interface MapaCalendarioNivel {
  sesiones?: Record<number, SesionSemestre>
  temas: Record<number, { desde: number; hasta: number }>
  bloques: Record<number, FechasBloque>
  final: { desde: number; hasta: number }
}

// Calcula el calendario completo de un nivel respetando sus jornadas semanales:
// A1 (4 bloques / 20 jornadas), A2 (5 bloques / 25 jornadas), B1 (5 bloques / 69 sesiones UCSP).
export function calendarioNivel(plan: PlanCalendario, nivel: NivelCurso = 'A1'): MapaCalendarioNivel {
  if (esSemestre(nivel)) return calendarioSemestreB1(plan.fechaInicio, plan.pausas ?? [])
  const temasMap: Record<number, { desde: number; hasta: number }> = {}
  const bloquesMap: Record<number, FechasBloque> = {}
  const bloques = bloquesDeNivel(nivel)
  const dpt = diasPorTemaDe(plan)
  const semanal = esModoSemanal(plan)

  let cursor = inicioDeHoy(plan.fechaInicio)
  for (let i = 0; i < 60 && !esDiaHabil(plan, cursor); i++) cursor += UN_DIA
  let primero = true

  const avanzarHabil = () => {
    if (primero) {
      primero = false
      return cursor
    }
    cursor = siguienteHabil(plan, cursor)
    return cursor
  }

  for (let idx = 0; idx < bloques.length; idx++) {
    const b = bloques[idx]
    const esUltimo = idx === bloques.length - 1
    let ultimoHasta = cursor
    let diaConsolidacion: number | undefined

    if (semanal) {
      // Cada jornada puede tener 1 tema, un par temático ligero en A1 o `[]` (consolidación pre-Final).
      for (const jornada of jornadasDeBloque(b, nivel)) {
        const dia = avanzarHabil()
        if (jornada.length === 0) {
          diaConsolidacion = dia
        } else {
          for (const t of jornada) temasMap[t] = { desde: dia, hasta: dia }
        }
        ultimoHasta = dia
      }
      const sig = siguienteNoPausa(plan, ultimoHasta)
      if (esSabado(sig)) {
        const dom = siguienteNoPausa(plan, sig)
        if (esUltimo) {
          bloquesMap[b] = { consolidacion: diaConsolidacion, repaso: sig, examen: dom, integradoEnFinal: true }
        } else {
          bloquesMap[b] = { consolidacion: diaConsolidacion, repaso: sig, examen: dom }
        }
      } else {
        const diaEx = avanzarHabil()
        bloquesMap[b] = { consolidacion: diaConsolidacion, examen: diaEx }
      }
    } else {
      const lista = temasDeBloque(b, nivel)
      for (const t of lista) {
        const desde = avanzarHabil()
        let hasta = desde
        for (let d = 1; d < dpt; d++) hasta = avanzarHabil()
        temasMap[t] = { desde, hasta }
        ultimoHasta = hasta
      }
      if (plan.bloqueEnDiaTema) {
        bloquesMap[b] = { examen: ultimoHasta }
      } else {
        const diaEx = avanzarHabil()
        bloquesMap[b] = { examen: diaEx }
      }
    }
  }

  const ultimoBloque = bloquesMap[bloques[bloques.length - 1]]
  let final: { desde: number; hasta: number }
  if (semanal && ultimoBloque?.integradoEnFinal) {
    final = { desde: ultimoBloque.examen, hasta: ultimoBloque.examen }
  } else if (semanal && ultimoBloque && esSabado(ultimoBloque.examen)) {
    const dom = siguienteNoPausa(plan, ultimoBloque.examen)
    final = { desde: dom, hasta: dom }
  } else {
    const base = ultimoBloque?.examen ?? cursor
    const d1 = siguienteHabil(plan, base)
    const d2 = siguienteHabil(plan, d1)
    final = { desde: d1, hasta: d2 }
  }

  return { temas: temasMap, bloques: bloquesMap, final }
}

export function diasDeTema(plan: PlanCalendario, tema: number, nivel: NivelCurso = 'A1'): { desde: number; hasta: number } {
  const cal = calendarioNivel(plan, nivel)
  return cal.temas[tema] ?? { desde: plan.fechaInicio, hasta: plan.fechaInicio }
}

export function fechasBloque(plan: PlanCalendario, bloque: number, nivel: NivelCurso = 'A1'): FechasBloque {
  const cal = calendarioNivel(plan, nivel)
  return cal.bloques[bloque] ?? { examen: plan.fechaInicio }
}

export function fechaExamenDeBloque(plan: PlanCalendario, bloque: number, nivel: NivelCurso = 'A1'): number {
  return fechasBloque(plan, bloque, nivel).examen
}

export function fechasExamenFinal(plan: PlanCalendario, nivel: NivelCurso = 'A1'): { desde: number; hasta: number } {
  return calendarioNivel(plan, nivel).final
}

export async function getPlan(nivel: NivelCurso = 'A1'): Promise<PlanEstudio> {
  if (esSemestre(nivel)) {
    const id = idPlanDe(nivel)
    const guardado = await db.plan.get(id)
    if (guardado) {
      return {
        ...guardado,
        diasPorTema: 1,
        findesSoloVocab: true,
        bloqueEnDiaTema: false,
        pausas: (guardado.pausas ?? []).filter(laPusoElUsuario)
      }
    }
    return {
      ...PLAN_POR_DEFECTO,
      id,
      fechaInicio: PLAN_B1_2027.inicio,
      pausas: PLAN_B1_2027.pausas.map((p) => ({ ...p }))
    }
  }

  const idA1 = idPlanDe('A1')
  const guardadoA1 = await db.plan.get(idA1)
  const planA1: PlanEstudio = guardadoA1
    ? {
        ...guardadoA1,
        diasPorTema: 1,
        findesSoloVocab: true,
        bloqueEnDiaTema: false,
        pausas: (guardadoA1.pausas ?? []).filter(laPusoElUsuario)
      }
    : PLAN_POR_DEFECTO

  if (nivel === 'A1') return planA1

  // Para A2: si el usuario fijó un plan propio, se usa en modo intensivo; si no, arranca
  // automáticamente el lunes siguiente al Examen Final de A1 (lun 1 feb 2027).
  const idA2 = idPlanDe(nivel)
  const guardadoA2 = await db.plan.get(idA2)
  if (guardadoA2) {
    return {
      ...guardadoA2,
      diasPorTema: 1,
      findesSoloVocab: true,
      bloqueEnDiaTema: false,
      pausas: (guardadoA2.pausas ?? []).filter(laPusoElUsuario)
    }
  }
  const finA1 = fechasExamenFinal(planA1, 'A1').hasta
  const inicioA2 = siguienteHabil(planA1, finA1)
  return {
    id: idA2,
    fechaInicio: inicioA2,
    diasPorTema: 1,
    findesSoloVocab: true,
    bloqueEnDiaTema: false,
    pausas: planA1.pausas
  }
}

export async function fijarInicio(fecha: number, nivel: NivelCurso = 'A1') {
  const plan = await getPlan(nivel)
  const fechaInicio = inicioDeHoy(fecha)
  await db.plan.put({
    ...plan,
    id: idPlanDe(nivel),
    fechaInicio,
    pausas: (plan.pausas ?? []).filter((p) => inicioDeHoy(p.hasta) >= fechaInicio),
    versionPlan: VERSION_PLAN,
    actualizado: Date.now()
  })
  sincronizarPronto()
}

export async function aplicarModoPlan(
  modo: 'intensivo' | 'normal',
  nivel: NivelCurso = 'A1'
) {
  const plan = await getPlan(nivel)
  const nuevo: PlanEstudio =
    modo === 'intensivo'
      ? {
          ...plan,
          id: idPlanDe(nivel),
          diasPorTema: 1,
          findesSoloVocab: true,
          bloqueEnDiaTema: false,
          versionPlan: VERSION_PLAN,
          actualizado: Date.now()
        }
      : {
          ...plan,
          id: idPlanDe(nivel),
          diasPorTema: 2,
          findesSoloVocab: false,
          bloqueEnDiaTema: false,
          versionPlan: VERSION_PLAN,
          actualizado: Date.now()
        }
  await db.plan.put(nuevo)
  sincronizarPronto()
}

export async function anadirPausa(desde: number, hasta: number, motivo?: string, nivel: NivelCurso = 'A1') {
  if (!Number.isFinite(desde) || !Number.isFinite(hasta) || hasta < desde) return
  const plan = await getPlan(nivel)
  const pausa: PausaPlan = { desde: inicioDeHoy(desde), hasta: inicioDeHoy(hasta) }
  if (motivo) pausa.motivo = motivo
  const pausas = [...(plan.pausas ?? []).filter((p) => p.desde !== pausa.desde), pausa].sort((a, b) => a.desde - b.desde)
  await db.plan.put({ ...plan, id: idPlanDe(nivel), pausas, versionPlan: VERSION_PLAN, actualizado: Date.now() })
  sincronizarPronto()
}

export async function quitarPausa(desde: number, nivel: NivelCurso = 'A1') {
  const plan = await getPlan(nivel)
  await db.plan.put({
    ...plan,
    id: idPlanDe(nivel),
    pausas: (plan.pausas ?? []).filter((p) => p.desde !== desde),
    versionPlan: VERSION_PLAN,
    actualizado: Date.now()
  })
  sincronizarPronto()
}

export type ModoHoyPlan =
  | 'antes_de_empezar'
  | 'pausa'
  | 'tema'
  | 'repaso_bloque'
  | 'examen_bloque'
  | 'repaso_y_examen_bloque'
  | 'solo_vocab'
  | 'final'

export interface EstadoPlan {
  dia: number
  totalDias: number
  fechaFin: number
  terminado: boolean
  modoHoy: ModoHoyPlan
  tarea?: string
  bloqueHoy?: number
  soloVocabHoy: boolean
  enPausaHoy: boolean
}

export function estadoDelPlan(
  plan: PlanEstudio,
  _temaReal: number,
  ahora = Date.now(),
  nivel: NivelCurso = 'A1'
): EstadoPlan {
  const hoy = inicioDeHoy(ahora)
  const cal = calendarioNivel(plan, nivel)
  const totalDias = diasDeTemasYBloques(plan, nivel)
  const dia = cal.sesiones
    ? Math.max(1, Object.keys(cal.sesiones).filter((d) => Number(d) <= hoy).length)
    : diaActual(plan, ahora)
  const fechaFin = cal.final.hasta
  const enPausaHoy = enPausa(plan, hoy)
  const soloVocabHoy = esDiaSoloVocab(plan, hoy)

  let modoHoy: ModoHoyPlan = 'tema'
  let bloqueHoy: number | undefined

  if (hoy < inicioDeHoy(plan.fechaInicio)) {
    modoHoy = 'antes_de_empezar'
  } else if (enPausaHoy) {
    modoHoy = 'pausa'
  } else if (hoy >= cal.final.desde && hoy <= cal.final.hasta) {
    modoHoy = 'final'
  } else {
    for (const [bStr, fb] of Object.entries(cal.bloques)) {
      const b = Number(bStr)
      if (fb.repaso && fb.examen === fb.repaso && hoy === fb.examen) {
        modoHoy = 'repaso_y_examen_bloque'
        bloqueHoy = b
        break
      }
      if (hoy === fb.examen) {
        modoHoy = 'examen_bloque'
        bloqueHoy = b
        break
      }
      if ((fb.repaso && hoy === fb.repaso) || (fb.consolidacion && hoy === fb.consolidacion)) {
        modoHoy = 'repaso_bloque'
        bloqueHoy = b
        break
      }
    }
    if (cal.sesiones && modoHoy === 'tema' && !cal.sesiones[hoy]) {
      modoHoy = 'solo_vocab'
    }
    if (modoHoy === 'tema' && soloVocabHoy) {
      modoHoy = 'solo_vocab'
    }
  }

  return {
    dia,
    totalDias,
    fechaFin,
    terminado: hoy > fechaFin,
    modoHoy,
    tarea: esSemestre(nivel) && cal.sesiones?.[hoy] ? tareaDelDiaB1(cal.sesiones[hoy]) : undefined,
    bloqueHoy,
    soloVocabHoy,
    enPausaHoy
  }
}

const MESES = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic']
const DIAS_SEM = ['dom', 'lun', 'mar', 'mié', 'jue', 'vie', 'sáb']

export function fechaCorta(t: number): string {
  const d = new Date(t)
  return `${d.getDate()} ${MESES[d.getMonth()]}`
}

export function fechaConDia(t: number): string {
  const d = new Date(t)
  return `${DIAS_SEM[d.getDay()]} ${d.getDate()} ${MESES[d.getMonth()]}`
}

export function cierraBloque(tema: number, nivel: NivelCurso = 'A1'): boolean {
  return bloquesDeNivel(nivel).some((b) => temasDeBloque(b, nivel).at(-1) === tema)
}
