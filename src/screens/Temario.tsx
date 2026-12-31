import { useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { Link } from 'react-router-dom'
import { inicioDeHoy } from '../lib/fechas'
import {
  nivelEnCurso,
  nivelDesbloqueado,
  mapaTemas,
  estadoExamenBloque,
  getProgresoBloque,
  getProgresoNivel
} from '../lib/progreso'
import { bloquesDeNivel, temasDeBloque, NIVELES, nivelAnterior, nivelSiguiente } from '../lib/curriculum'
import { esSemestre, PLAN_B1_2027, metaTemaB1, tareaDelDiaB1 } from '../lib/semestre'
import {
  getVocabPack,
  getGramatica,
  getListening,
  getReading,
  getWritingDeTema,
  vocabPacksPorNivel
} from '../data/packs'
import { funcionDe, nombresBloquePorNivel, gramaticaBloquePorNivel } from '../data/funciones'
import {
  calendarioNivel,
  fechaCorta,
  fechaConDia,
  estadoDelPlan,
  anadirPausa,
  quitarPausa,
  getPlan,
  fijarInicio,
  esModoSemanal,
  PLAN_POR_DEFECTO
} from '../lib/plan'
import type { NivelCurso } from '../types'

const consignasDe = (tema: number, nivel: NivelCurso) =>
  getWritingDeTema(tema, nivel)?.consignas.filter((c) => c.tema === tema).length ?? 0

const ESTADO_BADGE: Record<string, string> = {
  aprobado: 'bg-emerald-100 text-emerald-700 dark:bg-emerald-900/40 dark:text-emerald-200',
  en_curso: 'bg-slate-900 text-white dark:bg-white dark:text-slate-900',
  bloqueado: 'bg-slate-100 text-slate-400 dark:bg-slate-800 dark:text-slate-500'
}

const ESTADO_TEXTO: Record<string, string> = {
  aprobado: 'Aprobado ✓',
  en_curso: 'En curso',
  bloqueado: 'Bloqueado 🔒'
}

export default function Temario() {
  const nivelActual = useLiveQuery(() => nivelEnCurso(), [], 'A1' as NivelCurso)
  const [nivelVista, setNivelVista] = useState<NivelCurso | null>(null)
  const nivel: NivelCurso = nivelVista ?? nivelActual
  const bloques = bloquesDeNivel(nivel)

  const datos = useLiveQuery(async () => {
    const mapa = await mapaTemas(nivel)
    const listaDesb = await Promise.all(NIVELES.map(async (n) => [n, await nivelDesbloqueado(n)] as const))
    const desbloqueados = Object.fromEntries(listaDesb) as Record<NivelCurso, boolean>
    const desbloqueado = desbloqueados[nivel]
    const progresoNivel = await getProgresoNivel(nivel)
    const listaBloques = bloquesDeNivel(nivel)
    const estadosBloque = await Promise.all(
      listaBloques.map(async (b) => {
        if ((await getProgresoBloque(b, nivel))?.estado === 'aprobado') return 'aprobado'
        return (await estadoExamenBloque(b, nivel)).disponible ? 'disponible' : 'bloqueado'
      })
    )
    const plan = await getPlan(nivel)
    return { mapa, desbloqueado, desbloqueados, progresoNivel, estadosBloque, plan }
  }, [nivel])

  const plan = datos?.plan ?? PLAN_POR_DEFECTO
  const mapa = datos?.mapa
  const estadosBloque = datos?.estadosBloque
  const temaActual = mapa?.find((t) => t.estado === 'en_curso')?.tema ?? 1
  const estado = estadoDelPlan(plan, temaActual, Date.now(), nivel)
  const cal = calendarioNivel(plan, nivel)
  const empezado = inicioDeHoy() >= plan.fechaInicio
  const [desde, setDesde] = useState('')
  const [hasta, setHasta] = useState('')
  const [motivo, setMotivo] = useState('')

  const deFecha = (t: number) => {
    const d = new Date(t)
    const dos = (n: number) => String(n).padStart(2, '0')
    return `${d.getFullYear()}-${dos(d.getMonth() + 1)}-${dos(d.getDate())}`
  }
  const aFecha = (v: string) => {
    const [a, m, d] = v.split('-').map(Number)
    return new Date(a, m - 1, d).getTime()
  }
  const estadoDe = (tema: number) => mapa?.find((t) => t.tema === tema)?.estado ?? 'bloqueado'

  const packsNivel = vocabPacksPorNivel(nivel)
  const totalPalabras = packsNivel.reduce((n, p) => n + p.conceptos.length, 0)
  const semestreB1 = esSemestre(nivel)
  const esSemanal = esModoSemanal(plan) && !semestreB1
  const nombresBloque = nombresBloquePorNivel[nivel]
  const gramaticaBloque = gramaticaBloquePorNivel[nivel]
  const finalEtiqueta =
    cal.final.desde === cal.final.hasta
      ? fechaConDia(cal.final.desde)
      : `${fechaConDia(cal.final.desde)} – ${fechaConDia(cal.final.hasta)}`

  return (
    <div className="flex flex-col gap-5">
      {/* Selector de nivel para inspeccionar el Plan 2027 completo A1 → A2 → B1 */}
      <div className="segmentado grid-cols-3">
        {NIVELES.map((n) => (
          <button
            key={n}
            onClick={() => {
              setNivelVista(n)
              setDesde('')
              setHasta('')
              setMotivo('')
            }}
            className={`segmento py-2 text-sm font-bold ${nivel === n ? 'segmento-activo' : ''}`}
          >
            Nivel {n}
            {n !== 'A1' && !datos?.desbloqueados?.[n] ? ' 🔒' : ''}
          </button>
        ))}
      </div>

      {nivel !== 'A1' && !datos?.desbloqueado && (
        <div className="tarjeta border border-indigo-200 bg-indigo-50/70 text-xs text-indigo-900 dark:border-indigo-500/30 dark:bg-indigo-950/30 dark:text-indigo-200">
          {semestreB1 ? (
            <>
              📅 <b>Plan B1 2027 establecido (UCSP):</b> lun 8 mar libre · arranca temas el <b>mar 9 mar</b> con <b>60 min L–V</b>, break parciales{' '}
              <b>2–10 may</b> y Final B1 el <b>dom 20 jun 2027</b>. El contenido completo de B1 se pulirá al cerrar A2.
            </>
          ) : (
            <>
              🔒 <b>Nivel {nivel} bloqueado por dominio:</b> se desbloquea automáticamente al aprobar el{' '}
              <b>Examen Final {nivelAnterior(nivel)}</b>. Aquí ya puedes ver el temario completo y tus fechas exactas del plan 2027.
            </>
          )}
        </div>
      )}

      {/* Resumen del nivel */}
      <div className="tarjeta grid grid-cols-3 text-center">
        <div className="px-1">
          <p className="text-xl font-black">{bloques.length}</p>
          <p className="text-[11px] uppercase tracking-wide text-slate-400">bloques</p>
        </div>
        <div className="px-1">
          <p className="text-xl font-black">{packsNivel.length || 24}</p>
          <p className="text-[11px] uppercase tracking-wide text-slate-400">temas {nivel}</p>
        </div>
        <div className="px-1">
          <p className="text-xl font-black">{semestreB1 ? `${estado.totalDias} ses.` : totalPalabras}</p>
          <p className="text-[11px] uppercase tracking-wide text-slate-400">{semestreB1 ? 'sesiones L–V' : 'palabras'}</p>
        </div>
      </div>

      {/* Cronograma editable */}
      <div className="tarjeta flex flex-col gap-3">
        <div className="flex items-baseline justify-between gap-2">
          <span className="text-sm font-semibold">
            {estado.terminado
              ? `Cronograma ${nivel} terminado`
              : empezado
                ? `Día ${Math.min(estado.dia, estado.totalDias)} de ${estado.totalDias}`
                : `Empieza el ${fechaConDia(plan.fechaInicio)}`}
          </span>
          <span className="text-xs font-semibold text-sky-600 dark:text-sky-400">
            final {nivel}: {finalEtiqueta}
          </span>
        </div>

        {/* Resumen del Plan 2027 */}
        {semestreB1 ? (
          <div className="rounded-xl bg-indigo-700 px-3 py-2.5 text-xs text-white">
            <p className="font-bold">🎓 Plan Universitario B1 · 9 mar → 20 jun 2027 (lun 8 mar libre)</p>
            <p className="mt-0.5 text-[11px] opacity-90">
              {PLAN_B1_2027.minutos} min L–V ({estado.totalDias} sesiones · 1ra sem 4 días) · break parciales UCSP 2–10 may · Sáb repaso (60 min) · Dom examen.
            </p>
            <details className="mt-2 text-[11px]">
              <summary className="cursor-pointer font-bold">Ver las {estado.totalDias} sesiones día por día</summary>
              <ol className="mt-2 max-h-60 space-y-1.5 overflow-y-auto rounded-lg bg-indigo-950/40 p-2">
                {Object.entries(cal.sesiones ?? {}).map(([d, sesion]) => (
                  <li key={d}>
                    <b>{fechaConDia(Number(d))}</b> · {tareaDelDiaB1(sesion)}
                  </li>
                ))}
              </ol>
            </details>
          </div>
        ) : (
          <div className="rounded-xl bg-indigo-600 px-3 py-2 text-xs text-white">
            <p className="font-bold">⚡ Plan Verano 2027 · 9 semanas (4 ene → 7 mar)</p>
            <p className="mt-0.5 text-[11px] opacity-90">
              1ra semana de 4 días en cada nivel: vie 8 ene (A1) y 🎂 mar 2 feb (A2) sin tema · Sáb repaso · Dom examen.
            </p>
          </div>
        )}

        {esSemanal && (
          <p className="rounded-xl bg-slate-100 px-2.5 py-1.5 text-[11px] text-slate-600 dark:bg-slate-800/80 dark:text-slate-300">
            ⏱️ <b>Rutina L–V:</b> mañana examen frío del tema anterior · vocabulario completo + examen en la noche · gramática · conversación con IA y con tu mamá.
          </p>
        )}

        {empezado && estado.modoHoy === 'pausa' && (
          <p className="text-xs font-semibold text-amber-600 dark:text-amber-400">
            ⏸ Hoy estás en descanso programado.
          </p>
        )}
        {empezado && estado.modoHoy === 'repaso_bloque' && (
          <p className="text-xs font-semibold text-sky-600 dark:text-sky-400">
            📚 Sábado: hoy toca repaso total del bloque {estado.bloqueHoy} + vocabulario.
          </p>
        )}
        {empezado && estado.modoHoy === 'examen_bloque' && (
          <p className="text-xs font-semibold text-amber-600 dark:text-amber-400">
            🧩 Domingo: hoy toca Examen del Bloque {estado.bloqueHoy} + vocabulario.
          </p>
        )}

        <div className="flex flex-wrap items-center gap-2 text-xs">
          <span className="text-slate-500 dark:text-slate-400">Inicio {nivel}:</span>
          <input
            type="date"
            value={deFecha(plan.fechaInicio)}
            onChange={(e) => {
              if (e.target.value) void fijarInicio(aFecha(e.target.value), nivel)
            }}
            className="rounded-lg border border-slate-300 bg-white px-2 py-1 dark:border-slate-600 dark:bg-slate-900"
          />
        </div>

        {(plan.pausas ?? []).map((p) => (
          <div key={p.desde} className="flex items-center gap-2 text-xs">
            <span className="rounded-full bg-amber-100 px-2 py-0.5 text-amber-700 dark:bg-amber-900/40 dark:text-amber-200">
              ⏸ {fechaConDia(p.desde)}
              {fechaCorta(p.hasta) !== fechaCorta(p.desde) && ` – ${fechaConDia(p.hasta)}`}
              {p.motivo ? ` · ${p.motivo}` : ''}
            </span>
            <button onClick={() => void quitarPausa(p.desde, nivel)} className="text-slate-400 underline">
              quitar
            </button>
          </div>
        ))}

        <details className="text-xs">
          <summary className="cursor-pointer text-slate-500 dark:text-slate-400">Añadir un día de descanso</summary>
          <div className="mt-2 flex flex-wrap items-center gap-2">
            <input
              type="date"
              aria-label="Inicio del descanso"
              value={desde}
              onChange={(e) => setDesde(e.target.value)}
              className="rounded-lg border border-slate-300 bg-white px-2 py-1 dark:border-slate-600 dark:bg-slate-900"
            />
            <span className="text-slate-400">→</span>
            <input
              type="date"
              aria-label="Fin del descanso"
              min={desde}
              value={hasta}
              onChange={(e) => setHasta(e.target.value)}
              className="rounded-lg border border-slate-300 bg-white px-2 py-1 dark:border-slate-600 dark:bg-slate-900"
            />
            <input
              type="text"
              value={motivo}
              onChange={(e) => setMotivo(e.target.value)}
              placeholder="Motivo (opcional)"
              className="rounded-lg border border-slate-300 bg-white px-2 py-1 dark:border-slate-600 dark:bg-slate-900"
            />
            <button
              disabled={!desde || !hasta || hasta < desde}
              onClick={() => {
                void anadirPausa(aFecha(desde), aFecha(hasta), motivo.trim() || undefined, nivel)
                setDesde('')
                setHasta('')
                setMotivo('')
              }}
              className="rounded-lg bg-slate-900 px-3 py-1 text-white disabled:opacity-40 dark:bg-white dark:text-slate-900"
            >
              Añadir
            </button>
          </div>
        </details>
      </div>

      {bloques.map((bloque, idxBloque) => {
        const temas = temasDeBloque(bloque, nivel)
        const fb = cal.bloques[bloque]
        const est = estadosBloque?.[idxBloque] ?? 'bloqueado'
        const repasoYSolo = fb?.repaso && fb.repaso !== fb.examen
        const repasoConExamen = fb?.repaso && fb.repaso === fb.examen
        return (
          <div key={bloque} className="flex flex-col gap-2">
            <div className="flex flex-col gap-0.5">
              <h2 className="text-sm font-bold uppercase tracking-wide text-slate-400">
                {nivel} · Bloque {bloque} — {nombresBloque[bloque]}
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">📘 {gramaticaBloque[bloque]}</p>
            </div>
            {temas.map((tema) => {
              const pack = getVocabPack(tema, nivel)
              const metaB1 = semestreB1 ? metaTemaB1(tema) : undefined
              const estTema = estadoDe(tema)
              const rango = cal.temas[tema]
              const fechaEtiqueta = !rango
                ? ''
                : rango.desde === rango.hasta
                  ? fechaConDia(rango.desde)
                  : `${fechaCorta(rango.desde)}–${fechaCorta(rango.hasta)}`
              return (
                <div key={tema} className="tarjeta flex flex-col gap-2">
                  <div className="flex items-start gap-3">
                    <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-slate-100 text-sm font-bold dark:bg-slate-800">
                      {tema}
                    </span>
                    <div className="flex-1">
                      <p className="font-semibold leading-snug">{pack?.titulo ?? metaB1?.titulo ?? `Tema ${tema}`}</p>
                      <p className="text-xs text-slate-500 dark:text-slate-400">{funcionDe(tema, nivel)}</p>
                    </div>
                    <div className="flex shrink-0 flex-col items-end gap-0.5">
                      <span className={`rounded-full px-2 py-0.5 text-xs font-semibold ${ESTADO_BADGE[estTema]}`}>
                        {semestreB1 ? 'Plan 2027' : ESTADO_TEXTO[estTema]}
                      </span>
                      <span className="text-[10px] text-sky-600 dark:text-sky-400">{fechaEtiqueta}</span>
                    </div>
                  </div>

                  {(() => {
                    const gram = getGramatica(tema, nivel)
                    const tituloGram = gram?.titulo ?? metaB1?.gramatica
                    if (!tituloGram) return null
                    return (
                      <div className="flex items-start gap-2 rounded-lg bg-indigo-50 px-2.5 py-1.5 dark:bg-indigo-950/40">
                        <span className="text-sm leading-none">📘</span>
                        <p className="flex-1 text-xs font-medium text-indigo-900 dark:text-indigo-100">{tituloGram}</p>
                      </div>
                    )
                  })()}

                  <div className="flex flex-wrap gap-1.5 text-[11px] text-slate-500 dark:text-slate-400">
                    {[
                      { n: pack?.conceptos.length ?? 0, uno: 'palabra', varias: 'palabras' },
                      { n: getGramatica(tema, nivel)?.ejercicios.length ?? 0, uno: 'ejercicio', varias: 'ejercicios' },
                      { n: getListening(tema, nivel)?.dialogos.length ?? 0, uno: 'diálogo', varias: 'diálogos' },
                      { n: getReading(tema, nivel)?.textos.length ?? 0, uno: 'lectura', varias: 'lecturas' },
                      { n: consignasDe(tema, nivel), uno: 'consigna', varias: 'consignas' }
                    ]
                      .filter((c) => c.n > 0)
                      .map((c) => (
                        <span key={c.varias} className="rounded-full bg-slate-100 px-2 py-0.5 dark:bg-slate-800">
                          {c.n} {c.n === 1 ? c.uno : c.varias}
                        </span>
                      ))}
                  </div>
                </div>
              )
            })}

            {fb?.consolidacion && (
              <div className="tarjeta flex items-center gap-3 ring-1 ring-violet-300/60 dark:ring-violet-500/30">
                <span className="icono-tile">✨</span>
                <div className="flex-1">
                  <p className="font-semibold leading-snug">Consolidación pre-Final {nivel}</p>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Examen frío del T24 + repaso de vocabulario débil, cuaderno de errores y roleplay con tu mamá
                  </p>
                </div>
                <span className="text-[11px] font-semibold text-sky-600 dark:text-sky-400">
                  {fechaConDia(fb.consolidacion)}
                </span>
              </div>
            )}

            {repasoYSolo && fb.repaso && (
              <Link
                to={semestreB1 ? '/progreso' : '/repaso'}
                className="tarjeta flex items-center gap-3 ring-1 ring-sky-300/60 transition active:scale-[0.99] dark:ring-sky-500/30"
              >
                <span className="icono-tile">📚</span>
                <div className="flex-1">
                  <p className="font-semibold leading-snug">
                    Repaso semanal bloque {bloque} ({semestreB1 ? '60 min' : '3 h'}) ›
                  </p>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Temas {temas[0]}–{temas.at(-1)} · vocabulario, gramática acumulativa, L/R extra, errores y roleplay
                  </p>
                </div>
                <span className="text-[11px] font-semibold text-sky-600 dark:text-sky-400">
                  {fechaConDia(fb.repaso)}
                </span>
              </Link>
            )}

            {fb?.integradoEnFinal ? (
              <div className="tarjeta flex items-center gap-3 ring-1 ring-emerald-300/70 dark:ring-emerald-500/30">
                <span className="icono-tile">🏆</span>
                <div className="flex-1">
                  <p className="font-semibold leading-snug">
                    Bloque {bloque} integrado en el Examen Final {nivel}
                  </p>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Aprueba los temas {temas[0]}–{temas.at(-1)} y rinde directamente el Final {nivel} el domingo (evita 2 exámenes seguidos)
                  </p>
                </div>
                <span className="text-[11px] font-semibold text-sky-600 dark:text-sky-400">
                  {fechaConDia(fb.examen)}
                </span>
              </div>
            ) : (
              <div className="tarjeta flex items-center gap-3 ring-1 ring-amber-300/70 dark:ring-amber-400/30">
                <span className="icono-tile">🧩</span>
                <div className="flex-1">
                  <p className="font-semibold leading-snug">
                    {repasoConExamen
                      ? `Repaso + Examen bloque ${bloque} (${nivel})`
                      : `Examen del bloque ${bloque} (${nivel})`}
                  </p>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Temas {temas[0]} a {temas.at(-1)} · incluye vocabulario del bloque
                  </p>
                </div>
                <div className="flex shrink-0 flex-col items-end gap-0.5">
                  <span
                    className={`rounded-full px-2 py-0.5 text-xs font-semibold ${
                      ESTADO_BADGE[est === 'disponible' ? 'en_curso' : est]
                    }`}
                  >
                    {est === 'aprobado' ? 'Aprobado ✓' : est === 'disponible' ? 'Disponible' : 'Bloqueado 🔒'}
                  </span>
                  {fb && (
                    <span className="text-[10px] font-semibold text-sky-600 dark:text-sky-400">
                      {fechaConDia(fb.examen)}
                    </span>
                  )}
                </div>
              </div>
            )}
          </div>
        )
      })}

      <div className="flex flex-col gap-2">
        <h2 className="text-sm font-bold uppercase tracking-wide text-slate-400">Examen final {nivel}</h2>
        <div className="tarjeta flex items-center gap-3 ring-1 ring-amber-300/70 dark:ring-amber-400/30">
          <span className="icono-tile">🏆</span>
          <div className="flex-1">
            <p className="font-semibold">Examen final {nivel}</p>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {datos?.progresoNivel?.estado === 'aprobado'
                ? 'Certificado ✓'
                : nivelSiguiente(nivel)
                  ? `Al aprobar se desbloquea el nivel ${nivelSiguiente(nivel)}`
                  : 'Cierra el Plan 2027 (B1 UCSP)'}
            </p>
          </div>
          <span className="text-xs font-semibold text-sky-600 dark:text-sky-400">{finalEtiqueta}</span>
        </div>
      </div>
    </div>
  )
}
