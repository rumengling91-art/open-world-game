// EMBERVALE game logic: explore, light beacons, fog recedes, wardens quicken.
'use strict';
const $ = (id) => document.getElementById(id);
const state = {
  p: { x: 880, y: 1240, dir: -Math.PI / 2, walk: 0, hp: 5, stamina: 1, swing: 0, swingT: 0, hurtT: 0 },
  wolves: [], keys: {}, time: 0.32, // 0 dawn .. 0.5 noon .. 1 midnight
  shards: 0, toast: '', toastT: 0, won: false, questIdx: 0, started: performance.now(),
};
const litCount = () => BEACONS.filter((b) => b.lit).length;
const fogPct = () => Math.round(100 - (litCount() / BEACONS.length) * 100);
const wardenSpeed = () => 118 + litCount() * 13; // the cost: every beacon quickens them
function spawnWolves(n) {
  for (let i = 0; i < n; i++) {
    const a = rng() * 6.28, d = 620 + rng() * 500;
    state.wolves.push({
      x: Math.min(WORLD.w - 80, Math.max(80, state.p.x + Math.cos(a) * d)),
      y: Math.min(WORLD.h - 80, Math.max(80, state.p.y + Math.sin(a) * d)),
      dir: 0, leg: rng() * 6, hp: 2, biteT: 0, fleeT: 0,
    });
  }
}
spawnWolves(5);
function toast(msg) { state.toast = msg; state.toastT = 4.2; $('toast').textContent = msg; }
function nearest(list, maxD) {
  let best = null, bd = maxD;
  for (const o of list) {
    const d = Math.hypot(o.x - state.p.x, o.y - state.p.y);
    if (d < bd) { bd = d; best = o; }
  }
  return best;
}
function interactTarget() {
  const b = nearest(BEACONS.filter((x) => !x.lit), 95);
  if (b) return { kind: 'beacon', obj: b, label: `E — Light the ${b.name}` };
  const n = nearest(NPCS, 80);
  if (n) return { kind: 'npc', obj: n, label: `E — Talk to ${n.name}` };
  return null;
}
function doInteract() {
  const t = interactTarget();
  if (!t) return;
  if (t.kind === 'npc') {
    if (window.EmberSound) EmberSound.talk();
    toast(`${t.obj.name}: “${t.obj.line}”`);
    return;
  }
  t.obj.lit = true;
  state.questIdx = QUEST_ORDER.findIndex((i) => !BEACONS[i].lit);
  spawnWolves(2);
  if (window.EmberSound) EmberSound.beacon();
  if (litCount() === BEACONS.length) {
    state.won = true;
    const mins = Math.round((performance.now() - state.started) / 60000);
    $('banner').innerHTML = `☀ DAWN RETURNS ☀<div class="sub">All 8 beacons lit · ${state.shards}/12 sun shards · ${mins} min</div>`;
    $('banner').style.display = 'block';
    toast('The fog breaks. Embervale wakes.');
  } else {
    toast(`${t.obj.name} lit! Fog ${fogPct()}% — but the wardens quicken…`);
  }
}
window.addEventListener('keydown', (e) => {
  state.keys[e.key.toLowerCase()] = true;
  if (e.key === ' ') { e.preventDefault(); swingSword(); }
  if (e.key.toLowerCase() === 'e') doInteract();
  if (e.key.toLowerCase() === 'm' && window.EmberSound) EmberSound.toggleMute();
});
window.addEventListener('keyup', (e) => { state.keys[e.key.toLowerCase()] = false; });
function swingSword() {
  if (state.p.swingT > 0) return;
  state.p.swingT = 0.32;
  if (window.EmberSound) EmberSound.swing();
  for (const w of state.wolves) {
    const d = Math.hypot(w.x - state.p.x, w.y - state.p.y);
    const ang = Math.atan2(w.y - state.p.y, w.x - state.p.x);
    let diff = Math.abs(ang - state.p.dir); if (diff > Math.PI) diff = 6.283 - diff;
    if (d < 105 && diff < 1.15) {
      w.hp -= 1; w.fleeT = 1.1;
      w.x += Math.cos(ang) * 46; w.y += Math.sin(ang) * 46;
      if (w.hp <= 0) { toast('Warden driven off! +1 heart'); state.p.hp = Math.min(5, state.p.hp + 1); }
    }
  }
  state.wolves = state.wolves.filter((w) => w.hp > 0);
}
function blocked(x, y) {
  if (x < 50 || y < 50 || x > WORLD.w - 50 || y > WORLD.h - 50) return true;
  for (const h of HOUSES) if (Math.abs(x - h.x) < h.w / 2 + 16 && Math.abs(y - h.y) < h.h / 2 + 16) return true;
  const lakeD = ((x - 2520) / 420) ** 2 + ((y - 1180) / 290) ** 2;
  if (lakeD < 1) return true; // Mirror Lake is for looking, not walking
  return false;
}
let last = performance.now();
function step(now) {
  const dt = Math.min(0.05, (now - last) / 1000); last = now;
  const p = state.p, k = state.keys;
  let dx = (k.d || k.arrowright ? 1 : 0) - (k.a || k.arrowleft ? 1 : 0);
  let dy = (k.s || k.arrowdown ? 1 : 0) - (k.w || k.arrowup ? 1 : 0);
  const moving = dx !== 0 || dy !== 0;
  if (moving) {
    const len = Math.hypot(dx, dy); dx /= len; dy /= len;
    p.dir = Math.atan2(dy, dx);
    const sprint = k.shift && p.stamina > 0.02;
    const speed = sprint ? 392 : 238;
    p.stamina = Math.max(0, Math.min(1, p.stamina + (sprint ? -dt * 0.34 : dt * 0.2)));
    if (!blocked(p.x + dx * speed * dt, p.y)) p.x += dx * speed * dt;
    if (!blocked(p.x, p.y + dy * speed * dt)) p.y += dy * speed * dt;
    p.walk += dt * (sprint ? 13 : 9);
  } else p.stamina = Math.min(1, p.stamina + dt * 0.26);
  if (p.swingT > 0) { p.swingT -= dt; p.swing = Math.sin((0.32 - p.swingT) / 0.32 * Math.PI) * 1.5 - 0.75; }
  else p.swing = 0.35;
  if (p.hurtT > 0) p.hurtT -= dt;
  // Wolves: wardens hunt harder as beacons multiply and night falls.
  const nightBoost = state.time > 0.62 ? 26 : 0;
  for (const w of state.wolves) {
    const d = Math.hypot(p.x - w.x, p.y - w.y);
    w.leg += dt * 11; w.biteT -= dt;
    if (w.fleeT > 0) {
      w.fleeT -= dt; w.dir = Math.atan2(w.y - p.y, w.x - p.x);
      w.x += Math.cos(w.dir) * 260 * dt; w.y += Math.sin(w.dir) * 260 * dt;
    } else if (d < 560) {
      w.dir = Math.atan2(p.y - w.y, p.x - w.x);
      const sp = wardenSpeed() + nightBoost;
      if (d > 52) { w.x += Math.cos(w.dir) * sp * dt; w.y += Math.sin(w.dir) * sp * dt; }
      else if (w.biteT <= 0 && p.hurtT <= 0) {
        w.biteT = 1.15; p.hurtT = 0.9; p.hp -= 1;
        if (window.EmberSound) EmberSound.hurt();
        toast(p.hp > 0 ? 'A warden bites! SPACE to fight back' : 'The fog takes you… you wake in the village');
        if (p.hp <= 0) { p.hp = 5; p.x = 880; p.y = 1240; state.wolves.forEach((x) => { x.fleeT = 3; }); }
      }
    } else {
      w.dir += (rng() - 0.5) * dt * 1.6;
      w.x += Math.cos(w.dir) * 44 * dt; w.y += Math.sin(w.dir) * 44 * dt;
    }
    w.x = Math.max(60, Math.min(WORLD.w - 60, w.x));
    w.y = Math.max(60, Math.min(WORLD.h - 60, w.y));
  }
  for (const s of SHARDS) {
    if (!s.got && Math.hypot(s.x - p.x, s.y - p.y) < 46) {
      s.got = true; state.shards += 1;
      if (window.EmberSound) EmberSound.shard();
      toast(`Sun shard ${state.shards}/12 — stamina restored`);
      p.stamina = 1;
    }
  }
  if (!state.won) state.time = (state.time + dt / 300) % 1; // full day = 5 minutes
  if (state.toastT > 0) { state.toastT -= dt; if (state.toastT <= 0) $('toast').textContent = ''; }
  draw(now);
  requestAnimationFrame(step);
}
function clockLabel() {
  const h = Math.floor(state.time * 24), m = Math.floor((state.time * 24 - h) * 60);
  const icon = state.time > 0.27 && state.time < 0.72 ? '☀' : '☾';
  return `${icon} ${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`;
}
function draw(now) {
  const cam = {
    x: Math.max(0, Math.min(WORLD.w - cv.width, state.p.x - cv.width / 2)),
    y: Math.max(0, Math.min(WORLD.h - cv.height, state.p.y - cv.height / 2)),
  };
  drawGround(cam);
  const sprites = [];
  for (const t of TREES) sprites.push({ y: t.y, f: () => drawTree(t, cam) });
  for (const h of HOUSES) sprites.push({ y: h.y + h.h / 2, f: () => drawHouse(h, cam) });
  for (const b of BEACONS) sprites.push({ y: b.y, f: () => drawBeacon(b, cam, now) });
  for (const r of ROCKS) sprites.push({ y: r.y, f: () => {
    ctx.fillStyle = '#8d9299'; ctx.beginPath();
    ctx.ellipse(r.x - cam.x, r.y - cam.y, 24 * r.s, 16 * r.s, r.rot, 0, 6.29); ctx.fill();
    ctx.fillStyle = '#aab0b8'; ctx.beginPath();
    ctx.ellipse(r.x - cam.x - 6, r.y - cam.y - 6, 13 * r.s, 8 * r.s, r.rot, 0, 6.29); ctx.fill();
  } });
  for (const c of CACTI) sprites.push({ y: c.y, f: () => {
    ctx.strokeStyle = '#4a7d4f'; ctx.lineWidth = 13 * c.s; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(c.x - cam.x, c.y - cam.y); ctx.lineTo(c.x - cam.x, c.y - cam.y - 58 * c.s); ctx.stroke();
    ctx.lineWidth = 9 * c.s;
    ctx.beginPath(); ctx.moveTo(c.x - cam.x, c.y - cam.y - 34 * c.s);
    ctx.lineTo(c.x - cam.x - 20 * c.s, c.y - cam.y - 34 * c.s);
    ctx.lineTo(c.x - cam.x - 20 * c.s, c.y - cam.y - 52 * c.s); ctx.stroke();
  } });
  for (const r of RUINS) sprites.push({ y: r.y, f: () => {
    ctx.fillStyle = 'rgba(20,30,20,.25)';
    ctx.beginPath(); ctx.ellipse(r.x - cam.x, r.y - cam.y, r.w * 0.85, r.w * 0.3, 0, 0, 6.29); ctx.fill();
    ctx.fillStyle = '#b8b2a0';
    ctx.beginPath(); ctx.moveTo(r.x - cam.x - r.w / 2, r.y - cam.y);
    ctx.lineTo(r.x - cam.x - r.w / 2 + 5, r.y - cam.y - r.h);
    ctx.lineTo(r.x - cam.x + r.w / 2 - 5, r.y - cam.y - r.h);
    ctx.lineTo(r.x - cam.x + r.w / 2, r.y - cam.y); ctx.fill();
    ctx.fillStyle = '#9d9784'; ctx.fillRect(r.x - cam.x - r.w / 2 - 4, r.y - cam.y - r.h - 10, r.w + 8, 12);
    ctx.fillStyle = 'rgba(90,130,70,.55)';
    ctx.beginPath(); ctx.ellipse(r.x - cam.x - r.w / 4, r.y - cam.y - r.h * 0.55, 9, 16, 0.4, 0, 6.29); ctx.fill();
    ctx.strokeStyle = 'rgba(90,85,70,.6)'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(r.x - cam.x, r.y - cam.y - r.h + 14);
    ctx.lineTo(r.x - cam.x - 6, r.y - cam.y - r.h / 2); ctx.stroke();
  } });
  for (const n of NPCS) sprites.push({ y: n.y, f: () => {
    drawPerson(n.x - cam.x, n.y - cam.y, n.color, Math.PI / 2, now / 600 + n.x, false, 0);
    ctx.fillStyle = '#fff8e7'; ctx.font = 'bold 17px Georgia'; ctx.textAlign = 'center';
    ctx.shadowColor = 'rgba(0,0,0,.8)'; ctx.shadowBlur = 5;
    ctx.fillText(n.name, n.x - cam.x, n.y - cam.y - 72); ctx.shadowBlur = 0;
  } });
  for (const s of SHARDS) if (!s.got) sprites.push({ y: s.y, f: () => drawShard(s, cam, now) });
  for (const w of state.wolves) sprites.push({ y: w.y, f: () => drawWolf(w, cam) });
  sprites.push({ y: state.p.y, f: () => {
    if (state.p.hurtT > 0 && Math.floor(now / 90) % 2) ctx.globalAlpha = 0.45;
    drawPerson(state.p.x - cam.x, state.p.y - cam.y, '#2e6d8a', state.p.dir, state.p.walk, true, state.p.swing);
    ctx.globalAlpha = 1;
  } });
  sprites.sort((a, b) => a.y - b.y).forEach((s) => s.f());
  // Day/night tint + fog vignette that recedes as beacons are lit.
  const night = state.won ? 0 : Math.max(0, Math.sin((state.time - 0.72) * Math.PI * 2)) * 0.42;
  const dusk = state.won ? 0 : Math.max(0, 1 - Math.abs(state.time - 0.72) * 9) * 0.2;
  if (night > 0) { ctx.fillStyle = `rgba(18,24,58,${night})`; ctx.fillRect(0, 0, cv.width, cv.height); }
  if (dusk > 0) { ctx.fillStyle = `rgba(255,120,50,${dusk})`; ctx.fillRect(0, 0, cv.width, cv.height); }
  const fogR = 460 + litCount() * 105;
  const vg = ctx.createRadialGradient(cv.width / 2, cv.height / 2, fogR * 0.55, cv.width / 2, cv.height / 2, fogR);
  vg.addColorStop(0, 'rgba(210,220,228,0)');
  vg.addColorStop(1, `rgba(198,210,220,${0.7 - litCount() * 0.07})`);
  ctx.fillStyle = vg; ctx.fillRect(0, 0, cv.width, cv.height);
  if (window.EmberEffects) EmberEffects.draw(ctx, cv, state, now);
  // HUD
  $('hearts').textContent = '♥'.repeat(state.p.hp) + '♡'.repeat(5 - state.p.hp);
  $('hearts').style.color = state.p.hp <= 2 ? '#ff7a6b' : '#ff9db0';
  $('staminaFill').style.width = `${state.p.stamina * 100}%`;
  $('questText').textContent = state.won ? 'Dawn returns to Embervale' : QUESTS[Math.max(0, QUEST_ORDER.findIndex((i) => !BEACONS[i].lit))];
  $('stats').innerHTML =
    `✦ BEACONS ${litCount()}/8<br><span class="small">FOG ${fogPct()}% · WARDENS ${wardenSpeed()} · ✦ ${state.shards}/12<br>${clockLabel()} · ${zoneAt(state.p.x, state.p.y).name}</span>`;
  const t = interactTarget();
  $('prompt').style.display = t ? 'block' : 'none';
  if (t) $('prompt').textContent = t.label;
  drawMinimap(state);
}
// Deterministic screenshot states + a self-test hook.
(function setupShot() {
  const q = new URLSearchParams(location.search);
  const shot = q.get('shot');
  if (shot) $('hint').style.display = 'none';
  const light = (n) => BEACONS.forEach((b, i) => { b.lit = i < n; });
  if (shot === 'cover') { // mid-game: 5/8 lit, meadow beacon, wolves closing in
    BEACONS.forEach((b,i)=>{b.lit=[0,1,3,4,6].includes(i);}); state.questIdx = 3; state.shards = 7; state.time = 0.66;
    state.p.x = 1620; state.p.y = 1330; state.p.dir = -0.5; state.p.walk = 2.2;
    state.wolves = [0, 1, 2].map((i) => ({ x: 1420 + i * 90, y: 1480 - i * 40, dir: -0.7, leg: i * 2, hp: 2, biteT: 1, fleeT: 0 }));
    toast('Meadow Beacon lit! Fog 38% — but the wardens quicken…');
  } else if (shot === 'village') {
    light(1); state.time = 0.4; state.p.x = 760; state.p.y = 1280; state.p.dir = -1.2;
    state.wolves = [];
  } else if (shot === 'wilds') {
    BEACONS.forEach((b,i)=>{b.lit=[0,1,6].includes(i);}); state.questIdx = 2; state.shards = 4; state.time = 0.78;
    state.p.x = 2052; state.p.y = 1018; state.p.dir = 0.4; state.p.hp = 4;
    state.wolves = [0, 1].map((i) => ({ x: 1880 + i * 130, y: 1130, dir: -0.4, leg: i * 3, hp: 2, biteT: 1, fleeT: 0 }));
  } else if (shot === 'dawn') {
    light(8); state.won = true; state.shards = 11; state.time = 0.3;
    state.p.x = 2880; state.p.y = 2100; state.p.dir = -1.4; state.wolves = [];
    $('banner').innerHTML = '☀ DAWN RETURNS ☀<div class="sub">All 8 beacons lit · 11/12 sun shards</div>';
    $('banner').style.display = 'block';
  }
  if (q.get('test')) {
    state.keys.d = true;
    setTimeout(() => { swingSword(); doInteract(); }, 500);
    setTimeout(() => {
      document.title = `TEST x=${Math.round(state.p.x)} hp=${state.p.hp} lit=${litCount()} wolves=${state.wolves.length}`;
      const d = document.createElement('div'); d.id = 'testResult'; d.textContent = document.title;
      document.body.appendChild(d);
    }, 1600);
  }
})();
requestAnimationFrame(step);
