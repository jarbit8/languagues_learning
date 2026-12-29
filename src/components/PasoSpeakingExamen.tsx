import { useState } from 'react'
import type { TareaSpeaking } from '../data/tareasSpeaking'
import type { NivelCurso } from '../types'
import { construirPromptTarea, vocabularioDesbloqueado } from '../lib/speaking'
import { parsearEvaluacionEscritura } from '../lib/escritura'
import { guardarErroresImportados } from '../lib/errores'
import CopiarPrompt from './CopiarPrompt'

const CRITERIOS_ORALES = [
  { id: 'tarea', nombre: 'Cumplimiento y detalles', desc: 'Respondió lo pedido con 3+ datos sin irse por las ramas' },
  { id: 'fluidez', nombre: 'Fluidez y frases completas', desc: 'Habló en frases completas sin bloquearse constantemente' },
  { id: 'gramvocab', nombre: 'Gramática y vocabulario', desc: 'Usó estructuras y palabras del tema/nivel correctamente' },
  { id: 'claridad', nombre: 'Claridad e inglés continuo', desc: 'Se entendió a la primera, 100% en inglés sin español' }
] as const

const OPCIONES_PTS = [0, 10, 15, 20, 25] as const

export function EvaluacionSpeakingExamen({
  notaMinima = 60,
  onDone
}: {
  notaMinima?: number
  onDone: (nota: number) => void
}) {
  const [respuestaIA, setRespuestaIA] = useState('')
  const [puntajeIA, setPuntajeIA] = useState<string>('')
  const [aviso, setAviso] = useState<string | null>(null)
  const [rubrica, setRubrica] = useState<Record<string, number | null>>({
    tarea: null,
    fluidez: null,
    gramvocab: null,
    claridad: null
  })

  const rubricaCompleta = Object.values(rubrica).every((v) => v !== null)
  const sumaRubrica = rubricaCompleta
    ? Object.values(rubrica).reduce<number>((s, v) => s + (v ?? 0), 0)
    : null
  const notaManualValida =
    puntajeIA.trim() !== '' && Number.isFinite(Number(puntajeIA))
      ? Math.min(100, Math.max(0, Math.round(Number(puntajeIA))))
      : null
  const notaFinal = notaManualValida ?? sumaRubrica

  async function leerFeedbackIA() {
    const { puntaje, aprobado } = parsearEvaluacionEscritura(respuestaIA)
    const guardados = await guardarErroresImportados(respuestaIA)
    if (puntaje !== undefined) setPuntajeIA(String(puntaje))
    const partes: string[] = []
    if (puntaje !== undefined) partes.push(`Puntaje oral: ${puntaje}%`)
    if (aprobado !== undefined) partes.push(aprobado ? 'LISTO ✅' : 'AÚN NO ⏳')
    if (guardados > 0) partes.push(`${guardados} ${guardados === 1 ? 'error guardado' : 'errores guardados'}`)
    setAviso(partes.length ? partes.join(' · ') : 'No detecté PUNTAJE: NN/100; califica los 4 criterios o escribe la nota.')
  }

  async function confirmar() {
    if (notaFinal === null) return
    if (respuestaIA.trim()) await guardarErroresImportados(respuestaIA)
    onDone(notaFinal)
  }

  return (
    <div className="flex flex-col gap-3">
      <div className="tarjeta flex flex-col gap-2 text-sm">
        <p className="font-semibold">Opción 1 (Recomendada): pegar feedback de la IA</p>
        <textarea
          value={respuestaIA}
          onChange={(e) => setRespuestaIA(e.target.value)}
          rows={3}
          placeholder="Pega aquí el resumen final de tu IA (PUNTAJE: NN/100 y ERRORES_PARA_GUARDAR)…"
          className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs outline-none focus:border-indigo-500 dark:border-slate-600 dark:bg-slate-900"
        />
        <div className="flex items-center gap-2">
          <button
            onClick={() => void leerFeedbackIA()}
            disabled={!respuestaIA.trim()}
            className="rounded-xl bg-indigo-600 px-3 py-1.5 text-xs font-bold text-white disabled:opacity-40"
          >
            📥 Leer puntaje y guardar errores
          </button>
          <label className="ml-auto flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400">
            <span>Nota IA:</span>
            <input
              type="number"
              min={0}
              max={100}
              value={puntajeIA}
              onChange={(e) => setPuntajeIA(e.target.value)}
              placeholder="0-100"
              className="w-16 rounded-lg border border-slate-300 bg-white px-2 py-1 text-center text-xs font-bold dark:border-slate-600 dark:bg-slate-900"
            />
          </label>
        </div>
        {aviso && <p className="text-xs font-medium text-emerald-600 dark:text-emerald-400">{aviso}</p>}
      </div>

      <div className="tarjeta flex flex-col gap-3">
        <div>
          <p className="text-sm font-semibold">Opción 2: rúbrica oral numérica (4 × 25 pts = 100)</p>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Evalúa con honestidad cada criterio si la IA solo dio feedback hablado (mínimo requerido: {notaMinima}%).
          </p>
        </div>
        {CRITERIOS_ORALES.map((c) => (
          <div key={c.id} className="flex flex-col gap-1.5 border-t border-slate-100 pt-2 dark:border-slate-800">
            <div className="flex items-baseline justify-between gap-2">
              <span className="text-xs font-bold">{c.nombre}</span>
              <span className="text-[11px] text-slate-400">{rubrica[c.id] ?? '—'}/25</span>
            </div>
            <p className="text-[11px] text-slate-500 dark:text-slate-400">{c.desc}</p>
            <div className="grid grid-cols-5 gap-1">
              {OPCIONES_PTS.map((pts) => (
                <button
                  key={pts}
                  type="button"
                  onClick={() => {
                    setPuntajeIA('')
                    setRubrica((r) => ({ ...r, [c.id]: pts }))
                  }}
                  className={`rounded-lg py-1 text-xs font-bold transition ${
                    rubrica[c.id] === pts
                      ? 'bg-indigo-600 text-white'
                      : 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300'
                  }`}
                >
                  {pts}
                </button>
              ))}
            </div>
          </div>
        ))}
        <button onClick={() => void confirmar()} disabled={notaFinal === null} className="btn-primary disabled:opacity-40">
          {notaFinal !== null
            ? `Registrar nota oral (${notaFinal}%)`
            : 'Pega el puntaje de la IA o completa los 4 criterios'}
        </button>
      </div>
    </div>
  )
}

