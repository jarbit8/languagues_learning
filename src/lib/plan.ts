import { db } from '../db'
import { vocabPacksPorNivel } from '../data/packs'
import { UN_DIA, inicioDeHoy } from './fechas'
import { idPlanDe } from './curriculum'
import { sincronizarPronto } from './autosync'
import type { NivelCurso, PausaPlan, PlanEstudio } from '../types'

// Cronograma flexible y multinivel (A1 + A2).
// Sigue siendo una GUÍA: nunca bloquea ni desbloquea temas ni exámenes (regla 1: avance por dominio).
//
// Soporta dos ritmos editables desde Progreso → Temario:
//   - Intensivo 5+2 (por defecto, 2026-12-20): 1 día/tema de lunes a viernes, sábado y domingo
//     solo vocabulario/SRS, examen de bloque integrado al día del 6.º tema y 3 descansos
//     (25 dic Navidad, 1 ene Año Nuevo, 2 feb cumpleaños) → A1 (21 dic–27 ene) + A2 (28 ene–5 mar)
//     + finde final de vocabulario (6–7 mar).
//   - Normal (ideal para semestre UCSP o para estudiar a ritmo más pausado): 2 días/tema,
//     examen de bloque en día aparte y todos los días activos (54 días por nivel).

export const ID_PLAN = 'a1'

// Arranque por defecto del plan intensivo de verano: lunes 21 de diciembre de 2026.
export const INICIO_A1 = new Date(2026, 11, 21).getTime()

export const DIAS_POR_TEMA = 1
export const TEMAS_POR_BLOQUE = 6
export const DIAS_FINAL = 2

export const PAUSAS_VERANO_POR_DEFECTO: PausaPlan[] = [
  { desde: new Date(2026, 11, 25).getTime(), hasta: new Date(2026, 11, 25).getTime(), motivo: 'Navidad' },
  { desde: new Date(2027, 0, 1).getTime(), hasta: new Date(2027, 0, 1).getTime(), motivo: 'Año Nuevo' },
  { desde: new Date(2027, 1, 2).getTime(), hasta: new Date(2027, 1, 2).getTime(), motivo: 'Cumpleaños 🎂' }
]

export const totalTemas = (nivel: NivelCurso = 'A1') => vocabPacksPorNivel(nivel).length || 24
export const totalBloques = (nivel: NivelCurso = 'A1') => Math.ceil(totalTemas(nivel) / TEMAS_POR_BLOQUE)

export function diasPorTemaDe(plan: Pick<PlanEstudio, 'diasPorTema'>): number {
  return Math.max(1, Math.round(plan.diasPorTema || 1))
}

export function diasPorBloqueDe(plan: Pick<PlanEstudio, 'diasPorTema' | 'bloqueEnDiaTema'>): number {
  const dpt = diasPorTemaDe(plan)
  return TEMAS_POR_BLOQUE * dpt + (plan.bloqueEnDiaTema ? 0 : 1)
}

export function diasDeTemasYBloques(
  plan: Pick<PlanEstudio, 'diasPorTema' | 'bloqueEnDiaTema'> = PLAN_POR_DEFECTO,
  nivel: NivelCurso = 'A1'
): number {
  return totalBloques(nivel) * diasPorBloqueDe(plan)
}

export function diasDelPlan(
  plan: Pick<PlanEstudio, 'diasPorTema' | 'bloqueEnDiaTema'> = PLAN_POR_DEFECTO,
  nivel: NivelCurso = 'A1'
): number {
  return diasDeTemasYBloques(plan, nivel) + DIAS_FINAL
}

export const SEMANA_FINAL: string[] = [
  'Examen final · vocabulario, gramática, listening y reading',
  'Examen final · writing y speaking, y resultado del nivel'
]

export type Jornada =
  | { tipo: 'tema'; tema: number; diaDelTema: number; conExamenBloque?: number }
  | { tipo: 'bloque'; bloque: number }
  | { tipo: 'final'; diaDelFinal: number }

