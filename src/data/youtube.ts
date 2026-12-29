import type { NivelCurso } from '../types'

export interface SugerenciaYoutube {
  etiqueta: string
  busqueda: string
}

// Qué buscar exactamente en YouTube para complementar cada uno de los 48 temas (en inglés americano).
const YOUTUBE_A1: Record<number, SugerenciaYoutube[]> = {
  1: [
    { etiqueta: 'Gramática · Verbo to be (am/is/are)', busqueda: 'verb to be am is are English grammar beginner' },
    { etiqueta: 'Conversación · Saludos y presentaciones', busqueda: 'English greetings and introductions American English slow' }
  ],
  2: [
    { etiqueta: 'Pronunciación · Números (13 vs 30)', busqueda: 'English numbers 1 to 100 pronunciation 13 vs 30 American' },
    { etiqueta: 'Conversación · Edad y teléfono', busqueda: 'saying phone numbers and age in English A1 listening' }
  ],
  3: [
    { etiqueta: 'Gramática · Where are you from? / países', busqueda: 'countries nationalities where are you from English A1' },
    { etiqueta: 'Conversación · Idiomas y origen', busqueda: 'talking about countries and nationalities American English dialogue' }
  ],
  4: [
    { etiqueta: 'Gramática · Posesivos (my, your, his, her)', busqueda: 'possessive adjectives and possessive s English grammar A1' },
    { etiqueta: 'Conversación · Hablar de tu familia', busqueda: 'talking about family members English A1 listening American' }
  ],
  5: [
    { etiqueta: 'Vocabulario · Describir personas', busqueda: 'describing people appearance and personality English A1' },
    { etiqueta: 'Listening · Descripciones en contexto', busqueda: 'describing people listening practice A1 American English' }
  ],
  6: [
    { etiqueta: 'Gramática · What do you do? / trabajos', busqueda: 'jobs and occupations what do you do English A1' },
    { etiqueta: 'Conversación · Profesiones', busqueda: 'talking about jobs and work American English beginner' }
  ],
  7: [
    { etiqueta: 'Pronunciación · Fechas, meses y ordinales', busqueda: 'how to say dates ordinal numbers American English' },
    { etiqueta: 'Conversación · Cumpleaños y estaciones', busqueda: 'days months seasons birthdays English A1 listening' }
  ],
  8: [
    { etiqueta: 'Vocabulario · Cómo decir la hora', busqueda: 'telling time in American English quarter past half past' },
    { etiqueta: 'Gramática · Adverbios de frecuencia', busqueda: 'adverbs of frequency always usually never English A1' }
  ],
  9: [
    { etiqueta: 'Gramática · Present Simple (rutinas)', busqueda: 'present simple daily routine English grammar A1' },
    { etiqueta: 'Listening · Rutina diaria real', busqueda: 'my daily routine American English listening A1 slow' }
  ],
  10: [
    { etiqueta: 'Gramática · There is / There are', busqueda: 'there is there are prepositions of place English A1' },
    { etiqueta: 'Vocabulario · Partes de la casa', busqueda: 'rooms and furniture in the house American English' }
  ],
  11: [
    { etiqueta: 'Gramática · This, that, these, those', busqueda: 'this that these those demonstratives English grammar A1' },
    { etiqueta: 'Vocabulario · Objetos cotidianos y colores', busqueda: 'everyday objects and colors American English vocabulary' }
  ],
  12: [
    { etiqueta: 'Gramática · Present Continuous (-ing)', busqueda: 'present continuous tense what are you wearing English A1' },
    { etiqueta: 'Conversación · Ropa y tiendas', busqueda: 'clothes vocabulary American English shopping dialogue' }
  ],
  13: [
    { etiqueta: 'Gramática · Some / any / contables', busqueda: 'countable uncountable nouns some any English grammar A1' },
    { etiqueta: 'Vocabulario · Comida y bebidas', busqueda: 'food and drinks vocabulary American English pronunciation' }
  ],
  14: [
    { etiqueta: 'Gramática · Would like / pedir comida', busqueda: 'ordering food in a restaurant would like American English' },
    { etiqueta: 'Conversación · En el restaurante (real)', busqueda: 'at the restaurant English conversation American slow' }
  ],
  15: [
    { etiqueta: 'Gramática · How much / How many', busqueda: 'how much how many prices shopping English A1' },
    { etiqueta: 'Conversación · De compras en tienda', busqueda: 'shopping for clothes prices dialogue American English' }
  ],
  16: [
    { etiqueta: 'Gramática · Can / can\'t + lugares', busqueda: 'can cant modal verb places in the city English A1' },
    { etiqueta: 'Vocabulario · Lugares de la ciudad', busqueda: 'places in town American English vocabulary listening' }
  ],
  17: [
    { etiqueta: 'Conversación · Pedir y dar direcciones', busqueda: 'asking for and giving directions American English A1' },
    { etiqueta: 'Vocabulario · Transporte en ciudad', busqueda: 'public transportation bus subway American English dialogue' }
  ],
  18: [
    { etiqueta: 'Gramática · Comparativos básicos y clima', busqueda: 'weather vocabulary and basic comparatives English A1' },
    { etiqueta: 'Conversación · Hablar del clima', busqueda: 'talking about the weather American English small talk' }
  ],
  19: [
    { etiqueta: 'Gramática · Síntomas con have / should', busqueda: 'at the doctor health symptoms have a headache American English' },
    { etiqueta: 'Conversación · En el médico', busqueda: 'going to the doctor English dialogue A1 American' }
  ],
  20: [
    { etiqueta: 'Gramática · Like / love / hate + -ing', busqueda: 'like love hate verb ing hobbies English grammar A1' },
    { etiqueta: 'Conversación · Tiempo libre y hobbies', busqueda: 'talking about hobbies and free time American English A1' }
  ],
  21: [
    { etiqueta: 'Gramática · Conectores (because, so, but)', busqueda: 'conjunctions because so and but English grammar A1' },
    { etiqueta: 'Conversación · Vida universitaria', busqueda: 'university college student life English listening A1' }
  ],
  22: [
    { etiqueta: 'Gramática · Past Simple (verbos regulares)', busqueda: 'past simple regular verbs ed pronunciation American English' },
    { etiqueta: 'Vocabulario · Tecnología cotidiana', busqueda: 'technology smartphone computer vocabulary English A1' }
  ],
  23: [
    { etiqueta: 'Gramática · Past Simple (irregulares)', busqueda: 'past simple irregular verbs English grammar A1 A2' },
    { etiqueta: 'Conversación · Aeropuerto y viajes', busqueda: 'at the airport travel conversation American English' }
  ],
  24: [
    { etiqueta: 'Gramática · Be going to (planes futuros)', busqueda: 'be going to future plans English grammar A1' },
    { etiqueta: 'Conversación · Metas y planes', busqueda: 'talking about future plans American English A1 listening' }
  ]
}

