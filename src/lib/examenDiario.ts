import { db } from '../db'
import { esHoy } from './fechas'
import { existeConcepto } from '../data/packs'

// IDs del examen de la noche (vocabulario):
//   - Todas las palabras marcadas HOY aún no examinadas hoy
//   - Cualquier palabra fallada pendiente de corregir
// Una vez acertada, queda `aprendida` (lista) y no vuelve a salir hasta el Repaso del sábado / Bloque.
export async function idsExamenDiario(): Promise<string[]> {
  const todas = await db.palabras.toArray()
  const ids = new Set<string>()
  for (const p of todas) {
    if (p.descartada || p.estado === 'nueva' || !existeConcepto(p.id)) continue
    const marcadaHoy = p.estado === 'marcada' && esHoy(p.fechaAprendida) && !esHoy(p.ultimoExamen)
    const pendienteFallada = p.estado === 'fallada'
    if (marcadaHoy || pendienteFallada) ids.add(p.id)
  }
  return [...ids]
}
