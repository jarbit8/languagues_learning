import { useState } from 'react'
import { Link } from 'react-router-dom'
import Temario from './Temario'
import Cuenta from '../components/Cuenta'
import { reiniciarCurso } from '../lib/reinicio'

// Volver a cero. En dos pasos a propósito: borra todo y no hay respaldo en ninguna parte,
// así que un solo toque sería demasiado fácil de dar sin querer.
function ReiniciarCurso() {
  const [confirmando, setConfirmando] = useState(false)
  const [hecho, setHecho] = useState(false)
  const [error, setError] = useState(false)
  const [borrando, setBorrando] = useState(false)

  async function reiniciar() {
    setBorrando(true)
    setError(false)
    try {
      await reiniciarCurso()
    } catch {
      // Casi siempre es la nube: sin red no se puede vaciar allá, y borrar solo aquí no
      // reiniciaría nada — la siguiente sincronización lo bajaría todo de vuelta.
      setError(true)
      setBorrando(false)
      return
    }
    setHecho(true)
    // Dexie no se entera de un clear() hecho fuera de sus hooks en todas las pantallas,
    // y aquí interesa además que el usuario vea la app entera como recién instalada.
    setTimeout(() => location.reload(), 600)
  }

  if (hecho) {
    return <p className="tarjeta text-sm text-emerald-600 dark:text-emerald-400">Listo, empiezas de cero. Recargando…</p>
  }

  if (!confirmando) {
    return (
      <button
        onClick={() => setConfirmando(true)}
        className="self-center text-sm text-slate-400 underline dark:text-slate-500"
      >
        Reiniciar el curso
      </button>
    )
  }

  return (
    <div className="tarjeta flex flex-col gap-3 border border-rose-300 dark:border-rose-800">
      <p className="font-semibold text-rose-600 dark:text-rose-400">¿Borrar todo y empezar de cero?</p>
      <p className="text-sm text-slate-500 dark:text-slate-400">
        Se borran las palabras aprendidas y sus repasos, los temas y bloques aprobados, el historial de exámenes, la
        pronunciación practicada, las abreviaciones marcadas, tu cuaderno de errores y el cronograma. No se puede deshacer. Si tienes la cuenta
        conectada se borra también en la nube y en tu otro aparato, que se vacía solo la próxima vez que abra la app.
      </p>
      {error && (
        <p className="text-sm font-semibold text-rose-600 dark:text-rose-400">
          No se pudo borrar la copia de la nube, así que no se ha borrado nada. Conéctate a internet y vuelve a intentarlo.
        </p>
      )}
      <div className="flex gap-2">
        <button
          onClick={() => void reiniciar()}
          disabled={borrando}
          className="btn-primary flex-1 !bg-rose-600 !bg-none !shadow-rose-500/25"
        >
          {borrando ? 'Borrando…' : 'Sí, borrar todo'}
        </button>
        <button onClick={() => setConfirmando(false)} className="flex-1 text-sm underline">
          Cancelar
        </button>
      </div>
    </div>
  )
}



export default function Progreso() {
  // Antes esto tenía dos pestañas: "Progreso" (racha, contadores de palabras, mapa de temas e
  // historial) y "Temario". El usuario quitó la primera el 2026-08-30: el estado de cada tema
  // ya se ve en el Temario, que dice "Aprobado ✓" en verde al pasarlo, y el resto eran cifras
  // repetidas —las palabras están en Aprender → Aprendido y las notas en el propio examen—.
  return (
    <div className="flex flex-col gap-4">
      <h1 className="text-2xl font-extrabold tracking-tight">Progreso</h1>
      <Cuenta />
      <Link to="/norteamerica" className="tarjeta flex items-center gap-3 ring-1 ring-indigo-300/60 transition active:scale-[0.99] dark:ring-indigo-500/30">
        <span className="icono-tile">🌎</span>
        <div className="flex-1">
          <p className="text-sm font-bold">EE. UU. y Canadá · inglés práctico</p>
          <p className="text-xs text-slate-500 dark:text-slate-400">120 expresiones · visas, empleo, vivienda, software y metas CLB 9–10</p>
        </div>
        <span className="text-slate-400">›</span>
      </Link>
      <Temario />
      <ReiniciarCurso />
    </div>
  )
}
