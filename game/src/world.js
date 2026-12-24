// EMBERVALE world data: one seamless valley, five biomes, no loading screens.
'use strict';
const WORLD = { w: 3400, h: 2500 };
function mulberry(seed) {
  return function () {
    seed |= 0; seed = (seed + 0x6D2B79F5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const rng = mulberry(20261224);
const pick = (a) => a[Math.floor(rng() * a.length)];
// Biome zones as soft ellipses; ground colour blends by nearest zone.
const ZONES = [
  { name: 'Ember Village', x: 760, y: 1250, rx: 620, ry: 520, ground: '#7fae56', dark: '#79a653' },
  { name: 'Pinewood', x: 620, y: 420, rx: 780, ry: 480, ground: '#4e7d46', dark: '#487544' },
  { name: 'Frostpeak', x: 2050, y: 330, rx: 950, ry: 430, ground: '#dfe8ee', dark: '#d5e1ea' },
  { name: 'Mirror Lake', x: 2520, y: 1180, rx: 720, ry: 560, ground: '#8fc3d9', dark: '#84b9d1' },
  { name: 'Sunscar Dunes', x: 1150, y: 2150, rx: 1050, ry: 460, ground: '#e3c07e', dark: '#dcb873' },
  { name: 'Old Ruins', x: 2850, y: 2050, rx: 680, ry: 500, ground: '#9a9a7d', dark: '#929277' },
  { name: 'Wild Meadow', x: 1750, y: 1300, rx: 900, ry: 650, ground: '#86b45e', dark: '#7fab58' },
];
function zoneAt(x, y) {
  let best = ZONES[6], bd = 1e18;
  for (const z of ZONES) {
    const d = ((x - z.x) / z.rx) ** 2 + ((y - z.y) / z.ry) ** 2;
    if (d < bd) { bd = d; best = z; }
  }
  return best;
}
// Roads: village hub to every landmark, drawn as worn dirt ribbons.
const ROADS = [
  [[760, 1250], [1300, 1180], [1900, 1220], [2520, 1180]],
  [[760, 1250], [700, 820], [640, 460]],
  [[760, 1250], [1050, 1700], [1150, 2080]],
  [[1900, 1220], [2050, 760], [2080, 380]],
  [[2520, 1180], [2720, 1620], [2840, 1980]],
  [[1150, 2080], [1900, 2150], [2840, 1980]],
];
const HOUSES = [
  { x: 620, y: 1120, w: 130, h: 96, roof: '#b5542f', name: 'Bakery' },
  { x: 830, y: 1080, w: 118, h: 88, roof: '#8a5a33', name: 'Smithy' },
  { x: 700, y: 1360, w: 142, h: 100, roof: '#a03d2d', name: 'Inn' },
  { x: 920, y: 1330, w: 110, h: 84, roof: '#6d7f4a', name: 'Herbalist' },
  { x: 520, y: 1300, w: 104, h: 80, roof: '#7a4a6d', name: 'Chapel' },
];
const BEACONS = [
  { x: 760, y: 1250, name: 'Village Beacon', lit: true },
  { x: 620, y: 380, name: 'Pinewood Beacon', lit: false },
  { x: 2080, y: 300, name: 'Frostpeak Beacon', lit: false },
  { x: 2120, y: 960, name: 'Lakeside Beacon', lit: false },
  { x: 1150, y: 2120, name: 'Dune Beacon', lit: false },
  { x: 2880, y: 2020, name: 'Ruins Beacon', lit: false },
  { x: 1750, y: 1250, name: 'Meadow Beacon', lit: false },
  { x: 3050, y: 480, name: 'Far Shore Beacon', lit: false },
];
const SHARDS = [];
for (let i = 0; i < 12; i++) {
  let x = 0, y = 0, tries = 0;
  do { // never strand a shard in Mirror Lake
    const a = (i / 12) * Math.PI * 2 + tries * 0.7;
    x = 1700 + Math.cos(a) * (500 + rng() * 950);
    y = 1250 + Math.sin(a) * (380 + rng() * 700);
    tries += 1;
  } while (((x - 2520) / 430) ** 2 + ((y - 1180) / 300) ** 2 < 1 && tries < 9);
  SHARDS.push({ x, y, got: false, bob: rng() * 6.28 });
}
const NPCS = [
  { x: 700, y: 1210, name: 'Mara the Baker', color: '#e8a13a', line: 'Fog took the north road. Light the beacons, love.' },
  { x: 880, y: 1200, name: 'Old Tam', color: '#7a8ba0', line: 'Every beacon you light wakes the wardens. Worth it.' },
  { x: 760, y: 1430, name: 'Innkeeper Rue', color: '#b5546d', line: 'Sleep here free. Dawn is a rumour until you make it.' },
  { x: 1500, y: 1150, name: 'Wandering Pip', color: '#5da05d', line: 'Shards sing near water. Follow the sparkle.' },
  { x: 2200, y: 1440, name: 'Fisher Ana', color: '#4a7fa5', line: 'Lake froze my boat in. Beacon first, fish later.' },
];
// Scatter dressing, kept off roads/houses/beacons by rejection sampling.
function clearOf(x, y, r) {
  for (const h of HOUSES) if (Math.abs(x - h.x) < h.w / 2 + r && Math.abs(y - h.y) < h.h / 2 + r) return false;
  for (const b of BEACONS) if ((x - b.x) ** 2 + (y - b.y) ** 2 < (r + 70) ** 2) return false;
  return true;
}
const TREES = [], ROCKS = [], FLOWERS = [], RUINS = [], CACTI = [];
for (let i = 0; i < 900 && TREES.length < 175; i++) {
  const x = 60 + rng() * (WORLD.w - 120), y = 60 + rng() * (WORLD.h - 120);
  const z = zoneAt(x, y).name;
  if ((z === 'Pinewood' || z === 'Wild Meadow' || z === 'Ember Village') && clearOf(x, y, 26)) {
    TREES.push({ x, y, s: 0.55 + rng() * 0.45, pine: z === 'Pinewood', hue: rng() });
  }
}
for (let i = 0; i < 130; i++) {
  const x = 60 + rng() * (WORLD.w - 120), y = 60 + rng() * (WORLD.h - 120);
  if (clearOf(x, y, 20)) ROCKS.push({ x, y, s: 0.4 + rng() * 0.6, rot: rng() * 6.28 });
}
for (let i = 0; i < 700; i++) {
  const x = 40 + rng() * (WORLD.w - 80), y = 40 + rng() * (WORLD.h - 80);
  const z = zoneAt(x, y).name;
  if (z !== 'Mirror Lake' && z !== 'Frostpeak') FLOWERS.push({ x, y, c: pick(['#f2d16b', '#e88bb0', '#ffffff', '#c39bd3']) });
  if (z === 'Sunscar Dunes' && rng() < 0.06 && clearOf(x, y, 24)) CACTI.push({ x, y, s: 0.8 + rng() * 0.6 });
}
for (let i = 0; i < 26; i++) {
  const x = 2450 + rng() * 800, y = 1750 + rng() * 560;
  if (clearOf(x, y, 30)) RUINS.push({ x, y, h: 40 + rng() * 110, w: 26 + rng() * 30 });
}
const QUESTS = [
  'Light the Meadow Beacon, east of the village',
  'Push into the Pinewood and light its beacon',
  'Cross to Mirror Lake — light the Lakeside Beacon',
  'Climb Frostpeak. The wardens are faster now',
  'South to the Sunscar Dunes beacon',
  'Wake the Old Ruins beacon',
  'Far Shore, north-east. One beacon left after this',
  'Light the last beacon and bring back the dawn',
];

const QUEST_ORDER = [6, 1, 3, 2, 4, 5, 7]; // beacon indices in quest order
