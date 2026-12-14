// Emberlight Lake — all artwork is drawn with Canvas paths at runtime.
// Sky, mountains, lake, dock, angler and fish are parametric so the light
// can slide from dawn to night across each day of fishing.

import { W, H, WATER_Y, CASTS_PER_DAY, FISH, GEAR, RARITY, ZONES, SKY } from './data.js';
import { DOCK_X, ANGLER } from './engine.js';

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerp = (a, b, t) => a + (b - a) * t;

function hexRgb(h) {
  if (h[0] === '#') return [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
  return h.match(/\d+/g).slice(0, 3).map(Number);   // already an rgb() string from an earlier mix
}
function mix(a, b, t) {
  const A = hexRgb(a), B = hexRgb(b);
  return `rgb(${A.map((v, i) => Math.round(lerp(v, B[i], t))).join(',')})`;
}
function skyAt(t) {
  let i = 0;
  while (i < SKY.length - 2 && t > SKY[i + 1].t) i++;
  const a = SKY[i], b = SKY[i + 1];
  const f = clamp((t - a.t) / (b.t - a.t), 0, 1);
  const out = {};
  for (const k of Object.keys(a)) if (k !== 't') out[k] = mix(a[k], b[k], f);
  return out;
}

// Deterministic pseudo-random for scenery (stable between frames).
function srnd(n) { const x = Math.sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); }

function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}
function panel(ctx, x, y, w, h, alpha = 0.92) {
  ctx.save();
  ctx.shadowColor = 'rgba(8,20,30,.45)'; ctx.shadowBlur = 26; ctx.shadowOffsetY = 8;
  rr(ctx, x, y, w, h, 18);
  ctx.fillStyle = `rgba(246,240,226,${alpha})`; ctx.fill();
  ctx.restore();
  rr(ctx, x, y, w, h, 18);
  ctx.strokeStyle = 'rgba(120,92,52,.55)'; ctx.lineWidth = 2; ctx.stroke();
}
function text(ctx, s, x, y, { size = 20, color = '#33424f', align = 'left', weight = 600, font = 'system-ui, sans-serif' } = {}) {
  ctx.fillStyle = color;
  ctx.font = `${weight} ${size}px ${font}`;
  ctx.textAlign = align; ctx.textBaseline = 'middle';
  ctx.fillText(s, x, y);
}

// ------------------------------------------------------------------- fish
export function drawFish(ctx, fish, x, y, len, dir = 1, wiggle = 0, alpha = 1) {
  const hgt = len * 0.42;
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(dir, 1);
  ctx.globalAlpha = alpha;
  ctx.rotate(Math.sin(wiggle) * 0.08);
  const [back, belly, accent] = fish.body;
  // tail
  ctx.fillStyle = accent;
  ctx.beginPath();
  const tw = Math.sin(wiggle * 1.7) * len * 0.06;
  ctx.moveTo(-len * 0.42, 0);
  ctx.quadraticCurveTo(-len * 0.62, -hgt * 0.62 + tw, -len * 0.7, -hgt * 0.55 + tw);
  ctx.quadraticCurveTo(-len * 0.6, 0, -len * 0.7, hgt * 0.55 + tw);
  ctx.quadraticCurveTo(-len * 0.62, hgt * 0.62 + tw, -len * 0.42, 0);
  ctx.fill();
  // body
  const g = ctx.createLinearGradient(0, -hgt / 2, 0, hgt / 2);
  g.addColorStop(0, back); g.addColorStop(0.55, mix(back, belly, 0.45)); g.addColorStop(1, belly);
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.moveTo(-len * 0.48, 0);
  ctx.quadraticCurveTo(-len * 0.18, -hgt * 0.58, len * 0.22, -hgt * 0.42);
  ctx.quadraticCurveTo(len * 0.5, -hgt * 0.18, len * 0.52, 0);
  ctx.quadraticCurveTo(len * 0.5, hgt * 0.2, len * 0.2, hgt * 0.44);
  ctx.quadraticCurveTo(-len * 0.2, hgt * 0.58, -len * 0.48, 0);
  ctx.fill();
  // pattern, clipped to body
  ctx.save(); ctx.clip();
  ctx.fillStyle = accent; ctx.strokeStyle = accent;
  if (fish.pattern === 'bands') {
    ctx.globalAlpha = alpha * 0.5;
    for (let i = 0; i < 4; i++) ctx.fillRect(-len * 0.34 + i * len * 0.2, -hgt / 2, len * 0.09, hgt);
  } else if (fish.pattern === 'stripes') {
    ctx.globalAlpha = alpha * 0.55; ctx.lineWidth = Math.max(1.5, len * 0.03);
    for (let i = 0; i < 3; i++) {
      ctx.beginPath();
      ctx.moveTo(-len * 0.4, -hgt * 0.18 + i * hgt * 0.18);
      ctx.quadraticCurveTo(0, -hgt * 0.3 + i * hgt * 0.18, len * 0.48, -hgt * 0.1 + i * hgt * 0.14);
      ctx.stroke();
    }
  } else if (fish.pattern === 'spots') {
    ctx.globalAlpha = alpha * 0.75;
    for (let i = 0; i < 9; i++) {
      const px = -len * 0.36 + srnd(i * 3 + len) * len * 0.72;
      const py = (srnd(i * 7 + len) - 0.5) * hgt * 0.62;
      ctx.beginPath(); ctx.arc(px, py, len * (0.035 + srnd(i) * 0.04), 0, 7); ctx.fill();
    }
  } else if (fish.pattern === 'glow') {
    ctx.globalAlpha = alpha * 0.9;
    ctx.shadowColor = accent; ctx.shadowBlur = len * 0.16;
    for (let i = 0; i < 6; i++) {
      ctx.beginPath();
      ctx.arc(-len * 0.34 + i * len * 0.14, Math.sin(i * 1.9) * hgt * 0.16, len * 0.045, 0, 7);
      ctx.fill();
    }
    ctx.shadowBlur = 0;
  }
  ctx.restore();
  // dorsal + pectoral fins
  ctx.globalAlpha = alpha * 0.85; ctx.fillStyle = accent;
  ctx.beginPath();
  ctx.moveTo(-len * 0.12, -hgt * 0.46);
  ctx.quadraticCurveTo(len * 0.08, -hgt * 0.78, len * 0.26, -hgt * 0.4);
  ctx.quadraticCurveTo(len * 0.05, -hgt * 0.34, -len * 0.12, -hgt * 0.46);
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(len * 0.16, hgt * 0.18);
  ctx.quadraticCurveTo(len * 0.02, hgt * 0.52, -len * 0.1, hgt * 0.4);
  ctx.quadraticCurveTo(len * 0.02, hgt * 0.16, len * 0.16, hgt * 0.18);
  ctx.fill();
  // gill + eye + mouth
  ctx.globalAlpha = alpha;
  ctx.strokeStyle = 'rgba(30,40,50,.35)'; ctx.lineWidth = Math.max(1.2, len * 0.018);
  ctx.beginPath(); ctx.arc(len * 0.3, 0, hgt * 0.34, -1.1, 1.1); ctx.stroke();
  ctx.fillStyle = '#fff';
  ctx.beginPath(); ctx.arc(len * 0.38, -hgt * 0.13, len * 0.055, 0, 7); ctx.fill();
  ctx.fillStyle = '#1d2830';
  ctx.beginPath(); ctx.arc(len * 0.4, -hgt * 0.13, len * 0.032, 0, 7); ctx.fill();
  ctx.strokeStyle = 'rgba(30,40,50,.5)';
  ctx.beginPath(); ctx.arc(len * 0.5, hgt * 0.06, len * 0.045, 0.4, 2.2); ctx.stroke();
  ctx.restore();
}

