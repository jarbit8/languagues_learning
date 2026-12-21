import type { TareaSpeaking } from '../data/tareasSpeaking'
import { vocabPacksPorNivel, getGramatica, getVocabPack } from '../data/packs'
import { bloqueDeTema, temasDeBloque } from './curriculum'
import type { ErrorPropio, NivelCurso } from '../types'

// Vocabulario compacto (optimización 2026-12-20): en vez de volcar 800–1 800 palabras crudas
// en cada prompt (que quema tokens y distrae a la IA), pasamos el vocabulario exacto del BLOQUE
// en curso hasta el tema actual, más el nivel base ya dominado.
export function vocabularioDesbloqueado(tema: number, nivel: NivelCurso = 'A1'): string {
  const packs = vocabPacksPorNivel(nivel)
  const bloque = bloqueDeTema(tema, nivel)
  const delBloque = new Set(temasDeBloque(bloque, nivel).filter((t) => t <= tema))
  const palabrasBloque = packs
    .filter((p) => delBloque.has(p.tema))
    .flatMap((p) => p.conceptos.map((c) => c.texto))

  const bloquesPrevios = bloque - 1
  const prefijo =
    nivel === 'A2'
      ? `Vocabulario completo de A1 ya dominado${bloquesPrevios > 0 ? ` + Bloques 1–${bloquesPrevios} de A2` : ''}. Vocabulario activo de este bloque A2: `
      : bloquesPrevios > 0
        ? `Vocabulario básico de A1 Bloques 1–${bloquesPrevios} ya dominado. Vocabulario activo de este bloque: `
        : ''
  return `${prefijo}${palabrasBloque.join(', ')}`
}

export function resumenErroresRecientes(errores?: ErrorPropio[]): string {
  const activos = (errores ?? []).filter((e) => !e.descartado && !e.dominado).slice(0, 8)
  if (!activos.length) return ''
  const lineas = activos.map((e) => `- ❌ ${e.dijo} → ✅ ${e.correcto} (${e.regla})`).join('\n')
  return `\n\nERRORES FRECUENTES RECIENTES DEL ESTUDIANTE (intenta darle oportunidad natural de usar bien estas formas):\n${lineas}`
}

export interface RepasoTema {
  tema: number
  nivel: NivelCurso
  titulo: string
  palabras: string
  gramatica: string
}

export function palabrasDelTema(tema: number, nivel: NivelCurso = 'A1'): string {
  const pack = getVocabPack(tema, nivel)
  if (!pack) return ''
  return pack.conceptos.map((c) => `${c.texto} (${c.es})`).join(', ')
}

export function gramaticaDelTema(tema: number, dia: 1 | 2, nivel: NivelCurso = 'A1'): string {
  const pack = getGramatica(tema, nivel)
  if (!pack) return ''
  const limpia = (s: string) => s.replace(/\*\*/g, '')
  if (!pack.dias?.length) return `${pack.titulo}: ${limpia(pack.regla)}`
  return pack.dias
    .slice(0, dia)
    .map((d) => `${d.titulo}: ${limpia(d.regla)}`)
    .join(' | ')
}

export function repasoDelTema(tema: number, dia: 1 | 2, nivel: NivelCurso = 'A1'): RepasoTema {
  return {
    tema,
    nivel,
    titulo: getVocabPack(tema, nivel)?.titulo ?? '',
    palabras: palabrasDelTema(tema, nivel),
    gramatica: gramaticaDelTema(tema, dia, nivel)
  }
}

function bloqueRepaso(r: RepasoTema): string {
  const minPreguntas = r.nivel === 'A2' ? 12 : 15
  return `\n\nESTO NO ES UNA CHARLA CORTA, ES EL REPASO ORAL DEL TEMA ${r.tema} (${r.nivel} · ${r.titulo}). Tu trabajo es hacerme hablar de TODO lo que ese tema enseña, no solo del escenario. Reglas del repaso:\n1) HAZ AL MENOS ${minPreguntas} PREGUNTAS antes de cerrar. Si respondo con una palabra suelta, repregunta hasta que conteste con una frase completa; esa repregunta no cuenta como pregunta nueva.\n2) TIENES QUE HACERME USAR ESTAS PALABRAS/CHUNKS DEL TEMA (el español entre paréntesis es para ti, NO me lo escribas): ${r.palabras}. Ve cubriendo las principales y, cuando queden pocas, pregunta justo por esas.\n3) TIENES QUE HACERME PRODUCIR ESTA GRAMÁTICA, varias veces cada cosa: ${r.gramatica}. No me la expliques: hazme preguntas que me obliguen a usarla.\n4) Varía el tipo de pregunta para que no parezca un cuestionario: pregunta directa, pregunta sobre otra persona, pídeme que te pregunte yo a ti, dame una situación y pregúntame qué diría.\n5) NO CIERRES por número de turnos ni porque se agote el escenario. Cierra solo cuando hayas cubierto el vocabulario y la gramática de arriba, o cuando yo escriba 'terminar'. Si intento despedirme antes, dime en inglés que aún faltan cosas y sigue preguntando.`
}

