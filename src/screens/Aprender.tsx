import { useEffect, useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { useLocation } from 'react-router-dom'
import { temaEnCurso } from '../lib/progreso'
import { getVocabPack } from '../data/packs'
import Vocabulario from './Vocabulario'
import Gramatica from './Gramatica'
import Aprendidas from './Aprendidas'
import Pronunciacion from './Pronunciacion'
import Expresiones from './Expresiones'
import Abreviaciones from './Abreviaciones'

// APRENDER = lo que se estudia. Vocabulario y gramática son del tema en curso; Aprendido y
// Pronunciar son transversales (todo lo que ya marcó, y los sonidos del nivel entero).
// Pronunciación vivía en Practicar desde julio y el usuario la trajo aquí el 2026-08-30:
// Practicar queda como las cuatro DESTREZAS y Aprender como el material de estudio.
// Mismas pestañas con icono arriba y texto abajo que Practicar, para que las dos pantallas
// se manejen igual.
type Sub = 'vocab' | 'gram' | 'expresiones' | 'abreviaciones' | 'sabidas' | 'pronunciar'

const TABS: { id: Sub; icono: string; label: string }[] = [
  { id: 'vocab', icono: '📇', label: 'Vocabulario' },
  { id: 'gram', icono: '📘', label: 'Gramática' },
  { id: 'expresiones', icono: '💬', label: 'Expresiones' },
  { id: 'abreviaciones', icono: '✂️', label: 'Abreviaciones' },
  { id: 'sabidas', icono: '✅', label: 'Aprendido' },
  { id: 'pronunciar', icono: '🔊', label: 'Pronunciar' }
]

export default function Aprender() {
  const tema = useLiveQuery(() => temaEnCurso(), [], 1)
  // Un enlace "practicar este sonido" desde una tarjeta de vocabulario entra con ?pron=<id>.
  // Se sincroniza con useEffect porque al pulsar el enlace ya estamos montados en /aprender.
  const { search } = useLocation()
  const hayPron = new URLSearchParams(search).has('pron')
  const [sub, setSub] = useState<Sub>(hayPron ? 'pronunciar' : 'vocab')
  useEffect(() => {
    if (hayPron) setSub('pronunciar')
  }, [hayPron, search])
  const pack = tema ? getVocabPack(tema) : undefined

  return (
    <div className="flex flex-col gap-4">
      <header>
        <p className="text-sm text-slate-500 dark:text-slate-400">Tema {tema} en curso</p>
        <h1 className="text-2xl font-extrabold tracking-tight">{pack?.titulo ?? 'Aprender'}</h1>
      </header>

      <div className="segmentado grid-cols-3">
        {TABS.map((t) => (
          <button
            key={t.id}
            onClick={() => setSub(t.id)}
            className={`segmento flex min-h-[52px] flex-col items-center justify-center gap-0.5 px-0.5 py-1.5 text-[10px] leading-tight ${
              sub === t.id ? 'segmento-activo' : ''
            }`}
          >
            <span className="text-base leading-none">{t.icono}</span>
            <span className="w-full truncate text-center">{t.label}</span>
          </button>
        ))}
      </div>

      {/* Aprendido, Pronunciar y Abreviaciones no dependen del tema en curso. Expresiones
          tampoco: es una lista transversal, y el tema solo le sirve para marcar cuáles ya
          puede usar. */}
      {sub === 'sabidas' ? (
        <Aprendidas />
      ) : sub === 'pronunciar' ? (
        <Pronunciacion />
      ) : sub === 'abreviaciones' ? (
        <Abreviaciones />
      ) : tema ? (
        sub === 'vocab' ? (
          <Vocabulario tema={tema} />
        ) : sub === 'expresiones' ? (
          <Expresiones tema={tema} />
        ) : (
          <Gramatica tema={tema} />
        )
      ) : null}
    </div>
  )
}
