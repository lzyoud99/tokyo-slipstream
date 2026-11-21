/* v110.47 fullscreen for the game frame (shared by both pages). The frame itself goes fullscreen (the whole page did
 * before, which left the game at its in-page size); where element fullscreen is not available (iPhone Safari) the frame
 * is stretched over the whole viewport instead. Returns { toggle, active }. */
export function installFullscreen(shell, onChange = () => {}) {
  const fsEl = () => document.fullscreenElement || document.webkitFullscreenElement;
  const pseudo = on => { shell.classList.toggle('pseudo-fs', on); document.body.classList.toggle('pseudo-fs-on', on); onChange(on); setTimeout(() => dispatchEvent(new Event('resize')), 60); };
  async function toggle() {
    if (fsEl()) { try { await (document.exitFullscreen || document.webkitExitFullscreen).call(document); } catch {} return; }
    if (shell.classList.contains('pseudo-fs')) { pseudo(false); return; }
    const req = shell.requestFullscreen || shell.webkitRequestFullscreen;
    if (req) { try { await req.call(shell, { navigationUI: 'hide' }); return; } catch {} }
    pseudo(true);
  }
  for (const ev of ['fullscreenchange', 'webkitfullscreenchange']) document.addEventListener(ev, () => { onChange(!!fsEl()); setTimeout(() => dispatchEvent(new Event('resize')), 60); });
  addEventListener('keydown', e => { if (e.code === 'Escape' && shell.classList.contains('pseudo-fs')) pseudo(false); });
  return { toggle, active: () => !!fsEl() || shell.classList.contains('pseudo-fs') };
}
