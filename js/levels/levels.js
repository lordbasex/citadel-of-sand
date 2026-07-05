// The eight levels of Citadel of Sand.
//
// Maps are built programmatically (rect fills + placed glyphs) so column
// coordinates are exact. The resulting character grid uses the legend
// documented in game/level.js:
//   '#' solid   '-' loose floor   '^' spikes   'x' chomper   '|' pillar
//   'A'-'D','F' gates   'a'-'c' timed plates   'd','f' latching plates
//   '+' exit plate   'E' exit door   'o/O/q/T' potions   'k' sword
//   '*' checkpoint   't' torch   'w' window   'S' start   '1'-'6' enemies
//
// Jump metrics the layouts are designed around (see config.js):
//   standing jump ~2.2 tiles up · running jump clears a 3-tile gap easily,
//   4 with a ledge grab · walls up to 3 tiles are climbable via grab ·
//   falls over 3.4 tiles hurt, over 6.6 kill · hang-dropping saves ~1.3.

function grid(w, h) {
  return { w, h, g: Array.from({ length: h }, () => Array(w).fill('.')) };
}
function fill(m, x0, y0, x1, y1, ch = '#') {
  for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) m.g[y][x] = ch;
}
function put(m, x, y, s) {
  [...s].forEach((c, i) => { m.g[y][x + i] = c; });
}
function border(m) {
  fill(m, 0, 0, m.w - 1, 0);
  fill(m, 0, m.h - 1, m.w - 1, m.h - 1);
  fill(m, 0, 0, 0, m.h - 1);
  fill(m, m.w - 1, 0, m.w - 1, m.h - 1);
}
function rows(m) { return m.g.map(r => r.join('')); }

// --------------------------------------------------------------- Level 1
function undercroft() {
  const m = grid(56, 16);
  border(m);
  fill(m, 1, 13, 54, 14);            // ground slab
  fill(m, 10, 13, 11, 13, '.');      // shallow practice pit
  fill(m, 15, 11, 22, 12);           // raised mass (teaches ledge grab)
  fill(m, 30, 11, 33, 11);           // crawl-space ceiling
  fill(m, 34, 14, 39, 14, '.');      // hidden vault under the loose floor
  put(m, 35, 13, '---');             // loose floor over the vault
  fill(m, 40, 10, 54, 10);           // gate-corridor ceiling

  put(m, 3, 12, 'S');
  put(m, 25, 12, '^^');
  put(m, 28, 12, 'o');
  put(m, 36, 14, 'k');               // the sword sleeps in the vault
  put(m, 39, 12, '*');
  put(m, 41, 12, 'd');
  put(m, 44, 12, 'D');
  put(m, 46, 12, '1');
  put(m, 50, 12, '+');
  put(m, 52, 12, 'E');

  put(m, 6, 11, 't'); put(m, 17, 9, 't'); put(m, 27, 11, 't');
  put(m, 42, 11, 't'); put(m, 51, 11, 't');
  put(m, 12, 4, 'w'); put(m, 24, 4, 'w'); put(m, 33, 4, 'w');

  return {
    name: 'The Undercroft',
    demo: [[9,12],[13,12],[18,10],[24,12],[28,12,'act'],[32,12],[36,14,'act'],[35,14],[34,12],[39,12],[41,12,'plate:d'],[47,12],[50,12,'plate:+'],[52,12,'act']],
    story: 'Beneath the citadel, the dead were meant to rest. Kassim slips in where only rats and smugglers remember the way.',
    needItem: 'sword',   // no leaving the undercroft unarmed
    music: 'lvl1', dark: 0.35,
    hints: [
      { tx: 4, text: 'Run with → (or D). Hold Shift to step carefully.' },
      { tx: 9, text: 'Space to jump.' },
      { tx: 14, text: 'Leap at the wall — Kassim grabs ledges. ↑ climbs up.' },
      { tx: 23, text: '↓ + Space at an edge climbs down. ↓ lets go.' },
      { tx: 24, text: 'Spikes! Careful steps (Shift) cross them safely.' },
      { tx: 30, text: 'Hold ↓ to crawl through low passages.' },
      { tx: 34, text: 'Cracked tiles crumble. Sometimes falling is the way.' },
      { tx: 41, text: 'Stand on plates to raise gates.' },
      { tx: 48, text: 'A guard! J strikes. K parries — then strike back.' },
      { tx: 50, text: 'The bronze plate opens the door. Press ↑ or E to leave.' },
    ],
    map: rows(m),
  };
}

