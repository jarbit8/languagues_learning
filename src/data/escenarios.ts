import type { NivelCurso } from '../types'

// Escenarios de speaking por tema y nivel.
// 1 = Conversación guiada con IA · 2 = Roleplay con tu mamá / práctica extra · 3 = Examen del tema.
export const escenariosA1: Record<number, string[]> = {
  1: [
    'presentarte con tu nombre y saludar con cortesía a un compañero nuevo',
    'despedirte de alguien que acabas de conocer y desearle un buen día',
    'presentarte y despedirte con cortesía en una situación formal'
  ],
  2: [
    'decir tu edad y dar tu número de teléfono para una ficha de inscripción',
    'preguntarle a otra persona su edad y su teléfono para apuntarlos',
    'dar y pedir edades y números de teléfono en una recepción'
  ],
  3: [
    'contar de dónde eres, tu nacionalidad y qué idiomas hablas',
    'preguntarle a alguien de qué país es y en qué ciudad vive',
    'explicar de qué país eres, dónde vives y qué idiomas hablas a un desconocido'
  ],
  4: [
    'hablar de tu familia mostrando una foto a un amigo',
    'preguntarle a un amigo por sus hermanos y sus padres',
    'presentar a toda tu familia a alguien que no la conoce'
  ],
  5: [
    'describir cómo es físicamente y de personalidad un familiar o amigo',
    'describir a alguien para que otra persona lo reconozca entre varios',
    'describir a tres personas distintas por físico y personalidad'
  ],
  6: [
    'hablar de tu profesión o estudios en una charla informal',
    'preguntarle a alguien en qué trabaja y dónde está su oficina',
    'explicar en qué trabaja cada persona de tu familia y dónde'
  ],
  7: [
    'acordar el día y la fecha de una reunión',
    'contar en qué mes es tu cumpleaños y qué estación te gusta más',
    'organizar el calendario de una semana entera con días y meses'
  ],
  8: [
    'preguntar y decir la hora, y con qué frecuencia haces algo',
    'quedar con alguien a una hora y decir si sueles llegar puntual',
    'quedar a una hora concreta y explicar tus horarios habituales'
  ],
  9: [
    'contar tu rutina diaria a un amigo',
    'preguntarle a alguien a qué hora se levanta y qué hace por la tarde',
    'contar tu rutina completa, de la mañana a la noche'
  ],
  10: [
    'describir tu casa a alguien que la va a visitar',
    'decir dónde están los muebles de una habitación',
    'describir tu casa habitación por habitación a alguien que la busca'
  ],
  11: [
    'describir los objetos de tu mochila y sus colores',
    'reclamar un objeto perdido describiendo cómo es y qué hay dentro',
    'describir todos los objetos que llevas encima y sus colores'
  ],
  12: [
    'comprar ropa en una tienda describiendo lo que buscas',
    'decir qué ropa llevas hoy y cuál te pones según el clima',
    'comprar la ropa de una estación entera explicando tallas y precios'
  ],
  13: [
    'decir qué comes normalmente y qué hay en tu cocina',
    'contar qué desayunas, qué almuerzas y qué no te gusta comer',
    'explicar qué comes en un día normal y qué hay en tu cocina'
  ],
  14: [
    'pedir de comer y beber en un restaurante',
    'reservar una mesa por teléfono y preguntar por el menú',
    'pedir una comida completa en un restaurante y pagar la cuenta'
  ],
  15: [
    'comprar algo en el mercado y preguntar el precio',
    'pagar en el supermercado y preguntar si hay descuento',
    'hacer la compra de la semana preguntando precios y formas de pago'
  ],
  16: [
    'recomendar lugares de tu ciudad a un turista',
    'preguntar si un museo está abierto y qué se puede visitar cerca',
    'explicarle a un turista qué visitar en tu ciudad y cuándo abre'
  ],
  17: [
    'dar indicaciones para llegar a un lugar',
    'preguntar cómo llegar a la estación y en qué transporte',
    'dar indicaciones completas para ir de un lugar a otro'
  ],
  18: [
    'comparar el clima de tu ciudad con el de otro país según la estación',
    'contar qué tiempo hace hoy y qué planes tienes si llueve',
    'comparar el clima de dos lugares en dos estaciones distintas'
  ],
  19: [
    'explicar un síntoma en la farmacia',
    'contarle al médico qué te duele y desde cuándo',
    'explicar tus síntomas al médico y entender lo que te dice'
  ],
  20: [
    'proponerle a un amigo un plan según sus hobbies',
    'contar qué haces en tu tiempo libre y qué deporte practicas',
    'proponer un plan de fin de semana según los gustos de cada uno'
  ],
  21: [
    'hablar de tu carrera (Ciencia de la Computación) y por qué la elegiste',
    'contar cómo estudias para un examen y qué materia se te hace difícil',
    'explicar tu carrera, tus materias y cómo te preparas para un examen'
  ],
  22: [
    'contarle a alguien un problema técnico con tu celular',
    'explicar cómo resolviste un problema con internet o una contraseña',
    'contar un problema técnico y cómo lo resolviste paso a paso'
  ],
  23: [
    'hacer el check-in en un hotel contando un viaje',
    'contar un viaje que hiciste el año pasado y qué compraste',
    'contar un viaje entero: el vuelo, el hotel y lo que compraste'
  ],
  24: [
    'contar tu plan de vivir en EE.UU. o Canadá y tus metas a futuro',
    'hablar de lo que vas a hacer el próximo año y de tu sueño',
    'explicar tus planes y tus metas para los próximos años'
  ]
}

