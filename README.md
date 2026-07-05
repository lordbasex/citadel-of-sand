# Citadel of Sand

*A complete 100-level cinematic platformer for the browser, in the spirit of the
classic SNES-era Prince of Persia — with original characters, levels, art,
music and mechanics. Built entirely with vanilla HTML/CSS/JavaScript and
canvas: zero dependencies, zero asset files.*

![Level 1 — The Undercroft](screenshots/level-001.jpg)

The usurper-sorcerer **Malikh** has turned the Great Hourglass and cursed the
citadel of Qamar-Zahra: when the last grain falls, every soul in the city
becomes sand. You are **Kassim**, a royal messenger with a stolen key to the
undercroft. Climb one hundred trials of the citadel, gather the relics that
open the way, defeat Malikh at full power beneath his rigged ceiling, and
shatter the Hourglass.

---

## The commission (the original prompt)

This game was built by Claude (Fable 5) from the following request, and grew
through iteration:

> *Create a complete browser-based 2D cinematic platformer game inspired by the
> classic SNES Prince of Persia style, but with original characters, original
> levels, original art direction, and original mechanics so it does not
> directly copy the original game. Research how classic cinematic platformers
> were designed: character movement, animations, sword combat, traps, level
> structure, timing-based jumps, ledge grabbing, climbing, doors, switches,
> enemies, health, checkpoints, and progression. The game must run fully in
> the browser from start to finish. It should feel like a complete game, not
> a small demo.*
>
> *Requirements: a full playable browser game · HTML, CSS, JavaScript and
> canvas · multiple levels · walk, run, jump, crouch, climb, grab ledges,
> fall, take damage, fight with a sword, open doors, activate switches, avoid
> traps, defeat enemies · cinematic animations similar in spirit to classic
> rotoscoped platformers · traps such as spikes, blades, pits, falling
> floors, locked doors, pressure plates and moving hazards · enemies with
> basic AI · a health system · a timer or objective system · level
> transitions · start, pause, game-over and ending screens · sound effects
> and background music · responsive, fun controls · playable from beginning
> to end · original or code-generated sprites structured so real sprite
> sheets can be added later · clean, modular, maintainable code · a README
> explaining how to run the game and how the architecture works.*

Follow-up requests, all delivered:

- a **self-playing Demo Mode** that validates the whole game like a human
  player, with an on-screen **virtual keyboard** showing every key the AI
  presses;
- **language selection** on first launch (English / Español, extensible);
- **emotive, non-repeating music** — a different track per region, plus
  dedicated intro and ending themes;
- traps that **kill enemies exactly like they kill the player** (shove a
  guard onto the spikes!);
- crawl mazes, cross-map lever missions, **time bombs** that collapse the
  ceiling, **item-gated progression with backtracking** between levels,
  collectable powers (magic flute, leap boots) stored in a Minecraft-style
  **satchel**, **swimming** through flooded dungeons with a valve-and-key
  mission, **100 levels**, and a super-finale better than the original.

---

## Features

### The campaign
- **100 levels**: 9 handcrafted landmarks (levels 1–8 and the finale) plus 91
  procedurally assembled levels across seven themed regions — every one of
  them **completed end-to-end by the built-in AI** as proof of playability.
- **Pit-fights every 10th level (10–90)**: a checkpoint, a strength draught,
  and a dual-blade **Blademaster** barring the exit — the campaign's
  recurring minibosses.
- **Guarded arenas and tower climbs**: every level keeps an enemy quota
  paced across its length (no more empty halls), with multi-story ascents,
  optional treasure shelves for explorers, and croc-infested pools in the
  drowned galleries.
- **Fair by construction**: enemies never spawn beside spikes, blades or pit
  edges; every gap has a full-speed runway; timed plates are never farther
  from their gate than an honest sprint.
- **The hourglass economy**: a global countdown that never stops — death
  costs you nothing but the sand that keeps falling — and every completed
  level pours sand back in (longer halls pour more, up to four minutes).
