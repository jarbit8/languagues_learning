import Dexie, { type Table } from 'dexie'
import type {
  PalabraEstado,
  ProgresoTema,
  ProgresoBloque,
  ProgresoNivel,
  HistorialExamen,
  PracticaPron,
  PlanEstudio,
  AbreviacionSabida,
  HojaVocab,
  ErrorPropio
} from './types'

// Base local del progreso. Invitados usan 'idiomas'; cada cuenta Google usa su propia
// IndexedDB aislada ('idiomas_u_<uid>') para que cerrar sesión o cambiar de cuenta JAMÁS
// exponga ni mezcle ni borre progreso local de otra persona.
export class IdiomasDB extends Dexie {
  palabras!: Table<PalabraEstado, string>
  progresoTema!: Table<ProgresoTema, number | string>
  progresoBloque!: Table<ProgresoBloque, number | string>
  progresoNivel!: Table<ProgresoNivel, string>
  historialExamenes!: Table<HistorialExamen, number>
  practicaPron!: Table<PracticaPron, string>
  plan!: Table<PlanEstudio, string>
  abreviaciones!: Table<AbreviacionSabida, string>
  hojasVocab!: Table<HojaVocab, string>
  erroresPropios!: Table<ErrorPropio, string>

  constructor(nombre = 'idiomas') {
    super(nombre)
    this.version(1).stores({
      palabras: 'id, estado, proximoRepaso, fechaAprendida',
      progresoTema: 'temaId, estado'
    })
    this.version(2).stores({
      palabras: 'id, estado, proximoRepaso, fechaAprendida',
      progresoTema: 'temaId, estado',
      progresoBloque: 'bloqueId, estado',
      progresoNivel: 'id, estado',
      historialExamenes: '++id, tipo, fecha'
    })
    // v3: qué grupos de pronunciación ya se practicaron. Dexie conserva los datos de las
    // tablas anteriores al añadir una nueva, así que no hay migración que escribir.
    this.version(3).stores({
      palabras: 'id, estado, proximoRepaso, fechaAprendida',
      progresoTema: 'temaId, estado',
      progresoBloque: 'bloqueId, estado',
      progresoNivel: 'id, estado',
      historialExamenes: '++id, tipo, fecha',
      practicaPron: 'id'
    })
    // v4: el cronograma del nivel (una sola fila, id 'a1').
    this.version(4).stores({
      palabras: 'id, estado, proximoRepaso, fechaAprendida',
      progresoTema: 'temaId, estado',
      progresoBloque: 'bloqueId, estado',
      progresoNivel: 'id, estado',
      historialExamenes: '++id, tipo, fecha',
      practicaPron: 'id',
      plan: 'id'
    })
    // v5: qué abreviaciones marcó como sabidas. Otra tabla suelta, como practicaPron: Dexie
    // conserva lo anterior al añadirla, así que no hay migración que escribir.
    this.version(5).stores({
      palabras: 'id, estado, proximoRepaso, fechaAprendida',
      progresoTema: 'temaId, estado',
      progresoBloque: 'bloqueId, estado',
      progresoNivel: 'id, estado',
      historialExamenes: '++id, tipo, fecha',
      practicaPron: 'id',
      plan: 'id',
      abreviaciones: 'id'
    })
    // v6: los estados de una palabra cambian de nombre y de escalón (2026-09-09). La tabla no
    // cambia de forma, así que Dexie no migraría nada por su cuenta: hay que reescribir las
    // filas a mano o el progreso ya guardado se queda con estados que la app ya no entiende.
    //
    //   aprendida (nunca examinada)  → marcada, caja 0
    //   en_repaso caja 1 (la falló)  → fallada, caja 0
    //   en_repaso caja 2 (1 acierto) → aprendida ⭐, caja 1
    //   en_repaso caja 3 (2 aciertos)→ aprendida ⭐⭐, caja 2
    //   dominada                     → dominada, caja 3
    //
    // `proximoRepaso` NO se toca: las fechas que ya tenía siguen valiendo y el siguiente
    // acierto ya reparte con los días nuevos. Mover la fecha aquí le adelantaría o le
    // atrasaría repasos que ya tenía puestos.
    this.version(6)
      .stores({
        palabras: 'id, estado, proximoRepaso, fechaAprendida',
        progresoTema: 'temaId, estado',
        progresoBloque: 'bloqueId, estado',
        progresoNivel: 'id, estado',
        historialExamenes: '++id, tipo, fecha',
        practicaPron: 'id',
        plan: 'id',
        abreviaciones: 'id'
      })
      .upgrade((tx) =>
        tx
          .table('palabras')
          .toCollection()
          // Tipado suelto a propósito: aquí `estado` todavía trae los nombres VIEJOS, que ya
          // no están en `EstadoPalabra`, y con el tipo bueno TypeScript tumba las comparaciones.
          .modify((p: { estado: string; cajaSRS?: number }) => {
            // Una fila sin `cajaSRS` (sincronizada desde otro aparato, o de una versión vieja
            // del esquema) hacía `undefined - 1` = NaN y la palabra acababa en «aprendida» sin
            // ninguna estrella. Se toma la caja 1, que es la más conservadora: si de verdad
            // iba más adelante, el siguiente acierto la vuelve a subir.
            const caja = Number.isFinite(p.cajaSRS) ? (p.cajaSRS as number) : 1
            if (p.estado === 'aprendida') {
              p.estado = 'marcada'
              p.cajaSRS = 0
            } else if (p.estado === 'en_repaso') {
              if (caja <= 1) {
                p.estado = 'fallada'
                p.cajaSRS = 0
              } else {
                p.estado = 'aprendida'
                p.cajaSRS = caja - 1
              }
            } else if (p.estado === 'dominada') {
              p.cajaSRS = 3
            } else {
              p.cajaSRS = caja
            }
          })
      )
    // v7: repara lo que dejó rota la v6 antes de arreglarla. Una fila sin `cajaSRS` salía de
    // la migración como «aprendida» con la caja en NaN, y como `'⭐'.repeat(NaN)` es la cadena
    // vacía, la insignia se quedaba en «aprendida» pelada: todas las palabras se veían iguales.
    // La v6 ya no lo produce, pero a quien la haya corrido no le vuelve a pasar por encima —
    // Dexie ejecuta cada upgrade una sola vez—, así que la reparación va en su propia versión.
    this.version(7)
      .stores({
        palabras: 'id, estado, proximoRepaso, fechaAprendida',
        progresoTema: 'temaId, estado',
        progresoBloque: 'bloqueId, estado',
        progresoNivel: 'id, estado',
        historialExamenes: '++id, tipo, fecha',
        practicaPron: 'id',
        plan: 'id',
        abreviaciones: 'id'
      })
      .upgrade((tx) =>
        tx
          .table('palabras')
          .toCollection()
          .modify((p: { estado: string; cajaSRS?: number }) => {
            if (Number.isFinite(p.cajaSRS)) return
            p.cajaSRS = p.estado === 'dominada' ? 3 : p.estado === 'aprendida' ? 1 : 0
          })
      )
    // v8: RECONSTRUYE el escalón desde `aciertosSeguidos`, que es el único campo que ninguna
    // migración ha tocado nunca — lo escribe solo el SRS (0 al marcar, +1 al acertar, 0 al
    // fallar), así que dice exactamente cuántos aciertos seguidos lleva la palabra, que es
    // justo lo que define la caja.
    //
    // Hace falta porque la v7 reparaba a ojo: a toda fila con la caja rota le ponía ⭐, y si
    // eran muchas dejaba el vocabulario entero con una estrella, aplastando el progreso real
    // en vez de arreglarlo. Aquí no se adivina nada: se recalcula.
    //
    //   0 aciertos y algún fallo → ❌ fallada      0 aciertos y ninguno → 📌 marcada
    //   1 / 2 / 3 aciertos       → ⭐ / ⭐⭐ / ⭐⭐⭐    4 o más              → 🏆 dominada
    //
    // Las `dominada` de antes se respetan aunque lleven 3: se ganaron con las reglas viejas y
    // bajarlas a ⭐⭐⭐ sería cobrarles un repaso que ya habían pagado.
    this.version(8)
      .stores({
        palabras: 'id, estado, proximoRepaso, fechaAprendida',
        progresoTema: 'temaId, estado',
        progresoBloque: 'bloqueId, estado',
        progresoNivel: 'id, estado',
        historialExamenes: '++id, tipo, fecha',
        practicaPron: 'id',
        plan: 'id',
        abreviaciones: 'id'
      })
      .upgrade((tx) =>
        tx
          .table('palabras')
          .toCollection()
          .modify((p: { estado: string; cajaSRS?: number; aciertosSeguidos?: number; fallosTotales?: number }) => {
            if (p.estado === 'dominada') {
              p.cajaSRS = 3
              return
            }
            const aciertos = Number.isFinite(p.aciertosSeguidos) ? (p.aciertosSeguidos as number) : 0
            const fallos = Number.isFinite(p.fallosTotales) ? (p.fallosTotales as number) : 0
            if (aciertos >= 4) {
              p.estado = 'dominada'
              p.cajaSRS = 3
            } else if (aciertos >= 1) {
              p.estado = 'aprendida'
              p.cajaSRS = aciertos
            } else {
              // Sin ningún acierto encadenado: si alguna vez falló, lo último que pasó fue un
              // fallo (cualquier acierto habría dejado el contador en 1 o más).
              p.estado = fallos > 0 ? 'fallada' : 'marcada'
              p.cajaSRS = 0
            }
          })
      )
    // v9: pone las FECHAS de repaso en la escalera nueva. Las migraciones anteriores dejaron
    // `proximoRepaso` intacto a propósito —para no mover repasos ya puestos— y el resultado
    // era una fila que se contradecía a sí misma: «⭐ aprendida · vuelve mañana», cuando ⭐
    // son 2 días. La etiqueta era de la escalera nueva y la fecha de la vieja.
    //
    // La fecha guardada la puso el sistema viejo como `día en que la respondiste + su espera`,
    // así que la espera vieja se resta y se suma la nueva. La caja vieja era la nueva + 1
    // (la v6 mapeó 2→1 y 3→2), y las esperas viejas eran 1 / 3 / 7:
    //
    //   caja 0 (📌 ❌)  vieja 1, esperaba 1 → sigue 1   sin cambio
    //   caja 1 (⭐)      vieja 2, esperaba 3 → ahora 2   un día antes
    //   caja 2 (⭐⭐)     vieja 3, esperaba 7 → ahora 5   dos días antes
    //
    // Solo ADELANTA, nunca retrasa: en el peor caso una palabra ya puesta al día por el código
    // nuevo vuelve un día antes de la cuenta, una sola vez. Nada se manda al pasado.
    this.version(9)
      .stores({
        palabras: 'id, estado, proximoRepaso, fechaAprendida',
        progresoTema: 'temaId, estado',
        progresoBloque: 'bloqueId, estado',
        progresoNivel: 'id, estado',
        historialExamenes: '++id, tipo, fecha',
        practicaPron: 'id',
        plan: 'id',
        abreviaciones: 'id'
      })
      .upgrade((tx) => {
        const UN_DIA = 24 * 60 * 60 * 1000
        const hoy = new Date().setHours(0, 0, 0, 0)
        const ADELANTO: Record<number, number> = { 0: 0, 1: 1, 2: 2, 3: 0 }
        return tx
          .table('palabras')
          .toCollection()
          .modify((p: { cajaSRS?: number; proximoRepaso?: number }) => {
            if (!Number.isFinite(p.proximoRepaso)) return
            const dias = ADELANTO[Number(p.cajaSRS)] ?? 0
            if (!dias) return
            p.proximoRepaso = Math.max(hoy, (p.proximoRepaso as number) - dias * UN_DIA)
          })
      })
    // v10: el examen diario en papel. Tabla nueva y suelta: no hay nada que migrar.
    this.version(10).stores({
      palabras: 'id, estado, proximoRepaso, fechaAprendida',
      progresoTema: 'temaId, estado',
      progresoBloque: 'bloqueId, estado',
      progresoNivel: 'id, estado',
      historialExamenes: '++id, tipo, fecha',
      practicaPron: 'id',
      plan: 'id',
      abreviaciones: 'id',
      hojasVocab: 'id'
    })
    // v11: cuaderno personal de errores importados de speaking/writing. Tabla aditiva suelta.
    this.version(11).stores({
      palabras: 'id, estado, proximoRepaso, fechaAprendida',
      progresoTema: 'temaId, estado',
      progresoBloque: 'bloqueId, estado',
      progresoNivel: 'id, estado',
      historialExamenes: '++id, tipo, fecha',
      practicaPron: 'id',
      plan: 'id',
      abreviaciones: 'id',
      hojasVocab: 'id',
      erroresPropios: 'id, fecha'
    })
    // v12: motor multinivel (A1 + A2). Conserva intactas las claves numéricas de A1 (1..24 / 1..4)
    // para que ningún progreso previo ni sincronización existente pierda datos, y etiqueta las
    // filas legadas con `nivel: 'A1'`. A2+ usa claves con prefijo ('A2:1'..'A2:24', 'A2:1'..'A2:4').
    this.version(12)
      .stores({
        palabras: 'id, estado, proximoRepaso, fechaAprendida',
        progresoTema: 'temaId, estado, nivel',
        progresoBloque: 'bloqueId, estado, nivel',
        progresoNivel: 'id, estado',
        historialExamenes: '++id, tipo, fecha',
        practicaPron: 'id',
        plan: 'id',
        abreviaciones: 'id',
        hojasVocab: 'id',
        erroresPropios: 'id, fecha'
      })
      .upgrade(async (tx) => {
        await tx
          .table('progresoTema')
          .toCollection()
          .modify((t: { temaId: number | string; nivel?: string }) => {
            if (!t.nivel && typeof t.temaId === 'number') t.nivel = 'A1'
          })
        await tx
          .table('progresoBloque')
          .toCollection()
          .modify((b: { bloqueId: number | string; nivel?: string }) => {
            if (!b.nivel && typeof b.bloqueId === 'number') b.nivel = 'A1'
          })
      })
    // v13 (2026-12-29): plan 10 semanas (28 dic 2026 → 7 mar 2027) con 5 bloques por nivel
    // (4+5+5+5+5). Actualiza planes semanales previos que aún arrancaban el 21–22 dic y evita
    // que una aprobación de un bloque viejo de A1 (de 3 o 6 temas) se aplique a otro rango.
    this.version(13)
      .stores({
        palabras: 'id, estado, proximoRepaso, fechaAprendida',
        progresoTema: 'temaId, estado, nivel',
        progresoBloque: 'bloqueId, estado, nivel',
        progresoNivel: 'id, estado',
        historialExamenes: '++id, tipo, fecha',
        practicaPron: 'id',
        plan: 'id',
        abreviaciones: 'id',
        hojasVocab: 'id',
        erroresPropios: 'id, fecha'
      })
      .upgrade(async (tx) => {
        const NUEVO_INICIO = new Date(2026, 11, 28).getTime()
        const VIEJOS_INICIOS = new Set([
          new Date(2026, 11, 21).getTime(),
          new Date(2026, 11, 22).getTime()
        ])
        const PAUSAS_V2 = [
          { desde: new Date(2027, 0, 1).getTime(), hasta: new Date(2027, 0, 1).getTime(), motivo: 'Año Nuevo' },
          { desde: new Date(2027, 1, 2).getTime(), hasta: new Date(2027, 1, 2).getTime(), motivo: 'Cumpleaños 🎂' }
        ]
        await tx
          .table('plan')
          .toCollection()
          .modify((p: PlanEstudio) => {
            if ((p.versionPlan ?? 1) >= 2) return
            if (p.id === 'a1' && p.diasPorTema === 1 && p.findesSoloVocab && VIEJOS_INICIOS.has(p.fechaInicio)) {
              p.fechaInicio = NUEVO_INICIO
              p.pausas = PAUSAS_V2
              p.actualizado = Date.now()
            }
            p.versionPlan = 2
          })

        const NUEVOS_BLOQUES_A1: Record<number, number[]> = {
          1: [1, 2, 3, 4],
          2: [5, 6, 7, 8, 9],
          3: [10, 11, 12, 13, 14],
          4: [15, 16, 17, 18, 19],
          5: [20, 21, 22, 23, 24]
        }
        const temasA1 = await tx.table('progresoTema').toArray()
        const aprobadosA1 = new Set(
          temasA1
            .filter((t: ProgresoTema) => t.estado === 'aprobado' && typeof t.temaId === 'number')
            .map((t: ProgresoTema) => t.temaId as number)
        )
        const bloques = (await tx.table('progresoBloque').toArray()) as ProgresoBloque[]
        for (const b of bloques) {
          if ((b.versionBloques ?? 1) >= 2) continue
          if (typeof b.bloqueId === 'number') {
            const requeridos = NUEVOS_BLOQUES_A1[b.bloqueId]
            if (!requeridos) {
              // Bloque 6 ya no existe en A1 (5 bloques).
              await tx.table('progresoBloque').delete(b.bloqueId)
              continue
            }
            const cubreTodos = requeridos.every((t) => aprobadosA1.has(t))
            await tx.table('progresoBloque').put({
              ...b,
              estado: b.estado === 'aprobado' && cubreTodos ? 'aprobado' : 'en_curso',
              notas: b.estado === 'aprobado' && cubreTodos ? b.notas : undefined,
              versionBloques: 2
            })
          } else {
            await tx.table('progresoBloque').put({ ...b, versionBloques: 2 })
          }
        }
      })
    // v14 (2026-12-29): plan definitivo de 9 semanas (mar 29 dic 2026 → dom 28 feb 2027):
    // A1 en 4 bloques (19 jornadas: 4+5+5+5, Final integrado con B4 el 24 ene) y A2 en 5 bloques
    // (24 jornadas: 5+4+5+5+5, 2 feb libre, Final integrado con B5 el 28 feb).
    this.version(14)
      .stores({
        palabras: 'id, estado, proximoRepaso, fechaAprendida',
        progresoTema: 'temaId, estado, nivel',
        progresoBloque: 'bloqueId, estado, nivel',
        progresoNivel: 'id, estado',
        historialExamenes: '++id, tipo, fecha',
        practicaPron: 'id',
        plan: 'id',
        abreviaciones: 'id',
        hojasVocab: 'id',
        erroresPropios: 'id, fecha'
      })
      .upgrade(async (tx) => {
        const NUEVO_INICIO = new Date(2026, 11, 29).getTime()
        const VIEJOS_INICIOS = new Set([
          new Date(2026, 11, 21).getTime(),
          new Date(2026, 11, 22).getTime(),
          new Date(2026, 11, 28).getTime()
        ])
        const PAUSAS_V3 = [
          { desde: new Date(2027, 1, 2).getTime(), hasta: new Date(2027, 1, 2).getTime(), motivo: 'Cumpleaños 🎂' }
        ]
        await tx
          .table('plan')
          .toCollection()
          .modify((p: PlanEstudio) => {
            if ((p.versionPlan ?? 1) >= 3) return
            if (p.id === 'a1' && p.diasPorTema === 1 && p.findesSoloVocab && VIEJOS_INICIOS.has(p.fechaInicio)) {
              p.fechaInicio = NUEVO_INICIO
              p.pausas = PAUSAS_V3
              p.actualizado = Date.now()
            }
            p.versionPlan = 3
          })

        const BLOQUES_A1_V3: Record<number, number[]> = {
          1: [1, 2, 3, 4],
          2: [5, 6, 7, 8, 9, 10, 11],
          3: [12, 13, 14, 15, 16, 17, 18],
          4: [19, 20, 21, 22, 23, 24]
        }
        const BLOQUES_A2_V3: Record<string, number[]> = {
          'A2:1': [1, 2, 3, 4, 5],
          'A2:2': [6, 7, 8, 9],
          'A2:3': [10, 11, 12, 13, 14],
          'A2:4': [15, 16, 17, 18, 19],
          'A2:5': [20, 21, 22, 23, 24]
        }
        const temas = (await tx.table('progresoTema').toArray()) as ProgresoTema[]
        const aprobadosA1 = new Set(
          temas.filter((t) => t.estado === 'aprobado' && typeof t.temaId === 'number').map((t) => t.temaId as number)
        )
        const aprobadosA2 = new Set(
          temas
            .filter((t) => t.estado === 'aprobado' && typeof t.temaId === 'string' && t.temaId.startsWith('A2:'))
            .map((t) => Number((t.temaId as string).slice(3)))
        )
        const bloques = (await tx.table('progresoBloque').toArray()) as ProgresoBloque[]
        for (const b of bloques) {
          if ((b.versionBloques ?? 1) >= 3) continue
          if (typeof b.bloqueId === 'number') {
            const req = BLOQUES_A1_V3[b.bloqueId]
            if (!req) {
              await tx.table('progresoBloque').delete(b.bloqueId)
              continue
            }
            const ok = req.every((t) => aprobadosA1.has(t))
            await tx.table('progresoBloque').put({
              ...b,
              estado: b.estado === 'aprobado' && ok ? 'aprobado' : 'en_curso',
              notas: b.estado === 'aprobado' && ok ? b.notas : undefined,
              versionBloques: 3
            })
          } else {
            const req = BLOQUES_A2_V3[b.bloqueId]
            if (!req) continue
            const ok = req.every((t) => aprobadosA2.has(t))
            await tx.table('progresoBloque').put({
              ...b,
              estado: b.estado === 'aprobado' && ok ? 'aprobado' : 'en_curso',
              notas: b.estado === 'aprobado' && ok ? b.notas : undefined,
              versionBloques: 3
            })
          }
        }
      })
    // v15 (2026-12-31): Plan de Estudio 2027 definitivo (A1 4 sem 4–31 ene, A2 5 sem 1 feb–7 mar,
    // 0 descansos en verano; B1 universitario 8 mar–20 jun con break parciales 2–10 may).
    // Preserva intactos palabras, progresoTema, historialExamenes y erroresPropios.
    this.version(15)
      .stores({
        palabras: 'id, estado, proximoRepaso, fechaAprendida',
        progresoTema: 'temaId, estado, nivel',
        progresoBloque: 'bloqueId, estado, nivel',
        progresoNivel: 'id, estado',
        historialExamenes: '++id, tipo, fecha',
        practicaPron: 'id',
        plan: 'id',
        abreviaciones: 'id',
        hojasVocab: 'id',
        erroresPropios: 'id, fecha'
      })
      .upgrade(async (tx) => {
        const INICIO_V4 = new Date(2027, 0, 4).getTime()
        const VIEJOS_INICIOS = new Set([
          new Date(2026, 11, 21).getTime(),
          new Date(2026, 11, 22).getTime(),
          new Date(2026, 11, 28).getTime(),
          new Date(2026, 11, 29).getTime()
        ])
        await tx
          .table('plan')
          .toCollection()
          .modify((p: PlanEstudio) => {
            if ((p.versionPlan ?? 1) >= 4) return
            if (p.id === 'a1' && VIEJOS_INICIOS.has(p.fechaInicio)) {
              p.fechaInicio = INICIO_V4
              p.pausas = []
              p.actualizado = Date.now()
            } else if (p.id === 'a2') {
              p.fechaInicio = new Date(2027, 1, 1).getTime()
              p.pausas = []
              p.actualizado = Date.now()
            }
            p.versionPlan = 4
          })

        const BLOQUES_A1_V4: Record<number, number[]> = {
          1: [1, 2, 3, 4, 5],
          2: [6, 7, 8, 9, 10, 11, 12],
          3: [13, 14, 15, 16, 17, 18, 19],
          4: [20, 21, 22, 23, 24]
        }
        const BLOQUES_A2_V4: Record<string, number[]> = {
          'A2:1': [1, 2, 3, 4, 5],
          'A2:2': [6, 7, 8, 9, 10],
          'A2:3': [11, 12, 13, 14, 15],
          'A2:4': [16, 17, 18, 19, 20],
          'A2:5': [21, 22, 23, 24]
        }
        const temas = (await tx.table('progresoTema').toArray()) as ProgresoTema[]
        const aprobadosA1 = new Set(
          temas.filter((t) => t.estado === 'aprobado' && typeof t.temaId === 'number').map((t) => t.temaId as number)
        )
        const aprobadosA2 = new Set(
          temas
            .filter((t) => t.estado === 'aprobado' && typeof t.temaId === 'string' && t.temaId.startsWith('A2:'))
            .map((t) => Number((t.temaId as string).slice(3)))
        )
        const bloques = (await tx.table('progresoBloque').toArray()) as ProgresoBloque[]
        for (const b of bloques) {
          if ((b.versionBloques ?? 1) >= 4) continue
          if (typeof b.bloqueId === 'number') {
            const req = BLOQUES_A1_V4[b.bloqueId]
            if (!req) {
              await tx.table('progresoBloque').delete(b.bloqueId)
              continue
            }
            const ok = req.every((t) => aprobadosA1.has(t))
            await tx.table('progresoBloque').put({
              ...b,
              estado: b.estado === 'aprobado' && ok ? 'aprobado' : 'en_curso',
              notas: b.estado === 'aprobado' && ok ? b.notas : undefined,
              versionBloques: 4
            })
          } else {
            const req = BLOQUES_A2_V4[b.bloqueId]
            if (!req) continue
            const ok = req.every((t) => aprobadosA2.has(t))
            await tx.table('progresoBloque').put({
              ...b,
              estado: b.estado === 'aprobado' && ok ? 'aprobado' : 'en_curso',
              notas: b.estado === 'aprobado' && ok ? b.notas : undefined,
              versionBloques: 4
            })
          }
        }
      })
    // v16 (2026-12-31): mantiene el Plan 2027 (A1 4–31 ene, A2 1 feb–7 mar, B1 8 mar–20 jun)
    // dejando libre el martes 2 de febrero (Cumpleaños 🎂) → A2 queda 4+5+5+5+5 = 24 días exactos.
    this.version(16)
      .stores({
        palabras: 'id, estado, proximoRepaso, fechaAprendida',
        progresoTema: 'temaId, estado, nivel',
        progresoBloque: 'bloqueId, estado, nivel',
        progresoNivel: 'id, estado',
        historialExamenes: '++id, tipo, fecha',
        practicaPron: 'id',
        plan: 'id',
        abreviaciones: 'id',
        hojasVocab: 'id',
        erroresPropios: 'id, fecha'
      })
      .upgrade(async (tx) => {
        const CUMPLE = new Date(2027, 1, 2).getTime()
        const PAUSA_CUMPLE = { desde: CUMPLE, hasta: CUMPLE, motivo: 'Cumpleaños 🎂' }
        await tx
          .table('plan')
          .toCollection()
          .modify((p: PlanEstudio) => {
            if ((p.versionPlan ?? 1) >= 5) return
            if (p.id === 'a1' || p.id === 'a2') {
              const yaTiene = (p.pausas ?? []).some((x) => x.desde === CUMPLE)
              if (!yaTiene) {
                p.pausas = [...(p.pausas ?? []), PAUSA_CUMPLE].sort((a, b) => a.desde - b.desde)
                p.actualizado = Date.now()
              }
            }
            p.versionPlan = 5
          })

        const BLOQUES_A2_V5: Record<string, number[]> = {
          'A2:1': [1, 2, 3, 4],
          'A2:2': [5, 6, 7, 8, 9],
          'A2:3': [10, 11, 12, 13, 14],
          'A2:4': [15, 16, 17, 18, 19],
          'A2:5': [20, 21, 22, 23, 24]
        }
        const temas = (await tx.table('progresoTema').toArray()) as ProgresoTema[]
        const aprobadosA2 = new Set(
          temas
            .filter((t) => t.estado === 'aprobado' && typeof t.temaId === 'string' && t.temaId.startsWith('A2:'))
            .map((t) => Number((t.temaId as string).slice(3)))
        )
        const bloques = (await tx.table('progresoBloque').toArray()) as ProgresoBloque[]
        for (const b of bloques) {
          if ((b.versionBloques ?? 1) >= 5) continue
          if (typeof b.bloqueId === 'string') {
            const req = BLOQUES_A2_V5[b.bloqueId]
            if (!req) continue
            const ok = req.every((t) => aprobadosA2.has(t))
            await tx.table('progresoBloque').put({
              ...b,
              estado: b.estado === 'aprobado' && ok ? 'aprobado' : 'en_curso',
              notas: b.estado === 'aprobado' && ok ? b.notas : undefined,
              versionBloques: 5
            })
          } else {
            await tx.table('progresoBloque').put({ ...b, versionBloques: 5 })
          }
        }
      })
    // v17 (2026-12-31): primera semana de 4 días en cada nivel del Plan 2027:
    // vie 8 ene (A1), mar 2 feb 🎂 (A2) y lun 8 mar (B1) sin tema nuevo.
    this.version(17)
      .stores({
        palabras: 'id, estado, proximoRepaso, fechaAprendida',
        progresoTema: 'temaId, estado, nivel',
        progresoBloque: 'bloqueId, estado, nivel',
        progresoNivel: 'id, estado',
        historialExamenes: '++id, tipo, fecha',
        practicaPron: 'id',
        plan: 'id',
        abreviaciones: 'id',
        hojasVocab: 'id',
        erroresPropios: 'id, fecha'
      })
      .upgrade(async (tx) => {
        const VIE_ENE = new Date(2027, 0, 8).getTime()
        const CUMPLE = new Date(2027, 1, 2).getTime()
        const LUN_MAR = new Date(2027, 2, 8).getTime()
        const PAUSA_ENE = { desde: VIE_ENE, hasta: VIE_ENE, motivo: 'Sin tema · cierre Sem 1 A1' }
        const PAUSA_CUMPLE = { desde: CUMPLE, hasta: CUMPLE, motivo: 'Cumpleaños 🎂' }
        const PAUSA_MAR = { desde: LUN_MAR, hasta: LUN_MAR, motivo: 'Sin tema · Sem 1 B1 de 4 días' }

        await tx
          .table('plan')
          .toCollection()
          .modify((p: PlanEstudio) => {
            if ((p.versionPlan ?? 1) >= 6) return
            const addIfMissing = (nueva: { desde: number; hasta: number; motivo: string }) => {
              if (!(p.pausas ?? []).some((x) => x.desde === nueva.desde)) {
                p.pausas = [...(p.pausas ?? []), nueva].sort((a, b) => a.desde - b.desde)
                p.actualizado = Date.now()
              }
            }
            if (p.id === 'a1' || p.id === 'a2') {
              addIfMissing(PAUSA_ENE)
              addIfMissing(PAUSA_CUMPLE)
            } else if (p.id === 'b1') {
              addIfMissing(PAUSA_MAR)
            }
            p.versionPlan = 6
          })

        const BLOQUES_A1_V6: Record<number, number[]> = {
          1: [1, 2, 3, 4],
          2: [5, 6, 7, 8, 9, 10, 11],
          3: [12, 13, 14, 15, 16, 17, 18],
          4: [19, 20, 21, 22, 23, 24]
        }
        const temas = (await tx.table('progresoTema').toArray()) as ProgresoTema[]
        const aprobadosA1 = new Set(
          temas.filter((t) => t.estado === 'aprobado' && typeof t.temaId === 'number').map((t) => t.temaId as number)
        )
        const bloques = (await tx.table('progresoBloque').toArray()) as ProgresoBloque[]
        for (const b of bloques) {
          if ((b.versionBloques ?? 1) >= 6) continue
          if (typeof b.bloqueId === 'number') {
            const req = BLOQUES_A1_V6[b.bloqueId]
            if (!req) continue
            const ok = req.every((t) => aprobadosA1.has(t))
            await tx.table('progresoBloque').put({
              ...b,
              estado: b.estado === 'aprobado' && ok ? 'aprobado' : 'en_curso',
              notas: b.estado === 'aprobado' && ok ? b.notas : undefined,
              versionBloques: 6
            })
          } else {
            await tx.table('progresoBloque').put({ ...b, versionBloques: 6 })
          }
        }
      })
  }
}

