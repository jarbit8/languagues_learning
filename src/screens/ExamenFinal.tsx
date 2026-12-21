import { useEffect, useMemo, useRef, useState } from 'react'
import type { Concepto, NivelCurso, Pregunta } from '../types'
import {
  construirVocabFinal,
  construirVocabFinalRepresentativo,
  construirGramaticaFinal,
  construirListeningFinal,
  construirReadingFinal
} from '../lib/examenFinal'
import { conceptoPorId } from '../data/packs'
import { preguntaSignificadoEscrito } from '../lib/preguntas'
import { registrarResultado } from '../lib/srs'
import { evaluarFinal, registrarExamenFinal } from '../lib/progreso'
import { reproducirDialogo, detener } from '../lib/listening'
import ExamRunner, { type EstadoRunner } from '../components/ExamRunner'
import PasoWriting from '../components/PasoWriting'
import { temasDeBloque } from '../lib/curriculum'
import PasoSpeakingExamen from '../components/PasoSpeakingExamen'
import { tareaFinal } from '../data/tareasSpeaking'
import TextoLeible from '../components/TextoLeible'

type Paso = 'intro' | 'vocab' | 'gramatica' | 'listening' | 'reading' | 'writing' | 'speaking' | 'resultado'
type ModoVocab = 'representativo' | 'completo'

const claveGuardado = (nivel: NivelCurso) => `idiomas:examenFinal:progreso:${nivel}`

interface GuardadoFinal {
  paso: Paso
  enPreguntas?: boolean
  notaVocab: number | null
  notaGramatica: number | null
  notasHab: { listening?: number; reading?: number; writing?: number; speaking?: number }
  vocabIds: string[]
  gramaticaPreguntas?: Pregunta[]
  listeningPreguntas?: Pregunta[]
  readingPreguntas?: Pregunta[]
  runner?: { paso: Paso; estado: EstadoRunner }
}

