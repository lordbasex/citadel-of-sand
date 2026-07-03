// Cinematic intro & ending. Each scene: { dur, text, draw(ctx, t, w, h) }.
// Scenes are letterboxed by the cutscene player in ui.js; `t` is seconds
// since the scene started.

import { PAL } from '../config.js';
import { ANIMS, drawFigure } from './sprites.js';

const pose = (name, i = 0) => ANIMS[name].frames[i].p;

function sky(ctx, w, h, top = '#151030', mid = '#3a2145', low = '#b4562e') {
  const g = ctx.createLinearGradient(0, 0, 0, h);
  g.addColorStop(0, top); g.addColorStop(0.62, mid); g.addColorStop(1, low);
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, w, h);
}

function stars(ctx, w, h, t, n = 60) {
  ctx.fillStyle = '#efe6d4';
  for (let i = 0; i < n; i++) {
    const x = ((i * 137.5) % w);
    const y = ((i * 89.7) % (h * 0.55));
    const tw = 0.4 + 0.6 * Math.abs(Math.sin(t * 1.5 + i));
    ctx.globalAlpha = tw * 0.8;
    ctx.fillRect(x, y, 2, 2);
  }
  ctx.globalAlpha = 1;
}

function citadel(ctx, w, h, baseY, color = '#0d0918') {
  ctx.fillStyle = color;
  // walls
  ctx.fillRect(w * 0.1, baseY - 60, w * 0.8, 60);
  // crenellations
  for (let x = w * 0.1; x < w * 0.9; x += 26) ctx.fillRect(x, baseY - 72, 14, 12);
  // towers
  const tower = (cx, tw, th, dome = true) => {
    ctx.fillRect(cx - tw / 2, baseY - th, tw, th);
    if (dome) {
      ctx.beginPath();
      ctx.arc(cx, baseY - th, tw / 2 + 4, Math.PI, 0);
      ctx.fill();
      ctx.fillRect(cx - 1.5, baseY - th - tw / 2 - 16, 3, 14);
    }
  };
  tower(w * 0.22, 46, 150);
  tower(w * 0.5, 60, 230);
  tower(w * 0.78, 46, 170);
  tower(w * 0.35, 30, 110, false);
  tower(w * 0.65, 30, 120, false);
}

function bigHourglass(ctx, x, y, s, t, glow = true) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(s, s);
  if (glow) {
    const g = ctx.createRadialGradient(0, -30, 4, 0, -30, 70);
    g.addColorStop(0, 'rgba(170,80,255,0.35)');
    g.addColorStop(1, 'rgba(170,80,255,0)');
    ctx.fillStyle = g;
    ctx.fillRect(-70, -100, 140, 140);
  }
  ctx.strokeStyle = '#c9963c';
  ctx.lineWidth = 3;
  ctx.strokeRect(-16, -60, 32, 0.1);
  ctx.strokeRect(-16, 0, 32, 0.1);
  ctx.beginPath(); ctx.moveTo(-15, -60); ctx.lineTo(-15, 0); ctx.moveTo(15, -60); ctx.lineTo(15, 0); ctx.stroke();
  ctx.fillStyle = 'rgba(190,220,235,0.2)';
  ctx.beginPath();
  ctx.moveTo(-12, -58); ctx.lineTo(12, -58); ctx.lineTo(2, -30); ctx.lineTo(12, -2); ctx.lineTo(-12, -2); ctx.lineTo(-2, -30);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#e8c880';
  const drain = Math.min(1, t * 0.05);
  ctx.beginPath();
  ctx.moveTo(-9 * (1 - drain) - 1, -54 + 20 * drain);
  ctx.lineTo(9 * (1 - drain) + 1, -54 + 20 * drain);
  ctx.lineTo(1, -32); ctx.lineTo(-1, -32);
  ctx.closePath(); ctx.fill();
  ctx.fillRect(-10, -8, 20, 6);
  ctx.fillRect(-1, -32, 2, 24);
  ctx.restore();
}

