import { useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { Link } from 'react-router-dom'
import type { HojaVocab, NivelCurso } from '../types'
import {
  nivelEnCurso,
  temaEnCurso,
  estadoExamenTema,
  bloqueEnCurso,
  estadoExamenBloque,
  estadoExamenFinal,
  getProgresoNivel
} from '../lib/progreso'
import { getVocabPack } from '../data/packs'
import { idsExamenDiario } from '../lib/examenDiario'
import ExamenBloque from './ExamenBloque'
import ExamenTema from './ExamenTema'
import ExamenFinal from './ExamenFinal'
import HojaVocabulario from './HojaVocabulario'
import HojaTemaPapel from './HojaTemaPapel'
import CalificarHoja from './CalificarHoja'
import { hojaPendiente, nombreDeHoja } from '../lib/hojaVocab'

type Vista =
  | { modo: 'hub' }
  | { modo: 'tema'; tema: number; nivel: NivelCurso }
  | { modo: 'bloque'; bloque: number; nivel: NivelCurso }
  | { modo: 'final'; nivel: NivelCurso }
  | { modo: 'papel' }
  | { modo: 'tema_papel'; tema: number; nivel: NivelCurso }
  | { modo: 'calificar'; hoja: HojaVocab }
  | { modo: 'fin'; titulo: string; aciertos: number; total: number; nota?: string }

export default function Examen() {
  const [vista, setVista] = useState<Vista>({ modo: 'hub' })

  const info = useLiveQuery(async () => {
    const nivel = await nivelEnCurso()
    const tema = await temaEnCurso(nivel)
    const pendientes = (await idsExamenDiario()).length
    const gateTema = await estadoExamenTema(tema, nivel)
    const pack = getVocabPack(tema, nivel)
    const bloque = await bloqueEnCurso(nivel)
    const gateBloque = await estadoExamenBloque(bloque, nivel)
    const gateFinal = await estadoExamenFinal(nivel)
    const progresoNivel = await getProgresoNivel(nivel)
    const hoja = await hojaPendiente()
    return { nivel, tema, titulo: pack?.titulo ?? '', pendientes, gateTema, bloque, gateBloque, gateFinal, progresoNivel, hoja }
  }, [])

  if (vista.modo === 'tema') {
    return <ExamenTema tema={vista.tema} nivel={vista.nivel} onSalir={() => setVista({ modo: 'hub' })} />
  }

  if (vista.modo === 'bloque') {
    return <ExamenBloque bloque={vista.bloque} nivel={vista.nivel} onSalir={() => setVista({ modo: 'hub' })} />
  }

  if (vista.modo === 'final') {
    return <ExamenFinal nivel={vista.nivel} onSalir={() => setVista({ modo: 'hub' })} />
  }

  if (vista.modo === 'papel') {
    return (
      <HojaVocabulario
        onSalir={() => setVista({ modo: 'hub' })}
        onCalificar={(hoja) => setVista({ modo: 'calificar', hoja })}
      />
    )
  }

  if (vista.modo === 'tema_papel') {
    return (
      <HojaTemaPapel
        tema={vista.tema}
        nivel={vista.nivel}
        onSalir={() => setVista({ modo: 'hub' })}
      />
    )
  }

  if (vista.modo === 'calificar') {
    return (
      <CalificarHoja
        hoja={vista.hoja}
        onSalir={() => setVista({ modo: 'hub' })}
        onFin={(aciertos, total) =>
          setVista(
            total
              ? { modo: 'fin', titulo: `Hoja del ${nombreDeHoja(vista.hoja.fecha)}`, aciertos, total, nota: 'entrenamiento' }
              : { modo: 'hub' }
          )
        }
      />
    )
  }

  if (vista.modo === 'fin') {
    const pct = Math.round((vista.aciertos / vista.total) * 100)
    const aprobado = vista.nota === 'aprobado'
    return (
      <div className="flex flex-col gap-4">
        <h1 className="text-2xl font-extrabold tracking-tight">{vista.titulo}</h1>
        <div className="tarjeta flex flex-col items-center gap-2 py-8">
          <span className={`text-5xl font-black ${vista.nota === 'reprobado' ? 'text-rose-500' : aprobado ? 'text-emerald-500' : ''}`}>
            {pct}%
          </span>
          <span className="text-slate-500 dark:text-slate-400">
            {vista.aciertos} de {vista.total} correctas
          </span>
          {vista.nota === 'aprobado' && (
            <span className="rounded-full bg-emerald-100 px-3 py-1 text-sm font-semibold text-emerald-700 dark:bg-emerald-900/40 dark:text-emerald-200">
              ¡Aprobado! Siguiente tema desbloqueado 🎉
            </span>
          )}
          {vista.nota === 'reprobado' && (
            <span className="text-center text-sm text-slate-500 dark:text-slate-400">
              Las palabras falladas volvieron al repaso; puedes repetir cuando quieras.
            </span>
          )}
        </div>
        <button onClick={() => setVista({ modo: 'hub' })} className="btn-primary">
          Volver a exámenes
        </button>
      </div>
    )
  }

  if (!info) return <p className="tarjeta">Cargando…</p>
  const gt = info.gateTema
  const gb = info.gateBloque
  const gf = info.gateFinal
  const hojaSinCalificar = info.hoja

  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center justify-between">
        <h1 className="text-2xl font-extrabold tracking-tight">Exámenes</h1>
        <span className="rounded-full bg-indigo-100 px-2.5 py-0.5 text-xs font-extrabold text-indigo-700 dark:bg-indigo-900/40 dark:text-indigo-200">
          Nivel {info.nivel}
        </span>
      </div>

      <h2 className="text-sm font-bold uppercase tracking-wide text-slate-400">
        Exámenes oficiales · desbloquean avance ({info.nivel})
      </h2>

      <button
        onClick={() => gt.disponible && setVista({ modo: 'tema', tema: info.tema, nivel: info.nivel })}
        disabled={!gt.disponible}
        className={`tarjeta flex items-center gap-3 text-left ${gt.disponible ? '' : 'opacity-70'}`}
      >
        <span className="icono-tile">{gt.disponible ? '🎯' : '🔒'}</span>
        <div className="flex-1">
          <p className="font-semibold">
            Examen de tema {info.tema} ({info.nivel})
          </p>
          {gt.disponible ? (
            <p className="text-sm text-emerald-600 dark:text-emerald-400">
              En la app · 6 secciones · 80% vocab y gramática, mín. 60% cada destreza, 75% promedio
            </p>
          ) : (
            <p className="text-sm text-slate-500 dark:text-slate-400">
              Falta:{' '}
              {[
                gt.faltaVocab && `marcar todo el vocabulario del tema (${gt.aprendidas}/${gt.total})`,
                gt.faltaGramatica && 'terminar la gramática del tema'
              ]
                .filter(Boolean)
                .join(' y ')}
            </p>
          )}
        </div>
        <span className="text-slate-400">›</span>
      </button>

      <button
        onClick={() => gb.disponible && setVista({ modo: 'bloque', bloque: info.bloque, nivel: info.nivel })}
        disabled={!gb.disponible}
        className={`tarjeta flex items-center gap-3 text-left ${gb.disponible ? '' : 'opacity-70'}`}
      >
        <span className="icono-tile">{gb.disponible ? '🧩' : '🔒'}</span>
        <div className="flex-1">
          <p className="font-semibold">
            Examen de bloque {info.bloque} ({info.nivel})
          </p>
          {gb.disponible ? (
            <p className="text-sm text-emerald-600 dark:text-emerald-400">
              Disponible · 80% vocab y gramática · mín. 65% cada destreza · 75% promedio
            </p>
          ) : (
            <p className="text-sm text-slate-500 dark:text-slate-400">
              {[
                gb.temasFaltantes.length > 0 && `Faltan temas: ${gb.temasFaltantes.join(', ')}`,
                gb.vocabFaltantes > 0 && `Faltan ${gb.vocabFaltantes} palabras del bloque por marcar`
              ]
                .filter(Boolean)
                .join(' · ')}
            </p>
          )}
        </div>
        <span className="text-slate-400">›</span>
      </button>

      <button
        onClick={() => gf.disponible && setVista({ modo: 'final', nivel: info.nivel })}
        disabled={!gf.disponible}
        className={`tarjeta flex items-center gap-3 text-left ${gf.disponible ? '' : 'opacity-70'}`}
      >
        <span className="icono-tile">{gf.disponible ? '🏆' : '🔒'}</span>
        <div className="flex-1">
          <p className="font-semibold">Examen final {info.nivel}</p>
          {info.progresoNivel?.estado === 'aprobado' ? (
            <p className="text-sm text-emerald-600 dark:text-emerald-400">¡Nivel {info.nivel} certificado! 🎓</p>
          ) : gf.disponible ? (
            <p className="text-sm text-emerald-600 dark:text-emerald-400">
              Disponible · 85% vocab / 80% gramática / mín. 70% cada destreza / 80% prom.
            </p>
          ) : (
            <p className="text-sm text-slate-500 dark:text-slate-400">
              {[
                gf.bloquesFaltantes.length > 0 && `Faltan bloques: ${gf.bloquesFaltantes.join(', ')}`,
                gf.temasUltimoBloqueFaltantes.length > 0 &&
                  `Faltan temas finales: ${gf.temasUltimoBloqueFaltantes.join(', ')}`
              ]
                .filter(Boolean)
                .join(' · ')}
            </p>
          )}
        </div>
        <span className="text-slate-400">›</span>
      </button>

      <h2 className="mt-2 text-sm font-bold uppercase tracking-wide text-slate-400">Hojas en papel (imprimir)</h2>

      {hojaSinCalificar && (
        <button
          onClick={() => setVista({ modo: 'calificar', hoja: hojaSinCalificar })}
          className="tarjeta flex items-center gap-3 text-left ring-2 ring-amber-400/70 dark:ring-amber-400/50"
        >
          <span className="icono-tile">✏️</span>
          <div className="flex-1">
            <p className="font-semibold">Calificar la hoja del {nombreDeHoja(hojaSinCalificar.fecha)}</p>
            <p className="text-sm text-slate-500 dark:text-slate-400">
              {hojaSinCalificar.ids.length} palabras · toca las que fallaste
            </p>
          </div>
          <span className="text-slate-400">›</span>
        </button>
      )}

      <button
        onClick={() => info.pendientes > 0 && setVista({ modo: 'papel' })}
        disabled={info.pendientes === 0}
        className={`tarjeta flex items-center gap-3 text-left ${info.pendientes > 0 ? '' : 'opacity-70'}`}
      >
        <span className="icono-tile">🖨️</span>
        <div className="flex-1">
          <p className="font-semibold">Vocabulario de la noche (hoja)</p>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            {info.pendientes > 0
              ? `${info.pendientes} ${info.pendientes === 1 ? 'palabra' : 'palabras'} · en papel; las acertadas quedan listas hasta el sábado`
              : 'Nada pendiente hoy. Marca las palabras del tema para generar tu hoja de la noche.'}
          </p>
        </div>
        <span className="text-slate-400">›</span>
      </button>

      <button
        onClick={() => setVista({ modo: 'tema_papel', tema: info.tema, nivel: info.nivel })}
        className="tarjeta flex items-center gap-3 text-left"
      >
        <span className="icono-tile">📄</span>
        <div className="flex-1">
          <p className="font-semibold">Hoja del tema {info.tema} ({info.nivel})</p>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Imprimir Práctica o Examen a mano (vocab, gramática, reading, writing + soluciones · no desbloquea avance)
          </p>
        </div>
        <span className="text-slate-400">›</span>
      </button>

      <h2 className="mt-2 text-sm font-bold uppercase tracking-wide text-slate-400">Repaso</h2>

      <Link to="/repaso" className="tarjeta flex items-center gap-3 text-left">
        <span className="icono-tile">📚</span>
        <div className="flex-1">
          <p className="font-semibold">Repaso semanal (sábados · 3 h)</p>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Vocabulario ES → EN, gramática acumulativa, L/R extra, errores y roleplay
          </p>
        </div>
        <span className="text-slate-400">›</span>
      </Link>

      <Link to="/aprender" className="text-center text-sm text-slate-500 underline dark:text-slate-400">
        Ir a estudiar el tema
      </Link>
    </div>
  )
}
