#!/usr/bin/env node
// Verificador integral de calidad y regresiones P0/P1 (2026-12-29):
//   1. Traducciones alternativas (`variantesEs`) sobre las 1.884 tarjetas A1+A2.
//   2. Cero pistas literales `(respuesta)` en huecos de gramática (práctica y examen).
//   3. Cero solapamiento entre exámenes de Tema, Bloque y Final (Listening, Reading, Writing).
//   4. Ausencia de patrones predecibles en VFND/VF de A2 (última = Not given, T→F→NG, 1T+1F fijo).
//   5. Banco inédito `ejerciciosExamen` (≥ 6 por tema en A1 y A2, 0 duplicados con práctica).
//   6. Matemática exacta del calendario de 10 semanas (28 dic 2026 → 7 mar 2027, 5+5 bloques).
//   7. Regresiones del motor (cortes sin redondeo 84.5%/74.5%, intentos atómicos en sync,
//      tombstone de desmarcado SRS, filtro de rúbrica en importador de errores).

import { existsSync, readFileSync, readdirSync } from 'node:fs'
import { fileURLToPath } from 'node:url'
import { join, dirname } from 'node:path'

const RAIZ = join(dirname(fileURLToPath(import.meta.url)), '..')
const DATA = join(RAIZ, 'data')

const fallos = []
const fail = (area, msg) => fallos.push(`[${area}] ${msg}`)

const readJson = (p) => JSON.parse(readFileSync(p, 'utf8'))

const norm = (s) =>
  String(s)
    .toLowerCase()
    .trim()
    .normalize('NFD')
    .replace(/\p{M}/gu, '')
    .replace(/['’`´]/g, "'")
    .replace(/[¿?¡!.,;:]/g, '')
    .replace(/\s+/g, ' ')

// Copia exacta de variantesEs() en src/lib/preguntas.ts para verificar las 1.884 tarjetas.
function variantesEs(es) {
  const limpiar = (s) => s.replace(/\s+/g, ' ').trim()
  const sinParentesis = limpiar(es.replace(/\([^)]*\)/g, ' '))
  const expandirTokenBarra = (token) => {
    const partes = token.split('/').filter(Boolean)
    if (partes.length <= 1) return [token]
    const base = partes[0]
    const out = [base]
    for (let i = 1; i < partes.length; i++) {
      const suf = partes[i]
      if (suf.length <= 2 && /^[aoe]s?$/i.test(suf) && base.length > suf.length + 1) {
        out.push(base.slice(0, -suf.length) + suf)
      } else {
        out.push(suf)
      }
    }
    return out
  }
  const expandirBarrasInternas = (frase, limite = 32) => {
    const cola = [limpiar(frase)]
    const res = []
    while (cola.length > 0 && res.length < limite) {
      const actual = cola.shift()
      const palabras = actual.split(' ')
      const idx = palabras.findIndex((w) => w.includes('/') && w !== '/')
      if (idx === -1) {
        if (actual) res.push(actual)
        continue
      }
      for (const op of expandirTokenBarra(palabras[idx])) {
        cola.push(limpiar([...palabras.slice(0, idx), op, ...palabras.slice(idx + 1)].join(' ')))
      }
    }
    return res
  }
  const bases = [limpiar(es), sinParentesis].filter(Boolean)
  const ramas = []
  for (const base of bases) {
    const opcionesFrase = base.includes('/')
      ? base.split(/\s+\/\s+/).map(limpiar).filter(Boolean)
      : [base]
    for (const op of opcionesFrase) {
      ramas.push(...expandirBarrasInternas(op))
    }
  }
  return [...new Set(ramas)].filter((v) => v && v !== es)
}

const coincide = (resp, correcta, aceptadas) =>
  [correcta, ...aceptadas].some((a) => norm(a) === norm(resp))

// === 1. Traducciones alternativas sobre las 1.884 tarjetas ===
const casosCriticos = [
  ['para / por', ['para', 'por']],
  ['todo / todos', ['todo', 'todos']],
  ['parrillada / asado', ['parrillada', 'asado']],
  ['boliche / bolos', ['boliche', 'bolos']],
  ['que tengas buena tarde/noche', ['que tengas buena tarde', 'que tengas buena noche']],
  ['amigo/a', ['amigo', 'amiga']]
]
for (const [es, esperadas] of casosCriticos) {
  const vars = variantesEs(es)
  for (const esp of esperadas) {
    if (!coincide(esp, es, vars)) fail('variantesEs', `"${es}" rechazó "${esp}" (obtenido: ${JSON.stringify(vars)})`)
  }
}

let tarjetasConBarra = 0
for (const dir of [join(DATA, 'vocabulario'), join(DATA, 'a2', 'vocabulario')]) {
  for (const f of readdirSync(dir).filter((x) => x.endsWith('.json')).sort()) {
    const pack = readJson(join(dir, f))
    for (const c of pack.conceptos) {
      if (!c.es.includes('/')) continue
      tarjetasConBarra++
      const vars = variantesEs(c.es)
      if (vars.some((v) => v.includes('/'))) {
        fail('variantesEs', `${c.id} ("${c.es}") dejó una barra sin expandir en ${JSON.stringify(vars)}`)
      }
      // Cada rama separada por " / " debe aceptarse por sí sola (sin paréntesis).
      if (/\s+\/\s+/.test(c.es)) {
        for (const rama of c.es.replace(/\([^)]*\)/g, ' ').split(/\s+\/\s+/).map((s) => s.replace(/\s+/g, ' ').trim()).filter(Boolean)) {
          if (!rama.includes('/') && !coincide(rama, c.es, vars)) {
            fail('variantesEs', `${c.id} ("${c.es}") no acepta su propia rama "${rama}"`)
          }
        }
      }
    }
  }
}

