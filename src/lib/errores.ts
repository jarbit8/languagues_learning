import { db } from '../db'
import type { ErrorPropio } from '../types'
import { normaliza } from './normaliza'
import { sincronizarPronto } from './autosync'

function idDeError(dijo: string, correcto: string): string {
  return `err:${normaliza(dijo)}->${normaliza(correcto)}`.slice(0, 120)
}

// Filtra líneas que NO son errores lingüísticos (ej. rúbrica "Gramática → 24/30",
// "Puntaje → 85/100", "Veredicto → LISTO").
const ETIQUETA_RUBRICA =
  /^(gram[aá]tica|vocabulario|cumplimiento|coherencia|ortograf[ií]a|puntuaci[oó]n|fluidez|claridad|puntaje|nota|total|veredicto|r[uú]brica|criterio|criterios)\b/i
const SOLO_PUNTAJE = /^\d+(?:[.,]\d+)?\s*(?:\/\s*\d+|%|pts?|puntos?)?$/i

// Parsea el bloque ERRORES_PARA_GUARDAR que devuelve la IA en Writing o Speaking.
// Acepta formatos con "|" o con "→" / "->", una corrección por línea:
//   ❌ I have 20 years | ✅ I am 20 years old | 💡 la edad va con to be
export function extraerErroresDeTexto(bloque: string): Omit<ErrorPropio, 'id' | 'fecha'>[] {
  // Si existe la cabecera explícita ERRORES_PARA_GUARDAR, procesa a partir de ella para evitar
  // capturar por accidente líneas de la rúbrica o del texto introductorio.
  const idxMarca = bloque.search(/errores_para_guardar\s*:?/i)
  const fuente = idxMarca >= 0 ? bloque.slice(idxMarca) : bloque

  const lineas = fuente
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l && !/^errores_para_guardar/i.test(l) && !/^```/.test(l))

  const resultado: Omit<ErrorPropio, 'id' | 'fecha'>[] = []
  for (const l of lineas) {
    if (/^(puntaje|veredicto)\s*[:=]/i.test(l)) continue
    const limpia = l.replace(/^[-*•\d.)\s]+/, '').trim()
    const partes = limpia.includes('|')
      ? limpia.split('|').map((p) => p.trim())
      : limpia.split(/→|->/).map((p) => p.trim())
    if (partes.length < 2) continue
    const dijo = partes[0].replace(/^(?:❌|✗|[xX](?=[:\s])|:|\s|["“”'])+|["“”']+$/gu, '').trim()
    const correcto = partes[1].replace(/^(?:✅|✓|:|\s|["“”'])+|["“”']+$/gu, '').trim()
    const regla = (partes[2] ?? 'Revisar estructura').replace(/^(?:💡|:|\s)+/u, '').trim()
    if (!dijo || !correcto || normaliza(dijo) === normaliza(correcto)) continue
    if (ETIQUETA_RUBRICA.test(dijo) || SOLO_PUNTAJE.test(correcto) || SOLO_PUNTAJE.test(dijo)) continue
    if (!/[a-z]/i.test(correcto)) continue
    resultado.push({ dijo, correcto, regla })
  }
  return resultado
}

export async function guardarErroresImportados(bloque: string): Promise<number> {
  const nuevos = extraerErroresDeTexto(bloque)
  if (!nuevos.length) return 0
  const ahora = Date.now()
  const filas: ErrorPropio[] = nuevos.map((e, i) => ({
    id: idDeError(e.dijo, e.correcto),
    dijo: e.dijo,
    correcto: e.correcto,
    regla: e.regla,
    fecha: ahora + i,
    actualizado: ahora + i,
    dominado: false,
    descartado: false
  }))
  await db.erroresPropios.bulkPut(filas)
  sincronizarPronto()
  return filas.length
}

export async function toggleErrorDominado(id: string, dominado: boolean): Promise<void> {
  await db.erroresPropios.update(id, { dominado, actualizado: Date.now() })
  sincronizarPronto()
}

// Borrado lógico (tombstone): si se hiciera `delete()`, la fusión por unión de sync.ts volvería
// a bajar el error desde Firestore en la siguiente sincronización.
export async function borrarErrorPropio(id: string): Promise<void> {
  await db.erroresPropios.update(id, { descartado: true, actualizado: Date.now() })
  sincronizarPronto()
}