export function jornadaDelDia(
  dia: number,
  plan: Pick<PlanEstudio, 'diasPorTema' | 'bloqueEnDiaTema'> = PLAN_POR_DEFECTO,
  nivel: NivelCurso = 'A1'
): Jornada {
  const dpt = diasPorTemaDe(plan)
  const dpb = diasPorBloqueDe(plan)
  const diasDeTemas = totalBloques(nivel) * dpb
  if (dia > diasDeTemas) return { tipo: 'final', diaDelFinal: Math.min(DIAS_FINAL, dia - diasDeTemas) }
  const bloquesCerrados = Math.floor((dia - 1) / dpb)
  const dentro = (dia - 1) % dpb
  if (!plan.bloqueEnDiaTema && dentro === dpb - 1) {
    return { tipo: 'bloque', bloque: bloquesCerrados + 1 }
  }
  const tema = bloquesCerrados * TEMAS_POR_BLOQUE + Math.floor(dentro / dpt) + 1
  if (tema > totalTemas(nivel)) return { tipo: 'final', diaDelFinal: 1 }
  const diaDelTema = (dentro % dpt) + 1
  const cierra = plan.bloqueEnDiaTema && tema % TEMAS_POR_BLOQUE === 0 && diaDelTema === dpt
  return { tipo: 'tema', tema, diaDelTema, conExamenBloque: cierra ? bloquesCerrados + 1 : undefined }
}

export function primerDiaDeTema(
  tema: number,
  plan: Pick<PlanEstudio, 'diasPorTema' | 'bloqueEnDiaTema'> = PLAN_POR_DEFECTO
): number {
  const dpt = diasPorTemaDe(plan)
  const dpb = diasPorBloqueDe(plan)
  const bloque = Math.floor((tema - 1) / TEMAS_POR_BLOQUE)
  const dentro = (tema - 1) % TEMAS_POR_BLOQUE
  return bloque * dpb + dentro * dpt + 1
}

export function diaDeExamenDeBloque(
  bloque: number,
  plan: Pick<PlanEstudio, 'diasPorTema' | 'bloqueEnDiaTema'> = PLAN_POR_DEFECTO
): number {
  return bloque * diasPorBloqueDe(plan)
}

export function diaDeExamenFinal(
  plan: Pick<PlanEstudio, 'diasPorTema' | 'bloqueEnDiaTema'> = PLAN_POR_DEFECTO,
  nivel: NivelCurso = 'A1'
): number {
  return diasDelPlan(plan, nivel) - DIAS_FINAL + 1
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
  bloqueEnDiaTema: true,
  pausas: PAUSAS_VERANO_POR_DEFECTO
}