// ------------------------------------------------------------------- scene
function drawScene(ctx, game) {
  const t = game.dayT();
  const sky = skyAt(t);
  const time = game.time;
  // sky
  const g = ctx.createLinearGradient(0, 0, 0, WATER_Y);
  g.addColorStop(0, sky.top); g.addColorStop(0.62, sky.mid); g.addColorStop(1, sky.low);
  ctx.fillStyle = g; ctx.fillRect(0, 0, W, WATER_Y);
  // stars at night
  if (t > 0.8) {
    ctx.fillStyle = `rgba(255,252,240,${(t - 0.8) * 4})`;
    for (let i = 0; i < 90; i++) {
      const sx = srnd(i * 3.1) * W, sy = srnd(i * 7.7) * 300;
      ctx.globalAlpha = 0.35 + srnd(i) * 0.65;
      ctx.fillRect(sx, sy, 2, 2);
    }
    ctx.globalAlpha = 1;
  }
  // sun / moon on an arc
  const sunA = Math.PI * (0.08 + t * 0.84);
  const sunX = W * 0.5 + Math.cos(Math.PI - sunA) * W * 0.42;
  const sunY = WATER_Y - Math.sin(sunA) * 330 - 26;
  const glow = ctx.createRadialGradient(sunX, sunY, 4, sunX, sunY, 150);
  glow.addColorStop(0, t > 0.86 ? 'rgba(240,238,220,.5)' : 'rgba(255,214,140,.75)');
  glow.addColorStop(1, 'rgba(255,214,140,0)');
  ctx.fillStyle = glow; ctx.fillRect(sunX - 160, sunY - 160, 320, 320);
  ctx.fillStyle = sky.sun;
  ctx.beginPath(); ctx.arc(sunX, sunY, t > 0.86 ? 26 : 34, 0, 7); ctx.fill();
  if (t > 0.86) { ctx.fillStyle = sky.top; ctx.beginPath(); ctx.arc(sunX + 13, sunY - 7, 22, 0, 7); ctx.fill(); }
  // clouds
  ctx.fillStyle = t > 0.8 ? 'rgba(70,84,120,.55)' : 'rgba(255,255,255,.82)';
  for (const c of game.clouds) {
    ctx.save(); ctx.translate(c.x, c.y); ctx.scale(c.s, c.s * 0.62);
    for (const [cx, cy, r] of [[0, 0, 42], [38, 6, 32], [-40, 8, 30], [8, -16, 30]]) {
      ctx.beginPath(); ctx.arc(cx, cy, r, 0, 7); ctx.fill();
    }
    ctx.restore();
  }
  // birds
  if (t < 0.82) {
    ctx.strokeStyle = 'rgba(40,56,72,.75)'; ctx.lineWidth = 2.4; ctx.lineCap = 'round';
    for (const b of game.birds) {
      const f = Math.sin(b.ph) * 6;
      ctx.beginPath();
      ctx.moveTo(b.x - 11, b.y + f); ctx.quadraticCurveTo(b.x - 4, b.y - 4, b.x, b.y);
      ctx.quadraticCurveTo(b.x + 4, b.y - 4, b.x + 11, b.y + f);
      ctx.stroke();
    }
  }
  // far mountains with snow
  const ridge = (base, amp, seed, color) => {
    ctx.fillStyle = color;
    ctx.beginPath(); ctx.moveTo(-20, WATER_Y);
    const peaks = [];
    for (let x = -20; x <= W + 20; x += 90) {
      const y = base - srnd(seed + x) * amp;
      peaks.push([x, y]); ctx.lineTo(x, y);
    }
    ctx.lineTo(W + 20, WATER_Y); ctx.closePath(); ctx.fill();
    return peaks;
  };
  const peaks = ridge(330, 190, 5, sky.hill);
  ctx.fillStyle = t > 0.8 ? 'rgba(220,228,245,.8)' : 'rgba(255,255,255,.92)';
  for (const [x, y] of peaks) {
    if (y > 235) continue;
    ctx.beginPath();
    ctx.moveTo(x - 26, y + 30); ctx.lineTo(x, y); ctx.lineTo(x + 26, y + 30);
    ctx.lineTo(x + 10, y + 22); ctx.lineTo(x, y + 30); ctx.lineTo(x - 12, y + 21);
    ctx.closePath(); ctx.fill();
  }
  ridge(408, 96, 23, sky.hill2);
  // pine shore
  ctx.fillStyle = mix(sky.hill2, '#1e3a30', 0.45);
  ctx.beginPath();
  ctx.moveTo(0, WATER_Y);
  for (let x = 0; x <= W; x += 26) ctx.lineTo(x, WATER_Y - 16 - srnd(x * 1.3) * 30);
  ctx.lineTo(W, WATER_Y); ctx.closePath(); ctx.fill();
  for (let i = 0; i < 46; i++) {
    const x = srnd(i * 9.4) * W, hgt = 34 + srnd(i * 4.2) * 52;
    if (x < 330 && hgt > 60) continue;    // keep the dock view open
    pine(ctx, x, WATER_Y - 6, hgt, mix(sky.hill2, '#16302a', 0.55 + srnd(i) * 0.3));
  }
  // lake body
  const wg = ctx.createLinearGradient(0, WATER_Y, 0, H);
  wg.addColorStop(0, sky.water); wg.addColorStop(0.35, mix(sky.water, sky.deep, 0.55)); wg.addColorStop(1, sky.deep);
  ctx.fillStyle = wg; ctx.fillRect(0, WATER_Y, W, H - WATER_Y);
  // sun glitter path
  ctx.save();
  ctx.globalAlpha = t > 0.86 ? 0.35 : 0.5;
  for (let i = 0; i < 46; i++) {
    const yy = WATER_Y + 8 + i * 7;
    const spread = 16 + i * 4.6;
    const xx = sunX + (srnd(i * 13.7 + Math.floor(time * 2)) - 0.5) * spread * 2;
    ctx.fillStyle = t > 0.86 ? '#e8ecf4' : '#ffe3a8';
    rr(ctx, xx - 14 - i * 0.5, yy, 28 + i, 3, 2); ctx.fill();
  }
  ctx.restore();
  // underwater light rays + floor
  ctx.save();
  ctx.globalAlpha = 0.07 + (1 - t) * 0.05;
  ctx.fillStyle = '#ffffff';
  for (let i = 0; i < 5; i++) {
    const x = 420 + i * 190 + Math.sin(time * 0.24 + i) * 22;
    ctx.beginPath();
    ctx.moveTo(x, WATER_Y); ctx.lineTo(x + 70, WATER_Y); ctx.lineTo(x + 170, H); ctx.lineTo(x + 30, H);
    ctx.closePath(); ctx.fill();
  }
  ctx.restore();
  ctx.fillStyle = mix(sky.deep, '#0e2233', 0.5);
  ctx.beginPath(); ctx.moveTo(0, H);
  for (let x = 0; x <= W; x += 80) ctx.lineTo(x, H - 26 - srnd(x * 2.9) * 34);
  ctx.lineTo(W, H); ctx.closePath(); ctx.fill();
  // weeds & rocks
  for (let i = 0; i < 26; i++) {
    const x = 350 + srnd(i * 6.1) * 900, hgt = 44 + srnd(i * 3.3) * 90;
    ctx.strokeStyle = `rgba(46,110,84,${0.5 + srnd(i) * 0.4})`;
    ctx.lineWidth = 4; ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(x, H - 18);
    ctx.quadraticCurveTo(x + Math.sin(time * 0.9 + i) * 12, H - 18 - hgt * 0.6, x + Math.sin(time * 0.9 + i * 2) * 18, H - 18 - hgt);
    ctx.stroke();
  }
  ctx.fillStyle = 'rgba(30,48,60,.8)';
  for (let i = 0; i < 9; i++) {
    const x = 380 + srnd(i * 11.3) * 860;
    ctx.beginPath(); ctx.ellipse(x, H - 30 - srnd(i) * 16, 26 + srnd(i * 2) * 34, 13 + srnd(i * 5) * 9, 0, 0, 7); ctx.fill();
  }
  // ambient fish shadows
  for (const s of game.shadows) {
    ctx.save();
    ctx.globalAlpha = 0.34;
    ctx.fillStyle = '#10222e';
    ctx.translate(s.x, s.y); ctx.scale(s.dir * s.s, s.s);
    const wag = Math.sin(s.ph) * 7;
    ctx.beginPath();
    ctx.moveTo(-34, 0); ctx.quadraticCurveTo(-8, -15, 26, -7); ctx.quadraticCurveTo(40, 0, 26, 7);
    ctx.quadraticCurveTo(-8, 15, -34, 0); ctx.fill();
    ctx.beginPath();
    ctx.moveTo(-30, 0); ctx.lineTo(-50, -13 + wag); ctx.lineTo(-46, 0); ctx.lineTo(-50, 13 + wag);
    ctx.closePath(); ctx.fill();
    ctx.restore();
  }
  // surface sparkle lines
  ctx.strokeStyle = 'rgba(255,255,255,.35)'; ctx.lineWidth = 2; ctx.lineCap = 'round';
  for (let i = 0; i < 30; i++) {
    const x = (srnd(i * 17.3) * W + time * (9 + srnd(i) * 14)) % (W + 90) - 45;
    const y = WATER_Y + 5 + srnd(i * 5.9) * 66;
    ctx.globalAlpha = 0.16 + srnd(i * 3) * 0.3;
    ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + 22 + srnd(i) * 30, y); ctx.stroke();
  }
  ctx.globalAlpha = 1;
  // ripples
  for (const r of game.ripples) {
    ctx.strokeStyle = `rgba(255,255,255,${0.55 * (1 - r.t / 1.6)})`;
    ctx.lineWidth = 2.4;
    ctx.beginPath(); ctx.ellipse(r.x, r.y + 3, 12 + r.t * 52, 4 + r.t * 13, 0, 0, 7); ctx.stroke();
  }
  // depth-zone markers while aiming, so cast power reads against the water
  if (game.screen === 'play' && (game.phase === 'aim' || game.phase === 'charge') && !game.overlay) {
    ctx.save();
    ctx.setLineDash([5, 7]);
    ctx.strokeStyle = 'rgba(255,255,255,.4)'; ctx.lineWidth = 2;
    for (const zx of [650, 930]) {
      ctx.beginPath(); ctx.moveTo(zx, WATER_Y + 4); ctx.lineTo(zx, WATER_Y + 118); ctx.stroke();
    }
    ctx.setLineDash([]);
    const labels = [[515, 'Shallows'], [790, 'Midwater'], [1055, 'Deep water']];
    for (const [lx, name] of labels) {
      ctx.fillStyle = 'rgba(20,40,56,.42)';
      rr(ctx, lx - 52, WATER_Y + 122, 104, 24, 12); ctx.fill();
      text(ctx, name, lx, WATER_Y + 135, { size: 13.5, color: '#eaf3f8', align: 'center', weight: 700 });
    }
    ctx.restore();
  }
  drawDock(ctx, game, t);
  drawAnglerAndLine(ctx, game, t);
  // splash particles
  ctx.fillStyle = 'rgba(240,250,255,.92)';
  for (const p of game.particles) {
    ctx.globalAlpha = clamp(1 - p.t / p.life, 0, 1);
    ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, 7); ctx.fill();
  }
  ctx.globalAlpha = 1;
  // fireflies at dusk
  if (t > 0.62) {
    for (const f of game.fireflies) {
      const a = (t - 0.62) * 2.4 * (0.35 + 0.65 * Math.abs(Math.sin(time * 1.4 + f.ph)));
      ctx.fillStyle = `rgba(255,226,140,${clamp(a, 0, 0.95)})`;
      ctx.shadowColor = '#ffdf8a'; ctx.shadowBlur = 9;
      ctx.beginPath();
      ctx.arc(f.x + Math.sin(time * 0.6 + f.ph) * 16, f.y + Math.cos(time * 0.8 + f.ph * 2) * 10, 2.4, 0, 7);
      ctx.fill();
    }
    ctx.shadowBlur = 0;
  }
}

