## Estado vigente — 2026-11-30 (M16, todavía alfa)

**M16 continúa activo.** Master tras la integración de #74:
[`3a078ff616db005a1353aebe5de203de8aa3527c`](https://github.com/Jonamarti/dynasty_game/commit/3a078ff616db005a1353aebe5de203de8aa3527c),
`0.16.40-alpha`. Su árbol coincide con la candidata #74 validada:
[CI completo 46389829683](https://github.com/Jonamarti/dynasty_game/actions/runs/46389829683),
[CI exacto de master 46394223401](https://github.com/Jonamarti/dynasty_game/actions/runs/46394223401)
(en curso al redactar) y [runtime 46394223464](https://github.com/Jonamarti/dynasty_game/actions/runs/46394223464)
verde. Último despliegue confirmado en este corte: `95f4c6e9` (0.16.37-alpha),
[CI 46315423249](https://github.com/Jonamarti/dynasty_game/actions/runs/46315423249),
[Pages 46316927578](https://github.com/Jonamarti/dynasty_game/actions/runs/46316927578).
No dar por publicado el nuevo SHA hasta comprobar su veredicto y despliegue.
El [plan M16](m16/README.md) conserva las decisiones y fases; [#31](https://github.com/Jonamarti/dynasty_game/issues/31) es el índice de auditoría.

### Integrado frente a pendiente

- #3/#5/#6: ocupación, madera tras enmangado y refugio de ramas integrados.
  #13/#14/#15 siguen abiertos para la evidencia de cierre; #7 (choza 3×3) sigue en borrador.
- #37/#38: veredicto global y autorización de Pages por SHA exacto integrados
  (#10/#11 aún abiertas). El CI de master tiene unit/build, cuatro matrices,
  cuatro E2E y veredicto global satisfactorios. No equivale a ausencia de rojos heredados.
- #62: referencia de matriz reconstruida desde artefactos completos; no es
  un arreglo de los defectos de simulación (#58).
- #42/#51: identidad compartida de árboles y hechos en crónicas integradas;
  comprobar evidencia de cierre de #17, no repetir las reparaciones.
- #70 revirtió el lote detallado de #63 para recuperar estabilidad; **no**
  reintroducirlo en bloque. #71/#65/#68 integradas: validez de hogar compacto,
  admisión nocturna finita y presupuesto compartido de comida fuera del mapa.
  El CI actual valida su combinación, no acredita por sí solo mejora demográfica.
- #33: contrato propuesto de cuevas integrado, no la mecánica. Pendientes
  aprobación de propiedad neutral, aforo por instancia, terreno y desempate
  (#26), después de #7. #27 requiere contrato de desgaste/usuarios y autoridad.
- #9: 98/117 E2E registrados, 15 funcionales diferidos y 4 manuales visuales;
  #59 incorpora dos más como candidato, no está fusionada.
- #73/#74: defecto reproducido de redondeo de pilas fuera del mapa, corregido
  en origen sin relajar guardados. Red/green 6 fallos antes, 8/8 después;
  #74 integrada. La reproducción combinada con #67 completa 16000 pasos,
  sin objetos inválidos, pero no resuelve las regresiones de alimentación.
- #67: candidata 82274a9 (0.16.39-alpha) conserva fingerprints 1/2/3 y supera
  2541 unit/4 E2E; matrices rojas. [Cohortes 46388601557](https://github.com/Jonamarti/dynasty_game/actions/runs/46388601557):
  en farmers 88→63 vivos, 63→82 muertes por hambre; lean 2→4 extinciones de 8.
  No fusionar por reducir stops; reevaluar tras corregir débitos y consumo.
- #75/#77: candidata c6f3f2c8 (0.16.41-alpha) corrige lotes y conservación;
  red/green 10 fallos antes, 26/26 pruebas focales relacionadas después;
  runtime 3/3. [CI 46393325505](https://github.com/Jonamarti/dynasty_game/actions/runs/46393325505)
  tiene 3 transiciones regresivas en shard 1; sigue en borrador, base anterior.
- #76/#78: candidata 3fb27fa6 (0.16.42-alpha), sobre 3a078ff6, corrige el
  alivio de porciones según débito real; fast 94/94 (10/10 nuevos).
  CI completo y red/green pendientes; no cambia el riesgo de enfermedad por evento.

### Orden aprobado para retomar el desarrollo

1. Reconciliar esta portada, las filas de M16 y el backlog #25/#31, conservando
   las fases y sus criterios de salida. No cerrar issues por una mera fusión.
2. **#75/#77, después #76/#78:** conservación de transporte y consumo real.
   Diagnosticar las tres transiciones de #77 (century: veneno y visión desde
   colinas; millers: relación entre pertenencia y conversación); no re-pin.
   Reconciliar cada candidata sobre master integrado y validar la combinación
   sin reintroducir el defecto de #73. La recogida de pilas múltiples tiene
   doble descuento de capacidad pendiente de aislamiento.
3. **#58/#67:** reevaluar acceso a despensas tras estabilizar débitos.
   Aislar filtro de planificación y llegada, veneno, reserva de tiro,
   casos de manos llenas con solo despensa; preservar la llegada dinámica.
   Comparar cohortes herders/orchard/lean/farmers/salters con mismos escenarios,
   semillas y runtime. Después, sueño y llegada física a camas/refugios (#49),
   cubierta real y cola de construcción. Reutilizar correcciones de #63 de
   una en una. #66 continúa experimental: 25 transiciones regresivas y
   requiere decisión antes de un cambio de diseño. Mantener #68.
4. Completar #7 y la escalera de refugios; #64 es candidato preferente de #18
   para investigar recuerdos de caza sin presa invisible, no aprobado para merge.
   #45/#52/#60 quedan como alternativas/evidencia. #56 (#55) solo tras demostrar
   viabilidad del inicio sin obras impuestas. No mezclar estos experimentos.
5. Concretar cuevas #26 y mantenimiento #27 con el propietario; ejecutar 14.G
   (#28), cohortes band/century de 20 semillas por brazo y mismo runtime.
   Seguir etapa 4 de control, luego 4.0 (#30) sin integrar la variante sin
   planificador. Después, previsión, asambleas, mundo físico, economía y demás
   etapas según el plan. No saltar gates ni cambiar decisiones D-x sin consulta.

### Flujo y punto de recuperación

Una rama y PR por bloque; revisar HEAD de master y de la PR antes de editar.
Cambios funcionales: versionado según AGENTS.md, prueba que falle antes y pase
después, verificación focal, comparación reproducible y gate completo del SHA
de integración. No re-pin para maquillar regresiones, no desactivar checks ni
forzar Pages. Mantener determinismo, streams RNG y continuidad de guardados de
la misma versión; no implementar migraciones de partidas alfa antiguas.
El CI permanece como autoridad de publicación. Registrar resultados y bloqueos
en la issue correspondiente, con SHA, comandos, semillas, runtime y artefactos.
Las tareas independientes (#9, revisión documental #25, confirmación #17)
pueden avanzar en ramas separadas; no confundir resultados de ramas o commits.
No se han ejecutado nuevas cohortes en esta reconciliación.

---

## Historial — estado declarado 2026-11-02 a 2026-11-29 (M16; superado por el corte anterior)

**M16 es el plan de desarrollo activo**, en `0.16.x-alpha`; la versión alfa no
se abandona sin decisión expresa del propietario. El protocolo de fases está
en [m16/README.md](m16/README.md) y la auditoría con dependencias, en
[issue #31](https://github.com/Jonamarti/dynasty_game/issues/31). Los informes
de M15 que aparecen más abajo son **históricos**, no instrucciones para iniciar
otra vez M15 ni una señal de que las fases M16 estén cerradas.

Corte de referencia: `master` `c87bf268` (2-11-2026). En GitHub se han integrado
las PR #3, #5, #6 (ocupación, hacha, refugio inicial), #33 (contrato de cuevas),
#35 (protección de capturas), #36 (inventario E2E), #39 (runtime fijado),
#46 (pozos conocidos), #47 (diagnóstico de matrices), #48 (E2E de equipo),
#50 (testigo de presa desconocida) y #40 (diagnóstico de identidad de grafo).
**Una PR integrada no cierra automáticamente su issue ni acredita el resultado
de una cohorte.**

Prioridades actuales y dependencias:

- **15-12-2026 (#167/#136):** recuperar la reparación independiente de aceptación del destinatario en comidas directas. Las dos ingestas conocidas de generations en el diagnóstico 49017482782 ocurren durante give, no hidratación autónoma; conservar ignorancia, entrega física y consumo explícito. Validar la candidata exacta y la ruta real antes de integrar; mantener separado el riesgo propio de último recurso.

- **11-12-2026 (#204):** separar la corrección física de capacidad de hueso/tendón de #206. Validación independiente 48891249081: 18/18, R13 intacto, ningún bloqueo ni aplazamiento nuevo frente a 040a8f68. Completar CI exacto antes de integrar; reconciliar #206 sin duplicar la prueba ni el cambio físico. Las regresiones de autonomía de #206 y las de #199/#205 siguen abiertas.

- **10-12-2026 (#187):** #193/#194 aprobadas individualmente sobre a0d8466; reconciliación conjunta de las dos correcciones del jugador sobre master e37ace0, versión candidata 0.16.63-alpha. Verificar los quince casos focales, continuidad actual, R13, E2E y comparación exacta de matrices (master ya tiene diez bloqueos de #184). No declarar verde un CI rojo. Las tareas autónomas #190/#192 pasan al seguimiento #200, no fusionarlas como parte de esta reparación.

- **29-11-2026 (#68):** reconciliado presupuesto de comida compartida sobre #65 y #71; validar las cuotas, conservación y continuidad JSON en CI completo una vez integrada #65. No modificar la baseline.

- **29-11-2026 (#65):** reconciliar admisión de hogares fuera del mapa sobre #70 y #71, sin restaurar los cambios detallados de #63. Validar CI y cohortes, mantener referencia y conservar la dependencia de #71 hasta su integración. #68 requerirá actualización posterior.

- **29-11-2026:** #70 integrada tras CI verde (2517 pruebas, cero regresiones nuevas, tres fingerprints correctos). Recuperar por separado la validación del hogar compacto; después reconciliar #65 y medir demografía. No volver a introducir el lote #63 ni cambiar la baseline sin evidencia.

- **Bloqueante CI (28-11-2026):** #69 reproduce en master las regresiones de #65. Evaluar primero una reversión temporal de #63 conservando #42/#51; no re-fijar baseline. Si recupera estabilidad, volver a aplicar de forma aislada y verificada los cambios de sueño/refugio. #65 depende de `isUsableRoof` de #63 y necesita reconciliación si se integra la reversión. No fusionar #64–#68 hasta recuperar master.

- **#58 (27-11-2026):** correcciones propuestas por inspección estática de descanso: normalizar la presión de comodidad frente a fatiga, corregir el último tramo hacia la cama y compartir con la IA los límites de hambre y sed que interrumpen dormir/descansar y liberar de inmediato las plazas de construcción de obras abandonadas, y separar la capacidad real de refugio de la proyectada para elegir diseños y patrocinadores, reconocer la cubierta real al descansar sobre mobiliario y descartar hogares compactos inválidos; verificar primero el test focal y luego las mismas semillas de `herders` y `orchard`. No dar por resuelto el problema demográfico ni cambiar la baseline sin evidencia.

- **CI:** [#8](https://github.com/Jonamarti/dynasty_game/issues/8) mantiene
  regresiones heredadas en las matrices; la pila #34 → #37 → #38
  (inventario estricto, veredicto global y Pages seguro) sigue sin integrarse.
  [#9](https://github.com/Jonamarti/dynasty_game/issues/9) conserva pruebas E2E
  funcionales diferidas pese al inventario de #36.
- **Persistencia actual:** [#17](https://github.com/Jonamarti/dynasty_game/issues/17)
  tiene evidencia de pérdida de alias entre crónicas de actor y víctima tras
  guardar/cargar; #40 es diagnóstico integrado, #51 es una corrección en
  borrador. #42 (definiciones de árboles) también permanece en borrador.
- **Conocimiento de la IA:** [#18](https://github.com/Jonamarti/dynasty_game/issues/18)
  detecta caza de presas invisibles de otra especie junto a manadas recordadas.
  #45 provoca regresiones; #52 ensaya rastrear el lugar conocido en vez de
  perseguir el animal desconocido. Ambas siguen en borrador.
- **Refugios y economía:** #49 corrige una incoherencia de entrada física bajo
  techo, pero causa regresiones nuevas en las cuatro matrices y no resuelve
  todavía el frío de `orchard`. No fusionar ni modificar la baseline para
  ocultarlo. La choza 3×3 de #7 también requiere reconciliación y pruebas.
- **Planificación:** [#25](https://github.com/Jonamarti/dynasty_game/issues/25)
  sigue abierta para reconciliar tarjetas, dependencias, dudas y flujo de
  agentes remotos; esta actualización solo corrige la portada del estado.

Los cambios funcionales requieren pruebas de capacidad, E2E, matriz emparejada
y análisis de nuevos PASS→FAIL/NA; los rojos heredados no se convierten en
verdes ni se re-pinnean automáticamente. La política de guardados en
[AGENTS.md](../AGENTS.md) exige continuidad dentro de la **misma versión
actual**; la compatibilidad de partidas alfa antiguas queda aplazada hasta beta.

---

## Historial — estado declarado el 2026-10-16 (M15)

En aquel corte, M15 seguía siendo el único plan activo y **permanecía abierto**.
El estado autoritativo de sus fases era [m15_plan.md](m15_plan.md); esta página
conserva el diario de decisiones y entregas históricas debajo de ese resumen.

- **Respuesta a ataques (2026-10-16):** arreglado el ataque autónomo repetido
  contra un KO, con motivo visible y filtro del scorer. La orden explícita
  sigue disponible. Tests focales y E2E bilingüe pasan; la cohorte integrada
  de veinte semillas está en marcha, por lo que `answered` sigue abierto.
  [Contrato](m15_attack_response_20261016.md).
- **Producción compacta (2026-10-16):** nuevo instrumento por escenario,
  semilla y día/estación. `salters` ofrece procesado observado en las cuatro
  estaciones; `farmers` no ofrece trabajo agrícola a cuarenta ni a cien días
  en las tres semillas observadas. La traza registra cereal cosechado, pero
  ningún molino/campo proyectado; revisar la cola de obras básicas antes de
  elegir tasas para el compacto.
  [Contrato y resultados](m15_production_cohort_20261016.md).

- **NPCs hambrientos en `idle` (2026-10-16):** la cohorte emparejada de 20
  semillas `lean` no justifica aumentar el peso de búsqueda: a 2,0, `idle`
  con hambre alta bajó ~3%, pero supervivencia fue 1,8% y hubo 317 muertes
  adultas por hambre; a 0,28 fueron 2,9% y 323. Se mantiene 0,28. El caso
  sigue abierto; `remembered_empty_walk` merece investigación causal.
- **Selector del mundo (2026-10-15):** las comarcas de la cuadrícula ya
  distinguen litoral e interior por una muestra de terreno y color. Captura
  fechada bajo `artifacts/screenshots/m15-comarca-choice-2026-10-15T17-55-22-915Z/`.
- **Motivo de falta de tierra (2026-10-15):** mar abierto muestra que no hay
  tierra firme al alcance y desactiva el inicio; una región costera sin tierra
  realmente alcanzable explica el rechazo al pulsar Empezar. La selección de
  comarca sigue mostrando su porcentaje y mínimo. Captura en
  `artifacts/screenshots/m15-open-ocean-refusal-2026-10-15/`.
- **Peces en costas largas (2026-10-16):** comparación geográfica completa de
  veinte parejas × 9.000 ticks, mismo stock/cuota y checkpoint inicial salvo
  posiciones de peces. No justifica cambiar la distribución gaussiana:
  uniforme obtiene +3,4% de nutrición y +1,2 puntos de supervivencia agregada,
  con once empates por semilla. Alcance: un perfil de bahía, sin conclusión
  general para hábitat/cuota. [Informe y CSV](m15_fish_cohort_20261016.md).
- **Verificación integrada (2026-10-16):** suite estable de 319 archivos:
  2.336 pruebas pasan y una se omite; corregida la expectativa incidental de
  `salters`. La matriz termina con 118 fallos en 43 escenarios (17 sin
  fallos), 1.810/1.928 checks aplicables. Solo cambia `lean`; dos checks
  pasan a `n/a`, lo que no equivale a mejora. E2E estable pasa 185/185 con
  salida limpia. La matriz conserva sus fallos de calibración.
  [Revisión y puertas](m15_closeout_20261016.md).

- **Fase 17, arte de trabajo:** el 13 de octubre se entregaron las poses de
  vestir pieles, teñir, extender compost, atender el banquete, tallar
  inscripciones, vendar heridas, pensar una idea y prototipar. Cada cambio
  funcional tiene pruebas, contrato, changelog y captura bajo
  `artifacts/screenshots/`. La fase sigue abierta para otras familias de trabajo
  sin gesto propio.
- **Fase 16, hogares:** la cohorte doméstica ya se ejecutó el 13 de octubre.
  Las tres builds comparadas dieron 45,6%, 45,4% y 45,7% de supervivencia;
  las diferencias por seed fueron mixtas y casi ningún NPC colocó muebles.
  Es una muestra descriptiva, no una calibración. Ver
  [protocolo de hogares](m15_homes_cohort_protocol.md) y `m15_calibration.md`.
- **Fase 41, calibración y cierre:** la cohorte `century` de 20 semillas
  del 13 de octubre dio supervivencia media 45,6%, `recovered` 0/42
  censuradas, `answered` 83,3% (35/42, objetivo ≥90%) y `firemaking` 4/20
  (20%, objetivo ≥50%). No se cambió ningún coeficiente. La causa de
  recuperación insuficiente y del proxy `answered` sigue abierta; la matriz
  `sim:check:all` y la suite unitaria también conservan fallos heredados.
  Véanse [calibración](m15_calibration.md) y [bugs](bugs.md).
- **Fase 41, nueva cohorte `generations` (2026-10-13):** supervivencia 6,0%,
  extinciones 10/20, colapso 19/20, `recovered` 0/59 censuradas y `answered`
  81,8%. Sin comparación emparejada ni ajuste de parámetros; M15 sigue abierto.
- **Conservación:** 15c continúa apagada hasta tener una comparación económica
  emparejada que mida una mejora real. El test del scorer de 15d confirma la
  elección de conserva bajo sus condiciones, pero el selector autónomo no la
  consume en invierno de forma suficiente; no se afirma mejora económica.
- **Documentación de arquitectura:** revisada el 13 de octubre para reflejar
  los contratos vigentes; no cierra por sí sola la calibración de M15.
- **R6, plan 2.2b (2026-10-15):** resuelto. La retirada de una obra NPC deja
  un aviso localizado en el sitio además de la entrada en la crónica del
  proponente; la UI respeta la visión del jugador.
- **E2E UI, 2026-10-13:** la matriz de 172 casos pasa completa en
  `0.15.131-alpha`, incluidos `inscription-animation`, `tend-animation`,
  `ponder-animation` y `prototype-animation`. Para
  evitar el Vite huérfano del `webServer` de npm en Windows, la matriz se corrió
  contra un servidor Vite iniciado de forma separada; el detalle está en el
  changelog.

El historial siguiente se conserva como registro: sus estados y frases de
“siguiente fase” corresponden al corte fechado de cada entrada, no al checkout
actual.

**Avance del 2026-10-12 — fase 16, contrato de cohorte doméstica:**
`sim:seeds` registra por semilla hogares completos, superficies nocturnas,
deltas de confort/seguridad, calidad física/efectiva, craft/colocación NPC y
mortalidad por hambre por edad; los denominadores vacíos dan `n/a`. Los
controles experimentales `motivation.comfortDriveEnabled` y
`motivation.sleepQualityEffectsEnabled` permiten ablaciones A/B por `--set`,
ambos activos por defecto. La instrumentación no midió por sí misma la
calibración. La cohorte descrita en el resumen vigente está en
`m15_calibration.md`.

**Avance del 2026-10-12 — fase 16d, alfombra de piel:** una piel con cordaje
produce una superficie interior de calidad 1,0; el NPC la fabrica cuando no
hay un lecho mejor. No añade tiradas ni estado guardado. Sin calibración o
resultado demográfico. Ver [contrato 16d](m15_phase16d_bedding.md).

**Avance del 2026-10-12 — fase 41, calibración M15 aún abierta:** la cohorte
`generations` de 20 semillas terminó con 14,7% de supervivencia, 9 extinciones
y solo 2 mundos por encima de su punto mínimo. La ablación `lean` sin
depredadores mantuvo 20/20 colapsos y apenas movió la supervivencia de 4,5% a
4,9%; no aisló la causa alimentaria. No se cambiaron parámetros. Faltan
diagnosticar persistencia/recuperación y `answered`. Una segunda ablación
emparejada, con arbustos genéricos presentes todo el año, subió `lean` a 12,8%
y redujo hambre de 489 a 408 muertes, pero siguió con 18/20 colapsos y 3
extinciones; no se cambió la configuración global. Quitar el coste metabólico
de lactancia no rescató `lean` (5,3%, 486 muertes por hambre, 4 extinciones).
La nueva cohorte `generations` sin estacionalidad de bayas mejoró supervivencia
a 16,8%, hambre a 168 muertes y colapsos a 13/20, pero mantuvo 9/20
extinciones y solo 3 mundos sobre su mínimo; no cambia la configuración global.
Faltan resolver persistencia/recuperación y `answered`, y revisar arquitectura
antes del cierre. En 15d, el control focal de conserva invernal discrimina
recetas presentes/ausentes, aunque el escenario autónomo sigue en 0/3; 15c no
se activa hasta tener evidencia económica válida. Dos reruns verificaron que
la tanda natural sigue disponible dentro del invierno y se consume fuera de él;
el bando come tres veces durante ese invierno, pero elige manzana/carne y no
selecciona las conservas en el inventario. La causa de esa selección sigue sin
aislarse; los resultados favorables con hambre/stock preparados no prueban
autonomía.
[Resultados](m15_calibration.md).

**Avance del 2026-10-12 — 14c, remiendo autónomo:** adultos NPC pueden remendar
una prenda propia dañada que no llevan puesta si no les frena una necesidad.
El scorer reusa la orden interrumpible y la caja de progreso de cada unidad;
usa sastrería completa cuando lleva el kit y, en otro caso, cuerda con el tope
habitual. No recogen prendas/materiales ni cambian el ritmo de desgaste; la
prioridad no está calibrada por cohortes. [Contrato](m15_garment_condition_design.md).

**Avance del 2026-10-11 — 14c, bolsillos:** túnica cosida y de lino y abrigo con alamares aportan cuatro unidades; parka, dos. Sólo cuenta la prenda propia en su hueco vestido. El lector compartido aumenta capacidad agregada y límites por objeto pequeño, sin aumentar los límites de comida o cargas grandes. Cambiarse o perder la última prenda reconcilia el exceso en montones físicos; el guardado deriva la capacidad del equipo canónico. [Contrato](m15_phase14c_pockets.md). Siguen propiedad de condición, desgaste/remiendo, curtido y estatus opcional; no se cierra 14c/14e ni M15, ni se afirma mejora económica.

**Avance del 2026-10-11 — 14c, retirada por calor:** los NPC pueden quitarse una capa cuyo abrigo han probado cuando el ambiente es cálido y la deuda de frío ya es baja. Se conserva la prenda, las órdenes del jugador y las armaduras dedicadas; los umbrales están en configuración. [Contrato](m15_phase14c_heat_removal.md). No existe aún una necesidad de sobrecalentamiento ni se afirma mejora demográfica. Bolsillos y propiedad física para desgaste/remiendo siguen pendientes; 14c/14e y M15 continúan abiertos, con cohortes/matriz diferidas.
**2026-10-10: 14c, creencias de abrigo entregadas.** Experiencia propia
atribuible a la ropa, hipótesis de observación pública y decisiones de
vestido/confección por expectativa con prueba de curiosidad acotada.
[Contrato](m15_phase14c_warm_beliefs.md). Siguiente corte pequeño: retirada
autónoma por calor. Desgaste/remiendo necesitan primero
[condición y transferencias por prenda](m15_garment_condition_design.md),
para no renovar ropa al quitarla o cambiar de dueño. Quedan bolsillos y
curtido; 14c/14e y M15 siguen abiertos. Se reserva el presupuesto restante
para verificar y guardar esta funcionalidad. Notas inferiores históricas.

**2026-10-10: 14c, falda de fibra entregada.** Técnica propia de Ropa,
paja física, abrigo sólo puesto, sustitución en cadera y arte generado.
[Contrato y captura](m15_phase14c_fibre_skirt.md). El catálogo inicial de
prendas está implementado. Siguiente: desgaste y remiendo con estado
persistido; después curtido con lector real. También quedan bolsillos,
creencias de abrigo y retirada por calor. Se para antes de iniciar esa
base más amplia para reservar presupuesto de verificación. 14c/14e y M15
siguen abiertos; cohortes y matriz pesada diferidas. Las entradas inferiores
conservan el estado histórico de cada entrega.

**2026-10-10: 14c, taparrabos entregado.** Cadera física, lasca/hacha retenida,
abrigo sólo puesto y arte generado. [Contrato y captura](m15_phase14c_hip.md).
Siguiente: falda de fibra; después curtido/desgaste/remiendo, bolsillos,
creencias y retirada por calor. Se cierra la sesión antes de iniciar otro corte.
La versión `.47` corrige la omisión de la capa visual base; el check original
de 360 píxeles vuelve a pasar. [Verificación](m15_phase14_hip_tailors_verification_20261010.md).

**2026-10-10: 14e, instrumento tailors entregado.** Vestido autónomo de gorros
suministrados y abrigo medido en sondas del mismo cuerpo. [Contrato](m15_phase14e_tailors.md).
Faltan confección autónoma, desgaste/remiendo y cohortes. 14e y M15 siguen abiertos.

**2026-10-10: 14c, subred Ropa entregada.** Sastrería/hilado/tejido y recetas con entradas externas reales. [Contrato y captura](m15_phase14c_clothing_web.md). Siguen taparrabos/falda de fibra, curtido, bolsillos, desgaste/reparación, creencias de abrigo y retirada por calor, escenario tailors. 14c y M15 siguen abiertos; no se declara mejora económica ni se ejecutan cohortes.

**2026-10-10: 14c, manto de lana entregado.** Paño de lana físico, abrigo sólo puesto y sustitución de capa sin sumar ambas. [Contrato y captura](m15_phase14c_wool_cloak.md). Sigue subred Ropa; catálogo inicial restante, bolsillos/desgaste/reparación pendientes.

**2026-10-10: 14c, túnica de lino entregada.** Tela/hilo, aguja retenida, abrigo del torso y capa visual de lino. [Contrato y captura](m15_phase14c_linen_tunic.md). Sigue manto de lana y subred Ropa; bolsillos/desgaste/reparación pendientes.

**2026-10-10: 14c, parka con alamares entregada.** Nodo de receta, materiales físicos, abrigo sólo puesto y capa con cierres de hueso. [Contrato y captura](m15_phase14c_toggles.md). Siguen túnica de lino y manto de lana; bolsillos/desgaste/reparación pendientes.

**2026-10-10: 14a–14b, ropa puesta entregada.** Abrigo/armadura en slots del cuerpo, calor y protección sólo vestidos, órdenes cortas, apariencia y limpieza al perder propiedad. [Contrato](m15_phase14_worn_clothing.md). Catálogo, bolsillos, deterioro y reparación14c siguen pendientes.

**2026-10-10: 15a, instrumento por origen entregado.** Pérdidas secas/reales y nutrición en inventario personal, almacén, obra y montón. [Contrato](m15_phase15a_spoilage_sources.md). Cohortes de veinte semillas y activación15c siguen diferidas por AGENTS.md; tasa por defecto cero.

**2026-10-10: 16d, lechos y camas entregados.** Recetas con materiales alternativos, colocación dentro del hogar, persistencia y recuperación según superficie. [Contrato y captura](m15_phase16d_bedding.md). Autonomía y otros muebles pendientes.

**2026-10-10: conocimiento de madera corregido.** La búsqueda amplia de árboles para obras sólo acepta visión actual o memoria personal. Regresión negativa confirmada; no se relaja people-act-on-what-they-know.

**2026-10-09: fase 36 cerrada funcionalmente.** Noticias personales por contacto, caravanas físicas con campamento y regreso, incursiones desde destinos conocidos y casas rivales persistentes. Cinco commits de funcionalidades/arreglo y uno de captura; versión 0.15.7-alpha. [Verificación y capturas](m15_phase36_verification_20261009.md). Sigue **fase 41, revisión final y calibración de M15**: 37–40 ya están entregadas. Stock macro por objeto y los límites LOD siguen registrados en bugs/M16; no se declara producción macro calibrada ni mejora económica. Cohortes y matriz pesada continúan diferidas por instrucciones del propietario. Las notas inferiores son históricas.

**2026-10-09: fase 35 cerrada funcionalmente.** Canoa, viajes fechados, rastra/carro, asnos/caballos vivos y vela entregados en cuatro commits con docs/pruebas/capturas. Siguiente fase: **36, noticias y caravanas**; el nodo trade ya existe, faltan noticias, caravanas, incursiones y continuidad de casa rival. [Contrato](m15_phase35_transport.md) y [verificación](m15_phase35_verification_20261009.md). Conservación manufacturada, lotes de reloj que crucen una llegada y pases LOD/demografía de tránsito quedan registrados; cohorts/matriz y calibración anual continúan diferidas. Las notas que siguen son históricas.

**2026-10-09: implementación de fase 34 reunida.** Ya se puede salir por un borde, llevar seguidores aceptados, proponer una migración, explorar y volver dos días después. WorldState mantiene una autoridad detallada y avanza cuerpos/ecología físicos fuera del mapa; reentrar conserva IDs, existencias y memorias. La interfaz y la llegada real tienen capturas en artifacts/screenshots/m15-phase34-travel-2026-10-09T-04/. El control corto de sequía y su negativo, la fisión y la conservación de cohortes pasan. Ver [contrato](m15_phase34_travel.md). La siguiente fase funcional es **35, transporte**. La puerta empírica lod-matches-detail, la economía agrícola/artesanal fuera del mapa y los costes de avance largo siguen en LOD/calibración; no se declara una mejora de supervivencia. Las notas de entregas anteriores debajo son históricas.

**2026-10-09: fase 34, deterioro físico fechado.** Barridas de medianoche del
escrow con carry, conservación explícita y snapshots independientes. Tasa cero
conserva contenido; todos los barridos se validan antes de publicar. Sigue
intercalar consumo/producción físicos, conciliar reservas, autoridad global,
perfil/ecología corregidos y materialización. [Contrato](m15_phase34_decay.md).
No cambia UI ni se habilita el cruce. Cohortes/matriz diferidas durante M15.
**2026-10-09: fase 34, retirada física de raciones.** El escrow descuenta
alimentos por prioridad explícita con validación atómica, preserva los materiales
y carry y devuelve el déficit. El puente debe retirar `withdrawn` del ledger,
no la producción ya consumida. Sigue materializar producción/almacenamiento,
liquidar jornadas incompletas y conectar autoridad/cruce.
[Contrato](m15_phase34_rations.md). Cohortes y matriz diferidas durante M15.
**2026-10-09: implementación funcional del LOD paso 1c reunida.** El motor detached de banda conecta comida/agua finitas con cuerpos reales, demografía, técnicas estacionales, cultivo/molienda, oferta compartida por comarca y snapshots completos con jornada parcial. Guarda cuotas de quien murió a mitad del día, devuelve comida no consumida, limita mano de obra/técnicas y conserva identidad/parentesco/streams. [Contrato y verificaciones](m15_compact_band.md).

Sigue **paso 2 / fase 34: cruce del borde y TileLedger**. El puente debe transferir autoridad una vez, extraer existencias físicas para evitar doble conteo, agrupar bandas por comarca, corregir el perfil y resolver la primera jornada parcial; el runtime admite transferencia inicial y guardados en cualquier tick. Simulation todavía no lo llama. **Calibración y puerta lod-matches-detail pendientes del paso 4**: el muestreo corto de cosecha no calibra estaciones ni alimentación infantil/agua, y las dos aserciones heredadas de correspondencia/difusión siguen sin relajarse. Cohortes y matriz pesada diferidas por AGENTS.md.

**2026-10-15: tope costero, revisión posterior.** El perfil reduce el techo de nodos de 3× a 1,5× la cuota clásica y los bancos de peces, reeds y clay banks se colocan sin repetir casilla en mapas geográficos. Los peces ahora se agrupan con pesos gaussianos alrededor de centros; el total aún depende del hábitat somero y no calibra la abundancia según caudal o superficie marina:

- **Peces proporcionales al agua.** El límite nuevo reduce el extremo, pero costa, río ancho y riachuelo aún dependen del hábitat somero medido, no de una curva calibrada por caudal/área marina. Mantener cohortes antes de afirmar balance.
- **El pescado no se recoge como una piedra.** En aguas someras, a mano y sin herramientas: marisco, cangrejos y lo que viva en la orilla (recolección costera). La pesca de verdad es otra cosa: zonas de concentración de peces y **caña de pescar**, una tecnología por descubrir. Hoy `fishing` es una práctica con lanza que solo multiplica el rendimiento, y existe `fish_trap` (red y cestería); revisar cómo encajan caña, red y nasa con la regla de la casa de no declarar contenido inerte.

**2026-10-08: pendientes del propietario sobre agua, pesca y biomas duros (sin fase asignada todavía).** Dictados al revisar el paso 1b del LOD (`m15_simulation_lod.md` §0):

- **Peces proporcionales al agua.** La anotación original de 2026-10-08 describía mapas que podían saturar 150 bancos; ese límite se redujo después. Sigue pendiente calibrar cuántos peces corresponden a la anchura del río y la superficie marina: una isla o costa, muchos; un río ancho (Danubio, Ebro), muchos; un riachuelo, pocos. Evitar comida prácticamente infinita.
- **El pescado no se recoge como una piedra.** En aguas someras, a mano y sin herramientas: marisco, cangrejos y lo que viva en la orilla (recolección costera). La pesca de verdad es otra cosa: zonas de concentración de peces y **caña de pescar**, una tecnología por descubrir. Hoy `fishing` es una práctica con lanza que solo multiplica el rendimiento, y existe `fish_trap` (red y cestería); revisar cómo encajan caña, red y nasa con la regla de la casa de no declarar contenido inerte.
- **Bioma de desierto en el mapa local.** El mapa detallado no tiene arena: un desierto se pinta con hierba y conserva 17 manadas. Hace falta el bioma y sus reglas de hábitat. La tundra igual: partidas más duras a propósito.
- **Agua en el desierto.** Del subsuelo (pozos, `well` ya existe), de plantas (cactus) y otras fuentes; todo sin implementar.

**2026-10-08: fase 40 cerrada funcionalmente.** Seis nodos, recetas/herramientas/arado y un check corto por nodo. Sigue la calibración final de M15; cohortes y matriz diferidas según instrucciones del propietario. Difusión de pueblos y deuda económica en [M16](m16_notes.md), sin cambiar umbrales. [Resultados y límites](m15_phase40_iron.md).

**2026-10-08: fase 40f (`ploughshare`) entregada.** Arado físico, equipo de tiro reservado y rendimiento guardado en el cultivo; siembra manual conservada. Falta registrar la puerta corta de extracción `bog_iron` para cerrar la cobertura de los seis nodos. Calibración/cohortes diferidas a M16. [Detalle](m15_phase40_iron.md).

**2026-10-08: fase 40e (`iron_tools`) entregada.** Cuatro herramientas conectadas a los trabajos existentes; pala de hierro a 6×. Sigue el arado de reja `ploughshare` (40f). Cohortes diferidas y regresión de difusión documentada para M16. [Detalle](m15_phase40_iron.md).

**2026-10-08: fase 40d (`carburising`) entregada.** Acero y espada con filo real en combate y caza. Siguen `iron_tools` (40e) y el arado `ploughshare` (40f); las cohortes económicas continúan diferidas. [Detalle](m15_phase40_iron.md).

**2026-10-08: fase 40c (`forging`) entregada.** La lupia se trabaja en el conjunto de yunque y martillo de piedra para producir `wrought_iron`, con orden real y la ejecución compartida. Quedan `carburising`, `iron_tools` y `ploughshare`; no se cierra la fase 40 ni se afirma mejora económica. Cohortes diferidas. [Detalle](m15_phase40_iron.md).

**2026-10-07: fase 40b (`bloomery`) entregada.** La lupia se obtiene de mineral y carbón en el horno; el check corto con orden detecta la receta ausente. Se registra para M16 una regresión nueva de difusión entre pueblos (0,32 → 0,43; test < 0,4), sin ajustar tasas ni aserción. Siguiente entrega: `forging` (yunque, martillo y hierro forjado), después `carburising`, `iron_tools` y `ploughshare`. No se ha medido la producción autónoma de hierro ni se cierra la fase 40. Capturas: `artifacts/screenshots/m15-phase40-bloomery-2026-10-07/`. [Detalle](m15_phase40_iron.md).

**2026-10-12: fase 13d, munición de proyectiles.** `sling`, `bow` y `atlatl`
usan sílex, flechas y dardos físicos, consumidos en impacto y fabricables con
recursos existentes. La honda sigue limitada a liebres. La mecánica queda
implementada; siguen pendientes la pantalla 13c y la cohorte de 20 semillas,
diferida por la regla de verificación M15.
[Detalle](m15_phase13_subwebs.md).

**2026-10-07: fase 40a (`bog_iron`) entregada; continúa fase 40.** El mineral, su pasada y stream independiente, la puerta de minería y la era de Hierro están implementados. Sigue con `bloomery`, `forging`, `carburising`, `iron_tools` y `ploughshare`, cada nodo en su commit focal con documentación y tests. El mapa geográfico solo tiene proxy de humedad/orilla para hierro; Atlas aún no modela humedales explícitos. Evidencia visual: `artifacts/screenshots/m15-phase40-bog-iron-2026-10-07/`. [Detalle](m15_phase40_iron.md).
# Next steps

**2026-10-06: fase 30 cerrada; siguiente, fase 31 (el globo).** Entregadas
agua dulce/salada, cauces compartidos en giros, vados globales, herencia en
zanjas, pesca en río/lago/costa, leche hidratante y puente efectivo de fruta/pozo.
Clásico conserva mar potable y treinta estados persistidos idénticos al
commit anterior a toda la fase. `frontier` pasa 2/2 y la cohorte 3/3; veinte
semillas de cinco años terminan sin deshidratación ni bebida marina autónoma.
Hay 31 muertes por hambre: no se afirma resolver la economía. Typecheck,
1.111 tests, 162 archivos, 83 e2e y soak pasan. La matriz conserva 116 fallos
previos y sigue roja. El navegador conserva selección clásica; la selección
global llega con sus fases posteriores. Salinas siguen en 15 y las deudas de
coste de 27 y fuentes de 29 permanecen separadas.
[Evidencia](m15_phase30_verification_20261006.md).
Capturas: `artifacts/screenshots/m15-phase30-closed-2026-10-06T-03/`.

**2026-10-05: fase 27 implementada; puerta económica abierta.** Profundidad,
vadeo, humedad, pesca en agua con lanza equipada y natación están entregados,
con negativas visibles, manos/cesta compatibles y ahogamiento determinista.
Typecheck, 1.056 unitarios, 80 e2e, soak y seis checks de `shallows` pasan.
La matriz sigue roja (106 → 112 fallos). Las 560 parejas están completas:
siete escenarios exceden tres puntos de coste, hasta −20,09 en `conquest`.
Siguiente: aislar el mecanismo económico antes de declarar cerrada la fase;
no elevar el umbral ni elegir un coeficiente por una semilla.
[Medición, sondas y datos](m15_phase27_verification.md). Agua dulce e inicios
geográficos poblados esperan a 30.
**2026-10-04: fase 29, geografía y WorldState.** main crea/reconstruye la isla
clásica desde una raíz con IdSpace y Simulation actual. La geografía distingue
clásico/aleatorio/Tierra sin mezclar relieve normalizado y metros. El atlas
ofrece perfiles de comarca continuos y categorías de su región de origen.
Los perfiles ya se aplican al terreno local y a las puertas regionales de
cereal/sílex en una ruta de inspección sin población. Siguiente: conectar agua
dulce local y salinidad antes de ofrecer inicios geográficos poblados y
selección global; fuentes/paleoclima y world:bench pendientes. La fase 28 ya
tiene carga y autoridad; scheduler/transiciones individuales siguen en 32.
[Contrato de generación y límites](m15_phase29_local_generation.md).
Los dos atlas terrestres se han regenerado tras corregir el origen longitudinal
NOAA y el muestreo de clima Beck. Regresiones de columnas/gradiente e Iberia
protegen la ubicación; [contrato](m15_phase29_atlas_alignment.md).

**2026-10-03: checkpoint coordinado, fase 28.** Objetos/agendas ya se unen
con config/IDs, roster, terreno y reloj/RNG en un estado independiente y
canónico. Verificación: 957 unitarios, typecheck y 74 e2e pasan; 27 escenarios
mantienen sus mismos 108 fallos y todas las métricas de checks. Siguiente:
cargador de Simulation sin generación y continuación idéntica durante trabajo,
fronteras diarias y sucesión; después transferencia de autoridad y compacto/LOD.
[Contrato](m15_phase28_checkpoint.md).

**2026-10-03: herramientas, fase 11d.** Preparación automática, herramientas
efectivas en mano y conservación al soltar; cuenta atrás independiente y brazos
del bebé respetados. Quedan recogida de herramientas de oficio y controles
manuales. `lean` final 4,0% frente a 4,2%; `century` 77,4% frente a 77,6%,
dentro de los límites declarados, sin establecer una mejora.
La matriz sigue roja (104→108 fallos); doce checks pierden aplicabilidad.
[Contrato](m15_tool_equipment.md).

**2026-10-03: fabricación, fase 17.** Cuatro gestos con estación/receta válidas,
pausa y cancelación comprobadas desde una orden, sin leer requisitos privados
en el renderer. Quedan otras familias y materiales/productos en las manos.
[Contrato](m15_craft_animation.md).

**2026-10-03: tala, fase 17.** Cuatro golpes con progreso real del tronco,
pausa y cancelación comprobadas desde una orden. Quedan otras
familias de trabajo. [Evidencia](m15_chop_animation.md).

**2026-10-03: gesto de cavar, fase 17.** Cuatro golpes de herramienta,
probados desde una orden real, pausa e interrupción; arte y captura revisados.
Tala y fabricación ya tienen su gesto; quedan otras familias. [Evidencia](m15_dig_animation.md).

**2026-10-03: banco RNG, fase 28.** Reloj y 15 ubicaciones RNG se capturan a
un tick común, conservando aliases y continuidad. Objetos/agendas ya están
compuestos; queda aplicación al motor. [Contrato](m15_phase28_streams.md).

**2026-10-03: terreno y suelo, fase 28.** El libro JSON v1 conserva regiones,
relieve excavado y recuperación de suelo sin regeneración. Objetos/agendas ya
están compuestos; siguiente: carga ejecutable. [Contrato](m15_phase28_world.md).

**2026-10-03: checkpoints de ejecución, fase 28.** RNG y reloj tienen
checkpoints JSON v1 independientes con continuidad exacta y validación estricta.
Los streams/agendas ya se componen junto al roster y el terreno;
no hay aún carga de Simulation ni LOD. [Contrato](m15_phase28_execution.md).

**2026-10-03: fase 28, roster coordinado.** `RosterRecords` v1 compone entidades
y grafos sociales a un tick común, conserva muertos retenidos y membresía activa
por separado y valida pertenencias antes de devolver arrays/mapas canónicos.
No registra ni transfiere entidades a una simulación viva. La entrega conjunta
grupos/roster pasa typecheck, 909 unitarios y 70 e2e; nueve hashes coinciden y la
matriz conserva sus mismos 104 fallos heredados en 27 escenarios. Siguiente:
libros del mundo, RNG/agendas, carga y transferencia con un único dueño antes
de activar compacto/LOD. [Contrato](m15_phase28_roster.md).

**2026-10-03: fase 28, bandas/manadas compartidas.** `IdSpace` v2 conserva los
IDs históricos del mundo aislado y evita colisiones entre comarcas que comparten
el asignador. Retiene grupos retirados; v1 se rechaza por falta de esa historia.
El color de desterrados usa el estado de la banda. La composición del roster
se recoge en la entrega posterior; siguen pendientes carga de mundo, libros y
transferencia de autoridad.
Ver [m15_phase28_groups.md](m15_phase28_groups.md).

**2026-10-03: fase 28, identidades y relaciones.** El motor crea entidades y
eventos con `Simulation.ids`; JSON v1 conserva su continuación y restaura
monotónicamente. El factory de nacimientos ya es por contexto, sin interferencia
entre simulaciones. Los grafos externos tienen codecs independientes y pruebas
de evolución/orden/carga inválida. Suite conjunta 898/898; tres semillas y nueve
checkpoints de estado existente/RNG coinciden con la referencia. Capturas nuevas
en `m15-phase28-social-2026-10-03-153933/` y
`m15-phase28-identity-2026-10-03-153933/`. El próximo tramo completa identidad
global de bandas/manadas y carga coordinada/autoridad del roster; después libros
y scheduler compacto. La fase 28 y el LOD siguen abiertos.

**2026-10-03: gira estacional verificada.** Checkpoints desde el calendario
vivo y aserción que detecta nombres incorrectos. Cuatro capturas finales en
`m15-seasons-2026-10-03T-final/`; la gira anterior se conserva como registro.
Typecheck, 886 unitarios y 69 e2e pasan; los 27 escenarios de la matriz siguen
rojos con los mismos checks aplicables/fallos de la referencia heredada.

**2026-10-03: primera referencia de coste por sistemas, 32a.** Nuevo CLI
`profile:systems`, con 30/300 agrupados, 480 pasos, hashes y controles negativos.
Se mide el detalle fuera de visión actual; no es LOD. Faltan distribución,
duración, percepción y cohortes demográficas antes de calibrar compacto.
Datos y límites en [m15_profile_systems.md](m15_profile_systems.md).

**2026-10-03: primera entrega de identidad, fase 28.** Los registros v1 hacen
ida/vuelta del estado propio de personas, hogares y bandas, incluido progreso
en curso, sin constructores/IDs/RNG. Tres pruebas ricas y suite conjunta 886/886
pasan. `IdSpace` y los codecs externos se entregan en la pasada siguiente de
esta misma fecha (cabecera); faltan identidad global de bandas/manadas, libros
y transferencia de autoridad antes de activar compacto/LOD.
Ver [m15_phase28_records.md](m15_phase28_records.md).

**2026-10-03: LOD por visión, decisión del propietario.** Solo los individuos
en la visión del NPC seleccionado reciben simulación completa. Los demás, aun
dentro de la misma comarca, siguen con identidad y agendas compactas; pueblos
lejanos evolucionan en población, tecnología y relaciones. La fase 32 incorpora
el LOD local antes excluido. Apartado propio:
[m15_simulation_lod.md](m15_simulation_lod.md). En velocidades altas se acepta
menos FPS, manteniendo pasos y eventos y respuesta de los controles. Todavía
no está implementado; el loop actual sigue ejecutando todos los NPC vivos.

**2026-10-03: reparación de checks autorizada por el propietario.** Misma vista
para niños/adultos; noticias de comida en un escenario donde hagan falta;
hostilidad en un escenario que ejercite conflictos. Sueño mediante presión
circadiana continua y refugio cercano también de día. El presupuesto de
rendimiento queda por decidir (población, velocidad y pausas admisibles).
Selección y privacidad del picker recuperadas; el radial usa lista si sus
botones se solapan. Captura en `m15-menu-2026-10-03T-review`.


**2026-10-03: animaciones animales.** Comer, correr y atacar siguen eventos
reales para las seis especies, con atlas compartido, escala estable y pausa.
Arte de dormir preparado; integrar sueño requiere una rutina real de AI y
medir su efecto en pastoreo, caza y supervivencia. No tratar estar quieto o
estar de noche como prueba de que duerme.

**2026-10-03: 300 humanos medidos en el juego completo.** A 5 pasos/s,
52,9 FPS observados, dibujo 3,38 ms, simulación 20,80 ms por paso; caché
6,47 MiB sin expulsiones y heap JS 29,92 MiB. Ver `population-profile.md`
para condiciones, working sets y límites. Pendiente localizar el coste por
sistema, medir el arranque y velocidades mayores; la VRAM no está medida.

**2026-10-03: M15 fase 17, caché de animación medida y optimizada.** Figuras
recortadas y presupuestos LRU en bytes. Con 500 apariencias y cuatro poses,
20,8 MiB en figuras y ninguna recomposición tras calentarlas; el límite
anterior retenía 1.500 poses, ocupaba 52,7 MiB y expulsaba cada pose a la vuelta.
Las demás familias pueden usar el mismo compositor. El perfil siguiente mide
cadencia y memoria de navegador con 300 NPC; arranque y VRAM siguen pendientes.

**2026-10-03: M15 bloque IX, fases 38 y 39 dentro de la comarca** (rama
`m15/block9`, alcance elegido por el propietario). El banquete; los nodos
`redistribution`, `accounting`, `taxation`, `law_code`, `standing_army` y
`kingship`, todos colgados de la cabeza del jefe (`social/Polity.ts`); la
civilización derivada; guerra y paz declaradas por un gobierno; tributo;
conjura contra el rey y sucesión disputada; y la servidumbre. Escenarios
`polity` y `conquest`. **Pendiente del bloque**: `city_walls` (espera a los
muros de la 16b), la fase 40 entera (el hierro espera al Bronce de la 37),
la 41 (cierre de M15), y lo que necesita el nivel 2 (pueblos de la 32 y
caravanas de la 36): las otras civilizaciones del mundo y que las noticias
de una guerra viajen. Sin ejercitar en ningún escenario: la servidumbre, la
conjura y `law_code` (ver `bugs.md`).

**2026-10-02: M15 fase 17, primera animación de trabajo.** Recolección manual
en cuatro fotogramas, integrada en NPC y jugador, con pausa y abandono visibles
en la pose. Capturas y GIF en
`artifacts/screenshots/m15-gather-2026-10-02T20-59-49-511Z/`.
Talar, cavar y fabricar ya tienen gestos propios; el gesto de recolección no
completa toda la fase de arte. No cambia el orden pendiente de obras de la 26.

**2026-10-02: M15 fase 26f, invariante de regiones hecho.**
`regions-stay-true` compara la partición incremental con un relleno completo al
final de los 23 escenarios de la matriz; el test de propiedad de 16a usa el
mismo auditor. Ocho tests prueban el instrumento, incluidos mundos corruptos
que deben fallar. El resto de 26f espera a las obras y al agua. Sin cambio de
UI ni de la simulación por tick.

**2026-10-02: M15 fase 26b, herramientas hechas.** Pico de asta y pala de
madera, con receta, técnica personal, potencia de prototipo/refinamiento,
motivos de rechazo y arte regenerado. El palo conserva su identidad `sticks`.
La siguiente funcionalidad del bloque es la puerta `earthworks` junto a los
diseños que la consumen (26b/26c); después, agua y riego. También quedan de 26a
la fertilidad transportada y el barro del subsuelo. Capturas en
`artifacts/screenshots/m15-phase26b-2026-10-02T20-03-20-395Z/`.
`AGENTS.md` exige ahora explícitamente documentación y tests en el commit de
cada funcionalidad, y captura fechada cuando cambia la UI.

**2026-10-01: M15 fases 21d, 21f y 22 (crudo) hechas.** La baya tóxica y la
milenrama (pasada propia, `herbRng`, fork 20), la ropa que protege por parte del
cuerpo, y la intoxicación por carne y pescado crudos con la creencia
`sick:<comida>`. Queda de la 22 «lo que se ha pasado», que espera a la 15c
(`spoilRate` sigue a 0); de la 21, la venda en el sprite (arte) y 21g (jabón);
y el casco y las prendas de la fase 14, que traerán su `protects`. Capturas:
`m15-22-poisoned-sheet.png`. Ver `changelog.md`.

**2026-10-01: M15 fase 21 a-c y 21e (ficha) hechas.** Cuerpo con seis partes,
heridas que pesan, infección y fiebre, `tend` que venda, sección Heridas en la
ficha. Quedan: 21d baya tóxica y hierbas (pasada de aparición propia; no en el
`plan` de `spawnResources`), la venda en el sprite (pasa por `art/src` y
`art:build`, con el test de arte), 21f ropa que protege, 21g jabón, y el
registro de la causa de muerte por infección para el investigador (21e). Ver
`changelog.md`.

**2026-10-01: M15 fase 20, tercera ronda.** El bebé mama cuando llora (hambre
25), el llanto se pesa contra las necesidades de la madre y una toma dura media
hora; los arbustos son ocho especies europeas con su temporada; la niebla
recuerda a cada persona una vez. Medido en `changelog.md`; lo abierto, en
`bugs.md` («tercera ronda»). Captura: `m15-20c-bushes-in-winter.png`.

### Guardar para el invierno sin programarlo (propuesta, espera al propietario)

Nadie debe tener escrito «en otoño, guarda». Cuatro piezas, cada una aprendida:

1. **Hambre recordada por estación.** Cada persona anota cuánta hambre pasó en
   cada estación del último año o dos. Es experiencia, no saber: quien no ha
   vivido un invierno no la tiene.
2. **Escasez prevista.** Con esa memoria y el saber de las estaciones (qué
   especies no dan en invierno), una persona estima cuánta comida habrá en la
   estación que viene. Sin haber pasado hambre ni haber aprendido las
   estaciones, no prevé nada.
3. **La idea de guardar** como práctica del Paleolítico superior
   («aprovisionamiento»), con chispa: estar en una estación de abundancia con
   comida de sobra en las manos y el hambre del invierno pasado en la memoria.
   Se descubre, se enseña y se copia con la maquinaria que ya existe, y los
   ancianos la cuentan (`storytelling`), así pasa de una generación a otra.
4. **La conducta.** Quien conoce la práctica valora guardar en proporción a
   la escasez que *él* prevé y al excedente que lleva. No hay estación en la
   regla; un otoño sin recuerdo de hambre no mueve a nadie.

Después, cuando lo practique la mayoría de una banda, puede volverse costumbre
(quien come del almacén sin haber aportado gana mala fama; el jefe puede
mandar llenarlo), que enlaza con la estratificación: quien guarda la comida
tiene poder. Y la conservación (secar, ahumar) tiene sentido en cuanto se active
el deterioro (`spoilRate`, hoy 0).

**2026-10-01: M15 fase 20, segunda ronda implementada; puerta no superada.** Las
reglas de la infancia del propietario (destete 1-2 años, 4 tomas, leche +50% de
hambre, alimentar a quien se muere de hambre, saber de las estaciones, paseo
honesto, menú del bebé) están en commits separados y medidos. `lean` a 40
semillas: 16,3% → 9,2%. Esperan dos decisiones del propietario (arbustos sin
bayas en invierno; mantener el paseo honesto), en `bugs.md`. Pendiente además:
cuna y lecho como muebles donde dejar al bebé; que los adultos NPC jueguen con
los bebés (hoy solo el jugador); enseñar el saber de las estaciones al
contarlo; rehacer los seis e2e rotos por la niebla. Captura:
`m15-20b-baby-menu.png`.

**2026-09-28: M15 fase 7 completa.** El radial explica coste y probabilidad de la orden. Telemetria por verbo y linea ORDERS agregadas a cohortes. En lean, 20 semillas: build 68/19 (78,2%), haul 718/267 (72,9%); no hubo intentos de gather ni attack, por lo que esa comparacion no fue observable en el cohorte. El test de cinco verbos, mismo mandante y 10.000 tiradas sembradas, confirma gather > attack; se conserva la pendiente 0,6. Supervivencia lean 20,0%, igual a la lectura de fase 6. Captura: m15-7-command-cost.png. Sigue abierta la incidencia de shelter-answers-cold en harsh-winter; se avanzo por indicacion del propietario. Ver bugs.md.

**2026-09-28: M15 fase 6b-6e implementada; fase aun abierta.** La peticion de apoyo y sus checks pasan en `band`; la cohorte `lean` cuesta 2,0 puntos. `harsh-winter` sigue sin abrigo pese a tener obras respaldadas; la fase 7 se avanzo por indicacion del propietario y el bloqueo sigue anotado en bugs.md. Capturas: `m15-6-propose-menu.png`, `m15-6-propose-projects.png`. Ver [m15_plan.md](m15_plan.md) y [bugs.md](bugs.md).

**2026-09-28: M15 fase 6a completa.** Los proyectos ya tienen proponente, y el trabajo voluntario y las ordenes del jefe respetan quien apoya cada obra. Los sitios iniciales y los que coloca el jugador reciben proponente; la verificacion focalizada pasa. Avanzan 6b-6e, persuasion y medicion; sigue pendiente el refugio frio. Ver [m15_plan.md](m15_plan.md).

**2026-09-28: M15 fase 5f y fase 5 completas.** Posesión compara las reservas comestibles del hogar y lo que lleva la familia con una semana de consumo, y guía acopio y almacenamiento según la codicia. El coeficiente 0,75 mantiene verde la prueba de incursión. `lean`: 22,0%, -2,0 puntos frente a 5e; `moods-move-choices` y `ai-uses-many-actions` pasan (27 verbos). Sigue fase 6 (obras por persuasión). Ver [m15_plan.md](m15_plan.md).
**2026-09-28: M15 fase 5e completa.** La presión de curiosidad se acumula entre descubrimientos y guía reflexión, investigación, recolección y expectativas inciertas. En `century`, 82 ideas (0,40 por persona-año), 25 tecnologías probadas, 38 acciones y el check de ánimo pasan. `lean` sube a 24,0%, +0,9 puntos frente a 5d. Sigue 5f (posesión). Ver [m15_plan.md](m15_plan.md).
**2026-09-28: M15 fase 5d completa.** El estatus relativo del hogar modula suavemente regalos, elogios y spar según la ambición; conserva el peso de lealtad en acciones sociales. La cohorte `lean` da 23,1%, -1,4 puntos frente a 5c y bajo el máximo de tres. Sigue 5e (curiosidad). Ver [m15_plan.md](m15_plan.md).
**2026-09-28: M15 fase 5c completa.** Propósito ya responde al trabajo completado e interrumpido; la sensibilidad mantiene el multiplicador de trabajo en su banda acotada. La cohorte `lean` sube 4,1 puntos desde 5b y `ai-uses-many-actions` conserva 26 verbos. Sigue 5d (estatus). Ver [m15_plan.md](m15_plan.md).

**2026-09-28: M15 fase 5b completa.** La pertenencia ya tiene escritores y lectores en la simulación; su check comparativo pasa y la cohorte `lean` cae 2,7 puntos frente a 5a, bajo el límite de tres. Ver [m15_plan.md](m15_plan.md).

**2026-09-27: M15 continúa por decisión del propietario.** La supervivencia
`lean` de 57,6% queda como base provisional; se completará el plan antes de
revisar ese ajuste. La fase 2a (rendimientos aprendidos que afectan decisiones
y se muestran al personaje propio) está implementada.
2b (aprender al ver comer), 2c (contado y heredado), 2d (el atractivo de lo
que permite una tecnología) y 2e (instrumentar el mapa personal) están
implementadas. Después sigue la lectura del mapa por las decisiones, 2f.
Ver [m15_plan.md](m15_plan.md) y
[m15_recovery.md](m15_recovery.md).

**2026-09-26: M15 es el único plan vigente.** `notes5.txt` procesado con el
propietario (ropa escalonada, sal, interiores y muebles, sub-redes de
tecnología, manos y antorchas, gráficos, altura, excavación y profundidad del
agua). [m15_plan.md](m15_plan.md) reúne esas notas, lo que queda de M13 (el
arreglo de la supervivencia y las fases 7-14), todo M14 y M8.4 (el hierro) en
un solo orden de cuarenta y una fases. **M15 fase 1 sigue abierta en la puerta
1e**: la variante dinámica de presión del hogar mide 57,6% en `lean` (mínimo
60,9%), 97,0% en `century` y 99,8% en `crowded` (3.000 pasos, no generacional).
La siguiente acción requiere que el propietario decida si acepta `lean` como
nueva base o retira una regla; fase 2 no empieza antes de esa decisión. Ver
`m15_recovery.md`. Lo que sigue más abajo es el registro de cómo se llegó aquí.

**M13 fase 6, continuación:** `KnowledgeSystem.tryObserve` ya permite aprender
una expectativa `seen` al observar a un NPC comer o recoger un recurso. Test
focalizado pasa; la cohorte `lean` de 20 semillas posterior queda en 50,6% de
supervivencia y 4/20 colapsos, igual al redondeo de la cohorte previa a la
observación social. No aparece coste medible en supervivencia en esta lectura.

Rewritten 2026-09-08, reordered 2026-09-10, brought up to date 2026-09-12 on
the close of M9, and **2026-09-23 on the close of M11** — the "Where things
actually stand" section below was rewritten then, not amended.
**2026-09-24: the owner's notes moved the world map to M13**; M12 is now
the tribe before the map, [m12_plan.md](m12_plan.md). See §7h.
**2026-09-24, later: M12 is complete, `notes3.txt` is triaged, and M13 — the
world map, the body and the wild — is planned in what is now
[m14_plan.md](m14_plan.md), which also gathers every plan earlier documents
left without a phase.** See §7i.
**2026-09-25: that plan's phase 1 has its demographic observer and an initial
pre-M12/M12 `crowded` cohort; the longer cohorts and check-by-check diagnosis
remain open.** See [m14_phase1.md](m14_phase1.md).
**2026-09-25, later: the owner put a new milestone in front of the map.
M13 is now NPC motivation — why anybody does anything — planned in
[m13_plan.md](m13_plan.md); the world map becomes M14 and everything after it
moves up by one.** See §7j.
**2026-09-25, later: M13 phases 0-1 are complete.** The cohort baseline is in
[m13_baseline.md](m13_baseline.md); the utility scorer now reads its five
physical pressures from `Drives.ts` without changing decisions. Phase 2,
staying near home and family, is next.
**2026-09-25, later: M13 phase 2 exceeded its survival gate; the owner directed
that the work be committed and added an infant autonomy correction.** The
corrected 20-seed `lean` cohort averages 45.9% survival against 65.9% at
baseline, exceeding the declared five-point maximum; see [m13_plan.md](m13_plan.md)
§2h and [bugs.md](bugs.md). After urgent maternal nursing, the four-year
`century` run passes `children-keep-close` at 75.1%, but the matrix still fails
that check in fourteen scenarios. The pushed build's 20-seed `lean` run was
43.8% survival; urgent maternal nursing improves it to 49.7% (5/20 collapses,
134 deaths in the runner's broad under-six counter), still below the phase
gate. See [bugs.md](bugs.md). The other 20-seed comparisons and M14 carrying,
cradle, wet-nurse and infant-specific rates remain open.

**2026-09-25, following owner direction:** the mother carries her infant to the
household's finished shelter and leaves it there; without one, nursing happens
on the ground. Only the mother can nurse or give food to an infant. M13 phase 3
has started: night sleepiness, ground sleeping near camp, and a `nights-are-slept`
check are implemented. The 20-seed `lean` run with these rules is 46.4% survival
(5/20 collapses), still 19.5 points below the 65.9% baseline. The century
night-sleep gate and follow-up remain open.

**2026-09-25, continuación M13:** fases 4-5 añaden huida infantil hacia el
cuidador, defensa de menores por familiares, telemetría `KIN`, antojos de
macros y selección de comida/caza. El check dietético falla: sólo 7,6% de
comidas ricas en proteína durante el antojo contra 44,6% en calma. `lean` (20
semillas) marca 51,7% supervivencia (3/20 colapsos), todavía por debajo de la
base; `nights-are-slept` queda en 19,9%. Fase 6 ya tiene creencias personales
acotadas, instinto y aprendizaje/herencia de expectativas de comida, conectado
a la elección de alimentos. Pendientes: medir ataques infantiles con mayor
cobertura, arreglar y recalibrar antojo, sueño y distancia familiar, completar
aprendizaje/observación/transmisión de rendimientos, y continuar fases 7-12 de
[m13_plan.md](m13_plan.md). Consultar [bugs.md](bugs.md) antes de modificar
coeficientes: el coste acumulado de supervivencia rebasa el límite del plan.
La cohorte completa de 20 semillas tras la fase 6 confirma 50,6% de
supervivencia y 4/20 colapsos, 15,3 puntos por debajo de la base. La lectura
de fase 5 había dado 51,7% y 3/20; ambos resultados son acumulados, no permiten
atribuir la caída a una sola regla.

Ordered, with the reason for the order.

**2026-09-10: the owner moved the social and interface pass ahead of the
Neolithic.** `docs/notes.txt` had accumulated thirteen untriaged notes, eight of
them since the last triage on 2026-09-09, nearly all about talking, teaching,
choosing and seeing — the layer the player touches rather than the content
underneath it. That pass is now **M9**, planned in full in
[m9_plan_words_and_hands.md](m9_plan_words_and_hands.md), and it runs before
M8.2. See §7c below for the triage itself, and note the correction to §5's
O4/O5 discussion: this document previously said bands carry "standing with
each other." They do not, and never did; see below.

The previous version was written on 2026-09-02 and amended in place for a week.
By the end it described the tech tree as "ten nodes so far" when there were
seventeen, listed weapons and knowledge-transmission as future work when both had
shipped, and marked two of the owner's requests done inside a section that said
nothing was scheduled. It has been rewritten rather than amended again.

---

## Where things actually stand

**At the close of M11, 2026-09-23.** `npm run sim:check` on the default
twelve-day scenario: **39 of 39 applicable checks pass**, 47 n/a — the n/a
count is high because most of what M8-M11 added needs a world that knows
more than a twelve-day band does; each skip line names the scenario that
covers it.

`npm run sim:check:all` is **19 scenarios**, and since M11 phase 17d it does
not judge wall-clock time: nineteen worlds back to back in one process is a
measure of the machine as much as of the world. `perf-budget` is judged when
a scenario runs alone, against a floor scaled by population (100 µs a step
plus 16 µs a person); `crowded`, `century` and `lean` pass it alone and
**`labour` does not** (see `bugs.md`).

What stays red in the matrix, every one written up in [bugs.md](bugs.md)
with the reason it is not tuned green:
- **`bands-take-sides`** on the well-fed worlds (`farmers`, `herders`,
  `stewards`) since 14c: a well-fed people shrugs off a neighbour. A design
  question for the owner — the project's arc is toward conflict.
- **`violence-concentrates`** and **`peoples-drift-apart`**, phase 14's gate,
  met only in part on single seeds (40-47% of blows near a camp at twenty
  seeds against a floor of 50%).
- **One- and two-event checks on single seeds** — `kin-outrank-strangers`,
  `research-is-social`, `techs-are-refined`, `walkers-do-not-grind`,
  `jobs-bias-work` — and **`millers`' seed**, which since phase 17a
  collapses on its one run while the ten-seed cohort holds at 97.5%.

**The cohort is where rare things are read.** `npm run sim:seeds` prints,
besides survival and conflict, four pooled lines M11 added: DEFENCE (the
witness's ladder and captivity, phase 15), BODIES (found, investigated,
named rightly and wrongly, phase 16), BANDS (exile, factions, the way back
in, phase 5 via 17b) and TRIPWIRES (the chains one event wide in a single
run, 17d). A check that is one event a run belongs there, not in the matrix.

**Mean survival, `lean` at twenty seeds, is about 50%** and has been since
phases 11b-12b (sabotage, raids, and NPC blows no longer lost at nine
tiles); the 88.1% of phase 8 is a different world. `century` sits at 77-81%.
Both are inside what twenty seeds can resolve across the whole of phases
15-17.

| milestone | state |
|---|---|
| M0–M5 | shipped |
| M6a — hands, households, hooves | shipped 2026-09-02 |
| M6c — the reported bugs | shipped 2026-09-02 |
| The winter economy (distribution half) | shipped 2026-09-02 |
| M6b phase 1 — the tech tree becomes a registry | shipped 2026-09-05 |
| M6b phase 2 — the mind, and where ideas come from | shipped 2026-09-06 |
| M6b phase 3 — the tech web | shipped 2026-09-06 |
| Pass A — reachable content, continuous movement | shipped 2026-09-06 |
| M6b phase 4 — how knowledge travels | shipped 2026-09-07 |
| M6b phase 5 — recipes, weapons, the loop you can see | shipped 2026-09-07 |
| M6b phase 6 — jobs and rebellion | shipped 2026-09-08 |
| M6b phase 7 — the visualisers, and a tech web that scales | shipped 2026-09-08 |
| M6b phase 8 — the content nodes | **superseded** by [m8_plan_the_ages.md](m8_plan_the_ages.md) |
| Fix `tracking`'s spark, the M8.1 blocker | shipped 2026-09-08 |
| M8.1 — `fishing`, mechanism 2 | shipped 2026-09-08 |
| M8.1 — `basketry`, `netting`, `snares`, `fish_trap`; mechanism 3, the traps | shipped 2026-09-09 |
| M8.1 — `grinding`; mechanism 4, the crafting stations | shipped 2026-09-09 |
| M8.1 — `bone_working`, `tailoring`, `atlatl` | shipped 2026-09-09 |
| M8.1 — `ochre`, `flute`, `herbalism`, `taming` | shipped 2026-09-09 |
| M8.1 — mechanism 1, spoilage | **built and switched off, 2026-09-10.** See below |
| M8.1 — `preserving` and the drying rack | **held.** They are what spoilage is switched off *from* |
| M7 — stages A, B and C: routing, and the coastline | shipped 2026-09-10 |
| M9 phases 1-2 — seeing, pointing, quantities, recipients | shipped 2026-09-10 |
| M9 phase 3 — menus that nest, and asking | shipped 2026-09-11 |
| M9 phase 4 — a conversation worth having | shipped 2026-09-11 |
| M9 phase 5 — thinking | shipped 2026-09-12 |
| M9 phase 6 — letting the character look after itself | shipped 2026-09-12. **M9 is complete** |
| M9.5 phase 1 — people who look like people, drawn once | shipped 2026-09-14. See [m9_5_plan.md](m9_5_plan.md) |
| M9.5 phase 2a — the ground turns with the year | shipped 2026-09-15. See [m9_5_plan.md](m9_5_plan.md) |
| M9.5 phase 2b — snow accumulates, and buries what is small | shipped 2026-09-15. See [m9_5_plan.md](m9_5_plan.md) |
| M9.5 phase 3 — a shorter year, and one clock instead of two | shipped 2026-09-15. See [m9_5_plan.md](m9_5_plan.md) |
| M9.5 phase 4a — `threaten`: coercion that needs no technology | shipped 2026-09-15. See [m9_5_plan.md](m9_5_plan.md) |
| M9.5 phase 4b — a chief holds a term, and a new chief is welcomed | shipped 2026-09-15. See [m9_5_plan.md](m9_5_plan.md) |
| M9.5 phase 4c — `division_of_labour`, a real gate | shipped 2026-09-16. See [m9_5_plan.md](m9_5_plan.md) |
| M9.5 phase 4d — `chiefdom`, the second rung | shipped 2026-09-16. See [m9_5_plan.md](m9_5_plan.md) |
| M9.5 phase 4e — the layered view | shipped 2026-09-16. **M9.5 is complete.** See [m9_5_plan.md](m9_5_plan.md) |
| The ages get their real names | shipped 2026-09-16. §4's two remaining bullets, deliberately before M8.2 |
| M8.2 — the ground, and the first field | shipped 2026-09-17. `farming`, soil, wild grain, `sow` and `reap` |
| M8.2 — `composting` | shipped 2026-09-17. The heap, `spread`, and the answer to exhaustion |
| M9.6 phase 0 — game speed stops being a difficulty override | shipped 2026-09-17. See [m9_6_plan.md](m9_6_plan.md) |
| M9.6 phase 1 — the autumn harvest repaired, and fruit that falls | shipped 2026-09-17. 1a the midnight sample, 1b the swell, 1c the windfall |
| M9.6 phase 2 — a tribe graph that holds still | shipped 2026-09-17 |
| M9.6 phase 3 — a depleted thing looks depleted | shipped 2026-09-17 |
| M11 phase 0 — the fork table, the stranger instrument, and a world with pressure | shipped 2026-09-17. `lean` is the seventeenth scenario |
| M11 phase 1 — the choice stops being argmax | shipped 2026-09-17. Free across 20 seeds, and it took two old failures green |
| M11 phase 2 — theft and violence read the target, and predation exists | shipped 2026-09-17 |
| M11 phase 3a — the urge to go and tell somebody | shipped 2026-09-17, and it flushed out the reachability defect |
| M11 phase 3b — the secret is a thing you can see | shipped 2026-09-17. An unseen deed involving your character says so over their head |
| M11 phase 4 — property is protected by attention | shipped 2026-09-17. Unwatched foreign use is possible; an owner in sight can stop it |
| M11 phase 5a, bundled with M9.6 phase 4a — `malice`, and a mood that exists | shipped 2026-09-17. The trait and the four channels are inert; nobody reads either yet |
| M11 phase 5b — the event table stops declaring what nobody does | shipped 2026-09-17. `talk`/`trade` removed, `help` connected, `slander`/`praise` declared ahead of their verb |
| M11 phases 3c and 5c — gossip is grounded, and a subject does not hear about it by magic | shipped 2026-09-18. `slander`/`praise` read `Memory.bestSignedStory`; the subject learns only by witnessing it; no player menu entry yet, same as `court` |
| M11 phases 5d-5f — factions, exile that reaches, and the door back | shipped 2026-09-20. `Factions.conspiracyAgainst` replaces exile's dead average-opinion gate; `considerAdoption` mirrors it for a wandering outcast |
| M11 phases 6a-6e — inequality | shipped 2026-09-20. `Household.homeBuildingId` replaces the unreachable `store`; a greedy household hoards there; `renown` gets a writer (`onDeed`) and two readers (`standingOver`, `chooseChief`), both relative to the band's own average. A five-commit downward drift in `lean`'s mean survival (91.2% → 88.1%) was flagged for the owner, who read it as the intended cost of the arc — continue without a hard floor |
| M11 phase 7 — `BandRelations`, its four engines, its three readers | shipped 2026-09-20. `firstImpression`, cross-band deeds, marriage, territory, trade, `mayUse`'s ally exception, `Conversation.crossBand`, and `Brain`'s `bandHostility` in `steal`/`threaten`/`attack`; `bands-take-sides` gates on the spread, length-floored at 60 days |
| M11 phase 8 — macronutrients | shipped 2026-09-21. `ItemDef.macros`, `Person.macroBalance`/`macroTarget` (the latter shifted by `NeedsSystem.exertionOf`, reused rather than duplicated), `Macros.malnutrition` capping and slowing health recovery — never a direct drain, `LETHAL_NEEDS` untouched — and a Diet section on the Now tab. Declared budget of 5 points of mean survival was not spent: `lean` 88.1% → 88.1%, `century` 99.0% → 99.5%, both within documented noise |
| M11 phase 9a — a painting is a spark, not a transcript | shipped 2026-09-21. `InscriptionDef.fidelity` splits `instruction` (stone, clay — hands over the finished design) from `reminder` (`ochre` — seeds a `conceived` idea instead); `recordedTech` narrows to `instruction` and the new `rememberedTech` takes the other half. Found and fixed along the way: `Brain` and `ActionCatalog`'s `read` scorers judged a record solely by `!knownTech.has`, which a `reminder` never satisfies, so people kept walking to an already-sparked painting and being turned away — visible as `craft` losing `spatial-hash-spreads` and `perf-budget` to clustering before the scorers got the same guard `doRead` has |
| M11 phase 9b — the oral channel | shipped 2026-09-21. A new practice `storytelling` (tried by `talk`, no prerequisite) scales `KnowledgeSystem.teach`'s chance and buys an extra story at the `deep` conversation rung; `tradition` enters that same chance formula for the first time (it already weighted `Brain`'s teach scorers); `KnowledgeSystem.hearthLesson`, a new `hearthRng`-gated nightly roll on the same midnight sample `shareTheHearth` already takes, lets a household's wisest adult teach a child under the same roof with no travelling or asking. 10-seed cohorts: `century` 99.7% (447 born, 12.6 technologies known at the end against phase 0's 5.4 baseline), `lean` 86.7% (within documented ten-seed noise of phase 8e's 88.1%) |
| M11 phase 9c — writing goes behind the surplus | shipped 2026-09-21, closing phase 9. `writing.requires` gains `farming`, historically (script answers a surplus) and mechanically (9a's nerf to `ochre` had made `writing` the dominant record channel by sitting one step off the root nodes). `scribes`'s founders needed `plant_lore`/`grinding`/`farming` to stay literate at all, and a new `PopulationConfig.startingTechByBand` gives its two bands different extra technologies (`basketry`/`clothing`) so there is finally something on a stone that somebody lacks — `records-are-cut` went from reporting 0 reads to 5, in a deliberately separate second commit from the re-gating that could not have fixed it alone |
| M11 phase 10, first commit — four widened-Neolithic nodes | shipped 2026-09-21. `ground_stone` (two tools, and the `axeFactor`/`buildFactor` repair to the long-standing `handaxe`-bypasses-`techPower` bug), `spinning`+`weaving` (thread, cloth, and the loom as mechanism 4's third station), `sickle` (a `reapFactor` term shortening `REAP_TICKS`). 20-seed `century` cohort: survival 99.7% → 99.6% (noise), technologies known 12.3 → 13.2, conceived past the root nodes 9.9 → 11.6. Eleven Neolithic nodes remain |
| M11 phase 10, second commit — five more widened-Neolithic nodes | shipped 2026-09-21. `masonry`+`wattle_daub` (`stone_house` and `wattle_hut`, two more shelters `BandSystem.planBuildings` picks up with no code change), `calendar` (a practice, tried by `sow`, multiplying `doReap`'s grasp term rather than its floor), `the_wheel` (a `cart` term on `carryFactor` — the plan's haul-speed claim is left out, on record, since nothing in this game slows a laden walker to begin with), `bread` (mechanism 4's fourth station, `BUILDINGS.oven`). 20-seed `century` cohort essentially flat against the first commit: survival 99.6% → 99.7%, technologies known 13.2 → 13.4. Six nodes remain |
| M11 phase 10, third commit — `herding`, and the Neolithic era rung | shipped 2026-09-21. The one node in this tier needing a real mechanism: a `pen` reuses `Building.store` and `doTake` wholesale, breeding proportionally to what it already holds (`Simulation.workHerds`) rather than at a flat rate, so a pen culled to nothing stays at nothing. Caught and fixed before landing: the ordinary hungry-larder route in `Brain` never walked to a stocked pen because a closer granary hid it, the exact failure traps already solved — fixed by giving pens the same fullness-and-nearness "round" bonus. `farmers` gained `taming`+`herding` in its starting technologies to exercise it (100.0%→99.6% survival, within documented noise) and the Neolithic rung of `ERAS` was added in the same commit, its last dependency (`masonry`) having just shipped. Five nodes remain |
| M11 phase 10, fourth commit — `kiln` | shipped 2026-09-21. Mechanism 4's fifth station, and a scoring trap caught while designing it rather than while measuring it: a same-cost second recipe for `pottery` could never have outscored the stationless `RECIPES.pot`, since `Brain`'s craft scorer has no term for "cheaper" or "faster", only proximity — so `kiln_pot` costs less mud instead, a real niche the scorer does not need to know about. Verified empirically with a throwaway script before shipping: `crafted_kiln_pot: 5` against `crafted_pot: 80` over 20,000 ticks. `century` bit-identical, same as every node since `ground_stone` — `kiln` needs `pottery` and `masonry` together, a combination this cohort never reaches. Four nodes remain |
| M11 phase 10, fifth commit — `well` | shipped 2026-09-21. The first technology to touch thirst. No new verb: `ActionSystem.waterWithinReach` accepts a nearby well exactly as it accepts a water tile, `Brain.findWater` picks whichever is nearer, and neither checks band ownership — a well is open the way natural water is. One per band, lowest priority in `BandSystem.planBuildings`. Verified empirically before committing to the design (a new `drink_at_well` counter, since a shrunk travel distance is not something the health report counts on its own): a throwaway script showed both of two bands autonomously building one and one in five drinks landing at it. `century` bit-identical. Three nodes remain |
| M11 phase 10, sixth commit — `dairying` and `wool` | shipped 2026-09-21. Both accrue into a pen's own `store` via a new `BuildingDef.herd.byproducts`, `dairying` a practice (`take` is the closest thing to a milking verb) and `wool` a device gating `RECIPES.wool_cloth` at the loom. Two real defects found by measurement: milk bred but was never eaten (`bestFood` always preferred meat's higher nutrition — fixed by having `doTake` share everything a pen holds rather than choosing one stack) and, even after that fix, wool bred but was never woven (the fix had shared only edible stacks, and wool answers no need at all — fixed by dropping the edibility filter). A third finding: adding this pair directly to `farmers`'s starting technologies moved that seed's cascade far enough to stop any field being sown for the whole run, so a new dedicated scenario, `herders`, carries the pastoral chain apart from farming instead, on the same argument that keeps `stewards` apart from `farmers`. `herders`, 20-seed cohort: 99.9% survival. `century` bit-identical. One node remains |
| M11 phase 10, seventh and last commit — `brewing`, closing the tier | shipped 2026-09-21. `beer` and a new verb, `toast`, mirroring `doPlay` rather than routing through `doEat` — beer's nutrition is deliberately too low to ever win `bestFood`'s comparison, on purpose, so it needed its own verb regardless. A third scenario, `feasts`, apart from both `farmers` and `herders`, after measuring the same class of collision twice already: `farming` alone never got a field planted (wild grain is worthless without `grinding`), and `farming` with `grinding` got one planted but never sown (`brewing` was spending the same wild grain a sowing needs). `brewing`'s recipe reads only `pottery` in practice, so `farming` is left out of the scenario entirely. **All fifteen of M8.2's Neolithic nodes are now shipped.** `century` bit-identical throughout; `feasts` 20-seed cohort: 99.9% survival |
| M11 phase 11a — two trainers for `fight` | shipped 2026-09-21. `docs/bugs.md`'s "no warriors" gap (`fight` trained only by landing a blow) blocked the rest of the phase, so it went first. `doHunt`'s kill trains a small trickle; a new verb, `spar`, is deliberate, mutual, same-band training between willing people — nobody is hurt, both sides gain skill and a little company. 20-seed `century`: 99.6% survival, in line with recent baselines; `sim:check:all`'s only side-changes fall on checks `bugs.md` already documents as one/two-event-wide tripwires |
| M11 phase 11b — `Building.durability` and `sabotage` | shipped 2026-09-22. Wear banked on the building, ruins stop giving shelter, water or produce, repair reuses `build` |
| M11 phase 11c — the raid organiser | shipped 2026-09-22. `sabotage` priced as a crime in `ORDER_COST`; `Factions.warParty` and `BandSystem.considerRaid` send a party to plunder the despised neighbour and burn the hated one |
| M11 phase 15 — defending what is yours, and captivity | shipped 2026-09-23. Owner's notes 6 and 9 and the old 11d: a watched use happens and is remembered (15a); the witness's ladder — warned off, held (`restrain`), a call for help (15b); rope and `bind` (15c); captives taken with a rope, held by attention, home by adoption (15d); the border guard (15e); `DECISIVE_GAP` as a ratio (15f). Gate: `the-watched-intervene` and `captives-are-taken`, both failing on the build before; `guards-see` not shipped (it discriminated nothing). Captivity is rare and never lasts — two design questions for the owner in `bugs.md` |
| M11 phase 16 — the body stays | shipped 2026-09-23. Owner's note 1: every death leaves a body (16a); it decays, and can be cut up past knowing or dragged into water (16b); whoever sees it finds it, and a widow is widowed when she knows (16c); a killing is looked into through witnesses, motives and blood, and named — sometimes wrongly (16d); the player sees and can do all of it (16e). The gate added killers hiding a body nobody saw fall. Cohort: 78-87% of bodies found; 45-55% of investigations name the killer, 10-13% somebody else |
| M11 phase 17 — the close | shipped 2026-09-23. `gift` emitted by the Kit and by a spare tool given away, measured to move renown little (17a); phase 5's four checks — `gossip-is-aimed` per run, exile, factions and adoption in the cohort (17b); a field can be trampled (17c); the measurement policy — wall clocks alone and scaled, tripwires in the cohort (17d); these documents (17e). **M11 is complete** |
| M12 — the tribe before the map | shipped 2026-09-24, phases 1-7: peace within the band, justice and amends, the depot window, captives kept, territory, inherited feuds, stratification. See [m12_plan.md](m12_plan.md) |
| **M13 — why anybody does anything** | **underway; phases 0-1 shipped, phase 2 next.** Drives in place of needs-plus-scattered-traits; staying near home and kin (children beside their parents, nobody spending their nights across the island); a day with a night in it; threats before hunger, and kin defended; a craving for variety; expectations learned by doing, watching and being told; the hearth and roast meat as the first thing adopted because people found it better; discovery by need; building by persuasion (`notes4.txt`); raids by proposal; and history's shape as a measured calibration target. Local map only. Planned in full in [m13_plan.md](m13_plan.md) |
| M14 — the world beyond the comarca | after M13 (was M13 until 2026-09-25). The body (pregnancy, nursing, wounds, illness), the wild (grass, grazing, predators, breeding), the world map with its globe, simulation LOD, migration, caravans and — possibly as M15 — civilisation. Phase 1 shipped under the old name. Planned in [m14_plan.md](m14_plan.md). **Absorbed into M15 on 2026-09-26** |
| **M15 — the master plan** | **the only live plan since 2026-09-26.** `notes5.txt` (hands and containers, torches and darkness, tech sub-webs, layered clothing, salt and spoilage, interiors and furniture, pre-rendered layered art, height, digging and water depth), the rest of M13, all of M14 and M8.4, in forty-one phases. Phase 1, recovering survival, is next. Planned in [m15_plan.md](m15_plan.md) |
| M9.6 phases 4b–5 — happiness reads, and sleeping rough | **moved to M13** (phases 3 and 10); 4a (the field) shipped with M11 phase 5a. The `security` channel's writers and readers were taken over by M11 phase 14 |
| M8.3–M8.4 — the rest of The Ages | planned; see that document |
| ~~M10 — standing, territory and raids between bands~~ | folded into M11: standing is phase 7, sabotage and raids are phase 11, territory and the border guard are Block V phases 14 and 15 |
| M7 — walls, interiors, beds, region repair | what M7 still owes after stage C |
| Owner's list O1–O5 | **O1-O3 shipped in M9 phase 4; O4 in M11 phase 4; O5's sabotage in M11 phase 11b**, and its border guard is Block V phase 15e. O6 and O7 shipped in pass A |

**Thirty-four technologies**, fourteen recipes, twelve buildings, thirty-one items,
thirty-seven actions (`sow`, `reap` and `spread` are new), twelve skills (`heal`, `cook` and
now `farm` all have a use; **`smith` still does not**, and waits for M8.3),
**five jobs** (the farmer, offered only to a band with ground broken), eight domains,
**four eras** — Lower Palaeolithic, Middle, Upper, Mesolithic, the real periods
since 2026-09-16, and the ladder stops there until M8.2 brings a Neolithic
anybody can reach — three forms of record, three full-screen graphs
(`G`/`K`/`T`).

**Sixteen scenarios** (`labour` joined in M9.5 phase 4c, and `farmers` and
`stewards` in M8.2 — the same seed and the same ground, with and without the
idea of putting something back), four of them new in the M8.1 tier: `millers` for the
stations, `hunters` for the bone chain, `culture` for the four nodes that are
not about food, and `fishers`, which is the only run in the suite where food
goes off.

**The default world stopped being bit-identical at M7**, and everything before
that milestone is a different world rather than a worse or better one: people
now route around a headland instead of grinding into it, so they arrive at
different ticks, meet different neighbours and spook different herds. M9 phase
3's `ask` verb and the practice/device split moved it again, and so did all
eight commits of M9 phase 4 — every one of them deliberately, and every one
measured across twenty seeds. Pre-M7 figures anywhere in these
documents are not comparable with post-M7 ones; each milestone's entry in
[changelog.md](changelog.md) carries its own before-and-after pair.

---

## What M11 leaves out on purpose

Each was in reach and was not built, for a reason that is still true.

- **Other readers of `conspiracyAgainst`.** Phase 5 built factions to cast
  somebody out; a faction that plots the chief's fall, or a feud between two
  families, would read the same function. Left because exile is the only
  reader the cohort shows firing reliably (factions in 7-10 seeds of twenty),
  and a second reader of a thing that rarely forms is a mechanism nobody sees.
- **The party half of `brewing`.** `toast` answers loneliness; a feast that
  gathers a band, and that a chief throws to buy standing, is the other half.
  It wants the surplus `gift` also wants (17a: nobody carries a spare) — the
  same missing economy, better built once.
- **The speed of `the_wheel`.** The cart carries more; that it should also
  move a hauler faster touches `MovementSystem` everywhere, for a node that
  arrives late in any run.
- **Pinning the tech web's layout.** The web moves when a node is added
  (`bugs.md`); a pinned layout is a UI pass of its own.
- **`FamilyTree`'s zoom on a phone.** The same pass.
- **The mood channels `comfort`, `belonging` and `purpose`.** Phase 14 gave
  `security` its writers and readers because fear needed them; the other
  three stay in [m9_6_plan.md](m9_6_plan.md) phases 4b-4d.
- **Two things phase 15-17 found and left for the owner** (`bugs.md`): whether
  children may be taken captive, and whether captives should be kept — tied or
  watched — rather than escaping at the first quiet moment.

## The order, and why it is this order

1. ~~**Phase 6 — jobs and rebellion.**~~ **Done, 2026-09-08**: see below and
   [changelog.md](changelog.md). Chosen by the project owner ahead of the tech
   ladder, and it also carried the two new skills (`farm`, `smith`) that M8
   needs, because `SKILLS` is iterated by founding, inheritance, ageing and the
   character-creation point budget and that migration was not allowed to hide
   inside a content pass.
2. ~~**Phase 7 — the visualisers, and a tech web that scales.**~~ **Done,
   2026-09-08**: see below and [changelog.md](changelog.md). The family tree
   and the tribe graph, and the tech web rebuilt — it was measurably at its
   geometric limit and M8 triples the node count, so this had to happen before
   the tree grows, not after.
3. ~~**M8.0 — why the tree is barely climbed.**~~ **Done, 2026-09-08**, and it
   corrected its own premise: see below.
4. ~~**Fix `tracking`.**~~ **Done, 2026-09-08**: see below and
   [changelog.md](changelog.md). It was unreachable in play and M8.1 puts two
   nodes behind it.
5. ~~**M8.1 — Upper Palaeolithic and Mesolithic.**~~ **Done, 2026-09-10**, in
   four commits and one deliberate non-delivery. Fourteen nodes were planned;
   **thirteen shipped and `preserving` is held**, because the mechanism it
   answers is switched off. See section 0b below, and `changelog.md` for the
   numbers behind every decision in the tier.

6. **M9 — words and hands.** Chosen by the owner on 2026-09-10, ahead of the
   Neolithic, because thirteen untriaged notes in `notes.txt` were nearly all
   about the interface and social layer rather than content. Full plan,
   phase-by-phase, in [m9_plan_words_and_hands.md](m9_plan_words_and_hands.md).
   Six phases: the plural picker and distinguishable resource art, quantities
   and recipients, nesting menus and an `ask` verb, conversation modes and
   relationship-building through discussion and shared shelter, an autonomous
   `reflect` verb, and a self-care mode for the player's own character. The
   first three phases are interface-only and must leave `sim:check`
   bit-identical; the last two change `Brain`'s scorer and are measured with
   twenty seeds each, never one run.

   **All six phases have shipped**, the last two on 2026-09-12, and every one
   of the owner's thirteen notes is either delivered or designed into M10.
   Phase 3 was the first to break the bit-identical promise, and the plan was
   wrong to make it rather than the phase wrong to break it: an `ask` verb is a
   channel the AI uses too. Phase 4 closed O1, O2 and O3 as well as its own four
   notes. Across the milestone's own twenty-seed cohort, transmission went from
   360.1 lessons passed on to 449.1 and technologies known from 9.1 to 11.1,
   with mean survival at 100.0%.

   Phase 6 is the one phase in the project with **no headless gate of any
   kind** — the harness never possesses anybody, so `sim:check` builds worlds in
   which the player-autonomy code is unreachable. Its gate is sixteen unit
   tests, each mutation-verified against a deliberately broken build. That is
   the pattern for anything else that only exists on the player's side of the
   game.
7. **M8.2 — the Neolithic.** Seventeen nodes and the pass where a band stops
   moving to the food: fields, herds, the loom, the kiln, masonry. The node
   tables are in [m8_plan_the_ages.md](m8_plan_the_ages.md).

   **The first node shipped on 2026-09-17**: `farming`, with three layers of
   soil under it, wild cereal to domesticate, a `field` design, `sow` and
   `reap`, the `farmer` job and a `farmers` scenario. The default world is
   bit-identical and the twenty-seed cohort is unmoved, because wild grain is
   invisible to anybody who cannot grind it. **`composting` followed the same day**, because the
   plan is explicit that decline without an answer is a strictly worse world: a
   heap that ripens what is put into it, a `spread` verb that fetches and
   carries as one errand, and a `stewards` scenario that ends with its ground at
   95.4% of resting against `farmers`' 81.1% on the same seed. **The other
   fifteen Neolithic nodes shipped 2026-09-21 as M11 phase 10, in seven
   commits — see `changelog.md` and the M11 phase 10 rows below.** All
   seventeen of M8.2's nodes are now live, and the Neolithic rung of `ERAS`
   with them.

   Three things carried forward into it from M8.1:

   - ~~**`farm` and `smith` are still skills nothing trains.**~~ **`farm` is
     trained now**, by `sow` and `reap` and by the job that names them. `smith`
     waits for M8.3.
   - **The kiln is mechanism 4's second customer**, and the machinery is all in
     place: `RecipeDef.station`, `reachBuilding`'s predicate, the per-station
     refusal reasons, `CatalogContext.stationFor` and the band planner's station
     branch. It should be a data change plus a recipe.
   - **Retrofitting `station: 'kiln'` onto `pot` is still the trap the plan
     warns about**, and is still not done: it would make the granary unbuildable
     again. When it happens it needs `craft`'s starting conditions extended and
     `pots-reach-a-granary` re-verified in the same pass.
8. **M10 — standing, territory and raids between bands.** Designed in M9's
   closing section rather than scheduled inside it, on the same argument as
   O4/O5 below: a band that owns fields, a herd and a kiln has property worth
   refusing a rival and worth burning, and today it owns a storage pit. Runs
   after M8.2.
9. **M7**, alone, whenever it is picked up.

---

## 0. The finding that reordered this list, and what M8.0 found instead

**Written on one run; corrected on 2026-09-08 across twenty seeds.** The original
finding was that a two-year `century` run ends with two technologies known to
anybody and only three of the seventeen nodes ever conceived — `cordage`,
`plant_lore` and `firemaking` — and that the rate of discovery is therefore set
by **transmission**.

Every number in that run reproduces. It is also **the worst of twenty**.
`npm run sim:seeds -- --seeds 20` now reports the tree beside the population, and
across the canonical cohort the same scenario averages **5.4 technologies known
at the end, 4.2 conceived past the root nodes, and 124 things taught or picked up
by watching**, reaching depth two routinely. The century seed is the only one of
the twenty that never gets past a root node.

**The gate is the population.** Sorting the cohort by survival sorts it by the
climb — the two worlds that collapse below a quarter of their peak are the two
worst climbs — and teaching tracks adult person-days almost exactly, so the thin
transmission on the century seed is a symptom of the collapse rather than its
cause. Which means **section 1 below, food supply, is also the tech-rate fix**,
and the order of this list is unchanged for a different reason than it was
written for.

`sparks-are-various` now counts technologies as well as routes — it used to
report eight spark routes all belonging to those same three technologies, the
"looks reassuring and detects nothing" failure this project has already deleted
two checks for — and `the-tree-is-climbed` was added beside it. It fails on the
century seed today, deliberately, and is the gate every content tier of M8 is
held to.

**One new blocker for M8.1:** `tracking` is a root node every adult qualifies for
every day of their life, and it was conceived in none of twelve instrumented
worlds, because its main route needs an event that happens twice in two years.
M8.1 puts `snares` and `taming` behind it. Fix the spark before adding the nodes.

Full detail: [m8_plan_the_ages.md](m8_plan_the_ages.md), and `bugs.md`.

## 0b. Spoilage is built and switched off, and that is the open decision

`needs.spoilRate` is 0 in the default config. The whole mechanism ships —
`Inventory.spoil`, the daily sweep over packs, stores, piles and household
goods, `BuildingDef.preserves`, the dry-run counters — and the `fishers`
scenario turns it on so the code stays exercised and gated.

It is off because it was measured. Twenty seeds on `traps`: mean survival
**92.2% → 88.8%**, infant starvation **4 → 10**, one world in twenty collapsing
where none had. Four rates between 0.35 and 1 are indistinguishable from one
another. `preserving` does not bring it back — the band that could preserve
survived *worse* than the band that could not — and making stores nearly perfect
keepers changed nothing, which locates the loss in **packs**.

**`preserving` and the drying rack are therefore held**, because a technology
whose effect is a multiplier on zero is exactly the declared-and-inert content
this project has a rule against. They are ready in
[m8_plan_the_ages.md](m8_plan_the_ages.md) and are three small commits whenever
the answer changes.

What would have to change first is in [bugs.md](bugs.md), and the short version
is: **people carry a larder.** The pack is where the loss lands, and the answer
is not a better pack but a reason to put food down — which is the same scorer
question the larder fix answered from the other side.

## 1. Food supply — the remaining half of the winter problem

The distribution half is done (2026-09-02): mean survival across ten seeds went
from 40% to 59% and nothing collapses any more. Measure with `npm run sim:seeds`
rather than a single run — one `century` is too chaotic to read.

What is left is supply, and **M8.1 was the plan for it, and has shipped.**
Fishing, snares, fish traps and grinding are all supply, and they are
historically what the Mesolithic was, so the food answer and the tech ladder
turned out to be the same pass. Measured gains, twenty seeds each: fishing
+3.0 points, grinding +2.6, the traps a wash on survival with infant starvation
halved. `preserving` is the one piece of it that did not ship — see 0b.

**The next honest measurement is a long one**: M8.1 added four supply channels
in a week and none of them has been played against a settled world. Section 1's
third candidate below is still the cheapest remaining lever and still untried.

The three candidates this section used to list are resolved:

1. ~~**Make hunting matter.**~~ Largely done 2026-09-07 by phase 5's weapons.
   `hunts-succeed-and-fail` reports kills against misses where it had always
   reported n/a.
2. ~~**Give the wood a winter role.**~~ **Done 2026-09-09 by `grinding`**, and
   by more than was asked: the oak bears acorns now, they are inedible raw, and
   a quern turns the commonest tree on the island from timber into an autumn
   harvest. `preserving` was to have been the other half and is held; see 0b.
3. **Slow the birth rate under pressure.** Still the cheapest lever and still the
   least interesting one. Untried.

Do **not** approach this by tuning `interruption()` or the scorer's food weights.
That ground is covered and the measurements are in the changelog, including two
things that were tried and made it worse.

## 2. M6b phase 6 — jobs and rebellion, shipped 2026-09-08

`Person.job` from a small `JOBS` table (`forager`, `hunter`, `builder`,
`crafter`) in `src/sim/entities/Job.ts`; a job leans its actions' scores up
and the rest of `WORK_ACTIONS` down in `Brain`, with a factor
(`JOB_BIAS_UP`/`_DOWN`) tuned against `sim:check:all` across all seven
scenarios rather than picked once and assumed. Assigning a job to somebody
else is an order, through the new `Simulation.assignJob`, with its own
`ORDER_COST.job`; assigning your own always succeeds. The chief settles
unemployed adults into whichever job the band has fewest of, one a day.

Rebellion stays *derived*, stored nowhere: `BandSystem.daily` gains
`considerRebellion` beside `considerExile`, gated on the single most
aggrieved member's opinion of the chief rather than the band's average — a
finding from instrumenting a real run, not a starting choice, since
`chooseChief`'s daily re-election keeps the band's *average* regard for its
chief comfortably positive throughout. Three rising outcomes: refuse the
chief's orders, leave the band, or challenge for the chiefdom. Asserted
deterministically in `band.test.ts` rather than through `simcheck`, because
it is a rare stochastic event and a two-year run cannot always be expected to
produce one — see [changelog.md](changelog.md).

A sixth HUD tab, Work. And the two new skills, `farm` and `smith`, are in
`SKILLS` now and unused until M8 gives either one an action — see
[bugs.md](bugs.md).

Gates: `jobs-bias-work`, `rebellion-is-rare-but-happens`.

## 3. M6b phase 7 — the visualisers, and a web that scales, shipped 2026-09-08

`src/ui/GraphLayout.ts` is new: the relaxation loop that used to live only in
`TechWebLayout.ts`, extracted so a second and third graph could reuse it
rather than carrying their own copy. `FamilyTree` (`K`) walks
`motherId`/`fatherId`/`spouseId`/`childIds` two generations either way, with
`y` pinned per generation so it reads top to bottom; `TribeGraph` (`T`) is an
opinion-weighted sociogram — edges between any two people the subject knows
who also know each other, not only spokes from the subject — capped at the
twenty-four strongest ties. Both gated through `knowledgeOfPerson` (per node,
not only on the subject: a stranger reached through someone you do know is
still a stranger); both have their `[hidden] { display: none; }`, so the
project's count of times it has got that rule wrong stays at four.

**The tech web was rebuilt in the same pass.** `layOutWeb` no longer fits
itself into a box — it lays out at natural size and `TechWeb.ts` owns a
pan-and-zoom viewport instead, the fix for the fixed-1080x720 problem this
section used to describe. Cross-links kept their two-shared-ingredient
threshold rather than gaining a third: that was tried and measured first, and
it left three edges in the whole current table, so `MAX_SHARED_DEGREE` caps
any one node's shared-spark edges at four instead — `firemaking` alone had
eight before the cap. Collapse-to-a-chip below a zoom threshold is done; radius
staying prerequisite depth rather than becoming "the age" is the one piece of
the original plan not done as written, for a reason recorded in
[changelog.md](changelog.md) and worth revisiting once M8 gives every
technology a real archaeological age.

## 4. M8 — The Ages

Forty-eight new technologies across the Upper Palaeolithic, Mesolithic,
Neolithic, Chalcolithic, Bronze and Iron ages, each shipping with the mechanism
that makes it real — spoilage, fishing, passive traps, crafting stations, fields,
herds, ore and smelting.

**Thirteen of the forty-eight have shipped**, and all four of M8.1's mechanisms
are built: fishing, traps and stations are live, spoilage is built and switched
off. What remains is M8.2 to M8.4, and the whole design, the node tables and the
traps are in **[m8_plan_the_ages.md](m8_plan_the_ages.md)**.

**Both pieces of the plan's own preamble shipped on 2026-09-16**, in one pass,
before M8.2 as intended — see `changelog.md`:

- **The era ladder has the real period names.** `ERAS` is now Lower
  Palaeolithic → Middle → Upper → Mesolithic, with the evocative line each rung
  already had kept as its `description`. Two departures from the plan's table,
  both argued in the doc comment on `ERAS`: a **Middle Palaeolithic** rung the
  table did not have, without which a band that has carried fire for three
  generations still reads as Lower Palaeolithic; and `netting` in the Mesolithic
  where the table asked for `preserving`, which is the M8.1 node held back in
  §0b. **The ladder stops at the Mesolithic on purpose** — the Neolithic needs
  `farming`, `herding` and `masonry`, and a rung no world can reach is declared
  content that does nothing. It is M8.2's to add, in the same commit as the
  field.
- **`TechDef.age` and `TechDef.firstKnown` are on all thirty-two nodes.** The
  tech web seeds its radius from the period rather than from prerequisite depth,
  so `bow` and `fish_trap` share a Mesolithic ring though one rests on three
  things and the other on four, and the detail pane reads *Middle Palaeolithic ·
  about 300,000 years ago* under a node's title. `age` is descriptive and
  `requires` is still the only gate: `writing` is Bronze Age and rests on two
  Palaeolithic nodes, so a lucky band can have it early, and a test exists to
  stop anybody "fixing" that.

**What M8.2 inherits from this pass**: seventeen new nodes each need an `age`
and a `firstKnown` as they are written — `techs-have-effects`' sibling tests will
not let them ship without — and the Neolithic, Chalcolithic, Bronze and Iron
rungs of `ERAS` are waiting in `AGES` for the technologies that would make them
reachable.

## 5. The owner's list, O1–O5

Eight things asked for by the project owner on 2026-09-06. **O6 (continuous
movement) and O7 (clicking a single entity still offers the ground) shipped in
pass A.** **O1, O2 and O3 shipped in M9 phase 4 on 2026-09-11**, and **O4
shipped in M11 phase 4 on 2026-09-17** — see `changelog.md`. O5 remains inside
M10, after M8.2.

**Correction, 2026-09-10.** This section previously said the decision for O4
"lives" in `normsByBand` and the standing machinery in `social/Authority.ts`.
Verified false while triaging `notes.txt` for M9: `normsByBand`
([Simulation.ts:229](../src/sim/core/Simulation.ts#L229)) maps a band to *its
own* norms — how that band judges a deed — not to how it regards another band,
and `standingOver` in `Authority.ts` is one person's authority over another,
not band-to-band relations. **No state between bands exists anywhere in the
codebase**; `Band` itself ([Simulation.ts:104-119](../src/sim/core/Simulation.ts#L104-L119))
carries nothing beyond `id`, `name`, `homeX/homeY`, `norms`, `chiefId` and
`outcast`. O4 and O5 are therefore redesigned in M9's closing section against a
mechanism that has to be built first, not retrofitted onto one that already
exists, and that whole mechanism is what M10 is.

**Second correction, 2026-09-20.** That state now exists: `BandRelations`
shipped in M11 phase 7a, symmetric and decaying toward 0 at 0.998/day. It
shipped inert — every pair starts and, until phase 7b's engines land, stays
at 0 — so the paragraph above is still true of the *default* world today,
but no longer true of the codebase.

**O4 and O5 are worth more after M8.2.** A band that owns fields, a herd and a
kiln has property worth refusing a rival and property worth burning; today it
owns a storage pit. Doing them after the Neolithic tier is not a delay, it is the
difference between a mechanic and a reason.

### O1. Talking takes far too long, and needs Sims-style modes — shipped 2026-09-11

**Shipped as M9 phase 4.** Four rungs in `social/Conversation.ts`, chosen from
`familiarity` and `lastContact` with no new state, and a nested menu so the
player can choose one. What the plan below did not know: a rung is priced by its
**cooldown** rather than by its warmth, and the cost of a cheap conversation is
the walk to it rather than the conversation, so `Brain` has to scale its pull by
what the rung will actually answer. Both were found by measurement, and both are
in `changelog.md` with the numbers. The original diagnosis, kept because it is
still the clearest statement of what was wrong:

`TALK_TICKS` is 45 against `ticksPerDay` 240, so **one conversation is four and a
half in-game hours** — the comment beside it claiming "roughly half an in-game
hour" is wrong by a factor of nine. `SOCIAL_COOLDOWN` at 220 is very nearly a
whole day between deliberate social acts.

What is wanted is not one cheaper conversation but **several kinds**, chosen by
how well two people already know each other: **greeting** (strangers, very
short), **small talk** (shallow acquaintance, and this is the one the current
cost ruins), **asking about interests** (the mode that reveals traits and skills,
and the natural player-facing partner to `social/Knowledge.ts`), and **deep
talk** (long, expensive, worth much more).

`SocialSystem.converse` is the single seam, and `Relationships` already carries
`opinion`, `romance`, `kinship` and `lastContact` — enough to choose a mode with
no new state. Each mode wants its own cost and cooldown. Watch
`ai-uses-many-actions`: conversation competes with foraging for ticks.

### O2. People should be able to talk while working alongside each other — shipped 2026-09-11

**Shipped as M9 phase 4**, in the shape this section calls for:
`SocialSystem.workingAlongside`, every forty ticks, touching neither party's
action and taking no draw. The warning below — that it must not grant the full
value of a deliberate conversation — was earned rather than heeded: at twice its
final relief, conversations in `tiny` fell by two thirds and news stopped
travelling altogether. The diagnosis, unchanged:

Today `talk` is a whole action, so two people picking the same bush cannot say a
word. `Person.action` is a single string, so "foraging and talking" has nowhere
to live. The cheapest honest shape is a passive periodic pass, like
`KnowledgeSystem.tryObserve`, pairing neighbours who are working within a small
radius and running a cheap `converse` without touching either one's action. It
should feed `company` and `Relationships` and must **not** grant the full value
of a deliberate conversation, or nobody will ever choose `talk` again.

### O3. Working alongside somebody teaches you faster — shipped 2026-09-11

**Shipped as M9 phase 4**, exactly as described below: one multiplier in
`Person.practice`, fed by `Person.alongside`, scaled by the gap to the best
worker nearby rather than by their level. Technologies known across twenty seeds
went 10.4 → 11.0. The diagnosis, unchanged:

`Person.practice(skill, amount)` is the single seam every gain goes through, so
this is a per-tick company bonus computed once from `peopleHash` rather than a
multiplier at twenty call sites. Two cautions: skill sets forage yields and
therefore the whole food economy, so measure with `--seeds 20`; and it should
scale with *the best neighbour's* skill, or a crowd of novices teaches itself
expertise.

**This is also a candidate answer to M8.0**, since it is a transmission channel
and transmission is what gates the tree.

### O4. Buildings belong to a tribe, and rivals may be refused the use of them — shipped in M11 phase 4

`Building.ownerBandId` is now read through `social/Property.ts`, not through
copied same-band gates. A rival may use an unwatched store, roof, field, heap or
workshop; a living member of the owning band within sight can stop them, and
the reason reaches the player. Taking emits `theft`, while other foreign use
emits `trespass`, so what happened is known only by witnesses and later gossip.
Band-to-band standing still does not exist — M11 phase 7 builds that separate
question, which will decide how two groups feel about one another rather than
whether matter becomes physically unusable at a border.

### O5. Sabotage, so war between tribes is more than beating people up — scheduled as M10

`Building` has no condition or hit points — `complete` is a boolean and
`progress` only counts up — so this needs a durability field, a `sabotage` action
with an interruption check, and a decision about whether damage can be repaired
by the work that built it. It pairs with the long-standing gap below: bands have
norms, chiefs, territory and standing with each other, and nothing organises a
raiding party. Sabotage is what a raiding party would be *for*.

## 6. M7 — landed: A\* and the zombie-order fix. Still owed: walls, interiors, beds, boats, region repair

**What landed**, in `src/sim/core/Pathfinder.ts` and the `MovementSystem`/
`ActionSystem` rewrite around it:

- The zombie-order bug (`giveUp` cleared the target but never `person.order`,
  so `committed` stayed true forever and a stuck walk under a player's or a
  chief's order froze until the person starved). `ActionSystem.travel` is now
  the one place that decides what a blocked walk means, and `abandon` clears
  the order along with the target.
- `Pathfinder`: 8-connected A\* with a corner rule that keeps its reachability
  identical to `World.region`'s 4-connected flood fill, a region pre-check
  before the heap is ever touched, octile heuristic, zero allocation per
  query.
- `MovementSystem` follows the route a waypoint at a time, with a per-person
  repath cooldown and a population-wide per-tick search budget, and one free
  re-route before a genuinely stuck walk gives up.
- Two health checks, `paths-are-found` and `nobody-walled-in`, and a `TRAVEL`
  report block.

Measured effect: `gave_up_walking` on the `band` scenario went from 119
(zombie fix alone, no real routing) to 1 once routing landed. Across the
`century` 20-seed cohort, mean survival went 75.4% (before M7) → 61.6%
(zombie fix alone — real, and expected: without a real router, an abandoned
order can immediately re-target the same unreachable spot) → **82.6%** once
`Pathfinder` was wired in — routing does not just stop the thrashing, it
reaches reachable places faster than greedy steering ever did. See
`docs/changelog.md`'s M7 entries for the full numbers and the two pre-existing
scenario quirks it turned up (`crowded`'s `perf-budget`, `century`'s
`paths-are-found` — both are pre-existing-since-the-zombie-fix or explained by
the search budget being tuned for a local errand, not documented as newly
broken by this pass).

**M7 stage C finished the job, and the router was never the problem.** The
owner reported people still stuck on coastline after stage B. Four separate
defects downstream of routing turned out to be responsible, none of them in
`Pathfinder`:

- **Aim points were tile corners.** `World.index` truncates, so the float
  point `(tx, ty)` is a tile's north-west corner. `Pathfinder` emitted integer
  waypoints and `MovementSystem` aimed at them; `World.shoreTiles` holds
  integer coordinates that `Brain.setup` assigns straight to `targetX` for a
  `drink`. Every routed aim point in the game carried a half-tile north-west
  bias, and the one errand that ends at the water's edge aimed *at* the seam.
- **`moveToward`'s perpendicular slide was unreachable** for any axis-aligned
  heading, because the third fallback tested the tile the walker was already
  standing in, "succeeded", and returned first. Somebody pressed square into a
  shoreline vibrated sub-threshold until they ran out of patience.
- **`clearTarget()` did not reset `pathTick`,** so every new errand inherited
  the last one's repath cooldown and walked its first five tiles with no route.
- **`DEFAULT_MAX_EXPANSIONS` was 2,000, below the 4,218 worst case
  `paths-are-found` itself reports.** The bail-out was cutting off legitimate
  searches, and a search that fails leaves a walker greedy-steering into
  terrain. It was manufacturing the stuck walkers. Raising it made the game
  *faster*.

Plus `MAX_PATHS_PER_TICK` 3 → 12, which was the last thing still making people
grind on `crowded`. Effect across the canonical twenty-seed cohort: mean
survival **82.6% → 99.9%**, collapses 1/20 → 0/20, infants starved 77 → 12,
adults 91 → 17. Stuck walking ticks went from 180-270 per 1,000 to **0.0-0.2 on
every scenario in the matrix**, and `century` passed `paths-are-found` for the
first time. New gate: `walkers-do-not-grind`.

A **clearance penalty** — routes standing off the water's edge, which the owner
also asked for — was built, swept and deliberately **not shipped**: by the time
the four defects above were fixed there were no stuck ticks left for it to
prevent, and it cost 30-57% more search on the one scenario already failing
`perf-budget`. The sweep tables are in the changelog. Worth re-reading before
anyone proposes it again.

**Still owed**, all deferred on purpose because each would confound measuring
the above:

- **Walls, interiors, beds.** `World.isWalkable` stays the single chokepoint
  they insert behind; `MovementSystem.needsRoute` already has the one-line
  hook (a next waypoint that stopped being walkable) they need.
- **Dynamic tiles and incremental region repair**, and M8.3's mining as its
  second customer. `Pathfinder`'s region pre-check assumes `World.region` is
  immutable, and that assumption did real work in this pass — build region
  repair once and both digging and mining become content on top of it.
- **Boats.** `World.sameRegion` forbids crossing water by construction; a
  logboat changes the reachability model, not the search. **M8.2's `masonry`**
  is what supplies walls with a material, so boats are blocked behind it too.
- **N1's fishing spots.** `Pathfinder`'s goal-snapping (`World.findWalkableNear`
  when the target tile itself is unwalkable) shipped and is unused today —
  it is the cheap half of what a fishing spot standing over water will need.
- **Terrain movement costs, animal pathing, path distance in `Brain`'s scorer**
  (`proximityBonus` runs over every candidate for every person every five
  ticks — a search per candidate is orders of magnitude over budget; the cheap
  future version is a chunk-graph oracle, and `World.chunkIndex` already
  exists with zero callers), and **any `Brain` coefficient change** (they are
  calibrated against each other).
- **Reviving `tracking`'s fourth spark route.** `case 'wander'` now reaches
  `finish`, which would have started entering `'wander'` into `person.lately`
  as a side effect; `Person.noteDid` ignores it for now. One line, on its own,
  measured on `conceived_tracking`.

## 7. Dynamic tiles

Shovels, canals, moved dirt, defensive trenches, piled rock.

`World.walkable` and `World.biome` are already `Uint8Array`s behind accessors, so
mutating a tile is easy. The expensive part is `World.region`, the flood-filled
landmass index that keeps people from walking at food across water — any tile
change needs incremental region repair, and that is exactly the machinery M7's
walls need. **M8.3's mining is now a second customer.** Build it once in M7 and
both digging and mining become content on top of it.

## 7b. The owner's notes of 2026-09-09

Triaged out of `notes.txt` on 2026-09-09. Two of the four were fixed in that
pass and are in [changelog.md](changelog.md); these two are not scheduled.

### N1. Fishing spots belong in the water, not on the beach

Today `spawnFish` (`Simulation.ts`) places a fish node on a **land** tile:
`suitsBiome('fish')` is `biome === 'beach' && world.isShore(x, y)`. The owner
wants them on the coastline proper — in the water at the edge, with the fisher
standing on the shore.

That is a movement-system change rather than a placement tweak, which is why it
is here and not in M8.1:

- Placement can no longer go through `World.randomWalkable`; it needs water
  tiles that have a walkable four-neighbour.
- `Brain.findNode` rejects them outright today. Its `world.sameRegion` check
  fails because water carries `region === -1`, so it must test the region of the
  node's adjacent shore tile instead.
- `Brain.setup`'s `forage` case sets `targetX/Y` to the node's own tile, so the
  fisher would walk into the sea. It must target the adjacent shore tile, which
  means the node has to carry or derive one.
- `Renderer` draws a node at its own tile, so that half is free.
- Determinism: a new placement pass needs its **own appended RNG stream**, run
  after `spawnPeople`. The genuinely-last fork is now the `fishRng` in
  `Simulation`'s constructor, not `recordRng` and not `seedInitialForest`'s —
  see `AGENTS.md`.

**It shares machinery with M7.** "Stand on one tile to work another" is exactly
the problem walls and A\* create, and doing it twice is how two copies of an idea
drift apart. Worth doing with M7 rather than before it.

### N2. Sea water should not be drinkable, which means rivers

Nothing distinguishes fresh water from salt. `Brain.findWater` and the
right-click Drink path both read `world.shoreTiles`, which is every walkable
tile with a water neighbour, and `World.generate` has no river pass at all.

Milestone-sized, and it arrives as three things at once: a river generator, a
fresh/salt distinction that `shoreTiles` and everything reading it must respect,
and a bigger map to put rivers on. The map is the expensive part — `World.region`
is a flood fill over every walkable tile and the LOD chunking is sized against
the current 128×128 — so this wants to land near M7 and section 7 above, which
already need incremental region repair.

It pairs with N1: both are about the coastline meaning something.

### N3. Curiosity as a fourth transmission channel — folded into M9 phase 3

From the same notes: somebody who sees an unfamiliar object or an unfamiliar
technique should want to find out about it — asking around, seeking out whoever
has it — and a rival band that sees a thing worth having should be able to copy
it. Knowledge would then be slow to *originate* and much faster to *spread*.

**2026-09-10: this is the same channel as M9 phase 3's `ask` verb, seen from the
other side.** Phase 3 lets a pupil ask a specific teacher; N3 is the same want
without a specific person in mind — "find out about it" rather than "ask
them" — so the two are one design question, not two, and N3 is no longer listed
separately here. `KnowledgeSystem.tryObserve` is the seam — it already pairs
neighbours by proximity and reads `WATCHING_RANGE` — and
`learning.observationChance` is now the settings-screen lever over the passive
version of it. Whoever builds phase 3 should read this note first.

## 7c. The owner's notes of 2026-09-10, and where each one went

Triaged out of `notes.txt` on 2026-09-10 — thirteen notes, all thirteen given a
destination, `notes.txt` now empty. Full diagnosis, verified against the code,
is in [m9_plan_words_and_hands.md](m9_plan_words_and_hands.md); this is the
index.

| note | destination |
|---|---|
| Two NPCs together only offer one to click | M9 phase 1 |
| Cultivate relationship with tribe and leader | M9 phase 4 — **shipped 2026-09-11** |
| Controlled NPC does not drink, eat or sleep alone | M9 phase 6 — **shipped 2026-09-12** |
| Thinking should not be confused with wandering | M9 phase 5 — **shipped 2026-09-12** |
| Conversation needs modes | M9 phase 4 (= O1, above) — **shipped 2026-09-11** |
| Discussing and teaching should build relationship | M9 phase 4 — **shipped 2026-09-11** |
| Sticks, clay and flint look alike | M9 phase 1 |
| Sleeping together should build closeness | M9 phase 4 — **shipped 2026-09-11** |
| Choosing quantities given, stored, taken | M9 phase 2 |
| Menu should nest, not name one recipe | M9 phase 3 — **shipped 2026-09-11** |
| Ask to be taught; order someone to teach | M9 phase 3 — **shipped 2026-09-11** |
| War, raiding and slavery between tribes | Designed in M9's closing section; scheduled as M10 |
| See and choose what to take from a pile | M9 phase 1 |

Three defects were found alongside the notes rather than in them —
`give_item`'s swallowed refusal, `doTake`'s fixed six units, and this
document's own false claim about standing between bands — and are recorded in
[bugs.md](bugs.md) and corrected above respectively.

## 7d. The owner's notes of 2026-09-11

Two notes, both fixed in the pass that read them, so neither has a scheduled
destination — the diagnosis and the measurements are in
[changelog.md](changelog.md).

| note | what it turned out to be |
|---|---|
| "To pick things up npcs must go near the object" | `pickup` was not an action at all: the menu moved goods into the pack on the click, from any range. It is a verb now, with a walk and two refusals |
| Practices should not have prototypes to build, and should be drawn differently in the web | `TechDef.kind`: twenty-three devices that gate a recipe, a building or a form of writing, and seven practices that gate nothing. A practice is tried by doing it or by thinking it through, never built, and the web draws it with rounded ends |

Three things were found alongside them and not fixed — the catalogue reading a
stranger's knowledge to decide whether to offer a lesson, nobody but the player
ever picking anything up off the ground, and the one figure the tech-kind split
moved and did not bring back. All three are in [bugs.md](bugs.md).

## 7e. The owner's notes of 2026-09-14

Seven notes accumulated since M9 closed. The full triage, and the plan for
where each one goes, is [m9_5_plan.md](m9_5_plan.md); the table below is
that document's summary.

| # | note | destination |
|---|---|---|
| 1 | Children smaller; bodies with limbs; carried tools and weapons; faces with eyes, eyebrows, mouth | M9.5 phase 1 — **shipped 2026-09-14** |
| 3 | Seasons should look different — snow, flowers, leaf litter, browning | M9.5 phases 2a and 2b — **shipped 2026-09-15** |
| 4 | Seasons should be shorter, so tech and buildings pass to the next generations | M9.5 phase 3 — **shipped 2026-09-15** |
| 2 | The tribe graph should be a layered pyramid, unlocked by a primitive "giving orders" technology | M9.5 phase 4 — **shipped 2026-09-16**, 4a to 4e |
| 7 | Ground fertility, exhaustion, compost, crop rotation, burying fish | M8.2 — **fertility, exhaustion and compost all shipped 2026-09-17**; rotation, middens and manure follow with `herding` and `calendar` |
| 5 | Buildings degrade after a number of uses and need repair | M10 phase 1 |
| 6 | Fences that claim territory; a border-guard job | M10 phase 2 (with O4 and O5) |

The owner's decisions taken while planning this pass: the look-and-calendar
work runs before M8.2, as M9 did when the notes were about the interface;
NPC art is baked once into a sprite atlas rather than drawn shape by shape
every frame; the ageing clock and the calendar become one clock; and
coercion needs no technology — legitimate authority is what gets discovered.
`§4`'s era-rename note (real archaeological period names for `TechDef.age`)
stays where it is, and is still the cheaper thing to do before M8.2 triples
the node count.

## 7f. The owner's notes of 2026-09-17

Six notes, given directly rather than through `notes.txt`, which is committed
empty and stayed empty. The full triage, with the diagnosis for each one
verified against the code, is [m9_6_plan.md](m9_6_plan.md); the table below is
that document's summary.

| # | note | destination |
|---|---|---|
| 5 | Default speed 5 | **M9.6 phase 0** — and the config already says 5; see below |
| 1 | Fruit trees should not carry fruit out of season; it should fall as rotten | M9.6 phase 1, with the autumn-harvest repair it forces |
| 2 | The tribe graph changes shape very fast | M9.6 phase 2 |
| 6 | A depleted node should not be the same picture made smaller — nothing for sticks, a stripped bush for berries | M9.6 phase 3 |
| 3 | Happiness: a bed, a roof, talking to family and kin | M9.6 phase 4 |
| 4 | Sleeping rough is penalised unless there are guards and a perimeter | M9.6 phase 5; the guards-and-fences half stays in M10 phase 2 |

Three findings came out of the triage rather than out of the notes, and all
three are in [bugs.md](bugs.md):

- **The autumn harvest is a rounding error, and has been since M9.5 phase 3.**
  The daily block runs at midnight, where `temperature` takes its full diurnal
  penalty, so `Tree.advanceDay` spends every autumn day pinned to its
  `max(0.2, growth)` floor: an apple tree sets about 1.6 of its 14 apples and an
  oak about 4 of its 40 acorns in a ten-day autumn. This is the missing half of
  the phase-3 entry about season-gated harvests, and the reason `millers`
  stopped picking acorns. **Note 1 must not ship without it**, because taking
  the out-of-season tail away is taking away most of what an autumn tree
  currently gives.
- **The tribe graph churns because its seed order is the opinion order**, and
  familiarity moves every tick. Nothing about it is random; it is four
  continuous functions of a number that never stops changing, hashed by a digest
  precise to the pixel.
- **`time.tickRate` is already 5**, and has been since M6c, so note 5 is about
  something else — most likely a stored override on the settings screen, which
  is kept for ever and outranks the default in every new world. Phase 0 asks
  before it writes.

Two of the notes have entries in `bugs.md` written from the other side — the
graphs relaxing every frame, and the shortened season's effect on a gated
harvest — both previously left alone as "not worth a phase". The owner has now
met both from inside the game, which settles that.

## 7g. The owner's notes of 2026-09-22

Sixteen notes, written while playing the M11 phase 11c build. All sixteen
given a destination and `notes.txt` emptied. The full diagnosis, verified
against the code, is Block V of [m11_plan.md](m11_plan.md); this is the
index.

| # | note | destination |
|---|---|---|
| 8 | Eating berries from the Kit tab does not raise the nutrition bar | M11 phase 12a — a real defect, see `bugs.md` |
| 10 | Ordering a fight with someone far away does not move the character | M11 phase 12b — a real defect, see `bugs.md` |
| 4 | Number of tribes and people per tribe on the new-game screen | M11 phase 12c — the settings already exist, buried in Settings |
| 3 | Tribe-coloured outlines on buildings | M11 phase 13a |
| 5 | See your relationship with someone when you click them | M11 phase 13b |
| 14 | The dead folded away in Ties, and out of the tribe graph | M11 phase 13c |
| 15 | Aggregate repeated lines in the Life tab | M11 phase 13d |
| 2 | On death, say who they killed and what they built | M11 phase 13e |
| 7 | Fear of outsiders and of those who hurt you; territory; segregation; raiding for what is missing | M11 phase 14 |
| 6 | Use another tribe's building even when watched, at a cost with the witnesses | M11 phase 15a |
| 9 | Defend property: threaten and strike an outsider, restrain your own, call for help, bind, take prisoner | M11 phases 15b-15d, which absorb the old 11d (captivity) |
| 1 | A body does not vanish: disposal, discovery, investigation | M11 phase 16 |
| 11, 12, 13 | World map and migration; civilisations with government, war, taxes and trade; caravans; a globe icon | M12, sketched in `m11_plan.md`'s "for the future" |
| 16 | A Spore-like arc: from single humans to tribe, government and civilisations | The frame for M12 onwards |

Five findings came out of the triage rather than out of the notes, all in
[bugs.md](bugs.md): phase 4 of M11 shipped the reverse of its own plan (being
seen *forbids* using a rival's building, where the plan said it should be
allowed and witnessed); a refusal line leaks a stranger's name past
`Knowledge.ts`; `considerTerritory` counts intruders nobody saw; the
new-game title says "three peoples" whatever the setting; and `BAND_COLORS`
has six colours for up to eight tribes. A sixth is not a defect but matters to
phase 14: `Person.mood`'s four channels, including `security`, still have no
writer and no reader, because M9.6 phases 4b-4d never shipped.

**The owner's decisions, taken 2026-09-22:** fear (phase 14) goes before
defending property (phase 15); `cordage` makes rope from sticks or from
thatch, which is what binding a captive needs; and this pass is the plan only —
nothing is fixed yet, not even the two cheap defects of phase 12. The full plan
for phases 12-17, which also gathers every item M11 still owed without a phase,
is [m11_block_v_plan.md](m11_block_v_plan.md).

## 7h. The owner's notes of 2026-09-24, and M12

Ten notes in `docs/notes2.txt`, plus a spoken brief whose main point was
that the world collapsed into everyone fighting everyone, inside their own
band and against their own children. All ten have a destination and the file
has been emptied. **The world map moves to M13**; M12 is the tribe before the
map, planned in [m12_plan.md](m12_plan.md), whose §0 is the full triage
table.

**Phase 1 of M12 shipped with the triage** (see `changelog.md`): peace within
the band, children corrected rather than beaten, the bell curve kept across
generations, founders who know each other, a wariness of strangers that is
never zero, the radial menu in three families, the build ghost shown at
once, and family always able to talk at length. Left for later phases: the
depot transfer window, cancelling a build, why somebody likes you (phase 3);
children as captives and captives tied up (phase 4); compensation and the
chief as judge (phase 2); land, permission and raids for what is missing
(phase 5); inherited feuds (phase 6); stratification (phase 7).

## 7i. The owner's notes of 2026-09-24, second batch (`notes3.txt`), and M13 (now M14)

Ten notes. Two were already done before triage (making peace, and naming
whom somebody flees; commit `fc68101`); the other eight have a phase in
[m14_plan.md](m14_plan.md) (written as M13, renumbered M14 on 2026-09-25), whose §0a is the full table and §0c the
inventory of every earlier plan left without a phase. `notes3.txt` has been
emptied.

| # | note | destination |
|---|---|---|
| 1 | Make peace with someone you are on bad terms with | **Done** before triage |
| 2 | "Fleeing" does not say from whom | **Done** before triage |
| 3 | Conceiving needs the couple under one roof; late pregnancy slows and spares heavy work | M14 phases 4c and 5 |
| 4 | A baby is carried and nursed for its first year; the mother eats more; the cradle frees her | M14 phase 6 (a walking child kept near its carer: M13 phase 2) |
| 5 | Grass, grazing herbivores, predators, breeding, animals that attack or defend | M14 phase 9 |
| 6 | Illnesses with grades and kinds; body parts that blows and bites damage | M14 phase 7 |
| 7 | Fresh rivers and a salt sea; fruit and springs; migrate when there is no fresh water | M14 phases 12 and 16 |
| 8 | Animals enter and leave the map; fauna by climate | M14 phases 9h, 11 and 14e |
| 9 | An order's success should depend on its kind | M14 phase 2 — already true in `ORDER_COST`, and invisible in the interface |
| 10 | Raw meat is cooked on a fire; eaten raw it can sicken | M13 phase 8 (the hearth and roasting) and M14 phase 8c (raw meat sickens) |

This section, §1's untried birth-rate lever, §6's boats, beds and walls, §7b's
N1 and N2, §8 below and the "Nobody plants a tree" gap all now have an M14
phase; they are left in place here as the record of where each came from.

## 7j. 2026-09-25: motivation goes before the map, and `notes4.txt`

The owner asked whether the way NPCs decide is the right foundation for what
the game is meant to produce on its own: bands that learn, keep territory,
trade, raid and make peace, and grow toward civilisations, without any of it
being scripted. The answer, measured before it was written down, was no, for
three structural reasons rather than a matter of coefficients:

- **Nobody learns that anything is better.** A technology's benefit is either
  applied automatically (`cooking` multiplies every meal for whoever knows it)
  or used because a branch of `Brain` names it (`techPower(person, 'cordage')`
  seven times over). Adding a technology means writing its use by hand.
- **Personality has no drives to act through.** Sixty-one trait reads in
  `Brain` alone, each a coefficient on one verb. `Mood` has four channels and
  the scorer reads none of them; `Macros.malnutrition` lowers health and moves
  nothing anybody wants.
- **Group decisions are rules applied to the band, not wills added up.**
  `planBuildings` decides and everybody comfortable builds, which is exactly
  the owner's `notes4.txt`: "first the tribe has to be convinced".

And one thing the owner asked to fix first, measured on the build of this date
(`century` and `lean`, 16,000 steps each, a throwaway script): **40-46% of all
night samples find people more than 25 tiles from their camp**, 12-25% more
than 45, with one at 138 tiles, the far side of the island; **3-5% of night
samples are anyone asleep under a roof**, while forage, pick, ponder, talk and
spar carry on through the dark; and **children under ten are a median 12-21
tiles from the nearest parent**, more than 30 tiles away 20-37% of the time.

**M13 is that milestone, and the map is M14.** Everything the old M13 plan
held keeps its phase numbers under M14; its phases 4a, 4b and 4d (sleeping
rough, mood writers and readers), the walking-child half of 6e, and 8a-8b
(the hearth and roasting) moved to M13, where they belong to the motivation
work. The plan is [m13_plan.md](m13_plan.md).

`notes4.txt` held one note: "instead of NPCs starting to build straight away,
the tribe first has to be convinced; the player can start alone or order
tribe or family to help, but everyone starting at once is wrong." It is M13
phase 11, and the file has been emptied.

## 7k. 2026-09-26: `notes5.txt`, and M15 as the one plan

Eight notes, the last of them an instruction: gather every plan left undone
and write one large detailed plan as M15. All eight have a destination and
the file has been deleted, as `notes2`-`notes4` were. The owner answered
the design questions in the same session; they are M15 §0b.

| # | note | destination in [m15_plan.md](m15_plan.md) |
|---|---|---|
| 1 | Clothing is not all the same; some garments need more materials, tools and techniques; clothing may need its own web | Phases 13 and 14 |
| 2 | Salt to preserve meat and fish | Phase 15, which turns spoilage back on with its remedies |
| 3 | See inside buildings (the roof moves aside); craftable, placeable furniture; a bed is better than a floor, and a floor better than outdoors | Phase 16 (two storeys stay out of M15) |
| 4 | Group similar technologies into their own webs (fire and oven recipes, weapons, clothing, farming, husbandry) | Phase 13 |
| 5 | Torches of sticks, fat and fire; one or both hands hold things; fireplaces to cook and keep warm | Phases 3, 11 and 12 |
| 6 | Better art: arms, a head joined to the body, a loincloth when unclothed and a breast band for women | Phase 17, pre-rendered and committed as PNG |
| 7 | Height: dig down, pile up, slopes, coast; then water depth, wading and fishing in the water | Phases 25, 26 and 27, in the note's order |
| 8 | Gather every undone plan into one large M15 plan | M15 itself; the inventory is its §0c |

The decisions that shape the plan most: people start carrying only what fits
in their hands, with a ladder of containers from the cordage bundle to the
cart; sparks count what was *handled* recently or lies at one's feet, so
ideas do not stop when hands are full; spoilage comes back on with salting,
drying and smoking; clothing warms only when worn; night reduces sight, and
fire gives light, warmth and safety from animals; and survival lost in M13
is recovered first (phase 1), before anything else is added.

Three further requests from the owner the same day, on reviewing the first
draft (M15 §0a rows 9-11 and §0d):

- **The world map can be random or the real Earth**, picked from a
  pregenerated list built once from public data and committed. It is fine
  enough for Iberia to hold 4-6 zones: 96 × 48 **regions** of ~400 km, each
  holding many **comarcas** (the local maps). The rest of the world develops
  in a simplified model of **peoples**, at different speeds that come from
  geography and contact, so that other civilisations exist when the player's
  does. The old under-5% cost estimate has not been measured. The 2026-10-03
  decision limits detailed simulation to the selected NPC's vision, including
  within the active comarca. `world:bench` must measure visible detail, compact
  records, peoples and transitions separately; save size (IndexedDB), calibration
  and determinism remain constraints. See m15_simulation_lod.md.
- **Animal fat** makes a longer-burning torch, a fat lamp, pemmican, dressed
  hides and, later, tallow and soap.
- **Fog of war:** NPCs start knowing only their home range, discover the rest,
  remember where they last saw things (memories can be stale), act only on
  what they see or remember, explore, and tell each other where food is. The
  screen shows your character's map, with the rest dark under the fog. This
  is M15 phase 2, beside the beliefs that travel.

## 8. Wildlife, second pass

The hooks are already in `Animal`: `temperament` and `fedBy` exist and do
nothing, which is deliberate — adding them later would be a migration.

**M8.1's `taming` and M8.2's `herding` are the pass that finally reads them**, so
most of this section now has a home. What remains outside M8:

- Herbivores that graze real forage and carnivores that hunt them.
- Predators that will take a person, which is the first thing that makes the
  wilderness dangerous rather than merely empty.
- Animals remembering who fed or hurt them.

---

## Longer-standing gaps, still open

- **No raids or feuds between bands.** Bands have norms, chiefs, territory of a
  sort and standing with each other, but nothing organises a party to go and take
  something from the neighbours. See O5.
- ~~**Farming is declared but inert.**~~ It is not in `TECHS` at all, for exactly
  the right reason, and **it returns in M8.2** with fields, `sow` and `reap`.
- ~~**Exile is a one-way door**, and currently never fires at all.~~ Fixed in
  M11 phase 5e: `considerExile` now gates on `Factions.conspiracyAgainst`
  rather than a band-average opinion the average never actually crossed, and
  phase 5f's `considerAdoption` opens the door back for a wandering outcast.
- **No simulation LOD yet.** Everyone is simulated in full detail. The owner's
  2026-10-03 vision-based design is specified in M15 phase 32 and
  [m15_simulation_lod.md](m15_simulation_lod.md).
- **Nobody plants a tree.** Bands fell timber when a site needs it, but no one
  has a reason to leave a stand standing for their grandchildren. All of the
  entity machinery for it already exists in `Tree` and `ForestSystem`; what is
  missing is a `plant` action and a reason.
- ~~**`household.store` is written and never read.**~~ Fixed in M11 phase 6a:
  `Household.store` is gone, replaced by `Household.homeBuildingId` — a real
  building a dead member's unheired goods, and now a rival, can actually
  reach.

**M15 fase 2f:** la ruta de sed pregunta a compa�eros y explora sin repetir
interminablemente; su cohorte actual reduce la supervivencia `lean` 32,5 puntos
respecto a la referencia (824 muertes por hambre, 6 por sed). El propietario
autoriz� continuar hasta cerrar M15 fase 2; queda como primer tema de ajuste al
recibir hallazgos de juego.

**M15 2g:** explorar con hambre o curiosidad solo se ofrece al faltar un destino
de comida conocido, y sus puntos quedan dentro del alcance del ancla. Todav�a
falta la cohorte final de checks del mapa en 2k.

**M15 fase 2h:** los rumores de comida/agua pasan por conversaciones largas y
conservan su antig�edad. Las pruebas de integraci�n social verifican un solo
lugar por lado y excluyen los saludos.

**M15 fase 2 cerrada en c�digo, con incidencias abiertas:** 2e-2k est�n
implementadas y tienen commits por funcionalidad. La entrega deja documentados
el coste de supervivencia autorizado provisionalmente, los dos invariantes 2k
que a�n fallan en `band`, y seis fallos de la suite completa (cinco de reba�os,
uno por timeout). La siguiente pasada es ajustar esos problemas con lo que se
observe jugando; no se deben borrar o relajar sus checks para cerrar M15.

**M15 fase 3 cerrada (2026-09-27):** hoguera, asados y escenario hearths. Pasan the-hearth-warms, roast-wins (256/292 comidas) y cooking-spreads (2 a 17 adultos). Cohortes de 20: hearths 99.7%, craft 99.9% y century 97.7% (+2.2 puntos sobre 95.5%).

Capturas de fase 3: artifacts/screenshots/m15-3-hearth-menu.png y m15-3-roast-kit.png.

**2026-09-28: M15 fase 8 implementada; fase abierta por cobertura.** Las propuestas de incursión combinan instigador, miedo, necesidad, estatus y autoridad; las incursiones por necesidad usan el recuerdo personal del instigador. La rivalidad territorial ya no depende de despensas vacías y el miedo impulsa treguas y ofertas de paz. En 20 semillas `lean`, supervivencia 20,9% (11/20 colapsos; −1,1 puntos frente a fase 6, dentro del margen de tres puntos) y peaceShare 99,9%. `century`: sabotaje 2.982 frente a 9.556 talas; `make_peace` ofrecida 87 veces. `bands-take-sides` queda `n/a` en farmers/herders/stewards por falta de contacto. Ver [m15_plan.md](m15_plan.md), [bugs.md](bugs.md) y [changelog.md](changelog.md).
**2026-09-29: M15 fase 9 completada.** El campamento cambia de lugar tras escasez
sostenida cuando una mayoria adulta apoya el destino que conoce quien propone.
La verificacion `lean` registra una propuesta, cuatro votos favorables de seis y
un traslado. Ver [m15_plan.md](m15_plan.md), [bugs.md](bugs.md) y
[changelog.md](changelog.md).
**2026-09-29: M15 fase 10a, instrumento.** Nuevo escenario `generations`
(144.000 pasos, quince anios de juego) para la calibracion contra la historia;
marcado `slow` para que `sim:check:all` no lo recorra por defecto (paso de 30s
a 27 minutos). Se usa via `sim:check -- --scenario generations` y `sim:seeds
-- --scenario generations`. La calibracion en si (10 semillas para explorar, 20
para decidir, un parametro a la vez) sigue en curso. Ver [m15_plan.md](m15_plan.md).
**2026-09-29: M15 fase 10b, arreglo de `sim:seeds`.** `--scenario X --seeds N`
leia el propio valor de N como si fuera `--size`, encogiendo la isla a NxN sin
tocar la poblacion; explica colapsos totales que no tenian relacion con el
mundo. Arreglado y verificado. Ver [bugs.md](bugs.md) y [changelog.md](changelog.md).
**2026-09-29: M15 fase 10c, linea de partida.** Con la herramienta arreglada,
`century` da 92,3% de supervivencia (1/20 colapsos) y `lean` 21,8% (11/20);
`generations` (5 semillas de exploracion) da 86,4% (0/5 colapsos). La mayoria
de los objetivos historicos de `m13_plan.md` ya se cumplen sin tocar ningun
parametro. Dos excepciones claras, anotadas en bugs.md para diagnosticar (no
ajustar a ciegas): `answered` muy por debajo de objetivo en `century` (33,3%)
y en `generations` (0,0%); y `recovered` en 0/7 en la exploracion de
`generations` (censurado, muestra pequena). **Fase 10 cerrada** con esta
linea de partida; la calibracion parametrizada en si y la ampliacion de
`generations` a 20 semillas quedan para cuando haya diagnostico o mas tiempo
de computo. Tabla completa en [m15_calibration.md](m15_calibration.md). Sigue
fase 11 (las manos: equipo y carga).
**2026-09-29: M15 fase 11a, huecos y carga inertes.** `ItemDef.hand`/`.class`
en los ~50 objetos, `Equipment.ts` (cinco huecos sin ropa) y `Carry.ts`
(`capacityFor`/`canTake`/`stow`), todo delegando en la formula y el
inventario de hoy mientras `Config.carry.legacyPack` este encendido. Pestana
Kit con seccion «Equipment», vacia hasta la 11c. Verificado bit-identico.
`docs/m15_art_contract.md` deja el contrato de anclaje para la fase 17. Ver
[m15_plan.md](m15_plan.md), [changelog.md](changelog.md) y
[m15_art_contract.md](m15_art_contract.md). Sigue 11b (las chispas cuentan lo
manejado).
**2026-09-29: M15 fase 11b completa.** `Person.handled` y la ampliacion de
`notice()` a lo manejado y lo cercano (piles, almacen propio, obra), por
hashes espaciales. `ideas-are-conceived` en 0,46/persona-ano (techo 3);
conocidas y pasadas de raiz dentro del ruido frente a la fase 10; tres checks
ya cronicamente rojos en otros escenarios cruzan tambien a `century`, sin
mecanismo nuevo (ver bugs.md). Ver [m15_plan.md](m15_plan.md) y
[changelog.md](changelog.md). Sigue 11c (solo las manos, el commit grande).
**2026-09-29: M15 fase 11c abierta por supervivencia.** La corrección de
comer en la fuente y la descarga selectiva de materiales elevaron `lean` de
0,9% a 18,1% de supervivencia en veinte semillas, todavía bajo el 21,8%
anterior. La alimentación directa y reserva de comida quedan probadas, pero la
cohorte de 10 semillas con el impulso por hambre de dependientes terminó igual
que las diez semillas pareadas anteriores (18,6%, sin mejora observable).
También se corrigió que el almacén urgente llenara montones de compost y
bloqueara su maduración. La mortalidad de menores de un año sigue alta; se
investiga la frecuencia y continuidad de lactancia. Los almacenes observados
tienen sitio libre pero casi ninguna comida; ver [bugs.md](bugs.md) y
[m15_plan.md](m15_plan.md). No se ha cambiado el tamaño de las manos.

Revisión 2026-10-03: noticias necesarias y hostilidad se verifican en food-news y
conflicts. Continúan visión infantil y sueño circadiano, con deuda de supervivencia
separada. Rendimiento: acordar población, velocidad y presupuesto de fluidez antes
de sustituir la calibración histórica del check.

Sueño circadiano integrado (2026-10-03): preparación estacional resuelta sin
cambiar aserciones ni timeout; 15 pruebas focales pasan y la gira guarda 40
capturas en `m15-circadian-close-2026-10-03T-01/`. Cohortes heredadas de veinte
semillas: crowded 100% sin cambio, century 78,9% → 77,6%, lean 5,9% → 4,2%.
Combinan esta pasada con visión y no aíslan el coste del sueño. Dentro del
límite de tres puntos, con lean sin recuperar y la matriz todavía abierta.
El LOD necesita sus registros y el perfil por sistemas antes de recortar el loop.

## Fase 37 (metal) — lo que queda

Ver [m15_phase37_metal.md](m15_phase37_metal.md). En orden de lo que desbloquea:

1. **Comercio (fase 36) y `bronze-needs-a-trader`.** El nodo `trade` ya está en `TECHS` (2026-10-08, 18b) y el trueque ya lee `baseValue` cuando se conoce — ver [m15_plan.md](m15_plan.md), avance de fase 36. Sigue sin desbloquear el check: hacen falta caravanas (18c) y el mapa entre comarcas para que el estaño de una isla salga de ella, que es lo que `bronze-needs-a-trader` mide.
2. **Sub-redes Fuego y Ropa (fases 14 y 16)**: `charcoal` y `tallow` a Fuego, la fíbula a Ropa.
3. **La sal gema** (fase 15) como tercera fuente de sal.
4. **El yelmo puesto**: el arte de personas solo dibuja las prendas de `Wear`; el yelmo de bronce protege pero no se ve en la cabeza.
5. **Cohortes de 20 semillas** de `sim:seeds` con y sin el metal, cuando el propietario levante el aplazamiento: lo medido hasta ahora son semillas sueltas.
6. **`heldBy` 0,15** de los peldaños del Calcolítico y del Bronce es una suposición: ningún escenario de una corrida los alcanza.

**2026-10-09: fase 34 iniciada — libro de comarca.** `TileLedger` y raíz v3
conservan terreno/objetos por comarca, fechas y revisiones; v1/v2 migran a libro
vacío. Sigue conectar autoridad, primera jornada parcial, stock tipado,
materialización y cruce jugable. Fase abierta; cohortes diferidas.
[Contrato](m15_phase34_frontier.md).

**2026-10-09: fase 34 — primera jornada parcial entregada.** Ya no exige esperar
medianoche para iniciar compacto; computa solo el tramo restante y lo conserva
al guardar. Sigue coordinación de autoridad, stock tipado y materialización.
[Contrato](m15_phase34_partial_day.md). Fase abierta; sin cohortes.

**2026-10-09: fase 34 — inventarios físicos transferibles.** Escrow preserva
tipos y pudrición pendiente; libro y primer día parcial están entregados.
Siguiente: coordinador de autoridad, reparto material tras consumo compacto,
perfil corregido y materialización antes de leave_comarca/follow_me/scout.
[Contrato](m15_phase34_inventory.md). Puertas drought/fisión todavía pendientes.

2026-10-12: selección de comarca (29c/33) entregada tras el atlas. La malla intrarregional fija la geografía local a la celda medida; typecheck, 23 pruebas focales y 3 e2e pasaron. Captura: artifacts/screenshots/m15-comarca-choice-2026-10-12/04-comarca-choice-es.png. Siguen las puertas de 32c y la calibración.

2026-10-10: selección de atlas (29c/33) entregada. Tierra actual/antigua en el selector inicial; el cambio invalida el lugar anterior y se conserva al construir la partida. Capturas: artifacts/screenshots/m15-map-choice-2026-10-10T-01/. Contrato m15_phase33_map_choice.md.

2026-10-10: fase17 incorpora animación de pesca activa con poses generadas y captura real (m15_fishing_animation.md). Siguen extracción mineral, otras familias y estado de sueño animal. Focales 33/33; e2e reporta caso OK con cierre del servidor interrumpido.

2026-10-10: raciones físicas fuera del mapa limitan crédito al pedido y omiten retiradas sub-ULP. 8 focales pasan. Crash original no reproducido; codec de avisos falla al aparcar a 400 ticks, requiere diagnóstico. Contrato m15_phase34_ration_credit.md.

2026-10-10: 11d recogida de herramientas de oficio entregada; ciclo autónomo pickup/equipar/cazar y negativas propiedad/conocimiento/brazos. 14 focales y typecheck pasan. Siguen controles manuales y medición; m15_npc_tool_pickup.md.

2026-10-10: fase17 extracción sílex/arcilla/minerales animada desde trabajo real. 38 focales y typecheck pasan; captura artifacts/screenshots/m15-extraction-animation-2026-10-10/. Otras familias/sueño animal pendientes; m15_extraction_animation.md.

2026-10-12: fase17 añade gesto de costura `r0`–`r3` al remiendo real de una unidad de prenda; el progreso sigue guardado en `GarmentUnit` y la presentación no inspecciona inventario. Captura `artifacts/screenshots/m15-mending-animation-2026-10-12/`; otras familias de trabajo mantienen abierta la fase. Contrato `m15_mending_animation.md`.

2026-10-10: frontera conserva32 avisos al unir colas y el ledger vuelve a cargar. Regresión detecta33 en build previo; cuatro focales pasan. Ver m15_phase34_notice_transfer.md; veredictos completos.

2026-10-10: entregado M15 16b, muros y habitación física; contrato m15_phase16b_house_walls.md. Continúan techos/mobiliario. Verificación focal20/20 y typecheck; sim:check conserva dos fallos conocidos.

2026-10-10: entregado control manual de equipo M15 11d; contrato m15_manual_equipment.md y capturas m15-manual-equipment-2026-10-10. Continúa fase14 ropa.

2026-10-10: selector de mundo generado M15 29b/33 disponible en el inicio; contrato m15_phase33_generated_choice.md. Quedan paleoclima y selección intraregional.

2026-10-10: M15 16c techos/interiores presentado y capturado en m15-roof-lift-2026-10-10-final; contrato m15_roof_lift.md. Continúa mobiliario16d.

2026-10-10: instrumento luz12a entregado (m15_phase12a_light.md); lectores12b/antorchas12d y calor12e siguen pendientes.

2026-10-10: lectores luz12b activos; contrato m15_phase12b_light_readers.md. Diagnosticar nuevo destino desconocido del reporte corto; antorchas12d/calor12e/nights12f pendientes.

2026-10-10: presentación luz12c capturada m15-phase12c-light-2026-10-10-final; contrato m15_phase12c_night_light.md. Antorchas12d sigue siguiente.

2026-10-10: antorchas12d entregadas (m15_phase12d_torches.md), con combustible
compacto y ambas manos visibles. Siguen calor12e y escenario nights12f.

2026-10-10: calor12e implementado; m15_phase12e_local_heat.md. Falta12f y medir
la cota de supervivencia cuando el propietario autorice la cohorte nombrada.

2026-10-10: primera superficie autónoma16d implementada; continúan asignaciones,
acopio y catálogo de muebles. Cinco fallos focales confirmados en12d/12e se
registran en bugs.md sin presentarlos como una suite global correcta.

2026-10-10:14c inicia catálogo con capa/túnica; m15_phase14c_first_layers.md.
Pendientes otras prendas, creencias, bolsillos y desgaste/remiendo. Ver bugs.md
para resultado completo de la suite fija28:22 fallos, sin ocultar premisas viejas.

2026-10-10: lector spoils:<item>15b implementado con visibilidad/propiedad;
continúa la red y recetas de conservación, con tasa general aún0.

2026-10-10: preserving/secadero exterior15b entregado; faltan ahumado/red,
sal y pemmican, colocación interior y15d. No cambia activación15c ni gate de era.

M16, hallazgo al cerrar mecanismos15b: salters fabrica/come dos dried_meat fuera
del invierno, pero preservados son0/8 comidas invernales (también0/12 empezando
en invierno). Investigar trazas de decisiones/destino antes de retocar pesos.
El comparador de pérdidas también pasaba sin recetas y se eliminó; diseñar una
medición discriminante antes de autorizar activación15c. No usar esta semilla
para afirmar mejora económica. docs/m15_phase15d_salters.md conserva evidencia.

2026-10-10: nights12f tiene tres checks de mecanismos y pruebas negativas; véase m15_phase12f_nights.md. Pendientes adopción autónoma/cohorte de violencia/coste; no cerrar la fase por estas oportunidades ordenadas.

2026-10-10: entrada foot_wraps de14c implementada con técnica, receta, hueco, abrigo y capa de pies; m15_phase14c_foot_wraps.md. Pendientes resto de prendas/red, bolsillos, creencias y desgaste/remiendo.

2026-10-10: polainas leggings de14c entregadas; contrato m15_phase14c_leggings.md. Pendientes otras prendas y sistemas de ropa.

2026-10-10: mocasines de14c entregados con reemplazo de envolturas en pies; m15_phase14c_moccasins.md. Pendientes otras prendas y sistemas de ropa.

2026-10-10: gorro de piel de14c entregado; m15_phase14c_fur_hat.md. Pendientes resto de catálogo/red y lectores de bolsillos, creencias, retirada con calor y desgaste/remiendo. Suite fija38: seis fallos en cinco archivos, ver bugs/changelog; no verde.
## Estado vigente — 2026-10-13

M15 sigue abierto. La matriz `sim:check:all` se ejecutó tras las fases visuales
17 y terminó con múltiples fallos heredados o aún sin resolver en supervivencia,
necesidades, sueño, relaciones, descubrimiento y reproducción. Los escenarios
de mecanismo de noches, conservas, sastrería, hogares, producción de hierro,
frontera, noticias de alimentos, conflictos y bajíos sí pasaron. No se ajustó
ningún balance por esta matriz. La suite de unidad completa registró 2.229
aprobadas, 1 omitida y cinco fallos en cuatro archivos; los fallos restantes
están listados en `docs/bugs.md`. La E2E completa no se volvió a ejecutar tras
corregir sus cuatro premisas; los casos afectados sí pasaron en ejecuciones
focales. La verificación y sus límites están documentados en el changelog.

Siguiente trabajo de M15: resolver o aceptar explícitamente las puertas de
calibración de fase 41, cerrar los fallos funcionales pendientes y repetir la
verificación que corresponda. No se debe declarar completado el hito mientras
esas puertas sigan abiertas. Los bloques siguientes conservan el registro
histórico de entregas y mediciones.

**Revisión instrumental del 2026-10-13:** se repararon la fórmula del
denominador de difusión tecnológica, la falta de cosecha en la fixture de
telemetría compacta y la fuga temporal del check de pertenencia. No se cambiaron
el modelo, sus umbrales ni sus coeficientes. La discrepancia de sed compacta,
el test de entrega de tributo, la relación ánimo/charla y la dieta siguen bajo
diagnóstico; ver `m15_calibration.md` y `bugs.md`. La fase 41 permanece abierta.

