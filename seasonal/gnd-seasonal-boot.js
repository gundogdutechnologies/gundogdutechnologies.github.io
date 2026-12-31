/* Gündoğdu Technologies — GND Dynamic Seasonal Theme System V1.0 (Zero-FOUC Boot) */
(function (global) {
  "use strict";

  var PRIORITY = { memorial: 100, national_holiday: 80, religious_holiday: 70, special_day: 50, seasonal: 30, standard: 0 };

  // Compact verified core schedule (Europe/Istanbul, Diyanet 2026-2027 verified + fixed annual)
  var CORE_EVENTS = [
    { id: "10-kasim", cat: "memorial", p: 100, type: "fixed", s: "11-10", e: "11-10", pal: ["#d4d4d8", "#94a3b8", "rgba(212,212,216,0.10)", "rgba(212,212,216,0.26)"], hero: "" },
    { id: "18-mart", cat: "memorial", p: 100, type: "fixed", s: "03-18", e: "03-18", pal: ["#dc2626", "#e2e8f0", "rgba(220,38,38,0.16)", "rgba(226,232,240,0.28)"], hero: "/seasonal/assets/cumhuriyet-hero.webp" },
    { id: "15-temmuz", cat: "memorial", p: 100, type: "fixed", s: "07-15", e: "07-15", pal: ["#dc2626", "#e2e8f0", "rgba(220,38,38,0.16)", "rgba(226,232,240,0.28)"], hero: "/seasonal/assets/cumhuriyet-hero.webp" },
    { id: "29-ekim", cat: "national_holiday", p: 80, type: "fixed", s: "10-26", e: "10-29", pal: ["#e11d48", "#fbbf24", "rgba(225,29,72,0.26)", "rgba(251,113,133,0.40)"], hero: "/seasonal/assets/cumhuriyet-hero.webp" },
    { id: "30-agustos", cat: "national_holiday", p: 80, type: "fixed", s: "08-27", e: "08-30", pal: ["#dc2626", "#fbbf24", "rgba(220,38,38,0.24)", "rgba(248,113,113,0.38)"], hero: "/seasonal/assets/cumhuriyet-hero.webp" },
    { id: "19-mayis", cat: "national_holiday", p: 80, type: "fixed", s: "05-16", e: "05-19", pal: ["#ef4444", "#f8fafc", "rgba(239,68,68,0.24)", "rgba(248,113,113,0.38)"], hero: "/seasonal/assets/cumhuriyet-hero.webp" },
    { id: "23-nisan", cat: "national_holiday", p: 80, type: "fixed", s: "04-20", e: "04-23", pal: ["#ef4444", "#38bdf8", "rgba(239,68,68,0.22)", "rgba(248,113,113,0.36)"], hero: "/seasonal/assets/cumhuriyet-hero.webp" },
    { id: "ramazan-bayrami", cat: "religious_holiday", p: 70, type: "win", w: [["2026-03-17", "2026-03-22"], ["2027-03-06", "2027-03-11"]], pal: ["#fbbf24", "#fb923c", "rgba(251,191,36,0.26)", "rgba(253,224,71,0.36)"], hero: "/seasonal/assets/ramazan-hero.webp" },
    { id: "kurban-bayrami", cat: "religious_holiday", p: 70, type: "win", w: [["2026-05-24", "2026-05-30"], ["2027-05-13", "2027-05-19"]], pal: ["#10b981", "#fbbf24", "rgba(16,185,129,0.24)", "rgba(52,211,153,0.34)"], hero: "/seasonal/assets/ramazan-hero.webp" },
    { id: "kadir-gecesi", cat: "special_day", p: 55, type: "win", w: [["2026-03-16", "2026-03-16"], ["2027-03-05", "2027-03-05"]], pal: ["#fde047", "#818cf8", "rgba(253,224,71,0.24)", "rgba(253,224,71,0.36)"], hero: "/seasonal/assets/ramazan-hero.webp" },
    { id: "1-mayis", cat: "special_day", p: 50, type: "fixed", s: "05-01", e: "05-01", pal: ["#f97316", "#fbbf24", "rgba(249,115,22,0.20)", "rgba(251,146,60,0.34)"], hero: "" },
    { id: "24-kasim", cat: "special_day", p: 50, type: "fixed", s: "11-24", e: "11-24", pal: ["#f59e0b", "#38bdf8", "rgba(245,158,11,0.20)", "rgba(251,191,36,0.34)"], hero: "" },
    { id: "regaip-kandili", cat: "special_day", p: 50, type: "win", w: [["2026-12-10", "2026-12-10"], ["2027-12-02", "2027-12-02"]], pal: ["#fbbf24", "#a78bfa", "rgba(251,191,36,0.20)", "rgba(251,191,36,0.30)"], hero: "/seasonal/assets/ramazan-hero.webp" },
    { id: "mirac-kandili", cat: "special_day", p: 50, type: "win", w: [["2026-01-15", "2026-01-15"], ["2027-01-04", "2027-01-04"], ["2027-12-24", "2027-12-24"]], pal: ["#60a5fa", "#fbbf24", "rgba(96,165,250,0.22)", "rgba(147,197,253,0.30)"], hero: "/seasonal/assets/ramazan-hero.webp" },
    { id: "berat-kandili", cat: "special_day", p: 50, type: "win", w: [["2026-02-02", "2026-02-02"], ["2027-01-22", "2027-01-22"]], pal: ["#fbbf24", "#93c5fd", "rgba(251,191,36,0.20)", "rgba(253,224,71,0.30)"], hero: "/seasonal/assets/ramazan-hero.webp" },
    { id: "mevlid-kandili", cat: "special_day", p: 50, type: "win", w: [["2026-08-24", "2026-08-24"], ["2027-08-13", "2027-08-13"]], pal: ["#34d399", "#fbbf24", "rgba(52,211,153,0.20)", "rgba(52,211,153,0.32)"], hero: "/seasonal/assets/ramazan-hero.webp" },
    { id: "hicri-yilbasi", cat: "special_day", p: 50, type: "win", w: [["2026-06-16", "2026-06-16"], ["2027-06-06", "2027-06-06"]], pal: ["#f59e0b", "#38bdf8", "rgba(245,158,11,0.20)", "rgba(251,191,36,0.30)"], hero: "/seasonal/assets/ramazan-hero.webp" },
    { id: "asure-gunu", cat: "special_day", p: 50, type: "win", w: [["2026-06-25", "2026-06-25"], ["2027-06-15", "2027-06-15"]], pal: ["#fb923c", "#fbbf24", "rgba(251,146,60,0.20)", "rgba(251,146,60,0.32)"], hero: "" },
    { id: "yilbasi", cat: "seasonal", p: 30, type: "fixed", s: "12-25", e: "01-02", pal: ["#60a5fa", "#fbbf24", "rgba(96,165,250,0.24)", "rgba(147,197,253,0.34)"], hero: "/seasonal/assets/yilbasi-hero.webp" },
    { id: "ramazan", cat: "seasonal", p: 30, type: "win", w: [["2026-02-19", "2026-03-16"], ["2027-02-08", "2027-03-05"]], pal: ["#f59e0b", "#fde68a", "rgba(245,158,11,0.22)", "rgba(251,191,36,0.32)"], hero: "/seasonal/assets/ramazan-hero.webp" }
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
    if (startMmdd <= endMmdd) return mmdd >= startMmdd && mmdd <= endMmdd;
    // Cross-year range (e.g., 12-25 -> 01-02)
    return mmdd >= startMmdd || mmdd <= endMmdd;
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

    var fxOff = false;
    try { fxOff = localStorage.getItem("gnd_seasonal_fx") === "off"; } catch (_) {}
    if (fxOff || (global.matchMedia && global.matchMedia("(prefers-reduced-motion: reduce)").matches)) {
      root.setAttribute("data-gnd-fx", "off");
    }

    if (resolved.primary) {
      var pal = resolved.primary.pal;
      root.style.setProperty("--gnd-s-accent", pal[0]);
      root.style.setProperty("--gnd-s-accent2", pal[1]);
      root.style.setProperty("--gnd-s-glow", pal[2]);
      root.style.setProperty("--gnd-s-border", pal[3]);
      if (resolved.primary.hero) {
        root.style.setProperty("--gnd-s-hero-bg", 'url("' + resolved.primary.hero + '")');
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
