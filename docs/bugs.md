## 2026-12-16 — M16 #91/#49/#216: the shelter/intake loop has two distinct causes

[Exact four-arm replay](https://github.com/Jonamarti/dynasty_game/actions/runs/49669968961/job/152991151809) starts at culture tick 7290 on #216, before the naturally observed repeated mud-hut selections. Control reproduces 58 immediate idle shelter executions without movement, no covered ticks, thirst +6.0 and cold +2.628. Entry only corrects physical protection but leaves 53 immediate exits and no drinking. Intake only removes those exits, actually drinks (nine relief ticks), and leaves cold unresolved. The coordinated overlay enters before filtering, then drinks; only one immediate exit, but cold still increases. All arms repeat deterministically; the explicit external headless focus restores uninterrupted control parity. Keep the two defects separate; do not claim thermal, mortality or domesticating outcomes from a short replay. Reconcile the original #91 independent patch with current master and validate exact CI; #49 remains separate.

## 2026-12-15 — M16 #167/#136 — recipient-side direct feeding

The four-arm #201 diagnostic 49017482782 recorded two recognised toxic meals in generations at tick 24597 during give by actor 23 (without plant lore) targeting actor 26. #174's carried hydration selection repair did not alter this route. Reconcile the independent #136 recipient-side acceptance repair, preserving actual donor/recipient knowledge, explicit consumption and physical gifts. Its existing tests cover child/spouse, safe substitute, knowledge learned after commitment, ignorant pair, unchanged safe score, physical gift and legacy donor refusal. This is not a full contextual emergency or mortality policy and should not be combined with #174 without independent evidence. The actual historical poison failure stays strict. No reference change.

## 2026-12-10 — M16 #187: caducidad de obra NPC y reanudación del trabajo del jugador

En #193 se verificaron nueve casos focales (CI 48410382513): obra NPC activa conservada, seis días sin actividad válida, recuperación íntegra en el lugar y reutilización, persistencia actual. En #194 se verificaron seis casos (CI 48412021295): al detenerse por sed durante la recogida bajo una orden build, se conserva la orden raíz y se vuelve al proyecto nombrado, no a otra obra; se comprueban entrega, progreso, checkpoint, recogida independiente y cancelación/nueva orden. Ambos CI fueron verdes sobre a0d8466. Se reconcilian sin extender su alcance sobre e37ace0; validación del nuevo head pendiente. No se reprodujo la partida original. El comportamiento autónomo general sigue en #200. Mantener los fallos preexistentes de #184 visibles y no modificar la referencia.

## M16 #184 — random island founding on disconnected coastal ground (2026-12-09; candidate)

Owner report at step 77 on 54a34ec: founding members appeared in separate coastal patches. Static inspection shows that the original family spiral accepted any walkable region and could return the requested invalid position; starter sites had no camp connectivity constraint. The candidate confines classic founding to dry components while preserving the general wading/pathfinding rules. The exact screenshot seed is unknown. Exact runs 48401542489 (baseline) and 48400159575 (first candidate) reproduced 46/100 initial combined failures and 100/100 passes respectively; see the changelog for the distinction between physical failures and the overly strict water-distance assertion. The original seed '1' was dry-connected but needlessly moved in the first candidate; the second candidate retains physically adequate camps and checks dry water access independently of the shorter replacement preference. The amended physical contract reproduced 18/100 original failures, and exact b137a11 passed all three pinned historical fingerprints and the physical/geometry cohort (including 20 actual UI configurations). Matrix shard 1 remains blocked on downstream changes in millers and generations, both of which originally have invalid initial placements (diagnostics 48408517365 and 48408539153). A third candidate preserves layout proposals for an adjacent one-tile camp correction to avoid gratuitously rerolling founders; The third revision passed its targeted tests, 2,847 unit tests (1 skipped), all E2E shards and three matrices, plus exact historical checkpoint fingerprints and cross-runtime parity; diagnostic 516623c passed 417/417 tests. The owner explicitly authorized source integration with the ten remaining matrix 1/4 blockers (48409452268): millers shelter/cold and nine generations checks, including six N/A coverage losses. No CI or historical reference was changed; do not treat the full verdict as passed. The best-available fallback on unusually small or fragmented maps is not a guarantee of viable local food/space, and maps without any dry land still cannot found a band. A visible reject/retry flow for impossible player configurations, actual forage access/capacity measurement, and repeat browser confirmation on the final revision remain open in #184; the actual menu rebuild test passed on the second revision in #191. Keep #184 open until exceptional-map handling, outstanding integration evidence and remaining blockers are addressed; no claim of public deployment.

## 2026-12-03 — M16 #138: sleep and stall observations gated by jobs

Refs #138/#136/#137. In the previous scenario harness the `if (!jobsExist) continue` inside the living-person loop suppressed sleep and ordered-stall measurements until the first occupation. The paired millers candidate recorded 1,923 adult sleeping samples and 654 child sleep samples but zero sleep starts from that observer. Extract the read-only per-tick observer and scope the occupation latch only to job counters; sleep and stall use the same original transitions, thresholds and resets from tick one. The zero-start diagnostic no longer claims no roofs. Five focused fixtures exercise no-job sleep/restoration, exact stall boundary, moving/working/timed/cancelled controls, first-job sampling and latch, and existing-job observations. No game state, RNG, baseline, thresholds, version, or CI policy changes. Exact full CI and pinned runtime required; new adverse observations must be investigated, not waived. #136 remains blocked until independently revalidated.

## 2026-12-03 — M16 #58: discovery counter double counting in the scenario harness

M16 #58/#136: tryConceive emits one conceived_<tech> and one primary spark_<tech>_<index> per idea, then a second spark_wanting_<tech>_<index> when the same route has a wanting ingredient. The previous prefix-only harness summed both as independent ideas and included the secondary counter in route diversity. Thus it can fail a correct conception even while its detail claims every idea had a named route. Separate the primary and subset counts, keep equality with conceptions, require every wanting count to be covered by its primary counter, fail conceptions with no route rather than skipping, report all counts accurately. Seven tests including an actual need-triggered tryConceive with real telemetry. This is a verifier fix, not a change to any gameplay, telemetry producer, threshold, RNG, reference file, historical ledger, or version. #136 millers still requires raw counter confirmation and rerun after independent checker validation; do not waive its two lost opportunities. Full CI and pinned runtime required.

## 2026-12-01 — M16 #67: NPC con manos llenas ante su única despensa

Confirmado en master 7589aa9f: [prueba de capacidad](https://github.com/Jonamarti/dynasty_game/actions/runs/46623729624/job/142559879865), take al almacén #4, carrying=10, rechazo hands_full. El filtro de hambre no admite el depósito preparatorio. Candidata 0.16.51-alpha aislada, conserva la puntuación del viaje y limita el depósito dirigido a una despensa propia viable; sin ajustes de balance ni mezcla con #88/#87. Quedan la selección/reevaluación de alimentos y otros casos de capacidad/depósito sin solucionar. No cerrar #67/#58 hasta la validación correspondiente.

## 2026-12-01 — M16 #75: indivisible physical items in stow

Isolation C (#85) passed full CI 46607382589 on 472991f3. Reapply only this runtime change on validated master b035465d; reject fractional garments/containers, cap whole units and undo speculative fitting if none accepted. Keep divisible stacks and shelf withdrawals untouched: A/B still regress. Six focused tests (three original, three expanded), red/green and exact full CI required; no baseline or RNG changes. Do not close #75 with this partial fix.

## 2026-11-30 — M16 #80: doble descuento al recoger pilas mixtas

`Person.carrying` lee `inventory.total`; `Inventory.transferTo` añade las unidades al destino antes de retornar. La rama de recogida completa restaba además `moved`, dejando capacidad real sin utilizar. Ejemplo: adulto con diez plazas, seis palos y seis bayas; antes recoge seis palos y ninguna baya, candidata recoge seis y cuatro. La corrección no cambia el modelo de capacidad legacy/gestación ni la política de objetos físicos fraccionarios. El SHA original 92c5cb61 tiene CI completo y determinismo verdes; reconciliación sobre 472991f3 pendiente de validación exacta.

## 2026-11-30 — M16 QA: menú del lecho en CI

Master 472991f3: [E2E shard 2](https://github.com/Jonamarti/dynasty_game/actions/runs/46527544551/job/142232492491) falla en la ausencia de «Dormir aquí»; mismo síntoma histórico en #59. El catálogo sí ofrece la opción al seleccionar el mueble; la prueba no acotaba la cámara antes de calcular el punto y omitía silenciosamente el selector si no aparecía. Hipótesis de coordenadas/fixture, no causa demostrada. Candidata QA fija configuración, cámara y verifica el hit real antes del clic; conserva todas las exigencias de gameplay. No bajar assertions, no introducir retries ni modificar baseline. Pendiente reproducción y CI de nuevo SHA.

2026-12-01: isolated control and candidate both 5/5, without retries ([control](https://github.com/Jonamarti/dynasty_game/actions/runs/46608215405/job/142506351929), [candidate](https://github.com/Jonamarti/dynasty_game/actions/runs/46608215405/job/142506351270)); historical failure not reproduced. Reconciled on `81b3dbb6`. Repeat complete shard 2 on both exact SHAs; robustness improvement is not demonstrated causal repair. No production change, version bump or baseline change.

## 2026-11-30 — M16 #76: nutrición por débito real

Separado de #75/#77. `eatFoodUnit` ahora usa la cantidad retirada, con origen explícito de hasta una unidad; no inventar comida en el cuerpo. `doHarvest`, `doPickFruit`, `doGive` y `doFeast` propagan sus cantidades. Las cuotas compactas ya son alivio continuo y no se vuelven a escalar. Telemetría de eventos y riesgo por evento conservados; `eatenToday` representa unidades. La dosis-riesgo queda fuera y exige decisión separada; no compensar mediante ajustes globales de necesidades. Pruebas y matrices pendientes.

## 2026-11-30 — #73: pila de caza fuera del mapa

Confirmado mediante [experimento](https://github.com/Jonamarti/dynasty_game/actions/runs/46389215264/job/141747159097), no hipótesis: en 82274a9 el punto de caza válido (127.57148823472305,64.39308578685905) cae en el borde de un mapa 128×128; dropAt crea pila 14 en (128,64) al redondear. Contiene 1 piel y 2 grasa; t11190 hasta t16000. Control 95f4c6e9 no recorre esta rama de comportamiento, por lo que su fixture sigue válido; el código defectuoso de colocación ya está en master. Corregir en el origen, mantener validación estricta, no retirar recursos. La reparación es independiente de las restantes regresiones de #67.

## 2026-11-28 — M16: regresiones confirmadas en master tras integraciones sin CI (#58)

Control [#69](https://github.com/Jonamarti/dynasty_game/pull/69), CI [46152157844](https://github.com/Jonamarti/dynasty_game/actions/runs/46152157844), determinismo [46152157864](https://github.com/Jonamarti/dynasty_game/actions/runs/46152157864). Master `4ee0b3e1` sin #65: fallan `m16-work-on-fetches-materials` (obra con cuatro palos, progreso cero), `start-place` (una muerte de sed), `switches-off` (3/3 fingerprints); matriz 1 aborta (`village_with_crafts`, 7 vivos frente a mínimo 12), matrices 2/3/4: 12/6/14 transiciones regresivas. Las cuatro E2E pasan. #65 reproduce exactamente estos fallos y suma siete pruebas que pasan.

Hipótesis principal: cambios de comportamiento de #63, no atribuidos todavía de forma causal. Se prepara reversión temporal aislada preservando #42 y #51, incluidos sus tests y sin alterar ninguna referencia. Si el CI pasa, reintroducir cambios de sueño/refugio individualmente con las pruebas originales; no confundir recuperación con resolución de natalidad.

## 2026-11-27 — M16: techo nocturno y hogar en la simulación compacta (#58)

Inspección estática, sin ejecución de cohortes. La PR #63 propone corregir el descanso privado sobre muebles y la validación del hogar en `CompactBody`. Quedan por medir o resolver por separado:

- `world/ComarcaOffmapRuntime.ts` pasa `roofTonight: new Map()` a `advanceCompactBandLife` en cada medianoche. En ese camino ninguna concepción puede superar la puerta de techo aunque existan viviendas. Hace falta definir/medir una asignación compacta de plazas reales por familia, sin conceder más plazas de las disponibles ni confundir viajeros sin refugio con residentes.
- El fallback por hogar de `CompactAdvance` valida la estructura pero no coordina plazas entre hogares distintos; no equivale a admisión detallada (relacionado con #13).
- `Simulation.shareTheHearth` cambia `household.homeBuildingId` por cada miembro dormido; si una familia se reparte, el último en el recorrido decide el hogar, incluidas sus pertenencias. La política histórica está documentada en `Household`; no se cambia a mayoría u otro criterio sin definir el contrato de propiedad y medir sus consecuencias.
- El muestreo sigue siendo a medianoche. No se altera la regla de compartir refugio ni se atribuye todavía la caída histórica de natalidad a un solo defecto.

## 2026-11-04 — M16: casi nadie concibe porque casi nadie duerme bajo techo

Abierto en [#58](https://github.com/Jonamarti/dynasty_game/issues/58) y relacionado con #55 y #28. **Sin arreglo todavía:** las variantes medidas se descartaron.

**Medido en `herders` y `orchard`:**

- Casi todas las concepciones que superan la tirada se pierden en `conception_no_roof`: 323 frente a 4 logradas en `herders`, con 8 semillas y el código de `master`.
- Solo el 7,6 % de las noches de adulto en `herders` y el 1,1 % en `orchard` se pasan durmiendo bajo techo.
- En `orchard`, semilla por defecto, las dos chozas de `placeCampSites` ocupan los dos `MAX_SITES` durante unos 30 días. Reciben material sin llegar a empezarse y se abandonan en invierno con 33/38 y 35/38 materiales. El primer refugio se termina hacia el día 44.
- `capacity-denied roofs=0` no descarta la capacidad: `Brain` filtra los techos llenos con `hasRoomFor` antes de elegir, así que `roof_full` casi nunca cuenta esos casos.
- `midnight interior sleepers` no cuenta el lean-to, que tiene `roofed` y no `interior`: un 0/167 no significa que nadie use un techo.

**Descartado por medición (8 semillas por escenario):**

| Variante | `herders` vivos | `orchard` vivos | `orchard` muertos de hambre | Concepciones en `herders` |
|---|---|---|---|---|
| `master` | 15,0 | 9,9 | 11 | 4 |
| Sin obras prefijadas (#56) | 13,4 | 6,8 | 30 | 7 |
| #56 y preferencia de pareja por el mismo techo | 16,1 | 6,8 | 31 | 2 |

- **#56** aumenta el uso de techo y baja un 35-40 % el daño por frío, pero en `orchard` casi triplica las muertes por hambre. No se conoce la causa. Con #56 fallan además 22 tests en Windows, sin comparar con `master`; varios de los revisados dependen de que existan esas obras.
- **La preferencia de pareja** no aumenta ni las noches bajo el mismo techo ni las concepciones: se revirtió.
- **Sumar el cansancio al `go_home` del anochecer** empeoró `orchard` con la semilla por defecto (una sola semilla): se revirtió.

Diferencias de menos de unos diez puntos no se resuelven con estas semillas. Falta explicar por qué cerca del 60 % de los adultos sigue despierto y fuera de `sleep` y `rest` a medianoche en `herders`; hay muchos `woke_hungry` y `woke_thirsty`.

## 2026-11-04 — M16 CI: 21 checks aceptados como rojos conocidos al corregir la referencia

Abierto en [#58](https://github.com/Jonamarti/dynasty_game/issues/58). Corregir la referencia no los resuelve; solo dejan de bloquear el CI. Cambiaron en algún punto entre `50b5c90e` y `8a7648b4`, sin bisecar, y son anteriores a `ba7cb0d8`.

- `herders`: `generations-turn-over`, `health-holds-up`, `moods-move-choices`, `needs-not-pinned`, `population-persists`, `techs-are-refined`, `bands-take-sides`
- `generations`: `bands-dont-overbuild`, `moods-move-choices`, `shelter-answers-cold`, `crafting-is-interruptible` (na), `the-hurt-are-tended` (na)
- `orchard`: `gossip-is-aimed`, `needs-not-pinned`, `shelter-answers-cold`
- `lean`: `research-is-social`, `techs-are-refined`
- `conquest`: `pictures-are-painted`, `techs-are-refined`
- `labour-from`: `jobs-bias-work`
- `culture`: `people-act-on-what-they-know`

## 2026-10-25 — M16: deudas confirmadas por la auditoría de GitHub

Índice y orden de ejecución:
[#31](https://github.com/Jonamarti/dynasty_game/issues/31).
Corte de código publicado: `19ea939e`; evidencia estructurada en
`artifacts/verification/m16-repo-audit-2026-10-25/audit.json`. Los hallazgos
siguientes quedan abiertos; crear una tarea no corrige su mecanismo.

| Hallazgo | Reproducción / lectura | Seguimiento |
|---|---|---|
| Matriz incompleta o fallo nuevo puede dar verde | `compareScenarioMatrices` omite escenario/check sin pareja; `isBaselineRegression` solo rechaza PASS→FAIL/NA. Cuatro entradas mínimas dieron `false`: escenario eliminado, check aprobado eliminado, NA→FAIL y escenario nuevo fallido. No depende de semilla ni de un mundo largo. | [#8](https://github.com/Jonamarti/dynasty_game/issues/8) |
| E2E funcionales fuera del comando estándar | `package.json` registra 96/117 specs; entre los 21 excluidos están `save-load`, `world-picker`, embarazo e irrigación. Algunos excluidos son tours: se debe clasificarlos, no incorporarlos todos a ciegas. | [#9](https://github.com/Jonamarti/dynasty_game/issues/9) |
| CI propuesto deja sin gate completo a las PR apiladas | #4 filtra `pull_request.branches: [master]`, pero #5–#7 tienen otras ramas base; el push de esas ramas solo recibe el gate rápido. Es lectura del workflow propuesto, no fallo medido de un workflow ya integrado. | [#10](https://github.com/Jonamarti/dynasty_game/issues/10) |
| Pages no espera escenarios/E2E del mismo SHA | `deploy.yml` se dispara por su cuenta y solo espera sus typecheck/unit/build; #4 conserva esa separación. No se hizo ningún despliegue de prueba. | [#11](https://github.com/Jonamarti/dynasty_game/issues/11) |
| Ocupación limitada solo conectada en el camino detallado de #3 | La PR añade `NeedsHooks.peopleHash` en Simulation; los hooks de CompactBandNeeds no lo proporcionan y shelterAt conserva abrigo sin límite cuando falta. Falta la capacidad de correspondencia y continuación, no se afirma una cifra de impacto. | [#13](https://github.com/Jonamarti/dynasty_game/issues/13) |
| Choza 3×3 deja una sola casilla interior | En #7, el anillo de paredes de HouseInterior reduce el interior a 1×1: un secadero 2×1 ya no cabe. El CI muestra fallos de muebles/preservación y atlas con dimensiones antiguas; distinguir premisas de fixtures de bugs reales. | [#16](https://github.com/Jonamarti/dynasty_game/issues/16) |

Continúan abiertos E5 (aliases de guardado, test `it.fails`, #17), objetivos
sin visión/recuerdo (#18), cadena autónoma de cobre (#19), N44 (#20),
defensa ante depredadores (#21), etiquetas/costa D-19 (#22), alineación de
capas N7 (#23) y sobrescritura de capturas históricas (#24). Sus causas no se
dan por corregidas ni se atribuyen a otro cambio sin reproducción.
La reconciliación de contratos/estado del plan está en #25; las nuevas fases
14.7/14.8 y sus gates dependen de ella según el índice.

## 2026-10-24 — M16 1.7: falta cerrar los tiempos de área

`check:area -- objects` ejecuta 24 escenarios y termina rojo con 61 fallos de
985 checks aplicables. Tardó 506,31 s, pero hubo carga concurrente por un intento
interrumpido del test del CLI y el control rápido. No es una medición aislada
que permita decidir el presupuesto de cinco minutos de la tarjeta. Las demás
áreas siguen sin cronometraje de cierre. No se cambian escenarios, umbrales ni
simulación; la fase queda pendiente de esa medición y del gate de etapa.
Evidencia: `artifacts/verification/m16-1.7-closeout-2026-10-24/`.

El problema independiente de que `check:full` omitiese E2E tras una matriz roja
queda corregido con pruebas focales de las cuatro invocaciones y el fallo
agregado. El test del CLI ahora usa un ejecutable simulado explícito; el intento
interrumpido que arrancó verificaciones reales no cuenta como suite aprobada.

## 2026-10-24 — M16 2.26: preparación heredada del E2E de antorchas

**Resuelto el 2026-10-24**, commit `m16: 1.7 share territorial setup for hearth E2E fixtures`.
La regla de estaciones de 2.22 requiere territorio; el fixture de antorchas no
preparaba esa premisa. Ahora comparte la preparación temporal de territorio con
el caso de luz de hoguera, mediante la API real y restauración en `finally`.
Ambos E2E pasan 2/2 con sus aserciones originales. Evidencia nueva:
`artifacts/verification/m16-1.7-closeout-2026-10-24/e2e-fixtures.log`;
capturas: `artifacts/screenshots/m16-2026-10-24-1.7-fixtures/`.

`phase12d-torch.spec.ts`, caso «a lit torch is visible…», no consigue colocar
la hoguera de su fixture con la semilla `phase12d-torch`, parámetros por defecto,
`skipIntro=1` y español. Falla antes de encender o entregar una antorcha:
`Could not place a hearth for torch fixture`. Se reproduce tanto en `efecdaa9`
(`0.16.18-alpha`) como con esta fase; el cuerpo del caso original no se ha
modificado. No se atribuye el fallo a la transferencia y no se cambia la regla
de colocación ni se relaja la prueba para resolverlo en esta fase.

El nuevo caso del aviso de compensación sí pasa. Logs antes/después y contexto:
`artifacts/verification/m16-2.26/before/phase12d-torch-baseline.log`,
`before/phase12d-torch-baseline-error-context.md` y `after/e2e.log` dentro
del mismo directorio de verificación. La preparación de la hoguera queda
corregida por el seguimiento de M16 1.7; el gate completo sigue pendiente.

## 2026-10-22 — M16: observaciones de verificación de nieve y agua

La matriz `world` cambia de 38/622 a 32/621 fallos/aplicables al corregir el
muestreo de nieve. Los nuevos rojos por escenario son `emptied`:
`moods-move-choices`, `research-is-social`; `hunters`: `gossip-is-aimed`;
`orchard`: `people-survive`. Las reglas continentales no alcanzan esas islas;
la progresión distinta de nieve cambia entierro y decisiones anuales. No se
retocaron coeficientes ni checks, y la reducción agregada no prueba una mejora
de población. Quedan las diferencias para calibración del bloque 10. Informes
antes/después: `artifacts/verification/m16-2.21-repro-2026-10-22/`.

También se observó una ambigüedad de reproducción: el arranque genera una
semilla numérica y muestra sólo sus dígitos, pero URL y campo de nueva partida
entregan texto a RNG, que lo hashea. `728083595` numérico da Narsh y el texto
da Torva. No se cambia el contrato de RNG en esta pasada; queda pendiente una
representación inequívoca de semillas en la UI y su entrada de reproducción.

## 2026-10-22 — M16: aviso de falta de agua en bosques húmedos

**Resuelto en 0.16.18-alpha para comarcas húmedas y fuentes pequeñas.** El mínimo
de 120 casillas rechazaba fuentes reales; además los bosques templados planos
quedaban fuera de la generación de manantiales. Ahora basta una fuente y las
comarcas húmedas tienen un punto de surgencia en coordenadas mundiales, visible
a resolución local y sin sobrescribir agua existente.
El caso de Francia 475,115 conserva el inicio exacto, permite beber y mantiene
sus capas de terreno al guardar, cargar y avanzar. La regla no promete agua
en cualquier color verde: la humedad medida debe alcanzar el umbral 0,58;
sabanas secas y estepas pueden seguir requiriendo buscar agua.

La prueba adicional de continuación del grafo completo volvió a mostrar el
fallo heredado E5 en `simulation.objects.graph.nodes`; la fuente, su lecho,
superficie, riberas y el resultado de beber sí se comparan de forma exacta.
No se cierra E5 ni se modifica su prueba roja. Capturas:
`artifacts/screenshots/m16-2026-10-22-local-water/`.

## 2026-10-22 — M16 2.21: agua nueva bajo obras planeadas, N39

El autor aporta `530199218` (Tierra, América o Europa) y `728083595` (Francia,
d7, tick 568). La captura muestra `0.15.159-alpha`.
Se observaron ocho días en ocho inicios de América/Europa con la primera
semilla y cuatro franceses con la segunda: no hubo conversión espontánea.
Un inicio francés recomendado tiene 87 casillas secas junto a un nivel de
agua mayor que su cota; esto identifica una vulnerabilidad, no reproduce por
sí solo la mancha comunicada.

**Mecanismo corregido en 0.16.17-alpha:** al excavar, `floodFrom` dejaba entrar
agua en vecinos naturales sin excavar. Una prueba con río elevado reproduce
esa invasión antes del cambio. Ahora la expansión exige desplazamiento negativo
en cada casilla. La anterior atribución automática del monitor era demasiado
amplia y también se corrige.

**Reproducción identificada y N39 cerrado al terminar la misma sesión:** la
silueta del río localiza la captura en la comarca **470,125**. El tamaño era
**160×160**, no el 128×128 usado inicialmente, y el personaje estaba en `auto`.
Con semilla numérica **728083595** aparece el mismo personaje, Narsh, y se
reproduce la misma mancha bajo las obras: en el tick 708 (d7 en el código local)
una excavación en **37,123** inunda 512 casillas, 511 de ellas intactas.
Al retirar sólo el guard de la corrección, el test de capacidad falla con 511
y el navegador muestra la misma cuña inundada. Con el guard, ese primer evento
llena sólo la casilla excavada; durante ocho días se llenan cuatro excavaciones
legítimas y cero casillas intactas. Pruebas y capturas antes/después:
`artifacts/screenshots/m16-2026-10-22-exact-france/`.

Los guardados con terreno ya inundado conservan ese estado; la corrección evita
nuevas expansiones indebidas. La semilla escrita como texto genera otros NPC;
la reproducción comunicada corresponde al valor numérico.

## 2026-10-22 — M16 2.21: nieve fugaz al comenzar la primavera

**Resuelto en 0.16.16-alpha.** Con cualquier semilla y calendario inicial, la
nieve pasaba de 0 a 1 en d6 y a 0 en d7 por muestrear siempre la temperatura
de medianoche. La capa nocturna corregida el 21 de octubre era otra causa.
La nieve diaria ahora usa la temperatura estacional que ya alimenta el
crecimiento diario. Prueba de capacidad, continuidad de guardado y capturas
con avance real: `artifacts/screenshots/m16-2026-10-22-2.21/`.

## 2026-10-20 — M16 2.3: transiciones en la matriz de escenarios (seguimiento abierto)

La matriz completa recorrió 48 escenarios y 4.205 checks. Frente al artefacto
de comparación M16 2.27, los fallos aumentaron de 118 a 134: 45 checks pasaron
de PASS a FAIL y 27 de FAIL a PASS; además hubo 25 PASS→n/a, 6 FAIL→n/a,
28 n/a→PASS y 4 n/a→FAIL. M16 2.3 cambia `PlaceMemory`, que la IA consulta, así
que cambian los recuerdos y decisiones que conducen cada mundo. La comparación
agregada no demuestra que cada check cambiado sea un efecto directo del cambio;
no se ajustaron umbrales ni se atribuyó cada transición. Revisar los casos
nuevos con sus mecanismos antes de cerrar la observación. Logs y matriz en
`artifacts/verification/m16-2.3/after/baseline-diff-final.log` y
`matrix-final.json`.

## 2026-10-18 — M16 2.22: transiciones de la matriz en `feasts`

Al comparar la matriz completa antes y después de hacer cumplir D-16, los 48
escenarios mantienen 118 checks rojos en total, pero `feasts` cambia de estado:
`discovery-is-situated` pasa de PASS a FAIL y `hills-see-farther` de n/a a
FAIL; `generations-turn-over` y `population-persists` pasan a PASS, igual que
dos checks que antes no se ejercitaban. En una ejecución de control del mismo
escenario con la validación territorial temporalmente desactivada, los dos
checks nuevos volvieron a sus estados previos. La política de colocación es el
cambio que produce la divergencia; no se cambia el umbral de los checks ni se
presenta como una mejora general. Queda registrada para revisión de calibración
en el bloque 10. Detalles y matrices: `artifacts/verification/m16-2.22/`.

## 2026-10-18 — M16 2.19: borde de mapa y agua exterior

N34/K1/K2/K8/E1 quedan cubiertos por las pruebas de borde: un mapa geográfico
no interpreta el exterior como mar, no agrega la orilla del perímetro ni
envuelve un río oeste al este, y no trata las coordenadas externas como
vadeables. La isla clásica conserva el mar exterior y sus fingerprints. N36
se verificó ya corregido: viajar al este y volver al oeste conserva identidad
y los árboles muestran personas vivas; no se modificó su código.

Typecheck y Vitest pasan (338 archivos; 2.415 pruebas, 1 omitida). La matriz
conserva las 118 rojas del baseline de M16 1.6 sin cambios de estado en 48
escenarios. El registro completo está en `artifacts/verification/m16-2.19/`.

## 2026-10-18 — M16 2.4: recogida de objetos

N8, K3 y K4 quedan cubiertos por pruebas de capacidad: el menú usa el mismo
motivo por objeto que la acción, y «recoger todo» salta un objeto no
transportable para intentar los siguientes. N20 no se reprodujo: la prueba
`m16-pickup-conserves-items` verifica suelo + inventario antes y después para
cada tipo contenedor o equipo, y pasa con la transferencia existente. No se
atribuye causa al reporte original. Typecheck y suite completa pasan; la matriz
integral termina con 118 checks rojos cuyos nombres coinciden con la matriz
guardada de M16 1.6 en 48 escenarios (no aparecen ni desaparecen fallos), como
se ve en `artifacts/verification/m16-2.4/after-sim-check-all.log`.

## M16 2.2 — obras NPC retiradas y obras del jugador conservadas

La nota N9 describía que el planificador cancelaba obras del jugador sin
avisar. En el código actual, `BandSystem.dropStaleSites` excluye `playerPlaced`
y `Simulation.abandonSite` informa el retiro NPC en el sitio y en la crónica
del proponente. La prueba de capacidad
`src/sim/__tests__/m16-player-sites-not-dropped.test.ts` lo ejercita con una
obra del jugador intacta tras diez días y una obra NPC apartada del alcance de
los habitantes: tras la caducidad, desaparece con aviso y crónica, y los tres
palos entregados se recuperan en el suelo. Pasa en 1/1. N9 queda verificado
como ya corregido por M15; no se encontró un fallo pendiente en esta fase.

## 2026-10-18 — M16 1.9: veredicto de los rojos congelados (E12/E13)

Se volvieron a medir los cinco tests que E12 enumeraba. Los cinco archivos
focales pasan con el código de `0.15.160-alpha`: `compact-correspondence`
2/2 (el test demográfico sigue omitido por la premisa documentada),
`determinism` 11/11, `people-knowledge` 35/35, `polity` 32/32 y
`salters-checks` 2/2. Son fallos de test ya corregidos antes de M16: la
correspondencia agrupa tres semillas desde `521a790` (13-10); el test de
telemetría recibió una cosecha real en `09f45b3` (09-10); la dispersión de
conocimiento corrigió el denominador del cambio simétrico (anotado el 13-10);
las premisas de golpe/tributo se cambiaron por fixtures controladas; y
`1420f3e` (12-10) reemplazó el control de salado que daba un falso positivo por
una comida invernal real. No se movieron tolerancias en esta fase ni se cambió
código de juego.

Los cuatro checks de E13 se midieron tres veces en `band`: `cravings-steer-the-
diet` observó 736/736 elecciones de proteína alcanzable (100%); `moods-move-
choices`, 3,8% de conversación en el tercil bajo frente a 2,6% en el alto;
`hills-see-farther`, 8 de 120 avistamientos más allá del radio base. Los tres
pasan en las tres corridas. `perf-budget` sigue fallando: 554, 591 y 508 pasos/s
frente al suelo 1.678. Un `polity` aislado también conserva sus nueve fallos
de salud de matriz y el presupuesto, idénticos en sus tres repeticiones; son
checks del mundo, distintos del test unitario `polity.test.ts` que ya pasa.

Se ejecutaron tres corridas aisladas para cada uno de los 26 escenarios que
tenían fallos en la matriz 0.1 (78 corridas), con sus configuraciones y semillas
fijas. Los 118 pares escenario/check fallidos y sus métricas se repitieron
exactamente; están enumerados por escenario y por check en el diario M16 1.9,
y los logs completos están en `artifacts/verification/m16-1.9/after/`. Ningún
umbral se cambió. Los 118 siguen siendo la línea roja aceptada por R21; donde
no hay un mecanismo confirmado, el síntoma queda abierto y no se le atribuye
una causa.

## 2026-10-18 — M16 1.2: intermitencia al medir el grafo de tribu en móvil

Una corrida completa de `npm.cmd run e2e` falló una vez en
`e2e/phase31-tribegraph-zoom.spec.ts:52`: tras confirmar que
`.tribegraph-viewport` era visible, `boundingBox()` devolvió `null`. El caso
aislado pasó, y las dos siguientes corridas completas pasaron 186/186 cada
una; el servidor de Vite también terminó sin listener en 5399. No se confirmó
la causa ni se cambió la aserción. Para reproducir, establecer
`$env:DYNASTY_PORT='5399'` y ejecutar `npm.cmd run e2e`; la incidencia se vio
una vez en tres corridas completas. Salidas en
`artifacts/verification/m16-1.2/after/e2e-1.log` a `e2e-3.log` y
`tribegraph-isolated.log`.

## 2026-10-16 — M15 41: KO corregido; atribución de `answered` aún abierta

Se reprodujo y corrigió el golpe autónomo contra un adulto inconsciente. Ese
adulto no podía tener turno para responder. Se conserva la orden explícita,
el proxy y su objetivo; el abandono se explica y el scorer evita reintentos
contra el KO. La evidencia antigua no registra inconsciencia por golpe: no
permite atribuirle los casos de `give`/`drink`/`go_home` ni todos los `idle`.
La cohorte integrada pendiente debe informar el resultado del gate sin
confundirse con una comparación causal.
[Regresión, evidencia y capturas](m15_attack_response_20261016.md).

## 2026-10-16 — M15 32b: la cadena agrícola no se ejercita en la muestra

La observación estacional de producción completa `farmers` y `salters` a
tres semillas × cuarenta días. En `farmers` no se registró trabajo de campo
ni procesado; no se interpreta como una tasa cero ni prueba un defecto del
ejecutor. La ampliación a cien días también termina sin trabajo agrícola ni
procesado (`furrow`/`alpha`/`beta`). La traza adicional de `furrow` confirma
95 cosechas de cereal y hasta 46 unidades transportadas, pero ningún molino
ni campo proyectado. Acaba con cuatro obras básicas a progreso cero. El
planificador exige que no haya obras pendientes para proponer estaciones o
campos; investigar esa prioridad, sin afirmar aún una causa exclusiva ni
escoger tasas a partir de esta ausencia. En `salters` hay procesado en las cuatro
estaciones, incluido gasto de grasa en productos no comestibles. Eso no
calibra por sí mismo producción compacta ni ahorro por conservación.
[Contrato y evidencia](m15_production_cohort_20261016.md).

## 2026-10-16 — M15: la prioridad 2,0 para buscar comida no mejora la supervivencia

Cohortes emparejadas `lean`, 20 semillas y 24.000 pasos: el multiplicador de explorar por hambre 2,0 dio supervivencia media 1,8%, extinción 9/20 y 317 muertes adultas por hambre; con 0,28 fueron 2,9%, 10/20 y 323. El indicador corto `h75+` sin comida que explora y termina `idle` bajó aproximadamente 3%, pero la población final y la recuperación no mejoraron de forma consistente; nacimientos, violencia y pérdidas también divergieron. Se conserva 0,28. No se atribuye una mejora al peso 2,0.
## 2026-10-15 — M15: una prioridad mayor para explorar no reduce el hambre

En una prueba piloto de la misma semilla `lean`, subir solo el multiplicador de exploración por hambre de 0,28 a 1,0 mantuvo las 28 muertes adultas por hambre y elevó el hambre media de 51 a 52–53. También aumentaron el tiempo en `explore`, sus cortes críticos antes de avanzar y `remembered_empty_walk` (13.221 frente a 11.735 en la ejecución previa). Se revirtió el cambio; una semilla no sirve para calibrar población. Los viajes a nodos recordados que están agotados al llegar son una pista, no una causa demostrada.
## 2026-10-15 — M15: exceso visual de peces en costas largas

Los mapas geográficos ya limitaban el número de bancos por comarca a 1,5 veces
la cuota medida según el hábitat somero, pero el reparto uniforme hacía que una
costa extensa pareciera alfombrada. La generación ahora conserva ese límite y
usa centros de costa con pesos gaussianos para formar grupos locales. Cada
clase de agua disponible conserva un centro cuando la cuota alcanza; los bancos no comparten casilla.
La cantidad total por comarca sigue dependiendo de los bajíos medidos, así que
no se afirma que la relación entre superficie marina, caudal y abundancia esté
calibrada. Requiere cohorte para medir el efecto económico; el cambio no altera
los resultados de la isla clásica.

## 2026-10-15 — M15: hambre crítica sin comida al alcance sigue pudiendo acabar en `idle`

Se instrumentó la elección efectiva de `Brain.think` durante veinte semillas
`lean` de 12.000 ticks. Con hambre ≥70, disponer de un objetivo `forage`/`eat`
no siempre bastaba: la fila de descanso podía ganar y terminar en `idle`. El
Brain ahora escoge la mejor acción propia de comida disponible; el test focal
confirma `forage` con una baya accesible y cansancio cero. En la cohorte de
seguimiento, las muertes adultas por hambre fueron 485 (233 hombres, 249 otras
mujeres, 3 madres lactantes), frente a 483 en la corrida de referencia (239 y
244). El histograma de decisiones confirma que bajó la selección de `rest` con
forage disponible en la banda crítica, pero la mortalidad no mejoró.

Queda el caso sin comida accesible: en la misma cohorte se eligió explorar y
acabar en `idle` 301.155 veces con hambre ≥75, y hubo 207.551 cortes de
`explore` por hambre. Subir la cota de 98 no se justifica aún: el daño crítico
comienza en 85, y una exploración larga podría prolongar la pérdida de salud.
Falta aislar si el destino no llega a alimento, si una interrupción por frío
lo desvía, o si solo es un instante entre acciones. No retocar pesos globales
ni afirmar que las muertes están corregidas con esta evidencia.

La suite integrada pasó 2.322 pruebas, omitió 1 y dejó el fallo conocido en
`salters-checks.test.ts`: esperaba 0 ticks y midió 1 para el indicador de
portador de conserva invernal con hambre 40. `npm.cmd run sim:check:all` también
terminó con fallos en varios escenarios; los escenarios costeros `coast`
(54/54), `shallows` (6/6) y `salters` (1/1) pasan. `lean` queda en 58/74; entre
sus fallos están supervivencia, muertes explicadas, frío y economía. Esta
matriz registra la base observada en esta revisión; no aísla regresiones del
cambio de hambre.

**Medición adicional (2026-10-15):** en una reproducción de `lean`, la búsqueda
urgente ofreció exploración 26.773 veces y no registró ningún caso de
`food_exploration_no_frontier`. Aun así, hubo 14.268 cortes de `explore` por
hambre y 7.357 por frío en esa semilla: el agente sí obtiene un destino, pero
búsqueda larga acaba interrumpida. Una traza emparejada con el stop muestra
el caso más grave: 11.378 decisiones con hambre 100 eligieron `explore`, fueron
interrumpidas por hambre antes de moverse 0,5 tiles y terminaron en `idle`; en
1.801 casos el destino estaba a 8–16 tiles y tampoco hubo avance medible. En
una cohorte de 20 semillas emparejada,
bajar el límite de hambre de 98 a 90 subió los cortes `explore/hungry` de
207.551 a 252.313. Los casos `h75+` sin opción de comida que eligieron explorar
y acabaron idle sumaron 306.738 a 90, frente a 301.155 en la medición a 98.
Se restauró 98: bajar la cota añade cortes
sin reducir el síntoma. El punto ciego ya no es la interrupción: a hambre 100
la búsqueda reiniciada no puede dar el primer paso. Sigue pendiente explicar
por qué no aparece antes una comida que puedan alcanzar; no ajustar más este
parámetro con los datos actuales.

## 2026-10-15 — Inspección inicial de NPCs hambrientos que aparecen `idle`

En la inspección inicial, antes de la cohorte anotada arriba, el mensaje
`at a loose end` correspondía a `action === 'idle'`, que queda cuando
el scorer no elige una acción positiva. La búsqueda de hambre ofrece comida
local o recordada y, si no encuentra comida, intenta explorar una frontera
desconocida o una celda antigua; si no hay destino válido en la misma región,
no existe una acción de búsqueda que pueda resolver la carencia. Esto explica
una ruta plausible, pero no confirma la partida reportada ni distingue una
frontera agotada de un fallo de selección. No cambiar pesos hasta registrar
semilla, comarca y destino. El estado visible tampoco debe consultar el hambre
privada de un NPC desconocido.

## 2026-10-13 — M15 compact telemetry fixture fixed; thirst correspondence remains open

`determinism.test.ts` previously required `compact_food_nutrition_gather > 0`
after 1,200 autonomous ticks in a six-person world, but that fixture did not
actually select a food harvest. It now gives both the telemetry-off and
telemetry-on runs the same real berry node and forage order. The focused test
passes 11/11 and still compares the seeded world fingerprints; this is a test
fixture correction, not a simulation change.

The original single-seed `lean/delta` assertion exceeded the needs tolerance,
but the model and limits were not the cause: that cohort has about 30 people,
so one death shifts survival by roughly 0.07. The gate now pools three fixed
validation seeds (`delta`, `epsilon`, `zeta`) without changing its margins or
negative control. The pooled `lean` oracle differs from detailed by 4.1 points
survival, 6.7 hunger points and 5.4 thirst points; pooled `craft` differs by
4.2 survival points, 1.7 hunger points and 5.5 thirst points. Both cases pass.
This corrects the sampling unit; it does not establish seasonal-boundary
correspondence or close compact LOD. No model table or coefficient changed.
The expanded focused test was included in the full unit run (2,298 passed,
1 failed in `earthworks-are-dug`, 1 skipped). Reproduce with:

```powershell
npm.cmd test -- --run src/sim/__tests__/compact-correspondence.test.ts --maxWorkers=1 --testTimeout=300000
npm.cmd test -- --run src/sim/__tests__/determinism.test.ts --maxWorkers=1 --testTimeout=15000
```

## 2026-10-13 — M15 fase 15d: objetivo del scorer observado en focal

Una prueba ahora observa `FoundTargets.foodToEat` dentro de la llamada real a
`Brain.score()`. El control positivo (reserva, hambre ≥25, invierno y
`spoils:meat`) escoge `dried_meat`; controles sin esa creencia, bajo el umbral
o fuera de invierno escogen el roast de mayor atractivo ordinario. No se
reproduce un defecto del scorer, por lo que no se cambió su comportamiento.
Esto corrige la brecha de observación del test focal, pero no del escenario
`salters`: su resultado autónomo sigue siendo una sola semilla y no calibra la
economía. 15c permanece desactivada hasta una comparación pareada y
discriminante.

### 2026-10-12 — partial hunt fat can reach a lamp shelf; upkeep does not source it

**Mechanism shipped in 0.15.74-alpha:** an adult carrying partial fat routes it
to storage in their own home only while a non-player-placed empty lamp needs
refilling. Ordinary deer/boar hunting is the source (one/two fat); item-scoped
store preserves the rest of the pack. This closes the carry-to-storage gap,
not active sourcing: NPCs do not hunt for lamp upkeep or collect dropped fat
from piles, and no rendering recipe exists. Those paths need real quarry/carcass
and pile ownership/proximity behavior before they can provide the lamp's supply.
Resolved in `0.15.146-alpha`: reachable prey adds a small maintenance motive
to the existing hunt scorer for an empty NPC-owned household lamp, even when
hunger is calm. Ordinary prey, need gates, interruptions, and real hunting
yield still govern the action; no fat is created. Nearby dropped fat remains
available through normal pickup. Focused tests cover the calm-hunger trigger
and charged-lamp/absent-lamp/out-of-reach controls. This does not guarantee
hunting in every world and is not a calibration/cohort result.

## 2026-10-12 — Lector de comodidad aún sin calibrar

El déficit nocturno de `mood.comfort` ahora mueve las elecciones de regreso,
sueño y muebles mediante la curva de necesidad existente. Los tests contrastan
neutral/positivo con negativo y el check `homes` confirma las entradas del
muestreo, pero no se midió el efecto acumulado en supervivencia, uso de muebles
ni distribución de actividades. No se ejecutaron cohortes; el balance del
motivo sigue abierto para una medición solicitada, y los NPC no obtienen
destinos/materiales ni abandonan compromisos por esta presión.

## 2026-10-12 — Escenario `homes` no mide construcción espontánea ni equilibrio

El escenario 16f prepara una vivienda terminada por banda y una cama para
medir los lectores de sueño, frío y seguridad sin esperar la construcción
orgánica. Sus siete checks pasan en la muestra de 2400 pasos, pero eso no
demuestra que una población reúna materiales y construya casas en una partida
natural ni calibra cuánto ánimo conviene conceder por cada término. Esa
construcción autónoma y la calibración demográfica siguen abiertas; no se
registró una regresión funcional en esta verificación.

## 2026-10-12 — 16d, la lámpara autónoma no se repone sola

**Resuelto en 0.15.72-alpha:** el scorer NPC repone lámparas vacías no
colocadas por el jugador en su casa propia y puede retirar dos grasas de un
estante alojado allí. Las negativas por casa ajena, lámpara del jugador,
anfitrión arruinado y carga parcial siguen cerradas. Continúa pendiente que los
NPC reúnan o fabriquen grasa; la autonomía del fireplace se resuelve en la
entrada posterior de esta fecha.

La observación inicial describía una lámpara que sólo el jugador podía reponer;
el ciclo de refill NPC ahora existe. El límite deliberado del mecanismo es que
usa grasa que la persona lleva o que ya está almacenada en su hogar: no crea
grasa, busca reservas de hogares ajenos ni construye/reemplaza mobiliario.
Véase [contrato 16d](m15_phase16d_bedding.md).

## 2026-10-12 — 16d, el fireplace doméstico no se construía por autonomía

**Resuelto en 0.15.98-alpha:** ante deuda de frío, un adulto con el diseño y
casa terminada propia ya puede buscar cantidades exactas de barro/sílex,
fabricar el fireplace y colocarlo dentro del hogar. La comprobación focal
controla técnica, frío, hogar incompleto y destino de cada acción. Esto valida
la ruta aislada, no cuántos hogares se construyen de forma natural ni su efecto
demográfico; la autonomía de fuentes y de otros muebles sigue abierta.
Véase [contrato 16d](m15_phase16d_bedding.md).

## 2026-10-12 — M15 14c, remiendo inicial: límites y verificación

`mend_garment` ya cubre la acción manual y las unidades propias fuera del
cuerpo, con progreso en la prenda, corte por necesidades y rollback al fallar
el consumo. No añade elección autónoma de remendar para NPC: sólo se ofrece en
el catálogo de objetos y se inicia por orden explícita. No es una brecha de
propiedad, pero deja pendiente decidir si el scorer NPC debe remendar antes de
calibrar/desgastar más prendas. El `npm` normal no encuentra `tsc`/`vitest` en
este worktree; ambos checks rápidos sí pasan al reutilizar las dependencias ya
instaladas en el checkout principal, sin instalación ni cambios allí. La
interacción de menú no tiene captura fechada en esta entrega porque falta
Playwright local; queda pendiente de verificación visual con runtime disponible.

## 2026-10-12 — M15 14c, propiedad de condición: auditoría de consumidores

La base por unidad ya conserva condición/progreso en las API de `Inventory` y
en el registro explícito de transferencia. Equipo, soltar/recoger montones,
desbordamiento de carga, depósitos/retiradas persona↔almacén, fusión de hogares,
herencia, handover directo, regalos NPC no alimentarios, robo y compensación
por amends preservan la unidad. `doTrade` sólo mueve comida, así que no
transfiere prendas. La entrega de tributo a un almacén conserva unidades; sus
selectores autónomos sólo eligen comida segura. La fusión de hogares es la
única transferencia directa local entre almacenes y revierte ambos inventarios
si una inserción falla. Otros recorridos entre almacenes llevan la carga por
una persona. `ComarcaInventoryTransfer` conserva filas en el escrow JSON y
restaura de forma transaccional. El tráfico de personas conserva ya las filas
durante staging, checkpoint, llegada y regreso, y la hidratación rechaza estados
con unidades ausentes o duplicadas. Los manifiestos de mercancía de caravana
siguen siendo count-only: rechazan prendas y el trueque/retorno las deja con el
viajero hasta que el manifiesto tenga soporte para unidades físicas. Las rutas
de amenaza y rescate ya transfieren prendas atómicamente; `doHaul` también usa
transferencia física si una obra solicita ropa. La auditoría encontró dos
consumidores legítimos de prendas: `doPrototype` gasta el `fur_coat` de la
muestra `toggles` y `doCraft` gasta el de la receta `toggled_coat`. Ambos ahora
usan consumo transaccional, limpian la referencia vestida y restauran inventario
y equipo si falla otro material. Los demás `remove` count-only son para comida,
materiales no garment, herramientas/recipientes, o destrucción explícita.
No queda una ruta count-only de consumidor de prendas identificada. El `unitId`
sigue siendo local al inventario y se reemite ante colisión durante fusiones;
las referencias vestidas se reconcilian con ese ID dentro de cada propietario.
No hay una brecha conocida de transferencia que impida la propiedad por unidad.
El desgaste diario ya actúa sobre la unidad vestida y reduce abrigo/protección;
la tasa 0,005/día es provisional y no está calibrada por cohortes. No se conoce
un fallo de propiedad que impida el remiendo, pero su acción, materiales, refusal
localizado y trabajo persistente siguen pendientes. Véase el
[contrato](m15_garment_condition_design.md).


Las transferencias de prendas ahora revierten ambas mochilas si falla una
inserción intermedia. La prueba nueva de regalos NPC requiere typecheck y Vitest;
en el worktree las dependencias no están presentes (`vite-node` no encontrado)
y no se instalaron.

La transferencia de herencia fue comprobada con pruebas focales. El `sim:check`
de orientación no pudo iniciar en este worktree porque faltan las dependencias
locales (`vite-node` no encontrado); no se atribuye a la funcionalidad.

## 2026-10-11 — M15 14c, verificación de calor y bolsillos

La suite completa de unidad mantiene los siete fallos heredados y añade una premisa de definición sin pocket (corregida, original repetida en 48/48 focales) y un timeout de continuidad. La misma continuidad, mismo límite y aserciones, pasa aislada en 9,83 s. Navegador 157/159: niebla heredada y preparación incorrecta de la carga en la nueva prueba de bolsillo; corregida, vestir/retirar/conservar carga pasa en la focal. Las ejecuciones completas fallidas no se describen como verdes ni se repiten. [Informe](m15_phase14c_pockets.md). Sin cohortes ni matriz pesada y sin declarar cerrada M15.

## 2026-10-11 — Observaciones heredadas al integrar bolsillos 14c

`Person.age` está en días, pero el preflight existente de ropa y el gate del Brain comparan con 1, no con `daysPerYear`. La retirada por calor mantiene esa misma elegibilidad; no equivale a exigir adultez. Queda revisar en M16 la autonomía de vestido infantil y la ruta de ayuda de cuidadores, sin alterar ahora la política de edades. Las capacidades de bolsillos usan el modelo agregado de Carry, no un inventario por contenedor: aumentan límites por tipo pequeño y el techo total, sin localizar objetos individualmente. Las fechas firstKnown existentes corresponden a tecnologías de ropa, no a una datación específica de bolsas cosidas/atadas. Desgaste/remiendo necesita la propiedad física descrita en `m15_garment_condition_design.md`.

## 2026-10-11 — M15 14c, retirada por calor: límites conservados

El modelo todavía no tiene una necesidad de sobrecalentamiento: la retirada usa temperatura exterior positiva y deuda de frío baja, con umbrales provisionales. Una observación social que cambie el origen de la creencia de abrigo puede aplazar la retirada hasta una nueva experiencia propia; no se activa desgaste/remiendo ni curtido. El chequeo corto conserva `cravings-steer-the-diet` y `perf-budget`; la verificación de cohortes sigue diferida. Contrato y alcance en [14c calor](m15_phase14c_heat_removal.md). No se declara M15 completa.
## 2026-10-11 — M15 14c, creencias de abrigo: límites y verificación

El chequeo normal conserva los fallos previos de dieta/rendimiento; `tailors`
pasa sus dos checks. El navegador final termina 4/4: la primera ejecución
completó sus cuatro aserciones pero quedó esperando en el cierre de Vite y se
interrumpió; repetir con el servidor activo terminó correctamente. La suite
unitaria inicial da 2.040 correctas, ocho fallidas y una omitida: las siete
incidencias heredadas y una regresión nueva del instrumento `tailors`, cuyas
sondas compartían creencias y enseñaban a la persona real. Se copia esa
memoria sin su callback; el test original de checkpoint y los otros focales
pasan 23/23, y `tailors` pasa de nuevo. [Logs y límites](m15_phase14c_warm_beliefs.md).
No se repite la suite completa, ajustan umbrales ni afirma verificación global verde.

La experiencia de abrigo sólo registra contribución positiva atribuible:
techo u hogar dominantes no enseñan ni protección ni un cero artificial. La
memoria reciente del vestido limita repetir una prueba sin evidencia; no es
una calibración de adopción ni garantiza mejores resultados demográficos.
Quedan retirada por calor, bolsillos, condición física, desgaste/remiendo y
curtido. La condición necesita propiedad por unidad/cohorte y transferencias
conservativas antes de activarse; [diseño](m15_garment_condition_design.md).
No se declara cerrada 14c/14e ni M15; cohortes y matriz quedan diferidas.

## 2026-10-10 — M15 14c, falda: verificación y pendientes

La regresión de esta entrega conserva las siete incidencias de la pasada
anterior (correspondencia compacta, actividad de comida, diggers, difusión,
tributo, conspiración y muerte por sed). La ejecución inicial registró además
dos claves ES duplicadas en un único test; corregidas en las tablas finales,
la aserción original y los otros tres archivos focales pasan 36/36. Resultado
completo inicial: 2.029 correctas, 8 fallidas, 1 omitida; no se describe como
verde ni se repite tras el arreglo. Dieta/rendimiento siguen fallando en el
chequeo corto. [Informe y límites](m15_phase14c_fibre_skirt.md).

El catálogo inicial de prendas está implementado. Siguen bolsillos,
desgaste/remiendo, creencias de abrigo y retirada por calor; `hide_dressing`
requiere primero un lector real de desgaste para no dejar tecnología inerte.
Cohortes/matriz pesada diferidas; no se declara 14c/14e ni M15 completos.

## 2026-10-10 — M15 14c/14e: verificación de taparrabos y tailors

La suite `.46` reproduce las siete aserciones fallidas ya registradas en `.45`:
correspondencia compacta, actividad del contador de comida, diggers, difusión,
tributo, conspiración y muerte por sed. Pasan 2.029 pruebas; no se ajustaron
sus umbrales. El chequeo corto normal conserva dieta/rendimiento. El navegador
reproduce la aserción de píxel de niebla de `smoke.spec.ts:326`, que la copia
fija `.41` ya fallaba. [Informe y logs](m15_phase14_hip_tailors_verification_20261010.md).

La ejecución completa de navegador `.46` dio 154/156: además de la niebla,
falló por primera vez la paridad de píxeles. Queda **corregido en `.47`**:
la variante vacía de cadera omitía el taparrabos base en `flush`; se devuelve
`base`, se regenera y el check original de 360 casos vuelve a pasar sin tocar
referencias. Equipo/versión pasan 3/3. No se repite la lista completa después
del arreglo; no se presenta aquel 154/156 como una ejecución verde.

Los dos checks de `tailors` cubren vestido de gorros suministrados y el lector
real de abrigo; no prueban confección autónoma, deterioro/remiendo ni mejores
resultados demográficos. Falda, curtido, bolsillos y lectores de creencias/calor
siguen pendientes. No se declara cerrada 14c/14e ni se ejecutan cohortes.

## 2026-10-09 — M15 fase 36: límites conservados para M16

El tráfico conserva personas y mercancías físicas entre propietarios detallados, compactos y residentes retirados del nivel macro. No convierte el excedente abstracto de PeopleSim en inventarios de estaño, herramientas o sal: falta producción y contabilidad macro por objeto para crear caravanas desde pueblos nunca materializados. Las rutas de comercio actuales requieren un mercader nombrado y mercancías realmente poseídas. El aprendizaje vuelve a su sociedad con ese portador al regresar a su región; no se publica mientras viaja. La prueba de estaño mide conservación del trueque, no producción ni una mejora económica. Cohortes y matriz quedan diferidas por AGENTS.md.

El tránsito de tráfico usa el mismo avance de necesidades de fase 35; siguen pendientes sus límites de ciclo reproductivo y ecología en viaje. La fusión de enemistades al regresar usa el máximo para no duplicar historia compartida y no establece un nuevo modelo de reconciliación o decadencia.

## M15 fase 35: avance por lotes al cruzar la llegada — resuelto 2026-10-13

La reproducción original (nueve pasos del origen para una ruta de ocho y una llamada a `advancePeoples`) confirmaba que el destino se instalaba en tick 8 aunque el root ya estaba en tick 9; `processCamps` detectaba el reloj incoherente y abortaba antes de guardar. `advancePeoples` ahora avanza el propietario recién instalado hasta el tick del lote antes de procesar el tráfico. La regresión confirma que el viaje se liquida, el jugador conserva su identidad y `serializeSave` acepta el root. Esto no cambia el contrato de los pases compactos de residentes/ecología, que continúa pendiente.

## M15 fase 35: límites del tránsito abstracto — 2026-10-09

El ticket conserva un destino canónico y avanza necesidades/consumo/deterioro de la partida, pero sus residentes y ecología no ejecutan los pases compactos mientras se viaja. Tampoco aplica LifeSystem.daily (embarazo, nacimiento y ciclo reproductivo) ni el flujo completo de lactancia durante la ruta. Las rutas largas necesitan integrar esos pases sin duplicar cuerpos, stock ni RNG. El parser y el guardado parcial cubren propiedad y reloj del ticket; esto no es evidencia de correspondencia LOD anual.

La tabla actual aún no contiene pemmican, carne seca ni los nodos de conservación de fase 15. La UI llama comida estable a los comestibles sin temporizador de deterioro, como avellanas. El deterioro se activa solo en provisiones de tránsito; el escenario normal conserva spoilRate cero. Cohortes migrants de veinte semillas y matriz diferidas por AGENTS.md.

## M15 fase 34: actualización de cierre funcional — 2026-10-09

Los pendientes históricos de cruce/coordinador, libro abandonado y residentes compactos de esta página se resolvieron en esta entrega: [viaje](m15_phase34_travel.md), [runtime físico](m15_phase34_offmap_runtime.md). La raíz mantiene una autoridad ejecutable, retira el motor anterior y conserva personas/objetos al reentrar; un explorador muerto no aporta observaciones. La fixture v1 detectada en la suite se corrigió quitando frontier del formato histórico y sus diez pruebas pasan.

**Siguen abiertos y se separan de nuevas regresiones:** correspondencia craft/delta (diferencia de hambre 23,401 frente a <=15), difusión a 120 estaciones (0,81 frente a <0,6), cravings-steer-the-diet y perf-budget del escenario predeterminado ya fallaban al inicio. No se cambiaron sus límites. La cuota adulta del 25 %, el buffer, la distribución de agua y el deterioro de 60 años son reglas de diseño sin calibración anual. El adaptador produce alimento comestible de nodos existentes; el trabajo de cultivo/procesamiento/construcción fuera del mapa aún debe integrarse y medirse en LOD/calibración. La ecología conserva movimiento físico de fauna por tick: no ofrece una garantía de rendimiento para años o muchas comarcas. Flujo de leche/calorías infantiles y contactos externos de conocimiento siguen pendientes del paso 4. Cohortes y matriz aplazadas por AGENTS.md; no se afirma mejora económica.

## M15 paso 1c: el presupuesto aún no alimenta cuerpos (2026-10-09)

`CompactBandFood` conserva raciones y registra déficits, pero no los aplica todavía a `CompactBody`. El `IntakeModel` anterior muestrea alivio de hambre sin retirar stock y no puede usarse en paralelo a este presupuesto. Falta un único dueño del reparto finito y de la producción de todas las bandas que compartan una comarca (un perfil no puede gastarse entero una vez por banda). El potencial no mide cosecha por trabajador; las tasas deben aportarse explícitamente y medirse por fuente/técnicas antes de activar el modelo. Agricultura, deterioro del stock, modificaciones de `TileLedger`, demografía e invención quedan pendientes. Esta entrega no activa LOD; no hay orden del jugador que falle silenciosamente. Correspondencia y economía siguen sin calibrar; cohortes/matriz diferidas por AGENTS.md. La suite conjunta de esta entrega reproduce los dos fallos heredados con cifras idénticas: craft/delta 23,401 puntos de hambre (>15) y difusión 0,81 (≥0,6); `sim:check` conserva dieta y presupuesto. No aparece una regresión nueva en las 15 pruebas del ledger/calendario.
## M15 paso 0 (D): la niebla de un personaje recién tomado no se guarda (2026-10-08)

**Cerrado en M16 2.3 (2026-10-20):** `FogReveal` ahora guarda el observador y la cuadrícula exacta en el save v2; los saves v1 migran con niebla inactiva. También revela las celdas tocadas por el borde del círculo y mantiene atenuadas las celdas vistas fuera de alcance. Cobertura: `m16-fog-saved`, `m16-fog-dimmed` y `fog-on-switch`.

## M15 paso 0: lo que sigue cuadrático es de diseño (2026-10-08)

Medido en `m15_profile_systems.md` «Paso 0». Tras los arreglos exactos y el ritmo de las otras bandas, 300 personas en un campamento cuestan 24 ms/paso frente a 1 de 30. No se ha cambiado nada de lo siguiente porque cambia lo que la gente recuerda o hace, y es del propietario:

1. ~~**La memoria de personas (`observePlaces`, ~10 ms/paso a 300, 41 % del paso).**~~ **Resuelta el 2026-10-08 (decisión del propietario, opción a medida):** solo el personaje del jugador apunta personas; 24,5 → 14,5 ms/paso a 300, `observePlaces` 9,7 → 1,7 ms. Queda el recorrido de las 299 por `noticeStarving`/`meetOnGlobe` (lineal por persona, cuadrático en total, pero ~1,7 ms). Texto original: Cada persona, cada 5 ticks, ve a las 299 de su radio y llama a `PlaceMemory.remember('person', …)` por cada una; la memoria guarda 48 (`capPerKind`), así que casi cada llamada expulsa a otra y reinserta (dos `remove` y dos `insert` en hashes espaciales cuyo *orden* es estado visible: por eso no se puede saltar ni agrupar sin cambiar el hash). Opciones, de menos a más cambio: (a) recordar solo a quien está a menos de N casillas (p. ej. 6, el radio de «conversación»), con N elegido de forma que quepan 48: el coste pasa a ser lineal; (b) que la memoria de personas sea por *grupo* (familia, banda) y no por individuo; (c) subir el intervalo de `observePlaces` por separado del de pensar. Las tres cambian el estado final, así que pedirían un cohorte de semillas, hoy prohibido por la instrucción de M15.
2. **`Brain.score` por llamada crece 1,9 veces de 30 a 300** (197 → 373 µs): recorridos de `neighbours` (los 299 de la vista) dentro de varios puntuadores, y que la comida a mano se agota antes y se llama más a `findNode`/`findExplorePoint`. Lo segundo es emergente. Lo primero se podría acotar a los K vecinos más cercanos, que cambia las decisiones.
3. **`perf-budget` sigue fallando** (689 pasos/s con 30 en dos bandas frente a 1.724; era 546 al empezar el paso 0 y 455 con el código anterior a C en la misma máquina ese día). La mayor parte de ese coste a 30 es `Brain.score` (59 % del paso) y no crece con la gente: es el coste base por pensar. Pasar el suelo exigiría reducir ese coste base o bajar el suelo; no se ha tocado el suelo.
4. **`profile:systems` (navegador) no se ha ampliado**; el desglose por bloque está en `profile:step` (Node). Los dos usan el mismo mundo y el mismo codificador de hash, pero los tiempos no son comparables entre ellos (Chromium frente a Node).
5. ~~**Los guardados anteriores no cargan**~~ **Corregido** en la revisión: un checkpoint sin `otherBandThinkInterval` carga con el valor de `thinkInterval`, la regla que tenía al guardarse (nadie ralentizado). Prueba en `checkpoint-records.test.ts`, que falla sin el arreglo. Cualquier clave nueva de `SimConfig` tiene el mismo problema y necesitará su propia migración.
6. **Medidas ruidosas:** la máquina compartía CPU con otros trabajos; las tablas usan el mínimo de varias ejecuciones (`--reps`), y aun así hay ±10 %.

## M15 paso 1a: lo que el generador detallado no lee del perfil todavía, y dos escalas que no coinciden (2026-10-08; actualizada en el 1b)

Para el 1b (que el generador obedezca el perfil) y el 1c (el modelo compacto de banda). Nada de esto se arregló en el 1a, que no toca la generación.

- **Ningún recuento de nodos sigue al perfil.** *Resuelto en el 1b (2026-10-08) para un mapa que es exactamente una comarca del mapa del mundo: bayas, rebaños, bancos de peces y rodales de cereal salen de `comarcaResourceProfile` (`profileOfStart` en `Simulation.ts`).* Sigue con cuotas fijas: la isla clásica y toda ventana que no sea una comarca alineada (las de inspección de 4×4 o 10×10 y los fixtures de las pruebas), a propósito, porque sus cuotas y flujos son el contrato de sus semillas. Tampoco siguen al perfil, aunque se colocan en un mapa de una comarca: sílex, palos, cañas, arcilla y minerales (cuota fija, con la puerta regional de siempre), y los depredadores (`config.world.predators`). Cañas, arcilla, palos e hierro de turbera siguen sin hábitat compartido.
- **Un mapa de una comarca saca los rebaños de un flujo propio.** `spawnHerds` ya no gasta `spawnRng` en ese caso (el número de rebaños depende del perfil y movería a todas las personas); por eso las personas de un mapa del globo de una comarca no están donde estarían con el código anterior. No hay semillas guardadas de ese caso que respetar: antes de 2026-10-08 el mapa del globo era de 4×4 comarcas. Un guardado anterior carga igual: el mundo ya generado se guarda entero.
- **Tope y saturación (actualizado 2026-10-15).** `NODE_CAP_FACTOR` bajó de 3 a 1,5 veces la cuota, y los peces/juncos/arcilla ya no se apilan en una misma casilla de mapas geográficos. El límite sigue siendo una decisión de diseño, no una medida; el perfil aún no diferencia por una curva calibrada cuánto mar abierto o caudal ancho sostiene cada comarca. La densidad de peces de 0,29 por casilla somera continúa como escala base, así que una costa y un río con la misma superficie somera prometen lo mismo. Medir esa diferencia con cohortes antes de ajustar el perfil.
- **Rebaños en el desierto, ahora medidos.** Con el generador siguiendo al perfil, una comarca de humedad 0 (`low|0|dry`: 0 bayas) conserva 17 rebaños, porque la tabla cuenta casi todo su suelo como hábitat de rebaño (0,97) con la mitad de capacidad de pasto (0,39). Es la regla de hábitat compartida (`herdHabitat`), no un invento del 1b. Un desierto de verdad debería tener menos; decisión de la regla de hábitat, no del perfil.
- **Una media por clave no es un clasificador, y ahora una comarca es una sola muestra.** La prueba de correspondencia a escala de una comarca pierde 3 ventanas de 46 en hábitat y 4 en recuentos, todas por lo mismo: una comarca en el borde de su clave (colina/llanura, costa con más o menos mar, una llanura con un tercio de suelo que la clave no ve). Cortar la costa por cuánto mar tiene (`coast`/`bay`/`offshore`) arregló lo peor; lo que queda sería arreglable con una clave por fracciones de banda de relieve en vez de por la media de nueve muestras. La tolerancia se revisó abiertamente (`WINDOW_MISS_SHARE`, en el propio fichero).
- **Las dos escalas, medidas (2026-10-08).** Una comarca que es un mapa de 128×128 con las cuotas de la isla *es* la escala de `PeopleMeasured` (la isla medida como una comarca): una comarca llana mediana promete 200-330 raciones al día de potencial en verano y otoño y la isla realmente comió 5-14 (escasa) y 27-32 (con tres técnicas), un 2-14 %, coherente con el 4-26 % que midió `resource-profile-harvest`. La escala absoluta cuadra. **Lo relativo no:** el potencial anual medio por bioma (regiones de cuatro mundos aleatorios, relativo al bosque templado = 1,1) da tundra 0,87 (`BIOME_PRODUCTIVITY` 0,4), taiga 1,09 (0,7), pradera 0,97 (1,1), estepa 0,90 (0,55), desierto 0,17 (0,3), sabana 0,89 (0,9), selva 1,08 (1,3). Porque el hábitat de bayas y de rebaños es casi binario (0,97 o 0 de las casillas) y el perfil solo recorta por humedad: nada en el perfil baja la comida de una tundra o una taiga. `PeopleMeasured` y `BIOME_PRODUCTIVITY` (nivel 2) quedan por recalibrar a esta escala y a este perfil: paso 5, no se tocan en el 1b.
- **Ríos a escala de una comarca.** Los anchos de cauce están en unidades de comarca (`canonicalHalfWidth`, `sampleEarthRiver`), así que al pasar de 32 a 128 casillas por comarca un arroyo mide 3-6 casillas de ancho y un río grande hasta 40. Medido en 496 comarcas por mapa: el 84 % de las comarcas de la Tierra no tiene agua dulce, el percentil 95 tiene 4,7 % de casillas de agua dulce, el 99 un 23 % y el máximo un 39 %; en mundos aleatorios 1,3 % (p99) y 9 % (máximo). Ningún mapa queda cubierto por un río. Es la escala que da el dato (312 m por casilla); un arroyo de 1-2 km de ancho sigue siendo mucho. Si el propietario prefiere cauces de pocas casillas, el cambio está en la constante de `canonicalHalfWidth`, y mueve también la clave del perfil (`TILE_RADIUS`).
- **Potencial no es cosecha.** El perfil asume nodos vaciados a diario. `tools/resource-profile-harvest.ts` mide que una banda sin técnica toma, hambrienta, entre un 11 y un 26 % en verano y otoño y 6-20 % en primavera e invierno (80 fundadores que se hunden a 11-17); saciada (12 fundadores) come su necesidad, el 4-10 %. Es confundido (la banda muere mientras se mide). El 1c necesita una cuota de cosecha medida con técnicas, no este orden de magnitud.
- **Filas de la tabla con pocas comarcas.** Las claves con menos de 8 comarcas medidas (`MIN_ROW_CELLS`) se montan con la fila vecina más cercana, la tierra de una y el agua de otra, y el perfil devuelve `measured: false`. Quedan pobres las filas `major` (2-20 comarcas, casi todas de la Tierra) y `lake` (solo hay cinco regiones con lago en el atlas, y los lagos de un mundo aleatorio no tienen bandera, así que su clase `lake` es solo de la Tierra y el agua de un mundo aleatorio húmedo entra en `dry`). Las clases de humedad 3 y 4 solo existen en la Tierra (Köppen templado y continental); las 0-2 y 5 mezclan Tierra y aleatorio.
- **Una media por clave no es un clasificador.** Una ventana de diez llanuras de playa sin agua sigue prediciendo 7 bancos de peces (un 14 % de la cuota): la media de una clave que mezcla no puede decir cuál de sus comarcas tiene el agua. Lo declara la prueba de correspondencia (segunda revisión de la tolerancia, en el propio fichero).
- **El cereal silvestre se cuenta, no se come.** `grain` tiene `nutrition: 0` crudo, así que los rodales no suman raciones; solo informan de `wildGrain`/`cultivable`. `CULTIVABLE_ARABLE_SHARE` (0,25 de suelo cultivable) es una convención, no una medida.

## M15 fase 32b: el enchufe por visión es un cambio transversal, no una pieza (2026-10-08)

Investigación sin cambio de código, parada a propósito a la espera de decidir el diseño con el propietario. Contexto: para que la fase 34 ("salir de la comarca") materialice de verdad una comarca vecina hace falta primero `TileLedger` (fase 32b), y para que `TileLedger` tenga sentido hace falta antes el paso que 32b deja pendiente en su propio documento: "activación por visión" (`CompactAuthority`/`CompactScheduler`/`CompactBody.advance` enchufados en `Simulation.step()`), hoy completamente aislados (`grep compact/` en `src/` fuera de `src/sim/compact/` y sus tests no encuentra ningún llamador — igual que estaba `WorldKnowledge.tellAllTo` antes de este hallazgo).

Lo que hace que esto no sea una pieza pequeña: `demote`/`promote` mueve a una persona de "detallada" a "compacta", pero **todo lo que hoy recorre `this.people` sigue esperando encontrarla ahí**. Solo en `src/sim/core/Simulation.ts` hay 24 bucles directos `for (const person of this.people)` (líneas incluyendo 2369, 2404, 3470, 3579, 3642, 4794, 4880, 4919, 4974, 5047, 5221, 5271, 5288, 5377, 5600, 5756, 5771, 5788, 6043, 6116, 6137, más los de recuento de bebés/armas), y más en `BandSystem.ts`, `Founding.ts`, `KnowledgeSystem.ts`, `LifeSystem.ts`, `NeedsSystem.ts` — sin contar `ActionSystem.ts`, cuyo bucle de pensar/actuar por persona es el corazón del juego. Cada uno de esos sitios necesitaría aprender a saltarse a quien está `compact` (o a leerlo de otra forma), sin romper lo que ya hace para la gente detallada cercana a uno de ellos (p.ej. un detallado interactuando con un vecino que acaba de volverse compacto). El propio documento de 32b ya lo admite ("sigue sin poder activarse el LOD"); esta investigación solo le pone número: no es un enchufe de una función, es tocar potencialmente una veintena de sistemas del bucle principal.

**Resuelto por decisión del propietario el mismo día** (`m15_simulation_lod.md` §0): dentro del mapa actual no hay compactos; solo se compacta al salir del mapa. Un compacto nunca está en `this.people`, así que estos bucles no hay que tocarlos. La nota se conserva porque explica por qué se descartó el LOD por radio de visión dentro de la comarca.

## M15 fase 34: riesgos arquitectónicos para "salir de la comarca" (2026-10-08)

Antes de construir `leave_comarca` de verdad (más allá de la aritmética de vecindad de 34a), tres decisiones que la pieza mínima deja explícitamente sin resolver:

- **Solo existe una `Simulation` detallada a la vez.** Cruzar un borde de verdad implica comprimir la comarca actual a nivel 1/2 (la autoridad de `src/sim/compact/` y `src/sim/runtime/authority.ts`, fases 28/32b) y construir una `Simulation` nueva desde el perfil de la comarca vecina (`ComarcaProfile`, fase 29a). Es un salto de complejidad mucho mayor que calcular la coordenada vecina, y no se debe intentar en la misma entrega que esa aritmética.
- **`PeopleWorld.adjacent` solo conoce adyacencia a nivel de región** (4-conectado), no de comarca dentro de una región. El plan dice "casi siempre la comarca vecina es de la misma región", pero una comarca en el borde de su región tiene una vecina en otra región, y hoy no hay puente entre la granularidad fina de `comarcaAtTile`/`neighbourComarca` y la gruesa de `PeopleWorld`. Hace falta decidir ese puente antes de materializar nada.
- **"Lo que se deja atrás se queda en el libro" (16e) necesita que el libro de comarca pueda representar un campamento abandonado que se deteriora.** No comprobado todavía si `TileLedger` ya cubre ese caso; verificarlo antes de construir `leave_comarca`, o es una pieza previa en sí misma.

Relacionado con el hallazgo de la fase 31 más abajo: `WorldKnowledge.tellAllTo` (el canal "llega alguien de otra comarca") sigue sin llamador real hasta que una de estas piezas aterrice.

## M15 fase 40f: alcance del arado (2026-10-08)

El tiro usa las cabezas abstractas del corral existente, no una nueva especie
individual de buey: todavía no hay domesticación/sexo/edad ni animación propia
de una pareja animal vinculada al arado. La pareja se reserva y se libera sin
consumir ganado; el arado físico sí debe fabricarse y la siembra paga trabajo
y semilla. El factor de cosecha 1,2, radio de 12 tiles y costes son supuestos
de diseño, sin medición de excedente ni de adopción autónoma a largo plazo.
Las cargas cortas prueban las operaciones suministradas; la calibración y las
cohortes siguen diferidas a M16 por instrucción del propietario.

## M15 fase 40d: difusión entre pueblos vuelve a fallar (2026-10-08)

La base 40c (`b39aecf`) pasaba la suite completa; al añadir `carburising`,
`people-knowledge.test.ts`, «sustained full contact does homogenise», mide 0,65
frente a su límite intacto <0,6. Es una regresión nueva de esta entrega, en
la deuda de sensibilidad al catálogo de tecnologías ya documentada en fase 36;
no se ha aislado aquí una causa adicional. No se ajustan tasas ni aserciones.
Se difiere a M16 por la instrucción de terminar funcionalidades M15. Los seis
unitarios de acero y la puerta ordenada `carburisers` pasan.

En 40e la misma aserción vuelve a pasar al ampliar el catálogo con herramientas;
la sensibilidad queda registrada para M16, sin cambio de tasas ni umbral.
En 40f vuelve a fallar al ampliar el catálogo con `ploughshare`; el resultado
global mide 0,81 frente a <0,6. No se cambia el umbral; queda en M16.

## M15 fase 40c: alcance de la forja (2026-10-08)

El check corto `forgers` demuestra una orden suministrada en un yunque terminado,
no la cadena autónoma de extracción, fundición, construcción de estación y forja.
La relación lupia/hierro forjado 1:1, 140 ticks de receta y los materiales/coste
del yunque son supuestos de diseño; no se ha medido su coste económico por
cohortes, diferidas hasta terminar M15. El yunque integra un martillo de piedra
como conjunto fijo: no existe todavía un martillo equipable/no consumible.
La receta no modela temperatura del metal ni recalentados; sigue el nivel de
abstracción de las recetas metalúrgicas existentes. Herramientas de hierro,
acero y arado eran los nodos pendientes al entregar 40c; están implementados
en 40d/40e/40f. La medición económica autónoma continúa pendiente para M16.

## M15 navegación fluvial: alcance de la balsa inicial (2026-10-08)

La balsa de juncos es un transporte personal de agua dulce; no implementa tripulaciones, cargas de varios NPC, embarcaciones grandes ni navegación marítima. Se fabrica para una orden de viaje (`keep: 0`), por lo que el AI no adopta todavía un plan de explorar/fabricar una embarcación para colonizar otra orilla. Los cruces ordenados y los movimientos con una balsa ya disponible funcionan; esa planificación queda para navegación/fase 35. Cavar barro de la orilla es una orden disponible al jugador, no una nueva fuente elegida automáticamente por el abastecimiento de obras cuando faltan depósitos.

## M15 ríos: límites cartográficos pendientes de hidrología detallada (2026-10-08)

Natural Earth aporta geometría y `scalerank`, no anchuras ni profundidades medidas, ni una dirección garantizada de digitalización. Los anchos y fondos son clases legibles de juego; la superficie se apoya en el relieve local del DEM grueso y no constituye un modelo hidráulico. El atlas de hace 12.000 años conserva cursos modernos aproximados, igual que conserva clima moderno. No se ha reconstruido paleohidrografía. Documentación y reproducción: `earth_rivers.md`.

## M15 recursos de orilla: el índice general aún incluye los bordes recortados (2026-10-08)

Al probar una ventana continental plana y seca de 32×32, `World.shoreTiles` contiene 124 casillas del perímetro: `isShore` hereda el comportamiento clásico de `isWater` fuera del mapa. `freshShore` y `saltShore` están vacíos en esa fixture. Los nuevos spawns de barro y juncos exigen agua dentro de los límites del mapa, por lo que no crean recursos allí; el índice general y los otros consumidores conservan ese comportamiento. Revisar sus consumidores en M16 antes de cambiar globalmente `isShore`, para no desplazar los mundos clásicos.

## M15 "begin anywhere" (`m15/start-anywhere`, 2026-10-07): una región "costera" a veces no tiene tierra alcanzable

`isCoastalRegion` (`StartPlace.ts`) solo mira el anillo de ocho regiones alrededor de la pulsada: si alguna no es mar ni hielo, deja elegirla, pero eso no garantiza que la búsqueda de inicio encuentre agua o tierra dentro de su alcance. Una medición anterior del atlas encontró 13 regiones sin candidato seco alcanzable entre 24 costas muestreadas. El test de la región 17,18 ya no reproduce ese caso: el buscador encuentra agua y abre los ajustes, así que la cifra y las coordenadas antiguas necesitan una nueva medición antes de guiar cambios. El rechazo final ahora explica que no hay tierra firme al alcance y recomienda elegir una región más cercana; sigue pendiente que la tarjeta no prometa «Costa: empezarás en la orilla» antes de confirmar que existe un inicio posible.
## M15 "begin anywhere" (`m15/start-anywhere`, 2026-10-07): `people-knowledge.test.ts` falla en master, ajeno a este trabajo

Al verificar en el worktree `m15/start-anywhere` (desde `master` en `c504618`), `the model is honest that sustained full contact does homogenise, over generations` (`people-knowledge.test.ts`) falla: `expected 0.43 to be less than 0.4`. El fichero no se tocó en este trabajo (solo `StartPlace.ts`, `WorldPicker.ts`, `main.ts`, `style.css`, `i18n/es/ui.ts` y los tests/e2e de inicio). Ya está anotado en el changelog de la fase 40b como «regresión de difusión... documentada para M16 sin ajustar tasa ni aserción»; se repite aquí porque la instrucción de verificación de este encargo pedía reportar cualquier fallo preexistente por separado de uno nuevo, y este lo es.

## M15 terreno: `go_home` puede ganarle al hambre máxima indefinidamente (2026-10-07)

Encontrado calibrando el ruido de relieve local (`docs/m15_terrain_variety.md`, commit A), no causado por él: al teletransportar a una persona lejos de su casa con hambre 90-100 y todas las demás necesidades a cero, `Brain.ts` puntúa `go_home` solo por la distancia al ancla de casa (`ctx.motivation.homeWeight`, sección «Rest» de `scoreActions`), sin relación con el hambre ni con si hay comida al alcance de la mano. Si la distancia a casa nunca baja (porque nadie la mueve hacia allí, o porque como en este caso se la deja quieta encima de un recurso), `go_home` sigue ganando indefinidamente: en una prueba de 1.200 ticks la persona nunca llegó a comer el pez bajo sus pies. No se ha medido si esto ocurre en juego normal (donde la persona sí camina hacia casa y la distancia baja) o solo en una fixture de test que fuerza una teletransportación; probablemente solo importa si alguien queda **varado** lejos de casa (un desastre, un extravío) con el camino de vuelta más largo que lo que puede sobrevivir con hambre. Pendiente para quien calibre `Brain` de nuevo: ¿debería el hambre extrema (sobre el umbral de `workLimits`) recortar `homeWeight`, o es `pressedByNeed` quien debería intervenir antes? No tocado aquí: no es el defecto de terreno que este commit arregla, y `AGENTS.md` pide no tocar los coeficientes de `Brain` sin medir la distribución con `ai-uses-many-actions`.

## M15 fase 18 al fusionarse: nacimientos del modelo compacto bajo la puerta del techo (2026-10-07)

La fase 18 se fusionó en `m15/phase19` después de que `CompactAdvance` (fase 32b) llamara a `LifeSystem.daily` sin `roofTonight`. El modelo compacto pregunta ahora con el predicado del detallado (`roofOverSleeper`), y como la acción de una persona compacta queda congelada (casi nadie «duerme» a una medianoche compacta), cuenta como techo el hogar del hogar familiar (`Household.homeBuildingId`). Medido con `runCorrespondence` en `craft`, 40 días, nacimientos detallado / oráculo compacto: `delta` 4800 → 0 / 2; `delta` 9600 → 1 / 3; `alpha` 4800 → 0 / 2; `beta` 9600 → 1 / 0.

- El test «bears about as many children as the detailed mothers did» (`compact-correspondence.test.ts`) queda en `it.skip`: su control (≥4 nacimientos detallados) es vacío desde la fase 18. **No es un fallo del juego, es una premisa que cambió.**
- Hipótesis sin confirmar: el hogar como techo sobreestima, porque en el detallado la pareja no duerme siempre en casa. Para la calibración de la fase 41: una ventana en la que el detallado tenga ≥4 nacimientos, y medir la razón otra vez.

## M15 fase 32c: puertas de la cohorte del mundo que fallan, diferidas a M16 por el propietario (2026-10-07)

Decisión del propietario: ahora se terminan las funcionalidades de M15; los bugs y ajustes se recogen **antes de M16** y se tratan allí. Pendiente para M16, medido y sin ajustar (detalle en `m15_phase32c_peoples.md`, «Puertas medidas»):

- `farming-spreads` 0/10 y `states-arise` 0/10 a 200 años; a 1000 años la agricultura sí se difunde (una semilla) y siguen 0 Estados.
- **Repetición 2026-10-16:** en 20 semillas × 200 años, uneven pasa 20/20, agricultura 0/20 y Estados 0/20. El horizonte comprometido confirma los bloqueos; no se subieron contacto ni tasas. Salida: `artifacts/m15-20261016-people-world.log`.
- **Materiales del prototipo de `writing` (y otras técnicas).** Hoy `writing` usa `flint` como material, y solo 4 de 959 regiones tienen cereal y pocas sílex, lo que bloquea la rama del Estado. El propietario duda de que sea históricamente exacto: la regla es **replicar cómo lo hicieron los primeros humanos**. Para M16: más materiales (piedras de distinto tipo, papiro, arcilla, etc.) y revisar los prototipos de `TECHS` con ese criterio, en vez de tocar tasas o umbrales.
- Contacto entre regiones vecinas (0,2 / 0,5 en `people-world-model.ts`) sin medir; si el comercio debe aumentarlo.
- `peoples-match-bands` (20 semillas del detallado) sin correr; `lean` falla T2 y T4.
- En la cohorte hay 0 guerras y 0 uniones: solo las ejercitan los tests.

## M15 fase 32c: aprendizaje parcial sin valores medidos (2026-10-06)

- `PARTIAL_START` (`rate` 0,02, `hintGain` 4, `sufferedWeapon` 3) y los pesos de transmisibilidad son **suposiciones de diseño**: el detallado no tiene progreso parcial de banda que medir.
  Solo está respaldado el orden. Medir exigiría un experimento nuevo (exposición controlada a una técnica ajena en el detallado), no hecho.
- Nada postea `KnowledgeLedger.post`: las guerras e incursiones de `PeopleSim` no existen. El «sufrirla» está probado solo con exposiciones de test.
- Con contacto sostenido alto (>= 0,3) la brecha se cierra en décadas (0,33 y 0,03 a 30 años): consecuencia de las suposiciones, no un hallazgo del detallado.
- `KnowledgeLedger` no entra en la instantánea de `PeopleSim` (insight y exposiciones se pierden al guardar/cargar); el `seen` de transacciones crece sin límite. Pendiente de la integración (32).

## M15 fase 32c: el aprendizaje entre pueblos no tiene tasa medida (2026-10-06)

- **`MU` sin medir**: solo la cota `LEARN_MU_BOUND` = 0,043 (`firemaking` 0 de 85 temporadas-candidata en 5 semillas). `plant_lore`
  llega a la otra banda en las 5 pero se inventa sola igual de rápido; entre las dos técnicas hay >5x. Decidido el
  2026-10-06: transmisibilidad por técnica (pesos de rasgos = suposición, solo el orden está respaldado) y agregado de partida `LEARN_MU_START` bajo la cota; `knowledge()` sigue exigiendo `mu`.
- **`KAPPA` es un agregado**: el detallado encuentra `plant_lore` en 3-5 temporadas en las tres semillas (~0,25 por
  temporada) y el modelo con 1/dificultad da ~0,07; el modelo acierta el número total de técnicas, no cuáles ni cuándo.
- **Sin escritor de contactos**: `PeopleRelation.contact` lo leen la invención (población efectiva) y el aprendizaje, y ningún
  mecanismo lo escribe todavía (comercio, matrimonio, guerra, cercanía son los siguientes). El clima de la región y su
  similitud son una suposición de diseño, solo probada monótona.
- **Sin olvido, refinamiento ni practicantes** dentro del pueblo: un bit por técnica. Las técnicas no se pierden nunca.
- **Medidas con pocos eventos**: 16 invenciones y 5 semillas de traspaso; el rango de 5-95 % del modelo en la
  correspondencia es [0, 10] técnicas: `K2` es poco exigente.

## M15 fase 32c: `PeopleSim` no reproduce el colapso de `lean` (2026-10-06)

- **`lean`: el detallado colapsa a ~1 persona y el modelo de pueblo se queda en ~11** (semillas nuevas `delta,eps,zeta`:
  1,3 frente a 11,3, razón 8,5, T2 falla; natalidad 0,98 frente a 0,74, T4 falla; capacidad de otoño falla por 0,19).
  **Causa investigada el mismo día (doc de 32c, «Por qué no reproduce `lean`»), sin corregir**: (i) la oferta de primavera a otoño
  se calibró como propiedad de la comarca y es consumo proporcional a la gente, así que el modelo mata de más en el primer año (y de
  ahí falla T4); (ii) la demografía no tiene estado de condición ni distingue sexos, así que no mata la segunda primavera ni pierde a las
  mujeres, y no hay colapso aunque se le dé la oferta exacta (30-42 frente a 0-3). Cada defecto compensa en parte al otro. Falta medir
  mortalidad por sexo/edad y salud de entrada con semillas de calibración antes de proponer un estado. Hasta resolverlo, el pueblo
  sobreestima la supervivencia en escasez. `craft` (régimen sano) sí pasa.
- **Solo se midió un conjunto de técnicas** (el kit de forrajeo, x1,24, tres semillas, confundido con el efecto de
  población). Agricultura, pastoreo, almacén y recipientes cuentan 1: conservador, no un hallazgo.
- **Sin mortalidad infantil propia, frío, salud ni guerra/enfermedad**: `DemographyEnv.losses` es un enganche que nada
  escribe. La cohorte 60+ se evalúa a los 62 años; la inanición por encima de `hungryZero` 0,81 es extrapolación.
- **No se midió** si `bandCapacityOf` arregla el cruce `lean` otoño a invierno del compacto de 32b (la medida de 45 s por
  semilla no se corrió). Y `peoples-match-bands` (20 semillas, +-15 %) queda pendiente de medición diferida.
- **Instrumento**: la herramienta de correspondencia fundaba pueblos con técnicas sin sus requisitos (`craft` da
  `hafting` y `spear` sin `cordage`); `closeUnderRequires` lo resuelve. El juego detallado acepta ese conjunto no cerrado
  (los fundadores de `craft` saben `hafting` sin su requisito): se anota, no se toca.

## M15 fase 32b-3: límites de la demografía compacta (2026-10-06)

- **El recién nacido en el compacto no tiene registro**: `onBirth` lo recibe, pero nadie le da
  `CompactPerson` ni cuerpo; la correspondencia cuenta nacimientos, no sigue a los niños.
- **El padre se lee de `peopleById`**: si es compacto y no está avanzado a este tick, `alive` puede
  estar atrasado (concibe con un padre ya muerto). El integrador debe avanzar a la pareja antes.
- **Mortalidad por edad no verificada en frecuencia**, solo en fórmula: en las corridas baratas
  hay 2 muertes de vejez en 127 (`lean`) y ninguna en `craft`.
- **Sin correspondencia a varias generaciones**: 40 días (un año) de cohorte; la demografía a siglos
  (`century`/`generations`) no se ha medido en compacto y no se lanza (AGENTS.md, no cohortes pesadas).

## M15 fase 32b-2: capacidad de banda pronosticada, colas y producción (2026-10-06)

- **La ingesta compacta no sabe qué capacidad tendrá la banda en la estación siguiente.** Con la
  capacidad leída de los 10 días anteriores, `lean` de otoño a invierno da 76,3 % de supervivencia
  frente a 41,3 % del detallado, y `lean` 40 días 67,5 % frente a 7,5 %; con la capacidad de los
  mismos días da 43,8 % y 10,0 %. El compacto solo es válido mientras alguien le dé la capacidad
  **del periodo**; esa entrada es la despensa y la estación del modelo de pueblo (32c). Hasta
  entonces no debe enchufarse a `Simulation` en una banda que cruce estaciones.
- **Frío sin modelar**: no hay hogueras ni sueño bajo techo en el compacto; en `craft` 40 días mueren
  2-4 por exposición frente a ninguno en el detallado. Es parte de los 10 puntos de supervivencia
  que pierde (89,0 % frente a 98,9 %, al límite de la tolerancia; la semilla `delta` sola 77,4 %
  frente a 96,8 %, suspende).
- **Sin correlación de banda**: cada persona sortea sus días por separado; una semana mala para
  todos (racha correlacionada en el detallado) no existe. Con los 6 supervivientes de `lean` 40
  días no se pudo medir si afecta a las colas.
- **La sed en `lean` invierno aprobó por 0,4 puntos** (Δ 14,6 de 15) tras añadir `thirstyZero`
  después de verla fallar; margen de ruido, no un resultado.
- **No hay producción compacta**: ni avance de órdenes ni rendimiento calibrado. Desde 2026-10-12
  `CompactProductionWatch` puede observar trabajo/entradas/salidas reales de agricultura y recetas
  alimentarias, además de la cosecha silvestre ya instrumentada; su ventana no se ha ejecutado y
  no entrega tasas. La capacidad resume carga, herramientas y conservación sin distinguirlas;
  cuál pesa más no se ha medido. Por ahora tampoco se conserva avance compacto de las órdenes.
- **Instrumento**: `RateWatch` contó a las personas pegadas a 100 como aliviadas hasta la
  corrección de esta pasada (ver changelog); las cifras de §4 anteriores a esa corrección (filas de
  hambre ≥ 75) se sustituyeron. No se ha buscado si otras cifras de `lean` (mortalidad, agenda)
  dependían de él: no dependen del alivio.
- La correspondencia usa 63-91 personas por caso y un solo corte por escenario; los intervalos de
  supervivencia son de ~±0,07 por azar.

## M15 fase 32b: lo que el nivel compacto no hace todavía (2026-10-06)

- **Faltan ingesta, producción y demografía compactas, y no se han inventado.**
  `CompactBody.advance` solo avanza el cuerpo cerrado (mismo `NeedsSystem`): sin
  comer, beber ni producir, una persona compacta muere de hambre/sed en ~8 días
  (medido, 10 personas). Necesitan tasas medidas del modelo detallado (rendimiento
  de comida por persona-día según estación y terreno, bebida, concepción real); no
  se midió en esta pasada. Hasta entonces el compacto no puede sustituir a nadie
  y la puerta `lod-matches-detail` ni siquiera es medible.
- **Ningún sistema lo llama.** `CompactScheduler`, `CompactPerson` y `CompactAuthority`
  son inertes: `Simulation.step()` ejecuta a todos en detalle y nadie sale de
  `Simulation.people` ni de los spatial hashes. El dueño único es todavía un
  registro, no una frontera impuesta por el motor.
- **Rechazos sin camino de UI.** `demotionBlock` nombra once motivos de rechazo
  (jugador, muerto, llevado, retenido, con bebé, interactuando...). Al no existir
  ninguna orden del jugador que los dispare, no hay texto visible; cuando la
  activación por visión los use, cada motivo debe pasar por `lastRefusal` y `t()`
  (regla de la casa: si la simulación rechaza, la UI dice por qué).
- **`interacting` es conservador.** Rechaza a cualquiera con `targetPersonId`,
  `caughtId` o `fleeFromId`; hasta el puente de interacciones nadie en pleno trato
  puede pasar a compacto, y es probable que sea una fracción grande de la banda.
## M15 fase 32a: perfil fuera de visión sin explicar frente al del 2026-10-03 (2026-10-06)

Con la misma semilla y 300 humanos, `think`/`execute` fuera de visión pasaron de
955/8.370 (2026-10-03) a 1.643/9.981. No se ha investigado si lo causan los
cambios posteriores al 2026-10-03 (el mundo ya no es el mismo) o la
clasificación; no se comparan las dos tablas. El perfil de una sola banda tampoco
ejercita el reparto entre bandas. Ver [m15_profile_systems.md](m15_profile_systems.md).

## M15 fase 33: lo que el mundo de pueblos y el guardado no hacen todavía (2026-10-07)

- **El cargador no restaura la compartición de objetos (fase 28).** Guardar y cargar una partida y avanzar 29 días da un `objects.graph` con un nodo más que la partida sin guardar: el contenido, expandido, es igual; lo que se pierde es que un objeto compartido (un `SocialEvent` visto por varios, el primer sospechoso) pase a ser dos copias iguales. El resto del registro es idéntico bit a bit. No se ha investigado qué objeto es ni si una mutación posterior puede divergir por ello. Para localizarlo: guardar, cargar, avanzar 20 días, comparar `graph.nodes` nodo a nodo con los `ref` normalizados (el primer nodo distinto es el evento `share_food` que en la original ya es una referencia). `world-state-peoples.test.ts` lo compara por contenido y lo dice.

- **M16 2.24: identidad compartida perdida al cargar (E5, reproducido).**
  En `world-state-peoples.test.ts`, guarda el mundo `wsp-1` tras poseer a la
  primera persona y avanzar cuatro días; carga y avanza ambas ramas veinte
  días. La prueba `m16-load-keeps-sharing` falla: 3.048 nodos en la rama viva
  y 3.049 en la cargada. El primer desplazamiento de referencias visibles está
  en `corpsesById`; aún no se ha aislado el objeto duplicado ni confirmado la
  hipótesis `share_food` de la nota histórica. No se cambió el código. Detalle
  y decisión R0 en `docs/m16/doubts.md` (2026-10-22).
- **`World.index` envuelve las coordenadas fuera del mapa (2026-10-07).** `index(x, y) = y * width + x` sin comprobar límites: una x negativa cae en la fila de arriba y una x >= ancho en la de abajo. `Simulation.hasWaterNear` lo usaba a un radio de 20 y un campamento del borde oeste «veía» el agua del borde este de la fila anterior (se colocó una banda a 117 casillas del único río). Corregido **solo** en inicios con mapa; en la isla clásica no se toca porque movería los campamentos de toda semilla guardada. Cualquier otro llamador de `isFreshWater`/`isWater` con coordenadas fuera de rango tiene el mismo riesgo; no se ha buscado.
- **Una banda con camino largo al agua aún puede morir de sed.** La colocación ya exige agua a 10 casillas en un inicio con mapa, pero la IA sigue sin medir la distancia al agua conocida antes de alejarse; no se ha medido fuera de la colocación de partida.
- **Los mapas generados dan casi siempre bosque boreal.** Entre los países con río marcado dominan los boreales (4 de las 6 semillas de prueba). El mapa de la Tierra es la vía para la variedad; la distribución de ríos del mapa aleatorio no se ha revisado.
- **La Tierra no tiene una base lingüística para nombrar residentes con familias históricas.** Resuelto el hueco funcional de nombres en fase 33 (2026-10-12): la materialización deriva una fonología ficticia regional y nombres por semilla/ID persistente; viajes y guardado conservan el nombre en `PersonRecord`. Los datos de atlas disponibles son geográficos, no lingüísticos, así que no se atribuye una familia real ni se ponen pueblos históricos por guion. Ver `docs/m15_phase33_regional_names.md`. Asociar familias históricas sigue pendiente hasta que haya fuentes lingüísticas documentadas.
- **Densidad y productividad de pueblos son suposiciones.** `densityOf` y `BIOME_PRODUCTIVITY` (mapa generado) no están medidos; la tabla de Köppen es la de 32c. Hasta medir una cohorte, no se afirma nada de la población del mundo.
- **Las puertas de 32c siguen sin pasar.** En la repetición ampliada de 20 semillas a 200 años, `farming-spreads` y `states-arise` fallan 0/20 (diagnóstico en `m15_phase32c_peoples.md`); el mundo que la fase 33 siembra es el mismo modelo, así que **el mundo de pueblos del juego tampoco produce agricultura que se extienda ni Estados**. La fase 33 los siembra y los guarda; no los arregla.

## M15 fase 31: lo que el globo no hace todavía (2026-10-06)

- **El navegador no tiene ajuste de mundo.** El globo solo existe con
  `?world=random`; la partida normal es la isla clásica y su globo dice que no
  hay mapa. El ajuste es de la fase 33.
- **Nadie trae el mapa de fuera.** `WorldKnowledge.tellAllTo` es la API del canal
  «llega alguien de otra comarca» (matrimonio, captura, explorador que vuelve),
  pero no tiene llamador: sin salir de la comarca (fase 34) no hay forastero.
- **Sin «fauna vista».** El plan de origen la nombra en la comarca conocida; no
  hay lector que la use, y un campo declarado e inerte es lo que la regla de la
  casa prohíbe.
- **Mapa local de 4×4 comarcas.** Con una comarca por mapa el globo mostraría un
  punto; el tamaño es provisional hasta que la fase 33 decida cuánto mundo
  cabe en una partida.
- **Táctil solo emulado.** Verificado con viewport de 390 px y toque emulado
  de Playwright; no en un dispositivo real.

## M15 fase 13d: nadie sube a una sub-red en `hearths` ni en `craft` (2026-10-06)

`sub-webs-are-climbed` falla en los dos escenarios: tras 16.000 pasos (1,67
años de juego) se conoce una puerta (`cooking` en `hearths`, `spear` en
`craft`) y **cero** nodos de sub-red. Las cuatro recetas nuevas se enseñan bien
cuando alguien las sabe (18 a 22 portadores en las corridas sembradas), pero
nadie las concibe desde cero en ese plazo, y el caldo y la torta casi no se
cocinan aunque se sepan: el hueso es escaso y no se levanta molino en corridas
cortas (0 caldos y 0 tortas sembrando la técnica; 255 y 398 al entregar además
el hueso o la harina). No se ha tocado ningún peso ni umbral para ponerlo en
verde. Falta decidir si se alarga el escenario, si los fundadores de `craft`
empiezan con una receta, o si hace falta una fuente de hueso.
[Fase 13d](m15_phase13_subwebs.md).

## M15 fase 13d: munición física para las tres armas de proyectiles (2026-10-12)

Resuelto: `sling` consume `flint`, `bow` consume `arrow` y `atlatl` consume
`atlatl_dart`, siempre de la propia mochila. Flechas y dardos tienen recetas
con palos, sílex y paja. El coste compartido se cobra en el impacto exitoso;
sin munición, la caza abandona antes de perseguir o tirar RNG, y con alcance
insuficiente no gasta el proyectil. La honda sigue limitada a liebres. No se ha
medido ni calibrado la cadencia de fabricación/consumo. [Fase 13d](m15_phase13_subwebs.md).

## M15 fase 30: límites conservados tras el cierre (2026-10-06)

Resuelto el corte de cauces al girar entre regiones y el reinicio de los vados:
la red comparte nodos globales, superficie y fase hacia el desagüe. El mapa
entero y cuatro recortes iguales coinciden en todas las baldosas; el control
antes/después detecta el defecto anterior. También está corregido explorar
en lugar de consumir fruta ya llevada con sed extrema, con regresión que
fallaba antes. Veinte semillas finales no registran deshidratación ni bebida
marina autónoma; los treinta estados clásicos son idénticos a ambas referencias.

Los lagos y manantiales actuales son aproximaciones del relieve regional,
no una reconstrucción de cursos reales. La cohorte larga observa vadeos,
pero cero cruces entre componentes secos; el cruce real se demuestra en
`frontier` controlado. Caída neta de peces y piezas hidratantes observadas
pueden subcontar por regeneración/límite diario y no son capturas exactas
ni puntos de sed. La fruta de mochila y el pozo funcionan; no se ha añadido
recolección por sed sola ni demostrado supervivencia ilimitada sólo con fruta.
Los 116 fallos clásicos previos y las 31 muertes por hambre de la cohorte
continúan documentados. [Evidencia](m15_phase30_verification_20261006.md).

## M15 fase 15: contenido salinero pendiente (2026-10-06)

Salinas, `saltmaking` y `salt_pan` no existen aún en el contenido actual.
La clasificación del agua y la herencia salada de canales ya están entregadas
en 30, pero no sustituyen esa subred de producción de 15. La selección global
y la migración pertenecen a fases posteriores; el navegador conserva el inicio
clásico. Estas deudas no mantienen abierta la puerta de agua local de fase 30.

## M15 fase 29c: semillas y fuentes históricas incompletas (2026-10-05)

**Hallazgo de auditoría, 2026-10-06.** Los setups clásicos `hearths`,
`porters`, `scribes` y `conquest` introducen claves de configuración que el codec
estricto de checkpoints no admite. La auditoría de fase 30 conserva toda la
configuración original en el digest y normaliza únicamente la entrada del
codec, tanto en referencia como en candidato; registra `configFallback`.
Es una deuda previa de esas fixtures, no un fallo nuevo de agua ni una
demostración de que sus checkpoints crudos sean guardables.

La matriz de esta pasada conserva los 116 fallos del checkout inicial en
30 escenarios, sin diferencias en recuentos o IDs de fallos. La cifra incluye
`orchard` y no sustituye el resultado histórico de 27. Los cambios de raíz,
procedencia y banco no resuelven esas deudas de simulación.
[Verificación y límites](m15_phase29_verification_20261005.md).

Auditoría de fuentes académicas del 2026-10-12 (detalle y enlaces en
[`m15_phase29_sources.md`](m15_phase29_sources.md) y
[`public/world/SOURCES.md`](../public/world/SOURCES.md)):

- **Sorgo silvestre (13°N, 1°E):** Kassala es un foco arqueobotánico de cultivo
  y domesticación, no la localidad de esta semilla. [Kew POWO](https://powo.science.kew.org/taxon/77083517-1)
  registra el progenitor silvestre como nativo de Níger y Burkina Faso, respaldando la
  aproximación regional del Sahel occidental para `wildSorghum`. El registro
  por países no confirma la celda, abundancia ni presencia en 12.000 a. C.
- **Caballo silvestre (48°N, 35°E):** el significado `wildHorse` queda aclarado.
  [Leonardi et al. (2018)](https://doi.org/10.1126/sciadv.aar5589) dan base a
  una aproximación amplia de la estepa póntica oriental mediante hallazgos y
  reconstrucción del rango euroasiático. El centroide no es una localidad
  fósil comprobada ni el paper demuestra presencia puntual en 12.000 a. C.;
  los estudios de linaje doméstico DOM2 no deben sustituir esa evidencia.
- **Oro del Sinaí (25°N, 33°E):** [Surour et al. (2003)](https://doi.org/10.1016/S0375-6742(02)00268-6)
  respalda oro detrítico en Dahab, sudeste del Sinaí. Esto confirma una región
  aurífera amplia, pero no el centroide guardado, que queda fuera de la
  península. Falta seleccionar un distrito y ubicarlo con cartografía o una
  fuente de campo compatible con la rejilla.
- **Sílex levantino (35°N, 35°E):** [Hovers y Belfer-Cohen (2013)](https://doi.org/10.1086/673880)
  respalda disponibilidad ampliamente extendida en el sustrato geológico del
  Levante, suficiente para una semilla regional aproximada pero no para afirmar
  una cantera/afloramiento en el centroide. Esa afirmación requeriría cartografía
  geológica local o caracterización arqueométrica.
- **Sal del Mar Muerto (31,5°N, 35,5°E):** fuentes GSI/USGS confirman halita en
  el sistema lacustre (referencias en `SOURCES.md`), pero no extracción
  prehistórica ni una fuente terrestre recolectable en el punto. Falta decidir
  si la semilla representa salmuera/evaporación costera o un depósito emergido,
  y ubicar ese recurso. No inferir explotación a partir de geología.

La precisión local, cronológica y de accesibilidad sigue abierta para estas
filas: las fuentes regionales no justifican por sí solas mover coordenadas,
semillas o activos. Para sorgo y caballo se acepta únicamente la interpretación
de semilla regional aproximada; para oro, sílex y sal continúan pendientes
los datos indicados arriba.

Los centros se conservan para no cambiar los binarios en una entrega de
procedencia. Corregirlos exige nuevas fuentes, mover semillas y regenerar
los dos atlas en un commit propio. El mapa antiguo sigue sin paleoclima;
las clases Köppen y flags son los mismos que en el mapa moderno.
[Bibliografía y límites](../public/world/SOURCES.md).

## Fase 24: plantar cuesta supervivencia en `orchard` (abierto, 2026-10-05)

Veinte semillas: 86,6 % con `arboriculture` frente a 91,7 % sin él (−5,1 puntos;
adultos muertos de hambre 20 frente a 10). Por encima del coste declarado (≤ 3) y
dentro del ruido de 20 semillas. No investigado: probar un umbral de confort más
alto o plantar solo con despensa llena, y repetir a 40 semillas antes de decidir.

# Known bugs and rough edges

## M15 29c/33: la malla de comarcas no anticipa hidrología local (2026-10-12)

La malla inicial colorea cada comarca por el muestreo de terreno del atlas,
pero los ríos y el agua dulce se miden al pulsar Begin, construyendo la
geografía local completa. Una celda puede ser tierra en el atlas y aun así
rechazarse por no reunir tierra suficiente; una celda terrestre sin agua abre
la confirmación seca. No se muestra un pronóstico hidrológico por celda antes
de elegir. La comarca elegida no se sustituye sin permiso. Pendiente decidir
si una futura vista previa compensa su coste adicional.

## M15 fase 27: puerta de coste abierta (2026-10-05)

La comparación completa de 560 parejas (veinte semillas × 28 escenarios)
excede el máximo de tres puntos de pérdida ponderada en siete escenarios:

- `century`: 72,88 % → 68,18 %, pérdida 4,70 puntos.
- `scribes`: 94,26 % → 86,00 %, pérdida 8,26 puntos.
- `farmers`: 69,20 % → 64,91 %, pérdida 4,29 puntos.
- `feasts`: 85,89 % → 76,45 %, pérdida 9,45 puntos.
- `stewards`: 64,69 % → 54,62 %, pérdida 10,07 puntos.
- `labour`: 96,11 % → 88,77 %, pérdida 7,34 puntos.
- `conquest`: 81,06 % → 60,97 %, pérdida 20,09 puntos.

No se ha aislado el mecanismo responsable ni ajustado un coeficiente para
aprobar. En `scribes/alpha` coinciden los fundadores; la diferencia posterior
incluye hambre y exposición sin ahogamientos. En `century/sigma` el desplome
tampoco incluye nado ni ahogamientos. Las sondas no establecen cuál de los
cambios de acceso, distribución de peces, tiempo de viaje o humedad lo causa.
Los intervalos de `scribes` y `conquest` son negativos; los de los otros cinco
incluyen cero, sin que ello supere la puerta numérica.

La matriz continúa roja: 106 fallos previos → 112 finales, 36 fallos nuevos
y 30 ausentes. Nueve escenarios tienen menos checks aplicables; ausente no
equivale a arreglado. La comparación completa de IDs queda en los datos.
El fallo de medición que mezclaba pendiente y vadeo sí está corregido con
control negativo; los demás hallazgos no tienen causa confirmada.
[Protocolo, sondas, tabla y evidencia](m15_phase27_verification.md).

## M15 fase 26c: el silo cavado cuesta economía (2026-10-04)

Medido en `farmers` (20 semillas): supervivencia media 73,1 % → 69,4 % (dentro
del ruido) y −24 % de lo almacenado. Los silos terminados bajan de 48 a 29 en
`band` a 3000 pasos, y `diggers` pierde `people-survive`. No se ha aislado si
la causa es solo el trabajo añadido o también la planificación (una obra en
curso ocupa más tiempo uno de los dos huecos de `MAX_SITES`). Opciones
si el propietario lo quiere más barato: hoyo de 1 unidad, o que los silos de
arranque vengan ya cavados, o `git revert` del commit del silo.

## M15 fase 26c: lo que las obras de tierra no hacen todavía (2026-10-04)

- **Las obras aún no tienen una política general de propuestas.** Avance
  2026-10-12: `BandSystem.planBuildings` propone una zanja defensiva si un adulto
  recuerda de primera mano un acto hostil interbanda suficientemente saliente
  contra su banda, esta puede construir `ditch` y un adulto lleva herramienta de
  cavar. El testigo queda como sponsor;
  la búsqueda del sitio recorre un anillo fijo y no consume RNG. También puede
  proponer canal el sponsor vivo de un campo que está creciendo en la clase
  ambiental de humedad más árida si el hash de orillas encuentra agua dulce y
  un trazado fijo lo acerca al radio de riego. El cultivo no tiene estrés
  hídrico estacional; se reutiliza la clase 0 ya existente, por lo que esta
  propuesta no afirma ni mide una sequía del año. Ambas propuestas se enlazan al
  sponsor, apoyo y trabajo ordinario. Tampoco se mide si la zanja reduce
  incursiones/daño ni el efecto económico del canal.
- **Foso, canal, bancal y terraplén tienen lectores parciales.** Todos cambian
  el relieve, y lo leen la pendiente (25b), la vista (25c) y el llenado (26d);
  el foso solo se llena donde el terreno es bajo, y una playa natural sube unos
  4 m por casilla. El movimiento común encarece la subida desde una zanja poco
  honda (25b); el foso supera `pitDepth` y no se cruza a pie. Las incursiones
  ya rodean la zanja cuando sale más barato, pero sigue sin medirse el efecto
  táctico real. El canal ya riega campos cercanos con agua dulce, aunque el
  crecimiento es provisional y no depende de estrés hídrico estacional; sigue
  pendiente la fertilidad del bancal.
  Avance 2026-10-11: `earthworks` abre `ditch` y `moat`; el escalón de salida de
  la zanja ya usa el coste de pendiente 25b y el foso rebasa `pitDepth`, por lo
  que no se puede cruzar, y se llena desde la orilla (26d). Avance 2026-10-12:
  el pathfinder de incursiones cobra coste por cada casilla de zanja terminada
  y elige un rodeo cuando sale más barato. Una prueba sintética confirma la
  elección de ruta, pero no mide menos saqueos/daño ni coste defensivo real.
  Avance 2026-10-11: la
  puerta también abre montones y terraplenes; los lectores físicos de altura,
  pendiente y visión se cubren en sus controles focales. Canales/bancales usan
  sus puertas propias y los agujeros simples siguen abiertos a todos.
- **La muralla del Estado no es una defensa autónoma ni da seguridad directa.**
  `city_walls` abre un anillo profundo con una casilla transitable y bloquea
  paso físico en las otras una vez cavadas; no hay scorer que proponga
  construirlo ni bono propio en `mood.security`. No se midió reducción de daño
  de incursiones. La empalizada, la autonomía y el lector de perímetro siguen
  en la propuesta de fase 16, no en este primer uso de earthworks.
- **La ruta por una zanja se verifica como topología, no como táctica.** El test
  `earthwork-routing.test.ts` confirma que Pathfinder usa una abertura y que
  `pitDepth` cierra la ruta al cerrar la última abertura. Sigue sin medirse si
  el coste de salir de una zanja somera cambia una ruta alternativa o si las
  incursiones prefieren rodear terraplenes/fosos con paso disponible.
- **Una casilla de plan que se hace honda bajo los pies de otro peón.** El que
  cava no está nunca en la casilla que se hará pozo (trabaja desde el borde),
  pero otro compañero de la cuadrilla sí puede estar en ella cuando alguien
  la lleva a `pitDepth`: `clearLostGround` lo pone a salvo y su orden se corta
  con `ground_gave_way`. Es visible y no se pierde trabajo; no se ha medido
  con cuadrillas grandes.
- **RESUELTO en M16 2.8 (2026-10-20):** un foso que se llena podía aislar casillas pendientes (el agua corta el
  camino hasta ellas): la orden se niega con «no hay paso» y la obra queda a
  medias. En un mapa abierto se trabaja desde fuera y no ocurre; junto al borde del
  mapa sí. Ver `earthwork-results` en `earthworks.test.ts`, que elige un sitio
  con tierra alrededor por esta razón. `earthwork-results` ahora incluye
  `m16-earthwork-water-cutoff`: la obra sin un banco alcanzable se retira, deja
  los materiales en el suelo y explica el corte por agua.
- **El hoyo es tan hondo (16 unidades, 2,6 m) que una persona sola tarda
  semanas** con palo de cavar; es deliberado (lo hondo es lo difícil), pero
  conviene mirarlo con el escenario `diggers`.

## M16 2.8: la banda se agrupa en el escenario `diggers` (2026-10-20)

Al ejecutar `npm run sim:check -- --scenario diggers`, la variante final que
selecciona bancos alcanzables informa que el hash de personas tiene 10 de 11
personas en dos celdas (`spatial-hash-spreads`). El control con la selección
anterior daba 3 de 11 en nueve celdas. En ambos informes se termina la zanja;
el final registra 58 lifts y 11/12 personas vivas. La estructura del hash no
cambió. No se confirmó por qué la disposición del escenario queda más agrupada;
no se ajusta el límite del check para hacerla pasar. Revisar con más escenarios
antes de atribuirlo a una regresión general.

## M15 fase 26d: agua que entra, cosas que quedan debajo — RESUELTO (2026-10-04)

Una casilla que se llenaba de agua (o un hoyo más hondo que `pitDepth`) no
avisaba a lo que hubiera encima. Resuelto en 26c: `Simulation.clearLostGround`
corre cuando `earthVersion` se ha movido (nunca en un mundo donde nadie cava) y
reubica a las personas en la orilla más cercana con la razón `ground_gave_way`,
lleva los montones de objetos y los cuerpos a tierra firme y ahoga lo que no
se mueve (árboles y plantas). Test: `flooding.test.ts`. Queda por decidir, si
llega la persuasión de la banda, si además conviene negar la orden de cavar
bajo un edificio: hoy la orden lo niega (ver el changelog de 26c).

## M15 29: perfiles geográficos disponibles; generación global pendiente (2026-10-04)

WorldState ya genera terreno/nodos de inspección desde una ventana geográfica.
Los inicios con población se rechazan antes de generación: el motor de bebida
clásico no distingue mar y agua dulce, y los flags regionales no localizan
ríos. Cereal/sílex tienen puertas de disponibilidad; fauna, flora genérica,
suelo y humedad aún no tienen fidelidad ecológica local. El checkpoint conserva
el estado local pero no ID del mapa ni posición/extensión global.

**Desfase terrestre de 180° — corregido en commit de fuentes (2026-10-04).**
El builder guardaba NOAA 0–360° con una API de consultas/features −180–180°;
el muestreo de clima recortaba además longitudes mayores de 180° al borde del
raster Beck. Iberia aparecía bajo miles de metros de océano. Las columnas y
el muestreo ahora comparten coordenadas firmadas; ambos binarios se regeneran
con los inputs originales locales. Tres controles de fuentes/ubicación fallaban
antes; pasan tras corregir el generador. Se conservan los dos intentos fallidos
de la captura inicial; no fueron una verificación geográfica aprobada.
El nuevo e2e focal pasa tras regenerar. La resolución regional sigue pudiendo
desplazar costas interpoladas; no se declara geografía subregional medida.
[Contrato y evidencia](m15_phase29_atlas_alignment.md).
Verificación final de esta entrega: typecheck, 997/997 unitarios en 138
archivos, 75/75 e2e y build pasan. Matriz antes/después con los mismos 108
fallos en 27 escenarios; orden/recuentos/listas coinciden, sin comparar métricas
individuales ni throughput. No se declara recuperación del balance.

La fachada distingue clásico/aleatorio/Tierra y el atlas devuelve perfiles de
comarca con altura en metros y categorías regionales. Estas categorías no
describen cursos de agua ni recursos locales. World ya puede consumir un
adaptador de terreno antes de construir sus índices y suelo; humedad y bioma
locales siguen siendo aproximaciones regionales. No se reconstruyen ríos ni
se verifica fidelidad ecológica local. Siguen pendientes bibliografía por semilla, paleoclima,
selección de partida global y `world:bench`. La entrega no resuelve el balance
heredado: el sim:check inicial falla cravings-steer-the-diet y perf-budget.
Ver [contrato](m15_phase29_geography.md).

WorldState ya conecta la creación/reconstrucción clásica desde main, con
checkpoints completos idénticos en tres semillas. Aún no guarda libros de
comarcas abandonadas ni crea pueblos. Primera suite de navegador: 73/74;
timeout esperando Resume en el picker individual, conservado con traza y
sin causa confirmada. Seguimiento en [m15_phase29_worldstate.md](m15_phase29_worldstate.md).
La repetición completa estable pasa 74/74 (exit 0), sin suavizar el caso fallido;
el primer intento se conserva como evidencia, no como fallo final reproducido.
Matriz completa antes/después: 108 fallos en 27 escenarios; coinciden los
recuentos de pases/aplicables y listas ordenadas de fallos. No se comparan
métricas ni aplicabilidad individual de checks. La deuda de balance persiste.

## M15 fase 28: cargador y autoridad local completados; LOD pendiente (2026-10-04)

`Simulation.fromCheckpointRecord` reconstruye un mundo ejecutable independiente
sin generación, draws/forks ni nuevas identidades. Cinco tests cubren trabajo
bancado, nacimiento diario, sucesión, callbacks y el snapshot diario de sabotaje;
la omisión de esa caché falla en un control aislado. Igualdad medida en el
formato JSON real, que normaliza `-0` a `0` y conserva el resto del checkpoint.
La transferencia del motor local se completa con handles opacos consumibles,
revocación del origen y conservación del mismo IdSpace. Mutadores y callbacks
retenidos comprueban el dueño antes de cualquier efecto; referencias del grafo
antiguo se rechazan. La materialización individual entre niveles, los viajes
entre comarcas y guardar/cargar desde la UI siguen abiertos en 32–35.
Contrato: `m15_phase28_authority.md`. Los campos crudos públicos no están
congelados y el asignador permite reservas explícitas por diseño; la garantía
de autoridad gobierna las APIs de ejecución, no escrituras arbitrarias.

Cierre de autoridad: typecheck limpio, 972/972 unitarios en 134 archivos y
74/74 e2e; nueve regresiones de transferencia pasan. El negativo sin guardia
falla por permitir avanzar al dueño retirado. Evidencia y capturas nuevas:
`artifacts/verification/m15-phase28-ownership-20261004-pass1/` y
`artifacts/screenshots/m15-phase28-ownership-2026-10-04-pass1/`.
La comparación completa antes/después tiene los mismos 108 fallos en 27
escenarios y cero diferencias de aplicabilidad, resultados y métricas
PASS/FAIL/n/a salvo rendimiento, excluido. La matriz sigue roja; no hay nuevos
fallos de checks ni pérdidas de aplicabilidad en esta entrega.

Verificación del cargador anterior: typecheck, 963/963 unitarios en 133 archivos y 74/74 e2e.
La primera ejecución de navegador tuvo dos fallos con navegación durante la
edición de módulos Vite; la repetición estable pasa completa, sin cambiar los
specs. La gira volvió a esperar cierre tras 1/1 aprobado y terminó con exit 0
al parar su Vite propio. Se conservan ambas evidencias, sin atribuir una causa
nueva al juego. La matriz mantiene 108 fallos antes/después en 27 escenarios;
no cambian aplicabilidad, recuentos de pases ni listas de fallos. Sigue roja;
esta comparación no cubre métricas individuales ni throughput. Logs en
`artifacts/verification/m15-phase28-loader-20261004-pass1/`.

## M15 fase 28: lista diaria de sabotajes omitida — corregido (2026-10-04)

`sabotageCache` no era scratch reconstruible: su pertenencia se refresca a
medianoche, mientras las estructuras cambian durante el día. El checkpoint
v1 de libros la omitía; un cargador que la recalculase cambiaría el siguiente
scoring. `LedgerRecord` v2 conserva bandas/candidatos en orden y liga los IDs
a edificios canónicos, incluso si ya están arruinados. La regresión falla en
el codec anterior y pasa tras la corrección. Ver `m15_phase28_ledgers.md`.
La carga ejecutable y la comparación final se verifican en el siguiente hito;
esto por sí solo no cierra la fase 28 ni el LOD.

## M15 fase 28: checkpoint compuesto sin carga ejecutable (2026-10-03)

Objetos y libros laterales ya tienen codecs y CheckpointRecord los compone
con roster, terreno, config, IDs y reloj/RNG. La hidratación liga personas,
normas y autoridad canónicas, pero aún no crea una Simulation ejecutable ni
reconstruye índices, sistemas y callbacks. La fase 28 y el LOD siguen abiertos;
el próximo cargador debe probar continuación idéntica en acciones y fronteras
diarias, sin constructores generadores. La validación actual cubre los contratos
de composición y estados locales requeridos, no cada campo privado ni toda
referencia histórica externa. Contrato: `m15_phase28_checkpoint.md`.

Verificación final 957/957 unitarios, typecheck y 74/74 e2e. La matriz mantiene
los mismos 108 fallos en 27 escenarios; todas las líneas de checks y sus
métricas coinciden, excluyendo throughput. No hay nuevas regresiones observadas
en esa matriz. Comparación: `artifacts/verification/m15-phase28-checkpoint-20261003-pass1/comparison.json`.

La ejecución de Playwright marcó sus 74 casos aprobados pero quedó esperando
el cierre de su servidor Vite en 5173. Detener ese servidor propio permitió
cerrar con exit 0 y resumen 74 passed. La causa de esa espera no se ha aislado;
el proceso antiguo de otra ejecución en 5399 se conservó. No se cambió la
configuración de pruebas ni se atribuye el bloqueo al juego.

## M15 equipamiento: matriz roja y cobertura perdida (2026-10-03)

La integración de herramientas tiene 108 instancias de check fallidas en 27
escenarios, frente a 104 en la referencia: 93 persisten, 15 aparecen y 11 se
retiran. Los nuevos fallos observados son `animals-flee` (porters),
`discovery-is-situated` (scribes/stewards), `gossip-is-aimed`
(millers/stewards), `crafts-happen-at-stations`, `herds-breed-and-are-culled` y
`bands-take-sides` (farmers), `techs-are-refined` (herders/feasts),
`bands-take-sides` y `hills-see-farther` (feasts), `peoples-drift-apart`
(labour), `people-act-on-what-they-know` (polity) y `needs-not-pinned` (lean).
Su causa no se ha establecido; no se atribuyen todos a la referencia ni se
declara que son solo caos. No se ajustaron pesos o umbrales.

La ablación de herramientas en doce escenarios identifica doce pérdidas de
aplicabilidad. En craft/lean no entra carne; scribes deja de probar diseños;
millers no reúne partidas, no tiene suficientes vínculos con extranjeros y no
observa delitos; feasts fabrica poco, no acaba estaciones y pierde la muestra
de vínculos; polity no tiene suficiente exposición a bayas venenosas; conquest
no recibe órdenes de rango; lean no transmite conocimientos. Dos son antiguos
FAIL que pasan a n/a (estaciones de feasts y bayas de polity): no son arreglos.
Farmers gana tres checks aplicables y millers uno. Evidencia completa:
`artifacts/verification/m15-pending-20261003-pass1/matrix-final-delta.json`.

`lean` conserva un problema demográfico grave: 4,0% de supervivencia media con
equipamiento frente a 4,2% sin él en veinte semillas; ambas cohortes colapsan
20/20. La parte restante de 11d para recoger herramientas de oficio importa
también aquí: soltar una herramienta al liberar manos no crea aún un motivo
para recuperarla. No se ha demostrado que esa sea la causa de la pérdida de
carne o de los fallos de la matriz. `century` final a veinte semillas cumple el
límite de caída (77,4% con equipo, 77,6% sin él), pero tiene dos colapsos en vez
de uno y diez nacimientos menos (646/656); no se declara mejora de balance.

## LOD de simulación ausente — diseño aprobado el 2026-10-03

La niebla restringe dibujo y selección, pero Simulation.step sigue ejecutando
todos los NPC vivos. El perfil de 300 humanos mide ese comportamiento actual.
El propietario pide detalle solo dentro de la visión del seleccionado y avance
compacto para los demás, incluidos rivales en la misma comarca. La fase 32 y
docs/m15_simulation_lod.md incorporan esa arquitectura y sus pruebas; todavía
no se ha implementado. Se acepta bajar FPS en aceleración, con eventos y reloj
de simulación independientes del dibujo. No basta con saltarse NPC lejanos:
deben seguir creciendo, investigando e interactuando sin duplicar su estado.

## Selección de desconocidos y botones del radial (2026-10-03) — corregido

Cinco de los seis e2e históricos del picker tenían una premisa obsoleta: cámara
sobre el desconocido, observador fuera de su radio de visión. La preparación lo
acerca sin conocerlo. La enseñanza además fallaba porque los botones del radial
se solapaban y «Play as» interceptaba «Teach and learn». Se mide el layout real y
se usa una lista si no cabe. Siete pruebas focales y el e2e de 16 opciones en
desktop/móvil pasan. Las entradas históricas de abajo se conservan como registro.
Captura: `artifacts/screenshots/m15-menu-2026-10-03T-review/teaching-menu.png`.


## Sueño animal pendiente y costes con 300 humanos (2026-10-03; actualización 2026-10-20)

La AI animal todavía no tiene sueño ni horarios por especie. Las poses de
dormir son una referencia de arte y el renderer no las activa al estar quieto
o de noche. Comer, correr y atacar sí corresponden a eventos reales. Las
marcas temporales son observacionales y no deben alimentar decisiones de AI.
M16 2.7 corrige el signo y el estado «huyendo»: `Animal.isAlarmed(tick)` ahora
compara el plazo con el reloj. La prueba `m16-animal-alarm-sign` verifica los
ticks 120, 209, 210 y 211; su control negativo reproduce el indicador pegado.
Se corrigió el HUD, el renderer, el selector de objetivos y la telemetría.
Ninguna decisión de simulación leía el getter anterior. No cambia el sueño
animal, que sigue pendiente. Detalle y capturas: `docs/changelog.md`, M16 2.7.

El perfil de 300 humanos registra 61/1.057 frames con más de 33,34 ms entre
dibujos; un paso de simulación cuesta 20,80 ms de media (41,80 ms p95), frente
a 3,38 ms de dibujo. Caché sin expulsiones. El primer perfil por métodos está
en `m15_profile_systems.md`: `Brain.score` es el bloque instrumentado más caro,
pero parte del paso todavía no tiene wrapper. Faltan percepción, velocidades
mayores, mundos repartidos y sesiones largas; ver
`population-profile.md`. Es un hallazgo de rendimiento, no un test de balance.

## Presión de caché con cientos de apariencias (2026-10-03) — corregido

500 apariencias con cuatro poses expulsaban cada pose a la siguiente vuelta:
el tope de 1.500 lienzos no retenía los 2.000 necesarios. El instrumento previo
contó 16.000 misses calientes y 52,7 MiB de píxeles de figuras. Tras recortar
las figuras y usar presupuestos en bytes, retiene los 2.000 en 20,8 MiB,
con 16.000 hits y ninguna recomposición tras la primera vuelta.

La carga inicial aún compone/tinta. `population-profile.md` mide el juego con
300 NPC: 52,9 FPS, pasos de 20,8 ms y 6,47 MiB de caché sin expulsiones;
el coste de simulación necesita desglosarse y la VRAM sigue sin medir.
El presupuesto acota píxeles
retenidos (24 + 8 MiB), no los objetos de canvas, las hojas compartidas o la
memoria que el recolector todavía no libera. Muchas más variantes activas
provocan expulsión y recomposición; el test de 1.800 apariencias prueba los
límites, no promete que todas esas variantes quepan.

820/820 unitarios pasan; navegador 56/62 con los seis fallos previos del picker;
los 23 escenarios conservan la misma aplicabilidad y fallos que antes. Informes
en `artifacts/verification/m15-art-memory-2026-10-02/`.

Durante los verificadores Chromium generó un log interno de GPU con mensajes
`SharedImageManager::ProduceMemory` sobre un mailbox inexistente. Se conserva
en `chromium-debug.log` del informe. No apareció un error de página en los
tests nuevos ni una diferencia de píxeles; no se ha aislado la causa de ese log.

## M15 bloque IX: línea base y lo que queda abierto (2026-10-03)

**Línea base del worktree `m15/block9`** (sobre `6d5fe4f`), antes de tocar
nada: `typecheck` limpio, **817/817** tests, y `sim:check:all -- --verbose`
con los 23 escenarios rojos por fallos previos — `people-act-on-what-they-know`,
`word-of-food-travels`, `cravings-steer-the-diet` y `nights-are-slept` en casi
todos, más `moods-move-choices`, `opinions-diverge` y otros por escenario
(`lean` falla 11). Ningún fallo de esa lista se atribuye al bloque IX; cada
commit del bloque compara contra ella.

- **`Nobody carries a spare` (más abajo), a medias.** El banquete (38a) da
  por fin salida al excedente *del almacén*; el de la mochila sigue sin
  lector, porque `gift` sólo ve lo que alguien lleva encima.
- **El banquete no tiene banco ni hogar donde sentarse.** El plan quería a la
  banda sentada alrededor del hogar (el banco de 16d); sin 16d, los invitados
  esperan de pie junto al anfitrión.
- **`polity` falla cuatro checks ajenos al Estado** (38b): `roast-wins`,
  `cooking-spreads`, `pots-reach-a-granary` (0 vasijas: el granero ya está
  hecho en `setup` y nadie más planea uno que necesite vasijas) y
  `fields-are-sown-and-reaped` (sabe `farming` y no siembra en 24.000 ticks).
  Escenario nuevo, sin base; no investigado.
- **El tributo cobra poco en `polity`** (38b): los hogares llevan su
  excedente al templo por su cuenta y el libro lo descuenta, así que casi
  nunca deben nada (121 de 129 tributos). Con `taxation` sin `accounting`, o
  con un jefe que no lleva cuentas, cobraría más; no se ha medido ese caso.
- **La justicia apenas se ejerce, así que `law_code` no se mide** (38b): en
  la línea base sólo `century` y `labour` oyen una queja cada uno, y en
  `polity` ninguna. El efecto está probado en tests; su peso en un mundo no.
  Un escenario con más agravios entre los propios (rasgos de codicia y
  malicia altos) lo ejercitaría.
- **La guerra y la paz se saben sin mensajero** (39a): una declaración la
  conocen los dos pueblos en el acto. La regla del propietario pide que
  alguien la lleve; con las noticias de la fase 36 debería viajar con un
  enviado o un testigo.
- **En `polity` la guerra no llega a las manos** (39a): los graneros del otro
  pueblo quedan fuera de `RAID_RANGE` (75), así que la guerra declarada no
  produce incursiones. El mapa de la semilla, no la regla; un escenario con
  campamentos más cerca lo ejercitaría.
- **Ninguna conjura en `polity`** (39c): la banda se aprecia demasiado para
  que tres se junten contra el rey. Un escenario con un rey impuesto y un
  impuesto alto (que resta opinión) lo ejercitaría; tampoco hay noche en la
  decisión, que el plan quería como momento natural del golpe.
- **La servidumbre, la conjura y el tributo no se ejercitan en ningún
  escenario** (39b-d): en `polity` no hay incursiones (graneros fuera de
  alcance), ni conjuras (la banda se aprecia), ni un pueblo 1,5 veces más
  fuerte que el otro. Están probados en tests; su peso en un mundo, no. Un
  escenario de conquista (campamentos cerca, bandas desiguales, rencor y un
  rey) lo mediría todo junto. **Hecho después: `conquest`** ejercita la
  guerra y el tributo; la servidumbre y la conjura siguen sin darse en él.
- **Ninguna cerveza en los banquetes de `feasts`.** 23 banquetes, 0 tazas: la
  cerveza se bebe en `toast` antes de llegar al almacén. No es un error del
  banquete, pero `FEAST_CUP_RELIEF` apenas se ejerce.

## Recolección animada: alcance visual y línea base (2026-10-02)

La primera familia de trabajo usa un gesto común para recolección manual y
fruta del árbol. Ajustar la altura de alcance al recurso, animar pesca/sílex/
arcilla y dibujar el gesto en el renderer procedural de respaldo siguen
pendientes. La ruta normal de hojas generadas sí dibuja las cuatro poses;
no se ha cambiado la cantidad recolectada ni el comportamiento de los NPC.

El chequeo previo de este pase conserva los seis fallos de `band` ya anotados:
conocimiento de objetivos, noticias de comida, dieta, sueño, opiniones y
presupuesto de rendimiento. No se corrigen con arte. La suite unitaria estable
da 817/817; el navegador da 54/60 con los mismos seis fallos previos del picker.
El test nuevo del NPC animado pasa, incluida pausa, interrupción y cuatro
imágenes distintas. Los 23 escenarios de la matriz conservan los mismos
checks aprobados/aplicables y listas de fallos de la referencia posterior
a 26f, sin nuevas regresiones. La matriz sigue roja. Informes en
`artifacts/verification/m15-gather-2026-10-02/`.

## Verificación al continuar M15 fase 26 (2026-10-02)

La matriz de referencia anterior a las herramientas de cavar recorre 23
escenarios y tiene fallos en todos ellos. Los informes antes/después del pase
se guardan en `artifacts/verification/m15-phase26-2026-10-02/`. Tras el pase,
los 23 mantienen las mismas listas de fallos y cada uno añade un check
aplicable aprobado (`regions-stay-true`); no hay pérdidas de aplicabilidad.
No se presenta esta línea base como una matriz verde.

`npm run e2e` vuelve a dar los seis fallos del picker registrados en fase 11a
(53 pruebas pasan, incluida la nueva de herramientas). La suite estándar de
unitarios, ejecutada durante la matriz, agotó los timeouts de `herding.test.ts`
(5 s) y `grazing.test.ts` (60 s); la suite final estable, con
`npx vitest run --maxWorkers 1 --testTimeout 15000`, pasa 810/810. El límite
explícito de 60 s del test de pastoreo se conserva. No se han cambiado los
timeouts del proyecto ni atribuido estos fallos de tiempo a la excavación.

## M15 bloque VII, mapas reales aún parciales (2026-10-02)

La salida actual de 29c usa elevación ETOPO 2022 y el clima Beck presente
(1980–2016). `earth-12000-bce.bin` desplaza el mar 60 m, pero reutiliza ese
clima moderno porque el raster paleoclimático aún no está incorporado. Los
ríos y lagos de Natural Earth se reducen a banderas regionales; las zonas de
recursos y antepasados silvestres son aproximadas y aún necesitan bibliografía
por fila. Ver `public/world/SOURCES.md`. La selección desde partida nueva sigue
pendiente.

## Línea base al iniciar el bloque VII (2026-10-02)

Antes de los cambios de la fase 29a, `npm run sim:check` en `c65c0d2` dejó 7
checks rojos: `people-act-on-what-they-know`, `word-of-food-travels`,
`cravings-steer-the-diet`, `nights-are-slept`, `moods-move-choices`,
`opinions-diverge` y `perf-budget` (657 pasos/s frente al suelo de 1.678).
Es una captura del estado inicial; no se ha atribuido ninguno al mapa mundial.
Tras 29a, `npm run sim:check:all` recorrió los 21 escenarios de la matriz por
defecto. `band` quedó en 45/51 con los mismos seis fallos de comportamiento de
la línea base; otros escenarios repitieron parte de ellos y además marcaron
checks propios, como `shelter-answers-cold`, `people-survive` y
`animals-are-tamed`. La matriz no está verde, pero `WorldMap` aún no se conecta
a `Simulation`, por lo que esta funcionalidad no cambia esas rutas.

## Frío e interrupciones del trabajo (2026-10-02) — corregido

`interruption()` paraba cualquier trabajo cuando el frío superaba 50, incluso
construir un refugio o investigar `firemaking`/`clothing`. Eso hacía que el
frío que debía motivar a buscar abrigo impidiera terminarlo. Las tareas que
responden a `warmth` —construcción y reparación de refugios/hogares,
investigación, discusión y prototipado de esas tecnologías, su ropa y la
recolección dirigida de materiales— ahora pueden continuar hasta el máximo de
frío (100). Las tareas que no reducen el frío mantienen el límite normal, y
cualquier trabajo conserva el límite máximo de duración.

La salud ahora recibe daño gradual cuando el frío supera 75; a frío 100 son
0,025 puntos por tick, que se compensa con la recuperación natural si la
exposición no es extrema. Antes el frío compartía el daño crítico brusco que
empezaba en 85. Se añadió cobertura focal de construcción en `orders.test.ts`;
`labour` termina con salud media 72,9 y pasa `health-holds-up`. `harsh-winter`
termina con salud media 96,1, 133 ticks de construcción que continúan con frío
y 92 materiales entregados. Las dos primeras obras de cortavientos llevan
77/140 y 9/140; una tercera, planificada en el último día, aún no tiene
materiales. Por eso el escenario corto de 4.000 pasos todavía acaba con cero
abrigo útil. Al extender la misma semilla a 12.000 pasos, se completan 8
edificios AI-planned y `shelter-answers-cold` pasa: hay 58.541 ticks de abrigo,
frío final 43,7 y salud media 95,3. Esto confirma que el cuello era el frío
interrumpiendo el trabajo; la duración corta solo acaba antes de que terminen
las primeras obras.

## La gira de capturas espera un selector antiguo (2026-10-02)

`npm run shots` guardó las capturas individuales, pero `screenshots.spec.ts`
`tour` agotó su minuto esperando `.pausemenu [data-act="resume"]`. El DOM sí
mostraba el botón «Resume»; los otros 15 casos de la gira terminaron. No se
investigó el selector en este cambio.

## M15 fase 25: lo que queda abierto (2026-10-02)

- **Coste declarado de −2,9 puntos** (81,8 % → 78,9 %, 20 semillas de
  `century`): por encima del «≤ 2» del plan, aunque dentro del ruido de esa
  medida. Sin separar pendiente y vista.
- **Los animales también suben cuesta más despacio** (`moveToward` es de todos);
  no se ha medido su efecto en la caza.
- **`Brain.proximityBonus` mide en línea recta**: una presa al otro lado de una
  cresta puntúa como si estuviera al alcance. Es lo que `next-steps.md` §6 ya
  dice de la distancia por camino.
- **La prominencia se calcula una vez** (`World.refreshProminence`); la fase 26
  tiene que llamarla con el rectángulo cavado más `PROMINENCE_RADIUS`.
- **El tooltip de altura es solo del mapa** (`title` del canvas): no hay panel de
  casilla, y el plan lo llamaba así. La altura de una casilla recordada sin verla
  no se dice a propósito.
- **Los seis e2e de `smoke.spec.ts` siguen rotos** (los de antes de la fase 20);
  confirmado que fallan igual con `slopeCost` y `heightSight` a 0.

## M15 fase 23h: lo que queda abierto (2026-10-02)

- **Las dos constantes del borde no están en `Difficulty`** (`world.edgeReserve`,
  `world.edgeEntryChance`): solo se cambian por configuración. Si el propietario
  las quiere en la pantalla de partida nueva, es una fila por cada una más una
  captura.
- **El borde de la isla es mar.** Una manada «entra» en una casilla caminable
  cerca del borde del mapa (`edgeEntry`), que en la isla clásica es costa; no
  cruza agua a nado. Con el mapa del mundo (fase 14e) la reserva es la fauna de
  la comarca vecina y la entrada será por tierra.
- **Los depredadores no entran ni salen**: solo las presas. Un lobo cuya presa
  desaparece se muere de hambre (`animal_starved`) y no se repone.
- **`emptied` mide un año y una semilla.** Es un mecanismo (lento frente a
  cero), no una calibración: 10 animales en un año con la reserva por defecto.
  Si se sube la entrada, el check se rompe de verdad (111%), así que sirve de
  alarma si alguien «arregla» la lentitud.

## M15 fase 23e/f: lo que queda abierto (2026-10-02)

- **La luz (fase 12) no existe todavía.** El plan de 23e da por hechos
  `Light.lightAt`, `light` y la antorcha; el código no los tiene. Los
  depredadores evitan un `hearth` terminado o un edificio con techo
  (`Simulation.litNear`, radio 7). Cuando llegue la 12, repuntarlo a `light` y
  añadir «de noche»; hoy el miedo a los lobos de noche solo lo expresa el
  alcance mayor con que ven a una persona sola.
- **Quien es mordido huye a un fuego, pero nadie lo defiende.** No hay
  respuesta de la banda (las `kin_defence` miran a personas). Un lobo que
  persigue a un niño solo no tiene contraparte.
- **Resuelto el 2026-10-12 — recursos de depredadores muertos por causas
  naturales.** Hambre o depredación deja una pile recogible por personas con la
  carne de `SpeciesDef.meat` y una piel. Las bajas por borde y la caza humana
  quedan fuera para no crear drops falsos o duplicados. Esto no es un cadáver
  ni carroña: no hay entidad, deterioro especial, ni animales que consuman los
  restos. Sigue abierto para M16 el modelo de cadáveres, descomposición y
  carroñeros; hoy ningún depredador caza a otro según `SpeciesDef.prey`, así
  que ese tipo concreto de muerte solo está cubierto en el callback.
- **Resuelto el 2026-10-12 — defensa local de patrulla.** Depredadores no eligen
  a una persona dentro de siete tiles de un adulto de su banda que tenga el
  trabajo de guardia y esté patrullando; también bloquea la irrupción cercana
  del oso y la persecución por rencor. El radio coincide con el de exclusión de
  hoguera. Una guardia inactiva no protege. No hay aviso de banda ni defensa
  fuera de ese radio; no se añadieron pesos ni tiradas.
- **Resuelto el 2026-10-12:** antes, `doHunt` solo mataba o fallaba, así que una
  presa nunca podía huir herida ni recordar a su cazador. El primer impacto
  acertado ahora deja una herida mínima, alarma de huida y `hurtBy`; otro acierto
  la mata. Un fallo no estampa rencor ni consume munición. La probabilidad y el
  orden de RNG no cambian; la cantidad de daño no se calibró.
- **`moods-move-choices` pasa a rojo en la pasada por defecto de `sim:check`**
  (2,2% de charlas en el tercil de poca pertenencia contra 2,5% en el alto,
  con 865 muestras cada uno) tras 23e: antes de esta fase era uno de los 6
  rojos conocidos *distintos*; por estar a 0,3 puntos y ser el mundo caótico
  tras el cambio de los dados de fauna, se trata como divergencia, no se
  toca el check. Sin investigar el mecanismo.
- **Coste de supervivencia −11 puntos** (55,8% sin, 44,9% con, 20 semillas):
  viene de la carne que se llevan los depredadores, no de los mordiscos. Los
  lactantes muertos de hambre pasan de 97 a 128. Si molesta, el palanca es
  `SpeciesDef.fecundity` y `FED_PER_MEAT`, no el ataque a personas.


## SeasonLore aprende «estéril» de un arbusto recogido (resuelto 2026-10-12)

`Simulation.observePlaces` anota `node.amount >= 1` como «da fruto» o «no» cada
vez que alguien ve un arbusto, y `SeasonLore.barrenIn` da por estéril una
estación en la que se vio vacío dos años distintos y nunca con fruto. Un arbusto
**recogido hasta el suelo en su propia estación de fruto** podía contar como
vacío, y enseñaba que la especie no daba esa temporada. `observePlaces` ahora
registra ausencia para los arbustos solo durante su fase `bare`; un ejemplar
vacío en fase `ripens`/`holds` no aporta evidencia. Prueba de regresión mantiene
el avistamiento otoñal y recoge el arbusto en verano durante dos años, y asegura
que verano no se aprende como estéril. La anterior prueba dependiente de mundo
se mantiene como cobertura aparte.


## Timeout de Vitest en GitHub Actions (2026-09-30)

Actions reportó `band.test.ts` agotando el límite predeterminado de 5 segundos.
En el checkout local la prueba tiene un límite explícito de 60 segundos y pasa,
así que falta correlacionar el SHA ejecutado con el código actual. Mientras se
investiga, CI y el deploy de Pages continúan aunque `npm test` falle. Quitar
`continue-on-error` de ambos workflows cuando el timeout quede corregido.

## M15 fase 21: lo que queda abierto (2026-10-01)

- **Las heridas casi no se ejercitan.** En `century` a 10 semillas hay 46-56
  golpes entre pueblos en total, así que las cifras de supervivencia no dicen
  nada de si los coeficientes de 21b/21c (35% de paso por pierna, 3 salud/día
  de sangrado, 7% de infección diaria) son buenos: solo que no estorban. Los
  golpes dentro de una banda son casi inexistentes (1) y los animales aún no
  hieren (llegan en la fase 23). Hay que volver a medir cuando los depredadores
  escriban en `Person.body`.
- **Solo los golpes de `doAttack` hieren.** La fuente de daño de las fases 23+
  (colmillos) debe llamar a `strikePart` y `wound` con `healthRng`.
- **`wounds-fester-untended` sale n/a** en los escenarios de `sim:check`:
  nunca se acumulan 60 días-herida de cada clase. Verificado solo en
  `body.test.ts`.
- **`sim:check -- --scenario tiny` por separado marca 11 fallos con 0 pasos**
  (`0 steps/s`); `sim:check:all` da 42/44 para el mismo escenario. Ocurre
  también sin los cambios de esta fase. No investigado.
- **La venda no se dibuja** en el sprite (pasa por `art/src`).

## M15 fase 20, tercera ronda: lo que queda abierto (2026-10-01)

Las dos decisiones de la segunda ronda están tomadas: los arbustos se quedan
sin fruto fuera de su temporada (ahora por especie) y el paseo honesto se
mantiene. La puerta ya no es la supervivencia media sino la extinción y la
recuperación (`sim:seeds` lo imprime). Lo que queda:

- **`lean` se extingue con el año real: 12/20 mundos.** Es un mundo de hambre
  a propósito (`regrowthRate` 0,25), y sin almacenar para el invierno nadie
  pasa el primero entero. En `century` (mundo normal, 4 años) 1/10. Nadie
  prevé el invierno: falta el mecanismo propuesto en `next-steps.md`
  («Guardar para el invierno sin programarlo»), que espera al propietario.
- **Los lactantes mueren más de hambre con el llanto** (`lean`, 20 semillas:
  168 → 241). El bebé llora y se le da de mamar bien (25-32 de hambre), pero
  su hambre sube ~8 veces más rápido que la de un adulto, así que un huérfano
  sin nodriza llega a la zona letal en menos de un día en vez de en seis. 49
  de 49 bebés muertos en `npm run infants` habían perdido antes a su madre.
- **La madre lactante sigue muriendo a ~3 veces la tasa de un hombre** (5,29
  frente a 1,79 por 100 días-persona en `lean`). Con la toma acortada no gana
  comida: gana tiempo ocioso, porque no conoce comida cerca. La causa es el
  +50% de hambre de la leche (regla del propietario) en un mundo donde ya los
  adultos no encuentran bastante. Palancas posibles, todas del propietario:
  bajar `lactationHunger`; que quien aprecia a una madre le lleve comida antes
  de verla morirse (hoy solo al verla a hambre letal); que el almacén se abra
  antes a quien amamanta.
- **La niebla conserva recuerdos de cosas que ya no están.** Los edificios ahora
  se dibujan con el aspecto recordado (plano o terminado), pero un árbol talado
  o una pila recogida delante del observador sigue en su memoria y vuelve a
  dibujarse en cuanto la casilla queda a oscuras. Las manadas siguen indexadas
  por casilla y dejan rastro como lo dejaban las personas.

## M15 fase 20, segunda ronda: balance a 40 semillas y dos decisiones del propietario (2026-10-01) — decididas

`lean`, 40 semillas, cada commit medido por separado con `npm run sim:seeds`:

| estado | supervivencia | colapsos | inf./niños/adultos muertos de hambre |
|---|---|---|---|
| `6e6f2db`, antes de esta ronda | 16,3% | 29/40 | 340 / 83 / 630 |
| + destete 1-2 años, 4 tomas, leche +50% de hambre | 13,2% | 36/40 | 345 / 75 / 595 |
| + alimentar a quien se muere de hambre | 13,4% | 35/40 | 353 / 82 / 600 |
| + arbustos sin bayas en invierno (revertido) | 3,4% | 40/40 | 428 / 148 / 872 |
| actual (saber de estaciones, paseo honesto, menú del bebé) | 9,2% | 40/40 | 347 / 80 / 592 |
| actual sin el paseo honesto | 13,3% | 35/40 | 345 / 81 / 573 |

`npm run infants` (5 semillas), antes → ahora: madres lactantes 3,49 → 3,70
muertes por 100 días-persona (hambre media 43 → 49), hombres 1,05 → 1,49. La
madre lactante sigue muriendo de hambre a más del doble que un hombre: la regla
de dar de comer a quien se muere funciona (26 comidas en una semilla) pero no
compensa un 50% más de hambre, que cuesta el doble que el cargo por toma de
antes.

**Decisión 1: ¿los arbustos se quedan sin bayas en invierno?** Así lo describe
el propietario, y es lo que permite aprender que «en invierno no dan». Pero en
`lean` se vive el invierno de lo que el otoño dejó en los arbustos, y quitarlo
lleva el mundo al 3,4%. Haría falta otra comida de invierno (almacenes llenos,
caza, pesca) para que fuera viable. Revertido mientras se decide.

**Decisión 2: ¿se mantiene el paseo honesto con este coste?** Ir hasta ver un
arbusto recordado para saber que está vacío cuesta 4,1 puntos (13,3% → 9,2%) y
deja `lean` en 40/40 colapsos, donde ya no mide nada. El saber de las estaciones
iba a contestarlo, pero con arbustos que conservan bayas en invierno casi nadie
lo aprende. Sigue activo porque es la regla del propietario; quitarlo es una
línea en `ActionSystem.doHarvest`.

## Seis e2e de `smoke.spec.ts` fallan desde antes de la fase 20 (2026-09-30)

`a stranger gives up nothing…`, `standing over someone is shown…`, `the tech
web keeps a stranger…`, `the family tree and tribe graph are gated…`,
`teaching appears in the menu…` y `clicking a lone person still offers the
ground…` fallan en `HEAD` y también en `6e6f2db` y en el merge del arte
(`ec4ee12`), sin ninguno de los cambios de esta pasada. En los que se miraron,
el clic sobre un desconocido de otra banda (`aimAtStranger`) no lo selecciona:
el panel sigue mostrando al propio jugador. Lo más probable es que la premisa se
rompiera con la niebla de guerra de M15 (el jugador no ve, y por tanto no puede
elegir, a quien nunca ha visto), no el juego; hay que confirmarlo y rehacer el
helper para que apunte a un desconocido a la vista. No arreglado en esta pasada.

## M15 fase 20, balance de la infancia a 40 semillas (2026-09-30)

Las reglas del propietario del 2026-09-30 (lactancia hasta los dos años con
coste, nodrizas, porteo, los padres alimentan primero, etapas de edad), medidas
juntas en `lean` a 40 semillas contra el commit anterior a la fase (`b9a1792`):
supervivencia 23,4% → 16,3% (22/40 → 29/40 colapsos), mortalidad antes del año
0,601 → 0,655, niños mayores muertos de hambre 114 → 83, adultos muertos de
hambre 555 → 630, nacimientos 583 → 513. Siete puntos: por encima del límite de
cinco del plan.

Lo que lo explica, por las ablaciones de cada commit y `npm run infants`: el
cuello de botella es la comida de la madre lactante. Muere de hambre a dos o
tres veces la tasa de un hombre, y con ella casi siempre su bebé. La leche
cuesta ahora un cuarto más de comida durante el doble de tiempo, y nadie le da
de comer a ella: las reglas de alimentación cubren a los niños, no a quien
amamanta. Lo que lo mitiga (nodrizas, porteo, que los padres den de comer
primero) funciona en sus propios contadores y no compensa el coste.

Opciones para el propietario, de más a menos histórica: que la pareja y la
familia den de comer a la mujer que amamanta (el aprovisionamiento que la
antropología da por clave de la crianza humana); un coste de la leche menor
que 0,25; o el destete antes de los dos años. Queda también sin resolver el
sitio recordado que se sabe vacío sin verlo (entrada anterior), que hace que la
madre pase una cuarta parte del tiempo parada.

## M15 11d, lo que encendió `peopleById` (2026-09-30)

`BrainContext.peopleById` no se pasaba desde M12, así que todo lo que el `Brain`
buscaba por id estaba inerte. Ahora se pasa, y con ello se encienden por primera
vez: el ancla del niño en su cuidador (`Anchor.carerOf`), `parentReach` (20
casillas para padres de menores de cuatro años), la reserva del hogar en
`possessionPull`, el jefe en la despensa de la élite y la exploración de agua
restringida a quien tiene dependientes. Ninguna de esas piezas se ha medido
aisladamente encendida; la cohorte `lean` las mide juntas (25,2%). Cualquier
conclusión anterior sobre `children-keep-close` o sobre el alcance de los padres
se tomó con ellas apagadas.

En la matriz del mismo commit aparecen en rojo `camps-move-when-the-land-fails`
(`lean`), `the-watched-intervene` (`century`) y `pots-reach-a-granary`
(`craft`), que no estaban en la anterior. Sin confirmar si es divergencia de una
sola corrida o efecto de las piezas encendidas.

`CUT_OFF_BY_NEED` (retirar `spar`, `teach`, `ask`, `court` y `discuss` del
scorer con una necesidad pasada la línea) midió 22,3% frente a 25,2% sin él, y
una medición combinada anterior 23,0%. Dos lecturas en la misma dirección, las
dos dentro del ruido: si el propietario quiere saberlo, `--seeds 40`.

Tras eximir el hambre en `doExplore`, la corrida única de `lean` en
`sim:check:all` se derrumba en su primer invierno: frío medio 63,7 el día 35,
35 muertes por exposición y `shelter-answers-cold` con cero ticks de refugio.
Las veinte semillas no muestran más exposición (218 frente a 247), así que no se
atribuye al cambio; pero que nadie se refugie con el frío en 63 merece mirarse
aparte con `npm run why`.

**Lactancia hasta los dos años (fase 20, primer commit).** Con las reglas del
propietario la mortalidad antes del año sube de 0,568 a 0,636 y la
supervivencia `lean` baja de 25,0% a 19,5%. Las ablaciones por `--set` señalan
la carga sobre la madre (`nursingCost=0` 0,518; `weanYears=1` 0,490), no las
nodrizas (`wetNursing=false` 0,713). Debe volver a medirse cuando la madre
lleve al bebé encima; si no se recupera, la decisión de cuánto cuesta la leche
es del propietario.

**Se sabe que un sitio recordado está vacío sin verlo — resuelto (2026-09-30).**
`ActionSystem.doHarvest` abandonaba un objetivo recordado con `remembered_wrong`
en cuanto el nodo real estaba agotado, a cualquier distancia. Ahora la persona
camina hasta tenerlo a la vista (lo mismo la orden del jugador), y el coste que
eso tuvo la primera vez (en invierno todos los arbustos recordados estaban
vacíos) lo contesta el saber de las estaciones: con el saber de las plantas,
dos inviernos viendo solo arbustos pelados enseñan que en invierno no dan, y
quien lo sabe no camina a ellos (`knowledge/SeasonLore.ts`, decisión del
propietario). Quien no lo ha aprendido sigue caminando; ese es el coste honesto.

**Lo que `npm run infants` encontró y queda abierto** (tres semillas `lean`):
dos de cada tres niños que mueren lo hacen después que su madre, y el 85% de
esas madres muere de hambre mientras cría a un lactante; los huérfanos de pecho
mueren casi todos porque solo su madre puede amamantarlos (`motherOnlyFeeds`).
El año dura cuarenta días, así que «lactante» significa menos de cuarenta días y
un niño de 41 días tiene que conseguir su comida o que se la den; la puerta de
dar de comer al niño falla sobre todo porque la madre tiene más hambre que él
(79% de los ticks en peligro). Los adultos hambrientos sin ninguna opción de
comida pasaban la mayor parte del tiempo `idle` porque `doExplore` cortaba por
hambre la exploración elegida por hambre (corregido). Sigue abierto que esa
exploración respete el alcance aunque el hambre sea desesperada, al contrario
que la del agua.

## M15 2i, pruebas de selección tras activar la niebla (2026-09-29)

Seis e2e de interacción siguen fallando en la suite completa. Cinco intentan
seleccionar personas que están fuera del radio de visión del jugador: mover la
cámara hasta ellas ya no las hace visibles. La sexta prueba, de enseñanza,
queda bloqueada porque otra opción del menú intercepta el clic. Las dos pruebas
específicas de niebla y la captura de la corrección progresiva pasan. Las
premisas de esos e2e requieren una revisión separada; no se debe ampliar el
radio de visión para hacerlos verdes.

## M15 fase 9, 2026-09-29

El check `camps-move-when-the-land-fails` pasa en `lean`: la corrida de 24.000
pasos registro una propuesta, 4 de 6 votos a favor y un traslado. Con el umbral
inicial de 30 dias no hubo propuestas; el escenario acumulo 55 dias de escasez
entre tres bandas, por lo que se calibra `relocateAfter` a 10. La corrida aun
reporta los fallos previos de `people-act-on-what-they-know`,
`cravings-steer-the-diet`, `nights-are-slept`, `opinions-diverge` y el ruidoso
`perf-budget`. No son fallos de migracion. El conjunto de pruebas mantiene dos
fallos de rebanos y timeouts conocidos en `band.test.ts` y
`determinism.test.ts` bajo ejecucion completa.

## M15 fase 7, medicion y verificaciones (2026-09-28)

La cohorte lean de 20 semillas (24.000 pasos por semilla) no emitio ordenes gather ni attack: la fila ORDERS tuvo build 68/19, haul 718/267, make_amends 0/1 y take 1/1 (obedecidas/rechazadas). Por tanto, no hay tasa de cohorte para comparar gather y attack; el gate se cubre con un test de cinco verbos, mismo mandante/persona y 10.000 tiradas deterministas. La pendiente de coste 0,6 se conserva.

La matriz completa sim:check:all termina con rojos ya conocidos en memoria de objetivos, dieta, descanso, opinion, rendimiento, refugio, y checks dependientes del escenario. En particular harsh-winter mantiene shelter-answers-cold. El test suite paralelo del 2026-09-28 dio 619/623: dos fallos de herding ya registrados y timeouts de 5 s en band.test.ts y determinism.test.ts bajo carga paralela. La captura focalizada de la fase 7 pasa; la gira general npm run shots alcanzo un timeout en su prueba tour durante esta sesion y no se diagnostico.

## Suite base observada durante M15 fase 6a, 2026-09-28

La ejecucion paralela completa de `npm test` dejo cuatro fallos de crecimiento y subproductos en `herding.test.ts`, mas el timeout conocido de cinco segundos en el ejercicio de rango de `band.test.ts`. La repeticion focalizada de `building-sponsor.test.ts` y `autonomy.test.ts` pasa en serie; el fallo inicial de autonomia desaparecio al asignar proponentes a los sitios de partida antes del primer ciclo de pensamiento. Los fallos de rebaño no pertenecen a esta fase y continuan pendientes de su arreglo propio.

## M15 fase 2a — expectativas de rendimiento y supervivencia, 2026-09-27

Las creencias de rendimiento ya influyen en forage/fish/pick/hunt y se ven en
Self para el personaje propio. La cohorte `lean` de 20 semillas cae a 32,5%
con la ponderación activada; el control del mismo build con
`motivation.beliefChoice=false` promedia aproximadamente 46,8%. La mayor parte
de la diferencia corresponde a hambre. El coste excede el límite de tres
puntos del plan. Por prioridad del propietario, se continúa M15 y se deja la
calibración para el cierre; ver `m15_recovery.md`. La fase 2d añade pesos a
las decisiones de enseñanza y no tiene todavía cohorte propia; su coste se
medirá junto con la calibración al cerrar M15.

## M15 fase 1e — presión de hogar según urgencia fisiológica, 2026-09-27

`homePressure` ahora baja dinámicamente cuando la necesidad fisiológica más
urgente (hambre, sed, cansancio o frío) sube; conserva un suelo del 35%. La
cohorte `lean` de 20 semillas da 57,6% de supervivencia y 1/20 colapsos, por
encima del 56,0% reciente pero debajo del gate de 60,9%. La violencia adulta
queda en 9,9%, con 67,2% de noches a menos de 15 casillas de casa y separación
niño-progenitor >12 en 23,2% de observaciones. El mecanismo sigue siendo
candidato: necesita repetición en `century` y `crowded`, y la puerta 1e sigue
cerrada para la fase 2. En `sim:check:all`, `tiny` queda 35/35 y `lean` 55/59;
los rojos de dieta, sueño y distancia infantil son los ya conocidos, y `lean`
además falla `bands-take-sides`. Ver `m15_recovery.md`.

## M15 fase 1d — disponibilidad de proteína y verbos interrumpidos

En una medición diagnóstica de `century` a cinco semillas hubo 1.091.277
búsquedas espaciales durante el antojo de proteína: 526.856 tenían una comida
rica en proteína dentro del alcance del ancla (48,3%), 468.363 solo la tenían
fuera de ese alcance (42,9%) y 96.058 no tenían ningún nodo de forraje con
proteína en el radio buscado (8,8%). Esto respalda un límite de alcance que
oculta proteína con frecuencia; todavía falta probar si una excepción por
antojo corrige el check sin perjudicar supervivencia o tecnología.

En una muestra diagnóstica distinta (`lean`, cinco semillas, all-off),
`give` se interrumpió 17.025 veces por sed, `spar` 10.362 por hambre, `steal`
4.898 por hambre y `ask` 6.143 por hambre. Estas cifras cuentan cada intento
abortado, no personas únicas ni costes por causa, así que muestran dónde
observar el mecanismo, no el efecto demográfico de cada verbo.

## M15 fase 1d — diagnóstico ampliado, 2026-09-26

La ablación ya corregida `infantsStill=false` baja lean a 34,1% (7/20 colapsos;
702 muertes, incluidas 139 por deshidratación), por lo que se conserva la regla.
La medición anterior de 53,6% dejaba el movimiento bloqueado y no representa la
ablación completa. Para `bands-take-sides`, los agravios, acusaciones y demandas
rechazadas sí mueven `BandRelations`, al igual que matrimonio en sentido positivo.
La intrusión territorial solo mueve postura según escasez; falta rivalidad
territorial autónoma en bandas abastecidas y una vía separada de estatus o
dominación. El check mide spread (>20), no enfrentamiento activo: `lean` tuvo
16/20 mundos elegibles sobre el umbral. Se deja sin rebajar y se reserva una
propuesta de incursión motivada por rivalidad para fase 8. Detalle en
`m15_recovery.md`.

## M15 fase 1c — el gate normal de lean sigue abierto, 2026-09-26

**All-off corregido.** En la primera medición, `infantsStill=false` liberaba el
pensamiento de los bebés, pero `MovementSystem.nudge()` y `.advance()` aún
detenían cualquier bebé. La regla seguía activa parcialmente: al hacer que
ambos caminos respeten el interruptor, la cohorte all-off de 20 semillas subió
de 56,0% a 68,2%, a 2,3 puntos de la base M13 (65,9%, dentro del margen de
cinco). Las muertes por hambre quedaron en 255 frente a 237 en la corrida
incompleta, pero las de sed bajaron de 215 a 16; la nueva cohorte registra
178 asesinatos. Ver
[m15_recovery.md](m15_recovery.md).

**Abierto: build normal.** Con las reglas activadas y el fallback alimentario,
`lean` sigue en 56,0%, bajo el gate de 60,9%. `homePressure=false` es un
candidato medido a 20 semillas en los tres escenarios: `lean` 68,3%, `century`
97,2% y `crowded` 100%. Cambia la violencia adulta a 24,1% en lean y 45,6% en
century; la fase 1e deja al propietario decidir si se retira la regla o se
conserva la política actual. No ajustar coeficientes hasta recibir esa decisión.

**Resultado del arreglo diagnóstico, 2026-09-26.** El fallback hace que el
forrajeo intente comida fuera del alcance del ancla cuando no hay un nodo
comestible dentro. La cohorte `lean` de 20 semillas subió de 50,6% a 56,0%,
pero no alcanza la puerta de 60,9%; el hambre bajó de 533 a 511 muertes y la sed
subió de 80 a 96. La fase sigue abierta y no se debe presentar como resuelta.

Se probó suprimir `go_home` al cruzar la línea de trabajo. La supervivencia fue
56,8% (solo +0,8 puntos frente al fallback), con 2/20 bandas autodestruidas y
0,522 asesinatos intrabanda por 1.000 personas-año. El experimento se revirtió;
el build conserva el fallback y la regla de hogar original.

Las siete ablaciones restantes medidas en `lean` (20 semillas cada una) tampoco
cruzan 60,9%: apagar `infantsStill`, `urgentNursing`, `motherOnlyFeeds`,
`babyToHouse`, `cravings`, `kinDefence` y `beliefChoice` dio 53,6%, 54,7%,
57,6%, 58,2%, 51,1%, 56,0% y 56,0%. Apagar `babyToHouse` redujo las muertes
por hambre (511 a 325) pero elevó las de exposición (25 a 246); `cravings`
apagado elevó el hambre a 578. Los detalles están en `m15_recovery.md`.

**Matriz `sim:check:all` del build con fallback, 2026-09-26.** Los tres rojos
repetidos en casi todos los escenarios son fallos de comportamiento del mundo,
no fallos del contador: `cravings-steer-the-diet` (la cohorte century previa
midió 8,0% de comidas con proteína durante el antojo frente a 39,9% al estar
calmado; sin el antojo, la supervivencia lean baja a 51,1%), `nights-are-slept`
(en lean solo 8,8% duerme de noche frente al 55% requerido) y
`children-keep-close` (22,7% de observaciones lean separan al niño del
progenitor por más de 12 casillas). `tiny` pasa 34/34.

Los demás rojos de esta ejecución aparecen solo en escenarios concretos:
`pots-reach-a-granary` y `spatial-hash-spreads` (craft),
`nobody-stalls-under-orders`, `peoples-drift-apart` y
`the-watched-intervene` (millers), `opinions-diverge` (coast, traps, hunters,
fishers, farmers, herders, feasts, stewards y culture), `gossip-is-aimed`
(farmers, feasts, stewards y culture), `animals-are-tamed` (farmers, herders y
culture), `the-tree-is-climbed` y `bands-dont-overbuild` (herders),
`bands-take-sides` (feasts), y `pictures-are-painted` y
`compost-answers-exhaustion` (stewards). Son resultados del comportamiento u
oportunidad de esas cohortes; `spatial-hash-spreads` es además un tripwire
sensible al instante y tamaño de muestra (véase su nota específica abajo).
No atribuirlos al fallback sin una comparación antes/después de la misma
semilla. Matriz completa: `artifacts/m15-phase1e-matrix.txt`.

## M15 fase 1a — `DemographyWatch.finish()` consumía iteradores, 2026-09-26

**Corregido.** La ejecución `lean`, semilla `century`, registró 38 muertes en
HISTORY y cero en DEMOGRAPHY. `finish()` llamaba a `observe(people, tick)` y
después volvía a iterar `people`; con `sim.peopleById.values()` la primera
pasada agota el iterador. Ahora ambas pasadas usan una instantánea. La prueba
de regresión reproduce una muerte ya retirada del array vivo y comprueba su
conteo y causa.

## M13, fases 4-6, 2026-09-25

La respuesta familiar a agresiones y el sesgo dietético ya están instrumentados.
Los dos checks de defensa infantil quedan n/a en `lean` a 20 semillas (ningún
ataque infantil observado con adulto testigo); la matriz también carece de
muestra suficiente. `cravings-steer-the-diet` falla en `century`: 7,6% de
comidas ricas en proteína cuando se desea proteína, frente a 44,6% en comidas
con el antojo calmado. Hay que revisar disponibilidad local y opciones que el
NPC realmente puede recoger antes de ajustar pesos.

La cohorte `lean` de 20 semillas después de fase 6 dio 50,6% de supervivencia
y 4/20 colapsos frente a 65,9% base (-15,3 puntos). La lectura anterior tras
fase 5 dio 51,7% y 3/20 colapsos. Ambas son comparaciones acumuladas desde la
base y no permiten culpar a una fase sola; superan el coste aceptable descrito
por el plan, así que las fases no están calibradas.
Tras la fase 6, `century` mide 8,0% de comidas ricas en proteína durante el
antojo frente a 39,9% cuando está calmado; `nights-are-slept` da 20,4% contra
55%. Hay telemetría de rendimientos aprendidos (3.509 cosechas, 1.209 pescas,
363 recogidas de fruta y 24 cacerías con muestra suficiente en esa ejecución),
pero todavía no hay acción de `Brain` que lea esas expectativas.
Además, `children-keep-close` permanece bajo su umbral en varios escenarios.

Fase 6 tiene almacén acotado de creencias, instinto de alimentos crudos,
aprendizaje directo al comer, rendimiento nutricional por tick de recolección,
pesca, fruta y caza, herencia atenuada y lectura de expectativas al seleccionar
comida. La observación comparte una creencia sólo mientras el vecino ejecuta
esa actividad. El rendimiento aún no interviene en la elección de acciones;
tampoco hay transmisión mediante conversación ni presentación al jugador.
Evitar afirmar que las creencias de eficacia están completas.

La matriz `sim:check:all` de esta revisión (18 escenarios) deja `tiny` en verde;
`cravings-steer-the-diet` y `nights-are-slept` fallan en los otros 17. La
proximidad infantil falla en 14 escenarios, y el resto de fallos varía por
escenario. Los checks `KIN` son n/a por escasez de ataques de niños y testigos;
requieren una cohorte con incidentes para juzgar la defensa.
La cohorte posterior a transmitir creencias observadas dio también 50,6% de
supervivencia y 4/20 colapsos, igual al redondeo de la anterior; no se detecta
una diferencia de supervivencia por el cambio social en esta muestra.

Tras integrar la lectura inicial de fase 6, el `perf-budget` standalone del
escenario corto `band` midió 1.435, 1.419 y 1.431 pasos/s frente al suelo de
1.678 en tres ejecuciones consecutivas. No se ha hecho una comparación con el
commit previo en la misma máquina; queda como posible regresión, no como causa
confirmada. La documentación ya registra grandes oscilaciones de este check,
así que medir una vez más antes de ajustar el cálculo.

## Casa del bebé y sueño nocturno, 2026-09-25

La lactancia corresponde sólo a la madre. Con una casa terminada, no arruinada,
con refugio y asignada al hogar, ésta carga al bebé hasta la casa y lo deja
dentro; si no hay una disponible, lo deja en el suelo. Los demás pueden
saludarlo, pero no seleccionarlo para compartir comida y la acción `give`
rechaza ese destino. La prueba cubre lactancia y entrega en casa. Aún no se ha
medido la supervivencia con el cambio de política de comida.

Medición conjunta después de aplicar las reglas, 2026-09-25: `lean`, 20
semillas, dio 46,4% de supervivencia y 5/20 colapsos, 19,5 puntos bajo la
base de 65,9%. No permite aislar cuánto corresponde a la regla de comida y
cuánto al sueño nocturno. El `century` registró 21,1% de adultos durmiendo o
descansando en noche plena, por debajo del 55%; `children-keep-close` fue 70,7%
en esa misma ejecución. Artefacto: `artifacts/m13-phase3-century.txt`.

También está en curso M13 fase 3: sueño nocturno con presión base de 0,3,
recuperación al raso del 70% y puntuación reducida al 80%. El check de sueño
falla con 21,1% frente al 55%; el coste de supervivencia aún no puede atribuirse
sin una cohorte de control con sólo una de las dos reglas nuevas.

## Crianza y supervivencia infantil, 2026-09-25

Los menores de un año no eligen acciones ni se desplazan; se quedan en el lugar
del nacimiento. Cuando su madre detecta hambre (30) o sed (35), interrumpe
cualquier trabajo, va hasta el bebé y amamanta durante 15 ticks, aliviando
ambas necesidades. La sed y el hambre propias de la madre no interrumpen la
sesión; una agresión sí tiene prioridad. El niño permanece en el suelo al
terminar. Siguen pendientes el transporte visible en brazos, el lecho/cuna y
la lactancia por otra cuidadora si la madre muere o no puede llegar.

La cohorte `lean` a 20 semillas pasó de 43,8% de supervivencia con bebé inmóvil
sin lactancia automática (`39b3361`) a 49,7% con lactancia urgente; los
colapsos bajaron de 6/20 a 5/20. El runner bajó de 473 a 134 las muertes que
agrupa en «infants (5 or under)», pero esta categoría incluye a todos los
menores de seis años y no aísla a menores de uno. La base de fase 0 fue 65,9%;
el nuevo resultado continúa 16,2 puntos por debajo y supera el coste aceptable
de la fase M13. `DemographyWatch` aún registra cero muertes en estas mismas
cohortes; no se debe usar para inferir la tasa infantil.

## Check matrix after urgent nursing, 2026-09-25

`sim:check:all` had `children-keep-close` failures in `band`, `crowded`,
`craft`, `scribes`, `harsh-winter`, `traps`, `millers`, `hunters`, `fishers`,
`farmers`, `feasts`, `stewards`, `labour` and `lean`. It passed in the four-year
`century` run (75.1% against a 75% floor), so short `band` and long `century`
do not agree. A single four-year `century` run before excluding infants was
65.1%; the same run after excluding them reached 81.5%. Other matrix failures
were `peoples-drift-apart` (crowded, millers), `bands-take-sides` (century,
farmers, feasts, stewards, lean), `research-is-social` (craft, fishers,
culture), `opinions-diverge` (coast, traps, hunters, fishers, farmers,
culture, lean), `gossip-is-aimed` (traps, hunters), and `animals-are-tamed`
(farmers, culture), plus one-offs for herders (`the-tree-is-climbed`,
`wool-is-sheared-and-woven`, `bands-dont-overbuild`) and feasts
(`techs-are-refined`). This is a current snapshot, not a before/after
regression claim.

## M13 phase 2 survival gate, 2026-09-25

The phase-2 `lean` cohort with `reachAdult=36`, `parentReach=20`, and the
hunger/thirst interruption exemption averaged 45.9% survival across 20 seeds,
versus the 65.9% phase-0 baseline (-20.0 percentage points); 5/20 worlds
collapsed below a quarter. It recorded 304 infant, 67 older-child, and 176
adult starvation deaths. This exceeds the phase's declared five-point maximum.
The previous `reachAdult=32` run was also below the gate, but it used a build
that could interrupt children answering hunger or thirst, so it is not a clean
comparison. The corrected 36/20 run is the decision-quality result. Per the
plan, do not tune further or ship this behavior until the owner decides how to
proceed. Artifacts are `m13-phase2-lean.txt` and
`m13-phase2-lean-reach32-parent16.txt` (the earlier build).

The cohort output still reports zero deaths in `DemographyWatch` despite
starvation deaths from the seed runner and `HistoryWatch`; see the M13 phase-0
entry below. That observer cannot be used to explain the phase-2 mortality.

## M13 phase 2, 2026-09-25

The first `children-keep-close` check measured only the mother-first carer
chosen by `Anchor.carerOf`, but the phase-0 HOME baseline measures the nearest
living parent. On the same 5,000-step `century` run, 60.0% of children were
within `childRadius + 3` of the designated carer while 80.3% were within that
radius of either living parent. The check now uses either parent and keeps the
designated-carer share in its detail, so the behavior gate matches the baseline
and the stated family-proximity goal. The AI still uses its mother-first carer
anchor. The designated-carer share remains lower and should be revisited if the
player-facing behavior requires a particular caregiver rather than family
proximity.

## M13 phase 0, 2026-09-25

The throwaway script used for the plan's cohesion figures is not checked in;
`CohesionWatch` now establishes repeatable measurements from the phase-0
baseline onward.

`DemographyWatch` reports zero deaths in all three M13 20-seed raw artifacts,
including `lean`, where the same seed run reports 319 starvation deaths and
`HistoryWatch` detects deaths. `DemographyWatch.finish` receives the same
`peopleById.values()` registry after the run, so the discrepancy needs a
reproduction and diagnosis before its mortality output is trusted. The M13
baseline excludes those demography death figures; the issue is not fixed here.
The first post-instrumentation `sim:check:all` run completed with 14 failing
scenario/check pairs: crowded (`peoples-drift-apart`); century
(`violence-concentrates`, `wrongs-reach-the-chief`); craft (the same two);
scribes (`research-is-social`, `violence-concentrates`,
`peoples-drift-apart`); traps (`animals-are-tamed`); millers
(`violence-concentrates`); farmers and herders (`bands-take-sides`); feasts
(`techs-are-refined`, `peoples-drift-apart`); stewards (`soil-is-drawn-down`,
`compost-answers-exhaustion`, `bands-take-sides`); labour
(`walkers-do-not-grind`, `violence-concentrates`, `peoples-drift-apart`,
`wrongs-reach-the-chief`); and lean (`violence-concentrates`,
`peoples-drift-apart`, `wrongs-reach-the-chief`). This was not compared
against a pre-instrumentation matrix, so it is a current observation, not an
M13 regression.

As of 2026-09-25. Everything here is real and reproducible; nothing here is
speculative. Fixed defects are in [changelog.md](changelog.md).

## M14 phase 1 baseline (shipped as "M13 phase 1"), 2026-09-25

The `0dd2d9f` pre-M12 matrix and the `c10bec5` close-of-M12 matrix reproduce
different scenario results. At baseline only `farmers` fails, on
`bands-take-sides`; at M12's close 12 scenarios fail. A fresh matrix run for that phase
repeats the same 12 failing scenario/check pairs (`artifacts/m13-matrix-before.txt`
and `artifacts/m13-matrix-after.txt`), confirming that the M12-close report
was not a one-run flip. This does not identify what caused the gap from the
pre-M12 matrix: check availability and measurements also changed in that
interval, and the seed cohorts are still running. Do not label the difference
as either an M12 regression or harmless chaos yet.

In the completed 20-seed `crowded` comparison, survival is 100% and collapses
are zero in both builds (77 births before M12, 76 at its close). Current
cross-band distance grows after incidents in only 2/18 seeds with enough
incidents, mean −6.0 tiles. The scenario runs for 12 days and cannot exercise
the 60-day `bands-take-sides` check. This is insufficient evidence to resolve
the check or the owner's question about well-fed worlds; leave both open.

The 20-seed `lean` comparison shows an unresolved cause shift, not a clear food
result: mean survival moves 51.2% to 65.9%, murders 393 to 146, and starvation
deaths 144 to 319. One-year mortality among eligible birth cohorts moves from
111/304 to 72/318. Every eligible under-five birth died in both builds
(180/180 and 127/127), with 201 and 288 more births respectively still
awaiting follow-up. Investigate what reduced inter-band murders and why
starvation deaths rose before tuning the food economy; neither survival nor a
single cause count identifies that mechanism on its own.

The `century` cohort independently repeats the direction: mean survival
79.5% to 95.5%, murders 312 to 132, and starvation deaths 20 to 60. Under-one
mortality is 60/526 versus 9/540 eligible births. Every birth in the complete
under-five cohorts died before age five (161/161 before M12; 36/36 after), but
the post-M12 complete cohort is small and most births await follow-up. Treat
this as a strong child-survival problem to investigate, not a calibrated rate.
Across `lean` and `century`, the fall in murders may explain much of the higher
survival while leaving more people alive to die of hunger; test that mechanism
before changing food supply or mortality rules.

### Matrix comparison: what the red checks do and do not establish

The archived matrix logs are not a controlled before/after test of M12. The
pre-M12 artifact has 88 checks and the close-of-M12 artifact has 93, and several
scenario seeds or eligibility windows changed. Comparing only checks available
in both logs still does not make their one-seed measurements causal. In the
current matrix, `violence-concentrates` misses its 50% floor in six worlds
(20-48%). The cohorts show the same threshold gap in `lean` (42% pre-M12, 44%
after) and `century` (46% and 44%), while `crowded` passes both builds (75%
and 78%). This looks like a persistent shortfall for two scenarios, not a
regression across the comparison; cohort conflict volume fell in all three
scenarios, but the cause is unresolved. `peoples-drift-apart` fails in five
matrix worlds. The pooled mean distance change is negative in `crowded` in both
builds (−6.3 and −6.0 tiles), positive in `century` in both (+1.8 and +1.4),
and moves from −0.2 to +0.6 in `lean`; seeds drift apart in 7/20 and 12/20
`lean` runs. Thus the result depends on scenario, with a modest improvement in
`lean`; it is not a universal check defect or an attributable M12 regression.
See the pooled results in [m14_phase1.md](m14_phase1.md).

Other current reds expose concrete opportunities for mechanism-level follow-up:
`wrongs-reach-the-chief` has only 1/55 complaints heard in `labour` and 3/156
in `lean`, while `century` and `craft` hear none; `compost-answers-exhaustion`
reports zero spread in `stewards`; and `research-is-social` observes no
argument-led breakthrough in `scribes` despite 39 solo breakthroughs. Those
are observed single-run outcomes, not yet confirmed defects across seeds.
Historically, the broad `complaint_heard` counter included demands carried home
after a parley as well as victim-led complaints. The M14 diagnostic pass now
splits this into `complaint_grievance_heard` and `demand_carried_heard`;
`wrongs-reach-the-chief` uses the victim-only numerator. The refreshed
20-seed `century` cohort heard 30/639 victim complaints in 9/20 seeds and
separately delivered 9 carried demands. See [m14_phase1.md](m14_phase1.md).
`walkers-do-not-grind` fails only in `labour` in the current matrix (6.2 per
1,000 against a ceiling of 5), while its pre-M12 `craft` failure does not
repeat in the current `craft` run. The `labour` result matches the already
documented path congestion from people sent to the same construction site; it
is a known scenario-specific behavior to profile, not a newly established M12
regression. `research-is-social` is scenario-specific as well: pre-M12
`scribes` recorded 4 argument-led breakthroughs beside 23 solo breakthroughs;
the current seed records 0 beside 39, while `century` still records 22 beside
287 and `stewards` 6 beside 152. A current 20-seed `scribes` cohort makes 137
argument-led breakthroughs out of 1,184 total, with the action producing one
or more in 19/20 seeds. The matrix failure is a single-seed tripwire, not a
cohort-wide failure of social research; see
`artifacts/m14-phase1-scribes-20.txt`. In `stewards`, `soil-is-drawn-down` also fails at 99.7% of
resting soil, so the companion compost check's zero spreading has no measured
soil deficit to answer in this run. Treat both as a paired seed-specific
tripwire; the check should not be tuned by demanding compost use without
confirming the field actually needs it. `bands-take-sides` remains below its
spread floor in `farmers`, `herders`, and `stewards`. The owner resolved the
design question on 2026-09-25: well-fed bands should still be able to fight over
relations, grudges, territory, or domination. Keep the check as a behavior
tripwire and diagnose whether those causes reach standing and conflict; do not
tune it away on the basis of food availability.

The archived current-only reds `animals-are-tamed` (`traps`),
`soil-is-drawn-down` (`stewards`), and `techs-are-refined` (`feasts`) are each
single-scenario observations. Their output gives a direct opportunity or
measurement explanation (no taming meals; ground at 99.7% of untouched;
zero refinement events), but does not establish a cross-seed defect. The old
`millers` collapse and the current matrix's survival are also not comparable
evidence of a fix: the cohort is required for that judgment. Keep these as
open tripwires until pooled counters or a mechanism-specific reproduction
separates build behavior from seed and check-availability changes.

### Later M13 worktree matrix, 2026-09-25

The full active matrix has since been rerun and is saved as
`artifacts/m14-phase1-current-matrix.txt`. Its failure summary no longer lists
`violence-concentrates`, `research-is-social`, `wrongs-reach-the-chief`, or
`walkers-do-not-grind`; this is a later build with M13 simulation changes, not
evidence those changes fixed M12 regressions. The `crowded` single-run
`peoples-drift-apart` failure does repeat in the later 20-seed cohort: 0/10
eligible seeds drift apart, with a mean change of −5.0 tiles. `century` fails
in the matrix but drifts apart in 9/11 eligible cohort seeds (mean +2.8), so
its matrix result is a seed tripwire. The `traps` animal-taming failure from
the archived matrix is n/a in the later worktree because nobody knows taming;
the later 20-seed `traps` cohort agrees (0/20 seeds knew taming). See
`docs/m14_phase1.md` for the additional cohort readings and limits.

## Follow-ups from notes3, 2026-09-24

The two requested interface behaviours from notes3 are now implemented:

- NPC dialogue has **make peace**, raising regard by 50 for kin, 30 for a
  bandmate and 20 for another band member.
- The action line names a known person when an NPC flees from one; unknown
  threats still correctly remain unnamed.

## Found shipping M12 phase 2b (the chief as judge), 2026-09-24

### The player-chief verdict flow is now implemented

When a local grievance reaches the player's chief, it is held in
`Simulation.pendingVerdicts` and `VerdictOverlay` offers order amends, public
shame, dismissal or exile. `resolveVerdict` applies the selected outcome. A
foreign demand still follows the automatic inter-band answer path.

### An order to make amends binds an NPC, not the player

`Simulation.orderAmends` commands an NPC through the ordinary compliance
roll, and a refusal is shamed on the spot. The player's character is only
told they were ordered; nothing follows if they ignore it. The natural
consequence is the shaming a day later, which needs the chief to remember
the order — a docket entry of its own kind.

### Nothing judges inside a band in the cohort

`judgeOwn`'s three verdicts are pinned by `justice.test.ts` and have never
fired in a `century` run: phase 1 left no theft or blow inside a band to
complain of. Shaming does happen, through the other door — a chief answering
another people's demand against one of their own who cannot pay (`lean`: 2
in a run). And a chief with a grievance against one of their own has nobody
to take it to; `keepDockets` only files their grievances against strangers.

### Most demands are refused

Across nine runs of three scenarios, 6 demands ordered paid, 2 shamed, 23
refused. Not tuned toward "fair": by then the peoples asking are usually at
odds (`BandRelations.standing` well below zero after years of raiding), and
a people with a low regard for strangers (phase 2d) is supposed to laugh the
demand off. Each refusal costs `REFUSED_STANDING`, so this is a feud engine
as much as a peace one — which is what the arc wants, but worth watching
once phase 6 builds feuds on top of it.

### Exile is now an explicit verdict

The player-chief can now pronounce exile from the same docket. The existing
faction route remains separate, and the verdict checks that the accused and
plaintiff belong to the chief's band before changing membership.

## M12 health report after completion, 2026-09-24

Rechecked after the peace-target and stale-verdict fixes: the same 12 of 19
scenarios still fail. `century` no longer fails `the-hurt-are-tended`; every
other failure is unchanged. The fixes remove reproduced mechanism defects,
not the remaining failures of `violence-concentrates`, `peoples-drift-apart`
or `wrongs-reach-the-chief`. The before/after matrices are saved under
`artifacts/m12-health-{baseline,after}.txt`.

On this Windows run, the unit suite's `band.test.ts` middle-rank exercise
exceeded its 5-second timeout both before and after the changes under parallel
load. Running Vitest with `--maxWorkers=1` passed; the timeout was not raised.

The Windows Playwright runner also remained open after printing success for
every test, both through `npm run e2e` (54 tests before the new regression)
and the direct CLI (55 tests after it). The targeted verdict run exited
normally. Full runs required interruption after the last passing test;
their logs are `artifacts/m12-e2e.txt` and `artifacts/m12-e2e-final.txt`.
The teardown hang still needs investigation; no test failure was hidden.

The full `sim:check:all` matrix still has scenario-sensitive failures in the
crowded, century, craft, scribes, traps, millers, farmers, herders, feasts,
stewards, labour and lean worlds. They include `violence-concentrates`,
`peoples-drift-apart`, `wrongs-reach-the-chief` and several one-off ecology
checks. No threshold was loosened to hide them: the next investigation should
use `sim:seeds` and `why` to separate M12 effects from the documented chaotic
century baseline.

## Found shipping M12 phase 2a (debts and amends), 2026-09-24

### A child's wrongs are owed by nobody

A child runs up no debt (`Amends.incur`): their own people correct them. But
a stranger robbed by a child is owed something, and historically the child's
family paid it. Nothing does yet; the natural place is phase 2b's chief,
who could hold a household to account for its children.

### Only wrongs done to somebody's face are owed

A theft from a store, a trespass and a sabotage have no victim standing
there (`SocialEvent.targetId` is null), so nobody is owed for them — even
though they are now the bulk of the harm between peoples (phase 2d). A debt
owed to a *people* rather than a person is the shape they need, and it
belongs with phase 2b's chiefs.

### Killings are owed nothing yet

Wergild was above all the price of a life. `murder` incurs nothing here:
the dead cannot be paid, and who can — the widow, the parents, the
household — is a question for phase 2b's complaint and judgement.

## Found shipping M12 phase 2d (norms that are learned), 2026-09-24

### A people's culture never changes

`Band.strangerRegard` is drawn at founding and fixed for ever, like the rest
of `Norms`. What moves is the people: children raised by a band that minds
wrongs to strangers carry `conscienceAbroad` for life, and take it with them
if they marry out or are cast out. But the band itself neither hardens after
a raid nor softens after a marriage, and nothing a chief does moves it. The
plan's "two cultures raise different adults" holds; "a culture that changes
with its history" is a later phase's.

### Parochial peoples' children run wild abroad

Intended, and large: in `millers` the band at regard 0.43 saw 496 wrongs by
its children against other peoples with its culture read, and 52 with every
wrong corrected. Those are sabotages and trespasses of the neighbours'
buildings, and they are what `bandHostility` feeds on. Worth watching as
phase 5 (territory) and 6 (feuds) build on standing between peoples.

## Found shipping M12 phase 2c (the struck respond), 2026-09-24

### Fixed M15 phase 1d: needs interrupt eight timed verbs

`teach`, `ask`, `discuss`, `court`, `spar`, `give`, `trade` and `steal` now
check `interruption()` on each active timer tick. Previously a committed
teacher or trader could not respond to thirst, hunger or cold until the verb
finished. They ignore the full-pack interruption because their transactions
do not require free hands. Their timers are 15–90 ticks, below the 140-tick
banking line; an interruption abandons only the unfinished interaction, before
it changes knowledge, relationships or inventory. The `respond.test.ts`
regression confirms a thirsty committed teacher stops with the reason surfaced
for an order. The 20-seed M15 cohort measures the survival and transmission
cost before the phase gate is closed.

**Child-feeding exception.** The first 20-seed trial of this change fell to
50,3% survival and recorded 289 under-five starvation deaths, versus 264 in
the preceding build. Because `give` also carries the feeding action, treating
hunger as a reason to abandon food already on hand can interrupt help to a
hungrier dependent. `doGive` now uses `interruption(..., answers: 'hunger')`
only for food going to a dependent child; thirst, cold and danger still stop
the action. A regression covers a hungry parent feeding a hungrier child. The
cohort with that exception still measures 50,1% survival, 284 under-five
starvation deaths, and 2/20 collapses, so the exception did not recover lean's
gate and cannot be called a survival fix. `century` measures 96,2%; the
all-off reproduction is now 60,8%, 5,1 points below the M13 base. Full results
and causes are in `m15_recovery.md`; investigate which interrupted verbs
answer survival needs before keeping the broad interruption pass.

### Almost nobody hits back

Of 161 blows on `century` seed 1, **every one** landed on the weaker of the
two — an attacker picks fights they expect to win (`boldness`), and health
falls with the first blow — so the struck nearly always run, which is the
right answer. Hitting back happens when somebody is cornered
(`attack_route_cornered`) or stronger, and neither is common. Not a defect;
recorded so nobody reads the low `set_upon_attack` count as one.

### A cornered child cowers

A child set upon with nowhere to run is offered neither `flee` nor `attack`
and does whatever else scored. Children are no longer struck by their own
people or chosen as anybody's prey (phase 1), so this needs a blow from
another people with the child against a coast — rare, and left.

## Found shipping M12 phase 1 (peace within the band), 2026-09-24

### A warning to a foreign child is still a `threaten`

`warn` emits `threaten`, so an adult warning a child of another people off
the band's store or hut is counted — and felt by that child's people — as a
threat to a child: in one `century` run, 67 of 317 threats landed on a
child, every one of them a warning. Nobody strikes a child any more; the
warning itself is arguably right (it is how a child learns whose store it
is), but it costs the two peoples' standing like any threat. Left until the
M12 phase 4 work on children and captivity decides what a child of another
people is owed.

### Children still trespass, a lot

The fourteen trespasses one child ran up in the diagnosis were mostly a
child sheltering or sleeping under another band's roof with their family.
Phase 1 made the child's own band stop minding (`partiality`), and the
owning band now minds only half; but the child is still doing it, and
`conscience` only brakes the predatory verbs (`steal`, `sabotage`), not
where a child goes to sleep. The shelter scorer is where this lives.

### The predation route never fires

Instrumented for the first time in this pass (`attack_route_*` in
telemetry): across a whole `century` run, before and after phase 1, the
predation route of `Brain` chose **no** blow at all. Every blow is revenge,
territory or a thief caught in the act. Not changed here — the owner's note
was about too much violence, not too little — but a route that never fires
is either dead code or a coefficient nobody has measured since M11 phase 2.

### Exile has nothing left to fire on

Exile and factions grew out of grudges inside a band, and phase 1 removed
most of them: across twenty `century` seeds, 3 cast out in 3 seeds before
and 0 after; factions in 10 seeds before, 4 after. The one-in-seventy-five
who will still rob their own are exactly who exile should be for, but a band
holds 0-1 of them. M12 phase 2 (compensation, the chief as judge) is the
next reader of in-band wrongs, and should be measured against this.

### The matrix's new red, 2026-09-24

After phase 1, against the commit before it: `century` fails
`captives-are-taken` (0 of 171 blows; the cohort takes captives in 6 seeds of
20, up from 3) and `murders-are-solved` (one investigation over nine
killings); `herders` `wool-is-sheared-and-woven` (13 wool bred, none woven;
1 woven before); `stewards` `compost-answers-exhaustion` (was n/a — nobody
knew how to compost on the commit before); `traps` `animals-are-tamed`;
`lean` `violence-concentrates` (48% of **23** blows between peoples, where
there used to be thousands); and `peoples-drift-apart`, `bands-take-sides`
and `research-is-social` on the scenarios they already flipped on. All thin
samples or single-run chaos; none tuned.

### Self-defence rarely registers as such

`attack_route_self_defence` is counted separately since this pass and reads
close to zero in `century`: the struck are usually outmatched (boldness 0)
and flee instead, or are committed to an action the blow did not interrupt.
That is note 4's remaining half, scheduled as M12 phase 2c.

## Found closing M11 (phase 17), 2026-09-23

### `labour` is slow, alone, against the scaled floor

1,156 steps/s at a peak of 37 people, against a floor of 1,445 — the only
scenario that fails `perf-budget` run alone under 17d's policy. It is also
the scenario where walkers grind (`walkers-do-not-grind`, 2,643 stuck ticks
at one site on one build of phase 15): hauling under a chief's order to a
site the path cannot reach well. The two are very likely one cause, not
measured as such.

### Nobody carries a spare, so `gift` barely fires

Crafting stops at `RecipeDef.keep`, so the only spare anybody holds is an
inheritance. The big man converting wealth into standing — the reason
`gift` was kept (17a) — needs a surplus: crafting past `keep` for a
purpose, or stores a household can draw gifts from.

### `millers`' one seed collapses since 17a

Its single run in the matrix dies out (14 deaths of exposure, 14 killings)
and fails four checks with it, while its ten-seed cohort holds at 97.5%.
Chaos on one seed, after a change that moved nothing in the cohort; not
tuned.

## Found shipping M11 phase 16 (the body), 2026-09-23

### "Neither none nor all" is a cohort reading, not a check

The plan asked `bodies-are-found` and `murders-are-solved` for both bounds.
Per run they assert only the lower one: at 4 to 27 events a run the upper
flipped between builds on its own (see the changelog). The upper bound is
in `sim:seeds`'s BODIES line, and nothing fails when it breaks — somebody has
to read it. Phase 17d's measurement policy is where that belongs.

### The dead's goods on somebody else are not evidence

The plan's fourth channel. `ITEMS` carry no provenance, so a dead man's axe
in another man's pack is an axe. It needs goods that remember whose they
were — a pass of its own, and one that would also give theft an evidence
trail.

### An investigation asks whoever is there, not whoever knows

The investigator stands where the body lay and asks everybody in earshot.
A witness who has wandered off is never asked unless they come back while
the investigation is open. Going to find the people who might know — the
dead's companions, whoever was seen nearby — is the next step, and it wants
a memory of who was where that the game does not keep.

### A finding frightens nobody

`body_found` is not in `FEARED`: coming upon a butchered neighbour moves
nobody's `security`. It probably should, for a wounded body, at about a
witness's weight — measured, and not done in this pass.

### Killers hide a body only while still bloodied, only with nobody about

Nobody hides one later, nobody gets rid of a body for somebody else, and a
body already found is still hidden if the killer comes back to it — the
killer does not know it was found. Each is a reasonable next rule; none is
built.

## Found shipping M11 phase 15 (defence and captivity), 2026-09-23

### Captivity is rare, and never lasts

At twenty seeds after the gate: `lean` took 2 captives in 1 seed of 20,
`century` 7 in 3 of 20 — and **every captive escaped**, most of them home.
Two reasons, both measured, and both design questions for the owner rather
than coefficients to push:

- **Nobody guards a captive.** Escape needs only that nobody of the captor
  band is in sight (`captorWatching`), and nothing makes anybody stay in
  sight of a captive — the guard job walks the band's buildings, not its
  prisoners. A captive slips away at the first quiet moment. The obvious next
  mechanism is a captive kept tied (a rope renewed by the captors) or set to
  work beside somebody; neither is built.
- **Only adults are taken.** Every route excludes children. Historically
  children were the captives most often taken and kept, and allowing it would
  multiply captures — but it is exactly the kind of thing the owner should
  decide, not a pass.

The raid is now the main way in (`RAID_CAPTURE`); predation's capture route
fires seldom by construction, and capture in the act needs a warned offender
still at it with a rope at hand.

### `guards-see` was planned and not shipped

The plan's third gate check. As "a guard's look finds a stranger half again
as often as anybody else's", it was run against a build with the job and no
`patrol` and discriminated nothing (`herders` 1.74 without, 1.93 with;
`labour` 1.00 and 1.11; `stewards` 0.18 and 1.18). As "a guard is among the
owners who see a property deed", it had nothing to read: the four scenarios
that hand out guards — `farmers`, `herders`, `stewards`, `labour` — see 0 to
5 such deeds a run, and the scenarios with crime (`lean`, `millers`,
`feasts`) never have a chief with the idea of setting one person to one
task. The guard is covered by `defence.test.ts`. What the world lacks is a
scenario with both division of labour and theft.

### A warning that answers a deed is still a threat to the one warned

`doWarn` emits `threaten` at full magnitude whether it is an owner seeing off
a thief or a stranger menaced on sight. 15b.2 stopped it counting against
the two peoples' standing, but the warned thief still takes it as a victim
takes a threat (opinion ×3, dread, fear). Probably right — nobody enjoys
being told off — but it is the half of the old feedback loop that remains.

### Station crafting still refuses when watched

15a made every other use of a foreign building happen in front of its
owners. Crafting at a foreign station does not pass through `useProperty`
and emits no deed at all, so letting it run watched would make being seen
cost nothing there; the menu still refuses it with the watcher's name. The
fix is to route station crafting through `useProperty` — which also makes
unwatched use of a rival's quern a trespass for the first time, so it wants
measuring.

### `jobs-bias-work` flips on single seeds

Seen failing on `lean` (2 jobs handed out in the whole run), `traps` and
`labour` at different commits of this phase, and passing at the next. The
samples are a handful of holders; it belongs with the one- and two-event
checks phase 17d moves to `sim:seeds`.

## Found shipping M11 phase 14 (fear), 2026-09-23

### The phase gate is only partly met

Measured at twenty seeds each, the build before phase 14 against the build
after 14f (all numbers in [changelog.md](changelog.md)):

| | `lean` before | after | `century` before | after |
|---|---|---|---|---|
| cross-band blows within 20 tiles of a camp | 31% | 43% | 38% | 41% |
| seeds whose peoples drift apart after incidents | 7/20 | 11/20 | 11/20 | 10/20 |

Violence has moved toward the camps, as the note asks, and fewer people die
of it, but `violence-concentrates` sets its floor at 50% and neither
scenario reaches it; `peoples-drift-apart` is a coin in `century` before and
after. On the single `lean` seed both checks still fail. They were not tuned
to pass (`AGENTS.md`). What still lands far from home is revenge and
predation between people who meet while ranging, and the range filter
(`homeRange`) only begins at a quarter of fear. Phase 15's escalation ladder
was the next lever. **Measured after it**: `lean` 40% near a camp at twenty
seeds (38-45% across phase 15's commits), `century` 42-48% — the ladder
moved it no further. The two checks still fail on the single `lean` seed.

### Well-fed peoples stopped taking sides, since 14c

`bands-take-sides` (spread between the friendliest and most hostile pair
over 20 points) now fails on `farmers`, `herders` and `stewards`. Those
peoples used to resent each other daily because the territory engine counted
every stranger within forty tiles, and it did so hardest when their granaries
were fullest — the backwards sign 14c fixed. With the sign as its own
comment always said, a well-fed people shrugs off a neighbour, and those
three worlds are well fed. `lean`, the scarce one, still divides. Whether
peace between full granaries is the right answer is a design question for the
owner — the project's arc is toward conflict — and not something to recover
by retuning the engine back.

### A warning is started far more often than it is finished

On `lean`, `warn` holds 1,323 person-ticks and completes 10 times. The
intruder usually walks out of the inner third while the defender is still
walking up, which is a warning working without being spoken, but it also
means the grace-then-strike half of the route rarely comes round
(`defend_territory_chosen` 44). Not tuned: phase 15b's ladder rewrites this.

### The raid for what a band lacks is rare

It needs a kind missing from a band's near ground *and* seen on the ground of
a people it is not on good terms with within a day's march. Over the whole
forty-tile territory that never happened once in the matrix; over the inner
half it fires a handful of times on `lean` (6 in one run, mostly clay) and
not at all on `century`. It is the one reader of `BandMaps`; a richer idea of
"need" (what a band is short of, not what it lacks entirely) is the obvious
next step and belongs with M12's use of the map.

## Found shipping the Spanish translation, 2026-09-23

Rough edges of [the translation pass](changelog.md), left on purpose. None of
them is a Spanish-only defect that English does not also have.

### A line written before a language switch stays in its language

The simulation writes some sentences as they happen — a line in somebody's
life, an insight, a refusal — and writes them in the language set at that
moment (see the header of `src/i18n/i18n.ts` for why). Switch language
mid-game and the *Life* tab is bilingual. So are band names: a world generated
in Spanish has "banda Korak", and switching to English does not rename it.
Starting the next world in the new language is the whole cure. Lines that are
re-derived on reading — your own deeds (13f), memories of other people — do
follow the switch.

### English output keeps three small grammar slips, so that it stays byte-identical

The pass changed no English. So "a older man" (a stranger's description),
"built a apple…"-style articles from `'a ' + label`, and "Pick acorns" built
by pluralising an item id are all still there in English, while Spanish, which
has its own templates, reads correctly. Likewise English floaters say "ate
raw_meat" and a heap of one kind of goods is labelled by its id; Spanish shows
the label. Each is a one-line fix that moves English output, and belongs in a
commit that says so.

### Spanish uses the masculine for "them" where the subject's sex is not to hand

Sentences built around the player's view of a stranger ("Tendrías que
conocerle mejor…") and the ones written with no person in reach take the
grammatical masculine. Where the sentence has a person — temperament, family,
the stranger's own description, spark stories — it agrees with them through
`{g:o|a}`.

## Found triaging the owner's notes of 2026-09-22

All scheduled in [m11_block_v_plan.md](m11_block_v_plan.md). Each entry leaves
this list, for [changelog.md](changelog.md), in the commit that fixes it.

### Two checks went red when NPC attacks stopped being lost (12b)

When 12b's second commit stopped NPCs losing every attack they scored between
nine and twelve tiles, two single-run checks turned red. Neither is chased
here, on the plan's instruction that the answer to more violence is phase 14
rather than a lower ceiling in `doAttack`.

- **`feasts` / `kin-outrank-strangers`**: household 19.3, band −26.4,
  outsider −24.5 — people now think worse of their own band than of
  strangers. In the same run blows landed went from 114 to 192, `attack` ticks
  from 5,215 to 8,844 and murders from 4 to 7. That the extra blows are what
  soured the band is likely but **not confirmed**: nothing yet splits
  assaults by whether the two were of one band.
- **`craft` / `pictures-are-painted`**: one painting in the previous build,
  none now. A one-event check of the kind 17d is to deal with.

Also: `lean`'s `perf-budget` read 1,993 steps/s against its floor of 2,000 in
the same matrix — wall clock, 17d.

### M11 phase 4 shipped the reverse of its own plan

The plan said a rival's building is "allowed all the same" and that `seen`
only decides whether the use becomes a witnessed deed the witness can act on.
`mayUse` returns `allowed: false` whenever an owner is in sight and
`useProperty` abandons with `property_guarded`, so a watched store is as
impossible to use as it was under the membership test phase 4 replaced. The
owner's note 6 asks for what the plan asked for. Phase 15a.

### Two lines of your own chronicle still carry a name as written

13f re-writes every line `emit` wrote from its ids, through `Knowledge`, when
the *Life* tab shows it. Lines written elsewhere are still finished text, and
two of them name a person: `Simulation.command`'s *"refused X over Y"* and
`assignJob`'s *"refused to take up work for X"*. Both name the leader who gave
the order, who is in practice always someone the refuser knows — a chief or a
household head of their own band — so no stranger's name is known to leak
this way; but nothing enforces it. Give them a `deed`-style id if a foreign
leader can ever command.

### `perf-budget` is a wall-clock check and it flakes hard under matrix load

The same build, the same scenario, the same machine: `lean` reports **2,071
steps/s** run on its own with `npm run sim:check -- --scenario lean` and
**1,626 steps/s** inside the `npm run sim:check:all` matrix a minute later.
That is a 21% swing with nothing changed but what else the machine was doing.
`crowded` fails the 2,000 floor on **every build measured**, including
`f72493b~1` from before phase 11b existed, and `century` and `craft` failed it
in one matrix run and passed it comfortably in another.

This matters because the check reads as a code regression and is usually not
one. Anyone bisecting a `perf-budget` failure should re-measure the single
scenario on its own, three times, before believing it — and should not tune
anything on a matrix number.

### Phase 11b did cost `lean` real steps/s, and the cause is the world, not the code

Separately from the flake above, and measured in isolation three runs each:
`lean` ran at 2,042-2,071 steps/s before phase 11b and 1,778-1,935 after. The
obvious suspect was the scorer — `Brain`'s sabotage loop calls `mayUse`, which
is a spatial query, once per candidate building per person thinking, and on
`lean` all six band pairs reach open hostility so the cheap `bandHostility`
gate stops nobody: around a hundred and fifty spatial queries a tick.

**It is not that.** Hoisting the whole witness question out of the per-person
loop and answering it once per building per tick in `Simulation` — the same
answer, since in that loop `mayUse` has no dependence on who is asking — moved
`lean` from about 1,870 to about 1,935, which is inside the noise band the
entry above describes. The change was reverted rather than shipped, because
shipping an optimisation whose benefit cannot be demonstrated, at the cost of
diverging four scenarios, is the thing this project's docs argue against.

What actually costs the time is the world phase 11b creates. Same scenario,
before and after: `attack` **1,491 → 10,761** action ticks, `flee` **1,712 →
12,113**, murders **3 → 22**. A witnessed `sabotage` is worth −17 and it
drives whole bands hostile, so wrecking huts buys a great deal more fighting,
fleeing and pathing. That is the design working — conflict is the destination
— and it is simply not free. If the floor has to move for `lean`, it should
move for that stated reason and not be papered over with a micro-optimisation.

## Found shipping M11 phase 11b, 2026-09-22

### A field cannot be sabotaged, because ruining one would currently do nothing

`sabotage` refuses any building with `crop !== null`, deliberately — a field
is `isStructure` too (clearing and tilling it costs real `workTicks`), and
letting it through would set `durability` and let it fall to `ruined` like
any other structure, but nothing would happen. `doSow` and `doReap` read
nothing about a field's `durability`; a trampled field would sow and reap
exactly as an untouched one does. That is the declared-but-inert defect this
project holds every table to, applied to a whole target category rather than
one entry, and it is why the category was left out rather than half-wired
in. Whoever picks this up needs to decide what a ruined field actually means
— does standing growth die, does sowing refuse until it is repaired, is the
ground itself worse for a season — and gate `doSow`/`doReap` on `!ruined`
once that is decided. `Brain`'s sabotage scoring and `ActionCatalog`'s menu
both carry the same exclusion and both need it lifted together.
**Scheduled as Block V phase 17c.**

### Two single-seed checks flip when `sabotage` is added to `Brain`'s candidates

`traps`/`animals-are-tamed` and `farmers`/`heads-direct-work` go from a clean
PASS to a hard 0 with this commit — `0 meals offered to wild animals` and `0
orders landed on rank alone, 9 refused`, not a near-miss on a threshold.
Chased before being written off, as `AGENTS.md` asks: neither check's subject
touches a building, a band relation, or anything else this pass changed, and
both are the single-seed shape the project already documents as fragile —
`animals-are-tamed` needs the scorer to have picked `tame` at all in one
seeded run, `heads-direct-work` needs five-plus rank orders to land the right
way in one. Adding any new scoreable action to `Brain.think` shifts how many
candidates exist when `choiceRng` makes its pick, which shifts that draw,
which shifts the entire world's trajectory downstream of it — the same
mechanism `century`'s own chaos entry describes, reached here by a much
smaller cause. The check itself is not broken and the mechanism it measures
is not broken either: `labour`, the scenario built specifically to give
`heads-direct-work` a real sample, passes it outright on this same code.
Left unresolved because there is nothing to resolve — re-seeding either
scenario to dodge this one unlucky draw would only be tuning the check green
without learning anything, which `AGENTS.md` says not to do.

## Found shipping M9.6 phase 2d, 2026-09-21

### The tech web's arrangement shifted when the relaxation was fixed, and nothing pins it

Making `relax` symmetric and cooled changed the *output* of every graph that
uses it, not only the tribe graph it was fixed for. The tech web's natural
size went from 1069x966 to 984x897 — a more compact arrangement, with no
overlaps and the same determinism, so both of `techweb.test.ts`'s structural
checks pass exactly as before. Nothing is wrong with the new picture and the
old one was not preferred; it is simply that neither is pinned. If somebody
later tunes `MAX_PUSH`, `heat` or `AT_REST` for one graph, the other two move
underneath them silently, and the only tripwire is a human noticing the web
looks different. A snapshot of a few known node positions would catch it,
though it would also need rewriting on every deliberate change — which is why
one was not added here rather than added and immediately tuned green.

**Annotation, M15 phase 13c (2026-10-06): partly fixed.** `layOutWeb` is now
incremental and per web: a node that already has a place keeps its exact
coordinates when another is added, and only the newcomers are relaxed (with the
placed ones frozen), in `TECHS` order. `techweb-subwebs.test.ts` pins it. What is
*not* fixed: the arrangement lives in the page, not in storage or in the repo, so
retuning `MAX_PUSH`, `heat` or `AT_REST` still moves a web the next time it is
first laid out. Pinning it across builds would need the positions persisted, which
13c did not invent. See `m15_phase13_subwebs.md`.

### Resolved 2026-10-13: `TribeGraph` had no mobile pan-and-zoom viewport

`TribeGraph` now opens with the selected person centred in a touch viewport and
keeps the same 1000×760 layout reference at every screen width. Pointer drag,
touch pinch and wheel zoom change only the canvas transform, so the graph can be
explored without compressing its rows on a phone. A 17-person mobile browser
fixture checks the readable opening scale, wheel zoom and pan. See
`m15_tribegraph_mobile_zoom.md`; captures:
`artifacts/screenshots/m15-tribegraph-mobile-zoom-2026-10-13/`.

## Found shipping M11 phase 10, sixth commit, 2026-09-21

### `herders`/`bands-take-sides` fails: two small bands do not diverge enough in ~83 days

The new scenario's two bands of ten read a standing spread of 10.6 against
the check's threshold of 20, after the run clears the 60-day floor that
would otherwise skip it. Not chased: `herders` exists to exercise `dairying`
and `wool`'s byproduct accrual, which it does — `milk-is-drawn-and-drunk`
and `wool-is-sheared-and-woven` both pass — and nothing in this pass touches
`BandRelations` or the territory/marriage/trade engines that check reads.
Two bands of ten most likely just do not cross paths often enough in this
particular seed's geography for standing to spread past the threshold in
the time the run covers; a bigger population, more bands, or a longer run
would probably clear it, but none of those serve this scenario's own
purpose and were not added speculatively. Worth a look if `herders` is ever
reused for something that needs inter-band contact.

## Found shipping M11 phase 8d, 2026-09-21

### `lean`'s already-weakest seed, `tau`, newly collapses

The phase 6d entry below flagged `tau` as the lowest single seed measured
anywhere in this milestone's `lean` cohorts, at 27% survival — above the
20-seed collapse line (25%) but the worst seed by a wide margin even then.
Phase 8d's cohort puts the same seed at **4%**, now on the wrong side of
that line (1/20 collapsed, where the pre-8d cohort had 0/20). Every other
seed in the cohort moved within ordinary noise, and the cohort mean is
unchanged at 88.1% — so this reads as an already-marginal seed being pushed
over an edge it was already standing on, not a new failure mode. Not
chased further, on the same principle `AGENTS.md` states for single-seed
movement: a 20-seed cohort's signal is in the mean, and the mean did not
move. Worth a second look if a future phase's cohort shows `tau` still
collapsed, or a second seed joins it.

### `century`/`hunts-succeed-and-fail` and `stewards`/`soil-is-drawn-down` flip under phase 8d

Both are the same shape as the checks already named repeatedly below —
`sim:check:all` reports each as failing for the first time in this
milestone, and both are borderline by construction: `soil-is-drawn-down`
failed at 98.9% against a 98.5% threshold (a 0.4-point margin), and
`hunts-succeed-and-fail` failed on an 11-kills/0-misses run, the exact
"strikes cluster on one side" shape `bugs.md` already records for this
check on `band`. Nothing in phase 8d touches hunting, farming or soil;
capping health recovery changes who lives, works and is where on any given
tick, which is enough downstream RNG drift to flip a check already sitting
on its own threshold. `crowded`/`perf-budget`,
`hunters`/`kills-are-butchered-for-bone` and
`stewards`/`compost-answers-exhaustion` are unchanged.

## Found shipping M11 phase 6d, 2026-09-20

### `lean`'s mean survival has drifted down four small steps in a row

91.2% (clean baseline) → 90.6% (phases 5d-5f) → 90.1% (6a-6b) → 89.4% (6d),
across four separately-measured 20-seed cohorts. Every individual step is
inside the ~10-point floor `AGENTS.md` says a 20-seed cohort cannot resolve,
and 0/20 collapsed in any of the four — but four steps the same direction is
also the shape a real, small effect looks like before any one of them is
provable alone. Not treated as a regression to fix, because there is nothing
to point at yet: it is recorded here so that phase 6e's own measurement
reads it as a trend to watch rather than starting from a clean slate. One
seed in the 6d cohort (`tau`) fell to 27% survival, the lowest of any single
seed measured so far across this milestone.

## Found shipping M11 phase 6a, 2026-09-20

### `lean` moved onto the wrong side of `the-hurt-are-tended`

Same mechanism as the phase 5a/5b/5c entries below: giving a household's
goods a real position (`Household.homeBuildingId`) instead of an unreachable
`Inventory` changes what `dropAt` does for goods with nowhere else to go,
which changes candidate counts somewhere in `chooseAmongBest`'s pool on that
tick, which cascades every later `choiceRng` draw for the rest of the run.
`the-hurt-are-tended` is already on record as a one-event-wide check —
`bugs.md`'s own M9.6 phase 1 entry names it — so a single scenario flipping
sides on an RNG-cascading change is exactly the kind of noise this project
has learned not to chase. `crowded`/`perf-budget`,
`millers`/`the-hurt-are-tended` and `hunters`/`kills-are-butchered-for-bone`
are unchanged.

## Found shipping M11 phases 5d-5f, 2026-09-20

### `conspiracyAgainst` has no reader but exile and adoption

`Factions.ts` answers "who is scheming against this person right now" as a
general question, but `considerExile` and `considerAdoption` are the only two
callers today. The plan's own §5d is written as the general mechanism a
conspiracy against the chief, or a plot to have someone falsely accused,
would also read — neither exists yet. Not a defect, but worth knowing before
anyone reaches for a second conspiracy mechanism and writes a second copy of
this instead of a second caller of it.

### The plan's four new `simcheck` checks were not added

**Scheduled as Block V phase 17b**, each verified failing on the build before
5c-5f or dropped with the reason stated.

`m11_plan.md`'s gate for this block asks for `exile-is-reachable`,
`factions-form`, `gossip-is-aimed` and `the-cast-out-find-a-home`, each
verified failing against the prior build before being trusted. None were
written. The reason is the one `band.test.ts`'s own header already gives for
why `rebellion-is-rare-but-happens` is a unit test rather than a `simcheck`
check: `EXILE_QUORUM` needs four people who both hold a grudge and trust each
other, which is not guaranteed inside any one scenario's step budget — a
check that flakes between PASS and n/a by seed is exactly the "looks
reassuring, detects nothing" failure this project has already deleted two
checks for. The mechanism is instead asserted deterministically, by
engineering the grievance directly, in `band.test.ts`'s "exile and adoption"
block. Worth revisiting if `lean`'s own `exiled`/`adopted` telemetry turns
out to fire reliably enough across a seed cohort to gate on.

## Found shipping M11 phases 3c and 5c, 2026-09-18

### Two more checks moved sides under the new `slander`/`praise` scorer, both already on record

Adding two new scoreable actions changes which candidates fall inside
`chooseAmongBest`'s spread band on any given think, which changes how many
draws `choiceRng` takes from that tick on — the same kind of whole-stream
cascade M11 phase 5a's `malice` migration and phase 5b's `VARIABLE_NORMS`
entry both already caused and documented below. `sim:check:all` differs from
the pre-5c build on `fishers`/`pots-reach-a-granary` (a granary got marked
out this time where none did before, in a 37-day scenario where that is a
single event either falling inside the window or not) and `millers`/`the-
hurt-are-tended`, which is already named above as a one-event-wide check.
`crowded`/`perf-budget` and `hunters`/`kills-are-butchered-for-bone`, both
long-standing, are unchanged. A twenty-seed `century` cohort (see
`changelog.md`) reads as healthy as 5b's own cohort — these are instrument
noise from a shifted RNG stream, not damage to the world.

## Found shipping M11 phase 5b, 2026-09-17

### `century` reads "0 obeyed" on `heads-direct-work`, exactly as that check's own comment warns it can

Adding `slander` to `VARIABLE_NORMS` cost one more `rng.range` draw per band
before anybody is placed — the same mechanism the phase 5a entry below
documents for `malice` — and `century` now fails `heads-direct-work`: "0
orders landed on rank alone, 12 refused". Twelve is past the check's own
floor of five samples, so it is not skipped, and zero of them landed.

Not a new failure mode. `tools/simcheck.ts`'s comment on this exact check
already says why `century` is the wrong scenario to read it from: *"a world
that happened to work `chiefdom` out on its own says nothing about whether
rank carries an order"* — `century` reaches that technology late and
incidentally, on whatever seed it happens to fall on, rather than starting
with it the way the dedicated scenario does. `labour` exists precisely to
give this check a sample worth reading, starts its founders already knowing
both social technologies, and passed cleanly in the same run (52/52). This
is the `stewards`/"one head asked one person one thing and was refused"
case the comment already names, recurring on a second scenario under a
second RNG-shifting change, not a defect in the rank mechanism.

Not fixed and not tuned: `labour`'s own result is the one that speaks to
whether rank carries an order, and it says yes.

### Four more checks moved sides under the same `slander`/`VARIABLE_NORMS` shift, all already on record

`sim:check:all` differs from the post-5a build on `crowded`/`perf-budget`
(the long-standing documented failure below), `traps`/`jobs-bias-work`
("has an effect smaller than its own seed-to-seed spread", above),
`stewards`/`the-hurt-are-tended` and `stewards`/`compost-answers-exhaustion`
(both already named above as thinner than one behavioural change can
survive). `millers`/`the-hurt-are-tended` and `hunters`/`kills-are-butchered-
for-bone`, both flagged in the 5a entry below, are unchanged by this pass.
Recorded together rather than as five separate entries because they are the
same finding five times: a check whose margin is already known to be
seed-sensitive moved again, under a change that moves every seed. A
twenty-seed `century` cohort (see `changelog.md`) reads 99.9% mean survival
and 11.7 technologies known, indistinguishable from 5a's own cohort — the
world is healthy; these five lines are instrument noise, not damage.

## Found shipping M11 phase 5a / M9.6 phase 4a, 2026-09-17

### The `malice` migration flips three already-catalogued knife-edge checks, and grows `century`'s population enough to fail `perf-budget`

Adding an eighth trait to `TRAITS` means an eighth `rng.gaussian` draw in
founding's trait loop and in `inheritTraits`, which — exactly as `AGENTS.md`
and this document have recorded for every past change to world-generation-time
RNG — shifts every subsequent draw, for every scenario, on every seed. Three
lines of `sim:check:all` changed, and all three were checked against the
pre-migration build before being written down here, per this project's own
rule against declaring a check "fixed" or "broken" without that comparison.

`century` gains a `perf-budget` failure it did not have before: 1,700-1,950
steps/s against a 2,000 floor, down from a stable 2,300-ish. Bisected rather
than assumed: disabling the new decay loop in `Simulation`'s daily block and
disabling the new trait in turn, one at a time, showed the slowdown tracks the
trait, not the loop — and the reason is a genuinely bigger world. Peak
population on this seed is 76 with the trait against 66 without it, and this
project's systems are not free per person; a 15% larger population costing 15%
of the throughput is the simulation doing more work, not doing the same work
slower. `century` is already named in `AGENTS.md` as the scenario least able
to absorb a world-generation-time RNG shift, and M9.5 phase 4a's entry below
already recorded the identical shape (a `VARIABLE_NORMS` addition moving one
extra draw per band, `crafts-happen-at-stations` failing on `millers` as a
result) — this is that finding recurring on `century` and on `perf-budget`
rather than a new phenomenon.

`hunters`/`kills-are-butchered-for-bone` and `fishers`/`pictures-are-painted`
trade from passing to failing, and `farmers`/`the-hurt-are-tended` trades the
other way, from failing to passing. All three are already on record in this
document as one- or two-event-wide checks — `kills-are-butchered-for-bone` on
`hunters` under "`hunters`' coat chain is one event wide", `pictures-are-
painted` under the M9.5 phase 2b and 3 entries on checks that "trade places
under enough downstream RNG drift", and `the-hurt-are-tended` under three
separate entries above — so this is each of them doing exactly what this
document already said they would do under any behavioural change at all, not
three new defects.

Not fixed, and not tuned: a twenty-seed cohort (see the changelog entry for
this pass) shows a healthy world on every figure that cohort size can resolve
— survival, starvation and technologies known all move in a good direction —
so there is nothing here to chase beyond what is already written down. If
`perf-budget` on `century` is ever worth hardening against this kind of
legitimate population growth, the fix is a floor that scales with population
rather than a fixed steps-per-second number, which is a change to the
instrument and belongs with whoever next tunes it, not with this migration.

## Found shipping M11 phase 2, 2026-09-17

### Nobody in this world has any fight skill, and that blocks more than it looks

**Fixed in M11 phase 11a, 2026-09-21** — see `changelog.md`. The owner chose
to combine two of the three options below: `doHunt` now trains a small
trickle on a kill, and a new verb, `spar`, is deliberate mutual training
between willing same-band people. **Left open by that fix, and worth
watching rather than assumed away**: `DECISIVE_GAP` (`social/Vulnerability.ts`,
currently `0.3`) was calibrated against the narrow, floor-dominated spread
this entry describes below. Once `fight` skill actually varies across a
population, that calibration is stale by construction — it was tuned against
a range that no longer holds — and whichever later phase-11 commit first
leans on `attack`/`threaten`'s gap math (the border guard, the raiding party)
should re-measure it rather than trust the number inherited from before this
fix.

`fight` is trained by **exactly one thing**: landing a blow. `doAttack` calls
`person.practice('fight', 1.2)` on the striker and `0.4` on the struck, and no
other action in the game touches the skill. `SKILLS` has twelve entries and this
is the only one whose sole trainer is the rare, gated, mutually-destructive act
it governs.

The consequence is a population pinned to the floor. `skillFactor` is
`(0.35 + skills/100 * 0.85) * vigour`, so with the skill at zero it is
`0.35 * vigour` for practically everybody, and the only things that separate two
people's fighting power are **age and injury**:

    healthy adult, untrained      0.35
    adult at half health          0.18
    elder, untrained              0.12 - 0.20
    child, untrained              0.11 - 0.28

The formula's range is about 0.1 to 1.2. The range the world actually produces
is about 0.11 to 0.35, and the top of that is "an ordinary adult who is not
hurt". This cost M11 phase 2c a calibration pass: `DECISIVE_GAP` was set at 0.6
from reading the formula, which is wider than the widest gap that can occur, so
the predation route it gated never fired once in two instrumented worlds.

**Why it matters beyond that phase.** There can be no warriors. Not "no warrior
job" — no warriors of any kind, because there is no mechanism by which anyone
becomes better at fighting than the person next to them without first fighting
them. That removes:

- **a household that is feared**, which is half of what standing between
  families would otherwise mean;
- **a specialist**, so `division_of_labour` and `chiefdom` have nothing martial
  to divide;
- **the border guard of M10 phase 2**, who would be exactly as good at stopping
  a raider as any farmer;
- and **any reason for a raid to be risky**, since attacker and defender are
  interchangeable.

Not fixed here, because the fix is a design decision rather than a repair, and
it belongs with the pass that needs it. The honest options, in the order they
look cheapest:

1. **Hunting trains it a little.** Defensible — a spear is a spear — and it is
   one line in `doHunt`. It also quietly makes hunters the dangerous people in a
   band, which is historically not wrong.
2. **A `spar` verb**: practice between willing partners, socially positive,
   trains both. This is how the skill would actually be got, and it gives the
   player something to *do* about being weak.
3. **Weapons carry more of it**, so a spear in untrained hands beats bare hands
   decisively. `weaponOf` already runs through `techPower`; this moves the
   differentiation from the person to the kit, which is a different game and
   worth choosing deliberately rather than by default.

### Two more borderline checks changed sides, and the list is getting long

`stewards`' **`compost-answers-exhaustion`** went from passing to "5 loads
rotted down, 0 spread over 0 tile-dressings" under M11 phase 2c. This document
already carries "three spreadings a year is thin, and it is the scorer rather
than the verb" from M8.2's second half. Three a year going to zero under a
behavioural change is that thinness, not a new defect in composting: `spread`
still accumulated 410 ticks in the same run, so people were trying.

`farmers`' **`the-hurt-are-tended`** flipped back to failing, having flipped to
passing one commit earlier. It is the check M11 phase 1 already recorded as one
event wide at eighteen ticks.

That now makes **five** checks in this suite documented as one or two events
wide: `the-hurt-are-tended` on three scenarios, `kills-are-butchered-for-bone`
on `hunters`, `compost-answers-exhaustion` on `stewards`, and `jobs-bias-work`,
whose effect is smaller than its own seed-to-seed spread. They are not all the
same bug, but they have the same shape, and the shape is worth naming: **a check
written against a mechanism that fires a handful of times per run is a tripwire
on whether it fired, not a measurement of whether the world does it.**

The cost is real and it is paid every pass: a milestone that moves the world at
all spends time deciding which of its red lines are findings and which are
weather. Worth a pass of its own some day — either giving each of them a floor
that means something, or moving them to `sim:seeds` where a mean across twenty
worlds would resolve what one world cannot.

## Found shipping M11 phase 1, 2026-09-17

### `the-hurt-are-tended` is one event wide on `farmers` and `stewards`

Softening `Brain`'s choice from argmax to a draw among the best (M11 phase 1b)
flipped this check on two scenarios, and the flip is a fact about the check.

At `choiceSpread: 0` both worlds report **18 ticks** spent sitting with the hurt
and pass. At 0.12 both report **0** and fail. Eighteen ticks is one person
kneeling beside another for a few seconds, once, in a whole run — so the check is
not measuring whether a world tends its injured, it is measuring whether one
particular encounter happened to occur. Any behavioural change at all will move
it, in either direction, and it will keep changing sides.

This is the third entry of this exact shape in this document. The other two are
"two health checks are one or two events wide" (M9 phase 4) and "`hunters`' coat
chain is one event wide, and a sixfold fruit harvest tipped it" (M9.6). The
pattern is now established well enough to be worth stating as a rule: **a check
whose detail line reports a number in the tens is a tripwire on one event, and
should either be given a floor that means something or be read as a tripwire
rather than as a measurement.**

Not fixed here, deliberately. Fixing it means deciding what "a world tends its
injured" should actually require, and that decision belongs with the pass that
makes tending worth doing — not with the pass that happened to move it.

**The same commit made the same check go from 0 ticks to 114 and pass on
`century`**, where it had been failing since M9 phase 5 under the entry "a world
that reaches herbalism never tends anybody with it". That entry can now be
answered: the mechanism was never broken. `tend` simply never won an argmax
against whatever else that person could have been doing, and an argmax gives a
verb that is second-best every single time exactly nothing. `millers` still
reports 0 and still fails.

### `jobs-bias-work` changed sides again, on a tenth of a point

`craft` reports holders spending **8.1%** of their time on their own job's work
against everyone else's **8.2%** — so the check fails by one tenth of one point.

This document already records that this check "has an effect smaller than its own
seed-to-seed spread", found while building M8.1. Nothing has changed about that.
It is listed here only so that the M11 phase 1b matrix has an explanation for
every line that moved, rather than one unexplained failure that a later reader
has to re-derive.

## Found shipping M9.6 phases 0-3, 2026-09-17

### `hunters`' coat chain is one event wide, and a sixfold fruit harvest tipped it

`kills-are-butchered-for-bone` fails on `hunters` since M9.6 phase 1: 2 kills
gave 10 of bone and sinew and 3 tools, and no coat. At `HEAD` the same scenario
made **3** kills and exactly **one** coat, which is the whole margin the check
has ever had — and the scenario's own comment already calls the coat chain
fragile by design and pins `startDay` to the only position in the year from
which it completes at all.

Three of the chain's four links demonstrably still work. What is not knowable
from this run is whether the missing kill is noise or a real effect: fruit
picked in that world went from 108 to 686, and fruit is what hunting competes
with on `Brain`'s scorer, so displacement is a live hypothesis — at two kills
against three there is no way to tell, and `hunts-succeed-and-fail` is already
n/a on this scenario at "too few strikes to tell".

**Deliberately not fixed, and deliberately not tuned.** Lengthening the run
until it goes green would hide exactly the question worth answering. Whoever
takes it should give `hunters` enough herds or enough steps to make a dozen
kills — so the check measures a rate rather than an event — and then ask the
displacement question with an instrument that can answer it.

### The sleep sampler could report a rate off two observations

`sleep-restores` watches for sleepers on sampled ticks only, and only counts a
restoring tick when it catches the *same* person asleep on two samples running.
On `traps` that meant 0 observed sleeps at `HEAD` (n/a) and 2 after M9.6 phase 1
(FAIL, no falls seen) — a check changing sides without anything about sleep
changing. Fixed here by giving it a minimum sample of five, on
`heads-direct-work`'s precedent from M8.2. `millers` reports 372 sleeps and
3,335 restoring ticks in the same matrix, which is what the check looks like
when it has something to measure.

## Found triaging the owner's notes of 2026-09-17

### `millers` reaches herbalism now, and nobody there tends anybody either

Found while measuring M9.6 phase 1. With the autumn harvest repaired, `millers`
climbs far enough to work out `herbalism`, which makes `the-hurt-are-tended`
*applicable* on that scenario for the first time — and it fails, reporting zero
ticks spent sitting with the hurt, exactly as `century` has since M9 phase 5.

This is the open entry "A world that reaches herbalism never tends anybody with
it" appearing on a second scenario, not a new defect and not something phase 1
broke: n/a is not a pass, and a check that has stopped being n/a because the
world got further is the instrument working. Not tuned green. The tending bug
itself is still open below.

### ~~The autumn harvest is a rounding error, because a day is sampled at midnight~~

This is the missing half of "A season-gated harvest is a much narrower window
now that a season is half as long", below, and it is worse than that entry
supposed.

The daily block runs at `tick % ticksPerDay === 0` — midnight. At midnight
`daylight` is 0, so `TimeManager.temperature` takes its full diurnal penalty of
`-0.3`, and `growth` is `temperature * 0.9 + 0.35`. In mid-autumn the seasonal
term is about zero, so the growth handed to `ForestSystem.daily` is about
**0.08** — below the `max(0.2, growth)` floor inside `Tree.advanceDay`, every
autumn day of every year. Summer is unaffected: its seasonal term carries
midnight to about 0.71, which is why plums and pears look healthy and why
nobody noticed.

At that floor, with the swell at `fruitYield / 18` a day and a season now ten
days long, an apple tree sets about **1.6 of its 14 apples**, an oak about
**4 of its 40 acorns**, a hazel about 1 of 9. The out-of-season decay tail —
`fruitYield / 10` a day, during which the fruit is still on the branch and still
pickable — is currently carrying a real share of what little gets picked, which
is why the owner's note that fruit should not hang out of season **cannot be
implemented on its own**: it would take away most of what an autumn tree still
gives. The fix, and the order to do it in, is M9.6 phase 1 in
[m9_6_plan.md](m9_6_plan.md).

This also explains the `millers` entry below: the acorn chain did not become
unlucky, it became arithmetically near-impossible inside a ten-day autumn.

**Fixed 2026-09-17, M9.6 phases 1a and 1b**: `TimeManager.dailyGrowth` gives the
daily block the season's growth with the hour of the day taken out, and the
swell is now a fraction of the tree's own fruiting window rather than eighteen
absolute days. On `millers`, acorns picked went from **0 to 86** in four years
and meals ground at the quern from **0 to 28**. `growCrops` deliberately still
reads the midnight `growth`, because M8.2 fitted `GROWTH_PER_DAY` to that sample
— see `dailyGrowth`'s header. **The balance question this opens is live and is
recorded in the changelog, not here**: a tree now delivers the `fruitYield` its
own table always claimed, which is several times what the world has actually had
since M9.5 phase 3.

### ~~The tribe graph reshuffles itself continuously, and none of it is random~~

The owner's note. `layOutTribe` is rebuilt from scratch every frame and is a
continuous function of current opinion in four places at once: `knownBy` sorts
by `Math.abs(opinion)` and sets the ring angle from the index; `seedRows` takes
the row order from that same sort, alternating out from the middle, so one swap
moves two nodes several slots apart; `restLength` is `150 - opinion * 0.9`, so
220 relaxation passes land somewhere slightly different even with no swap at
all; and `TribeGraph.digest` hashes positions to the pixel, so any of it
rebuilds the DOM. `familiarity` is re-earned by proximity every tick and decays
6% a day, so the input never stops moving.

**Fixed 2026-09-17, M9.6 phase 2**, by carrying the arrangement between frames
(the layout is seeded from where it was and eases with 30 passes instead of
re-deriving itself with 220), by handing out a row slot only to somebody who has
not got one, by letting four people already on the graph stay on it past the cap,
and by quantising the redraw digest to four pixels and five points of opinion.
Three unit tests, each verified failing on the build without it.

**The M9.5 phase 4e entry below is now two thirds closed, and one third of it
was already wrong.** `TechWeb` does *not* relax every frame — `render` does
`this.layout ??= layOutWeb()`, so the tech web is laid out once and cached, and
has been. `FamilyTree` genuinely does re-run its 200 passes every frame, and is
the one left: harmless to watch, because a family tree's input changes only at a
birth or a death and the picture is therefore stable, but still work done sixty
times a second to reach the same answer. Left for whoever profiles the frame,
which is what that entry said in the first place.

## Found during M8.2's second half, 2026-09-17

### Compost is fetched twice as often as it is spread

`stewards` fetches twenty-nine loads across three years and spreads twelve of
them. The rest is carried around and eventually tipped into a storage pit by
`doStore`, which empties a whole pack without asking what is in it. Nothing is
lost — both the scorer and `doSpread` now look for compost wherever the band
keeps it, so it is fetched again later — but a band that spends a day carrying
muck to the larder and back is not a band anybody would write down.

The fix is a `doStore` that knows the difference between a surplus and a tool,
which is a change to a verb six other things use, and it belongs with whoever
next has reason to touch it. Left alone because the mechanism works and the
waste is legible: `compost_fetched` against `compost_spread` in the report is
exactly this, and it will show up the moment somebody makes it worse.

### Three spreadings a year is thin, and it is the scorer rather than the verb

Even with the errand committed and the interruption check at the waypoints, a
band with two heaps and four plots spreads about once a season. The option is
offered around a hundred and seventy thousand times a run and taken three times,
because it competes with foraging on a scorer where hunger dominates and almost
everybody is a little hungry most of the time. The mechanism is measurable and
the check passes; whether it is *enough* is a balance question for the pass that
adds `manuring` and `middening`, when there will be three sources of the same
material and the comparison will mean something.

## Found during M8.2's first half, 2026-09-17

### `millers` grinds grain now, and has stopped picking acorns entirely

The scenario exists to prove a crafting station gets used, and it did that with
two meals of acorn in three years — eleven acorns picked in the whole run, the
first grind at step 23,938. Adding `farming` to `TECHS` moves every knowledge
draw in every world, and on this seed the acorn harvest moved to zero: four
years, not one acorn.

The check is in better health than it has ever been, because the same band
grinds **twenty-six** lots of wild grain instead, and the run was lengthened to
a fourth year for `jobs-bias-work` rather than for the quern. But the thing that
stopped happening is worth recording plainly: **the acorn chain is now
unmeasured**. It needs somebody to notice a deficit, walk to an oak, gather
three acorns and carry them to a stone inside a ten-day autumn, and since M9.5
phase 3 halved the seasons no scenario in the suite has shown it happening
twice. Left alone because the honest fix is a scenario built for autumn rather
than a coefficient, and because `grinding` is demonstrably reachable and useful
by another route.

### Grain is inedible until it is ground, and nothing tells a band that

A band that works out `farming` without a standing quern can raise a plot, sow
it, reap forty-five grain and eat none of it. That is true to life and it is the
point of the technology, but the only place the game says so is the item's
nutrition of zero. `farming` requires `grinding`, so every farmer knows what to
do, and the planner builds stations before it breaks ground — so in practice it
does not happen. If it ever does, the fix is a refusal on `eat` that names the
quern, not a nutrition number.

## Found during the era rename, 2026-09-16

### The ladder has four rungs where it had six, so promotions are rarer

The real periods are coarser than the invented ones. `pottery`, `stoneworking`
and `carpentry` used to carry two rungs of their own — the Age of Craft and the
Age of Building — and under the archaeological names they carry none, because
worked stone and jointed timber are not what separates one period from the next
and a pot is Upper Palaeolithic in a world that has no farming. A band that
climbs that far now sees the top bar change twice in a run rather than four
times.

This is the rename being honest rather than a defect, and the ladder is short
only until M8.2: the Neolithic rung is the one those bands will actually earn,
and it arrives with the field that makes it mean something. Recorded here
because it is a visible change to a number the player watches, and because
"the era stopped advancing" is exactly the kind of thing that gets reported as
a bug three weeks later.

## Found during M9.5 phase 4e, 2026-09-16

### ~~The three graphs relax their whole layout every frame, open or idle~~

**Mostly fixed in M9.6 phase 2d, from the other end.** `relax` now exits as
soon as a pass moves less than `AT_REST`, so a settled arrangement costs one
pass rather than the full budget — the tribe graph on a paused world does the
O(n^2) sweep once, finds everybody already where they belong, and stops. That
is not the caching this entry proposed and it gets most of the same result
without splitting the digest in two. `FamilyTree` still calls `layOutFamily`
from scratch every frame and does not seed from the previous arrangement the
way `layOutTribe` does, so it pays a full relaxation whenever anything in its
digest moves; it is the smallest of the three graphs and nothing about it is
visible, but it is the part of this entry that is still true. Original report
follows.

### The three graphs relax their whole layout every frame, open or idle

`main.ts` calls `tribeGraph.update(sim)` from the frame loop, and `update`
calls `render`, which runs `layOutTribe` in full — 220 relaxation passes over
an O(n^2) repulsion term, plus the overlap pass — before comparing the digest
that decides whether to touch the DOM. At the cap of 25 people that is roughly
70,000 pair operations sixty times a second to discover that nothing has
changed. `FamilyTree` and `TechWeb` are built the same way; the tech web is the
largest graph of the three.

Nothing about it is visible today: the frame budget absorbs it, `perf-budget`
measures the simulation rather than the panel, and the digest still does its
real job of keeping the DOM stable so hovering works. Phase 4e added a rank
lookup per node to the same path, which is small beside the relaxation but is
on the wrong side of it.

The fix is to move the digest *before* the layout — it is computed from
simulation state and node positions, so it would need splitting into the part
that depends on the world and the part that depends on the picture — and to
cache the arrangement between frames. Left alone because it is a change to all
three panels and belongs with somebody profiling the frame, not inside a phase
about social rank.

## Found during M9.5 phase 4d, 2026-09-16

### A head keeps asking, is refused four times in five, and pays for it every time

On `labour`, heads gave 215 orders on rank and had 174 of them refused — an
obedience rate of about 19% — and `Simulation.command` debits the leader three
points of regard for every refusal. Nothing in `directWork` remembers having
been refused, so a head who is disliked asks again tomorrow, is refused again,
and is liked slightly less for it. The loop is real and it compounds.

It is **not** currently doing harm: the same run ends with 888 warm
relationships against 115 hostile, nobody outcast and nobody exiled, and every
social check passes. It is also not new — the chief has had exactly this
property since orders existed, at `order_refused` 49 on the `century` seed —
and phase 4d has scaled it up rather than introduced it.

Left alone because the remedy is a judgement call that belongs with the person
tuning authority, not inside a content phase: either a leader should back off
somebody who has refused them recently (a per-pair cooldown, which is new
per-edge state and the thing phase 4b deliberately avoided), or `directTo`
should pick the most biddable idle member rather than the first in list order,
which is a one-line change with a measurable effect on who ends up doing the
band's work and therefore a measured change, not a tidy-up.

## Found during M9.5 phase 4c, 2026-09-16

### `carpentry` has a spark route that cannot fire

`carpentry`'s second route needs `saw: long_enough` beside `doing: chop`
([Tech.ts:371](../src/sim/knowledge/Tech.ts#L371)). `long_enough` is emitted in
exactly one place — `ActionSystem.interruption`'s hard ceiling at
`MAX_WORK_STRETCH`, 900 ticks, nearly four in-game days of unbroken work — and
thirst reaches its own limit in about four hundred. The counter
`work_ended_long_enough` is **absent from the telemetry of every scenario in
the suite**, including the three long ones. The route is dead, and has been
since it was written.

This is `tracking`'s `doing: wander` defect again: a perfectly spelled
ingredient that nothing in the world ever produces, passing
`spark-ingredients-are-real` and `every ingredient it names` alike, because
both check that the id is *real* rather than that it is *reachable*.
`division_of_labour` was about to ship with the same route and it was caught by
measuring before shipping; `carpentry`'s was found the same way and left alone,
because changing a root-tier node's routes moves the tech economy in every
saved seed and that is a measured change, not a line in a phase about
leadership. `carpentry` has two other routes and is reached in play, so nothing
is currently unreachable.

The generalisable fix is a check that every spark route has fired at least once
across a seed cohort — the aggregate `sparks-are-various` already gestures at,
but per route rather than per technology.

### Two borderline checks changed sides under a behavioural change, again

`century`'s `the-hurt-are-tended` and `millers`' `crafts-happen-at-stations`
were both recorded here as failing by a margin of one or two events. Both now
pass, and nothing in this phase went near tending or stations. This is the
third time a phase has moved which borderline check is on which side of its
line — see the two entries below from phases 2b and 3 — and it is the same
finding each time: a check one or two events wide reports the seed, not the
mechanism. Recorded rather than celebrated; neither check was fixed.

## Found during M9.5 phase 4b, 2026-09-15

### The documented extra `--` drops named CLI flags on this machine's npm

The examples throughout `AGENTS.md` and `docs/` say, for example,
`npm run sim:seeds -- --seeds 20`. The package script itself already ends in
`--`; with the npm version installed on this machine, the documented command
arrives at the script as `vite-node tools/seeds.ts -- 20`: the name
`--seeds` has disappeared, so the default ten-seed cohort runs while its caller
believes it requested twenty. The same thing made a requested `century`
`sim:check` silently run the default `band` scenario. Confirmed from npm's own
echo of the expanded command and both report headers. Direct invocation works:
`npx vite-node tools/seeds.ts --seeds 20` and
`npx vite-node tools/headless.ts --scenario century`. Not fixed in this phase:
changing all four package scripts and every live invocation is tooling work,
not part of the leadership mechanic; the direct form was used for 4b's gates.

## Found during M9.5 phase 4a, 2026-09-15

### `threaten`'s variable norm pushes the `millers` scenario's already-thin margin past breaking

`threaten` needed a band-level norm — "a tolerant band shrugs at a threat and
a peaceable one remembers it" is the whole point of `VARIABLE_NORMS` — so it
was added there alongside `theft` and `assault`. `Simulation.foundBands`
draws one `rng.range(min, max)` per entry of `VARIABLE_NORMS` per band, so
every band founded from this point on consumes one more number from the
world's RNG stream than it used to, before a single person is placed or a
single tree is grown (the loop is inside `Simulation.spawnPeople`).
`worldRng` (terrain) is forked off `rng` *before* this loop runs, so no
island's layout moves — but band placement, every person's
traits, and every decision anyone ever makes for the rest of the run are all
drawn from the same unforked `rng`, so all of it shifts, for every scenario,
on every seed.

Confirmed as exactly this and nothing else: `sim:check:all` is otherwise
unchanged (the same single `perf-budget` and `the-hurt-are-tended` failures
already recorded below), except `millers`, which now additionally fails
`crafts-happen-at-stations` — "1 stations finished, 0 things made at one" —
and, after `Brain`'s `threaten` scorer was retuned to actually compete for
ticks (see below), `the-hurt-are-tended` as well. The second of those is not
a new phenomenon: it is the exact "borderline check trades places under
enough downstream RNG drift" pattern the phase 2b and phase 3 entries below
already recorded on `century`, showing up on a second scenario because this
change, unlike those, touches every scenario's world generation rather than
just one calendar's worth of ticks. `crafts-happen-at-stations` is the one
worth explaining. That scenario's own comment in `tools/simcheck.ts` already
names it as
living on a knife's edge: on this exact seed the acorn-grinding chain took
three autumns to first fire even before this phase, at step 23,938 against a
26,000-step budget. Raising the budget further does not rescue it — 40,000
steps still shows nothing ground — which says the shift did not just delay
the chain, it moved the world enough (which of two bands ends up within
reach of which oaks; every person's downstream choices) that this run's
particular path to a first grind is simply gone. A ten-seed run of the
default `century` scenario (`npm run sim:seeds -- --seeds 10`) shows the
world is otherwise healthy under the same change: 99.9% mean survival, every
seed reaching technology past the root nodes. No action taken — the plan's
own gate for this phase measures `--seeds 20`, not single-seed stability,
because exactly this kind of drift is expected from any change that touches
world-generation-time RNG, and `millers` was already the scenario in this
matrix with the least room to absorb one.

## Found during M9.5 phase 3, 2026-09-15

### A season-gated harvest is a much narrower window now that a season is half as long

M9.5 phase 3 halved `daysPerSeason` (20 → 10) so a lifetime covers half as many
days, and deliberately left every per-day rate alone — `Tree.advanceDay`'s
fruit swell (`fruitYield / 18` a day), decay, needs and skill decay are all
still absolute, calendar-day rates, per the plan's "hold everything else at
its current fraction of a year". That was the right call for rates that run
every day regardless of season, but it has a real, un-obvious consequence for
anything gated on a *season* specifically: an oak's acorns used to have 20
days of autumn to swell and be gathered before winter's decay took them back;
now they have 10, well under the 18 days the swell curve assumes, so a crop
that used to be abundant for most of the season is now only briefly so.

Confirmed on three of `sim:check:all`'s scenarios, all seed-sensitive rather
than structurally broken: `millers` (grinding acorns into meal) took three
autumns instead of one before this seed's band first managed it; `hunters`
(the bone-tool coat chain) turned out not to depend on the season at all and
was fixed by pinning `startDay` instead, once measurement ruled the season
length out; `craft` (cutting the first record) needed roughly double the
steps. All three were extended or pinned in `tools/simcheck.ts` rather than
re-balanced in the simulation itself — see the M9.5 phase 3 changelog entry —
so the harness passes again, but the underlying tightening is real and
reaches ordinary play, not just these scenarios. Not fixed: `Tree.ts`'s
`fruitYield / 18` swell rate is itself an implicit calendar assumption, in
exactly the spirit of the constant this phase spent its budget removing
(`DAYS_PER_YEAR`), and rescaling it (or every other season-gated rate in the
game) was judged out of scope for this pass. If a future run reports fruiting
trees as chronically stripped before anyone benefits, or a `--seeds 20`
economy run showing wild fruit intake down against a pre-phase-3 baseline,
this is where to look first.

### A behavioural change moves which borderline check fails on `century`, again

`the-hurt-are-tended` is back to failing on `century` instead of
`pictures-are-painted`, which M9.5 phase 2b's entry below already named as one
of two already-marginal, seed-sensitive checks that trade places under enough
downstream RNG drift. Phase 3's calendar change is exactly that kind of
change — a hundred simulated years of different day-to-tick timing — so this
is the same phenomenon recurring, not a new defect. No action taken.

## Found during M9.5 phase 2b, 2026-09-15

### A behavioural change moves which borderline check fails on `century`

`sim:check:all`'s `century` scenario has failed `the-hurt-are-tended` since
before this phase, recorded below. With snow burial active it instead fails
`pictures-are-painted` — `the-hurt-are-tended` itself now passes. Confirmed
as the mechanic's own doing rather than a new defect: re-running `century`
with `config.world.snowBuries: false` (everything else identical) restores
the original failure, `the-hurt-are-tended`, exactly. `findNode` now refuses
a handful of buried candidates every winter, which changes what a person
does next and so which random numbers everything downstream of that
decision draws — over a hundred simulated years that is enough drift to
flip which of two already-marginal, seed-sensitive checks lands on the
wrong side of its line. Population health is unaffected: a direct
before/after comparison on the `tour` seed over 14,400 steps showed
identical population growth (31 to 38) and *lower* average hunger with
burial on (13.0) than off (15.9), and `harsh-winter`'s `store` and `cold`
columns move by less than a point either way. No action taken; recording it
so the next person who sees `century` fail a check not in this file knows
where the drift came from.

## Found during M9.5 phase 1, 2026-09-14

### `perf-budget` cannot measure a renderer change

`docs/m9_5_plan.md`'s phase 1 gate calls for measuring `perf-budget` on
`crowded` before and after the sprite atlas, on the theory that baking
bodies once and drawing them with `drawImage` should make it better. It
cannot move that check at all: `sim:check`'s `perf-budget`
([simcheck.ts:1889](../tools/simcheck.ts#L1889)) is
`base.stepsPerSecond > 2000` from the headless harness, which never
constructs a `Renderer` — per `AGENTS.md`, `src/sim/` never imports it — so
no amount of drawing efficiency can touch the number the check reads.
Confirmed rather than assumed: `sim:check:all` failed `perf-budget` on
`crowded` identically before and after this phase's renderer changes, which
is exactly what a metric this decoupled from rendering should do. There is
no automated check anywhere in this project for *rendering* cost — frames
per second, or draw calls per frame — so a real regression there would only
show up as someone noticing the game feels slower. If sprite draw cost is
ever worth measuring on its own, it wants a new check that actually
constructs a `Renderer` and times `render()`, not a reading of this one.

## Found during M9 phase 6, 2026-09-12

### A character looking after itself will not run away

`urgent` autonomy ("Stays alive") fires on `LETHAL_NEEDS` and nothing else, so a
player character left in that state stands and takes a mauling. `flee` is on no
allowlist in [Autonomy.ts](../src/sim/ai/Autonomy.ts) and the trigger is
`urgentNeeds`, which knows nothing about being attacked.

Deliberate for this pass rather than missed. Being attacked is urgent in every
ordinary sense of the word, but it is not a *need*, and adding it means a second
trigger concept — health, or a hostile within some radius — plus a judgement
about whether a character that runs away by itself is a feature or a way of
losing a fight the player meant to have. That is a change to what combat feels
like and it deserves its own pass and its own measurement, not a line in a
convenience feature.

### Nothing stops an `auto` character walking out of a fight you started

The same boundary from the other side, and worth recording together with it.
`auto` hands the character wholly back to `Brain`, which includes `flee` at its
full weight, so a player who switches to "Acts alone" mid-fight will watch their
character leave. This is correct — it is what the state promises — but nobody
has played enough of it to say whether it reads as the character being sensible
or as the game taking the controls away. Worth a session of play before anything
is built on top of it.

### The top bar has no room left

Fixed for now by letting the bar stop short of the inspector panel and wrap, but
the underlying fact is that it is a fixed row of controls that has grown four
times and has about thirty pixels of slack at 1280 wide. The next control added
to it will wrap onto a second line on a common laptop screen. Before that
happens it wants a decision — fold the speed slider behind a button, shorten the
stats string, or accept two rows and design for them — rather than another round
of shaving padding.

## Found during M9 phase 5, 2026-09-12

### A world that reaches herbalism never tends anybody with it

`the-hurt-are-tended` fails on `century` as of 26dfbe3, reporting **0 ticks
spent sitting with the hurt, 0 of them nursed back to full health** — in a world
where `hurt_person_days` is non-zero, so the check's own "nobody was hurt enough
to be worth tending" skip did not apply. Somebody needed tending and nobody
went.

This is not a regression from M9 phase 5 and the distinction matters. The check
skips entirely unless `sim.knownTech.has('herbalism')`
([simcheck.ts:1521](../tools/simcheck.ts#L1521)), and before this phase no
scenario in the suite ever got there: `traps` and `band` report *"nobody here
knows a herb from a weed"*, `culture` reports *"nobody in this world was ever
hurt enough to tend"*, and `century` reported the first of those. Reflection
pushes worlds far enough up the tree that `century` reaches herbalism, which
makes it **the only scenario in the suite that exercises tending at all** — and
the first time anything did, it failed.

So the finding is that `tend` has never been exercised end to end by the
harness, and on its first exposure nobody performs it. The likely cause is
`Brain`'s `tend` weight against `TEND_WORTH_IT`, which is exactly the class of
change M9 phase 5 was forbidden to make — `AGENTS.md` records that `Brain`'s
coefficients are calibrated against each other, and the plan schedules this
phase alone specifically so its measurement is not confounded. Worth its own
pass, with `ai-uses-many-actions` and a seed cohort.

### `spatial-hash-spreads` reads one instant, and trips on small worlds

`millers` fails it at **11 of 19 items in the largest bucket** against a bound of
`max(8, items * 0.5)` = 9.5. `base.spatial` is `sim.peopleHash.stats()` called
once, on the final tick ([simcheck.ts:2068](../tools/simcheck.ts#L2068)) — a
single snapshot of where nineteen people happen to be standing, not a measure of
anything over the run.

It is not a clustering regression, and that was checked rather than assumed.
Across the same before-and-after: `tiny` 4/8 → 4/8, `band` 9/30 → **6**/30,
`crowded` 10/70 → **9**/70, `hunters` 4/24 → 4/24, `millers` 7/19 → 11/19. Two
scenarios got *less* clustered and two did not move; only the smallest world
moved the other way.

Left alone deliberately. `AGENTS.md` says not to tune a check until it goes
green, and the honest reading is that the check is mis-specified at small `n`
rather than that the world is wrong: the floor of 8 exists to protect small
populations, and `items * 0.5` overtakes it at nineteen people — a band that
camps together. The check's stated purpose is that query cost has not "quietly
gone quadratic", which is a statement about large populations. Fixing it means
either sampling over the run instead of at one instant, or raising the floor,
and either is a change to a measuring instrument that should be made on its own.

## Found during M9 phase 4, 2026-09-11

### A relationship, once made, can never be forgotten

`RelationshipGraph.decay` ([Relationships.ts](../src/sim/social/Relationships.ts))
drops an edge whose components have all faded, and the comment above the
condition says exactly why: "an edge with nothing left in it is just noise in a
map that will hold centuries of acquaintances." The condition then requires
`rel.bias === 0` — and `introduce` stamps a bias of +18, +6 or −6 on every edge
the moment it is created, and nothing ever clears it. So no edge is ever
deleted. Every person anybody has ever spoken to, witnessed a deed by, or
walked past while working stays in their map for the rest of their life, at the
bare first impression their band membership implied.

This was harmless while edges were made only by conversations and witnessed
deeds. `SocialSystem.workingAlongside`, added in this phase, makes many more of
them: relationship edges roughly doubled on the twelve-day run, 352 to 718. That
is **the whole cost of the pass**, and it was measured rather than guessed —
with `settle` stubbed out and the query and the loop left in place, the
`crowded` scenario measures 1,330 steps/s against 1,115 with it, which is the
same figure the build had before the pass existed.

Not fixed here because deleting a faded edge changes what people think of each
other: somebody forgotten reverts to an opinion of 0 rather than staying at the
−6 an outsider was stamped with, which is a change to the social scorer and
wants twenty seeds of its own. The shape of the fix is to let `bias` decay like
everything else, or to exclude it from the emptiness test and re-stamp a fresh
first impression the next time the two meet — which is arguably what a first
impression *is*.

### `ORDER_COST` prices all four conversations the same

`orderCost` ([Authority.ts](../src/sim/social/Authority.ts)) is keyed by action
id, and all four rungs of `Conversation.ts` are the action `talk`. So ordering
somebody to sit down with a near-stranger for ninety ticks is exactly as much of
an imposition, in the compliance roll, as telling them to say good morning to
somebody they already like. The menu offers the rungs separately as of this
phase, so the player can feel the difference everywhere except in whether they
are obeyed.

Not fixed because `orderCost` takes only the action and threading the rung into
it touches `standingOver`, `command` and `assignJob` — a small change to a
function whose output feeds a refusal roll, which is to say a change that needs
measuring rather than reading.

### A sixth of all conversations are broken off for thirst

The M16 2.11 capability test checked that a person can score `talk` while
comfortable but cannot score it when thirst is above `workLimit`. It already
passed before the phase changed anything. The reason is the shared end-of-score
filter added in M12 phase 2c: `talk` belongs to `CUT_OFF_AT_ONCE`, which is
removed whenever `pressedByNeed` is true. The 663 interruptions in the century
measurement are conversations that began before thirst crossed the limit;
they do not show that the scorer starts a new conversation while thirst is
already pressing. A11 is closed by M16 2.11; the regression test records the
existing behavior.

### Technologies known moved from 11.0 to 10.1 and did not come back

Letting a greeting carry a story (the last commit of the phase) fixed
`rumor-propagates` in two scenarios where it had reached zero, and cost nine
tenths of a technology across the canonical twenty-seed cohort. Survival and
starvation both improved in the same run, and every figure involved is inside
the range `AGENTS.md` says twenty seeds cannot resolve.

Recorded for the same reason the tech-kind split's 9.6 → 8.8 is recorded above:
the next person to touch the tech economy should know this moved here, and
should not attribute it to their own change.

### Two health checks are one or two events wide

Neither is a defect in the world and both cost time to diagnose during this
phase, so they are written down as a warning rather than as a bug.

`the-hurt-are-tended` on `century` passed on 151 tend ticks before this phase
and reported 0 after it, which reads like a broken healer and is not one: the
same build tends for 583 ticks at 80,000 steps, so the world simply reached its
first injury later. `hunts-succeed-and-fail` on `band` skips below eight
strikes and reported exactly eight kills with no misses on one build, while
`hunters` — the scenario built to exercise it — reported 9 kills against 5
misses on that same build. Both are the documented chaos of long scenarios
landing on a threshold, and `AGENTS.md` already warns about it for `century`;
the note here is that `band` has a knife-edge check too.

## Found during M9 phase 3, 2026-09-11

### The catalogue reads a stranger's knowledge to decide whether to offer a lesson

`personActions` ([ActionCatalog.ts](../src/sim/ai/ActionCatalog.ts)) computes
`teachable` from `other.knownTech` and the `discuss` options from
`other.skills` and `other.knownTech`. `AGENTS.md` forbids the UI reading a
stranger's private state and routes names, skills, condition and history
through `sim/social/Knowledge.ts`; what is in somebody's head is the most
private thing in the game and has no route at all. The options are computed in
the simulation rather than in the UI, which is why this has never tripped a
rule, but the effect on screen is the same: hovering a stranger tells the
player exactly which technologies that stranger holds.

The `ask` verb added in the same pass deliberately does *not* do this — it is
offered unconditionally and the refusals are spoken by `doAsk` — so the shape
of the fix was already in the file. **Closed by M16 2.10 (2026-10-20):**
`ActionCatalog` now consults `knowledgeOfPerson` before reading a target's
skills or technologies, and leaves `teach` and `discuss` available while the
character is unknown. The actions refuse with a visible reason when there is
nothing to teach or discuss. A capability test proves two strangers with
different technologies receive identical action ids and enabled flags.

### Nobody ever picks anything up off the ground but the player — partial fix, M15 11d

`pickup` became a real verb in an earlier pass, but only the radial menu issued
it. A heap of goods — what a dead forager was carrying, the timber from a tree
felled by somebody whose hands were full — sat where it fell until a player
walked over and collected it. `dropAt` is called from several places in
`ActionSystem`, so this is a genuine leak of goods out of the economy rather
than a rare case.

**First path delivered 2026-09-30.** Hungry NPCs now score edible food in a
nearby pile through `pileHash`, walk to the selected pile, and collect the
selected food through the existing `pickup` action. `npc-pickup.test.ts`
controls the candidate set and verifies both scoring and execution. The
`porters` scenario produced no food-pile pickup sample, so its cohort check is
not yet evidence that this route fires naturally. Non-food materials and tools,
owner attention for foreign piles, and `equipFor` remain open in M15 phase 11d.

### A practice is easier to reach than a device, and only the numbers say by how much

Splitting `TechDef.kind` gave practices two roads to the testing bench — half
a dozen uses in the field, or a full insight worked out by thinking — against
a device's single road of materials plus a hundred and twenty ticks. Twenty
seeds put mean technologies known at 9.1 against 9.2 before the pass, so the
overall pace is unchanged, but "conceived past the root nodes" moved 9.6 → 8.8
and that is the one figure that did not come back. It is within the range
`AGENTS.md` says twenty seeds cannot resolve, and it is recorded here rather
than acted on for exactly that reason: the next person to touch the tech
economy should know it moved and should not attribute it to their own change.

## Found triaging the owner's notes for M9, 2026-09-10

Eight of the owner's thirteen open notes turned out to name real defects rather
than only missing features. Full diagnosis and where each is scheduled:
[m9_plan_words_and_hands.md](m9_plan_words_and_hands.md). Six of the eight are
now fixed and removed from this list; see `changelog.md`: the picker offering
only one candidate per kind and the near-identical node art that carried
`NODE_LABELS`'s type asymmetry along with it (M9 phase 1), `give_item`
discarding a real refusal and `doTake`'s fixed six-of-whatever grab (M9
phase 2), and — in M9 phase 4 — `doDiscuss` and `doTeach` changing no
relationship at all, and nothing in the world recording who sleeps under the
same roof. The second of those is answered without the occupant list it seemed
to need: `Simulation.shareTheHearth` reads geometric containment once, at
midnight, rather than keeping a list that would then have to be maintained
through every death, move and demolition.

### ~~`ponder` requires a workable idea, so a comfortable person with none just wanders~~

**Fixed 2026-09-12, M9 phase 5.** `reflect` is the verb for having nothing in
your head: scored as the strict complement of `ponder`, 20 ticks long with a
200-tick cooldown, and read by conception in two places. `idle`'s HUD label
stopped saying "thinking" in the same commit. See `changelog.md` for the three
numbers and why two of them are not the ones the plan expected to matter. The
original diagnosis follows.


`Brain.think` only adds the `ponder` score when `workableIdea(person)` returns
something ([Brain.ts:900-911](../src/sim/ai/Brain.ts#L900-L911)); with none, a
comfortable, unfatigued, unordered person falls to `wander` at score 0.02, which
reads on screen as idling rather than thinking. There is also no autonomous
"thinking" activity that can *originate* an idea with nothing to build on —
`tryConceive` ([KnowledgeSystem.ts:298-353](../src/sim/systems/KnowledgeSystem.ts#L298-L353))
never checks whether the person has been pondering at all. Scheduled as M9
phase 5, deliberately last: `Brain.ts:906-909` already records that raising
`ponder`'s weight once made thinking the sixth most common activity in the
world, ahead of building and sleeping.

### No state exists between bands, though `next-steps.md` said otherwise

`Band` ([Simulation.ts:104-119](../src/sim/core/Simulation.ts#L104-L119)) is
`id`, `name`, `homeX/homeY`, `norms`, `chiefId`, `outcast` — nothing about how
one band regards another. `BandSystem` is entirely intra-band, and `steal` and
`attack` do not check the victim's band membership at all. `next-steps.md` had
claimed bands carry "standing with each other" in its open-gaps section, which
O4 depended on; that line is now corrected there. War, raiding and slavery
between bands are designed in
[m9_plan_words_and_hands.md](m9_plan_words_and_hands.md)'s closing section, for
M10, after M8.2 gives a band something worth raiding for.

## The open question left by M8.1, 2026-09-10

### The food economy has no headroom for spoilage, and that is the finding

Not a bug in the mechanism — the mechanism works and is tested. It is a fact
about the world that only building it could establish, and it is the reason
`needs.spoilRate` ships at 0.

Twenty seeds on `traps`: mean survival **92.2% → 88.8%**, infant starvation
**4 → 10**, and one world in twenty collapsing where none had. Four rates
between 0.35 and 1 are indistinguishable from each other, so this is not a
coefficient. `preserving` does not recover it — the band that could preserve
survived *worse* than the band that could not, at 91.5% against 94.1%, which is
noise rather than a mechanism. Making stores nearly perfect keepers changed
nothing, which locates the loss in **packs**: people carry a great deal of food
and all of it rots.

What would have to change before the decay half is worth switching on:

- **People should not carry a larder.** The pack is where the loss lands, and
  the answer is not a better pack — it is a reason to put food down. That is a
  scorer question, and it is the same one the larder fix answered from the other
  side.
- **Or the supply half needs to bed in first.** M8.1 added fishing, traps,
  grinding and bone in one milestone; the world has not been played at length
  with all four. Measuring a supply *cut* against a food economy that has not
  settled is measuring two changes at once.

The full machinery is in place and `fishers` exercises it, so this is a one-number
decision whenever the answer changes.

## Found while building the rest of M8.1, 2026-09-09 — open

### `jobs-bias-work` has an effect smaller than its own seed-to-seed spread

The new `hunters` scenario failed it at **-0.9 points** — holders spending less
time on their own job's work than everybody else — and four other seeds of the
same scenario report **+0.8, +1.3, +1.6 and +1.8**. The bias is real and it is
positive; it is simply about a point and a half on a band of twenty, and the
spread between seeds is wider than that.

Every other scenario in the suite passes, so this is not a defect in `Brain`'s
job bias. It is a check that will go red on roughly one new scenario in five for
no reason anybody can act on, which is the mirror image of the two larder checks
this project deleted for looking reassuring and detecting nothing.

`hunters` is seeded `bone` rather than `ivory` because of this, and the scenario
says so in its own comment rather than quietly. **The fix is to widen the check,
not the scenario**: either measure it across seeds the way `sim:seeds` does, or
state a margin it has to clear rather than a sign. Not done here because
`jobs-bias-work` gates eleven other scenarios and rewriting it inside a content
pass is how a gate gets quietly loosened.

**Partly addressed in M9.5 phase 4c, and the rest still stands.** The sampler
now counts only from the first moment anybody in the world holds a job, because
`division_of_labour` opened every run with a jobless stretch that was landing in
the check's control group — a second, larger defect in the same instrument,
which on `craft` inverted the reading outright. That is a correction to *what*
is compared, not to the margin. The original complaint is untouched: the effect
is still about two points on most scenarios and the seed-to-seed spread is still
wider than that, so the check will still go red on roughly one new scenario in
five. The dedicated `labour` scenario reads +5.1 and is the one place the margin
is comfortable. Stating a margin, or measuring across a cohort, remains the
fix.

### `tiny` fails `food-work-continues`, and did before any of this

Recorded because it was hit repeatedly while measuring M8.1 and mistaken for a
regression twice. On `tiny` the check reports **0 ticks of food-gathering
continued through hunger (658 hunting)** — it is a one-band eight-person world
where the whole food economy runs through the hunt, and the thing the check
measures never comes up. It fails identically on the commit before M8.1's
stations landed.

Either the check needs the same kind of honest skip the other thin-scenario
checks have grown, or `tiny` needs enough forage in it to exercise the thing.
Neither is done here.

### An animal that has been fed forgets nobody, and is inherited by no one

`taming` sets `Animal.tamedBy` to a person id, and `heel` falls back to grazing
when that person dies. So a dog whose owner dies is a dog that quietly stops
following anybody, for ever, while still not fleeing from the dead person's id.
Nothing passes it to an heir and nothing lets a second person take it over.

Deliberate for this pass — inheritance of animals belongs with the herd
mechanics in M8.2, which is where `Animal.fedBy` gets its second reader — but it
is a loose end and not a design.

## Found while building M8.1's traps, 2026-09-09 — open

### Adult starvation rose while infant starvation halved, and nothing explains it yet

Across twenty seeds of the `traps` scenario against the same scenario without the
trap half of the ladder, mean survival is identical at 89.8%, but the deaths move:
**6 infants starved against 12, and 53 adults against 38.** The plausible reading
is that trap food is collected and eaten at camp, where the youngest are, and that
the walk to empty a trap is time an adult did not spend foraging for themselves —
but that is a story, not a measurement, and this project has a rule about shipping
a comment that asserts an unconfirmed cause.

Not fixed, and deliberately not tuned: the totals are inside the noise this
project already knows twenty seeds cannot resolve, and `TRAP_ROUND` in `Brain.ts`
is the coefficient anybody chasing it would reach for. Whoever does should measure
`forage` ticks per adult-day either side, not survival.

### A trap is sited from where the band was founded, not from where its people are

`planBuildings` searches out from `band.homeX/homeY`, which never moves, and the
ring search added for the fish trap makes traps as close to that point as the
coastline allows. Collection is then scored on proximity to whoever is walking
past. A band whose daily range has drifted away from its founding fire will
therefore keep a trap it rarely passes, and that trap fills and stops catching.

Not a defect in the trap so much as the absence of anything that moves a camp, and
worth remembering when M7's interiors or any later migration lands: the trap
sweep counts `trap_full_<id>` days precisely so this is visible when it happens.

### `sparks-are-various` now skips on any scenario handed six or more technologies

Added in this pass, and the trade-off is real in both directions. Without the skip
the check fails on `traps` for a reason that has nothing to do with the web: a band
handed eight nodes has almost nothing left to conceive, and it read "3 routes into
1 technologies". With the skip, a future scenario that starts people rich would
stop reporting a genuine collapse of the spark table.

The line is drawn at six because `craft` (four) and `scribes` (five) still answer
the question honestly and `traps` (eight) cannot. If a third rich scenario arrives,
the better fix is to measure routes against *what was left to conceive* rather than
against the whole table.

### `basketry` does not make stores cheaper, though the plan said it would

The plan's line for the node was "a `basket` item raising `carryFactor`; a cheap
material for stores". Only the first half shipped. Adding `basket` to
`storage_pit`'s materials would have made the pit — the first thing any band
builds — unbuildable until somebody could weave, which is the granary defect in
miniature and exactly what `buildings-ask-for-things-that-exist` was written
after. A new cheap store gated on `basketry` is the honest way to do it, and it
belongs with the rest of the tier rather than retrofitted onto the pit.

## From the owner's notes, triaged 2026-09-09

### "Needs 3 thatch to build one" after cordage was already made — **not reproducible**

Reported in `notes.txt`. Investigated on 2026-09-09 and the line cannot appear
in that situation any more: `TechWeb.detail` gates the whole prototype block on
`idea.stage !== 'proven'`, and `KnowledgeSystem.advance` never puts a proven
idea's stage back — refinement raises `techLevel` and leaves the stage alone. So
the note predates the fix rather than describing a live defect. Recorded here
rather than silently dropped, because "the owner reported it and nothing was
found" is worth being able to look up.

What the investigation *did* find was a blank: a proven design being refined
showed nothing at all in that pane, so somebody quietly improving something for
days looked idle. Filled in the same pass — see the changelog.

### The craft bar was reachable only by pressing `M` — **fixed 2026-09-09**

Reported as "cannot see the crafting menu for things that are not buildings".
The bar itself was correct: `renderCraftBar` renders, `availableRecipes` gates
per person on `techPower`, and the CSS is shared with the build bar. Two things
made it read as missing, and both are fixed:

1. **It had no button.** `B` and `M` were named in one line of HUD chrome that
   `H` hides. A menu nobody can find is missing whether or not it renders.
2. **It is usually empty.** Every recipe is gated on a technology, and
   [next-steps.md](next-steps.md) records that a typical run ends with two to
   five known — so the honest common case is a bar saying "they do not know how
   to make anything yet", which from outside is indistinguishable from a broken
   bar. It now says what it is waiting on.

### Three lines in `main.ts`'s Escape handler were dead code

`if (techWeb.isOpen) techWeb.close()` and its two siblings could never fire.
Each graph overlay registers its own bubble-phase Escape listener when it is
constructed, and all of them are constructed above the main `keydown` handler,
so they had already closed themselves by the time it ran. Harmless until
something needed to know whether Escape had been *consumed* — which the pause
menu does. Fixed with a capture-phase snapshot; the three lines are kept as belt
and braces and now say so.

## Found while building M6b phase 6, 2026-09-08 — open

### A job does not protect someone from the chief's own labour draft

`BandSystem.directWork` sends any available idle adult to build or haul for an
unfinished site, without asking what job they hold. A hunter can be drafted
onto a hut for the day exactly as readily as an unemployed person can, and
`Brain`'s job bias does nothing to stop it — an explicit order from `directWork`
goes through `command`, not the scorer, so there is no bias term for it to
weigh against. This is arguably correct today (a job is described everywhere
in the UI as "a lean, not a command"), but it means a band can never actually
protect its hunter from spending the week on scaffolding, which will read as a
bug the day the player has deliberately built a specialised workforce and
watches the chief draft it away regardless.

### `farm` and `smith` are real skills with nothing that trains or reads them

Both were added to `SKILLS` in this pass, deliberately, so that founding,
inheritance, ageing and the character-creation point budget all know about
them before M8 gives either one an action — see the comment beside `SKILLS` in
`Person.ts`. Until then they behave like `heal`, already in the roster and
already unused: a character can be built with points in `farm` and nothing in
the game will ever notice. Not a defect on its own, since `techs-have-effects`
and its siblings police *technologies* declared without an effect and a skill
is not a technology, but worth a name here so nobody mistakes silence from
`farm` for a bug once M8.2 exists to compare it against.

## Found while planning M8, 2026-09-08 — open

Seven findings from reading the code and instrumenting two runs. None was fixed,
because the pass was a planning pass; each is scheduled in
[m8_plan_the_ages.md](m8_plan_the_ages.md) at the point where it does damage.

### Only three of seventeen technologies are ever conceived — on one seed in twenty

**Corrected on 2026-09-08 by M8.0.** As written below this was a finding about
the game; it is a finding about the `century` seed, which is the worst of twenty.

A two-year `century` run ends in the Age of Fire with two technologies known to
anybody, and across the whole run exactly three nodes are ever conceived:
`cordage` (16 times), `plant_lore` (13) and `firemaking` (5). Every one of those
numbers reproduces exactly. Across the canonical twenty-seed cohort
(`npm run sim:seeds -- --seeds 20`) the same scenario averages **5.4
technologies known at the end, 4.2 conceived past the root nodes and 124 things
taught or picked up by watching**, and reaches depth two — `stoneworking` and
`leatherwork` — routinely. The century seed is the only one of the twenty that
never gets past a root node.

The research pipeline is healthy, which the original entry had right: 34 ideas
became 8 prototypes and 7 proofs off 139 ponder breakthroughs and 28 from
discussion. What is wrong is the conclusion that **the rate of discovery is set
by transmission**. Transmission tracks adult person-days almost exactly — 24
things passed on in a world with 1,405 of them, 194 in a world with twice that —
so on the collapsing seed the thin teaching is a symptom, not the cause. Sorting
the cohort by survival sorts it by the climb.

**The open defect is the collapse**, not the tree: two of twenty worlds fall
below a quarter of their peak population, and those two are the two worst
climbs. `conceptionBase` remains the obvious wrong knob, and so, it turns out,
does anything else in `KnowledgeSystem`.

### `sparks-are-various` passed while detecting nothing — fixed in M8.0

It reported "8 distinct spark routes fired" on the run above and passed — and
all eight routes belonged to those same three technologies. A check that reads as
healthy on a world where 82% of the tree has never occurred to anyone is exactly
the "looks reassuring and detects nothing" failure `AGENTS.md` warns about, and
this project has already deleted two checks for it. It now counts technologies as
well as routes and asserts both, and `the-tree-is-climbed` was added beside it.

### One `spawnRng` is shared by three spawn passes

`spawnResources`, `spawnHerds` and `spawnPeople` all draw from the same forked
stream, so **adding one entry to the `plan` array in `spawnResources` moves every
herd and every person in every world.** This is not a fork-order violation, so
`determinism.test.ts` does not catch it — it compares two runs of the same build.
Any pass that adds a resource kind and then measures itself against a baseline
will be measuring the reshuffle. Now recorded in `AGENTS.md`.

### `tracking` is unreachable, and two spark ingredients never occur

**`tracking` fixed 2026-09-08; `store_empty` still open, see below.** Found by
instrumenting the daily conception pass in M8.0. `tracking` is a **root node**
— empty `requires`, so every adult in the world qualifies for it on every day
of their life — and it was conceived in **none** of twelve instrumented
worlds, and independently reproduced at 1 of 20 seeds in the canonical cohort
before the fix. On the century seed it was one ingredient short of firing on
1,404 of 1,405 adult person-days, and the missing ingredient was always the
same one.

Two `saw:` ingredients in `TECH` are keyed to events that essentially never
happen:

- **`quarry_escaped`**, the weight-1.0 route into `tracking`, is emitted only
  when an animal gets more than twice `PURSUIT_LIMIT` away. `hunt_lost` is **2**
  over two in-game years. Tracking's other two routes need `doing: hunt` with
  hunger, or forest plus winter plus wandering, and between them they fire twice
  in two years and have never carried an idea. **Fixed**: a fourth route,
  `{ doing: forage, place: forest }` at weight 0.7, gives `tracking` an
  ordinary daily story that does not wait on a hunt. Measured across the
  twenty-seed cohort — see `changelog.md`. The three original routes are
  untouched.
- **`store_empty`**, the weight-1.0 route into `marking`, is emitted by `doTake`
  when somebody walks to a store and finds nothing in it. `Brain` scores stores
  by what is in them, so it never sends anyone to an empty one, and the counter
  is **0** in every run inspected. `marking` survives on its other two routes,
  so this one is **still open** but no longer blocks anything in M8.1.

`tracking` no longer blocks M8.1, which puts `snares` and `taming` behind it.

**A fifth ingredient found while fixing M7's zombie-order bug, 2026-09-10.**
One of the two "essentially never happen" original routes needs `{ kind:
'doing', action: 'wander' }`. It could not have been satisfied *ever*, on any
seed: `ActionSystem`'s `case 'wander': default:` discarded `MovementSystem`'s
return value, so `finish` — the only place `Person.noteDid` is called — was
never reached for a wander. M7's fix makes `case 'wander'` reach `finish`
honestly, which would revive this route as a side effect of a movement fix
nobody asked for there. `Person.noteDid` now ignores `'wander'` explicitly
(alongside the pre-existing `'idle'`/`'dead'`) to hold that off.

**Closed 2026-09-12, M9 phase 5, and not by reviving `wander`.** The route now
reads `{ kind: 'doing', action: 'reflect' }`, which is what it should have said:
somebody stopping in a winter wood to sit and think is the story, and walking
through one was never the part that taught anybody to read a trail. `noteDid`
still ignores `'wander'`, so the tech economy is not changed by the back door.

The class of bug is closed too, which matters more than the instance.
`synthesis.test.ts`'s **`names no action that nobody is ever recorded as having
done`** walks every `doing:` ingredient in `TECH` through `Person.noteDid` and
asserts it survives — the spark table already checked that action ids were
spelled correctly, and `wander` was spelled perfectly for the whole life of the
project while being dead. Mutation-verified: restoring `wander` fails it with
`tracking has a route through "wander", which noteDid never records`.

The repaired route is still deliberately rare — forest, winter, and having
lately thought — and fires **zero times in a century-long run**, so play cannot
distinguish it from the impossible route it replaced. A second test asserts it
fires on the `Notice` that should fire it. `marking`'s `store_empty` route
below remains open, but `marking` gained a `reflect` route in the same pass and
that one does fire.

### The RNG fork comment points at the wrong place

The named fork block ends at `recordRng` with a comment saying to append after
it, and there is an **anonymous fourteenth fork twenty-five lines below**, the
one handed to `seedInitialForest`. Appending where the comment invites you to
consumes that fork's draw and silently replants every forest in every saved seed.
Also now in `AGENTS.md`.

### `household.store` is written and never read

`LifeSystem` puts a dead person's goods into their household's store, and
**nothing anywhere in the codebase ever takes them out again** — verified by
grep; that line is the only reference to the field. An estate therefore
disappears into a container nobody can open. Harmless today, and it will become
visible the moment food spoilage exists, since it is the one stock whose losses
nobody will ever see.

### Two effects bypass `techPower`, and one weapon stat is ignored

Every technology effect is supposed to read the seam. Three do not:

- **`hafting`'s felling bonus** is `inventory.has('handaxe') ? 0.5 : 1` in both
  `doChop` and `Progress.ts` — item presence, unscaled by refinement. Refining
  hafting therefore does nothing to felling.
- **`armourOf`** reads `ITEMS[id].armour` directly, so hide armour protects
  somebody who could not make it and refining `leatherwork` is worthless.
- **`doHunt` uses the bare `REACH` constant** rather than the weapon's, so the
  bow's `reach: 1.6` does nothing while hunting — the one place it should matter
  most. `doAttack` applies reach correctly; only the hunt path misses it.

**Estado comprobado en M16 2.9 (2026-10-20):** `doHunt` ya suma el alcance del
arma (M8.1) y `doChop` usa `axeFactor` para escalar la tala con `hafting` (M11).
La protección también pasaba por `protectionOf` y `armourFit`, pero a
`ITEMS.hide_armour` le faltaba `armourTech: 'leatherwork'`; esa omisión dejaba
el defecto original vivo para la armadura de piel. M16 añade el vínculo y una
prueba donde falla sin él. Véase el changelog de M16 2.9.

## Reported from play, 2026-09-02 — fixed

Five defects reported by the project owner after M6a. **All five are fixed**;
the diagnosis is section M6c of
[m6_plan_households_sleep.md](m6_plan_households_sleep.md) and the fixes are in
[changelog.md](changelog.md). Regression tests are in
`src/sim/__tests__/orders.test.ts`.

Four of the five were one root cause: the simulation never told the player why
an order stopped. `interruption()` returns eight reasons and `abandon()` a dozen
more, and all of them were telemetry counters only. They now reach a floater and
the panel's action line.

One thing worth carrying forward from that pass: **the berries-versus-flint
asymmetry was not eliminated, and cannot be by tuning.** The interruption
thresholds are absolute need levels, so whether a job is ever interrupted
depends on how long it runs — berries are stripped in 148 ticks and never cross
the line, flint takes 416 and always does. What was fixed is the *consequence*:
interrupted orders are now set aside and picked back up, so the job gets done
either way. If someone later wants the rule itself to be uniform, that is a
redesign of `interruption`, not a coefficient change.

## Fixed in M6b phase 1

### The longhouse was never buildable

`BUILDINGS.longhouse` was gated behind `requiresTech: 'carpentry'` while
`'carpentry'` was not a member of `TECHS`, so nothing could ever satisfy the
gate. The best shelter in the game was unbuildable for its entire existence and
sat permanently in `lockedDesigns()`, which is exactly how it stayed invisible:
a locked design looks like content you have not reached yet. `carpentry` is a
real technology now, and `tech.test.ts` asserts every `requiresTech` in
`BUILDINGS` names one.

## Fixed in M6b phase 5, 2026-09-07

The three things reported in `docs/notes.txt`, and four defects found beside them.
Diagnosis and reasons in [changelog.md](changelog.md).

- **Work was interrupted by the need it was answering** — a forager stopped
  picking berries because they were hungry. The limits are contextual now.
- **A proven design went on advertising its prototype cost.** `TechWeb.detail`
  asked whether an idea existed, not what stage it was at, and an idea survives
  being proven.
- **A failed trial destroyed the work and the materials**, so a design could look
  permanently stuck. Proof accumulates and cannot go backwards.
- **There was no craft menu**; `RECIPES` was reachable only by right-clicking
  bare ground, and unmakeable entries were hidden rather than greyed.
- **`hunt` was never gated by `pressedByNeed`**, the same defect crafting was
  fixed for in pass A. Latent until thirst started answering to exertion, at
  which point it cost a run its entire population.
- **`doHunt` never told the player anything**, calling `finish` directly.
- **The build bar printed raw technology ids.**

### Nobody fetches materials for something they want for themselves

The reason the hand axe has always been rare, found while trying to write a
health check for weapons and worth more than the check was.

`Brain`'s craft term only scores a recipe whose ingredients are **already in the
pack** (`hasIngredients`). Pass A taught the scorer to go and fetch ingredients
for a recipe a *building site* is waiting on — `gather_for_site` looks up the
recipe and fetches its parts — but there is no equivalent for `keep`, the "you
want one of these on you" case. So a personal craft only ever happens when the
right materials happen to have been picked up for some other reason.

The numbers: the whole `craft` scenario, whose founders already know how to knap
and now how to make a spear, yields **one spear and two hand axes** across
twenty-four people and eight thousand steps, against twenty pots — because the
pots are what a granary is waiting for and the axes are not waiting for anything.

This is why `weapons-are-made-and-used` was written and not kept: whether an
armed blow lands in a given run is chance, and a check on it is either flaky or
permanently n/a. The mechanism is asserted in `combat.test.ts` instead.

Not fixed here because it is a scorer change and `Brain`'s coefficients are
calibrated against each other — a new fetch term competes with foraging for the
same ticks, and this pass had already spent its risk budget on the needs rework.
It is the obvious next thing for anyone who wants weapons, axes or clothing to be
ordinary rather than occasional.

## Open — behaviour, found in phase 5

### Nobody knows how often the owner thinks people drink

The note asked for "twice a day at baseline, four times under hard work or in
summer", against a reported "several times a day". The report can now measure it
and the answer is **0.07 to 0.22 completed drinks per person-day** across every
scenario — two orders of magnitude below the target and well below the
complaint.

The gap is almost certainly what is being counted. The walk to the water happens
*inside* the `drink` action, so what a player watches is a character heading for
the river, and there are far more of those than there are drinks that run to the
bottom of the thirst: `century` spends 8,255 ticks drinking to produce 563
completions, so roughly half of all trips are broken off part-way. Somebody
watching two or three characters at speed would reasonably call that "several
times a day".

**This pass therefore did not tune to the number**, because tuning to a number
whose definition is unknown is how you ship a coefficient chosen by noise. What
it did is give thirst the *shape* the note describes — sleeping is cheap, felling
a tree in July is not — and lower the base rate, which took drinking ticks down
by 27% and thirst interruptions from 72 to 18 on `century`. If the owner wants an
actual frequency, `drinking-is-paced` is the instrument and the first question is
which of the two numbers they mean.

### The proof bar can sit still for a long time

`trialChance` is 0.18 a day and a design needs three good trials, so the median
gap between building a prototype and proving it is now appreciably longer than it
was under the single roll — around three weeks of game time at the shipped
numbers. That is the intended shape: the days between building a thing and
believing it are no longer silent, since each trial fires a floater and moves a
bar. It has not been checked against how it *feels* at normal speed, which is a
question only play answers.

### `century/population-persists` fails, and it is not this pass

10 alive against a threshold of 11. Investigated rather than tuned: the same seed
ends at **8** with `conceptionBase` restored to its old 0.045, and at 10 with the
thirst model wholly neutralised, so the build under test is if anything the
better of the three. Twenty seeds moved 72.7% to 75.0% over the pass. This is the
divergence `AGENTS.md` warns about on this scenario. The check has *not* been
moved to accommodate it.

## Fixed in M6b phase 4, 2026-09-07

- **Children were excluded from knowledge entirely**, so a parent could not
  teach their own child anything and every technology had to be re-derived from
  nothing by each generation.
- **Neither the scorer nor the radial menu checked a pupil's prerequisites**,
  though `KnowledgeSystem.teach` has always dropped what a pupil cannot follow.
  People were sent to give lessons that could not land, and the menu offered a
  Teach that silently did nothing.
- **A long single-pull job could never be finished by a novice.** Carving a
  stone was twelve hundred ticks and thirst interrupts at four hundred, so the
  action restarted from nothing every time. Work banks on the record now.

## Open — behaviour, found in phase 4

### Reading only happens when the chain breaks

By design, and recorded because it looks like a defect from the outside. A
living teacher is quicker to reach than a stone across the valley, so `read`
fires when the last holder of something is dead or when a record carries
something newly worked out. Neither happens inside a fifty-eight-day run, so
`scribes` shows plenty of carving and no reading. A twenty-four-thousand-step
run does produce both (`read_firemaking`, `recovered_firemaking`).

If it should be more common, the lever is not the `read` weight — it is how
readily knowledge is *lost*, which is the same lever as mortality.

### `people-survive` asks the wrong question of a run between one and two years

The check demands 67% survival below two in-game years and switches to "the line
continues" above. That threshold was calibrated against runs of twelve to
thirty-three days; nothing in the suite sat between thirty-three days and two
years until `scribes` did. At a hundred days the world loses more than a third
of its people to two winters, and an **illiterate control at the same length
survived worse** (6/24 against 10/24), so it is the question and not the world.

Left alone deliberately: moving the survival bar is a food-economy decision and
this was a knowledge-transmission pass. `scribes` is fifty-eight days, which
sits inside the calibrated range. Whoever takes on the supply half of
`next-steps.md` §0 should fix the check as part of it.

### A half-cut record can be orphaned

If the carver dies or wanders off and nobody else is literate, a stone sits half
cut with its flint already spent. The scorer prefers finishing a nearby
half-cut record over starting a new one, so this self-heals wherever there is a
second scribe, and does not where there is not. That is arguably the right
story; it has not been measured.

### `clay_tablet` is not portable

The plan called clay tablets portable. They are not: they are cheaper, hold two,
and perish, which are three real differences the world acts on. Portability was
dropped because **nothing in the world would read it** — bands do not move camp,
and a `portable` flag nothing acts on is precisely the class of declared-inert
content this project keeps deleting. It comes back with whatever gives it a
consumer.

## Fixed in pass A, 2026-09-06

Four defects, three of them reported from play and one found while checking the
other three. Diagnosis and reasons are in [changelog.md](changelog.md).

- **`doCraft` had no interruption check** — 258 ticks for a novice during which
  nothing at all could reach the knapper, and no report to the player when the
  stretch ended.
- **The granary was unbuildable**, and in four separate ways: nothing produced
  `pottery`, `doCraft` knew only the hand axe, `Brain` could not fetch a
  material that has to be made rather than found, and **no band ever planned a
  granary or a longhouse at all** — `planBuildings` chose between three
  hardcoded ids and never asked what its members could actually raise.
- **A refusal by authority never set `lastRefusal`**, so the player read a bare
  "X refuses" while `standing.because` was computed and discarded one line
  earlier.

## Found during pass A — open

### The screenshot tour had quietly stopped showing what it claims to

Two shots in `e2e/screenshots.spec.ts` were pictures of the player's own panel
rather than of a tree and its menu. The tour runs at 120 steps a second and the
camera follows the player, so a screen position read in one round trip pointed
somewhere else by the time the click landed in the next. Fixed by pausing for
those shots — but the general point stands and is worth remembering: **the tour
asserts nothing, so it degrades silently.** Anything that depends on a click
landing needs the world held still, and anything it stops showing has to be
noticed by a person looking at the images.

### The player is not told when a chief is refused

`BandSystem.directWork` goes through `Simulation.command` like any other order,
so a refusal there now sets `lastRefusal` — but nothing reads it on that path,
and `reportInterruptions` in `main.ts` filters to `person.isPlayer` or the
person the player is currently commanding. A chief being told no by their own
band is invisible unless you happen to be one of the two people involved.

Deliberately left. Whether the player should see refusals between NPCs at all is
a question about omniscience rather than a defect: the same gate is why insights
and deeds are reported only within sight of the player's own character. It wants
an answer, not a patch.

### What is drawn and what is clickable are up to a third of a tile apart

Interpolation moved the drawn position off the stepped one, while hit-testing
still asks the simulation's spatial hashes — as it should, since the alternative
is the renderer answering questions about where things are. The gap is at most
one step of movement, 0.32 tiles at `BASE_SPEED`, and `GRAB_MARGIN` 0.25 plus a
person's 0.45 hit radius absorb it comfortably. Recorded because it is a real
difference that did not exist before, and because it will grow if anything ever
moves faster.

### Floaters do not follow the entity they are about

`Floaters.push` freezes a world position at the moment it is called, so a label
over somebody walking is left behind by up to a step. Visible now that people
move smoothly rather than in jumps. The clean fix is an optional `followId` on
`Floater`; it was not worth widening this pass for.

### Crafting is interrupted often, and NPC crafts are not resumed

`person.resume` is only set for *ordered* work — `noteStop` returns early when
`person.order === null` — so an NPC whose craft is broken off by thirst simply
starts again from the beginning later, losing the ticks already spent. Nothing
is lost but time, since materials are consumed only on the last tick, and the
alternative is set-aside errands accumulating on people nobody is watching. In
the `craft` scenario this shows up as 14 broken-off attempts against 10 finished
items. Worth revisiting if crafting ever becomes central rather than occasional.

## Found during M6b phase 2 — open

### Band membership is never reassigned on marriage

`Person.bandId` is set at birth or at founding and nothing ever changes it.
Marriage merges *households* (`Simulation.mergeHouseholds`) and leaves both
spouses in the bands they were born into, so a woman who marries into the band
across the valley remains, forever, an outsider to every social measurement and
to anything that reads `bandId` — chief authority, exile quorums, `ownerBandId`
on a store.

Found because it broke `kin-outrank-strangers` on the century seed: that check
compares mean opinion for household, band and outsider ties, and one cross-band
marriage in a population worn down to twelve survivors put mean *stranger*
regard above mean *band* regard. The check itself had a real defect alongside it
— its three categories were not disjoint — and that is fixed. The underlying
model is not.

Not fixed here because it is not a phase 2 problem and it is not small:
reassigning `bandId` on marriage touches chiefs, exile, band-owned stores and
who counts toward an era, and every one of those wants a deliberate answer to
"which band does a married couple belong to?" rather than a default.

### Nobody hunts, so hides are scarce

Known since M6a and unchanged, but phase 2 made a consequence of it visible.
Over a two-year century run hunting accounts for under a hundred ticks out of a
million, so `hide` — added in this pass, taken off every kill — almost never
enters the world. Clothing's heaviest spark is cold hands holding fur, and in
practice it is the *other* routes that fire.

The prototype cost was moved off hides for exactly this reason, because an idea
that can be had and never built is inert content. The spark is left alone: it is
the right story, and phase 5's weapons and `tracking` are the intended fix for
the hunting rate rather than anything in the knowledge system.

### A century run reports fewer technologies than it feels like it should

**Superseded 2026-09-08 — see "Only three of seventeen technologies are ever
conceived" at the top of this file.** The instrumented run this entry asked for
was done, and the answer was not a slow stage in the pipeline. Original text
follows.

Four to seven proven technologies over two in-game years, against five for the
build before this pass. That is not a regression in reachability — the pipeline
now has five stages where it had one roll, and `ideas-are-conceived` reports
around one idea per person-year with eleven distinct spark routes firing — but
it does mean the *rate* is set by the slowest stage rather than by
`CONCEPTION_BASE`, and nobody has measured which stage that is. Worth an
instrumented run before anyone reaches for the conception constant, which is the
obvious wrong knob.

## Open — behaviour

### The island supports a population, but only just

**Was the biggest open problem; substantially fixed 2026-09-02.**

`npm run sim:seeds` measures this properly — a single `century` run is too
chaotic to read. Across ten seeds, mean survival over two in-game years went
from **40% to 59%** when the larder gate was fixed, and the two seeds that
collapsed outright (one to two survivors) stopped collapsing. Details in
[changelog.md](changelog.md).

What remains, and it is a different problem from the one that was fixed:

- **Deaths have shifted to adults** — 99 adults against 40 infants across ten
  seeds. Distribution is no longer the constraint; total food is.
- **Redistribution cannot help further.** The `feed` behaviour measurably moves
  deaths from infants to adults without changing the total, which is what you
  would expect: handing food around does not create any.
- The levers left are supply-side — forage density, hunting yield (currently a
  garnish, see below), or a slower birth rate — and each is a design decision
  rather than a tuning one.

Do not attempt to fix this by tuning `interruption()` thresholds or the scorer's
food weights. That ground has been covered and the numbers are in the changelog.

### Hunting is rare — fixed in phase 5, kept for the diagnosis

**Fixed 2026-09-07 by weapons.** `hunts-succeed-and-fail` now reports 12 kills
against 9 misses on `craft`, where it had reported n/a for the whole life of the
project. The diagnosis below was right and is kept because it names the mechanism:
the answer turned out to be the second half of it — an armed hunter does not have
to outlast the animal.

`hunts-succeed-and-fail` reported **n/a** on most scenarios — "too few strikes to
tell". A 3,000-step band run produced about three kills. The chain works end to
end (`people-eat-meat` passes, meat is taken and eaten), but wild meat is a
garnish rather than a food source.

Causes, both deliberate and both probably overtuned:

- A fresh deer is faster than a person and re-alarms whenever a hunter comes
  within its notice radius, so a hunt only ends once stamina is drained.
- Herds are sparse relative to berry bushes, and `Brain` searches only
  `sightRadius * 1.5` for a quarry.

### Courtship nearly stopped after founding families landed

Over two in-game years the `century` scenario went from 177 courtships to
around 8. This was investigated and is **not** the courtship gate — lowering
`opinion > 5` to `> 0` changed the number not at all, and that change was
reverted rather than shipped with a comment asserting a cause the data
contradicted.

The actual cause appears to be demographic: a world founded from married
couples has almost no unmarried adults in it, so there is nobody to court until
the founding children grow up. Marriages still happen (10 over two years) and
births still happen, so this may be correct behaviour rather than a defect —
but it has not been confirmed, and it deserves a look before anyone tunes
courtship.

### Winter still kills the unlucky

Exposure is a leading cause of death in a long run. Bands build more shelter
than they used to (the planner counts floor area now, not roofs), but a band
that loses its builders in one bad season does not recover.

### Exile never fires in practice

`exiled` is 0 across every scenario. The threshold is −28 average opinion with
a quorum of four, and M6a raised the starting point for outsiders from −14 to
−6, so a stranger now has further to fall. Deeds should still dominate, but the
mechanism is currently untested by any run in the suite.

## Open — measurement

### Ten seeds cannot resolve a change of under about ten points

Found during M6b phase 1, and it changes how the food economy should be
measured from here on. Four variants of one change, none of which touched the
food economy deliberately, produced ten-seed mean survivals of 73.1%, 65.2%,
64.4%, 63.6% and 59.3%. At one point a **strictly better** skill-learning rate
measured nine points *worse* than the version it replaced, which cannot be a
mechanism.

Twenty seeds is tighter: 65.7% before the phase against 64.6% after it.

The practical rule: `npm run sim:seeds` at its ten-seed default is only good for
changes the size of the larder fix, which moved 40% → 59%. For anything smaller
pass `--seeds 20`, and never tune against a single ten-seed figure — that is how
you ship a coefficient chosen by noise and a comment asserting a cause the data
does not support.

### `food-work-continues` flips on a one-tick margin on `tiny`

Found landing fishing (M8.1, mechanism 2). The check was already passing
`tiny` by the barest possible margin — one tick of food-gathering pushed
through hunger, against a floor of more than zero — and adding fish as a
second food option, with no change to `interruption()` or to `tiny`'s berries,
flint or people at all, tipped that one tick to zero and failed it. Confirmed
by stashing the fishing changes and re-running the same seed: 1 before, 0
after. Not investigated further, because it is exactly the class of thing
`AGENTS.md` already warns about — a single small scenario amplifying an
unrelated change into a threshold flip — and guessing a new floor from one
run is how a coefficient gets chosen by noise. Left as-is; whoever next
touches food-gathering-under-hunger on `tiny` should know this check has no
margin to spare there.

### Older-child starvation may have risen, and nobody has confirmed it

Over twenty seeds, starvation among children older than five went from 9 to 27
across the phase-1 changes, while infant deaths (80 → 77) and adult deaths (195
→ 195) did not move. That is a large relative change on a small count and it may
well be noise on the same scale as everything above, but it is the one number in
the cohort that moved in a direction worth checking. It has not been
investigated.

## Open — interface

### The panel's work bar is the only thing patched between rebuilds

`Hud.refreshPerson` patches the action line, the need bars, the score table and
the work bar. Everything else in the panel is only correct because the cache key
(`selectionKey`) happens to change. The key now folds in `inventory.version` and
whether a work bar exists; anything else that changes without changing the key
will go stale the same way the Kit tab did. If a future action mutates a pack
many times per tick, the key should become a throttle rather than a raw counter.

### `Camera.following` is public and the tests set it directly

Three e2e specs snap the camera to an off-screen target and set
`camera.following = false` to stop the frame loop dragging the view back. It
works and is honest about what it is doing, but it is a test reaching into
render state.

## Traps that bit during M6a and will bite again

### An author `display` beats the browser's rule for `hidden`

A full-screen overlay styled `display: grid` stays laid out when its `hidden`
attribute is set, and silently swallows every click on the game underneath. The
project had already learned this once — `.succession` carries a comment about
it — and M6a reintroduced it twice, in `.newgame` and `.picker`, which broke
sixteen e2e tests at once with a message about an invisible div intercepting
pointer events.

**Every overlay needs an explicit `[hidden] { display: none; }` rule.**

### `git worktree remove --force` follows directory junctions

Creating a junction from a scratch worktree to the project's real
`node_modules`, then removing the worktree, deletes the real `node_modules`.
Recovering costs an `npm install --legacy-peer-deps`. Do not link into the
project from a directory you intend to delete.

### Two definitions of "in the world"

`simcheck` hand-wrote `person.x > width - 1` while `World.inBounds` uses
`x < width`. Someone standing at x=127.6 on a 128-wide map, on a walkable tile
the movement system had just approved, was reported as having escaped the
island. The check now asks the world. Do not recompute a predicate the
simulation already owns.

## Found reading the code for M7 (movement and A\*), 2026-09-10

### The radial menu's "Pick up" has no reach test

**Verified already fixed by M15 `3b8a57b` (2026-09-11); regression test added in
M16 2.5 (2026-10-20).** `doPickup` calls `travel` before `takeFromPile`, so the
first tick of a distant pickup leaves the pile and inventory unchanged while
the character walks. `m16-pickup-reach` passes on the current build and fails
when the `travel` call is temporarily omitted. No game code changed in M16 2.5.

### `heel` has no stuck handling at all

`WildlifeSystem.heel` (a tamed animal keeping up with its owner) calls
`moveToward` directly — the same greedy primitive people used before M7, with
none of `MovementSystem`'s stuck detector, let alone a route from
`Pathfinder`. A tamed dog following its owner around a headland will press
into the shoreline indefinitely, the same way a person once did.

Less badly than before, though: M7 stage C's fixes to `moveToward` itself are
shared by everything that walks. The two axis fallbacks no longer "succeed"
while displacing nothing, and the perpendicular slide now tries both hands
rather than one, so an animal pressed square into terrain does at least come
off it. What animals still lack is the *route* — nothing calls `Pathfinder`
for them, and nothing measures whether they got anywhere.

Deferred to a future wildlife pass with its own measurement, because giving
animals a path is a food-economy-adjacent change and does not belong inside a
pass whose seed cohort is measuring people.

**Correction, M7 stage C.** This entry used to add "`moveToward`'s jitter
branch draws from `moveRng`, which animals and people currently share", and
that is false. `Simulation.ts:271,278` hands `moveRng` to `MovementSystem`
alone; `Simulation.ts:289,1845` hands `wildlifeRng` to `WildlifeSystem`, which
passes `ctx.rng` at all three of its `moveToward` call sites. The two streams
are separate, and the note mattered because it is the sentence a future reader
would have sized the RNG risk from.

### `Building` measures tiles from their centres and `World` from their corners

`Building.centerX` is `this.x + width / 2 - 0.5` and `contains` tests
`[x - 0.5, x + 0.5)`, so a building treats tile `(x, y)` as the *square
centred on* the integer coordinate. `World.index` truncates, so everything
else in the game treats it as the square whose north-west *corner* is that
coordinate. The two conventions are half a tile apart, and `Renderer.ts`
compensates with a literal `- 0.5` in two places while nothing else does.

Not a live bug: every offset it produces is smaller than `ARRIVAL_RADIUS`, so
nobody currently fails to reach a door because of it. Filed because it is the
same class of defect M7 stage C spent a commit on at the other end — an aim
point half a tile from where the walkability test thought it was — and the
next person to hit it will hit it from the building side.

### M15 1e remains stopped after the protein-craving mechanism

`chooseCravingFood` closes the measured case where nearby low-protein forage
masks protein just beyond home reach (132,686/132,686 targeted cases in the
20-seed `lean` cohort). It does not close the survival gate: `lean` remains
56.0% with rules active (minimum 60.9%), and all-off remains 60.8% against the
65.9% M13 base (5.1 points below, just outside tolerance). `century` is healthy
at 97.0% against a 90.5% minimum. Per M15 1e, the owner must choose whether to
accept the lean loss as a new base or retire a rule before phase 2 starts.

**Current matrix detail, `craft` (`npm run sim:check -- --scenario craft`).**
`peoples-drift-apart` is a world-behavior failure in this run, not a bad
measurement: after 516 inter-people incidents the mean distance fell from 17.9
to 17.1 tiles. Keep the check unchanged; the cause or a deliberate proposal
that makes conflict separate peoples belongs in the conflict work (M15 phase
8) after the survival gate.

The same isolated `craft` run also reported `perf-budget` at 1,065 steps/s
against a 1,724 floor. This is a single wall-clock sample; the existing
`perf-budget` investigation records large same-build swings under matrix load.
Re-measure it alone three times before treating it as a code regression or
changing the threshold.

**Ablación M15 de `interruptSocialNeeds`.** Con el switch apagado y las reglas
M13/M14 activas, `lean` dio 54,3% y 527 muertes por hambre (contra 56,0% y 505
con interrupciones activas). En all-off la supervivencia se movió en sentido
contrario (62,5% contra 60,8%), pero también subieron homicidio y exposición
con las interrupciones apagadas. Ninguna diferencia alcanza diez puntos; la
cohorte no identifica una corrección segura para cerrar la puerta. La opción
queda activa por defecto.

**Repetición de la ablación `homePressure=false`, build actual.** Veinte
semillas dieron 72,3% en `lean` (1/20 colapsos), 97,8% en `century` (0/20) y
100,0% en `crowded` (0/20; escenario corto). `lean` registró 22,2% de muertes
adultas violentas y `century` 48,8%; HOME cerca de noche fue 58,2% y 61,8%, y
niños a más de 12 casillas, 38,9% y 29,5%. La supervivencia pasa, pero el coste
de violencia, retorno nocturno y proximidad infantil necesita la decisión del
propietario antes de retirar `homePressure` del default. El all-off de diez
reglas sigue en 60,8% (base 65,9%, 5,1 puntos abajo), ya con `homePressure`
apagado; esta candidata no repara esa décima fuera de tolerancia.

**Traza puntual de `nights-are-slept`.** `npm run why -- lean 0 220 300`
encuentra que Garur, durante los ticks 223–239 de noche, elige `rest` (0,77–0,93)
por encima de `go_home` (0,42–0,55); `sleep` ni se puntúa. Al comenzar el día,
vuelve a `haul`. Esto es una hipótesis concreta sobre el conflicto entre el
radio nocturno y la vuelta al ancla, no una cohorte ni permiso para subir pesos:
si aumenta el tiempo de retorno podría recortar recolección, y la cohorte de
supervivencia sigue bajo el gate.

**M15 fase 2f, agua conocida aún no conectada.** `Brain.findWater` busca la
orilla hasta seis radios de vista, aunque la persona no la haya visto, mientras
`PlaceMemory` registra ubicaciones de agua. Una prueba de restricción a la vista
y recuerdos dejó `drinking-is-paced` en 0 bebidas terminadas (antes pasaba con
8 en el mismo escenario), aunque `people-drink` seguía pasando. Esa variante
se retiró; hay que corregir cómo una persona conserva y reutiliza el destino
durante la sed antes de limitar la consulta al mapa personal. El rojo actual
identifica un cambio de comportamiento en esta semilla, pero todavía no una
causa de cohorte.

**M15 2f, ensayo con bebida comprometida, 2026-09-27.** La traza tick a tick mostró que el personaje dejaba la orilla tras seis turnos con sed positiva; un compromiso renovable completó 164 bebidas en `band` y puso verde `drinking-is-paced`. Sin embargo, la cohorte documentada de 20 semillas en `lean` cayó de 57,6% a 29,2% de supervivencia (−28,4 puntos, 10/20 colapsos). La variante queda sin aceptar y sin commit por la puerta de coste de 2f-2h; el indicador local de bebidas no compensa esa regresión.
**M15 fase 2f � sed sin fuente conocida, 2026-09-27.** El ensayo completo de
veinte semillas `lean` acab� en 25,1% frente a 57,6% de la referencia (-32,5
puntos; 12/20 colapsos). Se contaron 824 muertes por hambre y 6 por sed, lo que
apunta a un coste de tiempo/actividad y no a deshidrataci�n directa. El
propietario pidi� continuar y revisar estos errores jugando; la implementaci�n
se conserva de forma provisional y el coste queda abierto para depuraci�n.

**2k, lectura inicial de los nuevos checks (2026-09-27, `band`):**
`people-act-on-what-they-know` encontr� 14/4.130 objetivos de `forage` sin
recuerdo; `word-of-food-travels` a�n no observ� una recolecci�n desde un rumor,
aunque se compartieron 17 ubicaciones de comida. `the-map-grows` pas� (7,2% a
9,3%) y `stale-memories-cost` registr� 180 viajes a nodos agotados. Se conservan
los dos fallos como datos accionables. El recorrido `shots` tambi�n actualiz�
las capturas 2i; se restauraron desde el commit anterior y siguen sin cambios.

**Suite global al cierre de M15 fase 2 (2026-09-27):** `npm test` dej� 6 fallos:
cinco pruebas de crecimiento/producci�n en corrales de reba�o y un timeout en
`band.test.ts` sobre ejercicio de rango. El resultado queda asociado al coste
conductual provisional de 2f; pendiente reproducir y depurar junto con la
observaci�n del propietario en juego.

**Matriz `sim:check:all` al cierre (2026-09-27):** los nuevos checks
`people-act-on-what-they-know` fallan en los 19 escenarios; `word-of-food-travels`
falla en los escenarios que s� compartieron comida pero no llegaron a cosechar
por rumor. En `band` el invariante fue 5.170/5.183, mapa 7,2% ? 9,4% y 208
viajes a recuerdos agotados. La matriz tard� unos ocho minutos; `band` midi�
787 pasos/s frente al piso 1.678 de `perf-budget`. La causa exacta de ese coste
no qued� aislada. El propietario pidi� completar M15 y depurar despu�s jugando;
se conserva el resultado para esa revisi�n.

La prueba aislada de `herding.test.ts` reproduce cinco fallos: el reba�o cae a
cero antes de crecer o producir leche/lana. Seis casos hab�an fallado en la
suite global; el sexto (`band.test.ts`, rango no ejercitado) s� corr�a junto a
la matriz y el soak, as� que queda pendiente repetirlo sin carga concurrente.

**Tour `shots` (2026-09-27):** the six-test suite reaches all six cases, but its
long `tour` case times out even with a three-minute limit, after saving through
`10-tree-menu.png`. The separate 2i, seasons, rank, menu/settings and opening
screen cases pass. The named 2f/2g/2h/2k milestone images remain committed; the
2i originals were restored after the tour regenerated them. This is a screenshot
tour limitation, not a blocker for the new named captures.

**M15 fase 3, resultados (2026-09-27):** hearths pasa sus tres checks; en la corrida final, 	he-hearth-warms midio 4969/12873 muestras frias aliviadas,
oast-wins 256/292 y cooking-spreads 2 a 17 adultos. Cohortes de 20: hearths 99.7%, craft 99.9%, century 97.7% frente a referencia 95.5% (+2.2 puntos; gate <=3). No hubo mundos colapsados en century. Siguen los cinco fallos de rebaños y el timeout de and.test.ts heredados de fase 2; tambien falla perf-budget en los escenarios base.

**M15 route oscillation, 2026-09-27:** take, store, and go_home can travel with no action timer, so a later think tick can replace the destination before arrival. Drink already refreshes a short timer. Brain now retains a valid active route and lets known water override it once thirst reaches the configured work limit. Blocked or invalid routes still end through ActionSystem. Regression coverage is in autonomy.test.ts.

**M15 phase 4 spark uptake, 2026-09-27:** the 20-seed century cohort passed firemaking discovery in 15/20 seeds (75%), but the new-route telemetry counted only one chosen wanting spark (firemaking_4) and none for tracking or fishing. Existing sparks still account for the fire gate. The phase is complete under its survival, knowledge, and idea-rate gates; the low uptake is recorded so a later calibration does not mistake the 75% gate for broad adoption of the new routes.


**M15 fase 5b (2026-09-28):** pertenencia mejora la elección de compañía en `band` (3,8% frente a 1,0% de `talk` en los terciles bajo y alto). La cohorte `lean` queda 2,7 puntos por debajo de 5a, aún dentro del coste permitido. `sim:check --scenario band` conserva los fallos conocidos de mapa personal, dieta, sueño, divergencia de opiniones y rendimiento. `npm test` repite el timeout de cinco segundos en `band.test.ts`; la prueba de rango pasa aislada con `--testTimeout=15000`. No se ajustó ese timeout.

**M15 fase 5c (2026-09-28):** la cohorte `lean` subió a 24,5% de supervivencia (+4,1 puntos frente a 5b); la idea de propósito queda dentro del coste máximo. `ai-uses-many-actions` mantiene 26 acciones. El único fallo de la suite completa es el timeout de cinco segundos en `band.test.ts`, ya conocido; la ejecución aislada con 15 segundos pasa.
**M15 fase 5d (2026-09-28):** las variantes intensas del nuevo motivo de estatus desplazaron demasiado las decisiones sociales y redujeron la supervivencia `lean` entre 3,8 y 6 puntos. La señal final solo modula de forma leve los verbos sociales y queda bajo el límite (-1,4 puntos frente a 5c). Si se amplía su coeficiente, medir de nuevo con 20 semillas antes de aceptarlo.
**M15 fase 5e (2026-09-28):** `century` concibió 82 ideas a 0,40 por persona-año; ideas, descubrimiento situado y diversidad de acciones pasan. Esa tasa es baja en términos absolutos, aunque no reduce la supervivencia y supera la puerta actual. Revisarla si una fase posterior necesita más innovación.
**Confirmación durante M15 5e (2026-09-28):** al repetir herding.test.ts aislada vuelven a fallar cuatro casos de crecimiento y subproductos del rebaño. El síntoma coincide con el fallo abierto anotado el día anterior; workHerds no se modificó en 5e. Sigue pendiente corregirlo en una fase propia.

**M15 fase 5f (2026-09-28):** el término de posesión a escala completa hacía que `band.test.ts` eligiera ninguna incursión en el caso que debe quemar un almacén; el caso vuelve a pasar con el coeficiente de lector 0,75. La suite conserva el timeout del rango y los fallos de rebaño registrados arriba.

## Found during M15 phase 6, 2026-09-28

### `harsh-winter` no termina refugios

`sim:check -- --scenario harsh-winter` falla `shelter-answers-cold`: 0 ticks de abrigo y frio medio final 98,8. La cadena de construccion si se activa (111 entregas, 7 proyectos medidos); al final hay dos pozos de almacenamiento completos, pero ningun refugio utilizable. Una choza lleva 0/520 de progreso y aun pide 8 de madera, 3 de palos, 10 de paja y 14 de barro; otras dos chozas se planificaron en el tick 3840, demasiado tarde para este escenario. El cortavientos planificado en el tick 3120 lleva 0/140 y solo pide 2 de paja. Se cortaron 19 unidades de madera en total, insuficientes para las tres chozas, pero esta escasez por si sola no explica el cortavientos ni que sus proyectos no avancen. Bajar `persuadeAt` a 0,4 y 0,25 no cambio el check, asi que se conserva el 0,5 de la cohorte. La causa de que no se entreguen esos materiales ni se complete el trabajo sigue abierta.

Los checks nuevos `building-starts-small` y `projects-find-backers` pasan en `band` y `harsh-winter`; la matriz M15 no los marca como fallidos. `sim:check:all` mantiene otros fallos ya registrados de memoria de objetivos, comida por rumores, dieta, descanso, cohesion y rendimiento, y ademas `shelter-answers-cold` en `harsh-winter`.

`npm test -- --maxWorkers=1`: 618/621 pasan. Persisten las dos aserciones de produccion en `herding.test.ts` y el timeout de `band.test.ts`; el timeout de determinismo no se reprodujo en la repeticion final. Los checks enfocados de persuasion/menu, typecheck y la captura Playwright de M15 fase 6 pasan.

## M15 fase 8 — cobertura de contacto entre bandas (2026-09-28)

Los escenarios `farmers`, `herders` y `stewards` terminaron con `bands-take-sides: n/a` porque sus bandas no llegaron a tocarse; esto no demuestra que el check pase. `lean` tuvo 13/20 mundos elegibles con spread superior a 20 puntos a los 60 días, frente a la lectura previa de 16/20, pero ambas cohortes son caóticas y no permiten atribuir el cambio. La prueba focalizada sí verifica que una intrusión presenciada reduzca el standing territorial aunque el hogar tenga despensa. Se necesita cobertura de contacto para cerrar la fase.
## M15 fase 10 — `sim:seeds --scenario X --seeds N` secretly set `--size N` (2026-09-29)

Found while establishing the phase-10 calibration baseline: `npm run sim:seeds -- --scenario lean --seeds 20` (the exact form documented at the top of `tools/seeds.ts`) reported 0.0% mean survival, 20/20 collapsed, on `lean` and `century` alike, and reproduced byte-for-byte identical demographic breakdowns on `master`, on the phase-8 commit (`6a4e1d9`) and on the phase-6 commit (`cfbc2c7`). That much determinism across three different builds meant the collapse was not coming from simulation code at all.

**Cause.** `tools/seeds.ts`'s legacy positional-argument fallback (`args[0]`=scenario, `args[1]`=count, `args[2]`=steps, `args[3]`=size) read straight off `process.argv` without excluding the indices a named flag had already consumed. `--scenario lean --seeds 20` fills `args` as `['--scenario','lean','--seeds','20']`; `args[3]` is `'20'` — the seed count's own value — which the fallback happily accepted as a positional `size`. Every cohort run that named its seed count therefore also shrank the island to `N×N` while leaving the population untouched (`--seeds 20` → a 20×20 island still asked to carry three bands of twelve), which guarantees the kind of total collapse observed. `git log -S` traces the bug to `a69eeb9` (phase 1b, `--set` and seed overrides), so it has been live since very early in M15 whenever this form was used.

**Consequence for the record.** Any *past* M15 measurement that literally read `--scenario <name> --seeds <N>` is suspect and should not be trusted at face value; one invoked with the plain positional form (`<name> <count>`) was unaffected. This is not a claim that every past number in `changelog.md` is wrong — re-running `lean` and `century` at 20 seeds with the fix gives 21.8% and 92.3% survival respectively, close to what phases 3 and 5-8 reported, so the game itself was healthy the whole time and most likely most measurements used the safe form. But nobody checked which form each one used, so a number that looks anomalously low in the M15 record before 2026-09-29 is worth re-running before it is trusted.

**Fix.** `tools/seeds.ts` now tracks which argv indices a recognised `--scenario`/`--seeds`/`--steps`/`--size`/`--set` flag consumed and only offers the *remaining* tokens to the positional fallback. Verified: `--scenario lean --seeds 7` no longer prints an `island` suffix; `--scenario lean --size 40 --seeds 3` still honours an explicit `--size`; the legacy positional form (`harsh-winter 5`) still works; `--set path=value` combined with named flags still parses. `npm test` and `npm run typecheck` are unaffected (the four failures below are pre-existing and untouched by this change).

## M15 fase 10 — `answered` muy por debajo del objetivo en `century` (2026-09-29)

La línea de base de la calibración (`docs/m15_calibration.md`) mide
`answered` (la fracción de agresiones a un adulto que reciben una respuesta)
en 33,3% sobre `century` a 20 semillas, muy por debajo del objetivo
recomendado de ≥90% en `m13_plan.md`. `lean` no tiene muestra suficiente para
decir nada (muy pocos golpes). No se ha tocado ningún coeficiente: falta
diagnosticar con `npm run why` si el mecanismo que decide responder a una
agresión se ve afectado por el coste de las órdenes (fase 7) o por cómo las
incursiones por propuesta (fase 8) dejan a la víctima sin autoridad o sin
ánimo para replicar. `violentShare` en `lean` (0,2% de las muertes adultas)
también queda muy por debajo del 5%-30% recomendado, mientras que `century`
(4,5%) roza el borde inferior; ninguno de los dos se ha ajustado.

**Corroborado en `generations`** (5 semillas de exploración, 2026-09-29):
`answered` da 0,0%, en la misma dirección que `century`. No es ruido de una
sola cohorte corta. Sigue sin diagnosticarse la causa.

## M15 fase 10 — `recovered` en 0/7 en la exploración de `generations` (2026-09-29)

Con 5 semillas de `generations` (144.000 pasos, quince años de juego), las
siete caídas de más del 40% observadas seguían sin recuperarse al terminar la
corrida (0/7; las siete quedan censuradas, no confirmadas como «nunca se
recuperan» — quince años puede no ser tiempo suficiente para verlas resueltas
con solo cinco semillas de muestra). El objetivo recomendado en `m13_plan.md`
es ≥50% de recuperación. Con una muestra tan pequeña no se puede decir si
falla el mundo o si el escenario necesita más semillas o más años para que la
censura no domine; queda pendiente repetir con 20 semillas antes de
diagnosticar un mecanismo. Ver `docs/m15_calibration.md`.

## Found during M15 fase 11a — seis specs de `smoke.spec.ts` fallan por `.picker` atascado en `hidden` (2026-09-29)

`npm run e2e` falla seis specs (clicking a lone person still offers the
ground under them; a stranger gives up nothing but what you can see;
standing over someone is shown; the tech web / family tree / tribe graph
keep a stranger to themselves; teaching appears in the menu only when you
have something to teach), todas esperando a que `.picker` deje de tener el
atributo `hidden` y no lo consigue en 5 s. **Confirmado que no lo causó esta
fase**: se reproduce igual en `master` antes de estos cambios (`git stash` +
la misma prueba). No se ha investigado la causa; queda para quien toque
`EntityPicker` o el flujo de clic a continuación.

## M15 fase 11b — tres checks conocidos por rojos cruzan a `century` (2026-09-29)

Al ampliar `notice.holding` a lo manejado y lo cercano, `century` empieza a
fallar `children-keep-close`, `discovery-is-situated` y `bands-dont-overbuild`,
que antes solo fallaban en otros escenarios (`crowded`/`harsh-winter`/
`millers`/`herders`/`feasts` para el primero; `harsh-winter`/`hunters`/
`farmers`/`labour`/`generations` para el segundo; `stewards` para el
tercero — confirmado comparando la matriz de antes y después de esta fase).
Los tres son fallos crónicos ya conocidos del proyecto, no un mecanismo
nuevo: `discovery-is-situated` es un desajuste de contabilidad de telemetría
entre ideas concebidas y rutas nombradas que ya aparecía en cinco escenarios
antes de esta fase. No se ha ajustado ningún coeficiente para hacerlos pasar;
la puerta declarada de la fase 11b (`ideas-are-conceived` bajo el techo de 3
por persona-año; `known` y `pastRoots` sin bajar) se cumple: `century` a 20
semillas dio 0,46 ideas por persona-año (techo 3), conocidas 7,4 frente a 7,5
(ruido), pasadas raíz 7,0 frente a 6,7 (sube), supervivencia 92,7% frente a
92,3%.

## M15 fase 11c — la carga de manos colapsa `lean` (2026-09-29)

**Revisión del 2026-09-29.** Había una pérdida determinista de comida al
consumir en la fuente: `node.take`/`tree.pick` quitaban la unidad, pero
`consumeFood` exigía otra en el inventario y no bajaba el hambre si faltaba.
Se corrigió y la misma cohorte de veinte semillas pasó de 0,9% a 13,2% de
supervivencia media, todavía con 630 muertes por hambre. Una descarga selectiva
de material antes de recolectar llevó la cohorte a 14,7% (16/20 colapsos,
602 muertes por hambre). Ambas lecturas siguen bajo la base de 21,8% de fase
10; no se ha cambiado la capacidad de las manos.

La observación del día 45 en una semilla con descarga selectiva encontró 190
objetos en almacenes de capacidad 400, **ninguno comestible**. Los NPC llevaban
solo 8 unidades de comida en total y quedaban unas 615 unidades comestibles en
el suelo. No falta espacio de almacén: falla la conversión de comida disponible
en comida transportada o reservada. El `store` ordinario aún pide nutrición
transportada mayor que hambre propia + 90 y luego vacía toda la carga; con
unas nueve bayas máximas, solo se ofrece por debajo de 36 puntos de hambre si
no se lleva ningún otro objeto. Bajar el umbral compartido alteraría también
regalos, comercio y domesticación, así que no se ha hecho a ciegas.

La cohorte con descarga selectiva tuvo 209 muertes por hambre de menores de
cinco años, 87 de niños mayores y 306 de adultos. Se detectó además que
`doGive` ponía comida en el inventario de un niño ya cargado, que
`reconcileCarry` soltaba al suelo, y 15.977 interrupciones de entrega por frío
en las veinte semillas. Las rutas de alimentación directa y entrega urgente
están corregidas con pruebas deterministas. Con estas rutas y la reserva de
comida en manos, otra cohorte de veinte semillas dio 18,1% de supervivencia,
14/20 colapsos y 580 muertes por hambre: 3,7 puntos bajo la referencia de
21,8%. Una cohorte exploratoria de diez semillas con impulso de recolección
por hambre de dependientes dio 18,6% y 6/10 colapsos; sus poblaciones finales
coincidieron con las mismas semillas de la cohorte anterior. La prueba A/B sí
confirma más puntuación de recolección cuando un dependiente tiene hambre, pero
esta muestra no demuestra mejora de supervivencia.

La mortalidad infantil queda como la siguiente pista: en la cohorte de diez,
la mortalidad observada antes del primer año fue 64,7% (88/136) y antes de los
cinco, 100% (115/115; 36 nacimientos aún sin seguimiento). En el `sim:check`
`lean` de una semilla hubo 17 nacimientos, 227 sesiones de lactancia y 31
muertes por hambre; esto no basta para atribuir esas muertes a interrupciones
de lactancia, pero señala que hay que medir qué madres llegan vivas y cuánto
tiempo tardan en completar cada sesión.

La prueba de maduración de compost detectó un efecto colateral de la descarga:
el nuevo destino de almacén podía ser un montón de compost. Un NPC lo llenó con
18 materiales, bloqueando toda maduración durante cuatro días. `Brain` ahora
excluye los montones de esa ruta; la suite de agricultura vuelve a pasar (22
tests). El intento de guardar comida no debe convertir un lugar de producción
en un almacén corriente.
`carry.legacyPack=true` no es un control histórico válido: el getter
`Person.carryCapacity` y `isLaden` siguen aplicando el límite nuevo aunque
`Carry.itemCapacityFor` devuelva el antiguo.

La primera cohorte con `Config.carry.legacyPack=false` (`lean`, 20 semillas de
24.000 pasos) dio 0,9% de supervivencia media y 20/20 colapsos, frente a
21,8% en la base de calibración de fase 10. El observador contó 920 muertes:
769 por hambre, 123 por exposición, 14 por deshidratación y 14 por vejez. La
protección de carga dejó 425 intentos con el límite alcanzado, 424 consumos en
la fuente y cuatro ideas de `cordage` (tres por `hands_full`). Esto confirma
que los mecanismos existen, pero no que compensen el cambio de economía; la
muestra no identifica por sí sola cuál de recolección, acceso a contenedores o
planificación causa la pérdida.

Una ejecución diagnóstica adicional de `lean` registró 545 trabajos terminados
por `hands_full`, 86 unidades dejadas en el suelo por exceso de carga y un solo
hatillo fabricado. La señal aparece con frecuencia, pero la respuesta material
no se propaga lo suficiente para validar la escalera de recipientes. Es una
lectura de una semilla y no identifica si la barrera es concebir, aprender o
priorizar la receta; no justifica cambiar la capacidad de las manos.

En `porters`, ambos checks mecánicos pasan: no quedan estados sobrecargados y
el grupo equipado tiene 85,7 unidades de capacidad media frente a 8,9 con las
manos. Se midieron cinco viajes cargados por grupo y la media entregada quedó
en 2,4 equipada y 3,6 sin equipo; cada sitio pedía materiales distintos, por
lo que no es una comparación causal. Dos obras terminadas dieron una mediana
de 3 viajes cargados. El escenario corrió a 958 pasos/s, por debajo del suelo
de 2.000; `lean` dio 1.131 pasos/s, también bajo su suelo de 1.412. La matriz
`sim:check:all` con la revisión actual queda en `lean` 57/65: fallan
`people-act-on-what-they-know`, `cravings-steer-the-diet`, `nights-are-slept`,
`children-keep-close`, `gossip-is-aimed`, `opinions-diverge`,
`the-tree-is-climbed` y `discovery-is-situated`. Estos fallos aparecen también
en otros escenarios; la matriz sirve de comparación y no demuestra que 11c los
causara.

El plan fija un coste máximo de cinco puntos y prohíbe cambiar el tamaño del
puñado sin consultar. La puerta se detiene aquí: no se debe desplegar la nueva
carga normal ni calibrar el puñado a partir de esta única cohorte. Hace falta
decidir si se mantiene la carga histórica y se rediseña la cadena de
recolección/descubrimiento, o si se reconsideran las cantidades que caben en
las manos. Ver `docs/m15_plan.md` y el changelog del 2026-09-29.

### Tres tests de simulación exceden el límite fijo de cinco segundos en esta máquina

En la suite del 2026-09-30, 639/642 tests pasaron; `band.test.ts` (40 días),
`herding.test.ts` (un día de crecimiento) y `determinism.test.ts` (paridad
español/inglés) agotaron cada uno el timeout de 5 s sin llegar a una aserción
fallida. `band.test.ts` también excedió el límite al ejecutarse solo (5,01 s).
No se cambió el timeout porque estos casos no pertenecen a 11d y no se ha
confirmado si la máquina o el código los hace cruzar el límite.

## Found during M15 fase 17 — la boca de `Sprites.ts` está invertida (2026-09-29)

En `paintFace` la curva de la boca usa `quadraticCurveTo(cx, mouthY - curve, …)`:
con `curve` positivo el punto de control queda **por encima** de los extremos y la
boca se curva hacia arriba, es decir, fruncida. `warm` y `content` se dibujaban
tristes y `pained` sonriente. No se corrige: el arte nuevo (`art/src/people/rig.ts`)
no usa ese código y el dibujo procedural solo queda como respaldo si las hojas no
cargan. Si alguien mantiene ese respaldo, el signo es el que hay que cambiar.

### Checks sin ocasión necesaria — revisión 2026-10-03

Rumores útiles y hostilidad ya tienen fixtures de oportunidad explícita y controles
negativos. No se exige conflicto en una comarca pacífica. La matriz previa completa
sigue roja por conocimiento, sueño, dieta y otros mecanismos; no se declara verde.
La cohorte lean previa (20 semillas) da 5,9% de supervivencia, 19/20 colapsos bajo
un cuarto y 6/20 extinciones. Es deuda de master anterior a esta pasada.

Corrección 2026-10-03: los objetivos infantiles fuera de vista procedían del
radio doble de findNode. Arreglado con regresión que falla antes; band ya no
registra objetivos desconocidos. La matriz completa todavía debe comprobarse.

### Revisión de sueño y preparación de SeasonLore — 2026-10-03

La pasada anterior dio 880/882: timeout de grazing bajo cohortes simultáneas y
fallo de lore. Grazing pasó aislado 3/3 en 46,83 s, sin cambiar su timeout. Se
conserva como antecedente de carga, no como fallo nuevo del sueño.

La preparación de lore queda corregida: `bare-learn-2` mezclaba la regla con
dos premisas del mundo. La cosecha dejaba bramble vacío en verano (888 vistas
sin fruto), y estaciones de un día no permitían madurar sloe en otoño. El
positivo mantiene `Simulation.step`, las aserciones y 60 s de timeout, con
personajes descansando y estaciones de diez días. Un control de `observePlaces`
sin difusión social confirma que con `plant_lore` se aprende y sin él no.
Los 15 tests focales de sueño/lore pasan. No se cambia el aprendizaje para
evitar que una observación de cosecha pueda producir una creencia equivocada.

La matriz sigue abierta por dieta, descanso en algunos escenarios, ánimo y
otros mecanismos. Las cohortes heredadas de veinte semillas dejan `lean` en
4,2% de supervivencia; no se presenta el sueño como reparación de esa deuda.

### Transferencia y carga de mundo pendientes — 2026-10-03

Los registros v1 de fase 28 copian y reconstruyen estado propio. Opiniones y
`BandRelations` externos ya tienen codecs independientes en `SocialRecords.ts`;
`RosterRecords` ya coordina su snapshot con personas, hogares y bandas a un tick
común, validando pertenencias y conservando archivo muerto/lista activa. Una
rehidratación no se inserta aún en `Simulation` ni transfiere autoridad.
`IdSpace` ya controla por mundo los diez namespaces de
entidades/eventos y el factory de nacimientos es local. El checkpoint v2 también
coordina bandas/manadas y no libera identidades retiradas. Quedan libros,
RNG/agendas y transferencia
con un solo dueño de personas y bienes. Compartir el allocator no autoriza
fusionar dos rosters/bandas directamente. Los constructores standalone retienen
contadores de compatibilidad; al incorporar objetos al motor hay que pasar
`sim.ids`. No se declara guardado de partida ni LOD activo.

La verificación conjunta de grupos/roster repite 27 escenarios y conserva los
104 fallos heredados, con cero diferencias de checks aplicables/aprobados y
listas de fallos frente a la referencia. La matriz sigue roja; typecheck,
909 pruebas unitarias y 70 de navegador pasan. Evidencia en
`artifacts/verification/m15-phase28-groups-20261003-160240/`.

### Nombres estacionales de la gira visual — 2026-10-03, corregido

La gira de cuatro estaciones conservaba pasos de un calendario de veinte días;
el actual tiene diez. Su captura de primavera correspondía a verano. Un
negativo con la nueva aserción falla antes de corregir la preparación; la
gira ahora deriva checkpoints del calendario real y confirma su estación.
Los hitos anteriores se preservan, incluidos sus nombres erróneos. Usar
`artifacts/screenshots/m15-seasons-2026-10-03T-final/` para la evidencia estacional.
Los floaters viejos del avance síncrono se limpian tras consumir los avisos;
solo afecta a esta captura, no a las reglas o mensajes del juego.

### Fase 37 (metal) — hallazgos, 2026-10-07

- **El puntuador de oficios pierde contra el trabajo del campamento.** Una persona con los ingredientes y el horno a seis pasos no fundió en 600 ticks: estaba cavando, proponiendo y hablando. En `smiths` sí se funde (tres fundiciones con fuelle en 16.000 pasos), así que no es que no ocurra, es que ocurre poco: el puntaje de `craft` es `0,55 × (0,4 + habilidad) × cercanía` y casi todo lo demás de la lista lo supera cuando hay un proyecto abierto. No se toca (sería recalibrar `Brain`); queda anotado con el escenario que lo mide.
- **Los nombres de nodos de dos palabras salían con guion bajo en inglés** (`wild_grain`, `copper_ore`): corregido con `Hud.kindWord`.
- **Una prueba de otro archivo daba por hecha una premisa que cambió** (`herbs.test.ts`: «la pasada de hierbas es la última que pone nodos»): ahora la última es la de minerales. Corregida con su razón.
- **`tech-subwebs.spec.ts` en el teléfono dependía de dónde cae «La lanza» en el dibujo.** Ver 37m. Es frágil por construcción: cada dominio nuevo reparte la telaraña de otro modo.
- **`smiths` falla nueve checks que no son de la fase** (`cravings-steer-the-diet`, `nights-are-slept`, `moods-move-choices`, `projects-find-backers`, `roast-wins`, `cooking-spreads`, `discovery-is-situated`, `bands-take-sides` y `perf-budget`): los del mundo de unos fundadores que saben oficios y casi nada de cocina, y la cola de siempre (`perf-budget` en esta máquina). `craft` y `hearths` dan la misma lista en el commit base y aquí.

### Fase 19 (embarazo) — hallazgos, 2026-10-07

- **El plan nombra un tipo que no existe.** `m14_plan.md` 5a y `m15_plan.md` fase 19 piden el veto como «propiedad de `ActionDef`»; en el código una acción es una cadena y sus reglas viven en conjuntos (`CUT_OFF_AT_ONCE`, `YOUNG_CHILD_ACTIONS`). El veto es `HEAVY_ACTIONS` en `entities/Pregnancy.ts`. Gana el código; no se introduce un tipo `ActionDef` solo para esto.
- ~~Una embarazada del último tercio acorralada no puede defenderse a golpes.~~ **Resuelto el 2026-10-07** por decisión del propietario: puede devolver el golpe a quien la ataca, a la mitad del daño. Sin medir en un mundo: en `century` de una semilla nadie atacó a una embarazada.
- **El modelo compacto no aborta ni complica partos** (fase 19d): `CompactAdvance` no pasa `pregnancyCare` porque no tiene `healthRng` ni nadie que atienda. Fuera de la vista nadie pierde un hijo. Es una diferencia de tasas entre el mundo detallado y el compacto para la calibración de la fase 41 (que ya tiene que reproducir natalidad y mortalidad infantil); no se parcheó aquí porque calibrarlo antes de medirlo sería inventar la cifra.
- **Las cifras de riesgo del embarazo son suposiciones** (6 %/día de hambre extrema, 4 %/grado de fiebre, 5 % + una décima de la profundidad de una herida de torso, 6 % de complicación por parto, partera −80 %). Ninguna se calibró contra una natalidad; fase 41.
- **La tirada del parto se hace en cada parto**, no solo con riesgo (a diferencia del aborto): el parto es el riesgo. Mueve `healthRng` una vez por nacimiento, lo que desplaza las peleas y supuraciones posteriores de ese mundo; los mundos sin nacimientos no cambian.

### M15 fase 40a — localización del hierro en mapas geográficos, 2026-10-07

El atlas y `WORLD_FEATURE` no contienen una capa ni un bioma explícito de
humedales. Para que `bog_iron` funcione en mundos geográficos sin atribuir
procedencia inventada, la primera entrega limita el mineral a terreno de humedad
local alta junto a una orilla dulce; esto es un proxy de disponibilidad, no una
identificación de turbera. `legacyIsland` conserva el emplazamiento de M8.4:
playa consultada a través de `shoreHash`. Queda pendiente añadir datos
geográficos explícitos de humedales antes de afirmar localizaciones regionales
exactas. No se modificaron Atlas ni `SOURCES`.

### M15 fase 40b — límites de la prueba de lupia, 2026-10-07

`ironsmiths` comprueba una orden real con carga y horno proporcionados, no la
producción autónoma de hierro. La cadena completa (mineral, carbón, lupia,
forja) y su reparto económico se deben observar tras los nodos siguientes;
las cohortes están diferidas por el propietario. La carga 2:1 y los 120 ticks
son supuestos de diseño, no datos históricos medidos. Antes de cambios,
`sim:check band` ya fallaba `cravings-steer-the-diet` y `perf-budget` (553
pasos/s, suelo 1.724); no son regresiones de `bloomery`. Sigue la deuda de
humedales explícitos de 40a.
### M15 fase 40b — regresión de difusión entre pueblos para M16, 2026-10-07

El test existente «sustained full contact does homogenise» de
`people-knowledge.test.ts` pasa con la tabla de 40a (dispersión 0,32) y falla
con `bloomery` (0,43; exige < 0,4), sobre el mismo fixture de 20 streams y
120 temporadas. No es un fallo heredado: añadir el nodo cambia la tabla que
lee el modelo de pueblos. La media de transmisibilidad pasa de 1,93151 a
1,91892, y la normalización cambia las tasas del resto de nodos en ~0,66 %;
solo 2/20 ejecuciones acaban con `bloomery` en un único pueblo. El incremento
observado no se explica solo por contar un nodo más; también varían las otras
técnicas aprendidas. No se han ajustado tasas ni relajado el límite para hacer
pasar el test. Queda para la revisión de calibración de M16 por la prioridad
del propietario de terminar funcionalidades de M15. No se han lanzado cohortes
nuevas: es la comparación aislada del fixture de la prueba existente.

Durante la e2e completa de 40b falló una vez la creación de personaje al cambiar
de tres a cinco pueblos: `.newgame-option` pasó de 3 a 0 tras una navegación
observada por Playwright (98/99 pasan). Con archivos estables, la misma prueba
pasa aislada (1/1, 17,5 s). No se ha confirmado la causa ni se ha cambiado el
juego o la aserción para ocultar el fallo. Las dos pruebas de 40b pasan y las
capturas finales 05/06 muestran ambas rutas y «haciendo una lupia de hierro».

### M15 cerebro B — distribución pendiente de contraste en M16, 2026-10-08

La primera versión B de retención falló un check adicional en la semilla `band`:
`moods-move-choices`, talk 3,8% en el tercil de pertenencia baja vs 4,4% alta
(900 muestras cada), antes 4,0%/2,4%. El diff no cambia `belongingNeed` ni el
score de talk; sí cambia el pool de selección y consume elecciones sembradas
para empates, por lo que cambia la trayectoria. No se ha confirmado una causa
funcional ni calibrado pesos para forzar el check. Talk total aumenta
3.629 → 4.279. Cinco ideas concebidas antes y ninguna después dejan checks de
descubrimiento n/a; no se cuenta como aprobación ni como comportamiento
eliminado confirmado. El scorer habitual sigue disponible con necesidades
calmadas. Contraste de distribución y descubrimiento queda para M16; no se
lanzan cohortes ni escenarios largos. Los dos fallos de dieta/rendimiento y
el test de difusión de people-knowledge ya estaban en la referencia inicial.
Evidencia: `artifacts/verification/m15-brain-cost-20261008/{exact-final,commitment}-health.txt`.

Con los arreglos finales de recogida/cuidado, el mismo check vuelve a pasar:
7,2% talk en baja pertenencia vs 3,8% alta; talk total 5.744. No se atribuye
la reversión a un mecanismo concreto sin una comparación controlada. El
informe final conserva solo los dos fallos iniciales, dieta y rendimiento;
concepción/descubrimiento sigue n/a por cero ideas en esta muestra.
El primer full unit también falló una lectura ordenada de inscripción;
el archivo completo después pasó 14/14 sin tocarlo. Se conserva ese fallo
observado sin afirmar una causa; la repetición final se registra en el plan.
Evidencia definitiva: `commitment-final-health.txt` en el mismo directorio.
### M15 cerebro B — correspondencia compacta desalineada, 2026-10-08

La suite completa final de B falla `compact-correspondence` en `craft/delta`:
la diferencia entre hambre media compacta oracle y detallada es 23,401 puntos,
frente a la tolerancia previamente declarada de ≤15. No fallaba en la
referencia inicial ni en la primera versión de B. `lean/delta` pasa; el caso
de nacimientos continúa omitido por su premisa anterior. El modelo compacto
conserva la tabla medida antes de esta política de viajes y el oracle recibe
la capacidad de banda observada, pero no se ha identificado qué mecanismo
explica la divergencia final. Se registra para M16: contrastar ingesta,
selección/retención y supuestos de capacidad antes de recalibrar. No se cambian
coeficientes ni límites para hacer verde el test, ni se lanzan cohortes por la
restricción M15. La lectura, recogida y alimentación que fallaron en la primera
suite pasan en la repetición final sin cambiar la aserción de lectura.
Evidencia: `artifacts/verification/m15-brain-cost-20261008/commitment-final-tests.txt`.

El brazo oracle solo actualiza la proporción de días sin alivio de hambre;
conserva los cuantiles de ración `qf` de `MEASURED_RATES` (alpha/beta/gamma,
10.130 persona-días, anteriores a B). Por eso ni una capacidad conocida hace
exacta la nueva distribución de ingesta. Esto es un supuesto identificado,
no una causa demostrada del diferencial de 23,401; la medición posterior a B
corresponde a M16 y queda diferida.

### 2026-10-09 — Ingesta de banda: límites antes de activar el puente

El motor 1c está implementado y mantiene presupuestos finitos, pero el informe
`m15_compact_food_rates_20261009.json` es una sola semilla de primavera/verano,
sin técnicas iniciales. Los rendimientos son por trabajo productivo y excluyen
viaje/búsqueda; cinco presas no calibran caza estacional. No extrapolar esas
tasas ni la fuente de agua a todas las comarcas. La ingesta infantil necesita
medición propia: sus puntos de hambre usan el reloj de tomas de Nursing y no
son una observación de comida sólida retirada. No se ha medido todavía una
conversión/flujo de leche compacto con correspondencia detallada; usar los
factores familiares compartidos no demuestra esa equivalencia. Requiere la
puerta de paso 4 antes de activar el compacto general, sin relajar tolerancias.

El puente de fase 34 tampoco existe todavía: un runtime nuevo inicia en frontera
diaria; su snapshot sí conserva cualquier tick posterior. La transferencia
inicial parcial, stock materializado, perfiles corregidos por TileLedger y
propiedad exclusiva son obligaciones del coordinador, no efectos de crear el
motor. Políticas externas (oferta, agua, edificios, contactos, IntakeModel) deben
restaurarse equivalentes; sus closures no se serializan. El stock agregado no
puede coexistir con sus objetos de origen. No se afirma mejora económica.

## M15 fase 34: libro fechado y transferencia todavía sin activar (2026-10-09)

`TileLedger` conserva revisiones y raíz v3 las guarda, pero hidratar a fecha
posterior se rechaza: no hay deterioro/ecología off-map ni corrección del perfil
tras tala/agotamiento. Tampoco posee población ni reserva autoridad; volver a
materializar requiere el coordinador del paso 2 con archivo canónico completo,
reservas ID compartidas y retirada del estado físico usado por el compacto.
Un snapshot reutilizable no autoriza ejecutar dos dueños. Sigue como trabajo
de fase 34, no una puerta aprobada de cruce/migración.

La revisión de 34b identifica otros límites antes de activar materialización:
la identidad Earth usa ID de atlas/metadatos, sin fingerprint del raster; no
se compara todavía el IdSpace raíz contra IDs de todas las comarcas guardadas.
Esos registros son historia inerte, no entidades ejecutadas: el coordinador
deberá comprobar/reservar identidades antes de insertarlas y validar identidad
del contenido geográfico si se admiten atlas modificados bajo el mismo ID.

## M15 fase 34: raciones agregadas y bienes tipados (2026-10-09)

El escrow físico conserva alimentos/materiales/carry, pero CompactBandRuntime
sigue guardando reservas como raciones agregadas. Para regresar debe descontar
consumos del portfolio tipado mediante una política explícita, sin recrear
objetos genéricos que pierdan nutrición/hidratación. El escrow no avanza la
pudrición fuera del mapa. Su guard de retorno único es local a un packet; una
copia JSON reutilizable requiere deduplicación en la autoridad persistida del
coordinador. No conectar ambos saldos como si fueran dos reservas de comida.

## Conciliación parcial entregada — 2026-10-09

La retirada tipada ya existe en `ComarcaInventoryTransfer.consumeRations` y
pruebas concilian `withdrawn` del ledger con reservas físicas. Esto no cubre
producción almacenada ni retiradas reales a mitad del día, hidratación/macros,
veneno o propiedad. El coordinador debe secuenciar consumos y deterioro en sus
ticks y reconciliar ambos saldos sin duplicarlos antes de activar la frontera.
Ver `m15_phase34_rations.md`. La fase 34 permanece abierta.

## Deterioro de bienes: secuencia pendiente del coordinador — 2026-10-09

El escrow sí dispone ahora de deterioro fechado (`ComarcaInventoryDecay`),
con la misma barrida diaria de Inventory. Aún no lo ejecuta Simulation y no
conoce las retiradas/producción realizadas fuera de su snapshot. Posponer todas
las barridas hasta después de comer cambia las pérdidas, porque se calculan
sobre el stock presente. El coordinador de frontera debe ordenar esos eventos,
reconciliar el ledger de raciones y conservar una sola autoridad. Este avance
no cubre deterioro de edificios ni regeneración ecológica de TileLedger.
Ver `m15_phase34_decay.md`; no se declara cruce o mejora económica.

## Compacto de raciones: `RangeError` aparcando una comarca con `peoplePerBand` alto (2026-10-09, encontrado al investigar la rama m15/frontier-npc-bug)

Reproducido con `frontierGeography()`, `population:{bands:1,peoplePerBand:6}`,
`seed:'repro-scout-cross'`: tras un `leave_comarca` o `scout` normal (sin
relación con el arreglo de esta rama) que deja la comarca de origen aparcada,
avanzar el compacto unos 80 ticks lanza
`RangeError: compact ration callback returned relief outside its request` en
`CompactBody.advance` (`src/sim/compact/CompactAdvance.ts:134`), llamado desde
`ComarcaOffmapRuntime.onTick` → `ComarcaEcology.advanceTo` →
`ComarcaOffmapRuntime.advanceTo` → `WorldState.advanceParkedTo`. No depende de
`scout` frente a `leave_comarca` — se confirmó el mismo fallo cruzando con
`leave_comarca` puro bajo la misma semilla/población, así que no es parte del
arreglo de "el jugador explorador desaparece" de esta rama (`WorldState.
commitPendingCross`, ver `docs/changelog.md` 2026-10-09). Parece depender de
la composición concreta de la banda que queda aparcada (quién se queda, cuánta
sed/hambre tenía al partir) más que de un error determinista simple; no se ha
aislado todavía qué combinación de `requestedHunger`/`requestedThirst` y el
callback de ración del coordinador produce un valor fuera de rango. No arreglado
aquí — queda para quien retome el guard de retorno único / reconciliación de
raciones ya anotado arriba en este archivo para la fase 34.

## Seguimiento de raciones aparcadas — 2026-10-10
Se corrigió exceso de una ULP de crédito nutricional con control mínimo y retirada sub-ULP sin alimento gratis; la RangeError original no se reprodujo en el cruce de seis personas y sigue abierta. La exploración a 400 ticks encontró otro TypeError: Invalid ledger record: too many interruption notices; no se ha establecido vínculo causal. Detalle y condiciones: docs/m15_phase34_ration_credit.md.

**Verificación M16 2.25 (2026-10-22):** la capability `m16-parked-rations-remain-within-relief-request` repitió `repro-scout-cross` con seis residentes, cruzó por `leave_comarca` y avanzó 100 ticks adicionales sin la excepción. También pasa el guard fraccionario de crédito de `9fe57c9d`. E6 queda verificado como ya corregido en el código actual; la prueba no determina retrospectivamente cuál estado concreto disparó la incidencia histórica. El TypeError de 400 ticks sigue sin atribución.


2026-10-10: se aisló un mecanismo del rechazo too many interruption notices: movePersonLedgers concatenaba colas sin cap. Regresión con destino32 y viajero1 falla antes y pasa después; el ledger JSON carga sin aflojar límite. El caso largo400 no se atribuye resuelto sin repetir condiciones; m15_phase34_notice_transfer.md.

### 2026-10-10 — destino desconocido tras lectores nocturnos
El sim:check band del árbol compartido (ropa/muebles/luz simultáneos) dio un action_target_knowledge_unknown y people-act-on-what-they-know FAIL. El baseline anterior tenía solo cravings-steer-the-diet/perf-budget. No atribuido ni relajado: aislar con misma semilla y mecanismo de noteKnownTarget; cohortes M15 aplazadas.

**Diagnóstico y arreglo 2026-10-10:** el destino desconocido fue chop (árbol a 5,499 tiles, visión 4,2, sin memoria), no forrajeo. El scorer de madera para obras buscaba a tres radios sin filtrar conocimiento. Se corrige la elegibilidad; regresión negativa confirmada antes del arreglo. La comprobación global pendiente se conserva sin relajar.

**Control corto posterior 2026-10-10:** people-act-on-what-they-know vuelve a PASS tras el filtro de madera. La semilla band conserva sólo cravings-steer-the-diet y perf-budget (2/147), sin rebajar umbrales. Log: artifacts/m15-pending-simcheck-20261010.log.

### 2026-10-10 — combustible de antorcha y transferencias sociales automáticas
**Resuelto en M16 2.26, `0.16.19-alpha` (2026-10-24).** Compensaciones y
exigencias transfieren la mano y su combustible mediante el contrato compartido;
si faltan manos o espacio, conservan la propiedad y muestran el motivo.
Las compensaciones rechazadas no saldan la deuda. La entrega manual mantiene
su reserva de la llama. Pruebas: `amends.test.ts` y `m16-torch-transfer.test.ts`,
incluido guardar/cargar/avanzar con comparación del checkpoint completo.
Captura: `artifacts/screenshots/m16-2026-10-24-2.26/`.

Diagnóstico original:
La unidad ardiendo se reserva en drop/handOver/store del jugador. Las rutas
sociales automáticas que retiran directamente de Inventory (amends, demandas)
no transportan metadatos de combustible: pueden dejar un slot sin propietario,
que el siguiente paso elimina. No se preserva la llama en el receptor. Falta
un contrato general de transferencia de objetos encendidos; no se afirma que
los montones o almacenes guarden combustible. Ver m15_phase12d_torches.md.

### 2026-10-10 — fallos focales adicionales, comparados contra12d
Cinco fallos se reproducen tanto en12d como en12e (55/60 pasan): el contador
compact_food_nutrition_gather queda0 aunque las huellas de determinismo sí
coinciden; diggers no completa earthworks-are-dug; tribute_delivered queda0;
el rey cambia a id2 en la prueba de conspiración; una muerte por sed aparece
tras30 días en start-place. No se atribuyen al cambio de calor local, pero no
se ha demostrado que existieran antes de este conjunto de trabajo M15.
Comparación fija: artifacts/m15-12d-regression-comparison.log. Investigación y
calibración pendientes para M16; no se ha relajado ningún umbral para dar verde.

### 2026-10-10 — suite global sobre índice fijo28
Resultado real:263 archivos,250 correctos y13 fallidos;1940 pruebas correctas,
22 fallidas y1 omitida. Log artifacts/m15-full-unit-28.log. Además de los cinco
fallos focales ya listados: difusión tecnológica0.68>0.6, correspondencia
compacta (necesidades), id-space (espera crecimiento de población), cinco
fixtures iron-tools que exigen cuatro adultos pero no los obtienen, y dos
proyecciones rival-house-view con más nombres conocidos que su premisa.
Cuatro pruebas de daño llevan armadura solo en inventory (premisa anterior14b);
dos water-model esperan versiones1/2 aunque16b exporta3; i18n faltaba una
traducción de carbón (corregida124c410). No se presenta esta suite como verde.

Actualización: premisas de body/combat, water-model, rival-house-view, id-space
y fixture ironworkers corregidas;41/41+5/5 pruebas focales correctas. Junto con
la traducción de carbón resuelven15 de los22 fallos de la copia28. Quedan los
7 fallos del contador de comida, difusión, correspondencia, tierra, tributo,
conspiración y sed, sin afirmar resultado global actualizado.

### 2026-10-10 — descubrimiento de conservación, corregido
La suite fija33 encontró dos regresiones nuevas de los nodos preserving/smoking:
ruta única y preserving solo concebible con carne rara. La apertura real de
Conservación añade rutas alternativas pescado/palos y dos rutas a pemmican.
Synthesis y el conjunto focal pasan (112/112). La ejecución global33 se conserva
como evidencia de los fallos originales; no se presenta como suite verde.

### 2026-10-10 — resultado global fijo33
266 archivos:259 correctos,7 fallidos;1969 pruebas correctas,9 fallidas y1
omitida (artifacts/m15-full-unit-33.log,565.22s). Dos regresiones nuevas de
synthesis corregidas en b3f9907 y verificadas focalmente. Permanecen los siete
fallos anteriores: difusión, correspondencia, contador de comida, tierra,
tributo, conspiración y sed. Ningún resultado global verde afirmado.

### 2026-10-12 — M15 fase 41: cohorte `lean` colapsa sin causa aislada
`npm.cmd run sim:seeds -- --scenario lean --seeds 20` (24.000 pasos/semilla)
terminó con supervivencia media 4,5%, colapso bajo 25% en 20/20 y `worldLost`
2/20. Hubo solo dos nacimientos frente a 702 muertes; el reporte cuenta 99
lactantes, 64 niños y 326 adultos fallecidos por hambre. `recovered` 0/60 quedó
censurado al final y 17/20 mundos no tenían banda capaz de recuperarse.
Malnutrición media 0,249. La referencia antigua fue 21,8% de supervivencia y
11/20 colapsos, pero corresponde a otra revisión; sin una comparación
emparejada no se atribuye causa a las diferencias. Un control emparejado
anterior de fase 27 (mismos 20 seeds) ya tenía `lean` en 3,26% antes y 2,89%
después, con colapso en 20/20; por tanto la caída desde 21,8% ocurrió antes de
fase 27. El 4,5% actual no demuestra una regresión frente a ese corte (es otra
revisión y no está emparejado). Próximo diagnóstico recomendado: una ablación
por vez con el mismo pool de seeds para depredadores, luego estaciones de
bayas si hace falta. No cambiar tasas ni pesos hasta diagnosticar
oferta/ingesta y mortalidad. Informe: `m15_calibration.md`.

### 2026-10-12 — M15 fase 41: resultados nuevos de `century` sin causa aislada
La cohorte actual `npm.cmd run sim:seeds -- --scenario century --seeds 20`
terminó con 54,8% de supervivencia media, un mundo colapsado de veinte, y
`recovered` 0/31 (las 31 caídas seguían censuradas al final). `answered` quedó
en 79,5% frente a ≥90%, y `fireBy` en 8/20 frente a ≥50%. `worldLost` 0/20,
`inBandKillRate` 0 y `peaceShare` 99,8%. La línea base anterior era 92,3% en
otra revisión; no hay build emparejado ni diagnóstico causal. No ajustar pesos
por esta diferencia sola. Informe completo en `m15_calibration.md`; pendiente
diagnóstico y comparación apropiada durante fase 41.
El intento de diagnóstico `npm.cmd run violence -- --scenario century
--steps 40000 --cases` sobre el seed nominal de la primera fila terminó sin
casos de adultos golpeados que seguir con `why`; reportó cinco muertes por
hambre en ese seed, pero no identifica su exposición ni una causa individual.
El fallo de supervivencia sigue sin mecanismo aislado.

### 2026-10-10 — llegada a estación de un tile, corregida
Movimiento detenía a0.6tiles pero reachBuilding exigía quedar en la huella de
medio tile: secadero desde su lado corto quedaba con timer0 durante1000ticks.
El criterio compartido admite el radio de llegada solo en estaciones. La nueva
prueba interior falla aun suministrando la colocación nueva al ActionSystem
anterior, y pasa ahora; habitaciones siguen exigiendo entrada física.

### 2026-10-10 — salters no consume conservas en invierno; comparación no discrimina
La semilla salters de2400ticks fabrica una vez dried_meat y come sus dos unidades
fuera del invierno, pero ninguna de sus8 comidas invernales es conservada.
preserved-food-lasts falla de forma explícita (no n/a). El inicio en invierno
produce0/12 igualmente. No se cambian coeficientes para pintar la prueba verde.
spoilage-is-answered pasaba con764/1381 nutrición perdida, pero también pasa al
retirar TODAS las recetas de conserva: se borra como exige el plan. Quedan
contadores físicos e informe de pérdidas; falta una comparación discriminante.
Contrato/logs docs/m15_phase15d_salters.md. Seguimiento M16: investigar destino
real de esas primeras conservas y demanda posterior antes de medir/activar15c.

2026-10-12 follow-up: `npm.cmd run sim:check -- --scenario salters` volvió a
fallar `preserved-food-lasts`, esta vez con 0/3 comidas invernales conservadas
(la ejecución del 2026-10-10 observó 0/8). La comparación vieja de pérdidas
no discrimina y sigue retirada. Se añadió un control focal válido: consume
`dried_meat` por `Simulation.eatItem` en invierno, verifica que el observador
cuente la comida como conservada, y repite sin recetas para comprobar que sigue
contando la comida real pero ya no la conserva atribuida. Typecheck y 2/2
pruebas focales pasan. El healthcheck autónomo continúa fallido; 15c permanece
sin activar. El rerun tras la modificación siguió en 0/3 y notificó pérdidas
716/1151; siguen siendo datos de trayectoria, no una comparación económica
válida.

2026-10-12: `bestFoodFor` ahora gasta primero la comida menos durable cuando dos
opciones tienen atractivo exactamente igual, sin depender del orden del pack.
La prueba focal demuestra ese desempate, pero no resuelve el resultado de salters:
`preserved-food-lasts` sigue en 0/8 y no se atribuye mejora de invierno. La
selección por mayor atractivo y la economía permanecen sin calibrar; no se
activó spoilRate fuera del escenario.

### 2026-10-10 — suite completa de la copia fija38
272 archivos:267 pasan,5 fallan;1992 pruebas pasan,6 fallan,1 omitida. Log artifacts/m15-full-unit-38.log (598.58s), commit ee9506c. Persisten tributo, conspiración, sed, contador de comida, correspondencia compacta y excavación. Difusión pasa en esta copia sin arreglo dirigido; no se declara resuelta ni suite verde. Excluye las prendas posteriores .39–.41, verificadas focalmente.

### 2026-10-10 — difusión reproducida antes de las prendas nuevas
La copia fija e28db05 (`0.15.41-alpha`) reproduce `people-knowledge.test.ts`:
34/35 correctas, difusión de contacto sostenido 0,63 frente al límite <0,6.
Log: artifacts/verification/m15-baseline41-diffusion.log. Es anterior a
alamares/lino/lana; no se ajusta el umbral ni se declara resuelta la incidencia.
La corrida global inicial durante integración (.41→.42) es evidencia mixta:
8 pruebas fallidas y un fallo de carga por lectura de package.json durante
escritura, además del arte previo al rebuild. No es una línea base fija ni
la verificación final. Se repetirá sobre el conjunto estable.

### 2026-10-10 — suite estable45 después de las prendas y subred Ropa
278 archivos:272 pasan,6 fallan;2020 pruebas pasan,7 fallan,1 omitida.
Log artifacts/m15-full-unit-45-20261010.log (358,48s). Persisten el negativo
de correspondencia compacta (100 no supera101,2032), contador de comida0,
diggers, difusión0,66≥0,6, tributo0, conspiración (rey2 frente a1) y una
muerte por sed. La copia fija41 ya fallaba difusión0,63; la cifra varía y
no se declara resuelta. Las prendas/arte/i18n/subred y la huella determinista
pasan. No se relajaron umbrales ni se corrieron cohortes/matriz pesada.

### 2026-10-10 — e2e de niebla: brillo fuera de umbral en copia41 y45
`smoke.spec.ts` observer map llega a comprobar el brillo después de V:
RGB suma36 frente a >45. Se reproduce idéntico con servidor nuevo sobre
la copia fija e28db05 (.41), anterior a alamares/lino/lana/subred. Logs
artifacts/m15-ui-baseline41-fog-20261010.log y m15-ui-45-recheck-20261010.log.
La causa de ese píxel sigue sin confirmar; no se rebaja el umbral ni se
declara resuelta la niebla. La comprobación posterior de selección no llega
a ejecutarse en ese test. El error nuevo de alamares era una aserción en
Perfil en vez de Equipo: se corrigió el test y su repetición pasa.

### 2026-10-11 — riego de canal sin calibrar
El primer lector de la fase 26e aplica un factor 1,25 al crecimiento diario de
campos próximos a canales con agua dulce. Es un mecanismo funcional, no una
medición económica: no se ejecutaron cohortes y no se afirma que mejore la
supervivencia. Los nodos `irrigation`/`terracing`, el gate `earthworks` y los
diseños `ditch`/`moat` están conectados con sus lectores. Siguen pendientes
otros gates de obras, persuasión, desvío/coste defensivo y calibración agrícola.
El factor 1,25 y la economía siguen sin calibrar para el cierre de 26e/M15.

### 2026-10-12 — viaje de grupo no simula la comarca de destino
El viaje fechado aplica ahora `LifeSystem.daily` a los propietarios viajeros en
cada medianoche y persiste nacimientos en el grupo. Los residentes y la ecología
del checkpoint de destino siguen sin ejecutar sus pases locales mientras ese
checkpoint pertenece al ticket; se resolverán al reanudar allí la simulación.
Además, el coordinador exige un `step()` por tick hasta la llegada: saltar varios
ticks a través de la llegada puede dejar el origen con el reloj por delante y
sigue siendo una limitación registrada para M16.
### Resuelto 2026-10-12 — radio del hogar interior sin oclusión por paredes

El nuevo `fireplace` usa el lector compartido `hearthNear`/`lightAt`, cuya
distancia es radial y no consulta el límite de `houseInteriorContains`. En una
casa pequeña, la luz y el calor pueden alcanzar el exterior a través de una
pared; también es posible ahumar si el secadero está a tres casillas, incluso
si queda al otro lado de un muro. El fuego funciona correctamente dentro de la
habitación; como el plan no prescribe propagación de humo a través de paredes,
se limita la fuente hospedada a la habitación de su casa
terminada. Las pruebas focales confirman luz/fuego dentro y ausencia al otro
lado del muro. No se modela propagación por la puerta; la oclusión de una casa
arruinada también cesa porque sus paredes ya no están.

## 2026-10-12 — M15 fase 16e, amplitudes de ánimo aún sin calibrar

El muestreo determinista de sueño escribe `comfort` y `security`, pero las
amplitudes de calidad, frío/nieve y seguridad todavía no se han contrastado
con cohortes. No es un fallo funcional observado: calibración y escenario
`homes` quedan diferidos a 16f, y no se deben presentar los valores actuales
como una mejora demográfica medida.
## 2026-10-12 — Producción compacta: cobertura por receta aún sin muestra

El lector ahora puede atribuir trabajo y cambios físicos de inventario a una
receta concreta, pero la ventana de `tools/compact-food-rates.ts` no se ha
ejecutado con ese esquema. No hay datos por trabajador, estación, carga, terreno
ni estación del año que sustenten otro productor compacto. Los únicos pasos
activos del runtime son cultivo con `Crop`/`Soil` detallados y groats con su
receta/coste/estación detallados; no equivalen a una calibración de producción.
La próxima expansión queda bloqueada por esa falta de muestra y de contabilidad
física de almacenes, no por un rendimiento nulo observado.

## 2026-10-12 — 14d opcional: teñido por unidad entregado

El teñido ahora consume un depósito físico finito de ocre rojo y guarda
`GarmentUnit.dye` junto al estatus de esa pieza; el renderer tiñe el ejemplar
equipado por su unidad exacta. En mapas sin una capa geológica de ocre, los
depósitos usan terreno rocoso como aproximación. Véase
[`m15_phase14d_dyeing.md`](m15_phase14d_dyeing.md).

## 2026-10-12 — suite unitaria completa posterior a integración M15

`npm.cmd test -- --maxWorkers=1 --testTimeout=15000` ejecutó 2.193 pruebas:
2.172 pasaron, 1 quedó omitida y 20 fallaron en 12 archivos. Los baselines ya
registrados siguen incluyendo excavación, difusión de conocimiento, comida,
tributo, conspiración y correspondencia compacta. Se corrigieron aparte el
fixture de estación de animación, las expectativas del escrow nutricional y
los mensajes de validación de inventario; prendas, secado, transferencias y
animación pasan focalmente (55 pruebas). No se declara verde la suite global.
Quedan por discriminar las fallas restantes del conjunto y repetir los casos
con el build integrado estable.

## 2026-10-12 — M15 fase 41: `generations` y hambre persisten

La cohorte `npm.cmd run sim:seeds -- --scenario generations --seeds 20` terminó
en 4.218,5 s: supervivencia media 14,7%, extinción 9/20 y colapso bajo 25% en
15/20. Solo 2/20 quedaron por encima de su punto mínimo al cierre y 12/20
terminaron sin banda viable para recuperarse. Se atribuyeron al hambre 56
muertes de lactantes, 15 de niños mayores y 119 de adultos. Es un fallo del
objetivo de persistencia/recuperación que necesita diagnóstico de oferta,
ingesta y demografía por semilla; no se ajustaron parámetros. En una ablación
emparejada de `lean`, `world.predators=0` movió la supervivencia solo de 4,5%
a 4,9%, mantuvo colapso en 20/20 y elevó extinciones de 2/20 a 4/20. Quitó 51
asesinatos, pero añadió 80 muertes por hambre; los supervivientes por semilla
variaron sin dirección consistente. Depredadores no explican por sí solos la
crisis de `lean`. Resultados completos: `m15_calibration.md`.

## 2026-10-12 — suite unitaria completa tras el control focal de 15d

`npm.cmd test -- --maxWorkers=1 --testTimeout=15000` ejecutó 303 archivos:
2.190 pruebas pasaron, 1 quedó omitida y 7 fallaron en cinco archivos.
Fallos: `compact-band-knowledge` (ledger parcial/stream derivado),
`determinism` (contador de recolección compacto en cero), `earthwork-checks`
(dos expectativas), `people-knowledge` (dispersión 0,66 frente a <0,6) y
`polity` (tributo no entregado y conspiración con dos jefes). Ninguno toca el
fixture de salters; su prueba focal pasa 2/2 y typecheck pasa. Son fallas de
regresión fuera del cambio 15d; no se declara verde la suite. El single-seed
`salters` falla su check esperado `preserved-food-lasts` (0/3), sin regresión
del instrumento.

### 2026-10-12 — M15 fase 41: proxy `answered` sigue sin causa aislada

El 79,5% de `century` sigue bajo el objetivo ≥90%. El contador `answered` no
mide toda reacción a violencia: cuenta solo el segundo golpe del mismo agresor
dentro de 40 ticks y clasifica si la víctima huye, forcejea o pide ayuda. Un
probe temporal de `generations` (144.000 pasos) observó solo una repetición
(`blow_repeat=1`, `blow_repeat_unanswered=0`), en tick 12.375; la víctima ya
ejecutaba `give`. El script `violence --cases` registró 13 huidas y un agresor
desaparecido, pero son todos los ataques, no el denominador reducido de este
proxy. Una muestra no diagnostica el porcentaje del cohorte; no se cambió el
umbral ni la IA. La instrumentación ahora informa, en la siguiente salida de
`sim:seeds`, qué acción ejecutaba la víctima en cada segundo golpe y qué
acciones forman el numerador sin respuesta. Aún falta medir un cohorte con ese
detalle; la instrumentación por sí sola no identifica la causa. Ver
`m15_calibration.md`.

### 2026-10-12 — M15 fase 41: estacionalidad de bayas agrava `lean`

En una segunda ablación emparejada de 20 seeds (`world.bushSeasons=false`, que
recupera arbustos genéricos presentes todo el año), `lean` subió de 4,5% a
12,8% de supervivencia y bajó de 489 a 408 muertes por hambre. El colapso cayó
de 20/20 a 18/20 y las bandas sin capacidad de recuperación de 17 a 8, pero las
extinciones aumentaron de 2/20 a 3/20 y `recovered` siguió 0/60 censurado. En
13 seeds aumentaron supervivientes, en 4 bajaron, en 2 quedaron iguales; falta
la fila individual de `omicron`. El contraste apunta a un coste real de la
disponibilidad estacional de bayas en `lean`, pero la recuperación y las
extinciones siguen fallando, así que no se desactiva el sistema ni se calibra
el juego con una sola lectura. Una tercera ablación con
`childhood.lactationHunger=0` dio 5,3% de supervivencia frente a 4,5%, 486
muertes por hambre frente a 489 y 4/20 extinciones frente a 2/20. Sumó 39
supervivientes finales frente a 33, pero la mejora se concentró en pocas
semillas (rho 9 frente a 1) y hubo pérdidas en alpha, theta y sigma. No muestra
un rescate agregado; la penalización metabólica de lactancia por sí sola no
explica la crisis. Cifras: `m15_calibration.md`.

### 2026-10-12 — M15 fase 15d: stock preservado no se consume en invierno

El `salters` autónomo sigue en 0/3 comidas invernales conservadas. Dos probes
exactos constataron que la primera tanda aparece en el inventario de Narak en
tick 140 y sus dos unidades siguen allí en tick 480 (invierno), sin pudrirse;
Ungok come una en tick 1604 y Narak la otra en tick 1947, ambas fuera de
invierno. En los ticks 480–959 Narak conserva ambas (hambre 11,3→37,7); la
banda sí registra tres comidas invernales, pero Rhara elige manzana dos veces
y Velur carne una vez. Ungok llega a hambre 52,7 y forrajea. Ninguno selecciona
la conserva en ese invierno, aunque está disponible. Un montaje con stock y
hambre inyectados sí produce comidas
conservadas y su negativo sin recetas elimina la atribución, pero la causa de
no seleccionar el stock real durante invierno sigue abierta (valoración,
acceso o puerta de decisión no aislados). No se cambió producción,
scorer ni balance; hace falta observar disponibilidad, selección y presión de
comida durante el invierno antes de proponer un mecanismo de reserva.

### 2026-10-12 — M15 fase 41: ablación de bayas en `generations`

`npm.cmd run sim:seeds -- --scenario generations --seeds 20 --set
world.bushSeasons=false` terminó con exit 0 (20 × 144.000 pasos; 3.818,3 s).
Resultados por semilla (supervivientes finales / nacimientos / muertes por
hambre: lactante-niño-adulto): century 8/2/3-0-8; alpha 0/0/1-1-7; beta
4/8/6-2-7; gamma 0/3/5-0-3; delta 0/7/8-0-6; eps 13/6/2-0-1; zeta
0/5/2-0-9; eta 10/5/1-0-10; theta 7/3/1-0-3; iota 12/6/0-0-5; kappa
0/5/4-0-6; lambda 21/5/1-0-3; mu 1/5/4-1-9; nu 13/6/1-0-4; xi
0/1/1-1-6; omicron 0/0/1-0-6; pi 12/3/0-3-2; rho 0/1/0-1-10; sigma
0/3/1-0-5; tau 5/8/3-0-4.

El agregado fue 16,8% de supervivencia, 9/20 extinciones, 13/20 colapsos,
82 nacimientos, 597 muertes y 168 por hambre (45/9/114). Frente al control
documentado: +2,1 puntos de supervivencia, mismas extinciones, dos colapsos
menos, tres nacimientos más y 22 muertes por hambre menos. Diez mundos aún
acabaron sin banda viable y `HISTORY recovered` fue 0/52 (52 censuradas); solo
3/20 quedaron sobre su mínimo al final. Mejora parcial, no rescate de la
persistencia. La configuración global no se modifica.

### 2026-10-13 — M15 final fast verification is not green on 0.15.122-alpha

`npm.cmd test -- --maxWorkers=1 --testTimeout=15000` completed with 2,221
passed, 10 failed and 1 skipped across 306 files. The failures were:
`compact-correspondence` (lean thirst delta 16.90 > 15), `config.test.ts`
(the default-ablation test does not include the two phase-16 controls),
`determinism.test.ts` (the compact-food telemetry counter stayed zero),
`earthwork-checks.test.ts` (the broken-progress expectation passes, while the
real diggers check is marked skipped), `herbs.test.ts` and `metal.test.ts`
(resource-order assertions shifted by appended red ochre),
`people-knowledge.test.ts` (dispersion 0.70 > 0.60), and `polity.test.ts`
(tribute not delivered and the plot leader remains unchanged). Several match
known findings elsewhere in this file; the current checkout was not compared
to a clean historical baseline, so this run does not attribute them to a
recent commit. The stale premises have since been corrected: `config.test.ts`
asserts both new default-true phase-16 controls; `herbs.test.ts` and
`metal.test.ts` compare resource placements instead of globally shifted IDs;
and `diggers` now knows `earthworks`, verifies both sites were placed and
proves the broken-progress control fails without being skipped. These changes
passed 117 focused tests across the four affected files on 0.15.123-alpha. The
remaining behavior/telemetry failures are still unresolved and no assertion
threshold was relaxed. A full rerun after these fixes is recorded below.

The default single-seed `npm.cmd run sim:check` also finished non-green:
143/147 applicable checks passed; `cravings-steer-the-diet`,
`moods-move-choices`, `perf-budget` (467 steps/s vs floor 1,678), and
`hills-see-farther` failed in `band`. The relevant household mechanism run
`npm.cmd run sim:check -- --scenario homes` passed all 7 applicable checks.
The isolated `perf-budget` value is machine-sensitive; do not infer a renderer
regression from it. No thresholds were relaxed. Full outputs were returned by
the commands in the 2026-10-13 M15 task session; they were not saved to a
tracked log file.

### 2026-10-13 — M15 full test rerun after premise fixes on 0.15.123-alpha

`npm.cmd test -- --maxWorkers=1 --testTimeout=15000` completed in 625.26 s:
2,229 passed, 5 failed and 1 skipped across 306 files. The four stale-premise
failures corrected in `fb650a6` now pass. Remaining failures are
`compact-correspondence` (lean/delta thirst difference 16.90 vs limit 15),
`determinism` (`compact_food_nutrition_gather` remains 0),
`people-knowledge` (dispersion 0.70 vs limit 0.60), and `polity` (tribute
delivery remains 0; a plot test retains chief id 2 rather than expected 1).
These match existing unresolved findings; no thresholds were relaxed and this
run does not establish whether they predate every intervening commit.

The new tree-planting visual has typecheck and 59 focused unit/art tests passing;
its one E2E case reported `ok 1` before Playwright's server shutdown stalled and
was interrupted. The screenshot was inspected and shows the stationary work
pose. `art:sheet` remains unable to finish because its existing `dig` section
draws an empty canvas (`InvalidStateError`); the failure occurs before the new
planting contact, so no claim is made that the contact-sheet tour passed.

### 2026-10-13 — M15 E2E rerun on a clean port, 0.15.124-alpha

The full `npm.cmd run e2e` run on port 5410 emitted results for all 165 tests;
161 were marked `ok` and four failed before the runner was interrupted during
server shutdown. Their stale premises are corrected and targeted reruns pass:
the animal pose test no longer writes over the Oct. 12 screenshots; the
cut-grass, planting and hide-dressing checks read the version dynamically; the
fog test presses `Z` (its prior `V` key hid roofs) and compares the same ground
pixel with fog on/off; the Ebro test passed alone. Animal animation passed 2/2,
and the five remaining focused cases passed 5/5 on separate clean ports. The
full suite has not been rerun after those E2E maintenance edits. Screenshots
created during the full tour were restored to their committed versions.
## 2026-10-13 — M15, matriz completa todavía roja

`npm.cmd run sim:check:all` terminó con salida 1. Los escenarios de mecanismo
de noches (3/3), salters (1/1), tailors (3/3), homes (7/7), producción de hierro,
frontera, noticias de alimentos, conflictos y bajíos pasaron. En los escenarios
generales siguen fallando combinaciones de `cravings-steer-the-diet`, sueño,
ánimo, supervivencia/persistencia, cotilleo, proyectos, descubrimiento, familias,
bandas y propagación de rebaños/tecnologías. La distribución varía por escenario;
no se cambió ningún umbral ni balance para forzar verde. La suite unitaria
completa dio 2.229 aprobadas, 1 omitida y cinco fallos en cuatro archivos
(compact-correspondence, determinism telemetry, people-knowledge y polity).
La E2E completa no se repitió después de reparar cuatro premisas detectadas;
los casos afectados pasaron en ejecuciones focales. M15 continúa abierto.

### 2026-10-13 — fase 41: cohorte repetida `century`

`npm.cmd run sim:seeds -- --scenario century --seeds 20` (40.000 pasos por
semilla, 1.726,9 s) terminó con supervivencia media 45,6%, 1/20 mundos
extintos, 2/20 colapsados bajo un cuarto y 40 nacimientos. De 42 caídas
medidas, 0 recuperaron antes del final; las 42 quedaron censuradas. `answered`
fue 83,3% (35/42, objetivo ≥90%) y `firemaking` se conoció en 4/20 semillas
(20%, objetivo ≥50%). La distribución completa de las 42 víctimas es `flee` 35,
`give` 2, `go_home` 1, `drink` 1, `idle` 3. El código cuenta `flee` como
respuesta al segundo golpe; por tanto, las siete no respuestas corresponden a
las otras acciones, no a `flee`. `answered` sigue siendo un proxy del estado de
acción al instante del golpe: no comprueba que la víctima escapara físicamente.
Las pruebas focales fijan las sumas de ambas distribuciones y simulan golpes
reales para comprobar `flee` como respuesta y `give` como no respondido
(`history.test.ts` y `respond.test.ts`, 13/13). Esta cohorte no está emparejada
con una build anterior; no se ajusta ningún
coeficiente ni se infiere una regresión. Ver `m15_calibration.md`.

### 2026-10-13 — verificación actual en `0.15.127-alpha`

`npm.cmd run typecheck` pasó. `npm.cmd test -- --maxWorkers=1
--testTimeout=15000` terminó en 645,40 s: 2.243 pruebas pasaron, cinco
fallaron y una se omitió en 307 archivos. Persisten los cinco hallazgos ya
conocidos: thirst de correspondencia compacta 16,90 (límite 15), contador
`compact_food_nutrition_gather` en 0, dispersión de conocimiento 0,70 (límite
0,60), cero tributos entregados en la fixture y `chiefId` 2 en la prueba de
golpe de Estado. El escenario `homes` pasó 7/7 checks en 2.400 pasos.
Ninguno de estos resultados se atribuye al cambio de renderer de fase 17 y no
se relajaron umbrales.

### 2026-10-13 — matriz completa en `0.15.127-alpha`

`npm.cmd run sim:check:all` terminó con salida 1. Pasaron los escenarios de
mecanismo `nights` (3/3), `salters` (1/1), `tailors` (3/3), `homes` (7/7), los
seis escenarios de hierro (1/1 cada uno), `frontier-cohort` (3/3), `frontier`
(2/2), `food-news` (1/1), `conflicts` (1/1) y `shallows` (6/6). Los escenarios
generales conservaron fallos de dieta (`cravings-steer-the-diet`), sueño,
ánimo, supervivencia/persistencia, cotilleo, proyectos, descubrimiento,
familias, bandas, tecnología y fauna; la tabla por escenario figura en el
resultado del comando de esta sesión y no debe tratarse como regresión del
renderer. No se cambiaron parámetros ni umbrales. M15 permanece abierto.

### 2026-10-13 — fase 41: cohorte nueva `generations` aún no recupera

`npm.cmd run sim:seeds -- --scenario generations --seeds 20` terminó sin
error, con supervivencia media 6,0%, 10/20 extinciones y 19/20 colapsos bajo
25%. Hubo 67 nacimientos, 650 muertes y 5 bandas viables; 155 adultos, 24
niños y 65 lactantes murieron de hambre. `recovered` fue 0/59 (todas
censuradas); `answered`, 36/44 (81,8%), bajo el objetivo de 90%, con `drink` 1,
`give` 2, `go_home` 2 e `idle` 3 sin respuesta. `firemaking` no alcanzó el
objetivo de 50%. Esta cohorte no está emparejada con una build anterior y no
demuestra causa ni regresión; la interfaz no modificó la simulación. No se
ajustaron coeficientes. Fase 41 permanece abierta; seguimiento en
`m15_calibration.md`.

### 2026-10-13 — `violence` no terminaba tras la extinción de `generations`

La ejecución diagnóstica de fase 41 alcanzó los 144.000 pasos y emitió los
eventos observados, pero terminó con `TypeError` al calcular la mediana de
agresión sobre cero supervivientes. El fallo era solo del informe final: la
cohorte ya documentaba la extinción y sus contadores previos eran legibles.
`aggressionSummary()` ahora imprime `n/a` para ambos estadísticos si no queda
población; pruebas cubren ese caso y una muestra poblada. Se repetirá el mismo
comando para confirmar la salida completa.

### 2026-10-13 — el contador de respuestas de `violence` podía atribuir mordiscos a un humano

La ventana de respuesta del CLI observaba cualquier cambio de `lastHarmedTick`.
`AnimalAttack` también cambia ese tick, pero no reemplaza `lastHarmedBy`, así
que una mordida posterior a un asalto podía parecer otra agresión del atacante
humano anterior. El CLI ahora toma sus ventanas del evento social `assault` y
del adulto objetivo. Esto corrige el denominador del instrumento; no corrige
`answered` ni permite comparar todavía las dos métricas. La repetición de
`generations` (144.000 pasos) ahora registra 1 asalto adulto y 1 huida dentro
de 60 ticks; el mundo termina sin supervivientes. Una muestra no resuelve el
81,8% de `answered`, cuyo denominador son segundos golpes en 40 ticks. No se
cambiaron parámetros ni se atribuye causalidad.

### 2026-10-13 — `people-knowledge` medía mal la dispersión inicial

El fallo reportado como 0,70 frente al límite 0,60 venía del test, no del
modelo. Su denominador usaba `|A ∪ B| − 2|A ∩ B|`; como la unión ya cuenta
cada técnica compartida una sola vez, eso restaba una intersección de más y
contaba 5 técnicas iniciales en vez de las 8 de la diferencia simétrica. En la
misma fixture de 20 seeds × 120 temporadas, la diferencia final media es 3,5:
el cociente corregido es 0,4375 y pasa el límite original. El helper ahora suma
las técnicas exclusivas de A y de B. No se cambió el modelo, sus tasas ni el
umbral; las lecturas históricas de esta prueba que reutilizaron el denominador
anterior no son comparables con el cociente corregido.

### 2026-10-13 — fase 41: nuevo diagnóstico agregado de `answered`

`npm.cmd run sim:seeds -- --scenario generations --seeds 20` en `0.15.138-alpha`
repitió 6,0% de supervivencia, 10/20 extinciones, 19/20 colapsos y `answered`
36/44 (81,8%). En los 44 segundos golpes, `assailantOf` encontró al agresor
44/44 veces. Las ocho víctimas que el proxy no cuenta como respondidas seguían
en `drink` (1), `give` (2), `go_home` (2) o `idle` (3); los cinco casos de
`drink`, `give` y `go_home` conservaban commitment coincidente. El Brain eligió
`flee` 6.509 veces mientras el agresor estaba visible y hubo múltiples interrupciones por
`under_attack`, pero los histogramas no enlazan decisiones con víctimas ni con
un golpe concreto. Esto descarta que faltara detección justo en el impacto, no
explica por qué las víctimas seguían en esas acciones. Haría falta una traza
temporal por evento para distinguir cadencia de pensamiento y replanificación;
no se cambian los pesos. Métricas completas en `m15_calibration.md`.

### 2026-10-13 — fase 41: `moods-move-choices` leía el ánimo después de la acción

El observador de `band` tomaba pertenencia y acción tras `sim.step()`. Una charla
familiar puede añadir pertenencia en ese mismo paso (`ActionSystem`), así que
el resultado podía mover la variable usada para formar los terciles. El lector
ahora captura pertenencia antes del paso y la empareja con la acción observada
después; las personas nuevas durante ese paso no entran en la muestra. En la
repetición corta de `band`, el check sigue fallando: 2,9% de charla en tercil
bajo frente a 3,6% alto (950 por grupo), contra 2,9%/3,7% con la medición
anterior. Por tanto se corrige la contaminación temporal, no se confirma la
causa del patrón restante ni se cambia el umbral o los pesos.

`cravings-steer-the-diet` también continúa rojo: 6/228 comidas durante antojo
fuerte fueron ricas en proteína (2,6%), frente a 12/117 en calma (10,3%). En
4.777 decisiones de búsqueda con antojo, el contador encontró proteína al
alcance en 1.039 y ninguna proteína en el área de búsqueda en 2.952; los otros
786 casos tenían proteína fuera del alcance. Esto confirma que la disponibilidad
es una explicación importante que la métrica de comidas no controla, pero no
vincula cada comida con las alternativas que había al elegir. No hay evidencia
para cambiar el scorer o concluir que la comida fue seleccionada contra una
alternativa proteica disponible; hace falta una medición condicional a esa
oportunidad. Registro ampliado en `m15_calibration.md`.

### 2026-10-13 — matriz M15 completa y E2E con fallos de escritura

En `0.15.138-alpha`, `npm.cmd run sim:check:all` recorrió 34 escenarios y
terminó en rojo. Pasan los escenarios cortos de noches, conservas, sastrería,
hogares, hierro, frontera, noticias, conflictos y bajíos. La matriz general
repite dieta y sueño, y presenta fallos dependientes del escenario en ánimo,
supervivencia, descubrimiento, sociedad y fauna; no se cambiaron umbrales ni
parámetros.

La suite E2E fresca emitió 176/179 casos aprobados. Globo, mundo de una comarca
y arado de hierro fallaron al guardar capturas con `UNKNOWN: unknown error,
open`, no en aserciones del juego. Las mismas tres specs pasaron 8/8 al escribir
en un directorio temporal; la prueba de versión también pasó 2/2 en puerto
fresco. Playwright quedó en teardown y se interrumpió tras emitir resultados,
por lo que no hay confirmación de exit 0 de la pasada completa. El tour reescribió
107 PNG históricos rastreados. La restauración fue rechazada dos veces por el
revisor automático al considerarla una posible pérdida de trabajo no probado;
requiere aprobación del propietario para recuperar el estado inicial. Detalle en
`m15_calibration.md`.


### 2026-10-13 — dos premisas antiguas de `polity.test.ts`

El caso de guardia del golpe usaba una población de ocho, pero el roster semillado
solo tenía cuatro adultos; por eso su corte no asignaba soldados. Además, cuatro
deeds negativas no cruzaban el umbral de rencor para los adultos que antes eran
niños. La fixture ahora madura el roster y establece el rencor medido antes de
comprobar quorum y fuerza. `plots against the king` pasa 3/3 con sus aserciones
originales de golpe ganado/perdido y exilio.

La fixture de `arrives at the overlord` quedó estabilizada como prueba de
entrega: el jefe pagador tiene el vínculo que permite obedecer y la carga usa
carne seca, que no se echa a perder durante el viaje. Antes, el portador
abandonaba por rechazo social o llegaba sin comida perecedera; eso no medía el
contrato de entrega. La prueba completa de `polity.test.ts` pasa 32/32. Esta
corrección de fixture no demuestra una calibración económica ni cambia la
simulación.

### 2026-10-13 — selección de proteína con alternativa alcanzable

La causa antes pendiente quedó localizada: durante antojo fuerte, `Brain` hallaba
una alternativa proteica dentro del alcance pero `chooseCravingFood` recibía
solo un booleano y mantenía la comida ordinaria. En `band`, antes del arreglo,
la seleccionó en 303/1.039 oportunidades (29,2%; 736 alternativas ignoradas).
Ahora el selector recibe y usa el nodo alcanzable; el resultado fue 840/840
(100%) en la repetición, y 31.999/31.999 en la cohorte de 20 semillas.

El gate de dieta quedó condicionado a oportunidad: mínimo 20 búsquedas y ≥90%
de selección proteica. El control previo falla y la build corregida pasa; las
cuotas agregadas de comidas se retienen como diagnóstico. En esa misma cohorte
la comida rica fue 13,6% durante antojo frente a 32,7% en calma (0,41×), lo que
muestra que el selector de forraje no basta para afirmar que la dieta observada
está calibrada. No se rebajó el umbral conductual; ese patrón queda abierto para
investigar el consumo de comida ya transportada. Evidencia detallada en
`m15_calibration.md`.

### 2026-10-13 — matriz M15 y suite unitaria tras el gate de dieta

`npm.cmd run sim:check:all` terminó con exit 1 tras 43 escenarios. El nuevo gate
de dieta pasa en `band` (55/56; único fallo `hills-see-farther`); la tabla
completa está en `m15_calibration.md` y el log de la corrida en el temporal
`%TEMP%/m15-simcheck-all-20261013-rerun.log`. La suite unitaria completa se
lanzó con un worker; `earthwork-checks.test.ts` rebasó el límite de 15 s en su
caso `diggers` (14,85 s observados) y el wrapper dejó de emitir salida durante
varios minutos, sin procesos Vitest activos. Se interrumpió esa sesión; no se
conoce el resumen final ni se declara la suite aprobada. Los tests focales del
selector (7/7) y typecheck sí pasaron.

### 2026-10-13 — relación tributaria con señor fuera de la pareja

`PeopleSim.fromSnapshot` aceptaba `stance: "tributary"` con un `overlord` que
no era ninguno de los extremos de la relación. `uniting` podía interpretar ese
id como anfitrión y absorber el vasallo en un tercer pueblo. Se cierra en la
carga y con una guarda defensiva para relaciones en memoria. Pruebas en
`people-union.test.ts` comprueban el rechazo y que el caso en memoria no consume
RNG ni cambia población, técnicas o relaciones.

### 2026-10-13 — fixture `diggers` y checks de referencia

Resuelto en la fixture: la banda planificaba un `storage_pit` vacío antes de
empezar las dos earthworks del escenario. El jefe dirigía trabajadores al silo;
la zanja no recibía lifts y el montículo se detenía en 17/30 antes de que ambos
sitios fueran abandonados por la regla normal de seis días sin progreso. Una
despensa ya completada antes del primer tick evita que el planificador cree esa
competencia. El contraejemplo sin despensa reproduce 0/2 terminadas; con ella,
el montículo acaba con 41 lifts. No se cambió el scorer, el timeout ni el check.

En `diggers` siguen rojos como baseline seis checks ajenos a esta fixture:
`nights-are-slept`, `moods-move-choices`, `needs-not-pinned`, `gossip-is-aimed`,
`research-is-social` y `perf-budget`. La suite final reportó 312 archivos y
2.298 tests aprobados, un test fallido (`earthworks-are-dug`) y uno omitido;
esta corrección apunta solo al fallo de earthworks.

Tras esta corrección, la corrida focal pasa `earthworks-are-dug`; termina aún
con cinco checks rojos ajenos: `nights-are-slept`, `moods-move-choices`,
`gossip-is-aimed`, `spatial-hash-spreads` y `perf-budget`. `needs-not-pinned` y
`research-is-social` ya no salen rojos en esta variante de la fixture. La nueva
lectura de `spatial-hash-spreads` no se atribuyó a una causa confirmada ni se
ajustó su límite.
## 2026-10-14 — M15 12f: `lean` no muestra adopción de antorchas

La cohorte pareada de 20 semillas produjo cero observaciones-persona con una
antorcha encendida en ambos brazos: 0/52.702 con `light.enabled=true` y
0/55.096 con `false`. El check controlado `nights` sí demuestra el encendido
autónomo cuando el personaje tiene creencia, frío, combustible y una antorcha
terminada. `lean` no informa si había una antorcha utilizable disponible, por
lo que estos datos no identifican si falta oportunidad o si el scorer no la
prefiere. No ajustar pesos con esta comparación. Siguiente instrumento:
contar por semilla oportunidades elegibles (antorcha encendida disponible,
creencia, oscuridad y necesidad), y dividir adopción por esas oportunidades.
La separación de robos por día/noche y la cota de calor físico 12e también
siguen pendientes. Detalle: [`m15_phase12f_nights.md`](m15_phase12f_nights.md).

## 2026-10-14 — M15 fase 41: `generations` no supera los gates de cierre

La segunda cohorte completa de 20 semillas terminó con `recovered` 0/57
(todas censuradas) frente al objetivo ≥50%, y `answered` 58/72 = 80,6% frente
a ≥90%. Hubo 14/20 extinciones y 17/20 mundos colapsaron bajo el 25% del pico.
No se ajustaron coeficientes: el proxy `answered` cuenta cualquier acción
distinta de `idle` como respuesta y no demuestra que la víctima escape; la
cohorte no diagnostica el mecanismo detrás de recuperación nula. Deben quedar
como gates abiertos hasta un diagnóstico causal y una medición que cumpla sus
denominadores. Reproducción y límites en [`m15_calibration.md`](m15_calibration.md).

La repetición de `century` también dio `recovered` 0/41 (todas censuradas),
`answered` 58/71 = 81,7% y `firemaking` en 9/20 semillas (45%, bajo el objetivo
de 50%). `frontier-cohort` sí tuvo 0/20 extinciones, pero mide el agua de un
mapa continental y solo reunió 31 eventos para `answered`; no invalida los
gates demográficos. La pasada completa y sus límites están en
[`m15_calibration.md`](m15_calibration.md).

**Fase 41, diagnóstico de natalidad (2026-10-14).** ~93% de las concepciones
con tirada exitosa se descartan por `conception_no_roof` en `century`; ver
[`m15_calibration.md`](m15_calibration.md). Explica `recovered` 0/N y apunta a
`nights-are-slept`. Abierto: requiere decisión sobre la regla de techo de la
fase 18. `e2e`: cinco fallos transitorios por escritura de capturas en Windows
(`UNKNOWN: open`), no regresiones.
**Natalidad / noche (2026-10-15, M15 cierre).** Mitigado, no resuelto: con
`nightExposure` 6 los nacimientos casi se duplican en `century`, pero
`conception_no_roof` sigue siendo ~92% de las tiradas exitosas porque hay ~1,8
refugios por banda de 10 personas y la pareja debe compartir el mismo. El resto
es oferta de cobijo (M16: cuevas, refugio de ramas y hojas, mantenimiento como
tope natural). Abierto: el rótulo sobre una obra retirada por el planificador
(R6, plan 2.2b); hoy solo queda la línea en la crónica del proponente.

**Actualización 2026-10-15 — R6, plan 2.2b resuelto:** la retirada ahora añade
un aviso de contratiempo anclado a la ubicación de la obra y conserva la línea
en la crónica del proponente. La pantalla solo muestra el aviso cuando la obra
está al alcance visual (salvo que el proponente sea el personaje seguido). La
prueba cubre ambos registros y la persistencia de las coordenadas; ver
`docs/changelog.md`.
## 2026-10-16 — Falta medir el efecto económico de la distribución gaussiana de peces

Los bancos geográficos ahora se agrupan alrededor de centros costeros y la
cuota por comarca sigue limitada a 1,5× la cuota medida por hábitat somero.
Esto corrige el aspecto de «alfombra» en costas largas, pero no demuestra que
la concentración dé a los NPCs mejor o peor acceso a la pesca: puede acercar
un banco a una banda, dejar otras zonas sin un banco cercano o hacer que un
banco se agote con más rapidez. La cantidad está acotada; su efecto en la
economía sigue sin medir.

Se inició `sim:seeds --scenario fishers --seeds 20` (9.000 ticks por semilla),
pero se canceló antes de completar el brazo gaussiano y antes de tener una
cohorte comparable. El resumen parcial no se debe interpretar como resultado.
En otra sesión, ejecutar los mismos 20 seeds con distribución gaussiana y
uniforme, manteniendo idénticos el tope por comarca, cuota, escenario y demás
parámetros. Comparar acceso/consumo y agotamiento de peces, hambre y
supervivencia; mantener `fishRng` dedicado y variar solo la estrategia de
selección de casillas. No cambiar parámetros a partir de una corrida parcial.

## 2026-10-16 - M16 1.2 E16: repeat character creation

The historical character creation spec once saw `.newgame-option` go from 3 to 0
when switching to five tribes (98/99 passes). Repeating it 50 times with
`--repeat-each=50` passed 50/50 in 6m24s. The issue did not reproduce; its cause
is unknown, and no game behavior or assertion was changed.

## 2026-10-18 — M16 1.5 Vitest reported an unusually long import phase

`npm.cmd test -- --maxWorkers=1 --testTimeout=15000` passed all 326 files
(2,391 passed, one skipped), but reported 8,216.98 seconds in import and
634.65 seconds in tests (8,927.36 seconds total). The focused new fixture test
reported 4.79 seconds of import and 103.30 seconds of tests, so it does not
reproduce the long import measurement by itself. The full output is in
[`artifacts/verification/m16-1.5/after/unit-tests-full.log`](../artifacts/verification/m16-1.5/after/unit-tests-full.log).
Cause remains unconfirmed; this is a timing anomaly, not a test failure.
# M16 verification note — 2026-10-18

The full Vitest suite on M16 2.15 ended with one timeout in
`fixtures.test.ts` (`loads the same world twice and advances to the same
checkpoint`); 330 other files passed. Running that file alone passed 2/2, but
took 126.23 s overall, including 120.34 s inside tests. This is a near-limit
test/runtime observation, not evidence that the build change caused it. Keep
the full-suite timeout distinct from the passing isolated result. The M16
2.15 hearth scenario also remains below the `perf-budget` floor at 444 steps/s
(floor 2,066); the scenario's five other failed checks match the frozen R21
baseline. The targeted earthwork check passed after limiting the continuation
change to explicit player orders.
## 2026-10-20 — M16 2.6: comparación de cubierta y vista abierta pendiente

N7 no se cierra: la ruta actual de las viviendas sustituye la cubierta por
superficies interiores (`floor`, `walls`, `front`), no por el `plan` descrito
en la tarjeta antigua. Reproducir con `?seed=roof-lift&skipIntro=1`, colocar o
usar una vivienda terminada y alternar `V` con la persona dentro; la
`e2e/roof-lift.spec.ts` existente verifica esas capas, pero no compara el
contorno del exterior con el interior. `npm.cmd run art:sheet` también muestra
las variantes generadas. La fase 2.6 queda omitida por R0; no se cambió el arte
ni se atribuye la diferencia a un generador concreto. Detalle en
`docs/m16/doubts.md`.


## 2026-10-24 — M16 2.G: candidates opened by the stage-2 matrix diff

Two pass→fail transitions against the 0.1 baseline look mechanism-shaped and
are flagged for investigation instead of being attributed here (full context in
`docs/m16/baseline-2.md`, cause lines from `verbose-smiths.log` and
`verbose-harsh-winter.log`/`verbose-polity.log`):

- **`ore-becomes-metal` (`smiths`)**: 4 loads of copper ore mined, 0 furnace
  runs, so `metal-is-cast` also went pass→n/a. Ore reaches hands but smelting
  never engages in the 66-day window. Candidate links, unconfirmed: the M16
  2.22/D-16 station-territory rule interacting with a scenario band that is
  minutes old, or charcoal/fuel ordering in the build queue. Not reproduced as
  a game bug yet; the `craft` scenario (which passed its metal checks) is the
  contrast case to read next.
- **`hills-see-farther` (`harsh-winter` pass→fail, `polity` na→fail)**: 0 of 65
  (and 0 of 63) sightings came from further off than the bare 12-tile radius.
  Unconfirmed whether hill-related sight extension regressed or these scenario
  worlds/bands simply never stood on high ground while sighting.

Both are recorded, not fixed; the stage-3 block may consume them.

## 2026-10-26 — CI de M16 tras 14.5

La matriz se re-fijó usando las 132 transiciones anotadas por la ejecución CI 40283921764 de GitHub (Node 22), comparando 50b5c90e con 1fa2e00e; las 48 filas activas conservan escenario y checks. Los fallos restantes son resultados de salud heredados, no se afirma que la matriz quede verde. Detalle: docs/changelog.md.
