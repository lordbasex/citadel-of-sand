// Internationalization. English lives inline in the level/cutscene
// definitions; other languages override via the tables below. To add a
// language: copy the ES block, translate, and register it in LANGS —
// the language screen picks it up automatically.

const EN = {
  code: 'en', name: 'English',
  // title & menus
  newGame: 'New Game',
  continueLvl: n => `Continue — Level ${n}`,
  demoMode: 'Demo Mode',
  howToPlay: 'How to Play',
  settingsItem: 'Settings',
  language: 'Language / Idioma',
  // settings screen
  settingsTitle: 'SETTINGS',
  settingsFoot: 'Everything is saved automatically',
  stOn: 'On', stOff: 'Off',
  stTouch: v => `Virtual joystick: ${v}`,
  stInputs: v => `Show pressed keys (gameplay overlay): ${v}`,
  stPadMap: 'Remap controller…',
  stBack: 'Back',
  // controller mapping screen
  pmTitle: 'CONTROLLER MAPPING',
  pmNoPad: 'No controller detected — press a button on it first',
  pmListen: a => `Press a button for “${a}”…`,
  pmCancel: 'Esc cancels',
  pmHint: 'Choose an action, then press the controller button you want',
  pmReset: 'Restore defaults',
  pmBtn: list => `button ${list.join(' / ')}`,
  padActions: {
    jump: 'Jump', attack: 'Strike', parry: 'Parry', action: 'Act (E)',
    careful: 'Careful step', flute: 'Magic flute', pause: 'Pause', inventory: 'Satchel',
  },
  subtitle: 'a cinematic platformer',
  bestLine: (t, d) => `best escape: ${t} to spare · ${d} deaths`,
  titleHint: 'arrows to choose · Enter to confirm · M mute',
  chooseLang: 'Choose your language',
  // pause
  paused: 'PAUSED',
  pauseInfo: (n, name, t) => `Level ${n}: ${name}   ·   ${t} left`,
  resume: 'Resume', restartLevel: 'Restart Level', quitTitle: 'Quit to Title',
  pauseHelp: [
    '←→ / AD  move      ⇧ Shift  careful step      ↓ / S  crouch',
    'Space  jump (↓+Space climbs down)      near a ledge: grabs are automatic',
    'J  sword strike      K  parry      E  drink potions / act',
  ],
  // level card
  levelTag: n => `— Level ${n} —`,
  remaining: t => `${t} remaining`,
  pressEnter: 'Press Enter',
  // game over
  goTitle: 'THE SAND RAN OUT',
  goTime: 'The last grain fell. Qamar-Zahra sleeps forever beneath the dunes.',
  goDeath: 'Kassim has fallen — and the hourglass never stops.',
  goReached: (n, d) => `Reached level ${n} · ${d} deaths`,
  tryAgain: n => `Try again from Level ${n}`,
  returnTitle: 'Return to Title',
  // victory
  vicTitle: 'THE HOUR IS BROKEN',
  vicSub: 'Qamar-Zahra is free.',
  statTime: 'Time to spare', statDeaths: 'Deaths', statFoes: 'Foes defeated', statRating: 'Rating',
  ratings: ['Legend of the Dusk', 'Blade of the Citadel', 'Royal Messenger', 'Survivor of the Sands'],
  // how to play
  howtoTitle: 'HOW TO PLAY',
  howtoRows: [
    ['Move / run', 'Arrow keys or A / D'],
    ['Careful step', 'hold Shift — never falls off edges, safe over spikes'],
    ['Jump', 'Space (or W / ↑). Run first for a long leap'],
    ['Climb down', '↓ + Space at an edge; ↓ releases a hang'],
    ['Ledge grab', 'automatic — reach a ledge mid-jump or while falling'],
    ['Crouch / crawl', 'hold ↓ / S'],
    ['Sword strike', 'J (or X) — the sword draws itself near enemies'],
    ['Parry', 'K (or C) just before an enemy strike lands, then riposte'],
    ['Act / drink', 'E — potions, the exit door, the hourglass'],
    ['Pause · Mute', 'P or Esc · M'],
    ['Gamepad', 'stick moves · bottom=jump · west=strike · east=parry · north=act'],
    ['Touch', 'left thumb: floating stick · right: on-screen buttons'],
  ],
  howtoFoot: 'Red vials heal · gold raise your health · blue add sand to the hourglass · green… choose wisely',
  howtoBack: 'Press Enter or Esc to return',
  // cutscenes & demo
  cutHint: 'Enter ▸ next    Esc ▸ skip',
  demoChip: '· DEMO ·',
  demoStop: 'press any key to stop',
  // in-game messages
  muted: 'Muted', soundOn: 'Sound on',
  padConnected: id => `🎮 Controller connected: ${id}`,
  padDisconnected: '🎮 Controller disconnected',
  padWake: 'controller detected — press any button on it to play',
  fiveMin: 'Five minutes of sand remain…',
  finalMin: 'The final minute!',
  hourglassHint: 'The Great Hourglass stands unguarded. Shatter it! (E)',
  bossFled: 'Malikh scatters into sand and flees upward. This was only a shadow of him…',
  swordHint: 'You found a sword! It draws itself when enemies are near — J strikes, K parries.',
  fluteHint: 'The Magic Flute! Press F to charm the nearest enemy for a while.',
  bootsHint: 'Leap Boots! You now jump higher and farther.',
  keyHint: 'A bronze key. Locked doors await… (open with E)',
  valveKeyHint: 'The valve key! Find the water valve and shut the flood off (E).',
  bowHint: 'A hunting bow! Press Q to switch weapons, J to shoot.',
  arrowsHint: n => `Arrows! You carry ${n}.`,
  shieldHint: 'A bronze shield! Hold K to block frontal blows.',
  strengthHint: 'Strength draught! Double damage for 10 seconds.',
  invisHint: 'Shadow draught! Enemies lose sight of you — attacking breaks the veil.',
  noArrows: 'No arrows left…',
  needKey: 'This door is locked. You need a bronze key…',
  needItemHint: n => `You cannot leave without the ${n}. It waits somewhere behind you…`,
  needValveKey: 'The valve is stuck. You need the valve key…',
  valveUsed: 'The valve turns — the water drains away!',
  timeBonus: '+1:30 of sand',
  invTitle: 'THE SATCHEL',
  invClose: 'I / Enter to close',
  itemUnknown: 'You have not found this yet.',
  itemNames: {
    sword: 'Sword', flute: 'Magic Flute', boots: 'Leap Boots', key: 'Bronze Key', valveKey: 'Valve Key',
    bow: 'Hunting Bow', arrows: 'Arrows', shield: 'Bronze Shield',
  },
  itemDescs: {
    sword: 'Draws itself near enemies. J strikes, K parries.',
    flute: 'F: charms the nearest enemy for 10 s. Recharges slowly.',
    boots: 'You jump higher and farther. Always on.',
    key: 'Opens one locked door (E). Consumed on use.',
    valveKey: 'Turns water valves to drain flooded halls (E).',
    bow: 'Q switches weapons. J shoots an arrow (needs arrows).',
    arrows: 'Ammunition for the bow. Max 15.',
    shield: 'Hold K to block blows from the front.',
  },
  buffStrength: 'STRENGTH', buffInvis: 'UNSEEN',
  keyCaps: { careful: 'careful', strike: 'strike', parry: 'parry', act: 'act', jump: 'jump' },
  levels: null, intro: null, ending: null,   // English is inline in the defs
};

