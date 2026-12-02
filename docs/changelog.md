## 2026-12-02 — M16 #95 M2 — extract institutional justice procedures

- Move the existing complaint, parley, testimony, judicial amends order, shaming, docket maintenance and player verdict queue/dispatch into social/JusticeProcedures.ts. Use bounded contexts for each procedure; keep pendingVerdicts, clock, canonical public authority checks and membership mutation in Simulation. No new mutable state, new policy, switch, UI change, RNG or baseline/threshold changes. Direct interpersonal make_amends, witness observation, personal debts and relationships remain outside this extraction.
- Control `b74543cfe4090bf008f2a39f0374e94e4117e401`; both justice blocks byte-identical in #110 (`4e1966bddc8f5e5f99e97c23f00a6589263b15ad`). Simulation.ts 7686 → 7475 lines. Actual judge and demand calculations stay in Justice.ts, same translations, condition order, effects, and synchronous callbacks. Existing justice/amends/polity tests and a new positive manual verdict (single use; no transfer) exercise the boundary; full CI/R13 pending, no local execution.
- Owner direction: refactor cohesive responsibilities before registering additional advanced-system switches. Reconcile this independent mechanical slice only after #109/#110, preserving their source commits and exact validation. M0/M2 remain open.

## 2026-12-02 — M16 #95 M2 — consolidación de diplomacia e incursiones

- #101 integrada en master `c053068b3df534c6ca3f00c2c5cdfb293dd05da8`: [CI exacto](https://github.com/Jonamarti/dynasty_game/actions/runs/46885135738), 2575 pruebas aprobadas, 1 omitida, 4/4 matrices y E2E; [R13 en Node 22.23.3](https://github.com/Jonamarti/dynasty_game/actions/runs/46885135694), 3/3 referencias iguales. #98, #99 y #100 conservan su historial y figuran fusionadas.
- #102 [CI independiente](https://github.com/Jonamarti/dynasty_game/actions/runs/46885376353) y [runtime](https://github.com/Jonamarti/dynasty_game/actions/runs/46885376456) verdes; #103 [CI independiente](https://github.com/Jonamarti/dynasty_game/actions/runs/46887514471) y [runtime](https://github.com/Jonamarti/dynasty_game/actions/runs/46887514482) verdes. Candidata conjunta sobre master actualizado: conservar sus SHA como padres, blobs de BandDiplomacy/BandOrganizedRaids e inventario sin cambios; resolver solo BandSystem/imports y changelog. BandSystem 1961 → 1322 → 749 líneas. Cuerpo daily idéntico. CI conjunto exacto pendiente; no se altera estado, RNG, baseline, versión, probabilidades ni se registra otro switch.

## 2026-12-02 — M16 #95 M2 — extracción mecánica de incursiones organizadas

- Problema: BandSystem mezcla incursiones por agravio/necesidad con coordinación y supervivencia. Se extrae BandOrganizedRaids con un contexto acotado y callbacks de autoridad, aptitud física y nombre. El ledger raidConsidered, chiefByBand y TERRITORY_RADIUS siguen en el propietario original; no se registra todavía un módulo ni se alteran acciones de agresión, defensa o heridas.
- Conserva umbrales, orden diario (comparado literalmente), marcas, telemetría, selección, memoria, cola remota y comandos. Control `68c857150bce5a69eb0e499884ac671385006a39`; bloque de incursiones idéntico en #102. BandSystem 1961 → 1521 líneas; módulo de 478 líneas, sin clase nueva.
- [Inventario parcial de política](qa/m16-band-policy-inventory.md): entradas manuales, automáticas y límites de permisos/logística; no cierra M0/M2. CI completo y paridad exacta pendientes; no ejecución local ni cambios de baselines, RNG o versión alpha. Reconciliar con #101/#102 tras su integración.

## 2026-12-02 — M16 #95 M2 — extract band diplomacy and territorial opinion (no gameplay change)

- Move the existing foreign-policy decisions, submission/tribute coordination and witnessed-intruder opinion effects to BandDiplomacy. Keep territorial claims, ownership and permission rules in BandSystem, and retain every call position in daily. The same relation graph, chief/member lookup, name and tribute callbacks are used; no new RNG, state, thresholds or switches. Existing `Simulation` public APIs and organized raid paths are intentionally unchanged and must be audited before a political switch is exposed.
- Stacked mechanical slice on integration candidate #101 (`25d04dd8`); do not merge until #101 is integrated and the exact rebased candidate passes full CI and pinned checkpoints. No local execution or baseline/version changes.