const NOMBRE_INVITADO = 'idiomas'
const nombreBaseDe = (uid: string | null) => (uid ? `idiomas_u_${uid}` : NOMBRE_INVITADO)

const instancias = new Map<string, IdiomasDB>()
function obtenerInstancia(nombre: string): IdiomasDB {
  let inst = instancias.get(nombre)
  if (!inst) {
    inst = new IdiomasDB(nombre)
    instancias.set(nombre, inst)
  }
  return inst
}

let uidActual: string | null = null
let instanciaActual: IdiomasDB = obtenerInstancia(NOMBRE_INVITADO)

export function uidActivo(): string | null {
  return uidActual
}

export function claveScopeUid(): string {
  return uidActual ?? 'guest'
}

export function dbActual(): IdiomasDB {
  return instanciaActual
}

const CLAVE_UID_LEGADO = 'idiomas:uidLocal'
const claveMigrado = (uid: string) => `idiomas:migradoBase:${uid}`

async function contarRegistros(base: IdiomasDB): Promise<number> {
  const cuentas = await Promise.all([
    base.palabras.count(),
    base.progresoTema.count(),
    base.progresoBloque.count(),
    base.progresoNivel.count(),
    base.historialExamenes.count()
  ])
  return cuentas.reduce((a, b) => a + b, 0)
}

