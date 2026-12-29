import { useEffect, useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { useLocation } from 'react-router-dom'
import { nivelEnCurso, temaEnCurso } from '../lib/progreso'
import { getVocabPack } from '../data/packs'
import Vocabulario from './Vocabulario'
import Gramatica from './Gramatica'
import Aprendidas from './Aprendidas'
import Pronunciacion from './Pronunciacion'
import Expresiones from './Expresiones'
import Abreviaciones from './Abreviaciones'
import YoutubeTema from '../components/YoutubeTema'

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
  const actual = useLiveQuery(async () => {
    const nivel = await nivelEnCurso()
    const tema = await temaEnCurso(nivel)
    return { nivel, tema }
  }, [], { nivel: 'A1' as const, tema: 1 })

  const { nivel, tema } = actual
  const { search } = useLocation()
  const hayPron = new URLSearchParams(search).has('pron')
  const [sub, setSub] = useState<Sub>(hayPron ? 'pronunciar' : 'vocab')
  useEffect(() => {
    if (hayPron) setSub('pronunciar')
  }, [hayPron, search])
  const pack = tema ? getVocabPack(tema, nivel) : undefined

  return (
    <div className="flex flex-col gap-4">
      <header>
        <p className="text-sm text-slate-500 dark:text-slate-400">
          {nivel} · Tema {tema} en curso
        </p>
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

      {tema && (sub === 'vocab' || sub === 'gram') && <YoutubeTema tema={tema} nivel={nivel} />}

      {sub === 'sabidas' ? (
        <Aprendidas />
      ) : sub === 'pronunciar' ? (
        <Pronunciacion />
      ) : sub === 'abreviaciones' ? (
        <Abreviaciones />
      ) : tema ? (
        sub === 'vocab' ? (
          <Vocabulario tema={tema} nivel={nivel} />
        ) : sub === 'expresiones' ? (
          <Expresiones tema={tema} nivel={nivel} />
        ) : (
          <Gramatica tema={tema} nivel={nivel} />
        )
      ) : null}
    </div>
  )
}
