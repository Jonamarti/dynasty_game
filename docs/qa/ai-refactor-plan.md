# Plan provisional de refactorización de decisiones — #231

> #231 · Corte de lectura: master `516c5084d59418c443ec95ebd2548f103a407a66` (0.16.65-alpha), 2026-12-17. Solo análisis estático; no cambios de comportamiento, constantes, tests, simulaciones, RNG, baselines ni gates. Los enlaces de código son inmutables y los ejemplos numéricos son deducciones, no resultados de una partida.

**No autorizado para implementación.** §13 consolida la propuesta y es el punto de entrada para revisión del propietario; §14 refina supervivencia y corrige el alcance histórico de #76; §15 refina factibilidad física y llegada; §16 refina contratos de trabajo, pausa y reanudación; las lagunas A/B siguen abiertas y ningún slice funcional está aprobado. El objetivo no es otra IA, sino que la utilidad elija cursos que puedan producir efectos comprensibles y que el mundo físico siga siendo la autoridad. [Auditoría](ai-architecture-audit.md) · [Contratos](ai-action-contracts.md).

## 1. Arquitectura objetivo (hipótesis de diseño, no código)

```text
estado físico + conocimiento del actor + contexto
    -> enumerar oportunidad (verbo, target concreto, beneficiario, fase)
    -> factibilidad actual / prerrequisitos / coste y riesgo conocidos
    -> contribuciones de utilidad (drive, carácter, creencia, trabajo, continuidad)
    -> arbitraje de necesidades y alternativas viables, protección de cuidado/defensa
    -> elección y compromiso de identidad/objetivo (RNG existente)
    -> ejecución física revalidada por fase (viaje / preparar / trabajar / aliviar)
    -> resultado, motivo, efecto real y aprendizaje
    -> observación estable, sin volver a elegir ni avanzar RNG
```

Conservar utilidad, presión cuadrática si su intención se confirma, rasgos, aprendizaje individual, incertidumbre, exploración y elección estocástica. No GOAP/ECS obligatorio, prioridad rígida hambre>todo, scoring puramente omnisciente ni nueva fisiología por esta issue. No usar la evaluación como mutador oculto. Separar impedimento físico/legal, falta de conocimiento, oportunidad arriesgada y preferencia. Una acción preparatoria (obtener ingrediente, descargar, buscar agua) no da alivio hasta que ocurra el hecho correspondiente; beneficiario puede ser otro actor. Cobertura térmica por posición y riesgo del viaje, no etiqueta de actividad.

### Contratos a discutir

- Identidad estable de candidato: verbo + objetivo (id/coords/item/quantity/recipe cuando aplique) + beneficiario + propósito y fase. Varias contribuciones a un mismo candidato no equivalen a varias papeletas; alternativas de objetivo no se colapsan sin regla explícita. AI-07.
- Evaluación de factibilidad compartida, side-effect-free, con razón estructurada: start/continue distintos, sujeto, fuente de conocimiento, estado de capacidad/permiso, condiciones cambiadas. No convertir un coste tolerable en prohibición. Cuando no existe curso seguro, exponer la situación y el riesgo, no ciclar entre acciones imposibles. AI-01/04/13.
- Arbitraje: competencia de cursos concretos, considerar alivio esperado y tiempo hasta efecto, evitar que home/wander o cobertura redundante borren toda alternativa de supervivencia; defender cuidado/amenaza. La métrica exacta y sus unidades quedan pendientes. AI-02/03/05/06/10/12/14/15/16.
- Compromiso: validar identidad y coste restante; replanear con alternativa o invalidación real y motivo; separar orden, timer, ruta y fase. No perder progreso del objeto. AI-08.
- Resultado de ejecución: intento, viaje, llegada, progreso, consumo/recuperación efectivamente realizado, interrupción/refusal; observación no debe contabilizar seleccionar o llegar como comer/beber/dormir. AI-11.
- Inspección #170: snapshot inmutable por actor/tick con raw, permitted, viable, final, contribuciones y descartes con razón/target, drive, RNG choice consumido o no, action/phase y efecto observado. Indicar antigüedad y no fabricar scores para actores sin think. No llamada a Brain.score desde la inspección. AI-09.

## 2. Preguntas de diseño que bloquean cambios

| Pregunta | Relación | No asumir |
|---|---|---|
| ¿Qué significa confort vs fatiga percibida y cómo se comparan las magnitudes? | AI-03, #229 | Que el multiplicador correcto sea 1 o 100. |
| ¿Qué riesgo puede aceptar un NPC frente a necesidades simultáneas sin alternativa segura? | AI-01/02/13/15/17, #167 | Que siempre deba beber antes de comer, o que todo tóxico se prohíba. |
| ¿Cómo representar protección ya obtenida y una mejora marginal? | AI-06/12, #49/#91/#230 | Que dejar etiqueta shelter quite techo, o que todo refugio cercano sea mejor. |
| ¿Home es seguridad física, apego o ambas? ¿Wander debe contar como retorno? | AI-05/10 | Que wander siempre acerca al anchor. |
| ¿Qué información posee realmente el actor sobre refugios/compañeros/rutas? | AI-14 | Que array global sea conocimiento privado legítimo o siempre ilegal. |
| ¿Cuándo un requisito previo justifica compromiso y cuánto progreso se conserva? | AI-08/13/16 | Que cosechar grano o matar automáticamente satisfaga hambre. |
| ¿Qué responsabilidades tiene modo urgent del jugador? | AI-10/12 | Que deban entrar hunt/flee/rest porque sirven a un NPC. |
| ¿Cómo enlazar las fases físicas con el ledger corporal? | AI-11, #229/#230 | Duplicar reservas, convertir temperature en °C, imponer metabolismo nuevo. |

## 3. Orden de trabajo propuesto y gates (solo futuro)

| Corte | Alcance / salida verificable | No mezclar |
|---|---|---|
| S0 (actual) | Docs-only: A núcleo + B supervivencia; mapear defectos e hipótesis; no ejecución. | Ninguna corrección. |
| S1 | Completar A/B, inventario de IDs/aliases/phase/beneficiary, rutas del jugador, familia, economía, cuerpo, mundo raíz/compacto, persistencia, escritores de mood, módulos #95. Revisión humana de unidades. | No cambiar score ni thresholds. |
| S2 | Diseñar snapshot observacional con #170; si se autoriza implementación, extracción read-only y paridad exacta estado/RNG, sin nuevo score. | No resolver defectos por telemetría. |
| S3 | Extraer contrato compartido de factibilidad por fase preservando semántica actual, sin reordenar guardas/razones, incluyendo camino manual. Comparar baseline exacto y checkpoint same build. | No cambiar comportamiento en la misma PR. |
| S4 | Resolver una contradicción demostrada por slice, empezando por AI-04/01/02/03/06 en el orden que la evidencia y propietario determinen. Prueba focal pre/post con observación física y negativos; full profile parity de áreas no afectadas; si cambia mundo, política M16 y aprobación explícita para re-pin. | No retunear varias necesidades ni combinar candidatos #49/#91/#228. |
| S5 | Identidad de candidatos, compromiso, beneficio marginal y clasificación de riesgo (AI-07/08/10/12/13/14/15/16/17) en slices independientes; decisión de diseño previa. | No reescribir todo Brain; no añadir streams por comodidad. |
| S6 | Verificar integración, modo urgent/manual/auto, niños, cuidado, discapacidad, propiedad y módulos, same-build roundtrip; pruebas estrictas #182/#58 y R13 intactas. | No considerar N/A como PASS ni rebajar floors/gates. |

## 4. Fichas de capacidad propuestas (NO ejecutadas, NO tests creados)

Formato: estado preparado → entrada real unrestricted think salvo control de orden → observar progreso físico y alternativa/rechazo. Preparar control positivo, negativo y ausencia de oportunidad. No afirmar reproducción hasta ejecutarlo en fase autorizada. Mantener independiente de poblaciones/correlaciones.

| ID | Escena | Qué observar / control |
|---|---|---|
| AI-01/02 | H50/T43/C0, agua fresca alcanzable y comida disponible; variantes sin agua, sin comida, con dependiente urgente. | raw/permitted/viable/final, elección real, avance/relief, razones; no falsear bloqueo universal de travel terrestre. |
| AI-03 | F física/percibida controlada, mood comfort −10/−20/−50, roof accesible vs sin roof, mismo momento. | Descomposición presión/score y si el objetivo es factible; no fijar score deseado antes de D. |
| AI-04 | H51/T40/F60 con opción descanso y otra viable; inversa T46; explore C51. | Si seleccionado, motivo antes de movimiento/recuperación; control H50/T45 y peligro que surge después. |
| AI-06/12 | Actor ya admitido bajo techo, come/bebe dentro, fuera de roof, alternativa prenda/torch con/sin fuego. | Cobertura y delta térmico reales, efecto de posición y admisión, decisión sin beneficio redundante; controles interior/roofed. |
| AI-07/17 | Alimento seco preferido + hidratante, H30/T60; conocido/desconocido, riesgo y comida segura vs única peligrosa. | Target real, unidades debitadas, alivio H/T, enfermedad/conocimiento; duplicados dentro/fuera de banda, elección directa y urgent. |
| AI-08/09 | Ruta activa, cambio de presión sin destino alternativo, replan mismo verbo con target cambiado, inspector abierto/cerrado. | Motivo y progreso, ruta/goal real, secuencia RNG, estado y elección idénticos con inspección. |
| AI-11/15 | sleep/rest caminando vs bajo techo vs cancelado; hunt a temperatura variable, lactancia/condición. | Deuda real vs intención, sed prevista vs real; no doble ledger. |
| AI-13 | Campo ripe, H>48, primer paso, con/sin precursores procesables; pack vacío/lleno. | Cosecha física y futura ingesta separadas; no afirmar que raw grain comestible, preservar límites y capacidad. |
| AI-14/16 | Agua visible/memoria/peer que sabe, shelter fuera de visión, caza con/sin arma/luz y stamina. | Qué sabía actor antes de decidir, información y rendimiento real separados; control negativo sin acceso. |

No lanzar cohortes como mecanismo de diagnóstico inicial. Solo más adelante, después de demostrar capacidad y separar causas, medir efecto emergente según protocolo de #182/M16 y decisión del propietario. La antigua referencia R13 no se modifica; ausencia de cobertura y fallos heredados se informan explícitamente.

## 5. Handoff operativo

Base exacta 516c5084d59418c443ec95ebd2548f103a407a66. Abrir la issue #231, revisar estos tres docs y diff de master actual. Si base cambia, volver a resolver enlaces y cambios de contrato sin trasladar resultados históricos como actuales. Continuar el checklist A7 y B5. Segunda sesión completó primera pasada de familia y órdenes/retornos (A8/B6–B8). Priorizar economía física y trabajo/coord, efectos laterales transitivos, identidades dinámicas y persistencia antes de proponer arbitraje. Añadir filas a los docs, no archivos de código.

CI se configura en cualquier push y PR, y PR activa matriz de simulación. Para respetar esta sesión de solo lectura y documentación, publicar rama documental con solicitud de omisión CI en mensaje, no abrir PR ni fusionar master; no modificar workflow. La revisión de cambios y CI normal quedan para autorización posterior. No declarar verde ni eliminar gates.

## 6. Segunda sesión — ajustes al plan de investigación (sin autorizar implementación)

El código de cuidado y las órdenes muestran que no basta con unificar una tabla de scores. Hay una máquina de estado implícita con entradas y salidas distintas: orden raíz, subacción, target, timer, progreso del intento, banco de trabajo, compromiso y pausa. Una extracción neutra que llame finish al reemplazar una ruta, o limpie todos los campos indiscriminadamente, cambiaría aprendizaje/propósito, progreso físico y reanudación. Los contratos explícitos deben preservar las diferencias primero.

### Nuevas decisiones a aprobar

| ID | Decisión |
|---|---|
| AI-18/19 | Definir progreso de pull exclusivamente activo vs progreso acumulado de objeto/intento; cuándo una transición termina un intento y quién puede preservar el banco. No reset indiscriminado ni ampliar margen. |
| AI-20/21 | Orden raíz con destino compuesto y procedencia (jugador, tercero, sistema de cuidado, autonomía). Política de cancelar/pausar/retomar si nace urgencia familiar, razón visible. La recogida prioritaria puede ser deseada; borrar intención sin registrar es cuestión separada. |
| AI-22/23/24/25 | Señal propia vs vista/oído; cry nag como evento consumido, no getter; vigencia de recuerdo y riesgo de cuidado; distinguir alimentación real y regalo físico. Preserve motherOnlyFeeds, wet-nursing y conocimiento del receptor, no reemplazar por un veto global. |
| AI-26/28 | Snapshot #170 sin re-score ni cryReaches (ambos mutan); separar recepción/consentimiento/intento/progreso/efecto/fin. Mantener series históricas y denominar unidades; no cambiar el gate bajo pretexto de telemetría. |
| AI-27/31/32 | Acordar si chronic mide deuda física o presión percibida; cuál resultado de trabajo merece pérdida de propósito; cuándo el hogar y la muestra de confort reflejan descanso real. Coordinar #229/#230 y #225/#226; no tocar fisiología. |
| AI-29/30 | Aclarar intención infantil 8–13 en caza y prioridades de protección de otros. No habilitar por simetría con manual ni elevar toda violencia. |

### Fichas futuras de capacidad (solo diseño)

