# Sprite Sheet Pipeline (AutoSprite / Ludo.ai MCP)

The game renders every character procedurally (articulated skeletons in
`js/game/sprites.js`). Real PNG sprite sheets can replace them **without
touching game code** through two hooks — the procedural figures remain as an
automatic fallback for any sheet or animation that is missing, so partial
drops are safe.

## Connecting the generator (one-time)

AutoSprite ([docs](https://www.autosprite.io/docs/mcp)) — API key from
`autosprite.io → /app/api-keys`:

```bash
claude mcp add autosprite https://www.autosprite.io/api/mcp -t http \
  --header "Authorization: Bearer YOUR_API_KEY"
```

Ludo.ai ([docs](https://ludo.ai/docs/api-mcp)) — API key from `app.ludo.ai`:

```bash
claude mcp add ludo https://mcp.ludo.ai/mcp -t http \
  --header "Authorization: ApiKey YOUR_API_KEY"
```

Restart the session after adding; then ask Claude to generate the roster
below and register the sheets.

## Sheet contract

- One PNG per character. **One row per animation, frames left-to-right**,
  fixed `frameW × frameH` grid, **transparent background**.
- Character **faces RIGHT**; the engine mirrors for left.
- Anchor: **bottom-center** of each frame = the character's feet.
- Frames are blitted at native size (1 frame px = 1 world px), so match the
  in-game sizes below. Art style: SNES-era rotoscoped cinematic platformer,
  dusk desert palette (see `PAL` in `js/config.js`).

Registration (e.g. from `js/main.js`):

```js
import { SpriteSheets } from './game/sprites.js';
SpriteSheets.register('hero', {
  src: 'assets/hero.png', frameW: 64, frameH: 96,
  anims: {
    idle: { row: 0, frames: 6, fps: 8 },
    run:  { row: 1, frames: 8, fps: 14 },
    die:  { row: 2, frames: 6, fps: 10, once: true },  // once = no loop
    // any animation not listed falls back to the procedural skeleton
  },
});
```

## Humanoid roster (sheet id → who)

| id | in-game size (w×h px) | notes |
| --- | --- | --- |
| `hero` | 22×66 body, ~70 px tall drawn | Kassim: white/cream clothes, red sash |
| `recruit` `guard` `elite` `wraith` `shadow` | same build as hero | palettes per tier in `PAL`; wraith is sand-colored, shadow is Kassim's dark mirror |
| `blade` | same build | dual swords, helmet + cape |
| `boss` | same build | Malikh the sorcerer, robed |

Frame suggestion: `frameW 64, frameH 96` (leaves headroom for the sword arc).

Animator names a humanoid sheet can cover (rows are yours to assign):
`idle walk run fightWalk crouch crouchWalk jump runJump fall land swim hang
climb swordIdle strike parry hurt die drink lever cast victory`
— mark `once: true` on `land strike parry hurt die drink lever cast victory`.
Enemies only need: `idle walk run fightWalk swordIdle strike parry hurt die`.

## Beast roster (sheet id `beast-<kind>`)

| id | in-game size | anims (rows) |
| --- | --- | --- |
| `beast-dog` | ~44 long × 42 tall drawn | `idle trot lunge die` |
| `beast-lion` | ~56 × 55 | `idle trot lunge die` |
| `beast-croc` | ~60 × 22 (low, long) | `idle trot lunge die` |

Frame suggestion: dog 64×56, lion 80×64, croc 80×32. Mark `die` as
`once: true`. The beast clock is the gait phase, so `fps` ≈ 10 looks right.

## Workflow once the MCP is connected

1. `create_character` (AutoSprite) or `createImage` + `animateSprite`
   (Ludo.ai) per roster entry — generate ONE reference first, confirm the
   style, then batch the rest against it for consistency.
2. Download sheets into `assets/`, add `SpriteSheets.register(...)` calls.
3. Regression: run the demo AI (`?demo=1`) — sprites are visual-only, so a
   full autopilot run must still complete unchanged.
