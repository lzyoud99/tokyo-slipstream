(function () {
  'use strict';

  const preference = 'tokyo-slipstream-v109-analog';
  const mode = document.getElementById('analogMode');
  const status = document.getElementById('analogStatus');
  const idle = { connected: false, steering: 0, gas: 0, brake: 0 };
  let snapshot = idle;
  let selectedIndex = null;
  let lastStatusAt = -Infinity;
  let inputBlocked = false;

  try {
    const saved = localStorage.getItem(preference);
    if (saved === 'keyboard' || saved === 'standard') mode.value = saved;
  } catch {}
  mode.addEventListener('change', () => {
    selectedIndex = null;
    try { localStorage.setItem(preference, mode.value); } catch {}
    lastStatusAt = -Infinity;
  });

  function scale(value, deadzone) {
    if (!Number.isFinite(value)) return 0;
    return Math.max(0, Math.min(1, (value - deadzone) / (1 - deadzone)));
  }

  function sample(now) {
    snapshot = idle;
    if (mode.value !== 'off' && !document.hidden && document.hasFocus()) {
      let pads = [];
      try { pads = navigator.getGamepads?.() ?? []; } catch {}
      const supported = Array.from(pads).filter(pad => pad?.connected && pad.mapping === 'standard');
      const pad = supported.find(device => device.index === selectedIndex) ??
        supported.find(device => Math.abs(device.axes[0] ?? 0) > .08 ||
          (device.buttons[6]?.value ?? 0) > .04 || (device.buttons[7]?.value ?? 0) > .04) ??
        (supported.length === 1 ? supported[0] : null);
      if (pad) {
        const axis = pad.axes[0] ?? 0;
        snapshot = {
          connected: true,
          replacesWasd: mode.value === 'keyboard',
          steering: axis < 0 ? -scale(-axis, .04) : scale(axis, .04),
          gas: scale(pad.buttons[7]?.value, .025),
          brake: scale(pad.buttons[6]?.value, .025)
        };
        const active = snapshot.steering || snapshot.gas || snapshot.brake;
        if (active) selectedIndex = pad.index;
        if (inputBlocked && !active) inputBlocked = false;
        if (inputBlocked) snapshot = { ...idle, connected: true, replacesWasd: snapshot.replacesWasd };
      }
    }
    if (now - lastStatusAt >= 100) {
      lastStatusAt = now;
      const percent = value => Math.round(value * 100) + '%';
      const label = mode.value === 'off' ? 'Analog input off' : !snapshot.connected ?
        'Waiting for a standard controller. Press an analog key.' : inputBlocked ?
        'Release the analog keys to resume.' :
        'Steer ' + percent(snapshot.steering) + ' · Gas ' + percent(snapshot.gas) + ' · Brake ' + percent(snapshot.brake);
      if (status.offsetParent && status.textContent !== label) status.textContent = label;
    }
    return snapshot;
  }

  addEventListener('blur', () => { snapshot = idle; inputBlocked = true; });
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) { snapshot = idle; inputBlocked = true; }
  });
  addEventListener('gamepaddisconnected', event => {
    if (event.gamepad.index === selectedIndex) {
      selectedIndex = null;
      inputBlocked = true;
    }
  });
  window.SlipstreamAnalog = { sample, current: () => snapshot };
})();