async function copiarBase(origen: IdiomasDB, destino: IdiomasDB): Promise<number> {
  const [
    palabras,
    progresoTema,
    progresoBloque,
    progresoNivel,
    historialExamenes,
    practicaPron,
    plan,
    abreviaciones,
    hojasVocab,
    erroresPropios
  ] = await Promise.all([
    origen.palabras.toArray(),
    origen.progresoTema.toArray(),
    origen.progresoBloque.toArray(),
    origen.progresoNivel.toArray(),
    origen.historialExamenes.toArray(),
    origen.practicaPron.toArray(),
    origen.plan.toArray(),
    origen.abreviaciones.toArray(),
    origen.hojasVocab.toArray(),
    origen.erroresPropios.toArray()
  ])
  await destino.transaction('rw', destino.tables, async () => {
    if (palabras.length) await destino.palabras.bulkPut(palabras)
    if (progresoTema.length) await destino.progresoTema.bulkPut(progresoTema)
    if (progresoBloque.length) await destino.progresoBloque.bulkPut(progresoBloque)
    if (progresoNivel.length) await destino.progresoNivel.bulkPut(progresoNivel)
    if (practicaPron.length) await destino.practicaPron.bulkPut(practicaPron)
    if (plan.length) await destino.plan.bulkPut(plan)
    if (abreviaciones.length) await destino.abreviaciones.bulkPut(abreviaciones)
    if (hojasVocab.length) await destino.hojasVocab.bulkPut(hojasVocab)
    if (erroresPropios.length) await destino.erroresPropios.bulkPut(erroresPropios)
    if (historialExamenes.length) {
      await destino.historialExamenes.bulkAdd(
        historialExamenes.map(({ id: _id, ...resto }) => resto as HistorialExamen)
      )
    }
  })
  return palabras.length + progresoTema.length + progresoBloque.length + historialExamenes.length
}

