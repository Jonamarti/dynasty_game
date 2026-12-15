import { DebugSession, type DebugResult } from './DebugSession.ts';
import { GAME_VERSION_LABEL } from '../ui/GameVersion.ts';

type BrowserDebugApi = Readonly<{
  execute: (command: string) => DebugResult;
  listCommands: () => string[];
  listPeople: () => ReturnType<DebugSession['listPeople']>;
  inspect: (id: number) => ReturnType<DebugSession['inspect']>;
  checkpoint: () => ReturnType<DebugSession['checkpoint']>;
  report: () => {
    build: string; seed: string;
    initialCheckpoint: ReturnType<DebugSession['checkpoint']>;
    finalCheckpoint: ReturnType<DebugSession['checkpoint']>;
    history: ReturnType<DebugSession['history']>;
  };
}>;
declare global { interface Window { DynastyDebug?: BrowserDebugApi } }

export function mountBrowserToolkit(): void {
  const params = new URLSearchParams(location.search);
  const seed = params.get('seed') ?? 'developer-lab';
  const spanish = (params.get('lang') ?? navigator.language).toLowerCase().startsWith('es');
  const label = (en: string, es: string) => spanish ? es : en;
  document.documentElement.lang = spanish ? 'es' : 'en';
  document.title = 'Dynasty Developer Lab';
  const lab = DebugSession.create({ seed, world: { width: 48, height: 48, predators: 0, gameHerds: 0 },
    population: { bands: 1, peoplePerBand: 4 } });
  const initialCheckpoint = lab.checkpoint();
  const el = <K extends keyof HTMLElementTagNameMap>(tag: K, text = ''): HTMLElementTagNameMap[K] => {
    const node = document.createElement(tag); node.textContent = text; return node;
  };
  const button = (text: string, action: () => void): HTMLButtonElement => {
    const b = el('button', text); b.type = 'button'; b.addEventListener('click', action); return b;
  };
  const style = el('style', `
    :root { color-scheme: dark; font: 15px/1.5 system-ui, sans-serif; background: #101923; color: #e7eef6; }
    body { margin: 0; } main { max-width: 1050px; margin: auto; padding: 18px; }
    h1 { font-size: 1.65rem; margin: 0 0 5px; } h2 { font-size: 1.05rem; margin: 0 0 10px; }
    .dev-meta { color: #aac3dc; margin: 0 0 16px; }
    .dev-grid { display: grid; grid-template-columns: repeat(auto-fit,minmax(min(100%,340px),1fr)); gap: 14px; align-items: start; }
    section { border: 1px solid #3c5269; padding: 14px; border-radius: 8px; min-width: 0; background: #182637; }
    .dev-row { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; margin: 8px 0; }
    input, select, button { font: inherit; color: inherit; background: #101b29; border: 1px solid #58748e; border-radius: 5px; padding: 9px; min-height: 42px; box-sizing: border-box; max-width: 100%; }
    button { cursor: pointer; } button:hover { background: #2a4260; }
    input:focus-visible, select:focus-visible, button:focus-visible, a:focus-visible { outline: 2px solid #91c6ff; }
    #dev-command { flex: 1 1 180px; font-family: monospace; }
    #dev-actor { width: 100%; }
    pre { margin: 8px 0; padding: 10px; background: #101923; border-radius: 5px; white-space: pre-wrap; overflow-wrap: anywhere; max-height: 460px; overflow: auto; font-size: 13px; }
    a { color: #9acbff; } .dev-error { color: #ffb5ab; } .dev-ok { color: #a4e7b9; }
    #dev-need-value { width: 100px; } .dev-label { font-weight: 600; }
  `);
  document.head.append(style);
  const main = el('main');
  const title = el('h1', 'Dynasty Developer Lab');
  const meta = el('p'); meta.className = 'dev-meta';
  const warning = el('p', label('DEV · Independent, manually stepped test world. Normal saves are not loaded or written.',
    'DEV · Mundo de pruebas independiente, con avance manual. No lee ni escribe partidas normales.'));
  const back = el('a', label('Open normal game', 'Abrir juego normal'));
  const normal = new URL(location.href); normal.searchParams.delete('debug');
  normal.searchParams.set('debugTools', '1'); back.href = normal.href;
  const grid = el('div'); grid.className = 'dev-grid';
  const consolePanel = el('section');
  const inspector = el('section');
  const input = el('input'); input.id = 'dev-command'; input.type = 'text'; input.maxLength = 256;
  input.autocomplete = 'off'; input.spellcheck = false; input.placeholder = 'help';
  input.setAttribute('aria-label', label('Command', 'Comando'));
  const output = el('pre'); output.id = 'dev-result'; output.setAttribute('aria-live', 'polite');
  const select = el('select'); select.id = 'dev-actor';
  select.setAttribute('aria-label', label('Character', 'Personaje'));
  const state = el('pre'); state.id = 'dev-inspection';
  const tick = el('strong'); tick.id = 'dev-tick';
  const need = el('select'); need.id = 'dev-need'; need.setAttribute('aria-label', label('Need', 'Necesidad'));
  for (const [key, name] of [
    ['hunger', label('Hunger','Hambre')], ['thirst',label('Thirst','Sed')],
    ['fatigue',label('Fatigue','Fatiga')], ['cold',label('Cold','Frío')], ['company',label('Company','Compañía')],
  ]) { const opt = el('option', name); opt.value = key; need.append(opt); }
  const needValue = el('input'); needValue.id = 'dev-need-value'; needValue.type = 'number';
  needValue.min = '0'; needValue.max = '100'; needValue.step = 'any';
  needValue.setAttribute('aria-label', label('Need value','Valor de necesidad'));
  const currentId = () => Number(select.value);
  const syncNeed = () => {
    if (select.value) {
      const current = lab.inspect(currentId());
      needValue.value = String(current.needs[need.value as keyof typeof current.needs]);
    }
  };
  const renderActor = () => {
    state.textContent = select.value ? JSON.stringify(lab.inspect(currentId()), null, 2) : label('No character selected','Ningún personaje seleccionado');
    syncNeed();
  };
  const refresh = () => {
    const old = select.value;
    select.replaceChildren();
    for (const p of lab.listPeople()) {
      const opt = el('option', '#' + p.id + ' ' + p.name + (p.alive ? '' : label(' (dead)',' (fallecido)')));
      opt.value = String(p.id); select.append(opt);
    }
    if (Array.from(select.options).some(opt => opt.value === old)) select.value = old;
    tick.textContent = 'Tick ' + lab.tick;
    meta.textContent = GAME_VERSION_LABEL + ' · ' + label('Seed','Semilla') + ': ' + seed;
    renderActor();
  };
  const execute = (command: string): DebugResult => {
    const result = lab.execute(command);
    output.className = result.ok ? 'dev-ok' : 'dev-error';
    output.textContent = '> ' + command + '\n' + JSON.stringify(result, null, 2);
    refresh();
    return result;
  };
  const report: BrowserDebugApi['report'] = () => ({
    build: GAME_VERSION_LABEL, seed, initialCheckpoint: structuredClone(initialCheckpoint),
    finalCheckpoint: lab.checkpoint(), history: lab.history(),
  });
  const api: BrowserDebugApi = Object.freeze({
    execute, listCommands: () => lab.listCommands(), listPeople: () => lab.listPeople(),
    inspect: id => lab.inspect(id), checkpoint: () => lab.checkpoint(), report,
  });
  window.DynastyDebug = api;
  function downloadReport(): void {
    try {
      const blob = new Blob([JSON.stringify(report(), null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = el('a'); a.href = url; a.download = 'dynasty-debug-report.json'; a.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch (error) {
      output.className = 'dev-error'; output.textContent = String(error);
    }
  }
  const form = el('form'); form.className = 'dev-row';
  const run = el('button', label('Run','Ejecutar')); run.type = 'submit';
  form.append(input, run);
  form.addEventListener('submit', event => {
    event.preventDefault();
    if (input.value.trim()) execute(input.value);
  });
  const quick = el('div'); quick.className = 'dev-row';
  quick.append(button(label('Help','Ayuda'), () => execute('help')),
    button('+1 tick', () => execute('time.step 1')), button('+20 ticks', () => execute('time.step 20')),
    button(label('Validate','Validar'), () => execute('world.validate')),
    button(label('Export JSON','Exportar JSON'), downloadReport));
  const help = el('details'); help.append(el('summary', label('Command reference','Referencia de comandos')),
    el('pre', lab.listCommands().join('\n')));
  consolePanel.append(el('h2',label('Command console','Consola de comandos')), tick, form, quick, output, help);
  const editRow = el('div'); editRow.className = 'dev-row';
  const edit = button(label('Set need','Editar necesidad'), () => execute('npc.need.set ' + currentId() + ' ' + need.value + ' ' + needValue.value));
  editRow.append(need, needValue, edit);
  select.addEventListener('change', renderActor); need.addEventListener('change', syncNeed);
  inspector.append(el('h2',label('Character inspector','Inspector de personajes')), select, editRow, state);
  grid.append(consolePanel, inspector); main.append(title, meta, warning, back, grid);
  // No normal-game bootstrap or storage access has occurred in this realm.
  document.body.replaceChildren(main);
  refresh();
  execute('help');
}
