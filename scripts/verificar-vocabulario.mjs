#!/usr/bin/env node
// Verifica la regla 7 de CLAUDE.md en modo MULTINIVEL (A1 temas 1..24, A2 temas 25..48 en secuencia global).
// El contenido de un tema solo puede usar vocabulario de ese tema y de los anteriores (A2 incluye todo A1).

import { existsSync, readFileSync, readdirSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { join, dirname } from 'node:path'

const RAIZ = join(dirname(fileURLToPath(import.meta.url)), '..')
const DATA = join(RAIZ, 'data')
const leerRuta = (p) => JSON.parse(readFileSync(p, 'utf8'))

const packsEn = (baseDir, prefijo, sub, filtro = () => true) => {
  const dir = join(baseDir, sub)
  if (!existsSync(dir)) return []
  return readdirSync(dir)
    .filter((f) => f.endsWith('.json') && filtro(f))
    .sort()
    .map((f) => ({ archivo: `${prefijo}${sub}/${f}`, pack: leerRuta(join(dir, f)) }))
}

const NIVELES = [
  { id: 'A1', base: DATA, prefijo: '', offset: 0, readingEnDesde: 9, listeningEnDesde: 999 },
  { id: 'A2', base: join(DATA, 'a2'), prefijo: 'a2/', offset: 24, readingEnDesde: 1, listeningEnDesde: 1 }
].filter((n) => existsSync(join(n.base, 'vocabulario')))

const FUNCION = new Set(`
a an the i you he she it we they me him her us them my your his its our their mine yours hers theirs
myself yourself himself herself itself ourselves themselves
this that these those there here am is are was were be been being do does did done have has had having
will would shall should can could may might must going gonna let lets not no nor cannot
and or but so because if when while where what who whom whose which why how than then also too very
much many more most less least all any some none each every both either neither other another same
to of in on at for with from by about as into onto up down out off over under during within toward again only just still yet
ever never always sorry ok okay oh ah well hmm please yes hello hi bye
one two three four five six seven eight nine ten eleven twelve thirteen fourteen fifteen sixteen
seventeen eighteen nineteen twenty thirty forty fifty sixty seventy eighty ninety hundred thousand million
first second third fourth fifth sixth seventh eighth ninth tenth eleventh twelfth thirteenth fourteenth
fifteenth sixteenth seventeenth eighteenth nineteenth twentieth thirtieth
mr mrs miss ms dr
`.trim().split(/\s+/))

const PROPIOS = new Set(`
ana paul laura maria marie sofia lee marc jarbit joel reinoso smith ben emma lucas claudia diego
elena carlos david sarah kevin lisa alex mike mia noah liam olivia chloe sam kate mark anna eric
lima arequipa peru canada france england spain germany toronto vancouver montreal quebec ottawa
calgary winnipeg halifax mexico colombia chile brazil japan italy china
london paris madrid america europe usa york jorge rosa luis max tom
monday tuesday wednesday thursday friday saturday sunday
january february march april may june july august september october november december
english spanish peruvian canadian german french american
`.trim().split(/\s+/))

const RUBRICA = new Set(`
true false given choose complete write text according says say correct word answer question
title example each following best statement speaker speakers conversation passage paragraph
main idea detail mention mentioned happen happened did does why what where when who how which
`.trim().split(/\s+/))

const IRREGULARES = {
  was: 'be', were: 'be', been: 'be', am: 'be', is: 'be', are: 'be',
  took: 'take', taken: 'take', bought: 'buy', met: 'meet', went: 'go', gone: 'go',
  came: 'come', got: 'get', gotten: 'get', ate: 'eat', eaten: 'eat', drank: 'drink', drunk: 'drink',
  said: 'say', saw: 'see', seen: 'see', made: 'make', had: 'have', has: 'have',
  felt: 'feel', left: 'leave', paid: 'pay', sold: 'sell', slept: 'sleep',
  spoke: 'speak', spoken: 'speak', understood: 'understand', taught: 'teach', learnt: 'learn',
  ran: 'run', sang: 'sing', sung: 'sing', swam: 'swim', swum: 'swim', flew: 'fly', flown: 'fly',
  sent: 'send', spent: 'spend', wore: 'wear', worn: 'wear', brought: 'bring',
  thought: 'think', knew: 'know', known: 'know', found: 'find', told: 'tell',
  gave: 'give', given: 'give', began: 'begin', begun: 'begin', chose: 'choose', chosen: 'choose',
  drove: 'drive', driven: 'drive', kept: 'keep', lost: 'lose', won: 'win', wrote: 'write', written: 'write',
  broke: 'break', broken: 'break', built: 'build', caught: 'catch', cut: 'cut', drew: 'draw', drawn: 'draw',
  fell: 'fall', fallen: 'fall', forgot: 'forget', forgotten: 'forget', grew: 'grow', grown: 'grow',
  heard: 'hear', held: 'hold', hurt: 'hurt', lent: 'lend', meant: 'mean', put: 'put',
  read: 'read', rode: 'ride', ridden: 'ride', rang: 'ring', rung: 'ring', sat: 'sit',
  stood: 'stand', stole: 'steal', stolen: 'steal', threw: 'throw', thrown: 'throw',
  woke: 'wake', woken: 'wake', became: 'become', become: 'become',
  better: 'good', best: 'good', worse: 'bad', worst: 'bad', farther: 'far', further: 'far',
  bigger: 'big', biggest: 'big', hotter: 'hot', hottest: 'hot', thinner: 'thin', thinnest: 'thin',
  sadder: 'sad', saddest: 'sad', wetter: 'wet', wettest: 'wet',
  feet: 'foot', teeth: 'tooth', children: 'child', men: 'man', women: 'woman',
  people: 'person', mice: 'mouse', lives: 'life', knives: 'knife'
}

const CONTRACCIONES = {
  "i'm": 'i', "you're": 'you', "he's": 'he', "she's": 'she', "it's": 'it', "we're": 'we',
  "they're": 'they', "that's": 'that', "there's": 'there', "here's": 'here', "what's": 'what',
  "where's": 'where', "who's": 'who', "how's": 'how', "let's": 'let',
  "don't": 'do', "doesn't": 'does', "didn't": 'did', "isn't": 'is', "aren't": 'are',
  "wasn't": 'was', "weren't": 'were', "can't": 'can', "won't": 'will', "haven't": 'have',
  "hasn't": 'has', "hadn't": 'had', "shouldn't": 'should', "wouldn't": 'would',
  "couldn't": 'could', "mustn't": 'must', "i've": 'i', "i'll": 'i', "i'd": 'i',
  "you've": 'you', "you'll": 'you', "you'd": 'you', "we've": 'we', "we'll": 'we', "we'd": 'we',
  "they've": 'they', "they'll": 'they', "they'd": 'they', "he'll": 'he', "she'll": 'she', "it'll": 'it',
  "he'd": 'he', "she'd": 'she'
}

function tokenizar(texto) {
  return (String(texto).toLowerCase().match(/[a-z][a-z']*/g) ?? [])
    .map((t) => t.replace(/^'+|'+$/g, ''))
    .filter(Boolean)
    .map((t) => CONTRACCIONES[t] ?? (t.endsWith("'s") ? t.slice(0, -2) : t))
    .filter(Boolean)
}

function bases(t) {
  const c = new Set([t])
  const add = (x) => x.length > 1 && c.add(x)
  if (IRREGULARES[t]) add(IRREGULARES[t])
  if (t.endsWith('ies')) add(t.slice(0, -3) + 'y')
  if (t.endsWith('es')) add(t.slice(0, -2))
  if (t.endsWith('s')) add(t.slice(0, -1))
  if (t.endsWith('ing')) {
    const r = t.slice(0, -3)
    add(r)
    add(r + 'e')
    if (r.length > 2 && r.at(-1) === r.at(-2)) add(r.slice(0, -1))
  }
  if (t.endsWith('ied')) add(t.slice(0, -3) + 'y')
  if (t.endsWith('ed')) {
    const r = t.slice(0, -2)
    add(r)
    add(t.slice(0, -1))
    if (r.length > 2 && r.at(-1) === r.at(-2)) add(r.slice(0, -1))
  }
  if (t.endsWith('iest')) add(t.slice(0, -4) + 'y')
  if (t.endsWith('ier')) add(t.slice(0, -3) + 'y')
  if (t.endsWith('est')) { add(t.slice(0, -3)); add(t.slice(0, -2)) }
  if (t.endsWith('er')) { add(t.slice(0, -2)); add(t.slice(0, -1)) }
  if (t.endsWith('ily')) add(t.slice(0, -3) + 'y')
  if (t.endsWith('ly')) add(t.slice(0, -2))
  return [...c]
}

// --- Léxico global: palabra -> primer tema global (1..24 A1, 25..48 A2) ---
const primerTema = new Map()
for (const niv of NIVELES) {
  for (const { pack } of packsEn(niv.base, niv.prefijo, 'vocabulario')) {
    const gTema = niv.offset + pack.tema
    for (const c of pack.conceptos) {
      for (const campo of [c.texto, c.pasado, c.participio]) {
        if (!campo) continue
        for (const w of tokenizar(campo)) {
          if (!primerTema.has(w) || primerTema.get(w) > gTema) primerTema.set(w, gTema)
        }
      }
    }
  }
}

function temaDe(token) {
  let min
  for (const b of bases(token)) {
    const t = primerTema.get(b)
    if (t !== undefined && (min === undefined || t < min)) min = t
  }
  return min
}

const exento = (token) => bases(token).some((b) => FUNCION.has(b) || PROPIOS.has(b))
// Palabras que A1 ya usaba en andamiaje antes de que A2 les diera tarjeta formal.
const ANDAMIAJE_A1 = new Set(['ready', 'season', 'seasons', 'comfortable', 'quiet', 'lesson', 'careful', 'carefully', 'worry', 'famous', 'helpful'])
const sinParentesis = (t) => String(t).replace(/\([^)]*\)/g, ' ')

const MARCA_EN =
  /\b(the|an|is|are|was|were|does|do|did|has|have|what|who|where|when|why|which|how|and|of|to|in|on|at|for|with|from|she|he|they|it|you|not|given|true|false|there|this|that|these|those|his|her|its|their|every|some|any|one|two|three|first|then|also)\b/i

const SOLO_ES = new Set(`
de del que es esta este estan son tiene tienen hay para por con una uno unos unas
su sus al lo le se cuando donde como cuanto cuantos cuantas quien cual cuales
verdadero falso dice dicen dejan ella ellos ellas nunca siempre segun mucho mucha
en ya mas muy pero sin sobre entre desde hasta cada todo toda todos todas otro otra
ese esa esos esas aquel primer proximo pasado
`.trim().split(/\s+/))

const pareceEspanol = (t) => {
  const palabras = t.toLowerCase().split(/[^a-záéíóúñü]+/).filter(Boolean)
  if (/[¿¡ñ]/i.test(t)) return true
  if (palabras.some((w) => SOLO_ES.has(w))) return true
  if (MARCA_EN.test(t)) return false
  if (/[áéíóú]/i.test(t)) return true
  return !palabras.some((w) => temaDe(w) !== undefined)
}

const sinConvertir = []
const objetivos = []
const push = (archivo, tema, donde, texto, rubrica = false) =>
  texto && objetivos.push({ archivo, tema, donde, texto, rubrica })

for (const niv of NIVELES) {
  for (const { archivo, pack } of packsEn(niv.base, niv.prefijo, 'vocabulario')) {
    const gTema = niv.offset + pack.tema
    pack.conceptos.forEach((c, i) =>
      push(archivo, gTema, `ejemplo ${i + 1} (${c.texto})`, c.ejemplo))
  }
  for (const { archivo, pack } of packsEn(niv.base, niv.prefijo, 'gramatica', (f) => f.endsWith('-en.json'))) {
    const gTema = niv.offset + pack.tema
    pack.ejemplos.forEach((e, i) => push(archivo, gTema, `ejemplo ${i + 1}`, e.frase))
    const revisarEjs = (lista, pref) => {
      ;(lista ?? []).forEach((e, i) => {
        if (e.tipo !== 'traducir' && e.tipo !== 'ordenar') {
          push(archivo, gTema, `${pref} ${i + 1} enunciado`, sinParentesis(e.enunciado))
        }
        ;(e.opciones ?? []).forEach((o, j) =>
          push(archivo, gTema, `${pref} ${i + 1} opción ${j + 1}`, o))
        push(archivo, gTema, `${pref} ${i + 1} respuesta`, e.respuesta)
      })
    }
    revisarEjs(pack.ejercicios, 'ejercicio')
    revisarEjs(pack.ejerciciosExamen, 'ejercicioExamen')
  }
  for (const { archivo, pack } of packsEn(niv.base, niv.prefijo, 'listening', (f) => f.endsWith('-en.json'))) {
    const gTema = niv.offset + pack.tema
    pack.dialogos.forEach((d, i) => {
      d.lineas.forEach((l, j) => push(archivo, gTema, `diálogo ${i + 1} línea ${j + 1}`, l.texto))
      d.preguntas.forEach((p, j) => {
        ;(p.opciones ?? []).forEach((o, k) =>
          push(archivo, gTema, `diálogo ${i + 1} pregunta ${j + 1} opción ${k + 1}`, o))
        push(archivo, gTema, `diálogo ${i + 1} pregunta ${j + 1} respuesta`, p.respuesta, p.tipo === 'vf' || p.tipo === 'vfnd')
        if (pack.tema >= niv.listeningEnDesde) {
          push(archivo, gTema, `diálogo ${i + 1} pregunta ${j + 1} enunciado`, p.enunciado, true)
          if (pareceEspanol(p.enunciado ?? '')) {
            sinConvertir.push(`${archivo} · diálogo ${i + 1} pregunta ${j + 1}: ${p.enunciado}`)
          }
        }
      })
    })
  }
  for (const { archivo, pack } of packsEn(niv.base, niv.prefijo, 'reading', (f) => f.endsWith('-en.json'))) {
    const gTema = niv.offset + pack.tema
    pack.textos.forEach((t, i) => {
      push(archivo, gTema, `texto ${i + 1}`, t.texto)
      t.preguntas.forEach((p, j) => {
        ;(p.opciones ?? []).forEach((o, k) =>
          push(archivo, gTema, `texto ${i + 1} pregunta ${j + 1} opción ${k + 1}`, o))
        if (pack.tema >= niv.readingEnDesde) {
          push(archivo, gTema, `texto ${i + 1} pregunta ${j + 1} enunciado`, p.enunciado, true)
          if (pareceEspanol(p.enunciado ?? '')) {
            sinConvertir.push(`${archivo} · texto ${i + 1} pregunta ${j + 1}: ${p.enunciado}`)
          }
        }
      })
    })
  }
  for (const { archivo, pack } of packsEn(niv.base, niv.prefijo, 'writing', (f) => f.endsWith('-en.json'))) {
    pack.consignas.forEach((c, i) =>
      push(archivo, niv.offset + pack.bloque * 6, `consigna ${i + 1} respuesta modelo`, c.respuestaModelo))
  }
}

for (const { archivo, pack } of packsEn(DATA, '', 'deletreo')) {
  pack.items.forEach((it, i) => {
    push(archivo, it.tema, `ítem ${i + 1} (${it.texto})`, it.texto)
    push(archivo, it.tema, `ítem ${i + 1} frase`, (it.frase ?? '').replace('{}', it.texto))
  })
}

const verDesconocidas = process.argv.includes('--desconocidas')
const violaciones = []
const desconocidas = new Map()

for (const o of objetivos) {
  for (const token of tokenizar(o.texto)) {
    if (exento(token)) continue
    if (o.tema <= 24 && bases(token).some((b) => ANDAMIAJE_A1.has(b))) continue
    if (o.rubrica && bases(token).some((b) => RUBRICA.has(b))) continue
    const t = temaDe(token)
    if (t === undefined) {
      if (!desconocidas.has(token)) desconocidas.set(token, [])
      desconocidas.get(token).push(`${o.archivo} · ${o.donde}`)
    } else if (t > o.tema) {
      violaciones.push({ ...o, token, temaPalabra: t })
    }
  }
}

const porArchivo = new Map()
for (const v of violaciones) {
  if (!porArchivo.has(v.archivo)) porArchivo.set(v.archivo, [])
  porArchivo.get(v.archivo).push(v)
}

console.log(`Léxico (${NIVELES.map((n) => n.id).join('+')}): ${primerTema.size} palabras · ${objetivos.length} fragmentos de inglés revisados\n`)

if (porArchivo.size === 0) {
  console.log('OK — ningún contenido usa vocabulario de temas futuros.')
} else {
  console.log(`${violaciones.length} violaciones en ${porArchivo.size} archivos:\n`)
  for (const [archivo, vs] of [...porArchivo].sort()) {
    console.log(`  ${archivo} (tema global ${vs[0].tema})`)
    for (const v of vs) console.log(`    "${v.token}" es del tema global ${v.temaPalabra} -> ${v.donde}`)
    console.log()
  }
}

if (sinConvertir.length) {
  console.log(`\n${sinConvertir.length} enunciados siguen en español donde deberían ir en inglés:\n`)
  for (const e of sinConvertir) console.log(`  ${e}`)
  console.log()
}

if (verDesconocidas) {
  const orden = [...desconocidas].sort((a, b) => b[1].length - a[1].length)
  console.log(`\n-- ${orden.length} palabras fuera del léxico --\n`)
  for (const [w, donde] of orden) console.log(`  ${w} (${donde.length}x)  ej. ${donde[0]}`)
}

process.exit(violaciones.length > 0 || sinConvertir.length > 0 ? 1 : 0)