function pine(ctx, x, baseY, hgt, color) {
  ctx.fillStyle = '#4a3826';
  ctx.fillRect(x - 2.5, baseY - hgt * 0.16, 5, hgt * 0.16);
  ctx.fillStyle = color;
  for (let i = 0; i < 3; i++) {
    const wdt = hgt * (0.52 - i * 0.13), yy = baseY - hgt * (0.12 + i * 0.27);
    ctx.beginPath();
    ctx.moveTo(x - wdt / 2, yy); ctx.lineTo(x, yy - hgt * 0.42); ctx.lineTo(x + wdt / 2, yy);
    ctx.closePath(); ctx.fill();
  }
}

function drawDock(ctx, game, t) {
  // posts
  ctx.fillStyle = '#5d4630';
  for (const x of [70, 170, 268]) ctx.fillRect(x, WATER_Y - 8, 15, 118);
  ctx.fillStyle = 'rgba(20,36,48,.35)';
  for (const x of [70, 170, 268]) ctx.fillRect(x, WATER_Y + 34, 15, 84);
  // planks
  for (let i = 0; i < 7; i++) {
    const x = 18 + i * 44;
    ctx.fillStyle = i % 2 ? '#8a6a44' : '#96754c';
    rr(ctx, x, WATER_Y - 20, 42, 15, 3); ctx.fill();
    ctx.fillStyle = 'rgba(60,40,20,.5)';
    ctx.fillRect(x + 5, WATER_Y - 13, 3, 3); ctx.fillRect(x + 34, WATER_Y - 13, 3, 3);
  }
  ctx.fillStyle = '#6e5436';
  ctx.fillRect(14, WATER_Y - 6, DOCK_X - 4, 8);
  // lantern post (glows as dusk falls)
  ctx.fillStyle = '#4a3826'; ctx.fillRect(52, WATER_Y - 128, 8, 110);
  ctx.fillRect(52, WATER_Y - 128, 34, 7);
  const lampGlow = clamp((t - 0.45) * 2.2, 0.12, 1);
  const lg = ctx.createRadialGradient(80, WATER_Y - 104, 2, 80, WATER_Y - 104, 74);
  lg.addColorStop(0, `rgba(255,196,96,${0.75 * lampGlow})`);
  lg.addColorStop(1, 'rgba(255,196,96,0)');
  ctx.fillStyle = lg; ctx.fillRect(0, WATER_Y - 185, 165, 165);
  ctx.fillStyle = '#3a2c1c'; rr(ctx, 68, WATER_Y - 122, 24, 34, 5); ctx.fill();
  ctx.fillStyle = `rgba(255,214,130,${0.55 + lampGlow * 0.45})`;
  rr(ctx, 72, WATER_Y - 117, 16, 24, 4); ctx.fill();
  // creel basket with today's fish peeking out
  const bx = 128, by = WATER_Y - 20;
  ctx.fillStyle = '#a87c4a';
  ctx.beginPath();
  ctx.moveTo(bx - 30, by - 34); ctx.lineTo(bx + 30, by - 34); ctx.lineTo(bx + 22, by); ctx.lineTo(bx - 22, by);
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = 'rgba(90,62,30,.65)'; ctx.lineWidth = 2.4;
  for (let i = 0; i < 3; i++) { ctx.beginPath(); ctx.moveTo(bx - 29 + i * 3, by - 26 + i * 9); ctx.lineTo(bx + 29 - i * 3, by - 26 + i * 9); ctx.stroke(); }
  ctx.strokeStyle = '#7d5a34'; ctx.lineWidth = 4;
  ctx.beginPath(); ctx.arc(bx, by - 34, 27, Math.PI, 0); ctx.stroke();
  game.creel.slice(-3).forEach((c, i) => {
    drawFish(ctx, c.fish, bx - 14 + i * 14, by - 40, 40, i % 2 ? -1 : 1, game.time * 3 + i * 2);
  });
  // bucket & spare rod leaning
  ctx.fillStyle = '#7d8a94';
  ctx.beginPath(); ctx.moveTo(196, by - 26); ctx.lineTo(228, by - 26); ctx.lineTo(223, by); ctx.lineTo(201, by); ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#aebac2'; ctx.fillRect(196, by - 29, 32, 5);
}

