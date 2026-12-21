import { db } from '../db'
import { vocabPacksPorNivel } from '../data/packs'
import { UN_DIA, inicioDeHoy } from './fechas'
import { idPlanDe, bloquesDeNivel, totalBloquesDeNivel, temasDeBloque } from './curriculum'
import { sincronizarPronto } from './autosync'
import type { NivelCurso, PausaPlan, PlanEstudio } from '../types'

// Cronograma flexible y multinivel (A1 + A2).
// Sigue siendo una GUÍA: nunca bloquea ni desbloquea temas ni exámenes (regla 1: avance por dominio).
//
// Soporta dos ritmos editables desde Progreso → Temario:
//   - Semanal 11 sem (por defecto, 2026-12-21): arranca martes 22 dic 2026 con bloques exactos por semana:
//       * A1 (Sem 1–6 · 22 dic → 31 ene): 6 bloques (3+4+5+5+5+2 = 24 temas), Sáb = Repaso total del bloque + Vocab,
//         Dom = Examen del bloque + Vocab, y Semana 6 cierra con Examen Final A1 (28–29 ene).
//       * A2 (Sem 7–11 · 1 feb → 7 mar): 5 bloques (4+5+5+5+5 = 24 temas), Sáb = Repaso + Vocab, Dom = Examen + Vocab,
//         cerrando B5 el sáb 6 mar y Examen Final A2 el dom 7 mar (justo antes de clases UCSP).
//       * 3 únicos descansos: 25 dic (Navidad), 1 ene (Año Nuevo) y 2 feb (Cumpleaños 🎂).
//       * Rutina diaria L–V: 1 h gramática + 1 h práctica (L/R/W/S) + 30 min con tu mamá + vocabulario a lo largo del día;
//         examen del tema al despertar al día siguiente.
//   - Normal (para tu mamá o semestre UCSP): 2 días/tema, examen de bloque en día aparte y todos los días activos.

export const ID_PLAN = 'a1'

// Arranque por defecto del plan verano de 11 semanas: martes 22 de diciembre de 2026.
export const INICIO_A1 = new Date(2026, 11, 22).getTime()

export const DIAS_POR_TEMA = 1
export const DIAS_FINAL = 2

export const PAUSAS_VERANO_POR_DEFECTO: PausaPlan[] = [
  { desde: new Date(2026, 11, 25).getTime(), hasta: new Date(2026, 11, 25).getTime(), motivo: 'Navidad' },
  { desde: new Date(2027, 0, 1).getTime(), hasta: new Date(2027, 0, 1).getTime(), motivo: 'Año Nuevo' },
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
  const dpt = diasPorTemaDe(plan)
  if (esModoSemanal(plan)) return totalTemas(nivel)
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
  pausas: PAUSAS_VERANO_POR_DEFECTO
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

export interface FechasBloque {
  repaso?: number
  examen: number
}

export interface MapaCalendarioNivel {
  temas: Record<number, { desde: number; hasta: number }>
  bloques: Record<number, FechasBloque>
  final: { desde: number; hasta: number }
}

// Calcula el calendario completo de un nivel respetando los bloques semanales variables (A1: 6, A2: 5).
export function calendarioNivel(plan: PlanCalendario, nivel: NivelCurso = 'A1'): MapaCalendarioNivel {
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
    const lista = temasDeBloque(b, nivel)
    let ultimoHasta = cursor

    for (const t of lista) {
      const desde = avanzarHabil()
      let hasta = desde
      for (let d = 1; d < dpt; d++) hasta = avanzarHabil()
      temasMap[t] = { desde, hasta }
      ultimoHasta = hasta
    }

    if (semanal) {
      // Sábado = Repaso total del bloque + Vocabulario · Domingo = Examen del bloque + Vocabulario.
      // Si el bloque termina antes del jueves (ej. A1 B6 el mar 26 ene), su examen cae el siguiente
      // día hábil (mié 27 ene) para dejar jue–vie al Examen Final A1.
      // Si el ÚLTIMO bloque del nivel cae en fin de semana (ej. A2 B5 vie 5 mar), Sáb = Repaso + Ex. B5
      // y Dom = Examen Final A2 (cerrando exacto el 7 mar).
      const sig = siguienteNoPausa(plan, ultimoHasta)
      if (esSabado(sig)) {
        if (esUltimo) {
          bloquesMap[b] = { repaso: sig, examen: sig }
        } else {
          const dom = siguienteNoPausa(plan, sig)
          bloquesMap[b] = { repaso: sig, examen: dom }
        }
      } else {
        const diaEx = avanzarHabil()
        bloquesMap[b] = { examen: diaEx }
      }
    } else if (plan.bloqueEnDiaTema) {
      bloquesMap[b] = { examen: ultimoHasta }
    } else {
      const diaEx = avanzarHabil()
      bloquesMap[b] = { examen: diaEx }
    }
  }

  const ultimoBloque = bloquesMap[bloques[bloques.length - 1]]
  let final: { desde: number; hasta: number }
  if (semanal && ultimoBloque && esSabado(ultimoBloque.examen)) {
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
  const idA1 = idPlanDe('A1')
  const guardadoA1 = await db.plan.get(idA1)
  const planA1: PlanEstudio = guardadoA1
    ? { ...guardadoA1, pausas: (guardadoA1.pausas ?? []).filter(laPusoElUsuario) }
    : PLAN_POR_DEFECTO

  if (nivel === 'A1') return planA1

  // Para A2: si el usuario fijó un plan propio, se usa; si no, arranca automáticamente
  // el siguiente día hábil tras terminar el Examen Final de A1 (lunes 1 de febrero de 2027).
  const idA2 = idPlanDe(nivel)
  const guardadoA2 = await db.plan.get(idA2)
  if (guardadoA2) {
    return { ...guardadoA2, pausas: (guardadoA2.pausas ?? []).filter(laPusoElUsuario) }
  }
  const finA1 = fechasExamenFinal(planA1, 'A1').hasta
  const inicioA2 = siguienteHabil(planA1, finA1)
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
          bloqueEnDiaTema: false,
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
  const dia = diaActual(plan, ahora)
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
      if (fb.repaso && hoy === fb.repaso) {
        modoHoy = 'repaso_bloque'
        bloqueHoy = b
        break
      }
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
