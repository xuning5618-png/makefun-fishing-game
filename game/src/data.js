// Emberlight Lake — species table, gear catalogue and tuning constants.
// Everything here is original data invented for this game.

export const W = 1280, H = 800;
export const WATER_Y = 470;          // surface line of the lake
export const CASTS_PER_DAY = 10;     // one day of fishing
export const SAVE_KEY = 'emberlight-lake-save-v1';

// depth zones by cast distance: 0 shallow (near dock), 1 mid, 2 deep (far)
export const ZONES = [
  { name: 'Shallows', hint: 'small & friendly' },
  { name: 'Midwater', hint: 'a mixed crowd' },
  { name: 'Deep water', hint: 'big, shy, valuable' },
];

// rarity: 0 common, 1 uncommon, 2 rare, 3 legendary
export const RARITY = [
  { name: 'Common',    color: '#b8c7c2', star: '·' },
  { name: 'Uncommon',  color: '#7fd08c', star: '✦' },
  { name: 'Rare',      color: '#6db3f2', star: '✦✦' },
  { name: 'Legendary', color: '#f2c14e', star: '✦✦✦' },
];

// body: [back, belly, accent] colours; pattern: plain|stripes|spots|bands|glow
// kg: [min,max] weight; value: coins per kg; pull: fight strength 0..1; zones: where it lives
export const FISH = [
  { id:'minnow',   name:'Silver Minnow',   rarity:0, zones:[0],    kg:[0.05,0.3],  value:14,  pull:0.08, body:['#9fb6bd','#e8f1f2','#5f7d88'], pattern:'plain',  note:'Darts like a thrown coin.' },
  { id:'perch',    name:'Reed Perch',      rarity:0, zones:[0,1],  kg:[0.2,1.1],   value:22,  pull:0.18, body:['#7d9b4e','#e6e3b8','#3f5a2a'], pattern:'bands',  note:'Hides in the reed shadows.' },
  { id:'sunfish',  name:'Ember Sunfish',   rarity:0, zones:[0],    kg:[0.15,0.8],  value:26,  pull:0.15, body:['#e08a3c','#f7d774','#b3542e'], pattern:'spots',  note:'Warm as a pocket lantern.' },
  { id:'carp',     name:'Mossback Carp',   rarity:0, zones:[0,1],  kg:[0.8,4.5],   value:18,  pull:0.35, body:['#8a7a4a','#d9cfa3','#5c4f2e'], pattern:'plain',  note:'Slow, stubborn, enormous.' },
  { id:'trout',    name:'Mist Trout',      rarity:1, zones:[1],    kg:[0.5,2.6],   value:44,  pull:0.42, body:['#6f8f7a','#e9e4cf','#c96f5a'], pattern:'spots',  note:'Speckled like morning fog.' },
  { id:'pike',     name:'Gloam Pike',      rarity:1, zones:[1,2],  kg:[1.2,6.0],   value:48,  pull:0.55, body:['#4e6e5d','#cfd8b8','#2e4538'], pattern:'stripes',note:'A grin full of needles.' },
  { id:'catfish',  name:'Lantern Catfish', rarity:1, zones:[1,2],  kg:[1.5,7.5],   value:40,  pull:0.6,  body:['#5a5f7d','#b9bcd6','#343850'], pattern:'plain',  note:'Whiskers that taste the dark.' },
  { id:'koi',      name:'Paper Koi',       rarity:2, zones:[0,1],  kg:[0.6,3.2],   value:120, pull:0.38, body:['#f2ede2','#ffffff','#d94f3d'], pattern:'spots',  note:'Folded from a love letter.' },
  { id:'eel',      name:'Glass Eel',       rarity:2, zones:[2],    kg:[0.4,2.0],   value:135, pull:0.5,  body:['#a8d8d0','#eafaf6','#4e8f88'], pattern:'glow',   note:'You can see its heartbeat.' },
  { id:'sturgeon', name:'Old Sturgeon',    rarity:2, zones:[2],    kg:[4,14],      value:95,  pull:0.78, body:['#6b6f66','#c9cabb','#3c4038'], pattern:'bands',  note:'Older than the dock itself.' },
  { id:'moonfish', name:'Moonmoth Fish',   rarity:2, zones:[1,2],  kg:[0.3,1.4],   value:160, pull:0.45, body:['#8d7fc2','#e6def7','#5a4a94'], pattern:'glow',   note:'Only bites when the sky blushes.' },
  { id:'emberfin', name:'Emberfin',        rarity:3, zones:[2],    kg:[1.0,3.5],   value:320, pull:0.85, body:['#c2452d','#f7b267','#7d2415'], pattern:'glow',   note:'A coal that learned to swim.' },
  { id:'aurorafish',name:'Aurora Koi',     rarity:3, zones:[1,2],  kg:[0.8,2.8],   value:380, pull:0.7,  body:['#3d7d8f','#c2f0e4','#e58ec2'], pattern:'stripes',note:'Wears the northern lights.' },
  { id:'grandpa',  name:'Grandfather Carp',rarity:3, zones:[2],    kg:[8,18],      value:260, pull:0.95, body:['#a87c3f','#ecd9a8','#6e4f22'], pattern:'bands',  note:'Every angler here owes him a story.' },
];

