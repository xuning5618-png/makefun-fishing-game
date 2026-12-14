// Emberlight Lake — bootstrap, input routing and the frame loop.
// Keyboard, mouse and touch all drive the same press/release action so the
// whole game (cast, hook, reel, menus) works with any of them.

import { W, H } from './data.js';
import { SoundBank } from './audio.js';
import { Game } from './engine.js';
import { render } from './render.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const sound = new SoundBank();
const game = new Game(sound);
window.__game = game;   // handy for automated playtests

// ?setup=reel|catch|shop|dex|log|title renders a deterministic scene (screenshots).
const setup = new URLSearchParams(location.search).get('setup');
if (setup) game.applySetup(setup);

function fitCanvas() {
  const scale = Math.min(innerWidth / W, innerHeight / H);
  canvas.style.width = `${Math.floor(W * scale)}px`;
  canvas.style.height = `${Math.floor(H * scale)}px`;
}
addEventListener('resize', fitCanvas);
fitCanvas();

function toGame(e) {
  const r = canvas.getBoundingClientRect();
  const cx = (e.touches ? e.touches[0].clientX : e.clientX);
  const cy = (e.touches ? e.touches[0].clientY : e.clientY);
  return { x: (cx - r.left) / r.width * W, y: (cy - r.top) / r.height * H };
}
function buttonAt(x, y) {
  for (let i = game.buttons.length - 1; i >= 0; i--) {
    const b = game.buttons[i];
    if (x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h) return b.id;
  }
  return null;
}

function activate(id) {
  sound.unlock();
  if (id !== 'mute') sound.click();
  switch (id) {
    case 'start': game.startDay(); break;
    case 'help': game.overlay = 'help'; break;
    case 'mute': game.toggleMute(); break;
    case 'dex': game.overlay = 'dex'; break;
    case 'shop': game.overlay = 'shop'; break;
    case 'pause': game.overlay = 'pause'; break;
    case 'resume': game.overlay = null; break;
    case 'title': game.screen = 'title'; game.overlay = null; game.resetDay(); break;
    case 'sell': game.sellCreel(); break;
    case 'settle': game.settleDay(); break;
    case 'close':
      game.overlay = null;
      if (game.screen === 'play' && game.castsLeft <= 0 && game.phase === 'aim') game.openDayEnd();
      break;
    default:
      if (id.startsWith('buy:')) game.buy(id.slice(4));
  }
}

let pointerDown = false;
canvas.addEventListener('pointerdown', (e) => {
  e.preventDefault();
  sound.unlock();
  const { x, y } = toGame(e);
  const id = buttonAt(x, y);
  if (id) { activate(id); return; }
  if (game.overlay) return;               // clicks outside panels do nothing
  if (game.screen === 'title') return;
  pointerDown = true;
  game.pressAction();
});
addEventListener('pointerup', () => {
  if (pointerDown) { pointerDown = false; game.releaseAction(); }
});
canvas.addEventListener('pointermove', (e) => {
  const { x, y } = toGame(e);
  game.hover = buttonAt(x, y);
  canvas.style.cursor = game.hover ? 'pointer' : 'default';
});
canvas.addEventListener('touchstart', (e) => e.preventDefault(), { passive: false });

const ACTION_KEYS = new Set(['Space', 'ArrowUp', 'KeyW']);
addEventListener('keydown', (e) => {
  if (e.repeat) return;
  sound.unlock();
  const code = e.code;
  if (ACTION_KEYS.has(code) || code === 'Enter') e.preventDefault();
  if (code === 'KeyM') { game.toggleMute(); return; }
  if (game.overlay === 'help' || game.overlay === 'dex' || game.overlay === 'shop' || game.overlay === 'log') {
    if (code === 'Escape' || code === 'Space' || code === 'Enter' ||
        (code === 'KeyB' && game.overlay === 'dex') ||
        (code === 'KeyS' && game.overlay === 'shop') ||
        (code === 'KeyL' && game.overlay === 'log')) activate('close');
    else if (game.overlay === 'shop' && ['Digit1', 'Digit2', 'Digit3', 'Digit4'].includes(code))
      game.buy(['rod', 'line', 'bait', 'bobber'][Number(code.slice(-1)) - 1]);
    return;
  }
  if (game.overlay === 'catch') {
    if (code === 'Space' || code === 'Enter' || code === 'Escape') activate('close');
    return;
  }
  if (game.overlay === 'dayend') {
    if (code === 'Space' || code === 'Enter') activate('settle');
    return;
  }
  if (game.overlay === 'pause') {
    if (code === 'Escape' || code === 'KeyP') activate('resume');
    else if (code === 'KeyH') activate('help');
    return;
  }
  if (game.screen === 'title') {
    if (code === 'Space' || code === 'Enter') activate('start');
    else if (code === 'KeyH') activate('help');
    return;
  }
  // in play, no overlay
  if (ACTION_KEYS.has(code)) game.pressAction();
  else if (code === 'Escape' || code === 'KeyP') game.overlay = 'pause';
  else if (code === 'KeyB') game.overlay = 'dex';
  else if (code === 'KeyS') game.overlay = 'shop';
  else if (code === 'KeyL') game.overlay = 'log';
  else if (code === 'KeyH') game.overlay = 'help';
});
addEventListener('keyup', (e) => {
  if (ACTION_KEYS.has(e.code)) game.releaseAction();
});

canvas.addEventListener('contextmenu', (e) => e.preventDefault());
document.addEventListener('visibilitychange', () => {
  // never lose a fish to a tab switch: auto-pause mid-action
  if (document.hidden && game.screen === 'play' && !game.overlay &&
      (game.phase === 'reel' || game.phase === 'bite' || game.phase === 'wait'))
    game.overlay = 'pause';
});

let last = performance.now();
function frame(now) {
  requestAnimationFrame(frame);   // schedule first: a draw error must never freeze the game
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  game.update(dt);
  render(ctx, game);
}
requestAnimationFrame(frame);
