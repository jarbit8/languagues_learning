#!/usr/bin/env node
// Complemento multinivel (A1 + A2) de verificar-vocabulario.mjs:
// caza cualquier palabra inglesa que no se enseña en ningún tema ni está en FUNCION/PROPIOS/ANDAMIAJE.

import { existsSync, readdirSync, readFileSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { join, dirname } from 'node:path'

const RAIZ = join(dirname(fileURLToPath(import.meta.url)), '..')
const DATA = join(RAIZ, 'data')
const leerRuta = (p) => JSON.parse(readFileSync(p, 'utf8'))

const NIVELES = [
  { id: 'A1', base: DATA, prefijo: '', readingEnDesde: 9, listeningEnDesde: 999 },
  { id: 'A2', base: join(DATA, 'a2'), prefijo: 'a2/', readingEnDesde: 1, listeningEnDesde: 1 }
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
fifteenth sixteenth seventeenth eighteenth nineteenth twentieth thirtieth mr mrs miss ms dr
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

const ANDAMIAJE = new Set(`
course bit until else ready high low useful helpful simple close
comfortable famous quiet heavy life human through tonight perfect
lesson season seasons hotter hottest stiff madam sir taken eaten gone
true false given speaker speakers conversation passage paragraph statement main detail mention
`.trim().split(/\s+/))

const IRREGULARES = {
  was: 'be', were: 'be', am: 'be', is: 'be', are: 'be', been: 'be',
  took: 'take', taken: 'take', went: 'go', gone: 'go', came: 'come', ate: 'eat', eaten: 'eat',
  drank: 'drink', drunk: 'drink', had: 'have', has: 'have', made: 'make',
  feet: 'foot', teeth: 'tooth', children: 'child', mice: 'mouse', knives: 'knife', lives: 'life',
  bought: 'buy', sold: 'sell', paid: 'pay', left: 'leave', felt: 'feel', ran: 'run', sang: 'sing', sung: 'sing',
  swam: 'swim', swum: 'swim', flew: 'fly', flown: 'fly', sent: 'send', spent: 'spend', wore: 'wear', worn: 'wear',
  lost: 'lose', won: 'win', wrote: 'write', written: 'write', gave: 'give', given: 'give', found: 'find',
  told: 'tell', knew: 'know', known: 'know', thought: 'think', drove: 'drive', driven: 'drive',
  slept: 'sleep', spoke: 'speak', spoken: 'speak', taught: 'teach', understood: 'understand',
  got: 'get', gotten: 'get', saw: 'see', seen: 'see', said: 'say', stopped: 'stop',
  men: 'man', women: 'woman', people: 'person', forgot: 'forget', forgotten: 'forget',
  brought: 'bring', caught: 'catch', chose: 'choose', chosen: 'choose', kept: 'keep', began: 'begin', begun: 'begin',
  broke: 'break', broken: 'break', built: 'build', cut: 'cut', drew: 'draw', drawn: 'draw',
  fell: 'fall', fallen: 'fall', grew: 'grow', grown: 'grow', heard: 'hear', held: 'hold', hurt: 'hurt',
  lent: 'lend', meant: 'mean', put: 'put', read: 'read', rode: 'ride', ridden: 'ride', rang: 'ring', rung: 'ring',
  sat: 'sit', stood: 'stand', stole: 'steal', stolen: 'steal', threw: 'throw', thrown: 'throw',
  woke: 'wake', woken: 'wake', became: 'become', become: 'become',
  better: 'good', best: 'good', worse: 'bad', worst: 'bad', farther: 'far', further: 'far',
  bigger: 'big', biggest: 'big', hotter: 'hot', hottest: 'hot', thinner: 'thin', thinnest: 'thin',
  sadder: 'sad', saddest: 'sad', wetter: 'wet', wettest: 'wet'
}

const CONTRACCIONES = {
  "i'm": 'i', "you're": 'you', "he's": 'he', "she's": 'she', "it's": 'it', "we're": 'we',
  "they're": 'they', "that's": 'that', "there's": 'there', "here's": 'here', "what's": 'what',
  "where's": 'where', "who's": 'who', "how's": 'how', "let's": 'let', "don't": 'do',
  "doesn't": 'does', "didn't": 'did', "isn't": 'is', "aren't": 'are', "wasn't": 'was',
  "weren't": 'were', "can't": 'can', "won't": 'will', "haven't": 'have', "hasn't": 'has',
  "hadn't": 'had', "shouldn't": 'should', "wouldn't": 'would', "couldn't": 'could', "mustn't": 'must',
  "i've": 'i', "i'll": 'i', "i'd": 'i', "you've": 'you', "you'll": 'you', "you'd": 'you',
  "we've": 'we', "we'll": 'we', "we'd": 'we', "they've": 'they', "they'll": 'they', "they'd": 'they',
  "he'll": 'he', "she'll": 'she', "it'll": 'it', "he'd": 'he', "she'd": 'she'
}

const tokenizar = (s) =>
  (String(s).toLowerCase().match(/[a-z][a-z']*/g) ?? [])
    .map((t) => t.replace(/^'+|'+$/g, ''))
    .map((t) => CONTRACCIONES[t] ?? (t.endsWith("'s") ? t.slice(0, -2) : t))
    .filter(Boolean)

function bases(t) {
  const c = new Set([t])
  const add = (x) => x.length > 1 && c.add(x)
  if (IRREGULARES[t]) add(IRREGULARES[t])
  if (t.endsWith('ies')) add(t.slice(0, -3) + 'y')
  if (t.endsWith('es')) add(t.slice(0, -2))
  if (t.endsWith('s')) add(t.slice(0, -1))
  if (t.endsWith('ing')) { const r = t.slice(0, -3); add(r); add(r + 'e'); if (r.length > 2 && r.at(-1) === r.at(-2)) add(r.slice(0, -1)) }
  if (t.endsWith('ied')) add(t.slice(0, -3) + 'y')
  if (t.endsWith('ed')) { const r = t.slice(0, -2); add(r); add(t.slice(0, -1)); if (r.length > 2 && r.at(-1) === r.at(-2)) add(r.slice(0, -1)) }
  if (t.endsWith('iest')) add(t.slice(0, -4) + 'y')
  if (t.endsWith('ier')) add(t.slice(0, -3) + 'y')
  if (t.endsWith('est')) { add(t.slice(0, -3)); add(t.slice(0, -2)) }
  if (t.endsWith('er')) { add(t.slice(0, -2)); add(t.slice(0, -1)) }
  if (t.endsWith('ily')) add(t.slice(0, -3) + 'y')
  if (t.endsWith('ly')) add(t.slice(0, -2))
  return [...c]
}

const lexico = new Set()
for (const niv of NIVELES) {
  const dir = join(niv.base, 'vocabulario')
  for (const f of readdirSync(dir).filter((x) => x.endsWith('.json'))) {
    for (const c of leerRuta(join(dir, f)).conceptos) {
      for (const campo of [c.texto, c.pasado, c.participio]) {
        if (!campo) continue
        for (const w of tokenizar(campo)) lexico.add(w)
      }
    }
  }
}
for (const g of leerRuta(join(DATA, 'rubrica', 'en.json')).grupos ?? [])
  for (const w of tokenizar(JSON.stringify(g))) lexico.add(w)

const conocida = (t) =>
  bases(t).some((b) => lexico.has(b) || FUNCION.has(b) || PROPIOS.has(b) || ANDAMIAJE.has(b))

const nuevas = new Map()
const ver = (donde, texto) => {
  if (!texto) return
  for (const t of tokenizar(texto))
    if (!conocida(t)) {
      if (!nuevas.has(t)) nuevas.set(t, [])
      const d = nuevas.get(t)
      if (d.length < 3) d.push(donde)
    }
}

for (const niv of NIVELES) {
  const dirRe = join(niv.base, 'reading')
  if (existsSync(dirRe)) {
    for (const f of readdirSync(dirRe).filter((x) => x.endsWith('-en.json')).sort()) {
      const re = leerRuta(join(dirRe, f))
      re.textos.forEach((x, i) => {
        ver(`${niv.prefijo}reading/${f} · texto ${i + 1}`, x.texto)
        if (re.tema >= niv.readingEnDesde)
          x.preguntas.forEach((q, k) => {
            ver(`${niv.prefijo}reading/${f} · texto ${i + 1} pregunta ${k + 1}`, q.enunciado)
            ;(q.opciones ?? []).forEach((o) => ver(`${niv.prefijo}reading/${f} · texto ${i + 1} pregunta ${k + 1} opción`, o))
          })
      })
    }
  }
  const dirLi = join(niv.base, 'listening')
  if (existsSync(dirLi)) {
    for (const f of readdirSync(dirLi).filter((x) => x.endsWith('-en.json')).sort()) {
      const li = leerRuta(join(dirLi, f))
      li.dialogos.forEach((d, i) => {
        d.lineas.forEach((l, k) => ver(`${niv.prefijo}listening/${f} · diálogo ${i + 1} línea ${k + 1}`, l.texto))
        d.preguntas.forEach((q, k) => {
          if (li.tema >= niv.listeningEnDesde)
            ver(`${niv.prefijo}listening/${f} · diálogo ${i + 1} pregunta ${k + 1}`, q.enunciado)
          ;(q.opciones ?? []).forEach((o) => ver(`${niv.prefijo}listening/${f} · diálogo ${i + 1} pregunta ${k + 1} opción`, o))
        })
      })
    }
  }
  const dirGr = join(niv.base, 'gramatica')
  if (existsSync(dirGr)) {
    for (const f of readdirSync(dirGr).filter((x) => x.endsWith('-en.json')).sort()) {
      const g = leerRuta(join(dirGr, f))
      ;(g.ejemplos ?? []).forEach((e, i) =>
        ver(`${niv.prefijo}gramatica/${f} · ejemplo ${i + 1}`, typeof e === 'string' ? e : e.en ?? e.frase ?? ''))
    }
  }
  const dirVo = join(niv.base, 'vocabulario')
  for (const f of readdirSync(dirVo).filter((x) => x.endsWith('.json')).sort()) {
    for (const c of leerRuta(join(dirVo, f)).conceptos)
      ver(`${niv.prefijo}vocabulario/${f} · ejemplo de "${c.texto}"`, c.ejemplo)
  }
  const dirWr = join(niv.base, 'writing')
  if (existsSync(dirWr)) {
    for (const f of readdirSync(dirWr).filter((x) => x.endsWith('-en.json')).sort()) {
      for (const c of leerRuta(join(dirWr, f)).consignas)
        ver(`${niv.prefijo}writing/${f} · respuesta modelo del tema ${c.tema}`, c.respuestaModelo)
    }
  }
}

if (nuevas.size === 0) {
  console.log(`OK — el contenido (${NIVELES.map((n) => n.id).join('+')}) no usa ninguna palabra que no se enseñe.`)
  process.exit(0)
}
console.log(`${nuevas.size} palabras que no se enseñan en ningún tema:\n`)
for (const [w, donde] of [...nuevas].sort()) console.log(`  ${w}\n      ${donde.join('\n      ')}`)
console.log('\nO se le da tarjeta en su tema, o se cambia por una enseñada, o entra en ANDAMIAJE.')
process.exit(1)