// --------------------------------------------------------------- Level 2
function cisterns() {
  const m = grid(60, 18);
  border(m);
  fill(m, 1, 7, 29, 7);              // upper deck
  put(m, 8, 7, '-');
  put(m, 12, 7, '--');               // loose tiles over the hall
  fill(m, 19, 5, 20, 5);             // alcove shelf
  fill(m, 31, 9, 31, 9);             // descending blocks
  fill(m, 32, 11, 32, 11);
  fill(m, 1, 11, 1, 11);             // return ladder: fell off the deck?
  fill(m, 2, 9, 2, 9);               // climb back up at the west wall
  fill(m, 1, 13, 58, 13);            // lower deck
  fill(m, 1, 14, 58, 16);            // bedrock
  fill(m, 49, 13, 51, 16, '.');      // the drowned shaft
  put(m, 49, 16, '^^^');
  fill(m, 34, 10, 34, 10);           // arch above gate A
  fill(m, 53, 10, 54, 10);           // shelf for the hourglass philter

  put(m, 3, 6, 'S');
  put(m, 10, 6, 'o');
  put(m, 17, 6, 'x');
  put(m, 21, 6, '1');
  put(m, 20, 4, 'O');
  put(m, 24, 6, '^^');
  put(m, 27, 6, 'a');
  put(m, 34, 12, 'A');
  put(m, 5, 12, 'o');                // for those who fell
  put(m, 38, 12, '2');
  put(m, 41, 12, '*');
  put(m, 43, 12, 'x');
  put(m, 45, 12, '^^');
  put(m, 53, 9, 'T');
  put(m, 55, 12, '+');
  put(m, 57, 12, 'E');

  put(m, 5, 5, 't'); put(m, 15, 5, 't'); put(m, 35, 11, 't');
  put(m, 47, 11, 't'); put(m, 56, 11, 't'); put(m, 5, 11, 't');
  put(m, 10, 2, 'w'); put(m, 22, 2, 'w'); put(m, 40, 3, 'w');

  return {
    name: 'The Cisterns',
    demo: [[7,6],[11,6],[15,6],[18,6],[20,4,'act'],[23,6],[26,6],[27,6,'plate:a'],[33,12],[34,12],[41,12],[44,12],[47,12],[52,12],[53,9,'act'],[55,12,'plate:+'],[57,12,'act']],
    story: 'The waterways ran dry the day the Hourglass turned. Now the channels carry only dust — and things that click in the dark.',
    music: 'lvl2', dark: 0.3,
    palette: {
      wall: '#5e7a72', wallDark: '#48605a', wallLight: '#71918a',
      mortar: '#2a3b38', bgWall: '#1d2b2e', bgWallDark: '#152023',
    },
    hints: [
      { tx: 7, text: 'Cracked tiles fall. Do not linger.' },
      { tx: 15, text: 'The blades keep a rhythm. Watch, then dash.' },
      { tx: 26, text: 'Timed plates rumble shut behind you — run!' },
      { tx: 47, text: 'Some pits are best crossed in the air. Leap!' },
    ],
    map: rows(m),
  };
}

