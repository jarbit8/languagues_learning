#!/usr/bin/env node
// Coherencia multinivel de los data packs (A1 en /data y A2 en /data/a2).
// Sale con código 1 si encuentra cualquier problema.

import { existsSync, readFileSync, readdirSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { join, dirname } from 'node:path'

const DATA = join(dirname(fileURLToPath(import.meta.url)), '..', 'data')

const packsEn = (baseDir, prefijo, sub, filtro = () => true) => {
  const dir = join(baseDir, sub)
  if (!existsSync(dir)) return []
  return readdirSync(dir)
    .filter((f) => f.endsWith('.json') && filtro(f))
    .sort()
    .map((f) => ({ archivo: `${prefijo}${sub}/${f}`, pack: JSON.parse(readFileSync(join(dir, f), 'utf8')) }))
}

const NIVELES = [
  { id: 'A1', base: DATA, prefijo: '' },
  { id: 'A2', base: join(DATA, 'a2'), prefijo: 'a2/' }
].filter((n) => existsSync(join(n.base, 'vocabulario')))

const problemas = []
const mal = (archivo, donde, que) => problemas.push({ archivo, donde, que })

const norm = (s) =>
  String(s)
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9' ]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()

function revisarOpcionMultiple(archivo, donde, o) {
  if (!o.opciones?.length) return mal(archivo, donde, 'opción múltiple sin opciones')
  if (!o.opciones.some((x) => norm(x) === norm(o.respuesta)))
    mal(archivo, donde, `la respuesta "${o.respuesta}" no está entre las opciones`)
  if (new Set(o.opciones.map((x) => String(x).toLowerCase().trim())).size !== o.opciones.length)
    mal(archivo, donde, 'opciones repetidas')
}

const ficha = (s) =>
  String(s)
    .toLowerCase()
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .replace(/[^a-z0-9'-]/g, '')

function revisarOrdenar(archivo, donde, o) {
  if (!o.opciones?.length) return mal(archivo, donde, 'ordenar sin fichas')
  const frase = ficha(o.respuesta)
  const sueltas = o.opciones.filter((op) => !frase.includes(ficha(op)))
  if (sueltas.length) return mal(archivo, donde, `fichas que no están en la respuesta: ${sueltas.join(', ')}`)
  const largo = o.opciones.reduce((n, op) => n + ficha(op).length, 0)
  if (largo !== frase.length)
    mal(archivo, donde, `las fichas [${o.opciones.join(' · ')}] no forman exactamente "${o.respuesta}"`)
}

const VF = ['verdadero', 'falso', 'true', 'false']
const VFND = ['verdadero', 'falso', 'no dice', 'true', 'false', 'not given']
const idsGlobales = new Map()

for (const niv of NIVELES) {
  // --- Vocabulario ---
  for (const { archivo, pack } of packsEn(niv.base, niv.prefijo, 'vocabulario')) {
    if (!pack.conceptos?.length) mal(archivo, 'pack', 'sin conceptos')
    for (const c of pack.conceptos ?? []) {
      const donde = c.id ?? '(sin id)'
      if (idsGlobales.has(c.id)) mal(archivo, donde, `id repetido (también en ${idsGlobales.get(c.id)})`)
      idsGlobales.set(c.id, archivo)
      const esperado = `${niv.id.toLowerCase()}-t${String(pack.tema).padStart(2, '0')}`
      if (!c.id?.startsWith(esperado)) mal(archivo, donde, `el id debe empezar por ${esperado}`)
      if (!c.texto) mal(archivo, donde, 'falta la palabra en inglés')
      if (!c.ejemplo) mal(archivo, donde, 'falta el ejemplo')
      if (!c.es) mal(archivo, donde, 'falta el significado en español')
    }
  }

  // --- Gramática ---
  for (const { archivo, pack } of packsEn(niv.base, niv.prefijo, 'gramatica', (f) => f.endsWith('-en.json'))) {
    if ((pack.ejercicios?.length ?? 0) < 15)
      mal(archivo, 'pack', `${pack.ejercicios?.length ?? 0} ejercicios (el mínimo es 15)`)
    const revisarEj = (e, donde) => {
      if (!e.respuesta) return mal(archivo, donde, 'sin respuesta')
      if (e.tipo === 'opcion_multiple') revisarOpcionMultiple(archivo, donde, e)
      if (e.tipo === 'ordenar') revisarOrdenar(archivo, donde, e)
      if (e.tipo === 'hueco' && !e.enunciado.includes('___'))
        mal(archivo, donde, 'hueco sin ___ en el enunciado')
    }
    pack.ejercicios?.forEach((e, i) => revisarEj(e, `ejercicio ${i + 1}`))
    pack.ejerciciosExamen?.forEach((e, i) => revisarEj(e, `ejercicioExamen ${i + 1}`))
    if (!pack.ejemplos?.length) mal(archivo, 'pack', 'sin ejemplos')

    if (pack.dias) {
      if (pack.dias.length !== 2) mal(archivo, 'dias', `son ${pack.dias.length} días y un tema son 2`)
      for (const [campo, total] of [
        ['ejemplos', pack.ejemplos.length],
        ['ejercicios', pack.ejercicios.length]
      ]) {
        const usados = pack.dias.flatMap((d) => d[campo] ?? [])
        const fuera = usados.filter((i) => !Number.isInteger(i) || i < 0 || i >= total)
        const repes = usados.filter((i, n) => usados.indexOf(i) !== n)
        const faltan = [...Array(total).keys()].filter((i) => !usados.includes(i))
        if (fuera.length) mal(archivo, `dias · ${campo}`, `índices fuera de rango: ${fuera.join(', ')}`)
        if (repes.length) mal(archivo, `dias · ${campo}`, `índices repetidos: ${[...new Set(repes)].join(', ')}`)
        if (faltan.length) mal(archivo, `dias · ${campo}`, `sin repartir: ${faltan.join(', ')}`)
      }
      pack.dias.forEach((d, i) => {
        if (!String(d.titulo ?? '').trim()) mal(archivo, `día ${i + 1}`, 'sin título')
        if (!String(d.regla ?? '').trim()) mal(archivo, `día ${i + 1}`, 'sin regla')
        if (!d.ejercicios?.length) mal(archivo, `día ${i + 1}`, 'sin ejercicios')
      })
    }
  }

  // --- Listening ---
  for (const { archivo, pack } of packsEn(niv.base, niv.prefijo, 'listening', (f) => f.endsWith('-en.json'))) {
    pack.dialogos?.forEach((d, i) => {
      if (!d.lineas?.length) mal(archivo, `diálogo ${i + 1}`, 'sin líneas')
      d.preguntas?.forEach((q, j) => {
        const donde = `diálogo ${i + 1} pregunta ${j + 1}`
        if (q.tipo === 'opcion_multiple') revisarOpcionMultiple(archivo, donde, q)
        if (q.tipo === 'vf' && !VF.includes(norm(q.respuesta)))
          mal(archivo, donde, `respuesta v/f inválida: "${q.respuesta}"`)
        if (q.tipo === 'vfnd' && !VFND.includes(norm(q.respuesta)))
          mal(archivo, donde, `respuesta v/f/no dice inválida: "${q.respuesta}"`)
        if (q.tipo === 'anota_la_hora' && !/^\d{1,2}:\d{2}$/.test(q.respuesta))
          mal(archivo, donde, `hora mal formada: "${q.respuesta}"`)
      })
      const nq = d.preguntas?.length ?? 0
      if (nq !== 5) mal(archivo, `diálogo ${i + 1}`, `${nq} preguntas (todos los diálogos llevan 5)`)
    })
  }

  // --- Reading ---
  const vfndStats = { true: 0, false: 0, ng: 0 }
  for (const { archivo, pack } of packsEn(niv.base, niv.prefijo, 'reading', (f) => f.endsWith('-en.json'))) {
    pack.textos?.forEach((t, i) => {
      if (!t.texto) mal(archivo, `texto ${i + 1}`, 'vacío')
      if (t.lineas) {
        if (!Array.isArray(t.lineas) || t.lineas.length < 2)
          mal(archivo, `texto ${i + 1}`, 'lineas debe tener al menos dos turnos')
        else {
          t.lineas.forEach((l, j) => {
            if (!l.hablante || !l.texto) mal(archivo, `texto ${i + 1} turno ${j + 1}`, 'turno sin hablante o sin texto')
          })
          const unido = t.lineas.map((l) => l.texto).join(' ')
          if (unido !== t.texto) mal(archivo, `texto ${i + 1}`, 'unir las lineas no devuelve el texto')
          if (new Set(t.lineas.map((l) => l.hablante)).size < 2)
            mal(archivo, `texto ${i + 1}`, 'un diálogo necesita al menos dos hablantes')
          t.lineas.forEach((l, j) => {
            if (j > 0 && t.lineas[j - 1].hablante === l.hablante)
              mal(archivo, `texto ${i + 1} turno ${j + 1}`, `dos turnos seguidos de ${l.hablante}`)
          })
        }
      }
      t.preguntas?.forEach((q, j) => {
        const donde = `texto ${i + 1} pregunta ${j + 1}`
        if (q.tipo === 'opcion_multiple') revisarOpcionMultiple(archivo, donde, q)
        if (q.tipo === 'vf' && !VF.includes(norm(q.respuesta)))
          mal(archivo, donde, `respuesta v/f inválida: "${q.respuesta}"`)
        if (q.tipo === 'vfnd') {
          const r = norm(q.respuesta)
          if (!VFND.includes(r)) mal(archivo, donde, `respuesta v/f/no dice inválida: "${q.respuesta}"`)
          else if (r === 'verdadero' || r === 'true') vfndStats.true++
          else if (r === 'falso' || r === 'false') vfndStats.false++
          else vfndStats.ng++
        }
      })
      if (i === 0 && (t.preguntas?.length ?? 0) < 5)
        mal(archivo, 'texto 1', `${t.preguntas?.length ?? 0} preguntas (los exámenes usan este texto)`)
    })
    const cuentas = new Set((pack.textos ?? []).map((t) => t.preguntas?.length ?? 0))
    if (cuentas.size > 1)
      mal(archivo, 'pack', `los textos no llevan las mismas preguntas: ${[...cuentas].join(', ')}`)
  }
  const totalVfnd = vfndStats.true + vfndStats.false + vfndStats.ng
  if (totalVfnd >= 30) {
    const mayor = Math.max(vfndStats.true, vfndStats.false, vfndStats.ng)
    const pct = Math.round((mayor / totalVfnd) * 100)
    if (pct > 60) {
      mal(`(${niv.id} reading)`, 'vfnd', `sesgo extremo en vfnd: ${pct}% cae en una sola respuesta (${JSON.stringify(vfndStats)})`)
    }
  }

  // --- Writing ---
  for (const { archivo, pack } of packsEn(niv.base, niv.prefijo, 'writing', (f) => f.endsWith('-en.json'))) {
    pack.consignas?.forEach((c, i) => {
      const donde = `consigna ${i + 1}`
      const n = c.respuestaModelo?.trim().split(/\s+/).length ?? 0
      if (!c.respuestaModelo) mal(archivo, donde, 'sin respuesta modelo')
      else if (n < c.minPalabras || n > c.maxPalabras)
        mal(archivo, donde, `la respuesta modelo tiene ${n} palabras y el límite es ${c.minPalabras}-${c.maxPalabras}`)
      if (!c.checklist?.length) mal(archivo, donde, 'sin checklist de autoevaluación')
    })
  }

  // --- Sesgo de posición por nivel ---
  const cuenta = []
  const contar = (q) => {
    if (q?.tipo !== 'opcion_multiple' || !Array.isArray(q.opciones) || q.opciones.length < 3) return
    const i = q.opciones.indexOf(q.respuesta)
    if (i >= 0) cuenta[i] = (cuenta[i] ?? 0) + 1
  }
  for (const { pack } of packsEn(niv.base, niv.prefijo, 'reading', (f) => f.endsWith('-en.json')))
    for (const t of pack.textos ?? []) for (const q of t.preguntas ?? []) contar(q)
  for (const { pack } of packsEn(niv.base, niv.prefijo, 'listening', (f) => f.endsWith('-en.json')))
    for (const d of pack.dialogos ?? []) for (const q of d.preguntas ?? []) contar(q)
  for (const { pack } of packsEn(niv.base, niv.prefijo, 'gramatica', (f) => f.endsWith('-en.json'))) {
    for (const e of pack.ejercicios ?? []) contar(e)
    for (const e of pack.ejerciciosExamen ?? []) contar(e)
  }

  const total = cuenta.reduce((a, b) => a + (b ?? 0), 0)
  if (total >= 50) {
    const mayor = Math.max(...cuenta.map((c) => c ?? 0))
    const pct = Math.round((mayor / total) * 100)
    if (pct > 45)
      mal(`(${niv.id} packs)`, 'opción múltiple', `el ${pct}% de las respuestas correctas cae en la misma posición (${total} preguntas)`)
  }
}

// --- Módulos transversales (Pronunciación, Expresiones, Deletreo, Abreviaciones) ---
const totalTemasA1 = packsEn(DATA, '', 'vocabulario').length

for (const { archivo, pack } of packsEn(DATA, '', 'pronunciacion')) {
  const ids = new Set()
  pack.grupos?.forEach((g, i) => {
    const donde = `grupo ${g.id ?? i + 1}`
    if (!g.id) mal(archivo, donde, 'sin id')
    else if (ids.has(g.id)) mal(archivo, donde, 'id repetido')
    else ids.add(g.id)
    for (const campo of ['titulo', 'dificultad', 'explicacion', 'truco'])
      if (!String(g[campo] ?? '').trim()) mal(archivo, donde, `sin ${campo}`)
    if (!g.ejemplos?.length) mal(archivo, donde, 'sin ejemplos que escuchar')
    if (!Array.isArray(g.pares)) mal(archivo, donde, 'sin la clave `pares` (usa [] si no tiene entrenador)')
    if (g.patron !== undefined) {
      try {
        new RegExp(g.patron)
      } catch (e) {
        mal(archivo, donde, `patrón inválido (${e.message})`)
      }
      if (typeof g.prioridad !== 'number') mal(archivo, donde, 'tiene `patron` pero no `prioridad`')
    }
    g.ejemplos?.forEach((e, j) => {
      for (const campo of ['palabra', 'pron', 'es'])
        if (!String(e[campo] ?? '').trim()) mal(archivo, `${donde}, ejemplo ${j + 1}`, `sin ${campo}`)
    })
    g.pares?.forEach((par, j) => {
      const dondePar = `${donde}, par ${j + 1}`
      for (const lado of ['a', 'b']) {
        if (!par[lado]) { mal(archivo, dondePar, `sin lado ${lado}`); continue }
        for (const campo of ['palabra', 'es'])
          if (!String(par[lado][campo] ?? '').trim()) mal(archivo, dondePar, `lado ${lado} sin ${campo}`)
      }
      if (par.a?.palabra && norm(par.a.palabra) === norm(par.b?.palabra))
        mal(archivo, dondePar, `las dos palabras del par son la misma ("${par.a.palabra}")`)
    })
  })
}

for (const { archivo, pack } of packsEn(DATA, '', 'expresiones')) {
  const textos = new Set()
  pack.grupos?.forEach((g, i) => {
    const grupo = g.titulo ?? `grupo ${i + 1}`
    if (!String(g.nota ?? '').trim()) mal(archivo, grupo, 'sin nota que explique el patrón')
    if (!g.expresiones?.length) mal(archivo, grupo, 'sin expresiones')
    for (const e of g.expresiones ?? []) {
      const donde = `${grupo} · ${e.texto ?? '(sin texto)'}`
      for (const campo of ['texto', 'es', 'literal', 'pron', 'ejemplo'])
        if (!String(e[campo] ?? '').trim()) mal(archivo, donde, `sin ${campo}`)
      if (!['A1', 'A2', 'B1', 'B2'].includes(e.nivel)) mal(archivo, donde, `nivel inválido: ${e.nivel}`)
      if (textos.has(e.texto)) mal(archivo, donde, 'expresión repetida')
      else textos.add(e.texto)
      if (e.literal && norm(e.literal) === norm(e.es))
        mal(archivo, donde, 'el literal y el significado son el mismo: no engaña a nadie')
      if (!(e.tema >= 1 && e.tema <= totalTemasA1)) mal(archivo, donde, `tema fuera de rango: ${e.tema}`)
      const cierre = norm(e.texto ?? '').split(' ').pop()
      if (e.ejemplo && cierre && !norm(e.ejemplo).split(' ').includes(cierre))
        mal(archivo, donde, `el ejemplo no menciona "${cierre}"`)
    }
  })
}

for (const { archivo, pack } of packsEn(DATA, '', 'deletreo')) {
  const vistos = new Set()
  for (const it of pack.items ?? []) {
    const donde = it.texto ?? '(sin texto)'
    for (const campo of ['texto', 'es']) if (!String(it[campo] ?? '').trim()) mal(archivo, donde, `sin ${campo}`)
    if (!/^[A-Za-z]+$/.test(it.texto ?? '')) mal(archivo, donde, 'el texto debe ser una sola palabra de letras')
    if (![1, 2, 3].includes(it.escalon)) mal(archivo, donde, `escalón inválido: ${it.escalon}`)
    if (it.escalon === 1 && (it.texto ?? '').length !== 1)
      mal(archivo, donde, 'el escalón 1 es de letras sueltas')
    if (it.escalon === 3 && !String(it.frase ?? '').includes('{}'))
      mal(archivo, donde, 'el escalón 3 necesita una frase con {}')
    if (it.escalon !== 3 && it.frase) mal(archivo, donde, 'solo el escalón 3 lleva frase')
    if (!(it.tema >= 1 && it.tema <= totalTemasA1)) mal(archivo, donde, `tema fuera de rango: ${it.tema}`)
    const clave = `${it.escalon}:${norm(it.texto ?? '')}`
    if (vistos.has(clave)) mal(archivo, donde, 'repetido en el mismo escalón')
    else vistos.add(clave)
  }
  for (const [escalon, minimo] of [[1, 3], [2, 4], [3, 2]]) {
    const n = (pack.items ?? []).filter((i) => i.escalon === escalon && i.tema === 1).length
    if (n < minimo) mal(archivo, `escalón ${escalon}`, `solo ${n} ítems desde el tema 1, hacen falta ${minimo}`)
  }
}

const AVISOS = ['se escriben', 'solo hablando', 'nunca se escriben', 'solo en chats']
for (const { archivo, pack } of packsEn(DATA, '', 'abreviaciones')) {
  const ids = new Set()
  for (const g of pack.grupos ?? []) {
    const grupo = g.titulo ?? '(sin titulo)'
    if (!String(g.nota ?? '').trim()) mal(archivo, grupo, 'sin nota')
    if (!AVISOS.includes(g.escritura)) mal(archivo, grupo, `aviso de escritura invalido: ${g.escritura}`)
    if (!g.items?.length) mal(archivo, grupo, 'sin items')
    for (const it of g.items ?? []) {
      const donde = `${grupo} · ${it.texto ?? '(sin texto)'}`
      for (const campo of ['id', 'texto', 'es', 'pron', 'ejemplo'])
        if (!String(it[campo] ?? '').trim()) mal(archivo, donde, `sin ${campo}`)
      if (ids.has(it.id)) mal(archivo, donde, `id repetido: ${it.id}`)
      else ids.add(it.id)
      if (it.de && norm(it.de) === norm(it.texto ?? '')) mal(archivo, donde, 'la forma larga es igual que la corta')
    }
  }
}

function listar(titulo, lista) {
  if (!lista.length) return
  console.log(`${titulo}\n`)
  let ultimo = null
  for (const p of lista) {
    if (p.archivo !== ultimo) { console.log(`  ${p.archivo}`); ultimo = p.archivo }
    console.log(`    ${p.donde}: ${p.que}`)
  }
  console.log()
}

if (problemas.length === 0) console.log(`OK — los data packs son coherentes (${NIVELES.map((n) => n.id).join(' + ')}).`)
listar(`${problemas.length} problemas:`, problemas)
process.exit(problemas.length > 0 ? 1 : 0)
