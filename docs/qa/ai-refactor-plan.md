# Plan provisional de refactorización de decisiones — #231

> #231 · Corte de lectura: master `516c5084d59418c443ec95ebd2548f103a407a66` (0.16.65-alpha), 2026-12-17. Solo análisis estático; no cambios de comportamiento, constantes, tests, simulaciones, RNG, baselines ni gates. Los enlaces de código son inmutables y los ejemplos numéricos son deducciones, no resultados de una partida.

**No autorizado para implementación.** Primero cerrar A y B, revisar decisiones con propietario. El objetivo no es otra IA, sino que la utilidad elija cursos que puedan producir efectos comprensibles y que el mundo físico siga siendo la autoridad. [Auditoría](ai-architecture-audit.md) · [Contratos](ai-action-contracts.md).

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
