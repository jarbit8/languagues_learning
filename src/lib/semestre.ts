import type { NivelCurso, PausaPlan } from '../types'
import { inicioDeHoy } from './fechas'
import type { MapaCalendarioNivel, SesionSemestre } from './plan'

export const esSemestre = (nivel: NivelCurso): nivel is 'B1' => nivel === 'B1'

const fecha = (mes: number, dia: number) => new Date(2027, mes - 1, dia).getTime()

// Plan universitario UCSP 2027 para B1:
//   - Semana 1 de 4 días: lun 8 mar libre (sin tema) → arranca contenido mar 9 mar 2027
//   - Break parciales UCSP: domingo 2 de mayo → lunes 10 de mayo de 2027 (inclusive)
//   - 5 bloques (T1–5, T6–10, T11–15, T16–20, T21–24) en 68 sesiones L–V de 60 min:
//       * B1 (T1–5 · 14 ses):  lun 8 mar libre · mar 9 mar → vie 26 mar · Sáb 27 Repaso · Dom 28 mar Ex. B1
//       * B2 (T6–10 · 15 ses): lun 29 mar → vie 16 abr · Sáb 17 Repaso · Dom 18 abr Ex. B2
//       * B3 (T11–15 · 14 ses): lun 19 abr → vie 30 abr · ⏸ 2–10 may · mar 11 → vie 14 may · Sáb 15 · Dom 16 may Ex. B3
//       * B4 (T16–20 · 15 ses): lun 17 may → vie 4 jun · Sáb 5 Repaso · Dom 6 jun Ex. B4
//       * B5 (T21–24 · 10 ses): lun 7 jun → vie 18 jun · Sáb 19 Repaso · Dom 20 jun 🏆 FINAL B1 (integrado con B5)
export const PLAN_B1_2027 = {
  inicio: fecha(3, 8),
  pausas: [
    { desde: fecha(3, 8), hasta: fecha(3, 8), motivo: 'Sin tema · Sem 1 B1 de 4 días' },
    { desde: fecha(5, 2), hasta: fecha(5, 10), motivo: 'Break parciales UCSP' }
  ] as PausaPlan[],
  minutos: 60,
  bloques: [
    [1, 2, 3, 4, 5],
    [6, 7, 8, 9, 10],
    [11, 12, 13, 14, 15],
    [16, 17, 18, 19, 20],
    [21, 22, 23, 24]
  ],
  sesiones: [
    3, 3, 3, 3, 2, // B1 (14: Sem 1 de 4 días sin lun 8 mar + 2 semanas de 5 días)
    3, 3, 3, 3, 3, // B2 (15)
    3, 3, 3, 3, 2, // B3 (14: 10 antes de parciales + 4 después del 10 may)
    3, 3, 3, 3, 3, // B4 (15)
    3, 3, 2, 2     // B5 (10 → cierra dom 20 jun)
  ],
  nombresBloque: {
    1: 'Campus y cambios de rutina (9–28 mar · lun 8 libre)',
    2: 'Viajes, alojamiento y servicios (3 sem · 29 mar–18 abr)',
    3: 'Trabajo en equipo y proyectos (19 abr–16 may · break parciales)',
    4: 'Historias, noticias y decisiones (3 sem · 17 may–6 jun)',
    5: 'Proyectos, entrevistas y propuestas (2 sem · 7–20 jun)'
  } as Record<number, string>,
  gramaticaBloque: {
    1: 'Presente simple/continuo, used to, pasado continuo, since/for/ago y preguntas indirectas (T1–T5)',
    2: 'Past Perfect, comparaciones avanzadas, mustn’t/don’t have to, causativo have y condicionales (T6–T10)',
    3: 'Cláusulas relativas, deducción modal, gerundio/infinitivo, preferencias y voz pasiva (T11–T15)',
    4: 'Reported Speech, conectores de contraste, too/enough, pronombres indefinidos y 2do condicional (T16–T20)',
    5: 'Plazos (by/until/during), Present Perfect vs Past, horarios futuros y propósito/consecuencia (T21–T24)'
  } as Record<number, string>
}

