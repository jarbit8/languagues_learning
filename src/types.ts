// Tipos compartidos. El contenido vive en /data (JSON); Dexie solo guarda estado.

export type NivelCurso = 'A1' | 'A2' | 'B1'

export interface Concepto {
  id: string
  es: string
  texto: string
  ejemplo: string
  pron?: string
  /** Transcripción IPA norteamericana para distinguir pares como live /lɪv/ vs leave /liːv/. */
  ipa?: string
  /** En verbos (A1 refuerzo y A2+): forma en pasado simple (ej. "went"). */
  pasado?: string
  /** En verbos (A2+): participio pasado para Present Perfect (ej. "gone"). */
  participio?: string
  nota?: string
  /** Qué diría la tarjeta traducida palabra por palabra, cuando eso no es lo que significa. */
  literal?: string
  /** Cómo sale al hablar rápido: el nativo se come sonidos y no suena como el `pron` de libro. */
  rapido?: string
  /** Lo que dice un nativo en su lugar, normalmente más corto. Es para RECONOCER, no para usar. */
  tambien?: string
}

export interface VocabPack {
  tema: number
  titulo: string
  conceptos: Concepto[]
}

// --- Estado persistido (Dexie) ---

// Los escalones que ve el usuario (2026-09-09, él: "marco la palabra... las que acierte pasan
// a aprendida 1... las que falle aparecerá como fallada"). Antes eran nueva/aprendida/en_repaso/
// dominada y tenía dos problemas: «aprendida» se llamaba así una palabra que nadie te había
// preguntado todavía, y «en repaso» tapaba con la misma etiqueta la que llevas bien y la que
// fallaste ayer. El número del escalón vive en `cajaSRS` y se pinta con estrellas.
//
//   📌 marcada      caja 0 · la marcaste, aún sin examinar     → vuelve mañana
//   ❌ fallada      caja 0 · la fallaste en el último examen   → vuelve mañana
//   ⭐ aprendida     caja 1 · 1 acierto                         → +2 días
//   ⭐⭐ aprendida    caja 2 · 2 aciertos                        → +5 días
//   ⭐⭐⭐ aprendida   caja 3 · 3 aciertos                        → +12 días
//   ⭐⭐⭐⭐ aprendida  caja 4 · 4 aciertos                        → +25 días
//   ⭐⭐⭐⭐⭐ aprendida caja 5 · 5 aciertos                        → +60 días
//   🏆 dominada     6 aciertos · memoria de largo plazo verificada
export type EstadoPalabra = 'nueva' | 'marcada' | 'fallada' | 'aprendida' | 'dominada'

export interface PalabraEstado {
  id: string
  estado: EstadoPalabra
  fechaAprendida?: number
  cajaSRS: number
  proximoRepaso?: number
  aciertosSeguidos: number
  fallosTotales: number
  ultimoExamen?: number
  /** Timestamp de la última mutación (marcar, desmarcar o examinar) para sync determinista. */
  actualizado?: number
  /** Borrado lógico (tombstone) cuando el usuario desmarca una palabra, evitando resurrección en sync. */
  descartada?: boolean
  /** Medianoche local del último ascenso de caja SRS: evita subir 2 cajas el mismo día. */
  ultimoAscensoDia?: number
}

// --- Gramática (packs en /data/gramatica) ---

export type TipoEjercicio = 'hueco' | 'opcion_multiple' | 'ordenar' | 'corregir_error' | 'traducir'

export interface Ejercicio {
  tipo: TipoEjercicio
  enunciado: string
  opciones?: string[]
  respuesta: string
  aceptadas?: string[]
  pista?: string
}

// Un tema son DOS días de estudio y la gramática se veía entera el primero (2026-09-07, él:
// "la gramática voy a verla en 2 días también"). Cada día se queda con una mitad de la regla
// y con parte de los ejemplos y ejercicios, que se señalan por ÍNDICE en los arreglos del
// pack: duplicarlos descuadraría el examen de tema, el de bloque y el final, que cuentan
// `pack.ejercicios`. `pronunciacion` y `trampa` son opcionales: sin ellas se hereda la del pack.
export interface DiaGramatica {
  titulo: string
  regla: string
  pronunciacion?: string
  trampa?: string
  ejemplos: number[]
  ejercicios: number[]
}

export interface GramaticaPack {
  tema: number
  titulo: string
  regla: string
  pronunciacion: string
  trampa: string
  ejemplos: { frase: string; traduccion: string; comoSeLee?: string }[]
  ejercicios: Ejercicio[]
  /** Ejercicios inéditos reservados a exámenes (tema, bloque y final) para evitar memorización. */
  ejerciciosExamen?: Ejercicio[]
  /** Sin esto la lección se enseña entera de una vez, como hasta ahora. */
  dias?: DiaGramatica[]
}

