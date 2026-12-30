(() => {
  "use strict";

  const AudioCtx = window.AudioContext || window.webkitAudioContext;

  const HAPTIC_PATTERNS = {
    ui: 6,
    prism: 10,
    invalid: [10, 22, 10],
    reflect: 5,
    shield: 18,
    shock: [20, 28, 36],
    coreHit: [32, 24, 42],
    coreDestroy: [55, 35, 85],
    newRecord: [16, 26, 16, 26, 36]
  };

  function createAudio(getSettings, isActive) {
    let ctx = null;
    let compressor = null;
    let sfxBus = null;
    let sfxFilter = null;
    let musicBus = null;
    let musicFilter = null;
    let noiseBuffer = null;

    let muted = false;
    let voices = 0;
    const MAX_VOICES = 14;
    const cooldowns = Object.create(null);

    let scene = null;
    let nextBeat = 0;
    let beat = 0;
    let smoothedIntensity = 0;
    let lastMusicGain = -1;
    let lastFilterFreq = -1;
    let introPlayed = false;

    function init() {
      if (!AudioCtx) return false;
      if (!ctx) {
        ctx = new AudioCtx();
        compressor = ctx.createDynamicsCompressor();
        compressor.threshold.value = -14;
        compressor.knee.value = 18;
        compressor.ratio.value = 5;
        compressor.attack.value = 0.004;
        compressor.release.value = 0.14;
        compressor.connect(ctx.destination);

        // Warm smoothing filter on SFX bus removes harsh digital edge
        sfxFilter = ctx.createBiquadFilter();
        sfxFilter.type = "lowpass";
        sfxFilter.frequency.value = 6800;
        sfxFilter.Q.value = 0.5;
        sfxFilter.connect(compressor);

        sfxBus = ctx.createGain();
        sfxBus.gain.value = 1;
        sfxBus.connect(sfxFilter);

        musicFilter = ctx.createBiquadFilter();
        musicFilter.type = "lowpass";
        musicFilter.frequency.value = 3200;
        musicFilter.Q.value = 0.65;

        musicBus = ctx.createGain();
        musicBus.gain.value = 0;
        musicBus.connect(musicFilter).connect(compressor);
      }
      if (ctx.state === "suspended") {
        ctx.resume().catch(() => {});
      }
      return true;
    }

    function canPlay(category, minGap = 0) {
      const s = getSettings();
      if (muted || !isActive() || document.hidden || !s.effects || !ctx || ctx.state !== "running") return false;
      if (voices >= MAX_VOICES) return false;
      if (category && minGap > 0) {
        const now = ctx.currentTime;
        if (now - (cooldowns[category] || -99) < minGap) return false;
        cooldowns[category] = now;
      }
      return true;
    }

    function trackVoice(source, nodes, startTime, duration) {
      voices++;
      source.onended = () => {
        voices = Math.max(0, voices - 1);
        for (let i = 0; i < nodes.length; i++) {
          try { nodes[i].disconnect(); } catch {}
        }
      };
      source.start(startTime);
      source.stop(startTime + duration + 0.015);
    }

    function playTone(freq, endFreq, duration, type, volume, delay = 0, targetBus = null) {
      const s = getSettings();
      const bus = targetBus || sfxBus;
      if (!bus || !ctx || ctx.state !== "running") return;
      if (!targetBus && (!canPlay() || !s.effects)) return;
      const effScale = targetBus ? 1 : s.effects / 100;
      const peak = Math.max(0.001, volume * effScale);
      const now = ctx.currentTime + delay;
      const osc = ctx.createOscillator();
      const env = ctx.createGain();
      osc.type = type || "sine";
      osc.frequency.setValueAtTime(Math.max(24, freq), now);
      if (endFreq && endFreq !== freq) {
        osc.frequency.exponentialRampToValueAtTime(Math.max(24, endFreq), now + duration);
      }
      env.gain.setValueAtTime(0.0008, now);
      env.gain.exponentialRampToValueAtTime(peak, now + Math.min(0.018, duration * 0.28));
      env.gain.exponentialRampToValueAtTime(0.0008, now + duration);
      osc.connect(env).connect(bus);
      trackVoice(osc, [osc, env], now, duration);
    }

    function ensureNoise() {
      if (noiseBuffer || !ctx) return;
      noiseBuffer = ctx.createBuffer(1, Math.ceil(ctx.sampleRate * 0.42), ctx.sampleRate);
      const data = noiseBuffer.getChannelData(0);
      for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    }

    function playNoise(duration, volume, filterFreq, filterType = "lowpass", delay = 0, targetBus = null) {
      const s = getSettings();
      const bus = targetBus || sfxBus;
      if (!bus || !ctx || ctx.state !== "running") return;
      if (!targetBus && (!canPlay() || !s.effects)) return;
      ensureNoise();
      const effScale = targetBus ? 1 : s.effects / 100;
      const now = ctx.currentTime + delay;
      const src = ctx.createBufferSource();
      src.buffer = noiseBuffer;
      const filter = ctx.createBiquadFilter();
      filter.type = filterType;
      filter.frequency.setValueAtTime(filterFreq, now);
      const env = ctx.createGain();
      env.gain.setValueAtTime(Math.max(0.001, volume * effScale), now);
      env.gain.exponentialRampToValueAtTime(0.0008, now + duration);
      src.connect(filter).connect(env).connect(bus);
      trackVoice(src, [src, filter, env], now, duration);
    }

    function haptic(kind) {
      const s = getSettings();
      if (!s.vibration || !navigator.vibrate || document.hidden) return;
      const pat = HAPTIC_PATTERNS[kind];
      if (pat) {
        try { navigator.vibrate(pat); } catch {}
      }
    }

    // --- Refined Sci-Fi Prismatic Sound Design ---

    function playIntroSignature() {
      if (introPlayed) return;
      if (!init() || !canPlay()) return;
      introPlayed = true;
      // Warm GND orbital swell synchronized to orange arc draw
      playTone(110, 146.83, 0.58, "sine", 0.075, 0.0);
      playTone(220, 293.66, 0.50, "triangle", 0.042, 0.08);
      // Crystalline spectrum refraction chord
      playTone(523.25, 523.25, 0.28, "sine", 0.052, 0.50);
      playTone(659.25, 659.25, 0.30, "triangle", 0.046, 0.60);
      playTone(783.99, 1046.5, 0.42, "sine", 0.058, 0.70);
      playNoise(0.18, 0.022, 4800, "bandpass", 0.50);
    }

    function playLogoReveal() {
      if (!canPlay("logo", 0.3)) return;
      playTone(587.33, 880, 0.24, "sine", 0.052, 0);
      playTone(880, 1174.66, 0.30, "triangle", 0.036, 0.06);
      playNoise(0.14, 0.018, 5200, "highpass", 0.03);
    }

    function uiClick() {
      if (!canPlay("ui", 0.045)) return;
      playTone(660, 880, 0.052, "sine", 0.038);
      haptic("ui");
    }

    function uiTransition() {
      if (!canPlay("uiTrans", 0.09)) return;
      playTone(330, 523.25, 0.09, "triangle", 0.034);
      playTone(659.25, 783.99, 0.085, "sine", 0.02, 0.03);
    }

    function countdownTick(isGo) {
      if (!canPlay("countdown", 0.15)) return;
      if (isGo) {
        playTone(587.33, 880, 0.18, "triangle", 0.08, 0);
        playTone(880, 1174.66, 0.26, "sine", 0.06, 0.04);
      } else {
        playTone(440, 415, 0.11, "triangle", 0.06, 0);
      }
    }

    function laser(shatter) {
      if (!canPlay("laser", 0.082)) return;
      if (shatter) {
        playTone(260, 86, 0.12, "triangle", 0.044);
        playNoise(0.065, 0.026, 1500, "bandpass");
      } else {
        playTone(540, 220, 0.082, "sine", 0.03);
      }
    }

    function prismDraw(mode) {
      if (!canPlay("prism", 0.06)) return;
      if (mode === "split") {
        // Golden twin-crystal harmonic formation
        playTone(587.33, 880, 0.14, "triangle", 0.062, 0);
        playTone(739.99, 1108.73, 0.16, "sine", 0.044, 0.028);
        playNoise(0.05, 0.016, 4600, "highpass", 0.01);
      } else if (mode!=="refract") {
        const hz={reflect:330,absorb:440,focus:220,phase:740}[mode]||493;
        playTone(hz,hz*1.5,.16,"triangle",.055);playTone(hz*2,hz*1.25,.12,"sine",.035,.03);
      } else {
        // Magenta crystal resonance formation
        playTone(493.88, 783.99, 0.13, "triangle", 0.064, 0);
        playTone(659.25, 987.77, 0.15, "sine", 0.042, 0.03);
        playNoise(0.05, 0.015, 4200, "highpass", 0.01);
      }
      haptic("prism");
    }

    function prismBreak(shatteredByBolt = false) {
      if (!canPlay("prismBreak", 0.07)) return;
      playNoise(shatteredByBolt ? 0.16 : 0.10, shatteredByBolt ? 0.075 : 0.04, 4400, "bandpass");
      playTone(shatteredByBolt ? 1120 : 880, 320, 0.14, "sine", shatteredByBolt ? 0.055 : 0.032, 0);
      playTone(shatteredByBolt ? 740 : 620, 220, 0.12, "triangle", shatteredByBolt ? 0.04 : 0.024, 0.025);
    }

    function lab(kind,type) {
      if(!canPlay("lab",kind==="energy"?.20:.09))return;
      const base={refract:495,split:587,reflect:330,absorb:440,focus:260,phase:740}[type]||420;
      if(kind==="wave"||kind==="burst"||kind==="brand"){
        playTone(kind==="burst"?115:220,kind==="burst"?540:440,.22,"sine",.044);
        if(kind==="burst"||kind==="brand"){playTone(660,880,.24,"triangle",.028,.04);playNoise(.12,.018,2500,"bandpass");}
        haptic(kind==="burst"?"shock":"prism");
      }else{
        playTone(base,base*(kind==="energy"?1.65:1.32),.10,"triangle",.027);
        if(kind==="cycle"||kind==="draw")playTone(base*1.5,base*2,.12,"sine",.018,.025);
        if(kind!=="energy")haptic("prism");
      }
    }

    function invalidPlacement() {
      if (!canPlay("invalid", 0.16)) return;
      playTone(170, 115, 0.08, "sine", 0.042);
      haptic("invalid");
    }

    function reflect(bounces, combo = 1) {
      if (!canPlay("reflect", 0.045)) return;
      const scale = [523.25, 587.33, 659.25, 783.99, 880, 1046.5, 1174.66, 1318.51];
      const idx = Math.min(scale.length - 1, Math.max(0, (bounces - 1) * 2 + Math.floor((combo - 1) * 0.5)));
      const base = scale[idx];
      playTone(base, base * 1.18, 0.13, "sine", 0.078);
      if (bounces >= 2) {
        const harm = scale[Math.min(scale.length - 1, idx + 2)];
        playTone(harm, harm * 1.06, 0.17, "triangle", 0.065, 0.018);
      }
      playNoise(0.045, 0.028, 4800, "highpass");
      haptic("reflect");
    }

    function shieldBreak() {
      if (!canPlay("shield", 0.06)) return;
      playNoise(0.15, 0.08, 3900, "bandpass");
      playTone(980, 340, 0.16, "triangle", 0.066);
      playTone(1480, 640, 0.12, "sine", 0.038, 0.02);
      haptic("shield");
    }

    function enemyHit(destroyed) {
      if (!canPlay("hit", 0.05)) return;
      if (destroyed) {
        playNoise(0.22, 0.095, 1250, "lowpass");
        playTone(255, 68, 0.20, "triangle", 0.082);
        playTone(660, 1046, 0.11, "sine", 0.052, 0.015);
      } else {
        playTone(340, 210, 0.085, "triangle", 0.048);
        playNoise(0.07, 0.04, 2400, "lowpass");
      }
    }

    function comboUp(combo) {
      if (combo < 3 || !canPlay("combo", 0.12)) return;
      const pitch = 523.25 * Math.pow(1.12246, Math.min(combo, 8));
      playTone(pitch, pitch * 1.25, 0.14, "sine", 0.048);
    }

    function coreHit() {
      if (!canPlay("coreHit", 0.09)) return;
      playTone(145, 42, 0.32, "sawtooth", 0.11);
      playTone(95, 36, 0.36, "sine", 0.12);
      playNoise(0.22, 0.10, 680, "lowpass");
      haptic("coreHit");
    }

    function coreDestroy() {
      if (!canPlay("coreDestroy", 0.3)) return;
      playTone(185, 34, 0.65, "triangle", 0.13, 0);
      playTone(115, 28, 0.72, "sine", 0.13, 0.05);
      playNoise(0.40, 0.12, 920, "lowpass", 0.02);
      playNoise(0.28, 0.07, 3100, "bandpass", 0.16);
      haptic("coreDestroy");
    }

    function shockwave() {
      if (!canPlay("shock", 0.2)) return;
      playTone(170, 760, 0.36, "sine", 0.105);
      playTone(92, 42, 0.42, "triangle", 0.105);
      playNoise(0.32, 0.08, 1550, "bandpass");
      haptic("shock");
    }

    function waveClear() {
      if (!canPlay("wave", 0.25)) return;
      playTone(440, 440, 0.13, "triangle", 0.062, 0);
      playTone(554.37, 554.37, 0.13, "triangle", 0.062, 0.09);
      playTone(659.25, 880, 0.24, "sine", 0.072, 0.18);
    }

    function newRecord() {
      if (!canPlay("record", 0.4)) return;
      playTone(523.25, 523.25, 0.13, "triangle", 0.068, 0);
      playTone(659.25, 659.25, 0.13, "triangle", 0.068, 0.1);
      playTone(783.99, 783.99, 0.14, "triangle", 0.072, 0.2);
      playTone(1046.5, 1046.5, 0.36, "sine", 0.082, 0.3);
      haptic("newRecord");
    }

    function gameOverMusic() {
      if (!canPlay("gameover", 0.4)) return;
      playTone(329.63, 293.66, 0.34, "triangle", 0.066, 0);
      playTone(261.63, 233.08, 0.38, "triangle", 0.066, 0.24);
      playTone(196.0, 146.83, 0.62, "sine", 0.076, 0.5);
    }

    // --- Adaptive Layered Electronic Music ---
    const menuChords = [
      [130.81, 196.0, 246.94, 293.66],
      [110.0, 164.81, 196.0, 246.94],
      [116.54, 174.61, 220.0, 261.63],
      [98.0, 146.83, 196.0, 246.94]
    ];
    const combatBassCalm = [65.41, 65.41, 77.78, 65.41, 58.27, 58.27, 87.31, 77.78];
    const combatBassDark = [61.74, 61.74, 65.41, 55.0, 58.27, 55.0, 73.42, 65.41];
    const combatArpCalm = [261.63, 311.13, 392.0, 523.25, 392.0, 311.13, 233.08, 349.23];
    const combatArpStorm = [261.63, 277.18, 369.99, 466.16, 369.99, 277.18, 246.94, 329.63];

    function clamp01(v) { return v < 0 ? 0 : v > 1 ? 1 : v; }

    function tickMusic(mode, atmosphereIntensity = 0) {
      if (!musicBus || !ctx || ctx.state !== "running") return;
      const s = getSettings();
      smoothedIntensity += (clamp01(atmosphereIntensity) - smoothedIntensity) * 0.05;

      const playingLike = mode === "playing" || mode === "countdown";
      const audibleMode = mode === "start" || playingLike || mode === "paused";
      let targetVol = (!muted && audibleMode && isActive() && !document.hidden) ? (s.music / 100) : 0;
      if (mode === "paused" || mode === "countdown") targetVol *= 0.32;

      if (Math.abs(targetVol - lastMusicGain) > 0.005) {
        musicBus.gain.setTargetAtTime(targetVol, ctx.currentTime, 0.16);
        lastMusicGain = targetVol;
      }

      const targetFreq = (mode === "paused" || mode === "countdown")
        ? 880
        : mode === "start"
          ? 2400
          : 2500 - smoothedIntensity * 900 + (smoothedIntensity > 0.72 ? (smoothedIntensity - 0.72) * 2200 : 0);
      if (Math.abs(targetFreq - lastFilterFreq) > 25) {
        musicFilter.frequency.setTargetAtTime(targetFreq, ctx.currentTime, 0.28);
        lastFilterFreq = targetFreq;
      }

      if (targetVol < 0.005) {
        scene = null;
        return;
      }

      const musicScene = mode === "start" ? "menu" : "combat";
      if (scene !== musicScene) {
        scene = musicScene;
        nextBeat = ctx.currentTime + 0.05;
        beat = 0;
      }
      if (ctx.currentTime < nextBeat) return;

      const step = beat++ % 16;
      if (musicScene === "menu") {
        const chordIdx = Math.floor(step / 4) % menuChords.length;
        const chord = menuChords[chordIdx];
        if (step % 4 === 0) {
          playTone(chord[0], chord[0], 1.65, "sine", 0.066, 0, musicBus);
          playTone(chord[1], chord[1], 1.55, "triangle", 0.030, 0.02, musicBus);
          playTone(chord[2], chord[2], 1.45, "sine", 0.022, 0.04, musicBus);
        }
        const arpNote = chord[step % chord.length] * (step % 8 >= 4 ? 2 : 1);
        playTone(arpNote, arpNote, 0.44, "sine", 0.022, 0, musicBus);
        nextBeat = ctx.currentTime + 0.39;
      } else {
        const k = smoothedIntensity;
        const arpMix = clamp01((k - 0.14) / 0.28);
        const tensionMix = clamp01((k - 0.36) / 0.34);
        const stormMix = clamp01((k - 0.68) / 0.30);

        const bassArr = k > 0.56 ? combatBassDark : combatBassCalm;
        const arpArr = k > 0.62 ? combatArpStorm : combatArpCalm;
        const phrase = step < 8 ? 1 : 0.94387;
        const fBase = bassArr[step % 8] * (k > 0.5 ? phrase : (step < 8 ? 1 : 0.89));

        playTone(fBase, fBase, 0.21, "triangle", 0.070, 0, musicBus);
        if (step % 4 === 0) {
          playTone(fBase * 0.5, fBase * 0.5, 0.38, "sine", 0.072, 0, musicBus);
        }

        if (arpMix > 0.02 && step % 2 === 0) {
          const arpF = arpArr[step % 8] * (k > 0.5 ? phrase : 1);
          playTone(arpF, arpF, 0.14, "sine", 0.030 * arpMix, 0, musicBus);
        }

        if (tensionMix > 0.02 && step % 4 === 0) {
          const interval = k > 0.7 ? 1.4142 : 1.4983;
          playTone(fBase * interval, fBase * interval * 0.99, 0.64, "triangle", 0.028 * tensionMix, 0, musicBus);
        }

        if (stormMix > 0.02) {
          if (step % 2 === 1) {
            playNoise(0.042, 0.024 * stormMix, 5000, "highpass", 0, musicBus);
          }
          if (step % 4 === 2) {
            playTone(fBase * 4, fBase * 3.8, 0.08, "triangle", 0.018 * stormMix, 0, musicBus);
          }
        }

        const stepDur = 0.24 - k * 0.042;
        nextBeat = ctx.currentTime + stepDur;
      }
    }

    return {
      get ctx() { return ctx; },
      get muted() { return muted; },
      set muted(v) { muted = Boolean(v); },
      init,
      playIntroSignature,
      playLogoReveal,
      uiClick,
      uiTransition,
      countdownTick,
      laser,
      prismDraw,
      lab,
      prismBreak,
      invalidPlacement,
      reflect,
      shieldBreak,
      enemyHit,
      comboUp,
      coreHit,
      coreDestroy,
      shockwave,
      waveClear,
      newRecord,
      gameOverMusic,
      haptic,
      tickMusic
    };
  }

  window.GNDAudio = { create: createAudio };
})();
