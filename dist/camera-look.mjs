const KEY = 'slipstream-camera-sensitivity';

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
  try { inverted.checked = localStorage.getItem('slipstream-invert-look-y') !== '0'; } catch {}
  inverted.addEventListener('change', () => {
    try { localStorage.setItem('slipstream-invert-look-y', inverted.checked ? '1' : '0'); } catch {}
  });
  return { scale: () => slider.valueAsNumber / 100, vertical: () => inverted.checked ? -1 : 1 };
}
