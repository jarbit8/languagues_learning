import { useLiveQuery } from 'dexie-react-hooks'
import { db } from '../db'
import { getVocabPack, vocabPacksPorNivel } from '../data/packs'
import { toggleAprendida } from '../lib/srs'
import { esHoy } from '../lib/fechas'
import VocabCard from '../components/VocabCard'
import type { NivelCurso } from '../types'

export default function Vocabulario({ tema, nivel = 'A1' }: { tema: number; nivel?: NivelCurso }) {
  const pack = getVocabPack(tema, nivel)
  const anteriores = vocabPacksPorNivel(nivel).filter((p) => p.tema < tema)
  const estados = useLiveQuery(async () => {
    const ids = [...(pack?.conceptos ?? []), ...anteriores.flatMap((p) => p.conceptos)].map((c) => c.id)
    const filas = await db.palabras.bulkGet(ids)
    const mapa: Record<string, (typeof filas)[number]> = {}
    ids.forEach((id, i) => (mapa[id] = filas[i]))
    return mapa
  }, [tema, nivel])

  if (!pack) return <p className="tarjeta">Este tema aún no tiene vocabulario.</p>

  const marcada = (id: string) => {
    const e = estados?.[id]
    return !!e && !e.descartada && e.estado !== 'nueva'
  }
  const aprendidas = pack.conceptos.filter((c) => marcada(c.id)).length
  const hoy = estados
    ? Object.values(estados).filter((e) => e && !e.descartada && e.estado !== 'nueva' && esHoy(e.fechaAprendida)).length
    : 0
  const estadoVisible = (id: string) => {
    const e = estados?.[id]
    return e && !e.descartada && e.estado !== 'nueva' ? e : undefined
  }
  const pendientes = estados
    ? anteriores
        .map((p) => ({ ...p, conceptos: p.conceptos.filter((c) => !marcada(c.id)) }))
        .filter((p) => p.conceptos.length > 0)
    : []

  return (
    <div className="flex flex-col gap-3">
      <div className="flex items-center justify-between text-sm text-slate-500 dark:text-slate-400">
        <span>
          {aprendidas}/{pack.conceptos.length} aprendidas
        </span>
        <span>Hoy marcaste {hoy}</span>
      </div>
      {pack.conceptos.map((c) => (
        <VocabCard key={c.id} concepto={c} estado={estadoVisible(c.id)} onToggle={toggleAprendida} />
      ))}

      {pendientes.map((p) => (
        <div key={p.tema} className="mt-3 flex flex-col gap-3">
          <h2 className="text-sm font-bold uppercase tracking-wide text-slate-400">
            Pendientes del tema {p.tema} ({nivel}) · {p.conceptos.length}
          </h2>
          {p.conceptos.map((c) => (
            <VocabCard key={c.id} concepto={c} estado={estadoVisible(c.id)} onToggle={toggleAprendida} />
          ))}
        </div>
      ))}
    </div>
  )
}
