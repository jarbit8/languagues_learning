# Temario A2 — Inglés Norteamericano (Congelado · 2026-12-20)

> **Estado:** Sílabo congelado y sincronizado con el motor multinivel **Dexie v12** (`src/data/funciones.ts`, `src/data/escenarios.ts`, `src/lib/curriculum.ts`, `src/lib/progreso.ts`, `src/lib/plan.ts`, `data/pronunciacion/en.json`).
> **Variante:** 100 % inglés norteamericano estándar (EE.UU. y Canadá), alineado con **CELPIP-General** e **IELTS General Training** (meta CLB 9–10 Canadá + certificación B2 UCSP).
> **Ubicación de packs A2:** `data/a2/{vocabulario,gramatica,listening,reading,writing}/` · IDs de vocabulario `a2-tNN-NNN` · Claves en Dexie `'A2:1'..'A2:24'` y `'A2:1'..'A2:4'`.

---

## 1. Resumen cuantitativo del nivel A2

| Dimensión | Por tema | Total nivel A2 | Notas de diseño |
|---|---:|---:|---|
| **Estructura** | 1 tema | **24 temas** (4 bloques × 6) | Mismo esqueleto que A1; orden estricto por dependencias (Regla 7) |
| **Vocabulario (tarjetas)** | ~42 tarjetas | **~1 008 tarjetas** | Palabras A2 + colocaciones/*lexical chunks* (`make a mistake`, `fill out`, `on my way`), `ipa` norteamericano y `pasado`/`participio` en verbos |
| **Gramática (ejercicios)** | **25 ejercicios** | **600 ejercicios** | Todos los tipos (`hueco`, `opcion_multiple`, `ordenar`, `corregir_error`, `traducir`), repartidos en `dias` (día 1 base · día 2 contraste/negativo/preguntas) |
| **Listening (diálogos)** | **6 diálogos** (5 preg. c/u) | **144 diálogos** (720 preg.) | Enunciados **en inglés desde T1**; últimas piezas reservadas a exámenes de tema, bloque y final |
| **Reading (lecturas)** | **6 lecturas** | **144 lecturas** | Enunciados **en inglés desde T1**; preguntas de inferencia y VFND equilibrado (`true` / `false` / `not given` ≤ 60 % por clase) |
| **Writing (consignas)** | **4 consignas** | **96 consignas** (24/bloque) | Modelo dentro de `[minPalabras, maxPalabras]`, checklist y corrección IA con rúbrica numérica 0–100 |
| **Speaking (escenarios)** | **3 escenarios** | **72 escenarios** | Ya cableados en `src/data/escenarios.ts` (1: tutor IA · 2: roleplay/extra · 3: examen del tema) |
| **Pronunciación (transversal)** | — | **+16 grupos nuevos** (26 → **42 totales**) | Integrados en `data/pronunciacion/en.json` con IPA norteamericano y pares mínimos para entrenador de oído |

---

## 2. Decisiones congeladas el 2026-12-20

1. **Puerta estricta A1 → A2:** A2 se desbloquea **exclusivamente** al aprobar el Examen Final de A1 (`nivelDesbloqueado('A2')` exige `progresoNivel['A1'].estado === 'aprobado'`). Mientras tanto, el usuario puede consultar el mapa y el cronograma de A2 en Progreso → Temario, pero sus temas aparecen bloqueados (`🔒`).
2. **Enunciados en inglés desde A2 Tema 1 (Listening y Reading):** En A1, Reading pasa a inglés en T9 y Listening se queda en español; en A2, **ambos** llevan el 100 % de sus enunciados en inglés desde el **Tema 1** (`enunciadoListeningEnIngles('A2') === true`, `enunciadoReadingEnIngles('A2', 1) === true`), simulando desde el primer día el formato real de CELPIP-General e IELTS GT.
3. **Exámenes oficiales de vocabulario EN → ES + campos A2 (`pasado`, `participio`, `ipa`):**
   - Todos los exámenes oficiales de vocabulario (hoja diaria en papel, examen de bloque y examen final) mantienen el formato único **EN → ES escrito** (Regla 2; la práctica `ES → EN` vive como tanda opcional en Aprendido).
   - Cada tarjeta A2 incluye `ipa` norteamericano para distinguir pares mínimos (`/ɪ/` vs. `/iː/`, `/ʊ/` vs. `/uː/`, `/æ/` vs. `/e/`, `/ɑː/` vs. `/oʊ/`).
   - Todos los verbos llevan obligatoriamente `pasado` (Past Simple) y `participio` (Past Participle, indispensable para Present Perfect desde B3).
4. **Plan intensivo 5+2 por defecto (`21 dic 2026 → 7 mar 2027`):**
   - Implementado en `src/lib/plan.ts` como guía editable (nunca bloquea avance por dominio): **lunes a viernes** = 1 tema/día con examen de bloque integrado el día del 6.º tema (`diasPorTema: 1`, `bloqueEnDiaTema: true`); **sábado y domingo** = solo vocabulario y repaso SRS (`findesSoloVocab: true`).
   - **3 descansos por defecto:** 25 dic (Navidad), 1 ene (Año Nuevo), 2 feb (Cumpleaños 🎂).
   - **Ventana resultante:** **A1** (`21 dic 2026 – 27 ene 2027`: 24 días hábiles + 2 días de Final A1) → **A2** encadenado automáticamente al siguiente día hábil (**`28 ene 2027 – 5 mar 2027`**: 24 días hábiles + 2 días de Final A2) + fin de semana de cierre SRS (**`6–7 mar 2027`**). Reversible a modo *Normal* (2 días/tema, 54 días/nivel) para semestre UCSP.
5. **Umbrales estrictos unificados (`src/lib/progreso.ts` + `src/lib/escritura.ts`):**
   - **Examen de tema (5 secciones, sin vocabulario):** Gramática ≥ 80 %, cada destreza (L/R/W/S) ≥ 60 %, promedio de las 4 destrezas ≥ 75 %.
   - **Examen de bloque (6 secciones):** Vocabulario ≥ 80 %, Gramática ≥ 80 %, cada destreza ≥ 65 %, promedio de las 4 destrezas ≥ 75 %.
   - **Examen final de nivel (6 secciones):** Vocabulario ≥ 85 %, Gramática ≥ 80 %, cada destreza ≥ 70 %, promedio de las 4 destrezas ≥ 80 %.
   - **Writing:** evaluado por IA con rúbrica numérica 0–100 (Gramática 30 · Vocabulario/naturalidad 25 · Consigna/palabras 20 · Coherencia 15 · Ortografía 10; aprueba con `PUNTAJE ≥ 75` y `VEREDICTO: LISTO ✅`).

---

## 3. Metas progresivas de volumen por bloque

| Bloque | Temas | Listening (palabras / turnos) | Reading (palabras) | Writing (palabras) | Speaking (duración objetivo) |
|---|---|---:|---:|---:|---:|
| **Bloque 1** · Contar experiencias | T1–T6 | 65–90 pal. (10–12 turnos) | 140–165 pal. | 45–60 pal. | 45–60 s |
| **Bloque 2** · Desenvolverse independientemente | T7–T12 | 85–115 pal. (10–14 turnos) | 165–195 pal. | 55–75 pal. | 60–75 s |
| **Bloque 3** · Experiencias y comunicación | T13–T18 | 110–135 pal. (12–14 turnos) | 190–225 pal. | 65–85 pal. | 75–90 s |
| **Bloque 4** · Preparación para situaciones reales | T19–T24 | 130–160 pal. (12–16 turnos) | 215–250 pal. | 80–100 pal. | 90–120 s |
| **Rango total A2** | **T1–T24** | **65–160 palabras** | **140–250 palabras** | **45–100 palabras** | **45–120 segundos** |

> **Regla de producción por pieza:** todos los packs de A2 deben mantener simetría exacta (`25` ejercicios de gramática, `6` diálogos de `5` preguntas, `6` lecturas con el mismo número de preguntas dentro del tema, `4` consignas de writing y `3` escenarios de speaking), ~33/33/33 de balance de posición en opción múltiple, cero distractores delatados por longitud y cero formas británicas (`npm run verificar`).

---

## 4. Tabla exacta de los 24 temas de A2

### Bloque 1 — Contar experiencias (`T1–T6`)
**Arco gramatical:** Narrar el pasado: Past Simple, Past Continuous, `when`/`while` y conectores.
**Metas del bloque:** Listening 65–90 pal. · Reading 140–165 pal. · Writing 45–60 pal. · Speaking 45–60 s.

| Tema | Título del tema | Enfoque gramatical | Objetivo comunicativo (`funcionesA2`) | Metas (L / R / W / S) |
|---|---|---|---|---|
| **T1** | Fin de semana y preguntas en pasado | Past Simple consolidado: regulares `-ed` (/t/, /d/, /ɪd/), preguntas `Did you...?` / Wh-, respuestas cortas y marcadores (`last weekend`, `yesterday`) | Contar qué hiciste el fin de semana y hacer preguntas en pasado | 65–80w · 140–155w · 45–55w · 45–55s |
| **T2** | Infancia, recuerdos y `ago` | `was`/`were` consolidado, `there was`/`there were`, expresiones con `ago` (`five years ago`) y hábitos pasados con `used to` | Hablar de tu infancia, recuerdos y cuánto tiempo hace que pasó algo | 70–85w · 140–160w · 45–55w · 45–60s |
| **T3** | Viajes, excursiones y verbos irregulares | Past Simple con verbos irregulares A2 de alta frecuencia (`flew`, `drove`, `spent`, `met`, `lost`, `felt`, `brought`, `caught`, `paid`, `kept`, etc.) + base tras `didn't` | Narrar un viaje o excursión usando verbos irregulares en pasado | 75–85w · 145–160w · 50–60w · 50–60s |
| **T4** | Imprevistos, accidentes y Past Continuous | Past Continuous (`was`/`were + -ing`: afirmativo, negativo, preguntas) para acciones en curso y contexto de una escena | Describir qué estaba ocurriendo durante un imprevisto o accidente | 75–90w · 150–165w · 50–60w · 50–60s |
| **T5** | Anécdotas: `when` vs. `while` | Contraste Past Continuous vs. Past Simple con `when` (acción que interrumpe) y `while` (acciones paralelas en progreso) | Contar una anécdota contrastando acciones en curso e interrupciones | 80–90w · 150–165w · 50–60w · 50–60s |
| **T6** | Celebraciones e historias completas | Conectores y secuenciadores narrativos (`first`, `then`, `after that`, `later`, `suddenly`, `finally`) + cierre integrador de narración pasada | Narrar una celebración o historia completa en orden cronológico | 80–90w · 155–165w · 50–60w · 50–60s |

**→ Cierre Bloque 1:** Examen de Bloque 1 (Vocab B1 completo EN→ES + Gramática B1 + 4 destrezas).

---

### Bloque 2 — Desenvolverse independientemente (`T7–T12`)
**Arco gramatical:** Comparar, obligar y aconsejar: comparativos, modales, cuantificadores e infinitivo/gerundio.
**Metas del bloque:** Listening 85–115 pal. · Reading 165–195 pal. · Writing 55–75 pal. · Speaking 60–75 s.

| Tema | Título del tema | Enfoque gramatical | Objetivo comunicativo (`funcionesA2`) | Metas (L / R / W / S) |
|---|---|---|---|---|
| **T7** | Vivienda, alquiler y comparaciones | Comparativos y superlativos completos (irregulares `better`/`worse`/`farther`) + `as...as`, `not as...as` y `less...than` | Comparar departamentos, alquileres y condiciones de vivienda | 85–100w · 165–180w · 55–65w · 60–70s |
| **T8** | Servicios del hogar, reparaciones y obligaciones | Obligación, necesidad y prohibición: `have to` / `don't have to`, `need to`, `must` / `mustn't` y pasado `had to` | Solicitar reparaciones y explicar obligaciones con servicios del hogar | 90–105w · 170–185w · 55–70w · 60–70s |
| **T9** | Cita médica, síntomas y consejos | Modales de consejo y posibilidad/capacidad pasada: `should` / `shouldn't`, `could` / `couldn't` (sugerencias y pasado de `can`) | Explicar síntomas en una cita médica y dar o recibir consejos | 95–110w · 175–190w · 60–70w · 60–75s |
| **T10** | Finanzas cotidianas, presupuesto y cantidades | Cuantificadores A2: `too` / `too much` / `too many`, `enough` (nombre vs. adjetivo), `a few` / `a little` y pronombres indefinidos (`something`/`anyone`/`nowhere`) | Hablar de gastos, presupuesto y cantidades suficientes o excesivas | 95–110w · 175–190w · 60–75w · 65–75s |
| **T11** | Trabajo, entrevistas y habilidades | `can`/`could`/`be able to` + adjetivo + preposición (`good at`, `interested in`, `responsible for`) + pronombres relativos básicos (`who`, `which`, `that`, `where`) | Presentarte en una entrevista laboral y describir tus habilidades | 100–115w · 180–195w · 60–75w · 65–75s |
| **T12** | Universidad, metas y hábitos de aprendizaje | Verbos + infinitivo (`want`/`decide`/`plan`/`hope`/`try` + `to`) vs. verbos + gerundio (`enjoy`/`avoid`/`finish`/`mind`/`keep` + `-ing`) + infinitivo de propósito | Explicar tus estudios universitarios, metas y hábitos de aprendizaje | 100–115w · 180–195w · 65–75w · 65–75s |

**→ Cierre Bloque 2:** Examen de Bloque 2 (Vocab B2 completo EN→ES + Gramática B2 + 4 destrezas).

---

### Bloque 3 — Experiencias y comunicación (`T13–T18`)
**Arco gramatical:** Conectar pasado y presente: Present Perfect (`ever`/`never`/`just`/`already`/`yet`/`for`/`since`) vs. Past Simple.
**Metas del bloque:** Listening 110–135 pal. · Reading 190–225 pal. · Writing 65–85 pal. · Speaking 75–90 s.

| Tema | Título del tema | Enfoque gramatical | Objetivo comunicativo (`funcionesA2`) | Metas (L / R / W / S) |
|---|---|---|---|---|
| **T13** | Experiencias personales y Present Perfect básico | Present Perfect (`have`/`has` + participio pasado): afirmativo, negativo (`haven't`/`hasn't`), preguntas, contracciones y participios irregulares frecuentes | Hablar de experiencias personales con Present Perfect básico | 110–120w · 190–205w · 65–75w · 75–85s |
| **T14** | Viajes vividos: `ever`, `never`, `been` y `gone` | Present Perfect de experiencia con `ever` y `never` + contraste `have been to` (fue y volvió) vs. `have gone to` (sigue allí) | Preguntar por viajes y lugares visitados usando `ever`, `never`, `been` y `gone` | 110–125w · 195–210w · 65–80w · 75–85s |
| **T15** | Noticias y tareas recientes: `just`, `already`, `yet` | Present Perfect con `just`, `already` y `yet` (posición exacta) + nota de uso norteamericano cotidiano con Past Simple (`I just finished`, `Did you eat yet?`) | Comunicar noticias y tareas recién hechas o pendientes (`just`, `already`, `yet`) | 115–125w · 200–215w · 70–80w · 75–90s |
| **T16** | Amistades, relaciones y duración: `for` vs. `since` | `How long have you...?` + `for` (duración) vs. `since` (punto de inicio) con verbos de estado (`know`, `live`, `work`, `have`, `be`) | Hablar de amistades y relaciones expresando duración con `for` y `since` | 115–130w · 200–220w · 70–85w · 80–90s |
| **T17** | Tecnología e incidencias: Present Perfect vs. Past Simple | Contraste Present Perfect (tiempo abierto / resultado presente) vs. Past Simple (tiempo cerrado: `yesterday`, `last night`, `ago`) + voz pasiva simple receptiva (`was fixed`, `is made`) | Explicar un problema tecnológico contrastando Present Perfect y Past Simple | 120–135w · 205–225w · 70–85w · 80–90s |
| **T18** | Cine, series, música y opiniones justificadas | Adjetivos `-ed` vs. `-ing` (`excited`/`exciting`, `bored`/`boring`) + conectores de contraste y justificación (`however`, `although`, `even though`, `actually`, `because of`) | Recomendar películas, música o series justificando tu opinión | 120–135w · 210–225w · 75–85w · 80–90s |

**→ Cierre Bloque 3:** Examen de Bloque 3 (Vocab B3 completo EN→ES + Gramática B3 + 4 destrezas).

---

### Bloque 4 — Preparación para situaciones reales (`T19–T24`)
**Arco gramatical:** Futuro, hipótesis y cortesía: `going to`/`will`/`might`, First Conditional y preguntas indirectas.
**Metas del bloque:** Listening 130–160 pal. · Reading 215–250 pal. · Writing 80–100 pal. · Speaking 90–120 s.

| Tema | Título del tema | Enfoque gramatical | Objetivo comunicativo (`funcionesA2`) | Metas (L / R / W / S) |
|---|---|---|---|---|
| **T19** | Planes y agenda: `going to` vs. Present Continuous | `be going to` (intenciones) vs. Present Continuous futuro (citas/arreglos con fecha y hora) + Present Simple para horarios fijos (`The flight leaves at 7`) | Organizar salidas y compromisos con `going to` y presente continuo futuro | 130–145w · 215–230w · 80–90w · 90–105s |
| **T20** | Predicciones, promesas y posibilidad: `will` y `might` | `will`/`won't` (predicciones, promesas, ofertas y decisiones en el momento) + `might`/`may` (`might not`) para incertidumbre + `probably`/`definitely` | Hacer predicciones, promesas y decisiones espontáneas con `will` y `might` | 135–150w · 220–235w · 80–95w · 90–105s |
| **T21** | Soluciones y consecuencias: Zero & First Conditional | Zero Conditional (`If + Present, Present`) + First Conditional (`If + Present, will / can / might / imperative`; sin `will` tras `if`) + `unless` y `when` futuro | Explicar consecuencias y soluciones prácticas con primer condicional | 140–150w · 225–240w · 85–95w · 95–110s |
| **T22** | Atención al cliente, reclamos y peticiones corteses | Peticiones corteses (`Could you...?`, `Would you mind + -ing?`, `I'd like to...`, `May I...?`) + phrasal verbs cotidianos A2 (`pick up`, `drop off`, `fill out`, `find out`, `give back`, `turn on/off`) | Hacer reclamos y pedir ayuda con cortesía en atención al cliente | 140–155w · 230–245w · 85–100w · 100–115s |
| **T23** | Vida cotidiana en Canadá y preguntas indirectas | Preguntas indirectas corteses (`Could you tell me where...?`, `Do you know if/whether...?`, `Do you know what time...?`, orden afirmativo sin invertir) + léxico práctico canadiense | Pedir información en la vida cotidiana en Canadá con preguntas indirectas | 145–160w · 235–250w · 90–100w · 100–120s |
| **T24** | Integración final: pasado, presente, perfecto y metas | Integración completa de tiempos A2 (Past Simple, Past Continuous, Present Perfect, futuros, First Conditional, modales y conectores) en situaciones reales tipo CELPIP | Integrar tiempos verbales para hablar de tus metas personales y profesionales | 145–160w · 235–250w · 90–100w · 105–120s |

**→ Cierre Bloque 4:** Examen de Bloque 4 → **Examen Final A2** (100 % vocabulario A2 EN→ES ≥ 85 %, gramática ≥ 80 %, cada destreza ≥ 70 %, promedio destrezas ≥ 80 %).

---

## 5. Los 16 grupos nuevos de pronunciación norteamericana A2 (`data/pronunciacion/en.json`)

Añadidos a los 26 grupos existentes (**26 → 42 totales**, todos con 5 ejemplos, IPA norteamericano y pares mínimos donde aplica; `ed-pasado-a2` preserva intacto el grupo A1 `ed-pasado` para no duplicar IDs ni romper registros previos en Dexie):

| # | ID en `en.json` | Foco fonético norteamericano | Pares mínimos | Temas A2 clave |
|---:|---|---|---|
| 1 | `ed-pasado-a2` | Terminación `-ed` en pasado y participios (`/t/`, `/d/`, `/ɪd/`) | `work/worked`, `play/played`, `want/wanted`, `need/needed` | T1, T3, T13 |
| 2 | `flap-t-a2` | Flap T (`/ɾ/`) entre vocales: *water, better, city, little, meeting* | `later/letter`, `waiting/wedding`, `better/bitter`, `water/waiter` | T1–T24 (transversal) |
| 3 | `t-muda-nt` | T que desaparece tras N: *internet, twenty, interview, center* | `twenty/plenty`, `center/enter`, `dentist/tennis`, `interview/review` | T11, T17, T23 |
| 4 | `glottal-t` | T glotal (`/ʔn/`) antes de N: *mountain, button, important, written, gotten* | `written/ridden`, `button/bottom`, `cotton/gotten`, `certain/curtain` | T3, T13, T15 |
| 5 | `vocales-cortas-largas-i` | Contraste `/ɪ/` relajada vs. `/iː/` tensa | `live/leave`, `ship/sheep`, `sit/seat`, `fill/feel`, `slip/sleep` | T7, T16, T19 |
| 6 | `vocales-cortas-largas-u` | Contraste `/ʊ/` relajada vs. `/uː/` tensa | `pull/pool`, `full/fool`, `look/Luke`, `foot/food` | T8, T9, T10 |
| 7 | `vocal-ae-vs-e` | Contraste `/æ/` abierta vs. `/e/` corta | `bad/bed`, `man/men`, `sat/set`, `bag/beg` | T4, T10, T11 |
| 8 | `vocal-a-vs-o` | Fusión *cot-caught* y `/ɑː/` abierta norteamericana (*hot, job, stop, coffee, talk*) | `cot/coat`, `caught/coat`, `not/note`, `want/won't` | T11, T20, T23 |
| 9 | `diptongo-ou` | O larga `/oʊ/` con deslizamiento a U (*go, home, phone, cold, know, show*) | `coat/caught`, `boat/bought`, `so/saw`, `low/law` | T3, T7, T18 |
| 10 | `diptongo-ei` | A larga `/eɪ/` con deslizamiento a I (*make, late, rain, day, wait, pay*) | `late/let`, `wait/wet`, `pain/pen`, `taste/test` | T4, T10, T22 |
| 11 | `formas-debiles` | Formas débiles en frases rápidas (*to, for, of, can, have, been* → `/tə/`, `/fər/`, `/əv/`, `/kən/`, `/bɪn/`) | `I can go/I can't go`, `for you/four`, `been/bean` | T13–T16 |
| 12 | `reducciones-modales` | Reducciones de modales/auxiliares (*could have, should have, have to, need to, did you, would you*) | `Did you call?/Would you call?`, `should have/could have`, `have to/need to` | T8, T9, T22 |
| 13 | `ritmo-acento-frase` | *Sentence stress*: contenido fuerte y negaciones vs. función débil y acento contrastivo | — (`[]`) | T13–T24 |
| 14 | `entonacion-preguntas` | Entonación ascendente en Yes/No (`↗`) vs. descendente en Wh- (`↘`) e indirectas corteses | — (`[]`) | T1, T14, T23 |
| 15 | `consonante-v-vs-b` | V labiodental (`/v/`) vs. B bilabial (`/b/`) en inicio, medio y final | `very/berry`, `vote/boat`, `van/ban`, `vest/best` | T7, T10, T16 |
| 16 | `s-z-final` | S sorda (`/s/`) vs. Z vibrante (`/z/`) en plurales y 3.ª persona + alargamiento vocálico | `plays/place`, `prize/price`, `lose/loose`, `knees/niece` | T12, T18, T21 |

---

## 6. Checklist de cobertura gramatical A2 (English Grammar Profile + Core Inventory)

- **Pasado:** Past Simple regular/irregular y preguntas (T1, T3) · `was`/`were` + `there was`/`there were` + `ago` + `used to` (T2) · Past Continuous (T4) · `when`/`while` contraste continuo vs. simple (T5) · secuenciadores narrativos (T6). ✓
- **Comparación, modales, cuantificadores y patrones verbales:** comparativos/superlativos + `as...as` + `less` (T7) · `have to`/`need to`/`must`/`mustn't`/`had to` (T8) · `should`/`could` (T9) · `too`/`too much`/`too many`/`enough`/`a few`/`a little`/indefinidos (T10) · `be able to` + adjetivo+preposición + relativos `who`/`which`/`that`/`where` (T11) · infinitivo vs. gerundio + infinitivo de propósito (T12). ✓
- **Present Perfect y discurso:** formación y participios (T13) · `ever`/`never`/`been`/`gone` (T14) · `just`/`already`/`yet` (T15) · `for`/`since` + `How long...?` (T16) · Present Perfect vs. Past Simple + pasiva simple receptiva (T17) · adjetivos `-ed`/`-ing` + `however`/`although`/`even though` (T18). ✓
- **Futuro, hipótesis y pragmática real:** `going to` vs. Present Continuous futuro vs. Present Simple horarios (T19) · `will`/`won't`/`might`/`may` (T20) · Zero & First Conditional + `unless` (T21) · peticiones corteses + phrasal verbs cotidianos A2 (T22) · preguntas indirectas `Could you tell me...`/`Do you know if...` (T23) · integración completa estilo CELPIP (T24). ✓
- **Aplazado explícitamente a B1:** Second/Third Conditional, Past Perfect, Reported Speech completo, Passive Voice productiva en todos los tiempos, Relative Clauses non-defining y Modals of Deduction (`must have`/`can't have`).