function rodPose(game) {
  // returns {handX, handY, tipX, tipY, bend}
  const hx = ANGLER.x + 26, hy = ANGLER.y - 78;
  let ang = -0.72, len = 168, bend = 0;
  if (game.phase === 'charge') { ang = -0.72 - game.power * 0.85; bend = game.power * 26; }
  else if (game.phase === 'flight') { ang = -0.35; bend = 8; }
  else if (game.phase === 'wait' || game.phase === 'bite') { ang = -0.62; bend = 5; }
  else if (game.phase === 'reel' && game.reel) { ang = -0.95; bend = 14 + game.reel.tension * 44; }
  return { hx, hy, tipX: hx + Math.cos(ang) * len, tipY: hy + Math.sin(ang) * len, bend, ang };
}

function drawAnglerAndLine(ctx, game, t) {
  const { x, y } = ANGLER;   // feet
  const bob = Math.sin(game.time * 1.7) * 1.6;
  const lean = game.phase === 'charge' ? -game.power * 7 : game.phase === 'reel' ? 5 : 0;
  ctx.save();
  ctx.translate(x + lean, y + bob);
  // shadow
  ctx.fillStyle = 'rgba(30,30,30,.22)';
  ctx.beginPath(); ctx.ellipse(4, 4, 34, 7, 0, 0, 7); ctx.fill();
  // legs + boots
  ctx.fillStyle = '#4e5d6e';
  rr(ctx, -15, -52, 13, 44, 5); ctx.fill();
  rr(ctx, 4, -52, 13, 44, 5); ctx.fill();
  ctx.fillStyle = '#37424e';
  rr(ctx, -18, -11, 19, 11, 4); ctx.fill();
  rr(ctx, 2, -11, 19, 11, 4); ctx.fill();
  // coat
  const coat = ctx.createLinearGradient(0, -118, 0, -46);
  coat.addColorStop(0, '#d97b4a'); coat.addColorStop(1, '#b85a32');
  ctx.fillStyle = coat;
  ctx.beginPath();
  ctx.moveTo(-21, -48); ctx.quadraticCurveTo(-25, -104, -12, -116);
  ctx.lineTo(15, -116); ctx.quadraticCurveTo(26, -100, 22, -48);
  ctx.quadraticCurveTo(0, -40, -21, -48); ctx.fill();
  ctx.fillStyle = '#f2d492'; ctx.fillRect(-3, -114, 6, 62);   // placket
  ctx.fillStyle = '#8a4a28';
  for (let i = 0; i < 3; i++) { ctx.beginPath(); ctx.arc(0, -100 + i * 18, 2.6, 0, 7); ctx.fill(); }
  // scarf
  ctx.fillStyle = '#3e7d8c';
  rr(ctx, -14, -124, 30, 13, 6); ctx.fill();
  ctx.beginPath(); ctx.moveTo(10, -114); ctx.lineTo(22, -114); ctx.lineTo(17, -82); ctx.lineTo(7, -86); ctx.closePath(); ctx.fill();
  // head
  ctx.fillStyle = '#f2c49b';
  ctx.beginPath(); ctx.arc(2, -140, 21, 0, 7); ctx.fill();
  ctx.fillStyle = 'rgba(232,130,110,.55)';
  ctx.beginPath(); ctx.arc(15, -133, 5.5, 0, 7); ctx.fill();
  ctx.fillStyle = '#2c343c';
  ctx.beginPath(); ctx.arc(13, -142, 2.7, 0, 7); ctx.fill();
  ctx.strokeStyle = '#2c343c'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.arc(14, -132, 5, 0.3, 1.7); ctx.stroke();
  // wide hat
  ctx.fillStyle = '#e3b95e';
  ctx.beginPath(); ctx.ellipse(1, -154, 35, 9, -0.06, 0, 7); ctx.fill();
  ctx.beginPath(); ctx.arc(1, -154, 19, Math.PI, 0); ctx.fill();
  ctx.fillStyle = '#b3542e'; ctx.fillRect(-18, -160, 38, 7);
  // back arm
  ctx.strokeStyle = '#c96a3e'; ctx.lineWidth = 12; ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(-12, -104); ctx.quadraticCurveTo(-24, -80, -16, -58); ctx.stroke();
  ctx.fillStyle = '#f2c49b'; ctx.beginPath(); ctx.arc(-16, -56, 6.5, 0, 7); ctx.fill();
  ctx.restore();

  // rod + front arm (world space so the tip can aim at the line)
  const pose = rodPose(game);
  ctx.strokeStyle = '#c96a3e'; ctx.lineWidth = 12; ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(x + 12 + lean, y - 102 + bob);
  ctx.quadraticCurveTo(x + 30, y - 92, pose.hx, pose.hy);
  ctx.stroke();
  ctx.fillStyle = '#f2c49b';
  ctx.beginPath(); ctx.arc(pose.hx, pose.hy, 7, 0, 7); ctx.fill();
  // rod blank with bend toward the water
  const mx = (pose.hx + pose.tipX) / 2, my = (pose.hy + pose.tipY) / 2 + pose.bend;
  ctx.strokeStyle = '#6e4f2e'; ctx.lineWidth = 5;
  ctx.beginPath(); ctx.moveTo(pose.hx - 16, pose.hy + 10);
  ctx.quadraticCurveTo(mx, my, pose.tipX, pose.tipY + pose.bend * 0.55); ctx.stroke();
  ctx.strokeStyle = '#8a6a44'; ctx.lineWidth = 2.6;
  ctx.beginPath(); ctx.moveTo(pose.hx, pose.hy);
  ctx.quadraticCurveTo(mx, my, pose.tipX, pose.tipY + pose.bend * 0.55); ctx.stroke();
  const tipX = pose.tipX, tipY = pose.tipY + pose.bend * 0.55;
  // reel spool
  ctx.fillStyle = '#3c4a56';
  ctx.beginPath(); ctx.arc(pose.hx + 4, pose.hy + 13, 8, 0, 7); ctx.fill();
  ctx.fillStyle = '#c8d4dc';
  ctx.beginPath(); ctx.arc(pose.hx + 4, pose.hy + 13, 3.4, 0, 7); ctx.fill();

  // line + bobber + hooked fish
  const b = game.bobber;
  ctx.strokeStyle = 'rgba(245,248,250,.85)'; ctx.lineWidth = 1.6;
  if (game.phase === 'aim' || game.phase === 'charge') {
    const sway = Math.sin(game.time * 2.2) * 5;
    ctx.beginPath(); ctx.moveTo(tipX, tipY);
    ctx.quadraticCurveTo(tipX + 16, tipY + 66, tipX + 8 + sway, tipY + 118); ctx.stroke();
    drawBobber(ctx, tipX + 8 + sway, tipY + 126, game);
  } else if (b) {
    let ex = b.x, ey = b.y;
    if (game.phase === 'wait' || game.phase === 'bite') {
      const dip = game.phase === 'bite' ? 13 + Math.sin(game.time * 26) * 3
        : (game.pending && game.pending.dip > 0 ? 6 : Math.sin(game.time * 2.4) * 2.4);
      ey = WATER_Y + dip;
      ex = b.x + Math.sin(game.time * 1.3) * 3;
    }
    if (game.phase === 'reel' && game.reel) { ex = game.reel.fishX; ey = game.reel.fishY - 8; }
    const sag = game.phase === 'reel' ? 6 : 42;
    ctx.beginPath(); ctx.moveTo(tipX, tipY);
    ctx.quadraticCurveTo((tipX + ex) / 2, Math.max(tipY, ey) + sag - Math.abs(ex - tipX) * 0.04, ex, ey);
    ctx.stroke();
    if (game.phase !== 'reel') drawBobber(ctx, ex, ey, game);
    if (game.phase === 'bite') {
      // exclamation marker
      const pulse = 1 + Math.sin(game.time * 14) * 0.14;
      ctx.save(); ctx.translate(ex, ey - 52); ctx.scale(pulse, pulse);
      ctx.fillStyle = '#e2483d';
      ctx.beginPath(); ctx.arc(0, 0, 17, 0, 7); ctx.fill();
      ctx.strokeStyle = '#fff'; ctx.lineWidth = 3; ctx.stroke();
      text(ctx, '!', 0, 1, { size: 26, color: '#fff', align: 'center', weight: 900 });
      ctx.restore();
    }
  }
  if (game.phase === 'reel' && game.reel) {
    const r = game.reel;
    const len = clamp(56 + r.kg * 15, 62, 168);
    drawFish(ctx, r.fish, r.fishX, r.fishY, len, -1, r.thrash);
  }
}