// --------------------------------------------------------------- Level 3
function dungeons() {
  const m = grid(60, 16);
  border(m);
  fill(m, 1, 13, 58, 14);            // main hall floor
  fill(m, 42, 9, 52, 9);             // balcony
  fill(m, 40, 11, 40, 11);           // step up to the balcony
  fill(m, 14, 10, 14, 10);           // arch over gate D
  fill(m, 38, 10, 38, 10);           // arch over gate F

  put(m, 3, 12, 'S');
  put(m, 8, 12, '2');
  put(m, 12, 12, 'd');
  put(m, 14, 12, 'D');
  put(m, 16, 12, '*');
  put(m, 18, 12, 'q');
  put(m, 20, 12, '4');
  put(m, 22, 12, 'o');
  put(m, 24, 12, '^^');
  put(m, 27, 12, 'x');
  put(m, 29, 12, 'x');
  put(m, 32, 12, '*');
  put(m, 34, 12, '2');
  put(m, 36, 12, 'f');
  put(m, 38, 12, 'F');
  put(m, 46, 8, '2');
  put(m, 50, 8, 'O');
  put(m, 54, 12, '+');
  put(m, 56, 12, 'E');

  put(m, 4, 11, 't'); put(m, 10, 11, 't'); put(m, 21, 11, 't');
  put(m, 31, 11, 't'); put(m, 41, 11, 't'); put(m, 50, 11, 't');
  put(m, 47, 7, 't');
  put(m, 26, 4, 'w'); put(m, 44, 4, 'w');

  return {
    name: 'The Dungeons Deep',
    demo: [[6,12],[10,12],[12,12,'plate:d'],[16,12],[22,12,'act'],[26,12],[31,12],[33,12],[36,12,'plate:f'],[41,12],[54,12,'plate:+'],[56,12,'act']],
    story: 'Malikh’s first victims were the loyal. Their jailers still walk their rounds — and something made of sand walks with them.',
    music: 'lvl3', dark: 0.45,
    hints: [
      { tx: 17, text: 'Green philtres are venom. Read the glass before you drink.' },
      { tx: 20, text: 'The sand-thing does not stay down. Fell it twice.' },
      { tx: 40, text: 'A balcony above — treasure favors the climb.' },
    ],
    map: rows(m),
  };
}

// --------------------------------------------------------------- Level 4
function greatStair() {
  const m = grid(34, 26);
  border(m);
  fill(m, 1, 23, 32, 24);            // base
  fill(m, 1, 20, 24, 20);            // F2
  fill(m, 8, 17, 32, 17);            // F3
  fill(m, 1, 14, 24, 14);            // F4
  fill(m, 8, 11, 32, 11);            // F5
  fill(m, 1, 8, 24, 8);              // F6
  fill(m, 8, 5, 32, 5);              // F7
  put(m, 20, 11, '--');              // loose tiles rain down the stair

  put(m, 3, 22, 'S');
  put(m, 14, 19, '^^');
  put(m, 18, 16, 'x');
  put(m, 30, 16, 'o');
  put(m, 16, 13, '^^');
  put(m, 12, 13, '*');
  put(m, 26, 10, 'x');
  put(m, 10, 10, 'T');
  put(m, 8, 7, '^^');
  put(m, 14, 7, '2');
  put(m, 2, 7, 'o');
  put(m, 28, 4, '+');
  put(m, 30, 4, 'E');

  put(m, 5, 22, 't'); put(m, 20, 19, 't'); put(m, 12, 16, 't');
  put(m, 20, 13, 't'); put(m, 14, 10, 't'); put(m, 4, 7, 't');
  put(m, 20, 4, 't');
  put(m, 14, 2, 'w'); put(m, 22, 2, 'w');

  return {
    name: 'The Great Stair',
    demo: [[26,22],[24,19],[6,19],[8,16],[30,16,'act'],[26,16],[24,13],[6,13],[8,10],[10,10,'act'],[25,10],[24,7],[6,7],[8,4],[28,4,'plate:+'],[30,4,'act']],
    story: 'A hundred steps were carved so the Sultans could greet the dawn. Kassim climbs them in the dark, against the falling sand.',
    music: 'lvl4', dark: 0.35,
    hints: [
      { tx: 24, text: 'Grab high ledges at the peak of a jump, then press ↑.' },
    ],
    map: rows(m),
  };
}