export const escenariosA2: Record<number, string[]> = {
  1: [
    'contarle a un amigo qué hiciste el fin de semana pasado y preguntarle por el suyo',
    'intercambiar historias de sábado y domingo con un familiar comparando planes',
    'narrar con detalle tu último fin de semana respondiendo preguntas de seguimiento'
  ],
  2: [
    'contar recuerdos de tu infancia, tu colegio y qué te gustaba hacer hace años',
    'comparar cómo era tu barrio de niño con cómo es ahora usando was/were y ago',
    'responder preguntas sobre tu infancia, tu mejor amigo de niño y un recuerdo especial'
  ],
  3: [
    'narrar una excursión o viaje reciente usando verbos irregulares en pasado',
    'contar un viaje donde algo salió distinto a lo planeado y cómo lo resolviste',
    'relatar un viaje completo: salida, transporte, comidas, lugares y regreso'
  ],
  4: [
    'explicar un pequeño imprevisto o accidente doméstico diciendo qué estabas haciendo',
    'contar una situación inesperada en la calle o el transporte describiendo la escena',
    'relatar un imprevisto reciente a un encargado usando Past Continuous'
  ],
  5: [
    'contar una anécdota divertida o sorprendente combinando when y while',
    'intercambiar una anécdota personal explicando cómo te sentiste en ese momento',
    'narrar una anécdota completa contrastando lo que pasaba y lo que interrumpió'
  ],
  6: [
    'narrar una celebración familiar o cumpleaños usando first, then, after that y finally',
    'contar un acontecimiento importante de tu último año en orden cronológico',
    'relatar una fiesta o evento especial de principio a fin con conectores claros'
  ],
  7: [
    'comparar dos departamentos en alquiler por precio, ubicación, tamaño y luz',
    'hablar con un propietario para comparar habitaciones y decidir cuál alquilar',
    'justificar qué departamento o casa conviene más usando comparativos y superlativos'
  ],
  8: [
    'llamar a mantenimiento o a un técnico para reportar una avería en casa',
    'coordinar una reparación en casa explicando qué hay que arreglar y cuándo',
    'explicar un problema de servicios del hogar y acordar soluciones con need to/have to'
  ],
  9: [
    'explicar tus síntomas en una consulta médica y preguntar qué deberías hacer',
    'darle consejos de salud y descanso a un amigo que está agotado o resfriado',
    'sostener una cita médica completa pidiendo y siguiendo recomendaciones con should/could'
  ],
  10: [
    'hablar de tu presupuesto mensual y en qué gastas demasiado o suficiente',
    'organizar una compra o salida cuidando el dinero con much, many, enough y too much',
    'explicar cómo administras tus gastos cotidianos en una conversación práctica'
  ],
  11: [
    'presentarte en una entrevista de trabajo junior destacando tus habilidades',
    'practicar preguntas típicas de entrevista sobre experiencia y fortalezas',
    'realizar una mini entrevista laboral demostrando lo que puedes y sabes hacer'
  ],
  12: [
    'hablar de tu carrera universitaria, tus proyectos y qué disfrutas o evitas estudiar',
    'conversar con un compañero sobre hábitos de estudio usando infinitivos y gerundios',
    'explicar tu rutina universitaria y tus planes académicos a un asesor'
  ],
  13: [
    'contar experiencias personales que has vivido (sin decir fecha exacta) con Present Perfect',
    'descubrir qué experiencias comparten tú y tu compañero de práctica',
    'hablar de logros y experiencias memorables de tu vida en Present Perfect'
  ],
  14: [
    'preguntar y responder sobre ciudades o países que has visitado usando ever, never, been y gone',
    'comparar lugares visitados y lugares a los que todavía nunca has ido',
    'mantener una charla sobre viajes realizados distinguiendo been y gone'
  ],
  15: [
    'ponerte al día con un amigo contando novedades recientes con just, already y yet',
    'revisar una lista de tareas del día diciendo qué ya hiciste y qué falta',
    'comunicar avances y tareas pendientes de un proyecto usando just, already y yet'
  ],
  16: [
    'hablar de tus amistades y relaciones diciendo hace cuánto los conoces con for y since',
    'contar desde cuándo vives en tu ciudad y desde cuándo estudias inglés',
    'describir tus vínculos importantes expresando duración exacta con for y since'
  ],
  17: [
    'explicar un fallo en tu laptop o celular diciendo qué has probado y qué pasó ayer',
    'ayudar a alguien con un problema de Wi-Fi o cuenta contrastando Present Perfect y Past Simple',
    'reportar una incidencia tecnológica alternando Present Perfect y Past Simple correctamente'
  ],
  18: [
    'recomendar una película, serie o videojuego dando dos razones y usando conectores',
    'debatir qué ver esta noche comparando géneros y gustos personales',
    'expresar tu opinión sobre una película o evento cultural justificando tu postura'
  ],
  19: [
    'organizar una salida de fin de semana coordinando horarios con going to y presente continuo',
    'confirmar compromisos de la próxima semana y reprogramar una cita',
    'planificar un día completo de actividades con alguien acordando hora y lugar'
  ],
  20: [
    'hacer predicciones sobre tecnología y tu año que viene usando will, won\'t y might',
    'tomar decisiones espontáneas frente a imprevistos y hacer promesas rápidas con will',
    'hablar de posibilidades y planes inciertos para el próximo año con will y might'
  ],
  21: [
    'buscar soluciones a problemas cotidianos explicando consecuencias con First Conditional',
    'planear un plan B si llueve o si se retrasa el transporte usando if + will',
    'proponer alternativas prácticas para un problema laboral o de estudios con First Conditional'
  ],
  22: [
    'hacer un reclamo cortés por un pedido equivocado o producto defectuoso en una tienda',
    'llamar a atención al cliente para pedir un cambio o reembolso con could you / I\'d like',
    'resolver una situación difícil de servicio al cliente manteniendo tono educado y claro'
  ],
  23: [
    'pedir información práctica en una ciudad de EE.UU. o Canadá (transporte, banco, trámites) con preguntas indirectas',
    'preguntar horarios, requisitos y direcciones de forma cortés a un local en EE.UU. o Canadá',
    'desenvolverte en una oficina de información usando Could you tell me... y Do you know...'
  ],
  24: [
    'contar tu historia, tu presente y tus metas profesionales y de migración integrando tiempos',
    'hacer una entrevista mutua sobre pasado, logros actuales y planes a 2 años',
    'mantener una conversación completa estilo CELPIP/IELTS integrando pasado, presente, perfecto y futuro'
  ]
}

export const escenarios = escenariosA1

export function escenarioDe(tema: number, dia = 1, nivel: NivelCurso = 'A1'): string {
  const mapa = nivel === 'A2' ? escenariosA2 : escenariosA1
  const lista = mapa[tema] ?? mapa[1]
  return lista[dia - 1] ?? lista[0]
}