function drawBobber(ctx, x, y, game) {
  const tier = game.save.owned.bobber;
  if (tier >= 3) {
    const g = ctx.createRadialGradient(x, y, 1, x, y, 30);
    g.addColorStop(0, 'rgba(255,220,130,.8)'); g.addColorStop(1, 'rgba(255,220,130,0)');
    ctx.fillStyle = g; ctx.fillRect(x - 32, y - 32, 64, 64);
  }
  ctx.fillStyle = '#e2483d';
  ctx.beginPath(); ctx.arc(x, y, 8, Math.PI, 0); ctx.fill();
  ctx.fillStyle = '#f6f0e2';
  ctx.beginPath(); ctx.arc(x, y, 8, 0, Math.PI); ctx.fill();
  ctx.strokeStyle = 'rgba(60,50,40,.5)'; ctx.lineWidth = 1.4;
  ctx.beginPath(); ctx.arc(x, y, 8, 0, 7); ctx.stroke();
  ctx.strokeStyle = '#3c4a56'; ctx.lineWidth = 2.4;
  ctx.beginPath(); ctx.moveTo(x, y - 8); ctx.lineTo(x, y - 17); ctx.stroke();
  ctx.fillStyle = tier >= 2 ? '#f2c14e' : '#e2483d';
  ctx.beginPath(); ctx.arc(x, y - 19, 3.6, 0, 7); ctx.fill();
}

// ------------------------------------------------------------------- HUD
function button(ctx, game, id, x, y, w, h, label, { fill = 'rgba(38,56,72,.82)', color = '#f2ead8', size = 17, disabled = false } = {}) {
  const hov = game.hover === id && !disabled;
  rr(ctx, x, y, w, h, 11);
  ctx.fillStyle = disabled ? 'rgba(90,100,108,.55)' : hov ? 'rgba(64,92,112,.95)' : fill;
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,240,200,.35)'; ctx.lineWidth = 1.6; ctx.stroke();
  text(ctx, label, x + w / 2, y + h / 2 + 1, { size, color: disabled ? '#c9cfd2' : color, align: 'center', weight: 700 });
  if (!disabled) game.buttons.push({ id, x, y, w, h });
}