// --- Pregunta unificada (examen diario, de tema, ejercicios de gramática) ---

export type TipoPregunta =
  // Vocabulario: un solo tipo desde el 2026-08-30 (ver preguntas.ts). Se fueron
  // 'audio_escribir' y 'es_a_en', que ya no los produce nadie.
  | 'significado_escrito'
  | 'opcion_multiple'
  | 'hueco'
  | 'ordenar'
  | 'corregir_error'
  | 'traducir'
  | 'completar_dato'
  | 'anota_la_hora'
  | 'formulario'
  // Dictado de deletreo: el enunciado no dice nada, el material es el audio.
  | 'deletreo'

export interface Pregunta {
  tipo: TipoPregunta
  enunciado: string
  audioTexto?: string | null
  opciones?: string[]
  respuesta: string
  aceptadas?: string[]
  palabraId?: string
  pista?: string
  /** Solo en 'deletreo': la frase que envuelve al deletreo, con {} en su sitio. */
  frase?: string
}

// --- Listening (packs en /data/listening) ---

export interface LineaDialogo {
  hablante: string
  texto: string
}

export type TipoPreguntaListening = 'opcion_multiple' | 'vf' | 'vfnd' | 'completar_dato' | 'anota_la_hora'

export interface PreguntaListening {
  tipo: TipoPreguntaListening
  enunciado: string
  opciones?: string[]
  respuesta: string
  aceptadas?: string[]
}

export interface DialogoListening {
  titulo: string
  lineas: LineaDialogo[]
  preguntas: PreguntaListening[]
}

export interface ListeningPack {
  tema: number
  dialogos: DialogoListening[]
}

// Un diálogo ya "aplanado" con su tema, para pantallas que listan varios juntos.
export type DialogoConTema = DialogoListening & { tema: number }

export type EstadoTema = 'bloqueado' | 'en_curso' | 'aprobado'

// Cronograma del nivel. Es una GUÍA, no una puerta: dice qué tema tocaría hoy según el
// plan y si vas al día, pero no desbloquea ni bloquea nada — eso lo sigue decidiendo el
// examen de tema (regla 1: se avanza por dominio). Sin plan, la app funciona igual que antes.
// Un parón: días de calendario en los que NO se avanza (semana de exámenes, viaje...).
// El plan no cuenta esos días, así que todo lo que venga después se corre solo.
export interface PausaPlan {
  desde: number
  hasta: number
  motivo?: string
  /** La puso el cronograma cuando aún colocaba pausas solo. Ya no se genera ninguna; queda
   *  para reconocer y borrar las que dejó ese sistema al fijar la fecha de inicio. */
  auto?: boolean
}

export interface PlanEstudio {
  id: string
  fechaInicio: number
  diasPorTema: number
  /** Sábados y domingos dedicados solo a repaso de vocabulario (no avanzan tema ni bloque). */
  findesSoloVocab?: boolean
  /** En modo intensivo, el examen de bloque se rinde integrado en el día del último tema. */
  bloqueEnDiaTema?: boolean
  pausas?: PausaPlan[]
  /** Versión del esquema de calendario (2 = 10 sem: 28 dic → 7 mar, 5 bloques por nivel). */
  versionPlan?: number
  /** Cuándo se guardó por última vez. Lo usa la sincronización para decidir qué copia gana:
   *  el cronograma es una sola fila que se edita a mano, así que aquí sí manda la más reciente. */
  actualizado?: number
}

export interface NotasBloque {
  vocab?: number
  gramatica?: number
  listening?: number
  reading?: number
  writing?: number
  speaking?: number
}

export interface ProgresoTema {
  /** En A1 es número (1..24) para compatibilidad exacta con datos previos; en A2+ es 'A2:1'..'A2:24'. */
  temaId: number | string
  nivel?: NivelCurso
  estado: EstadoTema
  notaExamenTema?: number
  intentos: number
  gramaticaCompletada?: boolean
  /** Notas exactas del último intento completo (o del intento aprobatorio). Nunca mezcla intentos. */
  notas?: NotasBloque
  /** Mejor nota histórica por sección (solo informativa; jamás se usa para decidir aprobación). */
  mejorNotas?: NotasBloque
  /** Notas exactas del intento único con el que se aprobó el tema. */
  notasAprobacion?: NotasBloque
  attemptId?: string
  ultimaFecha?: number
  // Actividades del tema ya hechas, como claves 'modulo:n' (ver lib/avance.ts). Es una lista
  // y no un puñado de booleanos porque cada módulo tiene un número distinto de piezas y ese
  // número cambia con el contenido: así el avance se calcula contra lo que hay hoy en /data.
  hechos?: string[]
}

// --- Bloques y nivel ---


