
const controls=[...document.querySelectorAll('nav button')];controls.forEach(button=>button.onclick=()=>controls.forEach(control=>{const selected=control===button;control.setAttribute('aria-pressed',String(selected));document.getElementById(control.dataset.view).hidden=!selected;}));

// Detached evidence, not simulation input. No side effects or re-scoring.
const localFile = document.getElementById('local-file');
const statusLine = document.getElementById('local-state');
const localOutput = document.getElementById('local-output');
let currentRead = 0;
const el = (tag, text) => {
  const x = document.createElement(tag);
  x.textContent = text;
  return x;
};
const dec = n => new Intl.NumberFormat('es-ES', { maximumFractionDigits: 3 }).format(n);
function displayReport(report) {
  const result = document.createDocumentFragment();
  if (report.schema === 'npc-trace/v2') {
    result.append(el('p', `NPC ${report.actor} · ticks ${report.startTick + 1}–${report.endTick} · cierre: ${report.status}`),
      el('p', 'Compilación, semilla y checkpoint: no suministrados por este exportador.'),
      el('p', 'Selección, posiciones y efectos son observaciones separadas. Un efecto del mismo tick no demuestra causalidad.'));
    for (const frame of report.frames) {
      const section = el('section', '');
      section.append(el('h3', `Tick ${frame.tick}`),
        el('p', 'Posición: ' + frame.before.position.map(dec).join(', ') + ' → ' + (frame.after ? frame.after.position.map(dec).join(', ') : 'no medida')),
        el('p', `Decisiones descartadas por límite: ${frame.droppedDecisions}; efectos descartados: ${frame.droppedEffects}.`));
      for (const d of frame.decisions) {
        const details = el('details', '');
        details.append(el('summary', `Selección: ${d.selection ?? 'ninguna'} · ${d.source} · ${d.selectedRow === null ? 'sin fila elegida' : 'fila '+d.selectedRow}`));
        const list = el('ul', '');
        d.rows.forEach((row,i) => list.append(el('li', `Fila ${i} · ${row.action} · ${dec(row.score)} · ${row.permitted ? 'permitida' : 'no permitida'} · ${row.inFinalPool ? 'grupo final' : 'fuera del grupo final'}`)));
        details.append(list);
        section.append(details);
      }
      if (!frame.effects.length) section.append(el('p', 'Sin testigos físicos registrados; no equivale a ausencia del efecto.'));
      for (const e of frame.effects) {
        const description = e.kind === 'water'
          ? `Agua ${e.source === 'fresh' ? 'dulce' : 'salada'}: sed ${dec(e.thirstBefore)} → ${dec(e.thirstAfter)} (no es volumen).`
          : e.kind === 'thermal_update'
            ? `Abrigo de edificio: ${dec(e.buildingShelter)}; frío ${dec(e.coldBefore)} → ${dec(e.coldAfter)}.`
            : e.kind === 'stop_notice' ? `${e.action}: detenido por ${e.reason}.` : e.kind;
        section.append(el('p', `Testigo físico · sujeto ${e.subject}: ${description}`));
      }
      result.append(section);
    }
    localOutput.replaceChildren(result);
    return;
  }
  result.append(el('p', `Compilación ${report.build} · semilla ${report.seed} · escenario ${report.profile}`),
    el('p', `Inicio en tick ${report.startTick} · huella del checkpoint ${report.checkpoint}`));
  for (const sample of report.samples) {
    const s = document.createElement('section');
    s.append(el('h3', `NPC ${sample.actor} · tick ${sample.tick}`),
      el('p', `Huella: ${sample.state}`),
      el('p', 'Selección: ' + (sample.selection.kind === 'observed' ? sample.selection.value + ' (observada)' : 'no medida')),
      el('p', 'Acción al terminar: ' + (sample.finalAction.kind === 'observed' ? sample.finalAction.value + ' (observada)' : 'no medida')));
    const route = sample.frozenRoute.value;
    s.append(el('p', !route ? 'Ruta del mapa congelado: no medida.' : route.status === 'found'
      ? `Ruta derivada del mapa congelado: ${route.waypoints} puntos, ${dec(route.tiles)} casillas. No acredita desplazamiento.`
      : 'Ruta derivada del mapa congelado: no se encontró un camino en esa consulta.'));
    const movement = sample.movement.value;
    s.append(el('p', movement
      ? 'Posiciones observadas: [' + movement.from.map(dec).join('; ') + '] → [' + movement.to.map(dec).join('; ') + '].'
      : 'Posiciones: no medidas.'));
    const drink = sample.drink.value;
    s.append(el('p', drink ? `Bebida observada: ${dec(drink.units)} unidades.` : 'Bebida: no medida.'));
    if (sample.raw.kind === 'observed') {
      const details = el('details','');
      details.append(el('summary','Puntuaciones observadas'));
      const list = el('ul','');
      const final = sample.admitted.value;
      for (const row of sample.raw.value)
        list.append(el('li', `${row.id}: ${dec(row.score)} · ${final ? (final.includes(row.id) ? 'admitida' : 'no admitida') : 'admisión no medida'}`));
      details.append(list);
      s.append(details);
    }
    result.append(s);
  }
  localOutput.replaceChildren(result);
}
localFile.addEventListener('change', async () => {
  const seq = ++currentRead;
  const file = localFile.files[0];
  if (!file) return;
  if (file.size > MAX_BYTES) {
    statusLine.textContent = 'Archivo demasiado grande; no se ha cambiado el informe.';
    return;
  }
  try {
    const report = readTraceReport(await file.text());
    if (seq !== currentRead) return;
    displayReport(report);
    statusLine.textContent = `Informe abierto: ${(report.samples ?? report.frames).length} muestras. No se ha modificado el archivo.`;
  } catch {
    if (seq === currentRead) statusLine.textContent = 'No se pudo abrir la traza: formato incompatible o datos inválidos. El informe anterior no cambia.';
  }
});

