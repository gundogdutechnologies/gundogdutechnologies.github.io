/* Gündoğdu Technologies — GND Dynamic Seasonal Theme System V1.0 Runtime Engine */
/* A32-independent (Cloudflare static calendar fallback), XSS-safe, AdSense/GDPR safe, game-pause aware */
(function (global) {
  "use strict";

  var API_CONFIG_URL = "https://api.gundogdutechnologies.com/v1/seasonal/config";
  var STATIC_CALENDAR_URL = "/seasonal/calendar-data.json";
  var FX_PREF_KEY = "gnd_seasonal_fx";
  var isEn = (document.documentElement.lang || "tr").toLowerCase().startsWith("en");

  var state = {
    calendar: null,
    activeEvent: null,
    secondaryEvents: [],
    dateInfo: (global.__GND_SEASONAL_BOOT__ && global.__GND_SEASONAL_BOOT__.date) || null,
    previewMode: !!(global.__GND_SEASONAL_BOOT__ && (global.__GND_SEASONAL_BOOT__.simDate || global.__GND_SEASONAL_BOOT__.simTheme)),
    fxEnabled: document.documentElement.getAttribute("data-gnd-fx") !== "off",
    pausedForGame: false,
    rafId: 0,
    particles: [],
    canvas: null,
    ctx: null,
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
    // Dec 25..31 celebrates upcoming year (year + 1); Jan 1..2 celebrates current year!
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

  function resolveEventFromCalendar(cal, dateInfo, simTheme) {
    if (!cal || !Array.isArray(cal.events)) return { primary: null, secondary: [] };
    if (simTheme === "standard") return { primary: null, secondary: [] };
    if (simTheme) {
      var found = cal.events.find(function (e) { return e && e.id === simTheme; });
      return { primary: found || null, secondary: [] };
    }
    // Check safe bounded manual override from Studio Center (only if not expired!)
    if (!state.previewMode && cal.mode === "manual" && cal.manual_override && cal.manual_override.theme_id) {
      var ov = cal.manual_override;
      var nowMs = Date.now();
      var startOk = !ov.start_utc || Date.parse(ov.start_utc) <= nowMs;
      var endOk = ov.end_utc && Date.parse(ov.end_utc) > nowMs; // mandatory end timestamp prevents stuck manual mode!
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

  // Strictly allowlisted decorative SVG icons (zero untrusted HTML!)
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
      // Pine + crystalline snowflake
      add("path", { d: "M16 3 L16 29 M5 10 L27 22 M27 10 L5 22", stroke: "#93c5fd", "stroke-width": "2.2", "stroke-linecap": "round" });
      add("circle", { cx: "16", cy: "16", r: "3.2", fill: "#fbbf24" });
    } else if (decor === "memorial_10kasim") {
      // Dignified 09:05 remembrance emblem (infinity + clock mark)
      add("circle", { cx: "16", cy: "16", r: "12.5", stroke: "#d4d4d8", "stroke-width": "1.8" });
      add("path", { d: "M16 16 L16 9 M16 16 L21.5 16", stroke: "#ffffff", "stroke-width": "2.2", "stroke-linecap": "round" });
      add("circle", { cx: "16", cy: "16", r: "1.8", fill: "#ffffff" });
    } else if (decor === "national_29ekim" || decor === "national_30agustos" || decor === "national_19mayis" || decor === "national_23nisan" || decor === "memorial_flag") {
      // Clean Turkish crescent & 5-pointed star emblem
      add("rect", { x: "2", y: "5", width: "28", height: "22", rx: "4", fill: "#dc2626" });
      add("circle", { cx: "13.2", cy: "16", r: "5.4", fill: "#ffffff" });
      add("circle", { cx: "14.8", cy: "16", r: "4.3", fill: "#dc2626" });
      add("polygon", { points: "21,12.8 22,15 24.4,15 22.4,16.5 23.1,18.9 21,17.4 18.9,18.9 19.6,16.5 17.6,15 20,15", fill: "#ffffff" });
    } else if (decor === "ramazan_crescent" || decor === "kandil_night" || decor === "kadir_night" || decor === "eid_ramazan" || decor === "eid_kurban") {
      // Refined golden crescent & star
      add("path", { d: "M21 7.5 A9.5 9.5 0 1 0 21 24.5 A7.2 7.2 0 1 1 21 7.5 Z", fill: "#fbbf24" });
      add("polygon", { points: "23,11 24,13.4 26.6,13.4 24.5,14.9 25.3,17.3 23,15.8 20.7,17.3 21.5,14.9 19.4,13.4 22,13.4", fill: "#fde68a" });
    } else {
      // Clean corporate spark star (1 Mayıs, 24 Kasım, custom)
      add("polygon", { points: "16,3 19.5,12.5 29,16 19.5,19.5 16,29 12.5,19.5 3,16 12.5,12.5", fill: "#fbbf24" });
    }
    return svg;
  }

  function applyThemeVisuals(ev, secondaryList) {
    var root = document.documentElement;
    var existingRibbon = document.getElementById("gndSeasonRibbon");
    if (existingRibbon) existingRibbon.remove();
    var existingEmblem = document.getElementById("gndBrandEmblem");
    if (existingEmblem) existingEmblem.remove();
    stopParticles();

    if (!ev) {
      root.setAttribute("data-gnd-season", "standard");
      root.setAttribute("data-gnd-season-cat", "standard");
      root.style.removeProperty("--gnd-s-accent");
      root.style.removeProperty("--gnd-s-accent2");
      root.style.removeProperty("--gnd-s-glow");
      root.style.removeProperty("--gnd-s-border");
      root.style.removeProperty("--gnd-s-hero-bg");
      return;
    }

    root.setAttribute("data-gnd-season", ev.id);
    root.setAttribute("data-gnd-season-cat", ev.category || "seasonal");
    var pal = ev.palette || {};
    root.style.setProperty("--gnd-s-accent", sanitizeCssColor(pal.accent, "#ff8a2b"));
    root.style.setProperty("--gnd-s-accent2", sanitizeCssColor(pal.accent2, "#ffb36b"));
    root.style.setProperty("--gnd-s-glow", sanitizeCssColor(pal.glow, "rgba(255,138,43,0.20)"));
    root.style.setProperty("--gnd-s-border", sanitizeCssColor(pal.border, "rgba(255,255,255,0.20)"));
    root.style.setProperty("--gnd-s-badge-bg", sanitizeCssColor(pal.badge_bg, "rgba(255,138,43,0.20)"));
    root.style.setProperty("--gnd-s-badge-fg", sanitizeCssColor(pal.badge_fg, "#ffffff"));
    var heroUrl = sanitizeAssetUrl(ev.hero_asset);
    root.style.setProperty("--gnd-s-hero-bg", heroUrl ? ('url("' + heroUrl + '")') : "none");

    // Subtle adjacent brand emblem (never alters GND SVG logo!)
    var brandLink = document.querySelector("header .brand");
    if (brandLink) {
      var emb = document.createElement("span");
      emb.id = "gndBrandEmblem";
      emb.className = "gnd-brand-emblem";
      emb.setAttribute("aria-hidden", "true");
      emb.textContent = ev.id === "yilbasi" ? "❄" : (ev.id === "10-kasim" ? "09:05" : (ev.category === "national_holiday" ? "★" : "✦"));
      brandLink.appendChild(emb);
    }

    // Build safe Seasonal Ribbon (strictly textContent — ZERO innerHTML!)
    var mainEl = document.querySelector("main") || document.body;
    var loc = (isEn ? ev.en : ev.tr) || ev.tr || {};
    var ribbon = document.createElement("section");
    ribbon.id = "gndSeasonRibbon";
    ribbon.className = "gnd-season-ribbon";
    ribbon.setAttribute("aria-label", interpolateText(loc.name || ev.id, state.dateInfo));

    var left = document.createElement("div");
    left.className = "gnd-season-ribbon-left";
    var iconWrap = document.createElement("div");
    iconWrap.className = "gnd-season-icon-wrap";
    iconWrap.appendChild(createDecorSvg(ev.decor));
    left.appendChild(iconWrap);

    var textBox = document.createElement("div");
    textBox.className = "gnd-season-text";
    var badge = document.createElement("span");
    badge.className = "gnd-season-badge";
    badge.textContent = interpolateText(loc.badge || loc.name || ev.id, state.dateInfo);
    textBox.appendChild(badge);

    var h2 = document.createElement("h2");
    h2.className = "gnd-season-headline";
    h2.textContent = interpolateText(loc.headline || loc.name || "", state.dateInfo);
    textBox.appendChild(h2);

    var p = document.createElement("p");
    p.className = "gnd-season-msg";
    p.textContent = interpolateText(loc.message || "", state.dateInfo);
    textBox.appendChild(p);

    if (secondaryList && secondaryList.length > 0) {
      var secLoc = (isEn ? secondaryList[0].en : secondaryList[0].tr) || secondaryList[0].tr || {};
      var secP = document.createElement("p");
      secP.className = "gnd-season-secondary";
      secP.textContent = (isEn ? "Also today: " : "Bugün ayrıca: ") + interpolateText(secLoc.headline || secLoc.name || "", state.dateInfo);
      textBox.appendChild(secP);
    }

    left.appendChild(textBox);
    ribbon.appendChild(left);

    var actions = document.createElement("div");
    actions.className = "gnd-season-actions";
    if (state.previewMode) {
      var prevPill = document.createElement("span");
      prevPill.className = "gnd-season-preview-pill";
      prevPill.textContent = (isEn ? "Preview: " : "Önizleme: ") + state.dateInfo.iso;
      actions.appendChild(prevPill);
    }

    var allowFx = ev.effect && ev.effect !== "none" && ev.category !== "memorial";
    if (allowFx) {
      var fxBtn = document.createElement("button");
      fxBtn.type = "button";
      fxBtn.id = "gndSeasonalFxToggle";
      fxBtn.className = "gnd-season-fx-btn";
      fxBtn.textContent = state.fxEnabled ? (isEn ? "Pause Effects" : "Efektleri Kapat") : (isEn ? "Enable Effects" : "Efektleri Aç");
      fxBtn.addEventListener("click", function () {
        state.fxEnabled = !state.fxEnabled;
        try { localStorage.setItem(FX_PREF_KEY, state.fxEnabled ? "on" : "off"); } catch (_) {}
        document.documentElement.setAttribute("data-gnd-fx", state.fxEnabled ? "on" : "off");
        fxBtn.textContent = state.fxEnabled ? (isEn ? "Pause Effects" : "Efektleri Kapat") : (isEn ? "Enable Effects" : "Efektleri Aç");
        if (state.fxEnabled && !state.pausedForGame) startParticles(ev);
        else stopParticles();
      });
      actions.appendChild(fxBtn);
    }

    ribbon.appendChild(actions);

    // On /oyna/ pages, place compact ribbon neatly above the info card / stage without pushing ads
    var playWrap = document.querySelector(".v8-play-wrap");
    if (playWrap && playWrap.parentNode) {
      playWrap.parentNode.insertBefore(ribbon, playWrap);
    } else if (mainEl.firstChild) {
      mainEl.insertBefore(ribbon, mainEl.firstChild);
    } else {
      mainEl.appendChild(ribbon);
    }

    if (allowFx && state.fxEnabled && !state.pausedForGame) {
      startParticles(ev);
    }
  }

  function stopParticles() {
    if (state.rafId) {
      cancelAnimationFrame(state.rafId);
      state.rafId = 0;
    }
    if (state.ctx && state.canvas) {
      state.ctx.clearRect(0, 0, state.canvas.width, state.canvas.height);
    }
  }

  function startParticles(ev) {
    if (!ev || !ev.effect || ev.effect === "none" || ev.category === "memorial") return;
    if (!state.fxEnabled || state.pausedForGame || document.hidden) return;
    if (global.matchMedia && global.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    if (!state.canvas) {
      var cv = document.createElement("canvas");
      cv.id = "gndSeasonalCanvas";
      cv.setAttribute("aria-hidden", "true");
      document.body.insertBefore(cv, document.body.firstChild);
      state.canvas = cv;
      state.ctx = cv.getContext("2d");
      global.addEventListener("resize", resizeCanvas, { passive: true });
    }
    resizeCanvas();

    var isMobile = global.innerWidth < 768;
    var intensity = (state.calendar && typeof state.calendar.animation_intensity === "number") ? Math.max(0.2, Math.min(1.5, state.calendar.animation_intensity)) : 1.0;
    var baseCount = ev.effect === "snow" ? (isMobile ? 26 : 52) : (isMobile ? 14 : 28);
    var count = Math.round(baseCount * intensity);
    var w = state.canvas.width, h = state.canvas.height;
    state.particles = [];
    for (var i = 0; i < count; i++) {
      var depth = 0.4 + Math.random() * 0.9; // 3-tier parallax depth
      state.particles.push({
        x: Math.random() * w,
        y: Math.random() * h,
        r: (ev.effect === "balloons_confetti" ? (3 + Math.random() * 4) : (1.4 + depth * 2.2)),
        vy: (ev.effect === "lanterns" || ev.effect === "balloons_confetti") ? -(0.22 + depth * 0.45) : (0.35 + depth * 0.95),
        vx: (Math.random() - 0.5) * 0.45,
        phase: Math.random() * Math.PI * 2,
        alpha: 0.22 + depth * 0.42,
        colorIdx: i % 4
      });
    }

    var palettes = {
      snow: ["#ffffff", "#e0f2fe", "#bfdbfe", "#fef3c7"],
      lanterns: ["#fbbf24", "#fde68a", "#f59e0b", "#93c5fd"],
      gold_motes: ["#fbbf24", "#fde047", "#fb923c", "#fffbeb"],
      emerald_motes: ["#34d399", "#10b981", "#fbbf24", "#d1fae5"],
      crimson_motes: ["#ef4444", "#ffffff", "#fbbf24", "#fca5a5"],
      balloons_confetti: ["#ef4444", "#38bdf8", "#fbbf24", "#ffffff"],
      subtle_sparks: ["#f97316", "#fbbf24", "#fed7aa", "#ffffff"]
    };
    var cols = palettes[ev.effect] || palettes.subtle_sparks;
    var lastT = performance.now();

    function frame(now) {
      if (!state.fxEnabled || state.pausedForGame || document.hidden) {
        state.rafId = 0;
        return;
      }
      var dt = Math.min(0.05, (now - lastT) / 1000);
      lastT = now;
      var ctx = state.ctx;
      var cw = state.canvas.width, ch = state.canvas.height;
      ctx.clearRect(0, 0, cw, ch);
      for (var i = 0; i < state.particles.length; i++) {
        var pt = state.particles[i];
        pt.phase += dt * 1.4;
        pt.x += (pt.vx + Math.sin(pt.phase) * 0.38) * 60 * dt;
        pt.y += pt.vy * 60 * dt;
        if (pt.vy > 0 && pt.y > ch + 10) { pt.y = -10; pt.x = Math.random() * cw; }
        if (pt.vy < 0 && pt.y < -14) { pt.y = ch + 14; pt.x = Math.random() * cw; }
        if (pt.x < -12) pt.x = cw + 12;
        if (pt.x > cw + 12) pt.x = -12;

        ctx.globalAlpha = pt.alpha;
        ctx.fillStyle = cols[pt.colorIdx];
        ctx.beginPath();
        if (ev.effect === "balloons_confetti" && pt.colorIdx % 2 === 0) {
          ctx.ellipse(pt.x, pt.y, pt.r * 0.9, pt.r * 1.25, 0, 0, Math.PI * 2);
        } else {
          ctx.arc(pt.x, pt.y, pt.r, 0, Math.PI * 2);
        }
        ctx.fill();
      }
      ctx.globalAlpha = 1;
      state.rafId = requestAnimationFrame(frame);
    }
    stopParticles();
    state.rafId = requestAnimationFrame(frame);
  }

  function resizeCanvas() {
    if (!state.canvas) return;
    state.canvas.width = global.innerWidth;
    state.canvas.height = global.innerHeight;
  }

  function bindGameFocusPause() {
    var ifr = document.getElementById("v8Frame");
    if (!ifr) return;
    // Automatically pause decorative particles while player focuses/plays a game iframe!
    ifr.addEventListener("load", function () {
      state.pausedForGame = true;
      stopParticles();
    });
    global.addEventListener("blur", function () {
      if (document.activeElement === ifr) {
        state.pausedForGame = true;
        stopParticles();
      }
    });
  }

  function refreshActiveTheme() {
    var boot = global.__GND_SEASONAL_BOOT__ || {};
    state.dateInfo = getIstanbulDate(boot.simDate);
    var res = resolveEventFromCalendar(state.calendar, state.dateInfo, boot.simTheme);
    var prevId = state.activeEvent ? state.activeEvent.id : "standard";
    var nextId = res.primary ? res.primary.id : "standard";
    state.activeEvent = res.primary;
    state.secondaryEvents = res.secondary;
    if (prevId !== nextId || !document.getElementById("gndSeasonRibbon")) {
      applyThemeVisuals(res.primary, res.secondary);
    }
  }

  async function init() {
    // 1. Load static Cloudflare calendar first (100% A32-independent!)
    try {
      var r = await fetch(STATIC_CALENDAR_URL, { cache: "no-cache" });
      if (r.ok) {
        state.calendar = await r.json();
        state.configSource = "cloudflare_static";
      }
    } catch (_) {}

    refreshActiveTheme();
    bindGameFocusPause();

    // 2. Optionally check Studio Center override on A32 (non-blocking 2.5s timeout; skipped in date simulation)
    if (!state.previewMode) {
      try {
        var ac = new AbortController();
        var t = setTimeout(function () { ac.abort(); }, 2500);
        var r2 = await fetch(API_CONFIG_URL, { signal: ac.signal, cache: "no-store" });
        clearTimeout(t);
        if (r2.ok) {
          var liveCfg = await r2.json();
          if (liveCfg && Array.isArray(liveCfg.events) && liveCfg.events.length > 0) {
            state.calendar = liveCfg;
            state.configSource = "studio_center_live";
            refreshActiveTheme();
          }
        }
      } catch (_) {
        // Silent graceful fallback to Cloudflare static calendar!
      }
    }

    // 3. Pause on tab hidden; re-check Europe/Istanbul midnight transitions every 60s
    document.addEventListener("visibilitychange", function () {
      if (document.hidden) stopParticles();
      else if (state.activeEvent && state.fxEnabled && !state.pausedForGame) startParticles(state.activeEvent);
    });
    setInterval(function () {
      if (!state.previewMode) refreshActiveTheme();
    }, 60000);
  }

  global.GNDSeasonal = {
    getState: function () {
      return {
        date: state.dateInfo,
        activeId: state.activeEvent ? state.activeEvent.id : "standard",
        category: state.activeEvent ? state.activeEvent.category : "standard",
        secondaryIds: state.secondaryEvents.map(function (e) { return e.id; }),
        fxEnabled: state.fxEnabled,
        pausedForGame: state.pausedForGame,
        previewMode: state.previewMode,
        configSource: state.configSource
      };
    },
    simulate: function (isoDate, forcedTheme) {
      global.__GND_SEASONAL_BOOT__ = { simDate: isoDate || null, simTheme: forcedTheme || null };
      state.previewMode = !!(isoDate || forcedTheme);
      refreshActiveTheme();
      return global.GNDSeasonal.getState();
    }
  };

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
  else init();
})(window);
