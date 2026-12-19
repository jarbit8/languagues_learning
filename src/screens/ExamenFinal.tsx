import { useEffect, useMemo, useRef, useState } from 'react'
import type { Concepto, Pregunta } from '../types'
import { construirVocabFinal, construirGramaticaFinal, construirListeningFinal, construirReadingFinal } from '../lib/examenFinal'
import { conceptoPorId } from '../data/packs'
import { preguntaSignificadoEscrito } from '../lib/preguntas'
import { registrarResultado } from '../lib/srs'
import { registrarExamenFinal } from '../lib/progreso'
import { reproducirDialogo, detener } from '../lib/listening'
import ExamRunner, { type EstadoRunner } from '../components/ExamRunner'
import PasoWriting from '../components/PasoWriting'
import { temasDeBloque } from '../lib/curriculum'
import PasoSpeakingExamen from '../components/PasoSpeakingExamen'
import { tareaFinal } from '../data/tareasSpeaking'
import TextoLeible from '../components/TextoLeible'

type Paso = 'intro' | 'vocab' | 'gramatica' | 'listening' | 'reading' | 'writing' | 'speaking' | 'resultado'

const CLAVE_GUARDADO = 'idiomas:examenFinal:progreso'

interface GuardadoFinal {
  paso: Paso
  enPreguntas?: boolean
  notaVocab: number | null
  notaGramatica: number | null
  notasHab: { listening?: number; reading?: number; writing?: number; speaking?: number }
  vocabIds: string[]
  // Se guardan también las preguntas barajadas de gramática, listening y reading para que
  // reanudar a mitad de esas secciones no genere un sorteo distinto.
  gramaticaPreguntas?: Pregunta[]
  listeningPreguntas?: Pregunta[]
  readingPreguntas?: Pregunta[]
  runner?: { paso: Paso; estado: EstadoRunner }
}

function leerGuardado(): GuardadoFinal | null {
  try {
    const crudo = localStorage.getItem(CLAVE_GUARDADO)
    if (!crudo) return null
    const g = JSON.parse(crudo) as GuardadoFinal
    if (!g || g.paso === 'intro' || g.paso === 'resultado') return null
    return g
  } catch {
    return null
  }
}

function escribirGuardado(g: GuardadoFinal) {
  try {
    localStorage.setItem(CLAVE_GUARDADO, JSON.stringify(g))
  } catch {
    // Si localStorage está lleno o bloqueado, el examen sigue funcionando en memoria.
  }
}

