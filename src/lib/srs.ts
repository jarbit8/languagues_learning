import { db } from '../db'
import type { PalabraEstado } from '../types'
import { enDias, inicioDeHoy } from './fechas'
import { existeConcepto } from '../data/packs'
import { sincronizarPronto } from './autosync'

// SRS de seis escalones con cola larga (retención real inter-nivel a ~3.5 meses).
//
//   caja 0 (📌 marcada / ❌ fallada)  → mañana (+1d)
//   caja 1 (⭐)                        → +2 días
//   caja 2 (⭐⭐)                       → +5 días
//   caja 3 (⭐⭐⭐)                      → +12 días
//   caja 4 (⭐⭐⭐⭐)                     → +25 días
//   caja 5 (⭐⭐⭐⭐⭐)                    → +60 días
//   acierto desde la caja 5           → 🏆 dominada, fuera del examen diario
const ESPERA = [1, 2, 5, 12, 25, 60]
const ULTIMA_CAJA = 5

export async function estadoDe(id: string) {
  const p = await db.palabras.get(id)
  if (!p || p.descartada || p.estado === 'nueva') return undefined
  return p
}

// Marca/desmarca una palabra. Devuelve el nuevo estado (true = marcada).
// Usa borrado lógico (`descartada: true` + `actualizado`) en lugar de `delete()` para que
// sincronizar con otro dispositivo nunca resucite una palabra que acabas de desmarcar.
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
    proximoRepaso: enDias(ESPERA[0]),
    aciertosSeguidos: 0,
    fallosTotales: existente?.fallosTotales ?? 0,
    descartada: false,
    actualizado: ahora
  }
  await db.palabras.put(nueva)
  sincronizarPronto()
  return true
}

// Resultado en cualquier examen: sube un escalón o cae al principio.
// Reglas anti-inflado (2026-12-29):
//   1) Si fallas en un examen de bloque/final una palabra que nunca habías marcado, se incorpora
//      automáticamente al SRS en caja 0 (`fallada`) para que salga en tus repasos de mañana.
//   2) Dos aciertos el mismo día calendario NUNCA suben dos cajas seguidas (`ultimoAscensoDia`).
//   3) Un fallo siempre devuelve a caja 0 (`fallada`) sin excepción.
export async function registrarResultado(id: string, acierto: boolean, desde = Date.now()) {
  const ahora = Date.now()
  const diaExamen = inicioDeHoy(desde)
  const p = await db.palabras.get(id)

  if (!p || p.descartada || p.estado === 'nueva') {
    if (acierto) return
    await db.palabras.put({
      id,
      estado: 'fallada',
      fechaAprendida: ahora,
      cajaSRS: 0,
      proximoRepaso: enDias(ESPERA[0], desde),
      aciertosSeguidos: 0,
      fallosTotales: (p?.fallosTotales ?? 0) + 1,
      ultimoExamen: ahora,
      actualizado: ahora,
      descartada: false
    })
    return
  }

  const actual = Number.isFinite(p.cajaSRS) ? p.cajaSRS : 0
  if (acierto) {
    // Evita inflar dominio: como máximo 1 ascenso de caja por día calendario.
    const yaAscendioHoy = p.ultimoAscensoDia === diaExamen
    if (yaAscendioHoy) {
      await db.palabras.update(id, {
        ultimoExamen: ahora,
        actualizado: ahora,
        descartada: false
      })
      return
    }
    const caja = actual + 1
    if (p.estado === 'dominada' || caja > ULTIMA_CAJA) {
      await db.palabras.update(id, {
        estado: 'dominada',
        cajaSRS: ULTIMA_CAJA,
        aciertosSeguidos: p.aciertosSeguidos + 1,
        proximoRepaso: undefined,
        ultimoExamen: ahora,
        ultimoAscensoDia: diaExamen,
        actualizado: ahora,
        descartada: false
      })
    } else {
      await db.palabras.update(id, {
        estado: 'aprendida',
        cajaSRS: caja,
        aciertosSeguidos: p.aciertosSeguidos + 1,
        proximoRepaso: enDias(ESPERA[caja], desde),
        ultimoExamen: ahora,
        ultimoAscensoDia: diaExamen,
        actualizado: ahora,
        descartada: false
      })
    }
  } else {
    // Un fallo devuelve al principio, venga de donde venga: si no te acuerdas, no te acuerdas.
    await db.palabras.update(id, {
      estado: 'fallada',
      cajaSRS: 0,
      aciertosSeguidos: 0,
      fallosTotales: (p.fallosTotales ?? 0) + 1,
      proximoRepaso: enDias(ESPERA[0], desde),
      ultimoExamen: ahora,
      ultimoAscensoDia: undefined,
      actualizado: ahora,
      descartada: false
    })
  }
}

// Repasos vencidos (proximoRepaso <= ahora), sin castigo: solo se acumulan. Las dominadas y
// descartadas quedan fuera.
export async function repasosVencidos(): Promise<PalabraEstado[]> {
  const ahora = Date.now()
  const todas = await db.palabras.where('estado').anyOf('marcada', 'fallada', 'aprendida').toArray()
  return todas.filter(
    (p) => !p.descartada && existeConcepto(p.id) && p.proximoRepaso !== undefined && p.proximoRepaso <= ahora
  )
}