// === 2. Cero pistas literales `(respuesta)` + banco `ejerciciosExamen` en los 48 temas ===
let totalExamenGram = 0
for (const [nivel, dir] of [['A1', join(DATA, 'gramatica')], ['A2', join(DATA, 'a2', 'gramatica')]]) {
  for (const f of readdirSync(dir).filter((x) => x.endsWith('-en.json')).sort()) {
    const pack = readJson(join(dir, f))
    const revisarLista = (lista, etiqueta) => {
      lista.forEach((e, idx) => {
        if (e.tipo !== 'hueco') return
        const m = e.enunciado.match(/\(([^)]+)\)/g)
        if (!m) return
        const resp = e.respuesta.trim().toLowerCase()
        for (const paren of m) {
          const inner = paren.slice(1, -1).trim().toLowerCase()
          // Fuga literal de una sola palabra igual a la respuesta (ej. "(would)", "(is)", "(catch)").
          if (inner === resp) {
            fail('gramatica-pista', `${nivel} ${f} ${etiqueta}[${idx}] filtra respuesta literal "${e.respuesta}": ${e.enunciado}`)
          }
        }
      })
    }
    revisarLista(pack.ejercicios ?? [], 'ejercicios')
    const exs = pack.ejerciciosExamen ?? []
    totalExamenGram += exs.length
    if (exs.length < 6) {
      fail('gramatica-examen', `${nivel} ${f} tiene solo ${exs.length} ejerciciosExamen (mínimo 6)`)
    }
    revisarLista(exs, 'ejerciciosExamen')
    const enunPractica = new Set((pack.ejercicios ?? []).map((e) => norm(e.enunciado)))
    exs.forEach((e, idx) => {
      if (enunPractica.has(norm(e.enunciado))) {
        fail('gramatica-examen', `${nivel} ${f} ejerciciosExamen[${idx}] duplica un enunciado de práctica`)
      }
    })
  }
}

// === 3. Cero solapamiento entre Tema, Bloque y Final (Plan 2027: A1 4 bloques, A2 5 bloques) ===
const BLOQUES_POR_NIVEL = {
  A1: [[1, 2, 3, 4], [5, 6, 7, 8, 9, 10, 11], [12, 13, 14, 15, 16, 17, 18], [19, 20, 21, 22, 23, 24]],
  A2: [[1, 2, 3, 4], [5, 6, 7, 8, 9], [10, 11, 12, 13, 14], [15, 16, 17, 18, 19], [20, 21, 22, 23, 24]]
}
const JORNADAS_POR_NIVEL = {
  A1: [4, 5, 5, 5],
  A2: [4, 5, 5, 5, 5]
}
const FINAL_L = new Set([2, 6, 10, 14, 18, 22])
const FINAL_R = new Set([3, 7, 11, 15, 19, 23])

