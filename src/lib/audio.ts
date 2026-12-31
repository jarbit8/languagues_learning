// Web Speech API. Las voces cargan de forma asíncrona (evento voiceschanged).
let voces: SpeechSynthesisVoice[] = []

// Las voces llegan tarde, así que quien las necesite para PINTAR algo (el aviso de "no hay
// voz en inglés") tiene que enterarse cuando aparezcan, no solo al montar.
const oyentesVoces = new Set<() => void>()

export function suscribirVoces(avisar: () => void): () => void {
  oyentesVoces.add(avisar)
  return () => { oyentesVoces.delete(avisar) }
}

function cargarVoces() {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return
  voces = window.speechSynthesis.getVoices()
  for (const avisar of oyentesVoces) avisar()
}

if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
  cargarVoces()
  window.speechSynthesis.onvoiceschanged = cargarVoces
}

// Puntúa la calidad probable de una voz por su nombre: las "Online/Natural/Neural" del
// sistema suenan mucho mejor que las viejas SAPI de escritorio (David, Zira, Mark...).
export function puntuarVoz(v: SpeechSynthesisVoice): number {
  const n = v.name.toLowerCase()
  let score = 0
  if (/online|natural|neural|enhanced|premium|wavenet|plus/.test(n)) score += 10
  if (/\bsiri\b/.test(n)) score += 8 // voces de Apple, muy naturales
  if (/google/.test(n)) score += 5 // voces de Chrome, mejores que eSpeak/SAPI viejas
  if (!v.localService) score += 3 // online suele ser más natural
  if (/desktop|mobile compact|espeak|compact/.test(n)) score -= 4 // las más robóticas
  if (/david|zira|mark/.test(n)) score -= 2 // SAPI viejas de Windows
  return score
}

// Género probable de una voz por su nombre, para repartir hombre/mujer entre los 2 hablantes.
const VOZ_FEM =
  /(zira|aria|jenny|michelle|eva|emma|clara|hazel|heather|linda|susan|catherine|karen|moira|tessa|fiona|serena|samantha|\bana\b|julie|audrey|sabina|paulina|female|woman)/i
const VOZ_MASC =
  /(david|mark|guy|christopher|eric|\balex\b|daniel|fred|oliver|george|james|ryan|paul|thomas|matthew|brian|male)/i

export function generoVoz(v: SpeechSynthesisVoice): 'f' | 'm' | '?' {
  const n = v.name.toLowerCase()
  if (VOZ_FEM.test(n)) return 'f'
  if (VOZ_MASC.test(n)) return 'm'
  return '?'
}

// Prioridad estrictamente NORTEAMERICANA (EE.UU. y Canadá, meta IELTS GT / CELPIP).
// Solo si el aparato no trae en-US ni en-CA cae a otra voz `en` (y AvisoVoz avisa al usuario).
function elegirVoz(lang: string, fallback: string): SpeechSynthesisVoice | undefined {
  const norm = (s: string) => s.toLowerCase().replace('_', '-')
  const candidatas = (idiomaBuscado: string) =>
    voces.filter((v) => norm(v.lang).startsWith(norm(idiomaBuscado))).sort((a, b) => puntuarVoz(b) - puntuarVoz(a))
  return candidatas(lang)[0] ?? candidatas(fallback)[0] ?? candidatas('en')[0]
}

function elegirVozNorteamericana(): SpeechSynthesisVoice | undefined {
  const norm = (s: string) => s.toLowerCase().replace('_', '-')
  const candidatas = voces
    .filter((v) => {
      const l = norm(v.lang)
      return l.startsWith('en-us') || l.startsWith('en-ca')
    })
    .sort((a, b) => puntuarVoz(b) - puntuarVoz(a))
  return candidatas[0]
}

let velocidadGuardada = Number(localStorage.getItem('audio.rate') ?? '0.9') || 0.9

export function setVelocidad(rate: number) {
  velocidadGuardada = rate
  localStorage.setItem('audio.rate', String(rate))
}

export function getVelocidad() {
  return velocidadGuardada
}

export function detener() {
  if (typeof window !== 'undefined' && 'speechSynthesis' in window) window.speechSynthesis.cancel()
}

export function hablar(texto: string, rate = velocidadGuardada) {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return
  const u = new SpeechSynthesisUtterance(texto)
  const voz = elegirVoz('en-US', 'en-CA')
  if (voz) u.voice = voz
  u.lang = voz?.lang || 'en-US'
  u.rate = rate
  window.speechSynthesis.cancel()
  window.speechSynthesis.speak(u)
}

// Habla el modelo y ejecuta `alTerminar` justo al acabar (con temporizador de respaldo por si
// algún navegador móvil no dispara `onend`). Devuelve una función para cancelar ambos timers y
// evitar que se reproduzca un audio revocado si el componente se desmonta o cambia de frase.
export function hablarYDespues(texto: string, alTerminar: () => void, rate = velocidadGuardada): () => void {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
    alTerminar()
    return () => {}
  }
  let listo = false
  let pausaTimer: number | null = null
  const palabras = Math.max(1, texto.trim().split(/\s+/).length)
  const maxMs = Math.min(12000, Math.round((palabras / (rate * 2.1)) * 1000) + 1200)
  const cerrar = () => {
    if (listo) return
    listo = true
    clearTimeout(timer)
    pausaTimer = window.setTimeout(() => {
      pausaTimer = null
      alTerminar()
    }, 220)
  }
  const timer = window.setTimeout(cerrar, maxMs)
  const u = new SpeechSynthesisUtterance(texto)
  const voz = elegirVoz('en-US', 'en-CA')
  if (voz) u.voice = voz
  u.lang = voz?.lang || 'en-US'
  u.rate = rate
  u.onend = cerrar
  u.onerror = cerrar
  window.speechSynthesis.cancel()
  window.speechSynthesis.speak(u)
  return () => {
    listo = true
    clearTimeout(timer)
    if (pausaTimer !== null) {
      clearTimeout(pausaTimer)
      pausaTimer = null
    }
    window.speechSynthesis.cancel()
  }
}

export function estadoVoces() {
  return {
    en: !!elegirVoz('en-US', 'en-CA'),
    na: !!elegirVozNorteamericana(),
    total: voces.length
  }
}
