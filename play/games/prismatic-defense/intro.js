(() => {
  "use strict";

  // Official GND geometric vector path from D:\GND_Brand_Identity\Varliklar\01_GND_Master.svg
  const GND_PATH_DATA = "M94 65H132V82H96C76 82 65 92 65 111C65 128 75 138 91 138H112V121H91V105H133V155H90C62 155 43 137 43 111C43 83 62 65 94 65ZM147 65H169L213 121V65H233V155H213L167 98V155H147ZM249 65H284C318 65 338 82 338 110C338 137 318 155 284 155H249ZM270 82V138H284C305 138 317 128 317 110C317 92 305 82 284 82Z";
  const ORBIT_TOP = [
    [65, 63], [132, 21], [277, 7], [342, 34],
    [364, 43], [363, 56], [351, 70]
  ];
  const ORBIT_BOT = [
    [342, 161], [273, 201], [128, 216], [64, 187],
    [42, 177], [45, 164], [55, 150]
  ];

  function smoothstep(a, b, x) {
    const t = Math.max(0, Math.min(1, (x - a) / (b - a)));
    return t * t * (3 - 2 * t);
  }

  function cubicPt(p0, p1, p2, p3, t) {
    const u = 1 - t;
    return [
      u * u * u * p0[0] + 3 * u * u * t * p1[0] + 3 * u * t * t * p2[0] + t * t * t * p3[0],
      u * u * u * p0[1] + 3 * u * u * t * p1[1] + 3 * u * t * t * p2[1] + t * t * t * p3[1]
    ];
  }

  function strokeOrbit(ctx, pts, amount, ox, oy, sc) {
    if (amount <= 0.001) return null;
    const steps = 40;
    const maxT = amount * 2;
    let last = pts[0];
    ctx.beginPath();
    for (let i = 0; i <= steps; i++) {
      const f = (i / steps) * maxT;
      const seg = f < 1 ? 0 : 3;
      const localT = seg === 0 ? f : Math.min(1, f - 1);
      const pt = cubicPt(pts[seg], pts[seg + 1], pts[seg + 2], pts[seg + 3], localT);
      const sx = ox + pt[0] * sc;
      const sy = oy + pt[1] * sc;
      if (i === 0) ctx.moveTo(sx, sy);
      else ctx.lineTo(sx, sy);
      last = [sx, sy];
    }
    ctx.stroke();
    return last;
  }

  function createIntro(bootEl, canvas, progressEl, statusEl) {
    const ctx = canvas.getContext("2d");
    const gndPath = typeof Path2D !== "undefined" ? new Path2D(GND_PATH_DATA) : null;
    const reduced = window.matchMedia?.("(prefers-reduced-motion: reduce)")?.matches;

    let progress = 0;
    let lastLabel = (statusEl && statusEl.textContent) ? statusEl.textContent.trim() : "SİSTEMLER HAZIRLANIYOR";
    let ready = false;
    let skipped = false;
    let done = false;
    let startTime = performance.now();
    let rafId = null;
    let onFinish = null;
    let onSoundRefract = null;
    let soundTriggered = false;
    let w = 400, h = 720;

    function resize() {
      if (!bootEl || done) return;
      const rect = bootEl.getBoundingClientRect();
      w = Math.max(280, rect.width || window.innerWidth);
      h = Math.max(320, rect.height || window.innerHeight);
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.floor(w * dpr);
      canvas.height = Math.floor(h * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }

    function setProgress(fraction, label) {
      progress = Math.max(progress, Math.min(1, fraction));
      if (label) lastLabel = label;
      const pct = Math.round(progress * 100);
      if (progressEl) progressEl.value = progress;
      if (statusEl) statusEl.textContent = `${lastLabel} · %${pct}`;
    }

    function markReady(finishCb, soundCb) {
      ready = true;
      setProgress(1);
      onFinish = finishCb;
      onSoundRefract = soundCb;
    }

    function complete() {
      if (done) return;
      done = true;
      if (rafId) cancelAnimationFrame(rafId);
      window.removeEventListener("resize", resize);
      bootEl.classList.add("loaded");
      onFinish?.();
    }

    bootEl.addEventListener("pointerdown", () => {
      if (ready && performance.now() - startTime > 380) {
        skipped = true;
      }
    });

    function drawCrystal(cx, cy, size, alpha, refractGlow, spin) {
      if (alpha <= 0.01) return;
      ctx.save();
      ctx.translate(cx, cy);
      ctx.globalAlpha = alpha;

      // Rotating faint geometric halo behind crystal
      ctx.save();
      ctx.rotate(spin * 0.4);
      ctx.strokeStyle = "rgba(0, 240, 255, " + (0.22 + refractGlow * 0.25) + ")";
      ctx.lineWidth = 1.4;
      ctx.setLineDash([7, 7]);
      ctx.beginPath();
      ctx.arc(0, 0, size * 1.48, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();

      const aura = ctx.createRadialGradient(0, 0, size * 0.1, 0, 0, size * (1.85 + refractGlow * 0.8));
      aura.addColorStop(0, "rgba(0, 240, 255, " + (0.30 + refractGlow * 0.34) + ")");
      aura.addColorStop(0.5, "rgba(255, 43, 214, " + (0.14 + refractGlow * 0.20) + ")");
      aura.addColorStop(1, "rgba(8, 14, 30, 0)");
      ctx.fillStyle = aura;
      ctx.beginPath();
      ctx.arc(0, 0, size * 2.4, 0, Math.PI * 2);
      ctx.fill();

      const hTop = -size * 1.15;
      const hBot = size * 0.98;
      const halfW = size * 0.9;
      const innerW = size * 0.46;

      ctx.fillStyle = "#C828E8";
      ctx.beginPath();
      ctx.moveTo(0, hTop); ctx.lineTo(-halfW, -size * 0.04); ctx.lineTo(0, hBot);
      ctx.closePath(); ctx.fill();

      ctx.fillStyle = "#F5B82E";
      ctx.beginPath();
      ctx.moveTo(0, hTop); ctx.lineTo(halfW, -size * 0.04); ctx.lineTo(0, hBot);
      ctx.closePath(); ctx.fill();

      ctx.fillStyle = "#00F0FF";
      ctx.beginPath();
      ctx.moveTo(0, hTop); ctx.lineTo(innerW, -size * 0.12); ctx.lineTo(0, size * 0.35); ctx.lineTo(-innerW, -size * 0.12);
      ctx.closePath(); ctx.fill();

      ctx.fillStyle = "#0E4A8A";
      ctx.beginPath();
      ctx.moveTo(-innerW, -size * 0.12); ctx.lineTo(0, size * 0.35); ctx.lineTo(0, hBot);
      ctx.closePath(); ctx.fill();

      ctx.fillStyle = "#1778B8";
      ctx.beginPath();
      ctx.moveTo(innerW, -size * 0.12); ctx.lineTo(0, size * 0.35); ctx.lineTo(0, hBot);
      ctx.closePath(); ctx.fill();

      ctx.fillStyle = "#F4FFFF";
      ctx.beginPath();
      ctx.moveTo(0, -size * 0.50); ctx.lineTo(size * 0.30, -size * 0.1); ctx.lineTo(0, size * 0.34); ctx.lineTo(-size * 0.30, -size * 0.1);
      ctx.closePath(); ctx.fill();

      ctx.strokeStyle = "rgba(235, 255, 255, 0.94)";
      ctx.lineWidth = Math.max(1.5, size * 0.045);
      ctx.lineJoin = "round";
      ctx.beginPath();
      ctx.moveTo(0, hTop); ctx.lineTo(halfW, -size * 0.04); ctx.lineTo(0, hBot); ctx.lineTo(-halfW, -size * 0.04);
      ctx.closePath();
      ctx.moveTo(0, hTop); ctx.lineTo(0, hBot);
      ctx.stroke();

      ctx.restore();
    }

    function frame(now) {
      if (done) return;
      const elapsed = (now - startTime) / 1000;
      const minDur = reduced ? 0.32 : 2.25;

      // Seamless exact match to Android windowSplashScreenBackground (#080E1E)
      ctx.fillStyle = "#080E1E";
      ctx.fillRect(0, 0, w, h);

      const cx = w * 0.5;
      const cy = h * 0.42;
      const unit = Math.min(w, h);

      // Subtle atmospheric depth backdrop fading in seamlessly with the menu universe
      const bgGlowA = smoothstep(0.45, 1.5, elapsed) * 0.45;
      if (bgGlowA > 0.01) {
        const g = ctx.createRadialGradient(cx, cy, 12, cx, cy, Math.max(w, h) * 0.6);
        g.addColorStop(0, "rgba(0, 178, 255, " + (bgGlowA * 0.22) + ")");
        g.addColorStop(0.55, "rgba(110, 40, 210, " + (bgGlowA * 0.12) + ")");
        g.addColorStop(1, "rgba(8, 14, 30, 0)");
        ctx.fillStyle = g;
        ctx.fillRect(0, 0, w, h);
      }

      // Subtle geometric grid fading in cleanly
      const gridAlpha = smoothstep(0.65, 1.55, elapsed) * 0.11;
      if (gridAlpha > 0.004) {
        ctx.save();
        ctx.strokeStyle = "rgba(0, 240, 255, " + gridAlpha + ")";
        ctx.lineWidth = 1;
        const step = 36;
        ctx.beginPath();
        for (let gx = cx % step; gx < w; gx += step) { ctx.moveTo(gx, 0); ctx.lineTo(gx, h); }
        for (let gy = cy % step; gy < h; gy += step) { ctx.moveTo(0, gy); ctx.lineTo(w, gy); }
        ctx.stroke();
        ctx.restore();
      }

      // Phase 1 (0.0 -> 1.18s): Official Gündoğdu Technologies logo with luminous orange orbit draw
      const orbitDraw = smoothstep(0.02, 0.60, elapsed);
      const lettersAlpha = smoothstep(0.16, 0.54, elapsed) * (1 - smoothstep(1.02, 1.38, elapsed));
      const orbitFade = 1 - smoothstep(1.08, 1.48, elapsed);
      const brandScale = Math.min(w * 0.64 / 400, h * 0.24 / 220);
      const gndOx = cx - 200 * brandScale;
      const gndOy = cy - 110 * brandScale;

      if (orbitFade > 0.01) {
        ctx.save();
        ctx.globalAlpha = orbitFade;
        ctx.strokeStyle = "#FF8C42";
        ctx.lineWidth = Math.max(2.2, 7.2 * brandScale);
        ctx.lineCap = "round";
        const tipTop = strokeOrbit(ctx, ORBIT_TOP, orbitDraw, gndOx, gndOy, brandScale);
        const tipBot = strokeOrbit(ctx, ORBIT_BOT, orbitDraw, gndOx, gndOy, brandScale);
        // Glowing energy lead sparks along drawing orbits
        if (orbitDraw > 0.05 && orbitDraw < 0.98) {
          ctx.fillStyle = "#FFF1D6";
          for (const tip of [tipTop, tipBot]) {
            if (tip) {
              ctx.beginPath();
              ctx.arc(tip[0], tip[1], 3.5, 0, Math.PI * 2);
              ctx.fill();
            }
          }
        }
        ctx.restore();
      }

      if (lettersAlpha > 0.01 && gndPath) {
        ctx.save();
        ctx.globalAlpha = lettersAlpha;
        ctx.translate(gndOx, gndOy);
        ctx.scale(brandScale, brandScale);
        ctx.translate(200, 110);
        ctx.transform(1, 0, Math.tan(-8 * Math.PI / 180), 1, 0, 0);
        ctx.translate(-200, -110);
        ctx.fillStyle = "#FFFFFF";
        ctx.fill(gndPath, "evenodd");
        ctx.restore();

        ctx.save();
        ctx.globalAlpha = lettersAlpha * 0.9;
        ctx.fillStyle = "#DCE8FA";
        ctx.font = "700 " + Math.max(11, Math.round(unit * 0.032)) + "px 'Segoe UI', system-ui, sans-serif";
        ctx.textAlign = "center";
        ctx.fillText("GÜNDOĞDU TECHNOLOGIES", cx, gndOy + 232 * brandScale);
        ctx.restore();
      }

      // Phase 2 (0.70 -> 1.45s): Curved orange GND energy streams converging into central prism
      const rayIn = smoothstep(0.70, 1.15, elapsed);
      const rayFade = 1 - smoothstep(1.38, 1.92, elapsed);
      const crystalY = cy - unit * 0.06;
      const crystalSize = Math.min(62, unit * 0.15);

      if (rayIn > 0.01 && rayFade > 0.01) {
        ctx.save();
        ctx.globalAlpha = rayIn * rayFade;
        ctx.lineCap = "round";
        const sources = [
          [gndOx + 65 * brandScale, gndOy + 63 * brandScale, cx - unit * 0.22, crystalY - unit * 0.08],
          [gndOx + 342 * brandScale, gndOy + 161 * brandScale, cx + unit * 0.22, crystalY + unit * 0.08]
        ];
        for (const [sx, sy, ctrlX, ctrlY] of sources) {
          const ex = (1 - rayIn) * (1 - rayIn) * sx + 2 * (1 - rayIn) * rayIn * ctrlX + rayIn * rayIn * cx;
          const ey = (1 - rayIn) * (1 - rayIn) * sy + 2 * (1 - rayIn) * rayIn * ctrlY + rayIn * rayIn * crystalY;
          const grad = ctx.createLinearGradient(sx, sy, ex, ey);
          grad.addColorStop(0, "rgba(255, 140, 66, 0.04)");
          grad.addColorStop(0.65, "#FF8C42");
          grad.addColorStop(1, "#FFF5DC");
          ctx.strokeStyle = grad;
          ctx.lineWidth = 4.5;
          ctx.beginPath();
          ctx.moveTo(sx, sy);
          ctx.quadraticCurveTo(ctrlX, ctrlY, ex, ey);
          ctx.stroke();
        }
        ctx.restore();
      }

      // Phase 3 (1.10 -> 2.25s): Volumetric prism refraction burst into neon spectrum
      const refract = smoothstep(1.10, 1.62, elapsed);
      if (refract > 0.05 && !soundTriggered) {
        soundTriggered = true;
        onSoundRefract?.();
      }
      if (refract > 0.01) {
        // Expanding refraction shock ring
        const ringT = smoothstep(1.10, 1.75, elapsed);
        if (ringT < 0.99) {
          ctx.save();
          ctx.globalAlpha = (1 - ringT) * 0.65;
          ctx.strokeStyle = "#00F0FF";
          ctx.lineWidth = 2.5 * (1 - ringT) + 0.6;
          ctx.beginPath();
          ctx.arc(cx, crystalY, crystalSize * 0.6 + ringT * unit * 0.45, 0, Math.PI * 2);
          ctx.stroke();
          ctx.restore();
        }

        const beams = [
          { angle: -2.72, color: "#00F0FF", w: 5.5 },
          { angle: -0.44, color: "#FF2BD6", w: 5.5 },
          { angle: 0.38, color: "#FFD447", w: 5.0 },
          { angle: 2.74, color: "#9A7BFF", w: 5.0 },
          { angle: -1.57, color: "#A8FAFF", w: 3.2 }
        ];
        const reach = Math.hypot(w, h) * 0.56 * refract;
        ctx.save();
        for (let i = 0; i < beams.length; i++) {
          const b = beams[i];
          const ex = cx + Math.cos(b.angle) * reach;
          const ey = crystalY + Math.sin(b.angle) * reach;
          const grad = ctx.createLinearGradient(cx, crystalY, ex, ey);
          grad.addColorStop(0, "#FFFFFF");
          grad.addColorStop(0.24, b.color);
          grad.addColorStop(1, "rgba(0,0,0,0)");
          ctx.globalAlpha = 0.78 - smoothstep(1.75, 2.25, elapsed) * 0.34;
          ctx.strokeStyle = grad;
          ctx.lineWidth = b.w;
          ctx.beginPath();
          ctx.moveTo(cx, crystalY);
          ctx.lineTo(ex, ey);
          ctx.stroke();
        }
        ctx.restore();
      }

      // Prismatic Crystal materialization
      const crystalAlpha = smoothstep(0.94, 1.26, elapsed);
      const crystalScale = 0.68 + 0.32 * smoothstep(0.94, 1.36, elapsed);
      drawCrystal(cx, crystalY, crystalSize * crystalScale, crystalAlpha, refract, elapsed);

      // Phase 4 (1.28 -> 2.25s): Clean GND Prismatic Defense title lockup
      const titleAlpha = smoothstep(1.28, 1.66, elapsed);
      if (titleAlpha > 0.01) {
        const slide = (1 - titleAlpha) * 14;
        const baseY = crystalY + crystalSize * 1.62 + slide;
        ctx.save();
        ctx.globalAlpha = titleAlpha;
        ctx.textAlign = "center";

        ctx.fillStyle = "#FF8C42";
        ctx.font = "800 " + Math.max(12, Math.round(unit * 0.032)) + "px 'Segoe UI', system-ui, sans-serif";
        ctx.fillText("GND", cx, baseY);

        ctx.fillStyle = "#F4FAFF";
        ctx.font = "900 " + Math.max(26, Math.round(unit * 0.078)) + "px 'Segoe UI', system-ui, sans-serif";
        ctx.fillText("PRISMATIC", cx, baseY + unit * 0.088);

        // Spectrum divider line
        const barW = Math.min(220, w * 0.54);
        const barGrad = ctx.createLinearGradient(cx - barW * 0.5, 0, cx + barW * 0.5, 0);
        barGrad.addColorStop(0, "#FF8C42");
        barGrad.addColorStop(0.5, "#FF2BD6");
        barGrad.addColorStop(1, "#00F0FF");
        ctx.fillStyle = barGrad;
        ctx.fillRect(cx - barW * 0.5, baseY + unit * 0.104, barW, 2.5);

        ctx.fillStyle = "#00F0FF";
        ctx.font = "800 " + Math.max(17, Math.round(unit * 0.05)) + "px 'Segoe UI', system-ui, sans-serif";
        ctx.fillText("DEFENSE", cx, baseY + unit * 0.168);
        ctx.restore();
      }

      if (ready && (skipped || elapsed >= minDur)) {
        complete();
        return;
      }
      rafId = requestAnimationFrame(frame);
    }

    resize();
    window.addEventListener("resize", resize);
    rafId = requestAnimationFrame(frame);

    return { setProgress, markReady };
  }

  window.GNDIntro = { create: createIntro, GND_PATH_DATA };
})();
