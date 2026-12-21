import { useSyncExternalStore } from 'react'
import { estadoVoces, suscribirVoces } from '../lib/audio'

// Si el aparato no tiene NINGUNA voz inglesa instalada, speechSynthesis no falla: lee el
// inglés con la voz del sistema, que aquí es española, y suena a disparate sin que nada lo
// explique. Pasaba callado —`estadoVoces` existía desde siempre y no lo llamaba nadie— y en
// las pantallas donde el audio ES el material (escuchar, pronunciar) eso arruina el ejercicio
// entero: no se sabe si oíste mal o si la voz está mal.
//
// Mientras `total` sea 0 no se pinta nada: las voces llegan de forma asíncrona y avisar antes
// de que carguen sería un falso positivo en cada arranque.
export default function AvisoVoz() {
  const estado = useSyncExternalStore(suscribirVoces, () => JSON.stringify(estadoVoces()))
  const { en, na, total } = JSON.parse(estado) as { en: boolean; na: boolean; total: number }
  if ((en && na) || total === 0) return null

  if (!en) {
    return (
      <div className="tarjeta border border-amber-300 bg-amber-50 dark:border-amber-700 dark:bg-amber-900/30">
        <p className="text-sm font-semibold text-amber-800 dark:text-amber-200">
          ⚠️ Este aparato no tiene voz en inglés
        </p>
        <p className="mt-1 text-sm leading-relaxed text-amber-800 dark:text-amber-200">
          El audio lo va a leer la voz del sistema, en español, y sonará mal. En Android:
          Ajustes → Sistema → Idiomas → Texto a voz → instalar English (United States) o English (Canada). En Windows:
          Configuración → Hora e idioma → Voz → agregar voces → English (United States).
        </p>
      </div>
    )
  }

  return (
    <div className="tarjeta border border-sky-300 bg-sky-50 dark:border-sky-700 dark:bg-sky-900/30">
      <p className="text-sm font-semibold text-sky-900 dark:text-sky-200">
        ℹ️ No se detectó voz norteamericana (en-US / en-CA)
      </p>
      <p className="mt-1 text-xs leading-relaxed text-sky-900/90 dark:text-sky-200/90">
        El curso entrena inglés de EE.UU. y Canadá (CELPIP / IELTS GT), pero este dispositivo solo tiene otra variante de
        inglés instalada. Instala una voz <b>English (United States)</b> o <b>English (Canada)</b> para practicar con el
        acento objetivo.
      </p>
    </div>
  )
}
