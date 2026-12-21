import { useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { db } from '../db'
import { nivelEnCurso, temaEnCurso } from '../lib/progreso'
import { escenarioDe } from '../data/escenarios'
import { getVocabPack } from '../data/packs'
import { construirPromptCopiable, vocabularioDesbloqueado, repasoDelTema } from '../lib/speaking'
import { marcarHecho, claveHablar, estaHecho } from '../lib/avance'
import CopiarPrompt from '../components/CopiarPrompt'
import type { NivelCurso } from '../types'

// Práctica libre de speaking: aprovecha el Escenario 1 (conversación guiada por voz con IA)
// Y el Escenario 2 (roleplay con tu mamá o práctica adicional). El Escenario 3 queda
// reservado exclusivamente al examen del tema.
export default function Conversacion() {
  const [modoEscenario, setModoEscenario] = useState<1 | 2>(1)
  const datos = useLiveQuery(async () => {
    const nivel = await nivelEnCurso()
    const tema = await temaEnCurso(nivel)
    const hecho = await estaHecho(tema, claveHablar(1), nivel)
    const errores = await db.erroresPropios.orderBy('fecha').reverse().toArray()
    return { nivel, tema, hecho, errores }
  }, [], { nivel: 'A1' as NivelCurso, tema: 1, hecho: false, errores: [] })

  const { nivel, tema, hecho, errores } = datos
  const pack = getVocabPack(tema, nivel)
  const vocab = vocabularioDesbloqueado(tema, nivel)
  const escenario = escenarioDe(tema, modoEscenario, nivel)
  const prompt = construirPromptCopiable(escenario, vocab, repasoDelTema(tema, 2, nivel), nivel, errores)

  return (
    <div className="flex flex-col gap-4">
      <p className="text-sm font-semibold">{`${nivel} · Tema ${tema} — ${pack?.titulo ?? ''}`}</p>

      <div className="segmentado grid-cols-2">
        <button
          onClick={() => setModoEscenario(1)}
          className={`segmento py-2 text-xs font-bold ${modoEscenario === 1 ? 'segmento-activo' : ''}`}
        >
          🤖 Escenario 1 · Con IA (voz)
        </button>
        <button
          onClick={() => setModoEscenario(2)}
          className={`segmento py-2 text-xs font-bold ${modoEscenario === 2 ? 'segmento-activo' : ''}`}
        >
          👥 Escenario 2 · Roleplay / Extra
        </button>
      </div>

      {modoEscenario === 2 && (
        <div className="tarjeta border border-indigo-200 bg-indigo-50/70 text-xs text-indigo-900 dark:border-indigo-500/30 dark:bg-indigo-950/30 dark:text-indigo-200">
          <p className="font-bold">💡 Situación para roleplay con tu mamá o práctica extra:</p>
          <p className="mt-1 capitalize">{escenario}.</p>
          <p className="mt-1 opacity-80">
            Intercambien personajes: 5 min uno pregunta y el otro responde, luego cambian. También puedes copiar el prompt abajo si prefieres hacerlo con IA.
          </p>
        </div>
      )}

      <CopiarPrompt
        prompt={prompt}
        descripcion="Pega esto en el modo de VOZ de tu IA (ChatGPT voz, Gemini Live…) y habla sin teclear. Ya incluye tu vocabulario activo y tus errores recientes del cuaderno."
      />

      <button
        onClick={() => void marcarHecho(tema, claveHablar(1), nivel)}
        disabled={hecho}
        className={`btn ${
          hecho
            ? 'bg-emerald-500 text-white'
            : 'bg-slate-200 text-slate-700 dark:bg-slate-700 dark:text-slate-200'
        }`}
      >
        {hecho ? 'Conversación hecha ✓' : 'Ya conversé con la IA'}
      </button>

      {pack && (
        <p className="text-center text-xs text-slate-400">
          Escenario {modoEscenario} de 2 (el 3.º está reservado al examen del tema)
        </p>
      )}
    </div>
  )
}