| Hallazgo | Entrada real y observación requeridas |
|---|---|
| AI-18 | Después de completar timer15 mediante ejecutor, medir pullProgress de nueva acción sin timer y workLimit frente a actor fresco con mismos needs. Ejemplo T50/H55/C55; comparar p=0/p=1, control avance del pull genuino y order+6. |
| AI-19 | Sustituir intento con trabajado parcial por nueva orden/think real, observar workedTicks/yieldKey/learning y resultado físico; conservar progreso de building/craft bank cuando corresponde. No inferir progreso por etiqueta. |
| AI-20 | put_down_baby con personId y suelo x/y distintos de posición; interrupción real por necesidad, relief y resume; verificar posición de entrega exacta y razón; controles edificio, nueva orden y cancelación. Leer también talkMode y corpse según alcanzabilidad del stop. |
| AI-21 | Orden válida activa, bebé propio fuera de brazos; comparar regla automática con manual pickup/putdown, jugador vs NPC, pending resume, hambre/amenaza. Observar qué intención se perdió/guardó y el aviso; no fijar semántica hasta D. |
| AI-22 | Cry válido con give a mismo bebé default vs motherOnlyFeeds=false; observar fin (still_nursing o transferencia/ingesta), no solo que timer siguió. Piedra/otro target, nurse efectiva, cry recibido pero no interrumpido, tick de cadencia. |
| AI-23/24 | Radio de visión reducido por oscuridad, hijo fuera de región/cautivo, wet nurse; recuerdo A H99 vencido y B H80 actual. Observar memoria y alternativas, no inventar omnisciencia. |
| AI-25 | bring_food a receptor grave con H/T/C propios moderados y ruta viable vs receptor movido; distinguir llegada, handover, consumo y protección de autoconservación. Comparar direct meal durante timer y travel. |
| AI-26 | NPC temporizado sin order, NPC ruta, jugador auto/orden, interrupción; comparar reason real, telemetry, record, snapshot y physical relief. Nurse H/T menor de 100; consentimiento social seguido de target imposible. No modificar contadores/gates históricos. |
| AI-27/28 | Mismo actor debt0 medianoche, config amplitude60 vs0; snapshot chronic/rest y scorer; investigación caducada observada vs decisión real; verificar state/RNG y que inspector nunca consume cry ni score. |
| AI-29/30 | Edades 7/8/13/14, presa alcanzable, check de catálogo/orden/Brain/ejecutor; defensa hijo intra-banda restrain vs ataque externo, drive dominante con alternativa, cuidado/auto defensa. Resultado de D previo, no alterar edad hoy. |
| AI-31/32 | Forage completa extracción y agota nodo vs trabajo interrumpido por sed; medir propósito/score y producción; miembros mismo household duermen en techos distintos, pose/recuperación real, orden de iteración, controles privacidad. |

### Dependencias de migración (revisadas)

1. Antes de S2/S3, finalizar censo de acciones (B7 literal es solo primer inventario), economía y órdenes compuestas/identidades; comprobar efectos laterales transitivos y campos persistidos. Proponer un contrato de **transición** que no confunda clearTarget, finish, stop, abandon, forgetPlans y resumeOrders.
2. En S2 diseño #170, captura real de fases (propuesta, elección, consentimiento, admisión, ejecución, resultado), razón de transición, fuente de señal familiar, edad/capacidad, relojes y medidas efectivas, más RNG y tick. No activar simulaciones en esta fase documental.
3. En S3 extracción neutra de helpers con paridad exacta. AI-18 y AI-19 no se arreglan en extracción neutra; son cambio de comportamiento. Tras completar y aprobar auditoría, considerar AI-18 como P0 junto a AI-01..06 por su alcance transversal; el orden final depende de tests y propietario. Evitar encadenar cambios de slack, decisiones y fisiología en un solo PR.
4. Separar reparación de identidad de pause/orden de política de prioridad familiar; conservar la reparación mínima de construcción #187/#194 y mantener #200 separado. Revisar #136/#163 existentes en master; no resucitar candidatos ni declarar cierre por lectura.
5. Próximo corte de documentación (S1 continúa): economía física y trabajo — trazado Carry/Inventory/PersonTransfer, herramienta/cambio, doCraft y bank, gather/haul/build y planificador, agricultura/ganadería; censo dinámico Brain helpers y catálogo/entrypoint. Luego social/instituciones, writers/readers completos, codecs y compact. No abrir PR ni fusionar master mientras siga la restricción de no lanzar simulaciones.

Estado de sesión: las tres piezas se actualizan sobre 8cfaec1f, master permanece 516c5084. #231 sigue abierta. No se realizaron correcciones, pruebas, matrices ni nuevos ensayos de simulación.

## 7. Economía y trabajo: decisiones pendientes y orden de verificación

Tercera pasada (A9/B9/B10) sobre el mismo master. No autorizado a programar, probar ni recalibrar. Añade identidad concreta a la propuesta anterior: los contraejemplos AI-33/34 justifican que la **unidad de elección sea el candidato y su payload**, no una tabla id/score más un mutable found global. No se prescribe multiplicar evaluaciones ni draws de RNG: si se aprueba, migración por familias, primero preservar estructura y registrar paridad y luego corregir divergencias específicas con autorización separada.

| Frontera | Contrato propuesto para discusión (no decisión final) |
|---|---|
| Candidato | Identidad estable de acción + target(s) + razón + beneficiario + modo + intención de obra/supply. No resolver target por el último escritor de otra fila. Eliminar alias accidental de una familia sin borrar variantes legítimas. |
| Factibilidad | Resultado explicable: viable, falta prerrequisito alcanzable, no viable ahora, riesgo permitido. Distinguir déficit de material, saber, manos/capacidad, estación, acceso, permiso y tiempo. No convertir necesidad de explorar o preparar en imposibilidad permanente. |
| Transacción | Planificar cantidades admitidas con la autoridad real, aplicar débito/crédito congruente, mantener unidad indivisible/llama/lease/propiedad; reconciliar y medir resto. No corregir stow aislado sin los callers que ya debitan. |
| Encargo | Origen de la demanda, destino final y fase: adquirir, transformar, transportar, entregar, usar. Liderazgo/orden raíz y compromiso autónomo separados; no GOAP global ni reescritura del planner sin aprobación. |
| Trabajo | Unidad física de progreso y banco, coste restante, setup/efecto físico, resultado útil; interrupción y aprendizaje según motivo. Distinguir esfuerzo de cuenta regresiva y umbral variable por tool. |

### 7.1. Matriz de comprobaciones futuras (no ejecutadas)

