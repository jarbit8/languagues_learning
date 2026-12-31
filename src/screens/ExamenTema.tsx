import { useMemo, useRef, useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { db } from '../db'
import type { NivelCurso, NotasBloque } from '../types'
import { construirExamenTema, type ModoExamenTema } from '../lib/examenTema'
import { listeningDeTema, readingDeTema, consignaDeTema, promptHablarExamen } from '../lib/examenHabilidades'
import { registrarResultado } from '../lib/srs'
import { evaluarTema, formatPct, nuevoAttemptId, porcentajeExacto, registrarExamenTema } from '../lib/progreso'
import { reproducirDialogo, detener } from '../lib/listening'
import ExamRunner from '../components/ExamRunner'
import CopiarPrompt from '../components/CopiarPrompt'
import { EvaluacionSpeakingExamen } from '../components/PasoSpeakingExamen'
import { EscribirConsigna } from '../components/PasoWriting'
import TextoLeible from '../components/TextoLeible'

type Paso = 'vocab' | 'gramatica' | 'listening' | 'reading' | 'writing' | 'speaking' | 'resultado'

const SIGUIENTE: Record<Exclude<Paso, 'resultado'>, Paso> = {
  vocab: 'gramatica',
  gramatica: 'listening',
  listening: 'reading',
  reading: 'writing',
  writing: 'speaking',
  speaking: 'resultado'
}

export default function ExamenTema({
  tema,
  nivel = 'A1',
  onSalir
}: {
  tema: number
  nivel?: NivelCurso
  onSalir: () => void
}) {
  const [modo] = useState<ModoExamenTema>('intensivo')
  const [paso, setPaso] = useState<Paso>('vocab')
  const [notas, setNotas] = useState<NotasBloque>({})
  const [enPreguntas, setEnPreguntas] = useState(false)
  const [aprobado, setAprobado] = useState(false)
  const attemptIdRef = useRef(nuevoAttemptId('tema'))
  const errores = useLiveQuery(() => db.erroresPropios.orderBy('fecha').reverse().toArray(), [], [])

  const examen = useMemo(() => construirExamenTema(tema, nivel, modo), [tema, nivel, modo])
  const listening = useMemo(() => listeningDeTema(tema, nivel), [tema, nivel])
  const reading = useMemo(() => readingDeTema(tema, nivel), [tema, nivel])
  const consigna = useMemo(() => consignaDeTema(tema, nivel), [tema, nivel])

  async function guardarNota(seccion: Exclude<Paso, 'resultado'>, nota: number) {
    const nuevas = { ...notas, [seccion]: nota }
    setNotas(nuevas)
    setEnPreguntas(false)
    detener()
    if (seccion === 'speaking') {
      setAprobado(await registrarExamenTema(tema, nuevas, nivel, attemptIdRef.current))
      setPaso('resultado')
      return
    }
    setPaso(SIGUIENTE[seccion])
  }

  if (paso === 'vocab') {
    return (
      <ExamRunner
        key={paso}
        preguntas={examen.vocab}
        ocultarPistas
        etiqueta={`${nivel} · Tema ${tema} · Vocabulario`}
        tiempoSegundos={examen.vocab.length * 20}
        onAnswer={(p, ok) => {
          if (p.palabraId) void registrarResultado(p.palabraId, ok)
        }}
        onFinish={(aciertos, total) => guardarNota('vocab', porcentajeExacto(aciertos, total))}
      />
    )
  }

  if (paso === 'gramatica') {
    return (
      <ExamRunner
        key={paso}
        preguntas={examen.gramatica}
        etiqueta={`${nivel} · Tema ${tema} · Gramática`}
        tiempoSegundos={examen.gramatica.length * 30}
        ocultarPistas
        onFinish={(aciertos, total) => guardarNota('gramatica', porcentajeExacto(aciertos, total))}
      />
    )
  }

  if (paso === 'listening') {
    if (!listening) return <Saltar seccion="listening" onSaltar={() => guardarNota('listening', 0)} />
    if (enPreguntas) {
      return (
        <ExamRunner
          key="listening"
          preguntas={listening.preguntas}
          etiqueta={`${nivel} · Tema ${tema} · Listening`}
          tiempoSegundos={listening.preguntas.length * 30}
          ocultarPistas
          onFinish={(aciertos, total) => guardarNota('listening', porcentajeExacto(aciertos, total))}
        />
      )
    }
    return (
      <div className="flex flex-col gap-4">
        <h1 className="text-2xl font-extrabold tracking-tight">
          {nivel} · Tema {tema} · Listening
        </h1>
        <div className="tarjeta flex flex-col gap-3">
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Un diálogo inédito de examen. En el examen no hay transcripción: escucha las veces que necesites y luego
            responde.
          </p>
          <button
            onClick={() => reproducirDialogo(listening.lineas, tema, { nivel })}
            className="btn-primary self-start"
          >
            🔊 Escuchar el audio
          </button>
        </div>
        <button onClick={() => setEnPreguntas(true)} className="btn-primary">
          Responder preguntas ({listening.preguntas.length})
        </button>
      </div>
    )
  }

  if (paso === 'reading') {
    if (!reading) return <Saltar seccion="reading" onSaltar={() => guardarNota('reading', 0)} />
    const texto = (
      <div className="tarjeta flex flex-col gap-2">
        <h3 className="font-bold">{reading.texto.titulo}</h3>
        <TextoLeible texto={reading.texto} />
      </div>
    )
    if (enPreguntas) {
      return (
        <div className="flex flex-col gap-4">
          {texto}
          <ExamRunner
            key="reading"
            preguntas={reading.preguntas}
            etiqueta={`${nivel} · Tema ${tema} · Reading`}
            tiempoSegundos={reading.preguntas.length * 40}
            ocultarPistas
            onFinish={(aciertos, total) => guardarNota('reading', porcentajeExacto(aciertos, total))}
          />
        </div>
      )
    }
    return (
      <div className="flex flex-col gap-4">
        <h1 className="text-2xl font-extrabold tracking-tight">
          {nivel} · Tema {tema} · Reading
        </h1>
        {texto}
        <button onClick={() => setEnPreguntas(true)} className="btn-primary">
          Responder preguntas ({reading.preguntas.length})
        </button>
      </div>
    )
  }

  if (paso === 'writing') {
    if (!consigna) return <Saltar seccion="writing" onSaltar={() => guardarNota('writing', 0)} />
    return (
      <div className="flex flex-col gap-4">
        <h1 className="text-2xl font-extrabold tracking-tight">
          {nivel} · Tema {tema} · Writing
        </h1>
        <EscribirConsigna
          pack={consigna}
          tema={tema}
          dia={2}
          nivel={nivel}
          oficial
          notaMinima={60}
          meta={`si ya domina escribiendo el tema ${tema} (${nivel}), o si necesita practicarlo más`}
          onDone={(nota) => guardarNota('writing', nota)}
        />
      </div>
    )
  }

  if (paso === 'speaking') {
    return (
      <div className="flex flex-col gap-4">
        <h1 className="text-2xl font-extrabold tracking-tight">
          {nivel} · Tema {tema} · Speaking
        </h1>
        <CopiarPrompt
          prompt={promptHablarExamen(tema, nivel, errores)}
          descripcion="Pega esto en una IA con voz (ChatGPT voz, Gemini Live…) y habla con ella del tema. Al final te dará PUNTAJE: NN/100, VEREDICTO y ERRORES_PARA_GUARDAR."
        />
        <EvaluacionSpeakingExamen notaMinima={60} onDone={(nota) => guardarNota('speaking', nota)} />
      </div>
    )
  }

  const { promedioHabilidades } = evaluarTema(notas)
  const FILAS: [string, number | undefined, number][] = [
    ['Vocabulario (mín. 80%)', notas.vocab, 80],
    ['Gramática (mín. 80%)', notas.gramatica, 80],
    ['Listening (mín. 60%)', notas.listening, 60],
    ['Reading (mín. 60%)', notas.reading, 60],
    ['Writing (mín. 60%)', notas.writing, 60],
    ['Speaking (mín. 60%)', notas.speaking, 60]
  ]
  return (
    <div className="flex flex-col gap-4">
      <h1 className="text-2xl font-extrabold tracking-tight">
        Examen del tema {tema} ({nivel})
      </h1>
      <div className="tarjeta flex flex-col items-center gap-2 py-8">
        <span className={`text-5xl font-black ${aprobado ? 'text-emerald-500' : 'text-rose-500'}`}>
          {aprobado ? '¡Aprobado! 🎉' : 'Aún no'}
        </span>
        <span className="text-center text-sm text-slate-500 dark:text-slate-400">
          {aprobado
            ? 'Tema siguiente desbloqueado'
            : 'Necesitas 80% en vocabulario y gramática, mínimo 60% en cada destreza y 75% de promedio en destrezas'}
        </span>
      </div>
      <div className="tarjeta grid grid-cols-2 gap-3 text-center text-sm">
        {FILAS.map(([nombre, nota, minimo]) => (
          <div key={nombre}>
            <p className="text-slate-500 dark:text-slate-400">{nombre}</p>
            <p className={`text-xl font-bold ${(nota ?? 0) >= minimo ? 'text-emerald-500' : 'text-rose-500'}`}>
              {formatPct(nota)}
            </p>
          </div>
        ))}
      </div>
      <p className="text-center text-xs text-slate-400">
        Promedio de destrezas: {formatPct(promedioHabilidades)} (mín. 75%)
      </p>
      {!aprobado && (
        <p className="text-center text-sm text-slate-500 dark:text-slate-400">Puedes repetirlo cuando quieras.</p>
      )}
      <button onClick={onSalir} className="btn-primary">
        Volver a exámenes
      </button>
    </div>
  )
}

function Saltar({ seccion, onSaltar }: { seccion: string; onSaltar: () => void }) {
  return (
    <div className="flex flex-col gap-4">
      <p className="tarjeta text-slate-500 dark:text-slate-400">
        Este tema todavía no tiene contenido de {seccion}.
      </p>
      <button onClick={onSaltar} className="btn-primary">
        Continuar
      </button>
    </div>
  )
}