// Cambia la base IndexedDB activa según la cuenta autenticada (o invitado).
// NUNCA mezcla automáticamente datos de invitado sin dueño en una cuenta de Google:
// solo migra la vieja base única `'idiomas'` si estaba explícitamente etiquetada con
// `idiomas:uidLocal === uid`, protegiendo así cuentas compartidas en el mismo navegador.
export async function activarBaseDeCuenta(uid: string | null): Promise<void> {
  const destinoNombre = nombreBaseDe(uid)
  const destino = obtenerInstancia(destinoNombre)
  await destino.open()

  if (uid && !localStorage.getItem(claveMigrado(uid))) {
    const uidLegado = localStorage.getItem(CLAVE_UID_LEGADO)
    if (uidLegado === uid) {
      const legado = obtenerInstancia(NOMBRE_INVITADO)
      await legado.open()
      const [nLegado, nDest] = await Promise.all([contarRegistros(legado), contarRegistros(destino)])
      if (nLegado > 0 && nDest === 0) {
        await copiarBase(legado, destino)
        // Limpia la base compartida vieja para que al cerrar sesión no quede expuesta a invitados ni a otra cuenta.
        await legado.transaction('rw', legado.tables, async () => {
          await Promise.all(legado.tables.map((t) => t.clear()))
        })
      }
      localStorage.removeItem(CLAVE_UID_LEGADO)
    }
    localStorage.setItem(claveMigrado(uid), '1')
  }

  uidActual = uid
  instanciaActual = destino
}

