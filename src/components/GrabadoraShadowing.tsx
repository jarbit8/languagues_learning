import { useEffect, useRef, useState } from 'react'
import { hablarYDespues } from '../lib/audio'

// Entrenador 100% offline de Shadowing y autofeedback fonético (Web MediaRecorder API).
// Graba 3-12 s en RAM y reproduce seguido: Audio Modelo → Tu Grabación (comparación A/B).
export default function GrabadoraShadowing({
  textoModelo,
  etiqueta
}: {
  textoModelo: string
  etiqueta?: string
}) {
  const [grabando, setGrabando] = useState(false)
  const [audioUrl, setAudioUrl] = useState<string | null>(null)
  const [comparando, setComparando] = useState(false)
  const [errorMic, setErrorMic] = useState<string | null>(null)

  const recorderRef = useRef<MediaRecorder | null>(null)
  const streamRef = useRef<MediaStream | null>(null)
  const timerRef = useRef<number | null>(null)
  const playerRef = useRef<HTMLAudioElement | null>(null)
  const cancelarModeloRef = useRef<(() => void) | null>(null)
  const montadoRef = useRef(true)

  function limpiarStream() {
    if (timerRef.current !== null) {
      clearTimeout(timerRef.current)
      timerRef.current = null
    }
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop())
      streamRef.current = null
    }
  }

  function detenerReproduccion(cancelarGlobal = true) {
    if (cancelarModeloRef.current) {
      cancelarModeloRef.current()
      cancelarModeloRef.current = null
    } else if (cancelarGlobal && typeof window !== 'undefined' && 'speechSynthesis' in window) {
      window.speechSynthesis.cancel()
    }
    if (playerRef.current) {
      playerRef.current.pause()
      playerRef.current = null
    }
    setComparando(false)
  }

  useEffect(() => {
    montadoRef.current = true
    return () => {
      montadoRef.current = false
      if (recorderRef.current && recorderRef.current.state === 'recording') {
        recorderRef.current.onstop = null
        recorderRef.current.stop()
      }
      limpiarStream()
      if (cancelarModeloRef.current) {
        cancelarModeloRef.current()
        cancelarModeloRef.current = null
      }
      if (playerRef.current) {
        playerRef.current.pause()
        playerRef.current = null
      }
    }
  }, [])

  // Si cambia la palabra o línea de ejemplo, se descarta la grabación anterior para no comparar
  // un modelo nuevo contra la voz grabada de otra frase.
  useEffect(() => {
    if (recorderRef.current && recorderRef.current.state === 'recording') {
      recorderRef.current.onstop = null
      recorderRef.current.stop()
    }
    limpiarStream()
    // No cancelar TTS global aquí: al pulsar otro ejemplo en Pronunciación o Listening, esa
    // pantalla llama a hablar() justo antes de actualizar `textoModelo`.
    detenerReproduccion(false)
    setGrabando(false)
    setAudioUrl(null)
    setErrorMic(null)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [textoModelo])

  useEffect(() => {
    return () => {
      if (audioUrl) URL.revokeObjectURL(audioUrl)
    }
  }, [audioUrl])

  async function iniciar() {
    setErrorMic(null)
    detenerReproduccion()
    if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === 'undefined') {
      setErrorMic('Este navegador no soporta grabación de micrófono local.')
      return
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true })
      if (!montadoRef.current) {
        stream.getTracks().forEach((t) => t.stop())
        return
      }
      streamRef.current = stream
      const chunks: BlobPart[] = []
      const recorder = new MediaRecorder(stream)
      recorderRef.current = recorder
      recorder.ondataavailable = (e) => {
        if (e.data.size > 0) chunks.push(e.data)
      }
      recorder.onstop = () => {
        limpiarStream()
        if (!montadoRef.current) return
        setGrabando(false)
        if (chunks.length > 0) {
          // No forzar 'audio/webm': iOS Safari graba en mp4 y a veces deja mimeType vacío.
          const blob = new Blob(chunks, recorder.mimeType ? { type: recorder.mimeType } : undefined)
          setAudioUrl(URL.createObjectURL(blob))
        }
      }
      recorder.start()
      setGrabando(true)
      timerRef.current = window.setTimeout(() => {
        if (recorder.state === 'recording') recorder.stop()
      }, 12000)
    } catch {
      limpiarStream()
      if (montadoRef.current) {
        setGrabando(false)
        setErrorMic('Permite el micrófono para grabarte y comparar tu pronunciación.')
      }
    }
  }

  function detener() {
    if (recorderRef.current && recorderRef.current.state === 'recording') {
      recorderRef.current.stop()
    } else {
      limpiarStream()
      setGrabando(false)
    }
  }

  function reproducirMio(url = audioUrl, alTerminar?: () => void) {
    if (!url || !montadoRef.current) return
    if (playerRef.current) {
      playerRef.current.pause()
    }
    const audio = new Audio(url)
    playerRef.current = audio
    audio.onended = () => {
      if (montadoRef.current) setComparando(false)
      alTerminar?.()
    }
    audio.onerror = () => {
      if (montadoRef.current) setComparando(false)
      alTerminar?.()
    }
    void audio.play().catch(() => {
      if (montadoRef.current) setComparando(false)
    })
  }

  function compararAB() {
    if (!audioUrl || comparando) return
    const urlActual = audioUrl
    detenerReproduccion()
    setComparando(true)
    cancelarModeloRef.current = hablarYDespues(textoModelo, () => {
      cancelarModeloRef.current = null
      reproducirMio(urlActual)
    })
  }

  return (
    <div className="flex flex-col gap-1.5 rounded-xl bg-slate-100/80 px-3 py-2 dark:bg-slate-800/70">
      <div className="flex flex-wrap items-center gap-1.5">
        <span className="text-[11px] font-bold text-slate-500 dark:text-slate-400">
          🎙️ {etiqueta ?? 'Shadowing:'}
        </span>
        {!grabando ? (
          <button
            type="button"
            onClick={() => void iniciar()}
            className="rounded-lg bg-indigo-600 px-2.5 py-1 text-xs font-bold text-white transition active:scale-95"
          >
            {audioUrl ? 'Regrabar' : 'Grabar mi voz'}
          </button>
        ) : (
          <button
            type="button"
            onClick={detener}
            className="animate-pulse rounded-lg bg-rose-600 px-2.5 py-1 text-xs font-bold text-white"
          >
            ⏹️ Parar
          </button>
        )}
        {audioUrl && !grabando && (
          <>
            <button
              type="button"
              onClick={compararAB}
              disabled={comparando}
              className="rounded-lg bg-emerald-600 px-2.5 py-1 text-xs font-bold text-white transition active:scale-95 disabled:opacity-50"
            >
              {comparando ? '🔊 Modelo → Tú…' : '🔁 Comparar (Modelo → Tú)'}
            </button>
            <button
              type="button"
              onClick={() => {
                detenerReproduccion()
                reproducirMio()
              }}
              className="rounded-lg bg-white px-2 py-1 text-xs font-semibold text-slate-700 ring-1 ring-slate-200 dark:bg-slate-700 dark:text-slate-100 dark:ring-white/10"
            >
              ▶️ Mi voz
            </button>
          </>
        )}
      </div>
      {errorMic && <p className="text-[11px] text-rose-600 dark:text-rose-300">{errorMic}</p>}
    </div>
  )
}
