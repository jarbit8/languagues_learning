import type { NivelCurso } from '../types'

// Función comunicativa de cada tema (qué aprendes a hacer), por nivel.
export const funcionesA1: Record<number, string> = {
  1: 'saludar, despedirte, presentarte, ser cortés',
  2: 'contar, decir tu edad, dar tu número de teléfono',
  3: 'decir de dónde eres, tu nacionalidad y qué idiomas hablas',
  4: 'hablar de tu familia y estado civil',
  5: 'describir cómo es alguien por fuera y por dentro',
  6: 'decir en qué trabajas o estudias y preguntarlo',
  7: 'decir el día, la fecha, tu cumpleaños y las estaciones',
  8: 'decir la hora y con qué frecuencia haces cosas',
  9: 'contar lo que haces cada día',
  10: 'describir dónde vives y qué hay en tu casa',
  11: 'nombrar objetos y sus colores, señalar cosas',
  12: 'describir qué lleva puesto alguien y qué haces ahora',
  13: 'hablar de comida y de lo que hay para comer',
  14: 'pedir de comer y beber en un restaurante',
  15: 'comprar cosas, preguntar precios y cantidades',
  16: 'nombrar lugares de la ciudad y decir qué se puede hacer',
  17: 'pedir y dar direcciones, hablar de transporte',
  18: 'hablar del clima y del entorno natural',
  19: 'nombrar partes del cuerpo y decir qué te duele',
  20: 'hablar de lo que te gusta hacer en tu tiempo libre',
  21: 'hablar de tu carrera, materias y por qué estudias',
  22: 'hablar de tecnología y contar algo que pasó',
  23: 'hablar de viajes y contar experiencias pasadas',
  24: 'hablar de tus planes futuros e integrar todo lo aprendido'
}

export const funcionesA2: Record<number, string> = {
  1: 'contar qué hiciste el fin de semana y hacer preguntas en pasado',
  2: 'hablar de tu infancia, recuerdos y cuánto tiempo hace que pasó algo',
  3: 'narrar un viaje o excursión usando verbos irregulares en pasado',
  4: 'describir qué estaba ocurriendo durante un imprevisto o accidente',
  5: 'contar una anécdota contrastando acciones en curso e interrupciones',
  6: 'narrar una celebración o historia completa en orden cronológico',
  7: 'comparar departamentos, alquileres y condiciones de vivienda',
  8: 'solicitar reparaciones y explicar obligaciones con servicios del hogar',
  9: 'explicar síntomas en una cita médica y dar o recibir consejos',
  10: 'hablar de gastos, presupuesto y cantidades suficientes o excesivas',
  11: 'presentarte en una entrevista laboral y describir tus habilidades',
  12: 'explicar tus estudios universitarios, metas y hábitos de aprendizaje',
  13: 'hablar de experiencias personales con Present Perfect básico',
  14: 'preguntar por viajes y lugares visitados usando ever, never, been y gone',
  15: 'comunicar noticias y tareas recién hechas o pendientes (just, already, yet)',
  16: 'hablar de amistades y relaciones expresando duración con for y since',
  17: 'explicar un problema tecnológico contrastando Present Perfect y Past Simple',
  18: 'recomendar películas, música o series justificando tu opinión',
  19: 'organizar salidas y compromisos con going to y presente continuo futuro',
  20: 'hacer predicciones, promesas y decisiones espontáneas con will y might',
  21: 'explicar consecuencias y soluciones prácticas con primer condicional',
  22: 'hacer reclamos y pedir ayuda con cortesía en atención al cliente',
  23: 'pedir información en la vida cotidiana en Canadá con preguntas indirectas',
  24: 'integrar tiempos verbales para hablar de tus metas personales y profesionales'
}

export const funciones = funcionesA1

export const nombresBloquePorNivel: Record<NivelCurso, Record<number, string>> = {
  A1: {
    1: 'Primeros pasos (Sem 1 · 3 días)',
    2: 'Mi gente y fechas (Sem 2 · 4 días)',
    3: 'Rutina, casa y ahora (Sem 3 · 5 días)',
    4: 'Comida, compras y ciudad (Sem 4 · 5 días)',
    5: 'Clima, salud y primer pasado (Sem 5 · 5 días)',
    6: 'Viajes, futuro y cierre A1 (Sem 6)'
  },
  A2: {
    1: 'Pasado y recuerdos (Sem 7 · 4 días)',
    2: 'Anécdotas, vivienda y salud (Sem 8 · 5 días)',
    3: 'Dinero, trabajo y Present Perfect (Sem 9 · 5 días)',
    4: 'Experiencias, cultura y planes (Sem 10 · 5 días)',
    5: 'Futuro, condicional y Canadá (Sem 11 · 5 días)'
  }
}

export const nombresBloque = nombresBloquePorNivel.A1

export const gramaticaBloquePorNivel: Record<NivelCurso, Record<number, string>> = {
  A1: {
    1: 'Verbo to be, números, edad, países e idiomas (T1–T3)',
    2: 'Familia, descripciones, trabajos, fechas y años (T4–T7)',
    3: 'Hora, rutina en Present Simple, there is/are y Present Continuous (T8–T12)',
    4: 'Some/any, would like, precios, can y direcciones (T13–T17)',
    5: 'Clima, síntomas con have, like + -ing, pronombres y Past Simple base (T18–T22)',
    6: 'Past Simple irregular, going to e integración final A1 (T23–T24)'
  },
  A2: {
    1: 'Past Simple consolidado, was/were, ago, irregulares y Past Continuous (T1–T4)',
    2: 'When/while, conectores, comparativos, obligaciones y consejos (T5–T9)',
    3: 'Cuantificadores, habilidades, infinitivo/gerundio y Present Perfect (T10–T14)',
    4: 'Just/already/yet, for/since, Present Perfect vs Past y planes futuros (T15–T19)',
    5: 'Will/might, First Conditional, peticiones corteses, preguntas indirectas y cierre A2 (T20–T24)'
  }
}

export const gramaticaBloque = gramaticaBloquePorNivel.A1

export function funcionDe(tema: number, nivel: NivelCurso = 'A1'): string {
  return (nivel === 'A2' ? funcionesA2 : funcionesA1)[tema] ?? ''
}
