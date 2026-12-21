import type { ConsignaWriting, NivelCurso } from '../types'
import { gramaticaDelTema, vocabularioDesbloqueado } from './speaking'

// CORRECCIÓN DE ESCRITURA POR IA CON RÚBRICA NUMÉRICA (actualizado 2026-12-20):
// Evalúa con 5 criterios ponderados (Gramática 30%, Vocabulario 25%, Consigna 20%,
// Coherencia 15%, Ortografía/puntuación 10%) para devolver un PUNTAJE real de 0 a 100,
// el bloque ERRORES_PARA_GUARDAR (que la app importa automáticamente) y el VEREDICTO.

function bloqueVeredictoEscritura(meta: string): string {
  return `\n\nDECISIÓN FINAL — es la parte más importante: esto decide ${meta}. Cierra SIEMPRE con estas dos líneas exactas al final:\nPUNTAJE: [número entero 0-100]/100\nVEREDICTO: LISTO ✅   (si puntaje ≥ 75 y cumple la consigna)   o bien   VEREDICTO: AÚN NO ⏳\ny debajo UNA sola frase en español: si es LISTO, qué es lo que ya domina; si es AÚN NO, exactamente qué tiene que arreglar antes de volver a escribirlo.\nSé honesto y exigente: un verbo mal conjugado grave, una frase sin sujeto o no responder lo pedido bajan el puntaje; una tilde o falta menor aislada no lo tumba.`
}

export function construirPromptCorreccion(
  consigna: ConsignaWriting,
  tema: number,
  dia: 1 | 2,
  texto: string,
  meta: string,
  nivel: NivelCurso = 'A1'
): string {
  const gramatica = gramaticaDelTema(tema, dia, nivel)
  return `Eres un corrector de inglés escrito norteamericano (EE.UU./Canadá) de nivel ${nivel}, con criterio de examinador de CELPIP-General / IELTS General Training. Te paso una consigna y el texto que escribió el estudiante; corrígelo directamente sin pedirle que lo reescriba antes.

LA CONSIGNA: ${consigna.consigna}
LÍMITE: entre ${consigna.minPalabras} y ${consigna.maxPalabras} palabras.
LO QUE EL TEXTO TIENE QUE CUMPLIR: ${consigna.checklist.join(' · ')}
${gramatica ? `GRAMÁTICA QUE ESTÁ PRACTICANDO: ${gramatica}\n` : ''}CONTEXTO DE VOCABULARIO DEL ESTUDIANTE: ${vocabularioDesbloqueado(tema, nivel)}

SU TEXTO:
"""
${texto.trim()}
"""

Contéstame en ESPAÑOL (esto es corrección, no práctica del idioma) y en este orden:
1) UNA cosa concreta que hizo bien.
2) RÚBRICA NUMÉRICA (suma máx. 100):
   - Gramática (0–30)
   - Vocabulario y naturalidad norteamericana (0–25)
   - Cumplimiento de la consigna y límite de palabras (0–20)
   - Coherencia y conexión de ideas (0–15)
   - Ortografía y puntuación (0–10)
3) LOS ERRORES, máximo 6, uno por línea: lo que escribió → cómo se dice bien → por qué (en una frase corta). Di si es de gramática, vocabulario u ortografía. Si no hay errores, dilo claramente.
4) SU TEXTO REESCRITO BIEN en inglés norteamericano natural de nivel ${nivel}, para que compare línea a línea.
5) Si hubo errores, añade este bloque copiable exacto para importar automáticamente a su cuaderno de errores:
ERRORES_PARA_GUARDAR:
❌ lo que escribió | ✅ forma correcta | 💡 regla corta${bloqueVeredictoEscritura(meta)}`
}

// Extrae `PUNTAJE: NN/100` y `VEREDICTO: LISTO / AÚN NO` de la respuesta pegada de la IA.
export function parsearEvaluacionEscritura(respuesta: string): {
  puntaje?: number
  aprobado?: boolean
} {
  const mPuntaje = respuesta.match(/PUNTAJE\s*[:=]\s*(\d{1,3})\s*(?:\/\s*100)?/i)
  const puntaje = mPuntaje ? Math.min(100, Math.max(0, Number(mPuntaje[1]))) : undefined
  let aprobado: boolean | undefined
  if (/VEREDICTO\s*[:=][^\n]*LISTO/i.test(respuesta)) aprobado = true
  else if (/VEREDICTO\s*[:=][^\n]*A[UÚ]N\s+NO/i.test(respuesta)) aprobado = false
  else if (puntaje !== undefined) aprobado = puntaje >= 75
  return { puntaje, aprobado }
}
