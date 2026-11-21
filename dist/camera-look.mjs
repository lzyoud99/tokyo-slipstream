const KEY = 'slipstream-camera-sensitivity';
const INVERT_Y_KEY = 'slipstream-invert-look-y';

export function installLookSensitivity() {
  const slider = document.getElementById('lookSensitivity');
  const output = document.getElementById('lookSensitivityValue');
  try {
    const saved = localStorage.getItem(KEY);
    if (saved !== null && saved.trim() && Number.isFinite(Number(saved))) slider.value = saved;
  } catch {}
  const show = () => { output.value = slider.value + '%'; };
  show();
  slider.addEventListener('input', () => {
    show();
    try { localStorage.setItem(KEY, slider.value); } catch {}
  });
  const inverted = document.getElementById('invertLookY');
  try { inverted.checked = localStorage.getItem(INVERT_Y_KEY) === '1'; } catch {}
  inverted.addEventListener('change', () => {
    try { localStorage.setItem(INVERT_Y_KEY, inverted.checked ? '1' : '0'); } catch {}
  });
  return { scale: () => slider.valueAsNumber / 100, vertical: () => inverted.checked ? -1 : 1 };
}