const YOUTUBE_A2: Record<number, SugerenciaYoutube[]> = {
  1: [
    { etiqueta: 'Gramática · Past Simple (did / didn\'t)', busqueda: 'past simple questions did didnt American English A2' },
    { etiqueta: 'Conversación · ¿Cómo te fue el fin de semana?', busqueda: 'how was your weekend English conversation American A2' }
  ],
  2: [
    { etiqueta: 'Gramática · Was / were y ago', busqueda: 'was were and ago past simple English grammar A2' },
    { etiqueta: 'Listening · Infancia y recuerdos', busqueda: 'talking about childhood memories English listening A2' }
  ],
  3: [
    { etiqueta: 'Pronunciación · Verbos irregulares en pasado', busqueda: 'common irregular verbs pronunciation American English' },
    { etiqueta: 'Conversación · Contar un viaje', busqueda: 'talking about a past trip vacation English A2 American' }
  ],
  4: [
    { etiqueta: 'Gramática · Past Continuous', busqueda: 'past continuous tense was were ing English grammar A2' },
    { etiqueta: 'Listening · Imprevistos y accidentes', busqueda: 'describing what happened accident story English A2' }
  ],
  5: [
    { etiqueta: 'Gramática · When vs While (pasados)', busqueda: 'past simple vs past continuous when while English A2' },
    { etiqueta: 'Speaking · Contar una anécdota', busqueda: 'how to tell a story in past tense American English' }
  ],
  6: [
    { etiqueta: 'Gramática · Conectores (first, then, finally)', busqueda: 'sequence words first then after that finally English A2' },
    { etiqueta: 'Conversación · Celebraciones y eventos', busqueda: 'talking about celebrations and parties English A2 listening' }
  ],
  7: [
    { etiqueta: 'Gramática · Comparativos y superlativos', busqueda: 'comparatives and superlatives English grammar A2 American' },
    { etiqueta: 'Conversación · Alquilar un departamento', busqueda: 'renting an apartment in the US Canada English dialogue' }
  ],
  8: [
    { etiqueta: 'Gramática · Have to / need to / must', busqueda: 'have to need to must obligation English grammar A2' },
    { etiqueta: 'Conversación · Llamar por reparaciones', busqueda: 'reporting apartment maintenance repair English conversation' }
  ],
  9: [
    { etiqueta: 'Gramática · Should / shouldn\'t / could', busqueda: 'should shouldnt could giving advice English grammar A2' },
    { etiqueta: 'Conversación · Cita médica en EE.UU./Canadá', busqueda: 'doctor appointment symptoms American English A2 dialogue' }
  ],
  10: [
    { etiqueta: 'Gramática · Much, many, enough, too much', busqueda: 'much many a lot of enough too much English grammar A2' },
    { etiqueta: 'Conversación · Banco y gastos diarios', busqueda: 'banking money budget conversation American English A2' }
  ],
  11: [
    { etiqueta: 'Gramática · Can / could (habilidades)', busqueda: 'can could skills and abilities English grammar A2' },
    { etiqueta: 'Speaking · Entrevista de trabajo básica', busqueda: 'tell me about yourself job interview American English A2' }
  ],
  12: [
    { etiqueta: 'Gramática · Gerundios vs infinitivos', busqueda: 'gerunds and infinitives common verbs English grammar A2' },
    { etiqueta: 'Listening · Estudios y aprendizaje', busqueda: 'talking about university studies goals American English A2' }
  ],
  13: [
    { etiqueta: 'Gramática · Present Perfect (base)', busqueda: 'present perfect tense have has past participle American English' },
    { etiqueta: 'Conversación · Experiencias de vida', busqueda: 'talking about life experiences present perfect English A2' }
  ],
  14: [
    { etiqueta: 'Gramática · Ever, never, been vs gone', busqueda: 'present perfect ever never been vs gone English A2' },
    { etiqueta: 'Conversación · Have you ever...?', busqueda: 'have you ever travel conversation American English A2' }
  ],
  15: [
    { etiqueta: 'Gramática · Just, already, yet', busqueda: 'present perfect just already yet American English A2' },
    { etiqueta: 'Conversación · Novedades y pendientes', busqueda: 'already yet just daily conversation American English' }
  ],
  16: [
    { etiqueta: 'Gramática · For vs Since (duración)', busqueda: 'present perfect for and since how long English grammar A2' },
    { etiqueta: 'Conversación · Amistades y relaciones', busqueda: 'talking about friends relationships American English A2' }
  ],
  17: [
    { etiqueta: 'Gramática · Present Perfect vs Past Simple', busqueda: 'present perfect vs past simple clear difference American English' },
    { etiqueta: 'Conversación · Problemas técnicos / soporte', busqueda: 'tech support computer problem English dialogue A2' }
  ],
  18: [
    { etiqueta: 'Speaking · Dar opiniones y recomendar', busqueda: 'giving opinions recommending movies American English A2' },
    { etiqueta: 'Listening · Cine, series y música', busqueda: 'talking about movies and TV shows American English A2' }
  ],
  19: [
    { etiqueta: 'Gramática · Going to vs Present Continuous futuro', busqueda: 'going to vs present continuous for future plans English A2' },
    { etiqueta: 'Conversación · Organizar planes', busqueda: 'making plans with friends American English dialogue' }
  ],
  20: [
    { etiqueta: 'Gramática · Will, won\'t, might', busqueda: 'will wont might predictions decisions English grammar A2' },
    { etiqueta: 'Conversación · Predicciones y futuro', busqueda: 'talking about future predictions American English A2' }
  ],
  21: [
    { etiqueta: 'Gramática · Primer condicional (If... will)', busqueda: 'first conditional English grammar A2 examples American' },
    { etiqueta: 'Conversación · Problemas y soluciones', busqueda: 'solving everyday problems English conversation A2' }
  ],
  22: [
    { etiqueta: 'Gramática · Peticiones corteses (Could/Would you)', busqueda: 'polite requests could you would you mind American English' },
    { etiqueta: 'Conversación · Reclamos y atención al cliente', busqueda: 'customer service complaint return item American English' }
  ],
  23: [
    { etiqueta: 'Gramática · Preguntas indirectas (Could you tell me...)', busqueda: 'indirect questions polite English grammar A2 B1 American' },
    { etiqueta: 'Cultura · Vida cotidiana en EE.UU. y Canadá', busqueda: 'everyday life in the US and Canada English phrases' }
  ],
  24: [
    { etiqueta: 'Repaso · Integrar tiempos verbales (A1–A2)', busqueda: 'English verb tenses review past present future A2' },
    { etiqueta: 'Speaking · Metas personales y profesionales', busqueda: 'talking about personal and career goals American English' }
  ]
}

export function sugerenciasYoutubeDe(tema: number, nivel: NivelCurso = 'A1'): SugerenciaYoutube[] {
  return (nivel === 'A2' ? YOUTUBE_A2 : YOUTUBE_A1)[tema] ?? []
}

export function urlYoutube(busqueda: string): string {
  return `https://www.youtube.com/results?search_query=${encodeURIComponent(busqueda)}`
}