// Gear: four upgrade lines, five tiers each. Effects feed the engine directly.
export const GEAR = [
  { id:'rod', name:'Rod', icon:'🎣', tiers:[
    { name:'Bamboo Rod',    price:0,    desc:'Reel speed ×1.0' },
    { name:'Willow Rod',    price:90,   desc:'Reel speed ×1.18, longer casts' },
    { name:'Carbon Rod',    price:240,  desc:'Reel speed ×1.36, longer casts' },
    { name:'Stormglass Rod',price:560,  desc:'Reel speed ×1.55, longest casts' },
    { name:'Emberwood Rod', price:1200, desc:'Reel speed ×1.8, longest casts' },
  ]},
  { id:'line', name:'Line', icon:'🧵', tiers:[
    { name:'Cotton Line',   price:0,    desc:'Snap margin ×1.0' },
    { name:'Silk Line',     price:80,   desc:'Snap margin ×1.3' },
    { name:'Braided Line',  price:220,  desc:'Snap margin ×1.6' },
    { name:'Moonthread',    price:520,  desc:'Snap margin ×2.0' },
    { name:'Dragonsilk',    price:1100, desc:'Snap margin ×2.5' },
  ]},
  { id:'bait', name:'Bait', icon:'🪱', tiers:[
    { name:'Bread Crumb',   price:0,    desc:'Plain and honest' },
    { name:'Garden Worm',   price:70,   desc:'Bites 25% sooner' },
    { name:'Glow Grub',     price:200,  desc:'Bites sooner, rarer fish' },
    { name:'Honey Moth',    price:480,  desc:'Much sooner, rarer fish' },
    { name:'Star Anise Lure',price:1000,desc:'Fastest bites, rarest fish' },
  ]},
  { id:'bobber', name:'Bobber', icon:'🔴', tiers:[
    { name:'Cork Bobber',   price:0,    desc:'Hook window ×1.0' },
    { name:'Painted Bobber',price:60,   desc:'Hook window ×1.3' },
    { name:'Bell Bobber',   price:170,  desc:'Hook window ×1.6, rings on bite' },
    { name:'Firefly Bobber',price:420,  desc:'Hook window ×2.0, glows at dusk' },
    { name:'Comet Bobber',  price:900,  desc:'Hook window ×2.5' },
  ]},
];

export const fishById = (id) => FISH.find(f => f.id === id);

// Derived gameplay numbers from owned tiers (tier index 0..4 per line).
export function gearStats(owned) {
  const t = (id) => owned[id] | 0;
  return {
    reelSpeed:  [1.0, 1.18, 1.36, 1.55, 1.8][t('rod')],
    castReach:  [0.86, 0.92, 0.97, 1.0, 1.0][t('rod')],
    snapMargin: [1.0, 1.3, 1.6, 2.0, 2.5][t('line')],
    biteSpeed:  [1.0, 1.25, 1.5, 1.8, 2.2][t('bait')],
    rareBoost:  [0, 0, 0.6, 1.1, 1.8][t('bait')],
    hookWindow: [1.0, 1.3, 1.6, 2.0, 2.5][t('bobber')],
  };
}

// Sky keyframes across one day: t 0=dawn .. 1=night. Colours lerp between stops.
export const SKY = [
  { t:0.00, top:'#7d9fc4', mid:'#f2c99a', low:'#f7e3c0', sun:'#ffd9a0', water:'#5d8fa8', deep:'#2e5568', hill:'#5d7d8a', hill2:'#41606e' },
  { t:0.25, top:'#5ea9dd', mid:'#a8d4ee', low:'#e8f4f2', sun:'#fff3c4', water:'#4e97b8', deep:'#25617e', hill:'#6d9a8a', hill2:'#4a7a6e' },
  { t:0.55, top:'#4f9fd8', mid:'#9fd0ea', low:'#dff0ea', sun:'#fff7d0', water:'#4590b4', deep:'#1f5a78', hill:'#65947f', hill2:'#43705f' },
  { t:0.78, top:'#6d7fb8', mid:'#e8a37c', low:'#f7cf9e', sun:'#ffb066', water:'#5d7d9e', deep:'#2c4a66', hill:'#5a6d7d', hill2:'#3e5266' },
  { t:1.00, top:'#1d2a4a', mid:'#3a4a72', low:'#7d6d8a', sun:'#f2ead8', water:'#2c4a66', deep:'#16283e', hill:'#2c3e52', hill2:'#1e2e42' },
];
