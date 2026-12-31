import { useEffect, useMemo, useRef, useState } from 'react'
import type { Concepto, NivelCurso, Pregunta } from '../types'
import { claveScopeUid } from '../db'
import { totalBloquesDeNivel, nivelSiguiente } from '../lib/curriculum'
import {
  construirVocabFinal,
  construirVocabFinalRepresentativo,
  construirGramaticaFinal,
  construirListeningFinal,
  construirReadingFinal,
  type ModoExamenFinal
} from '../lib/examenFinal'
import { conceptoPorId } from '../data/packs'
import { preguntaSignificadoEscrito } from '../lib/preguntas'
import { registrarResultado } from '../lib/srs'
import {
  evaluarFinal,
  formatPct,
  nuevoAttemptId,
  porcentajeExacto,
  registrarExamenFinal
} from '../lib/progreso'
import { reproducirDialogo, detener } from '../lib/listening'
import ExamRunner, { type EstadoRunner } from '../components/ExamRunner'
import PasoWriting from '../components/PasoWriting'
import PasoSpeakingExamen from '../components/PasoSpeakingExamen'
import { tareaFinal } from '../data/tareasSpeaking'
import TextoLeible from '../components/TextoLeible'

type Paso = 'intro' | 'vocab' | 'gramatica' | 'listening' | 'reading' | 'writing' | 'speaking' | 'resultado'

const claveGuardado = (nivel: NivelCurso) => `idiomas:examenFinal:progreso:${claveScopeUid()}:${nivel}`

interface GuardadoFinal {
  attemptId: string
  modo: ModoExamenFinal
  paso: Paso
  enPreguntas?: boolean
  piezaIdx?: number
  acumPiezas?: { aciertos: number; total: number }
  notaVocab: number | null
  notaGramatica: number | null
  notasHab: { listening?: number; reading?: number; writing?: number; speaking?: number }
  vocabIds: string[]
  gramaticaPreguntas?: Pregunta[]
  runner?: { paso: Paso; piezaIdx?: number; estado: EstadoRunner }
}

function leerGuardado(nivel: NivelCurso): GuardadoFinal | null {
  try {
    const crudo = localStorage.getItem(claveGuardado(nivel))
    if (!crudo) return null
    const g = JSON.parse(crudo) as GuardadoFinal
    if (!g || g.paso === 'intro' || g.paso === 'resultado') return null
    return g
  } catch {
    return null
  }
}

function escribirGuardado(nivel: NivelCurso, g: GuardadoFinal) {
  try {
    localStorage.setItem(claveGuardado(nivel), JSON.stringify(g))
  } catch {
    // noop
  }
}

function borrarGuardado(nivel: NivelCurso) {
  try {
    localStorage.removeItem(claveGuardado(nivel))
  } catch {
    // noop
  }
}

async function onAnswerVocab(p: Pregunta, acierto: boolean) {
  if (p.palabraId) await registrarResultado(p.palabraId, acierto)
}

function BarraPausa({ onPausar }: { onPausar: () => void }) {
  return (
    <div className="flex items-center justify-between rounded-xl bg-slate-100 px-3 py-2 text-xs text-slate-600 dark:bg-slate-800/80 dark:text-slate-300">
      <span>💾 Avance guardado automáticamente</span>
      <button onClick={onPausar} className="font-bold text-indigo-600 underline dark:text-indigo-300">
        Pausar y seguir luego
      </button>
    </div>
  )
}

