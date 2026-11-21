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
  return () => slider.valueAsNumber / 100;
}