| Hallazgos | Caso focal y negativos |
|---|---|
| AI-33 P0 | A maduro / B gastado y fallow, compost accesible; registrar score de reap, target que lo justificó y target de setup. Elegir reap por arbitraje real cuando proceda y comprobar cosecha de A, no B; repetir con spread/sow sin ripe. Controles una parcela, misma parcela para ambas acciones, obsolescencia real en viaje, sin compost. No imponer que reap deba ganar siempre. |
| AI-34 | Nodo ordinario G y nodo de material de obra H, y caso fireplace; dos filas positivas. Comprobar identidad, score/proximidad y asociación a obra de cada variante; no forzar gather_for_site ni alterar pesos. |
| AI-35/36 (#75) | Lotes 0.25, 0.5, 1, n mayor que room, embarazo, bebé, garment/container, legacy y animal. Asertar delta de todos los inventarios y suelo, retorno y slots; incluir fallos sin mutación. Coordinar con #75 existente, no abrir duplicada; separar mejora de conservación de cambios de motivación. |
| AI-37 (#198) | Capacidad del item agotada pero global libre, alternativo disponible/no disponible y posibilidad real de transporte; reutilizar casos históricos de #198, no presentar como hallazgo independiente. |
| AI-38/47 | Material acabado en pile y receta conocida, ingrediente ya suficiente, alternativas pot/kiln_pot, fuente en almacén con permisos y sin ellos; orden haul sin stock y viaje de NPC asociado a obra. D-8/#158 antes de nueva política de acceso; #200 conserva alcance NPC separado de #187. |
| AI-39/40 | Compost accesible vs heap más cerca pero otra región, capacidad <4, fuente parcial y nueva alternativa; seed4 o compost4 con pack exactamente lleno, tame con alimento y pack lleno. Distinguir rechazo de trabajo útil de falta real de manos/herramienta. Puntos de interrupción/coste de viaje y necesidad urgente. |
| AI-41/42 | Pile de banda ajena, cambia vigilancia al llegar; drop consecutivo de dueños distintos y output sin propietario. Medir decisión, evento, transferencia y dueño según política que el propietario apruebe (D-8 aún pendiente). |
| AI-43/44 | Almacén ordinario vs trampa/corral, menú/orden/atajo de depósito; torch encendida única vs unidades sin encender. Comprobar combustible, slots y count antes/después, política de transferencia explícita. |
| AI-45/46 | Actor con herramienta y carga desplazable, necesidad interrumpe durante equip, comparar manual/auto y ablation. Dos trabajadores/hachas en el mismo árbol, cambio de herramienta, progreso persistido; definir unidad antes de ajustar velocidad. Mantener plan de fase6.3 y 6.5 separado. |
| AI-48/49 | Forraje con consumo en origen y pack vacío/lleno, distinguir ingestión de transporte en observaciones; cuidador saciado con dependiente hambriento y larder (#188), stock cambia antes de llegada (#177). Mantener riesgo informado y alternativas reales. |

### 7.2. Priorización y dependencias (provisional)

- Se propone AI-33 como P0 nuevo y AI-36 como candidato P0 de conservación **ya conocido** en #75. No cambia la prioridad formal de #75 ni se autoriza integración. Comparar con AI-01..06/18 una vez finalizada la auditoría y separar arreglos por contrato.
- S1 continúa: completar actores/acciones sociales y conocimiento, instituciones, conflicto, efectos laterales de score y readers/writers; luego persistencia y compact. Los números de la auditoría no son orden de implementación.
- S2 observabilidad #170: capturar el candidato original (target y fase) junto al ejecutado y su causa de rechazo; capturar cantidades admisibles/debitadas/acreditadas y destino de exceso, no repetir decisiones para obtener esos datos.
- S3, si se autoriza, extraer representación y checks neutros de uno en uno con paridad exacta. La eliminación de overwrites, cambio de capacidad, selección de heap, aceptación de depósito y cambios de prioridad tienen efectos de mundo y no pertenecen a un PR de extracción neutra. No mezclar #75 con #198/#188, #187 con #200, ni política D-8 con la mera conservación de datos. No cambiar baseline/RNG/constantes para pasar tests.
- Tras discutir con propietario, los pilotos requerirán criterio mechanism-first, controles positivos/negativos, trazas de rechazo y comparación de gates existentes. No dar por resuelto un fallo heredado ni atribuir mortalidad a estas contradicciones sin evidencia.

Estado: solo documentación de #231 en rama independiente. Master sigue 516c5084d59418c443ec95ebd2548f103a407a66; se conserva el historial de las dos pasadas anteriores. La cobertura económica es sustancial pero no exhaustiva (variantes de recetas/edificios, finos de UI/transport, persistencia y compact pendientes). No hay nuevas partidas ni resultados de CI.

## 8. Conocimiento y sociedad: contratos a discutir y verificaciones futuras

Cuarta pasada A10/B11/B12; ninguna implementación autorizada. Mantener la separación entre hechos, memoria, creencias, saber práctico y efectos sociales. La propuesta no exige NPC omniscientes, tampoco NPC incapaces de inferir: conserva las heurísticas deliberadas y permite identificar su procedencia y coste.

| Contrato | Alternativas a discutir |
|---|---|
| Percepción | Una descripción común de estímulo (visual, auditivo, experiencia, rumor, inferencia, exposición próxima), radio/cadencia y fecha por observador; o adaptadores por tipo de estímulo con tests de coherencia. No aplicar el radio visual a una señal auditiva sin decisión. AI-50/51/52/53. |
| Aprendizaje | Señales separadas de intento, fallo, trabajo real parcial y fin útil; tries y lately eligen la evidencia pertinente. Mantener sparks de dificultad/fracaso donde proceda, no exigir siempre éxito para aprender. AI-63/68/69. |
| Identidad de investigación | Candidato conserva tech/idea, partner y coste restante; revalidar si desaparece. Seleccionar factibilidad entre ideas sin penalizar siempre la primera ni sustituir meta nombrada. #150/#153 ya ofrecen candidatas; contrastarlas después de revisión, no programar duplicados. |
| Interacción | Diferenciar acercamiento, voluntad/capacidad de ambos, contacto efectivo, actividad concurrente, fin y beneficio unilateral/bilateral. No congelar todo receptor ni dar por aceptada toda interacción. AI-54/55/70. |
| Memoria/evento | Separar id de hecho, fecha de hecho/adquisición/contacto, confianza, magnitud, retención y aplicación de consecuencias. Opciones: resultado de admisión con dedup acotado, memoria de eventos aplicados por política o regla explícita de reaprendizaje; medir coste/guardado/compact. AI-56..60. |
| Cultura | Distinguir instrucción/recordatorio y alcance local/global; preservar canales de enseñanza, conversación, observación y refinamiento con evidencia diferenciada. No cambiar árbol completo por un defecto de lifecycle. AI-61/62/65/66. |
| Necesidad social | company física, belonging de mood, beneficiario propio/ajeno, oído vs vista y compañía por trabajo. Normalizar solo tras aprobar qué beneficio real ofrece cada actividad. AI-67 y AI-10/32. |

### 8.1. Matriz focal propuesta (no ejecutada)

| IDs | Comprobación y negativos |
|---|---|
| AI-50/51 | Día/noche/bono terreno, dentro de base pero fuera de radio efectivo; actor caminando/comprometido, recurso agotado, dos recursos mismo kind y celda, otro que sí es visible. Asertar procedencia/target físico y no solo fog; coordinar #18/#230. |
| AI-52/53 | Maestro conocido por demostración, extraño, adulto/niño con tech pero idle, experiencia pertinente/no pertinente y rumor de capacidad. Primero acordar qué canal quiere simular el diseño, luego comprobar que no se filtra memoria privada como certeza sin etiqueta. |
| AI-54/55/70 | Opinión dirigida discordante para spar; target que trabaja/duerme/está ordenado/abandona; distancia intermitente; teach adulto vs hijo bajo presión, sin presión y con interruptSocialNeeds=false. Registrar decisión, avance y efectos de ambos. |
| AI-56 | Contacto reciente con C, rumor antiguo sobre C; preservar fecha del hecho y verificar lastContact según política, con test de contacto real y recuerdo nuevo. |
| AI-57 (P0 propuesto) | Receptor con 48 recuerdos más salientes, cuento E transmisible, dos vueltas/acciones; registrar retención, dedup y delta de deed/dread/security. Controles hueco libre, reemplazo de otro evento, id ya conocido, olvido legítimo en días. Definir reaprendizaje y bounded state antes de corregir. |
| AI-58/59/60 | Magnitude .2 frente a 1, confidence .16 frente a .8, evento conocido y segunda noticia útil; subject archivado/muerto según canal. Asertar si se aprendió, si se habló, qué efecto real y qué telemetría; costo de ranking por actor. Mantener filtro protective news y módulo gossip. |
| AI-61/62 | Actor con ochre sin writing, piedra e imagen con tech útil; lectura que pierde utilidad en ruta; una tech con reminder remoto/pendiente vs instrucción local. Distinguir política de copias de bug exacto de literacy. |
| AI-63 (P0 propuesto) | Intentos de forage/pick con target inválido y cero trabajo bajo plant_lore researching .6; seis fallos y daily, comparados con seis trabajos reales y trabajo parcial útil. Verificar tries, lately, noteSaw, reflexión completa/interrumpida y prueba posterior. No cambiar tasa de trial ni conteo de sparks para obtener resultado. |
| AI-64/65/66 | Dos ideas, cambia chronic o aprende una durante viaje/timer; partner competente solo para A; A ready sin materiales y B factible; idea madura tarde con stock a día90. Reutilizar #143/#150/#153, conservar target explícito, controles sin alternativa y política de expiración antes de parche. |
| AI-67/68/69 | Soledad company/belonging por separado, oyente fuera de vista pero en oído, play/toast bajo drive dominante; trabajo en ruta vs ejecución y skill demostrada/ajena; valor de 3 insumos frente a 1 output, confidence pequeña vs grande. No reescalar sin contrato de beneficio. |

### 8.2. Observabilidad, alcance y dependencias

- Extender diseño #170 con snapshot de evidencia que justificó candidato (origen, fecha, fuente y confidence), target de idea elegido y realmente trabajado, beneficio medido, señal de práctica y transmisión aplicada/retenida. No volver a llamar score, conceive, teach o emit para obtenerlo. Registrar fuentes RNG sin modificar secuencia.
- AI-57 y AI-63 se proponen P0 por contaminación de estado persistente/aprendizaje, junto con AI-33/36 y los P0 de supervivencia. Prioridad de auditoría no significa permiso de parche, ni prueba de daño demográfico. Separar registro de resultado de cambios intencionales en el aprendizaje y las reglas de retención.
- #140 permite reconsiderar sparks y requisitos; esta auditoría no cierra ese trabajo. #143/150/153/156/158 tienen experimentos y candidatas distintos, conservar sus resultados y alcance. No integrar por inercia ni duplicar soluciones. #18 incluye casos históricos de visión/recuerdo aún no atribuidos causalmente.
- S1 continúa con instituciones, autoridad, comercio, justicia, defensa y conflicto; después efectos transitivos y reconciliación de catálogo/orden/ejecutor, campos/IDs de persistencia y fronteras compact. Presentar las decisiones y alternativas antes de S2/S3. Sin nuevos tests, partidas, baseline, gates o cambios de comportamiento.

Estado: corte fijo 516c5084d59418c443ec95ebd2548f103a407a66. Cuarta pasada solo documental; no se afirma cobertura exhaustiva de todas las techs ni interacciones, ni CI verde.

## 9. Instituciones y conflicto: contratos de decisión y resultado

A11/B13/B14 sobre el corte fijo. Mantener emergencias y reglas sociales authored; no imponer gobierno omnisciente ni sustituir todos los sistemas colectivos por un nuevo planificador. La política del propietario sobre asamblea/rivalidad sigue pendiente de sus fases propias.

| Contrato a aprobar | Alternativas y riesgo |
|---|---|
| Orden y voluntad | Resultado explícito refused/socially_accepted/installed/progressed/completed; preservar draw y rechazo social. Separar consentimiento remoto de despacho. Una validación previa puede cambiar draws si se mueve antes de command; no refactor neutro por defecto. AI-71/72/75. |
| Snapshot colectivo | Roster estable para una deliberación vs vista actual en ejecución; validar actor miembro al asignar tarea. No iterar colecciones mutadas indiscriminadamente: afecta orden determinista y gobierno. AI-73/90. |
| Obligación fiscal | Registrar cuota/acreedor/bienes, attempt day, delivery/partial/refusal y crédito; opciones de cancelar/restante/renegociar. ¿Saldo persistente real o ciclo de demanda abstracto? No aumentar extracción para compensar demora. AI-76/77/87. |
| Interacción/propiedad | Permiso actual de fuente/venue, decisión bilateral, bienes admitidos, cantidad entregada, conservación y gasto útil; distinguir beneficios del anfitrión/invitados y rescate institucional. AI-78/79/89 y AI-35/41/44/55. |
| Expediente | Case id/causa/fecha y participantes al elegir; separar acusado, agravio, deuda, testimonio, jurisdicción y decisión. Política de pena tras reparación y nuevas noticias; no reabrir por timer ni perder caso por fallo técnico. AI-80..85. |
| Tratados/defensa | Distinguir incursión por necesidad de ataque, intento de propiedad de daño/retirada, conocimiento del hecho de política colectiva y causalidad de paz rota. Mantener #21 y fases5/7 independientes. AI-74/86/90/91. |
| Captura/transición | Modelo de estados físicos y afiliación con invariantes de rope/hold, cautividad, serfOf, household y escape. Revuelta puede ser colectiva, pero decidir cómo se llega a liberación física. AI-88/89. |

### 9.1. Verificación focal posterior (sin ejecución actual)

| Hallazgos | Escena y controles mínimos |
|---|---|
| AI-71/72/73 | Orden social aceptada pero target inválido; consentimiento remoto sin instalación; cautivo, persona agotada o atada y persona libre; exilio/adopción en mismo bloque diario seguido de levy/raid/strength. Asertar orden, roster y hechos, no solo etiqueta obeyed. |
| AI-74/75 | Paz con standing negativo y recurso necesario recordado, comparación war/peace/tributary; dispatch remoto que rechaza tras consentimiento, con aceptación y sin miembros que se sumen. Asertar ticket/marker/orden/telemetry de manera separada. No cambiar conducta local del jefe que marcha solo sin decisión expresa. |
| AI-76/77 (P0 propuesto para ciclo de obligación) | Cuota calculada3, no bearer, rechazo social, fuente 1 disponible y entrega parcial, pack lleno, destino lleno o cambiado de dueño; registrar reloj/ledger/crédito, origen, inventario, entrega y resto. Contrastar módulo off, ruta manual y tributo revocado durante trayecto. Solo tras política aprobada. |
| AI-78/79 | Anfitrión con venue cambiado y huéspedes de varias bandas, menor, invitado que se marcha; trade con excedente perdido, inventario lleno, moneda de valor vs nutrición. Conservar consumo real y derecho de hospitalidad decidido. |
| AI-80/81/82/83 | Agravio viejo leve y reciente grave, demanda que cambia, caso_gone tras transporte, reparación mientras veredicto espera, chief que pierde cargo. Asertar case identity, lodged/queue/debt y outcome; consulta repetida no mutante tras diseño de mantenimiento. |
| AI-84/85 | Una noticia repetida por varios y dos testimonios independientes, sospecha antigua y pista nueva, orden que llega tarde. Conservar incertidumbre y no usar autor real como conocimiento del investigador. |
| AI-86 (P0 propuesto) | Pacto, propiedad ajena, llegada sin testigos, almacén vacío vs retirada real y dueño testigo; sabotage interrumpido antes del daño; warn en respuesta a caught. Separar intento, hecho, quién lo supo, stance y standing. Aprobar primero qué rompe el tratado. |
| AI-87/88/89 | Tres bandas, segundo sometimiento y ciclo; revolt con captive bound y con libres, rescate con receptor remoto/no autorizado y receptor válido; conservar bienes, rope, afiliación y cargo sin otorgar liberación gratis. |
| AI-90/91 | Deed antes de matrimonio/captura/cambio de banda, noticia posterior; ataque con amenaza terminada durante windup, orden manual y defensa inminente. Distinguir reacción legítima de continuación a objetivo inválido; preservar #21 y no calibrar daño. |

### 9.2. Coordinación y siguiente corte

- #170: capturar autoridad/coste/rng de compliance e id de orden, target de expediente, plan/ticket de expedición, cuota y transacción, fuente de evidencia, relación/stance antes/después, estado de hold/bound/escape y motivo de fin. No invocar pendingVerdictFor o score como simple inspección si mutan. Separar consulta de mantenimiento, no inventar segundo motor de política.
- AI-76/86 P0 propuestos por integridad de obligación/tratado, con D explícita; AI-71..91 no prueban mortalidad, efecto demográfico, ni necesidad de reescribir todo el juego. #21 (#2.14) sigue con R0 para agresor animal. Fases5.4/5.7/7.1/7.3 todo; preservar defaults y separarlas de fallos actuales.
- S1 siguiente: reconciliar ActionCatalog/Autonomy/Brain/ActionSystem/Simulation.order/superficies manuales y módulos; contabilizar ids y variantes revisados vs no revisados. Inventario de persistencia/checkpoint, root authority, detailed/compact, transferencia de personas y tickets, cadencia de ledgers y consultas con efecto lateral. Consolidar hallazgos transversales y decisiones R0, después presentar plan comparativo final. No programar ni crear experimentos durante #231.
- Estado: quinta pasada solo documentación, master fijo 516c5084d59418c443ec95ebd2548f103a407a66. No se ejecutó CI, no se afirma cobertura exhaustiva ni verificación funcional.

## 10. Censo reconciliado, persistencia y compatibilidad entre motores

A12/B15–B17. Censo estable del corte: 105 dispatch cases; 83 IDs de oferta (79 verbos tras aliases), 86 verbos de catálogo contextual; 64 ambos, 15 solo oferta, 22 solo catálogo, 4 fuera de ambos con emisores identificados. Es un denominador de sintaxis/entrada, no de éxito funcional. No cerrar #231 por haber contado los cases.

| Contrato a aprobar | Recomendación provisional y alternativas |
|---|---|
| Registry de verbos y superficies | Registro explícito de id efectivo/alias/entrada permitida, target shape, módulo, actor/edad, revalidación; primero extraer metadatos/contratos puros sin cambiar selection/RNG. Alternativa: mantener switches y tests de exhaustividad generados del censo; menos invasivo pero conserva divergencias. No usar ActionCatalog como allowlist universal. AI-92/93. |
| Intent identity / outcome | Snapshot discriminado con ids, item/count/unitId/recipe/tech/phase/beneficiary y flags de procedencia; preservar multi-target y workBank. Normalizar aliases en frontera acordada; separar intento, avance, resultado físico y aprendizaje. AI-94/95/97 y AI-18..20/33/63/80. |
| Checkpoint y consulta | Diferenciar schema completo de validez dinámica de target; aceptar targets obsoletos que el ejecutor debe rechazar. Validar invariantes de propiedad y campos necesarios; conservar exactitud de RNG aliases y callbacks. Sin nuevos defaults silenciosos; #170 inspección estable de owner+tick. |
| Transferencia | Política por transición: restore misma autoridad/transferir Simulation no cambia semántica; viajar físicamente invalida ruta local, conserva aprendizaje y bienes, revisa qué orden/resume/work puede migrar. Rechazar target local obsoleto explícitamente en vez de reinterpretarlo. AI-98. |
| Compact | Contrato mínimo común de cuerpo, participación, comida/agua finita, propiedad y fecha; distinguir modelos de laboratorio, comarca aparcada, tránsito y macro. No forzar todos los verbos a un loop Brain fuera de mapa; mantener simplificación declarada y calibración histórica. AI-99..105. |
| Tráfico | Conservar ticket/escrow/propietario único y idempotencia; definir qué acciones de viaje/vida y comercio/raid tienen resolución agregada equivalente o deliberadamente distinta. AI-106/107 y AI-75. |

### 10.1. Verificación focal posterior (no ejecutada)

| IDs | Escenas mínimas, controles negativos y resultado |
|---|---|
| AI-92/93 | Todos los ids efectivos y aliases válidos según fuente; desconocido y UI-only no llegan a default; actor con orden existente recibe target inválido antes y después de validación. Verificar refusal, plan anterior y RNG conforme a política, no cambiar resultado por el mero censo. |
| AI-94/95 | Rung talk explícito, corpseId de drag/dismember, baby con destino y recipe/garment unit/count; interrupción y JSON y resume. Controles de #187, nuevo encargo válido, destino que desaparece, orden que no debe migrar; objetivo compuesto estable. |
| AI-96/97 | Celda libre al emitir dig/pile y nueva ocupación; dos trabajadores de earthwork, cambio de lift y timer, room cero y necesidad, terreno inundado; volumen/organic/nutrient e inventario físicos. No aumentar throughput para lograr prueba. |
| AI-98 | Persona con resume/work/yield pendiente transferida físicamente entre comarcas a mismo tick; otra que conserva plan al restaurar la misma comarca. Objetivo local inexistente, id global válido y coordenada local con semántica distinta. Asertar interrupción/identidad y sin duplicados. |
| AI-99/100 | Aparcar actor en rest/sleep/hunt y otro held, bound, captive o carrying; comparar calendario, fisiología, fase de ejecución y vuelta al detalle según política aprobada. No exigir trayectoria tick a tick idéntica a LOD. |
| AI-101/102/103 | Stock finito de dos bandas, pile con owner, comida riesgosa y niño/dependiente; fuente de agua en otra región y sin acceso; trabajador inmovilizado, frío o sobrecargado. Contabilidad por fuente y cuota, coste de disponibilidad y no ingesta gratis; no retocar tasas medidas. |
| AI-104/105 | Días fuera de mapa con investigación/debt/treaty/event expirando, rebase tras cambio de actor, continuidad de intake/goal/epoch/RNG y siguiente materialización. Definir qué reloj se detiene y qué mantenimiento se aplica. |
| AI-106/107 | Medianoche en journey y traffic con embarazo/edad, parto/muerte y carga; caravana con goods y raid en destino activo vs parked. Verificar roster, ownership, cargo, evento/ticket una vez, resultado local/agregado; casos sin comercio o raid viable. |

### 10.2. Frontera de neutralidad y observabilidad

- #170 debe poder mostrar snapshot con owner de entidad/comarca, tick de ese owner, último think vs decisión vigente, target y fase, raw/filtered/final si capturados, motivo de cancelación, cantidades realmente movidas y progreso; no exponer objeto vivo ni recalcular scoring. Exportar datos con identificador de sim/root y tick (lastScores global por id no da esa procedencia). Capturar desde decisión real sin alterar sus streams.
- Misma semilla, config, build, estado y tipo de motor: exigir continuidad/determinismo exactos, incluyendo JSON y observadores. Entre detalle y compact: invariantes físicos y de autoridad exactos según contrato, diferencias de LOD y equivalencia estadística documentadas, no bitwise de dos motores distintos. R13/R22 y #182 siguen vigentes; las verificaciones históricas no autorizan bajar gates.
- Separar PR neutra de metadatos, PR de resultado/identidad y correcciones por capacidad (supervivencia antes de emergencias); cambios de reglas de compact o institución requieren decisión explícita. #75, #187/#200, #21, #170, #229/#230 independientes; no volver a implementar sus candidatos por duplicado.
- S1 restante: inspección final de macro PeopleWorld/materialización, cargo/intercepción/migración y reconciliación de todos los readers/writers transversales; consolidar 107 hallazgos por causa y dependencias, decisiones de diseño y PRs con validación, presentar alternativas al propietario y entregar PR documental cuando proceda. No tocar gameplay ni lanzar nuevos experimentos en esta issue.

## 11. Fronteras y síntesis transversal provisional (2026-12-18)

AI-108..123 amplían A13 y B18/B19. El corte estático sigue siendo `516c5084d59418c443ec95ebd2548f103a407a66`. No modificar el runtime para confirmar una hipótesis, ni cambiar la supervivencia o semántica del juego mientras esta issue permanezca en auditoría.

### 11.1. Decisiones de frontera para el propietario

| Decisión | Opciones que merecen comparación | Condición de aceptación futura |
|---|---|---|
| F1. Identidad de pueblos y personas (AI-108/109/110/111) | Índice de pueblos vivos + identidad histórica/redirect; ciudadanía macro separada de origin; conservar representación monorregional con regla explícita o hacer territorio multirregional. Reserva de fundación fija vs conjunto de comarcas ya materializadas (impacto de LOD). | No perder ni duplicar heads, tierra, ledger, vínculos o técnicas; save/load del mismo build y tras cruce da mismo futuro. No rescatar la validez borrando personas, eliminando el check o sumándolas dos veces a cohorts. |
| F2. Migración voluntaria/colectiva (AI-112/113) | Guardar propuesta con razón/partidarios y validar al ejecutar vs segunda votación explícita si el motivo cambia; separar mudanza voluntaria/exilio y home lógico/cuerpos. | Conservar consentimiento, autonomía y dependientes. Mostrar propuesta, aprobación y movimiento como eventos distintos; una votación no teletransporta ni autoriza a todos. |
| F3. Dueños y reloj del viaje (AI-114/115/116) | Ticket solo viajeros + destino que sigue siendo comarca activa/compacta con cola de llegadas; o destino reservado exclusivo con evolución explícita de sus residentes y eventos. Resolver eventos a fecha debida, incluido warning/ack, o reprogramar llegada con tiempo físico reconocido. | Una comarca física a la vez, un propietario de cada cuerpo y unidad, mismo reloj de transacción; no perder stock/IDs ni congelar personas no viajeras accidentalmente. Arrival, retry y JSON válidos en root activo/aparcado. |
| F4. Misión de tráfico (AI-117..123) | Leg y posición en evento; roster por fase; salidas inválidas sin mutación, retorno de vivos/presentes, escrow con provisiones separadas de bienes, trueque con capacidad bilateral; mismo contrato de PlaceMemory por comarca y enlaces canónicos. | Warning no es robo; cargo existente y conservado con deterioro si acordado; muerto no vuelve vivo; vínculo familiar/afiliación no duplican entidad. Sin exigir que toda acción social detallada se simule fuera de mapa. |

### 11.2. Casos dirigidos futuros (no ejecutados ni añadidos)

| IDs | Escena mínima y negativos | Observaciones requeridas |
|---|---|---|
| AI-108/109 | Forzar condición de alianza/tributo y una absorción real en PeopleWorld con ambos pueblos en mapa; control sin unión. Uno de gone tiene personas materializadas, un recién nacido y un fallecido. Guardar/cargar y cruzar en mismo build. | Índice vivo, aliases históricos, headsOf y personas únicas, origin/afiliación y tecnología retornada. El control de PeopleSim solo no basta. |
| AI-110/111 | Unión misma región y adyacentes de productividad desigual; cruce entre regiones, save/load y luego split con necesidad de suelo; control sin cambio de región. | Tierra por región, excedente/producción y reserved coherente según opción aprobada; igualdad del futuro del mismo snapshot. |
| AI-112/113 | Hostilidad como motivo inicial con un solo miembro .23 y media adulta <.55, no cambia estado entre oferta/ejecución; motivo que sí cambia; propuesta manual sin presión; adulto que vota no y permanece. | Motivo y votantes conservados o nueva propuesta reconocible, no órdenes a personas no elegibles, crónicas verificables, no cambiar thresholds para pasar. |
| AI-114/115 | Viaje de varios días a comarca poblada parked; caravana y cruce NPC concurrentes al mismo destino, orden inverso; control otro destino. | Cada residente evoluciona o se congela según contrato explícito, owner único por comarca/persona/recurso, fechas, rebase, restauración y no overwrite silencioso. |
| AI-116/117 | Warning activo y parked con/sin atacante real, ida/retorno; advance por tick y batch (cruzando fecha T); JSON tras warning y tras llegada. | Fechas de cada dueño, leg/at, ack idempotente, roster/stock, próximo tick sin error; no ajustar arrivalTick solo para satisfacer loader. |
| AI-118/119 | Muere escolta antes de llegar y en campamento con merchant vivo; miembro ausente, control merchant muerto; dos tickets, primero con evento pendiente y segundo listo para despacho. | Retorno/rechazo/cancelación explícito, cadáver canónico, roster válido, evento ajeno intacto y sin duplicados. |
| AI-120/121 | Trueque parked 1 objeto caro por N baratos estando lleno, y carga perecedera en viaje largo con/ sin acceso como ración; control prenda física y sin stock. | Capacidad y conservación por item/estado, spoil realmente contabilizado, sin creación de stock, consentimiento, y paridad JSON; sin retocar deterioro global. |
| AI-122/123 | Comerciantes con memoria local incompatible de dos mapas, viaje/retorno/scout y mismo destino conocido; padre en tráfico cuando nace un hijo en origen. | Memoria coordenada a comarca, world lore adquirido solo por observación, árbol canónico y conocimiento social separados. |

### 11.3. Consolidación de causas (mapa de trabajo, no diagnóstico epidemiológico)

123 entradas acumuladas. No se presupone que todo ID sea un defecto ni que una sola arquitectura resuelva todos. Los siguientes grupos se solapan deliberadamente: son relaciones de dependencia, no un recuento adicional.

| Causa / contrato | IDs testigo (no exhaustivos) | Siguiente slice de diseño y límites |
|---|---|---|
| Identidad concreta candidato/objetivo/beneficiario | AI-02,07,20,33,34,94,95,98,112 | Capturar identidad sin mutar target en score; contrato de variante; comparación con scorer heredado sin nueva RNG. No generalizar a GOAP. |
| Viabilidad, fase, beneficio marginal y necesidad concurrente | AI-01,03,04,06,08,11,18,29,99–103 | Escalas normalizadas declaradas y precondición compartida, conservación de cuerpo/ingesta/abrigo. Riesgo permitido y ausencia de alternativas explícitos; no imponer jerarquía sed > hambre > frío. |
| Autoridad física, inventario/recursos y tiempo | AI-33–49,76,86,96–107,108–121 | Transacción única y resultados observables; frontera por dueño y fase. Los fallos de índice y reloj pueden tener impacto severo independiente de survival. No convertir la revisión de macro en reescritura de Brain. |
| Conocimiento, aprendizaje y resultados | AI-09,10,24,28,50–70,86,122,123 | Hecho conocido vs privado, decisión vs intento vs ejecución, deduplicación de evidencia y memoria local; lectura diagnóstica no mutante. No revelar información al NPC. |
| Institución, intención colectiva y agencia | AI-71–91,109,110,112,113,117,118 | Contratos de consentimiento/autoridad, deuda, pertenencia, decisión de viaje; distintas capas no son iguales al actor individual. Mantener #21/R0 y evitar cambios de diseño encubiertos. |
| Determinismo, persistencia y observación | AI-09,28,92–107,108,111,114–119,122,123 | Invariantes de mismo build, stream, alias/ID y reloj; snapshots tipados para #170. No ejecutar de nuevo scorer desde inspector ni modificar CI para tolerar un mecanismo incorrecto. |

Propuesta de secuencia (solo después de revisión): A) cerrar trazabilidad y contradicciones pendientes; B) metadatos/contratos y extracción neutra donde sea demostrable; C) slices de supervivencia con prueba de alternativa real y resultado; D) familia y economía, conocimiento e instituciones según orden #231; E) fronteras de owner/reloj/ledger como carril independiente con sus propios fixtures y decisiones; F) interacción/validación global con #182 cuando propietario lo autorice. Los candidatos AI-108/115/116 no deben desaparecer en un refactor genérico: requieren casos root dedicados y acuerdo de severidad. No abrir PR de comportamiento por esta auditoría. No presentar esto como aprobación de P0.