export interface ProgresoBloque {
  /** En A1 es número (1..5); en A2+ es 'A2:1'..'A2:5'. */
  bloqueId: number | string
  nivel?: NivelCurso
  estado: EstadoTema
  /** Notas exactas del último intento completo (o del intento aprobatorio). Nunca mezcla intentos. */
  notas?: NotasBloque
  /** Mejor nota histórica por sección (solo informativa; jamás se usa para decidir aprobación). */
  mejorNotas?: NotasBloque
  /** Notas exactas del intento único con el que se aprobó el bloque. */
  notasAprobacion?: NotasBloque
  attemptId?: string
  ultimaFecha?: number
  /** Versión de distribución de bloques (2 = 5 bloques de 4+5+5+5+5). */
  versionBloques?: number
  intentos: number
}

export interface ProgresoNivel {
  id: string
  estado: EstadoTema
  notaVocab?: number
  notaGramatica?: number
  notaHabilidades?: number
  notasHab?: { listening?: number; reading?: number; writing?: number; speaking?: number }
  /** Mejor marca histórica por sección (informativa). */
  mejorNotas?: NotasBloque
  attemptId?: string
  ultimaFecha?: number
  intentos: number
}

export type TipoExamenHistorial = 'tema' | 'bloque' | 'final'

export interface HistorialExamen {
  id?: number
  tipo: TipoExamenHistorial
  ref: number | string
  fecha: number
  nota: number
  aprobado: boolean
  /** Identificador único de intento para deduplicación exacta en sincronización. */
  attemptId?: string
}

// --- Reading (packs en /data/reading) ---

// Misma forma que PreguntaListening: los packs de reading llevan desde siempre preguntas
// `completar_dato` con `aceptadas`, pero el tipo no las declaraba y los cuatro sitios que
// rearmaban la pregunta a mano se dejaban `aceptadas` fuera, asi que la correccion solo
// admitia la cadena exacta.
export interface PreguntaReading {
  tipo: TipoPreguntaListening
  enunciado: string
  opciones?: string[]
  respuesta: string
  aceptadas?: string[]
}

// `lineas` solo lo llevan los textos que SON una conversacion (2026-09-08, el: "si es una
// conversacion que sea en parrafos, no seguido, que confunde y no sabes quien esta hablando").
// El parrafo corrido se mantiene en `texto` porque de el viven los verificadores y la hoja
// impresa; `lineas` es el mismo texto partido por turnos y verificar-packs comprueba que
// unirlas devuelve `texto` exacto, para que no puedan separarse.
export interface TextoReading {
  titulo: string
  texto: string
  lineas?: LineaDialogo[]
  preguntas: PreguntaReading[]
}

export interface ReadingPack {
  tema: number
  textos: TextoReading[]
}

// --- Pronunciación (packs en /data/pronunciacion) ---

export interface EjemploPron {
  palabra: string
  pron: string
  es: string
}

export interface ParMinimo {
  a: { palabra: string; es: string }
  b: { palabra: string; es: string }
}

// Marca de "ya lo practiqué" por grupo de pronunciación. NO es una nota ni una puerta:
// el módulo es entrenamiento libre y transversal. Solo sirve para no repetir siempre los
// mismos grupos de arriba cuando son 23 y se repasan a lo largo de meses.
export interface PracticaPron {
  id: string
  fecha: string
  // Resultado del entrenador de oído: un dato, se guarda solo.
  ultimoPct?: number
  // Lo marca el USUARIO cuando decide que ya lo tiene claro, igual que "Aprendida ✓" en
  // vocabulario (regla de producto 2). Abrir el grupo o escuchar un audio NO lo marca:
  // eso solo decía que entraste, no que lo entendiste.
  claro?: boolean
}

export interface GrupoPron {
  id: string
  titulo: string
  dificultad: string
  explicacion: string
  truco: string
  ejemplos: EjemploPron[]
  pares: ParMinimo[]
  // Con qué palabras salta este consejo en la tarjeta de vocabulario, y en qué orden se
  // prueban los grupos (gana el número más bajo). Solo lo llevan los grupos detectables
  // desde la escritura de la palabra; los demás (ritmo, entonación, schwa…) no.
  patron?: string
  prioridad?: number
}

export interface PronPack {
  grupos: GrupoPron[]
}

// --- Rúbrica de examen (pack en /data/rubrica) ---

// Las palabras con las que está ESCRITA una pregunta, no las del temario. Desde el tema 9 los
// enunciados de reading van en inglés y se apoyan en este juego cerrado. Es una chuleta, no un
// pack de vocabulario: no entra al SRS ni se marca "aprendida" (la nota de producto 2 habla de
// las palabras que el usuario decide aprender; esto es material de consulta, como Pronunciación).
export interface PalabraRubrica {
  texto: string
  es: string
  pron: string
  ejemplo: string
  /** Si ya tiene tarjeta de vocabulario, en qué tema. Sin esto, es palabra solo de rúbrica. */
  tema?: number
}