function leerGuardado(nivel: NivelCurso): GuardadoFinal | null {
  try {
    const crudo =
      localStorage.getItem(claveGuardado(nivel)) ??
      (nivel === 'A1' ? localStorage.getItem('idiomas:examenFinal:progreso') : null)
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
    if (nivel === 'A1') localStorage.removeItem('idiomas:examenFinal:progreso')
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
  const [modoVocab, setModoVocab] = useState<ModoVocab>('representativo')
  const [notaVocab, setNotaVocab] = useState<number | null>(null)
  const [notaGramatica, setNotaGramatica] = useState<number | null>(null)
  const [notasHab, setNotasHab] = useState<{ listening?: number; reading?: number; writing?: number; speaking?: number }>({})
  const [enPreguntas, setEnPreguntas] = useState(false)
  const [runnerRestaurado, setRunnerRestaurado] = useState<{ paso: Paso; estado: EstadoRunner } | undefined>(undefined)
  const [semilla, setSemilla] = useState(0)
  const ultimoRunnerRef = useRef<{ paso: Paso; estado: EstadoRunner } | undefined>(undefined)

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
    return construirGramaticaFinal(40, nivel)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [semilla, nivel])

  const listening = useMemo(() => {
    const base = construirListeningFinal(nivel)
    if (previo?.listeningPreguntas?.length && semilla === 0) {
      return { dialogos: base.dialogos, preguntas: previo.listeningPreguntas }
    }
    return base
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [semilla, nivel])

  const reading = useMemo(() => {
    const base = construirReadingFinal(nivel)
    if (previo?.readingPreguntas?.length && semilla === 0) {
      return { textos: base.textos, preguntas: previo.readingPreguntas }
    }
    return base
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [semilla, nivel])

  function persistir(seccion: Paso, enPreg: boolean, runner?: { paso: Paso; estado: EstadoRunner }) {
    escribirGuardado(nivel, {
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

  async function iniciarExamen(modo: ModoVocab) {
    borrarGuardado(nivel)
    ultimoRunnerRef.current = undefined
    setNotaVocab(null)
    setNotaGramatica(null)
    setNotasHab({})
    setRunnerRestaurado(undefined)
    setEnPreguntas(false)
    const preguntas =
      modo === 'representativo'
        ? await construirVocabFinalRepresentativo(nivel, 50)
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
        <h1 className="text-2xl font-extrabold tracking-tight">Examen final {nivel}</h1>
        <div className="tarjeta flex flex-col gap-2 text-sm">
          <p>
            Vocabulario del nivel + {gramaticaPreguntas.length} ejercicios de gramática de los 24 temas + las 4
            habilidades en versión extendida.
          </p>
          <p>
            Corte estricto: <b>85% vocabulario</b>, <b>80% gramática</b>, <b>mín. 70% en cada destreza</b> y{' '}
            <b>80% promedio en habilidades</b>.
          </p>
          <p className="text-xs text-emerald-600 dark:text-emerald-400">
            ✨ Con autoguardado: puedes pausar en cualquier momento (o dividirlo en 2 días) y retomar exactamente donde
            ibas.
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
              onClick={() => void iniciarExamen(modoVocab)}
              className="btn bg-slate-200 text-slate-700 dark:bg-slate-700 dark:text-slate-200"
            >
              🔄 Descartar pausa y empezar de cero
            </button>
          </div>
        )}

        <div className="tarjeta flex flex-col gap-2">
          <p className="text-xs font-bold uppercase tracking-wide text-slate-400">Modalidad de vocabulario</p>
          <div className="grid grid-cols-1 gap-2">
            <button
              onClick={() => setModoVocab('representativo')}
              className={`rounded-xl px-3 py-2 text-left text-xs ring-1 transition ${
                modoVocab === 'representativo'
                  ? 'bg-indigo-50 text-indigo-900 ring-indigo-400 dark:bg-indigo-950/40 dark:text-indigo-100'
                  : 'bg-slate-50 text-slate-600 ring-slate-200 dark:bg-slate-800/60 dark:text-slate-300 dark:ring-white/10'
              }`}
            >
              <p className="font-bold">⚡ Representativo · 200 palabras (Recomendado)</p>
              <p className="mt-0.5 opacity-80">50 por bloque priorizando tus palabras más débiles (~65 min).</p>
            </button>
            <button
              onClick={() => setModoVocab('completo')}
              className={`rounded-xl px-3 py-2 text-left text-xs ring-1 transition ${
                modoVocab === 'completo'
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
          <button onClick={() => void iniciarExamen(modoVocab)} className="btn-primary">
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
          etiqueta={`Gramática final ${nivel}`}
          tiempoSegundos={gramaticaPreguntas.length * 45}
          ocultarPistas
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
            etiqueta={`Listening final ${nivel}`}
            tiempoSegundos={listening.preguntas.length * 30}
            ocultarPistas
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
        <h1 className="text-2xl font-extrabold tracking-tight">Listening final {nivel}</h1>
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
            etiqueta={`Reading final ${nivel}`}
            tiempoSegundos={reading.preguntas.length * 40}
            ocultarPistas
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
        <h1 className="text-2xl font-extrabold tracking-tight">Reading final {nivel}</h1>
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
        <h1 className="text-2xl font-extrabold tracking-tight">Writing final {nivel}</h1>
        <PasoWriting
          temaConsigna={20}
          tema={temasB4[temasB4.length - 1] ?? 24}
          nivel={nivel}
          meta={`si aprueba el examen final del nivel ${nivel}`}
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
        <h1 className="text-2xl font-extrabold tracking-tight">Speaking final {nivel}</h1>
        <PasoSpeakingExamen
          tarea={tareaFinal()}
          tema={24}
          nivel={nivel}
          meta={`si ya está listo para dar por terminado el nivel ${nivel}`}
          onDone={async (nota) => {
            const habilidades = { ...notasHab, speaking: nota }
            await finalizar(habilidades)
          }}
        />
      </div>
    )
  }

  const { promedioHabilidades: notaHabilidadesFinal, aprobado } = evaluarFinal(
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
        <span className={`text-5xl font-black ${aprobado ? 'text-emerald-500' : 'text-rose-500'}`}>
          {aprobado ? '¡Certificado! 🎓' : 'Aún no'}
        </span>
        <span className="text-center text-sm text-slate-500 dark:text-slate-400">
          Promedio habilidades: {notaHabilidadesFinal}% (mín. 80%)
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
      {aprobado ? (
        <p className="tarjeta text-center text-sm text-emerald-600 dark:text-emerald-400">
          {nivel === 'A1'
            ? 'Nivel A1 certificado. ¡Nivel A2 desbloqueado! 🎓🚀'
            : 'Nivel A2 certificado. ¡Terminaste el nivel completo! 🎓'}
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
    await registrarExamenFinal(notaVocab ?? 0, notaGramatica ?? 0, habilidades, nivel)
    setPaso('resultado')
  }
}
