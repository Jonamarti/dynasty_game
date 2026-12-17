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

Base exacta 516c5084d59418c443ec95ebd2548f103a407a66. Abrir la issue #231, revisar estos tres docs y diff de master actual. Si base cambia, volver a resolver enlaces y cambios de contrato sin trasladar resultados históricos como actuales. Continuar el checklist A7 y B5. Priorizar familia (nurse/feed/give/bring_food/carer) y revisión de órdenes/retornos en Simulation para identificar excepciones antes de proponer arbitraje. Añadir filas a los docs, no archivos de código.

CI se configura en cualquier push y PR, y PR activa matriz de simulación. Para respetar esta sesión de solo lectura y documentación, publicar rama documental con solicitud de omisión CI en mensaje, no abrir PR ni fusionar master; no modificar workflow. La revisión de cambios y CI normal quedan para autorización posterior. No declarar verde ni eliminar gates.