export interface GrupoRubrica {
  titulo: string
  palabras: PalabraRubrica[]
}

export interface RubricaPack {
  titulo: string
  nota: string
  grupos: GrupoRubrica[]
}

// --- Expresiones (pack en /data/expresiones) ---
//
// Frases que no se pueden traducir palabra por palabra. Transversales al nivel, como la
// rúbrica y la pronunciación: `tema` dice desde cuándo se tiene el vocabulario para usarlas,
// no en qué tema se enseñan.

export type NivelExpresion = 'A1' | 'A2' | 'B1' | 'B2'

export interface Expresion {
  texto: string
  /** Nivel CEFR real de la frase. Casi ninguna es A1: se etiqueta para no aparentar que sí. */
  nivel: NivelExpresion
  es: string
  /** La traducción palabra por palabra, la que NO significa. Es el contenido de la ficha. */
  literal: string
  pron: string
  ejemplo: string
  tema: number
}

export interface GrupoExpresiones {
  titulo: string
  nota: string
  expresiones: Expresion[]
}

export interface ExpresionesPack {
  titulo: string
  nota: string
  grupos: GrupoExpresiones[]
}

// --- Abreviaciones (pack en /data/abreviaciones) ---
// No son palabras nuevas: son las de siempre encogidas. Van aparte del vocabulario porque
// preguntarlas en el examen no tiene sentido —la mitad ni se escriben— pero él sí quería
// poder marcarlas, así que llevan su propia marca de "la sé", como los grupos de pronunciación.

export interface Abreviacion {
  id: string
  texto: string
  /** De qué es corte. Vacío cuando la forma corta no viene de una larga (yep, sure). */
  de: string
  es: string
  pron: string
  ejemplo: string
}

export interface GrupoAbreviaciones {
  titulo: string
  nota: string
  /** Aviso corto de si esa familia se puede escribir o solo se oye. */
  escritura: string
  items: Abreviacion[]
}

export interface AbreviacionesPack {
  titulo: string
  nota: string
  grupos: GrupoAbreviaciones[]
}

// La marca la pone el USUARIO, igual que "Aprendida ✓" en vocabulario. No puntúa, no
// desbloquea y no entra en ningún examen: es una lista de control suya.
export interface AbreviacionSabida {
  id: string
  fecha: string
  sabida?: boolean
}

// EXAMEN DIARIO EN PAPEL. Guarda lo impreso tal cual —qué palabras y en qué orden— porque al
// día siguiente, cuando se califica, el examen diario ya es otro.
export interface HojaVocab {
  id: string
  /** Medianoche del día de la hoja: los repasos se cuentan desde aquí, no desde el día en que se califica. */
  fecha: number
  /** Última vez que se mandó a imprimir. Lo que se examine en la app después ya no se califica en la hoja. */
  impresa: number
  ids: string[]
  calificada?: number
  descartada?: boolean
}

// --- Deletreo (pack en /data/deletreo) ---
// El abecedario no puede ser un tema: un tema son tarjetas que entran al SRS y a un examen
// que pregunta "¿qué significa X?", y "¿qué significa B?" no tiene respuesta. Pero saber
// las letras sueltas no es saber deletrear, así que la habilidad se entrena aquí: oyes las
// letras y escribes la palabra. Transversal como pronunciación; el `tema` de cada ítem dice
// desde cuándo se tiene su vocabulario.

export interface ItemDeletreo {
  /** Lo que hay que escribir. En el escalón 1 es una sola letra. */
  texto: string
  es: string
  /** 1 letra suelta · 2 palabra deletreada · 3 deletreada dentro de una frase. */
  escalon: 1 | 2 | 3
  /** Solo en el escalón 3: la frase que se lee, con {} donde va `texto` deletreado. */
  frase?: string
  tema: number
}

export interface DeletreoPack {
  titulo: string
  nota: string
  items: ItemDeletreo[]
}

// --- Writing (packs en /data/writing) ---

export interface ConsignaWriting {
  tema?: number
  consigna: string
  minPalabras: number
  maxPalabras: number
  respuestaModelo: string
  checklist: string[]
}

export interface WritingPack {
  bloque: number
  consignas: ConsignaWriting[]
}

// --- Cuaderno personal de errores (importados desde correcciones de IA o escritos a mano) ---
export interface ErrorPropio {
  id: string
  dijo: string
  correcto: string
  regla: string
  fecha: number
  /** Último cambio (toggle o borrado). Lo usa sync.ts para propagar "volver a repasar" y borrados. */
  actualizado?: number
  dominado?: boolean
  /** Borrado lógico (tombstone): evita que la fusión por unión de sync.ts resucite un error borrado. */
  descartado?: boolean
}