function drawHUD(ctx, game) {
  // top bar
  ctx.fillStyle = 'rgba(22,36,50,.72)';
  rr(ctx, 14, 12, W - 28, 54, 14); ctx.fill();
  ctx.strokeStyle = 'rgba(255,240,200,.22)'; ctx.lineWidth = 1.4; ctx.stroke();
  text(ctx, `☀ Day ${game.save.day}`, 34, 40, { size: 21, color: '#ffe9b8', weight: 800 });
  // cast pips
  for (let i = 0; i < CASTS_PER_DAY; i++) {
    const x = 168 + i * 21;
    ctx.fillStyle = i < game.castsLeft ? '#f2c14e' : 'rgba(255,255,255,.22)';
    ctx.beginPath(); ctx.arc(x, 39, 6.5, 0, 7); ctx.fill();
    ctx.fillStyle = i < game.castsLeft ? '#e2483d' : 'rgba(255,255,255,.3)';
    ctx.beginPath(); ctx.arc(x, 36.5, 6.5, Math.PI, 0); ctx.fill();
  }
  text(ctx, `casts ${game.castsLeft}/${CASTS_PER_DAY}`, 168 + CASTS_PER_DAY * 21 + 8, 40, { size: 16, color: '#cfdde6', weight: 600 });
  text(ctx, `🪙 ${game.save.coins}`, 640, 40, { size: 21, color: '#ffd977', align: 'center', weight: 800 });
  text(ctx, `🧺 creel ${game.creel.length} fish · ${game.creelValue()}c`, 800, 40, { size: 17, color: '#cfdde6', align: 'center' });
  text(ctx, `🐟 dex ${game.dexCount()}/${FISH.length}`, 972, 40, { size: 17, color: '#cfdde6', align: 'center' });
  const inPlay = game.screen === 'play' && !game.overlay;
  button(ctx, game, 'dex', 1052, 21, 62, 36, 'Dex', { size: 16, disabled: !inPlay });
  button(ctx, game, 'shop', 1120, 21, 66, 36, 'Shop', { size: 16, disabled: !inPlay });
  button(ctx, game, 'pause', 1192, 21, 62, 36, '❚❚', { size: 15, disabled: !inPlay });

  // context hint at bottom
  if (game.screen === 'play' && !game.overlay) {
    const hints = {
      aim: 'Hold SPACE / press & hold to charge your cast — farther water, bigger fish',
      charge: 'Release to cast!',
      flight: '…',
      wait: 'Watch the bobber… strike when it plunges!',
      bite: 'NOW! Press SPACE / tap to hook!',
      reel: 'Hold to reel · release to ease tension — red snaps, slack loses the fish',
    };
    ctx.fillStyle = 'rgba(22,36,50,.66)';
    rr(ctx, W / 2 - 360, H - 52, 720, 38, 12); ctx.fill();
    text(ctx, hints[game.phase] || '', W / 2, H - 32, { size: 17, color: '#f2ead8', align: 'center', weight: 600 });
  }
  // power meter
  if (game.phase === 'charge') {
    const x = W / 2 - 230, y = H - 118, w = 460;
    panel(ctx, x - 16, y - 34, w + 32, 74, 0.9);
    text(ctx, 'CAST POWER', x, y - 16, { size: 14, color: '#7d6a4a', weight: 800 });
    const zoneX = [0, 0.42, 0.74, 1];
    const zoneC = ['#8fc7a8', '#5da8c9', '#3d6d9e'];
    for (let i = 0; i < 3; i++) {
      ctx.fillStyle = zoneC[i];
      rr(ctx, x + zoneX[i] * w, y, (zoneX[i + 1] - zoneX[i]) * w - 3, 20, 6); ctx.fill();
      text(ctx, ZONES[i].name, x + (zoneX[i] + zoneX[i + 1]) / 2 * w, y + 32, { size: 13, color: '#5a6a76', align: 'center', weight: 700 });
    }
    const px = x + game.power * w;
    ctx.fillStyle = '#e2483d';
    ctx.beginPath(); ctx.moveTo(px, y - 7); ctx.lineTo(px - 8, y - 19); ctx.lineTo(px + 8, y - 19); ctx.closePath(); ctx.fill();
    ctx.fillRect(px - 2, y - 4, 4, 28);
  }
  // tension meter
  if (game.phase === 'reel' && game.reel) {
    const r = game.reel;
    const x = W / 2 - 260, y = 92, w = 520;
    panel(ctx, x - 18, y - 16, w + 36, 108, 0.92);
    text(ctx, `${r.fish.name} · ${r.kg.toFixed(2)} kg`, x, y + 2, { size: 17, color: '#33424f', weight: 800 });
    text(ctx, `worth ${r.value}c`, x + w, y + 2, { size: 15, color: '#a87c2e', align: 'right', weight: 800 });
    // progress
    ctx.fillStyle = '#ddd2ba'; rr(ctx, x, y + 16, w, 13, 6); ctx.fill();
    ctx.fillStyle = '#58a86e'; rr(ctx, x, y + 16, w * r.progress, 13, 6); ctx.fill();
    text(ctx, 'reeling in', x + w / 2, y + 23, { size: 11.5, color: '#3c5a44', align: 'center', weight: 800 });
    // tension track with safe zone
    const ty = y + 40;
    const grad = ctx.createLinearGradient(x, 0, x + w, 0);
    grad.addColorStop(0, '#7db8d9'); grad.addColorStop(0.18, '#8fd08c');
    grad.addColorStop(0.72, '#f2c14e'); grad.addColorStop(0.88, '#e2483d'); grad.addColorStop(1, '#b02a20');
    ctx.fillStyle = grad; rr(ctx, x, ty, w, 16, 7); ctx.fill();
    ctx.strokeStyle = 'rgba(90,70,40,.5)'; ctx.lineWidth = 1.6; rr(ctx, x, ty, w, 16, 7); ctx.stroke();
    const tx = x + clamp(r.tension, 0, 1) * w;
    ctx.fillStyle = '#26313c';
    ctx.beginPath(); ctx.moveTo(tx, ty - 3); ctx.lineTo(tx - 8, ty - 15); ctx.lineTo(tx + 8, ty - 15); ctx.closePath(); ctx.fill();
    ctx.fillRect(tx - 2.5, ty - 2, 5, 20);
    text(ctx, 'slack = escape', x + 4, ty + 30, { size: 12.5, color: '#5a7d94', weight: 700 });
    text(ctx, 'LINE TENSION', x + w / 2, ty + 30, { size: 12.5, color: '#7d6a4a', align: 'center', weight: 800 });
    text(ctx, 'red = snap!', x + w - 4, ty + 30, { size: 12.5, color: '#c03a2e', align: 'right', weight: 700 });
    if (r.snapMeter > 0.03) { ctx.fillStyle = 'rgba(226,72,61,.92)'; rr(ctx, x, ty + 42, w * r.snapMeter, 6, 3); ctx.fill(); }
    if (r.slackMeter > 0.03) { ctx.fillStyle = 'rgba(90,140,190,.92)'; rr(ctx, x, ty + 42, w * r.slackMeter, 6, 3); ctx.fill(); }
  }
  // banner
  if (game.banner) {
    const b = game.banner;
    const a = b.t < 0.25 ? b.t / 0.25 : b.t > 2.9 ? clamp((3.4 - b.t) / 0.5, 0, 1) : 1;
    ctx.save(); ctx.globalAlpha = a;
    ctx.fillStyle = 'rgba(22,36,50,.78)';
    const wdt = Math.max(430, b.text.length * 15.5);
    rr(ctx, W / 2 - wdt / 2, 196, wdt, b.sub ? 76 : 54, 14); ctx.fill();
    text(ctx, b.text, W / 2, b.sub ? 220 : 223, { size: 27, color: b.color, align: 'center', weight: 800 });
    if (b.sub) text(ctx, b.sub, W / 2, 250, { size: 16, color: '#e6eef4', align: 'center', weight: 600 });
    ctx.restore();
  }
}

// ------------------------------------------------------------------- screens
function drawTitle(ctx, game) {
  ctx.fillStyle = 'rgba(16,28,42,.34)';
  ctx.fillRect(0, 0, W, H);
  const cx = W / 2;
  text(ctx, 'EMBERLIGHT LAKE', cx, 168, { size: 76, color: '#fff6e0', align: 'center', weight: 800, font: 'Georgia, "Times New Roman", serif' });
  text(ctx, 'a cozy fishing day · dawn to nightfall, ten casts, one creel', cx, 222, { size: 21, color: '#ffe9b8', align: 'center', weight: 600 });
  drawFish(ctx, FISH[11], cx - 492, 150, 104, 1, game.time * 4);
  drawFish(ctx, FISH[7], cx + 492, 150, 96, -1, game.time * 4 + 2);
  const s = game.save;
  if (s.totalCaught > 0)
    text(ctx, `Day ${s.day} · ${s.totalCaught} fish caught · dex ${game.dexCount()}/${FISH.length} · best day ${s.bestDay}c`, cx, 262, { size: 17, color: '#d8e6ee', align: 'center' });
  button(ctx, game, 'start', cx - 150, 300, 300, 62, '🎣  Start fishing', { size: 24, fill: 'rgba(184,90,50,.94)' });
  button(ctx, game, 'help', cx - 150, 378, 144, 48, 'How to play', { size: 18 });
  button(ctx, game, 'mute', cx + 6, 378, 144, 48, s.muted ? '🔇 Sound off' : '🔊 Sound on', { size: 18 });
  text(ctx, 'SPACE / click / tap — charge, cast, hook, reel    ·    B dex · S shop · L log · Esc pause · M mute', cx, 478, { size: 16.5, color: '#e6eef4', align: 'center' });
  text(ctx, 'Fill the dex with all 14 species — the legendary ones bite at dusk, in deep water.', cx, 508, { size: 16.5, color: '#cfe0ea', align: 'center' });
}

function overlayDim(ctx) { ctx.fillStyle = 'rgba(14,26,38,.55)'; ctx.fillRect(0, 0, W, H); }

