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

    ctx.save();
    ctx.translate(mx, my);
    ctx.rotate(ang);
    ctx.globalAlpha = Math.max(0.08, Math.min(1, alpha)) * fade;

    if (glow > 0) {
      ctx.shadowColor = p.flash > 0 ? "#FFFFFF" : mainColor;
      ctx.shadowBlur = (p.flash > 0 ? 24 : 14 * lifeRatio) * glow;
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
    ctx.globalAlpha = Math.max(0.12, alpha * 0.78) * fade;
    ctx.fill();

    // Central luminous refractive facet
    ctx.globalAlpha = Math.max(0.2, alpha * 0.96) * fade;
    ctx.beginPath();
    ctx.moveTo(-halfL * 0.86, 0);
    ctx.lineTo(0, -halfW * 0.48);
    ctx.lineTo(halfL * 0.86, 0);
    ctx.lineTo(0, halfW * 0.48);
    ctx.closePath();
    ctx.fillStyle = lightFacet;
    ctx.fill();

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

    // White specular core axis
    ctx.strokeStyle = "#FFFFFF";
    ctx.lineWidth = 1.35;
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

    // Faceted diamond end nodes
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

    // Ambient energy aura (or ominous controlled 1-HP heartbeat glow)
    if (ratio < .25 && hp>0 && !isHero) {
      const pulse = 0.5 + 0.5 * Math.sin(time * 5.0);
      const aura = ctx.createRadialGradient(0, 0, c.r * 0.35, 0, 0, c.r * (2.0 + pulse * 0.38));
      aura.addColorStop(0, "rgba(255, 59, 92, " + (0.28 + pulse * 0.16) + ")");
      aura.addColorStop(0.55, "rgba(180, 20, 62, " + (0.12 + pulse * 0.08) + ")");
      aura.addColorStop(1, "rgba(255, 59, 92, 0)");
      ctx.fillStyle = aura;
      ctx.beginPath();
      ctx.arc(0, 0, c.r * 2.4, 0, Math.PI * 2);
      ctx.fill();
    } else {
      const aura = ctx.createRadialGradient(0, 0, c.r * 0.15, 0, 0, c.r * (isHero ? 2.15 : 1.72));
      aura.addColorStop(0, isHero ? "rgba(0, 240, 255, 0.30)" : "rgba(0, 240, 255, 0.18)");
      aura.addColorStop(0.5, isHero ? "rgba(255, 43, 214, 0.14)" : "rgba(0, 160, 255, 0.07)");
      aura.addColorStop(1, "rgba(0, 240, 255, 0)");
      ctx.fillStyle = aura;
      ctx.beginPath();
      ctx.arc(0, 0, c.r * (isHero ? 2.15 : 1.72), 0, Math.PI * 2);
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

    // Outer dashed orbital field ring
    ctx.save();
    ctx.strokeStyle = "rgba(190, 244, 255, 0.36)";
    ctx.lineWidth = 1.15;
    ctx.setLineDash([4, 6]);
    ctx.rotate(-coreAngle * 0.45);
    ctx.beginPath();
    ctx.arc(0, 0, c.r + (isHero ? 8 : 5.5), 0, Math.PI * 2);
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

    // Faceted luminous inner crystal center
    ctx.shadowBlur = 12 * glow;
    const coreRad = isHero ? c.r * 0.34 : (6.5 + ratio * 5.75);
    ctx.fillStyle = coreColor;
    drawPolygon(ctx, 0, 0, coreRad, 4, coreAngle * 0.7);
    ctx.fill();
    ctx.fillStyle = "#FFFFFF";
    drawPolygon(ctx, 0, 0, coreRad * 0.54, 4, coreAngle * 0.7);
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

    if (b.trail.length > 1) {
      ctx.beginPath();
      ctx.moveTo(b.trail[0].x, b.trail[0].y);
      for (let t = 1; t < b.trail.length; t++) ctx.lineTo(b.trail[t].x, b.trail[t].y);

      if (glow > 0) {
        ctx.strokeStyle = color;
        ctx.shadowColor = color;
        ctx.shadowBlur = (isShatter ? 18 : 13) * glow;
        ctx.globalAlpha = 0.26;
        ctx.lineWidth = (b.reflected ? 9.0 : 6.8) * (laserSkin === "hyper" ? 1.14 : 1);
        ctx.stroke();
      }

      ctx.shadowBlur = 6 * glow;
      ctx.globalAlpha = 0.94;
      ctx.strokeStyle = color;
      ctx.lineWidth = b.reflected ? 4.1 : 3.0;
      if(b.colorType==="phase"){ctx.setLineDash([3,5]);ctx.lineDashOffset=-time*100;}
      else if (laserSkin === "pulse") {
        ctx.setLineDash([8, 4]);
        ctx.lineDashOffset = -time * 90;
      }
      ctx.stroke();
      ctx.setLineDash([]);

      // Reflected beams retain a solid white spine across all graphics settings.
      ctx.shadowBlur = 0;
      ctx.globalAlpha = b.reflected || isShatter ? 1 : 0.68;
      ctx.strokeStyle = isShatter ? "#FFECF0" : b.colorType==="phase"?"#DFCFFF":"#FFFFFF";
      ctx.lineWidth = b.reflected ? 1.7 : 1.25;
      ctx.stroke();

      if (b.reflected && (laserSkin === "plasma" || laserSkin === "hyper")) {
        ctx.globalAlpha = 0.55;
        ctx.strokeStyle = laserSkin === "plasma" ? "#FFFFFF" : "#7CF6FF";
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(b.trail[Math.max(0, b.trail.length - 4)].x, b.trail[Math.max(0, b.trail.length - 4)].y);
        ctx.lineTo(b.x, b.y);
        ctx.stroke();
      }
    }

    if (isShatter) {
      const pulse = 1 + 0.16 * Math.sin(time * 22);
      ctx.globalAlpha = 0.45;
      ctx.strokeStyle = "#FF3B5C";
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.arc(b.x, b.y, 9.5 * pulse, 0, Math.PI * 2);
      ctx.stroke();

      ctx.globalAlpha = 1;
      ctx.fillStyle = "#FF2B4E";
      ctx.strokeStyle = "#FFFFFF";
      ctx.lineWidth = 1.6;
      drawPolygon(ctx, b.x, b.y, 6.4, 4, coreAngle * 3.8);
      ctx.fill();
      ctx.stroke();
    } else if (b.reflected) {
      ctx.globalAlpha = 1;
      ctx.fillStyle = "#FFFFFF";
      drawPolygon(ctx, b.x, b.y, 5, 4, Math.atan2(b.vy, b.vx));
      ctx.fill();
    } else {
      ctx.globalAlpha = 1;
      ctx.fillStyle = color;
      ctx.beginPath();
      ctx.arc(b.x, b.y, 3.1, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.restore();
  }

  function drawParticle(ctx, pt, particleSkin) {
    const a = Math.max(0, Math.min(1, pt.life / pt.maxLife));
    ctx.save();
    ctx.globalAlpha = a * (0.55 + a * 0.45);
    ctx.fillStyle = pt.color;
    ctx.strokeStyle = pt.color;

    if (pt.fragment || particleSkin === "shards") {
      const sides = pt.fragment ? 3 : 4;
      drawPolygon(ctx, pt.x, pt.y, pt.size * (pt.fragment ? 1.72 : 1.08), sides, pt.vx * pt.life * 0.08 + pt.vy * 0.02);
      ctx.fill();
    } else if (particleSkin === "stardust") {
      drawStar(ctx, pt.x, pt.y, pt.size * 1.4, pt.size * 0.5, 4, pt.life * 6);
      ctx.fill();
    } else if (particleSkin === "vortex") {
      ctx.lineWidth = Math.max(1.2, pt.size * 0.55);
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, pt.size * (1.6 - a * 0.6), 0, Math.PI * 1.4);
      ctx.stroke();
    } else {
      ctx.lineWidth = Math.max(1.1, pt.size * 0.52);
      ctx.beginPath();
      const streak = 0.018 + 0.024 * a;
      ctx.moveTo(pt.x - pt.vx * streak, pt.y - pt.vy * streak);
      ctx.lineTo(pt.x, pt.y);
      ctx.stroke();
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

    // Impact rings
    if (impactRings && impactRings.length) {
      for (let i = 0; i < impactRings.length; i++) {
        const ir = impactRings[i];
        const t = 1 - ir.life / ir.maxLife;
        ctx.save();
        ctx.globalAlpha = (1 - t) * 0.86;
        ctx.strokeStyle = ir.color;
        ctx.lineWidth = 2.1 * (1 - t) + 0.5;
        ctx.beginPath();
        ctx.arc(ir.x, ir.y, 4 + t * 23, 0, Math.PI * 2);
        ctx.stroke();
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
      ctx.save();
      ctx.setLineDash([7, 5]);
      ctx.strokeStyle = color;
      if (glow > 0) {
        ctx.shadowColor = color;
        ctx.shadowBlur = 10 * glow;
      }
      ctx.lineWidth = 3.2;
      ctx.beginPath();
      ctx.moveTo(d.x1, d.y1);
      ctx.lineTo(d.x2, d.y2);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.fillStyle = "#FFFFFF";
      drawPolygon(ctx, d.x1, d.y1, 3.6, 4, 0); ctx.fill();
      drawPolygon(ctx, d.x2, d.y2, 3.6, 4, 0); ctx.fill();

      // Max-length cap ring indicator
      const dragLen = Math.hypot(d.x2 - d.x1, d.y2 - d.y1);
      if (dragLen >= (window.GNDBalance.rules.maxLength || 145) - 1.5) {
        ctx.strokeStyle = "#FFD447";
        ctx.lineWidth = 1.8;
        ctx.beginPath();
        ctx.arc(d.x2, d.y2, 8.5, 0, Math.PI * 2);
        ctx.stroke();
      }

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
                  ctx.setLineDash([]);
                  ctx.globalAlpha = 0.85;
                  ctx.strokeStyle = "#FFFFFF";
                  ctx.lineWidth = 1.6;
                  ctx.beginPath(); ctx.arc(e.x, e.y, e.r + 7, 0, Math.PI * 2); ctx.stroke();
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
