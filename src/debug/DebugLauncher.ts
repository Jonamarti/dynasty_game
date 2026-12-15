/** Open an independent realm so normal game's state and global diagnostics
 * cannot be modified by lab commands. Never boot the QA toolkit in this tab. */
export function installDebugLauncher(): void {
  const params = new URLSearchParams(location.search);
  const target = new URL(location.href);
  target.search = ''; target.hash = '';
  target.searchParams.set('debug', '1');
  for (const key of ['seed', 'lang']) {
    const value = params.get(key);
    if (value !== null) target.searchParams.set(key, value);
  }
  const link = document.createElement('a');
  link.id = 'dynasty-debug-launch';
  link.href = target.href;
  link.target = '_blank';
  link.rel = 'noopener noreferrer';
  link.textContent = 'DEV · F2';
  link.title = 'Open isolated Dynasty developer laboratory';
  // Opt in to the visible touch launcher so existing development fixtures and
  // ordinary desktop gameplay do not gain an overlay on the map.
  link.hidden = params.get('debugTools') !== '1';
  Object.assign(link.style, {
    position: 'fixed', top: '8px', left: '50%', transform: 'translateX(-50%)',
    zIndex: '10000', padding: '12px 16px', background: '#15263b',
    color: '#ffffff', border: '1px solid #6fa7dd', borderRadius: '6px',
    font: 'bold 14px system-ui', textDecoration: 'none',
  });
  document.body.append(link);
  window.addEventListener('keydown', event => {
    if (event.key !== 'F2' || event.repeat) return;
    event.preventDefault();
    event.stopImmediatePropagation();
    link.click();
  }, true);
}
