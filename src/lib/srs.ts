import { db } from '../db'
import type { PalabraEstado } from '../types'
import { inicioDeHoy } from './fechas'
import { existeConcepto } from '../data/packs'
import { sincronizarPronto } from './autosync'

// Flujo directo de vocabulario (sin estrellitas ni rangos de días):
//   - marcada  (📌 vista hoy)    → entra al examen de la noche del mismo día.
//   - aprendida (✅ lista)       → aprobada; no vuelve a molestar entre semana,
//                                  se repasa el sábado (Repaso semanal) y el domingo (Bloque).
//   - fallada  (❌ por repasar)  → fallada en algún examen; sigue saliendo hasta acertarla.

export async function estadoDe(id: string) {
  const p = await db.palabras.get(id)
  if (!p || p.descartada || p.estado === 'nueva') return undefined
  return p
}

// Marca/desmarca una palabra. Devuelve el nuevo estado (true = marcada).
// Usa borrado lógico (`descartada: true` + `actualizado`) para que sincronizar nunca la resucite.
export async function toggleAprendida(id: string): Promise<boolean> {
  const ahora = Date.now()
  const existente = await db.palabras.get(id)
  if (existente && !existente.descartada && existente.estado !== 'nueva') {
    await db.palabras.put({
      ...existente,
      estado: 'nueva',
      descartada: true,
      proximoRepaso: undefined,
      actualizado: ahora
    })
    sincronizarPronto()
    return false
  }
  const nueva: PalabraEstado = {
    id,
    estado: 'marcada',
    fechaAprendida: ahora,
    cajaSRS: 0,
    proximoRepaso: undefined,
    aciertosSeguidos: 0,
    fallosTotales: existente?.fallosTotales ?? 0,
    descartada: false,
    actualizado: ahora
  }
  await db.palabras.put(nueva)
  sincronizarPronto()
  return true
}

// Resultado en cualquier examen (noche, tema, bloque o final):
//   - Acierto → pasa directo a `aprendida` (✅ lista hasta el sábado/bloque, sin rangos de días).
//   - Fallo   → queda en `fallada` (❌ por repasar) hasta que la aciertes.
export async function registrarResultado(id: string, acierto: boolean, desde = Date.now()) {
  const ahora = Date.now()
  const diaExamen = inicioDeHoy(desde)
  const p = await db.palabras.get(id)

  if (!p || p.descartada || p.estado === 'nueva') {
    if (acierto) {
      await db.palabras.put({
        id,
        estado: 'aprendida',
        fechaAprendida: ahora,
        cajaSRS: 1,
        proximoRepaso: undefined,
        aciertosSeguidos: 1,
        fallosTotales: p?.fallosTotales ?? 0,
        ultimoExamen: ahora,
        ultimoAscensoDia: diaExamen,
        actualizado: ahora,
        descartada: false
      })
      return
    }
    await db.palabras.put({
      id,
      estado: 'fallada',
      fechaAprendida: ahora,
      cajaSRS: 0,
      proximoRepaso: diaExamen,
      aciertosSeguidos: 0,
      fallosTotales: (p?.fallosTotales ?? 0) + 1,
      ultimoExamen: ahora,
      actualizado: ahora,
      descartada: false
    })
    return
  }

  if (acierto) {
    await db.palabras.update(id, {
      estado: 'aprendida',
      cajaSRS: 1,
      aciertosSeguidos: p.aciertosSeguidos + 1,
      proximoRepaso: undefined,
      ultimoExamen: ahora,
      ultimoAscensoDia: diaExamen,
      actualizado: ahora,
      descartada: false
    })
  } else {
    await db.palabras.update(id, {
      estado: 'fallada',
      cajaSRS: 0,
      aciertosSeguidos: 0,
      fallosTotales: (p.fallosTotales ?? 0) + 1,
      proximoRepaso: diaExamen,
      ultimoExamen: ahora,
      ultimoAscensoDia: undefined,
      actualizado: ahora,
      descartada: false
    })
  }
}

// Palabras por repasar: solo las falladas pendientes (sin conteos de días ni cajas SRS).
export async function repasosVencidos(): Promise<PalabraEstado[]> {
  const falladas = await db.palabras.where('estado').equals('fallada').toArray()
  return falladas.filter((p) => !p.descartada && existeConcepto(p.id))
}