const ES = {
  code: 'es', name: 'Español',
  newGame: 'Nueva partida',
  continueLvl: n => `Continuar — Nivel ${n}`,
  demoMode: 'Modo Demo',
  howToPlay: 'Cómo jugar',
  settingsItem: 'Configuración',
  language: 'Language / Idioma',
  settingsTitle: 'CONFIGURACIÓN',
  settingsFoot: 'Todo se guarda automáticamente',
  stOn: 'Sí', stOff: 'No',
  stTouch: v => `Joystick virtual: ${v}`,
  stInputs: v => `Mostrar teclas presionadas (overlay gameplay): ${v}`,
  stPadMap: 'Mapear el mando…',
  stBack: 'Volver',
  pmTitle: 'MAPEO DEL MANDO',
  pmNoPad: 'Sin mando detectado — pulsa un botón en él primero',
  pmListen: a => `Pulsa un botón para “${a}”…`,
  pmCancel: 'Esc cancela',
  pmHint: 'Elige una acción y luego pulsa el botón del mando que quieras',
  pmReset: 'Restaurar por defecto',
  pmBtn: list => `botón ${list.join(' / ')}`,
  padActions: {
    jump: 'Saltar', attack: 'Golpe', parry: 'Parada', action: 'Usar (E)',
    careful: 'Paso cuidadoso', flute: 'Flauta mágica', pause: 'Pausa', inventory: 'Bodega',
  },
  subtitle: 'un plataformas cinematográfico',
  bestLine: (t, d) => `mejor huida: ${t} de sobra · ${d} muertes`,
  titleHint: 'flechas para elegir · Enter para confirmar · M silenciar',
  chooseLang: 'Elige tu idioma',
  paused: 'PAUSA',
  pauseInfo: (n, name, t) => `Nivel ${n}: ${name}   ·   ${t} restante`,
  resume: 'Continuar', restartLevel: 'Reiniciar nivel', quitTitle: 'Salir al título',
  pauseHelp: [
    '←→ / AD  moverse      ⇧ Shift  paso cuidadoso      ↓ / S  agacharse',
    'Espacio  saltar (↓+Espacio desciende)      los bordes se agarran solos',
    'J  golpe de espada      K  parada (parry)      E  beber pociones / usar',
  ],
  levelTag: n => `— Nivel ${n} —`,
  remaining: t => `${t} restante`,
  pressEnter: 'Pulsa Enter',
  goTitle: 'LA ARENA SE AGOTÓ',
  goTime: 'Cayó el último grano. Qamar-Zahra duerme para siempre bajo las dunas.',
  goDeath: 'Kassim ha caído — y el reloj de arena nunca se detiene.',
  goReached: (n, d) => `Llegaste al nivel ${n} · ${d} muertes`,
  tryAgain: n => `Reintentar desde el nivel ${n}`,
  returnTitle: 'Volver al título',
  vicTitle: 'LA HORA ESTÁ ROTA',
  vicSub: 'Qamar-Zahra es libre.',
  statTime: 'Tiempo de sobra', statDeaths: 'Muertes', statFoes: 'Enemigos vencidos', statRating: 'Rango',
  ratings: ['Leyenda del Crepúsculo', 'Espada de la Ciudadela', 'Mensajero Real', 'Superviviente de las Arenas'],
  howtoTitle: 'CÓMO JUGAR',
  howtoRows: [
    ['Moverse / correr', 'Flechas o A / D'],
    ['Paso cuidadoso', 'mantén Shift — no caes por bordes, cruza púas sin daño'],
    ['Saltar', 'Espacio (o W / ↑). Corre antes para un gran salto'],
    ['Descender', '↓ + Espacio en un borde; ↓ te suelta al colgar'],
    ['Agarre de borde', 'automático — alcanza un borde en pleno salto o caída'],
    ['Agacharse / gatear', 'mantén ↓ / S'],
    ['Golpe de espada', 'J (o X) — la espada se desenvaina sola cerca de enemigos'],
    ['Parada (parry)', 'K (o C) justo antes del golpe enemigo, y contraataca'],
    ['Usar / beber', 'E — pociones, la puerta de salida, el reloj de arena'],
    ['Pausa · Silencio', 'P o Esc · M'],
    ['Mando', 'stick mueve · abajo=saltar · oeste=golpe · este=parada · norte=usar'],
    ['Táctil', 'pulgar izq.: stick flotante · derecha: botones en pantalla'],
  ],
  howtoFoot: 'Los frascos rojos curan · los dorados suben tu vida · los azules añaden arena al reloj · los verdes… elige bien',
  howtoBack: 'Enter o Esc para volver',
  cutHint: 'Enter ▸ seguir    Esc ▸ omitir',
  demoChip: '· DEMO ·',
  demoStop: 'pulsa una tecla para parar',
  muted: 'Silenciado', soundOn: 'Sonido activado',
  padConnected: id => `🎮 Mando conectado: ${id}`,
  padDisconnected: '🎮 Mando desconectado',
  padWake: 'mando detectado — pulsa un botón del mando para jugar',
  fiveMin: 'Quedan cinco minutos de arena…',
  finalMin: '¡El último minuto!',
  hourglassHint: 'El Gran Reloj de Arena está sin guardia. ¡Rómpelo! (E)',
  bossFled: 'Malikh se deshace en arena y huye hacia arriba. Esto era solo una sombra suya…',
  swordHint: '¡Encontraste una espada! Se desenvaina sola cerca de enemigos — J golpea, K hace parada.',
  fluteHint: '¡La Flauta Mágica! Pulsa F para encantar al enemigo más cercano un rato.',
  bootsHint: '¡Botas de Salto! Ahora saltas más alto y más lejos.',
  keyHint: 'Una llave de bronce. Alguna puerta cerrada espera… (abre con E)',
  valveKeyHint: '¡La llave de la válvula! Busca la válvula y corta el paso del agua (E).',
  bowHint: '¡Un arco de caza! Pulsa Q para cambiar de arma, J para disparar.',
  arrowsHint: n => `¡Flechas! Llevas ${n}.`,
  shieldHint: '¡Un escudo de bronce! Mantén K para bloquear golpes de frente.',
  strengthHint: '¡Pócima de fuerza! Daño doble durante 10 segundos.',
  invisHint: '¡Pócima de sombra! Los enemigos te pierden de vista — atacar rompe el velo.',
  noArrows: 'No quedan flechas…',
  needKey: 'Esta puerta está cerrada. Necesitas una llave de bronce…',
  needItemHint: n => `No puedes salir sin la ${n}. Te espera en algún lugar atrás…`,
  needValveKey: 'La válvula está trabada. Necesitas la llave de la válvula…',
  valveUsed: '¡La válvula gira — el agua se drena!',
  timeBonus: '+1:30 de arena',
  invTitle: 'LA BODEGA',
  invClose: 'I / Enter para cerrar',
  itemUnknown: 'Aún no lo has encontrado.',
  itemNames: {
    sword: 'Espada', flute: 'Flauta Mágica', boots: 'Botas de Salto', key: 'Llave de Bronce', valveKey: 'Llave de Válvula',
    bow: 'Arco de Caza', arrows: 'Flechas', shield: 'Escudo de Bronce',
  },
  itemDescs: {
    sword: 'Se desenvaina sola cerca de enemigos. J golpea, K hace parada.',
    flute: 'F: encanta al enemigo más cercano 10 s. Se recarga lento.',
    boots: 'Saltas más alto y más lejos. Siempre activas.',
    key: 'Abre una puerta cerrada (E). Se gasta al usarla.',
    valveKey: 'Gira válvulas de agua para drenar salas inundadas (E).',
    bow: 'Q cambia de arma. J dispara una flecha (necesita flechas).',
    arrows: 'Munición para el arco. Máximo 15.',
    shield: 'Mantén K para bloquear golpes de frente.',
  },
  buffStrength: 'FUERZA', buffInvis: 'INVISIBLE',
  keyCaps: { careful: 'cuidado', strike: 'golpe', parry: 'parada', act: 'usar', jump: 'saltar' },
  levels: [
    {
      name: 'La Cripta',
      story: 'Bajo la ciudadela, los muertos debían descansar. Kassim se cuela por donde solo las ratas y los contrabandistas recuerdan el camino.',
      hints: [
        'Corre con → (o D). Mantén Shift para pisar con cuidado.',
        'Espacio para saltar.',
        'Salta hacia el muro: Kassim se agarra a los bordes. ↑ trepa.',
        '↓ + Espacio en un borde desciende. ↓ te suelta.',
        '¡Púas! Con paso cuidadoso (Shift) se cruzan sin daño.',
        'Mantén ↓ para gatear por pasajes bajos.',
        'Las losas agrietadas se derrumban. A veces caer es el camino.',
        'Ponte sobre las placas para alzar las rejas.',
        '¡Un guardia! J golpea. K hace parada — y contraataca.',
        'La placa de bronce abre la puerta. Pulsa ↑ o E para salir.',
      ],
    },
    {
      name: 'Las Cisternas',
      story: 'Los canales se secaron el día en que giró el Reloj. Ahora solo llevan polvo — y cosas que chasquean en la oscuridad.',
      hints: [
        'Las losas agrietadas caen. No te detengas.',
        'Las cuchillas llevan un ritmo. Observa, y luego corre.',
        'Las placas con tiempo retumban al cerrarse — ¡corre!',
        'Algunos pozos se cruzan mejor por el aire. ¡Salta!',
      ],
    },
    {
      name: 'Las Mazmorras Profundas',
      story: 'Las primeras víctimas de Malikh fueron los leales. Sus carceleros aún hacen la ronda — y algo hecho de arena camina con ellos.',
      hints: [
        'Los filtros verdes son veneno. Mira el frasco antes de beber.',
        'La cosa de arena no se queda en el suelo. Derríbala dos veces.',
        'Un balcón arriba — el tesoro premia a quien trepa.',
      ],
    },
    {
      name: 'La Gran Escalera',
      story: 'Cien escalones se tallaron para que los sultanes saludaran el alba. Kassim los sube a oscuras, contra la arena que cae.',
      hints: [
        'Agárrate a los bordes altos en la cima del salto y pulsa ↑.',
      ],
    },
    {
      name: 'Los Jardines de Cristal',
      story: 'Los jardines de la Sultana florecían aun en la sequía. Bajo la maldición las fuentes están heladas, y los jardineros llevan espadas.',
      hints: [
        'Las placas con tiempo retumban — ¡muévete!',
        'Las cuchillas abajo, o las púas arriba. Elige tu camino.',
      ],
    },
    {
      name: 'La Sala de los Espejos',
      story: 'Malikh estudia a todo el que entra. En la sala de espejos Kassim conoce al espadachín que el hechicero ha estado entrenando: él mismo.',
      hints: [
        'Tu sombra conoce tu espada. Para lo que tú pararías.',
        'El puente no recuerda a nadie. Crúzalo sin detenerte.',
      ],
    },
    {
      name: 'Las Almenas',
      story: 'Sobre la ciudad dormida muerde el viento nocturno. El adarve se hizo para arqueros; esta noche es el camino de un mensajero.',
      hints: [
        'Carrera y una mano extendida cruzan cualquier abismo.',
        'Por encima de la atalaya — no hay forma de rodearla.',
      ],
    },
    {
      name: 'El Santuario del Reloj',
      story: 'En lo alto de la ciudadela cae la última arena. Malikh espera junto a su obra maestra. Solo uno de los dos la oirá romperse.',
      hints: [
        'Malikh guarda el Reloj. Rompe su guardia — y luego el cristal.',
        'Sus rayos de arena vuelan rectos. Agáchate, o haz una parada.',
      ],
    },
  ],
  intro: [
    'Qamar-Zahra, ciudadela del crepúsculo. Durante cien años sus torres guardaron la paz del desierto.',
    'Entonces el visir Malikh usurpó el trono — y giró el Gran Reloj de Arena. Cuando caiga su último grano, cada alma de la ciudad será arena.',
    'La sultana Yasmin le negó su corona. Él la encerró sobre el santuario, a mirar morir su ciudad hora a hora.',
    'Tú eres Kassim — un mensajero real con una llave robada de la cripta. No viene ningún ejército. Solo estás tú… y una hora de arena.',
  ],
  ending: [
    'La sombra del usurpador se dispersa como polvo ante el viento.',
    'Un solo golpe. Cien años de tiempo robado escapan en un suspiro.',
    'La arena se alza. La piedra respira. La ciudad despierta de su hora de muerte.',
    'La plaza se llena antes que el sol. Cien pruebas, y la ciudad las cuenta todas en voz alta.',
    'En la sala del trono, Yasmin alza la corona que Malikh nunca se atrevió a llevar — y entrega a Kassim la primera llave de la ciudad renacida.',
    'La Sultana conserva su corona. El mensajero guarda su silencio. Y el desierto guarda la historia.',
  ],
};

export const LANGS = { en: EN, es: ES };

export let L = EN;

const KEY = 'citadel-of-sand-lang';

export function setLang(code) {
  L = LANGS[code] || EN;
  try { localStorage.setItem(KEY, L.code); } catch { /* private mode */ }
}

// returns true if a language was already chosen on a previous visit
export function initLang() {
  try {
    const saved = localStorage.getItem(KEY);
    if (saved && LANGS[saved]) { L = LANGS[saved]; return true; }
  } catch { /* private mode */ }
  return false;
}

export function levelTxt(i, def) {
  // generated levels carry their own translations in def.i18n
  const alt = def.i18n && def.i18n[L.code];
  if (alt) return { name: alt.name, story: alt.story || def.story || '' };
  const l = L.levels && L.levels[i];
  return { name: l ? l.name : def.name, story: l ? l.story : (def.story || '') };
}

export function hintTxt(levelIdx, hintIdx, fallback) {
  const l = L.levels && L.levels[levelIdx];
  return (l && l.hints && l.hints[hintIdx]) || fallback;
}

export function sceneTxt(kind, idx, fallback) {
  const arr = L[kind];
  return (arr && arr[idx]) || fallback;
}
