export function installFullscreen(onChange = () => {}, onUnavailable = () => {}) {
  const root = document.documentElement;
  const active = () => !!(document.fullscreenElement || document.webkitFullscreenElement);
  let wasActive = active();
  let buttonExit = false;
  async function toggle() {
    try {
      if (active()) {
        buttonExit = true;
        await (document.exitFullscreen || document.webkitExitFullscreen).call(document);
      } else if (root.requestFullscreen) { await root.requestFullscreen({ navigationUI: 'hide' }); navigator.keyboard?.lock?.(['KeyW', 'KeyA', 'KeyS', 'KeyD', 'KeyR', 'KeyT', 'KeyN', 'KeyQ', 'KeyE']).catch(() => {}); }   // v110.84: Ctrl+W boosts instead of closing the tab
      else if (root.webkitRequestFullscreen) root.webkitRequestFullscreen();
      else onUnavailable();
    } catch {
      buttonExit = false;
      onUnavailable();
    }
  }
  function changed() {
    const fullscreen = active();
    if (fullscreen === wasActive) return;
    const browserExit = wasActive && !fullscreen && !buttonExit;
    wasActive = fullscreen;
    buttonExit = false;
    onChange(fullscreen, browserExit);
  }
  document.addEventListener('fullscreenchange', changed);
  document.addEventListener('webkitfullscreenchange', changed);
  return { toggle, active };
}

export function bindFullscreenButtons(ids, onBrowserExit = () => {}) {
  const buttons = ids.map(id => document.getElementById(id)).filter(Boolean);
  const status = document.getElementById('fullscreenStatus');
  let timer;
  const sync = (active, browserExit) => {
    for (const button of buttons) {
      button.setAttribute('aria-pressed', String(active));
      button.title = active ? 'Exit fullscreen' : 'Fullscreen';
      if (button.id === 'fullscreen' || button.id === 'startFullscreen') button.textContent = button.title;
      else button.setAttribute('aria-label', button.title);
    }
    if (browserExit) onBrowserExit();
  };
  const fs = installFullscreen(sync, () => {
    if (!status) return;
    status.textContent = 'Fullscreen is unavailable in this browser window.';
    status.hidden = false;
    clearTimeout(timer);
    timer = setTimeout(() => { status.hidden = true; }, 4000);
  });
  sync(fs.active(), false);
  for (const button of buttons) button.addEventListener('click', fs.toggle);
}