- Full state persistence for **backtracking**: R doors walk you back to
  earlier levels (gates stay open, corpses stay down, taken potions stay
  taken).

### Movement & combat
- Run, careful step (never falls off an edge, crosses spikes safely), jump
  with coyote time and input buffering, crouch and crawl, automatic ledge
  grabs, climb-ups, hang-drops, swimming with an oxygen gauge.
- Sword duels about spacing and timing: strike (with a forward lunge), parry
  in the true window, riposte for a guaranteed hit; enemies do all of it back.
- **Two weapons, swapped like a Minecraft hotbar**: Q (or tap the hotbar
  tile) switches between the sword and the **hunting bow** — arrows are
  scarce, drop over distance, and stick quivering in walls.
- **Shield guard**: hold K with the bronze shield to turn away frontal
  blows — flanks and traps still get through.
- **Traps kill enemies too** — winning a duel by shoving a guard into a pit
  is a legitimate, encouraged, extremely classic tactic.

### Items — the satchel (press I)
| Item | Found | Effect |
| --- | --- | --- |
| ⚔ Sword | Level 1, under the cracked floor | Draws itself near enemies; J strikes, K parries |
| 🏹 Hunting Bow | Level 12 | **Q** switches weapons, J shoots; max 15 arrows |
| ➶ Arrows | Caches every few levels (18, 23, 28…) | +5 arrows for the bow |
| 🛡 Bronze Shield | Level 16 | Hold **K** to block frontal blows |
| 🎵 Magic Flute | Level 35 | **F** charms the nearest enemy for 10 s (25 s recharge) |
| 👢 Leap Boots | Level 20 | Permanently higher and longer jumps; some walls demand them |
| 🗝 Bronze Keys | Hidden in vaults | Open locked doors (E); consumed on use — three of them hide in the level *before* their door |
| 🔧 Valve Key | Water levels | Turns valves (E) to drain entire flooded halls |
| 💪 Strength Draught | Pit-fights & treasure shelves | **2× damage for 10 s** — an on-screen clock counts it down |
| 👻 Shadow Draught | Treasure shelves (17+) | **Invisible for 10 s** — enemies lose you; attacking breaks the veil |

### Traps & missions
Spikes (pop-up, lethal to fall on, safe under careful steps) · chomper blades
on a rhythm · crumbling loose floors that can be knocked from below and crush
whoever is underneath · pressure plates (timed and latching) and portcullis
gates · cross-map **lever missions** · **locked doors** and key hunts with
real backtracking · **flooded halls** to swim or drain via valve missions ·
**time bombs** rigged beside tempting treasure that bring the ceiling down ·
potions: red heals, gold raises max health, blue adds 90 s of sand, green is
poison.

### Enemies — the bestiary
| Enemy | HP | Behavior |
| --- | --- | --- |
| **Recruit** | 2 | Slow decisions, rarely parries — the tutorial duel |
| **Guard** | 3 | Solid spacing, parries a quarter of your strikes |
| **Elite** | 4 | Fast decision clock, parries nearly half of everything |
| **Sand Wraith** | 2×2 | Collapses into a sand pile and **reassembles once** — fell it twice |
| **Shadow** | 4 | Your mirror: the fastest, most parry-happy duelist in the game |
| **War Hound** | 2 | Fast, low, lunges at your legs — no parries, just teeth. Blockable with the shield |
| **Lion** | 4 | A leaping two-heart bite; keep your distance or your shield up |
| **Crocodile** | 3 | Prowls flooded pools and strikes from below the surface |
| **Blademaster** | 6 | Two swords, chained double strikes — the pit-fighter guarding every 10th exit |
| **Malikh** (level 8) | 6 | Teleports when cornered, hurls crouchable sand bolts, summons a wraith — and flees upward when beaten |
| **Malikh, full power** (level 100) | 8 | Everything above, plus he **detonates the rigged arena ceiling** at half strength |

