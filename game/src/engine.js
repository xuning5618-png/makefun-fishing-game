// Emberlight Lake — game state and rules. Rendering lives in render.js;
// this module owns the fishing loop: charge → cast → wait → bite → reel → catch,
// plus the creel, coin purse, gear shop, species dex and the day cycle.

import { W, H, WATER_Y, CASTS_PER_DAY, SAVE_KEY, FISH, GEAR, gearStats } from './data.js';

export const DOCK_X = 300;                 // end of the dock planks
export const ANGLER = { x: 238, y: 452 };  // feet on the dock
export const ROD_TIP = { x: 352, y: 300 }; // idle rod tip (render bends it)

const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const lerp = (a, b, t) => a + (b - a) * t;

// Small deterministic RNG so ?setup= screenshot scenes are stable.
export function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export class Game {
  constructor(sound) {
    this.sound = sound;
    this.rand = Math.random;
    this.screen = 'title';        // 'title' | 'play'
    this.phase = 'aim';           // aim|charge|flight|wait|bite|reel
    this.overlay = null;          // help|dex|shop|log|pause|catch|dayend
    this.time = 0;
    this.banner = null;           // {text, sub, t, color}
    this.buttons = [];            // rebuilt by render each frame: {id,x,y,w,h,label,...}
    this.hover = null;
    this.resetDay();
    this.load();
    this.initAmbient();
  }

  // ------------------------------------------------------------- save data
  freshSave() {
    return {
      coins: 40, day: 1, totalCaught: 0, totalValue: 0, bestDay: 0,
      owned: { rod: 0, line: 0, bait: 0, bobber: 0 },
      dex: {},          // fishId -> {count, bestKg}
      muted: false,
    };
  }
  load() {
    this.save = this.freshSave();
    try {
      const raw = localStorage.getItem(SAVE_KEY);
      if (raw) {
        const s = JSON.parse(raw);
        this.save = { ...this.freshSave(), ...s, owned: { ...this.freshSave().owned, ...(s.owned || {}) } };
      }
    } catch (e) { /* private mode etc. — play unsaved */ }
    this.sound.muted = !!this.save.muted;
  }
  persist() {
    try { localStorage.setItem(SAVE_KEY, JSON.stringify(this.save)); } catch (e) { /* ignore */ }
  }
  stats() { return gearStats(this.save.owned); }
  dexCount() { return Object.keys(this.save.dex).length; }

  resetDay() {
    this.castsLeft = CASTS_PER_DAY;
    this.creel = [];              // today's catch: {fish, kg, value, isNew}
    this.phase = 'aim';
    this.power = 0; this.powerDir = 1;
    this.bobber = null;           // {x, y, tx, t, dur}
    this.pending = null;          // fish on its way / on the hook
    this.reel = null;
    this.lastCatch = null;
  }
  dayT() { return 0.04 + 0.92 * (1 - this.castsLeft / CASTS_PER_DAY); } // 0 dawn → 1 night
  creelValue() { return this.creel.reduce((n, c) => n + c.value, 0); }

  initAmbient() {
    const r = this.rand;
    this.clouds = Array.from({ length: 7 }, () => ({ x: r() * W, y: 40 + r() * 150, s: 0.6 + r() * 1.1, v: 4 + r() * 7 }));
    this.birds = Array.from({ length: 5 }, (_, i) => ({ x: r() * W, y: 90 + r() * 120, v: 26 + r() * 20, ph: r() * 9 }));
    this.shadows = Array.from({ length: 9 }, () => this.newShadow(true));
    this.particles = [];
    this.ripples = [];
    this.fireflies = Array.from({ length: 26 }, () => ({ x: 60 + r() * (W - 120), y: 330 + r() * 170, ph: r() * 9 }));
  }
  newShadow(anywhere = false) {
    const r = this.rand;
    return {
      x: anywhere ? 380 + r() * 860 : (r() < 0.5 ? 380 : 1240),
      y: WATER_Y + 46 + r() * 210,
      dir: r() < 0.5 ? 1 : -1,
      v: 14 + r() * 30,
      s: 0.5 + r() * 1.1,
      ph: r() * 9,
    };
  }

  say(text, sub = '', color = '#ffe9b8') { this.banner = { text, sub, t: 0, color }; }

  // ------------------------------------------------------------- fish roll
  rollFish(zone) {
    const st = this.stats();
    const dusk = this.dayT() > 0.66 ? 1 : 0;
    const pool = FISH.filter(f => f.zones.includes(zone));
    const weights = pool.map(f => {
      let w = [100, 42, 13, 3.2][f.rarity];
      if (f.rarity >= 2) w *= 1 + st.rareBoost * (f.rarity === 3 ? 0.9 : 0.6);
      if (dusk && (f.id === 'moonfish' || f.id === 'emberfin' || f.id === 'aurorafish')) w *= 2.4;
      if (zone === 2 && f.rarity >= 1) w *= 1.35;
      return w;
    });
    let sum = weights.reduce((a, b) => a + b, 0);
    let pick = this.rand() * sum, fish = pool[0];
    for (let i = 0; i < pool.length; i++) { pick -= weights[i]; if (pick <= 0) { fish = pool[i]; break; } }
    const kg = fish.kg[0] + (fish.kg[1] - fish.kg[0]) * Math.pow(this.rand(), 1.55);
    const value = Math.max(1, Math.round(kg * fish.value * (1 + fish.rarity * 0.12)));
    return { fish, kg, value };
  }
  zoneOf(x) { return x < 650 ? 0 : x < 930 ? 1 : 2; }

  // ------------------------------------------------------------- actions
  startDay() {
    this.screen = 'play';
    this.overlay = null;
    this.resetDay();
    this.say(`Day ${this.save.day} at Emberlight Lake`, `${CASTS_PER_DAY} casts until nightfall — hold to charge, release to cast`);
  }

  pressAction() {
    if (this.screen !== 'play' || this.overlay) return;
    if (this.phase === 'aim') {
      if (this.castsLeft <= 0) { this.openDayEnd(); return; }
      this.phase = 'charge'; this.power = 0; this.powerDir = 1;
      this.sound.charge();
    } else if (this.phase === 'bite') {
      this.hookFish();
    } else if (this.phase === 'reel') {
      this.reel.holding = true;
    }
  }
  releaseAction() {
    if (this.screen !== 'play' || this.overlay) return;
    if (this.phase === 'charge') this.castLine();
    else if (this.phase === 'reel' && this.reel) this.reel.holding = false;
  }

  castLine() {
    const st = this.stats();
    this.castsLeft--;
    const reach = lerp(0.12, 1, this.power) * st.castReach;
    const tx = lerp(430, 1190, reach);
    this.bobber = { x: ROD_TIP.x, y: ROD_TIP.y, sx: ROD_TIP.x, sy: ROD_TIP.y, tx, ty: WATER_Y, t: 0, dur: 0.55 + this.power * 0.45 };
    this.phase = 'flight';
    this.sound.cast();
  }

  landBobber() {
    const x = this.bobber.tx;
    this.bobber.x = x; this.bobber.y = WATER_Y;
    this.phase = 'wait';
    const zone = this.zoneOf(x);
    const st = this.stats();
    const wait = (2.6 + this.rand() * 4.6) / st.biteSpeed;
    this.pending = { ...this.rollFish(zone), zone, wait, t: 0, nibbles: 0, nextNibble: wait * (0.35 + this.rand() * 0.3) };
    this.splash(x, WATER_Y, 14, 0.7);
    this.ripple(x, WATER_Y);
    this.sound.splash(false);
  }

  startBite() {
    this.phase = 'bite';
    this.pending.biteT = 0;
    this.pending.window = 0.85 * this.stats().hookWindow;
    this.splash(this.bobber.x, WATER_Y, 10, 0.9);
    this.ripple(this.bobber.x, WATER_Y);
    this.sound.bite();
    if (this.save.owned.bobber >= 2) this.sound.bell();   // Bell Bobber and up ring on a bite
  }

  hookFish() {
    const p = this.pending;
    this.phase = 'reel';
    this.reel = {
      fish: p.fish, kg: p.kg, value: p.value,
      progress: 0.04, tension: 0.45, holding: false,
      snapMeter: 0, slackMeter: 0,
      surgeT: 1 + this.rand() * 1.4, surging: 0,
      fishX: this.bobber.x, fishY: WATER_Y + 26, thrash: 0, tickT: 0,
    };
    this.splash(this.bobber.x, WATER_Y, 22, 1.2);
    this.sound.hook();
    this.say('Hooked!', `${p.fish.name} — hold to reel, ease off when the line screams`, '#b8f2c8');
  }

  finishReel(outcome) {
    const r = this.reel;
    this.reel = null; this.bobber = null; this.pending = null;
    this.phase = 'aim';
    if (outcome === 'caught') {
      const id = r.fish.id;
      const isNew = !this.save.dex[id];
      const rec = this.save.dex[id] || { count: 0, bestKg: 0 };
      rec.count++; rec.bestKg = Math.max(rec.bestKg, r.kg);
      this.save.dex[id] = rec;
      this.save.totalCaught++;
      this.save.totalValue += r.value;
      const entry = { fish: r.fish, kg: r.kg, value: r.value, isNew };
      this.creel.push(entry);
      this.lastCatch = entry;
      this.overlay = 'catch';
      this.sound.catchJingle(r.fish.rarity);
      this.persist();
    } else if (outcome === 'snap') {
      this.say('The line snapped!', 'Ease off sooner when tension runs red', '#ffb3a0');
      this.sound.snap();
    } else {
      this.say('It slipped away…', 'Keep some tension on — a slack line loses fish', '#ffd9a0');
      this.sound.escape();
    }
    if (this.castsLeft <= 0 && !this.overlay) this.openDayEnd();
  }

  openDayEnd() {
    this.overlay = 'dayend';
    this.sound.dayEnd();
  }
  settleDay() {
    const total = this.creelValue();
    this.save.coins += total;
    this.save.bestDay = Math.max(this.save.bestDay, total);
    this.save.day++;
    this.persist();
    this.sound.coin();
    this.resetDay();
    this.overlay = null;
    this.say(`Day ${this.save.day} dawns`, `Sold yesterday's catch for ${total} coins — ${CASTS_PER_DAY} fresh casts`);
  }

  sellCreel() {
    const total = this.creelValue();
    if (!total) { this.sound.denied(); return; }
    this.save.coins += total;
    this.creel = [];
    this.persist();
    this.sound.coin();
    this.say(`Sold the creel for ${total} coins`, `Purse: ${this.save.coins} coins`);
  }

  buy(gearId) {
    const gear = GEAR.find(g => g.id === gearId);
    const tier = this.save.owned[gearId];
    if (tier >= gear.tiers.length - 1) { this.sound.denied(); return; }
    const next = gear.tiers[tier + 1];
    if (this.save.coins < next.price) { this.sound.denied(); this.say('Not enough coins', `${next.name} costs ${next.price} — sell some fish first`, '#ffb3a0'); return; }
    this.save.coins -= next.price;
    this.save.owned[gearId]++;
    this.persist();
    this.sound.buy();
    this.say(`Bought ${next.name}`, next.desc, '#b8f2c8');
  }

  toggleMute() {
    this.save.muted = !this.save.muted;
    this.sound.setMuted(this.save.muted);
    this.persist();
  }

  // ------------------------------------------------------------- fx helpers
  splash(x, y, n, power) {
    for (let i = 0; i < n; i++) {
      const a = -Math.PI / 2 + (this.rand() - 0.5) * 1.7;
      const v = (90 + this.rand() * 190) * power;
      this.particles.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, t: 0, life: 0.45 + this.rand() * 0.4, r: 1.6 + this.rand() * 2.6 });
    }
  }
  ripple(x, y) { this.ripples.push({ x, y, t: 0 }); }

  // ------------------------------------------------------------- update
  update(dt) {
    this.time += dt;
    if (this.banner) { this.banner.t += dt; if (this.banner.t > 3.4) this.banner = null; }
    for (const c of this.clouds) { c.x += c.v * dt; if (c.x > W + 220) c.x = -220; }
    for (const b of this.birds) { b.x += b.v * dt; b.ph += dt * 7; if (b.x > W + 60) { b.x = -60; b.y = 80 + this.rand() * 130; } }
    for (const s of this.shadows) {
      const attracted = this.phase === 'wait' && this.pending && s === this.shadows[0];
      if (attracted && this.bobber) {
        const dx = this.bobber.x - s.x;
        s.x += clamp(dx, -1, 1) * Math.min(Math.abs(dx), 55 * dt);
        s.y += ((WATER_Y + 34) - s.y) * dt * 1.6;
        s.dir = dx >= 0 ? 1 : -1;
      } else {
        s.x += s.dir * s.v * dt;
        s.y += Math.sin(this.time * 0.7 + s.ph) * 6 * dt;
        if (s.x < 360) s.dir = 1; if (s.x > 1250) s.dir = -1;
        s.y = clamp(s.y, WATER_Y + 34, H - 60);
      }
      s.ph += dt * 5;
    }
    this.particles = this.particles.filter(p => {
      p.t += dt; p.vy += 640 * dt; p.x += p.vx * dt; p.y += p.vy * dt;
      return p.t < p.life && p.y < WATER_Y + 8;
    });
    this.ripples = this.ripples.filter(r => (r.t += dt) < 1.6);
    if (this.setupScene === 'reel' && this.reel && this.particles.length < 26)
      this.splash(this.reel.fishX, WATER_Y, 16, 1.45);   // keep the struggle splashing in the posed scene

    if (this.screen !== 'play' || this.overlay) return;
    if (this.setupScene) return;   // ?setup= scenes hold their pose for screenshots
    const st = this.stats();

    if (this.phase === 'charge') {
      this.power += this.powerDir * dt / 1.05;
      if (this.power >= 1) { this.power = 1; this.powerDir = -1; }
      if (this.power <= 0) { this.power = 0; this.powerDir = 1; }
    } else if (this.phase === 'flight') {
      const b = this.bobber;
      b.t += dt / b.dur;
      const t = Math.min(1, b.t);
      b.x = lerp(b.sx, b.tx, t);
      b.y = lerp(b.sy, b.ty, t) - Math.sin(t * Math.PI) * (150 + this.power * 90);
      if (b.t >= 1) this.landBobber();
    } else if (this.phase === 'wait') {
      const p = this.pending;
      p.t += dt;
      if (p.t >= p.nextNibble && p.t < p.wait) {
        p.nibbles++;
        p.nextNibble = p.t + 0.5 + this.rand() * 0.9;
        this.ripple(this.bobber.x, WATER_Y);
        this.sound.nibble();
        p.dip = 0.22;
      }
      if (p.dip > 0) p.dip -= dt;
      if (p.t >= p.wait) this.startBite();
    } else if (this.phase === 'bite') {
      const p = this.pending;
      p.biteT += dt;
      if (this.rand() < dt * 6) this.ripple(this.bobber.x, WATER_Y);
      if (p.biteT >= p.window) {
        this.say('Too slow — it spat the hook', 'Strike the moment the bobber plunges', '#ffd9a0');
        this.sound.escape();
        this.bobber = null; this.pending = null; this.phase = 'aim';
        if (this.castsLeft <= 0) this.openDayEnd();
      }
    } else if (this.phase === 'reel') {
      const r = this.reel;
      const pull = r.fish.pull;
      r.surgeT -= dt;
      if (r.surgeT <= 0) { r.surging = 0.45 + this.rand() * 0.5; r.surgeT = 1.3 + this.rand() * 1.6; }
      const surge = r.surging > 0 ? 1 : 0;
      if (r.surging > 0) r.surging -= dt;
      if (r.holding) {
        r.progress += dt * 0.21 * st.reelSpeed * (1.12 - pull * 0.55) * (surge ? 0.35 : 1);
        r.tension += dt * (0.34 + pull * 0.5 + surge * 0.55);
        r.tickT -= dt;
        if (r.tickT <= 0) { r.tickT = 0.09; this.sound.reelTick(); }
      } else {
        r.progress -= dt * (0.028 + pull * 0.05 + surge * 0.06);
        r.tension -= dt * 0.85;
      }
      if (surge && !r.holding) r.tension += dt * 0.18;
      r.tension = clamp(r.tension, 0, 1.15);
      r.progress = clamp(r.progress, 0, 1);
      if (r.tension > 0.86) {
        r.snapMeter += dt / (0.85 * st.snapMargin);
        if (this.rand() < dt * 3) this.sound.strain();
      } else r.snapMeter = Math.max(0, r.snapMeter - dt * 1.4);
      if (r.tension < 0.1) r.slackMeter += dt / 1.5;
      else r.slackMeter = Math.max(0, r.slackMeter - dt * 1.2);
      r.fishX = lerp(this.bobber.x, DOCK_X + 66, Math.pow(r.progress, 0.9));
      r.thrash += dt * (6 + pull * 9);
      r.fishY = WATER_Y + 20 + Math.sin(r.thrash) * 13;
      if (this.rand() < dt * (4 + pull * 10)) {
        this.splash(r.fishX, WATER_Y, 3, 0.8 + pull * 0.7);
        this.ripple(r.fishX, WATER_Y);
      }
      if (r.progress >= 1) this.finishReel('caught');
      else if (r.snapMeter >= 1) this.finishReel('snap');
      else if (r.slackMeter >= 1) this.finishReel('escape');
    }
  }

  // ------------------------------------------------------------- ?setup= scenes
  applySetup(name) {
    this.rand = mulberry32(20261213);
    this.initAmbient();
    this.save.coins = 486;
    this.save.owned = { rod: 1, line: 1, bait: 1, bobber: 1 };
    this.save.dex = {
      minnow: { count: 6, bestKg: 0.24 }, perch: { count: 4, bestKg: 0.9 },
      sunfish: { count: 3, bestKg: 0.61 }, carp: { count: 2, bestKg: 3.4 },
      trout: { count: 2, bestKg: 1.8 }, pike: { count: 1, bestKg: 3.9 },
      koi: { count: 1, bestKg: 1.6 },
    };
    this.save.totalCaught = 19; this.save.totalValue = 812; this.save.day = 3; this.save.bestDay = 412;
    const byId = id => FISH.find(f => f.id === id);
    this.screen = 'play';
    this.resetDay();
    this.castsLeft = 6;
    this.creel = [
      { fish: byId('perch'), kg: 0.82, value: 19, isNew: false },
      { fish: byId('trout'), kg: 1.74, value: 82, isNew: false },
      { fish: byId('sunfish'), kg: 0.55, value: 15, isNew: false },
      { fish: byId('koi'), kg: 1.62, value: 218, isNew: true },
    ];
    if (name === 'title') {
      this.screen = 'title'; this.castsLeft = 2;   // dusk behind the title
    } else if (name === 'reel') {
      const fish = byId('pike');
      this.phase = 'reel';
      this.bobber = { x: 1010, y: WATER_Y, tx: 1010 };
      this.reel = {
        fish, kg: 4.36, value: 235, progress: 0.46, tension: 0.64, holding: true,
        snapMeter: 0.12, slackMeter: 0, surgeT: 9, surging: 0.4,
        fishX: 690, fishY: WATER_Y + 8, thrash: 2.2, tickT: 0,
      };
      this.splash(690, WATER_Y, 46, 1.5);
      this.ripple(690, WATER_Y); this.ripple(716, WATER_Y);
      this.say('Hooked!', 'Gloam Pike — hold to reel, ease off when the line screams', '#b8f2c8');
      this.banner.t = 0.6;
    } else if (name === 'catch') {
      const fish = byId('koi');
      this.lastCatch = { fish, kg: 1.62, value: 218, isNew: true };
      this.overlay = 'catch';
      this.splash(360, WATER_Y, 26, 1.1);
    } else if (name === 'shop') {
      this.overlay = 'shop';
    } else if (name === 'dex') {
      this.overlay = 'dex';
    } else if (name === 'log') {
      this.castsLeft = 0;
      this.overlay = 'dayend';
    }
    this.setupScene = name;
  }
}
