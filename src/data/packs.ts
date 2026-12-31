import type {
  VocabPack,
  GramaticaPack,
  ListeningPack,
  ReadingPack,
  WritingPack,
  PronPack,
  RubricaPack,
  ExpresionesPack,
  DeletreoPack,
  AbreviacionesPack,
  DialogoConTema,
  NivelCurso
} from '../types'

// Los data packs viven en /data (A1) y /data/a2 (A2). Se importan en build → quedan en el
// bundle y por tanto en el precache del service worker (offline total).
const vocabA1Modules = import.meta.glob('/data/vocabulario/*.json', { eager: true }) as Record<
  string,
  { default: VocabPack }
>
const vocabA2Modules = import.meta.glob('/data/a2/vocabulario/*.json', { eager: true }) as Record<
  string,
  { default: VocabPack }
>

const gramaticaA1Modules = import.meta.glob('/data/gramatica/*-en.json', { eager: true }) as Record<
  string,
  { default: GramaticaPack }
>
const gramaticaA2Modules = import.meta.glob('/data/a2/gramatica/*-en.json', { eager: true }) as Record<
  string,
  { default: GramaticaPack }
>

const listeningA1Modules = import.meta.glob('/data/listening/*-en.json', { eager: true }) as Record<
  string,
  { default: ListeningPack }
>
const listeningA2Modules = import.meta.glob('/data/a2/listening/*-en.json', { eager: true }) as Record<
  string,
  { default: ListeningPack }
>

const readingA1Modules = import.meta.glob('/data/reading/*-en.json', { eager: true }) as Record<
  string,
  { default: ReadingPack }
>
const readingA2Modules = import.meta.glob('/data/a2/reading/*-en.json', { eager: true }) as Record<
  string,
  { default: ReadingPack }
>

const writingA1Modules = import.meta.glob('/data/writing/*-en.json', { eager: true }) as Record<
  string,
  { default: WritingPack }
>
const writingA2Modules = import.meta.glob('/data/a2/writing/*-en.json', { eager: true }) as Record<
  string,
  { default: WritingPack }
>

const pronModules = import.meta.glob('/data/pronunciacion/en.json', { eager: true }) as Record<
  string,
  { default: PronPack }
>

const rubricaModules = import.meta.glob('/data/rubrica/en.json', { eager: true }) as Record<
  string,
  { default: RubricaPack }
>

const expresionesModules = import.meta.glob('/data/expresiones/en.json', { eager: true }) as Record<
  string,
  { default: ExpresionesPack }
>

const deletreoModules = import.meta.glob('/data/deletreo/en.json', { eager: true }) as Record<
  string,
  { default: DeletreoPack }
>

const abreviacionesModules = import.meta.glob('/data/abreviaciones/en.json', { eager: true }) as Record<
  string,
  { default: AbreviacionesPack }
>

const listar = <T>(modulos: Record<string, { default: T }>): T[] =>
  Object.values(modulos).map((m) => m.default)

interface PacksNivel {
  vocab: VocabPack[]
  gramatica: GramaticaPack[]
  listening: ListeningPack[]
  reading: ReadingPack[]
  writing: WritingPack[]
}

const POR_NIVEL: Record<NivelCurso, PacksNivel> = {
  A1: {
    vocab: listar(vocabA1Modules).sort((a, b) => a.tema - b.tema),
    gramatica: listar(gramaticaA1Modules).sort((a, b) => a.tema - b.tema),
    listening: listar(listeningA1Modules).sort((a, b) => a.tema - b.tema),
    reading: listar(readingA1Modules).sort((a, b) => a.tema - b.tema),
    writing: listar(writingA1Modules).sort((a, b) => a.bloque - b.bloque)
  },
  A2: {
    vocab: listar(vocabA2Modules).sort((a, b) => a.tema - b.tema),
    gramatica: listar(gramaticaA2Modules).sort((a, b) => a.tema - b.tema),
    listening: listar(listeningA2Modules).sort((a, b) => a.tema - b.tema),
    reading: listar(readingA2Modules).sort((a, b) => a.tema - b.tema),
    writing: listar(writingA2Modules).sort((a, b) => a.bloque - b.bloque)
  },
  // B1: plan universitario 2027 (8 mar → 20 jun) ya configurado; contenido completo se construye al cerrar A2.
  B1: {
    vocab: [],
    gramatica: [],
    listening: [],
    reading: [],
    writing: []
  }
}

export function vocabPacksPorNivel(nivel: NivelCurso): VocabPack[] {
  return POR_NIVEL[nivel].vocab
}