## 2026-12-02 — M16 #95 M2 — extract ordinary leadership and political succession/challenges (no gameplay change)

- BandLeadership owns ordinary election and the existing standing calculation. BandPoliticalLeadership owns the existing royal-day observation, royal succession, rebellion and coup logic. Election and political challenge share the same standing callback. Preserve the incumbent term check, succession short circuit, all three leadership-map/band-field mutations, daily order, cooldown bookkeeping, exact RNG calls, chronicle/i18n/telemetry and exile/leave callbacks. BandSystem remains owner of the persisted maps; no new state, gameplay, switches, alpha version or baselines.
- Independent mechanical slice on `3dd17dd8` (#97 integrated). Existing leadership, polity, authority, replay and full CI required; no local execution. Reconcile with #96/#98/#99 before integrating. The explicit political hook is not yet a toggle.

## 2026-12-02 — M16 #95 M2 — extract band political dues (no gameplay change)

- Move the existing tax levy and tributary payment rules to BandPoliticalDues, with narrow levy/tribute contexts and shared travel eligibility supplied by BandSystem. Preserve treasury and household selection, amounts, due-day bookkeeping, bearers, physical `render` orders, authority callbacks, resentment, event counters and daily call order. BandSystem remains owner of the persisted tribute-paid map; no extra state, switches, RNG, version or baseline changes.
- Independent mechanical slice on `3dd17dd8` (construction extraction #97 integrated); revalidate exact candidate with existing polity, authority, replay and full CI. Reconcile with #96/#98 before integrating; no local execution.

## 2026-12-02 — M16 #95 M2 — extract band work direction and shared order eligibility (no gameplay change)

- Extract the daily construction-order policy into BandWorkDirection, using a narrow context and the existing chief ID. Keep sponsor/backer checks, household hierarchy, order limits, selection order, earthwork refusals and command callbacks unchanged. Extract the existing needs/earshot/order eligibility predicates into BandOrderEligibility; construction, tribute and raid paths keep the same checks and thresholds. No new state, RNG, switches, gameplay, version or baseline changes.
- Independent mechanical slice on `f5f4ed4a`; verify full existing CI, including construction/authority/raid coverage and pinned full-profile checkpoints before integration. No local execution; reconcile #97/#96 against latest master.

## 2026-12-02 — M16 0.16.52-alpha — modularización: primer corte vertical de trueque local (#95)

- Decisión del propietario: separar mecanismos básicos de sistemas avanzados en PR pequeñas y con paridad. Extiende D-21/R15 sin modificar la simulación por defecto ni las baselines.
- Contrato `SimulationModules`, configuración canónica opt-in de laboratorio, validación de módulos y dependencias, gates de puntuación/órdenes/ejecución y motivos localizados. Extraído `LocalBarter.exchangeLocalFood` sin cambiar reglas de precio, cantidades ni transferencias.
- `disabledModules: ['localBarter']` solo en motor detallado autónomo; conserva comida, entrega, crianza y agresión. El trueque no es todo el comercio. WorldState y generación geográfica rechazan el perfil todavía no soportado. Ocho pruebas de contrato registradas, CI y paridad pendientes; ningún interruptor ficticio de política/cotilleo ni panel nuevo.
- Diseño y fases: [modularización de laboratorio](qa/m16-modular-simulation.md).

## 2026-12-02 — M16 #95 M2 — extract band construction planning (no gameplay change)

- Move the existing construction proposal, sponsor ranking, stale-site bookkeeping and siting algorithms (including defensive ditch and canal) from BandSystem into BandConstructionPlanner. Keep the daily call order, exact planning interval, RNG instance/draw order, thresholds, placement callbacks and telemetry unchanged. The chief and site-progress maps remain owned by BandSystem; the planner receives explicit narrow inputs. No new persisted state or module switch. Defensive and chief dependencies remain explicit until later slices.
- Independent mechanical refactor on `f5f4ed4a`; no alpha version bump or baseline changes. Full existing construction/earthwork/shelter tests, matrix, pinned fingerprints and CI required; not yet run locally. Reconcile with #96 before integration.

## 2026-12-01 — M16 — clasificación diagnóstica de CI (sin cambio de gameplay)

- 49 escenarios, 169 IDs y 4.354 instancias de la referencia histórica clasificados explícitamente: integridad, capacidad controlada/condicional, interacciones, emergencia y rendimiento.
- Nuevo `matrix:classify`: valida cobertura y observaciones, separa fallos nuevos, pérdida de cobertura y fallos heredados, publica JSON/Markdown usando los resultados existentes de cada shard. No cambia el comparador, el veredicto, las baselines ni el RNG.
- Política y cola de reparaciones: [mecánicas primero](qa/m16-mechanism-first-verification.md). Validación de herramientas pendiente de CI.

## 2026-12-01 — M16 0.16.51-alpha — preparar acceso a la despensa con manos llenas (#67)

- [Reproducción](https://github.com/Jonamarti/dynasty_game/actions/runs/46623729624/job/142559879865) sobre master 7589aa9f: NPC autónomo con hambre 80, inventario 10/10 y única despensa accesible con 12 bayas elige take, se detiene por hands_full. Tres controles pasan.
- Candidata independiente de #75/#88 y #87: si el viaje de hambre seleccionado es imposible por carga y existe una descarga viable en esa misma despensa propia con comida no conocida como venenosa, sustituir únicamente la fila take por el depósito dirigido, conservando su puntuación. El filtro de compromiso reconoce store como hambre solo con el marcador explícito de preparación. Sin nuevos pesos ni RNG.
- Se limita a adultos NPC con el límite de capacidad vigente coherente, material descargable no equipado, espacio para al menos una unidad y sin otra respuesta alimentaria. No altera elección de larders, permisos, veneno, capacidad mismatched de gestación ni llegada de #67; esos defectos siguen separados. Cuatro pruebas end-to-end del scorer/acciones, incluida comprobación de compromiso; validación exacta y CI completo pendientes.

## 2026-12-01 — M16 0.16.48-alpha — whole physical items (#75)

- Recover the green C isolation from #85 on validated master b035465d. Stow accepts only whole garments/containers within capacity, does not leave a fitted container when no unit is accepted, and keeps legacy pack policy. Divisible bulk and shelf withdrawal algorithms unchanged. Preserve #81/#78 fast tests and add six focused cases. Pending red/green, deterministic runtime and complete CI; no new baseline or save/RNG changes.

## 2026-11-30 — M16 0.16.44-alpha — capacidad de recogida de pilas mixtas (#80)

- `Simulation.takeFromPile`: la transferencia actualiza inmediatamente `person.carrying`; descontar también `moved` reducía dos veces el espacio libre. Se elimina solo ese segundo descuento en la recogida de varias clases de objetos. Conserva orden, límites por ítem, propiedad, transferencia de inventario, telemetría y recogida dirigida. No modifica la política de prendas/contenedores ni el cálculo de capacidad.
- Cinco casos focales nuevos, ambos órdenes de pila, carga previa, cantidades fraccionarias y agotamiento, límite por ítem/recogida dirigida. SHA original 92c5cb61: [CI completo verde](https://github.com/Jonamarti/dynasty_game/actions/runs/46527009937), fast 89/89, determinismo verde. Reconciliación sobre master 472991f3 conserva íntegramente #78 y su suite fast; validar nuevo SHA y red/green antes de integrar. Sin cambios de baseline, RNG ni workflows.

## 2026-11-30 — M16 QA — estabilizar la prueba del lecho

- Candidata solo de pruebas sobre 472991f3. El click de la prueba de lecho usa coordenadas locales de canvas convertidas al viewport, cámara acotada explícitamente y zoom fijo; verifica que el punto pertenece al lecho y llega al canvas, exige el selector real y su título. Conserva las comprobaciones de dormir, recoger e inventario. No cambia la UI ni la simulación; causa del fallo intermitente aún por confirmar en CI.

- 2026-12-01: isolated control and candidate both 5/5, without retries ([control](https://github.com/Jonamarti/dynasty_game/actions/runs/46608215405/job/142506351929), [candidate](https://github.com/Jonamarti/dynasty_game/actions/runs/46608215405/job/142506351270)); historical failure not reproduced. Reconciled on `81b3dbb6`. Repeat complete shard 2 on both exact SHAs; robustness improvement is not demonstrated causal repair. No production change, version bump or baseline change.

## 2026-11-30 — M16 0.16.42-alpha — porciones de alimento reales (#76)

- Sobre master 3a078ff6 (contiene #74). Independiente de #67 y #77. Nutrición, hidratación, macros y unidades de eatenToday corresponden al débito real, no a una unidad entera si solo se retiró una fracción. Consumo en origen recibe una porción explícita ≤1; cero/inválida no consume ni registra.
- Recolección/picking respetan cantidad de cada extracción y límite restante; no cambia el contrato de ResourceNode.take/Tree.pick ni se permite cosechar un recurso con stock inferior a una unidad. Alimentación a dependientes y banquete pasan la porción realmente retirada. Comida completa conserva aritmética, elección, efecto social, riesgo por evento, RNG y contadores históricos de eventos. Creencias mantienen valor nutricional por unidad.
- No se cambia curva de dosis de veneno, duración, gravedad, cuotas compactas, tablas medidas, balance, codec ni baseline. Pruebas focales y roundtrip; validar red/green, CI completo y escenarios antes de integrar. La versión 0.16.41-alpha queda reservada a #77.

## 2026-11-30 — M16 0.16.40-alpha — pilas dentro del terreno (#73)

- Reparación independiente sobre master validado 95f4c6e9. [Reproducción](https://github.com/Jonamarti/dynasty_game/actions/runs/46389215264/job/141747159097): fixture band_with_shelter, candidato #67 82274a9, t11190, caza en (127.57148823472305, 64.39308578685905) de mapa 128×128; dropAt redondeaba a (128,64), pila 14 con 1 hide y 2 fat, y toCheckpointRecord rechazaba correctamente el mundo. Master control: 19 vivos, 0 objetos inválidos; #67: 21 vivos, pila inválida durante 4811 ticks.
- Preservar el redondeo y la búsqueda de pilas normal. Para una fuente válida, acotar solo el punto redondeado al último índice del terreno; esquina extrema reutiliza la pila exacta si el radio habitual no alcanza. Aplicado a drop, dropAt y materiales de obras retiradas (estas conservan sus pilas por material). Una fuente realmente inválida se rechaza; no se normaliza al serializar.
- Pruebas focales de depósito, transferencia de inventario, esquinas y repetición, redondeo interior, roundtrip e integridad de identidad/cantidades; gate rápido registrado. Sin RNG, baseline, balance ni codec modificados. Numeración 0.16.40 reservada para distinguir de 0.16.38/39 experimentales no publicadas. Validar también la combinación con #67 antes de resolver #73.

## 2026-11-29 — M16 0.16.37-alpha — reconciliar presupuesto compartido de comida fuera del mapa (#68)

- Se recupera el cambio de #68 sobre #65 reconciliada: separar reservas locales de cada banda del fondo común de pilas del suelo, asignar una sola cuota compartida por habitante vivo y debitar primero las reservas propias. Se preserva la admisión nocturna de #65 y la validez de hogares de #71, sin restaurar los cambios detallados de #63.
- Se conservan las dos pruebas de reparto, agotamiento y conservación de comida; se mantiene el acceso compartido previo y no se cambia la baseline. CI completo pendiente tras integrar las dependencias.

## 2026-11-29 — M16 0.16.36-alpha — reconciliar alojamiento nocturno compacto (#65)

- Recuperada la propuesta de #65 sobre master restaurado por #70 y la rama #71. Se conserva la admisión finita por hogar local, plazas físicas compartidas, orden estable, bebés con portador admitido y rechazo de viajeros sin hogar y cautivos. Se valida localmente la estructura del refugio sin depender de LifeSystem revertido por #70.
- Se conservan las siete pruebas de #65, incluida continuidad de guardados y control sin techo. No se toca el sueño detallado, sus prioridades, las correcciones de persistencia ni las referencias. Aproximación de admisión, no de sueño físico. CI completo pendiente sobre la combinación; integrar #71 antes de #65.

## 2026-11-29 — M16 0.16.35-alpha — recuperar validación de hogar compacto (#58)

- Tras recuperar master con #70 (CI completo verde), se recupera exclusivamente la comprobación del hogar alternativo de CompactBody: edificio acabado, no derruido, plazas positivas y abrigo. Se conserva el comportamiento detallado y no se cambia la elección de sueño, capacidad global, RNG ni baseline.
- Se restaura la prueba original de #63 para hogares inválidos. Validación CI pendiente; no equivale a resolver la admisión nocturna compartida (#65).

## 2026-11-28 — M16 0.16.34-alpha — candidato de recuperación: revertir temporalmente #63

- El CI de control #69 sobre master `4ee0b3e1` reproduce los mismos tres tests unitarios fallidos, tres fingerprints, fallo de fixture y regresiones de matriz que #65. Las correcciones #42 y #51 están integradas sin CI sobre esa combinación.
- Este candidato revierte exactamente los 8 archivos de runtime y 5 archivos de pruebas introducidos/modificados por #63 a sus estados del último master verde `593c056f`. No se tocan las correcciones ni las pruebas de persistencia de #42/#51 ni las referencias fijadas. Las pruebas originales de #63 quedan disponibles en el commit `62d58e20`; se revierten junto con su comportamiento, no se rebajan las exigencias de los tests previos que fallan.
- Diagnóstico/recuperación pendiente de CI completo: si resulta verde, aislar y volver a introducir por separado los cambios de #63 con sus pruebas y medir las cohortes de refugio, sueño y concepción. Si no, investigar los cambios de persistencia restantes. No fusionar hasta comprobarlo; #65 deberá reconciliar su dependencia de `isUsableRoof`.

## 2026-11-28 — M16 0.16.33-alpha — definiciones canónicas de árboles al cargar (#17)

- PR #42: tras decodificar el grafo, se reestablece la referencia compartida a `TREES[species]` para las definiciones que coinciden con la definición actual. Una definición incompatible se rechaza; no se modifican tasas, semillas ni esquema de guardado.
- Reconciliación sobre #51: se conserva su restauración de crónicas y su prueba normal de igualdad del grafo a 20 días; se añade la prueba original de identidad de árboles. Unit + build y los cuatro E2E pasaron en la cabeza histórica de #42; sus 16 transiciones negativas de matriz observadas ya constan en la baseline de #62. La nueva combinación no se ha ejecutado. No se modifica la baseline ni se cierra #17.

## 2026-11-28 — M16 0.16.32-alpha — restaurar alias compartidos de hechos en crónicas (#17)

- `RosterRecords` decodificaba cada persona de forma independiente, separando el mismo objeto `deed` de las crónicas del actor y la víctima. Se reconstruyen las parejas `did`/`suffered` coincidentes por participantes, tipo, texto y tick, preservando el orden de sucesos duplicados.
- PR #51: su cabeza anterior superó Unit + build y los cuatro E2E; las 16 transiciones PASS→FAIL/NA listadas en los dos shards rojos ya están aceptadas como estados conocidos en la referencia corregida por #62. Eso no es una medición de esta nueva cabeza.
- Actualización sobre master `62d58e20`: se mantienen #62 y #63, se registra el test focal en fast gate y se activa el test completo de identidad a 20 días. Sin cambiar baseline, RNG ni formato de guardado. Pendiente comprobar la nueva cabeza con Node fijado; no fusionar sin validar el contrato de identidad y la matriz.

## 2026-11-27 — M16 0.16.31-alpha — validar también el refugio del hogar compacto (#58)

- **Causa estática:** el fallback del hogar de `CompactBody` aceptaba una construcción completa con abrigo, incluso derruida o sin plazas de sueño.
- **Cambio propuesto:** usar `isUsableRoof`, el mismo predicado que el sueño detallado. No añadir una probabilidad de concepción, no otorgar plazas gratis, ni cambiar la lógica del calendario.
- **Verificación pendiente:** prueba de refugio compacto inválido (ruina, obra sin terminar, estructura sin plazas) y controles positivos existentes.
- **Límite:** el modelo compacto por persona conserva su aproximación de hogar; la comarca fuera de pantalla entrega un mapa vacío a `advanceCompactBandLife`. La admisión conjunta de familias y su calibración siguen abiertas; véase `docs/bugs.md`.

## 2026-11-27 — M16 0.16.30-alpha — descanso privado bajo un techo amueblado (#58)

- **Causa estática:** `shareTheHearth` consultaba `buildingAt`, que devuelve primero el mueble situado dentro de la vivienda. El mueble no tiene plazas de refugio; el descanso privado quedaba descartado aunque la persona estuviera dentro de una casa terminada.
- **Cambio propuesto:** consultar el techo real mediante el índice espacial y la misma geometría de cubierta que usa el sueño, con desempate determinista por abrigo e ID. Compartir la validez física del refugio y ampliar la búsqueda de ocupantes a la cobertura completa. La selección de muebles, la privacidad, la admisión por capacidad y la tirada de concepción permanecen intactas.
- **Verificación pendiente:** prueba focal de una pareja descansando sobre mobiliario, intruso despierto, borde de habitación y ruina. Sin re-fijar baseline.

## 2026-11-27 — M16 0.16.29-alpha — capacidad de refugio real frente a proyectada (#58)

- **Causa estática:** la decisión entre refugio rápido y vivienda más costosa consideraba las plazas de obras sin terminar como si ya protegieran del frío; el patrocinio del lean-to tampoco utilizaba las necesidades de refugio.
- **Cambio propuesto:** usar las plazas terminadas para la urgencia y la suma de terminadas y pendientes para limitar nuevas obras; elegir promotor por capacidad de refugio, no por una lista incompleta de IDs. Excluir ruinas de la experiencia previa de construcción.
- **Diagnóstico:** `shelter_completed_places_short` y `shelter_short_sites_full` muestran déficit nominal y bloqueo por obras incluso cuando hay capacidad proyectada suficiente. Conservamos las obras iniciales, el límite de dos, los costes y la política de abandono; no repetir la variante #56 sin validar el hambre.
- **Verificación pendiente:** pruebas focalizadas y cohortes emparejadas, especialmente `herders`, `orchard` y `generations`. Sin cambio de semillas ni baseline; el problema de obras que reciben materiales lentamente sigue abierto.

## 2026-11-27 — M16 0.16.28-alpha — cola de construcción actualizada al abandonar una obra (#58)

- **Causa estática:** `Simulation.removeBuilding` reemplaza el array de edificios, pero el contexto de la pasada diaria de `BandSystem` conservaba el array anterior. Tras `dropStaleSites` podía contar una obra que ya no existía y ordenar trabajos en ella hasta la siguiente revisión.
- **Cambio propuesto:** leer la lista vigente mediante un getter del contexto diario. No se toca la política de abandono, el límite de obras, las devoluciones de materiales, ni la generación inicial.
- **Verificación pendiente:** nueva prueba focal `m16-shelter-planning.test.ts`; falta ejecución local y comparación de cohortes. Baseline intacta.

## 2026-11-27 — M16 0.16.27-alpha — selección coherente con la interrupción del descanso (#58)

- **Causa estática:** `Brain` ofrecía `sleep` y `rest` aun cuando hambre >50 o sed >45 obligaban a `ActionSystem.wakeReason` a cancelar de inmediato; el compromiso podía seleccionar repetidamente la misma acción inviable.
- **Cambio propuesto:** predicado puro compartido para los dos límites, preservando valores, precedencia, sueño circadiano, órdenes e interrupciones por peligro/cuidado. El refugio por frío (`shelter`) queda separado: llegar a un techo puede aliviar exposición y requiere evaluación propia.
- **Verificación pendiente:** pruebas focalizadas en `furniture-sleep.test.ts` y `circadian-sleep.test.ts` (límites exactos, hambre/sed, frío, reanudación, interrupción comprometida). Comparar en local las mismas semillas antes del merge; sin re-fijar baseline ni declarar resuelta #58.

## 2026-11-27 — M16 0.16.26-alpha — llegada real a la superficie de descanso (#58)

- **Causa estática:** dormir exigía distancia ≤0,3 al centro del mueble, pero el movimiento dejaba de avanzar por debajo de 0,6. Además, el centro nominal de un mueble 1×1 está en la frontera de su casilla, mientras la calidad de sueño usa la casilla física.
- **Cambio propuesto:** dirigir el último tramo al centro de la casilla asignada con radio local de 0,3 y recuperar fatiga solo al entrar en la casilla; no cambiar el radio general ni teletransportar al personaje.
- **Verificación pendiente:** prueba focal desde una casilla contigua en el intervalo problemático; comprobar sueño, movimiento y continuación determinista en local antes de integrar. Baseline intacta.

## 2026-11-27 — M16 0.16.25-alpha — escala de la prioridad de dormir (#58)

- **Causa estática:** `Brain.score` ya usa `drive.rest` y `drive.comfort` normalizados a 0–1; multiplicar solo comodidad por 100 descompensa la elección frente a otras necesidades.
- **Cambio propuesto:** comparar ambas presiones directamente; conservar coeficientes, filtros, semillas y RNG.
- **Verificación pendiente:** prueba focal en `furniture-sleep.test.ts`; falta ejecución local y comparación de escenarios. No se altera ni se re-fija la baseline.

## 2026-11-04 — M16: diagnóstico de nacimientos y refugio nocturno, sin arreglo

- **Problema:** en varios mundos no nace casi nadie y casi nadie duerme bajo techo.
- **Resultado:** mecanismos medidos y variantes descartadas; detalle en `docs/bugs.md`. No cambia el juego ni la referencia.

## 2026-11-04 — M16 CI: la referencia de la matriz vuelve a describir ejecuciones reales

- **Problema:** las matrices 1, 2 y 4 de `master` fallaban en cada ejecución comparando con la referencia, en cualquier PR, aunque no tocara la simulación.
- **Causa:** `00d6d395` aplicó 132 de las 167 transiciones del run 40283921764. Los otros 35 checks conservaron el estado de `50b5c90e`, que ninguna compilación posterior producía. Es muy probable que el re-pin partiera de las anotaciones de GitHub, limitadas por nivel y paso, pero esa parte no está probada.
- **Cambio:** referencia regenerada con `baseline:matrix-pin` desde los cuatro JSON de `ba7cb0d8`. 35 estados corregidos, 21 de ellos regresivos. Las 167 transiciones reconstruidas de los logs quedan en `docs/m16/matrix-transitions-40283921764.json`. No cambian el juego, los umbrales ni las semillas.
- **Verificación (Node 22.23.3, 49 escenarios, 4.354 checks):** `ba7cb0d8` frente a `494c5bef`: 0 diferencias. Windows frente a CI en Linux (run 41719047414): 0 diferencias. Comparador de `master` con la nueva referencia: 0 regresiones en los 4 shards.
- **Esto no arregla el juego:** los 21 checks siguen mal y abiertos en #58 y en `docs/bugs.md`. La referencia los acepta como rojos conocidos.

## 2026-11-04 — M16 CI: re-fijar la matriz solo desde artefactos completos

- **Problema:** `fixtures/matrix-baseline.json` se actualizó a mano y no había ninguna herramienta que impidiera repetir un re-pin incompleto.
- **Cambio:** `npm run baseline:matrix-pin` recibe los cuatro `matrix-shard.json` de una ejecución, reconstruye el catálogo con el mismo reparto de shards y se niega a escribir si falta un shard, falta un escenario, el orden no coincide o sobra algo. Sigue exigiendo el Node fijado.
- **Verificación:** `m16-matrix-baseline-pin.test.ts` en `check:fast`. Con los JSON de `ba7cb0d8`, tres shards y dos shards intercambiados se rechazan, y cuatro generan los 49 escenarios. No cambia la simulación.

## 2026-11-03 — E2E: esperar la navegación al cargar e importar partidas

**Problema:** `save-load.spec.ts` podía ejecutar `page.evaluate()` durante la recarga completa al importar un archivo válido; la CI de PR #60 ([run 41723472828](https://github.com/Jonamarti/dynasty_game/actions/runs/41723472828), E2E 3/4) registró `Execution context was destroyed, most likely because of a navigation`.

**Causa:** `importGame()` persiste la partida y después ejecuta `location.search` en `reloadInto()`; las pruebas sólo esperaban un HUD no vacío, que también podía corresponder al documento anterior.

**Cambio:** esperar explícitamente `page.waitForNavigation({ waitUntil: 'domcontentloaded' })` en paralelo con los comandos Load e Import, antes de inspeccionar el estado. Se mantienen las aserciones de persistencia, errores de entrada, tick y pausa. No cambia la lógica de guardado, juego, baseline ni versiones.

**Verificación:** el fallo volvió a aparecer en `master` tras #62 ([run 41797559975](https://github.com/Jonamarti/dynasty_game/actions/runs/41797559975), E2E 3/4). Se comprueba en la CI de esta PR actualizada sobre `master` antes de integrarla. Al ser intermitente, una pasada no demuestra que haya desaparecido.

## 2026-11-02 — M16 0.16.24-alpha — pozos solo conocidos

- La IA puede buscar un pozo visible o recordado como `building:well`, pero no obtiene acceso global a pozos lejanos nunca descubiertos.
- La telemetría de `drink` reconoce `building:well` además de `water`, para no registrar un falso objetivo desconocido cuando bebe de un pozo recordado.
- Pruebas `m16-known-well.test.ts` en `check:fast`: invisible desconocido, visible, recordado, no terminado/derrumbado y clasificación del contador.
- Verificar matrices emparejadas y todos los E2E antes del merge; no modificar seeds, RNG, baselines ni formato de guardado.