// --------------------------------------------------------------- Level 5
function gardens() {
  const m = grid(64, 16);
  border(m);
  fill(m, 1, 13, 62, 14);            // garden terrace floor
  fill(m, 22, 10, 28, 10);           // terrace 1
  put(m, 24, 10, '-');
  fill(m, 39, 10, 46, 10);           // terrace 2 (bypass over the blades)
  fill(m, 48, 8, 48, 8);             // hop block
  fill(m, 50, 7, 53, 7);             // high terrace
  fill(m, 14, 10, 14, 10);           // arch over gate A
  fill(m, 31, 10, 31, 10);           // arch over gate B

  put(m, 3, 12, 'S');
  put(m, 10, 12, 'a');
  put(m, 14, 12, 'A');
  put(m, 18, 12, '3');
  put(m, 20, 12, 'o');
  put(m, 26, 9, 'b');                // plate up on terrace 1
  put(m, 31, 12, 'B');
  put(m, 33, 12, 'q');
  put(m, 34, 12, 'o');
  put(m, 35, 12, '2');
  put(m, 37, 12, '*');
  put(m, 40, 12, 'x');
  put(m, 42, 12, 'x');
  put(m, 44, 12, 'x');
  put(m, 41, 9, '^^');               // spikes on the bypass
  put(m, 45, 9, '1');
  put(m, 52, 6, 'T');
  put(m, 57, 12, '3');
  put(m, 59, 12, 'O');
  put(m, 60, 12, '+');
  put(m, 61, 12, 'E');

  put(m, 6, 11, 't'); put(m, 16, 11, 't'); put(m, 25, 9, 't');
  put(m, 36, 11, 't'); put(m, 48, 11, 't'); put(m, 56, 11, 't');

  return {
    name: 'The Gardens of Glass',
    demo: [[10,12,'plate:a'],[17,12],[20,12,'act'],[21,12],[22,9],[26,9,'plate:b'],[29,12],[33,12],[34,12,'act'],[37,12],[47,12],[54,12],[59,12,'act'],[60,12,'plate:+'],[61,12,'act']],
    story: 'The Sultana’s gardens bloomed even in drought. Under the curse the fountains stand frozen, and the gardeners carry swords.',
    music: 'lvl5', dark: 0, skyRows: 11,
    palette: {
      wall: '#7d8a5f', wallDark: '#5f6a48', wallLight: '#93a072',
      mortar: '#3d442e', bgWall: '#33402a', bgWallDark: '#273220',
      sky0: '#1a1440', sky1: '#4a2a50', sky2: '#c86a3a',
    },
    hints: [
      { tx: 9, text: 'Timed plates rumble shut — move!' },
      { tx: 38, text: 'The blades below, or the spikes above. Choose your road.' },
    ],
    map: rows(m),
  };
}

// --------------------------------------------------------------- Level 6
function mirrors() {
  const m = grid(56, 18);
  border(m);
  fill(m, 1, 15, 54, 16);            // hall floor
  fill(m, 10, 12, 13, 12);           // plate ledge 1
  fill(m, 16, 12, 16, 12);           // arch over gate D
  fill(m, 20, 12, 22, 12);           // trophy ledge above the arena
  fill(m, 28, 13, 31, 13);           // crawl ceiling
  fill(m, 33, 12, 33, 12);           // arch over gate A
  fill(m, 35, 15, 38, 16, '.');      // mirror pit
  put(m, 35, 15, '----');            // loose bridge
  put(m, 35, 16, '^^^^');
  fill(m, 46, 12, 49, 12);           // plate ledge 2
  fill(m, 50, 12, 50, 12);           // arch over gate F

  put(m, 3, 14, 'S');
  put(m, 12, 11, 'd');
  put(m, 16, 14, 'D');
  put(m, 17, 14, '*');
  put(m, 21, 14, '5');               // the shadow
  put(m, 21, 11, 'O');
  put(m, 26, 14, 'a');
  put(m, 33, 14, 'A');
  put(m, 41, 14, 'q');
  put(m, 42, 14, 'o');
  put(m, 45, 14, '3');
  put(m, 48, 11, 'f');
  put(m, 50, 14, 'F');
  put(m, 52, 14, '+');
  put(m, 53, 14, 'E');

  put(m, 4, 13, 't'); put(m, 18, 13, 't'); put(m, 34, 13, 't');
  put(m, 44, 13, 't'); put(m, 54, 13, 't');
  put(m, 6, 13, 'w'); put(m, 23, 13, 'w'); put(m, 43, 13, 'w');

  return {
    name: 'The Hall of Mirrors',
    demo: [[9,14],[10,11],[12,11,'plate:d'],[13,11],[15,14],[18,14],[21,14],[19,14],[20,11],[21,11,'act'],[24,14],[26,14,'plate:a'],[34,14],[39,14],[42,14,'act'],[45,14],[46,11],[48,11,'plate:f'],[52,14,'plate:+'],[53,14,'act']],
    story: 'Malikh studies everyone who enters. In the mirrored hall Kassim meets the swordsman the sorcerer has been training: himself.',
    music: 'lvl6', dark: 0.25,
    palette: {
      wall: '#6e6e92', wallDark: '#54547a', wallLight: '#8484aa',
      mortar: '#33334f', bgWall: '#241f38', bgWallDark: '#1a1629',
    },
    hints: [
      { tx: 19, text: 'Your shadow knows your blade. Parry what you would parry.' },
      { tx: 34, text: 'The bridge remembers no one. Cross without stopping.' },
    ],
    map: rows(m),
  };
}