export default function ExamenFinal({
  nivel = 'A1',
  onSalir
}: {
  nivel?: NivelCurso
  onSalir: () => void
}) {
  const previo = useMemo(() => leerGuardado(nivel), [nivel])

  const [paso, setPaso] = useState<Paso>('intro')
  const [modo, setModo] = useState<ModoExamenFinal>(previo?.modo ?? 'intensivo')
  const [notaVocab, setNotaVocab] = useState<number | null>(null)
  const [notaGramatica, setNotaGramatica] = useState<number | null>(null)
  const [notasHab, setNotasHab] = useState<{ listening?: number; reading?: number; writing?: number; speaking?: number }>({})
  const [aprobadoFinal, setAprobadoFinal] = useState(false)

  // Listening y Reading secuenciales pieza por pieza (escuchas 1 diálogo → respondes sus preguntas).
  const [piezaIdx, setPiezaIdx] = useState(0)
  const [enPreguntas, setEnPreguntas] = useState(false)
  const [acumPiezas, setAcumPiezas] = useState({ aciertos: 0, total: 0 })

  const [runnerRestaurado, setRunnerRestaurado] = useState<
    { paso: Paso; piezaIdx?: number; estado: EstadoRunner } | undefined
  >(undefined)
  const [semilla, setSemilla] = useState(0)
  const ultimoRunnerRef = useRef<{ paso: Paso; piezaIdx?: number; estado: EstadoRunner } | undefined>(undefined)
  const attemptIdRef = useRef<string>(previo?.attemptId ?? nuevoAttemptId('final'))

  const [vocabPreguntas, setVocabPreguntas] = useState<Pregunta[]>(() => {
    if (previo?.vocabIds?.length) {
      const reconstruidas = previo.vocabIds
        .map((id) => conceptoPorId(id)?.concepto)
        .filter((c): c is Concepto => !!c)
        .map(preguntaSignificadoEscrito)
      if (reconstruidas.length > 0) return reconstruidas
    }
    return construirVocabFinal(nivel)
  })

  const totalNivelVocab = useMemo(() => construirVocabFinal(nivel).length, [nivel])

  const vocabIds = useMemo(
    () => vocabPreguntas.map((p) => p.palabraId).filter((id): id is string => !!id),
    [vocabPreguntas]
  )

  const gramaticaPreguntas = useMemo(() => {
    if (previo?.gramaticaPreguntas?.length && semilla === 0) return previo.gramaticaPreguntas
    return construirGramaticaFinal(modo === 'intensivo' ? 24 : 40, nivel)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [semilla, nivel, modo])

  const listening = useMemo(
    () => construirListeningFinal(nivel, modo),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [semilla, nivel, modo]
  )

  const reading = useMemo(
    () => construirReadingFinal(nivel, modo),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [semilla, nivel, modo]
  )

  function persistir(
    seccion: Paso,
    enPreg: boolean,
    idxP: number,
    acum: { aciertos: number; total: number },
    runner?: { paso: Paso; piezaIdx?: number; estado: EstadoRunner }
  ) {
    escribirGuardado(nivel, {
      attemptId: attemptIdRef.current,
      modo,
      paso: seccion,
      enPreguntas: enPreg,
      piezaIdx: idxP,
      acumPiezas: acum,
      notaVocab,
      notaGramatica,
      notasHab,
      vocabIds,
      gramaticaPreguntas,
      runner: runner?.paso === seccion ? runner : undefined
    })
  }

  useEffect(() => {
    if (paso === 'intro' || paso === 'resultado') return
    persistir(paso, enPreguntas, piezaIdx, acumPiezas, ultimoRunnerRef.current)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [paso, enPreguntas, piezaIdx, acumPiezas, notaVocab, notaGramatica, notasHab, vocabIds, gramaticaPreguntas, modo])

  function guardarAvanceSeccion(seccion: Paso, estado: EstadoRunner, idxP?: number) {
    const r = { paso: seccion, piezaIdx: idxP, estado }
    ultimoRunnerRef.current = r
    persistir(seccion, enPreguntas, idxP ?? piezaIdx, acumPiezas, r)
  }

  function pausar() {
    detener()
    onSalir()
  }

  function reanudarPrevio() {
    if (!previo) return
    attemptIdRef.current = previo.attemptId || nuevoAttemptId('final')
    setModo(previo.modo ?? 'intensivo')
    setNotaVocab(previo.notaVocab)
    setNotaGramatica(previo.notaGramatica)
    setNotasHab(previo.notasHab ?? {})
    setPiezaIdx(previo.piezaIdx ?? 0)
    setAcumPiezas(previo.acumPiezas ?? { aciertos: 0, total: 0 })
    const runnerValido = previo.runner?.paso === previo.paso ? previo.runner : undefined
    ultimoRunnerRef.current = runnerValido
    setRunnerRestaurado(runnerValido)
    if (previo.paso === 'listening' || previo.paso === 'reading') {
      setEnPreguntas(Boolean(previo.enPreguntas && runnerValido?.piezaIdx === (previo.piezaIdx ?? 0)))
    }
    setPaso(previo.paso)
  }

  async function iniciarExamen(m: ModoExamenFinal) {
    borrarGuardado(nivel)
    attemptIdRef.current = nuevoAttemptId('final')
    ultimoRunnerRef.current = undefined
    setModo(m)
    setNotaVocab(null)
    setNotaGramatica(null)
    setNotasHab({})
    setPiezaIdx(0)
    setAcumPiezas({ aciertos: 0, total: 0 })
    setRunnerRestaurado(undefined)
    setEnPreguntas(false)
    const preguntas =
      m === 'intensivo'
        ? await construirVocabFinalRepresentativo(nivel, 100)
        : m === 'exhaustivo'
          ? await construirVocabFinalRepresentativo(nivel, 200)
          : construirVocabFinal(nivel)
    setVocabPreguntas(preguntas)
    setSemilla((s) => s + 1)
    setPaso('vocab')
  }

  function avanzarSeccion(siguiente: Paso) {
    detener()
    ultimoRunnerRef.current = undefined
    setRunnerRestaurado(undefined)
    setEnPreguntas(false)
    setPiezaIdx(0)
    setAcumPiezas({ aciertos: 0, total: 0 })
    setPaso(siguiente)
  }

  if (paso === 'intro') {
    return (
      <div className="flex flex-col gap-4">
        <h1 className="text-2xl font-extrabold tracking-tight">Examen final {nivel}</h1>
        <div className="tarjeta flex flex-col gap-2 text-sm">
          <p>
            Vocabulario balanceado de los {totalBloquesDeNivel(nivel)} bloques + gramática de los 24 temas + las 4 habilidades (Listening y Reading
            pieza por pieza).
          </p>
          <p>
            Corte estricto sin redondeo: <b>85% vocabulario</b>, <b>80% gramática</b>, <b>mín. 70% en cada destreza</b> y{' '}
            <b>80% promedio en habilidades</b>.
          </p>
          <p className="text-xs text-emerald-600 dark:text-emerald-400">
            ✨ Con autoguardado por cuenta: puedes pausar en cualquier momento y retomar exactamente donde ibas.
          </p>
        </div>

        {previo && (
          <div className="tarjeta flex flex-col gap-3 ring-2 ring-indigo-500/40">
            <div>
              <p className="text-sm font-extrabold text-indigo-600 dark:text-indigo-300">⏸️ Tienes un intento en pausa</p>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Sección: <b className="uppercase">{previo.paso}</b> · modalidad <b>{previo.modo ?? 'intensivo'}</b>
              </p>
            </div>
            <button onClick={reanudarPrevio} className="btn-primary">
              ▶️ Reanudar donde iba
            </button>
            <button
              onClick={() => void iniciarExamen(modo)}
              className="btn bg-slate-200 text-slate-700 dark:bg-slate-700 dark:text-slate-200"
            >
              🔄 Descartar pausa y empezar de cero
            </button>
          </div>
        )}

        <div className="tarjeta flex flex-col gap-2">
          <p className="text-xs font-bold uppercase tracking-wide text-slate-400">Modalidad del examen final</p>
          <div className="grid grid-cols-1 gap-2">
            <button
              onClick={() => setModo('intensivo')}
              className={`rounded-xl px-3 py-2 text-left text-xs ring-1 transition ${
                modo === 'intensivo'
                  ? 'bg-indigo-50 text-indigo-900 ring-indigo-400 dark:bg-indigo-950/40 dark:text-indigo-100'
                  : 'bg-slate-50 text-slate-600 ring-slate-200 dark:bg-slate-800/60 dark:text-slate-300 dark:ring-white/10'
              }`}
            >
              <p className="font-bold">⚡ Intensivo · Recomendado (~2 h)</p>
              <p className="mt-0.5 opacity-80">
                100 palabras ({totalBloquesDeNivel(nivel)} bloques + débiles), 24 gramática (1 por tema), 3 diálogos, 3 lecturas, 1 Writing, 1
                Speaking.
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
              <p className="font-bold">🎯 Exhaustivo · 200 palabras</p>
              <p className="mt-0.5 opacity-80">
                200 palabras balanceadas, 40 gramática, 6 diálogos, 6 lecturas, 1 Writing, 1 Speaking.
              </p>
            </button>
            <button
              onClick={() => setModo('completo')}
              className={`rounded-xl px-3 py-2 text-left text-xs ring-1 transition ${
                modo === 'completo'
                  ? 'bg-indigo-50 text-indigo-900 ring-indigo-400 dark:bg-indigo-950/40 dark:text-indigo-100'
                  : 'bg-slate-50 text-slate-600 ring-slate-200 dark:bg-slate-800/60 dark:text-slate-300 dark:ring-white/10'
              }`}
            >
              <p className="font-bold">📚 Completo · Todas las {totalNivelVocab} palabras</p>
              <p className="mt-0.5 opacity-80">El nivel entero sin muestreo (ideal para hacerlo en 2 días con pausa).</p>
            </button>
          </div>
        </div>

        {!previo && (
          <button onClick={() => void iniciarExamen(modo)} className="btn-primary">
            Empezar examen final {nivel}
          </button>
        )}
      </div>
    )
  }

  if (paso === 'vocab') {
    return (
      <div className="flex flex-col gap-4">
        <BarraPausa onPausar={pausar} />
        <ExamRunner
          key={`${paso}-${semilla}`}
          preguntas={vocabPreguntas}
          etiqueta={`Vocabulario final ${nivel}`}
          tiempoSegundos={vocabPreguntas.length * 20}
          ocultarPistas
          estadoInicial={runnerRestaurado?.paso === 'vocab' ? runnerRestaurado.estado : undefined}
          onAvance={(est) => guardarAvanceSeccion('vocab', est)}
          onAnswer={onAnswerVocab}
          onFinish={(aciertos, total) => {
            setNotaVocab(porcentajeExacto(aciertos, total))
            avanzarSeccion('gramatica')
          }}
        />
      </div>
    )
  }

  if (paso === 'gramatica') {
    return (
      <div className="flex flex-col gap-4">
        <BarraPausa onPausar={pausar} />
        <ExamRunner
          key={`${paso}-${semilla}`}
          preguntas={gramaticaPreguntas}
          etiqueta={`Gramática final ${nivel}`}
          tiempoSegundos={gramaticaPreguntas.length * 40}
          ocultarPistas
          estadoInicial={runnerRestaurado?.paso === 'gramatica' ? runnerRestaurado.estado : undefined}
          onAvance={(est) => guardarAvanceSeccion('gramatica', est)}
          onFinish={(aciertos, total) => {
            setNotaGramatica(porcentajeExacto(aciertos, total))
            avanzarSeccion('listening')
          }}
        />
      </div>
    )
  }

  if (paso === 'listening') {
    const pieza = listening.bloquesPreguntas[piezaIdx]
    if (!pieza) {
      setNotasHab((n) => ({ ...n, listening: porcentajeExacto(acumPiezas.aciertos, acumPiezas.total) }))
      avanzarSeccion('reading')
      return null
    }
    if (enPreguntas) {
      return (
        <div className="flex flex-col gap-4">
          <BarraPausa onPausar={pausar} />
          <ExamRunner
            key={`listening-${piezaIdx}-${semilla}`}
            preguntas={pieza.preguntas}
            etiqueta={`Listening final ${nivel} · Diálogo ${piezaIdx + 1}/${listening.bloquesPreguntas.length}`}
            tiempoSegundos={pieza.preguntas.length * 30}
            ocultarPistas
            estadoInicial={
              runnerRestaurado?.paso === 'listening' && runnerRestaurado.piezaIdx === piezaIdx
                ? runnerRestaurado.estado
                : undefined
            }
            onAvance={(est) => guardarAvanceSeccion('listening', est, piezaIdx)}
            onFinish={(aciertos, total) => {
              detener()
              const nextAcum = { aciertos: acumPiezas.aciertos + aciertos, total: acumPiezas.total + total }
              if (piezaIdx + 1 >= listening.bloquesPreguntas.length) {
                setNotasHab((n) => ({ ...n, listening: porcentajeExacto(nextAcum.aciertos, nextAcum.total) }))
                avanzarSeccion('reading')
              } else {
                ultimoRunnerRef.current = undefined
                setRunnerRestaurado(undefined)
                setAcumPiezas(nextAcum)
                setPiezaIdx(piezaIdx + 1)
                setEnPreguntas(false)
              }
            }}
          />
        </div>
      )
    }
    return (
      <div className="flex flex-col gap-4">
        <BarraPausa onPausar={pausar} />
        <h1 className="text-2xl font-extrabold tracking-tight">
          Listening final {nivel} ({piezaIdx + 1}/{listening.bloquesPreguntas.length})
        </h1>
        <div className="tarjeta flex flex-col gap-3">
          <p className="text-xs font-bold uppercase tracking-wide text-slate-400">
            Diálogo {piezaIdx + 1} de {listening.bloquesPreguntas.length}
          </p>
          <h3 className="font-bold">{pieza.dialogo.titulo}</h3>
          <button
            onClick={() => reproducirDialogo(pieza.dialogo.lineas, pieza.dialogo.tema, { nivel })}
            className="btn-primary self-start"
          >
            🔊 Escuchar diálogo {piezaIdx + 1}
          </button>
        </div>
        <button
          onClick={() => {
            detener()
            setEnPreguntas(true)
          }}
          className="btn-primary"
        >
          Responder preguntas ({pieza.preguntas.length})
        </button>
      </div>
    )
  }

  if (paso === 'reading') {
    const pieza = reading.bloquesPreguntas[piezaIdx]
    if (!pieza) {
      setNotasHab((n) => ({ ...n, reading: porcentajeExacto(acumPiezas.aciertos, acumPiezas.total) }))
      avanzarSeccion('writing')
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
          <BarraPausa onPausar={pausar} />
          <ExamRunner
            key={`reading-${piezaIdx}-${semilla}`}
            preguntas={pieza.preguntas}
            etiqueta={`Reading final ${nivel} · Lectura ${piezaIdx + 1}/${reading.bloquesPreguntas.length}`}
            tiempoSegundos={pieza.preguntas.length * 40}
            ocultarPistas
            estadoInicial={
              runnerRestaurado?.paso === 'reading' && runnerRestaurado.piezaIdx === piezaIdx
                ? runnerRestaurado.estado
                : undefined
            }
            onAvance={(est) => guardarAvanceSeccion('reading', est, piezaIdx)}
            onFinish={(aciertos, total) => {
              const nextAcum = { aciertos: acumPiezas.aciertos + aciertos, total: acumPiezas.total + total }
              if (piezaIdx + 1 >= reading.bloquesPreguntas.length) {
                setNotasHab((n) => ({ ...n, reading: porcentajeExacto(nextAcum.aciertos, nextAcum.total) }))
                avanzarSeccion('writing')
              } else {
                ultimoRunnerRef.current = undefined
                setRunnerRestaurado(undefined)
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
        <BarraPausa onPausar={pausar} />
        <h1 className="text-2xl font-extrabold tracking-tight">
          Reading final {nivel} ({piezaIdx + 1}/{reading.bloquesPreguntas.length})
        </h1>
        {tarjetaTexto}
        <button onClick={() => setEnPreguntas(true)} className="btn-primary">
          Responder preguntas ({pieza.preguntas.length})
        </button>
      </div>
    )
  }

  if (paso === 'writing') {
    return (
      <div className="flex flex-col gap-4">
        <BarraPausa onPausar={pausar} />
        <h1 className="text-2xl font-extrabold tracking-tight">Writing final {nivel}</h1>
        <PasoWriting
          temaConsigna={20}
          tema={24}
          nivel={nivel}
          oficial
          notaMinima={70}
          meta={`si aprueba el examen final del nivel ${nivel}`}
          onDone={(nota) => {
            setNotasHab((n) => ({ ...n, writing: nota }))
            avanzarSeccion('speaking')
          }}
        />
      </div>
    )
  }

  if (paso === 'speaking') {
    return (
      <div className="flex flex-col gap-4">
        <BarraPausa onPausar={pausar} />
        <h1 className="text-2xl font-extrabold tracking-tight">Speaking final {nivel}</h1>
        <PasoSpeakingExamen
          tarea={tareaFinal()}
          tema={24}
          nivel={nivel}
          notaMinima={70}
          meta={`si ya está listo para dar por terminado el nivel ${nivel}`}
          onDone={async (nota) => {
            const habilidades = { ...notasHab, speaking: nota }
            await finalizar(habilidades)
          }}
        />
      </div>
    )
  }

  const { promedioHabilidades: notaHabilidadesFinal } = evaluarFinal(
    notaVocab ?? 0,
    notaGramatica ?? 0,
    notasHab
  )
  const FILAS: [string, number | undefined, number][] = [
    ['Vocabulario (mín. 85%)', notaVocab ?? undefined, 85],
    ['Gramática (mín. 80%)', notaGramatica ?? undefined, 80],
    ['Listening (mín. 70%)', notasHab.listening, 70],
    ['Reading (mín. 70%)', notasHab.reading, 70],
    ['Writing (mín. 70%)', notasHab.writing, 70],
    ['Speaking (mín. 70%)', notasHab.speaking, 70]
  ]
  return (
    <div className="flex flex-col gap-4">
      <h1 className="text-2xl font-extrabold tracking-tight">Resultado — Examen final {nivel}</h1>
      <div className="tarjeta flex flex-col items-center gap-2 py-8">
        <span className={`text-5xl font-black ${aprobadoFinal ? 'text-emerald-500' : 'text-rose-500'}`}>
          {aprobadoFinal ? '¡Certificado! 🎓' : 'Aún no'}
        </span>
        <span className="text-center text-sm text-slate-500 dark:text-slate-400">
          Promedio habilidades: {formatPct(notaHabilidadesFinal)} (mín. 80%)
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
      {aprobadoFinal ? (
        <p className="tarjeta text-center text-sm text-emerald-600 dark:text-emerald-400">
          {nivelSiguiente(nivel)
            ? `Nivel ${nivel} certificado. ¡Siguiente meta: ${nivelSiguiente(nivel)}! 🎓🚀`
            : `Nivel ${nivel} certificado. ¡Terminaste el nivel completo! 🎓`}
        </p>
      ) : (
        <p className="tarjeta text-center text-sm text-slate-500 dark:text-slate-400">
          Necesitas 85% en vocabulario, 80% en gramática, mínimo 70% en cada destreza y 80% promedio en habilidades.
        </p>
      )}
      <button onClick={onSalir} className="btn-primary">
        Volver a exámenes
      </button>
    </div>
  )

  async function finalizar(habilidades: typeof notasHab) {
    detener()
    borrarGuardado(nivel)
    ultimoRunnerRef.current = undefined
    setNotasHab(habilidades)
    const ok = await registrarExamenFinal(
      notaVocab ?? 0,
      notaGramatica ?? 0,
      habilidades,
      nivel,
      attemptIdRef.current
    )
    setAprobadoFinal(ok)
    setPaso('resultado')
  }
}
