import type { TareaSpeaking } from '../data/tareasSpeaking'
import { getGramatica, getVocabPack } from '../data/packs'
import type { ErrorPropio, NivelCurso } from '../types'

// Vocabulario ultra-compacto (2026-12-29): pasa SOLO las palabras activas del tema actual
// más una línea de referencia al nivel/temas previos. Reduce el prompt de ~5–7 KB a ~1.5–2.2 KB
// para caber cómodo en la sesión diaria de 10 minutos sin diluir el foco.
export function vocabularioDesbloqueado(tema: number, nivel: NivelCurso = 'A1'): string {
  const pack = getVocabPack(tema, nivel)
  const palabrasTema = (pack?.conceptos ?? []).map((c) => c.texto)
  if (nivel === 'B1') return `Nivel A1–A2 dominado. Vocabulario activo B1 del tema ${tema}: ${palabrasTema.join(', ')}`
  const prefijo =
    nivel === 'A2'
      ? `Nivel A1 completo ya dominado${tema > 1 ? ` + A2 T1–T${tema - 1}` : ''}. Vocabulario activo del tema ${tema}: `
      : tema > 1
        ? `Temas A1 T1–T${tema - 1} ya vistos. Vocabulario activo del tema ${tema}: `
        : 'Vocabulario inicial del Tema 1 (A1): '
  return `${prefijo}${palabrasTema.join(', ')}`
}

export function resumenErroresRecientes(errores?: ErrorPropio[]): string {
  const activos = (errores ?? []).filter((e) => !e.descartado && !e.dominado).slice(0, 5)
  if (!activos.length) return ''
  const lineas = activos.map((e) => `- ❌ ${e.dijo} → ✅ ${e.correcto} (${e.regla})`).join('\n')
  return `\n\nERRORES RECIENTES DEL ESTUDIANTE (dale oportunidad de usar bien estas formas):\n${lineas}`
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
  // Toma hasta 16 palabras/chunks representativos del tema para enfocar los 10 min de práctica diaria.
  return pack.conceptos
    .slice(0, 16)
    .map((c) => c.texto)
    .join(', ')
}

export function gramaticaDelTema(tema: number, dia: 1 | 2, nivel: NivelCurso = 'A1'): string {
  const pack = getGramatica(tema, nivel)
  if (!pack) return ''
  const limpia = (s: string) => s.replace(/\*\*/g, '')
  if (!pack.dias?.length) return `${pack.titulo}: ${limpia(pack.regla).slice(0, 260)}`
  return pack.dias
    .slice(0, dia)
    .map((d) => `${d.titulo}: ${limpia(d.regla).slice(0, 160)}`)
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
  return `\n\nSESIÓN ORAL ENFOCADA DEL TEMA ${r.tema} (${r.nivel} · ${r.titulo} · 8–10 min):\n1) Haz entre 6 y 8 preguntas variadas y naturales (una por turno). Si respondo con una sola palabra, repregunta para que diga una frase completa.\n2) Hazme usar estas palabras clave del tema: ${r.palabras}.\n3) Oblígame a producir esta gramática sin explicármela: ${r.gramatica}.\n4) Cierra cuando completes las 6–8 preguntas o si escribo "terminar".`
}

export function construirSystemPrompt(
  escenario: string,
  vocabulario: string,
  nivel: NivelCurso = 'A1',
  errores?: ErrorPropio[]
): string {
  const limiteFrase =
    nivel === 'B1'
      ? 'Pide narraciones conectadas, un ejemplo y una justificación (B1)'
      : nivel === 'A2'
        ? 'Frases naturales A2 (máx 14 palabras)'
        : 'Frases cortas A1 (máx 9 palabras)'
  return `Eres un tutor de inglés norteamericano (EE.UU./Canadá) en modo VOZ con un estudiante ${nivel}. Escenario: ${escenario}. Responde SIEMPRE en inglés, nunca en español ni para traducir. ${limiteFrase}. ${vocabulario}. Una pregunta por turno, cálido y directo. No corrijas en medio; guarda errores para el cierre. Al cerrar da en inglés simple ${nivel}: 1 logro + 1 frase reescrita más natural + máx 4 errores breves y pídele repetirlos en voz alta. Añade al final:\nERRORES_PARA_GUARDAR:\n❌ lo que dijo | ✅ forma correcta | 💡 regla corta en español${resumenErroresRecientes(errores)}`
}

export function construirPromptCopiable(
  escenario: string,
  vocabulario: string,
  repaso?: RepasoTema,
  nivel: NivelCurso = 'A1',
  errores?: ErrorPropio[]
): string {
  const system = construirSystemPrompt(escenario, vocabulario, repaso?.nivel ?? nivel, errores)
  return `${system}${repaso ? bloqueRepaso(repaso) : ''}\n\nEmpieza tú saludándome y haciendo la primera pregunta en inglés norteamericano.`
}

function bloqueVeredicto(meta: string): string {
  return `\n\nDECISIÓN FINAL (solo esta parte va en ESPAÑOL) — decide ${meta}. Evalúa con rúbrica 0–100 (cumplimiento 25, fluidez/frases completas 25, gramática y vocabulario 25, claridad sin pasar al español 25) y cierra SIEMPRE con estas dos líneas exactas:\nPUNTAJE: [entero 0-100]/100\nVEREDICTO: LISTO ✅   (o)   VEREDICTO: AÚN NO ⏳\nDebajo escribe UNA frase concreta en español con qué domina o qué debe corregir. Sé exigente y honesto.`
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
  return `${system}${repaso ? bloqueRepaso(repaso) : ''}${bloqueVeredicto(meta)}\n\nEmpieza tú con el saludo y la primera pregunta. Al terminar dame el puntaje y veredicto.`
}

export function construirPromptTarea(
  tarea: TareaSpeaking,
  vocabulario: string,
  meta?: string,
  nivel: NivelCurso = 'A1'
): string {
  const duracion = nivel === 'B1' ? '90 segundos' : nivel === 'A2' ? '60–90 segundos' : '30–60 segundos'
  const base = `Eres examinador de inglés norteamericano tipo CELPIP-General / IELTS GT con un estudiante ${nivel}. Tarea (${tarea.tipoCELPIP}): ${tarea.instruccion}\n\nPresenta la tarea en inglés ${nivel} (NUNCA en español). ${vocabulario}. Dale 30 s para pensar y ${duracion} para responder en voz sin interrumpirlo. Al terminar da feedback breve en inglés ${nivel} (1 logro, 1 mejora natural, máx 3 correcciones) y añade:\nERRORES_PARA_GUARDAR:\n❌ lo que dijo | ✅ forma correcta | 💡 regla corta en español`
  const cierre = `\n\nEmpieza tú planteando la tarea.`
  return meta ? `${base}${bloqueVeredicto(meta)}${cierre}` : `${base}${cierre}`
}
