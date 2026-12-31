import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import grupos from '../../data/norteamerica/practica.json'
import { hablar, detener } from '../lib/audio'
import { baraja, variantesEs } from '../lib/preguntas'
import { coincide, normaliza } from '../lib/normaliza'

const enlaces = [
  ['Marco europeo · descriptores A1 a C2', 'https://www.coe.int/en/web/common-european-framework-reference-languages/level-descriptions'],
  ['Canadá · programas de Express Entry', 'https://www.canada.ca/en/immigration-refugees-citizenship/services/immigrate-canada/express-entry/who-can-apply.html'],
  ['Canadá · pruebas de idioma y vigencia', 'https://www.canada.ca/en/immigration-refugees-citizenship/services/immigrate-canada/express-entry/documents/language-test.html'],
  ['CELPIP · formato de las pruebas', 'https://www.celpip.ca/test-format-scoring/'],
  ['IELTS General Training · escritura', 'https://ielts.org/take-a-test/test-types/ielts-general-training-test/ielts-general-training-format-writing'],
  ['EE. UU. · visitante', 'https://travel.state.gov/content/travel/en/us-visas/tourism-visit/visitor.html'],
  ['EE. UU. · estudios', 'https://travel.state.gov/content/travel/en/us-visas/study/student-visa.html'],
  ['EE. UU. · visa de inmigrante en Lima', 'https://travel.state.gov/content/travel/en/us-visas/Supplements/Supplements_by_Post/LMA-Lima.html'],
  ['USCIS · residencia por empleo', 'https://www.uscis.gov/green-card/employment-based'],
  ['USCIS · glosario', 'https://www.uscis.gov/tools/glossary']
]

type Ficha = (typeof grupos)[number]['tarjetas'][number]

function Practica({ items }: { items: Ficha[] }) {
  const [cola, setCola] = useState(() => baraja(items))
  const [fallos, setFallos] = useState<Ficha[]>([])
  const [texto, setTexto] = useState('')
  const [correcto, setCorrecto] = useState<boolean | null>(null)
  const [indice, setIndice] = useState(0)
  const actual = cola[indice]

  function reiniciar(nuevas: Ficha[]) {
    setCola(baraja(nuevas))
    setFallos([])
    setIndice(0)
    setTexto('')
    setCorrecto(null)
  }

  if (!actual) {
    return (
      <div className="tarjeta flex flex-col gap-3">
        <h2 className="font-bold">
          {cola.length - fallos.length} de {cola.length} · práctica terminada
        </h2>
        {fallos.map((f) => (
          <p key={f.texto} className="text-sm">
            <b>{f.texto}</b> · {f.es}
          </p>
        ))}
        {fallos.length > 0 && (
          <button className="btn-primary" onClick={() => reiniciar(fallos)}>
            Repasar mis errores
          </button>
        )}
        <button className="btn bg-slate-200 text-slate-700 dark:bg-slate-700 dark:text-slate-200" onClick={() => reiniciar(items)}>
          Nueva ronda
        </button>
      </div>
    )
  }

  return (
    <form
      className="tarjeta flex flex-col gap-3"
      onSubmit={(e) => {
        e.preventDefault()
        if (correcto !== null) {
          detener()
          setTexto('')
          setCorrecto(null)
          setIndice((i) => i + 1)
        } else if (normaliza(texto)) {
          const ok = coincide(texto, actual.es, variantesEs(actual.es))
          setCorrecto(ok)
          if (!ok) setFallos((f) => [...f, actual])
        }
      }}
    >
      <p className="text-xs font-semibold text-slate-500 dark:text-slate-400">
        Inglés a español · {indice + 1} de {cola.length}
      </p>
      <button type="button" className="text-left text-xl font-bold" onClick={() => hablar(actual.texto)}>
        🔊 {actual.texto}
      </button>
      <p className="text-sm text-slate-600 dark:text-slate-300">{actual.ejemplo}</p>
      <input
        className="rounded-xl border border-slate-300 bg-transparent p-3 dark:border-slate-600"
        placeholder="Significado en español"
        aria-label="Traducción"
        value={texto}
        onChange={(e) => setTexto(e.target.value)}
        readOnly={correcto !== null}
      />
      {correcto !== null && (
        <p aria-live="polite" className={`font-semibold ${correcto ? 'text-emerald-600 dark:text-emerald-400' : 'text-amber-600 dark:text-amber-400'}`}>
          {correcto ? '✓ Correcto' : 'Compara tu respuesta'} · {actual.es}
        </p>
      )}
      <button disabled={!normaliza(texto)} className="btn-primary">
        {correcto === null ? 'Comprobar' : 'Continuar'}
      </button>
    </form>
  )
}

