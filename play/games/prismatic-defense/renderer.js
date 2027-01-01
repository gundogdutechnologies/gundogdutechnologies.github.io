(() => {
  "use strict";

  function drawPolygon(ctx, x, y, r, sides, rotation) {
    ctx.beginPath();
    for (let i = 0; i < sides; i++) {
      const a = rotation + (i * Math.PI * 2) / sides;
      const px = x + Math.cos(a) * r;
      const py = y + Math.sin(a) * r;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
  }

  function drawStar(ctx, x, y, outerR, innerR, points, rotation) {
    ctx.beginPath();
    for (let i = 0; i < points * 2; i++) {
      const r = i % 2 === 0 ? outerR : innerR;
      const a = rotation + (i * Math.PI) / points;
      const px = x + Math.cos(a) * r;
      const py = y + Math.sin(a) * r;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
  }

  // Faceted crystalline prism renderer aligned strictly to real collision segment
  function drawCrystalPrism(ctx, p, glow, prismSkin, time) {
    const lifeRatio = Math.max(0, Math.min(1, p.life / p.maxLife));
    const def=window.GNDBalance.prisms[p.mode] || window.GNDBalance.prisms.refract;
    const maxHits = p.maxHits || def.hp;
    const damageRatio = Math.max(0, 1 - (p.hitsLeft / maxHits));
    const age = p.maxLife - p.life;
    const formT = Math.min(1, age / 0.16);
    const formEase = 1 - Math.pow(1 - formT, 3);

    const isRefract = p.mode === "refract";
    const mainColor = def.color;
    const subColor = p.mode==="split"?"#FF9B26":def.color;
    const lightFacet = p.mode==="split"?"#FFF5BE":def.color;
    const darkFacet = p.mode==="split"?"#6B3E0A":"#1B1838";

    const mx = (p.x1 + p.x2) * 0.5;
    const my = (p.y1 + p.y2) * 0.5;
    const dx = p.x2 - p.x1;
    const dy = p.y2 - p.y1;
    const fullLen = Math.hypot(dx, dy) || 1;
    const len = fullLen * formEase;
    const ang = Math.atan2(dy, dx);
    const halfL = len * 0.5;
    const halfW = (prismSkin === "radiant" ? 6.5 : 5.7) + (p.flash > 0 ? 1.8 : 0);

    const fade=p.fade??1;
    let alpha = 0.22 + lifeRatio * 0.78;
    const expiring = p.life < 1.6;
    if (expiring) {
      alpha *= 0.58 + 0.42 * Math.sin(time * 18 + p.id);
    }
    const corePulse = 0.5 + 0.5 * Math.sin(time * 4.2 + (p.id || 0) * 1.37);

    ctx.save();
    ctx.translate(mx, my);
    ctx.rotate(ang);
    ctx.globalAlpha = Math.max(0.08, Math.min(1, alpha)) * fade;

    if (glow > 0) {
      ctx.shadowColor = p.flash > 0 ? "#FFFFFF" : mainColor;
      ctx.shadowBlur = (p.flash > 0 ? 28 : (12 + corePulse * 7) * lifeRatio) * glow;
    }

    const tipInset = Math.min(12, halfL * 0.26);
    ctx.beginPath();
    ctx.moveTo(-halfL, 0);
    ctx.lineTo(-halfL + tipInset, -halfW);
    ctx.lineTo(halfL - tipInset, -halfW);
    ctx.lineTo(halfL, 0);
    ctx.lineTo(halfL - tipInset, halfW);
    ctx.lineTo(-halfL + tipInset, halfW);
    ctx.closePath();

    ctx.fillStyle = p.flash > 0 ? "#FFFFFF" : (prismSkin === "obsidian" ? "#151A2E" : darkFacet);
    ctx.fill();

    // Upper illuminated crystal bevel
    ctx.shadowBlur = 0;
    ctx.beginPath();
    ctx.moveTo(-halfL, 0);
    ctx.lineTo(-halfL + tipInset, -halfW);
    ctx.lineTo(halfL - tipInset, -halfW);
    ctx.lineTo(halfL, 0);
    ctx.closePath();
    ctx.fillStyle = p.flash > 0 ? "#FFFFFF" : subColor;
    ctx.globalAlpha = Math.max(0.12, alpha * (0.72 + corePulse * 0.14)) * fade;
    ctx.fill();

    // Central luminous refractive facet with breathing crystal core pulse
    ctx.globalAlpha = Math.max(0.2, alpha * (0.86 + corePulse * 0.14)) * fade;
    ctx.beginPath();
    ctx.moveTo(-halfL * 0.86, 0);
    ctx.lineTo(0, -halfW * (0.46 + corePulse * 0.08));
    ctx.lineTo(halfL * 0.86, 0);
    ctx.lineTo(0, halfW * (0.46 + corePulse * 0.08));
    ctx.closePath();
    ctx.fillStyle = lightFacet;
    ctx.fill();

    // Internal crystal core pulse bloom
    if (glow > 0 && halfL > 8) {
      const heartR = Math.min(halfL * 0.56, halfW * (2.2 + corePulse * 0.7));
      const heart = ctx.createRadialGradient(0, 0, 0.8, 0, 0, heartR);
      heart.addColorStop(0, p.flash > 0 ? "rgba(255,255,255,0.92)" : "rgba(255,255,255," + (0.42 + corePulse * 0.28).toFixed(3) + ")");
      heart.addColorStop(0.5, "rgba(255,255,255," + (0.12 + corePulse * 0.12).toFixed(3) + ")");
      heart.addColorStop(1, "rgba(255,255,255,0)");
      ctx.save();
      ctx.globalAlpha = Math.max(0.15, alpha) * fade;
      ctx.fillStyle = heart;
      ctx.beginPath();
      ctx.ellipse(0, 0, Math.min(halfL * 0.72, heartR * 1.45), halfW * (0.95 + corePulse * 0.22), 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    } else if (halfL > 10) {
      ctx.globalAlpha = Math.max(0.16, alpha * (0.4 + corePulse * 0.28)) * fade;
      ctx.fillStyle = "#FFFFFF";
      drawPolygon(ctx, 0, 0, halfW * 0.44, 4, 0);
      ctx.fill();
    }

    // Expiring warning bar + pulsing edge along prism (last 1.6s)
    if (expiring && p.life > 0) {
      const warnRatio = Math.max(0, Math.min(1, p.life / 1.6));
      const pulse = 0.65 + 0.35 * Math.sin(time * 22 + p.id);
      ctx.save();
      ctx.globalAlpha = pulse * fade;
      ctx.strokeStyle = p.life < 0.8 ? "#FF3B5C" : "#FF9F43";
      ctx.lineWidth = 3.6;
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.moveTo(-halfL * warnRatio, halfW + 5);
      ctx.lineTo(halfL * warnRatio, halfW + 5);
      ctx.stroke();
      ctx.restore();
    }

    // Moving crystal specular sheen glint
    const glintPos = (((time * 1.4 + p.id * 0.37) % 1) * 2 - 1) * (halfL * 0.72);
    ctx.globalAlpha = Math.max(0.1, alpha * 0.55) * fade;
    ctx.fillStyle = "#FFFFFF";
    ctx.beginPath();
    ctx.moveTo(glintPos - 6, -halfW * 0.75);
    ctx.lineTo(glintPos + 2, -halfW * 0.75);
    ctx.lineTo(glintPos - 2, halfW * 0.75);
    ctx.lineTo(glintPos - 10, halfW * 0.75);
    ctx.closePath();
    ctx.fill();

    // Crisp crystal border
    ctx.globalAlpha = Math.max(0.16, alpha) * fade;
    ctx.strokeStyle = p.flash > 0 ? "#FFFFFF" : mainColor;
    ctx.lineWidth = 1.7;
    ctx.beginPath();
    ctx.moveTo(-halfL, 0);
    ctx.lineTo(-halfL + tipInset, -halfW);
    ctx.lineTo(halfL - tipInset, -halfW);
    ctx.lineTo(halfL, 0);
    ctx.lineTo(halfL - tipInset, halfW);
    ctx.lineTo(-halfL + tipInset, halfW);
    ctx.closePath();
    ctx.stroke();

    // Internal geometric facet lines
    ctx.strokeStyle = "rgba(255,255,255,0.52)";
    ctx.lineWidth = 1;
    const cuts = prismSkin === "astral" ? 4 : 2;
    ctx.beginPath();
    for (let c = 1; c <= cuts; c++) {
      const cx = -halfL + (len * c) / (cuts + 1);
      ctx.moveTo(cx - 4.5, -halfW * 0.9);
      ctx.lineTo(cx + 4.5, halfW * 0.9);
    }
    ctx.stroke();

    // Progressive durability fractures as hitsLeft drops
    if (damageRatio > 0.05) {
      const cracks = Math.min(4, Math.ceil(damageRatio * 4));
      ctx.strokeStyle = "#060A16";
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      for (let k = 0; k < cracks; k++) {
        const cx = ((k - (cracks - 1) * 0.5) / Math.max(1, cracks)) * len * 0.58;
        ctx.moveTo(cx - 3.5, -halfW * 0.95);
        ctx.lineTo(cx + 2, -0.8);
        ctx.lineTo(cx - 3, halfW * 0.95);
      }
      ctx.stroke();
    }

    // White specular core axis with luminous breathing core
    ctx.strokeStyle = "#FFFFFF";
    ctx.lineWidth = 1.35 + corePulse * 0.4;
    ctx.globalAlpha = Math.max(0.24, alpha * (0.86 + corePulse * 0.14)) * fade;
    ctx.beginPath();
    ctx.moveTo(-halfL + 4, 0);
    ctx.lineTo(halfL - 4, 0);
    ctx.stroke();

    // Remaining life stays legible independently of the prism's color.
    if (halfL > 10) {
      const railStart = -halfL + 5;
      const railLength = 2 * (halfL - 5);
      const railY = halfW + (def.capacity ? 9 : 3);
      ctx.fillStyle = "#10152A";
      ctx.fillRect(railStart, railY, railLength, 2);
      ctx.fillStyle = lifeRatio < 0.22 ? "#FFB460" : mainColor;
      ctx.fillRect(railStart, railY, railLength * lifeRatio, 2);
    }

    // Faceted diamond end nodes with subtle pulsing halo rings
    const nodeHaloR = 5.4 + corePulse * 1.6 + (p.flash > 0 ? 2.4 : 0);
    ctx.strokeStyle = p.flash > 0 ? "#FFFFFF" : mainColor;
    ctx.lineWidth = 1.1;
    ctx.globalAlpha = Math.max(0.14, alpha * (0.38 + corePulse * 0.28)) * fade;
    drawPolygon(ctx, -halfL, 0, nodeHaloR, 4, 0);
    ctx.stroke();
    drawPolygon(ctx, halfL, 0, nodeHaloR, 4, 0);
    ctx.stroke();

    ctx.globalAlpha = Math.max(0.25, alpha) * fade;
    ctx.fillStyle = "#FFFFFF";
    drawPolygon(ctx, -halfL, 0, 3.8, 4, 0);
    ctx.fill();
    drawPolygon(ctx, halfL, 0, 3.8, 4, 0);
    ctx.fill();

    // Split mode twin-prism chevron cue
    if (p.mode === "split") {
      ctx.strokeStyle = "#FFF9D9";
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.moveTo(-4.5, -2); ctx.lineTo(0, -halfW - 2.8); ctx.lineTo(4.5, -2);
      ctx.moveTo(-4.5, 2); ctx.lineTo(0, halfW + 2.8); ctx.lineTo(4.5, 2);
      ctx.stroke();
    }

    if (!["refract","split"].includes(p.mode)) {
      ctx.strokeStyle=def.color;ctx.fillStyle="#F5FFFF";ctx.lineWidth=1.5;
      drawPolygon(ctx,0,0,halfW*1.25,def.sides,time*.4);ctx.stroke();
      if(def.capacity){for(let i=0;i<def.capacity;i++){ctx.globalAlpha=(i<(p.energy||0)?1:.2)*fade;ctx.fillRect((i-(def.capacity-1)/2)*6-2,halfW+5,4,3);}ctx.globalAlpha=alpha*fade;}
    }
    // Laser impact energy burst flare
    if (p.flash > 0) {
      ctx.globalAlpha = Math.min(1, p.flash * 4.4) * fade;
      ctx.strokeStyle = "#FFFFFF";
      const progress = 1 - Math.min(1, p.flash / 0.14);
      ctx.lineWidth = 2 - progress;
      ctx.beginPath();
      ctx.ellipse(0, 0, halfL * (0.38 + progress * 0.4), halfW * (1.15 + progress), 0, 0, Math.PI * 2);
      ctx.stroke();
    }

    ctx.restore();
  }

  function drawCore(ctx, c, hp, maxHp, coreAngle, glow, coreSkin, hitWave, time, shatterProgress, isHero = false) {
    ctx.save();
    ctx.translate(c.x, c.y);

    if (shatterProgress > 0) {
      const t = Math.min(1, shatterProgress);
      const ease = 1 - Math.pow(1 - t, 3);
      ctx.globalAlpha = Math.max(0, 1 - t);
      ctx.strokeStyle = "#FF3B5C";
      ctx.lineWidth = 3.2 * (1 - t);
      ctx.beginPath();
      ctx.arc(0, 0, c.r + ease * 96, 0, Math.PI * 2);
      ctx.stroke();
      ctx.strokeStyle = "#00F0FF";
      ctx.lineWidth = 2.2 * (1 - t);
      drawPolygon(ctx, 0, 0, c.r * 0.9 + ease * 68, 6, coreAngle + ease * 1.6);
      ctx.stroke();
      for (let i = 0; i < 12; i++) {
        const a = (i * Math.PI * 2) / 12 + 0.2;
        const dist = ease * (36 + (i % 3) * 28);
        ctx.save();
        ctx.translate(Math.cos(a) * dist, Math.sin(a) * dist);
        ctx.rotate(a + ease * 4.2);
        ctx.fillStyle = i % 3 === 0 ? "#FFFFFF" : i % 2 === 0 ? "#00F0FF" : "#FF3B5C";
        drawPolygon(ctx, 0, 0, (1 - t) * 7.5 + 2, 3, 0);
        ctx.fill();
        ctx.restore();
      }
      ctx.restore();
      return;
    }

    const coreColors = ["#512135", "#FF3B5C", "#FF7957", "#FFD284", "#75E6FF", "#00F0FF"];
    const ratio=Math.max(0,Math.min(1,hp/maxHp));
    const coreColor = coreColors[Math.max(0,Math.min(5,Math.ceil(ratio*5)))];
    const corePulse = 0.5 + 0.5 * Math.sin(time * 3.1);

    // Ambient energy aura with smooth crystal core pulse (or ominous controlled 1-HP heartbeat glow)
    if (ratio < .25 && hp>0 && !isHero) {
      const pulse = 0.5 + 0.5 * Math.sin(time * 5.0);
      const aura = ctx.createRadialGradient(0, 0, c.r * 0.35, 0, 0, c.r * (2.05 + pulse * 0.42));
      aura.addColorStop(0, "rgba(255, 59, 92, " + (0.32 + pulse * 0.18).toFixed(3) + ")");
      aura.addColorStop(0.55, "rgba(180, 20, 62, " + (0.14 + pulse * 0.09).toFixed(3) + ")");
      aura.addColorStop(1, "rgba(255, 59, 92, 0)");
      ctx.fillStyle = aura;
      ctx.beginPath();
      ctx.arc(0, 0, c.r * 2.5, 0, Math.PI * 2);
      ctx.fill();
    } else {
      const auraRad = c.r * ((isHero ? 2.15 : 1.78) + corePulse * 0.18);
      const aura = ctx.createRadialGradient(0, 0, c.r * 0.12, 0, 0, auraRad);
      aura.addColorStop(0, isHero
        ? "rgba(0, 240, 255, " + (0.28 + corePulse * 0.12).toFixed(3) + ")"
        : "rgba(0, 240, 255, " + (0.16 + corePulse * 0.10).toFixed(3) + ")");
      aura.addColorStop(0.48, isHero
        ? "rgba(255, 43, 214, " + (0.12 + corePulse * 0.07).toFixed(3) + ")"
        : "rgba(0, 175, 255, " + (0.07 + corePulse * 0.05).toFixed(3) + ")");
      aura.addColorStop(1, "rgba(0, 240, 255, 0)");
      ctx.fillStyle = aura;
      ctx.beginPath();
      ctx.arc(0, 0, auraRad, 0, Math.PI * 2);
      ctx.fill();
    }

    if (hitWave > 0) {
      const t = 1 - hitWave;
      ctx.save();
      ctx.globalAlpha = hitWave * 0.88;
      ctx.strokeStyle = "#FF4769";
      ctx.lineWidth = 2.8;
      ctx.beginPath();
      ctx.arc(0, 0, c.r + t * 58, 0, Math.PI * 2);
      ctx.stroke();
      ctx.globalAlpha = hitWave * 0.68;
      ctx.strokeStyle = "#FFF0F2";
      ctx.lineWidth = 1.4;
      drawPolygon(ctx, 0, 0, c.r + t * 22, 6, coreAngle);
      ctx.stroke();
      ctx.restore();
    }

    if (!isHero && ratio > 0) {
      // A segmented gauge keeps core health visible with glow disabled.
      const gaugeRadius = c.r * 1.32;
      const startAngle = -Math.PI * 0.82;
      const step = Math.PI * 0.32;
      ctx.lineWidth = 2.4;
      for (let i = 0; i < 5; i++) {
        const start = startAngle + i * step;
        const fill = Math.max(0, Math.min(1, ratio * 5 - i));
        ctx.strokeStyle = "#263149";
        ctx.beginPath();
        ctx.arc(0, 0, gaugeRadius, start, start + step * 0.83);
        ctx.stroke();
        if (fill > 0) {
          ctx.strokeStyle = ratio <= 0.25 ? "#FF5778" : ratio <= 0.55 ? "#FFC869" : "#8EF5FF";
          ctx.beginPath();
          ctx.arc(0, 0, gaugeRadius, start, start + step * 0.83 * fill);
          ctx.stroke();
        }
      }
    }

    // Hero outer concentric harmonic rings
    if (isHero) {
      ctx.save();
      ctx.strokeStyle = "rgba(0, 240, 255, 0.24)";
      ctx.lineWidth = 1.4;
      ctx.setLineDash([8, 9]);
      ctx.rotate(coreAngle * 0.35);
      ctx.beginPath();
      ctx.arc(0, 0, c.r * 1.38, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();

      ctx.save();
      ctx.strokeStyle = "rgba(255, 140, 66, 0.42)";
      ctx.lineWidth = 2.2;
      ctx.lineCap = "round";
      ctx.rotate(-coreAngle * 0.28);
      ctx.beginPath();
      ctx.arc(0, 0, c.r * 1.22, -0.7, 0.95);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(0, 0, c.r * 1.22, Math.PI - 0.7, Math.PI + 0.95);
      ctx.stroke();
      ctx.restore();
    }

    // 5 Segmented HP shield arcs
    ctx.shadowColor = coreColor;
    ctx.shadowBlur = 18 * glow;
    ctx.strokeStyle = coreColor;
    ctx.lineWidth = isHero ? 3.8 : 3.1;
    ctx.lineCap = "round";
    for (let seg = 0; seg < 5; seg++) {
      ctx.globalAlpha = seg < ratio*5 ? 0.98 : 0.16;
      const angle = (seg * Math.PI * 2) / 5 - Math.PI / 2;
      ctx.beginPath();
      ctx.arc(0, 0, c.r, angle + 0.12, angle + 1.13);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;

    // Crisp readable outer defense/clearance range indicator ring (subtle dashed + soft outer glow)
    const rangeR = c.r + (isHero ? 10 : (window.GNDBalance?.rules?.coreClearance || 8));
    ctx.save();
    if (glow > 0) {
      ctx.strokeStyle = ratio <= 0.25 && !isHero ? "rgba(255, 75, 110, 0.20)" : "rgba(110, 236, 255, 0.18)";
      ctx.lineWidth = 4.2;
      ctx.beginPath();
      ctx.arc(0, 0, rangeR, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.strokeStyle = ratio <= 0.25 && !isHero
      ? "rgba(255, 118, 146, " + (0.42 + corePulse * 0.18).toFixed(3) + ")"
      : "rgba(182, 246, 255, " + (0.38 + corePulse * 0.16).toFixed(3) + ")";
    ctx.lineWidth = 1.25;
    ctx.setLineDash([5, 6]);
    ctx.rotate(-coreAngle * 0.45);
    ctx.beginPath();
    ctx.arc(0, 0, rangeR, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
    // Four crisp cardinal optical alignment ticks along the perimeter ring
    ctx.strokeStyle = ratio <= 0.25 && !isHero ? "rgba(255, 140, 165, 0.62)" : "rgba(210, 252, 255, 0.58)";
    ctx.lineWidth = 1.3;
    ctx.beginPath();
    for (let k = 0; k < 4; k++) {
      const a = k * Math.PI * 0.5;
      ctx.moveTo(Math.cos(a) * (rangeR - 2.5), Math.sin(a) * (rangeR - 2.5));
      ctx.lineTo(Math.cos(a) * (rangeR + 3.2), Math.sin(a) * (rangeR + 3.2));
    }
    ctx.stroke();
    ctx.restore();

    // Skin-specific layered rotating geometric rings
    ctx.shadowBlur = 13 * glow;
    const lw = isHero ? 2.4 : 1.9;
    if (coreSkin === "aegis") {
      ctx.strokeStyle = "#7CF6FF";
      ctx.shadowColor = "#7CF6FF";
      ctx.lineWidth = lw;
      drawPolygon(ctx, 0, 0, c.r * 0.80, 6, coreAngle * 0.8);
      ctx.stroke();
      ctx.strokeStyle = "#FFD447";
      ctx.lineWidth = lw * 0.82;
      drawPolygon(ctx, 0, 0, c.r * 0.56, 6, -coreAngle * 1.2 + Math.PI / 6);
      ctx.stroke();
    } else if (coreSkin === "nova") {
      ctx.strokeStyle = "#FF8C42";
      ctx.shadowColor = "#FF8C42";
      ctx.lineWidth = lw;
      drawStar(ctx, 0, 0, c.r * 0.82, c.r * 0.44, 6, coreAngle * 0.9);
      ctx.stroke();
      ctx.strokeStyle = "#FFD447";
      drawPolygon(ctx, 0, 0, c.r * 0.46, 3, -coreAngle * 1.6);
      ctx.stroke();
    } else if (coreSkin === "lotus") {
      ctx.strokeStyle = "#9EF2FF";
      ctx.shadowColor = "#9EF2FF";
      ctx.lineWidth = lw;
      drawPolygon(ctx, 0, 0, c.r * 0.78, 8, coreAngle * 0.7);
      ctx.stroke();
      ctx.strokeStyle = "#DDA8FF";
      drawStar(ctx, 0, 0, c.r * 0.62, c.r * 0.36, 4, -coreAngle * 1.2);
      ctx.stroke();
    } else {
      ctx.strokeStyle = "#FF2BD6";
      ctx.shadowColor = "#FF2BD6";
      ctx.lineWidth = lw;
      drawPolygon(ctx, 0, 0, c.r * 0.76, 6, coreAngle);
      ctx.stroke();
      ctx.strokeStyle = "#00F0FF";
      ctx.shadowColor = "#00F0FF";
      drawPolygon(ctx, 0, 0, c.r * 0.54, 4, -coreAngle * 1.45);
      ctx.stroke();
    }

    // Faceted luminous inner crystal center with breathing pulse lighting
    const coreRad = (isHero ? c.r * 0.34 : (6.5 + ratio * 5.75)) * (0.96 + corePulse * 0.10);
    if (glow > 0) {
      const innerBloom = ctx.createRadialGradient(0, 0, 1, 0, 0, coreRad * 2.15);
      innerBloom.addColorStop(0, "rgba(255, 255, 255, " + (0.45 + corePulse * 0.22).toFixed(3) + ")");
      innerBloom.addColorStop(0.45, ratio <= 0.25 && !isHero ? "rgba(255, 59, 92, 0.26)" : "rgba(0, 240, 255, 0.22)");
      innerBloom.addColorStop(1, "rgba(0, 240, 255, 0)");
      ctx.fillStyle = innerBloom;
      ctx.beginPath();
      ctx.arc(0, 0, coreRad * 2.15, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.shadowColor = coreColor;
    ctx.shadowBlur = (12 + corePulse * 8) * glow;
    ctx.fillStyle = coreColor;
    drawPolygon(ctx, 0, 0, coreRad, 4, coreAngle * 0.7);
    ctx.fill();
    ctx.shadowBlur = 0;
    ctx.strokeStyle = "rgba(255,255,255," + (0.55 + corePulse * 0.35).toFixed(3) + ")";
    ctx.lineWidth = 1.1;
    drawPolygon(ctx, 0, 0, coreRad * 1.14, 4, -coreAngle * 0.9 + Math.PI * 0.25);
    ctx.stroke();
    ctx.fillStyle = "#FFFFFF";
    drawPolygon(ctx, 0, 0, coreRad * (0.50 + corePulse * 0.10), 4, coreAngle * 0.7);
    ctx.fill();

    if (ratio < .5 && hp > 0 && !isHero) {
      const cracks = Math.ceil((1-ratio)*4);
      ctx.shadowBlur = 0;
      ctx.strokeStyle = "#080C1A";
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      for (let i = 0; i < cracks; i++) {
        const a = i * 2.1 + 0.4;
        ctx.moveTo(Math.cos(a) * 3, Math.sin(a) * 3);
        ctx.lineTo(Math.cos(a + 0.2) * (c.r * 0.46), Math.sin(a + 0.2) * (c.r * 0.46));
        ctx.lineTo(Math.cos(a - 0.1) * (c.r * 0.8), Math.sin(a - 0.1) * (c.r * 0.8));
      }
      ctx.stroke();
    }

    ctx.restore();
  }

  function drawEnemy(ctx, e, coreAngle, glow, time) {
    ctx.save();
    ctx.translate(e.x, e.y);
    const tilt = Math.sin(e.phase) * 0.22;
    ctx.rotate(tilt);

    const flash = e.hitFlash > 0;
    const charging = e.fireTimer < 0.36 ? Math.min(1,1-e.fireTimer/.36) : 0;
    if(e.elite){ctx.strokeStyle="#B38DFF";ctx.lineWidth=1.2;drawPolygon(ctx,0,0,e.r+5,8,time*.6);ctx.stroke();}

    if (e.type === "boss") {
      const enraged = e.enraged || (e.maxHp > 0 && e.hp <= e.maxHp * 0.5);
      const bodyColor = flash ? "#FFFFFF" : (enraged ? "#FF1E56" : "#FF3B5C");
      ctx.fillStyle = flash ? "rgba(255,255,255,0.7)" : (enraged ? "rgba(72, 10, 28, 0.94)" : "rgba(44, 12, 28, 0.92)");
      drawPolygon(ctx, 0, 0, e.r, 8, -time * (enraged ? 0.9 : 0.5));
      ctx.fill();
      ctx.strokeStyle = bodyColor;
      ctx.shadowColor = bodyColor;
      ctx.shadowBlur = (enraged ? 24 : 18) * glow;
      ctx.lineWidth = enraged ? 3.2 : 2.8;
      ctx.stroke();
      ctx.shadowBlur = 0;
      ctx.strokeStyle = enraged ? "#FFD447" : "#FF2BD6";
      ctx.lineWidth = 1.8;
      drawPolygon(ctx, 0, 0, e.r * 0.62, 6, time * (enraged ? 1.45 : 0.9));
      ctx.stroke();
      ctx.fillStyle = "#FFFFFF";
      ctx.beginPath(); ctx.arc(0, 0, enraged ? 6.5 : 5.5, 0, Math.PI * 2); ctx.fill();
      // Rotating armor arcs (gaps you must aim through!)
      const rot = e.shieldRot || 0;
      ctx.strokeStyle = enraged ? "#FFD447" : "#00F0FF";
      ctx.lineWidth = 4;
      ctx.beginPath(); ctx.arc(0, 0, e.r + 8, rot, rot + 1.15); ctx.stroke();
      ctx.beginPath(); ctx.arc(0, 0, e.r + 8, rot + Math.PI, rot + Math.PI + 1.15); ctx.stroke();
      ctx.restore();
      return;
    }

    if (e.type === "sniper") {
      if (e.telegraph > 0) {
        ctx.save();
        ctx.rotate(-tilt);
        ctx.setLineDash([4, 4]);
        ctx.strokeStyle = "rgba(255, 168, 56, 0.72)";
        ctx.lineWidth = 1.3;
        ctx.beginPath(); ctx.moveTo(0, e.r); ctx.lineTo((e.aimX || e.x) - e.x, 420); ctx.stroke();
        ctx.restore();
      }
      const bodyColor = flash ? "#FFFFFF" : "#FF9F43";
      ctx.fillStyle = flash ? "rgba(255,255,255,0.7)" : "rgba(48, 28, 12, 0.9)";
      drawPolygon(ctx, 0, 0, e.r, 4, 0);
      ctx.fill();
      ctx.strokeStyle = bodyColor;
      ctx.shadowColor = bodyColor;
      ctx.shadowBlur = 12 * glow;
      ctx.lineWidth = 2.2;
      ctx.stroke();
      ctx.restore();
      return;
    }

    if (e.type === "splitter") {
      const bodyColor = flash ? "#FFFFFF" : "#00FF9D";
      ctx.fillStyle = flash ? "rgba(255,255,255,0.7)" : "rgba(10, 42, 32, 0.9)";
      drawPolygon(ctx, 0, 0, e.r, 5, Math.PI / 2);
      ctx.fill();
      ctx.strokeStyle = bodyColor;
      ctx.shadowColor = bodyColor;
      ctx.shadowBlur = 12 * glow;
      ctx.lineWidth = 2.2;
      ctx.stroke();
      ctx.restore();
      return;
    }

    if (e.type === "shielded") {
      const bodyColor = flash ? "#FFFFFF" : "#00F0FF";
      ctx.fillStyle = flash ? "rgba(255,255,255,0.65)" : "rgba(18, 30, 72, 0.9)";
      drawPolygon(ctx, 0, 0, e.r, 6, Math.PI / 6);
      ctx.fill();

      ctx.strokeStyle = bodyColor;
      ctx.shadowColor = bodyColor;
      ctx.shadowBlur = 13 * glow;
      ctx.lineWidth = 2.3;
      ctx.stroke();

      ctx.shadowBlur = 0;
      ctx.strokeStyle = flash ? "#FFFFFF" : "rgba(130, 248, 255, 0.55)";
      ctx.lineWidth = 1.2;
      drawPolygon(ctx, 0, 0, e.r * 0.66, 6, Math.PI / 6);
      ctx.stroke();

      ctx.fillStyle = flash ? "#FFFFFF" : "#FF2BD6";
      drawPolygon(ctx, 0, 0, e.r * 0.40, 3, coreAngle * 1.45);
      ctx.fill();

      if (e.hasShield) {
        const sPulse = 0.84 + 0.16 * Math.sin(time * 5.2 + e.phase);
        ctx.save();
        ctx.rotate(-tilt * 0.5 + coreAngle * 0.38);
        ctx.fillStyle = "rgba(255, 43, 214, " + (0.12 * sPulse) + ")";
        ctx.strokeStyle = "#FF5AE4";
        ctx.shadowColor = "#FF2BD6";
        ctx.shadowBlur = 15 * glow;
        ctx.lineWidth = 2.3;
        drawPolygon(ctx, 0, 0, e.r + 6.5, 6, 0);
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      }
    } else if (e.type === "fast") {
      const bodyColor = flash ? "#FFFFFF" : "#FFD447";
      ctx.fillStyle = flash ? "rgba(255,255,255,0.68)" : "rgba(54, 38, 12, 0.88)";
      drawStar(ctx, 0, 0, e.r, e.r * 0.48, 5, coreAngle * 1.5);
      ctx.fill();

      ctx.strokeStyle = bodyColor;
      ctx.shadowColor = bodyColor;
      ctx.shadowBlur = 13 * glow;
      ctx.lineWidth = 2.1;
      ctx.stroke();

      ctx.shadowBlur = 0;
      ctx.fillStyle = "#FFF6CC";
      drawPolygon(ctx, 0, 0, 4.4, 4, -coreAngle * 2.1);
      ctx.fill();
    } else {
      const bodyColor = flash ? "#FFFFFF" : "#00F0FF";
      ctx.fillStyle = "rgba(0, 240, 255, 0.38)";
      ctx.beginPath();
      ctx.moveTo(-5.2, -e.r * 0.55);
      ctx.lineTo(0, -e.r * (1.14 + 0.22 * Math.sin(time * 18 + e.phase)));
      ctx.lineTo(5.2, -e.r * 0.55);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = flash ? "rgba(255,255,255,0.68)" : "rgba(10, 36, 60, 0.9)";
      drawPolygon(ctx, 0, 0, e.r, 3, Math.PI / 2);
      ctx.fill();

      ctx.strokeStyle = bodyColor;
      ctx.shadowColor = bodyColor;
      ctx.shadowBlur = 12 * glow;
      ctx.lineWidth = 2.1;
      ctx.stroke();

      ctx.shadowBlur = 0;
      ctx.strokeStyle = "rgba(186, 252, 255, 0.58)";
      ctx.lineWidth = 1.1;
      drawPolygon(ctx, 0, -1, e.r * 0.52, 3, Math.PI / 2);
      ctx.stroke();

      ctx.fillStyle = flash ? "#FFFFFF" : "#C4FCFF";
      ctx.beginPath();
      ctx.arc(0, 1, 3.6, 0, Math.PI * 2);
      ctx.fill();
    }

    // Crisp enemy hit impact flash halo
    if (flash) {
      const fAlpha = Math.min(1, e.hitFlash * 5.2);
      ctx.save();
      ctx.shadowBlur = 0;
      ctx.globalAlpha = fAlpha * 0.85;
      ctx.strokeStyle = "#FFFFFF";
      ctx.lineWidth = 1.8;
      drawPolygon(ctx, 0, 0, e.r + 4.5 + (1 - fAlpha) * 6, 4, coreAngle * 2.2);
      ctx.stroke();
      ctx.restore();
    }

    // Muzzle charge cue right before existing fire event
    if (charging > 0.05) {
      const nextIsShatter = (e.shotsFired + 1) % 5 === 0;
      ctx.shadowBlur = 0;
      ctx.fillStyle = nextIsShatter
        ? "rgba(255, 59, 92, " + (charging * 0.92) + ")"
        : "rgba(255, 255, 255, " + (charging * 0.88) + ")";
      ctx.beginPath();
      ctx.arc(0, e.r * 0.84, 2.2 + charging * 3.4, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.restore();
  }

  function drawLaser(ctx, b, coreAngle, glow, laserSkin, time) {
    ctx.save();
    ctx.lineCap = "round";
    ctx.lineJoin = "round";

    const color = b.color;
    const isShatter = Boolean(b.shatter);
    const beamPulse = 1 + 0.08 * Math.sin(time * 24 + (b.origin || 0));

    if (b.trail.length > 1) {
      ctx.beginPath();
      ctx.moveTo(b.trail[0].x, b.trail[0].y);
      for (let t = 1; t < b.trail.length; t++) ctx.lineTo(b.trail[t].x, b.trail[t].y);

      const skinScale = laserSkin === "hyper" ? 1.16 : 1;

      if (glow > 0) {
        // Wide outer optical refraction sheath
        ctx.strokeStyle = color;
        ctx.shadowColor = color;
        ctx.shadowBlur = (isShatter ? 22 : b.reflected ? 18 : 13) * glow;
        ctx.globalAlpha = (b.reflected ? 0.24 : 0.19) * Math.min(1, 0.75 + glow * 0.35);
        ctx.lineWidth = (b.reflected ? 12.2 : 8.8) * skinScale * beamPulse;
        ctx.stroke();

        // Tighter inner refraction halo for smooth exponential bloom falloff
        ctx.shadowBlur = (isShatter ? 11 : 8) * glow;
        ctx.globalAlpha = 0.44;
        ctx.lineWidth = (b.reflected ? 6.6 : 5.0) * skinScale;
        ctx.stroke();
      }

      // V2.4 Dual-spectrum chromatic dispersion fringes + optical vertex ripples on reflected beams
      if (b.reflected && glow >= 0.55) {
        ctx.save();
        ctx.shadowBlur = 0;
        ctx.globalAlpha = 0.28;
        ctx.strokeStyle = b.colorType === "gold" ? "#00F0FF" : "#7CF6FF";
        ctx.lineWidth = 2.0;
        ctx.translate(1.5, -1.2);
        ctx.stroke();
        ctx.globalAlpha = 0.22;
        ctx.strokeStyle = "#FF6EC7";
        ctx.translate(-3.0, 2.4);
        ctx.stroke();
        ctx.restore();

        // Luminous refraction rings at each internal reflection bounce vertex
        for (let v = 1; v < b.trail.length - 1; v++) {
          const vp = b.trail[v];
          const vr = 5.5 + 2.2 * Math.sin(time * 16 + v * 1.7);
          ctx.save();
          ctx.shadowBlur = 8 * glow;
          ctx.shadowColor = color;
          ctx.strokeStyle = "#FFFFFF";
          ctx.globalAlpha = 0.52;
          ctx.lineWidth = 1.4;
          ctx.beginPath();
          ctx.arc(vp.x, vp.y, vr, 0, Math.PI * 2);
          ctx.stroke();
          ctx.restore();
        }
      }

      ctx.shadowBlur = 5 * glow;
      ctx.globalAlpha = 0.96;
      ctx.strokeStyle = color;
      ctx.lineWidth = (b.reflected ? 4.2 : 3.0) * skinScale;
      if(b.colorType==="phase"){ctx.setLineDash([3,5]);ctx.lineDashOffset=-time*100;}
      else if (laserSkin === "pulse") {
        ctx.setLineDash([8, 4]);
        ctx.lineDashOffset = -time * 90;
      }
      ctx.stroke();
      ctx.setLineDash([]);

      // Incandescent inner core spine remains sharp across all graphics settings.
      ctx.shadowBlur = 0;
      ctx.globalAlpha = b.reflected || isShatter ? 1 : 0.78;
      ctx.strokeStyle = isShatter ? "#FFF0F3" : b.colorType==="phase"?"#EBE0FF":"#FFFFFF";
      ctx.lineWidth = b.reflected ? 1.9 : 1.35;
      ctx.stroke();

      if (b.reflected && (laserSkin === "plasma" || laserSkin === "hyper")) {
        ctx.globalAlpha = 0.62;
        ctx.strokeStyle = laserSkin === "plasma" ? "#FFFFFF" : "#7CF6FF";
        ctx.lineWidth = 1.1;
        ctx.beginPath();
        ctx.moveTo(b.trail[Math.max(0, b.trail.length - 4)].x, b.trail[Math.max(0, b.trail.length - 4)].y);
        ctx.lineTo(b.x, b.y);
        ctx.stroke();
      }
    }

    if (isShatter) {
      const pulse = 1 + 0.16 * Math.sin(time * 22);
      ctx.globalAlpha = 0.52;
      ctx.strokeStyle = "#FF3B5C";
      ctx.lineWidth = 1.7;
      ctx.beginPath();
      ctx.arc(b.x, b.y, 9.8 * pulse, 0, Math.PI * 2);
      ctx.stroke();

      ctx.globalAlpha = 1;
      ctx.fillStyle = "#FF2B4E";
      ctx.strokeStyle = "#FFFFFF";
      ctx.lineWidth = 1.6;
      drawPolygon(ctx, b.x, b.y, 6.4, 4, coreAngle * 3.8);
      ctx.fill();
      ctx.stroke();
    } else if (b.reflected) {
      const ang = Math.atan2(b.vy, b.vx);
      if (glow > 0) {
        ctx.globalAlpha = 0.42;
        ctx.fillStyle = color;
        drawStar(ctx, b.x, b.y, 9.2 * beamPulse, 3.2, 4, ang);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
      ctx.fillStyle = "#FFFFFF";
      drawPolygon(ctx, b.x, b.y, 5.2, 4, ang);
      ctx.fill();
    } else {
      if (glow > 0) {
        ctx.globalAlpha = 0.34;
        ctx.fillStyle = color;
        ctx.beginPath();
        ctx.arc(b.x, b.y, 6.0, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.arc(b.x, b.y, 3.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = "#FFFFFF";
      ctx.beginPath();
      ctx.arc(b.x, b.y, 1.5, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.restore();
  }

  function drawParticle(ctx, pt, particleSkin) {
    const a = Math.max(0, Math.min(1, pt.life / pt.maxLife));
    ctx.save();
    ctx.globalAlpha = a * (0.58 + a * 0.42);
    ctx.fillStyle = pt.color;
    ctx.strokeStyle = pt.color;

    if (pt.fragment || particleSkin === "shards") {
      const sides = pt.fragment ? 3 : 4;
      const rad = pt.size * (pt.fragment ? 1.78 : 1.12);
      const rot = pt.vx * pt.life * 0.08 + pt.vy * 0.02;
      drawPolygon(ctx, pt.x, pt.y, rad, sides, rot);
      ctx.fill();
      if (a > 0.32) {
        ctx.globalAlpha = a * 0.72;
        ctx.fillStyle = "#FFFFFF";
        drawPolygon(ctx, pt.x, pt.y, rad * 0.42, sides, rot);
        ctx.fill();
      }
    } else if (particleSkin === "stardust") {
      drawStar(ctx, pt.x, pt.y, pt.size * 1.45, pt.size * 0.5, 4, pt.life * 6);
      ctx.fill();
    } else if (particleSkin === "vortex") {
      ctx.lineWidth = Math.max(1.2, pt.size * 0.55);
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, pt.size * (1.6 - a * 0.6), 0, Math.PI * 1.4);
      ctx.stroke();
    } else {
      ctx.lineCap = "round";
      ctx.lineWidth = Math.max(1.2, pt.size * 0.55);
      ctx.beginPath();
      const streak = 0.020 + 0.026 * a;
      ctx.moveTo(pt.x - pt.vx * streak, pt.y - pt.vy * streak);
      ctx.lineTo(pt.x, pt.y);
      ctx.stroke();
      if (a > 0.35) {
        ctx.fillStyle = "#FFFFFF";
        ctx.globalAlpha = a * 0.85;
        ctx.beginPath();
        ctx.arc(pt.x, pt.y, Math.max(0.9, pt.size * 0.32), 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.restore();
  }

  function drawBattlefield(ctx, state, opts) {
    const { width, height, glow, quality, atmosphere, loadout, corePos, legalPrism, impactRings, invalidHints, time, coreShatterProgress, coreHitWave } = opts;

    atmosphere.drawBackground(ctx, width, height, loadout.theme, quality, state.slowMoTimer);

    ctx.save();
    if (opts.shakeEnabled && state.shakeTime > 0) {
      const sx = (opts.visualRandom() - 0.5) * state.shakeMag * 2;
      const sy = (opts.visualRandom() - 0.5) * state.shakeMag * 2;
      ctx.translate(sx, sy);
    }

    if (state.shakeTime > 0 && state.shakeMag === 7) {
      ctx.fillStyle = "rgba(255, 55, 92, " + Math.min(0.14, state.shakeTime * 0.56) + ")";
      ctx.fillRect(0, 0, width, height);
    }

    if (state.slowMoTimer > 0) {
      ctx.fillStyle = "rgba(0, 224, 255, " + Math.min(0.075, state.slowMoTimer * 0.03) + ")";
      ctx.fillRect(0, 0, width, height);
    }

    // Shockwaves
    for (let i = 0; i < state.shockwaves.length; i++) {
      const sw = state.shockwaves[i];
      ctx.save();
      ctx.strokeStyle = sw.color;
      ctx.globalAlpha = sw.alpha * 0.84;
      ctx.lineWidth = 3.5;
      if (glow > 0) {
        ctx.shadowColor = sw.color;
        ctx.shadowBlur = 18 * glow;
      }
      ctx.beginPath();
      ctx.arc(sw.x, sw.y, sw.r, 0, Math.PI * 2);
      ctx.stroke();

      ctx.globalAlpha = sw.alpha * 0.36;
      ctx.lineWidth = 1.6;
      drawPolygon(ctx, sw.x, sw.y, sw.r * 0.86, 12, state.coreAngle * 0.25);
      ctx.stroke();

      ctx.globalAlpha = sw.alpha * 0.22;
      ctx.strokeStyle = "#FF2BD6";
      ctx.beginPath();
      ctx.arc(sw.x, sw.y, Math.max(0, sw.r - 18), 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // Impact rings & crisp enemy hit/destruction bursts
    if (impactRings && impactRings.length) {
      for (let i = 0; i < impactRings.length; i++) {
        const ir = impactRings[i];
        const t = 1 - ir.life / ir.maxLife;
        const ease = 1 - Math.pow(1 - t, 2.4);
        const maxR = ir.radius || (ir.burst ? 34 : 23);
        ctx.save();
        if (ir.burst) {
          // Incandescent core hit flash
          if (t < 0.28) {
            const f = 1 - t / 0.28;
            ctx.globalAlpha = f * 0.82;
            ctx.fillStyle = "#FFFFFF";
            ctx.beginPath();
            ctx.arc(ir.x, ir.y, 4 + f * (maxR * 0.34), 0, Math.PI * 2);
            ctx.fill();
          }
          // Primary expanding outer refraction burst ring
          if (glow > 0) {
            ctx.shadowColor = ir.color;
            ctx.shadowBlur = 14 * glow * (1 - t);
          }
          ctx.globalAlpha = (1 - t) * 0.92;
          ctx.strokeStyle = ir.color;
          ctx.lineWidth = 2.8 * (1 - t) + 0.8;
          ctx.beginPath();
          ctx.arc(ir.x, ir.y, 5 + ease * maxR, 0, Math.PI * 2);
          ctx.stroke();

          // Crisp inner white shock ring + rotating faceted crystal shatter outline
          ctx.shadowBlur = 0;
          ctx.globalAlpha = (1 - t) * 0.72;
          ctx.strokeStyle = "#FFFFFF";
          ctx.lineWidth = 1.4 * (1 - t) + 0.4;
          ctx.beginPath();
          ctx.arc(ir.x, ir.y, 3 + ease * maxR * 0.68, 0, Math.PI * 2);
          ctx.stroke();

          ctx.globalAlpha = (1 - t) * 0.48;
          ctx.strokeStyle = ir.color;
          ctx.lineWidth = 1.2;
          drawPolygon(ctx, ir.x, ir.y, 5 + ease * maxR * 0.86, 6, t * 0.9 + ir.x * 0.05);
          ctx.stroke();

          // Crisp starburst fracture rays
          if (t < 0.76) {
            const rayFade = 1 - t / 0.76;
            const rays = quality === "low" ? 4 : 8;
            const innerR = 4 + ease * maxR * 0.42;
            const outerR = 7 + ease * maxR * 1.12;
            ctx.lineCap = "round";
            ctx.globalAlpha = rayFade * 0.88;
            ctx.strokeStyle = "#FFFFFF";
            ctx.lineWidth = 1.6 * rayFade + 0.4;
            ctx.beginPath();
            for (let r = 0; r < rays; r++) {
              const a = (r * Math.PI * 2) / rays + (ir.x + ir.y) * 0.03;
              ctx.moveTo(ir.x + Math.cos(a) * innerR, ir.y + Math.sin(a) * innerR);
              ctx.lineTo(ir.x + Math.cos(a) * outerR, ir.y + Math.sin(a) * outerR);
            }
            ctx.stroke();
          }
        } else {
          if (t < 0.34) {
            ctx.globalAlpha = (1 - t / 0.34) * 0.65;
            ctx.fillStyle = "#FFFFFF";
            ctx.beginPath();
            ctx.arc(ir.x, ir.y, 2.5 + (1 - t / 0.34) * 3.5, 0, Math.PI * 2);
            ctx.fill();
          }
          if (glow > 0) {
            ctx.shadowColor = ir.color;
            ctx.shadowBlur = 9 * glow * (1 - t);
          }
          ctx.globalAlpha = (1 - t) * 0.90;
          ctx.strokeStyle = ir.color;
          ctx.lineWidth = 2.2 * (1 - t) + 0.55;
          ctx.beginPath();
          ctx.arc(ir.x, ir.y, 4 + ease * maxR, 0, Math.PI * 2);
          ctx.stroke();

          ctx.shadowBlur = 0;
          ctx.globalAlpha = (1 - t) * 0.68;
          ctx.strokeStyle = "#FFFFFF";
          ctx.lineWidth = 1.0;
          const rIn = 4 + ease * maxR * 0.72;
          const rOut = 7 + ease * maxR * 1.05;
          ctx.beginPath();
          for (let r = 0; r < 4; r++) {
            const a = r * Math.PI * 0.5 + 0.78;
            ctx.moveTo(ir.x + Math.cos(a) * rIn, ir.y + Math.sin(a) * rIn);
            ctx.lineTo(ir.x + Math.cos(a) * rOut, ir.y + Math.sin(a) * rOut);
          }
          ctx.stroke();
        }
        ctx.restore();
      }
    }

    // Invalid placement subtle local feedback (NEVER shows the 55% boundary!)
    if (invalidHints && invalidHints.length) {
      for (let i = 0; i < invalidHints.length; i++) {
        const h = invalidHints[i];
        const t = 1 - h.life / h.maxLife;
        ctx.save();
        ctx.globalAlpha = (1 - t) * 0.52;
        ctx.strokeStyle = "#FF6B7B";
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.arc(h.x, h.y, 8 + t * 14, 0, Math.PI * 2);
        ctx.stroke();
        ctx.beginPath();
        ctx.moveTo(h.x - 5, h.y - 5); ctx.lineTo(h.x + 5, h.y + 5);
        ctx.moveTo(h.x + 5, h.y - 5); ctx.lineTo(h.x - 5, h.y + 5);
        ctx.stroke();
        ctx.restore();
      }
    }

    drawCore(ctx, corePos(), state.hp, state.maxHP || 100, state.coreAngle, glow, loadout.core, coreHitWave, time, coreShatterProgress, false);

    for (let i = 0; i < state.prisms.length; i++) {
      drawCrystalPrism(ctx, state.prisms[i], glow, loadout.prism, time);
    }

    if (state.drawing.active && legalPrism(state.drawing.x1, state.drawing.y1, state.drawing.x2, state.drawing.y2)) {
      const d = state.drawing;
      const color = window.GNDBalance.prisms[state.prismMode].color;
      const maxLen = window.GNDBalance.rules.maxLength || 145;
      const dragLen = Math.hypot(d.x2 - d.x1, d.y2 - d.y1);
      const reachRatio = Math.min(1, dragLen / maxLen);
      const atMax = dragLen >= maxLen - 1.5;

      ctx.save();
      // Subtle dashed/glowing placement reach range indicator ring around drag anchor
      if (dragLen >= 10) {
        ctx.save();
        if (glow > 0) {
          ctx.strokeStyle = atMax ? "#FFD447" : color;
          ctx.globalAlpha = 0.08 + reachRatio * 0.08;
          ctx.lineWidth = 4.2;
          ctx.beginPath();
          ctx.arc(d.x1, d.y1, maxLen, 0, Math.PI * 2);
          ctx.stroke();
        }
        ctx.strokeStyle = atMax ? "#FFD447" : color;
        ctx.globalAlpha = 0.16 + reachRatio * 0.16;
        ctx.lineWidth = 1.25;
        ctx.setLineDash([6, 8]);
        ctx.lineDashOffset = -time * 18;
        ctx.beginPath();
        ctx.arc(d.x1, d.y1, maxLen, 0, Math.PI * 2);
        ctx.stroke();
        ctx.setLineDash([]);
        ctx.restore();
      }

      ctx.setLineDash([7, 5]);
      ctx.strokeStyle = color;
      if (glow > 0) {
        ctx.shadowColor = color;
        ctx.shadowBlur = 11 * glow;
      }
      ctx.lineWidth = 3.2;
      ctx.beginPath();
      ctx.moveTo(d.x1, d.y1);
      ctx.lineTo(d.x2, d.y2);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.fillStyle = "#FFFFFF";
      drawPolygon(ctx, d.x1, d.y1, 3.8, 4, 0); ctx.fill();
      drawPolygon(ctx, d.x2, d.y2, 3.8, 4, 0); ctx.fill();

      // Endpoint range gauge & max-length cap ring indicator
      ctx.save();
      ctx.strokeStyle = atMax ? "#FFD447" : color;
      ctx.globalAlpha = atMax ? 0.92 : 0.48;
      ctx.lineWidth = atMax ? 2.0 : 1.3;
      if (glow > 0) {
        ctx.shadowColor = atMax ? "#FFD447" : color;
        ctx.shadowBlur = (atMax ? 10 : 6) * glow;
      }
      ctx.beginPath();
      ctx.arc(d.x2, d.y2, atMax ? 9.5 : 7.5, -Math.PI * 0.5, -Math.PI * 0.5 + Math.PI * 2 * Math.max(0.15, reachRatio));
      ctx.stroke();
      ctx.restore();

      // Live optical raycast reflection preview for nearest incoming laser
      if (state.prismMode !== "absorb" && Math.hypot(d.x2 - d.x1, d.y2 - d.y1) >= 18) {
        let bestL = null, bestHit = null, bestT = Infinity;
        const rX = d.x2 - d.x1, rY = d.y2 - d.y1;
        for (let i = 0; i < state.lasers.length; i++) {
          const l = state.lasers[i];
          if (l.reflected || l.shatter) continue;
          const ax = l.x, ay = l.y, bx = l.x + l.vx * 1.8, by = l.y + l.vy * 1.8;
          const sX = bx - ax, sY = by - ay;
          const denom = sX * rY - sY * rX;
          if (Math.abs(denom) < 1e-6) continue;
          const tVal = ((d.x1 - ax) * rY - (d.y1 - ay) * rX) / denom;
          const uVal = ((d.x1 - ax) * sY - (d.y1 - ay) * sX) / denom;
          if (tVal >= 0 && tVal <= 1 && uVal >= 0 && uVal <= 1 && tVal < bestT) {
            bestT = tVal; bestL = l; bestHit = { x: ax + tVal * sX, y: ay + tVal * sY };
          }
        }
        if (bestL && bestHit) {
          const plen = Math.hypot(rX, rY) || 1;
          const nx = -rY / plen, ny = rX / plen;
          const dot = bestL.vx * nx + bestL.vy * ny;
          const rvx = bestL.vx - 2 * dot * nx, rvy = bestL.vy - 2 * dot * ny;
          const rlen = Math.hypot(rvx, rvy) || 1;
          const ux = rvx / rlen, uy = rvy / rlen;
          ctx.setLineDash([4, 6]);
          ctx.globalAlpha = 0.62;
          ctx.strokeStyle = color;
          ctx.lineWidth = 1.6;
          const rayDirs = [];
          if (state.prismMode === "split") {
            const ang = window.GNDBalance.rules.splitAngle || 0.22;
            [-ang, ang].forEach(a => {
              const ca = Math.cos(a), sa = Math.sin(a);
              const vx = ux * ca - uy * sa, vy = ux * sa + uy * ca;
              rayDirs.push({ vx, vy, len: 230 });
            });
          } else {
            rayDirs.push({ vx: ux, vy: uy, len: 270 });
          }
          rayDirs.forEach(rd => {
            ctx.beginPath(); ctx.moveTo(bestHit.x, bestHit.y); ctx.lineTo(bestHit.x + rd.vx * rd.len, bestHit.y + rd.vy * rd.len); ctx.stroke();
            // Target-lock reticle if projected ray intersects an enemy
            for (let k = 0; k < state.enemies.length; k++) {
              const e = state.enemies[k];
              const ex = e.x - bestHit.x, ey = e.y - bestHit.y;
              const proj = ex * rd.vx + ey * rd.vy;
              if (proj > 0 && proj < rd.len) {
                const perp = Math.hypot(ex - rd.vx * proj, ey - rd.vy * proj);
                if (perp <= e.r + 7) {
                  ctx.save();
                  const lockR = e.r + 8.5;
                  if (glow > 0) {
                    ctx.shadowColor = color;
                    ctx.shadowBlur = 10 * glow;
                  }
                  ctx.setLineDash([4, 4]);
                  ctx.lineDashOffset = -time * 24;
                  ctx.globalAlpha = 0.88;
                  ctx.strokeStyle = color;
                  ctx.lineWidth = 1.6;
                  ctx.beginPath(); ctx.arc(e.x, e.y, lockR + 3, 0, Math.PI * 2); ctx.stroke();
                  ctx.setLineDash([]);
                  ctx.shadowBlur = 0;
                  ctx.globalAlpha = 0.92;
                  ctx.strokeStyle = "#FFFFFF";
                  ctx.lineWidth = 1.5;
                  ctx.beginPath(); ctx.arc(e.x, e.y, lockR - 1, 0, Math.PI * 2); ctx.stroke();
                  ctx.restore();
                  break;
                }
              }
            }
          });
        }
      }
      ctx.restore();
    }

    const gpuDrawn = opts.gpuEffects?.draw(state, opts) === true;
    if (!gpuDrawn) {
      for (let i = 0; i < state.enemies.length; i++) {
        drawEnemy(ctx, state.enemies[i], state.coreAngle, glow, time);
      }
    for (let i = 0; i < state.lasers.length; i++) {
      drawLaser(ctx, state.lasers[i], state.coreAngle, glow, loadout.laser, time);
    }

    for (let i = 0; i < state.particles.length; i++) {
      drawParticle(ctx, state.particles[i], loadout.particle);
    }
    }

    for (let i = 0; i < state.floatingTexts.length; i++) {
      const ft = state.floatingTexts[i];
      const alpha = Math.max(0, ft.life / ft.maxLife);
      const pop = ft.scale && ft.life > ft.maxLife * 0.7 ? 1 + (ft.life - ft.maxLife * 0.7) / (ft.maxLife * 0.3) * 0.38 : 1;
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.translate(ft.x, ft.y);
      ctx.scale(pop, pop);
      ctx.font = "800 " + (ft.size || 13) + "px 'Segoe UI', system-ui, sans-serif";
      ctx.textAlign = "center";
      ctx.fillStyle = ft.color;
      if (glow > 0) {
        ctx.shadowColor = ft.color;
        ctx.shadowBlur = 8 * glow;
      }
      ctx.fillText(ft.text, 0, 0);
      ctx.restore();
    }

    ctx.restore();
  }

  // Unified Hero Main Menu Composition (V2.1.0: enlarged core anchored precisely to #menuHeroStage!)
  function drawMenuBackground(ctx, w, h, time, atmosphere, loadout, quality, heroAnchor) {
    atmosphere.drawBackground(ctx, w, h, loadout.theme, quality, 0, 0.16 + 0.08 * Math.sin(time * 0.35));

    const cx = heroAnchor ? heroAnchor.cx : w * 0.5;
    const cy = heroAnchor ? heroAnchor.cy : h * 0.25;
    const heroH = heroAnchor ? heroAnchor.h : h * 0.28;
    const coreR = Math.max(44, Math.min(68, Math.min(w * 0.148, heroH * 0.34)));
    const glow = quality === "low" ? 0 : quality === "medium" ? 0.6 : 0.95;

    // Two prominent crystalline prisms flanking the giant hero core
    const spreadX = Math.min(w * 0.36, coreR * 2.55);
    const prismSpan = Math.min(w * 0.17, coreR * 1.12);
    const driftY = Math.sin(time * 0.85) * 6;
    const p1 = {
      id: 101, mode: "refract", life: 5, maxLife: 5.5, hitsLeft: 4,
      flash: Math.max(0, Math.sin(time * 2.1) - 0.80) * 1.2,
      x1: cx - spreadX - prismSpan * 0.45, y1: cy - prismSpan * 0.52 + driftY,
      x2: cx - spreadX + prismSpan * 0.45, y2: cy + prismSpan * 0.52 + driftY
    };
    const p2 = {
      id: 102, mode: "split", life: 5, maxLife: 5.5, hitsLeft: 3,
      flash: Math.max(0, Math.cos(time * 2.1) - 0.80) * 1.2,
      x1: cx + spreadX - prismSpan * 0.45, y1: cy + prismSpan * 0.52 - driftY,
      x2: cx + spreadX + prismSpan * 0.45, y2: cy - prismSpan * 0.52 - driftY
    };

    const p1m = [(p1.x1 + p1.x2) * 0.5, (p1.y1 + p1.y2) * 0.5];
    const p2m = [(p2.x1 + p2.x2) * 0.5, (p2.y1 + p2.y2) * 0.5];
    const pulse = 0.64 + 0.32 * Math.sin(time * 2.1);

    ctx.save();
    ctx.lineCap = "round";
    const drawRay = (x1, y1, x2, y2, col, alpha, lw) => {
      ctx.strokeStyle = col;
      ctx.globalAlpha = alpha * 0.28;
      ctx.lineWidth = lw * 3.0;
      ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
      ctx.globalAlpha = alpha;
      ctx.lineWidth = lw;
      ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
      ctx.strokeStyle = "#FFFFFF";
      ctx.lineWidth = 1.1;
      ctx.globalAlpha = alpha * 0.92;
      ctx.stroke();
    };
    // Incoming orange-cyan beam from upper left -> Refract prism -> Hero Core -> Split prism -> Twin golden beams
    drawRay(0, Math.max(0, cy - heroH * 0.58), p1m[0], p1m[1], "#00F0FF", 0.65 * pulse, 2.5);
    drawRay(p1m[0], p1m[1], cx, cy, "#FF2BD6", 0.78 * pulse, 3.0);
    drawRay(cx, cy, p2m[0], p2m[1], "#FF2BD6", 0.66 * pulse, 2.6);
    drawRay(p2m[0], p2m[1], w, Math.max(0, cy - heroH * 0.48), "#FFD447", 0.64 * pulse, 2.4);
    drawRay(p2m[0], p2m[1], w, cy + heroH * 0.46, "#FFD447", 0.52 * pulse, 2.0);
    // Subtle downward prismatic aura beam tying hero core directly into the logo below
    const downGrad = ctx.createLinearGradient(cx, cy + coreR * 0.6, cx, cy + heroH * 0.65);
    downGrad.addColorStop(0, "rgba(0, 240, 255, 0.36)");
    downGrad.addColorStop(1, "rgba(0, 240, 255, 0)");
    ctx.globalAlpha = 0.85;
    ctx.strokeStyle = downGrad;
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    ctx.moveTo(cx, cy + coreR * 0.6);
    ctx.lineTo(cx, cy + heroH * 0.65);
    ctx.stroke();
    ctx.restore();

    drawCrystalPrism(ctx, p1, glow, loadout.prism, time);
    drawCrystalPrism(ctx, p2, glow, loadout.prism, time);
    drawCore(ctx, { x: cx, y: cy, r: coreR }, 5, 5, time * 0.85, glow, loadout.core, 0, time, 0, true);
  }

  // Enlarged Live Cosmetic Preview Canvas
  function drawCosmeticPreview(ctx, w, h, time, atmosphere, previewLoadout, previewWave) {
    const k = window.GNDAtmosphere.waveToIntensity(previewWave || 1);
    atmosphere.drawBackground(ctx, w, h, previewLoadout.theme, "high", 0, k);

    const cx = w * 0.5;
    const cy = h * 0.74;
    drawCore(ctx, { x: cx, y: cy, r: 26 }, 5, 5, time * 1.05, 0.9, previewLoadout.core, 0, time, 0, false);

    const pRef = { id: 1, mode: "refract", life: 5, maxLife: 5.5, hitsLeft: 4, flash: Math.max(0, Math.sin(time * 3) - 0.85) * 1.4, x1: w * 0.12, y1: h * 0.44, x2: w * 0.42, y2: h * 0.53 };
    const pSpl = { id: 2, mode: "split", life: 5, maxLife: 5.5, hitsLeft: 3, flash: Math.max(0, Math.cos(time * 3) - 0.85) * 1.4, x1: w * 0.58, y1: h * 0.53, x2: w * 0.88, y2: h * 0.44 };
    drawCrystalPrism(ctx, pRef, 0.9, previewLoadout.prism, time);
    drawCrystalPrism(ctx, pSpl, 0.9, previewLoadout.prism, time);

    const tLoop = (time * 0.85) % 1;
    const lx = w * 0.27 + tLoop * w * 0.36;
    const ly = h * 0.48 - tLoop * h * 0.36;
    drawLaser(ctx, {
      x: lx, y: ly, vx: w * 0.36, vy: -h * 0.36, reflected: true, shatter: false, color: "#FF2BD6",
      trail: [
        { x: w * 0.27, y: h * 0.48 },
        { x: lx - (lx - w * 0.27) * 0.32, y: ly - (ly - h * 0.48) * 0.32 },
        { x: lx, y: ly }
      ]
    }, time, 0.9, previewLoadout.laser, time);

    for (let i = 0; i < 8; i++) {
      const a = time * 1.8 + (i * Math.PI * 2) / 8;
      const rad = 18 + ((time * 28 + i * 7) % 30);
      drawParticle(ctx, {
        x: w * 0.74 + Math.cos(a) * rad,
        y: h * 0.25 + Math.sin(a) * rad,
        vx: Math.cos(a) * 60,
        vy: Math.sin(a) * 60,
        life: 0.5, maxLife: 0.7, size: 3.0,
        fragment: i % 2 === 0,
        color: i % 2 === 0 ? "#00F0FF" : "#FFD447"
      }, previewLoadout.particle);
    }
  }

  window.GNDRenderer = {
    drawBattlefield,
    drawMenuBackground,
    drawCosmeticPreview,
    drawCrystalPrism,
    drawCore,
    drawPolygon,
    drawStar
  };
})();