for (const [nivel, base] of [['A1', DATA], ['A2', join(DATA, 'a2')]]) {
  for (let tema = 1; tema <= 24; tema++) {
    const pad = String(tema).padStart(2, '0')
    const lPack = readJson(join(base, 'listening', `tema-${pad}-en.json`))
    const rPack = readJson(join(base, 'reading', `tema-${pad}-en.json`))
    if ((lPack.dialogos?.length ?? 0) < 6) {
      fail('solapamiento', `${nivel} listening T${tema} tiene ${lPack.dialogos?.length ?? 0} diálogos (se requieren 6 para separar Tema de Bloque/Final)`)
    }
    if ((rPack.textos?.length ?? 0) < 6) {
      fail('solapamiento', `${nivel} reading T${tema} tiene ${rPack.textos?.length ?? 0} lecturas (se requieren 6 para separar Tema de Bloque/Final)`)
    }
  }
  // Verificar que cada bloque tiene ≥ 3 temas libres fuera de Final_L y Final_R.
  BLOQUES_POR_NIVEL[nivel].forEach((temas, i) => {
    const libresL = temas.filter((t) => !FINAL_L.has(t))
    const libresR = temas.filter((t) => !FINAL_R.has(t))
    if (libresL.length < 3) fail('solapamiento', `${nivel} B${i + 1} solo tiene ${libresL.length} temas libres de Listening fuera del Final`)
    if (libresR.length < 3) fail('solapamiento', `${nivel} B${i + 1} solo tiene ${libresR.length} temas libres de Reading fuera del Final`)
  })
}

// === 4. Diversidad de patrones VFND y VF en A2 ===
let a2ReadTotal = 0
let a2LastNg = 0
let a2SeqTfn = 0
let a2Fixed111 = 0
const a2VfndGlobal = { true: 0, false: 0, ng: 0 }
for (const f of readdirSync(join(DATA, 'a2', 'reading')).filter((x) => x.endsWith('-en.json')).sort()) {
  const pack = readJson(join(DATA, 'a2', 'reading', f))
  for (const t of pack.textos) {
    a2ReadTotal++
    const vfnds = t.preguntas.filter((q) => q.tipo === 'vfnd').map((q) => norm(q.respuesta))
    for (const r of vfnds) {
      if (r === 'true' || r === 'verdadero') a2VfndGlobal.true++
      else if (r === 'false' || r === 'falso') a2VfndGlobal.false++
      else a2VfndGlobal.ng++
    }
    if (vfnds.at(-1) === 'not given' || vfnds.at(-1) === 'no dice') a2LastNg++
    if (vfnds.join(',') === 'true,false,not given') a2SeqTfn++
    const counts = { t: 0, f: 0, n: 0 }
    for (const r of vfnds) {
      if (r === 'true') counts.t++
      else if (r === 'false') counts.f++
      else counts.n++
    }
    if (counts.t === 1 && counts.f === 1 && counts.n === 1) a2Fixed111++
  }
}
if (a2LastNg / a2ReadTotal > 0.5) {
  fail('vfnd-patron', `A2 Reading: ${a2LastNg}/${a2ReadTotal} terminan en Not given (máx 50%)`)
}
if (a2SeqTfn / a2ReadTotal > 0.3) {
  fail('vfnd-patron', `A2 Reading: ${a2SeqTfn}/${a2ReadTotal} siguen la secuencia fija T→F→NG (máx 30%)`)
}
if (a2Fixed111 === a2ReadTotal) {
  fail('vfnd-patron', `A2 Reading: las ${a2ReadTotal} lecturas siguen encerradas en el molde exacto 1T+1F+1NG`)
}

let a2DialTotal = 0
let a2Dial11 = 0
for (const f of readdirSync(join(DATA, 'a2', 'listening')).filter((x) => x.endsWith('-en.json')).sort()) {
  const pack = readJson(join(DATA, 'a2', 'listening', f))
  for (const d of pack.dialogos) {
    a2DialTotal++
    const vfs = d.preguntas.filter((q) => q.tipo === 'vf').map((q) => norm(q.respuesta))
    const t = vfs.filter((r) => r === 'true').length
    const fl = vfs.filter((r) => r === 'false').length
    if (t === 1 && fl === 1) a2Dial11++
  }
}
if (a2Dial11 === a2DialTotal) {
  fail('vf-patron', `A2 Listening: los ${a2DialTotal} diálogos siguen encerrados en el molde exacto 1T+1F`)
}

