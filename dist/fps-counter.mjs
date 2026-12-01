/* v110.83: the frame rate, and nothing else. Off until it is turned on under AUDIO / VIDEO; the choice is remembered and
 * shared by every page. It counts the browser's own frames, so it works the same in all three games. */
const KEY = 'slipstream-show-fps';
const box = document.getElementById('fpsCounter'), toggle = document.getElementById('showFps');
if (box && toggle) {
  let frames = 0, from = 0, request = 0;
  const tick = now => {
    request = requestAnimationFrame(tick);
    if (!from) from = now; else frames++;
    if (now - from >= 500) { box.textContent = Math.round(frames * 1000 / (now - from)) + ' FPS'; frames = 0; from = now; }
  };
  const restart = () => { cancelAnimationFrame(request); frames = from = 0; if (!box.hidden && !document.hidden) request = requestAnimationFrame(tick); };
  const show = on => { toggle.checked = on; box.hidden = !on; box.textContent = '— FPS'; restart(); };
  let saved = false; try { saved = localStorage.getItem(KEY) === '1'; } catch {}
  show(saved);
  toggle.addEventListener('change', () => { try { localStorage.setItem(KEY, toggle.checked ? '1' : '0'); } catch {} show(toggle.checked); });
  document.addEventListener('visibilitychange', restart);   // time spent in another tab is not counted
}