export interface MetaTemaB1 {
  tema: number
  titulo: string
  funcion: string
  gramatica: string
}

export const TEMAS_B1: MetaTemaB1[] = [
  { tema: 1, titulo: 'Horarios que cambian', funcion: 'negociar horarios de clases y cambios temporales', gramatica: 'Presente simple vs. continuo para rutinas y cambios' },
  { tema: 2, titulo: 'Adaptarse a otra ciudad', funcion: 'comparar hábitos pasados con tu rutina actual', gramatica: 'Used to vs. be used to' },
  { tema: 3, titulo: 'Aprender de un error', funcion: 'explicar incidentes y plazos de entregas', gramatica: 'Pasado continuo + pasado simple' },
  { tema: 4, titulo: 'Hábitos de estudio', funcion: 'hablar de duración y espacios de estudio', gramatica: 'Since, for y ago' },
  { tema: 5, titulo: 'Pedir orientación', funcion: 'hacer preguntas formales y pedir asesoría académica', gramatica: 'Preguntas indirectas corteses' },
  { tema: 6, titulo: 'Un vuelo perdido', funcion: 'narrar secuencias pasadas en viajes y conexiones', gramatica: 'Past Perfect (had + participio)' },
  { tema: 7, titulo: 'Comparar alojamientos', funcion: 'evaluar pros y contras de hoteles y departamentos', gramatica: 'Comparaciones precisas (as…as, by far)' },
  { tema: 8, titulo: 'Resolver una devolución', funcion: 'explicar reglas, permisos y obligaciones en compras', gramatica: 'Mustn’t, don’t have to y had to' },
  { tema: 9, titulo: 'Reparaciones en casa', funcion: 'pedir servicios y reparaciones de vivienda', gramatica: 'Causativo: have something done' },
  { tema: 10, titulo: 'Cambiar una cita', funcion: 'reprogramar citas planteando condiciones reales', gramatica: 'Condicionales posibles (1er condicional)' },
  { tema: 11, titulo: 'Repartir tareas', funcion: 'describir personas, roles y lugares en un equipo', gramatica: 'Cláusulas relativas (who, whose, where)' },
  { tema: 12, titulo: 'Una demostración fallida', funcion: 'deducir causas de un fallo técnico con evidencia', gramatica: 'Modales de deducción (must, can’t, might)' },
  { tema: 13, titulo: 'Pedir comentarios', funcion: 'dar y recibir retroalimentación en proyectos', gramatica: 'Patrones de gerundio e infinitivo' },
  { tema: 14, titulo: 'Llegar a un acuerdo', funcion: 'expresar preferencias y negociar en grupo', gramatica: 'Would rather vs. would prefer' },
  { tema: 15, titulo: 'Explicar un proceso', funcion: 'describir procesos administrativos y formularios', gramatica: 'Voz pasiva en presente y pasado' },
  { tema: 16, titulo: 'Una historia del barrio', funcion: 'reportar noticias y declaraciones de terceros', gramatica: 'Estilo indirecto (say, tell, would)' },
  { tema: 17, titulo: 'Contrastar opiniones', funcion: 'hacer reseñas y matizar puntos de vista opuestos', gramatica: 'Contraste (although, despite, however)' },
  { tema: 18, titulo: 'Decisiones de consumo', funcion: 'evaluar compras, garantías y presupuestos', gramatica: 'Too, enough y cuantificadores' },
  { tema: 19, titulo: 'Ayudar en la comunidad', funcion: 'coordinar voluntariado y logística comunitaria', gramatica: 'Pronombres indefinidos (everyone, nobody, anyone)' },
  { tema: 20, titulo: 'Imaginar alternativas', funcion: 'proponer soluciones hipotéticas a problemas locales', gramatica: 'Segundo condicional (If I were…)' },
  { tema: 21, titulo: 'Planificar un proyecto', funcion: 'acordar cronogramas, entregas y plazos', gramatica: 'Preposiciones de tiempo (by, until, during)' },
  { tema: 22, titulo: 'Preparar una entrevista', funcion: 'contar logros y experiencia laboral en entrevistas', gramatica: 'Present Perfect vs. Past Simple en logros' },
  { tema: 23, titulo: 'Explicar metas', funcion: 'hablar de horarios oficiales y planes profesionales', gramatica: 'Futuro para horarios y compromisos' },
  { tema: 24, titulo: 'Presentar una propuesta', funcion: 'defender una propuesta de intercambio o beca', gramatica: 'Propósito y consecuencia (to, so that, because)' }
]

