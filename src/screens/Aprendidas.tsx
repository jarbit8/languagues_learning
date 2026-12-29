import { useState } from 'react'
import { useLiveQuery } from 'dexie-react-hooks'
import { db } from '../db'
import { todosLosVocabPacks, getVocabPack, abreviacionesPack, existeConcepto, conceptoPorId } from '../data/packs'
import { hablar } from '../lib/audio'
import { baraja, preguntaProduccionActiva } from '../lib/preguntas'
import { guardarErroresImportados, toggleErrorDominado, borrarErrorPropio } from '../lib/errores'
import ExamRunner from '../components/ExamRunner'
import type { EstadoPalabra, PalabraEstado, Pregunta } from '../types'

const CLASE: Record<EstadoPalabra, string> = {
  nueva: 'bg-slate-100 text-slate-500 dark:bg-slate-700 dark:text-slate-300',
  marcada: 'bg-slate-100 text-slate-600 dark:bg-slate-700 dark:text-slate-200',
  fallada: 'bg-rose-100 text-rose-700 dark:bg-rose-900/40 dark:text-rose-200',
  aprendida: 'bg-sky-100 text-sky-700 dark:bg-sky-900/40 dark:text-sky-200',
  dominada: 'bg-emerald-100 text-emerald-700 dark:bg-emerald-900/40 dark:text-emerald-200'
}

const TEXTO: Record<EstadoPalabra, string> = {
  nueva: 'nueva',
  marcada: '📌 marcada',
  fallada: '❌ fallada',
  aprendida: 'aprendida',
  dominada: '🏆 dominada'
}

function insignia(p: PalabraEstado) {
  const caja = Number.isFinite(p.cajaSRS) ? Math.min(5, Math.max(1, p.cajaSRS)) : 1
  const texto = p.estado === 'aprendida' ? `${'⭐'.repeat(caja)} aprendida` : TEXTO[p.estado]
  return { texto, clase: CLASE[p.estado] }
}

function cuando(p: PalabraEstado): string {
  if (p.estado === 'dominada') return 'memoria de largo plazo ✓'
  if (p.proximoRepaso === undefined) return ''
  const dias = Math.round((p.proximoRepaso - new Date().setHours(0, 0, 0, 0)) / 86400000)
  if (dias <= 0) return 'toca hoy'
  if (dias === 1) return 'vuelve mañana'
  return `vuelve en ${dias} días`
}

