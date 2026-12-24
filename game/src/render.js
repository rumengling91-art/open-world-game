// EMBERVALE renderer: painted top-down valley, y-sorted sprites, fog vignette.
'use strict';
const cv = document.getElementById('game');
const ctx = cv.getContext('2d');
const mapCv = document.getElementById('minimap');
const mapCtx = mapCv.getContext('2d');
function fitCanvas() {
  cv.width = window.innerWidth; cv.height = window.innerHeight;
}
window.addEventListener('resize', fitCanvas); fitCanvas();

function drawGround(cam) {
  const step = 85;
  const x0 = Math.floor(cam.x / step) * step, y0 = Math.floor(cam.y / step) * step;
  for (let x = x0; x < cam.x + cv.width + step; x += step) {
    for (let y = y0; y < cam.y + cv.height + step; y += step) {
      const z = zoneAt(x + step / 2, y + step / 2);
      const checker = ((x / step + y / step) % 2 + 2) % 2 === 0;
      ctx.fillStyle = checker ? z.ground : z.dark;
      ctx.fillRect(x - cam.x, y - cam.y, step + 1, step + 1);
    }
  }
  // Mirror Lake water with moving glints.
  ctx.fillStyle = '#5d9ec4';
  ctx.beginPath(); ctx.ellipse(2520 - cam.x, 1180 - cam.y, 430, 300, 0, 0, 6.29); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,.35)';
  for (let i = 0; i < 26; i++) {
    const gx = 2520 + Math.sin(i * 37.7) * 360 - cam.x;
    const gy = 1180 + Math.cos(i * 53.3) * 230 - cam.y + Math.sin(performance.now() / 700 + i) * 4;
    ctx.fillRect(gx, gy, 34, 4);
  }
  // Roads.
  ctx.strokeStyle = '#c9a86a'; ctx.lineCap = 'round';
  for (const road of ROADS) {
    ctx.lineWidth = 46; ctx.beginPath();
    road.forEach(([x, y], i) => i ? ctx.lineTo(x - cam.x, y - cam.y) : ctx.moveTo(x - cam.x, y - cam.y));
    ctx.stroke();
    ctx.strokeStyle = '#d9bc82'; ctx.lineWidth = 34; ctx.stroke(); ctx.strokeStyle = '#c9a86a';
  }
  for (const f of FLOWERS) {
    const sx = f.x - cam.x, sy = f.y - cam.y;
    if (sx < -10 || sy < -10 || sx > cv.width + 10 || sy > cv.height + 10) continue;
    ctx.fillStyle = f.c; ctx.beginPath(); ctx.arc(sx, sy, 4, 0, 6.29); ctx.fill();
  }
}
function shadow(x, y, rx) {
  ctx.fillStyle = 'rgba(20,30,20,.28)';
  ctx.beginPath(); ctx.ellipse(x, y, rx, rx * 0.34, 0, 0, 6.29); ctx.fill();
}
function drawTree(t, cam) {
  const x = t.x - cam.x, y = t.y - cam.y, s = t.s;
  shadow(x, y, 30 * s);
  ctx.fillStyle = '#6b4a2f'; ctx.fillRect(x - 5 * s, y - 26 * s, 10 * s, 28 * s);
  if (t.pine) {
    ctx.fillStyle = '#2e5d3a';
    for (let i = 0; i < 3; i++) {
      const w = (44 - i * 11) * s, ty = y - (24 + i * 30) * s;
      ctx.beginPath(); ctx.moveTo(x - w, ty); ctx.lineTo(x + w, ty); ctx.lineTo(x, ty - 52 * s); ctx.fill();
    }
    ctx.fillStyle = 'rgba(255,255,255,.5)';
    ctx.beginPath(); ctx.moveTo(x - 12 * s, y - 118 * s); ctx.lineTo(x + 12 * s, y - 118 * s); ctx.lineTo(x, y - 140 * s); ctx.fill();
  } else {
    const greens = ['#4d8a3d', '#5da04a', '#3f7a34'];
    [[0, -62, 40], [-30, -42, 30], [30, -42, 30]].forEach(([ox, oy, r], i) => {
      ctx.fillStyle = greens[(i + Math.floor(t.hue * 3)) % 3];
      ctx.beginPath(); ctx.arc(x + ox * s, y + oy * s, r * s, 0, 6.29); ctx.fill();
    });
    ctx.fillStyle = 'rgba(255,220,120,.28)';
    ctx.beginPath(); ctx.arc(x - 14 * s, y - 78 * s, 10 * s, 0, 6.29); ctx.fill();
  }
}
function drawHouse(h, cam) {
  const x = h.x - cam.x, y = h.y - cam.y;
  shadow(x, y + h.h / 2, h.w * 0.62);
  ctx.fillStyle = '#f3e5c8'; ctx.fillRect(x - h.w / 2, y - h.h / 2, h.w, h.h);
  ctx.strokeStyle = '#8a6a44'; ctx.lineWidth = 4; ctx.strokeRect(x - h.w / 2, y - h.h / 2, h.w, h.h);
  ctx.fillStyle = h.roof;
  ctx.beginPath();
  ctx.moveTo(x - h.w / 2 - 14, y - h.h / 2); ctx.lineTo(x, y - h.h / 2 - 52); ctx.lineTo(x + h.w / 2 + 14, y - h.h / 2);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#5d4030'; ctx.fillRect(x - 13, y + h.h / 2 - 44, 26, 44);
  ctx.fillStyle = '#ffd98a';
  ctx.fillRect(x - h.w / 2 + 14, y - 8, 22, 22); ctx.fillRect(x + h.w / 2 - 36, y - 8, 22, 22);
  ctx.fillStyle = '#3a2c1c'; ctx.font = 'bold 17px Georgia'; ctx.textAlign = 'center';
  ctx.fillText(h.name, x, y + h.h / 2 + 24);
}
function drawBeacon(b, cam, t) {
  const x = b.x - cam.x, y = b.y - cam.y;
  if (b.lit) {
    const g = ctx.createRadialGradient(x, y - 90, 10, x, y - 90, 260);
    g.addColorStop(0, 'rgba(255,190,80,.5)'); g.addColorStop(1, 'rgba(255,190,80,0)');
    ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y - 90, 260, 0, 6.29); ctx.fill();
    ctx.fillStyle = 'rgba(255,210,110,.28)';
    ctx.beginPath(); ctx.moveTo(x - 16, y - 104); ctx.lineTo(x + 16, y - 104);
    ctx.lineTo(x + 58, y - 430); ctx.lineTo(x - 58, y - 430); ctx.closePath(); ctx.fill();
  }
  shadow(x, y, 44);
  ctx.fillStyle = '#8d8578';
  ctx.beginPath(); ctx.moveTo(x - 34, y); ctx.lineTo(x - 20, y - 96); ctx.lineTo(x + 20, y - 96); ctx.lineTo(x + 34, y); ctx.fill();
  ctx.strokeStyle = '#655d4f'; ctx.lineWidth = 3;
  for (let i = 1; i < 4; i++) { ctx.beginPath(); ctx.moveTo(x - 34 + i * 4, y - i * 24); ctx.lineTo(x + 34 - i * 4, y - i * 24); ctx.stroke(); }
  ctx.fillStyle = '#4a4238'; ctx.fillRect(x - 27, y - 112, 54, 18);
  if (b.lit) {
    const fl = Math.sin(t / 90 + b.x) * 5;
    ctx.fillStyle = '#ff9a2e';
    ctx.beginPath(); ctx.moveTo(x - 17, y - 112); ctx.quadraticCurveTo(x + fl, y - 168, x + 17, y - 112); ctx.fill();
    ctx.fillStyle = '#ffd23e';
    ctx.beginPath(); ctx.moveTo(x - 9, y - 112); ctx.quadraticCurveTo(x - fl / 2, y - 146, x + 9, y - 112); ctx.fill();
  } else {
    ctx.fillStyle = '#5a5348'; ctx.font = 'bold 30px Georgia'; ctx.textAlign = 'center';
    ctx.fillText('?', x, y - 124);
  }
  ctx.fillStyle = '#fff8e7'; ctx.font = 'bold 19px Georgia'; ctx.textAlign = 'center';
  ctx.shadowColor = 'rgba(0,0,0,.8)'; ctx.shadowBlur = 5;
  ctx.fillText(b.name, x, y + 30); ctx.shadowBlur = 0;
}
function drawPerson(x, y, color, dir, walk, isPlayer, swing) {
  ctx.save(); ctx.translate(x, y); ctx.scale(1.45, 1.45); ctx.translate(-x, -y);
  shadow(x, y + 4, 20);
  const bob = Math.abs(Math.sin(walk)) * 4;
  ctx.fillStyle = color; // cloak
  ctx.beginPath(); ctx.moveTo(x - 16, y + 2); ctx.quadraticCurveTo(x, y - 52 - bob, x + 16, y + 2); ctx.fill();
  ctx.fillStyle = '#f2c79b'; ctx.beginPath(); ctx.arc(x, y - 44 - bob, 12, 0, 6.29); ctx.fill();
  ctx.fillStyle = isPlayer ? '#b5542f' : '#4a4238'; // hood / hat
  ctx.beginPath(); ctx.arc(x, y - 50 - bob, 13, Math.PI, 0); ctx.fill();
  ctx.fillRect(x - 16, y - 52 - bob, 32, 5);
  if (isPlayer) {
    const sx = x + Math.cos(dir) * 22, sy = y - 26 - bob + Math.sin(dir) * 14;
    ctx.strokeStyle = '#dfe6ee'; ctx.lineWidth = 5; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(sx, sy);
    ctx.lineTo(sx + Math.cos(dir + swing) * 34, sy + Math.sin(dir + swing) * 34); ctx.stroke();
    ctx.fillStyle = '#ffb03a'; // carried ember lantern
    ctx.beginPath(); ctx.arc(x - Math.cos(dir) * 20, y - 18 - bob, 7 + Math.sin(walk * 2) * 1.5, 0, 6.29); ctx.fill();
  }
  ctx.restore();
}
function drawWolf(w, cam) {
  const x = w.x - cam.x, y = w.y - cam.y;
  shadow(x, y + 4, 30);
  const run = Math.sin(w.leg) * 7;
  ctx.strokeStyle = '#3d4450'; ctx.lineWidth = 6; ctx.lineCap = 'round';
  [[-16, run], [14, -run]].forEach(([ox, oy]) => {
    ctx.beginPath(); ctx.moveTo(x + ox, y - 12); ctx.lineTo(x + ox + oy, y + 6); ctx.stroke();
  });
  ctx.fillStyle = '#525c6b';
  ctx.beginPath(); ctx.ellipse(x, y - 22, 34, 17, 0, 0, 6.29); ctx.fill();
  const hx = x + Math.cos(w.dir) * 36, hy = y - 30 + Math.sin(w.dir) * 10;
  ctx.beginPath(); ctx.ellipse(hx, hy, 17, 12, w.dir, 0, 6.29); ctx.fill();
  ctx.fillStyle = '#3d4450';
  ctx.beginPath(); ctx.moveTo(hx - 8, hy - 10); ctx.lineTo(hx - 2, hy - 24); ctx.lineTo(hx + 5, hy - 10); ctx.fill();
  ctx.fillStyle = '#ffcf4d'; // warden eyes
  ctx.beginPath(); ctx.arc(hx + Math.cos(w.dir) * 8, hy - 3, 3.4, 0, 6.29); ctx.fill();
  ctx.strokeStyle = '#525c6b'; ctx.lineWidth = 7;
  ctx.beginPath(); ctx.moveTo(x - Math.cos(w.dir) * 32, y - 26);
  ctx.quadraticCurveTo(x - Math.cos(w.dir) * 52, y - 40, x - Math.cos(w.dir) * 58, y - 22); ctx.stroke();
}
function drawShard(s, cam, t) {
  const x = s.x - cam.x, y = s.y - cam.y + Math.sin(t / 420 + s.bob) * 7;
  const g = ctx.createRadialGradient(x, y, 2, x, y, 46);
  g.addColorStop(0, 'rgba(255,220,120,.75)'); g.addColorStop(1, 'rgba(255,220,120,0)');
  ctx.fillStyle = g; ctx.beginPath(); ctx.arc(x, y, 46, 0, 6.29); ctx.fill();
  ctx.fillStyle = '#ffd23e';
  ctx.beginPath(); ctx.moveTo(x, y - 22); ctx.lineTo(x + 13, y); ctx.lineTo(x, y + 22); ctx.lineTo(x - 13, y); ctx.fill();
  ctx.fillStyle = '#fff3c4';
  ctx.beginPath(); ctx.moveTo(x, y - 22); ctx.lineTo(x + 13, y); ctx.lineTo(x, y); ctx.fill();
}
function drawMinimap(state) {
  const W = mapCv.width, H = mapCv.height, sx = W / WORLD.w, sy = H / WORLD.h;
  mapCtx.fillStyle = '#22303c'; mapCtx.fillRect(0, 0, W, H);
  for (const z of ZONES) {
    mapCtx.fillStyle = z.ground;
    mapCtx.beginPath(); mapCtx.ellipse(z.x * sx, z.y * sy, z.rx * sx, z.ry * sy, 0, 0, 6.29); mapCtx.fill();
  }
  // Fog of war: unlit country stays grey, each beacon clears its country.
  mapCtx.fillStyle = 'rgba(38,48,60,.9)'; mapCtx.fillRect(0, 0, W, H);
  // Reveal cleared country by redrawing terrain inside lit circles.
  mapCtx.save(); mapCtx.beginPath();
  for (const b of BEACONS) if (b.lit) { mapCtx.moveTo(b.x * sx + 44, b.y * sy); mapCtx.arc(b.x * sx, b.y * sy, 44, 0, 6.29); }
  mapCtx.moveTo(state.p.x * sx + 36, state.p.y * sy); mapCtx.arc(state.p.x * sx, state.p.y * sy, 36, 0, 6.29);
  mapCtx.clip();
  for (const z of ZONES) {
    mapCtx.fillStyle = z.ground;
    mapCtx.beginPath(); mapCtx.ellipse(z.x * sx, z.y * sy, z.rx * sx, z.ry * sy, 0, 0, 6.29); mapCtx.fill();
  }
  mapCtx.restore();
  for (const b of BEACONS) {
    mapCtx.fillStyle = b.lit ? '#ffb03a' : '#cfd8e0';
    mapCtx.beginPath(); mapCtx.arc(b.x * sx, b.y * sy, b.lit ? 6 : 4, 0, 6.29); mapCtx.fill();
    if (!b.lit) { mapCtx.strokeStyle = '#ffb03a'; mapCtx.lineWidth = 2; mapCtx.stroke(); }
  }
  mapCtx.fillStyle = '#fff';
  mapCtx.beginPath(); mapCtx.arc(state.p.x * sx, state.p.y * sy, 5, 0, 6.29); mapCtx.fill();
  mapCtx.strokeStyle = '#b5542f'; mapCtx.lineWidth = 2.5; mapCtx.stroke();
}