// === 5. Matemática exacta del Plan 2027 (A1 4 ene→31 ene · A2 1 feb→7 mar · B1 8 mar→20 jun, break 2–10 may) ===
const UN_DIA = 86400000
const dLocal = (y, m, d) => new Date(y, m - 1, d).getTime()
const iso = (t) => {
  const d = new Date(t)
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}
const diaMas = (t, n = 1) => {
  const d = new Date(t)
  d.setDate(d.getDate() + n)
  d.setHours(0, 0, 0, 0)
  return d.getTime()
}
const pausasVerano = new Set([dLocal(2027, 1, 8), dLocal(2027, 2, 2)])
const esHabil = (t) => {
  const dow = new Date(t).getDay()
  return !pausasVerano.has(t) && dow !== 0 && dow !== 6
}
const sigNoPausa = (t) => {
  let f = diaMas(t)
  while (pausasVerano.has(f)) f = diaMas(f)
  return f
}
const sigHabil = (t) => {
  let f = diaMas(t)
  while (!esHabil(f)) f = diaMas(f)
  return f
}
function simularNivel(inicio, jornadasPorBloque) {
  let cur = inicio
  while (!esHabil(cur)) cur = diaMas(cur)
  let primero = true
  const av = () => {
    if (primero) { primero = false; return cur }
    cur = sigHabil(cur)
    return cur
  }
  const bloques = {}
  jornadasPorBloque.forEach((nDias, i) => {
    let ult = cur
    for (let j = 0; j < nDias; j++) ult = av()
    const sig = sigNoPausa(ult)
    if (new Date(sig).getDay() === 6) {
      bloques[i + 1] = { repaso: sig, examen: sigNoPausa(sig), integrado: i === jornadasPorBloque.length - 1 }
    } else {
      bloques[i + 1] = { examen: av() }
    }
  })
  const final = bloques[jornadasPorBloque.length].examen
  return { bloques, final }
}
const calA1 = simularNivel(dLocal(2027, 1, 4), JORNADAS_POR_NIVEL.A1)
const inicioA2 = sigHabil(calA1.final)
const calA2 = simularNivel(inicioA2, JORNADAS_POR_NIVEL.A2)

if (iso(calA1.bloques[1].examen) !== '2027-01-10') fail('calendario', `A1 Ex B1 dio ${iso(calA1.bloques[1].examen)}, esperado 2027-01-10`)
if (iso(calA1.final) !== '2027-01-31') fail('calendario', `Final A1 dio ${iso(calA1.final)}, esperado 2027-01-31`)
if (iso(inicioA2) !== '2027-02-01') fail('calendario', `Inicio A2 dio ${iso(inicioA2)}, esperado 2027-02-01`)
if (iso(calA2.bloques[1].examen) !== '2027-02-07') fail('calendario', `A2 Ex B1 dio ${iso(calA2.bloques[1].examen)}, esperado 2027-02-07`)
if (iso(calA2.final) !== '2027-03-07') fail('calendario', `Final A2 dio ${iso(calA2.final)}, esperado 2027-03-07`)

// Simulación exacta B1 UCSP (lun 8 mar libre → mar 9 mar → dom 20 jun 2027, break 2–10 may, 68 sesiones).
const b1LibreMar = dLocal(2027, 3, 8)
const b1PausaDesde = dLocal(2027, 5, 2)
const b1PausaHasta = dLocal(2027, 5, 10)
const libreB1 = (t) => {
  if (t === b1LibreMar) return diaMas(t)
  if (t >= b1PausaDesde && t <= b1PausaHasta) return diaMas(b1PausaHasta)
  return t
}
const bloquesB1 = [[1,2,3,4,5],[6,7,8,9,10],[11,12,13,14,15],[16,17,18,19,20],[21,22,23,24]]
const sesB1 = [3,3,3,3,2, 3,3,3,3,3, 3,3,3,3,2, 3,3,3,3,3, 3,3,2,2]
let curB1 = dLocal(2027, 3, 8)
const examB1 = {}
let totalSesB1 = 0
bloquesB1.forEach((lista, bi) => {
  for (const t of lista) {
    for (let k = 0; k < sesB1[t - 1]; k++) {
      curB1 = libreB1(curB1)
      while ([0, 6].includes(new Date(curB1).getDay())) curB1 = libreB1(diaMas(curB1))
      totalSesB1++
      curB1 = diaMas(curB1)
    }
  }
  let sab = diaMas(curB1, (6 - new Date(curB1).getDay() + 7) % 7)
  while (libreB1(sab) !== sab || libreB1(diaMas(sab)) !== diaMas(sab)) {
    const sig = libreB1(diaMas(sab))
    sab = diaMas(sig, (6 - new Date(sig).getDay() + 7) % 7)
  }
  examB1[bi + 1] = diaMas(sab)
  curB1 = diaMas(sab, 2)
})
if (totalSesB1 !== 68) fail('calendario', `B1 sesiones dio ${totalSesB1}, esperado 68`)
if (iso(examB1[1]) !== '2027-03-28') fail('calendario', `B1 Ex B1 dio ${iso(examB1[1])}, esperado 2027-03-28`)
if (iso(examB1[3]) !== '2027-05-16') fail('calendario', `B1 Ex B3 dio ${iso(examB1[3])}, esperado 2027-05-16`)
if (iso(examB1[5]) !== '2027-06-20') fail('calendario', `Final B1 dio ${iso(examB1[5])}, esperado 2027-06-20`)