function drawHelp(ctx, game) {
  overlayDim(ctx);
  const x = W / 2 - 400, y = 92, w = 800, h = 616;
  panel(ctx, x, y, w, h);
  text(ctx, 'How to fish Emberlight Lake', W / 2, y + 44, { size: 32, color: '#33424f', align: 'center', weight: 800, font: 'Georgia, serif' });
  const lines = [
    ['1 · Cast', 'Hold SPACE (or press & hold) to charge, release to cast.'],
    ['', 'Shallows are gentle; deep water hides the big, rare fish.'],
    ['2 · Wait', 'Nibbles ripple the bobber. When it plunges with a red “!”,'],
    ['', 'strike at once — better bobbers give you more time.'],
    ['3 · Reel', 'Hold to reel in, release to ease off. Tension in the red'],
    ['', 'snaps the line; a slack line lets the fish slip away.'],
    ['4 · Sell & upgrade', 'Fish land in your creel. Sell them in the shop, then'],
    ['', 'upgrade rod, line, bait and bobber to chase legends.'],
    ['The day', 'Ten casts from dawn to nightfall. Dusk wakes the rare'],
    ['', 'species. At night you settle the creel and sleep.'],
    ['Keys', 'SPACE action · B dex · S shop · L log · Esc/P pause · M mute'],
    ['', 'Mouse and touch work everywhere the keyboard does.'],
  ];
  lines.forEach(([a, b], i) => {
    const yy = y + 104 + i * 34;
    if (a) text(ctx, a, x + 56, yy, { size: 19, color: '#b3542e', weight: 800 });
    text(ctx, b, x + 268, yy, { size: 19, color: '#42525f' });
  });
  button(ctx, game, 'close', W / 2 - 110, y + h - 72, 220, 50, 'Back to the lake', { size: 19, fill: 'rgba(184,90,50,.94)' });
}

function drawCatch(ctx, game) {
  const c = game.lastCatch;
  if (!c) return;
  overlayDim(ctx);
  const w = 560, h = 430, x = W / 2 - w / 2, y = 150;
  panel(ctx, x, y, w, h);
  const rar = RARITY[c.fish.rarity];
  text(ctx, c.isNew ? '★ New species for the dex! ★' : 'You caught…', W / 2, y + 42, { size: 21, color: c.isNew ? '#b8860b' : '#7d6a4a', align: 'center', weight: 800 });
  // water disc behind fish
  const g = ctx.createRadialGradient(W / 2, y + 150, 10, W / 2, y + 150, 150);
  g.addColorStop(0, '#bfe0ea'); g.addColorStop(1, '#6da8c4');
  ctx.fillStyle = g;
  ctx.beginPath(); ctx.ellipse(W / 2, y + 152, 218, 86, 0, 0, 7); ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,.7)'; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.ellipse(W / 2, y + 152, 218, 86, 0, 0, 7); ctx.stroke();
  const len = clamp(150 + c.kg * 22, 170, 330);
  drawFish(ctx, c.fish, W / 2, y + 152, len, 1, game.time * 5);
  text(ctx, c.fish.name, W / 2, y + 272, { size: 36, color: '#2c3e4c', align: 'center', weight: 800, font: 'Georgia, serif' });
  text(ctx, `${rar.star} ${rar.name}`, W / 2, y + 304, { size: 18, color: c.fish.rarity >= 2 ? '#a87c2e' : '#6d7d88', align: 'center', weight: 800 });
  text(ctx, `“${c.fish.note}”`, W / 2, y + 334, { size: 16.5, color: '#6d7d88', align: 'center', weight: 500, font: 'italic Georgia, serif' });
  text(ctx, `${c.kg.toFixed(2)} kg`, x + 120, y + 376, { size: 24, color: '#33424f', align: 'center', weight: 800 });
  text(ctx, `🪙 ${c.value} coins`, x + w - 120, y + 376, { size: 24, color: '#a87c2e', align: 'center', weight: 800 });
  text(ctx, `creel: ${game.creel.length} fish · ${game.creelValue()}c   ·   casts left ${game.castsLeft}`, W / 2, y + 404, { size: 15.5, color: '#7d8a94', align: 'center' });
  button(ctx, game, 'close', W / 2 - 130, y + h + 18, 260, 54, game.castsLeft > 0 ? 'Keep fishing →' : 'See the day’s log →', { size: 20, fill: 'rgba(184,90,50,.94)' });
}

function drawDex(ctx, game) {
  overlayDim(ctx);
  const x = 90, y = 84, w = W - 180, h = 632;
  panel(ctx, x, y, w, h);
  text(ctx, `Species Dex — ${game.dexCount()} / ${FISH.length} discovered`, W / 2, y + 40, { size: 30, color: '#33424f', align: 'center', weight: 800, font: 'Georgia, serif' });
  const cols = 4, cw = (w - 64) / cols, ch = 128;
  FISH.forEach((fish, i) => {
    const cx0 = x + 32 + (i % cols) * cw, cy0 = y + 72 + Math.floor(i / cols) * (ch + 8);
    const rec = game.save.dex[fish.id];
    rr(ctx, cx0, cy0, cw - 12, ch, 12);
    ctx.fillStyle = rec ? 'rgba(255,252,244,.95)' : 'rgba(210,204,188,.6)'; ctx.fill();
    ctx.strokeStyle = rec && fish.rarity >= 2 ? '#d9a83e' : 'rgba(140,120,84,.4)';
    ctx.lineWidth = rec && fish.rarity >= 2 ? 2.4 : 1.4; ctx.stroke();
    if (rec) {
      drawFish(ctx, fish, cx0 + (cw - 12) / 2, cy0 + 40, 118, 1, game.time * 3 + i);
      text(ctx, fish.name, cx0 + (cw - 12) / 2, cy0 + 80, { size: 16.5, color: '#2c3e4c', align: 'center', weight: 800 });
      text(ctx, `${RARITY[fish.rarity].star} ${RARITY[fish.rarity].name} · ${fish.zones.map(z => ZONES[z].name).join('/')}`, cx0 + (cw - 12) / 2, cy0 + 100, { size: 12.5, color: '#7d8a94', align: 'center' });
      text(ctx, `caught ×${rec.count} · best ${rec.bestKg.toFixed(2)} kg`, cx0 + (cw - 12) / 2, cy0 + 117, { size: 12.5, color: '#a87c2e', align: 'center', weight: 700 });
    } else {
      ctx.save(); ctx.globalAlpha = 0.28; ctx.filter = 'grayscale(1) brightness(.45)';
      drawFish(ctx, fish, cx0 + (cw - 12) / 2, cy0 + 40, 118, 1, 0);
      ctx.restore();
      text(ctx, '? ? ?', cx0 + (cw - 12) / 2, cy0 + 80, { size: 17, color: '#8a8474', align: 'center', weight: 800 });
      text(ctx, `${RARITY[fish.rarity].name} · lives in ${fish.zones.map(z => ZONES[z].name).join(' / ')}`, cx0 + (cw - 12) / 2, cy0 + 102, { size: 12.5, color: '#8a8474', align: 'center' });
    }
  });
  button(ctx, game, 'close', W / 2 - 100, y + h - 58, 200, 44, 'Close (B)', { size: 17, fill: 'rgba(184,90,50,.94)' });
}

