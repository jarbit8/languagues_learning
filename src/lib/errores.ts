import { db } from '../db'
import type { ErrorPropio } from '../types'
import { normaliza } from './normaliza'
import { sincronizarPronto } from './autosync'

function idDeError(dijo: string, correcto: string): string {
  return `err:${normaliza(dijo)}->${normaliza(correcto)}`.slice(0, 120)
}

// Parsea el bloque ERRORES_PARA_GUARDAR que devuelve la IA en Writing o Speaking.
// Acepta formatos con "|" o con "→" / "->", una corrección por línea:
//   ❌ I have 20 years | ✅ I am 20 years old | 💡 la edad va con to be
export function extraerErroresDeTexto(bloque: string): Omit<ErrorPropio, 'id' | 'fecha'>[] {
  const lineas = bloque
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter((l) => l && !/^errores_para_guardar/i.test(l) && !/^```/.test(l))

  const resultado: Omit<ErrorPropio, 'id' | 'fecha'>[] = []
  for (const l of lineas) {
    const limpia = l.replace(/^[-*•\d.)\s]+/, '').trim()
    const partes = limpia.includes('|')
      ? limpia.split('|').map((p) => p.trim())
      : limpia.split(/→|->/).map((p) => p.trim())
    if (partes.length < 2) continue
    // Flag `u` para no partir emojis en surrogate halves UTF-16, y `[xX](?=[:\s])` para no
    // amputar la letra inicial de palabras reales como "X-ray".
    const dijo = partes[0].replace(/^(?:❌|✗|[xX](?=[:\s])|:|\s|["“”'])+|["“”']+$/gu, '').trim()
    const correcto = partes[1].replace(/^(?:✅|✓|:|\s|["“”'])+|["“”']+$/gu, '').trim()
    const regla = (partes[2] ?? 'Revisar estructura').replace(/^(?:💡|:|\s)+/u, '').trim()
    if (!dijo || !correcto || normaliza(dijo) === normaliza(correcto)) continue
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
