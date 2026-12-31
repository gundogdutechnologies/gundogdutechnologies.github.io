/* Gündoğdu Technologies — GND Dynamic Seasonal Theme System V1.1 Runtime Engine */
/* 100% Automatic Visual Management: zero visitor controls, adaptive FPS/hardware scaling, XSS-safe, A32-independent */
(function (global) {
  "use strict";

  var API_CONFIG_URL = "https://api.gundogdutechnologies.com/v1/seasonal/config";
  var STATIC_CALENDAR_URL = "/seasonal/calendar-data.json";
  var isEn = (document.documentElement.lang || "tr").toLowerCase().startsWith("en");

  var state = {
    calendar: null,
    activeEvent: null,
    secondaryEvents: [],
    dateInfo: (global.__GND_SEASONAL_BOOT__ && global.__GND_SEASONAL_BOOT__.date) || null,
    previewMode: !!(global.__GND_SEASONAL_BOOT__ && (global.__GND_SEASONAL_BOOT__.simDate || global.__GND_SEASONAL_BOOT__.simTheme)),
    reducedMotion: !!(global.matchMedia && global.matchMedia("(prefers-reduced-motion: reduce)").matches),
    pausedForGame: false,
    inViewport: true,
    rafId: 0,
    particles: [],
    canvas: null,
    ctx: null,
    qualityScale: 1,
    fpsSamples: [],
    configSource: "static"
  };

  function getIstanbulDate(overrideIso) {
    if (overrideIso && /^\d{4}-\d{2}-\d{2}$/.test(overrideIso)) {
      var p = overrideIso.split("-");
      return { iso: overrideIso, year: parseInt(p[0], 10), month: parseInt(p[1], 10), day: parseInt(p[2], 10), mmdd: p[1] + "-" + p[2] };
    }
    try {
      var iso = new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Istanbul", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date());
      var q = iso.split("-");
      return { iso: iso, year: parseInt(q[0], 10), month: parseInt(q[1], 10), day: parseInt(q[2], 10), mmdd: q[1] + "-" + q[2] };
    } catch (_) {
      var d = new Date(Date.now() + 3 * 3600 * 1000);
      var y = d.getUTCFullYear();
      var m = String(d.getUTCMonth() + 1).padStart(2, "0");
      var dd = String(d.getUTCDate()).padStart(2, "0");
      return { iso: y + "-" + m + "-" + dd, year: y, month: d.getUTCMonth() + 1, day: d.getUTCDate(), mmdd: m + "-" + dd };
    }
  }

  function matchesFixed(mmdd, startMmdd, endMmdd) {
    if (!startMmdd || !endMmdd) return false;
    return startMmdd <= endMmdd ? (mmdd >= startMmdd && mmdd <= endMmdd) : (mmdd >= startMmdd || mmdd <= endMmdd);
  }

  function dynamicNextYear(dateInfo) {
    return dateInfo.month === 12 ? (dateInfo.year + 1) : dateInfo.year;
  }

  function interpolateText(str, dateInfo) {
    if (typeof str !== "string") return "";
    var nextYear = dynamicNextYear(dateInfo);
    var republicAge = Math.max(1, dateInfo.year - 1923);
    return str
      .replace(/\{nextYear\}/g, String(nextYear))
      .replace(/\{year\}/g, String(dateInfo.year))
      .replace(/\{republicAge\}/g, String(republicAge));
  }

  function sanitizeCssColor(val, fallback) {
    if (typeof val !== "string") return fallback;
    var s = val.trim();
    return /^(#[0-9a-fA-F]{3,8}|rgba?\([0-9.,\s%]+\))$/.test(s) ? s : fallback;
  }

  function sanitizeAssetUrl(val) {
    if (typeof val !== "string") return "";
    var s = val.trim();
    return /^\/seasonal\/assets\/[a-zA-Z0-9._-]+\.(webp|png|svg)$/.test(s) ? s : "";
  }

  function computeHardwareScale() {
    var w = global.innerWidth || 1280;
    var cores = (navigator && navigator.hardwareConcurrency) || 4;
    var mem = (navigator && navigator.deviceMemory) || 4;
    var scale = 1.0;
    if (w <= 768) scale *= 0.55;
    else if (w <= 1100) scale *= 0.78;
    if (cores <= 4) scale *= 0.78;
    if (mem <= 4) scale *= 0.80;
    return Math.max(0.32, Math.min(1.0, scale));
  }

  function resolveEventFromCalendar(cal, dateInfo, simTheme) {
    if (!cal || !Array.isArray(cal.events)) return { primary: null, secondary: [] };
    if (simTheme === "standard") return { primary: null, secondary: [] };
    if (simTheme) {
      var found = cal.events.find(function (e) { return e && e.id === simTheme; });
      return { primary: found || null, secondary: [] };
    }
    if (!state.previewMode && cal.mode === "manual" && cal.manual_override && cal.manual_override.theme_id) {
      var ov = cal.manual_override;
      var nowMs = Date.now();
      var startOk = !ov.start_utc || Date.parse(ov.start_utc) <= nowMs;
      var endOk = ov.end_utc && Date.parse(ov.end_utc) > nowMs;
      if (startOk && endOk) {
        if (ov.theme_id === "standard") return { primary: null, secondary: [] };
        var ovEv = cal.events.find(function (e) { return e && e.id === ov.theme_id; });
        if (ovEv) return { primary: ovEv, secondary: [] };
      }
    }
    var prioMap = cal.priority_order || { memorial: 100, national_holiday: 80, religious_holiday: 70, special_day: 50, seasonal: 30, standard: 0 };
    var hits = [];
    cal.events.forEach(function (ev) {
      if (!ev || ev.enabled === false) return;
      var ok = false;
      if (ev.recurrence === "fixed_annual") {
        ok = matchesFixed(dateInfo.mmdd, ev.start_mmdd, ev.end_mmdd);
      } else if (ev.windows && typeof ev.windows === "object") {
        var yrWins = ev.windows[String(dateInfo.year)] || [];
        for (var i = 0; i < yrWins.length; i++) {
          var w = yrWins[i];
          if (w && w.start && w.end && dateInfo.iso >= w.start && dateInfo.iso <= w.end) {
            ok = true;
            break;
          }
        }
      } else if (ev.start_date && ev.end_date) {
        ok = dateInfo.iso >= ev.start_date && dateInfo.iso <= ev.end_date;
      }
      if (ok) hits.push(ev);
    });
    hits.sort(function (a, b) {
      var pa = typeof a.priority === "number" ? a.priority : (prioMap[a.category] || 0);
      var pb = typeof b.priority === "number" ? b.priority : (prioMap[b.category] || 0);
      return pb - pa;
    });
    return { primary: hits[0] || null, secondary: hits.slice(1) };
  }

  function createDecorSvg(decor) {
    var ns = "http://www.w3.org/2000/svg";
    var svg = document.createElementNS(ns, "svg");
    svg.setAttribute("viewBox", "0 0 32 32");
    svg.setAttribute("fill", "none");
    svg.setAttribute("aria-hidden", "true");
    function add(tag, attrs) {
      var el = document.createElementNS(ns, tag);
      Object.keys(attrs).forEach(function (k) { el.setAttribute(k, attrs[k]); });
      svg.appendChild(el);
    }
    if (decor === "winter_pines_lights") {
      add("path", { d: "M16 3 L16 29 M5 10 L27 22 M27 10 L5 22", stroke: "#bae6fd", "stroke-width": "2", "stroke-linecap": "round" });
      add("circle", { cx: "16", cy: "16", r: "3.2", fill: "#fbbf24" });
    } else if (decor === "memorial_10kasim") {
      add("circle", { cx: "16", cy: "16", r: "12", stroke: "#d4d4d8", "stroke-width": "1.8" });
      add("path", { d: "M16 16 L16 9 M16 16 L21.5 16", stroke: "#ffffff", "stroke-width": "2.2", "stroke-linecap": "round" });
    } else if (decor === "national_29ekim" || decor === "national_30agustos" || decor === "national_19mayis" || decor === "national_23nisan" || decor === "memorial_flag") {
      add("rect", { x: "2", y: "5", width: "28", height: "22", rx: "4", fill: "#dc2626" });
      add("circle", { cx: "13.2", cy: "16", r: "5.2", fill: "#ffffff" });
      add("circle", { cx: "14.8", cy: "16", r: "4.1", fill: "#dc2626" });
      add("polygon", { points: "21,12.8 22,15 24.4,15 22.4,16.5 23.1,18.9 21,17.4 18.9,18.9 19.6,16.5 17.6,15 20,15", fill: "#ffffff" });
    } else if (decor === "ramazan_crescent" || decor === "kandil_night" || decor === "kadir_night" || decor === "eid_ramazan" || decor === "eid_kurban") {
      add("path", { d: "M21 7.5 A9.5 9.5 0 1 0 21 24.5 A7.2 7.2 0 1 1 21 7.5 Z", fill: "#fbbf24" });
      add("polygon", { points: "23,11 24,13.4 26.6,13.4 24.5,14.9 25.3,17.3 23,15.8 20.7,17.3 21.5,14.9 19.4,13.4 22,13.4", fill: "#fde68a" });
    } else {
      add("polygon", { points: "16,3 19.5,12.5 29,16 19.5,19.5 16,29 12.5,19.5 3,16 12.5,12.5", fill: "#fbbf24" });
    }
    return svg;
  }

  function applyThemeVisuals(ev, secondaryList) {
    var root = document.documentElement;
    ["gndHeroGreeting", "gndSubpageBanner", "gndBrandEmblem"].forEach(function (id) {
      var el = document.getElementById(id);
      if (el) el.remove();
    });
    stopParticles();

    if (!ev) {
      root.setAttribute("data-gnd-season", "standard");
      root.setAttribute("data-gnd-season-cat", "standard");
      ["--gnd-s-accent", "--gnd-s-accent2", "--gnd-s-glow", "--gnd-s-border", "--gnd-s-hero-bg"].forEach(function (p) {
        root.style.removeProperty(p);
      });
      return;
    }

    root.setAttribute("data-gnd-season", ev.id);
    root.setAttribute("data-gnd-season-cat", ev.category || "seasonal");
    var pal = ev.palette || {};
    root.style.setProperty("--gnd-s-accent", sanitizeCssColor(pal.accent, "#7dd3fc"));
    root.style.setProperty("--gnd-s-accent2", sanitizeCssColor(pal.accent2, "#fbbf24"));
    root.style.setProperty("--gnd-s-glow", sanitizeCssColor(pal.glow, "rgba(56,189,248,0.24)"));
    root.style.setProperty("--gnd-s-border", sanitizeCssColor(pal.border, "rgba(186,230,253,0.34)"));
    root.style.setProperty("--gnd-s-badge-bg", sanitizeCssColor(pal.badge_bg, "rgba(255,255,255,0.10)"));
    root.style.setProperty("--gnd-s-badge-fg", sanitizeCssColor(pal.badge_fg, "#ffffff"));
    var heroUrl = sanitizeAssetUrl(ev.hero_asset);
    root.style.setProperty("--gnd-s-hero-bg", heroUrl ? ('url("' + heroUrl + '?v=1.1")') : "none");

    // Brand-adjacent subtle emblem (zero mutation to GND SVG logo)
    var brandLink = document.querySelector("header .brand");
    if (brandLink) {
      var emb = document.createElement("span");
      emb.id = "gndBrandEmblem";
      emb.className = "gnd-brand-emblem";
      emb.setAttribute("aria-hidden", "true");
      emb.textContent = ev.id === "yilbasi" ? String(dynamicNextYear(state.dateInfo)) : (ev.id === "10-kasim" ? "09:05" : (ev.category === "national_holiday" ? "★" : "✦"));
      brandLink.appendChild(emb);
    }

    var loc = (isEn ? ev.en : ev.tr) || ev.tr || {};
    var headlineTxt = interpolateText(loc.headline || loc.name || "", state.dateInfo);
    var msgTxt = interpolateText(loc.message || "", state.dateInfo);
    var badgeTxt = interpolateText(loc.badge || loc.name || ev.id, state.dateInfo);
    var secTxt = "";
    if (secondaryList && secondaryList.length > 0) {
      var secLoc = (isEn ? secondaryList[0].en : secondaryList[0].tr) || secondaryList[0].tr || {};
      secTxt = (isEn ? "Also today: " : "Bugün ayrıca: ") + interpolateText(secLoc.headline || secLoc.name || "", state.dateInfo);
    }

    // 1. HOME PAGE: Integrate greeting naturally inside .hero-copy (NO detached notification box!)
    var heroCopy = document.querySelector(".hero .hero-copy");
    if (heroCopy) {
      var pill = document.createElement("div");
      pill.id = "gndHeroGreeting";
      pill.className = "gnd-hero-greeting";
      pill.setAttribute("role", "status");

      var iconW = document.createElement("span");
      iconW.className = "gnd-hero-greeting-icon";
      iconW.appendChild(createDecorSvg(ev.decor));
      pill.appendChild(iconW);

      var copyW = document.createElement("div");
      copyW.className = "gnd-hero-greeting-copy";
      var tEl = document.createElement("span");
      tEl.className = "gnd-hero-greeting-title";
      tEl.textContent = headlineTxt;
      copyW.appendChild(tEl);

      if (msgTxt) {
        var sEl = document.createElement("span");
        sEl.className = "gnd-hero-greeting-sub";
        sEl.textContent = msgTxt;
        copyW.appendChild(sEl);
      }
      if (secTxt) {
        var secEl = document.createElement("span");
        secEl.className = "gnd-hero-greeting-secondary";
        secEl.textContent = secTxt;
        copyW.appendChild(secEl);
      }
      pill.appendChild(copyW);
      heroCopy.insertBefore(pill, heroCopy.firstChild);
    } else {
      // 2. SUBPAGES: Clean integrated editorial seasonal bar (zero visitor controls!)
      var mainEl = document.querySelector("main") || document.body;
      var bar = document.createElement("section");
      bar.id = "gndSubpageBanner";
      bar.className = "gnd-subpage-banner";
      bar.setAttribute("aria-label", headlineTxt);

      var left = document.createElement("div");
      left.className = "gnd-subpage-banner-left";
      var iWrap = document.createElement("div");
      iWrap.className = "gnd-hero-greeting-icon";
      iWrap.style.width = "38px";
      iWrap.style.height = "38px";
      iWrap.appendChild(createDecorSvg(ev.decor));
      left.appendChild(iWrap);

      var tx = document.createElement("div");
      var bg = document.createElement("span");
      bg.className = "gnd-subpage-badge";
      bg.textContent = badgeTxt;
      tx.appendChild(bg);

      var h2 = document.createElement("h2");
      h2.className = "gnd-subpage-title";
      h2.textContent = headlineTxt;
      tx.appendChild(h2);

      if (msgTxt) {
        var mp = document.createElement("p");
        mp.className = "gnd-subpage-msg";
        mp.textContent = msgTxt;
        tx.appendChild(mp);
      }
      if (secTxt) {
        var sp = document.createElement("p");
        sp.className = "gnd-hero-greeting-secondary";
        sp.textContent = secTxt;
        tx.appendChild(sp);
      }
      left.appendChild(tx);
      bar.appendChild(left);

      if (state.previewMode) {
        var chip = document.createElement("span");
        chip.className = "gnd-preview-chip";
        chip.textContent = (isEn ? "Preview: " : "Önizleme: ") + state.dateInfo.iso;
        bar.appendChild(chip);
      }

      if (mainEl.firstChild) mainEl.insertBefore(bar, mainEl.firstChild);
      else mainEl.appendChild(bar);
    }

    // Start automatic ambient effects (never on memorials, never if reduced-motion, reduced/paused on game player)
    var isPlayerPage = /\/(oyna|play)\//.test(global.location.pathname || "");
    if (!state.reducedMotion && ev.category !== "memorial" && ev.effect && ev.effect !== "none" && !state.pausedForGame) {
      startParticles(ev.effect, isPlayerPage ? "subtle" : (ev.effect_intensity || "medium"));
    }
  }

  /* ==========================================================================
     MULTI-LAYER REALISTIC SNOWFALL & AMBIENT PARTICLE ENGINE (AUTO-ADAPTIVE)
     ========================================================================== */
  function ensureCanvas() {
    if (state.canvas) return state.canvas;
    var c = document.createElement("canvas");
    c.id = "gndSeasonalCanvas";
    c.setAttribute("aria-hidden", "true");
    document.body.appendChild(c);
    state.canvas = c;
    state.ctx = c.getContext("2d");
    resizeCanvas();
    return c;
  }

  function resizeCanvas() {
    if (!state.canvas) return;
    var dpr = Math.min(global.devicePixelRatio || 1, 1.5);
    state.canvas.width = Math.floor(global.innerWidth * dpr);
    state.canvas.height = Math.floor(global.innerHeight * dpr);
    if (state.ctx) state.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  function stopParticles() {
    if (state.rafId) {
      cancelAnimationFrame(state.rafId);
      state.rafId = 0;
    }
    state.particles = [];
    if (state.ctx && state.canvas) {
      state.ctx.clearRect(0, 0, global.innerWidth, global.innerHeight);
    }
  }

  function drawSnowflake(ctx, x, y, r, rot, alpha, isGold) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(rot);
    ctx.globalAlpha = alpha;
    if (r < 2.6) {
      // Far soft bokeh flake
      var g = ctx.createRadialGradient(0, 0, 0, 0, 0, r * 1.4);
      g.addColorStop(0, isGold ? "rgba(254,243,199,0.95)" : "rgba(224,242,254,0.95)");
      g.addColorStop(1, "rgba(224,242,254,0)");
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(0, 0, r * 1.4, 0, Math.PI * 2);
      ctx.fill();
    } else {
      // Mid & near 6-pointed crystalline snowflake with soft halo
      ctx.strokeStyle = isGold ? "#fde68a" : "#e0f2fe";
      ctx.lineWidth = r > 5 ? 1.25 : 0.95;
      ctx.lineCap = "round";
      ctx.shadowColor = isGold ? "rgba(251,191,36,0.45)" : "rgba(186,230,253,0.5)";
      ctx.shadowBlur = r > 5 ? 6 : 3;
      for (var arm = 0; arm < 6; arm++) {
        ctx.rotate(Math.PI / 3);
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(0, -r);
        if (r > 4.2) {
          ctx.moveTo(0, -r * 0.58);
          ctx.lineTo(r * 0.28, -r * 0.78);
          ctx.moveTo(0, -r * 0.58);
          ctx.lineTo(-r * 0.28, -r * 0.78);
        }
        ctx.stroke();
      }
      ctx.fillStyle = "#ffffff";
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.16, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  function startParticles(effect, intensity) {
    stopParticles();
    ensureCanvas();
    state.qualityScale = computeHardwareScale();
    state.fpsSamples = [];

    var w = global.innerWidth || 1280;
    var h = global.innerHeight || 800;
    var baseCount = effect === "snow" ? (intensity === "subtle" ? 36 : 86) : (intensity === "subtle" ? 20 : 42);
    var count = Math.max(14, Math.round(baseCount * state.qualityScale));

    for (var i = 0; i < count; i++) {
      var depth = Math.random(); // 0 = far, 1 = near
      var layer = depth < 0.48 ? 0 : (depth < 0.82 ? 1 : 2);
      var r = effect === "snow"
        ? (layer === 0 ? (1.2 + Math.random() * 1.1) : (layer === 1 ? (2.8 + Math.random() * 1.9) : (5.0 + Math.random() * 3.2)))
        : (2.0 + Math.random() * 3.4);
      state.particles.push({
        x: Math.random() * w,
        y: Math.random() * h,
        r: r,
        layer: layer,
        vy: effect === "snow"
          ? (layer === 0 ? (0.35 + Math.random() * 0.35) : (layer === 1 ? (0.75 + Math.random() * 0.55) : (1.25 + Math.random() * 0.85)))
          : (effect === "lanterns" || effect === "balloons_confetti" ? -(0.35 + Math.random() * 0.6) : -(0.2 + Math.random() * 0.4)),
        vx: (Math.random() - 0.5) * (layer === 2 ? 0.55 : 0.30),
        swayAmp: 0.25 + Math.random() * (layer === 2 ? 0.85 : 0.45),
        swaySpeed: 0.008 + Math.random() * 0.014,
        phase: Math.random() * Math.PI * 2,
        rot: Math.random() * Math.PI * 2,
        vrot: (Math.random() - 0.5) * 0.016,
        alpha: layer === 0 ? (0.24 + Math.random() * 0.22) : (layer === 1 ? (0.45 + Math.random() * 0.28) : (0.62 + Math.random() * 0.26)),
        gold: effect === "snow" && Math.random() < 0.18,
        hue: effect === "balloons_confetti" ? ["#ef4444", "#ffffff", "#38bdf8", "#fbbf24"][i % 4] : null
      });
    }

    var lastTs = performance.now();
    var throttledOnce = false;

    function tick(now) {
      if (document.hidden || state.pausedForGame || !state.inViewport) {
        state.rafId = requestAnimationFrame(tick);
        lastTs = now;
        return;
      }
      var dt = Math.min(48, Math.max(8, now - lastTs));
      lastTs = now;

      // Measured FPS auto-optimization (Galaxy A32 reference)
      if (!throttledOnce && state.fpsSamples.length < 90) {
        state.fpsSamples.push(dt);
        if (state.fpsSamples.length === 90) {
          var avgDt = state.fpsSamples.reduce(function (a, b) { return a + b; }, 0) / 90;
          if (avgDt > 26 && state.particles.length > 20) {
            state.particles.length = Math.max(16, Math.floor(state.particles.length * 0.55));
            throttledOnce = true;
          }
        }
      }

      var ctx = state.ctx;
      var cw = global.innerWidth;
      var ch = global.innerHeight;
      ctx.clearRect(0, 0, cw, ch);
      var step = dt / 16.67;

      for (var i = 0; i < state.particles.length; i++) {
        var pt = state.particles[i];
        pt.phase += pt.swaySpeed * step;
        pt.x += (pt.vx + Math.sin(pt.phase) * pt.swayAmp) * step;
        pt.y += pt.vy * step;
        pt.rot += pt.vrot * step;

        if (pt.y > ch + 14) { pt.y = -12; pt.x = Math.random() * cw; }
        if (pt.y < -14) { pt.y = ch + 12; pt.x = Math.random() * cw; }
        if (pt.x > cw + 14) pt.x = -12;
        if (pt.x < -14) pt.x = cw + 12;

        if (effect === "snow") {
          drawSnowflake(ctx, pt.x, pt.y, pt.r, pt.rot, pt.alpha, pt.gold);
        } else if (effect === "lanterns") {
          ctx.save();
          ctx.globalAlpha = pt.alpha;
          var grd = ctx.createRadialGradient(pt.x, pt.y, 0, pt.x, pt.y, pt.r * 2.4);
          grd.addColorStop(0, "rgba(254, 240, 138, 0.95)");
          grd.addColorStop(0.45, "rgba(245, 158, 11, 0.45)");
          grd.addColorStop(1, "rgba(245, 158, 11, 0)");
          ctx.fillStyle = grd;
          ctx.beginPath();
          ctx.arc(pt.x, pt.y, pt.r * 2.4, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        } else if (effect === "balloons_confetti") {
          ctx.save();
          ctx.translate(pt.x, pt.y);
          ctx.rotate(pt.rot);
          ctx.globalAlpha = pt.alpha * 0.85;
          ctx.fillStyle = pt.hue || "#fbbf24";
          ctx.fillRect(-pt.r, -pt.r * 0.5, pt.r * 2, pt.r);
          ctx.restore();
        } else {
          var col = effect === "crimson_motes" ? "248,113,113" : (effect === "emerald_motes" ? "52,211,153" : "251,191,36");
          ctx.save();
          ctx.globalAlpha = pt.alpha;
          var mg = ctx.createRadialGradient(pt.x, pt.y, 0, pt.x, pt.y, pt.r * 2.1);
          mg.addColorStop(0, "rgba(" + col + ",0.9)");
          mg.addColorStop(1, "rgba(" + col + ",0)");
          ctx.fillStyle = mg;
          ctx.beginPath();
          ctx.arc(pt.x, pt.y, pt.r * 2.1, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        }
      }
      state.rafId = requestAnimationFrame(tick);
    }
    state.rafId = requestAnimationFrame(tick);
  }

  function fetchWithTimeout(url, ms) {
    var ctrl = typeof AbortController !== "undefined" ? new AbortController() : null;
    var timer = ctrl ? setTimeout(function () { ctrl.abort(); }, ms) : null;
    return fetch(url, { cache: "no-cache", signal: ctrl ? ctrl.signal : undefined })
      .then(function (r) { if (timer) clearTimeout(timer); if (!r.ok) throw new Error("HTTP " + r.status); return r.json(); })
      .catch(function (err) { if (timer) clearTimeout(timer); throw err; });
  }

  function applyCalendar(cal) {
    state.calendar = cal;
    var boot = global.__GND_SEASONAL_BOOT__ || {};
    state.dateInfo = getIstanbulDate(boot.simDate || null);
    var res = resolveEventFromCalendar(cal, state.dateInfo, boot.simTheme || null);
    state.activeEvent = res.primary;
    state.secondaryEvents = res.secondary;
    applyThemeVisuals(res.primary, res.secondary);
  }

  function watchGameIframes() {
    if (!/\/(oyna|play)\//.test(global.location.pathname || "")) return;
    var check = function () {
      var iframe = document.querySelector("iframe");
      if (iframe && iframe.offsetWidth > 200) {
        state.pausedForGame = true;
        stopParticles();
      }
    };
    setTimeout(check, 2500);
    setTimeout(check, 6000);
  }

  function init() {
    global.addEventListener("resize", resizeCanvas, { passive: true });
    if (global.matchMedia) {
      var mq = global.matchMedia("(prefers-reduced-motion: reduce)");
      if (mq.addEventListener) {
        mq.addEventListener("change", function (e) {
          state.reducedMotion = e.matches;
          document.documentElement.setAttribute("data-gnd-motion", e.matches ? "reduced" : "normal");
          if (e.matches) stopParticles();
        });
      }
    }

    // Load static Cloudflare calendar first (zero A32 dependency!), then non-blocking Studio Center override
    fetchWithTimeout(STATIC_CALENDAR_URL + "?v=1.1", 3000)
      .then(function (staticCal) {
        state.configSource = "static";
        applyCalendar(staticCal);
        if (!state.previewMode) {
          fetchWithTimeout(API_CONFIG_URL, 2500)
            .then(function (apiCal) {
              if (apiCal && Array.isArray(apiCal.events) && apiCal.events.length > 0) {
                state.configSource = "api";
                applyCalendar(apiCal);
              }
            })
            .catch(function () { /* A32 offline -> stay cleanly on static fallback */ });
        }
      })
      .catch(function () { /* fail gracefully to standard corporate theme */ });

    watchGameIframes();

    // Midnight transition watcher (checks Istanbul date every 60s without requiring redeploy)
    setInterval(function () {
      if (state.previewMode || !state.calendar) return;
      var fresh = getIstanbulDate(null);
      if (state.dateInfo && fresh.iso !== state.dateInfo.iso) {
        applyCalendar(state.calendar);
      }
    }, 60000);
  }

  global.GND_SEASONAL = {
    version: "1.1.0",
    getState: function () {
      return {
        version: "1.1.0",
        date: state.dateInfo,
        activeId: state.activeEvent ? state.activeEvent.id : "standard",
        category: state.activeEvent ? state.activeEvent.category : "standard",
        secondaryIds: state.secondaryEvents.map(function (e) { return e.id; }),
        configSource: state.configSource,
        qualityScale: state.qualityScale,
        reducedMotion: state.reducedMotion,
        pausedForGame: state.pausedForGame
      };
    }
  };

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})(window);