export const INTRO = [
  {
    dur: 6.5,
    text: 'Qamar-Zahra, citadel of the dusk. For a hundred years its towers kept the desert’s peace.',
    draw(ctx, t, w, h) {
      sky(ctx, w, h);
      stars(ctx, w, h, t);
      // moon
      ctx.fillStyle = '#efe6d4';
      ctx.beginPath(); ctx.arc(w * 0.78, h * 0.2, 26, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#1a1433';
      ctx.beginPath(); ctx.arc(w * 0.78 + 12, h * 0.2 - 6, 22, 0, Math.PI * 2); ctx.fill();
      citadel(ctx, w, h, h * 0.76);
      // dunes
      ctx.fillStyle = '#1d1224';
      ctx.beginPath();
      ctx.moveTo(0, h);
      ctx.quadraticCurveTo(w * 0.3, h * 0.72, w * 0.55, h * 0.79);
      ctx.quadraticCurveTo(w * 0.8, h * 0.85, w, h * 0.78);
      ctx.lineTo(w, h); ctx.closePath(); ctx.fill();
    },
  },
  {
    dur: 7.5,
    text: 'Then the vizier Malikh seized the throne — and turned the Great Hourglass. When its last grain falls, every soul in the city becomes sand.',
    draw(ctx, t, w, h) {
      // throne hall
      ctx.fillStyle = '#171021';
      ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = '#241831';
      for (let i = 0; i < 6; i++) ctx.fillRect(80 + i * 150, 40, 34, h - 100);
      ctx.fillStyle = '#0f0a17';
      ctx.fillRect(0, h - 178, w, 178);
      bigHourglass(ctx, w * 0.62, h - 198, 2.4, t);
      // Malikh, arms raised
      drawFigure(ctx, w * 0.42, h - 180, pose('cast', 0), {
        pal: PAL.boss, facing: 1, hood: true, cape: true,
      });
      // creeping purple light
      ctx.fillStyle = `rgba(110,50,170,${0.08 + 0.05 * Math.sin(t * 2)})`;
      ctx.fillRect(0, 0, w, h);
    },
  },
  {
    dur: 6.5,
    text: 'Sultana Yasmin refused him her crown. He sealed her above the sanctum, to watch her city die by the hour.',
    draw(ctx, t, w, h) {
      sky(ctx, w, h, '#0d0a1e', '#251536', '#4a2038');
      stars(ctx, w, h, t, 40);
      // tower against the sky
      ctx.fillStyle = '#0d0918';
      ctx.fillRect(w * 0.4, h * 0.18, 180, h);
      ctx.beginPath(); ctx.arc(w * 0.4 + 90, h * 0.18, 94, Math.PI, 0); ctx.fill();
      // lit window with silhouette
      ctx.fillStyle = '#ffb347';
      const wx = w * 0.4 + 55, wy = h * 0.3;
      ctx.beginPath();
      ctx.moveTo(wx, wy + 84);
      ctx.lineTo(wx, wy + 18);
      ctx.quadraticCurveTo(wx + 35, wy - 12, wx + 70, wy + 18);
      ctx.lineTo(wx + 70, wy + 84);
      ctx.closePath(); ctx.fill();
      drawFigure(ctx, wx + 35, wy + 84, pose('idle', 0), {
        pal: { skin: '#120c1c', cloth: '#120c1c', sash: '#120c1c', turban: '#120c1c', blade: '#120c1c' },
        facing: -1,
      });
    },
  },
  {
    dur: 7,
    text: 'You are Kassim — a royal messenger with a stolen key to the undercroft. No army is coming. There is only you… and one hour of sand.',
    draw(ctx, t, w, h) {
      // outside the undercroft grate at night
      sky(ctx, w, h, '#0d0a1e', '#1c1230', '#33203a');
      stars(ctx, w, h, t, 30);
      ctx.fillStyle = '#141019';
      ctx.fillRect(0, h * 0.62, w, h);
      // massive wall
      ctx.fillStyle = '#1e1524';
      ctx.fillRect(w * 0.55, 0, w, h);
      ctx.fillStyle = 'rgba(0,0,0,0.3)';
      for (let y = 0; y < h; y += 34) ctx.fillRect(w * 0.55, y, w * 0.45, 2);
      // grate
      ctx.fillStyle = '#090711';
      ctx.fillRect(w * 0.62, h * 0.52, 90, h * 0.1);
      ctx.strokeStyle = '#3d3a33';
      ctx.lineWidth = 4;
      for (let i = 0; i < 5; i++) {
        ctx.beginPath();
        ctx.moveTo(w * 0.62 + 10 + i * 18, h * 0.52);
        ctx.lineTo(w * 0.62 + 10 + i * 18, h * 0.62);
        ctx.stroke();
      }
      // Kassim crouched, approaching
      drawFigure(ctx, w * 0.45 + Math.min(t * 30, 90), h * 0.62 + 66, pose('crouchWalk', Math.floor(t * 4) % 2 === 0 ? 0 : 2), {
        pal: PAL.hero, facing: 1,
      });
    },
  },
];

export const ENDING = [
  {
    dur: 5.5,
    text: 'The usurper’s shadow scatters like dust before the wind.',
    draw(ctx, t, w, h) {
      ctx.fillStyle = '#171021';
      ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = '#0f0a17';
      ctx.fillRect(0, h - 178, w, 178);
      const fade = Math.max(0, 1 - t * 0.45);
      if (fade > 0) {
        drawFigure(ctx, w * 0.5, h - 180, pose('die', Math.min(3, Math.floor(t * 2))), {
          pal: PAL.boss, facing: 1, hood: true, cape: true, alpha: fade,
        });
      }
      // sand blowing away
      ctx.fillStyle = '#cbb489';
      for (let i = 0; i < 40; i++) {
        const p = (t * 0.4 + i * 0.025) % 1;
        ctx.globalAlpha = (1 - p) * 0.7;
        ctx.fillRect(w * 0.5 + p * w * 0.45 + (i % 7) * 12, h - 198 - (i * 37) % 120 - p * 60, 3, 3);
      }
      ctx.globalAlpha = 1;
    },
  },
  {
    dur: 5.5,
    text: 'One blow. A hundred years of stolen time escape in a single breath.',
    draw(ctx, t, w, h) {
      ctx.fillStyle = '#171021';
      ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = '#0f0a17';
      ctx.fillRect(0, h - 178, w, 178);
      const broken = t > 1.2;
      if (!broken) {
        bigHourglass(ctx, w * 0.6, h - 198, 2.4, 99);
        drawFigure(ctx, w * 0.38, h - 180, pose('strike', Math.min(2, Math.floor(t * 3))), {
          pal: PAL.hero, facing: 1,
        });
      } else {
        drawFigure(ctx, w * 0.38, h - 180, pose('strike', 3), { pal: PAL.hero, facing: 1 });
        // shards + burst
        const bt = t - 1.2;
        ctx.fillStyle = '#e8c880';
        for (let i = 0; i < 50; i++) {
          const a = (i / 50) * Math.PI * 2;
          const r = bt * 260 * (0.5 + (i % 5) / 5);
          ctx.globalAlpha = Math.max(0, 1 - bt * 0.7);
          ctx.fillRect(w * 0.6 + Math.cos(a) * r, h - 258 + Math.sin(a) * r * 0.7, 4, 4);
        }
        ctx.globalAlpha = 1;
        if (bt < 0.35) {
          ctx.fillStyle = `rgba(255,240,200,${1 - bt / 0.35})`;
          ctx.fillRect(0, 0, w, h);
        }
      }
    },
  },
  {
    dur: 6,
    text: 'The sand rises. Stone breathes. The city wakes from its hour of dying.',
    draw(ctx, t, w, h) {
      // dawn breaking
      const k = Math.min(1, t / 5);
      sky(ctx, w, h,
        blend('#151030', '#4a7bb8', k),
        blend('#3a2145', '#e8a25e', k),
        blend('#b4562e', '#ffd9a0', k));
      citadel(ctx, w, h, h * 0.76, blend('#0d0918', '#4a3055', k));
      // rising sand motes
      ctx.fillStyle = '#ffe9c0';
      for (let i = 0; i < 70; i++) {
        const p = (t * 0.25 + i * 0.014) % 1;
        ctx.globalAlpha = Math.sin(p * Math.PI) * 0.8;
        ctx.fillRect((i * 61) % w, h - p * h, 2.5, 2.5);
      }
      ctx.globalAlpha = 1;
      // sun
      ctx.fillStyle = `rgba(255,220,150,${k})`;
      ctx.beginPath(); ctx.arc(w * 0.5, h * 0.9 - k * h * 0.18, 30, 0, Math.PI * 2); ctx.fill();
    },
  },
  {
    dur: 6,
    text: 'The plaza fills before the sun does. A hundred trials, and the city counts every one aloud.',
    draw(ctx, t, w, h) {
      sky(ctx, w, h, '#2a2050', '#8a4a58', '#e8a25e');
      // plaza
      ctx.fillStyle = '#3c2b45';
      ctx.fillRect(0, h * 0.68, w, h);
      // cheering crowd of small figures
      for (let i = 0; i < 14; i++) {
        const cx2 = w * 0.08 + i * w * 0.062;
        const hop = Math.max(0, Math.sin(t * 4 + i * 1.3)) * 8;
        drawFigure(ctx, cx2, h * 0.68 - hop + 66, pose(i % 3 === 0 ? 'victory' : 'idle', i % 2), {
          pal: {
            skin: '#d9a066',
            cloth: ['#7a5a9a', '#5a8a6a', '#9a6a4a', '#4a6a9a'][i % 4],
            sash: '#c9963c', turban: '#e8dcc8', blade: '#fff',
          },
          facing: i % 2 ? 1 : -1, alpha: 0.9,
        });
      }
      // confetti sand
      ctx.fillStyle = '#ffe9c0';
      for (let i = 0; i < 60; i++) {
        const p = (t * 0.3 + i * 0.017) % 1;
        ctx.globalAlpha = 1 - p;
        ctx.fillRect((i * 83) % w, p * h * 0.68, 2.5, 2.5);
      }
      ctx.globalAlpha = 1;
    },
  },
  {
    dur: 6,
    text: 'In the throne hall, Yasmin lifts the crown Malikh never dared to wear — and hands Kassim the first key of the reborn city.',
    draw(ctx, t, w, h) {
      ctx.fillStyle = '#241831';
      ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = '#382548';
      for (let i = 0; i < 6; i++) ctx.fillRect(60 + i * 160, 30, 30, h - 100);
      ctx.fillStyle = '#1a1024';
      ctx.fillRect(0, h - 150, w, 150);
      // shafts of morning light
      ctx.fillStyle = 'rgba(255,220,150,0.08)';
      for (let i = 0; i < 3; i++) {
        ctx.beginPath();
        ctx.moveTo(w * 0.3 + i * 180, 0);
        ctx.lineTo(w * 0.38 + i * 180, h);
        ctx.lineTo(w * 0.5 + i * 180, h);
        ctx.lineTo(w * 0.36 + i * 180, 0);
        ctx.fill();
      }
      drawFigure(ctx, w * 0.44, h - 152, pose('idle', 0), { pal: PAL.hero, facing: 1 });
      drawFigure(ctx, w * 0.56, h - 152, pose('lever', 0), {
        pal: { skin: '#d9a066', cloth: '#b8578a', sash: '#ffd050', turban: '#e8c880', blade: '#fff' },
        facing: -1,
      });
      // the crown, held up, catching the light
      const shine = 0.6 + 0.4 * Math.sin(t * 3);
      ctx.strokeStyle = `rgba(255,215,80,${shine})`;
      ctx.lineWidth = 4;
      ctx.beginPath(); ctx.arc(w * 0.5, h - 240, 14, Math.PI * 0.9, Math.PI * 2.1); ctx.stroke();
      ctx.fillStyle = `rgba(255,215,80,${shine})`;
      for (const dx of [-10, 0, 10]) { ctx.beginPath(); ctx.arc(w * 0.5 + dx, h - 252, 3, 0, Math.PI * 2); ctx.fill(); }
    },
  },
  {
    dur: 7,
    text: 'The Sultana keeps her crown. The messenger keeps his silence. And the desert keeps the story.',
    draw(ctx, t, w, h) {
      sky(ctx, w, h, '#4a7bb8', '#e8a25e', '#ffd9a0');
      // balcony
      ctx.fillStyle = '#5a4165';
      ctx.fillRect(0, h * 0.72, w, h);
      ctx.fillRect(w * 0.12, h * 0.3, 26, h * 0.45);
      ctx.fillRect(w * 0.86, h * 0.3, 26, h * 0.45);
      ctx.fillStyle = '#4a3055';
      for (let x = 0; x < w; x += 40) ctx.fillRect(x, h * 0.7, 24, 10);
      // two figures at the rail
      drawFigure(ctx, w * 0.44, h * 0.72, pose('idle', 0), { pal: PAL.hero, facing: 1 });
      drawFigure(ctx, w * 0.56, h * 0.72, pose('idle', 1), {
        pal: { skin: '#d9a066', cloth: '#b8578a', sash: '#ffd050', turban: '#e8c880', blade: '#fff' },
        facing: -1,
      });
      // doves
      ctx.strokeStyle = '#fff';
      ctx.lineWidth = 2;
      for (let i = 0; i < 3; i++) {
        const bx = w * 0.3 + ((t * 40 + i * 90) % (w * 0.6));
        const by = h * 0.25 + Math.sin(t * 3 + i) * 10 + i * 26;
        const fl = Math.sin(t * 10 + i * 2) * 5;
        ctx.beginPath();
        ctx.moveTo(bx - 7, by - fl); ctx.lineTo(bx, by); ctx.lineTo(bx + 7, by - fl);
        ctx.stroke();
      }
    },
  },
];

function blend(a, b, t) {
  const pa = parseInt(a.slice(1), 16), pb = parseInt(b.slice(1), 16);
  const r = Math.round(((pa >> 16) & 255) * (1 - t) + ((pb >> 16) & 255) * t);
  const g = Math.round(((pa >> 8) & 255) * (1 - t) + ((pb >> 8) & 255) * t);
  const bl = Math.round((pa & 255) * (1 - t) + (pb & 255) * t);
  return `rgb(${r},${g},${bl})`;
}
