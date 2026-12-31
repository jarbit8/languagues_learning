import { useLiveQuery } from 'dexie-react-hooks'
import { Link } from 'react-router-dom'
import { nivelEnCurso, temaEnCurso, resumenVocabTema } from '../lib/progreso'
import { avanceTema } from '../lib/avance'
import { getVocabPack } from '../data/packs'
import { repasosVencidos } from '../lib/srs'
import { hojaPendiente, nombreDeHoja } from '../lib/hojaVocab'
import { getPlan, estadoDelPlan, esModoSemanal, fechaConDia } from '../lib/plan'

function saludo(): string {
  const h = new Date().getHours()
  return h < 12 ? 'Good morning' : h < 19 ? 'Good afternoon' : 'Good evening'
}

function Anillo({ pct, completo }: { pct: number; completo: boolean }) {
  const r = 34
  const c = 2 * Math.PI * r
  return (
    <div className="relative h-24 w-24 shrink-0">
      <svg viewBox="0 0 80 80" className="h-full w-full -rotate-90">
        <defs>
          <linearGradient id="anillo-tema" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor={completo ? '#34d399' : '#818cf8'} />
            <stop offset="1" stopColor={completo ? '#059669' : '#a855f7'} />
          </linearGradient>
        </defs>
        <circle cx="40" cy="40" r={r} fill="none" strokeWidth="8" className="stroke-slate-200 dark:stroke-slate-800" />
        {pct > 0 && (
          <circle
            cx="40"
            cy="40"
            r={r}
            fill="none"
            strokeWidth="8"
            strokeLinecap="round"
            stroke="url(#anillo-tema)"
            strokeDasharray={c}
            strokeDashoffset={c * (1 - pct / 100)}
            className="transition-[stroke-dashoffset] duration-700"
          />
        )}
      </svg>
      <span className="absolute inset-0 grid place-items-center text-xl font-extrabold tabular-nums">{pct}%</span>
    </div>
  )
}

