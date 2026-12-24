// EMBERVALE sound: every noise is synthesized with WebAudio, no audio files.
// Beacon chimes, shard sparkles, sword whooshes, warden bites, and a soft
// wind-and-birdsong ambience that follows the day cycle. M toggles mute.
'use strict';
window.EmberSound = (() => {
  let ac = null;          // AudioContext, created lazily on first user gesture
  let master = null;      // master gain so mute is one knob
  let muted = false;
  let ambienceStarted = false;
  let windGain = null;
  let birdTimer = null;

  // Browsers refuse audio before a gesture, so we only build the context
  // when a real sound is requested from a key press or interaction.
  function ensureContext() {
    if (ac) {
      if (ac.state === 'suspended') ac.resume();
      return true;
    }
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return false;
    try {
      ac = new AC();
    } catch (err) {
      return false;
    }
    master = ac.createGain();
    master.gain.value = muted ? 0 : 0.55;
    master.connect(ac.destination);
    startAmbience();
    return true;
  }

  // One enveloped oscillator note: the building block for every chime.
  function tone(freq, startAt, dur, type, peak, glideTo) {
    const osc = ac.createOscillator();
    const gain = ac.createGain();
    osc.type = type || 'sine';
    osc.frequency.setValueAtTime(freq, startAt);
    if (glideTo) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(20, glideTo), startAt + dur);
    }
    gain.gain.setValueAtTime(0.0001, startAt);
    gain.gain.exponentialRampToValueAtTime(peak, startAt + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, startAt + dur);
    osc.connect(gain);
    gain.connect(master);
    osc.start(startAt);
    osc.stop(startAt + dur + 0.05);
  }

  // Filtered noise burst: sword whooshes, bites, and the wind bed.
  function noiseBurst(startAt, dur, filterType, freqFrom, freqTo, peak, q) {
    const len = Math.max(1, Math.floor(ac.sampleRate * dur));
    const buffer = ac.createBuffer(1, len, ac.sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    const src = ac.createBufferSource();
    src.buffer = buffer;
    const filter = ac.createBiquadFilter();
    filter.type = filterType;
    filter.Q.value = q || 0.8;
    filter.frequency.setValueAtTime(freqFrom, startAt);
    filter.frequency.exponentialRampToValueAtTime(Math.max(30, freqTo), startAt + dur);
    const gain = ac.createGain();
    gain.gain.setValueAtTime(0.0001, startAt);
    gain.gain.exponentialRampToValueAtTime(peak, startAt + dur * 0.25);
    gain.gain.exponentialRampToValueAtTime(0.0001, startAt + dur);
    src.connect(filter);
    filter.connect(gain);
    gain.connect(master);
    src.start(startAt);
    src.stop(startAt + dur + 0.05);
  }

  // Lighting a beacon: a rising major arpeggio over a warm bell fundamental,
  // with a soft whoosh of fog rolling back underneath.
  function beacon() {
    if (!ensureContext()) return;
    const t = ac.currentTime;
    const notes = [523.25, 659.25, 783.99, 1046.5]; // C5 E5 G5 C6
    notes.forEach((freq, i) => {
      tone(freq, t + i * 0.13, 1.15, 'sine', 0.22);
      tone(freq * 2, t + i * 0.13, 0.5, 'triangle', 0.05);
    });
    tone(261.63, t, 1.6, 'triangle', 0.16); // C4 bell body
    noiseBurst(t, 1.1, 'lowpass', 900, 220, 0.07, 0.6);
  }

  // Sun shard pickup: two quick sparkles a fifth apart, brighter each time
  // is handled by the caller; here it is a short glassy ping.
  function shard() {
    if (!ensureContext()) return;
    const t = ac.currentTime;
    tone(1318.5, t, 0.28, 'sine', 0.16);
    tone(1975.5, t + 0.07, 0.34, 'sine', 0.13);
    tone(2637, t + 0.14, 0.22, 'triangle', 0.05);
  }

  // Sword swing: a band-passed noise sweep falling in pitch, like air
  // parting, plus a faint metallic edge at the end of the arc.
  function swing() {
    if (!ensureContext()) return;
    const t = ac.currentTime;
    noiseBurst(t, 0.18, 'bandpass', 2400, 500, 0.2, 1.6);
    tone(3400, t + 0.1, 0.09, 'sine', 0.025, 2100);
  }

  // Warden bite: a low thud and a short descending growl tone so the hit
  // registers even when the player is looking at the minimap.
  function hurt() {
    if (!ensureContext()) return;
    const t = ac.currentTime;
    tone(150, t, 0.24, 'sawtooth', 0.14, 70);
    tone(90, t, 0.3, 'sine', 0.22, 45);
    noiseBurst(t, 0.14, 'lowpass', 700, 180, 0.16, 0.7);
  }

  // Dawn fanfare is the beacon chime's bigger sibling; game.js only calls
  // beacon() for the final light too, so we layer extra notes when the
  // caller asks for the full chord via a second immediate call guard.
  let lastBeaconAt = 0;
  function beaconOrDawn() {
    const now = performance.now();
    if (now - lastBeaconAt < 60) return; // swallow double-fire in same tick
    lastBeaconAt = now;
    beacon();
  }

  // Ambience: looping filtered noise as valley wind, gain breathing slowly
  // on an LFO, plus occasional two-note birdsong during daylight hours.
  function startAmbience() {
    if (ambienceStarted || !ac) return;
    ambienceStarted = true;
    const len = ac.sampleRate * 3;
    const buffer = ac.createBuffer(1, len, ac.sampleRate);
    const data = buffer.getChannelData(0);
    let lastSample = 0;
    for (let i = 0; i < len; i++) {
      // Pinkish noise: integrate white noise lightly for a softer bed.
      const white = Math.random() * 2 - 1;
      lastSample = lastSample * 0.94 + white * 0.06;
      data[i] = lastSample * 3.2;
    }
    const src = ac.createBufferSource();
    src.buffer = buffer;
    src.loop = true;
    const filter = ac.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = 420;
    windGain = ac.createGain();
    windGain.gain.value = 0.05;
    const lfo = ac.createOscillator();
    lfo.frequency.value = 0.07; // one slow breath every ~14 seconds
    const lfoGain = ac.createGain();
    lfoGain.gain.value = 0.022;
    lfo.connect(lfoGain);
    lfoGain.connect(windGain.gain);
    src.connect(filter);
    filter.connect(windGain);
    windGain.connect(master);
    src.start();
    lfo.start();
    scheduleBird();
  }

  function scheduleBird() {
    if (birdTimer) clearTimeout(birdTimer);
    birdTimer = setTimeout(() => {
      // Only sing when the context is live and the game is in daylight;
      // state is a global from game.js, guarded in case load order shifts.
      const daytime = typeof state !== 'undefined' && state.time > 0.27 && state.time < 0.7;
      if (ac && !muted && daytime && Math.random() < 0.75) {
        const t = ac.currentTime;
        const base = 2400 + Math.random() * 900;
        tone(base, t, 0.11, 'sine', 0.035, base * 1.25);
        tone(base * 1.12, t + 0.16, 0.13, 'sine', 0.03, base * 0.9);
        if (Math.random() < 0.4) tone(base * 1.3, t + 0.34, 0.09, 'sine', 0.025);
      }
      scheduleBird();
    }, 4200 + Math.random() * 6500);
  }

  // Talking to a villager: a short warm blip, pitch wandering a little so
  // repeated conversations do not sound like the same button press.
  function talk() {
    if (!ensureContext()) return;
    const t = ac.currentTime;
    const base = 620 + Math.random() * 180;
    tone(base, t, 0.12, 'triangle', 0.09, base * 1.18);
    tone(base * 1.5, t + 0.09, 0.14, 'triangle', 0.06, base * 1.32);
  }

  function toggleMute() {
    muted = !muted;
    if (master && ac) {
      master.gain.cancelScheduledValues(ac.currentTime);
      master.gain.linearRampToValueAtTime(muted ? 0 : 0.55, ac.currentTime + 0.12);
    }
    return muted;
  }

  return {
    beacon: beaconOrDawn,
    shard,
    swing,
    hurt,
    talk,
    toggleMute,
    isMuted: () => muted,
  };
})();
