/**
 * GND Override — High-Craft 2.5D Motherboard Renderer
 * Features:
 *  - Offscreen cached multi-layer PCB texture (FR-4 weave, copper traces, vias, gold pads, SMD/VRM/slots)
 *  - Authentic modern topology (CPU-direct RAM/GPU/NVMe/VRM, Chipset-routed NIC/USB/SATA/UEFI/CMOS/TPM)
 *  - Distinct Software Security Overlay Layer (holographic inspection gates — NEVER fake silicon chips)
 *  - 3 Graphics Tiers (Low / Medium / High) + Auto-Detect, strictly visual-only (zero simulation impact)
 *  - FLIR-style Thermal Imaging Layer driven by real thermodynamics
 *  - Smooth Camera Pan / Zoom / Pinch + Object-Pooled Particles
 * Gündoğdu Technologies (GND)
 */
(function (global) {
  'use strict';

  const GND = (global.GNDOverride = global.GNDOverride || {});

  const TIER_CONFIG = Object.freeze({
    low: {
      id: 'low',
      label: 'Düşük (Pil / A32 30+ FPS)',
      pcbScale: 1.0,
      maxDpr: 1.0,
      maxParticles: 24,
      shadows: false,
      reflections: false,
      rgbGlow: false,
      weaveTexture: false,
      bgPacketsLimit: 8
    },
    medium: {
      id: 'medium',
      label: 'Orta (Dengeli 60 FPS)',
      pcbScale: 1.5,
      maxDpr: 1.5,
      maxParticles: 64,
      shadows: true,
      reflections: false,
      rgbGlow: true,
      weaveTexture: true,
      bgPacketsLimit: 14
    },
    high: {
      id: 'high',
      label: 'Yüksek (Gelişmiş Aydınlatma)',
      pcbScale: 2.0,
      maxDpr: 2.0,
      maxParticles: 128,
      shadows: true,
      reflections: true,
      rgbGlow: true,
      weaveTexture: true,
      bgPacketsLimit: 18
    }
  });

  function detectRecommendedTier() {
    const cores = navigator.hardwareConcurrency || 4;
    const mem = navigator.deviceMemory || 4;
    const ua = navigator.userAgent || '';
    const isMobile = /Android|iPhone|iPad|Mobile/i.test(ua);
    // Conservative auto-detect for mid-range mobile like Galaxy A32 (6GB RAM, Helio G80)
    if (isMobile && (mem <= 6 || cores <= 8)) {
      return 'low';
    }
    if (isMobile) return 'medium';
    if (cores >= 8 && mem >= 8) return 'high';
    return 'medium';
  }

  /**
   * Maps temperature (25°C .. 100°C) to FLIR Ironbow thermal color RGBA string.
   */
  function tempToThermalColor(tempC, alpha = 0.52) {
    const t = Math.max(0, Math.min(1, (tempC - 26) / 72));
    let r, g, b;
    if (t < 0.25) {
      const k = t / 0.25;
      r = Math.round(20 + 75 * k);
      g = Math.round(15 + 15 * k);
      b = Math.round(115 + 95 * k);
    } else if (t < 0.55) {
      const k = (t - 0.25) / 0.30;
      r = Math.round(95 + 145 * k);
      g = Math.round(30 + 60 * k);
      b = Math.round(210 - 155 * k);
    } else if (t < 0.82) {
      const k = (t - 0.55) / 0.27;
      r = Math.round(240 + 15 * k);
      g = Math.round(90 + 145 * k);
      b = Math.round(55 - 35 * k);
    } else {
      const k = (t - 0.82) / 0.18;
      r = 255;
      g = Math.round(235 + 20 * k);
      b = Math.round(20 + 225 * k);
    }
    return `rgba(${r},${g},${b},${alpha})`;
  }

  class MotherboardRenderer {
    constructor(canvas) {
      this.canvas = canvas;
      this.ctx = canvas.getContext('2d', { alpha: false });
      this.worldW = GND.META.worldW;
      this.worldH = GND.META.worldH;

      this.tierId = detectRecommendedTier();
      this.tier = TIER_CONFIG[this.tierId];
      this.thermalOverlay = false;

      // Camera state (world fit + user zoom/pan)
      this.viewW = 960;
      this.viewH = 620;
      this.dpr = 1;
      this.baseScale = 1;
      this.baseOffsetX = 0;
      this.baseOffsetY = 0;
      this.zoom = 1.0;
      this.panX = 0;
      this.panY = 0;

      // Shake & visual feedback
      this.shakeTime = 0;
      this.shakeMag = 0;
      this.cpuHitFlash = 0;
      this.chevronOffset = 0;

      // Selection / hover highlights
      this.selectedDefenseId = null;
      this.selectedComponentId = null;
      this.selectedUnitId = null;
      this.placingDefenseType = null;

      // Object-Pooled Particles (zero GC churn!)
      this.particlePool = [];
      for (let i = 0; i < 140; i++) {
        this.particlePool.push({ active: false, x: 0, y: 0, vx: 0, vy: 0, r: 2, color: '#fff', life: 0, maxLife: 1 });
      }

      // Offscreen cached PCB canvas
      this.pcbCache = document.createElement('canvas');
      this.pcbCacheKey = '';
      this.fpsEma = 60;
    }

    setTier(tierId) {
      if (!TIER_CONFIG[tierId]) return;
      this.tierId = tierId;
      this.tier = TIER_CONFIG[tierId];
      this.pcbCacheKey = ''; // Rebuild PCB texture at new resolution
      this.resize();
    }

    resize() {
      const parent = this.canvas.parentElement;
      if (!parent) return;
      const rect = parent.getBoundingClientRect();
      this.viewW = Math.max(200, rect.width);
      this.viewH = Math.max(180, rect.height);
      this.dpr = Math.min(window.devicePixelRatio || 1, this.tier.maxDpr);

      this.canvas.width = Math.max(1, Math.floor(this.viewW * this.dpr));
      this.canvas.height = Math.max(1, Math.floor(this.viewH * this.dpr));

      // Fit full motherboard cleanly with gentle margin
      const pad = 12;
      this.baseScale = Math.min((this.viewW - pad * 2) / this.worldW, (this.viewH - pad * 2) / this.worldH);
      this.baseOffsetX = (this.viewW - this.worldW * this.baseScale) * 0.5;
      this.baseOffsetY = (this.viewH - this.worldH * this.baseScale) * 0.5;
    }

    resetCamera() {
      this.zoom = 1.0;
      this.panX = 0;
      this.panY = 0;
    }

    adjustZoom(delta, pivotClientX, pivotClientY) {
      const oldZoom = this.zoom;
      const nextZoom = Math.max(0.85, Math.min(2.6, oldZoom * delta));
      if (pivotClientX != null && pivotClientY != null) {
        const rect = this.canvas.getBoundingClientRect();
        const sx = pivotClientX - rect.left;
        const sy = pivotClientY - rect.top;
        const wx = (sx - this.baseOffsetX - this.panX) / (this.baseScale * oldZoom);
        const wy = (sy - this.baseOffsetY - this.panY) / (this.baseScale * oldZoom);
        this.zoom = nextZoom;
        this.panX = sx - this.baseOffsetX - wx * (this.baseScale * nextZoom);
        this.panY = sy - this.baseOffsetY - wy * (this.baseScale * nextZoom);
      } else {
        this.zoom = nextZoom;
      }
      this._clampPan();
    }

    panBy(dx, dy) {
      this.panX += dx;
      this.panY += dy;
      this._clampPan();
    }

    _clampPan() {
      const maxX = this.worldW * this.baseScale * this.zoom * 0.45;
      const maxY = this.worldH * this.baseScale * this.zoom * 0.45;
      this.panX = Math.max(-maxX, Math.min(maxX, this.panX));
      this.panY = Math.max(-maxY, Math.min(maxY, this.panY));
    }

    screenToWorld(clientX, clientY) {
      const rect = this.canvas.getBoundingClientRect();
      const sx = clientX - rect.left;
      const sy = clientY - rect.top;
      const effScale = this.baseScale * this.zoom;
      return {
        x: (sx - this.baseOffsetX - this.panX) / effScale,
        y: (sy - this.baseOffsetY - this.panY) / effScale
      };
    }

    triggerShake(mag, dur) {
      this.shakeMag = Math.max(this.shakeMag, mag);
      this.shakeTime = Math.max(this.shakeTime, dur);
    }

    spawnParticles(x, y, color, count, speed) {
      const limit = this.tier.maxParticles;
      let activeCount = 0;
      for (let i = 0; i < this.particlePool.length; i++) {
        if (this.particlePool[i].active) activeCount++;
      }
      const toSpawn = Math.min(count, Math.max(0, limit - activeCount));
      let spawned = 0;
      for (let i = 0; i < this.particlePool.length && spawned < toSpawn; i++) {
        const p = this.particlePool[i];
        if (!p.active) {
          const ang = (spawned / Math.max(1, toSpawn)) * Math.PI * 2 + (x * 0.13 + spawned * 0.7);
          const sp = (0.35 + ((spawned * 37) % 100) / 150) * speed;
          p.active = true;
          p.x = x;
          p.y = y;
          p.vx = Math.cos(ang) * sp;
          p.vy = Math.sin(ang) * sp;
          p.r = 1.6 + (spawned % 3) * 0.8;
          p.color = color;
          p.life = 0.42 + (spawned % 4) * 0.09;
          p.maxLife = p.life;
          spawned++;
        }
      }
    }

    /**
     * Pre-renders the high-detail static motherboard PCB onto an offscreen canvas.
     * Rebuilt only when OS World or Graphics Tier changes!
     */
    ensurePcbCache(osWorld) {
      const key = `${osWorld.id}_${this.tierId}`;
      if (this.pcbCacheKey === key) return;
      this.pcbCacheKey = key;

      const s = this.tier.pcbScale;
      const W = this.worldW;
      const H = this.worldH;
      this.pcbCache.width = Math.round(W * s);
      this.pcbCache.height = Math.round(H * s);
      const c = this.pcbCache.getContext('2d');
      c.setTransform(s, 0, 0, s, 0, 0);

      // 1. Matte FR-4 PCB Board Base with bevel
      c.fillStyle = '#070a10';
      c.fillRect(0, 0, W, H);

      this._roundRect(c, 16, 14, W - 32, H - 28, 12);
      const pcbGrad = c.createLinearGradient(16, 14, W - 16, H - 14);
      pcbGrad.addColorStop(0, osWorld.pcbTint);
      pcbGrad.addColorStop(0.5, '#0d151c');
      pcbGrad.addColorStop(1, osWorld.pcbTint);
      c.fillStyle = pcbGrad;
      c.fill();
      c.lineWidth = 2.5;
      c.strokeStyle = '#263847';
      c.stroke();

      // Subtle PCB fiberglass grid weave (Medium/High)
      if (this.tier.weaveTexture) {
        c.strokeStyle = 'rgba(255,255,255,0.022)';
        c.lineWidth = 1;
        for (let x = 24; x < W - 24; x += 18) {
          c.beginPath(); c.moveTo(x, 20); c.lineTo(x, H - 20); c.stroke();
        }
        for (let y = 24; y < H - 24; y += 18) {
          c.beginPath(); c.moveTo(20, y); c.lineTo(W - 20, y); c.stroke();
        }
      }

      // 2. Gold-plated ATX Mounting Holes
      const mounts = [[36,34],[480,32],[924,34],[36,586],[480,588],[924,586]];
      for (const [mx, my] of mounts) {
        c.fillStyle = '#c99b3b';
        c.beginPath(); c.arc(mx, my, 9, 0, Math.PI * 2); c.fill();
        c.fillStyle = '#070a10';
        c.beginPath(); c.arc(mx, my, 4.5, 0, Math.PI * 2); c.fill();
        // Grounding solder dots around mounting hole
        c.fillStyle = '#e5c168';
        for (let a = 0; a < 8; a++) {
          const ang = (a * Math.PI) / 4;
          c.beginPath();
          c.arc(mx + Math.cos(ang) * 7, my + Math.sin(ang) * 7, 1.1, 0, Math.PI * 2);
          c.fill();
        }
      }

      // 3. Multi-Layer Copper Trace Bundles (Authentic Hardware Topology!)
      this._drawCopperBundles(c, osWorld);

      // 4. Static Physical Components (Slots, Headers, SMD, Capacitors, Chokes, Silkscreen)
      this._drawStaticComponents(c, osWorld);

      // 5. Silkscreen Board Identity Stamp
      c.fillStyle = 'rgba(220, 236, 250, 0.36)';
      c.font = '700 10px "Segoe UI", system-ui, monospace';
      c.textAlign = 'left';
      c.fillText(`GND-MBX // ${osWorld.name.toUpperCase()} REV 4.2`, 36, H - 24);
      c.textAlign = 'right';
      c.fillText('CPU-DIRECT: RAM / PCIe x16 / NVMe x4  |  PCH-DMI: NIC / USB / SATA / UEFI / TPM', W - 36, H - 24);
    }

    _drawCopperBundles(c, osWorld) {
      c.save();
      c.lineCap = 'round';
      c.lineJoin = 'round';

      // Parallel matched-length IMC DDR5 copper traces (CPU -> RAM direct!)
      c.strokeStyle = `${osWorld.traceColor}44`;
      c.lineWidth = 1.6;
      for (let i = -5; i <= 5; i++) {
        const y = 205 + i * 11;
        c.beginPath();
        c.moveTo(429, y);
        c.lineTo(465, y);
        c.lineTo(482, y + (i % 2 === 0 ? 4 : -4));
        c.lineTo(534, y);
        c.stroke();
        // Micro copper via
        c.fillStyle = '#c89e47';
        c.beginPath(); c.arc(465, y, 1.8, 0, Math.PI * 2); c.fill();
      }

      // Parallel PCIe 4.0 x16 traces (CPU -> Primary GPU direct!)
      c.strokeStyle = `${osWorld.traceColor}3d`;
      for (let i = -7; i <= 7; i++) {
        const x = 285 + i * 6.5;
        c.beginPath();
        c.moveTo(x, 281);
        c.lineTo(x, 312);
        c.lineTo(x - 14, 326);
        c.lineTo(x - 14, 400);
        c.stroke();
      }

      // Parallel PCIe 4.0 x4 NVMe traces (CPU -> NVMe direct!)
      c.strokeStyle = 'rgba(210, 175, 90, 0.34)';
      for (let i = -2; i <= 2; i++) {
        const x = 345 + i * 7;
        c.beginPath();
        c.moveTo(x, 281);
        c.lineTo(x, 311);
        c.stroke();
      }

      // Hardware bus backbones
      for (const bus of GND.HARDWARE_BUSES) {
        c.strokeStyle = bus.isPower ? 'rgba(255, 140, 66, 0.28)' : `${osWorld.traceColor}40`;
        c.lineWidth = bus.isPower ? 10 : 5;
        c.beginPath();
        bus.points.forEach((pt, idx) => idx === 0 ? c.moveTo(pt[0], pt[1]) : c.lineTo(pt[0], pt[1]));
        c.stroke();
      }

      // Decorative copper vias & SMD resistor arrays across open PCB zones
      c.fillStyle = '#c29944';
      const viaCoords = [
        [152,120],[162,120],[172,120],[215,148],[225,148],[512,115],[522,115],
        [758,155],[768,155],[778,155],[745,305],[755,305],[615,380],[625,380],
        [165,435],[175,435],[495,505],[505,505],[690,545],[700,545]
      ];
      for (const [vx, vy] of viaCoords) {
        c.beginPath(); c.arc(vx, vy, 2.1, 0, Math.PI * 2); c.fill();
        c.fillStyle = '#0c1218';
        c.beginPath(); c.arc(vx, vy, 0.9, 0, Math.PI * 2); c.fill();
        c.fillStyle = '#c29944';
      }
      c.restore();
    }

    _drawStaticComponents(c, osWorld) {
      const comps = GND.BOARD_COMPONENTS;

      // 1. EPS 8-Pin CPU Power Connector
      this._drawPowerHeader(c, comps.eps8, 4, 2, 'EPS 8-PIN');

      // 2. ATX 24-Pin Main Power Connector
      this._drawPowerHeader(c, comps.atx24, 2, 12, 'ATX 24-PIN');

      // 3. VRM 8+2 Power Phases (Anodized Heatsink + Ferrite Chokes + Solid Capacitors + MOSFETs + Resistors)
      const v = comps.vrm;
      const vx = v.x - v.w / 2;
      const vy = v.y - v.h / 2;
      // VRM Backplate
      this._roundRect(c, vx, vy, v.w, v.h, 6);
      c.fillStyle = '#18202c';
      c.fill();
      c.strokeStyle = '#3c4c63';
      c.lineWidth = 1.5;
      c.stroke();
      // Upper finned VRM heatsink
      const hsGrad = c.createLinearGradient(vx, vy, vx, vy + 20);
      hsGrad.addColorStop(0, '#3a4658');
      hsGrad.addColorStop(1, '#1d2531');
      c.fillStyle = hsGrad;
      c.fillRect(vx + 6, vy + 4, v.w - 12, 16);
      c.strokeStyle = 'rgba(255,255,255,0.12)';
      for (let fx = vx + 14; fx < vx + v.w - 10; fx += 9) {
        c.beginPath(); c.moveTo(fx, vy + 4); c.lineTo(fx, vy + 20); c.stroke();
      }
      // 8 Ferrite Chokes (Inductors) + Solid Polymer Capacitors + MOSFETs
      for (let i = 0; i < 8; i++) {
        const cx = vx + 14 + i * 25;
        // Choke cube (R68)
        c.fillStyle = '#2d3440';
        c.fillRect(cx, vy + 23, 15, 13);
        c.strokeStyle = '#5a667a';
        c.lineWidth = 1;
        c.strokeRect(cx, vy + 23, 15, 13);
        c.fillStyle = '#9aa8bd';
        c.font = '700 6px monospace';
        c.textAlign = 'center';
        c.fillText('R68', cx + 7.5, vy + 31.5);
        // Solid capacitor cylinder
        c.fillStyle = '#b9c6d8';
        c.beginPath(); c.arc(cx + 7.5, vy + 43, 5.2, 0, Math.PI * 2); c.fill();
        c.fillStyle = '#2a3548';
        c.beginPath(); c.arc(cx + 7.5, vy + 43, 5.2, -Math.PI * 0.7, Math.PI * 0.15); c.fill();
        // Tiny SMD resistor
        c.fillStyle = '#d4aa52';
        c.fillRect(cx + 17, vy + 26, 4, 2.5);
        c.fillStyle = '#111';
        c.fillRect(cx + 18, vy + 26, 2, 2.5);
      }

      // 4. CPU Socket Base & Heatsink Frame (Fan blades drawn dynamically!)
      const cpu = comps.cpu;
      const cx0 = cpu.x - cpu.w / 2;
      const cy0 = cpu.y - cpu.h / 2;
      this._roundRect(c, cx0, cy0, cpu.w, cpu.h, 10);
      const cpuGrad = c.createLinearGradient(cx0, cy0, cx0 + cpu.w, cy0 + cpu.h);
      cpuGrad.addColorStop(0, '#2a3342');
      cpuGrad.addColorStop(0.5, '#19202b');
      cpuGrad.addColorStop(1, '#26303f');
      c.fillStyle = cpuGrad;
      c.fill();
      c.strokeStyle = '#566982';
      c.lineWidth = 2;
      c.stroke();
      // Copper heatpipes & aluminum heatsink fins
      c.strokeStyle = 'rgba(205, 133, 63, 0.55)';
      c.lineWidth = 3.2;
      for (let hp = -2; hp <= 2; hp++) {
        c.beginPath();
        c.moveTo(cx0 + 10, cpu.y + hp * 24);
        c.lineTo(cx0 + cpu.w - 10, cpu.y + hp * 24);
        c.stroke();
      }
      c.strokeStyle = 'rgba(180, 200, 224, 0.16)';
      c.lineWidth = 1;
      for (let fy = cy0 + 10; fy < cy0 + cpu.h - 10; fy += 6) {
        c.beginPath(); c.moveTo(cx0 + 8, fy); c.lineTo(cx0 + cpu.w - 8, fy); c.stroke();
      }
      // Corner mounting screws
      for (const [sx, sy] of [[cx0+11,cy0+11],[cx0+cpu.w-11,cy0+11],[cx0+11,cy0+cpu.h-11],[cx0+cpu.w-11,cy0+cpu.h-11]]) {
        c.fillStyle = '#9db0c7';
        c.beginPath(); c.arc(sx, sy, 4, 0, Math.PI * 2); c.fill();
      }

      // 5. DDR5 RAM DIMM Slots (4 vertical DIMM modules)
      const ram = comps.ram;
      const rx0 = ram.x - ram.w / 2;
      const ry0 = ram.y - ram.h / 2;
      this._roundRect(c, rx0, ry0, ram.w, ram.h, 6);
      c.fillStyle = '#121822';
      c.fill();
      c.strokeStyle = '#334357';
      c.lineWidth = 1.5;
      c.stroke();
      for (let s = 0; s < 4; s++) {
        const sx = rx0 + 12 + s * 26;
        // DIMM retention clips
        c.fillStyle = '#53647a';
        c.fillRect(sx + 2, ry0 + 5, 16, 7);
        c.fillRect(sx + 2, ry0 + ram.h - 12, 16, 7);
        // DIMM heatspreader stick
        const stickGrad = c.createLinearGradient(sx, ry0 + 14, sx + 20, ry0 + 14);
        stickGrad.addColorStop(0, '#2a3444');
        stickGrad.addColorStop(0.5, '#19202b');
        stickGrad.addColorStop(1, '#313d4f');
        c.fillStyle = stickGrad;
        c.fillRect(sx + 2, ry0 + 14, 16, ram.h - 28);
        c.strokeStyle = s % 2 === 0 ? osWorld.accent : '#4a5a70';
        c.lineWidth = 1;
        c.strokeRect(sx + 2, ry0 + 14, 16, ram.h - 28);
      }

      // 6. NVMe M.2 SSD + Ribbed Heatsink
      const nv = comps.nvme;
      const nx0 = nv.x - nv.w / 2;
      const ny0 = nv.y - nv.h / 2;
      this._roundRect(c, nx0, ny0, nv.w, nv.h, 5);
      c.fillStyle = '#1b222e';
      c.fill();
      c.strokeStyle = '#52657d';
      c.lineWidth = 1.5;
      c.stroke();
      // M.2 gold connector on right + mounting screw on left
      c.fillStyle = '#d4a948';
      c.fillRect(nx0 + nv.w - 11, ny0 + 5, 7, nv.h - 10);
      c.fillStyle = '#9aa8bd';
      c.beginPath(); c.arc(nx0 + 10, nv.y, 4, 0, Math.PI * 2); c.fill();
      // Ribbed heatsink lines
      c.strokeStyle = 'rgba(200,220,245,0.16)';
      for (let ly = ny0 + 7; ly < ny0 + nv.h - 6; ly += 6) {
        c.beginPath(); c.moveTo(nx0 + 20, ly); c.lineTo(nx0 + nv.w - 16, ly); c.stroke();
      }
      c.fillStyle = '#c8d8ec';
      c.font = '700 8px "Segoe UI", monospace';
      c.textAlign = 'center';
      c.fillText('NVMe M.2 PCIe 4.0 x4', nv.x, nv.y + 3);

      // 7. Primary GPU + GDDR6 VRAM Shroud (Fans drawn dynamically!)
      const gpu = comps.gpu;
      const gx0 = gpu.x - gpu.w / 2;
      const gy0 = gpu.y - gpu.h / 2;
      // Steel-reinforced PCIe x16 slot strip above GPU
      c.fillStyle = '#94a3b8';
      c.fillRect(gx0 + 18, gy0 - 9, gpu.w - 36, 7);
      c.fillStyle = '#0e131b';
      c.fillRect(gx0 + 22, gy0 - 7, gpu.w - 44, 3);
      // GPU shroud body
      this._roundRect(c, gx0, gy0, gpu.w, gpu.h, 9);
      const gpuGrad = c.createLinearGradient(gx0, gy0, gx0 + gpu.w, gy0 + gpu.h);
      gpuGrad.addColorStop(0, '#222b38');
      gpuGrad.addColorStop(0.5, '#151b24');
      gpuGrad.addColorStop(1, '#263142');
      c.fillStyle = gpuGrad;
      c.fill();
      c.strokeStyle = '#516278';
      c.lineWidth = 2;
      c.stroke();
      // GDDR6 VRAM chip indicators along top of GPU
      for (let vIdx = 0; vIdx < 6; vIdx++) {
        c.fillStyle = '#11161f';
        c.fillRect(gx0 + 28 + vIdx * 40, gy0 + 7, 24, 10);
        c.strokeStyle = '#475569';
        c.lineWidth = 0.8;
        c.strokeRect(gx0 + 28 + vIdx * 40, gy0 + 7, 24, 10);
      }

      // 8. Chipset / PCH Heatsink
      const pch = comps.chipset;
      const px0 = pch.x - pch.w / 2;
      const py0 = pch.y - pch.h / 2;
      this._roundRect(c, px0, py0, pch.w, pch.h, 8);
      const pchGrad = c.createLinearGradient(px0, py0, px0 + pch.w, py0 + pch.h);
      pchGrad.addColorStop(0, '#2b3647');
      pchGrad.addColorStop(1, '#151c27');
      c.fillStyle = pchGrad;
      c.fill();
      c.strokeStyle = '#5a6f8a';
      c.lineWidth = 1.8;
      c.stroke();
      // Subtle diagonal heatsink grooves
      c.strokeStyle = 'rgba(255, 140, 66, 0.22)';
      c.lineWidth = 1.5;
      for (let d = 14; d < 88; d += 14) {
        c.beginPath(); c.moveTo(px0 + 8, py0 + d); c.lineTo(px0 + d, py0 + 8); c.stroke();
      }
      c.fillStyle = '#e2edf8';
      c.font = '800 10px "Segoe UI", monospace';
      c.textAlign = 'center';
      c.fillText('CHIPSET', pch.x, pch.y - 2);
      c.fillStyle = '#8fa4bd';
      c.font = '700 8px monospace';
      c.fillText('PCH · DMI x8', pch.x, pch.y + 11);

      // 9. Rear I/O NIC (Ethernet RJ45) & USB 3.2 Controller
      this._drawRearPortBlock(c, comps.nic, 'ETH NIC', 'RJ45 2.5G', '#38bdf8');
      this._drawRearPortBlock(c, comps.usb, 'USB 3.2', 'xHCI CTRL', '#22c55e');

      // 10. SATA Storage Ports
      const sat = comps.sata;
      const sx0 = sat.x - sat.w / 2;
      const sy0 = sat.y - sat.h / 2;
      this._roundRect(c, sx0, sy0, sat.w, sat.h, 5);
      c.fillStyle = '#171e29';
      c.fill();
      c.strokeStyle = '#475569';
      c.lineWidth = 1.4;
      c.stroke();
      for (let p = 0; p < 4; p++) {
        c.fillStyle = '#0a0f16';
        c.fillRect(sx0 + 8, sy0 + 8 + p * 15, sat.w - 16, 10);
        c.fillStyle = '#d4a948';
        c.fillRect(sx0 + 11, sy0 + 12 + p * 15, 22, 2);
      }
      c.fillStyle = '#94a3b8';
      c.font = '700 7px monospace';
      c.textAlign = 'center';
      c.fillText('SATA III', sat.x, sy0 - 4);

      // 11. UEFI/BIOS SPI Flash IC (8-pin SOIC)
      const uefi = comps.uefi;
      c.fillStyle = '#141922';
      c.fillRect(uefi.x - 24, uefi.y - 14, 48, 28);
      c.strokeStyle = '#64748b';
      c.strokeRect(uefi.x - 24, uefi.y - 14, 48, 28);
      c.fillStyle = '#cbd5e1';
      for (let pin = 0; pin < 4; pin++) {
        c.fillRect(uefi.x - 18 + pin * 10, uefi.y - 18, 5, 4);
        c.fillRect(uefi.x - 18 + pin * 10, uefi.y + 14, 5, 4);
      }
      c.fillStyle = '#cbd5e1';
      c.font = '700 7px monospace';
      c.textAlign = 'center';
      c.fillText('UEFI/BIOS', uefi.x, uefi.y + 2.5);

      // 12. CMOS CR2032 Coin Battery
      const cmos = comps.cmos;
      c.fillStyle = '#181e28';
      c.beginPath(); c.arc(cmos.x, cmos.y, 19, 0, Math.PI * 2); c.fill();
      c.strokeStyle = '#475569';
      c.lineWidth = 1.5;
      c.stroke();
      const batGrad = c.createRadialGradient(cmos.x - 4, cmos.y - 4, 2, cmos.x, cmos.y, 15);
      batGrad.addColorStop(0, '#eef4fa');
      batGrad.addColorStop(0.65, '#aebbc9');
      batGrad.addColorStop(1, '#6f7e91');
      c.fillStyle = batGrad;
      c.beginPath(); c.arc(cmos.x, cmos.y, 14.5, 0, Math.PI * 2); c.fill();
      c.fillStyle = '#1e293b';
      c.font = '800 6.5px monospace';
      c.textAlign = 'center';
      c.fillText('CR2032', cmos.x, cmos.y - 1);
      c.fillText('+3V', cmos.x, cmos.y + 7);

      // 13. TPM 2.0 Module
      const tpm = comps.tpm;
      c.fillStyle = '#16202e';
      c.fillRect(tpm.x - 20, tpm.y - 14, 40, 28);
      c.strokeStyle = '#38bdf8';
      c.lineWidth = 1.1;
      c.strokeRect(tpm.x - 20, tpm.y - 14, 40, 28);
      c.fillStyle = '#7dd3fc';
      c.font = '700 7px monospace';
      c.textAlign = 'center';
      c.fillText('TPM 2.0', tpm.x, tpm.y + 2.5);
    }

    _drawPowerHeader(c, comp, cols, rows, label) {
      const x0 = comp.x - comp.w / 2;
      const y0 = comp.y - comp.h / 2;
      this._roundRect(c, x0, y0, comp.w, comp.h, 4);
      c.fillStyle = '#151a22';
      c.fill();
      c.strokeStyle = '#475569';
      c.lineWidth = 1.4;
      c.stroke();
      const cw = (comp.w - 8) / cols;
      const ch = (comp.h - 8) / rows;
      for (let r = 0; r < rows; r++) {
        for (let col = 0; col < cols; col++) {
          c.fillStyle = '#090d14';
          c.fillRect(x0 + 4 + col * cw + 1.5, y0 + 4 + r * ch + 1.5, Math.max(3, cw - 3), Math.max(3, ch - 3));
          c.fillStyle = '#d4a948';
          c.fillRect(x0 + 4 + col * cw + cw * 0.35, y0 + 4 + r * ch + ch * 0.35, 2.5, 2.5);
        }
      }
      c.fillStyle = '#94a3b8';
      c.font = '700 7px monospace';
      c.textAlign = 'center';
      c.fillText(label, comp.x, y0 - 4);
    }

    _drawRearPortBlock(c, comp, title, sub, accent) {
      const x0 = comp.x - comp.w / 2;
      const y0 = comp.y - comp.h / 2;
      // Metallic I/O housing
      const grad = c.createLinearGradient(x0, y0, x0 + comp.w, y0 + comp.h);
      grad.addColorStop(0, '#5a687a');
      grad.addColorStop(0.5, '#333f4f');
      grad.addColorStop(1, '#4b596b');
      this._roundRect(c, x0, y0, comp.w, comp.h, 6);
      c.fillStyle = grad;
      c.fill();
      c.strokeStyle = accent;
      c.lineWidth = 1.6;
      c.stroke();
      c.fillStyle = '#0b1017';
      c.fillRect(x0 + 6, y0 + 10, 14, comp.h - 20);
      c.fillStyle = '#f1f5f9';
      c.font = '800 9px "Segoe UI", monospace';
      c.textAlign = 'center';
      c.fillText(title, comp.x + 7, comp.y - 2);
      c.fillStyle = accent;
      c.font = '700 7.5px monospace';
      c.fillText(sub, comp.x + 7, comp.y + 11);
    }

    /**
     * Render one frame from live GameSimulation state.
     * Strictly read-only with respect to simulation math.
     */
    render(sim, rawDt, nowMs) {
      if (rawDt > 0) {
        const instFps = Math.min(120, 1 / Math.max(0.001, rawDt));
        this.fpsEma = this.fpsEma * 0.92 + instFps * 0.08;
      }
      if (this.shakeTime > 0) this.shakeTime = Math.max(0, this.shakeTime - rawDt);
      if (this.cpuHitFlash > 0) this.cpuHitFlash = Math.max(0, this.cpuHitFlash - rawDt * 3.2);
      this.chevronOffset = (this.chevronOffset + rawDt * 34) % 24;

      this.ensurePcbCache(sim.osWorld);

      const ctx = this.ctx;
      ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
      ctx.fillStyle = '#06090f';
      ctx.fillRect(0, 0, this.viewW, this.viewH);

      ctx.save();
      let sx = 0, sy = 0;
      if (this.shakeTime > 0) {
        sx = Math.sin(nowMs * 0.09) * this.shakeMag;
        sy = Math.cos(nowMs * 0.11) * this.shakeMag;
      }
      const effScale = this.baseScale * this.zoom;
      ctx.translate(this.baseOffsetX + this.panX + sx, this.baseOffsetY + this.panY + sy);
      ctx.scale(effScale, effScale);

      // 1. Draw Cached Static Motherboard PCB (1 single drawImage!)
      ctx.drawImage(this.pcbCache, 0, 0, this.worldW, this.worldH);

      // 2. Controlled Motherboard Edge RGB Accent (Medium/High only, driven by system health!)
      if (this.tier.rgbGlow) {
        const health = sim.os.getCompositeHealth();
        const edgeColor = health > 60 ? sim.osWorld.accent : (health > 35 ? '#FF8C42' : '#ff3b5c');
        ctx.save();
        ctx.strokeStyle = edgeColor;
        ctx.globalAlpha = 0.25 + 0.12 * Math.sin(nowMs * 0.003);
        ctx.lineWidth = 2.5;
        this._roundRect(ctx, 18, 16, this.worldW - 36, this.worldH - 32, 11);
        ctx.stroke();
        ctx.restore();
      }

      // 3. Dynamic Live Hardware Effects (Spinning PWM Fans, Activity LEDs, VRM Power Glow, CPU Die)
      this._drawLiveHardware(ctx, sim, nowMs);

      // 4. Active Gameplay Data Bus Routes & Living OS Background Packets
      this._drawDataRoutes(ctx, sim);
      this._drawBackgroundBusPackets(ctx, sim);

      // 5. Optional FLIR Thermal Imaging Overlay
      if (this.thermalOverlay) {
        this._drawThermalOverlay(ctx, sim);
      }

      // 6. Defense Placement Anchors (when placing in Defense/Lab mode)
      if (this.placingDefenseType) {
        this._drawDefenseAnchors(ctx, sim, nowMs);
      }

      // 7. Software Security Overlay Layer (Holographic Gates & Kernel Hooks)
      this._drawSecurityOverlays(ctx, sim, nowMs);

      // 8. Malware Process Entities on Hardware Buses
      this._drawMalwareUnits(ctx, sim, nowMs);

      // 9. Beams, IPS Packets, Shockwaves, Pooled Particles & Floating Text
      this._drawFxAndParticles(ctx, sim, rawDt);

      // 10. Selected Physical Component Highlight
      if (this.selectedComponentId && GND.BOARD_COMPONENTS[this.selectedComponentId]) {
        const sc = GND.BOARD_COMPONENTS[this.selectedComponentId];
        ctx.save();
        ctx.strokeStyle = '#FF8C42';
        ctx.lineWidth = 2.2;
        ctx.setLineDash([6, 4]);
        ctx.strokeRect(sc.x - sc.w / 2 - 4, sc.y - sc.h / 2 - 4, sc.w + 8, sc.h + 8);
        ctx.restore();
      }

      ctx.restore();
    }

    _drawLiveHardware(ctx, sim, nowMs) {
      const ph = sim.physics;
      const comps = GND.BOARD_COMPONENTS;

      // CPU Cooler Spinning PWM Fan & Core Utilization Ring
      const cpu = comps.cpu;
      this._drawFanAssembly(ctx, cpu.x, cpu.y, 46, ph.fanAngleCpu, ph.temps.cpu >= sim.osWorld.tThrottle ? '#ff3b5c' : sim.osWorld.accent);

      // CPU Hit Flash & Center Core Label
      if (this.cpuHitFlash > 0) {
        ctx.save();
        ctx.fillStyle = `rgba(255, 59, 92, ${this.cpuHitFlash * 0.45})`;
        this._roundRect(ctx, cpu.x - cpu.w / 2, cpu.y - cpu.h / 2, cpu.w, cpu.h, 10);
        ctx.fill();
        ctx.restore();
      }
      // CPU telemetry badge at bottom of socket
      ctx.fillStyle = 'rgba(8, 13, 21, 0.85)';
      ctx.fillRect(cpu.x - 62, cpu.y + 46, 124, 20);
      ctx.fillStyle = ph.isThrottling ? '#ff5e7e' : '#e2f1ff';
      ctx.font = '800 9.5px "Segoe UI", monospace';
      ctx.textAlign = 'center';
      ctx.fillText(
        `CPU ${Math.round(sim.os.cpuUsedPct)}% · ${ph.temps.cpu.toFixed(0)}°C · ${ph.effectiveClockGHz.toFixed(1)}GHz`,
        cpu.x, cpu.y + 59
      );

      // GPU Dual Spinning PWM Fans & VRAM Activity Bars
      const gpu = comps.gpu;
      this._drawFanAssembly(ctx, gpu.x - 68, gpu.y + 10, 34, ph.fanAngleGpu, '#64748b');
      this._drawFanAssembly(ctx, gpu.x + 68, gpu.y + 10, 34, ph.fanAngleGpu + 0.6, '#64748b');
      ctx.fillStyle = '#cbd5e1';
      ctx.font = '800 8.5px monospace';
      ctx.textAlign = 'center';
      ctx.fillText(`GPU/VRAM · ${ph.powerGpuW.toFixed(0)}W · ${ph.temps.gpu.toFixed(0)}°C`, gpu.x, gpu.y + 44);

      // Chassis System Fans #1 and #2
      this._drawFanAssembly(ctx, comps.sysFan1.x, comps.sysFan1.y, 28, ph.fanAngleSys, '#475569');
      this._drawFanAssembly(ctx, comps.sysFan2.x, comps.sysFan2.y, 28, ph.fanAngleSys + 1.1, '#475569');

      // RAM DIMM Activity LEDs (driven by real RAM utilization!)
      const ram = comps.ram;
      const ramRatio = sim.os.ramUsedMB / Math.max(1, sim.os.ramTotalMB);
      for (let s = 0; s < 4; s++) {
        const sx = ram.x - ram.w / 2 + 20 + s * 26;
        const barH = Math.max(8, (ram.h - 40) * Math.min(1, ramRatio * (0.85 + 0.15 * Math.sin(nowMs * 0.008 + s))));
        ctx.fillStyle = ramRatio > 0.85 ? '#ff3b5c' : sim.osWorld.accent;
        ctx.globalAlpha = 0.72;
        ctx.fillRect(sx - 2, ram.y + ram.h / 2 - 20 - barH, 4, barH);
        ctx.globalAlpha = 1;
      }
      ctx.fillStyle = '#cbd5e1';
      ctx.font = '700 8px monospace';
      ctx.textAlign = 'center';
      ctx.fillText(`RAM ${Math.round(ramRatio * 100)}%`, ram.x, ram.y - ram.h / 2 - 5);

      // VRM Power Delivery Telemetry Bar (P = V * I)
      const vrm = comps.vrm;
      ctx.fillStyle = 'rgba(10, 15, 24, 0.82)';
      ctx.fillRect(vrm.x - 86, vrm.y - vrm.h / 2 - 15, 172, 13);
      ctx.fillStyle = ph.temps.vrm > 80 ? '#ff5e7e' : '#FF8C42';
      ctx.font = '700 8.5px monospace';
      ctx.textAlign = 'center';
      ctx.fillText(
        `VRM ${ph.vCore.toFixed(2)}V × ${ph.iCore.toFixed(0)}A = ${ph.powerCpuW.toFixed(0)}W (${ph.temps.vrm.toFixed(0)}°C)`,
        vrm.x, vrm.y - vrm.h / 2 - 6
      );

      // NVMe & NIC Activity LEDs
      const nv = comps.nvme;
      const nvBlink = (Math.sin(nowMs * (0.015 + ph.activity.nvme * 0.04)) > 0) ? 1 : 0.25;
      ctx.fillStyle = `rgba(0, 255, 136, ${nvBlink})`;
      ctx.beginPath(); ctx.arc(nv.x - nv.w / 2 + 22, nv.y, 3, 0, Math.PI * 2); ctx.fill();

      const nic = comps.nic;
      const nicBlink = (Math.sin(nowMs * (0.012 + ph.activity.nic * 0.05)) > 0) ? 1 : 0.25;
      ctx.fillStyle = `rgba(255, 170, 0, ${nicBlink})`;
      ctx.beginPath(); ctx.arc(nic.x + 26, nic.y - 22, 2.8, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#00ff88';
      ctx.beginPath(); ctx.arc(nic.x + 18, nic.y - 22, 2.8, 0, Math.PI * 2); ctx.fill();

      // High-tier subtle metallic highlight reflection sweep
      if (this.tier.reflections) {
        ctx.save();
        ctx.strokeStyle = 'rgba(255,255,255,0.12)';
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(cpu.x - 74, cpu.y - 68);
        ctx.lineTo(cpu.x + 74, cpu.y - 68);
        ctx.stroke();
        ctx.restore();
      }
    }

    _drawFanAssembly(ctx, x, y, r, angle, rimColor) {
      ctx.save();
      ctx.translate(x, y);
      // Fan housing shroud
      ctx.fillStyle = '#0d131c';
      ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = rimColor;
      ctx.lineWidth = 2;
      ctx.stroke();

      // 7 Curved PWM Fan Blades rotating at physics RPM
      ctx.save();
      ctx.rotate(angle);
      ctx.fillStyle = '#2d3a4d';
      const blades = 7;
      for (let i = 0; i < blades; i++) {
        ctx.rotate((Math.PI * 2) / blades);
        ctx.beginPath();
        ctx.moveTo(6, -2);
        ctx.quadraticCurveTo(r * 0.58, -9, r - 4, -2);
        ctx.quadraticCurveTo(r * 0.60, 4, 6, 3);
        ctx.closePath();
        ctx.fill();
      }
      ctx.restore();

      // Center motor hub
      ctx.fillStyle = '#1d2736';
      ctx.beginPath(); ctx.arc(0, 0, r * 0.28, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#64748b';
      ctx.lineWidth = 1;
      ctx.stroke();
      ctx.restore();
    }

    _drawDataRoutes(ctx, sim) {
      for (let idx = 0; idx < sim.routes.length; idx++) {
        const route = sim.routes[idx];
        const busStat = sim.physics.busStats[route.busId];
        const util = busStat ? busStat.utilization : 0.1;
        const isSelected = sim.selectedRouteIdx === idx;

        ctx.save();
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';

        // Trace channel glow (brighter under high bus utilization!)
        ctx.strokeStyle = isSelected ? 'rgba(255, 140, 66, 0.28)' : `rgba(0, 240, 255, ${0.11 + util * 0.16})`;
        ctx.lineWidth = isSelected ? 22 : 16;
        ctx.beginPath();
        route.points.forEach((pt, i) => i === 0 ? ctx.moveTo(pt.x, pt.y) : ctx.lineTo(pt.x, pt.y));
        ctx.stroke();

        // Directional flow dashed guide
        ctx.strokeStyle = isSelected ? 'rgba(255, 140, 66, 0.78)' : 'rgba(56, 189, 248, 0.42)';
        ctx.lineWidth = 2;
        ctx.setLineDash([7, 11]);
        ctx.lineDashOffset = -this.chevronOffset;
        ctx.beginPath();
        route.points.forEach((pt, i) => i === 0 ? ctx.moveTo(pt.x, pt.y) : ctx.lineTo(pt.x, pt.y));
        ctx.stroke();
        ctx.setLineDash([]);

        // Entry port marker
        const sp = route.points[0];
        ctx.fillStyle = 'rgba(0, 255, 136, 0.18)';
        ctx.strokeStyle = '#00ff88';
        ctx.lineWidth = 2;
        ctx.beginPath(); ctx.arc(sp.x, sp.y, 13, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        ctx.fillStyle = '#00ff88';
        ctx.font = '800 7.5px monospace';
        ctx.textAlign = 'center';
        ctx.fillText(`G${idx + 1}`, sp.x, sp.y + 3);
        ctx.restore();
      }
    }

    _drawBackgroundBusPackets(ctx, sim) {
      const cap = this.tier.bgPacketsLimit;
      const list = sim.bgBusPackets;
      const count = Math.min(cap, list.length);
      for (let i = 0; i < count; i++) {
        const bp = list[i];
        const a = bp.pts[bp.segIdx];
        const b = bp.pts[bp.segIdx + 1];
        if (!a || !b) continue;
        const x = a[0] + (b[0] - a[0]) * bp.t;
        const y = a[1] + (b[1] - a[1]) * bp.t;
        ctx.fillStyle = bp.color;
        ctx.globalAlpha = 0.65;
        ctx.beginPath();
        ctx.arc(x, y, 2.3, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.globalAlpha = 1;
    }

    _drawThermalOverlay(ctx, sim) {
      const temps = sim.physics.temps;
      const keys = ['cpu', 'vrm', 'gpu', 'ram', 'nvme', 'chipset', 'sata', 'nic', 'usb'];
      ctx.save();
      for (const k of keys) {
        const comp = GND.BOARD_COMPONENTS[k];
        const t = temps[k];
        if (!comp || t == null) continue;
        const r = Math.max(comp.w, comp.h) * 0.72;
        const grad = ctx.createRadialGradient(comp.x, comp.y, 8, comp.x, comp.y, r);
        grad.addColorStop(0, tempToThermalColor(t, 0.62));
        grad.addColorStop(0.65, tempToThermalColor(t - 8, 0.28));
        grad.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = grad;
        ctx.beginPath(); ctx.arc(comp.x, comp.y, r, 0, Math.PI * 2); ctx.fill();

        // Crisp FLIR temperature tag
        ctx.fillStyle = 'rgba(5, 8, 15, 0.84)';
        ctx.fillRect(comp.x - 24, comp.y - 9, 48, 17);
        ctx.strokeStyle = tempToThermalColor(t, 0.95);
        ctx.lineWidth = 1;
        ctx.strokeRect(comp.x - 24, comp.y - 9, 48, 17);
        ctx.fillStyle = '#ffffff';
        ctx.font = '800 9.5px monospace';
        ctx.textAlign = 'center';
        ctx.fillText(`${t.toFixed(1)}°C`, comp.x, comp.y + 3);
      }
      ctx.restore();
    }

    _drawDefenseAnchors(ctx, sim, nowMs) {
      const pulse = 0.55 + 0.35 * Math.sin(nowMs * 0.008);
      for (const a of sim.defenseAnchors) {
        if (a.occupied) continue;
        ctx.save();
        ctx.strokeStyle = `rgba(16, 185, 129, ${pulse})`;
        ctx.fillStyle = 'rgba(16, 185, 129, 0.14)';
        ctx.lineWidth = 2;
        ctx.setLineDash([4, 4]);
        ctx.beginPath(); ctx.arc(a.x, a.y, 20, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
        ctx.setLineDash([]);
        ctx.fillStyle = '#6ee7b7';
        ctx.font = '800 9px monospace';
        ctx.textAlign = 'center';
        ctx.fillText('+ KUR', a.x, a.y + 3);
        ctx.restore();
      }
    }

    /**
     * Software Security Overlays: Rendered clearly as translucent vector/holographic
     * inspection gates & kernel hooks (NOT physical chips!).
     */
    _drawSecurityOverlays(ctx, sim, nowMs) {
      for (const d of sim.defenses) {
        const isSelected = this.selectedDefenseId === d.id;
        const stunned = d.stunTimer > 0;
        const col = stunned ? '#64748b' : d.def.color;

        // Range perimeter when selected
        if (isSelected) {
          ctx.save();
          ctx.strokeStyle = col;
          ctx.fillStyle = `${col}14`;
          ctx.lineWidth = 1.5;
          ctx.setLineDash([6, 5]);
          ctx.beginPath(); ctx.arc(d.x, d.y, d.def.range, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
          ctx.restore();
        }

        // EDR Heuristic Telegraphed Lock-On Line
        if (d.def.lockTime && d.lockTargetId && !stunned) {
          const target = sim.units.find(u => u.id === d.lockTargetId);
          if (target) {
            ctx.save();
            const frac = Math.min(1, d.lockProgress / d.def.lockTime);
            ctx.strokeStyle = `rgba(168, 85, 247, ${0.38 + frac * 0.62})`;
            ctx.lineWidth = 1.6 + frac * 1.4;
            ctx.setLineDash([5, 4]);
            ctx.beginPath(); ctx.moveTo(d.x, d.y); ctx.lineTo(target.x, target.y); ctx.stroke();
            ctx.restore();
          }
        }

        ctx.save();
        ctx.translate(d.x, d.y);

        // Armed Override highlight ring
        if (sim.overrideArmed && !stunned && sim.mode !== 'defense') {
          ctx.strokeStyle = '#ff2ec4';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.arc(0, 0, 26 + Math.sin(nowMs * 0.012) * 2.5, 0, Math.PI * 2);
          ctx.stroke();
        }

        // Translucent software-layer holographic ring (segmented rotating arcs)
        ctx.fillStyle = 'rgba(10, 16, 28, 0.72)';
        ctx.beginPath(); ctx.arc(0, 0, 19, 0, Math.PI * 2); ctx.fill();

        ctx.save();
        ctx.rotate(d.pulsePhase * (stunned ? 0 : 0.6));
        ctx.strokeStyle = col;
        ctx.lineWidth = 2.2;
        for (let seg = 0; seg < 3; seg++) {
          const a0 = seg * ((Math.PI * 2) / 3);
          ctx.beginPath();
          ctx.arc(0, 0, 19, a0, a0 + 1.35);
          ctx.stroke();
        }
        ctx.restore();

        // Directional telemetry vector needle (subtle software scan cone, NOT a gun barrel)
        if (!stunned) {
          ctx.save();
          ctx.rotate(d.angle);
          ctx.strokeStyle = col;
          ctx.lineWidth = 1.8;
          ctx.beginPath();
          ctx.moveTo(10, 0);
          ctx.lineTo(22, 0);
          ctx.stroke();
          ctx.fillStyle = col;
          ctx.beginPath();
          ctx.moveTo(24, 0); ctx.lineTo(19, -3); ctx.lineTo(19, 3); ctx.closePath();
          ctx.fill();
          ctx.restore();
        }

        // Software Security Tag
        ctx.fillStyle = stunned ? '#94a3b8' : '#f8fafc';
        ctx.font = '800 7.5px "Segoe UI", monospace';
        ctx.textAlign = 'center';
        ctx.fillText(d.def.short, 0, 3);

        // Stun / Override Countdown Ring
        if (stunned) {
          ctx.strokeStyle = '#ffaa00';
          ctx.lineWidth = 2.5;
          ctx.beginPath();
          ctx.arc(0, 0, 23, -Math.PI / 2, -Math.PI / 2 + Math.min(1, d.stunTimer / 4.0) * Math.PI * 2);
          ctx.stroke();
        }
        ctx.restore();
      }
    }

    _drawMalwareUnits(ctx, sim, nowMs) {
      // Botnet & Rootkit Aura Rings first
      for (const u of sim.units) {
        if (u.def.auraRange) {
          ctx.save();
          ctx.strokeStyle = 'rgba(255, 46, 196, 0.35)';
          ctx.fillStyle = 'rgba(255, 46, 196, 0.06)';
          ctx.lineWidth = 1.4;
          ctx.beginPath(); ctx.arc(u.x, u.y, u.def.auraRange, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
          ctx.restore();
        }
        if (u.def.stealthAura && !u.ringRevoked) {
          ctx.save();
          ctx.strokeStyle = 'rgba(255, 170, 0, 0.28)';
          ctx.setLineDash([4, 4]);
          ctx.lineWidth = 1.2;
          ctx.beginPath(); ctx.arc(u.x, u.y, u.def.stealthAura, 0, Math.PI * 2); ctx.stroke();
          ctx.restore();
        }
      }

      for (const u of sim.units) {
        ctx.save();
        ctx.translate(u.x, u.y);

        // Status Halo (Boosted / Isolated / Throttled / Fileless)
        if (u.isolated) {
          ctx.strokeStyle = '#38bdf8';
          ctx.lineWidth = 1.8;
          ctx.setLineDash([3, 3]);
          ctx.strokeRect(-u.radius - 4, -u.radius - 4, (u.radius + 4) * 2, (u.radius + 4) * 2);
          ctx.setLineDash([]);
        } else if (u.boostTimer > 0) {
          ctx.strokeStyle = '#ff2ec4';
          ctx.lineWidth = 1.8;
          ctx.beginPath(); ctx.arc(0, 0, u.radius + 4, 0, Math.PI * 2); ctx.stroke();
        } else if (u.slowTimer > 0) {
          ctx.strokeStyle = '#38bdf8';
          ctx.lineWidth = 1.6;
          ctx.beginPath(); ctx.arc(0, 0, u.radius + 4, 0, Math.PI * 2); ctx.stroke();
        }

        // Distinct geometric glyph per malware category
        ctx.save();
        ctx.rotate(u.angle);
        if (this.tier.shadows) {
          ctx.shadowColor = u.color;
          ctx.shadowBlur = 9;
        }
        ctx.fillStyle = u.color;
        ctx.globalAlpha = u.def.fileless ? (0.55 + 0.25 * Math.sin(nowMs * 0.01)) : 1.0;

        if (u.type === 'trojan') {
          // Shielded hex block
          ctx.fillRect(-10, -9, 20, 18);
          ctx.strokeStyle = '#fff';
          ctx.lineWidth = 1.6;
          ctx.strokeRect(-10, -9, 20, 18);
        } else if (u.type === 'worm' || u.type === 'adware') {
          // Sleek dart packet
          ctx.beginPath();
          ctx.moveTo(11, 0); ctx.lineTo(-8, -7); ctx.lineTo(-4, 0); ctx.lineTo(-8, 7);
          ctx.closePath(); ctx.fill();
        } else if (u.type === 'rootkit' || u.type === 'logic_bomb') {
          // Sharp diamond kernel disruptor
          ctx.beginPath();
          ctx.moveTo(11, 0); ctx.lineTo(0, 10); ctx.lineTo(-11, 0); ctx.lineTo(0, -10);
          ctx.closePath(); ctx.fill();
          ctx.strokeStyle = '#fff';
          ctx.lineWidth = 1;
          ctx.stroke();
        } else if (u.type === 'ransomware' || u.type === 'wiper') {
          // Heavy octagonal payload
          ctx.beginPath();
          for (let k = 0; k < 6; k++) {
            const a = (k * Math.PI) / 3;
            const px = Math.cos(a) * 11;
            const py = Math.sin(a) * 11;
            k === 0 ? ctx.moveTo(px, py) : ctx.lineTo(px, py);
          }
          ctx.closePath(); ctx.fill();
        } else {
          // Core packet node (botnet, spyware, virus, cryptojacker, fileless)
          ctx.beginPath(); ctx.arc(0, 0, u.radius, 0, Math.PI * 2); ctx.fill();
          ctx.strokeStyle = 'rgba(255,255,255,0.75)';
          ctx.lineWidth = 1.2;
          ctx.stroke();
        }
        ctx.restore();

        // Process Resilience Bar & PID tag
        const barW = 24;
        const hpRatio = Math.max(0, u.hp / Math.max(1, u.maxHp));
        ctx.fillStyle = 'rgba(0,0,0,0.72)';
        ctx.fillRect(-barW / 2, -u.radius - 9, barW, 3.6);
        ctx.fillStyle = hpRatio > 0.4 ? '#00ff88' : '#ff3b5c';
        ctx.fillRect(-barW / 2, -u.radius - 9, barW * hpRatio, 3.6);

        if (this.zoom >= 1.15 || this.selectedUnitId === u.id) {
          ctx.fillStyle = '#e2f1ff';
          ctx.font = '700 7px monospace';
          ctx.textAlign = 'center';
          ctx.fillText(`PID:${u.pid}`, 0, u.radius + 9);
        }

        ctx.restore();
      }
    }

    _drawFxAndParticles(ctx, sim, rawDt) {
      // Beams
      for (const b of sim.beams) {
        ctx.save();
        ctx.strokeStyle = b.color;
        ctx.lineWidth = b.width;
        if (this.tier.shadows) {
          ctx.shadowColor = b.color;
          ctx.shadowBlur = 8;
        }
        ctx.beginPath(); ctx.moveTo(b.x1, b.y1); ctx.lineTo(b.x2, b.y2); ctx.stroke();
        ctx.restore();
      }

      // Firewall / IPS burst packets
      for (const p of sim.packets) {
        ctx.save();
        ctx.fillStyle = p.color;
        ctx.beginPath(); ctx.arc(p.x, p.y, 4.8, 0, Math.PI * 2); ctx.fill();
        ctx.restore();
      }

      // Shockwaves
      for (const s of sim.shockwaves) {
        ctx.save();
        ctx.strokeStyle = s.color;
        ctx.globalAlpha = Math.max(0, s.life);
        ctx.lineWidth = 2.4;
        ctx.beginPath(); ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2); ctx.stroke();
        ctx.restore();
      }

      // Object-Pooled Particles
      for (let i = 0; i < this.particlePool.length; i++) {
        const p = this.particlePool[i];
        if (!p.active) continue;
        p.x += p.vx * rawDt;
        p.y += p.vy * rawDt;
        p.life -= rawDt;
        if (p.life <= 0) {
          p.active = false;
          continue;
        }
        ctx.fillStyle = p.color;
        ctx.globalAlpha = Math.max(0, p.life / p.maxLife);
        ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2); ctx.fill();
      }
      ctx.globalAlpha = 1;

      // Floating Feedback Texts
      for (const f of sim.floatTexts) {
        ctx.save();
        ctx.globalAlpha = Math.max(0, Math.min(1, f.life));
        ctx.fillStyle = f.color;
        ctx.font = '800 10.5px "Segoe UI", monospace';
        ctx.textAlign = 'center';
        ctx.fillText(f.text, f.x, f.y);
        ctx.restore();
      }
    }

    _roundRect(ctx, x, y, w, h, r) {
      ctx.beginPath();
      ctx.moveTo(x + r, y);
      ctx.lineTo(x + w - r, y);
      ctx.quadraticCurveTo(x + w, y, x + w, y + r);
      ctx.lineTo(x + w, y + h - r);
      ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
      ctx.lineTo(x + r, y + h);
      ctx.quadraticCurveTo(x, y + h, x, y + h - r);
      ctx.lineTo(x, y + r);
      ctx.quadraticCurveTo(x, y, x + r, y);
      ctx.closePath();
    }
  }

  GND.GRAPHICS_TIERS = TIER_CONFIG;
  GND.detectRecommendedTier = detectRecommendedTier;
  GND.MotherboardRenderer = MotherboardRenderer;
})(window);
