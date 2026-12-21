import { useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { nivelEnCurso, temaEnCurso } from '../lib/progreso'
import { enunciadoReadingEnIngles } from '../lib/curriculum'
import type { NivelCurso } from '../types'
import { getReading, getVocabPack } from '../data/packs'
import { preguntaDeListening } from '../lib/preguntas'
import ExamRunner from '../components/ExamRunner'
import PalabrasDeExamen from '../components/PalabrasDeExamen'
import TextoLeible from '../components/TextoLeible'
import { porDia } from '../lib/porDia'
import { marcarHecho, claveLeer } from '../lib/avance'

export default function Reading() {
  const actual = useLiveQuery(async () => {
    const nivel = await nivelEnCurso()
    const tema = await temaEnCurso(nivel)
    return { nivel, tema }
  }, [], { nivel: 'A1' as NivelCurso, tema: 1 })
  const { nivel, tema: temaActual } = actual
  const [tema] = useState<number | null>(null)
  const dia = 1
  const [examen, setExamen] = useState<number | null>(null)
  const [resultado, setResultado] = useState<{ aciertos: number; total: number } | null>(null)
  const [verExtra, setVerExtra] = useState(false)

  const temaSel = tema ?? temaActual
  const pack = getReading(temaSel, nivel)
  const enIngles = enunciadoReadingEnIngles(nivel, temaSel)

  function reset() {
    setExamen(null)
    setResultado(null)
  }

  if (pack && examen !== null) {
    const texto = pack.textos[examen]
    if (resultado) {
      const pct = Math.round((resultado.aciertos / resultado.total) * 100)
      const emoji = pct >= 80 ? '🎉' : pct >= 60 ? '👍' : '💪'
      return (
        <div className="flex flex-col gap-4">
          <div className="tarjeta flex flex-col items-center gap-2 py-8">
            <span className="text-5xl">{emoji}</span>
            <span className="text-5xl font-black">{pct}%</span>
            <span className="text-slate-500 dark:text-slate-400">
              {resultado.aciertos} de {resultado.total} correctas
            </span>
          </div>
          <button onClick={reset} className="btn-primary">
            Volver a lectura
          </button>
        </div>
      )
    }
    const preguntas = texto.preguntas.map((q) => preguntaDeListening(q, enIngles))
    return (
      <div className="flex flex-col gap-4">
        <button onClick={reset} className="self-start text-sm text-slate-500 underline dark:text-slate-400">
          ← Volver al texto
        </button>
        <div className="tarjeta flex flex-col gap-2">
          <h2 className="font-bold">{texto.titulo}</h2>
          <TextoLeible texto={texto} />
        </div>
        <ExamRunner
          preguntas={preguntas}
          etiqueta={`Lectura · ${texto.titulo}`}
          onFinish={async (aciertos, total) => {
            if (porDia(pack.textos, 1).includes(texto)) {
              await marcarHecho(temaSel, claveLeer(examen), nivel)
            }
            setResultado({ aciertos, total })
          }}
        />
      </div>
    )
  }

  return (
    <div className="flex flex-col gap-4">
      <p className="text-sm font-semibold">{`${nivel} · Tema ${temaSel} — ${getVocabPack(temaSel, nivel)?.titulo ?? ''}`}</p>

      <p className="text-sm text-slate-500 dark:text-slate-400">
        Lee el texto y responde las preguntas de comprensión (formato IELTS/CELPIP).{' '}
        {nivel === 'A2'
          ? 'En A2 las preguntas van en inglés desde el tema 1.'
          : 'Desde el tema 9 las preguntas van en inglés, como en el examen real.'}
      </p>

      {enIngles && <PalabrasDeExamen temaActual={temaActual} />}

      {!pack ? (
        <p className="tarjeta text-slate-500 dark:text-slate-400">
          Aún no hay lectura para el tema {temaSel}.
        </p>
      ) : (
        // DOS lecturas, las del día 1: una sola deja el módulo en 7 min y el objetivo son 15.
        porDia(pack.textos, dia)
          .map((t) => {
            const i = pack.textos.indexOf(t)
            return (
          <div key={i} className="tarjeta flex flex-col gap-3">
            <div className="flex items-center gap-2">
              <span
                className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-xs font-black text-white ${
                  'bg-en'
                }`}
              >
                {i + 1}
              </span>
              <h2 className="flex-1 font-bold">{t.titulo}</h2>
            </div>
            <TextoLeible texto={t} />
              <button onClick={() => setExamen(i)} className="btn-primary">
                Responder preguntas ({t.preguntas.length})
              </button>
            </div>
            )
          })
      )}

      {pack && porDia(pack.textos, 2).length > 0 && porDia(pack.textos, 2)[0] !== porDia(pack.textos, 1)[0] && (
        <div className="flex flex-col gap-3">
          <button
            onClick={() => setVerExtra((v) => !v)}
            className="btn bg-slate-100 text-sm text-slate-700 dark:bg-slate-800 dark:text-slate-200"
          >
            {verExtra ? '▲ Ocultar lecturas extra' : '➕ Práctica extra del tema (2 lecturas más · opcional)'}
          </button>
          {verExtra &&
            porDia(pack.textos, 2).map((t) => {
              const i = pack.textos.indexOf(t)
              return (
                <div key={i} className="tarjeta flex flex-col gap-3">
                  <div className="flex items-center gap-2">
                    <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-en text-xs font-black text-white">
                      {i + 1}
                    </span>
                    <h2 className="flex-1 font-bold">{t.titulo}</h2>
                  </div>
                  <TextoLeible texto={t} />
                  <button onClick={() => setExamen(i)} className="btn-primary">
                    Responder preguntas ({t.preguntas.length})
                  </button>
                </div>
              )
            })}
        </div>
      )}
    </div>
  )
}
