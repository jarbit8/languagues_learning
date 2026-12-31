import { useEffect, useSyncExternalStore } from 'react'
import { HashRouter, Routes, Route, Navigate } from 'react-router-dom'
import TabBar from './components/TabBar'
import Inicio from './screens/Inicio'
import Aprender from './screens/Aprender'
import Examen from './screens/Examen'
import Hablar from './screens/Hablar'
import Progreso from './screens/Progreso'
import HojaDePractica from './screens/HojaDePractica'
import RepasoSemanal from './screens/RepasoSemanal'
import Norteamerica from './screens/Norteamerica'
import { arrancarSincronizacion, leerEstado, suscribir } from './lib/autosync'

export default function App() {
  useEffect(() => {
    arrancarSincronizacion()
  }, [])

  const { cargando, scopeKey } = useSyncExternalStore(suscribir, leerEstado)

  return (
    <HashRouter>
      <div className="mx-auto flex min-h-full max-w-md flex-col">
        <main key={scopeKey} className="flex-1 px-4 pb-32 pt-6">
          {cargando ? (
            <div className="tarjeta mt-8 flex flex-col items-center gap-2 py-10 text-center">
              <p className="text-sm font-semibold">Cargando tu cuenta…</p>
              <p className="text-xs text-slate-400">Preparando tu base de progreso aislada</p>
            </div>
          ) : (
            <Routes>
              <Route path="/" element={<Inicio />} />
              <Route path="/aprender" element={<Aprender />} />
              <Route path="/examen" element={<Examen />} />
              <Route path="/hablar" element={<Hablar />} />
              <Route path="/norteamerica" element={<Norteamerica />} />
              <Route path="/progreso" element={<Progreso />} />
              <Route path="/hoja" element={<HojaDePractica />} />
              <Route path="/repaso" element={<RepasoSemanal />} />
              <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
          )}
        </main>
        <TabBar />
      </div>
    </HashRouter>
  )
}