export default function Inicio() {
  const data = useLiveQuery(async () => {
    const nivel = await nivelEnCurso()
    const tema = await temaEnCurso(nivel)
    const pack = getVocabPack(tema, nivel)
    const resumen = await resumenVocabTema(tema, nivel)
    const avance = await avanceTema(tema, nivel)
    const repasos = (await repasosVencidos()).length
    const hoja = await hojaPendiente()
    const plan = await getPlan(nivel)
    const estadoPlan = estadoDelPlan(plan, tema, Date.now(), nivel)
    const semanal = esModoSemanal(plan)
    return { nivel, tema, titulo: pack?.titulo ?? '', ...resumen, avance, repasos, hoja, plan, estadoPlan, semanal }
  }, [])

  if (!data) return <p className="tarjeta">Cargando…</p>

  const { pct, modulos, completo } = data.avance

  return (
    <div className="flex flex-col gap-5">
      <header className="flex items-center justify-between">
        <div>
          <p className="text-sm font-semibold text-indigo-500 dark:text-indigo-300">{saludo()} 👋</p>
          <h1 className="text-3xl font-extrabold tracking-tight">English</h1>
        </div>
        <span className="rounded-full bg-gradient-to-br from-indigo-500 to-violet-600 px-3 py-1 text-xs font-extrabold text-white shadow-lg shadow-indigo-500/30">
          {data.nivel}
        </span>
      </header>

      {data.estadoPlan.modoHoy === 'antes_de_empezar' && (
        <div className="tarjeta border border-indigo-200 bg-indigo-50/70 text-xs text-indigo-900 dark:border-indigo-500/30 dark:bg-indigo-950/30 dark:text-indigo-200">
          <p className="font-bold">🚀 Plan 2027 · Arrancas el {fechaConDia(data.plan.fechaInicio)}</p>
          <p className="mt-0.5 opacity-90">
            A1 (4–31 ene) · A2 (1 feb–7 mar) · B1 UCSP (8 mar–20 jun). Toca Progreso para ver tu calendario completo.
          </p>
        </div>
      )}

      {data.estadoPlan.modoHoy === 'pausa' && (
        <div className="tarjeta border border-amber-300/70 bg-amber-50 text-xs font-semibold text-amber-800 dark:border-amber-500/30 dark:bg-amber-950/30 dark:text-amber-200">
          ⏸ Hoy es día de descanso en tu plan. Descansa sin culpa (si quieres, la app sigue 100% abierta).
        </div>
      )}

      {data.estadoPlan.modoHoy === 'repaso_bloque' && (
        <Link
          to="/repaso"
          className="tarjeta flex flex-col gap-1 border border-sky-300/70 bg-sky-50 text-xs text-sky-900 dark:border-sky-500/30 dark:bg-sky-950/30 dark:text-sky-200"
        >
          <p className="font-bold">📚 Sábado · Repaso Semanal Bloque {data.estadoPlan.bloqueHoy} (3 h) ›</p>
          <p className="opacity-90">
            Toca aquí para abrir tu sesión guiada: examen frío, vocabulario ES → EN, gramática acumulativa, L/R extra, errores y roleplay.
          </p>
        </Link>
      )}

      {data.estadoPlan.modoHoy === 'examen_bloque' && (
        <div className="tarjeta border border-amber-300/70 bg-amber-50 text-xs text-amber-900 dark:border-amber-500/30 dark:bg-amber-950/30 dark:text-amber-200">
          <p className="font-bold">🧩 Domingo · Examen del Bloque {data.estadoPlan.bloqueHoy} + Vocabulario</p>
          <p className="mt-0.5 opacity-90">
            Rinde el Examen del Bloque {data.estadoPlan.bloqueHoy} ({data.nivel}) y completa tu repaso de vocabulario de la semana.
          </p>
        </div>
      )}

      {data.estadoPlan.modoHoy === 'repaso_y_examen_bloque' && (
        <div className="tarjeta border border-amber-300/70 bg-amber-50 text-xs text-amber-900 dark:border-amber-500/30 dark:bg-amber-950/30 dark:text-amber-200">
          <p className="font-bold">🧩 Sábado · Repaso + Examen Bloque {data.estadoPlan.bloqueHoy}</p>
          <p className="mt-0.5 opacity-90">
            Cierre del último bloque de {data.nivel} para rendir mañana el Examen Final {data.nivel}.
          </p>
        </div>
      )}

      {data.estadoPlan.modoHoy === 'final' && (
        <div className="tarjeta border border-emerald-300/70 bg-emerald-50 text-xs text-emerald-900 dark:border-emerald-500/30 dark:bg-emerald-950/30 dark:text-emerald-200">
          <p className="font-bold">🏆 Hoy toca Examen Final {data.nivel}</p>
          <p className="mt-0.5 opacity-90">
            Usa el modo Intensivo (100 palabras · ~2 h) o el Exhaustivo con pausa automática en Exámenes.
          </p>
        </div>
      )}

      {data.estadoPlan.modoHoy === 'solo_vocab' && (
        <div className="tarjeta border border-sky-300/70 bg-sky-50 text-xs text-sky-900 dark:border-sky-500/30 dark:bg-sky-950/30 dark:text-sky-200">
          <p className="font-bold">📚 Fin de semana · Vocabulario y respiro</p>
          <p className="mt-0.5 opacity-90">
            Repasa tu vocabulario del bloque, practica ES → EN en Aprendido y revisa tu cuaderno de errores antes del siguiente bloque.
          </p>
        </div>
      )}

      {data.estadoPlan.modoHoy === 'tema' && data.semanal && (
        <div className="rounded-2xl bg-slate-100/90 px-3 py-2 text-[11px] text-slate-600 dark:bg-slate-800/70 dark:text-slate-300">
          ⏱️ <b>Hoy:</b> examen frío del tema anterior · vocabulario completo + examen en la noche · gramática · conversación con IA y con tu mamá.
        </div>
      )}

      <div className="tarjeta relative flex flex-col gap-4 overflow-hidden">
        <div
          aria-hidden
          className="pointer-events-none absolute -right-16 -top-16 h-48 w-48 rounded-full bg-violet-500/10 blur-3xl dark:bg-violet-500/20"
        />
        <div className="relative flex items-center gap-4">
          <Anillo pct={pct} completo={completo} />
          <div className="min-w-0 flex-1">
            <p className="text-xs font-bold uppercase tracking-widest text-slate-400">
              {data.nivel} · Tema {data.tema}
            </p>
            <h2 className="mt-0.5 text-xl font-extrabold leading-tight tracking-tight">{data.titulo}</h2>
            {completo ? (
              <p className="mt-1 text-sm font-semibold text-emerald-600 dark:text-emerald-400">
                Completo ✓ · te toca el examen
              </p>
            ) : (
              <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
                {data.aprendidas}/{data.total} palabras · hoy marcaste{' '}
                <b className="text-slate-900 dark:text-white">{data.hoy}</b>
              </p>
            )}
          </div>
        </div>

        <div className="relative grid grid-cols-2 gap-2">
          {modulos.map((m) => {
            const listo = m.hechas >= m.total
            const ancho = m.total > 0 ? Math.min(100, Math.round((m.hechas / m.total) * 100)) : 0
            return (
              <Link
                key={m.id}
                to={m.ruta}
                className={`flex flex-col gap-1.5 rounded-2xl px-3 py-2.5 transition active:scale-[0.98] ${
                  listo
                    ? 'bg-emerald-50 text-emerald-700 ring-1 ring-emerald-200 dark:bg-emerald-500/10 dark:text-emerald-300 dark:ring-emerald-500/20'
                    : 'bg-slate-100 text-slate-700 dark:bg-slate-800/80 dark:text-slate-200'
                }`}
              >
                <span className="flex items-center gap-1.5 text-xs">
                  <span>{m.icono}</span>
                  <span className="flex-1 truncate font-bold">{m.nombre}</span>
                  <span className="tabular-nums opacity-80">{listo ? '✓' : `${m.hechas}/${m.total}`}</span>
                </span>
                <span className="block h-1 overflow-hidden rounded-full bg-slate-200 dark:bg-slate-700">
                  <span
                    className={`block h-full rounded-full ${
                      listo ? 'bg-emerald-500' : 'bg-gradient-to-r from-indigo-500 to-violet-500'
                    }`}
                    style={{ width: `${ancho}%` }}
                  />
                </span>
              </Link>
            )
          })}
        </div>

        <Link to={completo ? '/examen' : '/aprender'} className="btn-primary relative">
          {completo ? 'Ir al examen del tema' : 'Seguir aprendiendo'}
        </Link>
      </div>

      <Link to="/examen" className="tarjeta flex items-center gap-3 transition active:scale-[0.99]">
        <span className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-gradient-to-br from-amber-400 to-orange-500 text-2xl shadow-lg shadow-orange-500/25">
          📝
        </span>
        <div className="flex-1">
          <p className="font-bold">Examen de vocabulario (noche)</p>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            {data.hoja
              ? `✏️ Califica la hoja del ${nombreDeHoja(data.hoja.fecha)}`
              : `${data.hoy > 0 ? `${data.hoy} palabras vistas hoy` : 'Sin palabras nuevas hoy'}${
                  data.repasos > 0 ? ` · ${data.repasos} por repasar` : ''
                }`}
          </p>
        </div>
        {data.repasos > 0 && (
          <span className="rounded-full bg-rose-500 px-2 py-0.5 text-xs font-bold text-white">{data.repasos}</span>
        )}
        <span className="text-slate-400">›</span>
      </Link>

      <Link to="/repaso" className="tarjeta flex items-center gap-3 transition active:scale-[0.99]">
        <span className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-gradient-to-br from-sky-400 to-indigo-500 text-2xl shadow-lg shadow-sky-500/25">
          📚
        </span>
        <div className="flex-1">
          <p className="font-bold">Repaso semanal (sábados)</p>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            Sesión guiada de 3 h: vocabulario del bloque, gramática acumulativa, L/R extra, errores y roleplay
          </p>
        </div>
        <span className="text-slate-400">›</span>
      </Link>

      <Link to="/norteamerica" className="tarjeta flex items-center gap-3 transition active:scale-[0.99]">
        <span className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-gradient-to-br from-emerald-400 to-teal-600 text-2xl shadow-lg shadow-emerald-500/25">
          🌎
        </span>
        <div className="flex-1">
          <p className="font-bold">Inglés para EE. UU. y Canadá</p>
          <p className="text-sm text-slate-500 dark:text-slate-400">
            120 expresiones prácticas: visas, universidad, empleo, software y guía CLB 9–10
          </p>
        </div>
        <span className="text-slate-400">›</span>
      </Link>
    </div>
  )
}