function borrarGuardado() {
  try {
    localStorage.removeItem(CLAVE_GUARDADO)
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

export default function ExamenFinal({ onSalir }: { onSalir: () => void }) {
  const previo = useMemo(() => leerGuardado(), [])

  const [paso, setPaso] = useState<Paso>('intro')
  const [notaVocab, setNotaVocab] = useState<number | null>(null)
  const [notaGramatica, setNotaGramatica] = useState<number | null>(null)
  const [notasHab, setNotasHab] = useState<{ listening?: number; reading?: number; writing?: number; speaking?: number }>({})
  const [enPreguntas, setEnPreguntas] = useState(false)
  const [runnerRestaurado, setRunnerRestaurado] = useState<{ paso: Paso; estado: EstadoRunner } | undefined>(undefined)
  const [semilla, setSemilla] = useState(0)
  const ultimoRunnerRef = useRef<{ paso: Paso; estado: EstadoRunner } | undefined>(undefined)

  const vocabPreguntas = useMemo(() => {
    if (previo?.vocabIds?.length && semilla === 0) {
      const reconstruidas = previo.vocabIds
        .map((id) => conceptoPorId(id)?.concepto)
        .filter((c): c is Concepto => !!c)
        .map(preguntaSignificadoEscrito)
      if (reconstruidas.length > 0) return reconstruidas
    }
    return construirVocabFinal()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [semilla])

  const vocabIds = useMemo(
    () => vocabPreguntas.map((p) => p.palabraId).filter((id): id is string => !!id),
    [vocabPreguntas]
  )

  const gramaticaPreguntas = useMemo(() => {
    if (previo?.gramaticaPreguntas?.length && semilla === 0) return previo.gramaticaPreguntas
    return construirGramaticaFinal()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [semilla])

  const listening = useMemo(() => {
    const base = construirListeningFinal()
    if (previo?.listeningPreguntas?.length && semilla === 0) {
      return { dialogos: base.dialogos, preguntas: previo.listeningPreguntas }
    }
    return base
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [semilla])

  const reading = useMemo(() => {
    const base = construirReadingFinal()
    if (previo?.readingPreguntas?.length && semilla === 0) {
      return { textos: base.textos, preguntas: previo.readingPreguntas }
    }
    return base
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [semilla])

  function persistir(seccion: Paso, enPreg: boolean, runner?: { paso: Paso; estado: EstadoRunner }) {
    escribirGuardado({
      paso: seccion,
      enPreguntas: enPreg,
      notaVocab,
      notaGramatica,
      notasHab,
      vocabIds,
      gramaticaPreguntas,
      listeningPreguntas: listening.preguntas,
      readingPreguntas: reading.preguntas,
      runner: runner?.paso === seccion ? runner : undefined
    })
  }

  useEffect(() => {
    if (paso === 'intro' || paso === 'resultado') return
    persistir(paso, enPreguntas, ultimoRunnerRef.current)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [paso, enPreguntas, notaVocab, notaGramatica, notasHab, vocabIds, gramaticaPreguntas, listening, reading])

  function guardarAvanceSeccion(seccion: Paso, estado: EstadoRunner) {
    const r = { paso: seccion, estado }
    ultimoRunnerRef.current = r
    persistir(seccion, enPreguntas, r)
  }

  function pausar() {
    detener()
    onSalir()
  }

  function reanudarPrevio() {
    if (!previo) return
    setNotaVocab(previo.notaVocab)
    setNotaGramatica(previo.notaGramatica)
    setNotasHab(previo.notasHab ?? {})

    // Compatibilidad con un guardado anterior que no incluía las preguntas de estas secciones:
    // si falta el sorteo original, reinicia esa sección desde la pregunta 0 en vez de mezclarla.
    const tieneSorteo =
      previo.paso === 'vocab' ||
      (previo.paso === 'gramatica' && !!previo.gramaticaPreguntas?.length) ||
      (previo.paso === 'listening' && !!previo.listeningPreguntas?.length) ||
      (previo.paso === 'reading' && !!previo.readingPreguntas?.length)
    const runnerValido = tieneSorteo ? previo.runner : undefined
    ultimoRunnerRef.current = runnerValido
    setRunnerRestaurado(runnerValido)
    if (previo.paso === 'listening' || previo.paso === 'reading') {
      setEnPreguntas(Boolean(previo.enPreguntas && runnerValido?.paso === previo.paso))
    }
    setPaso(previo.paso)
  }

  function empezarNuevo() {
    borrarGuardado()
    ultimoRunnerRef.current = undefined
    setNotaVocab(null)
    setNotaGramatica(null)
    setNotasHab({})
    setRunnerRestaurado(undefined)
    setEnPreguntas(false)
    setSemilla((s) => s + 1)
    setPaso('vocab')
  }

  function avanzarSeccion(siguiente: Paso) {
    detener()
    ultimoRunnerRef.current = undefined
    setRunnerRestaurado(undefined)
    setEnPreguntas(false)
    setPaso(siguiente)
  }

  if (paso === 'intro') {
    const totalPrevio =
      previo?.paso === 'vocab'
        ? vocabPreguntas.length
        : previo?.paso === 'gramatica'
          ? gramaticaPreguntas.length
          : previo?.paso === 'listening'
            ? listening.preguntas.length
            : previo?.paso === 'reading'
              ? reading.preguntas.length
              : 0
    const idxPrevio =
      previo && previo.runner && previo.runner.paso === previo.paso ? previo.runner.estado.idx : undefined

    return (
      <div className="flex flex-col gap-4">
        <h1 className="text-2xl font-extrabold tracking-tight">Examen final A1</h1>
        <div className="tarjeta flex flex-col gap-2 text-sm">
          <p>
            Las {vocabPreguntas.length} palabras del nivel + {gramaticaPreguntas.length} ejercicios de gramática de los
            24 temas + las 4 habilidades en versión extendida.
          </p>
          <p>Corte: 85% en vocabulario, 80% en gramática y 80% en habilidades para certificar el nivel.</p>
          <p className="text-xs text-emerald-600 dark:text-emerald-400">
            ✨ Con autoguardado: puedes pausar en cualquier momento (o dividirlo en 2 días) y retomar exactamente en la
            pregunta donde ibas.
          </p>
        </div>

        {previo && (
          <div className="tarjeta flex flex-col gap-3 ring-2 ring-indigo-500/40">
            <div>
              <p className="text-sm font-extrabold text-indigo-600 dark:text-indigo-300">⏸️ Tienes un intento en pausa</p>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Sección: <b className="uppercase">{previo.paso}</b>
                {idxPrevio !== undefined && totalPrevio > 0
                  ? idxPrevio >= totalPrevio
                    ? ` · ${totalPrevio}/${totalPrevio} (por cerrar)`
                    : ` · pregunta ${idxPrevio + 1}/${totalPrevio}`
                  : ''}
              </p>
            </div>
            <button onClick={reanudarPrevio} className="btn-primary">
              ▶️ Reanudar donde iba
            </button>
            <button
              onClick={empezarNuevo}
              className="btn bg-slate-200 text-slate-700 dark:bg-slate-700 dark:text-slate-200"
            >
              🔄 Descartar pausa y empezar de cero
            </button>
          </div>
        )}

        {!previo && (
          <button onClick={() => setPaso('vocab')} className="btn-primary">
            Empezar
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
          etiqueta="Vocabulario final"
          tiempoSegundos={vocabPreguntas.length * 20}
          estadoInicial={runnerRestaurado?.paso === 'vocab' ? runnerRestaurado.estado : undefined}
          onAvance={(est) => guardarAvanceSeccion('vocab', est)}
          onAnswer={onAnswerVocab}
          onFinish={(aciertos, total) => {
            setNotaVocab(Math.round((aciertos / total) * 100))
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
          etiqueta="Gramática final"
          tiempoSegundos={gramaticaPreguntas.length * 45}
          estadoInicial={runnerRestaurado?.paso === 'gramatica' ? runnerRestaurado.estado : undefined}
          onAvance={(est) => guardarAvanceSeccion('gramatica', est)}
          onFinish={(aciertos, total) => {
            setNotaGramatica(Math.round((aciertos / total) * 100))
            avanzarSeccion('listening')
          }}
        />
      </div>
    )
  }

  if (paso === 'listening') {
    if (enPreguntas) {
      return (
        <div className="flex flex-col gap-4">
          <BarraPausa onPausar={pausar} />
          <ExamRunner
            key={`${paso}-${semilla}`}
            preguntas={listening.preguntas}
            etiqueta="Listening final"
            tiempoSegundos={listening.preguntas.length * 30}
            estadoInicial={runnerRestaurado?.paso === 'listening' ? runnerRestaurado.estado : undefined}
            onAvance={(est) => guardarAvanceSeccion('listening', est)}
            onFinish={(aciertos, total) => {
              setNotasHab((n) => ({ ...n, listening: Math.round((aciertos / total) * 100) }))
              avanzarSeccion('reading')
            }}
          />
        </div>
      )
    }
    return (
      <div className="flex flex-col gap-4">
        <BarraPausa onPausar={pausar} />
        <h1 className="text-2xl font-extrabold tracking-tight">Listening final</h1>
        {listening.dialogos.map((d, i) => (
          <div key={`${d.tema}-${i}`} className="tarjeta flex flex-col gap-3">
            <h3 className="font-bold">{d.titulo}</h3>
            <button onClick={() => reproducirDialogo(d.lineas, d.tema, {})} className="btn-primary self-start">
              🔊 Escuchar
            </button>
          </div>
        ))}
        <button onClick={() => setEnPreguntas(true)} className="btn-primary">
          Responder preguntas ({listening.preguntas.length})
        </button>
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
          <BarraPausa onPausar={pausar} />
          <ExamRunner
            key={`${paso}-${semilla}`}
            preguntas={reading.preguntas}
            etiqueta="Reading final"
            tiempoSegundos={reading.preguntas.length * 40}
            estadoInicial={runnerRestaurado?.paso === 'reading' ? runnerRestaurado.estado : undefined}
            onAvance={(est) => guardarAvanceSeccion('reading', est)}
            onFinish={(aciertos, total) => {
              setNotasHab((n) => ({ ...n, reading: Math.round((aciertos / total) * 100) }))
              avanzarSeccion('writing')
            }}
          />
          <h2 className="text-sm font-bold uppercase tracking-wide text-slate-400">Los textos</h2>
          {textos}
        </div>
      )
    }
    return (
      <div className="flex flex-col gap-4">
        <BarraPausa onPausar={pausar} />
        <h1 className="text-2xl font-extrabold tracking-tight">Reading final</h1>
        {textos}
        <button onClick={() => setEnPreguntas(true)} className="btn-primary">
          Responder preguntas ({reading.preguntas.length})
        </button>
      </div>
    )
  }

  if (paso === 'writing') {
    const temasB4 = temasDeBloque(4)
    return (
      <div className="flex flex-col gap-4">
        <BarraPausa onPausar={pausar} />
        <h1 className="text-2xl font-extrabold tracking-tight">Writing final</h1>
        <PasoWriting
          temaConsigna={20}
          tema={temasB4[temasB4.length - 1] ?? 24}
          meta="si aprueba el examen final del nivel A1"
          onDone={(promedio) => {
            setNotasHab((n) => ({ ...n, writing: promedio }))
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
        <h1 className="text-2xl font-extrabold tracking-tight">Speaking final</h1>
        <PasoSpeakingExamen
          tarea={tareaFinal()}
          tema={24}
          meta="si ya está listo para dar por terminado el nivel A1"
          onDone={async (nota) => {
            const habilidades = { ...notasHab, speaking: nota }
            await finalizar(habilidades)
          }}
        />
      </div>
    )
  }

  const notaHabilidadesFinal = (() => {
    const vals = [notasHab.listening, notasHab.reading, notasHab.writing, notasHab.speaking].filter(
      (n): n is number => n !== undefined
    )
    return vals.length ? Math.round(vals.reduce((a, b) => a + b, 0) / vals.length) : 0
  })()
  const aprobado = (notaVocab ?? 0) >= 85 && (notaGramatica ?? 0) >= 80 && notaHabilidadesFinal >= 80
  return (
    <div className="flex flex-col gap-4">
      <h1 className="text-2xl font-extrabold tracking-tight">Resultado — Examen final A1</h1>
      <div className="tarjeta flex flex-col items-center gap-2 py-8">
        <span className={`text-5xl font-black ${aprobado ? 'text-emerald-500' : 'text-rose-500'}`}>
          {aprobado ? '¡Certificado! 🎓' : 'Aún no'}
        </span>
        <span className="text-center text-slate-500 dark:text-slate-400">
          Vocabulario {notaVocab}% · Gramática {notaGramatica}% · Habilidades {notaHabilidadesFinal}%
        </span>
      </div>
      {aprobado ? (
        <p className="tarjeta text-center text-sm text-emerald-600 dark:text-emerald-400">
          Nivel A1 certificado. Terminaste el nivel completo 🎓
        </p>
      ) : (
        <p className="tarjeta text-center text-sm text-slate-500 dark:text-slate-400">
          Necesitas 85% en vocabulario, 80% en gramática y 80% en habilidades. Puedes repetirlo cuando quieras.
        </p>
      )}
      <button onClick={onSalir} className="btn-primary">
        Volver a exámenes
      </button>
    </div>
  )

  async function finalizar(habilidades: typeof notasHab) {
    detener()
    borrarGuardado()
    ultimoRunnerRef.current = undefined
    setNotasHab(habilidades)
    const vals = [habilidades.listening, habilidades.reading, habilidades.writing, habilidades.speaking].filter(
      (n): n is number => n !== undefined
    )
    const notaHabilidades = vals.length ? Math.round(vals.reduce((a, b) => a + b, 0) / vals.length) : 0
    await registrarExamenFinal(notaVocab ?? 0, notaGramatica ?? 0, notaHabilidades)
    setPaso('resultado')
  }
}
