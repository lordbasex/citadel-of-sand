// Procedural level generator for the 100-level campaign (levels 9–99).
//
// Levels are assembled from hand-designed CHUNK templates, so every screen
// is fair by construction:
//   · enemies only appear in flat chunks with no hazards, never beside
//     spikes, chompers or pit edges
//   · every gap has a full-speed runway before it and a clean landing
//   · spike runs and blade gauntlets always have safe standing room
//   · timed plates are never farther from their gate than a fair sprint
// Each chunk also emits the demo-autopilot waypoints for its own terrain,
// so the self-playing AI can validate any generated level end to end.
//
// Difficulty, mechanics and items unlock progressively:
//   spikes → loose floors → chompers → timed gates → leap-boot walls (21+)
//   → water & valves (25+) → bombs (30+) → the magic flute (35) → keys and
//   locked doors (with occasional backtracking to the previous level).

function mulberry32(seed) {
  return function () {
    seed |= 0; seed = (seed + 0x6D2B79F5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const THEMES = [
  {
    id: 'cells', music: 'lvl1', dark: 0.38,
    names: ['The Forgotten Cells', 'The Rat Warrens', 'The Silent Vaults', 'The Old Prison'],
    namesES: ['Las Celdas Olvidadas', 'Los Túneles de las Ratas', 'Las Bóvedas Silenciosas', 'La Vieja Prisión'],
    stories: ['Deeper still. The torches here were lit a hundred years ago and never tended since.',
              'The jailers left in a hurry. Their keys did not.'],
    storiesES: ['Más hondo aún. Estas antorchas se encendieron hace cien años y nadie volvió a cuidarlas.',
                'Los carceleros se fueron con prisa. Sus llaves no.'],
  },
  {
    id: 'stair', music: 'lvl4', dark: 0.32,
    palette: null,
    names: ['The Broken Stair', 'The Servant Passages', 'The Winding Way', 'The Old Ascent'],
    namesES: ['La Escalera Rota', 'Los Pasajes del Servicio', 'El Camino Sinuoso', 'El Viejo Ascenso'],
    stories: ['Every step upward is a grain of sand won back.', 'The masons built for kings. Kassim climbs like a thief.'],
    storiesES: ['Cada paso hacia arriba es un grano de arena recuperado.', 'Los albañiles construyeron para reyes. Kassim trepa como un ladrón.'],
  },
  {
    id: 'cisterns', music: 'lvl2', dark: 0.3, water: true,
    palette: { wall: '#5e7a72', wallDark: '#48605a', wallLight: '#71918a', mortar: '#2a3b38', bgWall: '#1d2b2e', bgWallDark: '#152023' },
    names: ['The Drowned Galleries', 'The Flood Channels', 'The Sunken Stores', 'The Deep Cisterns'],
    namesES: ['Las Galerías Ahogadas', 'Los Canales de la Crecida', 'Los Almacenes Hundidos', 'Las Cisternas Profundas'],
    stories: ['Somewhere below, a valve still holds the flood at bay. Somewhere.',
              'The water remembers the city as it was. It is reluctant to let go.'],
    storiesES: ['En algún lugar allá abajo, una válvula aún contiene la crecida. En algún lugar.',
                'El agua recuerda la ciudad como era. Le cuesta soltarla.'],
  },
  {
    id: 'gardens', music: 'lvl5', dark: 0, skyRows: 11,
    palette: { wall: '#7d8a5f', wallDark: '#5f6a48', wallLight: '#93a072', mortar: '#3d442e', bgWall: '#33402a', bgWallDark: '#273220', sky0: '#1a1440', sky1: '#4a2a50', sky2: '#c86a3a' },
    names: ['The Upper Terraces', 'The Withered Orchards', 'The Fountain Courts', 'The Hanging Walks'],
    namesES: ['Las Terrazas Altas', 'Los Huertos Marchitos', 'Los Patios de las Fuentes', 'Los Paseos Colgantes'],
    stories: ['Even cursed, the gardens are beautiful. Especially cursed, perhaps.',
              'The gardeners still water the roses. With drawn swords.'],
    storiesES: ['Incluso malditos, los jardines son hermosos. Quizá especialmente malditos.',
                'Los jardineros aún riegan las rosas. Con las espadas desenvainadas.'],
  },
  {
    id: 'mirrors', music: 'lvl6', dark: 0.26,
    palette: { wall: '#6e6e92', wallDark: '#54547a', wallLight: '#8484aa', mortar: '#33334f', bgWall: '#241f38', bgWallDark: '#1a1629' },
    names: ['The Glass Corridors', 'The Echoing Halls', 'The Mirrored Depths', 'The Pale Gallery'],
    namesES: ['Los Corredores de Cristal', 'Las Salas del Eco', 'Las Profundidades Espejadas', 'La Galería Pálida'],
    stories: ['The mirrors watch. Malikh watches through them.', 'Do not trust every reflection to stay a reflection.'],
    storiesES: ['Los espejos observan. Malikh observa a través de ellos.', 'No confíes en que todo reflejo siga siendo un reflejo.'],
  },
  {
    id: 'battlements', music: 'lvl7', dark: 0.15, skyRows: 11,
    palette: { wall: '#5a5a72', wallDark: '#44445a', wallLight: '#6e6e88', mortar: '#2c2c3c', bgWall: '#26243a', bgWallDark: '#1c1a2c', sky0: '#0c0a20', sky1: '#241736', sky2: '#5a2a3a' },
    names: ['The Wind Walks', 'The Archer Roosts', 'The High Ramparts', 'The Storm Walls'],
    namesES: ['Los Paseos del Viento', 'Los Nidos de Arqueros', 'Las Murallas Altas', 'Los Muros de la Tormenta'],
    stories: ['The higher Kassim climbs, the fewer excuses stand between him and the sorcerer.',
              'From here you can see the whole sleeping city. Keep moving.'],
    storiesES: ['Cuanto más alto trepa Kassim, menos excusas quedan entre él y el hechicero.',
                'Desde aquí se ve toda la ciudad dormida. Sigue adelante.'],
  },
  {
    id: 'sanctum', music: 'lvl8', dark: 0.28,
    palette: { wall: '#6a5a7a', wallDark: '#514362', wallLight: '#7f6e92', mortar: '#332944', bgWall: '#2c2138', bgWallDark: '#201830' },
    names: ['The Outer Sanctum', 'The Whispering Approach', 'The Sorcerer’s Halls', 'The Last Corridors'],
    namesES: ['El Santuario Exterior', 'La Antesala de los Susurros', 'Las Salas del Hechicero', 'Los Últimos Corredores'],
    stories: ['The air tastes of ozone and old magic. Malikh is near.', 'Every gate from here on was locked by the usurper himself.'],
    storiesES: ['El aire sabe a ozono y a magia vieja. Malikh está cerca.', 'Cada reja desde aquí la cerró el propio usurpador.'],
  },
];

// which theme a given level number uses (water themes on a fixed cadence)
function themeFor(n) {
  if ([25, 33, 44, 52, 63, 74, 85, 93].includes(n)) return THEMES[2];  // cisterns
  const band = Math.floor((n - 9) / 13) % THEMES.length;
  return THEMES[band];
}

const KEY_IN_SAME = [14, 41, 69];       // K door + key earlier in the level
const KEY_IN_PREV = [27, 55, 83];       // K door; key hidden in the previous level
const KEY_CARRIERS = [26, 54, 82];      // those previous levels carry the key

// --- tiny grid helpers (same conventions as levels.js) ---
function grid(w, h) { return { w, h, g: Array.from({ length: h }, () => Array(w).fill('.')) }; }
function fill(m, x0, y0, x1, y1, ch = '#') {
  for (let y = Math.max(0, y0); y <= Math.min(m.h - 1, y1); y++)
    for (let x = Math.max(0, x0); x <= Math.min(m.w - 1, x1); x++) m.g[y][x] = ch;
}
function put(m, x, y, s) { [...s].forEach((c, i) => { if (m.g[y] && m.g[y][x + i] !== undefined) m.g[y][x + i] = c; }); }
function rows(m) { return m.g.map(r => r.join('')); }

// =============================================================================
export function generateLevel(n) {
  const rand = mulberry32(9000 + n * 37);
  const d = Math.max(0, Math.min(1, (n - 9) / 90));       // difficulty 0..1
  const theme = themeFor(n);
  const isWater = !!theme.water;
  const H = isWater ? 20 : 16;
  const W = 48 + Math.round(d * 34) + Math.floor(rand() * 8);
  const m = grid(W, H);
  // borders
  fill(m, 0, 0, W - 1, 0); fill(m, 0, H - 1, W - 1, H - 1);
  fill(m, 0, 0, 0, H - 1); fill(m, W - 1, 0, W - 1, H - 1);

  const gyBase = H - 3;          // main ground row
  let gy = gyBase;
  let cx = 1;
  const demo = [];
  const hints = [];
  let gateSeq = 0;               // A,B timed · D,F latched · G,J levers
  let chunkCount = 0;
  let enemyBudget = 1 + Math.round(d * 4);
  let usedBoots = false;

  const ground = (x0, x1, row = gy) => { fill(m, x0, row, x1, H - 2); };
  const stand = (row = gy) => row - 1;
  const station = (x, row, tag) => demo.push(tag ? [x, stand(row), tag] : [x, stand(row)]);

  const tierFor = () => {
    const r = rand();
    if (n < 16) return '1';
    if (n < 32) return r < 0.6 ? '2' : '1';
    if (n < 55) return r < 0.5 ? '2' : (r < 0.85 ? '3' : '4');
    if (n < 80) return r < 0.45 ? '3' : (r < 0.8 ? '2' : '4');
    return r < 0.4 ? '3' : (r < 0.7 ? '4' : (r < 0.9 ? '2' : '5'));
  };

  // ---------- chunks ----------
  const flatRun = (withEnemy) => {
    const len = 5 + Math.floor(rand() * 3);
    ground(cx, cx + len - 1);
    if (withEnemy && enemyBudget > 0) {
      put(m, cx + Math.floor(len / 2), stand(), tierFor());
      enemyBudget--;
    } else if (rand() < 0.4) {
      put(m, cx + Math.floor(len / 2), stand(), rand() < 0.75 ? 'o' : 'T');
    }
    if (rand() < 0.5) put(m, cx + 1, stand() - 1, 't');
    station(cx + len - 1, gy);
    cx += len;
  };

  const gapJump = () => {
    const gap = 2 + Math.floor(rand() * (d > 0.45 ? 3 : 2));   // 2-4
    const spiky = d > 0.35 && rand() < 0.6;
    ground(cx, cx + 2);                                        // runway
    const gx = cx + 3;
    if (spiky) {
      // deadly floor far below the gap
      fill(m, gx, gy + 2, gx + gap - 1, H - 2);
      put(m, gx, gy + 1, '^'.repeat(gap));
    }
    ground(gx + gap, gx + gap + 2);                            // landing
    station(gx + gap + 2, gy, gap >= 4 ? 'leap' : undefined);
    cx = gx + gap + 3;
  };

  const climbUp = (allowBoots) => {
    const steps = 1 + Math.floor(rand() * 2);
    ground(cx, cx + 1);
    let x = cx + 2;
    for (let i = 0; i < steps; i++) {
      const rise = allowBoots && !usedBoots && rand() < 0.5 ? 4 : (2 + Math.floor(rand() * 2)); // 2-3, or a 4 boots-wall
      if (rise === 4) usedBoots = true;
      const runLen = 3 + Math.floor(rand() * 2);
      gy -= rise;
      if (gy < 6) { gy += rise; break; }
      ground(x, x + runLen - 1);
      station(x + 1, gy);
      x += runLen;
    }
    station(x - 1, gy);
    cx = x;
  };

  const dropDown = () => {
    const fall = 2 + Math.floor(rand() * 2);                   // 2-3, always safe
    ground(cx, cx + 1);
    gy = Math.min(gyBase, gy + fall);
    ground(cx + 2, cx + 4);
    station(cx + 3, gy);
    cx += 5;
  };

  const crawlTunnel = () => {
    const len = 3 + Math.floor(rand() * 3);
    ground(cx, cx + len + 3);
    fill(m, cx + 2, stand() - 1, cx + 1 + len, stand() - 1);   // ceiling: 1-tile passage
    station(cx + len + 3, gy);
    cx += len + 4;
  };

  const spikePath = () => {
    const k = 2 + Math.floor(rand() * 2);
    ground(cx, cx + k + 4);
    put(m, cx + 2, stand(), '^'.repeat(k));
    station(cx + k + 4, gy);
    cx += k + 5;
  };

  const chomperRun = () => {
    const k = 1 + Math.floor(rand() * (d > 0.3 ? 3 : 2));
    const len = k * 2 + 4;
    ground(cx, cx + len - 1);
    for (let i = 0; i < k; i++) put(m, cx + 2 + i * 2, stand(), 'x');
    station(cx + len - 1, gy);
    cx += len;
  };

  const looseBridge = () => {
    const len = 3 + Math.floor(rand() * 2);
    const deadly = d > 0.5 && rand() < 0.5;
    ground(cx, cx + 1);
    // pit under the bridge
    fill(m, cx + 2, gy + (deadly ? 3 : 2), cx + 1 + len, H - 2);
    put(m, cx + 2, gy, '-'.repeat(len));
    if (deadly) put(m, cx + 2, gy + 2, '^'.repeat(len));
    else put(m, cx + 1 + len, gy + 1, '#');                    // climb-out step
    ground(cx + 2 + len, cx + 4 + len);
    station(cx + 4 + len, gy);
    cx += len + 5;
  };

  const plateGate = () => {
    const timed = rand() < 0.55;
    const letters = timed ? ['a', 'b'] : ['d', 'f'];
    const lower = letters[gateSeq % 2];
    const upper = lower.toUpperCase();
    gateSeq++;
    const span = timed ? 4 + Math.floor(rand() * 2) : 5 + Math.floor(rand() * 3);
    ground(cx, cx + span + 3);
    put(m, cx + 1, stand(), lower);
    put(m, cx + 1 + span, stand(), upper);
    put(m, cx + 1 + span, stand() - 2, '#');                   // arch
    station(cx + 1, gy, 'plate:' + lower);
    station(cx + span + 3, gy);
    cx += span + 4;
  };

  const leverGate = () => {
    const lv = gateSeq % 2 ? 'j' : 'g';
    gateSeq++;
    ground(cx, cx + 9);
    // lever on a small ledge you must climb
    fill(m, cx + 2, stand() - 2, cx + 3, stand() - 2);
    put(m, cx + 2, stand() - 3, lv);
    put(m, cx + 6, stand(), lv.toUpperCase());
    put(m, cx + 6, stand() - 2, '#');                          // arch
    station(cx + 2, gy - 3, 'act');                            // climb & pull
    station(cx + 9, gy);
    cx += 10;
  };

  const vault = (itemCh, onRoute) => {
    ground(cx, cx + 6);
    fill(m, cx + 2, stand() - 2, cx + 4, stand() - 2);         // raised slab
    put(m, cx + 3, stand() - 3, itemCh);
    if (onRoute) {
      station(cx + 3, gy - 3, 'act');
      station(cx + 6, gy);
    } else {
      station(cx + 6, gy);
    }
    cx += 7;
  };

  const waterPool = () => {
    const len = 5 + Math.floor(rand() * 3);
    ground(cx, cx + 1);
    // pool: dug 3 deep, filled with water
    fill(m, cx + 2, gy + 2, cx + 1 + len, H - 2);
    for (let y = gy - 1; y <= gy + 1; y++) put(m, cx + 2, y, '~'.repeat(len));
    fill(m, cx + 2, gy + 2, cx + 1 + len, gy + 2);             // pool floor
    ground(cx + 2 + len, cx + 4 + len);
    station(cx + 4 + len, gy);
    cx += len + 5;
  };

  const valveMission = () => {
    // flooded pit; the valve (with its key found earlier) drains it,
    // or a brave swimmer dives straight through
    const len = 6;
    ground(cx, cx + 2);
    put(m, cx + 1, stand(), 'Y');
    fill(m, cx + 3, gy + 3, cx + 2 + len, H - 2);
    for (let y = gy - 1; y <= gy + 2; y++) put(m, cx + 3, y, '~'.repeat(len));
    put(m, cx + 1 + len, gy + 1, '#');                         // climb-out steps
    put(m, cx + 2 + len, gy, '#');
    ground(cx + 3 + len, cx + 5 + len);
    station(cx + 1, gy, 'act');                                // turn the valve
    station(cx + 5 + len, gy);
    cx += len + 6;
  };

  const bombAlcove = () => {
    // a rigged treasure shelf: the path passes safely underneath,
    // but climbing for the prize wakes the bomb
    ground(cx, cx + 7);
    fill(m, cx + 2, stand() - 3, cx + 5, stand() - 3);         // raised shelf
    put(m, cx + 3, stand() - 4, '!');
    put(m, cx + 4, stand() - 4, rand() < 0.5 ? 'O' : 'T');
    station(cx + 7, gy);
    cx += 8;
  };

  const restArea = () => {
    ground(cx, cx + 4);
    put(m, cx + 1, stand(), '*');
    put(m, cx + 3, stand(), 'o');
    put(m, cx + 2, stand() - 1, 't');
    station(cx + 4, gy);
    cx += 5;
  };

  // ---------- assembly ----------
  // start pad with the return door
  ground(cx, cx + 5);
  put(m, cx + 1, stand(), 'S');
  if (n > 1) put(m, cx + 3, stand(), 'R');
  put(m, cx + 4, stand() - 1, 't');
  cx += 6;

  // fixed campaign beats
  if (n === 20) { vault('z', true); hints.push({ tx: cx - 4, text: 'Leap Boots — some walls only they can climb.' }); }
  if (n === 35) { vault('m', true); hints.push({ tx: cx - 4, text: 'The Magic Flute — press F to charm a foe.' }); }
  if (KEY_IN_SAME.includes(n)) { vault('y', true); }
  if (KEY_CARRIERS.includes(n)) { vault('y', true); hints.push({ tx: cx - 4, text: 'A spare key… someone ahead will need it.' }); }

  const pool = [];
  const add = (fn, w) => { for (let i = 0; i < w; i++) pool.push(fn); };
  add(flatRun, 3);
  add(gapJump, 3);
  add(climbUp, 2);
  add(dropDown, 2);
  add(crawlTunnel, 2);
  if (n >= 10) add(spikePath, 2);
  if (n >= 11) add(looseBridge, 2);
  if (n >= 12) add(chomperRun, 2);
  if (n >= 13) add(plateGate, 2);
  if (n >= 16) add(leverGate, 1);
  if (n >= 30) add(bombAlcove, 1);
  if (isWater) { add(waterPool, 3); }

  let placedValve = false;
  let sinceRest = 0;
  // leave room for the exit pad (and never overrun the border)
  while (cx < W - 18) {
    if (isWater && !placedValve && cx > W * 0.45) {
      valveMission();
      placedValve = true;
      continue;
    }
    if (sinceRest >= 3) { restArea(); sinceRest = 0; continue; }
    const chunk = pool[Math.floor(rand() * pool.length)];
    const before = cx;
    if (chunk === flatRun) flatRun(rand() < 0.55);
    else if (chunk === climbUp) climbUp(n >= 21);
    else chunk();
    if (cx === before) break;                     // safety
    sinceRest++;
    chunkCount++;
    // return to base ground gently if we've climbed high
    if (gy < gyBase - 5 && cx < W - 22 && rand() < 0.6) dropDown();
  }

  // exit pad at the current height, with guaranteed headroom above it
  fill(m, cx, 2, W - 2, gy - 1, '.');
  ground(cx, W - 2);
  if (d > 0.25 && enemyBudget >= 0 && W - 2 - cx > 8) put(m, cx + 1, stand(), tierFor());
  const doorX = W - 3;
  if (KEY_IN_SAME.includes(n) || KEY_IN_PREV.includes(n)) {
    put(m, doorX - 3, stand(), 'K');
    station(doorX - 4, gy, 'act');   // unlock from beside the door
  }
  put(m, doorX - 1, stand(), '+');
  put(m, doorX, stand(), 'E');
  put(m, cx + 2, stand() - 1, 't');
  station(doorX - 1, gy, 'plate:+');
  station(doorX, gy, 'act');

  // per-level flavor
  const nameIdx = Math.floor(rand() * theme.names.length);
  const storyIdx = Math.floor(rand() * theme.stories.length);
  const firstTimeHints = [];
  if (n === 25) firstTimeHints.push({ tx: 10, text: 'Water! Space strokes upward — watch your breath.' });
  if (n === 30) firstTimeHints.push({ tx: 10, text: 'Black spheres are rigged. Keep your distance or the roof comes down.' });
  if (n === 14) firstTimeHints.push({ tx: 10, text: 'A locked door ahead — bronze keys open them with E.' });
  if (KEY_IN_PREV.includes(n)) firstTimeHints.push({ tx: 8, text: 'The exit is locked… the key lies behind you. The R door returns.' });

  return {
    name: `${theme.names[nameIdx]}`,
    story: theme.stories[storyIdx],
    i18n: {
      es: {
        name: `${theme.namesES[nameIdx]}`,
        story: theme.storiesES[storyIdx],
      },
    },
    music: theme.music,
    dark: theme.dark,
    skyRows: theme.skyRows || 0,
    palette: theme.palette || undefined,
    gen: true,
    demo,
    hints: [...firstTimeHints, ...hints],
    map: rows(m),
  };
}