export default function PasoSpeakingExamen({
  tarea,
  tema,
  meta,
  nivel = 'A1',
  notaMinima = 65,
  onDone
}: {
  tarea: TareaSpeaking
  tema: number
  meta: string
  nivel?: NivelCurso
  notaMinima?: number
  onDone: (nota: number) => void
}) {
  const prompt = construirPromptTarea(tarea, vocabularioDesbloqueado(tema, nivel), meta, nivel)

  return (
    <div className="flex flex-col gap-4">
      <div className="tarjeta flex flex-col gap-1">
        <span className="text-xs font-bold uppercase tracking-wide text-slate-400">{tarea.tipoCELPIP}</span>
        <p className="font-semibold">{tarea.nombre}</p>
        <p className="text-sm text-slate-500 dark:text-slate-400">
          Tarea: {tarea.instruccion.charAt(0).toUpperCase() + tarea.instruccion.slice(1)}
        </p>
      </div>

      <CopiarPrompt
        prompt={prompt}
        descripcion="Pega esto en una IA con voz (ChatGPT voz, Gemini Live...) para hacer la tarea hablando. Al final te dará PUNTAJE: NN/100, VEREDICTO y ERRORES_PARA_GUARDAR."
      />

      <EvaluacionSpeakingExamen notaMinima={notaMinima} onDone={onDone} />
    </div>
  )
}
