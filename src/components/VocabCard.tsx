import { useState } from 'react'
import { Link } from 'react-router-dom'
import type { Concepto, PalabraEstado } from '../types'
import { hablar } from '../lib/audio'
import { consejoDePalabra } from '../lib/pronunciacion'
import GrabadoraShadowing from './GrabadoraShadowing'

export default function VocabCard({
  concepto,
  estado,
  onToggle
}: {
  concepto: Concepto
  estado?: PalabraEstado
  onToggle: (id: string) => void
}) {
  const [abierta, setAbierta] = useState(false)
  const aprendida = !!estado && estado.estado !== 'nueva'

  return (
    <div className={`tarjeta ${aprendida ? 'ring-2 ring-emerald-400/70 dark:ring-emerald-400/50' : ''}`}>
      <button onClick={() => setAbierta((v) => !v)} className="flex w-full items-center gap-2 text-left">
        <span className="text-lg font-bold">{concepto.es}</span>
        {aprendida && (
          <span className="rounded-full bg-emerald-100 px-1.5 text-xs font-bold text-emerald-600 dark:bg-emerald-500/15 dark:text-emerald-300">
            ✓
          </span>
        )}
        <span className={`ml-auto text-xs text-slate-400 transition-transform ${abierta ? 'rotate-180' : ''}`}>▼</span>
      </button>

      {abierta && (
        <div className="mt-3 flex flex-col gap-3 border-t border-slate-100 pt-3 dark:border-slate-700">
          <div className="flex flex-col gap-1">
            <div className="flex items-center gap-2">
              <span className="text-lg font-semibold">{concepto.texto}</span>
              <button
                onClick={() => hablar(concepto.texto)}
                aria-label={`Escuchar ${concepto.texto}`}
                className="ml-auto text-xl"
              >
                🔊
              </button>
            </div>
            {(concepto.pron || concepto.ipa) && (
              <span className="text-xs tracking-wide text-slate-400 dark:text-slate-500">
                {concepto.pron && `/ ${concepto.pron} /`}
                {concepto.pron && concepto.ipa ? ' · ' : ''}
                {concepto.ipa && <span className="font-mono text-indigo-500 dark:text-indigo-300">{concepto.ipa}</span>}
              </span>
            )}
            {(concepto.pasado || concepto.participio) && (
              <div className="mt-1 flex flex-wrap items-center gap-2 rounded-lg bg-violet-50 px-2.5 py-1.5 text-xs dark:bg-violet-950/40">
                <span className="font-semibold text-violet-800 dark:text-violet-200">
                  {concepto.pasado && (
                    <>
                      Pasado: <b className="font-bold">{concepto.pasado}</b>
                    </>
                  )}
                  {concepto.pasado && concepto.participio ? ' · ' : ''}
                  {concepto.participio && (
                    <>
                      Participio: <b className="font-bold">{concepto.participio}</b>
                    </>
                  )}
                </span>
                <button
                  onClick={() =>
                    hablar(
                      [concepto.texto.replace(/^to\s+/i, ''), concepto.pasado, concepto.participio]
                        .filter(Boolean)
                        .join(', ')
                    )
                  }
                  aria-label="Escuchar formas del verbo"
                  className="ml-auto text-sm"
                >
                  🔊
                </button>
              </div>
            )}
            {/* Buena parte de estas tarjetas son frases hechas y traducirlas palabra por
                palabra da otra cosa (you're welcome = "eres bienvenido"). Se enseña el
                significado y AL LADO lo que la frase no quiere decir: si no se dice, el
                estudiante lo deduce solo y mal. */}
            {concepto.literal && (
              <p className="mt-1 text-xs leading-relaxed text-rose-600 dark:text-rose-300">
                <span className="font-semibold">Palabra por palabra:</span>{' '}
                <span className="line-through decoration-rose-300">{concepto.literal}</span>
              </p>
            )}
            {/* CÓMO SUENA DE VERDAD (2026-09-07, pedido suyo: "de nada es you're welcome,
                pero escuché que decían otra cosa"). El `pron` es la versión de libro y nadie
                habla así: el nativo se come sonidos y encima suele usar una fórmula más corta.
                Sin esto la tarjeta enseña algo que luego NO se reconoce en una conversación.
                `tambien` es para RECONOCER, no para producir — por eso no entra en ningún
                examen ni cuenta como vocabulario del temario. */}
            {(concepto.rapido || concepto.tambien) && (
              <div className="mt-1 rounded-lg bg-sky-50 px-2.5 py-1.5 dark:bg-sky-950/40">
                {concepto.rapido && (
                  <p className="text-xs leading-relaxed text-sky-900 dark:text-sky-100">
                    <span className="font-semibold">Rápido suena:</span> {concepto.rapido}
                  </p>
                )}
                {concepto.tambien && (
                  <p className="text-xs leading-relaxed text-sky-900 dark:text-sky-100">
                    <span className="font-semibold">También dicen:</span> {concepto.tambien}
                  </p>
                )}
              </div>
            )}
            {/* Si la palabra lleva un sonido que al hispanohablante se le atraganta, el
                consejo del módulo de pronunciación se enseña AQUÍ, junto a la palabra:
                antes solo existía en una pantalla aparte y había que ir a buscarlo. */}
            {(() => {
              const g = consejoDePalabra(concepto.texto)
              if (!g) return null
              return (
                <div className="mt-1 rounded-lg bg-indigo-50 px-2.5 py-1.5 dark:bg-indigo-950/40">
                  <p className="text-[11px] font-bold uppercase tracking-wide text-indigo-500 dark:text-indigo-300">
                    🗣️ {g.titulo}
                  </p>
                  <p className="mt-0.5 text-xs leading-relaxed text-indigo-900 dark:text-indigo-100">{g.truco}</p>
                  {/* El truco cabe en la tarjeta; la lección completa (ejemplos con audio y
                      entrenador de pares mínimos) no, así que se enlaza. */}
                  <Link
                    to={`/aprender?pron=${g.id}`}
                    className="mt-1 inline-block text-[11px] font-semibold text-indigo-600 underline dark:text-indigo-300"
                  >
                    Practicar este sonido →
                  </Link>
                </div>
              )
            })()}
            <button
              onClick={() => hablar(concepto.ejemplo)}
              className="text-left text-sm italic text-slate-500 dark:text-slate-400"
            >
              {concepto.ejemplo} <span className="not-italic">🔊</span>
            </button>
            <GrabadoraShadowing textoModelo={concepto.ejemplo || concepto.texto} etiqueta="Shadowing del ejemplo:" />
          </div>
          {concepto.nota && (
            <p className="rounded-lg bg-amber-50 px-3 py-2 text-sm text-amber-800 dark:bg-amber-900/30 dark:text-amber-200">
              💡 {concepto.nota}
            </p>
          )}
          <button
            onClick={() => onToggle(concepto.id)}
            className={`btn ${
              aprendida
                ? 'bg-slate-200 text-slate-700 dark:bg-slate-700 dark:text-slate-200'
                : 'btn-primary'
            }`}
          >
            {aprendida ? 'Quitar de aprendidas' : 'Aprendida ✓'}
          </button>
        </div>
      )}
    </div>
  )
}
