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
import { bloquesDeNivel, temasDeBloque, NIVELES } from '../lib/curriculum'
import {
  getVocabPack,
  getGramatica,
  getListening,
  getReading,
  getWritingDeTema,
  vocabPacksPorNivel,
  nivelTieneContenido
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
  aplicarModoPlan,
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
    const desbloqueado = await nivelDesbloqueado(nivel)
    const progresoNivel = await getProgresoNivel(nivel)
    const listaBloques = bloquesDeNivel(nivel)
    const estadosBloque = await Promise.all(
      listaBloques.map(async (b) => {
        if ((await getProgresoBloque(b, nivel))?.estado === 'aprobado') return 'aprobado'
        return (await estadoExamenBloque(b, nivel)).disponible ? 'disponible' : 'bloqueado'
      })
    )
    const plan = await getPlan(nivel)
    return { mapa, desbloqueado, progresoNivel, estadosBloque, plan }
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
  const esSemanal = esModoSemanal(plan)
  const nombresBloque = nombresBloquePorNivel[nivel]
  const gramaticaBloque = gramaticaBloquePorNivel[nivel]
  const finalEtiqueta =
    cal.final.desde === cal.final.hasta
      ? fechaConDia(cal.final.desde)
      : `${fechaConDia(cal.final.desde)} – ${fechaConDia(cal.final.hasta)}`

  return (
    <div className="flex flex-col gap-5">
      {/* Selector de nivel para inspeccionar el plan completo A1 → A2 */}
      <div className="segmentado grid-cols-2">
        {NIVELES.map((n) => (
          <button
            key={n}
            onClick={() => setNivelVista(n)}
            className={`segmento py-2 text-sm font-bold ${nivel === n ? 'segmento-activo' : ''}`}
          >
            Nivel {n} {!nivelTieneContenido(n) ? '(en construcción)' : n === 'A2' && !datos?.desbloqueado && nivel === 'A2' ? '🔒' : ''}
          </button>
        ))}
      </div>

      {nivel === 'A2' && !datos?.desbloqueado && (
        <div className="tarjeta border border-indigo-200 bg-indigo-50/70 text-xs text-indigo-900 dark:border-indigo-500/30 dark:bg-indigo-950/30 dark:text-indigo-200">
          🔒 <b>Nivel A2 bloqueado por dominio:</b> se desbloquea automáticamente en cuanto apruebes el{' '}
          <b>Examen Final A1</b>. Aquí ya puedes ver el temario completo y tus fechas exactas del plan.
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
          <p className="text-xl font-black">{totalPalabras}</p>
          <p className="text-[11px] uppercase tracking-wide text-slate-400">palabras</p>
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

        {/* Selector de ritmo (Semanal 11 sem vs Normal 2 días/tema) */}
        <div className="grid grid-cols-2 gap-1.5 text-xs">
          <button
            onClick={() => void aplicarModoPlan('intensivo', nivel)}
            className={`rounded-xl px-2.5 py-2 text-left ring-1 transition ${
              esSemanal
                ? 'bg-indigo-600 font-bold text-white ring-indigo-600'
                : 'bg-slate-50 text-slate-600 ring-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:ring-white/10'
            }`}
          >
            ⚡ Semanal (9 sem)
            <span className="block text-[10px] font-normal opacity-80">29 dic → 28 feb · Sáb repaso · Dom ex.</span>
          </button>
          <button
            onClick={() => void aplicarModoPlan('normal', nivel)}
            className={`rounded-xl px-2.5 py-2 text-left ring-1 transition ${
              !esSemanal
                ? 'bg-indigo-600 font-bold text-white ring-indigo-600'
                : 'bg-slate-50 text-slate-600 ring-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:ring-white/10'
            }`}
          >
            📘 Normal
            <span className="block text-[10px] font-normal opacity-80">2 días/tema · ritmo pausado</span>
          </button>
        </div>

        {esSemanal && (
          <p className="rounded-xl bg-slate-100 px-2.5 py-1.5 text-[11px] text-slate-600 dark:bg-slate-800/80 dark:text-slate-300">
            ⏱️ <b>L–V (3 h inglés):</b> 35 m ex. frío + 25 m SRS · 45 m gramática · 45 m práctica · 30 m con tu mamá.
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
              value={desde}
              onChange={(e) => setDesde(e.target.value)}
              className="rounded-lg border border-slate-300 bg-white px-2 py-1 dark:border-slate-600 dark:bg-slate-900"
            />
            <span className="text-slate-400">→</span>
            <input
              type="date"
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
              disabled={!desde || !hasta}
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
                      <p className="font-semibold leading-snug">{pack?.titulo ?? `Tema ${tema}`}</p>
                      <p className="text-xs text-slate-500 dark:text-slate-400">{funcionDe(tema, nivel)}</p>
                    </div>
                    <div className="flex shrink-0 flex-col items-end gap-0.5">
                      <span className={`rounded-full px-2 py-0.5 text-xs font-semibold ${ESTADO_BADGE[estTema]}`}>
                        {ESTADO_TEXTO[estTema]}
                      </span>
                      <span className="text-[10px] text-sky-600 dark:text-sky-400">{fechaEtiqueta}</span>
                    </div>
                  </div>

                  {(() => {
                    const gram = getGramatica(tema, nivel)
                    if (!gram) return null
                    return (
                      <div className="flex items-start gap-2 rounded-lg bg-indigo-50 px-2.5 py-1.5 dark:bg-indigo-950/40">
                        <span className="text-sm leading-none">📘</span>
                        <p className="flex-1 text-xs font-medium text-indigo-900 dark:text-indigo-100">{gram.titulo}</p>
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

            {repasoYSolo && fb.repaso && (
              <Link
                to="/repaso"
                className="tarjeta flex items-center gap-3 ring-1 ring-sky-300/60 transition active:scale-[0.99] dark:ring-sky-500/30"
              >
                <span className="icono-tile">📚</span>
                <div className="flex-1">
                  <p className="font-semibold leading-snug">Repaso semanal bloque {bloque} (3 h) ›</p>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Temas {temas[0]}–{temas.at(-1)} · SRS, gramática acumulativa, L/R extra, errores y roleplay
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
                : nivel === 'A1'
                  ? 'Al aprobar se desbloquea el nivel A2'
                  : 'Certifica nivel A2 completo'}
            </p>
          </div>
          <span className="text-xs font-semibold text-sky-600 dark:text-sky-400">{finalEtiqueta}</span>
        </div>
      </div>
    </div>
  )
}