export function nivelTieneContenido(nivel: NivelCurso): boolean {
  return POR_NIVEL[nivel].vocab.length > 0
}

// Compatibilidad con código de A1 y listados globales (SRS, Aprendido, Examen Diario).
export const vocabPacks: VocabPack[] = POR_NIVEL.A1.vocab
export const todosLosVocabPacks: { nivel: NivelCurso; pack: VocabPack }[] = [
  ...POR_NIVEL.A1.vocab.map((pack) => ({ nivel: 'A1' as const, pack })),
  ...POR_NIVEL.A2.vocab.map((pack) => ({ nivel: 'A2' as const, pack }))
]

export const gramaticaPacks: GramaticaPack[] = POR_NIVEL.A1.gramatica

export function getGramatica(tema: number, nivel: NivelCurso = 'A1'): GramaticaPack | undefined {
  return POR_NIVEL[nivel].gramatica.find((p) => p.tema === tema)
}

export function tieneGramatica(tema: number, nivel: NivelCurso = 'A1'): boolean {
  return !!getGramatica(tema, nivel)
}

export const listeningPacks: ListeningPack[] = POR_NIVEL.A1.listening

export function getListening(tema: number, nivel: NivelCurso = 'A1'): ListeningPack | undefined {
  return POR_NIVEL[nivel].listening.find((p) => p.tema === tema)
}

// LA PIEZA RESERVADA AL EXAMEN es la última de la lista. Cada tema trae una de más —5 o 6
// diálogos y lecturas, 3 o 4 consignas— para que ningún examen pregunte por material practicado.
export function piezaDeExamen<T>(items: T[], conPractica: number, indiceDesdeFin = 1): T {
  if (items.length <= conPractica) return items[0]
  const idx = Math.max(conPractica, items.length - indiceDesdeFin)
  return items[idx] ?? items[items.length - 1]
}

// Aplana los diálogos de un pack añadiéndoles su tema, para pantallas que listan varios juntos.
export function dialogosDe(pack: ListeningPack): DialogoConTema[] {
  return pack.dialogos.map((d) => ({ ...d, tema: pack.tema }))
}

export const readingPacks: ReadingPack[] = POR_NIVEL.A1.reading
export const writingPacks: WritingPack[] = POR_NIVEL.A1.writing

// Módulos transversales al curso.
export const rubricaPack: RubricaPack | undefined = listar(rubricaModules)[0]
export const pronPack: PronPack | undefined = listar(pronModules)[0]
export const expresionesPack: ExpresionesPack | undefined = listar(expresionesModules)[0]
export const deletreoPack: DeletreoPack | undefined = listar(deletreoModules)[0]
export const abreviacionesPack: AbreviacionesPack | undefined = listar(abreviacionesModules)[0]

export function getReading(tema: number, nivel: NivelCurso = 'A1'): ReadingPack | undefined {
  return POR_NIVEL[nivel].reading.find((p) => p.tema === tema)
}

export function getWriting(bloque: number, nivel: NivelCurso = 'A1'): WritingPack | undefined {
  return POR_NIVEL[nivel].writing.find((p) => p.bloque === bloque)
}

export function getWritingDeTema(tema: number, nivel: NivelCurso = 'A1'): WritingPack | undefined {
  return (
    POR_NIVEL[nivel].writing.find((p) => p.consignas.some((c) => c.tema === tema)) ??
    getWriting(Math.ceil(tema / 6), nivel)
  )
}

export function temasDisponiblesPorNivel(nivel: NivelCurso = 'A1'): number[] {
  return POR_NIVEL[nivel].vocab.map((p) => p.tema)
}

export const temasDisponibles: number[] = temasDisponiblesPorNivel('A1')

export function getVocabPack(tema: number, nivel: NivelCurso = 'A1'): VocabPack | undefined {
  return POR_NIVEL[nivel].vocab.find((p) => p.tema === tema)
}

// Una tarjeta que se borra del pack deja su fila en la tabla `palabras` de quien ya la había
// marcado. Sin este filtro seguiría saliendo en la hoja diaria como repaso vencido para siempre.
const idsVigentes = new Set(todosLosVocabPacks.flatMap(({ pack }) => pack.conceptos.map((c) => c.id)))
export const existeConcepto = (id: string) => idsVigentes.has(id)

export function conceptoPorId(id: string) {
  for (const { nivel, pack } of todosLosVocabPacks) {
    const c = pack.conceptos.find((x) => x.id === id)
    if (c) return { concepto: c, tema: pack.tema, nivel }
  }
  return undefined
}