// --------------------------------------------------------------- Level 7
function battlements() {
  const m = grid(64, 14);
  border(m);
  fill(m, 1, 11, 20, 12);            // west parapet
  fill(m, 25, 11, 40, 12);           // mid parapet
  fill(m, 41, 8, 44, 12);            // watchtower
  fill(m, 48, 11, 62, 12);           // east parapet
  put(m, 21, 12, '^^^^');            // stakes in the west breach
  put(m, 45, 12, '^^^');             // stakes in the east breach
  fill(m, 7, 10, 7, 10);             // merlons
  fill(m, 15, 10, 15, 10);
  fill(m, 28, 10, 28, 10);
  fill(m, 34, 10, 34, 10);

  put(m, 2, 10, 'S');
  put(m, 11, 10, '2');
  put(m, 18, 10, 'o');
  put(m, 26, 10, '*');
  put(m, 31, 10, '3');
  put(m, 42, 7, 'T');
  put(m, 44, 7, 'O');
  put(m, 49, 10, '*');
  put(m, 50, 10, 'o');
  put(m, 52, 10, 'x');
  put(m, 54, 10, 'x');
  put(m, 57, 10, '3');
  put(m, 59, 10, '+');
  put(m, 61, 10, 'E');

  put(m, 5, 9, 't'); put(m, 19, 9, 't'); put(m, 27, 9, 't'); put(m, 39, 9, 't');

  return {
    name: 'The Battlements',
    demo: [[11,10],[18,10,'act'],[26,10],[31,10],[40,10],[41,7],[42,7,'act'],[44,7,'act'],[48,10,'leap'],[56,10],[59,10,'plate:+'],[61,10,'act']],
    story: 'Above the sleeping city the night wind bites. The wall walk was built for archers; tonight it is a road for one messenger.',
    music: 'lvl7', dark: 0.15, skyRows: 11,
    palette: {
      wall: '#5a5a72', wallDark: '#44445a', wallLight: '#6e6e88',
      mortar: '#2c2c3c', bgWall: '#26243a', bgWallDark: '#1c1a2c',
      sky0: '#0c0a20', sky1: '#241736', sky2: '#5a2a3a',
    },
    hints: [
      { tx: 19, text: 'A running start and a reaching hand cross any gap.' },
      { tx: 40, text: 'Over the watchtower — there is no way around.' },
    ],
    map: rows(m),
  };
}

// --------------------------------------------------------------- Level 8
function sanctum() {
  const m = grid(48, 16);
  border(m);
  fill(m, 1, 13, 46, 14);            // sanctum floor
  fill(m, 20, 10, 20, 10);           // arch over gate D
  // background columns of the arena
  for (const cx of [29, 35, 41]) fill(m, cx, 10, cx, 12, '|');

  put(m, 2, 12, 'S');
  put(m, 4, 12, 'O');
  put(m, 6, 12, 'T');
  put(m, 9, 12, 'x');
  put(m, 12, 12, '^^');
  put(m, 16, 12, '3');
  put(m, 18, 12, 'd');
  put(m, 20, 12, 'D');
  put(m, 23, 12, '4');
  put(m, 26, 12, '*');
  put(m, 30, 12, 'q');
  put(m, 36, 12, '6');               // Malikh — or is it? He flees upward…
  put(m, 42, 12, '+');
  put(m, 44, 12, 'E');

  put(m, 8, 11, 't'); put(m, 15, 11, 't'); put(m, 22, 11, 't');
  put(m, 27, 11, 't'); put(m, 33, 11, 't'); put(m, 39, 11, 't');
  put(m, 45, 11, 't');
  put(m, 32, 6, 'w'); put(m, 38, 6, 'w'); put(m, 44, 6, 'w');

  return {
    name: 'The Hourglass Sanctum',
    demo: [[4,12,'act'],[6,12,'act'],[11,12],[14,12],[18,12,'plate:d'],[22,12],[26,12],[33,12],[38,12],[42,12,'plate:+'],[44,12,'act']],
    story: 'At the top of the citadel the last sand falls. Malikh waits beside his masterpiece. Only one of them will hear it break.',
    music: 'lvl8', dark: 0.25,
    palette: {
      wall: '#6a5a7a', wallDark: '#514362', wallLight: '#7f6e92',
      mortar: '#332944', bgWall: '#2c2138', bgWallDark: '#201830',
    },
    hints: [
      { tx: 30, text: 'Malikh guards the Hourglass. Break his guard — then break the glass.' },
      { tx: 34, text: 'His sand bolts fly straight. Crouch beneath them, or parry.' },
    ],
    map: rows(m),
  };
}