### 11.4. Extensión del contrato #170 (solo diseño)

Además de candidato/score/razón/resultado, diagnóstico de frontera necesita `ownerKind` (active/parked/journey/traffic/macro), identidad del owner y comarca, tick de actor/ticket/root, ID de evento, leg, estado awaiting/ack, roster viajeros/residentes, cargo por ubicación, origin macro y afiliación actual. Distinguir memoria local de world lore, etiqueta de llegada de colocación y trade intent de transacción, índice regional histórico de vivo. El inspector consume copia/registro de hechos ya capturados, no materializa una comarca ni avanza un scheduler. No sustituir toolkit ni alterar streams.

Siguiente sesión: inspección focal de PersonTransfer/ComarcaInventoryTransfer/Transport, propagación de ledgers sociales de ida y vuelta, KnowledgeLedger tras union/split, y auditoría de invariantes de propietario en combinación de tickets. Revisar dudas R0 e índice de hallazgos por evidencia/estado y entregar propuesta C/D al propietario con las lagunas explícitas. B conserva denominador de 105 verbos, no certificación de todas las variantes. No marcar completada #231; no iniciar pruebas de simulación.

## 12. Identidad, reconciliación y traspaso entre propietarios (2026-12-18)

Extiende §11 (AI-124..139, 139 entradas acumuladas). Se ha vuelto a contrastar #93, #182 y #170. La implementación sigue bloqueada hasta revisión del propietario; las prioridades y las opciones de este documento no son instrucciones para modificar comportamiento. #75/#76/#88 y #229/#230 mantienen sus dependencias, no deben duplicarse.

### 12.1. Contrato común propuesto para la frontera (hipótesis)

Separar cuatro categorías antes de diseñar una API de transferencia: **hecho físico único**, **estado privado de actor**, **hecho colectivo/histórico con autoridad**, **dato derivado/diagnóstico**. Cada campo deberá declarar propietario, fecha/versión, política de traslado/copia/recomputación y referencias globales vs locales. Ejemplos:

- Cuerpo y unidad física: mover con dueño único, inventario/lease/roster conservados y reloj común. Una negativa no debe cambiar la partida por emitir o validar un traslado. Si existe otro owner del destino (AI-115) coordinar antes de publicar.
- Opinión y conocimiento: la arista dirigida pertenece al punto de vista; transmitir un hecho requiere evento o regla explícita. No copiar todo un grafo de una comarca sobre otra ni revelar relación privada de terceros. Los hechos públicos institucionales requieren autoridad definida, evento de cierre y vigencia; no confundirlos con las opiniones.
- Hogar: fragmentos de ubicación y miembro no deben duplicar una riqueza o tributo global. Escoger si renown es dinástico global y cómo se agrega contribución por evento sin sumar la base común. No usar max indiscriminado para eventos reversibles. Head global ausente, delegado local y archivo vacío son contratos distintos.
- Expediente, testigo y sucesión: un registro histórico puede tener ID global sin que su Person sea objeto vivo local. Una decisión judicial pendiente tiene autoridad y fecha; un aviso de UI puede caducar sin cambiar el mundo. Si un expediente no puede continuar por viaje, decidir explícitamente qué ocurre, no borrar el expediente ni duplicar los cuerpos para pasar la validación.
- Caché: si techHolders/recordsInHand derivan de residentes/objetos, recomputarlos con función pura o invalidación acordada; no confundir count e ID, ni usar refreshRecords con RNG de deterioro para «refactor neutro».
- Stock y ruta: cantidad divisible/indivisible por clase; conservación por unidad y carry de deterioro según política; antorcha y contenedor son referencias de estado físico. La capacidad se deriva una sola vez del equipo/animal real, se comprueba por clase/total, por cada leg, y se registra consumo/debito/rechazo en transacción. No elevar límites para conseguir que el test pase.

### 12.2. Opciones de implementación a discutir (no ejecutar)

