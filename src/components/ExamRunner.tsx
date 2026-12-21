import { useEffect, useRef, useState } from 'react'
import type { Pregunta } from '../types'
import { coincide } from '../lib/normaliza'
import { hablar } from '../lib/audio'
import { reproducirDeletreo } from '../lib/listening'
import { conceptoPorId } from '../data/packs'

type Resultado = null | 'bien' | 'mal'

function mmss(seg: number): string {
  const m = Math.floor(seg / 60)
  const s = seg % 60
  return `${m}:${String(s).padStart(2, '0')}`
}

const TEXTO_LIBRE: Pregunta['tipo'][] = [
  'significado_escrito',
  'hueco',
  'corregir_error',
  'traducir',
  'completar_dato',
  'anota_la_hora',
  'deletreo'
]

export interface EstadoRunner {
  idx: number
  aciertos: number
  restante: number
}

export default function ExamRunner({
  preguntas,
  onAnswer,
  onFinish,
  etiqueta,
  tiempoSegundos,
  estadoInicial,
  onAvance,
  ocultarPistas = false
}: {
  preguntas: Pregunta[]
  onAnswer?: (pregunta: Pregunta, acierto: boolean) => void
  onFinish: (aciertos: number, total: number) => void
  etiqueta?: string
  tiempoSegundos?: number
  estadoInicial?: EstadoRunner
  onAvance?: (estado: EstadoRunner) => void
  /** En exámenes oficiales oculta las pistas para no regalar la respuesta. */
  ocultarPistas?: boolean
}) {
  const [idx, setIdx] = useState(estadoInicial?.idx ?? 0)
  const [texto, setTexto] = useState('')
  const [tokens, setTokens] = useState<string[]>([])
  const [resultado, setResultado] = useState<Resultado>(null)
  // Un significado puede estar bien dicho con otras palabras ("que tengas un buen día" contra
  // "que tengas buen día") y la comparación de texto no lo ve. Si no coincide, la respuesta
  // queda sin registrar hasta que el usuario diga si lo suyo vale o no.
  const [pendiente, setPendiente] = useState(false)
  const [aciertos, setAciertos] = useState(estadoInicial?.aciertos ?? 0)
  const [restante, setRestante] = useState(estadoInicial?.restante ?? tiempoSegundos ?? 0)
  const aciertosRef = useRef(estadoInicial?.aciertos ?? 0)
  // `idxGuardadoRef` apunta al siguiente índice aún NO calificado: se adelanta en cuanto una
  // respuesta queda decidida (comprobar/decidir) para evitar doble registro en SRS si el usuario
  // pausa o recarga antes de pulsar «Siguiente».
  const idxGuardadoRef = useRef(estadoInicial?.idx ?? 0)
  const restanteRef = useRef(estadoInicial?.restante ?? tiempoSegundos ?? 0)
  const onAvanceRef = useRef(onAvance)
  onAvanceRef.current = onAvance
  const finRef = useRef(false)

  // Cronómetro opcional (examen cronometrado, estilo IELTS/TOEFL). Al llegar a 0 termina solo
  // con las respuestas que haya — las no contestadas cuentan como falladas, como en el examen real.
  useEffect(() => {
    if (!tiempoSegundos) return
    const id = setInterval(() => {
      if (finRef.current) {
        clearInterval(id)
        return
      }
      const r = Math.max(0, restanteRef.current - 1)
      restanteRef.current = r
      setRestante(r)
      if (r === 0) {
        clearInterval(id)
        finRef.current = true
        onFinish(aciertosRef.current, preguntas.length)
      } else if (r % 10 === 0) {
        onAvanceRef.current?.({ idx: idxGuardadoRef.current, aciertos: aciertosRef.current, restante: r })
      }
    }, 1000)
    return () => {
      clearInterval(id)
      if (!finRef.current) {
        onAvanceRef.current?.({
          idx: idxGuardadoRef.current,
          aciertos: aciertosRef.current,
          restante: restanteRef.current
        })
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tiempoSegundos])

  // Red de seguridad: si el índice se sale del arreglo (por ejemplo si un examen reutiliza este
// componente entre secciones de distinto tamaño), antes se leía preguntas[idx].tipo de undefined
  // y la app quedaba en PANTALLA EN BLANCO. Mejor cerrar la sección que romperse.
  const p = preguntas[idx]

  // Dictado de deletreo: el material ES el audio y el enunciado calla a propósito, así que
  // suena solo al entrar en la pregunta. El hook va ANTES del early return de abajo: detrás
  // cambiaría el número de hooks entre renders.
  useEffect(() => {
    if (p?.tipo === 'deletreo' && p.audioTexto) reproducirDeletreo(p.audioTexto, { frase: p.frase })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [idx])

  if (!p) {
    return (
      <div className="tarjeta flex flex-col gap-3">
        <p className="text-sm text-slate-500 dark:text-slate-400">No hay más preguntas en esta sección.</p>
        <button
          onClick={() => {
            if (finRef.current) return
            finRef.current = true
            onFinish(aciertos, preguntas.length || 1)
          }}
          className="btn-primary"
        >
          Continuar
        </button>
      </div>
    )
  }
  const esTexto = TEXTO_LIBRE.includes(p.tipo)

  function comprobar(valor: string) {
    if (resultado) return
    const bien = coincide(valor, p.respuesta, p.aceptadas)
    setResultado(bien ? 'bien' : 'mal')
    if (bien) {
      setAciertos((n) => n + 1)
      aciertosRef.current += 1
    }
    if (!bien && p.tipo === 'significado_escrito') {
      setPendiente(true)
    } else {
      onAnswer?.(p, bien)
      idxGuardadoRef.current = idx + 1
      onAvanceRef.current?.({
        idx: idxGuardadoRef.current,
        aciertos: aciertosRef.current,
        restante: restanteRef.current
      })
    }
    // En el dictado el premio es oír por fin la palabra dicha de corrido, no deletreada.
    // Salvo cuando la respuesta ES una letra: ahí hay que volver a deletrearla, porque
    // hablar("A") suelta la vocal, no el nombre de la letra.
    if (p.tipo === 'deletreo') {
      if (p.respuesta.length === 1) reproducirDeletreo(p.respuesta)
      else hablar(p.respuesta)
      return
    }
    // Cuando la respuesta se escribe en español, el refuerzo de audio es la palabra
    // en inglés (audioTexto), no lo que tecleó el usuario.
    const aLeer = p.tipo === 'significado_escrito' ? p.audioTexto : p.respuesta
    if (aLeer) hablar(aLeer.replace(/_/g, ' '))
  }

  function siguiente() {
    if (idx + 1 >= preguntas.length) {
      if (finRef.current) return
      finRef.current = true
      onFinish(aciertosRef.current, preguntas.length)
      return
    }
    const nuevoIdx = idx + 1
    idxGuardadoRef.current = Math.max(idxGuardadoRef.current, nuevoIdx)
    onAvanceRef.current?.({
      idx: idxGuardadoRef.current,
      aciertos: aciertosRef.current,
      restante: restanteRef.current
    })
    setIdx(nuevoIdx)
    setTexto('')
    setTokens([])
    setResultado(null)
    setPendiente(false)
  }

  function decidir(vale: boolean) {
    if (vale) {
      setAciertos((n) => n + 1)
      aciertosRef.current += 1
    }
    onAnswer?.(p, vale)
    idxGuardadoRef.current = idx + 1
    siguiente()
  }

  const valorActual = p.tipo === 'ordenar' ? tokens.join(' ') : texto

  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center justify-between text-sm text-slate-500 dark:text-slate-400">
        <span>
          {etiqueta ? `${etiqueta} · ` : ''}
          {idx + 1}/{preguntas.length}
        </span>
        <div className="flex items-center gap-2">
          {!!tiempoSegundos && (
            <span
              className={`rounded-full px-2 py-0.5 text-xs font-bold tabular-nums ${
                restante <= 30
                  ? 'bg-rose-100 text-rose-700 dark:bg-rose-900/40 dark:text-rose-300'
                  : 'bg-slate-100 text-slate-600 dark:bg-slate-700 dark:text-slate-300'
              }`}
            >
              ⏱ {mmss(restante)}
            </span>
          )}
        </div>
      </div>

      <div className="-mt-2 h-1.5 overflow-hidden rounded-full bg-slate-200 dark:bg-slate-800">
        <div
          className="h-full rounded-full bg-gradient-to-r from-indigo-500 to-violet-500 transition-all duration-300"
          style={{ width: `${((idx + (resultado ? 1 : 0)) / preguntas.length) * 100}%` }}
        />
      </div>

      <div className="tarjeta flex flex-col gap-4">
        <p className="text-xl font-bold leading-snug tracking-tight">{p.enunciado}</p>
        {!ocultarPistas && p.pista && <p className="text-sm text-slate-500 dark:text-slate-400">Pista: {p.pista}</p>}

        {p.tipo === 'deletreo' && p.audioTexto && (
          <div className="flex gap-2">
            <button
              onClick={() => reproducirDeletreo(p.audioTexto!, { frase: p.frase })}
              className="btn-primary flex-1"
            >
              🔊 Repetir
            </button>
            <button
              onClick={() => reproducirDeletreo(p.audioTexto!, { frase: p.frase, lento: true })}
              className="btn bg-slate-200 text-slate-700 dark:bg-slate-700 dark:text-slate-200"
            >
              🐢 Lento
            </button>
          </div>
        )}

        {p.tipo === 'opcion_multiple' ? (
          <div className="flex flex-col gap-2">
            {p.opciones!.map((op) => {
              const estado = resultado && (op === p.respuesta ? 'bien' : op === texto ? 'mal' : null)
              return (
                <button
                  key={op}
                  disabled={!!resultado}
                  onClick={() => {
                    setTexto(op)
                    comprobar(op)
                  }}
                  className={`btn justify-start ${
                    estado === 'bien'
                      ? 'bg-emerald-500 text-white'
                      : estado === 'mal'
                        ? 'bg-rose-500 text-white'
                        : 'bg-slate-100 text-slate-800 ring-1 ring-slate-200 dark:bg-slate-800 dark:text-slate-100 dark:ring-white/5'
                  }`}
                >
                  {op}
                </button>
              )
            })}
          </div>
        ) : p.tipo === 'ordenar' ? (
          <div className="flex flex-col gap-3">
            <div className="min-h-[48px] rounded-xl border border-dashed border-slate-300 p-2 dark:border-slate-600">
              <div className="flex flex-wrap gap-2">
                {tokens.map((t, i) => (
                  <button
                    key={i}
                    disabled={!!resultado}
                    onClick={() => setTokens((ts) => ts.filter((_, j) => j !== i))}
                    className="rounded-lg bg-slate-900 px-3 py-1 text-white dark:bg-white dark:text-slate-900"
                  >
                    {t}
                  </button>
                ))}
              </div>
            </div>
            <div className="flex flex-wrap gap-2">
              {p.opciones!.map((op, i) => {
                const usado = tokens.filter((t) => t === op).length
                const disponibles = p.opciones!.filter((x) => x === op).length
                const yaTodos = usado >= disponibles
                return (
                  <button
                    key={i}
                    disabled={!!resultado || yaTodos}
                    onClick={() => setTokens((ts) => [...ts, op])}
                    className={`rounded-lg border px-3 py-1 ${
                      yaTodos
                        ? 'border-slate-200 text-slate-300 dark:border-slate-700 dark:text-slate-600'
                        : 'border-slate-300 dark:border-slate-600'
                    }`}
                  >
                    {op}
                  </button>
                )
              })}
            </div>
          </div>
        ) : (
          <input
            value={texto}
            onChange={(e) => setTexto(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && !resultado && comprobar(texto)}
            disabled={!!resultado}
            autoFocus
            autoCapitalize="off"
            autoCorrect="off"
            spellCheck={false}
            placeholder="Tu respuesta…"
            className="w-full rounded-2xl border border-slate-300 bg-slate-50 px-4 py-3.5 text-lg outline-none transition focus:border-indigo-500 focus:ring-4 focus:ring-indigo-500/15 dark:border-slate-700 dark:bg-slate-950 dark:focus:border-indigo-400"
          />
        )}

        {resultado && (
          <div
            className={`rounded-2xl px-4 py-3 ring-1 ${
              resultado === 'bien'
                ? 'bg-emerald-50 text-emerald-800 ring-emerald-200 dark:bg-emerald-500/10 dark:text-emerald-200 dark:ring-emerald-500/25'
                : 'bg-rose-50 text-rose-800 ring-rose-200 dark:bg-rose-500/10 dark:text-rose-200 dark:ring-rose-500/25'
            }`}
          >
            {resultado === 'bien' ? '¡Correcto!' : 'La respuesta es:'} <b>{p.respuesta}</b>
            {pendiente && (
              <p className="mt-1 text-sm">
                Tú pusiste: <b>{texto.trim()}</b>
              </p>
            )}
            {/* La corrección sonaba la palabra pero no la escribía: sin audio (en clase, en
                el bus) se perdía cómo se lee. Si la pregunta es de vocabulario, se muestra. */}
            {(() => {
              const c = p.palabraId ? conceptoPorId(p.palabraId)?.concepto : undefined
              if (!c?.pron) return null
              return (
                <p className="mt-1 text-sm opacity-80">
                  {c.texto} · <span className="italic">/ {c.pron} /</span>
                </p>
              )
            })()}
          </div>
        )}
      </div>

      {!resultado && p.tipo !== 'opcion_multiple' && (
        <button
          onClick={() => comprobar(valorActual)}
          disabled={esTexto ? texto.trim() === '' : tokens.length === 0}
          className="btn-primary disabled:opacity-40"
        >
          Comprobar
        </button>
      )}
      {pendiente ? (
        <div className="flex flex-col gap-2">
          <p className="text-center text-sm text-slate-500 dark:text-slate-400">¿Lo tuyo significa lo mismo?</p>
          <div className="flex gap-2">
            <button onClick={() => decidir(true)} className="btn flex-1 bg-emerald-500 text-white">
              ✓ Está bien
            </button>
            <button onClick={() => decidir(false)} className="btn flex-1 bg-rose-500 text-white">
              ✗ Fallé
            </button>
          </div>
        </div>
      ) : (
        resultado && (
          <button onClick={siguiente} className="btn-primary">
            {idx + 1 >= preguntas.length ? 'Ver resultado' : 'Siguiente'}
          </button>
        )
      )}
    </div>
  )
}
