// EMBERVALE effects: a living overlay drawn after the fog vignette.
// Fireflies drift at dusk and night, embers rise from lit beacons, sparkles
// orbit unlit beacons to draw the eye, and dawn rays sweep the valley once
// every beacon burns. Pure canvas, no assets, deterministic per-particle
// seeds so screenshot states look composed rather than random.
'use strict';
window.EmberEffects = (() => {
  // Small seeded RNG so particle fields are stable frame to frame; each
  // particle stores its own seed and we derive motion from time alone.
  function seeded(seed) {
    let s = seed >>> 0;
    return () => {
      s = (s * 1664525 + 1013904223) >>> 0;
      return s / 4294967296;
    };
  }

  const FIREFLY_COUNT = 46;
  const fireflies = [];
  {
    const rand = seeded(20261224);
    for (let i = 0; i < FIREFLY_COUNT; i++) {
      fireflies.push({
        // Position as a fraction of the screen so they wrap naturally
        // when the camera moves; drift is layered sine wander.
        fx: rand(),
        fy: rand(),
        phase: rand() * Math.PI * 2,
        speed: 0.25 + rand() * 0.55,
        radius: 1.6 + rand() * 2.2,
        blink: 0.6 + rand() * 1.7,
      });
    }
  }

  const EMBERS_PER_BEACON = 14;
  const embers = [];
  {
    const rand = seeded(815);
    for (let b = 0; b < 8; b++) {
      for (let i = 0; i < EMBERS_PER_BEACON; i++) {
        embers.push({
          beacon: b,
          offset: rand(),
          sway: rand() * Math.PI * 2,
          rise: 0.5 + rand() * 0.7,
          size: 1.4 + rand() * 2.4,
        });
      }
    }
  }

  // Camera math mirrors game.js draw(): clamp player-centred view.
  function cameraFor(cv, state) {
    return {
      x: Math.max(0, Math.min(WORLD.w - cv.width, state.p.x - cv.width / 2)),
      y: Math.max(0, Math.min(WORLD.h - cv.height, state.p.y - cv.height / 2)),
    };
  }

  function litCount() {
    return BEACONS.filter((b) => b.lit).length;
  }

  // Fireflies belong to dusk and night; they fade in as the sun drops and
  // are gone by mid-morning. Alpha follows the same curve as the tint.
  function drawFireflies(ctx, cv, state, now) {
    const dusk = Math.max(0, 1 - Math.abs(state.time - 0.72) * 5);
    const night = Math.max(0, Math.sin((state.time - 0.72) * Math.PI * 2));
    const strength = state.won ? 0.25 : Math.min(1, dusk + night);
    if (strength <= 0.02) return;
    const t = now / 1000;
    ctx.save();
    for (const f of fireflies) {
      const wanderX = Math.sin(t * f.speed + f.phase) * 34
        + Math.sin(t * f.speed * 2.7 + f.phase * 1.7) * 12;
      const wanderY = Math.cos(t * f.speed * 0.8 + f.phase * 1.3) * 22
        + Math.sin(t * f.speed * 1.9 + f.phase) * 8;
      // Slow parallax against the player so the field feels world-anchored.
      const px = ((f.fx * cv.width - state.p.x * 0.12 + wanderX) % cv.width + cv.width) % cv.width;
      const py = ((f.fy * cv.height - state.p.y * 0.12 + wanderY) % cv.height + cv.height) % cv.height;
      const pulse = 0.35 + 0.65 * Math.abs(Math.sin(t * f.blink + f.phase));
      const alpha = strength * pulse * 0.85;
      const glow = ctx.createRadialGradient(px, py, 0, px, py, f.radius * 5);
      glow.addColorStop(0, `rgba(255,240,170,${alpha})`);
      glow.addColorStop(0.4, `rgba(255,214,110,${alpha * 0.45})`);
      glow.addColorStop(1, 'rgba(255,214,110,0)');
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(px, py, f.radius * 5, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = `rgba(255,250,220,${alpha})`;
      ctx.beginPath();
      ctx.arc(px, py, f.radius * 0.55, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  // Embers climb from every lit beacon in view, shrinking and cooling from
  // white-gold to deep orange as they rise and sway on the valley wind.
  function drawBeaconEmbers(ctx, cv, state, now) {
    const cam = cameraFor(cv, state);
    const t = now / 1000;
    ctx.save();
    for (const e of embers) {
      const beacon = BEACONS[e.beacon];
      if (!beacon || !beacon.lit) continue;
      const bx = beacon.x - cam.x;
      const by = beacon.y - cam.y;
      if (bx < -80 || bx > cv.width + 80 || by < -160 || by > cv.height + 40) continue;
      const life = (t * 0.14 * e.rise + e.offset) % 1; // 0 at flame, 1 spent
      const risePx = life * 130;
      const swayPx = Math.sin(t * 1.6 + e.sway + life * 5) * (6 + life * 16);
      const x = bx + swayPx;
      const y = by - 46 - risePx;
      const alpha = (1 - life) * 0.9;
      const size = e.size * (1 - life * 0.6);
      const heat = 1 - life;
      const red = 255;
      const green = Math.round(120 + heat * 110);
      const blue = Math.round(30 + heat * 120);
      ctx.fillStyle = `rgba(${red},${green},${blue},${alpha})`;
      ctx.beginPath();
      ctx.arc(x, y, size, 0, Math.PI * 2);
      ctx.fill();
      if (heat > 0.65) {
        ctx.fillStyle = `rgba(255,246,210,${alpha * 0.8})`;
        ctx.beginPath();
        ctx.arc(x, y, size * 0.45, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.restore();
  }

  // Unlit beacons get a slow ring of cold sparkles: visible through fog at
  // the edge of sight, quietly saying "this one still sleeps".
  function drawUnlitSparkles(ctx, cv, state, now) {
    const cam = cameraFor(cv, state);
    const t = now / 1000;
    ctx.save();
    BEACONS.forEach((beacon, idx) => {
      if (beacon.lit) return;
      const bx = beacon.x - cam.x;
      const by = beacon.y - cam.y - 52;
      if (bx < -60 || bx > cv.width + 60 || by < -60 || by > cv.height + 60) return;
      for (let i = 0; i < 6; i++) {
        const ang = t * 0.55 + (i / 6) * Math.PI * 2 + idx;
        const orbit = 30 + Math.sin(t * 1.3 + i * 1.7) * 7;
        const x = bx + Math.cos(ang) * orbit;
        const y = by + Math.sin(ang) * orbit * 0.55;
        const twinkle = 0.3 + 0.7 * Math.abs(Math.sin(t * 2.1 + i * 2.4 + idx));
        ctx.fillStyle = `rgba(190,220,255,${0.55 * twinkle})`;
        ctx.beginPath();
        ctx.arc(x, y, 2.1, 0, Math.PI * 2);
        ctx.fill();
        ctx.strokeStyle = `rgba(220,238,255,${0.4 * twinkle})`;
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(x - 5, y);
        ctx.lineTo(x + 5, y);
        ctx.moveTo(x, y - 5);
        ctx.lineTo(x, y + 5);
        ctx.stroke();
      }
    });
    ctx.restore();
  }

  // When the eighth beacon catches, dawn is not just a banner: warm rays
  // fan from the top of the screen and a gold wash settles over the fog.
  function drawDawnRays(ctx, cv, state, now) {
    if (!state.won) return;
    const t = now / 1000;
    ctx.save();
    const wash = ctx.createLinearGradient(0, 0, 0, cv.height);
    wash.addColorStop(0, 'rgba(255,214,130,0.20)');
    wash.addColorStop(0.55, 'rgba(255,190,110,0.07)');
    wash.addColorStop(1, 'rgba(255,180,100,0)');
    ctx.fillStyle = wash;
    ctx.fillRect(0, 0, cv.width, cv.height);
    const originX = cv.width * 0.5;
    const originY = -cv.height * 0.35;
    for (let i = 0; i < 9; i++) {
      const sway = Math.sin(t * 0.22 + i * 1.31) * 0.018;
      const ang = Math.PI / 2 + (i - 4) * 0.16 + sway;
      const spread = 0.035 + 0.012 * Math.sin(t * 0.4 + i * 2.2);
      const len = cv.height * 1.7;
      const alpha = 0.05 + 0.035 * (0.5 + 0.5 * Math.sin(t * 0.5 + i * 1.9));
      ctx.fillStyle = `rgba(255,226,160,${alpha})`;
      ctx.beginPath();
      ctx.moveTo(originX, originY);
      ctx.lineTo(originX + Math.cos(ang - spread) * len, originY + Math.sin(ang - spread) * len);
      ctx.lineTo(originX + Math.cos(ang + spread) * len, originY + Math.sin(ang + spread) * len);
      ctx.closePath();
      ctx.fill();
    }
    ctx.restore();
  }

  // Hurt flash: a red edge vignette while the player's hurt timer runs, so
  // a bite from off-screen still reads instantly.
  function drawHurtFlash(ctx, cv, state) {
    if (!state.p || state.p.hurtT <= 0) return;
    const strength = Math.min(0.4, state.p.hurtT * 0.45);
    const grad = ctx.createRadialGradient(
      cv.width / 2, cv.height / 2, cv.height * 0.34,
      cv.width / 2, cv.height / 2, cv.height * 0.78,
    );
    grad.addColorStop(0, 'rgba(200,40,30,0)');
    grad.addColorStop(1, `rgba(200,40,30,${strength})`);
    ctx.save();
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, cv.width, cv.height);
    ctx.restore();
  }

  // Sprint dust: when the player runs, soft puffs kick up behind their
  // heels. Positions are derived from the walk cycle so no state is kept.
  function drawSprintDust(ctx, cv, state, now) {
    if (!state.p || state.won) return;
    const cam = cameraFor(cv, state);
    const px = state.p.x - cam.x;
    const py = state.p.y - cam.y + 26;
    const running = state.keys && state.keys.shift;
    if (!running) return;
    ctx.save();
    for (let i = 0; i < 5; i++) {
      const phase = (now / 240 + i * 0.37) % 1;
      const back = 14 + phase * 34;
      const x = px - Math.cos(state.p.dir) * back + Math.sin(i * 2.4) * 5;
      const y = py - Math.sin(state.p.dir) * back * 0.6 - phase * 7;
      const alpha = (1 - phase) * 0.28;
      ctx.fillStyle = `rgba(226,214,190,${alpha})`;
      ctx.beginPath();
      ctx.arc(x, y, 4 + phase * 8, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  function draw(ctx, cv, state, now) {
    if (!ctx || !cv || !state) return;
    drawUnlitSparkles(ctx, cv, state, now);
    drawBeaconEmbers(ctx, cv, state, now);
    drawFireflies(ctx, cv, state, now);
    drawDawnRays(ctx, cv, state, now);
    drawSprintDust(ctx, cv, state, now);
    drawHurtFlash(ctx, cv, state);
    // Keep a tiny public readout for debugging overlays and tests.
    draw.lastLit = litCount();
  }

  return { draw };
})();