export function construirSystemPrompt(
  escenario: string,
  vocabulario: string,
  nivel: NivelCurso = 'A1',
  errores?: ErrorPropio[]
): string {
  const limiteFrase = nivel === 'A2' ? 'Frases claras y naturales de nivel A2 (máx 14 palabras)' : 'Frases de máx 8 palabras'
  return `Eres un tutor de inglés norteamericano (EE.UU./Canadá) conversando con un estudiante ${nivel} sobre: ${escenario}. Si tienes modo de voz, haz la sesión HABLADA. Responde SIEMPRE en inglés, nunca en español, ni para traducir ni para explicar — háblale con naturalidad dentro de su nivel ${nivel}. ${limiteFrase}. CONTEXTO DE VOCABULARIO: ${vocabulario}. Mantente dentro del vocabulario de su nivel ${nivel} para que entienda todo sin traducir. Una pregunta por turno, cálido y natural. Si el estudiante escribe o habla en español, respóndele solo en inglés y sigue la conversación, sin traducir lo que dijo. Si comete un error, NO corrijas en el momento, recuérdalo para el cierre. Al cerrar, da en inglés simple ${nivel}: 1 cosa buena + 1 frase suya reescrita de forma más natural norteamericana + máx 5 errores con corrección breve, y pídele que repita en voz alta las frases corregidas. Antes del veredicto final (si lo hay), añade un bloque copiable exacto para su cuaderno de errores en este formato (una línea por error, con explicación de máx 8 palabras en español):\nERRORES_PARA_GUARDAR:\n❌ lo que dijo | ✅ forma correcta | 💡 por qué${resumenErroresRecientes(errores)}`
}

export function construirPromptCopiable(
  escenario: string,
  vocabulario: string,
  repaso?: RepasoTema,
  nivel: NivelCurso = 'A1',
  errores?: ErrorPropio[]
): string {
  const system = construirSystemPrompt(escenario, vocabulario, repaso?.nivel ?? nivel, errores)
  return `${system}${repaso ? bloqueRepaso(repaso) : ''}\n\nEmpieza tú: salúdame y hazme la primera pregunta sobre el escenario. Recuerda: todo el rato en inglés norteamericano, nunca en español.`
}

function bloqueVeredicto(meta: string): string {
  return `\n\nDECISIÓN FINAL — es la parte más importante: esta tarea es la prueba que decide ${meta}. Después del feedback, cierra SIEMPRE con el veredicto. Esta última parte, y solo esta, va en ESPAÑOL, porque es una decisión que el estudiante tiene que entender sin ninguna duda. Formato exacto:\nVEREDICTO: LISTO ✅   (o bien)   VEREDICTO: AÚN NO ⏳\ny debajo UNA sola frase en español: si es LISTO, qué es lo que ya domina; si es AÚN NO, exactamente qué tiene que practicar antes de volver a intentarlo.\nDi LISTO solo si cumple casi todo esto: responde lo que la tarea pide sin irse por las ramas, habla en frases completas y no en palabras sueltas, se le entiende a la primera, usa el vocabulario y la gramática de su nivel, y no se pasa al español. Sé honesto y exigente: si todavía no está, dile AÚN NO.`
}

export function construirPromptHablarExamen(
  escenario: string,
  vocabulario: string,
  meta: string,
  repaso?: RepasoTema,
  nivel: NivelCurso = 'A1',
  errores?: ErrorPropio[]
): string {
  const system = construirSystemPrompt(escenario, vocabulario, repaso?.nivel ?? nivel, errores)
  return `${system}${repaso ? bloqueRepaso(repaso) : ''}${bloqueVeredicto(meta)}

Empieza tú: salúdame y hazme la primera pregunta sobre el escenario. Al final dame el veredicto.`
}

export function construirPromptTarea(
  tarea: TareaSpeaking,
  vocabulario: string,
  meta?: string,
  nivel: NivelCurso = 'A1'
): string {
  const duracion = nivel === 'A2' ? '60–90 segundos' : '30–60 segundos'
  const base = `Eres un examinador de inglés norteamericano tipo CELPIP-General / IELTS GT con un estudiante ${nivel}. Vas a administrarle UNA tarea de speaking (${tarea.tipoCELPIP}). LA TAREA: ${tarea.instruccion}\n\nReglas: presenta la tarea en inglés claro de nivel ${nivel}, NUNCA en español. CONTEXTO DE VOCABULARIO: ${vocabulario}. Después de plantear la tarea, dile que tiene 30 segundos para pensar y luego ${duracion} para responder (prioriza modo voz). NO lo interrumpas mientras responde ni corrijas en medio. Cuando termine su respuesta, dale feedback en inglés de nivel ${nivel}: primero una cosa que hizo bien, luego 1 mejora de naturalidad norteamericana, máximo 3 correcciones (qué dijo → cómo se dice mejor → por qué, muy breve), y una nota de 0 a 100 según claridad, vocabulario y gramática ${nivel}. Añade después un bloque copiable exacto:\nERRORES_PARA_GUARDAR:\n❌ lo que dijo | ✅ forma correcta | 💡 regla corta en español`
  const cierre = `\n\nEmpieza tú: plantéale la tarea.`
  return meta ? `${base}${bloqueVeredicto(meta)}${cierre}` : `${base}${cierre}`
}
