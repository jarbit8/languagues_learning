import { useMemo, useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { Link } from 'react-router-dom'
import { db, claveScopeUid } from '../db'
import {
  nivelEnCurso,
  bloqueEnCurso,
  getProgresoTema,
  formatPct,
  porcentajeExacto
} from '../lib/progreso'
import {
  bloquesDeNivel,
  temasDeBloque,
  enunciadoListeningEnIngles,
  enunciadoReadingEnIngles
} from '../lib/curriculum'
import {
  getVocabPack,
  getGramatica,
  getListening,
  getReading
} from '../data/packs'
import { nombresBloquePorNivel } from '../data/funciones'
import { escenarioDe } from '../data/escenarios'
import {
  baraja,
  preguntaDeEjercicio,
  preguntaDeListening,
  preguntaProduccionActiva
} from '../lib/preguntas'
import { repasosVencidos } from '../lib/srs'
import { hablar } from '../lib/audio'
import { detener, reproducirDialogo } from '../lib/listening'
import { toggleErrorDominado } from '../lib/errores'
import { construirPromptCopiable, vocabularioDesbloqueado } from '../lib/speaking'
import { inicioDeHoy } from '../lib/fechas'
import ExamRunner from '../components/ExamRunner'
import TextoLeible from '../components/TextoLeible'
import CopiarPrompt from '../components/CopiarPrompt'
import type { DialogoListening, NivelCurso, PalabraEstado, Pregunta, TextoReading } from '../types'

type VistaActiva =
  | null
  | { tipo: 'vocab'; preguntas: Pregunta[] }
  | { tipo: 'gramatica'; preguntas: Pregunta[] }
  | { tipo: 'listening'; tema: number; dialogo: DialogoListening; preguntas: Pregunta[]; enPreguntas: boolean }
  | { tipo: 'reading'; tema: number; texto: TextoReading; preguntas: Pregunta[]; enPreguntas: boolean }
  | { tipo: 'resultado'; titulo: string; aciertos: number; total: number }

const PASOS_SABADO = [
  { id: 'frio', titulo: '1. Examen frío del último tema', mins: 35 },
  { id: 'srs', titulo: '2. Vocabulario del bloque y producción ES → EN', mins: 30 },
  { id: 'gram', titulo: '3. Gramática acumulativa del bloque', mins: 30 },
  { id: 'lr', titulo: '4. Listening y Reading extra inéditos', mins: 25 },
  { id: 'err', titulo: '5. Writing y cuaderno de errores', mins: 30 },
  { id: 'mama', titulo: '6. Speaking y roleplay con tu mamá', mins: 30 }
] as const

function claveChecks(nivel: NivelCurso, bloque: number) {
  return `idiomas:repaso:${claveScopeUid()}:${nivel}:B${bloque}:${inicioDeHoy()}`
}

function leerChecks(clave: string): Record<string, boolean> {
  try {
    return JSON.parse(localStorage.getItem(clave) ?? '{}') as Record<string, boolean>
  } catch {
    return {}
  }
}

export default function RepasoSemanal() {
  const [bloqueSel, setBloqueSel] = useState<number | null>(null)
  const [vista, setVista] = useState<VistaActiva>(null)
  const [verPromptSolo, setVerPromptSolo] = useState(false)

  const datos = useLiveQuery(async () => {
    const nivel = await nivelEnCurso()
    const bloqueDef = await bloqueEnCurso(nivel)
    const bloque = bloqueSel ?? bloqueDef
    const temas = temasDeBloque(bloque, nivel)
    const ultimoTema = temas[temas.length - 1] ?? 1
    const progUltimo = await getProgresoTema(ultimoTema, nivel)
    const vencidos = (await repasosVencidos()).length
    const palabras = (await db.palabras.toArray()).filter((p) => !p.descartada && p.estado !== 'nueva')
    const errores = (await db.erroresPropios.orderBy('fecha').reverse().toArray()).filter(
      (e) => !e.descartado && !e.dominado
    )
    return { nivel, bloque, temas, ultimoTema, progUltimo, vencidos, palabras, errores }
  }, [bloqueSel])

  const nivel = datos?.nivel ?? 'A1'
  const bloque = datos?.bloque ?? 1
  const temas = datos?.temas ?? [1, 2, 3, 4]
  const clave = claveChecks(nivel, bloque)
  const [checks, setChecks] = useState<Record<string, boolean>>(() => leerChecks(clave))

  function marcarPaso(id: string, valor?: boolean) {
    const actual = leerChecks(clave)
    const next = { ...actual, [id]: valor ?? !actual[id] }
    try {
      localStorage.setItem(clave, JSON.stringify(next))
    } catch {
      // noop
    }
    setChecks(next)
  }

  // Pieza extra de Listening y Reading (índices 2–3 = práctica extra, nunca índice 4 Tema ni 5 Bloque/Final).
  const extraListening = useMemo(() => {
    for (const t of [...temas].reverse()) {
      const pack = getListening(t, nivel)
      const candidato = pack?.dialogos[2] ?? pack?.dialogos[3]
      if (candidato) return { tema: t, dialogo: candidato }
    }
    return null
  }, [temas, nivel])

  const extraReading = useMemo(() => {
    for (const t of temas) {
      const pack = getReading(t, nivel)
      const candidato = pack?.textos[2] ?? pack?.textos[3]
      if (candidato) return { tema: t, texto: candidato }
    }
    return null
  }, [temas, nivel])

  if (!datos) return <p className="tarjeta">Cargando repaso semanal…</p>

  // --- Subvistas interactivas ---
  if (vista?.tipo === 'resultado') {
    const pct = porcentajeExacto(vista.aciertos, vista.total)
    return (
      <div className="flex flex-col gap-4">
        <h1 className="text-2xl font-extrabold tracking-tight">{vista.titulo}</h1>
        <div className="tarjeta flex flex-col items-center gap-2 py-8">
          <span className="text-5xl">{pct >= 80 ? '🔥' : pct >= 60 ? '👍' : '💪'}</span>
          <span className="text-5xl font-black">{formatPct(pct)}</span>
          <span className="text-sm text-slate-500 dark:text-slate-400">
            {vista.aciertos} de {vista.total} correctas · práctica de repaso semanal
          </span>
        </div>
        <button onClick={() => setVista(null)} className="btn-primary">
          Volver al repaso semanal
        </button>
      </div>
    )
  }

  if (vista?.tipo === 'vocab' || vista?.tipo === 'gramatica') {
    const esVocab = vista.tipo === 'vocab'
    return (
      <div className="flex flex-col gap-4">
        <button onClick={() => setVista(null)} className="self-start text-sm text-slate-500 underline dark:text-slate-400">
          ← Salir del repaso
        </button>
        <ExamRunner
          preguntas={vista.preguntas}
          etiqueta={esVocab ? `Repaso B${bloque} · ES → EN` : `Repaso B${bloque} · Gramática`}
          onFinish={(aciertos, total) => {
            marcarPaso(esVocab ? 'srs' : 'gram', true)
            setVista({
              tipo: 'resultado',
              titulo: esVocab ? `Vocabulario activo B${bloque}` : `Gramática acumulativa B${bloque}`,
              aciertos,
              total
            })
          }}
        />
      </div>
    )
  }

  if (vista?.tipo === 'listening') {
    if (vista.enPreguntas) {
      return (
        <div className="flex flex-col gap-4">
          <button
            onClick={() => {
              detener()
              setVista(null)
            }}
            className="self-start text-sm text-slate-500 underline dark:text-slate-400"
          >
            ← Volver al repaso
          </button>
          <ExamRunner
            preguntas={vista.preguntas}
            etiqueta={`Listening extra · T${vista.tema}`}
            onFinish={(aciertos, total) => {
              marcarPaso('lr', true)
              setVista({ tipo: 'resultado', titulo: `Listening extra · T${vista.tema}`, aciertos, total })
            }}
          />
        </div>
      )
    }
    return (
      <div className="flex flex-col gap-4">
        <button
          onClick={() => {
            detener()
            setVista(null)
          }}
          className="self-start text-sm text-slate-500 underline dark:text-slate-400"
        >
          ← Volver al repaso
        </button>
        <h1 className="text-xl font-extrabold tracking-tight">
          🎧 Listening extra ({nivel} · T{vista.tema})
        </h1>
        <div className="tarjeta flex flex-col gap-3">
          <p className="font-bold">{vista.dialogo.titulo}</p>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Diálogo extra del bloque (no repite tu práctica obligatoria ni toca piezas de examen).
          </p>
          <div className="flex gap-2">
            <button
              onClick={() => reproducirDialogo(vista.dialogo.lineas, vista.tema, { nivel })}
              className="btn-primary flex-1"
            >
              🔊 Escuchar
            </button>
            <button
              onClick={() => reproducirDialogo(vista.dialogo.lineas, vista.tema, { nivel, lento: true })}
              className="btn bg-slate-200 text-slate-700 dark:bg-slate-700 dark:text-slate-200"
            >
              🐢 Lento
            </button>
          </div>
        </div>
        <button
          onClick={() => {
            detener()
            setVista({ ...vista, enPreguntas: true })
          }}
          className="btn-primary"
        >
          Responder preguntas ({vista.preguntas.length})
        </button>
      </div>
    )
  }

  if (vista?.tipo === 'reading') {
    const tarjetaTexto = (
      <div className="tarjeta flex flex-col gap-2">
        <h3 className="font-bold">{vista.texto.titulo}</h3>
        <TextoLeible texto={vista.texto} />
      </div>
    )
    if (vista.enPreguntas) {
      return (
        <div className="flex flex-col gap-4">
          <button onClick={() => setVista(null)} className="self-start text-sm text-slate-500 underline dark:text-slate-400">
            ← Volver al repaso
          </button>
          <ExamRunner
            preguntas={vista.preguntas}
            etiqueta={`Reading extra · T${vista.tema}`}
            onFinish={(aciertos, total) => {
              marcarPaso('lr', true)
              setVista({ tipo: 'resultado', titulo: `Reading extra · T${vista.tema}`, aciertos, total })
            }}
          />
          {tarjetaTexto}
        </div>
      )
    }
    return (
      <div className="flex flex-col gap-4">
        <button onClick={() => setVista(null)} className="self-start text-sm text-slate-500 underline dark:text-slate-400">
          ← Volver al repaso
        </button>
        <h1 className="text-xl font-extrabold tracking-tight">
          📖 Reading extra ({nivel} · T{vista.tema})
        </h1>
        {tarjetaTexto}
        <button onClick={() => setVista({ ...vista, enPreguntas: true })} className="btn-primary">
          Responder preguntas ({vista.preguntas.length})
        </button>
      </div>
    )
  }

  // --- Constructores de sesiones del sábado ---
  function lanzarVocabBloque() {
    const porId = new Map<string, PalabraEstado>(datos!.palabras.map((p) => [p.id, p]))
    const conceptos = temas
      .flatMap((t) => getVocabPack(t, nivel)?.conceptos ?? [])
      .filter((c) => !c.texto.includes('…'))
    const ordenados = [...conceptos].sort((a, b) => {
      const ea = porId.get(a.id)
      const eb = porId.get(b.id)
      const pa = (ea?.estado === 'fallada' ? 10 : 0) + (ea?.fallosTotales ?? 0) * 2 + (ea ? 1 : 0)
      const pb = (eb?.estado === 'fallada' ? 10 : 0) + (eb?.fallosTotales ?? 0) * 2 + (eb ? 1 : 0)
      if (pb !== pa) return pb - pa
      return Math.random() - 0.5
    })
    const elegidas = baraja(ordenados.slice(0, 24)).slice(0, 15).map(preguntaProduccionActiva)
    if (elegidas.length) setVista({ tipo: 'vocab', preguntas: elegidas })
  }

  function lanzarGramaticaBloque() {
    // Usa SOLO `ejercicios` de práctica para NO filtrar nunca los `ejerciciosExamen` inéditos.
    const pool = temas.flatMap((t) => (getGramatica(t, nivel)?.ejercicios ?? []).map(preguntaDeEjercicio))
    const preguntas = baraja(pool).slice(0, 15)
    if (preguntas.length) setVista({ tipo: 'gramatica', preguntas })
  }

  function lanzarListeningExtra() {
    if (!extraListening) return
    const enIngles = enunciadoListeningEnIngles(nivel)
    setVista({
      tipo: 'listening',
      tema: extraListening.tema,
      dialogo: extraListening.dialogo,
      preguntas: extraListening.dialogo.preguntas.map((q) => preguntaDeListening(q, enIngles)),
      enPreguntas: false
    })
  }

  function lanzarReadingExtra() {
    if (!extraReading) return
    const enIngles = enunciadoReadingEnIngles(nivel, extraReading.tema)
    setVista({
      tipo: 'reading',
      tema: extraReading.tema,
      texto: extraReading.texto,
      preguntas: extraReading.texto.preguntas.map((q) => preguntaDeListening(q, enIngles)),
      enPreguntas: false
    })
  }

  const bloques = bloquesDeNivel(nivel)
  const checksActivos = { ...leerChecks(clave), ...checks }
  const hechosCount = PASOS_SABADO.filter((p) => checksActivos[p.id]).length
  const pct = Math.round((hechosCount / PASOS_SABADO.length) * 100)
  const escenariosRoleplay = temas.slice(0, 3).map((t) => ({ tema: t, texto: escenarioDe(t, 2, nivel) }))
  const promptRepasoSolo = construirPromptCopiable(
    `repaso integrador del Bloque ${bloque} (${nivel} · Temas ${temas[0]}–${temas.at(-1)})`,
    vocabularioDesbloqueado(datos.ultimoTema, nivel),
    undefined,
    nivel,
    datos.errores
  )

  return (
    <div className="flex flex-col gap-4">
      <div className="flex items-center justify-between gap-2">
        <div>
          <p className="text-xs font-bold uppercase tracking-wide text-sky-600 dark:text-sky-400">
            📚 Sábado · Sesión guiada (3 h)
          </p>
          <h1 className="text-2xl font-extrabold tracking-tight">Repaso semanal</h1>
        </div>
        <span className="rounded-full bg-indigo-100 px-3 py-1 text-xs font-extrabold text-indigo-700 dark:bg-indigo-900/40 dark:text-indigo-200">
          {nivel} · B{bloque}
        </span>
      </div>

      {/* Selector rápido de bloque */}
      <div className="flex gap-1.5 overflow-x-auto pb-1">
        {bloques.map((b) => (
          <button
            key={b}
            onClick={() => setBloqueSel(b)}
            className={`shrink-0 rounded-full px-3 py-1 text-xs font-bold transition ${
              bloque === b
                ? 'bg-indigo-600 text-white'
                : 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300'
            }`}
          >
            B{b} (T{temasDeBloque(b, nivel)[0]}–{temasDeBloque(b, nivel).at(-1)})
          </button>
        ))}
      </div>

      <div className="tarjeta flex flex-col gap-2">
        <div className="flex items-center justify-between text-xs font-bold">
          <span>{nombresBloquePorNivel[nivel][bloque]}</span>
          <span className="text-indigo-600 dark:text-indigo-300">
            {hechosCount}/{PASOS_SABADO.length} · {pct}%
          </span>
        </div>
        <div className="h-2 overflow-hidden rounded-full bg-slate-200 dark:bg-slate-800">
          <div
            className="h-full rounded-full bg-gradient-to-r from-sky-500 to-indigo-500 transition-all"
            style={{ width: `${pct}%` }}
          />
        </div>
        <p className="text-xs text-slate-500 dark:text-slate-400">
          Consolidación de la semana antes del examen del domingo. No consume ninguna pieza reservada a exámenes.
        </p>
      </div>

      {/* 1. Examen frío */}
      <div className="tarjeta flex flex-col gap-2">
        <label className="flex items-center gap-2 text-sm font-bold">
          <input
            type="checkbox"
            checked={Boolean(checksActivos.frio)}
            onChange={() => marcarPaso('frio')}
            className="h-4 w-4"
          />
          <span className="flex-1">1. Examen frío del último tema (T{datos.ultimoTema})</span>
          <span className="text-xs font-semibold text-slate-400">35 min</span>
        </label>
        <p className="text-xs text-slate-500 dark:text-slate-400">
          {datos.progUltimo?.estado === 'aprobado'
            ? `✓ Tema ${datos.ultimoTema} ya aprobado. Usa estos 35 min para reforzar tus puntos más flojos.`
            : `Rinde el examen frío del Tema ${datos.ultimoTema} al despertar (sin repaso previo) para desbloquear el examen del domingo.`}
        </p>
        <Link to="/examen" className="btn bg-slate-100 text-xs font-bold text-slate-800 dark:bg-slate-800 dark:text-slate-100">
          🎯 Ir a Exámenes
        </Link>
      </div>

      {/* 2. Vocabulario SRS */}
      <div className="tarjeta flex flex-col gap-2">
        <label className="flex items-center gap-2 text-sm font-bold">
          <input
            type="checkbox"
            checked={Boolean(checksActivos.srs)}
            onChange={() => marcarPaso('srs')}
            className="h-4 w-4"
          />
          <span className="flex-1">2. Vocabulario del bloque y producción activa</span>
          <span className="text-xs font-semibold text-slate-400">30 min</span>
        </label>
        <p className="text-xs text-slate-500 dark:text-slate-400">
          Repasos vencidos hoy: <b>{datos.vencidos}</b>. Barre tu hoja diaria y haz esta tanda de 15 palabras ES → EN
          priorizando las falladas del bloque.
        </p>
        <div className="flex gap-2">
          <button onClick={lanzarVocabBloque} className="btn-primary flex-1 text-xs">
            ⚡ Tanda 15 ES → EN (B{bloque})
          </button>
          <Link
            to="/examen"
            className="btn bg-slate-100 text-xs font-bold text-slate-700 dark:bg-slate-800 dark:text-slate-200"
          >
            🖨️ Hoja de vocabulario
          </Link>
        </div>
      </div>

      {/* 3. Gramática acumulativa */}
      <div className="tarjeta flex flex-col gap-2">
        <label className="flex items-center gap-2 text-sm font-bold">
          <input
            type="checkbox"
            checked={Boolean(checksActivos.gram)}
            onChange={() => marcarPaso('gram')}
            className="h-4 w-4"
          />
          <span className="flex-1">3. Gramática acumulativa del bloque</span>
          <span className="text-xs font-semibold text-slate-400">30 min</span>
        </label>
        <p className="text-xs text-slate-500 dark:text-slate-400">
          Mezcla 15 ejercicios de práctica de los temas {temas[0]}–{temas.at(-1)} (sin tocar el banco inédito de examen).
        </p>
        <button onClick={lanzarGramaticaBloque} className="btn-primary text-xs">
          📐 Practicar 15 ejercicios mezclados
        </button>
      </div>

      {/* 4. Listening y Reading extra */}
      <div className="tarjeta flex flex-col gap-2">
        <label className="flex items-center gap-2 text-sm font-bold">
          <input
            type="checkbox"
            checked={Boolean(checksActivos.lr)}
            onChange={() => marcarPaso('lr')}
            className="h-4 w-4"
          />
          <span className="flex-1">4. Listening y Reading extra del bloque</span>
          <span className="text-xs font-semibold text-slate-400">25 min</span>
        </label>
        <p className="text-xs text-slate-500 dark:text-slate-400">
          Material extra que no hiciste entre semana (dejando intactas las piezas de examen de Tema, Bloque y Final).
        </p>
        <div className="grid grid-cols-2 gap-2">
          <button
            onClick={lanzarListeningExtra}
            disabled={!extraListening}
            className="btn bg-indigo-50 text-xs font-bold text-indigo-700 ring-1 ring-indigo-200 disabled:opacity-40 dark:bg-indigo-950/40 dark:text-indigo-200 dark:ring-indigo-500/30"
          >
            🎧 Diálogo extra {extraListening ? `(T${extraListening.tema})` : ''}
          </button>
          <button
            onClick={lanzarReadingExtra}
            disabled={!extraReading}
            className="btn bg-indigo-50 text-xs font-bold text-indigo-700 ring-1 ring-indigo-200 disabled:opacity-40 dark:bg-indigo-950/40 dark:text-indigo-200 dark:ring-indigo-500/30"
          >
            📖 Lectura extra {extraReading ? `(T${extraReading.tema})` : ''}
          </button>
        </div>
      </div>

      {/* 5. Writing y cuaderno de errores */}
      <div className="tarjeta flex flex-col gap-2">
        <label className="flex items-center gap-2 text-sm font-bold">
          <input
            type="checkbox"
            checked={Boolean(checksActivos.err)}
            onChange={() => marcarPaso('err')}
            className="h-4 w-4"
          />
          <span className="flex-1">5. Writing y cuaderno de errores ({datos.errores.length})</span>
          <span className="text-xs font-semibold text-slate-400">30 min</span>
        </label>
        {datos.errores.length === 0 ? (
          <p className="text-xs text-slate-500 dark:text-slate-400">
            No tienes errores pendientes en tu cuaderno. Haz una consigna extra en Practicar → Escribir para afilar el bloque.
          </p>
        ) : (
          <div className="flex flex-col gap-2">
            {datos.errores.slice(0, 6).map((e) => (
              <div key={e.id} className="rounded-xl bg-rose-50/70 px-3 py-2 text-xs dark:bg-rose-950/25">
                <p className="line-through text-rose-600 dark:text-rose-300">❌ {e.dijo}</p>
                <div className="flex items-center gap-2">
                  <button onClick={() => hablar(e.correcto)} className="text-sm leading-none">
                    🔊
                  </button>
                  <p className="font-bold text-emerald-700 dark:text-emerald-300">✅ {e.correcto}</p>
                  <button
                    onClick={() => void toggleErrorDominado(e.id, true)}
                    className="ml-auto rounded-lg bg-white px-2 py-0.5 text-[10px] font-bold text-slate-700 ring-1 ring-slate-200 dark:bg-slate-800 dark:text-slate-200"
                  >
                    ✓ Superado
                  </button>
                </div>
                <p className="mt-0.5 text-slate-500 dark:text-slate-400">💡 {e.regla}</p>
              </div>
            ))}
          </div>
        )}
        <Link to="/hablar" className="btn bg-slate-100 text-xs font-bold text-slate-800 dark:bg-slate-800 dark:text-slate-100">
          ✍️ Ir a Practicar (Escribir / Hablar)
        </Link>
      </div>

      {/* 6. Speaking con mamá */}
      <div className="tarjeta flex flex-col gap-2">
        <label className="flex items-center gap-2 text-sm font-bold">
          <input
            type="checkbox"
            checked={Boolean(checksActivos.mama)}
            onChange={() => marcarPaso('mama')}
            className="h-4 w-4"
          />
          <span className="flex-1">6. Speaking y roleplay con tu mamá</span>
          <span className="text-xs font-semibold text-slate-400">30 min</span>
        </label>
        <p className="text-xs text-slate-500 dark:text-slate-400">
          <b>0–5 m</b> vocabulario sin mirar · <b>5–15 m</b> tú preguntas · <b>15–25 m</b> cambian roles ·{' '}
          <b>25–30 m</b> repiten los 3 errores clave.
        </p>
        <div className="flex flex-col gap-1.5">
          {escenariosRoleplay.map((s) => (
            <div key={s.tema} className="rounded-xl bg-indigo-50/70 px-3 py-2 text-xs text-indigo-900 dark:bg-indigo-950/30 dark:text-indigo-200">
              <b>T{s.tema}:</b> {s.texto}.
            </div>
          ))}
        </div>
        <button
          onClick={() => setVerPromptSolo((v) => !v)}
          className="text-left text-xs font-semibold text-indigo-600 underline dark:text-indigo-300"
        >
          {verPromptSolo ? '▲ Ocultar prompt integrador para IA de voz' : '🤖 También quiero un prompt integrador para IA de voz'}
        </button>
        {verPromptSolo && (
          <CopiarPrompt
            prompt={promptRepasoSolo}
            descripcion="Úsalo si quieres una sesión oral extra de repaso con tu IA en modo voz."
          />
        )}
      </div>
    </div>
  )
}