export default function Aprendidas() {
  const palabrasTodas = useLiveQuery(() => db.palabras.toArray(), [], [])
  const palabras = palabrasTodas.filter((p) => !p.descartada && p.estado !== 'nueva')
  const marcadas = useLiveQuery(() => db.abreviaciones.toArray(), [], [])
  const erroresTodos = useLiveQuery(() => db.erroresPropios.orderBy('fecha').reverse().toArray(), [], [])
  const errores = erroresTodos.filter((e) => !e.descartado)

  const [abierto, setAbierto] = useState<string | null>(null)
  const [tandaProduccion, setTandaProduccion] = useState<Pregunta[] | null>(null)
  const [resProduccion, setResProduccion] = useState<{ aciertos: number; total: number } | null>(null)
  const [textoErrores, setTextoErrores] = useState('')
  const [avisoErrores, setAvisoErrores] = useState<string | null>(null)
  const [abrirErrores, setAbrirErrores] = useState(false)

  const sabidas = new Set(marcadas.filter((m) => m.sabida).map((m) => m.id))
  const abreviadas = (abreviacionesPack?.grupos ?? []).flatMap((g) =>
    g.items.filter((it) => sabidas.has(it.id)).map((it) => ({ ...it, grupo: g.titulo }))
  )

  const porId = new Map(palabras.map((p) => [p.id, p]))
  const temas = todosLosVocabPacks
    .map(({ nivel, pack }) => ({
      clave: `${nivel}-${pack.tema}`,
      nivel,
      tema: pack.tema,
      titulo: pack.titulo,
      conceptos: pack.conceptos.filter((c) => porId.has(c.id))
    }))
    .filter((t) => t.conceptos.length > 0)

  const total = temas.reduce((n, t) => n + t.conceptos.length, 0)
  const dominadas = palabras.filter((p) => p.estado === 'dominada' && existeConcepto(p.id)).length
  // Se excluyen tarjetas con elipsis ("I'm … years old") porque `normaliza` no elimina `…`
  // y serían imposibles de escribir exactamente en un teclado.
  const elegiblesProduccion = palabras.filter((p) => {
    const c = conceptoPorId(p.id)?.concepto
    return !!c && !c.texto.includes('…')
  })
  const tamTanda = Math.min(10, elegiblesProduccion.length)

  function iniciarProduccionActiva() {
    // Prioriza las que más cuestan (falladas o con fallos previos, luego cajas bajas).
    const peso = (p: PalabraEstado) => {
      if (p.estado === 'fallada') return 0
      if (p.estado === 'marcada') return 1
      if (p.estado === 'aprendida') return 2 + (Number.isFinite(p.cajaSRS) ? p.cajaSRS : 0)
      return 10
    }
    const candidatas = [...elegiblesProduccion]
      .sort((a, b) => {
        const diff = peso(a) - peso(b)
        if (diff !== 0) return diff
        return (b.fallosTotales ?? 0) - (a.fallosTotales ?? 0)
      })
      .slice(0, 25)
    const elegidas = baraja(candidatas)
      .slice(0, 10)
      .map((p) => conceptoPorId(p.id)?.concepto)
      .filter((c): c is NonNullable<typeof c> => !!c)
      .map(preguntaProduccionActiva)
    if (elegidas.length > 0) {
      setResProduccion(null)
      setTandaProduccion(elegidas)
    }
  }

  async function importarBloqueErrores() {
    const n = await guardarErroresImportados(textoErrores)
    if (n === 0) {
      setAvisoErrores('No detecté líneas con formato "lo que dijiste | forma correcta | regla".')
    } else {
      setTextoErrores('')
      setAvisoErrores(`✓ Se guardaron ${n} correcciones en tu cuaderno.`)
    }
  }

  if (tandaProduccion) {
    if (resProduccion) {
      const pct = Math.round((resProduccion.aciertos / resProduccion.total) * 100)
      return (
        <div className="flex flex-col gap-4">
          <div className="tarjeta flex flex-col items-center gap-2 py-8">
            <span className="text-5xl">{pct >= 80 ? '🔥' : pct >= 60 ? '👍' : '💪'}</span>
            <span className="text-5xl font-black">{pct}%</span>
            <span className="text-sm text-slate-500 dark:text-slate-400">
              {resProduccion.aciertos} de {resProduccion.total} producidas en inglés (práctica libre, no penaliza tu SRS)
            </span>
          </div>
          <button onClick={iniciarProduccionActiva} className="btn-primary">
            ⚡ Otra tanda de 10 palabras
          </button>
          <button
            onClick={() => {
              setTandaProduccion(null)
              setResProduccion(null)
            }}
            className="btn bg-slate-200 text-slate-700 dark:bg-slate-700 dark:text-slate-200"
          >
            Volver a Aprendido
          </button>
        </div>
      )
    }
    return (
      <div className="flex flex-col gap-4">
        <button
          onClick={() => setTandaProduccion(null)}
          className="self-start text-sm text-slate-500 underline dark:text-slate-400"
        >
          ← Salir de práctica activa
        </button>
        <ExamRunner
          preguntas={tandaProduccion}
          etiqueta="Producción activa (ES → EN)"
          onFinish={(aciertos, tot) => setResProduccion({ aciertos, total: tot })}
        />
      </div>
    )
  }

  return (
    <div className="flex flex-col gap-3">
      <h2 className="text-lg font-bold">Vocabulario aprendido y cuaderno de errores</h2>

      <div className="tarjeta grid grid-cols-3 text-center">
        <div>
          <p className="text-xl font-black">{total}</p>
          <p className="text-[11px] uppercase tracking-wide text-slate-400">marcadas</p>
        </div>
        <div>
          <p className="text-xl font-black">{dominadas}</p>
          <p className="text-[11px] uppercase tracking-wide text-slate-400">dominadas</p>
        </div>
        <div>
          <p className="text-xl font-black">{errores.filter((e) => !e.dominado).length}</p>
          <p className="text-[11px] uppercase tracking-wide text-slate-400">errores activos</p>
        </div>
      </div>

      {tamTanda > 0 && (
        <div className="tarjeta flex flex-col gap-2">
          <p className="text-sm font-bold">⚡ Producción activa opcional (Español → Inglés)</p>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Los exámenes oficiales siguen siendo siempre Inglés → Español. Esta tanda rápida de {tamTanda}{' '}
            {tamTanda === 1 ? 'palabra' : 'palabras'} entrena el músculo inverso para que no te quedes en blanco al
            hablar o escribir (prioriza tus palabras más flojas, sin bajar estrellas).
          </p>
          <button onClick={iniciarProduccionActiva} className="btn-primary">
            ⚡ Practicar {tamTanda} {tamTanda === 1 ? 'palabra' : 'palabras'} (ES → EN)
          </button>
        </div>
      )}

      {/* Cuaderno personal de errores importados de las correcciones de IA */}
      <div className="tarjeta flex flex-col gap-3">
        <button
          onClick={() => setAbrirErrores((v) => !v)}
          className="flex w-full items-center justify-between text-left"
        >
          <span className="text-sm font-bold">
            📓 Mis errores frecuentes (Writing y Speaking){' '}
            <span className="text-xs font-normal text-slate-400">({errores.length})</span>
          </span>
          <span className="text-slate-400">{abrirErrores ? '▲' : '▼'}</span>
        </button>

        {abrirErrores && (
          <div className="flex flex-col gap-3 border-t border-slate-100 pt-3 dark:border-slate-700">
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Pega aquí el bloque <b>ERRORES_PARA_GUARDAR</b> que te da la IA al corregir tu Writing o Speaking (una
              línea por error: <code>❌ lo que dijiste | ✅ forma correcta | 💡 regla</code>). Se sincroniza entre tu PC y
              tu celular.
            </p>
            <textarea
              value={textoErrores}
              onChange={(e) => setTextoErrores(e.target.value)}
              rows={3}
              placeholder="❌ I have 20 years | ✅ I am 20 years old | 💡 la edad va con to be"
              className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs outline-none focus:border-indigo-500 dark:border-slate-600 dark:bg-slate-900"
            />
            <button
              onClick={() => void importarBloqueErrores()}
              disabled={!textoErrores.trim()}
              className="btn-primary text-sm disabled:opacity-40"
            >
              Guardar errores en mi cuaderno
            </button>
            {avisoErrores && <p className="text-xs font-semibold text-indigo-600 dark:text-indigo-300">{avisoErrores}</p>}

            {errores.length > 0 && (
              <div className="flex flex-col gap-2">
                {errores.map((e) => (
                  <div
                    key={e.id}
                    className={`flex flex-col gap-1 rounded-xl px-3 py-2 text-xs ${
                      e.dominado
                        ? 'bg-emerald-50/70 opacity-75 dark:bg-emerald-950/20'
                        : 'bg-rose-50/70 dark:bg-rose-950/25'
                    }`}
                  >
                    <p className="line-through text-rose-600 dark:text-rose-300">❌ {e.dijo}</p>
                    <div className="flex items-center gap-2">
                      <button onClick={() => hablar(e.correcto)} className="text-sm leading-none">
                        🔊
                      </button>
                      <p className="font-bold text-emerald-700 dark:text-emerald-300">✅ {e.correcto}</p>
                    </div>
                    <p className="text-slate-500 dark:text-slate-400">💡 {e.regla}</p>
                    <div className="mt-1 flex items-center gap-2">
                      <button
                        onClick={() => void toggleErrorDominado(e.id, !e.dominado)}
                        className="rounded-lg bg-white px-2 py-1 text-[11px] font-bold text-slate-700 ring-1 ring-slate-200 dark:bg-slate-800 dark:text-slate-200 dark:ring-white/10"
                      >
                        {e.dominado ? '↩️ Volver a repasar' : '✓ Ya no me pasa'}
                      </button>
                      <button
                        onClick={() => void borrarErrorPropio(e.id)}
                        className="ml-auto text-[11px] text-slate-400 underline"
                      >
                        borrar
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </div>

      {total === 0 && abreviadas.length === 0 ? (
        <p className="tarjeta text-sm text-slate-500 dark:text-slate-400">
          Todavía no has marcado ninguna palabra. Cuando marques una como “Aprendida ✓” en Vocabulario, aparecerá aquí y
          se quedará, aunque pases al tema siguiente.
        </p>
      ) : (
        <>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Escalera SRS de largo plazo: 📌/❌ (+1d) → ⭐ (+2d) → ⭐⭐ (+5d) → ⭐⭐⭐ (+12d) → ⭐⭐⭐⭐ (+25d) → ⭐⭐⭐⭐⭐ (+60d) →
            🏆 dominada.
          </p>

          {temas.map((t) => (
            <div key={t.clave} className="tarjeta">
              <button
                onClick={() => setAbierto(abierto === t.clave ? null : t.clave)}
                className="flex w-full items-center gap-2 text-left"
              >
                <span className="rounded-full bg-indigo-100 px-1.5 py-0.5 text-[10px] font-extrabold text-indigo-700 dark:bg-indigo-900/40 dark:text-indigo-200">
                  {t.nivel}
                </span>
                <span className="text-sm font-bold">
                  Tema {t.tema} — {t.titulo}
                </span>
                <span className="ml-auto text-xs text-slate-400">
                  {t.conceptos.length}/{getVocabPack(t.tema, t.nivel)?.conceptos.length}
                </span>
                <span className="text-slate-400">{abierto === t.clave ? '▲' : '▼'}</span>
              </button>

              {abierto === t.clave && (
                <div className="mt-3 flex flex-col gap-2 border-t border-slate-100 pt-3 dark:border-slate-700">
                  {t.conceptos.map((c) => {
                    const est = porId.get(c.id)!
                    const badge = insignia(est)
                    return (
                      <div
                        key={c.id}
                        className="flex flex-col gap-0.5 rounded-lg bg-slate-50 px-3 py-2 dark:bg-slate-800/60"
                      >
                        <div className="flex items-center gap-2">
                          <button
                            onClick={() => hablar(c.texto)}
                            aria-label={`Escuchar ${c.texto}`}
                            className="leading-none"
                          >
                            🔊
                          </button>
                          <span className="font-semibold">{c.texto}</span>
                          {c.pron && <span className="text-xs tracking-wide text-slate-400">/ {c.pron} /</span>}
                          <span className={`ml-auto rounded-full px-2 py-0.5 text-[10px] font-semibold ${badge.clase}`}>
                            {badge.texto}
                          </span>
                        </div>
                        <p className="pl-6 text-sm text-slate-500 dark:text-slate-400">
                          {c.es}
                          <span className="ml-2 text-xs text-slate-400">{'· ' + cuando(est)}</span>
                        </p>
                        <button
                          onClick={() => hablar(c.ejemplo)}
                          className="pl-6 text-left text-xs italic text-slate-500 dark:text-slate-400"
                        >
                          {c.ejemplo} <span className="not-italic">🔊</span>
                        </button>
                      </div>
                    )
                  })}
                </div>
              )}
            </div>
          ))}
        </>
      )}

      {abreviadas.length > 0 && (
        <div className="tarjeta">
          <p className="flex items-center gap-2 font-bold">
            ✂️ Abreviaciones <span className="ml-auto text-xs font-normal text-slate-400">{abreviadas.length}</span>
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Las que marcaste en su módulo. No entran en ningún examen: son de reconocer, no de producir.
          </p>
          <div className="mt-3 flex flex-wrap gap-1.5 border-t border-slate-100 pt-3 dark:border-slate-700">
            {abreviadas.map((a) => (
              <button
                key={a.id}
                onClick={() => hablar(a.texto)}
                title={`${a.es}${a.de ? ` · de ${a.de}` : ''}`}
                className="rounded-lg bg-slate-100 px-2 py-1 text-xs font-semibold dark:bg-slate-800"
              >
                {a.texto} <span className="font-normal text-slate-400">{a.es}</span>
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  )
}