function drawShop(ctx, game) {
  overlayDim(ctx);
  const x = 110, y = 78, w = W - 220, h = 644;
  panel(ctx, x, y, w, h);
  text(ctx, 'Tackle Shop', x + 44, y + 42, { size: 32, color: '#33424f', weight: 800, font: 'Georgia, serif' });
  text(ctx, `🪙 ${game.save.coins} coins`, x + w - 44, y + 42, { size: 24, color: '#a87c2e', align: 'right', weight: 800 });
  // creel strip
  const cy = y + 72;
  rr(ctx, x + 32, cy, w - 64, 74, 12);
  ctx.fillStyle = 'rgba(233,222,196,.85)'; ctx.fill();
  ctx.strokeStyle = 'rgba(140,120,84,.45)'; ctx.lineWidth = 1.4; ctx.stroke();
  text(ctx, `🧺 Today's creel: ${game.creel.length} fish worth ${game.creelValue()}c`, x + 52, cy + 24, { size: 18, color: '#42525f', weight: 800 });
  const names = game.creel.map(c => `${c.fish.name} ${c.value}c`).join('  ·  ') || 'empty — go catch something!';
  text(ctx, names.length > 108 ? names.slice(0, 106) + '…' : names, x + 52, cy + 52, { size: 14.5, color: '#6d7d88' });
  button(ctx, game, 'sell', x + w - 232, cy + 14, 186, 46, `Sell creel +${game.creelValue()}c`, { size: 17, fill: 'rgba(88,168,110,.95)', disabled: game.creelValue() === 0 });
  // gear rows
  GEAR.forEach((gear, i) => {
    const gy = y + 166 + i * 104;
    const tier = game.save.owned[gear.id];
    const cur = gear.tiers[tier];
    const next = gear.tiers[tier + 1];
    rr(ctx, x + 32, gy, w - 64, 92, 12);
    ctx.fillStyle = 'rgba(255,252,244,.95)'; ctx.fill();
    ctx.strokeStyle = 'rgba(140,120,84,.4)'; ctx.lineWidth = 1.4; ctx.stroke();
    text(ctx, gear.icon, x + 72, gy + 46, { size: 36, align: 'center' });
    text(ctx, `${gear.name} — ${cur.name}`, x + 116, gy + 30, { size: 20, color: '#2c3e4c', weight: 800 });
    text(ctx, cur.desc, x + 116, gy + 58, { size: 15.5, color: '#6d7d88' });
    for (let p = 0; p < 5; p++) {
      ctx.fillStyle = p <= tier ? '#f2c14e' : 'rgba(160,150,130,.35)';
      ctx.beginPath(); ctx.arc(x + 122 + p * 20, gy + 78, 5.5, 0, 7); ctx.fill();
    }
    if (next) {
      text(ctx, `next: ${next.name} — ${next.desc}`, x + 250, gy + 78, { size: 14.5, color: '#8a7a5c' });
      const afford = game.save.coins >= next.price;
      button(ctx, game, 'buy:' + gear.id, x + w - 232, gy + 22, 186, 48, `Upgrade · ${next.price}c`, {
        size: 17, fill: afford ? 'rgba(184,90,50,.95)' : 'rgba(150,140,124,.8)',
      });
    } else {
      text(ctx, '★ finest in the valley', x + w - 139, gy + 46, { size: 17, color: '#a87c2e', align: 'center', weight: 800 });
    }
  });
  button(ctx, game, 'close', W / 2 - 100, y + h - 58, 200, 44, 'Close (S)', { size: 17, fill: 'rgba(184,90,50,.94)' });
}

function drawLog(ctx, game, isDayEnd) {
  overlayDim(ctx);
  const w = 640, x = W / 2 - w / 2, y = 92;
  const rows = Math.max(game.creel.length, 1);
  const h = 210 + rows * 40 + 92;
  panel(ctx, x, y, w, h);
  text(ctx, isDayEnd ? `🌙 Day ${game.save.day} — the creel log` : `🧺 Today's creel log`, W / 2, y + 42, { size: 29, color: '#33424f', align: 'center', weight: 800, font: 'Georgia, serif' });
  text(ctx, isDayEnd ? 'Night falls on Emberlight Lake. Here is what the day brought:' : 'So far today:', W / 2, y + 76, { size: 16, color: '#6d7d88', align: 'center' });
  if (!game.creel.length) {
    text(ctx, 'Nothing but ripples today. The fish send their regards.', W / 2, y + 130, { size: 18, color: '#8a8474', align: 'center' });
  }
  game.creel.forEach((c, i) => {
    const yy = y + 116 + i * 40;
    if (i % 2 === 0) { ctx.fillStyle = 'rgba(233,222,196,.55)'; rr(ctx, x + 30, yy - 17, w - 60, 35, 8); ctx.fill(); }
    drawFish(ctx, c.fish, x + 78, yy, 62, 1, game.time * 3 + i);
    text(ctx, c.fish.name + (c.isNew ? '  ★new' : ''), x + 126, yy, { size: 17.5, color: '#2c3e4c', weight: 700 });
    text(ctx, `${RARITY[c.fish.rarity].name}`, x + 356, yy, { size: 14.5, color: '#7d8a94' });
    text(ctx, `${c.kg.toFixed(2)} kg`, x + 452, yy, { size: 16, color: '#42525f' });
    text(ctx, `${c.value}c`, x + w - 44, yy, { size: 17.5, color: '#a87c2e', align: 'right', weight: 800 });
  });
  const ty = y + 116 + rows * 40 + 16;
  ctx.strokeStyle = 'rgba(140,120,84,.6)'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(x + 30, ty - 14); ctx.lineTo(x + w - 30, ty - 14); ctx.stroke();
  text(ctx, `Day's catch: ${game.creel.length} fish`, x + 44, ty + 14, { size: 19, color: '#33424f', weight: 800 });
  text(ctx, `total ${game.creelValue()} coins`, x + w - 44, ty + 14, { size: 21, color: '#a87c2e', align: 'right', weight: 800 });
  text(ctx, `lifetime: ${game.save.totalCaught} fish · ${game.save.totalValue}c of fish · best day ${game.save.bestDay}c · dex ${game.dexCount()}/${FISH.length}`, W / 2, ty + 46, { size: 14.5, color: '#7d8a94', align: 'center' });
  if (isDayEnd) {
    button(ctx, game, 'settle', W / 2 - 190, y + h - 70, 380, 52, `Sell for ${game.creelValue()}c & sleep → Day ${game.save.day + 1}`, { size: 18, fill: 'rgba(88,168,110,.95)' });
  } else {
    button(ctx, game, 'close', W / 2 - 100, y + h - 66, 200, 46, 'Close (L)', { size: 17, fill: 'rgba(184,90,50,.94)' });
  }
}

function drawPause(ctx, game) {
  overlayDim(ctx);
  const w = 420, h = 392, x = W / 2 - w / 2, y = 180;
  panel(ctx, x, y, w, h);
  text(ctx, 'Paused', W / 2, y + 48, { size: 36, color: '#33424f', align: 'center', weight: 800, font: 'Georgia, serif' });
  text(ctx, 'The lake waits for no one — except now.', W / 2, y + 86, { size: 15.5, color: '#6d7d88', align: 'center' });
  button(ctx, game, 'resume', x + 60, y + 116, w - 120, 50, '▶  Resume (Esc)', { size: 19, fill: 'rgba(88,168,110,.95)' });
  button(ctx, game, 'help', x + 60, y + 178, w - 120, 50, 'How to play', { size: 18 });
  button(ctx, game, 'mute', x + 60, y + 240, w - 120, 50, game.save.muted ? '🔇 Sound off (M)' : '🔊 Sound on (M)', { size: 18 });
  button(ctx, game, 'title', x + 60, y + 302, w - 120, 50, 'Back to title', { size: 18 });
}

// ------------------------------------------------------------------- frame
export function render(ctx, game) {
  game.buttons = [];
  drawScene(ctx, game);
  if (game.screen === 'title') {
    drawTitle(ctx, game);
    if (game.overlay === 'help') drawHelp(ctx, game);
    return;
  }
  drawHUD(ctx, game);
  if (game.overlay === 'help') drawHelp(ctx, game);
  else if (game.overlay === 'dex') drawDex(ctx, game);
  else if (game.overlay === 'shop') drawShop(ctx, game);
  else if (game.overlay === 'log') drawLog(ctx, game, false);
  else if (game.overlay === 'dayend') drawLog(ctx, game, true);
  else if (game.overlay === 'catch') drawCatch(ctx, game);
  else if (game.overlay === 'pause') drawPause(ctx, game);
}
