import { useEffect, useMemo, useState } from 'react'
import type { NivelCurso, NotasBloque, Pregunta } from '../types'
import { temasDeBloque, totalBloquesDeNivel } from '../lib/curriculum'
import TextoLeible from '../components/TextoLeible'
import {
  construirListeningBloque,
  construirReadingBloque,
  construirVocabBloque,
  construirGramaticaBloque
} from '../lib/examenBloque'
import { registrarResultado } from '../lib/srs'
import { evaluarBloque, registrarNotaBloque, reiniciarNotasBloque } from '../lib/progreso'
import { reproducirDialogo } from '../lib/listening'
import ExamRunner from '../components/ExamRunner'
import PasoWriting from '../components/PasoWriting'
import PasoSpeakingExamen from '../components/PasoSpeakingExamen'
import { tareaDeBloque } from '../data/tareasSpeaking'

type Paso = 'vocab' | 'gramatica' | 'listening' | 'reading' | 'writing' | 'speaking' | 'resultado'

const SIGUIENTE: Record<Exclude<Paso, 'resultado'>, Paso> = {
  vocab: 'gramatica',
  gramatica: 'listening',
  listening: 'reading',
  reading: 'writing',
  writing: 'speaking',
  speaking: 'resultado'
}

export default function ExamenBloque({
  bloque,
  nivel = 'A1',
  onSalir
}: {
  bloque: number
  nivel?: NivelCurso
  onSalir: () => void
}) {
  const [paso, setPaso] = useState<Paso>('vocab')
  const [notas, setNotas] = useState<NotasBloque>({})
  const [enPreguntas, setEnPreguntas] = useState(false)

  useEffect(() => {
    void reiniciarNotasBloque(bloque, nivel)
  }, [bloque, nivel])

  const vocab = useMemo(() => construirVocabBloque(bloque, nivel), [bloque, nivel])
  const gramatica = useMemo(() => construirGramaticaBloque(bloque, undefined, nivel), [bloque, nivel])
  const listening = useMemo(() => construirListeningBloque(bloque, nivel), [bloque, nivel])
  const reading = useMemo(() => construirReadingBloque(bloque, nivel), [bloque, nivel])
  const temaFinalBloque = temasDeBloque(bloque, nivel).at(-1) ?? 24
  const esUltimoBloque = bloque >= totalBloquesDeNivel(nivel)

  async function guardarNota(habilidad: keyof NotasBloque, nota: number) {
    setNotas((n) => ({ ...n, [habilidad]: nota }))
    await registrarNotaBloque(bloque, habilidad, nota, nivel)
    setEnPreguntas(false)
    setPaso(SIGUIENTE[habilidad])
  }

  if (paso === 'vocab' || paso === 'gramatica') {
    const esVocab = paso === 'vocab'
    const preguntas = esVocab ? vocab : gramatica
    return (
      <ExamRunner
        key={paso}
        preguntas={preguntas}
        etiqueta={`${nivel} · Bloque ${bloque} · ${esVocab ? 'Vocabulario' : 'Gramática'}`}
        tiempoSegundos={preguntas.length * 30}
        ocultarPistas
        onAnswer={async (p: Pregunta, acierto: boolean) => {
          if (p.palabraId) await registrarResultado(p.palabraId, acierto)
        }}
        onFinish={(aciertos, total) => guardarNota(paso, Math.round((aciertos / total) * 100))}
      />
    )
  }

  if (paso === 'resultado') {
    // Usa la misma función exacta `evaluarBloque` que guarda en Dexie (0 discrepancias de redondeo).
    const { promedio, promedioHabilidades, aprobado } = evaluarBloque(notas)
    const FILAS: [string, number | undefined, number][] = [
      ['Vocabulario (mín. 80%)', notas.vocab, 80],
      ['Gramática (mín. 80%)', notas.gramatica, 80],
      ['Listening (mín. 65%)', notas.listening, 65],
      ['Reading (mín. 65%)', notas.reading, 65],
      ['Writing (mín. 65%)', notas.writing, 65],
      ['Speaking (mín. 65%)', notas.speaking, 65]
    ]
    return (
      <div className="flex flex-col gap-4">
        <h1 className="text-2xl font-extrabold tracking-tight">
          Examen de bloque {bloque} ({nivel})
        </h1>
        <div className="tarjeta flex flex-col items-center gap-2 py-8">
          <span className={`text-5xl font-black ${aprobado ? 'text-emerald-500' : 'text-rose-500'}`}>{promedio}%</span>
          <span className="text-center text-sm text-slate-500 dark:text-slate-400">
            {aprobado
              ? '¡Bloque aprobado! 🎉'
              : 'Necesitas 80% en vocabulario y gramática, mín. 65% en cada destreza y 75% de promedio en destrezas'}
          </span>
        </div>
        <div className="tarjeta grid grid-cols-2 gap-3 text-center text-sm">
          {FILAS.map(([nombre, nota, minimo]) => (
            <div key={nombre}>
              <p className="text-slate-500 dark:text-slate-400">{nombre}</p>
              <p className={`text-xl font-bold ${(nota ?? 0) >= minimo ? 'text-emerald-500' : 'text-rose-500'}`}>
                {nota ?? 0}%
              </p>
            </div>
          ))}
        </div>
        <p className="text-center text-xs text-slate-400">Promedio de destrezas: {promedioHabilidades}% (mín. 75%)</p>
        {!aprobado && (
          <p className="text-center text-sm text-slate-500 dark:text-slate-400">
            No pasa nada, puedes repetirlo cuando quieras.
          </p>
        )}
        <button onClick={onSalir} className="btn-primary">
          Volver a exámenes
        </button>
      </div>
    )
  }

  if (paso === 'writing') {
    return (
      <div className="flex flex-col gap-4">
        <h1 className="text-2xl font-extrabold tracking-tight">
          {nivel} · Bloque {bloque} · Writing
        </h1>
        <PasoWriting
          temaConsigna={temaFinalBloque}
          tema={temaFinalBloque}
          nivel={nivel}
          meta={`si aprueba el examen del bloque ${bloque} (${nivel})`}
          onDone={(promedio) => guardarNota('writing', promedio)}
        />
      </div>
    )
  }

  if (paso === 'speaking') {
    return (
      <div className="flex flex-col gap-4">
        <h1 className="text-2xl font-extrabold tracking-tight">
          {nivel} · Bloque {bloque} · Speaking
        </h1>
        <PasoSpeakingExamen
          tarea={tareaDeBloque(bloque, nivel)}
          tema={temaFinalBloque}
          nivel={nivel}
          meta={
            esUltimoBloque
              ? `si ya domina el último bloque del nivel ${nivel} y puede presentarse al examen final`
              : `si ya domina el bloque ${bloque} del nivel ${nivel} y puede avanzar al bloque ${bloque + 1}`
          }
          onDone={(nota) => guardarNota('speaking', nota)}
        />
      </div>
    )
  }

  if (paso === 'reading') {
    const textos = reading.textos.map((t, i) => (
      <div key={i} className="tarjeta flex flex-col gap-2">
        <h3 className="font-bold">{t.titulo}</h3>
        <TextoLeible texto={t} />
      </div>
    ))
    if (enPreguntas) {
      return (
        <div className="flex flex-col gap-4">
          <ExamRunner
            key="reading"
            preguntas={reading.preguntas}
            etiqueta="Reading"
            tiempoSegundos={reading.preguntas.length * 40}
            ocultarPistas
            onFinish={(aciertos, total) => guardarNota('reading', Math.round((aciertos / total) * 100))}
          />
          <h2 className="text-sm font-bold uppercase tracking-wide text-slate-400">Los textos</h2>
          {textos}
        </div>
      )
    }
    return (
      <div className="flex flex-col gap-4">
        <h1 className="text-2xl font-extrabold tracking-tight">
          {nivel} · Bloque {bloque} · Reading
        </h1>
        {textos}
        <button onClick={() => setEnPreguntas(true)} className="btn-primary">
          Responder preguntas ({reading.preguntas.length})
        </button>
      </div>
    )
  }

  if (enPreguntas) {
    return (
      <ExamRunner
        key="listening"
        preguntas={listening.preguntas}
        etiqueta="Listening"
        tiempoSegundos={listening.preguntas.length * 30}
        ocultarPistas
        onFinish={(aciertos, total) => guardarNota('listening', Math.round((aciertos / total) * 100))}
      />
    )
  }
  return (
    <div className="flex flex-col gap-4">
      <h1 className="text-2xl font-extrabold tracking-tight">
        {nivel} · Bloque {bloque} · Listening
      </h1>
      {listening.dialogos.map((d, i) => (
        <div key={`${d.tema}-${i}`} className="tarjeta flex flex-col gap-3">
          <h3 className="font-bold">{d.titulo}</h3>
          <button onClick={() => reproducirDialogo(d.lineas, d.tema, {})} className="btn-primary self-start">
            🔊 Escuchar
          </button>
        </div>
      ))}
      <p className="text-center text-sm text-slate-500 dark:text-slate-400">
        Escucha las veces que necesites y luego responde.
      </p>
      <button onClick={() => setEnPreguntas(true)} className="btn-primary">
        Responder preguntas ({listening.preguntas.length})
      </button>
    </div>
  )
}
