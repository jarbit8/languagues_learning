import type { Concepto, Ejercicio, Pregunta, PreguntaListening } from '../types'
import { todosLosVocabPacks } from '../data/packs'

export function baraja<T>(arr: T[]): T[] {
  const a = [...arr]
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1))
    ;[a[i], a[j]] = [a[j], a[i]]
  }
  return a
}

// Variantes válidas de un significado en español, para no exigir tipear el texto exacto:
// "hola (informal)" acepta "hola"; "que tengas buena tarde/noche" acepta cada rama.
// La corrección ya ignora tildes, mayúsculas y puntuación (normaliza.ts).
function variantesEs(es: string): string[] {
  const sinParentesis = es.replace(/\([^)]*\)/g, ' ').replace(/\s+/g, ' ').trim()
  const expandeBarras = (v: string): string[] => {
    const palabras = v.split(' ')
    const i = palabras.findIndex((w) => w.includes('/'))
    if (i === -1) return [v]
    return palabras[i]
      .split('/')
      .map((op) => [...palabras.slice(0, i), op, ...palabras.slice(i + 1)].join(' '))
  }
  const ramas = [es, sinParentesis].flatMap(expandeBarras)
  return [...new Set(ramas)].filter((v) => v && v !== es)
}

// Palabras que se enseñan en más de una tarjeta (en A1 o entre A1 y A2) con significados
// distintos llevan su ejemplo como contexto para no confundir al estudiante.
const TERMINOS_REPETIDOS: Set<string> = (() => {
  const vistas = new Set<string>()
  const repes = new Set<string>()
  for (const { pack } of todosLosVocabPacks)
    for (const c of pack.conceptos) {
      const k = c.texto.toLowerCase()
      if (vistas.has(k)) repes.add(k)
      vistas.add(k)
    }
  return repes
})()

export function contextoSiRepetido(concepto: Concepto): string | undefined {
  return TERMINOS_REPETIDOS.has(concepto.texto.toLowerCase()) && concepto.ejemplo ? concepto.ejemplo : undefined
}

export function preguntaSignificadoEscrito(concepto: Concepto): Pregunta {
  const contexto = contextoSiRepetido(concepto)
  return {
    tipo: 'significado_escrito',
    enunciado: `¿Qué significa "${concepto.texto}" en español?${contexto ? ` (${contexto})` : ''}`,
    audioTexto: concepto.texto,
    respuesta: concepto.es,
    aceptadas: variantesEs(concepto.es),
    palabraId: concepto.id
  }
}

// Entrenamiento libre opcional de PRODUCCIÓN ACTIVA (ES → EN) en Aprendido.
// No se usa en ningún examen oficial (todos los exámenes siguen siendo EN → ES).
export function preguntaProduccionActiva(concepto: Concepto): Pregunta {
  const texto = concepto.texto.trim()
  const aceptadas: string[] = []
  if (/^to\s+/i.test(texto)) aceptadas.push(texto.replace(/^to\s+/i, '').trim())
  return {
    tipo: 'traducir',
    enunciado: `¿Cómo se dice "${concepto.es}" en inglés?`,
    audioTexto: concepto.texto,
    respuesta: concepto.texto,
    aceptadas,
    palabraId: concepto.id,
    pista: /^to\s+/i.test(texto) ? 'verbo en inglés (con o sin "to")' : undefined
  }
}

// P0 (2026-12-20): mapeo independiente del idioma para preguntas Verdadero/Falso/No dice.
// Antes `r.startsWith('v')` interpretaba `'true'` en inglés como `'No dice'` (y en `vf` como `'Falso'`).
type CodigoVfnd = 'true' | 'false' | 'not_given'

export function normalizarCodigoVfnd(raw: string): CodigoVfnd {
  const r = raw.trim().toLowerCase()
  if (r === 'verdadero' || r === 'true' || r === 'v' || r === 't') return 'true'
  if (r === 'falso' || r === 'false' || r === 'f') return 'false'
  return 'not_given'
}

// Convierte una pregunta de listening/reading en una pregunta para el runner.
// P0 (2026-12-20): baraja las opciones de `opcion_multiple` en cada intento para evitar orden predecible.
export function preguntaDeListening(p: PreguntaListening, enIngles = false): Pregunta {
  if (p.tipo === 'vf') {
    const cod = normalizarCodigoVfnd(p.respuesta)
    const opciones = enIngles ? ['True', 'False'] : ['Verdadero', 'Falso']
    const respuesta = cod === 'true' ? opciones[0] : opciones[1]
    return {
      tipo: 'opcion_multiple',
      enunciado: p.enunciado,
      opciones,
      respuesta,
      aceptadas: []
    }
  }
  // Verdadero / Falso / No dice — el tipo insignia de IELTS: "No dice" cuando el texto no lo afirma ni lo niega.
  if (p.tipo === 'vfnd') {
    const cod = normalizarCodigoVfnd(p.respuesta)
    const opciones = enIngles ? ['True', 'False', 'Not given'] : ['Verdadero', 'Falso', 'No dice']
    const respuesta = cod === 'true' ? opciones[0] : cod === 'false' ? opciones[1] : opciones[2]
    return {
      tipo: 'opcion_multiple',
      enunciado: p.enunciado,
      opciones,
      respuesta,
      aceptadas: []
    }
  }
  return {
    tipo: p.tipo,
    enunciado: p.enunciado,
    opciones: p.tipo === 'opcion_multiple' && p.opciones ? baraja(p.opciones) : p.opciones,
    respuesta: p.respuesta,
    aceptadas: p.aceptadas ?? []
  }
}

// Convierte un ejercicio de gramática en una pregunta para el runner.
// Baraja tanto `ordenar` como `opcion_multiple` para evitar respuestas en posición predecible.
export function preguntaDeEjercicio(e: Ejercicio): Pregunta {
  const barajarOpciones = (e.tipo === 'ordenar' || e.tipo === 'opcion_multiple') && !!e.opciones
  return {
    tipo: e.tipo,
    enunciado: e.enunciado,
    audioTexto: null,
    opciones: barajarOpciones ? baraja(e.opciones!) : e.opciones,
    respuesta: e.respuesta,
    aceptadas: e.aceptadas ?? [],
    pista: e.pista
  }
}