### Presentation
- **Rotoscope-feel animation** written in code: every character is an
  articulated skeleton posed by ~20 keyframed animations (run cycles,
  standing vs. running jumps, hang, climb, en-garde, strike wind-up and
  recovery, parry, swim, deaths…). A documented hook swaps in real PNG
  sprite sheets without touching game code.
- **Generative music engine**: 11 emotive tracks (one per region + title,
  intro, ending) improvised from seeded mood recipes over ~50-second
  harmonic cycles in Persian-flavored scales — long play never loops
  annoyingly. All SFX synthesized with WebAudio.
- Letterboxed cinematic intro and an extended multi-scene ending (the
  usurper scattered, the Hourglass broken, the city celebrating, the crown
  restored, dawn), torch-lit dynamic lighting, parallax skies, particles.
- **Two languages** (English / Español) selected on first launch and
  switchable from the title menu — UI, tutorials, level stories and
  cutscenes are all translated; adding a language is one dictionary block in
  `js/lang.js`.

---

## The 100 levels

**[→ Full level guide with a screenshot, enemy list and objectives for every
level: LEVELS.md](LEVELS.md)**

A taste of the regions:

| | |
| --- | --- |
| ![L5](screenshots/level-005.jpg) | ![L25](screenshots/level-025.jpg) |
| *Level 5 — The Gardens of Glass* | *Level 25 — the first drowned gallery* |
| ![L61](screenshots/level-061.jpg) | ![L100](screenshots/level-100.jpg) |
| *Level 61 — the high ramparts* | *Level 100 — The Hour of the Usurper* |

Progression beats: the **Sword** (1) · first timed gates (2) · the wraith (3)
· the tower climb (4) · timed-gate gauntlets (5) · your **Shadow** (6) · the
battlements (7) · first duel with Malikh (8) · generated regions with rising
difficulty (9–99) · **pit-fight minibosses** every 10th level (10–90) · the
**Hunting Bow** (12) · the **Bronze Shield** (16) · **Leap Boots** (20) ·
water & valve missions with **crocodiles** (25+) · time bombs (30+) · the
**Magic Flute** (35) · key-and-lock backtracking (27, 55, 83) · lions and
blademasters in the deep halls · the grand finale (100).

---

## Running the game

Plain HTML/CSS/JS with ES modules — any static file server works
(`file://` does not).

```bash
cd juego

# recommended (no-cache dev server, also powers dev tooling)
python3 serve.py 8000
# or any static server:
python3 -m http.server 8000
npx serve .
```

Open <http://localhost:8000>, pick a language, and press Enter.

### Controls

| Action | Keys |
| --- | --- |
| Move / run | ← → or A D |
| Careful step (never falls off edges, safe over spikes) | hold Shift |
| Jump / swim stroke | Space (or W / ↑) — run first for a long leap |
| Climb down over an edge / let go of a ledge | ↓ + Space / ↓ |
| Ledge grab | automatic — reach a ledge mid-jump or while falling |
| Crouch / crawl / dive | hold ↓ or S |
| Sword strike / shoot arrow | J or X — the sword draws itself near enemies |
| Parry / shield guard | K or C, just before an enemy strike lands, then riposte — **hold** with the shield to block |
| Switch weapon (sword ⇄ bow) | Q, or tap the hotbar tile |
| Act — potions, doors, levers, valves, the Hourglass | E (doors also ↑) |
| Magic Flute | F |
| Satchel (inventory) | I |
| Pause / Mute | P or Esc / M |

### Gamepad (Windows · macOS · Linux)

Plug in or pair any controller the OS recognizes — **Nintendo Switch Pro**,
Xbox, PlayStation, or generic — and it just works via the browser Gamepad
API (standard mapping, so buttons are by *position*):

| Control | Action |
| --- | --- |
| Left stick / D-pad | move · up = climb/enter · down = crouch/dive |
| Bottom face button | jump / confirm in menus |
| West face button | sword strike |
| East face button | parry |
| North face button | act (potions, doors, levers, valves) |
| LB / LT | careful step |
| RB / RT | magic flute |
| Start / Select | pause / satchel |