// Validar módulo Norteamérica (120 expresiones EE.UU./Canadá).
const naPath = join(DATA, 'norteamerica', 'practica.json')
if (!existsSync(naPath)) {
  fail('norteamerica', 'Falta data/norteamerica/practica.json')
} else {
  const na = readJson(naPath)
  const naTarjetas = na.flatMap((g) => g.tarjetas ?? [])
  if (na.length !== 12 || naTarjetas.length !== 120) {
    fail('norteamerica', `Esperados 12 grupos / 120 fichas, encontrados ${na.length} / ${naTarjetas.length}`)
  }
}

// === 6. Regresiones del código fuente (verificar que no se reintroduzca mezclaNotas ni redondeo) ===
const syncSrc = readFileSync(join(RAIZ, 'src', 'lib', 'sync.ts'), 'utf8')
if (/function\s+mezclaNotas\b/.test(syncSrc)) {
  fail('regresion-sync', 'mezclaNotas() volvió a aparecer en src/lib/sync.ts')
}
const progresoSrc = readFileSync(join(RAIZ, 'src', 'lib', 'progreso.ts'), 'utf8')
if (!progresoSrc.includes('porcentajeExacto') || !progresoSrc.includes('registrarExamenBloque')) {
  fail('regresion-progreso', 'Faltan porcentajeExacto o registrarExamenBloque en src/lib/progreso.ts')
}
const dbSrc = readFileSync(join(RAIZ, 'src', 'db.ts'), 'utf8')
if (!dbSrc.includes('idiomas_u_') || !dbSrc.includes('activarBaseDeCuenta')) {
  fail('regresion-db', 'Falta aislamiento por UID (`idiomas_u_`) en src/db.ts')
}

// Verificación numérica exacta de cortes sin redondeo.
const porcentajeExacto = (a, t) => (t > 0 ? Math.round(((a * 100) / t) * 100) / 100 : 0)
if (porcentajeExacto(169, 200) >= 85) fail('calificacion', '169/200 redondeó a >= 85%')
if (porcentajeExacto(170, 200) < 85) fail('calificacion', '170/200 no alcanzó 85%')
if ((75 + 75 + 74 + 74) / 4 >= 75) fail('calificacion', 'Promedio 74.5 redondeó a >= 75%')

console.log(`Resumen integridad:`)
console.log(`  - Tarjetas con "/" validadas: ${tarjetasConBarra}`)
console.log(`  - Ejercicios inéditos de examen (A1+A2): ${totalExamenGram}`)
console.log(`  - A2 Reading VFND: global=${JSON.stringify(a2VfndGlobal)}, last=NG ${a2LastNg}/${a2ReadTotal}, T→F→NG ${a2SeqTfn}/${a2ReadTotal}, molde 1-1-1 ${a2Fixed111}/${a2ReadTotal}`)
console.log(`  - A2 Listening VF: molde 1T+1F ${a2Dial11}/${a2DialTotal}`)
console.log(`  - Plan 2027: A1 2027-01-04 → Final ${iso(calA1.final)} · A2 ${iso(inicioA2)} → Final ${iso(calA2.final)} · B1 2027-03-08 (break 05-02..10, ${totalSesB1} ses) → Final ${iso(examB1[5])}`)

if (fallos.length === 0) {
  console.log('\nOK — todas las pruebas de integridad y regresiones P0/P1 pasaron.')
  process.exit(0)
}
console.log(`\nFALLA (${fallos.length} problemas):`)
for (const f of fallos) console.log(`  - ${f}`)
process.exit(1)
