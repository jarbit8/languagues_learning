import { useState } from 'react'
import type { ConsignaWriting, NivelCurso } from '../types'
import { consignaSinUsar } from '../lib/examenHabilidades'
import { construirPromptCorreccion, parsearEvaluacionEscritura } from '../lib/escritura'
import { guardarErroresImportados } from '../lib/errores'
import CopiarPrompt from './CopiarPrompt'

function contarPalabras(texto: string): number {
  return texto.trim().split(/\s+/).filter(Boolean).length
}

// Escribir UNA consigna: textarea + contador + CORRECCIÓN POR IA con rúbrica numérica (0-100)
// y pegado rápido de la respuesta de la IA para extraer puntaje e importar ERRORES_PARA_GUARDAR
// automáticamente al cuaderno personal de errores.
export function EscribirConsigna({
  pack,
  tema,
  dia = 1,
  meta,
  nivel = 'A1',
  onDone
}: {
  pack: ConsignaWriting
  tema: number
  dia?: 1 | 2
  meta: string
  nivel?: NivelCurso
  onDone: (nota: number, aprobado: boolean) => void
}) {
  const [texto, setTexto] = useState('')
  const [enviado, setEnviado] = useState(false)
  const [respuestaIA, setRespuestaIA] = useState('')
  const [puntajeManual, setPuntajeManual] = useState<string>('')
  const [avisoImport, setAvisoImport] = useState<string | null>(null)

  const palabras = contarPalabras(texto)

  async function aplicarRespuestaIA() {
    const { puntaje, aprobado } = parsearEvaluacionEscritura(respuestaIA)
    const guardados = await guardarErroresImportados(respuestaIA)
    if (puntaje !== undefined) setPuntajeManual(String(puntaje))
    const partes: string[] = []
    if (puntaje !== undefined) partes.push(`Puntaje detectado: ${puntaje}%`)
    if (aprobado !== undefined) partes.push(aprobado ? 'LISTO ✅' : 'AÚN NO ⏳')
    if (guardados > 0) partes.push(`${guardados} ${guardados === 1 ? 'error guardado' : 'errores guardados'} en tu cuaderno`)
    setAvisoImport(partes.length ? partes.join(' · ') : 'No detecté PUNTAJE ni ERRORES_PARA_GUARDAR; elige abajo manualmente.')
  }

  async function concluir(notaBase: number, aprobado: boolean) {
    if (respuestaIA.trim()) await guardarErroresImportados(respuestaIA)
    const parsed = Number(puntajeManual)
    const nota = puntajeManual.trim() !== '' && Number.isFinite(parsed)
      ? Math.min(100, Math.max(0, Math.round(parsed)))
      : notaBase
    onDone(nota, aprobado)
  }

  if (enviado) {
    return (
      <div className="flex flex-col gap-3">
        <CopiarPrompt
          prompt={construirPromptCorreccion(pack, tema, dia, texto, meta, nivel)}
          descripcion="Tu texto ya va dentro con rúbrica 0–100 (gramática 30%, vocabulario 25%, consigna 20%, coherencia 15%, ortografía 10%). Pega esto en tu IA y vuelve con su respuesta."
        />

        <div className="tarjeta flex flex-col gap-2 text-sm">
          <p className="font-semibold">Pegar respuesta de la IA (opcional · importa errores y puntaje)</p>
          <textarea
            value={respuestaIA}
            onChange={(e) => setRespuestaIA(e.target.value)}
            rows={4}
            placeholder="Pega aquí la corrección de la IA para guardar tus errores automáticamente y leer tu puntaje…"
            className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs outline-none focus:border-indigo-500 dark:border-slate-600 dark:bg-slate-900"
          />
          <div className="flex items-center gap-2">
            <button
              onClick={() => void aplicarRespuestaIA()}
              disabled={!respuestaIA.trim()}
              className="rounded-xl bg-indigo-600 px-3 py-1.5 text-xs font-bold text-white disabled:opacity-40"
            >
              📥 Leer puntaje y guardar errores
            </button>
            <label className="ml-auto flex items-center gap-1.5 text-xs text-slate-500 dark:text-slate-400">
              <span>Puntaje:</span>
              <input
                type="number"
                min={0}
                max={100}
                value={puntajeManual}
                onChange={(e) => setPuntajeManual(e.target.value)}
                placeholder="0-100"
                className="w-16 rounded-lg border border-slate-300 bg-white px-2 py-1 text-center text-xs font-bold dark:border-slate-600 dark:bg-slate-900"
              />
            </label>
          </div>
          {avisoImport && <p className="text-xs font-medium text-emerald-600 dark:text-emerald-400">{avisoImport}</p>}
        </div>

        <div className="tarjeta flex flex-col gap-2 text-sm">
          <p className="font-semibold">Respuesta modelo</p>
          <p className="italic text-slate-600 dark:text-slate-300">{pack.respuestaModelo}</p>
          <p className="text-xs text-slate-400">
            Míralo después de la corrección, no antes: es una forma de decirlo, no la única.
          </p>
        </div>

        <div className="tarjeta flex flex-col gap-2">
          <p className="text-sm font-semibold">¿Qué veredicto te dio la IA?</p>
          <button onClick={() => void concluir(85, true)} className="btn bg-emerald-500 text-white">
            LISTO ✅ · me aprobó {puntajeManual ? `(${puntajeManual}%)` : ''}
          </button>
          <button
            onClick={() => void concluir(50, false)}
            className="btn bg-slate-200 text-slate-700 dark:bg-slate-700 dark:text-slate-200"
          >
            AÚN NO ⏳ · lo vuelvo a escribir {puntajeManual ? `(${puntajeManual}%)` : ''}
          </button>
          <button
            onClick={() => setEnviado(false)}
            className="self-center text-sm text-slate-500 underline dark:text-slate-400"
          >
            ← Corregir mi texto y volver a mandarlo
          </button>
        </div>
      </div>
    )
  }

  return (
    <div className="tarjeta flex flex-col gap-3">
      <p className="font-semibold">{pack.consigna}</p>
      <textarea
        value={texto}
        onChange={(e) => setTexto(e.target.value)}
        rows={6}
        placeholder="Write here…"
        className="w-full rounded-xl border border-slate-300 bg-white px-4 py-3 outline-none focus:border-slate-900 dark:border-slate-600 dark:bg-slate-900"
      />
      <p
        className={`text-sm ${
          palabras >= pack.minPalabras && palabras <= pack.maxPalabras
            ? 'text-emerald-600 dark:text-emerald-400'
            : 'text-slate-500 dark:text-slate-400'
        }`}
      >
        {palabras} palabras (objetivo: {pack.minPalabras}-{pack.maxPalabras})
      </p>
      <button onClick={() => setEnviado(true)} disabled={palabras === 0} className="btn-primary disabled:opacity-40">
        Enviar a corregir
      </button>
    </div>
  )
}

export default function PasoWriting({
  temaConsigna,
  tema,
  meta,
  nivel = 'A1',
  onDone
}: {
  temaConsigna: number
  tema: number
  meta: string
  nivel?: NivelCurso
  onDone: (nota: number, aprobado: boolean) => void
}) {
  const consigna = consignaSinUsar(temaConsigna, nivel)
  if (!consigna) return null

  return <EscribirConsigna pack={consigna} tema={tema} dia={2} meta={meta} nivel={nivel} onDone={onDone} />
}