| Alternativa | Beneficio | Riesgo / condición |
|---|---|---|
| A. Mantener propietario local y transferir únicamente registros que le pertenecen; referencias remotas por ID y resolución explícita. | Cambio incremental, menor superficie, preserve detalle/compact. | Requiere clasificación de cada campo, tratamiento de dos actores y actualización de estado global; no debe perder eventos o parentesco cuando uno viaja. |
| B. Ledger global de hechos colectivos e identidad + vistas locales derivadas; opiniones siguen siendo privadas. | Permite cierre de tratado/feud y contabilidad de casa sin snapshots contradictorios; apoyo de idempotencia. | Mayor alcance de arquitectura, persistencia y orden de reloj. No iniciar nuevo subsistema ni centralizar todas las relaciones sin aprobación. |
| C. Estado por owner con eventos fechados de sincronización, cambios/tombstones y fusión limitada. | Mantiene LOD y comunicación parcial; evita sobrescrituras antiguas. | Hay que definir fecha de hecho vs fecha de conocimiento, dedup, decaída y conflictos concurrentes. No usar «última escritura gana» para saldo acumulado ni añadir RNG. |

Preferencia provisional de auditoría: comenzar por los contratos y correcciones locales verificables de A donde sean suficientes, comparar B/C específicamente para autoridades colectivas. No convertir esta preferencia en una reescritura root completa ni inferir prioridad P0 por una solución más amplia.

### 12.3. Fixtures futuros con controles negativos (solo diseño)

| IDs | Escena mínima | Aserciones |
|---|---|---|
| AI-124/125 | A y B locales con aviso witnessed/Case; viaja solo A, solo B, ambos, ninguno; guardar y cargar tras cruce. Repetir con simple aviso y sin registro. | Transacción y calendario válidos, registro resuelto/archivado/transferido según política, sin referencias inválidas ni duplicado de cuerpo; preservar expediente e informar negativa explícita. |
| AI-126/127 | Relación A→B cambia mientras C viaja; retorno de C no interactúa con A/B. Pacto war→peace→clear en un owner; retorno de copia antigua. Standing decae. | Opinión no cambia por visitante ajeno, cierre no resucita, declaraciones legítimas transmitidas una vez; conocimiento privado separado. |
| AI-128..130 | Familia dividida, cierre de feud en una sede y memoria previa en otra, nueva agresión después; pago/renown antes y después; cabeza que no viaja. | No reapertura por copia vieja, nueva disputa sí según regla; ledger de casa sin duplicar, afiliación y cabeza coherentes, archivo de hogar de origen preservado. |
| AI-131/132 | Dos adultos titulares de tech y viaje de persona id2 que NO la conoce; otro titular id99. Inscripción de T en origen, destino sin T ni record; variante con registro local real. | Count por dueño y fecha, UI/era/inscripción reflejan hechos; caché derivada no bloquea nueva escritura sin objeto físico. Neutralidad de RNG de record decay. |
| AI-133/134 | .25/.5 de stack divisible, room .5, objeto indivisible, negativo room0; carry .5 antes de dividir/transferir/vaciar/reponer y restore; controles #75/#76. | Cantidad aceptada igual a débito, sin pérdida ni crédito indebido, rechazo antes de mutación, spoilage acorde política por lote/contenedor; preservar prendas y rollback. |
| AI-135/136/139 | Donkey 24 y carro equipado (una sola capacidad), escolta cargada, salida válida; pérdida del animal/equipo antes del retorno, cambio de nieve y carga; torch encendida única + repuesto. | Capacidad y rango por leg, retorno replanificado según contrato, combustible/unidad conservados, no ghost light, equipo coherente, controles de prenda. |
| AI-137/138 | Exposición posteada y absorbida antes de take, luego union o split; mismo tráfico con foco en comarca de origen/destino/tercera, pacto vigente o finalizado. | Estado histórico/destinatario explícito, no repetir ni perder evento que debe persistir; warning no depende del foco si contrato global, no implica robo sin atacante. |

### 12.4. Priorización de revisión, sin contar hipótesis como defectos ejecutados

Dos nuevos candidatos P0 son subcasos del mismo contrato de referencias cruzadas (AI-124/125), **no dos refactors completos**. Junto con AI-108/115/116 forman un carril de integridad root separado del carril de supervivencia individual. AI-126..139 no justifican tocar calibración de Brain. Los mecanismos AI-01..11, AI-18, AI-33/36, AI-57/63, AI-76/86, AI-108/115/116 y AI-124/125 necesitan contrastarse con el plan de pruebas y severidad del propietario; no se cambia su etiqueta original ni la prioridad formal de issues relacionadas. #93 exige mecanismos físicos primero; #182 requiere controles reales, autonomía observada y paridad; #170 no debe exponer mutabilidad ni recomputar score para una inspección.

Próximo paso documental: indexar los 139 IDs sin agruparlos como si fueran bugs independientes, separar invariantes no negociables (conservación de identidad, cantidad, calendario, autoridad, deterministic replay, consentimiento según diseño) de decisiones de producto y métricas emergentes. Contrastar referencias de las tres piezas y #229/#230/#49/#91/#228. Preparar matriz de slices independientes para el propietario: qué conservar, qué corregir tras aprobación, qué postergar y qué queda sin lectura exhaustiva. La propuesta C/D está madura para revisión preliminar, no aprobada; no cerrar issue ni iniciar experimentos.

## 13. Propuesta consolidada para revisión del propietario — 2026-12-18

Esta sección sustituye el **orden provisional de trabajo** de §3/§7.2/§11.3/§12.4 para la revisión, no sus fuentes ni sus casos de prueba. A15 indexa 139 entradas por 13 causas primarias, B21 asigna 105 verbos a nueve campañas. Se mantiene la decisión de #231: parar correcciones por tanteo y no ejecutar ninguna intervención de comportamiento ni pruebas nuevas hasta acordar el plan. Todas las prioridades/slices siguientes son propuestas. No es una autorización de PR, merge, calibración, cambio de API pública, gates ni nueva infraestructura.

### 13.1. Diagnóstico de causa y arquitectura objetivo mínima

Hay tres fronteras que deben converger, no una IA nueva.

| Frontera | Contrato propuesto | No hacer |
|---|---|---|
| Oportunidad concreta → elección (NEC, TGT, PER, FAM) | Candidate con identificador estable de verbo/variante, actor, beneficiario, objetivo(s), item/cantidad/recipe/tech, propósito y fase. Factibilidad de empezar/continuar estructurada y con hechos que el NPC conoce; coste, riesgo y efecto esperado separados. Mantener raw y contribuciones originales, orden de filas y RNG hasta probar paridad. | No sumar/normalizar puntuaciones de forma implícita, colapsar filas duplicadas por conveniencia, volver omnisciente al actor o imponer jerarquía sed > hambre > frío. |
| Intención → progreso → efecto (ATT, STK, APR, FAM, SOC) | Attempt distinto de order/commitment/target y progreso del objeto. Emitir resultado con fase, cantidad real, beneficiario y causa, distinguiendo rechazo, avance, éxito parcial/completo y abandono. Revalidar física/permiso/recursos al ejecutar. Exacción, fitting, daño, pago y aprendizaje solo según hecho observado y contrato de riesgo. | No acreditar beneficio al puntuar, llegar o elegir; no resetear progreso de obra por cambiar actor, ni castigar una extracción exitosa por etiqueta stop. El caso sin respuesta no es éxito ni una excepción que desaparezca. |
| Estado local → autoridad de mundo (ROOT, MAC, LOD, POL) | Tipar dueño único de cuerpo/unidad, contexto de comarca, reloj y referencias; privado vs colectivo vs derivado; transacciones staged, validación antes de publicar, eventos fechados de cambios y cierre cuando necesarios. Documentar explícitamente aproximaciones LOD. | No copiar un grafo entero como transmisión de noticia, sumar dos veces capacidad o población, ni convertir el mundo macro en millones de Brain. No cambiar todas las reglas de LOD para simular detalle sin aprobación. |
| Observabilidad transversal (OBS) | Capturar al tomar decisión real una vista acotada por tick/actor: candidatos raw/permitted/viable/final con identidad y razones, drive, compromiso, acción/fase, si se consumió RNG de elección, motivo de stop y efecto real. Lectura copia, nunca score/cola mutante. Integrar diseño en #170/#95 primero en motor detallado. | No fabricar candidatos para actores sin think, consumir RNG por abrir inspector, cambiar el orden de sistemas, ni habilitar escrituras en partida normal. Extensión root necesita contrato propio. |

