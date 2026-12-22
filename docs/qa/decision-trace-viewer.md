# Visor offline de trazas de decisiones (#170)

Herramienta complementaria del [Developer Toolkit](m16-developer-toolkit.md). No importa el motor, no escribe partidas, no altera reglas, decisiones, RNG ni matrices. No se sirve con el juego ni necesita una web nueva.

Desde la raíz, con Node 22 o superior, sin instalar dependencias:

```sh
node tools/decision-trace-viewer/tool.mjs build > visor-dynasty.html
node tools/decision-trace-viewer/tool.mjs read tools/decision-trace-viewer/fixtures/millers.json
node tools/decision-trace-viewer/tool.mjs read tools/decision-trace-viewer/fixtures/controlled-trace-v2.json
node --test tools/decision-trace-viewer/report.test.mjs
```

Abre el HTML generado con el navegador, incluso desde disco. En «Abrir otra traza», elige un JSON local de hasta 1 MB. El comando `read` devuelve JSON válido o falla con código no cero. La prueba reproduce la **lectura del informe**, no la partida ni la búsqueda de ruta.

- **Millers, dos observaciones retenidas.** Master `da4f747ab5caa848af0e54944a9b3162a5c261e1`, semilla `quern`, NPC 1, ticks 35501 y 35554. Opción de beber puntuada pero fuera del grupo final. El NPC eligió refugio y la posición observada no cambió. La ruta consultada en el mapa congelado es una medición derivada: no demuestra viaje o ingesta. El JSON conserva las huellas e identifica la bebida como **no medida**, no cero unidades.
- **Contrato experimental v2.** `controlled-trace-v2.json` es un ejemplo sintético, sin partida ni datos de usuario. El lector reconoce el subconjunto de presentación de la PR [#233](https://github.com/Jonamarti/dynasty_game/pull/233) (head `ce867a8c624a7548404695aa62a888a12c11ed2b`): varios eventos por tick, filas con el mismo verbo, selección sin fila, estado final eventualmente ausente, y contadores de observaciones descartadas. Abre el objeto JSON de la traza, no la envoltura del comando. Ese productor no está en master: aquí no lo activamos ni modificamos. El informe no inventa build, semilla, checkpoint ni volumen de agua. Posiciones en dos fronteras no son trayecto ni prueba de ejecución; un testigo térmico o de ingesta no queda atribuido automáticamente a la elección del mismo tick. Conservar al lado el JSON crudo completo y la identidad externa de la ejecución.
- **Paneles históricos.** Los ejemplos de integración, sueño y entrada al refugio pertenecen a los experimentos que se indican en cada panel, no a los dos ticks de Millers. No son veredictos de aceptación ni modificaciones de la matriz.

Los ejemplos son deliberadamente pequeños. Para informes grandes, conserva el artefacto original del CI, su ejecución y SHA, y selecciona fuera del visor una muestra trazable; no elimines de la evidencia los contadores de pérdida de cobertura.