export async function hayDatosInvitado(): Promise<boolean> {
  if (!uidActual) return false
  const invitado = obtenerInstancia(NOMBRE_INVITADO)
  await invitado.open()
  return (await contarRegistros(invitado)) > 0
}

// Importación explícita (solo cuando el usuario pulsa el botón en Cuenta).
export async function importarDatosInvitadoACuentaActual(): Promise<number> {
  if (!uidActual) return 0
  const invitado = obtenerInstancia(NOMBRE_INVITADO)
  await invitado.open()
  const copiados = await copiarBase(invitado, instanciaActual)
  await invitado.transaction('rw', invitado.tables, async () => {
    await Promise.all(invitado.tables.map((t) => t.clear()))
  })
  return copiados
}

// Proxy transparente hacia la instancia Dexie activa (invitado o `idiomas_u_<uid>`).
// Conserva `import { db } from '../db'` intacto en toda la app y mantiene la reactividad de Dexie.
export const db: IdiomasDB = new Proxy({} as IdiomasDB, {
  get(_target, prop) {
    const valor = Reflect.get(instanciaActual as object, prop, instanciaActual)
    return typeof valor === 'function' ? valor.bind(instanciaActual) : valor
  },
  set(_target, prop, value) {
    return Reflect.set(instanciaActual as object, prop, value, instanciaActual)
  }
})