Rumble pulses on hits and deaths where the browser supports it.

Notes (per the [MDN Gamepad API guide](https://developer.mozilla.org/en-US/docs/Web/API/Gamepad_API/Using_the_Gamepad_API)):
browsers hide controllers until you **press a button on the pad while the
page is focused** (a privacy measure) — the game then toasts
"🎮 Controller connected" and shows the pad name on the title screen.
Non-standard-mapped pads get a best-effort fallback (start/select on the
last buttons). Some browsers require a **secure context** for gamepads:
`localhost` always qualifies; when playing over the LAN (`http://192.168…`)
prefer Chrome, or serve over HTTPS if your browser withholds the pad.

### Touch (tablets & phones)

On iPads, Android tablets and phones the touch controls are **detected and
enabled automatically** (via the `pointer: coarse` media query, which works
even for iPads in desktop mode). On touch-screen laptops they appear on the
first touch.

**Menus are directly tappable** — tap a menu item to choose it, tap the
level cards and cutscenes to advance them. During gameplay the overlay
shows a **floating virtual joystick** on the left half (it anchors wherever
your thumb lands — drag to move, up to climb, down to crouch or dive) and
on-screen buttons on the right: jump, strike, parry, act, flute, plus
careful-step by the stick and satchel/pause in the corner. Multi-touch
(run + jump + strike simultaneously) is fully supported.

### Demo mode (self-playing AI)

Pick **Demo Mode** on the title screen (or open `?demo=1`) and the game plays
itself with the same virtual keys a person would press: it leaps gaps from
the edge at full speed, climbs, waits out blade rhythms, crawls, swims,
drains valves, pulls levers, unlocks doors (walking back a level for a
missed key), duels every enemy with parry timing, and beats the finale. A
translucent **virtual keyboard** shows each key as it is pressed. During the
intro/ending, Enter advances and Esc skips without leaving the demo; during
gameplay any key hands control back.

Demo mode doubles as the game's end-to-end validation harness: the autopilot
follows per-level waypoint routes (emitted by the level generator itself)
with reactive hazard and combat handling. **Every one of the 100 levels has
been completed unattended by this AI**, including the finale.

### Settings (in the title menu)

Persisted in localStorage:

- **Virtual joystick** — force the touch overlay on any device (it also
  works with the mouse; menus are mouse-clickable everywhere).
- **Show pressed keys** — an on-screen input visualizer during play, ideal
  for streams and gameplay videos: viewers see every key/button you press.
- **Remap controller…** — choose an action, press the desired button on
  your gamepad, done. "Restore defaults" brings back the standard layout.

macOS note: if the browser doesn't see your controller even though the OS
does, grant the browser **Bluetooth permission** (System Settings →
Privacy & Security → Bluetooth) and restart it. A live diagnostics page
ships with the game at `/gamepad-test.html`.

### Debug tools

- `?level=42` — jump straight to level 42 (grants the items the campaign
  would have granted by then)
- `?demo=1` — start the self-playing demo (combines with `?level=N`)
- `?debug=1` — **G** god mode, **N** skip level, hold **Tab** for a
  full-level map view
- `window.game` is exposed in the console; `error.log` receives any uncaught
  browser error with game context when using `serve.py`.

---

## Architecture

```
juego/
├── index.html              canvas + page shell
├── css/style.css           page layout only (the game renders to canvas)
├── serve.py                no-cache dev server (+ error log & screenshot endpoints)
├── LEVELS.md               generated guide: every level, enemies, objectives
├── screenshots/            full-map renders of all 100 levels
└── js/
    ├── main.js             bootstrap, fixed-timestep 60 Hz loop, URL params
    ├── config.js           every tuning constant: physics, combat, water,
    │                       items, palettes, enemy tiers, timer economy
    ├── lang.js             i18n: full EN/ES dictionaries + level/cutscene text
    ├── engine/
    │   ├── input.js        unified input: keyboard, gamepad, touch and the
    │   │                   demo autopilot all feed one edge-detected layer
    │   ├── gamepad.js      Gamepad API polling (Switch Pro / Xbox / PS /
    │   │                   generic on Windows, macOS, Linux) + rumble
    │   ├── touch.js        floating virtual joystick + on-screen buttons
    │   │                   for tablets and phones
    │   ├── audio.js        WebAudio: synthesized SFX + the generative music
    │   │                   engine (11 seeded, non-repeating mood tracks)
    │   └── camera.js       smoothed follow camera, level clamping, shake
    ├── game/
    │   ├── game.js         state machine (lang → title → intro → 100 levels
    │   │                   → ending), hourglass economy, saves, level-state
    │   │                   snapshots for backtracking, lighting, transitions
    │   ├── autopilot.js    demo-mode AI: waypoint navigation, hazard timing,
    │   │                   swimming, missions, duel bot — the validation harness
    │   ├── player.js       player state machine: run/jump/fall/hang/climb/
    │   │                   crouch/swim/fight/drink/exit, items, oxygen, flute
    │   ├── enemies.js      shared duel AI + tier quirks (wraith reassembly,
    │   │                   shadow, boss teleports/bolts/summons/roof-drop),
    │   │                   trap deaths, flute charm
    │   ├── level.js        map parsing, tile collision, gates, plates, levers,
    │   │                   spikes, chompers, loose floors, water, valves,
    │   │                   bombs, locked/return doors, potions, the Hourglass
    │   ├── sprites.js      the code-rotoscope animation system + sheet hook
    │   ├── effects.js      particles (sand, sparks, rubble, bubbles) + flash
    │   ├── cutscenes.js    intro & extended-ending scenes (pure draw functions)
    │   └── ui.js           HUD, hotbar, satchel, oxygen bar, demo keyboard,
    │                       menus, all screens, the letterboxed cutscene player
    └── levels/
        ├── levels.js       the 9 handcrafted levels + campaign assembly
        └── generator.js    chunk-based generator for levels 9–99: fairness
                            rules by construction, difficulty scaling, item
                            plan, themed regions, per-level AI demo routes
```

### The game loop

`main.js` runs a fixed 60 Hz simulation (`game.update(1/60)`) inside a
`requestAnimationFrame` accumulator and renders once per display frame.
Input edges are cleared after every simulation step, so buffered jumps and
parry windows behave identically at any refresh rate.

### The animation system (`sprites.js`)

Characters are articulated figures (head, torso, two 2-segment arms, two
2-segment legs) posed by joint angles; animations are small keyframe sets
interpolated with smoothstep easing — the fluid, weighty "rotoscoped" motion
of the genre, entirely in code. To swap in real sprite sheets later:

```js
import { SpriteSheets } from './js/game/sprites.js';
SpriteSheets.register('hero', {
  src: 'assets/hero.png', frameW: 64, frameH: 80,
  anims: { run: { row: 0, frames: 8, fps: 12 } },
});
```

### The level format

Levels are character grids built programmatically. The legend (see
`game/level.js`): `#` solid · `-` loose floor · `^` spikes · `x` chomper ·
`A–D,F` gates with plates `a–f` (a–c timed, d/f latching) · `g/j` levers for
gates `G/J` · `K` locked door · `y` key · `~` water · `Y` valve · `v` valve
key · `!` bomb · `R` return door · `+`/`E` exit plate/door · `o O q T`
potions · `k m z` sword/flute/boots · `*` checkpoint · `S` start · `1–6`
enemies · `H` the Hourglass.

Movement metrics the layouts are designed around: standing jumps rise ~2.2
tiles; running jumps clear 3-tile gaps (4 with a grab, 5 with boots); walls
up to 3 tiles are climbable (4 with boots); falls beyond 3.4 tiles hurt and
beyond 6.6 kill — for enemies too.

## Saves

Progress autosaves at each level start (level, max health, items, time,
deaths). "Continue" resumes where you stopped; finishing records your best
run on the title screen. Running out of sand offers a retry with a 12:00
budget.