export function esFinDeSemana(t: number): boolean {
  const dow = new Date(t).getDay()
  return dow === 0 || dow === 6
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

// Fecha real del día N (1-based) del plan, saltando pausas y fines de semana (si findesSoloVocab).
export function fechaDeDia(plan: PlanCalendario, dia: number): number {
  let fecha = inicioDeHoy(plan.fechaInicio)
  // Si el inicio cae en pausa o en fin de semana (en modo 5+2), avanza al primer día hábil.
  for (let i = 0; i < 60 && !esDiaHabil(plan, fecha); i++) fecha += UN_DIA
  let contados = 1
  for (let i = 0; i < 2000 && contados < dia; i++) {
    fecha += UN_DIA
    if (esDiaHabil(plan, fecha)) contados++
  }
  return fecha
}

// Cuántos días hábiles del plan van hasta hoy (descontando pausas y fines de semana solo vocab).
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

export async function getPlan(nivel: NivelCurso = 'A1'): Promise<PlanEstudio> {
  const idA1 = idPlanDe('A1')
  const guardadoA1 = await db.plan.get(idA1)
  const planA1: PlanEstudio = guardadoA1
    ? { ...guardadoA1, pausas: (guardadoA1.pausas ?? []).filter(laPusoElUsuario) }
    : PLAN_POR_DEFECTO

  if (nivel === 'A1') return planA1

  // Para A2: si el usuario fijó un plan propio, se usa; si no, se encadena automáticamente
  // al día hábil siguiente de terminar el Examen Final de A1, heredando ritmo y pausas.
  const idA2 = idPlanDe(nivel)
  const guardadoA2 = await db.plan.get(idA2)
  if (guardadoA2) {
    return { ...guardadoA2, pausas: (guardadoA2.pausas ?? []).filter(laPusoElUsuario) }
  }
  const inicioA2 = fechaDeDia(planA1, diasDelPlan(planA1, 'A1') + 1)
  return {
    id: idA2,
    fechaInicio: inicioA2,
    diasPorTema: planA1.diasPorTema,
    findesSoloVocab: planA1.findesSoloVocab,
    bloqueEnDiaTema: planA1.bloqueEnDiaTema,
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
          bloqueEnDiaTema: true,
          actualizado: Date.now()
        }
      : {
          ...plan,
          id: idPlanDe(nivel),
          diasPorTema: 2,
          findesSoloVocab: false,
          bloqueEnDiaTema: false,
          actualizado: Date.now()
        }
  await db.plan.put(nuevo)
  sincronizarPronto()
}

export async function anadirPausa(desde: number, hasta: number, motivo?: string, nivel: NivelCurso = 'A1') {
  const plan = await getPlan(nivel)
  const pausa: PausaPlan = { desde: inicioDeHoy(desde), hasta: inicioDeHoy(hasta) }
  if (motivo) pausa.motivo = motivo
  const pausas = [...(plan.pausas ?? []), pausa].sort((a, b) => a.desde - b.desde)
  await db.plan.put({ ...plan, id: idPlanDe(nivel), pausas, actualizado: Date.now() })
  sincronizarPronto()
}

export async function quitarPausa(desde: number, nivel: NivelCurso = 'A1') {
  const plan = await getPlan(nivel)
  await db.plan.put({
    ...plan,
    id: idPlanDe(nivel),
    pausas: (plan.pausas ?? []).filter((p) => p.desde !== desde),
    actualizado: Date.now()
  })
  sincronizarPronto()
}

export interface EstadoPlan {
  dia: number
  totalDias: number
  jornada: Jornada
  fechaFin: number
  desfase: number
  terminado: boolean
  soloVocabHoy: boolean
  enPausaHoy: boolean
}

export function estadoDelPlan(
  plan: PlanEstudio,
  temaReal: number,
  ahora = Date.now(),
  nivel: NivelCurso = 'A1'
): EstadoPlan {
  const totalDias = diasDelPlan(plan, nivel)
  const dia = diaActual(plan, ahora)
  const jornada = jornadaDelDia(Math.min(dia, totalDias), plan, nivel)
  const temaPlanificado = jornada.tipo === 'tema' ? jornada.tema : totalTemas(nivel)
  return {
    dia,
    totalDias,
    jornada,
    fechaFin: fechaDeDia(plan, totalDias),
    desfase: temaReal - temaPlanificado,
    terminado: dia > totalDias,
    soloVocabHoy: esDiaSoloVocab(plan, ahora),
    enPausaHoy: enPausa(plan, ahora)
  }
}

export function diasDeTema(plan: PlanEstudio, tema: number): { desde: number; hasta: number } {
  const primero = primerDiaDeTema(tema, plan)
  const dpt = diasPorTemaDe(plan)
  return { desde: fechaDeDia(plan, primero), hasta: fechaDeDia(plan, primero + dpt - 1) }
}

export function fechaExamenDeBloque(plan: PlanEstudio, bloque: number): number {
  return fechaDeDia(plan, diaDeExamenDeBloque(bloque, plan))
}

export function fechaFinPrevista(nivel: NivelCurso = 'A1'): number {
  return fechaDeDia(PLAN_POR_DEFECTO, diasDelPlan(PLAN_POR_DEFECTO, nivel))
}

const MESES = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic']

export function fechaCorta(t: number): string {
  const d = new Date(t)
  return `${d.getDate()} ${MESES[d.getMonth()]}`
}

export const cierraBloque = (tema: number) => tema % TEMAS_POR_BLOQUE === 0
