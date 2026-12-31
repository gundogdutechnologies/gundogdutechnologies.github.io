/* Gündoğdu Technologies — GND Dynamic Seasonal Theme System V1.1 (Zero-FOUC Boot) */
/* 100% Automatic Visual Management — zero visitor-facing controls */
(function (global) {
  "use strict";

  var PRIORITY = { memorial: 100, national_holiday: 80, religious_holiday: 70, special_day: 50, seasonal: 30, standard: 0 };

  var CORE_EVENTS = [
    { id: "10-kasim", cat: "memorial", p: 100, type: "fixed", s: "11-10", e: "11-10",
      pal: ["#d4d4d8", "#a1a1aa", "rgba(212,212,216,0.12)", "rgba(212,212,216,0.28)", "rgba(12,13,16,0.94)", "linear-gradient(110deg,#ffffff,#d4d4d8)", "linear-gradient(135deg,#e4e4e7,#a1a1aa)", "#09090b"],
      hero: "/seasonal/assets/10-kasim-hero.webp" },
    { id: "18-mart", cat: "memorial", p: 100, type: "fixed", s: "03-18", e: "03-18",
      pal: ["#dc2626", "#e2e8f0", "rgba(220,38,38,0.22)", "rgba(248,113,113,0.34)", "rgba(18,10,14,0.92)", "linear-gradient(110deg,#fecaca,#f8fafc)", "linear-gradient(135deg,#dc2626,#991b1b)", "#ffffff"],
      hero: "/seasonal/assets/18-mart-hero.webp" },
    { id: "15-temmuz", cat: "memorial", p: 100, type: "fixed", s: "07-15", e: "07-15",
      pal: ["#dc2626", "#e2e8f0", "rgba(220,38,38,0.22)", "rgba(248,113,113,0.34)", "rgba(18,10,14,0.92)", "linear-gradient(110deg,#fecaca,#f8fafc)", "linear-gradient(135deg,#dc2626,#991b1b)", "#ffffff"],
      hero: "/seasonal/assets/15-temmuz-hero.webp" },
    { id: "29-ekim", cat: "national_holiday", p: 80, type: "fixed", s: "10-26", e: "10-29",
      pal: ["#e11d48", "#fbbf24", "rgba(225,29,72,0.28)", "rgba(251,113,133,0.44)", "rgba(24,8,14,0.90)", "linear-gradient(110deg,#ffffff,#fda4af,#fbbf24)", "linear-gradient(135deg,#e11d48,#be123c)", "#ffffff"],
      hero: "/seasonal/assets/cumhuriyet-hero.webp" },
    { id: "30-agustos", cat: "national_holiday", p: 80, type: "fixed", s: "08-27", e: "08-30",
      pal: ["#dc2626", "#fbbf24", "rgba(220,38,38,0.26)", "rgba(248,113,113,0.42)", "rgba(22,8,12,0.90)", "linear-gradient(110deg,#ffffff,#fca5a5,#fbbf24)", "linear-gradient(135deg,#dc2626,#b91c1c)", "#ffffff"],
      hero: "/seasonal/assets/30-agustos-hero.webp" },
    { id: "19-mayis", cat: "national_holiday", p: 80, type: "fixed", s: "05-16", e: "05-19",
      pal: ["#ef4444", "#f8fafc", "rgba(239,68,68,0.26)", "rgba(248,113,113,0.42)", "rgba(20,10,16,0.90)", "linear-gradient(110deg,#ffffff,#fca5a5,#f8fafc)", "linear-gradient(135deg,#ef4444,#dc2626)", "#ffffff"],
      hero: "/seasonal/assets/19-mayis-hero.webp" },
    { id: "23-nisan", cat: "national_holiday", p: 80, type: "fixed", s: "04-20", e: "04-23",
      pal: ["#ef4444", "#38bdf8", "rgba(56,189,248,0.24)", "rgba(248,113,113,0.40)", "rgba(12,18,32,0.90)", "linear-gradient(110deg,#fca5a5,#ffffff,#7dd3fc)", "linear-gradient(135deg,#ef4444,#f97316)", "#ffffff"],
      hero: "/seasonal/assets/23-nisan-hero.webp" },
    { id: "ramazan-bayrami", cat: "religious_holiday", p: 70, type: "win", w: [["2026-03-17", "2026-03-22"], ["2027-03-06", "2027-03-11"]],
      pal: ["#fbbf24", "#fde68a", "rgba(251,191,36,0.28)", "rgba(253,224,71,0.42)", "rgba(18,14,10,0.90)", "linear-gradient(110deg,#fef3c7,#fbbf24,#f59e0b)", "linear-gradient(135deg,#f59e0b,#fbbf24)", "#0b0f19"],
      hero: "/seasonal/assets/ramazan-bayrami-hero.webp" },
    { id: "kurban-bayrami", cat: "religious_holiday", p: 70, type: "win", w: [["2026-05-24", "2026-05-30"], ["2027-05-13", "2027-05-19"]],
      pal: ["#10b981", "#fbbf24", "rgba(16,185,129,0.26)", "rgba(52,211,153,0.40)", "rgba(7,22,18,0.90)", "linear-gradient(110deg,#a7f3d0,#34d399,#fde68a)", "linear-gradient(135deg,#10b981,#059669)", "#041a13"],
      hero: "/seasonal/assets/kurban-bayrami-hero.webp" },
    { id: "kadir-gecesi", cat: "special_day", p: 55, type: "win", w: [["2026-03-16", "2026-03-16"], ["2027-03-05", "2027-03-05"]],
      pal: ["#fde047", "#818cf8", "rgba(129,140,248,0.28)", "rgba(253,224,71,0.40)", "rgba(10,12,30,0.92)", "linear-gradient(110deg,#fef08a,#c7d2fe,#fde047)", "linear-gradient(135deg,#eab308,#fde047)", "#0b1026"],
      hero: "/seasonal/assets/kadir-gecesi-hero.webp" },
    { id: "1-mayis", cat: "special_day", p: 50, type: "fixed", s: "05-01", e: "05-01",
      pal: ["#f59e0b", "#38bdf8", "rgba(245,158,11,0.22)", "rgba(251,191,36,0.36)", "rgba(14,17,24,0.90)", "linear-gradient(110deg,#fde68a,#f59e0b,#7dd3fc)", "linear-gradient(135deg,#f59e0b,#d97706)", "#0b0f19"],
      hero: "/seasonal/assets/1-mayis-hero.webp" },
    { id: "24-kasim", cat: "special_day", p: 50, type: "fixed", s: "11-24", e: "11-24",
      pal: ["#f59e0b", "#60a5fa", "rgba(96,165,250,0.24)", "rgba(251,191,36,0.38)", "rgba(11,17,30,0.90)", "linear-gradient(110deg,#fde68a,#93c5fd,#f59e0b)", "linear-gradient(135deg,#f59e0b,#fbbf24)", "#0b1224"],
      hero: "/seasonal/assets/24-kasim-hero.webp" },
    { id: "regaip-kandili", cat: "special_day", p: 50, type: "win", w: [["2026-12-10", "2026-12-10"], ["2027-12-02", "2027-12-02"]],
      pal: ["#fbbf24", "#a78bfa", "rgba(167,139,250,0.24)", "rgba(251,191,36,0.36)", "rgba(16,11,28,0.92)", "linear-gradient(110deg,#fde68a,#c4b5fd,#fbbf24)", "linear-gradient(135deg,#d97706,#fbbf24)", "#120c21"],
      hero: "/seasonal/assets/regaip-kandili-hero.webp" },
    { id: "mirac-kandili", cat: "special_day", p: 50, type: "win", w: [["2026-01-15", "2026-01-15"], ["2027-01-04", "2027-01-04"], ["2027-12-24", "2027-12-24"]],
      pal: ["#60a5fa", "#fbbf24", "rgba(96,165,250,0.26)", "rgba(147,197,253,0.38)", "rgba(8,14,32,0.92)", "linear-gradient(110deg,#bfdbfe,#fde68a,#60a5fa)", "linear-gradient(135deg,#3b82f6,#60a5fa)", "#071024"],
      hero: "/seasonal/assets/mirac-kandili-hero.webp" },
    { id: "berat-kandili", cat: "special_day", p: 50, type: "win", w: [["2026-02-02", "2026-02-02"], ["2027-01-22", "2027-01-22"]],
      pal: ["#fde68a", "#93c5fd", "rgba(147,197,253,0.24)", "rgba(253,230,138,0.36)", "rgba(10,16,28,0.92)", "linear-gradient(110deg,#fef9c3,#bfdbfe,#fde68a)", "linear-gradient(135deg,#f59e0b,#fde68a)", "#0a1222"],
      hero: "/seasonal/assets/berat-kandili-hero.webp" },
    { id: "mevlid-kandili", cat: "special_day", p: 50, type: "win", w: [["2026-08-24", "2026-08-24"], ["2027-08-13", "2027-08-13"]],
      pal: ["#34d399", "#fbbf24", "rgba(52,211,153,0.24)", "rgba(52,211,153,0.38)", "rgba(7,20,18,0.92)", "linear-gradient(110deg,#a7f3d0,#fde68a,#34d399)", "linear-gradient(135deg,#10b981,#34d399)", "#051a14"],
      hero: "/seasonal/assets/mevlid-kandili-hero.webp" },
    { id: "hicri-yilbasi", cat: "special_day", p: 50, type: "win", w: [["2026-06-16", "2026-06-16"], ["2027-06-06", "2027-06-06"]],
      pal: ["#f59e0b", "#38bdf8", "rgba(245,158,11,0.24)", "rgba(251,191,36,0.38)", "rgba(10,15,28,0.92)", "linear-gradient(110deg,#fde68a,#7dd3fc,#f59e0b)", "linear-gradient(135deg,#f59e0b,#fbbf24)", "#0a1020"],
      hero: "/seasonal/assets/hicri-yilbasi-hero.webp" },
    { id: "asure-gunu", cat: "special_day", p: 50, type: "win", w: [["2026-06-25", "2026-06-25"], ["2027-06-15", "2027-06-15"]],
      pal: ["#fb923c", "#fde68a", "rgba(251,146,60,0.22)", "rgba(253,186,116,0.36)", "rgba(20,13,10,0.92)", "linear-gradient(110deg,#fed7aa,#fde68a,#fb923c)", "linear-gradient(135deg,#ea580c,#f59e0b)", "#ffffff"],
      hero: "/seasonal/assets/asure-gunu-hero.webp" },
    { id: "yilbasi", cat: "seasonal", p: 30, type: "fixed", s: "12-25", e: "01-02",
      pal: ["#7dd3fc", "#fbbf24", "rgba(56,189,248,0.28)", "rgba(186,230,253,0.42)", "rgba(7,16,36,0.90)", "linear-gradient(110deg,#e0f2fe 0%,#fde68a 52%,#7dd3fc 100%)", "linear-gradient(135deg,#f59e0b 0%,#fbbf24 55%,#fde68a 100%)", "#071024"],
      hero: "/seasonal/assets/yilbasi-hero-v11.webp" },
    { id: "ramazan", cat: "seasonal", p: 30, type: "win", w: [["2026-02-19", "2026-03-16"], ["2027-02-08", "2027-03-05"]],
      pal: ["#f59e0b", "#fde68a", "rgba(245,158,11,0.26)", "rgba(251,191,36,0.40)", "rgba(11,13,26,0.92)", "linear-gradient(110deg,#fef3c7,#fbbf24,#f59e0b)", "linear-gradient(135deg,#d97706,#fbbf24)", "#0b0f1c"],
      hero: "/seasonal/assets/ramazan-hero.webp" }
  ];

  function getIstanbulDate(overrideIso) {
    if (overrideIso && /^\d{4}-\d{2}-\d{2}$/.test(overrideIso)) {
      var parts = overrideIso.split("-");
      return { iso: overrideIso, year: parseInt(parts[0], 10), month: parseInt(parts[1], 10), day: parseInt(parts[2], 10), mmdd: parts[1] + "-" + parts[2] };
    }
    try {
      var fmt = new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Istanbul", year: "numeric", month: "2-digit", day: "2-digit" });
      var iso = fmt.format(new Date());
      var p = iso.split("-");
      return { iso: iso, year: parseInt(p[0], 10), month: parseInt(p[1], 10), day: parseInt(p[2], 10), mmdd: p[1] + "-" + p[2] };
    } catch (_) {
      var d = new Date(Date.now() + 3 * 3600 * 1000);
      var y = d.getUTCFullYear();
      var m = String(d.getUTCMonth() + 1).padStart(2, "0");
      var dd = String(d.getUTCDate()).padStart(2, "0");
      return { iso: y + "-" + m + "-" + dd, year: y, month: d.getUTCMonth() + 1, day: d.getUTCDate(), mmdd: m + "-" + dd };
    }
  }

  function matchesFixed(mmdd, startMmdd, endMmdd) {
    return startMmdd <= endMmdd ? (mmdd >= startMmdd && mmdd <= endMmdd) : (mmdd >= startMmdd || mmdd <= endMmdd);
  }

  function resolveCore(dateObj, forcedId) {
    if (forcedId === "standard") return { primary: null, secondary: [] };
    if (forcedId) {
      for (var k = 0; k < CORE_EVENTS.length; k++) {
        if (CORE_EVENTS[k].id === forcedId) return { primary: CORE_EVENTS[k], secondary: [] };
      }
    }
    var hits = [];
    for (var i = 0; i < CORE_EVENTS.length; i++) {
      var ev = CORE_EVENTS[i];
      var ok = false;
      if (ev.type === "fixed") {
        ok = matchesFixed(dateObj.mmdd, ev.s, ev.e);
      } else if (ev.w) {
        for (var j = 0; j < ev.w.length; j++) {
          if (dateObj.iso >= ev.w[j][0] && dateObj.iso <= ev.w[j][1]) { ok = true; break; }
        }
      }
      if (ok) hits.push(ev);
    }
    hits.sort(function (a, b) { return (b.p || PRIORITY[b.cat] || 0) - (a.p || PRIORITY[a.cat] || 0); });
    return { primary: hits[0] || null, secondary: hits.slice(1) };
  }

  try {
    // Clean up legacy V1.0 visitor FX preference if present
    try { localStorage.removeItem("gnd_seasonal_fx"); } catch (_) {}

    var params = new URLSearchParams(global.location.search || "");
    var simDate = params.get("gnd_date");
    var simTheme = params.get("gnd_theme");
    var dateInfo = getIstanbulDate(simDate);
    var resolved = resolveCore(dateInfo, simTheme);
    var root = document.documentElement;
    var activeId = resolved.primary ? resolved.primary.id : "standard";
    root.setAttribute("data-gnd-season", activeId);
    root.setAttribute("data-gnd-season-cat", resolved.primary ? resolved.primary.cat : "standard");
    if (simDate || simTheme) root.setAttribute("data-gnd-season-preview", "1");

    if (global.matchMedia && global.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      root.setAttribute("data-gnd-motion", "reduced");
    }

    if (resolved.primary) {
      var pal = resolved.primary.pal;
      root.style.setProperty("--gnd-s-accent", pal[0]);
      root.style.setProperty("--gnd-s-accent2", pal[1]);
      root.style.setProperty("--gnd-s-glow", pal[2]);
      root.style.setProperty("--gnd-s-border", pal[3]);
      root.style.setProperty("--gnd-s-header-bg", pal[4]);
      root.style.setProperty("--gnd-s-hero-grad", pal[5]);
      root.style.setProperty("--gnd-s-cta-bg", pal[6]);
      root.style.setProperty("--gnd-s-cta-fg", pal[7]);
      if (resolved.primary.hero) {
        root.style.setProperty("--gnd-s-hero-bg", 'url("' + resolved.primary.hero + '?v=1.1")');
      }
    }

    global.__GND_SEASONAL_BOOT__ = {
      date: dateInfo,
      simDate: simDate || null,
      simTheme: simTheme || null,
      activeId: activeId,
      category: resolved.primary ? resolved.primary.cat : "standard",
      secondaryIds: resolved.secondary.map(function (x) { return x.id; })
    };
  } catch (_) {
    document.documentElement.setAttribute("data-gnd-season", "standard");
  }
})(window);
