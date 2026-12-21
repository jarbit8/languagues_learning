import { getListening, getReading, getWriting, dialogosDe, piezaDeExamen } from '../data/packs'
import { bloqueDeTema, enunciadoListeningEnIngles, enunciadoReadingEnIngles } from './curriculum'
import { preguntaDeListening } from './preguntas'
import { escenarioDe } from '../data/escenarios'
import { construirPromptHablarExamen, vocabularioDesbloqueado, repasoDelTema } from './speaking'
import type { ConsignaWriting, ErrorPropio, LineaDialogo, NivelCurso, Pregunta, TextoReading } from '../types'

export interface ExamenListeningTema {
  lineas: LineaDialogo[]
  preguntas: Pregunta[]
  cuantosDialogos: number
}

export function listeningDeTema(tema: number, nivel: NivelCurso = 'A1'): ExamenListeningTema | undefined {
  const pack = getListening(tema, nivel)
  if (!pack) return undefined
  const dialogos = dialogosDe(pack)
  // En A2 (6 diálogos/tema), el índice 4 es exclusivo del examen de tema y el índice 5 del bloque/final.
  // En A1 (5 diálogos/tema), índice 4 es el reservado al examen.
  const d = dialogos.length >= 6 ? dialogos[4] : piezaDeExamen(dialogos, 4)
  const enIngles = enunciadoListeningEnIngles(nivel)
  return {
    lineas: d.lineas,
    preguntas: d.preguntas.map((q) => preguntaDeListening(q, enIngles)),
    cuantosDialogos: 1
  }
}

export interface ExamenReadingTema {
  texto: TextoReading
  preguntas: Pregunta[]
}

export function readingDeTema(tema: number, nivel: NivelCurso = 'A1'): ExamenReadingTema | undefined {
  const textos = getReading(tema, nivel)?.textos ?? []
  const texto = textos.length >= 6 ? textos[4] : textos.length ? piezaDeExamen(textos, 4) : undefined
  if (!texto) return undefined
  const enIngles = enunciadoReadingEnIngles(nivel, tema)
  return {
    texto,
    preguntas: texto.preguntas.map((q) => preguntaDeListening(q, enIngles))
  }
}

export function consignaDeTema(tema: number, nivel: NivelCurso = 'A1'): ConsignaWriting | undefined {
  const pack = getWriting(bloqueDeTema(tema), nivel)
  const delTema = pack?.consignas.filter((c) => c.tema === tema) ?? []
  // En A2 (4 consignas/tema): 0 práctica, 1 práctica extra, 2 examen de tema, 3 examen de bloque/final.
  // En A1 (3 consignas/tema): 0 práctica, 1 bloque/final (o extra), 2 examen de tema.
  if (delTema.length >= 4) return delTema[2]
  return delTema.length ? piezaDeExamen(delTema, 2) : pack?.consignas[0]
}

export function consignaSinUsar(tema: number, nivel: NivelCurso = 'A1'): ConsignaWriting | undefined {
  const delTema = getWriting(bloqueDeTema(tema), nivel)?.consignas.filter((c) => c.tema === tema) ?? []
  if (delTema.length >= 4) return delTema[3]
  return delTema.length >= 3 ? delTema[1] : consignaDeTema(tema, nivel)
}

export function promptHablarExamen(
  tema: number,
  nivel: NivelCurso = 'A1',
  errores?: ErrorPropio[]
): string {
  const meta = `si ya domina hablando el tema ${tema} (${nivel}), o si necesita practicarlo más antes de darlo por visto`
  return construirPromptHablarExamen(
    escenarioDe(tema, 3, nivel),
    vocabularioDesbloqueado(tema, nivel),
    meta,
    repasoDelTema(tema, 2, nivel),
    nivel,
    errores
  )
}
