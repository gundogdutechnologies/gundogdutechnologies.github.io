(() => {
  "use strict";

  function clamp(v, lo, hi) { return v < lo ? lo : v > hi ? hi : v; }
  function lerp(a, b, t) { return a + (b - a) * t; }
  function smoothstep(t) { return t * t * (3 - 2 * t); }

  // Continuous wave -> intensity curve (0.0 -> 1.0, hard-capped at 1.0)
  // Wave 1-3: 0.00-0.15 | 4-7: 0.18-0.34 | 8-12: 0.38-0.54
  // 13-19: 0.57-0.73 | 20-29: 0.76-0.90 | 30+: 0.92-1.00 (capped)
  function waveToIntensity(wave) {
    const w = Math.max(1, Number(wave) || 1);
    if (w <= 3) return ((w - 1) / 2) * 0.15;
    if (w <= 7) return 0.15 + ((w - 3) / 4) * 0.19;
    if (w <= 12) return 0.34 + ((w - 7) / 5) * 0.20;
    if (w <= 19) return 0.54 + ((w - 12) / 7) * 0.19;
    if (w <= 29) return 0.73 + ((w - 19) / 10) * 0.17;
    return clamp(0.90 + ((w - 29) / 9) * 0.10, 0, 1);
  }

  function lerpRgb(a, b, t) {
    return [
      Math.round(lerp(a[0], b[0], t)),
      Math.round(lerp(a[1], b[1], t)),
      Math.round(lerp(a[2], b[2], t))
    ];
  }

  function lerpRgba(a, b, t) {
    return [
      Math.round(lerp(a[0], b[0], t)),
      Math.round(lerp(a[1], b[1], t)),
      Math.round(lerp(a[2], b[2], t)),
      lerp(a[3], b[3], t)
    ];
  }

  function rgbStr(c, alpha) {
    if (alpha !== undefined) return "rgba(" + c[0] + "," + c[1] + "," + c[2] + "," + alpha.toFixed(3) + ")";
    return "rgb(" + c[0] + "," + c[1] + "," + c[2] + ")";
  }

  function createAtmosphere() {
    let intensity = 0;
    let targetIntensity = 0;
    let time = 0;
    let visualScale = 1; // Visual-only auto-adaptive scaler (0.45..1.0)
    let avgFrameMs = 16.6;

    let cloudCanvasA = null;
    let cloudCanvasB = null;
    let lastCloudKey = "";

    const rifts = [
      { rx: 0.16, ry: 0.22, len: 0.25, ang: 0.58, phase: 0.4, seed: 1 },
      { rx: 0.84, ry: 0.30, len: 0.27, ang: 2.38, phase: 1.9, seed: 2 },
      { rx: 0.24, ry: 0.66, len: 0.22, ang: -0.45, phase: 3.1, seed: 3 },
      { rx: 0.78, ry: 0.62, len: 0.24, ang: -2.42, phase: 4.6, seed: 4 }
    ];

    function setWave(wave) {
      targetIntensity = waveToIntensity(wave);
    }

    function snapToWave(wave) {
      targetIntensity = waveToIntensity(wave);
      intensity = targetIntensity;
    }

    function reset() {
      intensity = 0;
      targetIntensity = 0;
      visualScale = 1;
      avgFrameMs = 16.6;
    }

    function reportFrameTime(ms, targetFps) {
      if (!Number.isFinite(ms) || ms <= 0 || ms > 200) return;
      avgFrameMs = avgFrameMs * 0.92 + ms * 0.08;
      const budget = 1000 / Math.max(30, targetFps || 60);
      if (avgFrameMs > budget * 1.28) {
        visualScale = Math.max(0.45, visualScale - 0.02);
      } else if (avgFrameMs < budget * 1.05 && visualScale < 1) {
        visualScale = Math.min(1, visualScale + 0.008);
      }
    }

    function update(dt) {
      time += dt;
      // Silky-smooth continuous exponential easing (never abrupt!)
      const rate = Math.min(1, dt * 0.38);
      intensity += (targetIntensity - intensity) * rate;
      if (Math.abs(targetIntensity - intensity) < 0.0005) intensity = targetIntensity;
    }

    let lastPalette;
    let lastPaletteTheme;
    function samplePalette(themeId, overrideIntensity) {
      const k = clamp(overrideIntensity !== undefined ? overrideIntensity : intensity, 0, 1);
      const theme = window.GNDCosmetics.getTheme(themeId);
      if (lastPaletteTheme === theme && lastPalette?.k === k) return lastPalette;
      lastPaletteTheme = theme;
      const stages = theme.stages;
      const scaled = k * (stages.length - 1);
      const idx = Math.min(stages.length - 2, Math.floor(scaled));
      const localT = smoothstep(scaled - idx);
      const a = stages[idx];
      const b = stages[idx + 1];
      lastPalette = {
        k,
        themeId: theme.id,
        bgTop: lerpRgb(a.bgTop, b.bgTop, localT),
        bgMid: lerpRgb(a.bgMid, b.bgMid, localT),
        bgBot: lerpRgb(a.bgBot, b.bgBot, localT),
        grid: lerpRgba(a.grid, b.grid, localT),
        cloudA: lerpRgb(a.cloudA, b.cloudA, localT),
        cloudB: lerpRgb(a.cloudB, b.cloudB, localT),
        rift: lerpRgb(a.rift, b.rift, localT),
        vig: lerpRgba(a.vig, b.vig, localT)
      };
      return lastPalette;
    }

    function ensureCloudSprites(pal) {
      const key = [
        pal.cloudA[0] >> 3, pal.cloudA[1] >> 3, pal.cloudA[2] >> 3,
        pal.cloudB[0] >> 3, pal.cloudB[1] >> 3, pal.cloudB[2] >> 3
      ].join(",");
      if (key === lastCloudKey && cloudCanvasA && cloudCanvasB) return;
      lastCloudKey = key;
      if (!cloudCanvasA) {
        cloudCanvasA = document.createElement("canvas");
        cloudCanvasA.width = cloudCanvasA.height = 96;
      }
      if (!cloudCanvasB) {
        cloudCanvasB = document.createElement("canvas");
        cloudCanvasB.width = cloudCanvasB.height = 96;
      }
      const make = (c, rgb) => {
        const g = c.getContext("2d");
        g.clearRect(0, 0, 96, 96);
        const grad = g.createRadialGradient(48, 48, 4, 48, 48, 48);
        grad.addColorStop(0, rgbStr(rgb, 0.45));
        grad.addColorStop(0.5, rgbStr(rgb, 0.17));
        grad.addColorStop(1, rgbStr(rgb, 0));
        g.fillStyle = grad;
        g.fillRect(0, 0, 96, 96);
      };
      make(cloudCanvasA, pal.cloudA);
      make(cloudCanvasB, pal.cloudB);
    }

    // Theme-specific architectural depth motif (each theme has unique character, not just colors!)
    function drawThemeMotif(ctx, w, h, pal, effScale) {
      const k = pal.k;
      const cx = w * 0.5;
      const cy = h * 0.44;
      const maxR = Math.min(w, h) * 0.47;
      ctx.save();
      ctx.strokeStyle = rgbStr(pal.rift, (0.055 + k * 0.045) * effScale);
      ctx.lineWidth = 1.1;

      if (pal.themeId === "nebula") {
        // Swirling cosmic nebula dual orbital arcs
        ctx.translate(cx, cy);
        for (let i = 0; i < 3; i++) {
          ctx.save();
          ctx.rotate(time * (0.04 + i * 0.025) * (i % 2 === 0 ? 1 : -1));
          ctx.beginPath();
          ctx.ellipse(0, 0, maxR * (0.48 + i * 0.22), maxR * (0.28 + i * 0.14), i * 0.7, 0, Math.PI * 1.45);
          ctx.stroke();
          ctx.restore();
        }
      } else if (pal.themeId === "solaris") {
        // Solar corona concentric rings + subtle radiating ticks
        ctx.translate(cx, cy * 0.88);
        ctx.rotate(time * (0.025 + k * 0.03));
        for (let r = 0; r < 2; r++) {
          const rad = maxR * (0.45 + r * 0.34);
          ctx.beginPath();
          ctx.arc(0, 0, rad, 0, Math.PI * 2);
          ctx.stroke();
        }
        ctx.beginPath();
        for (let a = 0; a < 12; a++) {
          const ang = (a * Math.PI * 2) / 12;
          ctx.moveTo(Math.cos(ang) * maxR * 0.45, Math.sin(ang) * maxR * 0.45);
          ctx.lineTo(Math.cos(ang) * maxR * (0.56 + k * 0.12), Math.sin(ang) * maxR * (0.56 + k * 0.12));
        }
        ctx.stroke();
      } else if (pal.themeId === "cryo") {
        // Glacial crystalline hex-snowflake lattice + polar aurora ribbons
        ctx.translate(cx, cy);
        ctx.rotate(-time * 0.025);
        for (let r = 0; r < 2; r++) {
          const rad = maxR * (0.52 + r * 0.35);
          ctx.beginPath();
          for (let s = 0; s < 6; s++) {
            const a = (s * Math.PI) / 3 + r * Math.PI / 6;
            const px = Math.cos(a) * rad, py = Math.sin(a) * rad;
            if (s === 0) ctx.moveTo(px, py);
            else ctx.lineTo(px, py);
          }
          ctx.closePath();
          ctx.stroke();
        }
        ctx.restore();
        // Gentle polar aurora wave near upper horizon
        ctx.save();
        ctx.strokeStyle = rgbStr(pal.cloudA, (0.09 + k * 0.06) * effScale);
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        for (let x = 0; x <= w; x += 22) {
          const y = h * 0.16 + Math.sin(x * 0.015 + time * 0.7) * 14 + Math.cos(x * 0.008 - time * 0.4) * 8;
          if (x === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.stroke();
        ctx.restore();
        return;
      } else {
        // Neon Void: layered geometric octagonal depth rings
        ctx.translate(cx, cy);
        ctx.rotate(time * (0.03 + k * 0.04));
        for (let r = 0; r < 2; r++) {
          const rad = maxR * (0.56 + r * 0.36);
          ctx.beginPath();
          for (let s = 0; s < 8; s++) {
            const a = (s * Math.PI) / 4 + r * 0.2;
            const px = Math.cos(a) * rad, py = Math.sin(a) * rad;
            if (s === 0) ctx.moveTo(px, py);
            else ctx.lineTo(px, py);
          }
          ctx.closePath();
          ctx.stroke();
        }
      }
      ctx.restore();
    }

    function drawBackground(ctx, w, h, themeId, quality, slowMoTimer, overrideIntensity) {
      const pal = samplePalette(themeId, overrideIntensity);
      const k = pal.k;
      const effScale = quality === "low" ? 0 : quality === "medium" ? 0.65 * visualScale : visualScale;

      // 1. Multi-stop deepening cosmic gradient (always active, even on Low; minimum floor keeps full readability)
      const bgGrad = ctx.createLinearGradient(0, 0, 0, h);
      bgGrad.addColorStop(0, rgbStr(pal.bgTop));
      bgGrad.addColorStop(0.55, rgbStr(pal.bgMid));
      bgGrad.addColorStop(1, rgbStr(pal.bgBot));
      ctx.fillStyle = bgGrad;
      ctx.fillRect(0, 0, w, h);

      // 2. Layered moving energy clouds (cached offscreen sprites)
      if (effScale > 0.1) {
        ensureCloudSprites(pal);
        const drift = time * (0.14 + k * 0.18);
        const cloudAlpha = (0.22 + k * 0.26) * effScale;
        ctx.save();
        ctx.globalCompositeOperation = "lighter";
        ctx.globalAlpha = cloudAlpha;
        const sizeA = Math.max(w, h) * 0.72;
        ctx.drawImage(cloudCanvasA,
          w * (0.26 + Math.sin(drift * 0.7) * 0.15) - sizeA * 0.5,
          h * (0.24 + Math.cos(drift * 0.5) * 0.10) - sizeA * 0.5,
          sizeA, sizeA);
        const sizeB = Math.max(w, h) * 0.66;
        ctx.drawImage(cloudCanvasB,
          w * (0.74 + Math.cos(drift * 0.6) * 0.15) - sizeB * 0.5,
          h * (0.64 + Math.sin(drift * 0.55) * 0.10) - sizeB * 0.5,
          sizeB, sizeB);
        ctx.restore();
      }

      // 3. Theme-unique depth motif
      if (effScale > 0.2) {
        drawThemeMotif(ctx, w, h, pal, effScale);
      }

      // 4. Gently moving geometric neon grid (always preserved on Low/Medium/High)
      const grid = 36;
      const gridDriftY = quality === "low" ? 0 : (time * (3.5 + k * 6.5)) % grid;
      const gridAlpha = slowMoTimer > 0 ? Math.min(0.18, pal.grid[3] * 1.75) : pal.grid[3];
      ctx.strokeStyle = rgbStr(pal.grid, gridAlpha);
      ctx.lineWidth = 1;
      ctx.beginPath();
      for (let gx = (w * 0.5) % grid; gx < w; gx += grid) {
        ctx.moveTo(gx, 0);
        ctx.lineTo(gx, h);
      }
      for (let gy = gridDriftY; gy < h; gy += grid) {
        ctx.moveTo(0, gy);
        ctx.lineTo(w, gy);
      }
      ctx.stroke();

      // 5. Slow atmospheric energy pulse wave sweeping down the arena (Wave 4+)
      if (effScale > 0.15 && k > 0.12) {
        const waveY = ((time * (26 + k * 30)) % (h + 180)) - 90;
        const bandH = 88;
        const waveGrad = ctx.createLinearGradient(0, waveY - bandH, 0, waveY + bandH);
        const bandA = (0.04 + k * 0.055) * effScale;
        waveGrad.addColorStop(0, rgbStr(pal.rift, 0));
        waveGrad.addColorStop(0.5, rgbStr(pal.rift, bandA));
        waveGrad.addColorStop(1, rgbStr(pal.rift, 0));
        ctx.fillStyle = waveGrad;
        ctx.fillRect(0, waveY - bandH, w, bandH * 2);
      }

      // 6. Distant energy rifts / fractures (fade in smoothly from Wave 8+, k >= 0.28)
      if (effScale > 0.25 && k > 0.28) {
        const riftStrength = clamp((k - 0.28) / 0.54, 0, 1) * effScale;
        const count = quality === "medium" ? 2 : rifts.length;
        ctx.save();
        ctx.lineCap = "round";
        ctx.lineJoin = "round";
        for (let i = 0; i < count; i++) {
          const rf = rifts[i];
          const pulse = 0.55 + 0.45 * Math.sin(time * (0.9 + k * 0.7) + rf.phase);
          const alpha = riftStrength * (0.14 + 0.17 * pulse);
          const sx = rf.rx * w;
          const sy = rf.ry * h;
          const segLen = rf.len * Math.min(w, h) * 0.36;
          ctx.strokeStyle = rgbStr(pal.rift, alpha);
          ctx.lineWidth = 1.5;
          ctx.beginPath();
          let rx = sx, ry = sy;
          ctx.moveTo(rx, ry);
          for (let j = 1; j <= 4; j++) {
            const jag = Math.sin(rf.seed * 7 + j * 2.3 + time * 0.4) * 0.38;
            rx += Math.cos(rf.ang + jag) * segLen;
            ry += Math.sin(rf.ang + jag) * segLen;
            ctx.lineTo(rx, ry);
          }
          ctx.stroke();
        }
        ctx.restore();
      }

      // 7. Controlled floating ambient particles (Medium & High, strictly bounded)
      if (effScale > 0.15) {
        const moteCount = Math.floor((quality === "medium" ? 12 : 24) * effScale);
        const speed = 10 + k * 24;
        ctx.fillStyle = rgbStr(pal.rift, 0.24 + k * 0.15);
        for (let i = 0; i < moteCount; i++) {
          const mx = ((i * 119.71) % w) + Math.sin(time * (0.7 + k * 0.5) + i) * (6 + k * 6);
          const my = h - ((i * 83 + time * (speed + (i % 5) * 3)) % h);
          const sz = i % 4 === 0 ? 2.2 : 1.3;
          ctx.fillRect(mx, my, sz, sz);
        }
      }

      // 8. Unstable deep-space energy ripples at high waves (Wave 20+, smooth sinusoidal — zero strobing!)
      if (effScale > 0.3 && k > 0.68) {
        const stormT = clamp((k - 0.68) / 0.32, 0, 1) * effScale;
        ctx.save();
        ctx.strokeStyle = rgbStr(pal.rift, 0.09 * stormT);
        ctx.lineWidth = 1.3;
        for (let line = 0; line < 2; line++) {
          const baseY = h * (0.20 + line * 0.54);
          ctx.beginPath();
          for (let x = 0; x <= w; x += 24) {
            const y = baseY + Math.sin(x * 0.022 + time * (1.7 + line * 0.5) + line * 2) * (8 + stormT * 7);
            if (x === 0) ctx.moveTo(x, y);
            else ctx.lineTo(x, y);
          }
          ctx.stroke();
        }
        ctx.restore();
      }

      // 9. Gradual edge vignette darkening (never darkens center battlefield)
      const vigRad = ctx.createRadialGradient(w * 0.5, h * 0.5, Math.min(w, h) * 0.34, w * 0.5, h * 0.5, Math.hypot(w, h) * 0.64);
      vigRad.addColorStop(0, "rgba(0,0,0,0)");
      vigRad.addColorStop(1, rgbStr(pal.vig, pal.vig[3]));
      ctx.fillStyle = vigRad;
      ctx.fillRect(0, 0, w, h);

      return pal;
    }

    return {
      get intensity() { return intensity; },
      get targetIntensity() { return targetIntensity; },
      get visualScale() { return visualScale; },
      waveToIntensity,
      setWave,
      snapToWave,
      reset,
      reportFrameTime,
      update,
      samplePalette,
      drawBackground
    };
  }

  window.GNDAtmosphere = { create: createAtmosphere, waveToIntensity };
})();