export default function Norteamerica() {
  const [idx, setIdx] = useState(0)
  const [consulta, setConsulta] = useState('')
  const [practicar, setPracticar] = useState(false)
  const q = normaliza(consulta)
  const grupo = grupos[idx]
  const items = useMemo(
    () =>
      q
        ? grupos.flatMap((g) => g.tarjetas).filter((f) => normaliza([f.texto, f.es, f.ejemplo].join(' ')).includes(q))
        : grupo.tarjetas,
    [grupo, q]
  )

  return (
    <div className="flex flex-col gap-4">
      <Link to="/progreso" className="text-sm font-semibold text-slate-500 dark:text-slate-400">
        ← Progreso
      </Link>
      <header>
        <p className="text-xs font-bold uppercase tracking-wider text-indigo-500 dark:text-indigo-300">
          Inglés práctico · EE. UU. (principal) y Canadá (comodín)
        </p>
        <h1 className="mt-1 text-2xl font-extrabold tracking-tight">Trámites, vida y trabajo</h1>
        <p className="mt-2 text-sm text-slate-500 dark:text-slate-400">
          120 expresiones reales para entrevistas, visas, empleo, vivienda e ingeniería de software. Es práctica opcional y no altera las notas del curso.
        </p>
      </header>

      <details className="tarjeta text-sm">
        <summary className="cursor-pointer font-bold">🇺🇸 EE. UU. · viaje, estudios y residencia</summary>
        <p className="mt-2 text-slate-600 dark:text-slate-300">
          Distingue <b>visitor visa</b>, <b>student visa</b>, <b>work authorization</b>, <b>permanent residence</b> y{' '}
          <b>naturalization</b>. Las categorías de visa B-1/B-2 son distintas de los niveles de inglés B1/B2.
        </p>
        <p className="mt-2 text-slate-600 dark:text-slate-300">
          Ensaya cómo explicar el motivo y duración de un viaje, quién lo financia o qué responsabilidades tuviste en un proyecto. Usa datos ficticios al practicar.
        </p>
      </details>

      <details className="tarjeta text-sm">
        <summary className="cursor-pointer font-bold">🇨🇦 Canadá · objetivos CLB 9 y 10 (CELPIP / IELTS GT)</summary>
        <p className="my-3 text-slate-600 dark:text-slate-300">
          Cada destreza cuenta por separado. Para Express Entry los resultados deben tener menos de dos años al crear el perfil y al postular.
        </p>
        <table className="w-full text-left text-xs">
          <caption className="mb-2 text-left font-bold">IELTS General Training · mínimo por habilidad</caption>
          <thead>
            <tr>
              {['CLB', 'Escucha', 'Lectura', 'Escritura', 'Habla'].map((t) => (
                <th key={t} className="pb-2">
                  {t}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {[
              [9, '8.0', '7.0', '7.0', '7.0'],
              [10, '8.5', '8.0', '7.5', '7.5']
            ].map((f) => (
              <tr className="border-t border-slate-200 dark:border-slate-700" key={f[0]}>
                {f.map((v, i) => (
                  <td key={i} className="py-2">
                    {v}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
        <p className="my-2 text-slate-600 dark:text-slate-300">
          <b>CELPIP-General:</b> 9 o 10 en cada destreza (correo, encuesta de opinión y 8 tareas orales).
        </p>
        <p className="text-slate-600 dark:text-slate-300">
          <b>IELTS GT:</b> carta ≥150 palabras (20 min) + ensayo ≥250 palabras (40 min).
        </p>
      </details>

      <div className="flex flex-col gap-2">
        <input
          aria-label="Buscar en todos los temas"
          type="search"
          className="rounded-xl border border-slate-300 bg-transparent p-3 text-sm dark:border-slate-600"
          value={consulta}
          onChange={(e) => {
            setConsulta(e.target.value)
            setPracticar(false)
            detener()
          }}
          placeholder="Buscar en inglés o español (ej. visa, lease, deploy…)"
        />
        {!q && (
          <select
            aria-label="Elegir situación"
            className="w-full rounded-xl border border-slate-300 bg-white p-3 text-sm dark:border-slate-600 dark:bg-slate-900"
            value={idx}
            onChange={(e) => {
              setIdx(Number(e.target.value))
              setPracticar(false)
              detener()
            }}
          >
            {grupos.map((g, i) => (
              <option key={g.titulo} value={i}>
                {i + 1}. {g.titulo} ({g.tarjetas.length})
              </option>
            ))}
          </select>
        )}
        <button
          disabled={!items.length}
          className="btn-primary"
          onClick={() => {
            detener()
            setPracticar(!practicar)
          }}
        >
          {practicar ? 'Volver al glosario' : 'Practicar por escrito'} · {items.length}
        </button>
      </div>

      {!q && (
        <aside className="rounded-2xl bg-indigo-50 p-3 text-sm text-indigo-950 dark:bg-indigo-950/60 dark:text-indigo-100">
          <p className="mb-1 text-xs font-bold uppercase tracking-wide text-indigo-600 dark:text-indigo-300">
            🗣️ En pareja (con tu mamá) · cambien de rol tras 2 min
          </p>
          <button onClick={() => hablar(grupo.practica)} className="text-left">
            🔊 {grupo.practica}
          </button>
        </aside>
      )}

      {practicar ? (
        <Practica items={items} />
      ) : items.length ? (
        items.map((f) => (
          <div className="tarjeta flex flex-col gap-1 text-sm" key={f.texto}>
            <button className="text-left text-base font-bold" onClick={() => hablar(f.texto)}>
              🔊 {f.texto}
            </button>
            <p className="font-medium text-indigo-600 dark:text-indigo-300">{f.es}</p>
            <button
              className="mt-1 text-left text-xs italic text-slate-500 dark:text-slate-400"
              onClick={() => hablar(f.ejemplo)}
            >
              {f.ejemplo}
            </button>
          </div>
        ))
      ) : (
        <p className="tarjeta text-sm text-slate-500">Sin coincidencias. Prueba con una palabra más corta.</p>
      )}

      <details className="tarjeta text-sm">
        <summary className="cursor-pointer font-bold">🔗 Fuentes oficiales y formatos</summary>
        <p className="my-2 text-xs text-slate-500 dark:text-slate-400">
          Son ejercicios de idioma. Revisa siempre los requisitos vigentes de tu trámite en las páginas oficiales.
        </p>
        {enlaces.map(([titulo, url]) => (
          <a className="block py-1 text-xs underline" target="_blank" rel="noreferrer" key={url} href={url}>
            {titulo}
          </a>
        ))}
      </details>
    </div>
  )
}
