import { useMemo, useRef, useState } from 'react'
import type { NivelCurso, NotasBloque, Pregunta } from '../types'
import { temasDeBloque, totalBloquesDeNivel } from '../lib/curriculum'
import TextoLeible from '../components/TextoLeible'
import {
  construirListeningBloque,
  construirReadingBloque,
  construirVocabBloque,
  construirVocabBloqueRepresentativo,
  construirGramaticaBloque,
  type ModoExamenBloque
} from '../lib/examenBloque'
import { registrarResultado } from '../lib/srs'
import {
  evaluarBloque,
  formatPct,
  nuevoAttemptId,
  porcentajeExacto,
  registrarExamenBloque
} from '../lib/progreso'
import { detener, reproducirDialogo } from '../lib/listening'
import ExamRunner from '../components/ExamRunner'
import PasoWriting from '../components/PasoWriting'
import PasoSpeakingExamen from '../components/PasoSpeakingExamen'
import { tareaDeBloque } from '../data/tareasSpeaking'

type Paso = 'intro' | 'vocab' | 'gramatica' | 'listening' | 'reading' | 'writing' | 'speaking' | 'resultado'

const SIGUIENTE: Record<Exclude<Paso, 'intro' | 'resultado'>, Paso> = {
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
  const [modo, setModo] = useState<ModoExamenBloque>('intensivo')
  const [paso, setPaso] = useState<Paso>('intro')
  const [notas, setNotas] = useState<NotasBloque>({})
  const [aprobadoFinal, setAprobadoFinal] = useState(false)
  const [vocab, setVocab] = useState<Pregunta[]>([])
  const [semilla, setSemilla] = useState(0)

  // Listening y Reading se rinden pieza por pieza (escuchas 1 diálogo → respondes sus preguntas →
  // pasas al siguiente), evitando mezclar preguntas de varias conversaciones a la vez.
  const [piezaIdx, setPiezaIdx] = useState(0)
  const [enPreguntas, setEnPreguntas] = useState(false)
  const [acumPiezas, setAcumPiezas] = useState({ aciertos: 0, total: 0 })
  const attemptIdRef = useRef(nuevoAttemptId('bloque'))

  const totalBloqueVocab = useMemo(() => construirVocabBloque(bloque, nivel).length, [bloque, nivel])
  const gramatica = useMemo(
    () => construirGramaticaBloque(bloque, undefined, nivel, modo),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [bloque, nivel, modo, semilla]
  )
  const listening = useMemo(
    () => construirListeningBloque(bloque, nivel, modo),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [bloque, nivel, modo, semilla]
  )
  const reading = useMemo(
    () => construirReadingBloque(bloque, nivel, modo),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [bloque, nivel, modo, semilla]
  )
  const temaFinalBloque = temasDeBloque(bloque, nivel).at(-1) ?? 24
  const esUltimoBloque = bloque >= totalBloquesDeNivel(nivel)

  async function comenzar(m: ModoExamenBloque) {
    setModo(m)
    attemptIdRef.current = nuevoAttemptId('bloque')
    setNotas({})
    setPiezaIdx(0)
    setEnPreguntas(false)
    setAcumPiezas({ aciertos: 0, total: 0 })
    const preguntasVocab =
      m === 'intensivo'
        ? await construirVocabBloqueRepresentativo(bloque, nivel, 60)
        : construirVocabBloque(bloque, nivel)
    setVocab(preguntasVocab)
    setSemilla((s) => s + 1)
    setPaso('vocab')
  }

  async function guardarNota(habilidad: keyof NotasBloque, nota: number) {
    detener()
    const nuevas: NotasBloque = { ...notas, [habilidad]: nota }
    setNotas(nuevas)
    setPiezaIdx(0)
    setEnPreguntas(false)
    setAcumPiezas({ aciertos: 0, total: 0 })
    if (habilidad === 'speaking') {
      const res = await registrarExamenBloque(bloque, nuevas, nivel, attemptIdRef.current)
      setAprobadoFinal(res.aprobado)
      setPaso('resultado')
      return
    }
    setPaso(SIGUIENTE[habilidad])
  }

  if (paso === 'intro') {
    return (
      <div className="flex flex-col gap-4">
        <h1 className="text-2xl font-extrabold tracking-tight">
          Examen de bloque {bloque} ({nivel})
        </h1>
        <div className="tarjeta flex flex-col gap-2 text-sm">
          <p>
            Evalúa los temas {temasDeBloque(bloque, nivel)[0]}–{temaFinalBloque} del nivel {nivel} en un único intento
            atómico (sin mezclar intentos anteriores).
          </p>
          <p>
            Corte estricto: <b>80% vocabulario</b>, <b>80% gramática</b>, <b>mín. 65% en cada destreza</b> y{' '}
            <b>75% promedio en destrezas</b>.
          </p>
        </div>

        <div className="tarjeta flex flex-col gap-2">
          <p className="text-xs font-bold uppercase tracking-wide text-slate-400">Modalidad del examen</p>
          <div className="grid grid-cols-1 gap-2">
            <button
              onClick={() => setModo('intensivo')}
              className={`rounded-xl px-3 py-2 text-left text-xs ring-1 transition ${
                modo === 'intensivo'
                  ? 'bg-indigo-50 text-indigo-900 ring-indigo-400 dark:bg-indigo-950/40 dark:text-indigo-100'
                  : 'bg-slate-50 text-slate-600 ring-slate-200 dark:bg-slate-800/60 dark:text-slate-300 dark:ring-white/10'
              }`}
            >
              <p className="font-bold">⚡ Intensivo · Recomendado (~85–95 min)</p>
              <p className="mt-0.5 opacity-80">
                60 palabras (todos los temas + débiles), 18 gramática, 2 diálogos, 2 lecturas, 1 Writing, 1 Speaking.
              </p>
            </button>
            <button
              onClick={() => setModo('exhaustivo')}
              className={`rounded-xl px-3 py-2 text-left text-xs ring-1 transition ${
                modo === 'exhaustivo'
                  ? 'bg-indigo-50 text-indigo-900 ring-indigo-400 dark:bg-indigo-950/40 dark:text-indigo-100'
                  : 'bg-slate-50 text-slate-600 ring-slate-200 dark:bg-slate-800/60 dark:text-slate-300 dark:ring-white/10'
              }`}
            >
              <p className="font-bold">📚 Exhaustivo · Banco completo ({totalBloqueVocab} palabras)</p>
              <p className="mt-0.5 opacity-80">
                Todas las palabras del bloque, 30 gramática, 3 diálogos, 3 lecturas, 1 Writing, 1 Speaking.
              </p>
            </button>
          </div>
        </div>

        <button onClick={() => void comenzar(modo)} className="btn-primary">
          Empezar examen de bloque {bloque}
        </button>
      </div>
    )
  }

  if (paso === 'vocab' || paso === 'gramatica') {
    const esVocab = paso === 'vocab'
    const preguntas = esVocab ? vocab : gramatica
    return (
      <ExamRunner
        key={`${paso}-${semilla}`}
        preguntas={preguntas}
        etiqueta={`${nivel} · Bloque ${bloque} · ${esVocab ? 'Vocabulario' : 'Gramática'}`}
        tiempoSegundos={preguntas.length * (esVocab ? 20 : 30)}
        ocultarPistas
        onAnswer={async (p: Pregunta, acierto: boolean) => {
          if (p.palabraId) await registrarResultado(p.palabraId, acierto)
        }}
        onFinish={(aciertos, total) => guardarNota(paso, porcentajeExacto(aciertos, total))}
      />
    )
  }

  if (paso === 'resultado') {
    const { promedio, promedioHabilidades } = evaluarBloque(notas)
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
          <span className={`text-5xl font-black ${aprobadoFinal ? 'text-emerald-500' : 'text-rose-500'}`}>
            {formatPct(promedio)}
          </span>
          <span className="text-center text-sm text-slate-500 dark:text-slate-400">
            {aprobadoFinal
              ? '¡Bloque aprobado! 🎉'
              : 'Necesitas 80% en vocabulario y gramática, mín. 65% en cada destreza y 75% de promedio en destrezas'}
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
        {!aprobadoFinal && (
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
          oficial
          notaMinima={65}
          meta={`si aprueba el examen del bloque ${bloque} (${nivel})`}
          onDone={(nota) => guardarNota('writing', nota)}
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
          notaMinima={65}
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
    const pieza = reading.bloquesPreguntas[piezaIdx]
    if (!pieza) {
      void guardarNota('reading', porcentajeExacto(acumPiezas.aciertos, acumPiezas.total))
      return null
    }
    const tarjetaTexto = (
      <div className="tarjeta flex flex-col gap-2">
        <p className="text-xs font-bold uppercase tracking-wide text-slate-400">
          Lectura {piezaIdx + 1} de {reading.bloquesPreguntas.length}
        </p>
        <h3 className="font-bold">{pieza.texto.titulo}</h3>
        <TextoLeible texto={pieza.texto} />
      </div>
    )
    if (enPreguntas) {
      return (
        <div className="flex flex-col gap-4">
          <ExamRunner
            key={`reading-${piezaIdx}-${semilla}`}
            preguntas={pieza.preguntas}
            etiqueta={`Reading · Lectura ${piezaIdx + 1}/${reading.bloquesPreguntas.length}`}
            tiempoSegundos={pieza.preguntas.length * 40}
            ocultarPistas
            onFinish={(aciertos, total) => {
              const nextAcum = { aciertos: acumPiezas.aciertos + aciertos, total: acumPiezas.total + total }
              if (piezaIdx + 1 >= reading.bloquesPreguntas.length) {
                void guardarNota('reading', porcentajeExacto(nextAcum.aciertos, nextAcum.total))
              } else {
                setAcumPiezas(nextAcum)
                setPiezaIdx(piezaIdx + 1)
                setEnPreguntas(false)
              }
            }}
          />
          {tarjetaTexto}
        </div>
      )
    }
    return (
      <div className="flex flex-col gap-4">
        <h1 className="text-2xl font-extrabold tracking-tight">
          {nivel} · Bloque {bloque} · Reading ({piezaIdx + 1}/{reading.bloquesPreguntas.length})
        </h1>
        {tarjetaTexto}
        <button onClick={() => setEnPreguntas(true)} className="btn-primary">
          Responder preguntas ({pieza.preguntas.length})
        </button>
      </div>
    )
  }

  // Listening secuencial: escuchas 1 diálogo y respondes inmediatamente sus preguntas.
  const piezaL = listening.bloquesPreguntas[piezaIdx]
  if (!piezaL) {
    void guardarNota('listening', porcentajeExacto(acumPiezas.aciertos, acumPiezas.total))
    return null
  }
  if (enPreguntas) {
    return (
      <ExamRunner
        key={`listening-${piezaIdx}-${semilla}`}
        preguntas={piezaL.preguntas}
        etiqueta={`Listening · Diálogo ${piezaIdx + 1}/${listening.bloquesPreguntas.length}`}
        tiempoSegundos={piezaL.preguntas.length * 30}
        ocultarPistas
        onFinish={(aciertos, total) => {
          detener()
          const nextAcum = { aciertos: acumPiezas.aciertos + aciertos, total: acumPiezas.total + total }
          if (piezaIdx + 1 >= listening.bloquesPreguntas.length) {
            void guardarNota('listening', porcentajeExacto(nextAcum.aciertos, nextAcum.total))
          } else {
            setAcumPiezas(nextAcum)
            setPiezaIdx(piezaIdx + 1)
            setEnPreguntas(false)
          }
        }}
      />
    )
  }
  return (
    <div className="flex flex-col gap-4">
      <h1 className="text-2xl font-extrabold tracking-tight">
        {nivel} · Bloque {bloque} · Listening ({piezaIdx + 1}/{listening.bloquesPreguntas.length})
      </h1>
      <div className="tarjeta flex flex-col gap-3">
        <p className="text-xs font-bold uppercase tracking-wide text-slate-400">
          Diálogo {piezaIdx + 1} de {listening.bloquesPreguntas.length}
        </p>
        <h3 className="font-bold">{piezaL.dialogo.titulo}</h3>
        <button
          onClick={() => reproducirDialogo(piezaL.dialogo.lineas, piezaL.dialogo.tema, { nivel })}
          className="btn-primary self-start"
        >
          🔊 Escuchar diálogo {piezaIdx + 1}
        </button>
      </div>
      <p className="text-center text-sm text-slate-500 dark:text-slate-400">
        Escucha las veces que necesites y responde de inmediato las preguntas de este diálogo.
      </p>
      <button
        onClick={() => {
          detener()
          setEnPreguntas(true)
        }}
        className="btn-primary"
      >
        Responder preguntas ({piezaL.preguntas.length})
      </button>
    </div>
  )
}
