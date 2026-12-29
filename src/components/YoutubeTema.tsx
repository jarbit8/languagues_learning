import { useState } from 'react'
import type { NivelCurso } from '../types'
import { sugerenciasYoutubeDe, urlYoutube } from '../data/youtube'

export default function YoutubeTema({ tema, nivel = 'A1' }: { tema: number; nivel?: NivelCurso }) {
  const [abierto, setAbierto] = useState(false)
  const lista = sugerenciasYoutubeDe(tema, nivel)
  if (lista.length === 0) return null

  return (
    <div className="tarjeta flex flex-col gap-2 py-3">
      <button
        onClick={() => setAbierto((v) => !v)}
        className="flex w-full items-center justify-between gap-2 text-left text-xs font-bold"
      >
        <span>▶️ Qué buscar en YouTube para complementar ({nivel} · T{tema})</span>
        <span className="text-slate-400">{abierto ? '▲' : '▼'}</span>
      </button>

      {abierto && (
        <div className="flex flex-col gap-2 border-t border-slate-100 pt-2 dark:border-slate-700">
          {lista.map((item) => (
            <a
              key={item.busqueda}
              href={urlYoutube(item.busqueda)}
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center justify-between gap-2 rounded-xl bg-rose-50 px-3 py-2 text-xs text-rose-900 transition hover:bg-rose-100 dark:bg-rose-950/35 dark:text-rose-100 dark:hover:bg-rose-950/60"
            >
              <div className="min-w-0 flex-1">
                <p className="font-bold">{item.etiqueta}</p>
                <p className="truncate text-[11px] opacity-80">🔍 {item.busqueda}</p>
              </div>
              <span className="shrink-0 font-bold text-rose-600 dark:text-rose-300">Abrir ↗</span>
            </a>
          ))}
          <p className="text-[11px] text-slate-500 dark:text-slate-400">
            💡 Tip: elige videos de inglés americano (EE.UU./Canadá) y activa subtítulos en inglés (CC), no en español.
          </p>
        </div>
      )}
    </div>
  )
}