export function metaTemaB1(tema: number): MetaTemaB1 | undefined {
  return TEMAS_B1.find((t) => t.tema === tema)
}

export function jornadasSemestreB1(): number[][][] {
  return PLAN_B1_2027.bloques.map((ts) =>
    ts.flatMap((t) => Array.from({ length: PLAN_B1_2027.sesiones[t - 1] }, () => [t]))
  )
}

// Sumar días civiles conserva la medianoche local si el dispositivo cambia de horario.
function diaMas(t: number, dias = 1): number {
  const d = new Date(t)
  d.setDate(d.getDate() + dias)
  return inicioDeHoy(d.getTime())
}

export function calendarioSemestreB1(inicio: number, pausas: PausaPlan[]): MapaCalendarioNivel {
  const s = PLAN_B1_2027
  const temas: MapaCalendarioNivel['temas'] = {}
  const bloques: MapaCalendarioNivel['bloques'] = {}
  const sesiones: Record<number, SesionSemestre> = {}
  const rangos = pausas
    .filter((p) => Number.isFinite(p.desde) && Number.isFinite(p.hasta) && p.hasta >= p.desde)
    .map((p) => ({ desde: inicioDeHoy(p.desde), hasta: inicioDeHoy(p.hasta) }))
    .sort((a, b) => a.desde - b.desde)

  const libre = (t: number) => {
    let cur = t
    let cambio = true
    while (cambio) {
      cambio = false
      for (const p of rangos) {
        if (cur >= p.desde && cur <= p.hasta) {
          cur = diaMas(p.hasta)
          cambio = true
        }
      }
    }
    return cur
  }

  let cursor = inicioDeHoy(inicio)
  function programar(bloque: number, total: number, tema: number) {
    for (let paso = 1; paso <= total; paso++) {
      cursor = libre(cursor)
      while ([0, 6].includes(new Date(cursor).getDay())) cursor = libre(diaMas(cursor))
      sesiones[cursor] = { bloque, tema, paso, total }
      temas[tema] = { desde: temas[tema]?.desde ?? cursor, hasta: cursor }
      cursor = diaMas(cursor)
    }
  }

  s.bloques.forEach((lista, i) => {
    const bloque = i + 1
    for (const t of lista) programar(bloque, s.sesiones[t - 1], t)
    let sabado = diaMas(cursor, (6 - new Date(cursor).getDay() + 7) % 7)
    while (libre(sabado) !== sabado || libre(diaMas(sabado)) !== diaMas(sabado)) {
      const siguiente = libre(diaMas(sabado))
      sabado = diaMas(siguiente, (6 - new Date(siguiente).getDay() + 7) % 7)
    }
    bloques[bloque] = {
      repaso: sabado,
      examen: diaMas(sabado),
      integradoEnFinal: bloque === s.bloques.length
    }
    cursor = diaMas(sabado, 2)
  })

  const fin = bloques[s.bloques.length].examen
  return { temas, bloques, sesiones, final: { desde: fin, hasta: fin } }
}

export function tareaDelDiaB1(sesion: SesionSemestre): string {
  const { tema, paso, total } = sesion
  const tareas =
    total === 2
      ? ['Vocabulario, gramática, escucha y lectura', 'Escritura, conversación y examen del tema']
      : [
          'Vocabulario, gramática y escucha',
          'Lectura, escritura y conversación',
          'Examen frío del tema y revisión de errores'
        ]
  return `B1 · T${tema} (${paso}/${total}) · ${tareas[paso - 1] ?? tareas[0]}`
}
