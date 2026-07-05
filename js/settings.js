// Player-configurable settings, persisted in localStorage:
//   touchAlways — force the virtual joystick overlay on any device
//   showInputs  — show the input visualizer during play (great for
//                 streams/gameplays: viewers see every key you press)
//   padMap      — gamepad button indices per action (remappable in-game);
//                 each action accepts a list of button indices

const KEY = 'citadel-of-sand-settings';

export const DEFAULT_PAD_MAP = {
  jump: [0],
  attack: [2],
  parry: [1],
  action: [3],
  careful: [4, 6],
  flute: [5, 7],
  pause: [9],
  inventory: [8],
};

export const settings = {
  touchAlways: false,
  showInputs: false,
  padMap: JSON.parse(JSON.stringify(DEFAULT_PAD_MAP)),
};

export function saveSettings() {
  try { localStorage.setItem(KEY, JSON.stringify(settings)); } catch { /* private mode */ }
}

export function resetPadMap() {
  settings.padMap = JSON.parse(JSON.stringify(DEFAULT_PAD_MAP));
  saveSettings();
}

(function load() {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return;
    const s = JSON.parse(raw);
    if (typeof s.touchAlways === 'boolean') settings.touchAlways = s.touchAlways;
    if (typeof s.showInputs === 'boolean') settings.showInputs = s.showInputs;
    if (s.padMap && typeof s.padMap === 'object') {
      for (const k of Object.keys(DEFAULT_PAD_MAP)) {
        if (Array.isArray(s.padMap[k]) && s.padMap[k].every(n => Number.isInteger(n))) {
          settings.padMap[k] = s.padMap[k];
        }
      }
    }
  } catch { /* corrupted save: keep defaults */ }
})();