**Alternativas y recomendación provisional:** (A) helpers puntuales compartidos: menor coste y adecuados para guardas físicas ya definidas (#49/#91/#228 y cantidades), pero no resuelven found mutable ni selección que elimina alternativas. (B) migrar progresivamente a candidatos con identidad y contratos puros por familia, mantener selector de utilidad/streams/orden y ejecutor real. Mayor trabajo pero permite detectar la causa sin convertirlo en un planificador general; recomendado para TGT/NEC después de controles físicos, con paridad demostrable en extracción neutra. (C) GOAP, ECS, árbol nuevo o centralización completa de root: no justificados por la evidencia, alto coste, deferir. Para ROOT/POL, comparar autoridad local, hechos colectivos globales y sincronización fechada de §12, no escoger una reescritura por defecto.

### 13.2. Candidatas independientes y evidencia de integración (consultada, no ejecutada)

Se verificó HEAD/compare contra master fijo y el listado de runs/jobs de GitHub por SHA exacto. Los seis PR son draft abiertos, no integrados. `push` CI verde de seis jobs no equivale al `pull_request` CI completo de doce jobs. Las razones de job son las informadas por metadata; no se ha descargado ni atribuido aquí la causa de cada fila o log. R13 histórico distinto no demuestra por sí mismo nondeterminismo same-build. No actualizar pines ni hacer merge por éxito focal.

| PR / HEAD actual (18 dic.) | Compare con master | CI completo del PR / determinismo | Decisión de continuidad |
|---|---|---|---|
| [PR #49](https://github.com/Jonamarti/dynasty_game/pull/49) `047261c9` | 0 behind, 13 ahead (historia incluida) | [49662716783](https://github.com/Jonamarti/dynasty_game/actions/runs/49662716783) failure: 4 matrices y veredicto; runtime [49662716485](https://github.com/Jonamarti/dynasty_game/actions/runs/49662716485) success. | Entrada física separada, AI-06. Focal/escena favorable no prueba alivio conjunto. |
| [PR #91](https://github.com/Jonamarti/dynasty_game/pull/91) `32380464` | 0 behind, 3 ahead | [49670762442](https://github.com/Jonamarti/dynasty_game/actions/runs/49670762442) failure: 4 matrices/veredicto; runtime [49670762478](https://github.com/Jonamarti/dynasty_game/actions/runs/49670762478) success. | Reselección de refugio separada. No fusionar por fast [49670751951](https://github.com/Jonamarti/dynasty_game/actions/runs/49670751951) success; si futura composición, revisar alineación de footprint con #49. |
| [PR #228](https://github.com/Jonamarti/dynasty_game/pull/228) `891bab2a` | 0 behind, 3 ahead | [49813553301](https://github.com/Jonamarti/dynasty_game/actions/runs/49813553301) failure: unit tests, 4 matrices/veredicto; [49813553109](https://github.com/Jonamarti/dynasty_game/actions/runs/49813553109) failure en replay de pines runtime 22.23.3. Fast [49813534777](https://github.com/Jonamarti/dynasty_game/actions/runs/49813534777) success. | AI-04/02; #227 diagnóstico separado. Necesita causalidad de gates y controles, no escalar umbrales ni aceptar por 12/12 focales. |
| [PR #88](https://github.com/Jonamarti/dynasty_game/pull/88) `7c6a367d` | 108 behind, 4 ahead | [47429389914](https://github.com/Jonamarti/dynasty_game/actions/runs/47429389914) failure: matriz 1/4 y veredicto; runtime [47429389871](https://github.com/Jonamarti/dynasty_game/actions/runs/47429389871) success. | AI-35/36/133 y #75: conservar corrección acoplada de cantidad/retirada y revalidar base; no aplicar stow aislado. |
| [PR #87](https://github.com/Jonamarti/dynasty_game/pull/87) `e1a77609` | 99 behind, 6 ahead | [47708352981](https://github.com/Jonamarti/dynasty_game/actions/runs/47708352981) failure: matriz 4/4 y veredicto; runtime [47708353071](https://github.com/Jonamarti/dynasty_game/actions/runs/47708353071) success. | #167 obliga política de riesgo proporcionado, no veto absoluto; tampoco fusionar #160/#162 sin revisar elegibilidad. |
| [PR #223](https://github.com/Jonamarti/dynasty_game/pull/223) `5e1835cd` | 14 behind, 1 ahead | [49619161241](https://github.com/Jonamarti/dynasty_game/actions/runs/49619161241) failure: matrices 1/4, 2/4 y veredicto; runtime [49619161189](https://github.com/Jonamarti/dynasty_game/actions/runs/49619161189) success. | Caza sin munición, independiente. No apilar en NEC ni extrapolar su capacidad a toda caza. |

Actualización de evidencia histórica (A15.4): #227 demuestra un caso particular de pérdida de drink en final pool por home (t702 seed2; fallback posterior da bebida real a +55 ticks); T2b.3 de #230 muestra 0 exits estacionarios sleep/rest del brazo #228 pero también **cero ingestas y cero agua fresca** en las cuatro escenas de hambre/sed de todos los brazos. Es el criterio causal prioritario para revisión de AI-01/02/04/05/06/08/10: ni el número de selecciones ni la ausencia de bucles acreditan supervivencia. No convertir ese fallback estrecho en cambio general ni deducir que todo recurso preparado es factible. #49 prueba geometría de cubierta, #91 una eliminación de redundancia, #228 wake mismatch; no resolver los tres mediante cambio global de pesos.

### 13.3. Orden de revisión e implementación futura (paquetes independientes)

La asignación primaria evita 139 PR. Cada paquete puede requerir varios slices y varias entradas pueden compartir una causa. Las precedencias son de contratos afectados, no un bloqueo universal de todo trabajo hasta completar otra área. ROOT/MAC se revisan en paralelo con supervivencia, porque un error de save/owner puede bloquear escenarios aun con Brain correcto. No ejecutar ninguno en esta sesión.

| Carril | Slices propuestos, en orden interno | Criterio de aceptación y dependencias |
|---|---|---|
| 0. OBS y control | OBS-0: schema de traza y clasificación de resultados; OBS-1: integrar #170 sobre ejecución real sin cambiar score. | Contrato puro o captura, mismo-build bit-identical clean/observed; no duplicar toolkit. #95 full profile y modos soportados. No exigir instrumentación masiva antes de arreglar un defecto físico verificable. |
| 1. Física de supervivencia | STK-1: #75/#88 cantidades/retirada, #76 consumo proporcional verificado; STK-2: carga/equipo/spoilage, mano-a-mano y cargo; ATT-1: ciclo intento/progreso (AI-18/19) y orden inválida; ATT-2: reanudación, fitting, lifts/cambio de herramienta. | R22 red/green con débito/crédito, resultado parcial, límites total/tipo, indivisibles, órdenes válidas preservadas. AI-36 y AI-18 no son ajustes de AI. No duplicar issues vigentes. |
| 2. Candidatos y supervivencia individual | TGT-1: identidad por fila, empezar con eat/agua y parcelas (AI-07/33/34); extracción neutra vs cambio de objetivo claramente separados. NEC-1: #49/#91/#228 en sus ramas, resolver gates y pruebas acotadas; NEC-2: arbitraje por necesidad con alternativas reales, escala/contexto y compromiso; NEC-3: riesgo #167/alcance conocido. | Mantener utilidades/RNG y excepciones de órdenes/niños/cuidado/peligro. Score y target reales, paso físico, consumo/cobertura/recuperación, negativos sin respuesta; no subir ponderaciones ni esconder fallos. Las candidatas focales pueden revisarse antes de migrar TGT completo, pero no extender su alcance por mezcla. |
| 3. FAM y APR | Beneficiario/cuidado y defensa, edad, protección y reproducción; resultados/feedback de trabajo e ingesta; aprendizaje por práctica real (AI-63) y cronología. | ATT/TGT/STK afectados; estado de necesidad real y consentimiento, lactancia/demografía y control de amenaza; no entregar a niño no apto ni reescribir edad/gestación. Evidencia separada de reproducción por #182. |
| 4. PER, SOC y POL | Percepción/memoria local y dedup (AI-57); enseñanza/prototipos/registro; aceptación y ejecución de órdenes, comercio/justicia/pago (AI-76), propiedad/acto material y tratado (AI-86); hogar y hechos colectivos. | Primero distinguir quién sabe/decide y qué se transfiere, después validar efecto. #167 y #21/R0; resolución de agravio/consentimiento, no alterar normas políticas sin revisión. |
| 5. ROOT/MAC, integridad paralela | R-1: AI-124/125 referencias cruzadas y atomicidad. R-2: AI-115/116 owner+reloj, warnings/ack, roster/retorno. M-1: AI-108 índice regional, luego afiliación/away, tierra/reserva y pending knowledge. R-3: relaciones/ledgers derivados y reconciliación. | Checkpoints válidos, dueño único, reloj y fecha real, conservación de cuerpo/stock/técnica; validar reject/rollback, concurrencia, batch, JSON. Evitar grandes cambios root; decidir semántica de jurisdicción/afiliación antes de reparación que la requiera. STK/POL/PER solo como dependencias de contrato explícitas. |
| 6. LOD y fisiología | #229/#230: reutilizar laboratorio puro, verificar datos de efecto real y deuda/estado físico; LOD: contratos de equivalencia vs aproximación, necesidades, familia y conocimiento offmap/traffic. | No integrar los prototipos ni inventar segundo reloj/ledger, no modificar fatiga/frío o daño para hacer #228 verde. Distinguir parche local de integración fisiológica; guardar/reanudar con mismo build y evitar doble contabilidad. Root necesita fixtures propios. |
| 7. Integración y emergencia | #182: componer una familia nueva cada vez, repetir directos/autonomía/negativos; después escenarios estacionales y cohortes predeclaradas. #58 y gates. | Mantener R13, R22, todos los checks/métricas, temporalmente solo capa emergence no bloqueante según policy. No re-pin, reclassify, cambio de pisos, seeds, profile o reactivación de gates sin decisión del propietario. |

No hay un número de PRs fijado ni duración estimada; la aceptación de una familia depende de resultados, no de calendario o población final. No postergar indefinidamente una reparación de owner/referencia confirmada por trabajar primero en survival. No agrupar cambios funcionales independientes aunque compartan un archivo; cada candidata deberá partir de SHA actualizado y respetar #93.

### 13.4. Decisiones de producto pendientes (respuesta del propietario antes de intervención)

| D | Propuesta para revisar | Alternativa legítima / límite |
|---|---|---|
| D1. Sin alternativa y riesgos simultáneos (AI-01/02/03/04/05/06/08/10/13/15/17) | Valorar cursos concretos y efecto marginal, iniciar solo si puede progresar o explorar deliberadamente; permitir tareas preparatorias o riesgo informado proporcional. Bloquear imposibilidad, no todo riesgo. | Si no hay curso seguro, puede haber espera, exploración, descanso o riesgo: acordar cuándo una respuesta de bajo beneficio es razonable. No prometer planificador general; #167 (agua salada determinísticamente perjudicial distinta de comida tóxica). No decidir coeficientes o unidad comfort sin medición. |
| D2. Fisiología (#229/#230) | Señales rápidas motivan, condición lenta/deuda/esfuerzo modulan urgencia real; un ledger por magnitud, solo resultados físicos cambian balance, sueño real separado de descanso. | Reutilizar circadian y reserva, no equiparar escalas a clínica; extensión de infancia/lactancia/illness/LOD separada. No usar #229/#230 como arreglo encubierto de arbitraje. |
| D3. Identidad y compromiso (AI-07/08/18/19/20/33/34/92–98) | Candidato específico, order y attempt separados, phase/time y progreso del objeto declarados; replanear por inviabilidad o alternativa real con coste de cambio. | Mantener orden manual, auto/urgent, cuidado y peligro; una interrupción puede ser legítima. Decidir qué preparación continúa y qué queda como progreso físico. |
| D4. Conocimiento y aprendizaje (AI-14/17/50–70/122/132/137) | Hecho físico vs creencia conocida, evidencia identificada y dedup, aprendizaje por resultado y observación según técnica/edad. | La información global puede ser una UI, no una certeza del NPC; decidir qué conoce de refugios/pares y si enseñanza requiere demostración. Preservar incertidumbre y personalidad. |
| D5. Familia y autoridad (AI-21–25/29/30/32/47/49/71–91/112/113/128–130) | Beneficiario explícito, orden solicitada/aceptada/emitida/realizada separadas, miembro local vs cabeza global, pago y reconciliación como hechos. | Decide consentimiento, alcance de mando/cuidado, defensa animal R0, reglas de coerción y jurisdicción de expedientes. No eliminar interacción social por falta de un target fácil. |
| D6. Propietarios y relojes (AI-98/108–125/126/131/135/136/138/139) | Owner físico único por comarca/persona/recurso; referencias históricas globales, datos derivados por sitio; cola/eventos fechados. | Elegir destino reservado exclusivo con evolución de residentes vs ticket solo viajeros + destino independiente. Ledger colectivo global vs autoridades locales con reconciliación; afiliación macro y suelo antes de diseñar redirect. No tolerar duplicado ni saves inválidos. |
| D7. Abstracción fuera de mapa (AI-99–107/114) | Definir invariantes mínimos de equivalencia física y declarar aproximaciones explícitas (no mismo Brain para cada habitante). | Decidir precisión de agua, alimentación, tiempo, trabajo y política; no prometer que agregar raciones equivale a acceso físico, ni convertir todas las diferencias LOD automáticamente en bugs. |
| D8. Deterioro/carga (AI-35/36/44/77/79/120/121/133–136/139) | Preservar stock/estado y contabilidad exacta; distinguir contenedor, préstamo animal, unidad wearable, llama y producto divisible. | Política de carry de deterioro por stack/lote vs contenedor debe acordarse con #75/#76; no inferir edad de cada unidad de una deuda fraccionaria sin contrato. |

### 13.5. Entregable D para #170: especificación de lectura y resultados, no código

Un snapshot versionado debe tener `snapshotTick`, `decisionTick|null`, `actorId`, owner/ubicación, modo/perfil, necesidades y estado físico conocido, order/attempt/commitment y objetivo compuesto; filas de candidato con `candidateId`, actor/beneficiario, fase, factibilidad/razón, contribuciones raw y referencias a pool final. Una razón debe distinguir recurso inexistente, recurso desconocido, ruta incierta, imposibilidad física, permiso, requisito previo, riesgo asumible, filtro drive, protección, compromiso o decisión estocástica. Registrar `chosenCandidateId|null`, `choiceConsumedDraw`, fuente de selección y resultado por tick (cantidad real y efecto H/T/C/F/health, transición de fase, motivo). No almacenar datos de otra persona como conocimiento del actor; modo inspector puede ver snapshot privilegiado etiquetado. Dos relojes: captura y última decisión. Incluir counters de intentos repetidos sin efecto con ventanas diagnósticas, no umbrales de juego.

Implementación futura preferida: instrumentación acotada capturada en la decisión/ejecución real, observador sin setters y copia serializada; no llamar score otra vez (AI-09/28) ni `pendingVerdictFor` (AI-83). Con trace off/on en mismo build, estado canónico y RNG iguales; no usar como evidencia única un print o una elección sin ejecución. Reutilizar toolkit #170, su runner y snapshots actuales; primero motor detallado independiente; extensión a root/macro/traffic como diseño de §11.4 y §12 tras autorización, no mismo API automáticamente. No añadir comandos de edición o infraestructura de pruebas ahora.

### 13.6. Condición de entrega y continuidad de la issue

- **Documentación entregada para revisión:** A15 (139/139 índice, 13 paquetes y fuentes), B21 (105/105 verbos, 9 campañas y evidencia limitada), esta matriz C/D. Contraste con #93/#95/#170/#182/#167/#229/#230 y candidatos existentes, sin modificar esos tickets/PRs.
- **No declarar cerradas A/B integrales:** se mantienen lagunas A15.5, casos particulares de recetas/tech/variantes y estados de interacción; tasas macro y referencias de todos los ledgers no exhaustivas. R0 se registra como duda y no se implementa una interpretación por conjetura. No se han ejecutado pruebas nuevas. La revisión de propietario es criterio de cierre de #231; no iniciar automáticamente la implementación por esta entrega.
- **Siguiente trabajo permitido sin cambiar comportamiento:** revisión dirigida estática de variantes pendientes prioritarias (ingesta/cuidado, geometría/acceso, coherencia de attempt y referencias de frontera), comprobar vínculos con issues vigentes y convertir las decisiones D1–D8 en preguntas concretas de aceptación. Si el propietario aprueba un slice, registrar por separado alcance, hipótesis, tests existentes/ausentes, red/green, gate exacto, riesgos y dependencias. No abrir un PR monolítico ni lanzar nuevos experimentos como parte de esta auditoría. Conservar los tres documentos y continuar en esta rama documental.

## 14. Refinamiento de los contratos de supervivencia tras A16 (2026-12-18)

Extiende §13 con AI-140..153, 153 entradas acumuladas. No se modifica la prioridad formal de las candidatas ni se autoriza corrección. La revisión de fuentes ha aclarado un punto del carril STK: **#78 ya corrigió en master el débito proporcional de #76** para pack/source/feed/feast; la tarea es conservar y verificar ese contrato y las rutas restantes, no rehacerlo. #75/#88 (stow/retirada) y AI-133 (transferencia de fracción) son otros mecanismos. #136 y #166 también están integradas; no aplicar duplicados de direct meal o flag salino. #162/#167 requieren revisión de elegibilidad/riesgo, no asumir que veto absoluto es política final.

### 14.1. Precisar las decisiones D1–D8 antes de cualquier intervención

| Decisión existente | Condición verificable propuesta | Control que debe preservarse |
|---|---|---|
| D1. Alternativa viable y beneficio | El candidato que da un puente hídrico tiene item, q, W, riesgo y efecto relevante; si no responde T, no puede ocultar automáticamente preguntar/explorar. Distinguir coste de comer resto y alternativa real. | Alimentos perecederos, necesidad simultánea, ruta de agua conocida, ausencia genuina, peligro/cuidado y orden. No imponer beber siempre ni retocar 25/35/45/55. |
| D2. Fisiología | Registro q debitado, N/W nominales, delta inmediato, enfermedad, ingesta bruta y retención desconocida separados. Toma de lactancia registra delta H/T efectivo y coste de estado lactante sin inventar litros o kcal. | #76 cantidad exacta, un RNG de riesgo por evento, #229/#230 un ledger por magnitud, sin recalibrar infancia ni crear una carga por toma. |
| D3. Identidad y fase | Diferenciar eat por hambre/sed, order genérica/nombrada, give/meal, gift/handOver, llegada con alimento vs ingesta; fin o replan explícito según propósito. | Orden específica no sustituida sin regla, cambio de necesidad legítimo no obliga comida; no confundir modo de jugador con NPC autónomo. |
| D4. Conocimiento y episodios | Fuente conocida tipada (orilla/pozo), relato aporta hecho fechado y no garantiza acceso. Pregunta marcada antes de viajar para evitar bucle, pero definir expiración/reset tras nuevo episodio o cambio de hechos. Comida observada por testigos reales con resultado. | Memoria no omnisciente, #18/#20 y dedup persistente; no revelar tech del receptor al donante antes de interacción sin contrato. |
| D5. Cuidado y vida | Elegibilidad de bebé por destete, cuidador, estado vivo, rol y consentimiento; gesto vs entrega vs comida. Si el rol cambia, no registrar alivio sin hecho. Feasts y panel bajo misma política física salvo excepción aprobada. | #136 protección de receptor, #188 aprovisionamiento, wet nursing, niños, riesgo #167; no cambiar edades ni reglas de mando. |
| D6. Propietario/reloj | En route, needs update puede matar: tras la transición no ejecutar ingesta/edad de actor muerto como si siguiera vivo. Integridad del inventario y cadáver en llegada/restore. | Mantener orden de tick, ninguna resurrección, transacción staged y reglas de muerte actuales. |
| D7. Fuera de mapa | Definir explícitamente cómo cuida una madre al lactante en viaje con ambos en roster, y si compact rations solo son relief agregado o incluyen leche. | No ejecutar Brain de todo destino, no asumir paridad detalle/LOD por mismo H; ausencia de cuidador/provisiones se conserva. |
| D8. Cantidades | Valorar q real de comida/hidratación; decidir transferencia fraccional y estado del lote de #75/#88/AI-133 sin redondear arriba. Fruto en crecimiento floor(stock) no es un bocado disponible. | #76 y test de 1/4, objetos indivisibles, exactitud de débito/crédito, mismo world milk policy y riesgo por evento. |

### 14.2. Fixtures futuros de ingesta/cuidado, no ejecutados

| IDs | Escena mínima y negativos | Medición/criterio antes de corregir |
|---|---|---|
| AI-140/141/142 | Continental H30/T60, alimento seco preferido y manzana, sin agua conocida; H0/T60 con .1 broth vs 1 apple; fuente visible/no hidratante/solo conocido tóxico. Cambiar stock tras elección y T antes de siguiente ejecución. | raw/permitted/viable/final por item/q, bridge, ask/explore, motivo y efecto real de ingesta. No cambiar tasas/thresholds ni afirmar política de mejor alimento sin D1. |
| AI-143/144 | Peer solo conoce building:well terminado fuera de vista de A; otro conoce orilla; otro no conoce nada. A pregunta falla o recibe vacío, bebe fruta hasta T=0, B aprende ubicación y A vuelve a tener sed. | Pregunta/relato real, memoria tipada y acceso al llegar, no repetir sin cambio de hechos, persistencia del episodio. Contraste #20 y decisión D4. |
| AI-145/146/147 | Donante con solo poison conocido, ambos ignorantes, receptor conoce tras inicio; spouse H80 pasa a69 antes de entrega; niño destetado; orden give apple count=1 y stock alternativo. | Diferenciar ración nominal/aceptable, mode y destino, resultado transferido vs ingerido; no emitir starving relief al transferir. Reusar #136/#162 y tests de consentimiento/riesgo, no duplicar parche. |
| AI-148/149 | Lactante que camina y todavía no destetado vs niño destetado/adulto en feast; sesión nurse con H27/T4 al finalizar y control hambre o sed cero; wet nurse ausente/presente. | Regla de edad/rol aprobada, q y stock, delta real H/T y evento nominal separado, drift de lactancia sin cambios. No bajar/elevar umbral de destete. |
| AI-150/151/152 | Madre con lactante en ticket personal y traffic, con provisión adulta y sin pack infantil, con/sin madre; actor H crítico que muere en needs antes de ingesta; control no letal. Panel con adulto vivo, cadáver retenido con pack y bebé incapaz. | Owner/life gate en transacción, stock y evento de cadáver, necesidades y alimentación de dependiente real según política; restauración mismo-build. No fingir que el bebé come del stock de su madre por mera proximidad. |
| AI-153 / #167 | Misma porción y riesgo en eat, pack panel, fuente, feed y feast (solo servable), testigo real/no testigo y resultado poisoning/no_new_illness. | Evento y q, creencia previa/post, resultado inmediato y transmisión de evidencia; no imputar retención ni garantizar causalidad por coincidencia de tick. Paridad de RNG y observador; no hacer feast servir tóxico para probarlo. |

### 14.3. Prioridad de continuidad

El paquete NEC mantiene precedencia de factibilidad y resultado, ahora con identidad y cantidad real de la alternativa; #49/#91/#228 siguen independientes y CI completa roja según §13.2 (sin nueva ejecución). El trabajo siguiente de auditoría permitido es geometría/acceso (incl. refugios reales, admisión, ocupación, rutas y agua), y revalidación de progreso/interrupción de trabajo y cuidado. Después, variantes root/tickets y contratos estacionales macro pendientes. #76 se trata como control existente y no defecto confirmado de cantidad de ingesta en master; ninguna issue relacionada se cierra ni cambia de prioridad sin verificación y aprobación. #231 sigue documental.

## 15. Refinamiento de factibilidad física y llegada tras A17 (2026-12-18)

A17 amplía a 167 entradas. Prioridad propuesta adicional AI-154 (P0 candidato) por estado estacionario de sueño dentro de intervalo .3–.6; mecanismo estático distinto de wake/food. AI-155 muestra el mismo defecto de composición para un asiento no station. No abrir una candidata ni ejecutar fixture sin aprobación. Mantener la separación #49/#91/#228 y #229/#230; ausencia de recovery por llegada no implica que todos los casos de sleep sin alivio tengan esa causa.

### 15.1. Contrato de ruta y efecto, ampliación de D1/D3/D4/D5

- Candidate: distinguir entity/point/working tile, medio(s) legítimos, origen del conocimiento, distancia geométrica, estado topológico, requisitos de admisión, coste estimado/incierto y efecto esperado; no ejecutar A* ni RNG adicional por cada fila sin presupuesto aprobado.
- Attempt: routeStatus = pending (budget/cooldown) / found / gave_up / no_route / blocked / geometrically_arrived, separado de `interactionReached` y de `effectOutcome`. Una consulta pendiente no equivale a imposible; un camino snap a suelo no autoriza interacción remota. Si el movimiento retorna Arrived y el contrato de interacción es falso, debe existir próxima fase concreta o negativa/replan visible; no bucle estacionario invisible.
- Geometry: un predicado de paso legal para path y paso continuo, puntos de llegada por variante, huella de techo/estación/mueble/agua y acceso de barrera. Conservar márgenes históricos hasta fixtures que expliquen cuál responde a representación y cuál a acceso. No aplicar una única distancia global a todos los verbos.
- Admission: timestamp/claim de entrada física, capacidad y posesión/propiedad por tipo; observación usa época explícita de hash. Se mantienen plazas limitadas, llegada estable y bebé comparte carrier. No reservar distant target como plaza sin decisión; no hacer omnisciente al NPC de toda ocupación futura.
- Body and carrier: distinguir medio del cuerpo, actividad, desplazamiento y riesgo de fase. Definir protección de un pasajero/cargado mediante referencia válida al portador y su medio (no duplicar stock ni barco); si pierde medio hay transición de peligro y salida legítima. No alterar drownAt ni crear nuevo modelo térmico.
- #170 trace: añadir al diseño de §13.5 la fase de travel, plannedMode/actualMode, routeStatus y razón, target point y predicate de llegada, positionBefore/After, estado de cobertura/admisión, snapshot tick y última entrada, efecto real (fatigue, H/T/C y stock). No llamar otra vez pathfinder ni score al observar; no expandir telemetría por defecto en esta fase.

### 15.2. Escenas mínimas de aceptación futuras (no ejecución)

| Hallazgos | Escena positiva y negativa | Criterio y controles |
|---|---|---|
| AI-154/155 | Cama a .29/.30/.45/.59/.60, posición en sala válida, orden y NPC autónomo; bench 1×1 desde .51 fuera de footprint, estación corta equivalente | Último tramo real seguido de recovery o negativo explícito; no label, no teletransportar ni usar radio global para todo. Caso exacto de tests existentes colocado en centro sigue válido. |
| AI-156/157/160 | Bench/host válido, ruin/incomplete, sleep interior, lean-to cuatro bordes, windbreak margen permitido; pareja privada en bench vs intruso despierto | Bonus según superficie/host, cobertura física conforme a decisión, admission, privacidad y resultado no confundidos. No retocar fertilidad, calor ni sleepQuality. |
| AI-158/159 | Dos refugios con márgenes superpuestos; target cambia sin mover; cruces de bucket 8 dentro del tick; llegada/egreso y bebé, roster normal/invertido | Época/claim y plazas coherentes, timestamp real, sin duplicados de protección o reserva indebida, restore; diferenciar diseño secuencial de simultáneo, medir coste de índices después. |
| AI-161/162 | Orilla/nodo conocido más allá de río profundo; raft/logboat con tech y sin él; ruta de nado con edad/lesión/fatiga y trayecto mixto | Oferta con medio permitido o negativo legítimo, tiempo y exposición reales, sin garantía falsa ni riesgo forzado; preserve basket/refusals y puerta de escape. No auto-habilitar barcos para cada verbo. |
| AI-163/164 | Diagonal con ortogonales bloqueadas, una bloqueada, libre; direct nudge y greedy sin A* por NoRoute/denegación; go_home/wander en cambio de medio | Misma topología efectiva, estado bloqueado y motivo, no contabilizar arribo inexistente; mantén comportamiento legítimo de exploración y ruta normal. |
| AI-165/166 | Personas y agua separados por muro/obstáculo con puerta distante; orilla seca con otra fuente, pozo visible/conocido, freshwater junto a sal | Contacto físico/agua accesible sin prohibir oír; preserva radio histórico cuando realmente alcanza, sal explícita negativa y fuente desaparecida. #18/#20/#166 y decisiones D3/D4. |
| AI-167 | Madre/infant cargado con embarcación válida y pérdida de medio, control no cargado, frío próximo a umbral | Medio/clock del pasajero correcto, ninguna muerte/beneficio artificial por falta de un barco individual, estado vivo y stock/restore coherentes; no eliminar riesgo auténtico ni superar capacidad aprobada. |

### 15.3. Secuenciación

- Revisar AI-154/155 como slice ATT/TGT de composición de llegada antes de ajustar utility de sueño. Es un caso donde una corrección focal de contrato puede preceder a una migración global, siempre con autorización y controles completos. #49 sigue su propia rama.
- Acordar geometría de cubierta/estación, acceso de contacto, fase y owner de ocupación antes de cambios de movimiento. La ruta de agua y cuidado exige D1/D3/D4/D5; la de riesgo D2. Preserve mecanismo-first #182 y #93/R13/R22; no re-pin, no bajar gates.
- Próximo trabajo **solo estático**: preparación/progreso/reanudación e interrupciones por verbo/variante, lifecycle de temporizadores, herramientas y trabajo del objeto vs actor, contacto y orden de efectos; revisar qué partes ya corresponden a AI-18/19/45/46/92–98 y no volver a contarlas como defectos independientes. Después, root/ledger/tickets y tasas/orden macro. No cerrar #231 ni iniciar intervención funcional sin revisión explícita.

## 16. Contratos de trabajo e interrupción después de A18 (2026-12-18)

176 entradas acumuladas. No se cambia arquitectura funcional. AI-18 sigue P0 confirmado por lectura (timer heredado), AI-154 sigue candidato por llegada; AI-168 es extensión de fase distinta (marcador artificial). Mantener issues existentes #29, #75/#76, #142, #150/#151/#153, #187/#200; no abrir una PR que mezcle todo. #187 ya integrada: proteger su test de pedido raíz de construcción.

### 16.1. Contrato mínimo propuesto para revisar (D1/D3/D5/D8)

- `OrderIntent` vs `Candidate/Attempt` vs `Workpiece`: pedido y objetivo raíz (ej. build) separados de subfase activa (buscar/transportar/instalar). Un stop puede terminar el intento sin eliminar pieza ni pedido; una nueva orden puede sustituir pedido sin borrar obra física. Determinar explícitamente lifetime de WIP sin entidad; no implementar nuevo motor ni borrar workBank por defecto.
- `phase` y `phaseTimeLeft` distintos de `commitmentActive` y `workDone/workRequired`. No usar timer=1 para medir 99% ni actionTotal residual para slack. Declarar unidad por tipo: work points físicos, tiempo presupuestado o pull. Conservar tool, skill, light, identidad del objeto y método según contrato, no convertirlos en un coeficiente de calibración nuevo.
- `Pause` conserva razón, origen y beneficiario pertinente, condición de reanudación y deadline, progreso legítimo. Distinguir cry, necesidad propia, peligro, recurso inválido, cancelación y pérdida de permiso. Reevaluar cuidado sin consumir un nuevo cry. Acordar prioridad de explícito/manual #29 frente a NPC/urgent/auto, no usar D5 como override universal.
- `Effect` con tipo y cantidad realmente debitada/creada, dueño, resultado del objeto, beneficiario, before/after y motivo. Distinguir chequeo antes de efecto, final de pull, último tick y parada posterior; no revertir de forma indiscriminada un trabajo que ya ocurrió. Requisitos de herramienta/ingrediente/permiso revalidados, identidad concreta y rollback solo de transacción incompleta.
- `Lease` y `Workpiece`: reserva de animales, insumos o plaza debe tener owner/target, validez, fase y política de gracia; no confundir existencia de persona/target con disponibilidad. Preservar transferencias y contrato ya pagado, no duplicar capacidad ni inventar material.
- #170, ampliar §13.5 y §15.1: snapshot de fase anterior/nueva, attemptId, rootIntentId, objectId/método/medio, phaseTimeLeft, units y workDone/required, pause reason/beneficiario/expiry, lease y stock antes/después, cuándo sucedió el efecto y qué se mantuvo al replan. Observación sin RNG ni mutación; revisar WorkEvidenceAudit #142, sin sustituir sus series históricas ni introducir dos contadores incompatibles.

### 16.2. Grupos de fixtures futuros (no ejecutados)

| IDs | Escenas mínimas | Aceptación propuesta |
|---|---|---|
| AI-18/19/168 | Unidad con 0 y 99 work points, marker timer1; intento anterior finalizado y nueva acción sin timer; dye con orden sustituida a 7/8 strokes | Progreso del trabajo correcto y slack solo por fase pertinente; nuevo intento no hereda strokes ni yield. Conservar continuidad sin depender de timer para recuperación física. |
| AI-169/170/173 | Craft interrumpido tras 80 ticks a skillFactor .5, vuelta a1 y control constante; cambiar herramienta/luz; cambio cordage→tailoring sobre misma unidad; expiry y nuevo pedido de igual recipe | Unidad de trabajo y persistencia acordadas; ningún trabajo gratis ni pérdida no prevista de objeto/insumo. Mismo método y save/load existentes siguen válidos. |
| AI-45/46/171 | Forage a 2 ticks de completar y cambio de manos/tool, setup detenido por sed, pérdida de herramienta, harpoon/gather/control manual; otro feller y sickle | Contabilizar setup y trabajo del pull por separado, progreso de objeto consistente, conservar estados de equip y yield, resultado visible si se abandona. No cambiar fuerza/velocidad. |
| AI-172 | Madre ordenada en build con H/T/C bajas, bebé ya cargado y cry de hambre o sed; atención alternativa por otro cuidador, caso sin bebé y pausa por sed real | Antes de reemitir pedido evaluar condición pertinente y elección legítima, conservar fecha/beneficiario; no exigir atención automática si otra necesidad o peligro lo impide. R0/#29. |
| AI-174 | Registro parcialmente escrito por A y completado por B mientras A camina; registro nuevo interrumpido y reanudado tras beber lejos; orden explícita vs escritura libre | Resumir a objeto nombrado o negativa/resultado legítimo, no crear registro sustituto inesperado; preservar obra y materiales aportados, no borrar registros. |
| AI-175 | Dos cabezas leased, arador retenido/KO y otro completa campo; control breve descanso, pen perdido, lease válido y cosecha pagada | Disponibilidad/lease consistente con política aprobada, no doble reserva ni pérdida de bonus pagado, rechazo y restore. #75. |
| AI-176 / fases | Cuidador con presión propia y paciente elegible; paciente mejora justo al final; harvest último pull, craft/cut y spread 70; orden vs NPC | Registrar trabajo y alivio efectivamente producido incluso antes de stop, interrupción y fase coherentes. No reinterpretar resultado histórico como éxito demográfico ni cambiar tasas. |

### 16.3. Secuenciación y alcance

ATT-1 de §13.3 debe resolver primero identidad del intento y semántica de timer/progreso/resultado (AI-18/19/168, llegada AI-154/155 como slice focal independiente). Después ATT-2/TGT: fases de fitting, banco/objeto y resume, no sustituir #187 ni #151/#153, coordinar con #200. STK/D5: leases, inventario, cuidado y conservación de pieza. La elección entre trabajo normalizado, banco temporal congelado o preparación común por método requiere decisión, no asumir que toda diferencia de unidad es defecto.

Siguiente bloque de auditoría permitido: combinaciones de owners y tickets, ledger de referencias y efectos diarios/root que aún no se cruzaron conjuntamente; luego PeopleWorld/tasas y orden estacional macro. No abrir una candidata funcional, ejecutar ensayos, retocar umbrales, re-pin ni cerrar #231 sin revisión explícita.

## 17. Cierre del siguiente corte de auditoría y entrega operativa — 2026-12-18

A19/B25 documentan el siguiente bloque tras §16 (183 hallazgos estáticos, sin ampliar 105 verbos). La autorización general de continuar no resuelve por sí sola las decisiones de producto alternativas ni permite saltarse los gates. Propuesta de ejecución incremental, no PR funcional ni cambio de master.

### 17.1. Precedencia y primer lote de revisión

| Slice | Entrada / dependencia | Entrega y aceptación previa a integración |
|---|---|---|
| QA-0 · #231 | Cerrar matriz D1–D8 con evidencia A/B y elegir primer slice; revisar suites existentes sin duplicarlas | Cada decisión tiene alcance, alternativas, qué conservar, fixture y criterio de no regresión; las pendientes no se convierten en reglas globales. |
| OBS-1 · #170 | Diseño §13.5 y contratos §§14–17, sin dependencia de la nueva fisiología | Capturar la decisión real de un adulto y su resultado, con raw/permitted/viable/final, identidad/target, fase, razón, RNG consumido o no; off/on paridad exacta canónica y RNG, ausencia de think etiquetada. Reutilizar toolkit y runner. |
| NEC-0 · #227/#228 | Testigo t702 y laboratorio #230 con 0 ingestas en las cuatro escenas | Preparar controles de alternativas conocidas, frío, cuidado, órdenes y ausencia de recursos; medir avance/agua/comida/recuperación real, no solo ausencia de bucle. Reconciliar candidata #228 y sus fallos unit/R13; no merge por fast. |
| STK-1 · #75/#88/#203/#198 | Reparaciones mecánicas independientes, una por PR sobre master actualizado | Red/green focal, cantidad y capacidad por tipo, indivisibles, rollback, tests y matrices exactas; reutilizar #210/#211 solo tras reconciliación. |
| R-1/R-2 · #231/#95 | Autoridad de propietario y fecha, AI-115/116/124/125/177–180 | Casos mínimos de JSON, owner único, evento idempotente y rollback/recepción; distinguir defectos de codec de reglas de IA. Mantener este carril paralelo sin mezclarlo con NEC. |
| PHY · #229/#230 | Contratos de ejecución y decisión verificados, modelo corporal puro existente | Activación incremental, deuda/recuperación reales y mismo-build checkpoint, comparación de modos, infancia, lactancia y enfermedad. No integrar el laboratorio desechable. |

OBS y contratos físicos no deben esperar a calibrar todo el mundo macro; una corrección física demostrable tampoco necesita una reescritura de Brain. Mantener las PR #49/#91/#228/#88/#223 separadas. Siguiente orden de revisión: supervivencia detallada y observación, conservación, familia, después integraciones fisiológicas; integridad de propietarios en paralelo. Las métricas emergentes pausadas siguen reportándose.

### 17.2. Fixtures de frontera y estación (propuestas, no ejecutadas)

- Petición en cola y checkpoint de root antes/después de drain: o se rechaza captura fuera del punto estable, o el mismo request se reanuda una sola vez. Control sin request y rechazo de despacho.
- Scheduler/ticket coherente e incoherente: mismatch de escolta/roster, phase outbound sin owner, phase terminal, journey residente adicional, llegada tardía y dos tickets coincidentes. Rechazar antes de publicar o conservar un dueño válido, no deducir éxito de un ack.
- Camp barter realizado con retorno imposible (escolta muerto, falta de permiso/cargo incompatible), control de retorno correcto. Medir estado antes y después, si hay reintento y efectos de inventario; elegir semántica de recibo del comercio antes del fix.
- Escrow divisible: stock 1, aceptación parcial legacyPack, resto .5, negativa controlada; contenedor/prenda enteros como controles, no eliminar resto por rounding.
- Calendario: default y una configuración geográfica no default, startDay no cero, run particionado y checkpoint current build; acordar si se soporta o se rechaza, no forzar compatibilidad alpha anterior.
- Dos pueblos con reservas distintas y offset A<B, luego invertir los offsets de la escena (no cambiar RNG del juego). Observar due, drawn de cada época, transferencia, consumo y mortalidad de cada estación; comprobar conservación y dedup. No exigir poblaciones idénticas ni un resultado demográfico de diseño no decidido.
- Store cap: abundancia con reserva llena y reducción de necesidad; medir put propuesto, saldo neto y pérdida/descartado según contrato, no modificar coeficientes sin aprobación.

### 17.3. Siguiente decisión

Completar revisión de pruebas y matriz de aceptación D1–D8 de §13.4; proponer primera extracción neutra de OBS-1 o guardas compartidas con paridad, no un gran refactor. El presente lote solo modifica los tres documentos de auditoría; no cambia versión, código, tests, parámetros, workflows, referencias o gate. Master permanece en `516c5084d59418c443ec95ebd2548f103a407a66`; cualquier cambio funcional posterior requiere su SHA exacto, pruebas de capacidad #182 y evidencia de integración según #93/R13/R22. No declarar #231 cerrada ni lanzar CI para este corte documental.

## 18. Matriz de aceptación D1–D8 y primer slice de observación — 2026-12-18

El propietario ha indicado continuar el plan. Corte de master `516c5084d59418c443ec95ebd2548f103a407a66`, 183 hallazgos de lectura, 105 verbos censados. A19 y B25 cierran el primer recorrido de las fronteras principales, no una demostración exhaustiva de todas las combinaciones. B26 contrasta pruebas existentes; no se han reejecutado en este corte documental. Separar (a) restricciones de diseño ya acordadas en #93/#182/#229/#230, (b) propuesta conservadora de arquitectura y (c) decisiones de producto aún pendientes. La continuación general no elige por sí sola coeficientes o políticas alternativas.

| Decisión | Base ya acordada y recomendación | Aceptación dirigida y pendiente explícito |
|---|---|---|
| D1 · Necesidades simultáneas | Conservar utilidad y diferencias individuales; factibilidad física compartida, riesgo separado de imposibilidad, alternativas conocidas, cuidado/defensa protegidos. No subir pesos para aprobar matrices. | Estado frío+hambre+sed con recurso conocido, desconocido, agotado, bloqueado y dependiente: elección, fase, avance y alivio real. Pendiente: escala de confort, política de riesgo sin salida y coste temporal; no imponer orden fijo de necesidades. |
| D2 · Cuerpo | Reutilizar reservas, deuda hídrica/térmica y de sueño, esfuerzo físico, circadian existente. Señal rápida no equivale a déficit lento. | Igual apetito con distinta reserva y sueño/descanso/cancelación, ledger único y persistencia same-build. Pendientes: unidades, tasas, edad/lactancia/enfermedad y aproximaciones LOD; #229/#230 no se integran todavía. |
| D3 · Identidad | Verbo, objetivo, beneficiario, fase; pedido, intento y progreso físico separados. Retener objetivo y banco real cuando proceda, distinguir pausa de abandono. | Dos objetivos del mismo verbo; pausa por sed/llanto, reanudación, cambio de herramienta y objeto completado por otro. Pendiente: condiciones de cancelación, caducidad WIP, alcance de #29 y leases. |
| D4 · Conocimiento | No convertir estado omnisciente del inspector en creencia del NPC; objetivo y fuente de información; distinguir resultado, rumor y aprendizaje. | Fuente visible/recordada/desconocida y pérdida de stock; decisión, acceso, dosis real, creencia posterior. Pendientes: alcance de conocimiento público, inferencia de rutas y riesgo #167. |
| D5 · Familia y autoridad | Mantener beneficiario, edad, protección y permisos. Aceptación de orden no equivale a acto físico. | Niño hambriento con cuidador, comida válida/no válida, peligro y orden manual; consentimiento y crédito de la ración real. Pendientes: mando/coerción, jurisdicción, pausa de cuidados y retorno. |
| D6 · Owner y reloj | Identidad física única, validación de referencias y reloj de cada transacción, save/load mismo build. Separar datos derivados, privados y colectivos. | JSON mid-ticket, conflicto de llegada, aviso cruzado, dos propietarios y rechazo atómico. Pendiente: autoridad del destino durante journey, redirección de afiliación, política de jurisdicción/época. |
| D7 · Macro/LOD | Mantener aproximación agregada; explicitar unidades y tiempos, evitar doble contabilidad. No simular millones de Brain. | Pares por offsets, calendar default/no-default admitido, comercio/consumo/drawn fechados y mismo-build replay. Pendiente: modelo estacional asíncrono vs fase común, calendarios soportados y equivalencia mínima. |
| D8 · Materia | Cantidad aceptada = crédito real, no destrucción de resto; prendas/contenedores indivisibles, capacidad por tipo y total. | Fracciones, stock lleno, negativa, transferencia, escrow y retorno; conservación exacta, rollback antes de commit. Pendiente: deterioro por stack/lote, recibos independientes de barter y retorno. |

### 18.1. Primera implementación independiente: OBS-1a (#170)

Reutilizar DebugSession y su consola DEV/runner. Ya existen cinco slices en [m16-developer-toolkit.md](m16-developer-toolkit.md); no reconstruir inspector. El primer incremento propuesto es una captura acotada de una persona durante ticks reales, con las filas positivas devueltas por score, pertenencia real al pool permitido y final, drive preferido, motivo de la rama de elección, acción elegida, objetivo preparado y estado físico al terminar cada tick. Registrar identidad de fila por índice dentro de esa decisión, no deduplicar por verbo. La captura se activa por identidad de objeto en el mundo detallado aislado, no por ID global; no persistirla en Person/checkpoint ni leer lastScores para simular una decisión pasada. Sin nuevo scoring, RNG, mutación de necesidades, reglas de arbitraje o público normal.

**Límite honesto:** el código actual no expone todas las alternativas con score cero/negativo ni un pool de factibilidad física independiente. OBS-1a las etiqueta como no capturadas, no como imposibles. No atribuir una diferencia neta de necesidades entre ticks a una acción sin observar el débito/efecto real. El siguiente slice OBS-1b deberá capturar eventos del ejecutor con motivo, cantidad real y beneficiario, además de factores del score que aún no son campos separados. No inventar reason por cada fila ni afirmar que un objetivo compartido de found es el original de cada candidato duplicado.

Pruebas exigidas: mundo exacto sin/con traza con mismos ticks y checkpoint/RNG iguales; decisión real observada, fila permitida/final y salida de arbitraje, ausencia de think explícita, negativos de límite/ID, resultado detached, repetición desde mismo checkpoint. Suite existente m16-debug-session ya registrada en fast. El candidato de observación debe partir de master y quedar separado de esta rama de auditoría. No declarar aprobado por publicar código ni fusionar antes del gate de #93. No iniciar cambios de comportamiento de D1–D8 hasta revisar las elecciones pendientes.

### 18.2. Orden siguiente

1. OBS-1a de lectura y trazas acotadas; luego OBS-1b de efectos reales. Mantener el slice de QA independiente de las candidatas de comportamiento.
2. Revalidar #227/#228 frente a alternativas reales, incluidos #230, cuidado y ausencia de recursos. Probar primero el mecanismo de exclusión y luego el efecto. No mezclar #49/#91/#228.
3. En paralelo #75/#88/#203/#198: preservar correcciones existentes, exacto master y conservación; #231 ROOT con pruebas pequeñas de referencia/owner y fecha.
4. Fisiología incremental solo con capacidad y efecto verificables; después integración y emergencia según #182. La matriz roja actual no se re-pinea ni se hace verde eliminando checks.
