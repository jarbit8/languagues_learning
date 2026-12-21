import { useState } from 'react'
import { expresionesPack } from '../data/packs'
import { hablar } from '../lib/audio'
import type { Expresion, NivelCurso } from '../types'

function Ficha({ e, temaActual }: { e: Expresion; temaActual: number }) {
  return (
    <div className="flex flex-col gap-0.5 rounded-lg bg-slate-50 px-3 py-2 dark:bg-slate-800/60">
      <div className="flex items-center gap-2">
        <button onClick={() => hablar(e.texto)} aria-label={`Escuchar ${e.texto}`} className="text-base leading-none">
          🔊
        </button>
        <span className="font-semibold">{e.texto}</span>
        <span className="ml-auto rounded-full bg-indigo-100 px-1.5 py-0.5 text-[10px] font-bold text-indigo-700 dark:bg-indigo-900/40 dark:text-indigo-200">
          {e.nivel}
        </span>
      </div>
      <p className="pl-7 text-xs tracking-wide text-slate-400 dark:text-slate-500">/ {e.pron} /</p>
      <p className="pl-7 text-sm font-semibold text-emerald-700 dark:text-emerald-300">{e.es}</p>
      <p className="pl-7 text-xs text-rose-600 dark:text-rose-300">
        no es <span className="line-through decoration-rose-300">{e.literal}</span>
      </p>
      <button onClick={() => hablar(e.ejemplo)} className="pl-7 text-left text-xs italic text-slate-500 dark:text-slate-400">
        {e.ejemplo} <span className="not-italic">🔊</span>
      </button>
      <span className="pl-7 text-[10px] font-semibold uppercase tracking-wide text-slate-400">
        {e.tema <= temaActual ? `vocabulario que ya viste · tema ${e.tema}` : `vocabulario del tema ${e.tema}`}
      </span>
    </div>
  )
}

export default function Expresiones({ tema, nivel = 'A1' }: { tema: number; nivel?: NivelCurso }) {
  const [abierto, setAbierto] = useState(0)
  if (!expresionesPack) return null

  // En A1 muestra solo A1; en A2 muestra las expresiones de A1 y A2 desbloqueadas.
  const nivelesVisibles = nivel === 'A2' ? new Set(['A1', 'A2']) : new Set(['A1'])
  const grupos = expresionesPack.grupos
    .map((g) => ({ ...g, expresiones: g.expresiones.filter((e) => nivelesVisibles.has(e.nivel)) }))
    .filter((g) => g.expresiones.length > 0)
  const cuantas = grupos.reduce((n, g) => n + g.expresiones.length, 0)

  return (
    <div className="flex flex-col gap-3">
      <p className="text-sm leading-relaxed text-slate-500 dark:text-slate-400">{expresionesPack.nota}</p>

      <p className="text-sm font-semibold">
        {cuantas} expresiones de nivel {nivel === 'A2' ? 'A1–A2' : 'A1'}
      </p>

      {grupos.map((g, i) => {
        const desplegado = abierto === i
        return (
          <div key={g.titulo} className="tarjeta">
            <button
              onClick={() => setAbierto(desplegado ? -1 : i)}
              className="flex w-full items-center gap-2 text-left"
            >
              <span className="flex-1 font-bold">{g.titulo}</span>
              <span className="text-xs text-slate-400">{g.expresiones.length}</span>
              <span className="text-slate-400">{desplegado ? '▲' : '▼'}</span>
            </button>

            {desplegado && (
              <div className="mt-3 flex flex-col gap-2 border-t border-slate-100 pt-3 dark:border-slate-700">
                <p className="rounded-lg bg-amber-50 px-3 py-2 text-sm leading-relaxed text-amber-800 dark:bg-amber-900/30 dark:text-amber-200">
                  💡 {g.nota}
                </p>
                {g.expresiones.map((e) => (
                  <Ficha key={e.texto} e={e} temaActual={tema} />
                ))}
              </div>
            )}
          </div>
        )
      })}
    </div>
  )
}
