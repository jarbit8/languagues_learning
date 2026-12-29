import { useEffect, useState, useSyncExternalStore } from 'react'
import { entrar, hayFirebase, salir } from '../lib/cuenta'
import { leerEstado, sincronizarAhora, suscribir } from '../lib/autosync'
import { hayDatosInvitado, importarDatosInvitadoACuentaActual } from '../db'

function cuando(ms: number | null): string {
  if (!ms) return 'nunca'
  const d = new Date(ms)
  const hoy = new Date()
  const mismoDia = d.toDateString() === hoy.toDateString()
  const hora = `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`
  return mismoDia ? `hoy a las ${hora}` : `${d.getDate()}/${d.getMonth() + 1} a las ${hora}`
}

export default function Cuenta() {
  const { cuenta, cargando, sincronizando, ultima, error } = useSyncExternalStore(suscribir, leerEstado)
  const [tieneInvitado, setTieneInvitado] = useState(false)
  const [avisoImport, setAvisoImport] = useState<string | null>(null)

  useEffect(() => {
    if (!cuenta) {
      setTieneInvitado(false)
      return
    }
    void hayDatosInvitado().then(setTieneInvitado)
  }, [cuenta])

  async function forzar() {
    if (await sincronizarAhora()) location.reload()
  }

  async function importarInvitado() {
    const n = await importarDatosInvitadoACuentaActual()
    setTieneInvitado(false)
    if (n > 0) {
      setAvisoImport(`Se importaron ${n} registros locales a tu cuenta. Sincronizando…`)
      await sincronizarAhora()
      location.reload()
    }
  }

  if (!hayFirebase || cargando) return null

  if (!cuenta) {
    return (
      <div className="tarjeta flex flex-col gap-2">
        <p className="font-semibold">Modo invitado (solo este dispositivo)</p>
        <p className="text-sm text-slate-500 dark:text-slate-400">
          Ahora mismo lo aprendido vive en la base local de invitado. Si conectas tu cuenta de Google, tu progreso se
          guarda en una base aislada exclusiva de tu cuenta y viaja entre tu móvil y tu PC.
        </p>
        <button onClick={() => void entrar()} className="btn-primary self-start">
          Conectar con Google
        </button>
        {error && <p className="text-sm text-rose-600 dark:text-rose-400">{error}</p>}
      </div>
    )
  }

  return (
    <div className="tarjeta flex flex-col gap-2">
      <div className="flex items-center gap-3">
        {cuenta.foto && <img src={cuenta.foto} alt="" className="h-9 w-9 rounded-full" />}
        <div className="flex-1">
          <p className="font-semibold">{cuenta.nombre ?? 'Conectado'}</p>
          <p className="text-xs text-slate-500 dark:text-slate-400">{cuenta.correo}</p>
        </div>
      </div>
      <p className="text-sm text-slate-500 dark:text-slate-400">
        {sincronizando ? 'Sincronizando…' : `Se guarda solo · última vez ${cuando(ultima)}`}
      </p>
      {error && <p className="text-sm text-rose-600 dark:text-rose-400">{error}</p>}
      <div className="flex gap-2">
        <button onClick={() => void forzar()} disabled={sincronizando} className="btn-primary flex-1">
          Sincronizar ahora
        </button>
        <button onClick={() => void salir()} className="flex-1 text-sm underline">
          Desconectar
        </button>
      </div>
      {tieneInvitado && (
        <div className="mt-1 rounded-xl bg-amber-50 p-2.5 text-xs text-amber-900 dark:bg-amber-950/40 dark:text-amber-200">
          <p className="font-semibold">Hay progreso guardado en modo invitado en este navegador.</p>
          <p className="mt-0.5 opacity-90">
            No se mezcló automáticamente para proteger cuentas compartidas. Solo impórtalo si ese avance es tuyo.
          </p>
          <button
            onClick={() => void importarInvitado()}
            className="mt-2 rounded-lg bg-amber-600 px-3 py-1 font-bold text-white"
          >
            Importar progreso de invitado a mi cuenta
          </button>
        </div>
      )}
      {avisoImport && <p className="text-xs font-semibold text-emerald-600 dark:text-emerald-400">{avisoImport}</p>}
      <p className="text-xs text-slate-400 dark:text-slate-500">
        Cada cuenta Google usa su propia base local independiente. Al desconectar o cambiar de cuenta nunca se mezcla
        ni se borra el progreso de otra persona.
      </p>
    </div>
  )
}