// --------------------------------------------------------- Level 100: finale
function grandSanctum() {
  const m = grid(72, 18);
  border(m);
  fill(m, 1, 15, 70, 16);            // main floor
  // approach gauntlet: one last taste of everything
  fill(m, 8, 13, 11, 13);            // crawl ceiling
  put(m, 15, 14, '^^');
  put(m, 19, 14, 'x');
  fill(m, 23, 15, 25, 16, '.');      // water dip (floor is the bedrock below)
  put(m, 23, 14, '~~~');
  put(m, 23, 15, '~~~');
  put(m, 23, 16, '~~~');
  put(m, 28, 14, 'y');               // key for the last locked door
  put(m, 31, 14, 'd');
  put(m, 33, 14, 'D');
  fill(m, 33, 12, 33, 12);
  put(m, 36, 14, 'K');               // Malikh's own lock
  put(m, 38, 14, '*');
  put(m, 40, 14, 'O');
  put(m, 42, 14, 'T');
  // the arena: rigged ceiling that Malikh brings down at half strength
  for (const bx of [48, 52, 56, 60]) put(m, bx, 10, '!');
  fill(m, 46, 9, 62, 9);             // arena roof the bombs will shatter
  for (const px of [47, 53, 59]) { fill(m, px, 12, px, 14, '|'); }
  put(m, 55, 14, '6');               // MALIKH, at full power
  put(m, 66, 14, 'H');
  put(m, 68, 14, 'o');
  put(m, 5, 13, 't'); put(m, 13, 13, 't'); put(m, 21, 13, 't');
  put(m, 30, 13, 't'); put(m, 39, 13, 't'); put(m, 45, 13, 't');
  put(m, 64, 13, 't'); put(m, 69, 13, 't');
  put(m, 50, 5, 'w'); put(m, 57, 5, 'w'); put(m, 64, 5, 'w');
  put(m, 2, 14, 'S');
  put(m, 4, 14, 'R');

  return {
    name: 'The Hour of the Usurper',
    story: 'One hundred trials. One door left. Malikh has armed the very ceiling of his sanctum — bring him down before he brings it down on you.',
    i18n: { es: {
      name: 'La Hora del Usurpador',
      story: 'Cien pruebas. Una sola puerta queda. Malikh ha minado hasta el techo de su santuario — derríbalo antes de que lo derrumbe sobre ti.',
    } },
    music: 'lvl8', dark: 0.25, bossHp: 8,
    palette: {
      wall: '#6a5a7a', wallDark: '#514362', wallLight: '#7f6e92',
      mortar: '#332944', bgWall: '#2c2138', bgWallDark: '#201830',
    },
    demo: [[6,14],[12,14],[17,14],[21,14],[27,14],[28,14,'act'],[31,14,'plate:d'],[35,14,'act'],[38,14],[40,14,'act'],[42,14,'act'],[46,14],[55,14],[66,14,'act']],
    hints: [
      { tx: 34, text: 'He locked his own door. You carry the answer.' },
      { tx: 46, text: 'The ceiling is rigged. When it falls — keep moving.' },
    ],
    map: rows(m),
  };
}

const HANDCRAFTED = [
  undercroft(),
  cisterns(),
  dungeons(),
  greatStair(),
  gardens(),
  mirrors(),
  battlements(),
  sanctum(),
];

// The 100-level campaign: 8 handcrafted → 91 generated → the grand finale.
import { generateLevel } from './generator.js';

export const LEVELS = (() => {
  const all = [...HANDCRAFTED];
  for (let n = 9; n <= 99; n++) all.push(generateLevel(n));
  all.push(grandSanctum());
  return all;
})();
