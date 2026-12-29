import { useMemo, useState } from 'react'
import type { NivelCurso, Pregunta, TextoReading, ConsignaWriting } from '../types'
import { getVocabPack, getGramatica, getReading, getWritingDeTema } from '../data/packs'
import { construirExamenTema } from '../lib/examenTema'
import { readingDeTema, consignaDeTema } from '../lib/examenHabilidades'
import { enunciadoReadingEnIngles } from '../lib/curriculum'
import { preguntaDeEjercicio, preguntaDeListening, contextoSiRepetido } from '../lib/preguntas'
import TextoLeible from '../components/TextoLeible'

type ModoHoja = 'practica' | 'examen'

export default function HojaTemaPapel({
  tema,
  nivel = 'A1',
  modoInicial = 'examen',
  onSalir
}: {
  tema: number
  nivel?: NivelCurso
  modoInicial?: ModoHoja
  onSalir: () => void
}) {
  const [modo, setModo] = useState<ModoHoja>(modoInicial)
  const [incluirVocab, setIncluirVocab] = useState(true)
  const [incluirGram, setIncluirGram] = useState(true)
  const [incluirReading, setIncluirReading] = useState(true)
  const [incluirWriting, setIncluirWriting] = useState(true)

  const vocabPack = useMemo(() => getVocabPack(tema, nivel), [tema, nivel])
  const gramPack = useMemo(() => getGramatica(tema, nivel), [tema, nivel])
  const readingPack = useMemo(() => getReading(tema, nivel), [tema, nivel])
  const writingPack = useMemo(() => getWritingDeTema(tema, nivel), [tema, nivel])

  const examenTema = useMemo(() => construirExamenTema(tema, nivel, 'intensivo'), [tema, nivel])
  const readingEx = useMemo(() => readingDeTema(tema, nivel), [tema, nivel])
  const writingEx = useMemo(() => consignaDeTema(tema, nivel), [tema, nivel])

  const conceptos = vocabPack?.conceptos ?? []

  const preguntasGram: Pregunta[] = useMemo(() => {
    if (modo === 'examen') return examenTema.gramatica
    return (gramPack?.ejercicios ?? []).map(preguntaDeEjercicio)
  }, [modo, examenTema, gramPack])

  const lecturas: { texto: TextoReading; preguntas: Pregunta[] }[] = useMemo(() => {
    if (modo === 'examen') {
      return readingEx ? [{ texto: readingEx.texto, preguntas: readingEx.preguntas }] : []
    }
    const enIngles = enunciadoReadingEnIngles(nivel, tema)
    return (readingPack?.textos ?? []).slice(0, 2).map((t) => ({
      texto: t,
      preguntas: t.preguntas.map((q) => preguntaDeListening(q, enIngles))
    }))
  }, [modo, readingEx, readingPack, tema, nivel])

  const consigna: ConsignaWriting | undefined = useMemo(() => {
    if (modo === 'examen') return writingEx
    return writingPack?.consignas.find((c) => c.tema === tema)
  }, [modo, writingEx, writingPack, tema])

  const tituloModo = modo === 'examen' ? 'Examen en papel' : 'Práctica en papel'

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-col gap-3 print:hidden">
        <button onClick={onSalir} className="self-start text-sm text-slate-500 underline dark:text-slate-400">
          ← Volver a exámenes
        </button>
        <h1 className="text-2xl font-extrabold tracking-tight">
          🖨️ {nivel} · Tema {tema} en papel
        </h1>
        <p className="text-sm text-slate-500 dark:text-slate-400">
          Elige si quieres imprimir la <b>Práctica</b> (para estudiar/repasar en papel) o el <b>Examen</b> (material
          inédito de evaluación). Listening y Speaking se hacen con audio/voz en la app.
        </p>

        <div className="grid grid-cols-2 gap-2 text-sm">
          <button
            onClick={() => setModo('practica')}
            className={`rounded-xl px-3 py-2 font-bold ring-1 transition ${
              modo === 'practica'
                ? 'bg-indigo-600 text-white ring-indigo-600'
                : 'bg-slate-50 text-slate-600 ring-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:ring-white/10'
            }`}
          >
            📝 Práctica del tema
          </button>
          <button
            onClick={() => setModo('examen')}
            className={`rounded-xl px-3 py-2 font-bold ring-1 transition ${
              modo === 'examen'
                ? 'bg-indigo-600 text-white ring-indigo-600'
                : 'bg-slate-50 text-slate-600 ring-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:ring-white/10'
            }`}
          >
            🎯 Examen del tema
          </button>
        </div>

        <div className="tarjeta flex flex-wrap gap-3 text-xs">
          <label className="flex items-center gap-1.5 font-semibold">
            <input type="checkbox" checked={incluirVocab} onChange={(e) => setIncluirVocab(e.target.checked)} />
            Vocabulario ({conceptos.length})
          </label>
          <label className="flex items-center gap-1.5 font-semibold">
            <input type="checkbox" checked={incluirGram} onChange={(e) => setIncluirGram(e.target.checked)} />
            Gramática ({preguntasGram.length})
          </label>
          <label className="flex items-center gap-1.5 font-semibold">
            <input type="checkbox" checked={incluirReading} onChange={(e) => setIncluirReading(e.target.checked)} />
            Reading ({lecturas.length})
          </label>
          <label className="flex items-center gap-1.5 font-semibold">
            <input type="checkbox" checked={incluirWriting} onChange={(e) => setIncluirWriting(e.target.checked)} />
            Writing ({consigna ? 1 : 0})
          </label>
        </div>

        <button onClick={() => window.print()} className="btn-primary">
          🖨️ Imprimir {tituloModo.toLowerCase()}
        </button>
      </div>

      {/* HOJA IMPRIMIBLE */}
      <div className="hoja flex flex-col gap-6 bg-white p-6 text-slate-900 print:p-0">
        <header className="border-b-2 border-slate-900 pb-2">
          <h2 className="text-lg font-black">
            {nivel} · Tema {tema}: {vocabPack?.titulo ?? ''} · {tituloModo}
          </h2>
          <p className="text-xs text-slate-500">Name: ________________________ Date: ____ / ____ / ______</p>
        </header>

        {/* 1. VOCABULARIO */}
        {incluirVocab && conceptos.length > 0 && (
          <section className="flex flex-col gap-2">
            <h3 className="text-sm font-black uppercase tracking-wide">
              1. Vocabulario ({conceptos.length} palabras)
            </h3>
            <p className="text-xs italic text-slate-500">Escribe en español qué significa cada palabra.</p>
            <ol className="mt-1 grid grid-cols-2 gap-x-8 gap-y-4">
              {conceptos.map((c, i) => {
                const ctx = contextoSiRepetido(c)
                return (
                  <li key={c.id} className="break-inside-avoid text-sm">
                    <p>
                      <span className="font-semibold">{i + 1}.</span> <b>{c.texto}</b>
                      {ctx && <span className="text-xs text-slate-500"> ({ctx})</span>}
                    </p>
                    <div className="mt-4 border-b border-slate-300" />
                  </li>
                )
              })}
            </ol>
          </section>
        )}

        {/* 2. GRAMÁTICA */}
        {incluirGram && preguntasGram.length > 0 && (
          <section className="flex flex-col gap-3">
            <h3 className="text-sm font-black uppercase tracking-wide">
              2. Gramática ({preguntasGram.length} ejercicios)
            </h3>
            <ol className="flex flex-col gap-3 text-sm">
              {preguntasGram.map((q, i) => (
                <li key={i} className="break-inside-avoid">
                  <p>
                    <span className="font-semibold">{i + 1}.</span> {q.enunciado}
                  </p>
                  {q.opciones && q.opciones.length > 0 ? (
                    <div className="mt-1 flex flex-wrap gap-x-5 gap-y-1 pl-4 text-xs">
                      {q.opciones.map((op, j) => (
                        <span key={j}>○ {op}</span>
                      ))}
                    </div>
                  ) : (
                    <div className="mt-4 border-b border-slate-300" />
                  )}
                </li>
              ))}
            </ol>
          </section>
        )}

        {/* 3. READING */}
        {incluirReading && lecturas.length > 0 && (
          <section className="flex flex-col gap-4">
            <h3 className="text-sm font-black uppercase tracking-wide">3. Reading</h3>
            {lecturas.map((item, idx) => (
              <div key={idx} className="flex flex-col gap-2">
                <div className="rounded-lg border border-slate-300 p-3 text-sm">
                  <p className="mb-1 font-bold">{item.texto.titulo}</p>
                  <TextoLeible texto={item.texto} />
                </div>
                <ol className="flex flex-col gap-2 text-sm">
                  {item.preguntas.map((q, j) => (
                    <li key={j} className="break-inside-avoid">
                      <p>
                        <span className="font-semibold">{j + 1}.</span> {q.enunciado}
                      </p>
                      {q.opciones && q.opciones.length > 0 ? (
                        <div className="mt-1 flex flex-wrap gap-x-5 gap-y-1 pl-4 text-xs">
                          {q.opciones.map((op, k) => (
                            <span key={k}>○ {op}</span>
                          ))}
                        </div>
                      ) : (
                        <div className="mt-4 border-b border-slate-300" />
                      )}
                    </li>
                  ))}
                </ol>
              </div>
            ))}
          </section>
        )}

        {/* 4. WRITING */}
        {incluirWriting && consigna && (
          <section className="break-inside-avoid flex flex-col gap-2">
            <h3 className="text-sm font-black uppercase tracking-wide">4. Writing</h3>
            <p className="text-sm font-semibold">{consigna.consigna}</p>
            <p className="text-xs text-slate-500">
              Extensión sugerida: {consigna.minPalabras}–{consigna.maxPalabras} palabras.
            </p>
            <div className="mt-2 flex flex-col gap-6">
              {Array.from({ length: 8 }).map((_, i) => (
                <div key={i} className="border-b border-slate-300" />
              ))}
            </div>
          </section>
        )}

        <p className="border-t border-slate-200 pt-2 text-xs italic text-slate-500">
          Nota: Listening (audio) y Speaking (conversación con IA y con tu mamá) se realizan en la app.
        </p>

        {/* PÁGINA DE SOLUCIONES */}
        <section className="break-before-page flex flex-col gap-4">
          <h3 className="border-b border-slate-900 pb-1 text-sm font-black uppercase tracking-wide">
            Soluciones · {nivel} · Tema {tema} ({tituloModo})
          </h3>
          <p className="text-xs italic text-slate-500">Corrige solo cuando hayas terminado.</p>

          {incluirVocab && conceptos.length > 0 && (
            <div>
              <h4 className="text-xs font-bold uppercase">1. Vocabulario</h4>
              <div className="mt-1 grid grid-cols-2 gap-x-6 gap-y-0.5 text-xs">
                {conceptos.map((c, i) => (
                  <p key={c.id}>
                    {i + 1}. <b>{c.texto}</b> — {c.es}
                  </p>
                ))}
              </div>
            </div>
          )}

          {incluirGram && preguntasGram.length > 0 && (
            <div>
              <h4 className="text-xs font-bold uppercase">2. Gramática</h4>
              <ol className="mt-1 grid grid-cols-2 gap-x-6 gap-y-0.5 text-xs">
                {preguntasGram.map((q, i) => (
                  <li key={i}>
                    {i + 1}. <b>{q.respuesta}</b>
                  </li>
                ))}
              </ol>
            </div>
          )}

          {incluirReading && lecturas.length > 0 && (
            <div>
              <h4 className="text-xs font-bold uppercase">3. Reading</h4>
              {lecturas.map((item, idx) => (
                <div key={idx} className="mt-1 text-xs">
                  <p className="font-semibold">{item.texto.titulo}</p>
                  <ol className="grid grid-cols-2 gap-x-6 gap-y-0.5">
                    {item.preguntas.map((q, j) => (
                      <li key={j}>
                        {j + 1}. <b>{q.respuesta}</b>
                      </li>
                    ))}
                  </ol>
                </div>
              ))}
            </div>
          )}

          {incluirWriting && consigna && modo === 'practica' && consigna.respuestaModelo && (
            <div>
              <h4 className="text-xs font-bold uppercase">4. Writing (ejemplo orientativo)</h4>
              <p className="mt-1 text-xs">{consigna.respuestaModelo}</p>
            </div>
          )}
        </section>
      </div>
    </div>
  )
}
