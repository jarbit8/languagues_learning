import type { TareaSpeaking } from '../data/tareasSpeaking'
import type { NivelCurso } from '../types'
import { construirPromptTarea, vocabularioDesbloqueado } from '../lib/speaking'
import CopiarPrompt from './CopiarPrompt'
import Autoevaluacion from './Autoevaluacion'

export default function PasoSpeakingExamen({
  tarea,
  tema,
  meta,
  nivel = 'A1',
  onDone
}: {
  tarea: TareaSpeaking
  tema: number
  meta: string
  nivel?: NivelCurso
  onDone: (nota: number) => void
}) {
  const prompt = construirPromptTarea(tarea, vocabularioDesbloqueado(tema, nivel), meta, nivel)

  const checklist = [
    'Respondí a lo que pedía la tarea, sin irme por las ramas',
    'Hablé en frases completas, no en palabras sueltas',
    'Di al menos 3 datos o detalles',
    'Hablé todo el rato en inglés, sin cambiar al español',
    'Se me entendió sin tener que repetir'
  ]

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
        descripcion="Pega esto en una IA con voz (ChatGPT voz, Gemini Live...) para hacer la tarea hablando. Al final te dirá en español si estás LISTO ✅ o si AÚN NO ⏳, y qué te falta. Si prefieres, hazla en voz alta por tu cuenta y autocalifícate abajo."
      />

      <Autoevaluacion textoIntro="Cuando termines, autocalifícate:" checklist={checklist} onDone={onDone} />
    </div>
  )
}
