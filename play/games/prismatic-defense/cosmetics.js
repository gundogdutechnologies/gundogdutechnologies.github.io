(() => {
  "use strict";

  const LEGACY_THEME_MAP = {
    ice: "neon_void",
    violet: "nebula",
    amber: "solaris"
  };

  const THEMES = {
    neon_void: {
      id: "neon_void",
      name: ["Neon Void", "Neon Void"],
      desc: ["Klasik camgöbeği ve derin uzay atmosferi", "Classic cyan & deep-space energy atmosphere"],
      accent: "#00F0FF",
      tint: "0,240,255",
      unlock: null,
      stages: [
        { bgTop: [8, 22, 48], bgMid: [6, 14, 34], bgBot: [5, 11, 26], grid: [0, 232, 255, 0.085], cloudA: [0, 210, 255], cloudB: [42, 118, 245], rift: [80, 220, 255], vig: [2, 6, 16, 0.22] },
        { bgTop: [14, 18, 52], bgMid: [10, 12, 36], bgBot: [7, 9, 25], grid: [98, 168, 255, 0.095], cloudA: [64, 140, 255], cloudB: [138, 68, 240], rift: [145, 115, 255], vig: [4, 5, 18, 0.30] },
        { bgTop: [24, 12, 46], bgMid: [15, 9, 32], bgBot: [10, 7, 22], grid: [176, 108, 255, 0.105], cloudA: [148, 58, 232], cloudB: [196, 48, 168], rift: [215, 90, 255], vig: [8, 3, 18, 0.38] },
        { bgTop: [36, 11, 34], bgMid: [22, 8, 26], bgBot: [14, 6, 19], grid: [232, 74, 136, 0.11], cloudA: [195, 36, 98], cloudB: [128, 30, 152], rift: [255, 76, 128], vig: [14, 2, 12, 0.46] },
        { bgTop: [28, 8, 26], bgMid: [16, 6, 20], bgBot: [10, 5, 15], grid: [216, 58, 108, 0.115], cloudA: [165, 24, 72], cloudB: [96, 20, 122], rift: [255, 68, 112], vig: [10, 1, 10, 0.54] },
        { bgTop: [42, 8, 24], bgMid: [22, 6, 22], bgBot: [13, 5, 17], grid: [255, 72, 112, 0.125], cloudA: [218, 34, 74], cloudB: [140, 28, 165], rift: [255, 92, 134], vig: [14, 1, 9, 0.58] }
      ]
    },
    nebula: {
      id: "nebula",
      name: ["Nebula", "Nebula"],
      desc: ["Mor kozmik enerji bulutsusu", "Cosmic violet nebula atmosphere"],
      accent: "#DDA8FF",
      tint: "221,168,255",
      unlock: null,
      stages: [
        { bgTop: [24, 14, 52], bgMid: [15, 9, 34], bgBot: [10, 7, 24], grid: [195, 135, 255, 0.085], cloudA: [165, 88, 255], cloudB: [88, 120, 245], rift: [204, 145, 255], vig: [6, 3, 18, 0.24] },
        { bgTop: [32, 14, 58], bgMid: [19, 9, 38], bgBot: [12, 7, 26], grid: [214, 115, 255, 0.095], cloudA: [188, 72, 245], cloudB: [130, 58, 220], rift: [225, 118, 255], vig: [8, 3, 20, 0.32] },
        { bgTop: [38, 12, 52], bgMid: [22, 8, 34], bgBot: [13, 6, 22], grid: [232, 92, 228, 0.105], cloudA: [210, 54, 198], cloudB: [122, 34, 190], rift: [248, 102, 228], vig: [10, 2, 18, 0.40] },
        { bgTop: [46, 11, 40], bgMid: [26, 7, 28], bgBot: [15, 5, 20], grid: [244, 76, 168, 0.112], cloudA: [222, 42, 136], cloudB: [136, 26, 168], rift: [255, 86, 174], vig: [14, 2, 14, 0.48] },
        { bgTop: [34, 7, 30], bgMid: [19, 5, 22], bgBot: [11, 4, 16], grid: [236, 62, 140, 0.118], cloudA: [185, 28, 108], cloudB: [110, 20, 142], rift: [255, 78, 148], vig: [12, 1, 12, 0.54] },
        { bgTop: [50, 9, 34], bgMid: [26, 6, 24], bgBot: [14, 4, 18], grid: [255, 76, 152, 0.125], cloudA: [235, 38, 118], cloudB: [156, 30, 196], rift: [255, 98, 178], vig: [16, 1, 12, 0.58] }
      ]
    },
    solaris: {
      id: "solaris",
      name: ["Solaris", "Solaris"],
      desc: ["Altın güneş enerjisi ve kor fırtınası", "Golden solar energy & ember storm"],
      accent: "#FFD479",
      tint: "255,212,121",
      unlock: { type: "wave", value: 3, label: ["Dalga 3'e ulaş", "Reach Wave 3"] },
      stages: [
        { bgTop: [38, 24, 12], bgMid: [22, 14, 9], bgBot: [14, 9, 7], grid: [255, 198, 92, 0.085], cloudA: [248, 168, 56], cloudB: [196, 102, 42], rift: [255, 206, 112], vig: [12, 6, 2, 0.24] },
        { bgTop: [44, 22, 14], bgMid: [26, 13, 10], bgBot: [16, 8, 8], grid: [255, 168, 76, 0.095], cloudA: [245, 134, 46], cloudB: [188, 68, 48], rift: [255, 172, 92], vig: [14, 5, 3, 0.32] },
        { bgTop: [46, 18, 16], bgMid: [26, 10, 12], bgBot: [16, 7, 9], grid: [248, 130, 68, 0.105], cloudA: [232, 92, 44], cloudB: [166, 44, 68], rift: [255, 132, 78], vig: [15, 4, 4, 0.40] },
        { bgTop: [48, 13, 18], bgMid: [28, 8, 13], bgBot: [16, 5, 10], grid: [246, 94, 66, 0.112], cloudA: [224, 62, 44], cloudB: [154, 28, 72], rift: [255, 104, 72], vig: [16, 3, 5, 0.48] },
        { bgTop: [34, 9, 14], bgMid: [20, 6, 11], bgBot: [12, 4, 8], grid: [238, 78, 58, 0.118], cloudA: [192, 44, 38], cloudB: [124, 22, 62], rift: [255, 92, 68], vig: [14, 2, 4, 0.54] },
        { bgTop: [52, 11, 16], bgMid: [28, 6, 12], bgBot: [15, 4, 9], grid: [255, 92, 64, 0.125], cloudA: [242, 58, 42], cloudB: [176, 32, 82], rift: [255, 124, 76], vig: [16, 2, 4, 0.58] }
      ]
    },
    cryo: {
      id: "cryo",
      name: ["Cryo", "Cryo"],
      desc: ["Buz kristali ve kutup fırtınası", "Glacial ice crystal & boreal storm"],
      accent: "#9EF2FF",
      tint: "158,242,255",
      unlock: { type: "reflections", value: 30, label: ["30 lazer yansıt", "Reflect 30 lasers"] },
      stages: [
        { bgTop: [10, 32, 52], bgMid: [7, 20, 38], bgBot: [5, 13, 28], grid: [145, 238, 255, 0.088], cloudA: [108, 226, 255], cloudB: [62, 152, 238], rift: [174, 245, 255], vig: [3, 9, 18, 0.22] },
        { bgTop: [12, 26, 54], bgMid: [8, 16, 38], bgBot: [6, 11, 27], grid: [126, 212, 255, 0.095], cloudA: [84, 194, 255], cloudB: [94, 118, 238], rift: [152, 216, 255], vig: [4, 7, 19, 0.30] },
        { bgTop: [18, 20, 50], bgMid: [12, 13, 34], bgBot: [8, 9, 24], grid: [142, 168, 255, 0.105], cloudA: [98, 136, 245], cloudB: [138, 86, 228], rift: [172, 186, 255], vig: [6, 5, 18, 0.38] },
        { bgTop: [26, 16, 44], bgMid: [16, 10, 30], bgBot: [10, 7, 21], grid: [182, 118, 232, 0.112], cloudA: [138, 78, 212], cloudB: [178, 56, 138], rift: [212, 146, 255], vig: [10, 4, 16, 0.46] },
        { bgTop: [22, 11, 34], bgMid: [13, 8, 24], bgBot: [8, 5, 17], grid: [198, 94, 186, 0.118], cloudA: [142, 48, 168], cloudB: [168, 42, 102], rift: [228, 118, 212], vig: [9, 2, 14, 0.54] },
        { bgTop: [34, 12, 36], bgMid: [18, 8, 26], bgBot: [11, 5, 18], grid: [224, 96, 176, 0.125], cloudA: [172, 48, 178], cloudB: [212, 46, 98], rift: [246, 132, 216], vig: [12, 2, 14, 0.58] }
      ]
    }
  };

  const CORE_SKINS = [
    { id: "classic", name: ["Prizma Çekirdek", "Prism Core"], unlock: null },
    { id: "aegis", name: ["Aegis Altıgen", "Aegis Hex"], unlock: { type: "wave", value: 4, label: ["Dalga 4'e ulaş", "Reach Wave 4"] } },
    { id: "nova", name: ["Nova Yıldızı", "Nova Star"], unlock: { type: "bestCombo", value: 5, label: ["x5 Kombo yap", "Reach x5 Combo"] } },
    { id: "lotus", name: ["Buz Lotusu", "Cryo Lotus"], unlock: { type: "reflections", value: 50, label: ["50 yansıma yap", "50 reflections"] } }
  ];

  const PRISM_SKINS = [
    { id: "crystal", name: ["Kristal", "Crystal"], unlock: null },
    { id: "obsidian", name: ["Obsidyen", "Obsidian"], unlock: { type: "destroyed", value: 40, label: ["40 düşman yok et", "Destroy 40 enemies"] } },
    { id: "astral", name: ["Astral Ağ", "Astral Lattice"], unlock: { type: "wave", value: 8, label: ["Dalga 8'e ulaş", "Reach Wave 8"] } },
    { id: "radiant", name: ["Işıltılı Taç", "Radiant Crown"], unlock: { type: "shocks", value: 5, label: ["5 şok dalgası kullan", "Use 5 shockwaves"] } }
  ];

  const LASER_SKINS = [
    { id: "spectrum", name: ["Spektrum", "Spectrum"], unlock: null },
    { id: "plasma", name: ["Plazma", "Plasma"], unlock: { type: "reflections", value: 25, label: ["25 yansıma yap", "25 reflections"] } },
    { id: "pulse", name: ["Harmonik Nabız", "Harmonic Pulse"], unlock: { type: "bestCombo", value: 6, label: ["x6 Kombo yap", "Reach x6 Combo"] } },
    { id: "hyper", name: ["Hiper Akış", "Hyper Stream"], unlock: { type: "wave", value: 12, label: ["Dalga 12'ye ulaş", "Reach Wave 12"] } }
  ];

  const PARTICLE_SKINS = [
    { id: "shards", name: ["Kristal Parçalar", "Crystal Shards"], unlock: null },
    { id: "sparks", name: ["Prizma Kıvılcımı", "Prism Sparks"], unlock: { type: "games", value: 2, label: ["2 oyun tamamla", "Complete 2 runs"] } },
    { id: "stardust", name: ["Kozmik Toz", "Cosmic Dust"], unlock: { type: "destroyed", value: 120, label: ["120 düşman yok et", "Destroy 120 enemies"] } },
    { id: "vortex", name: ["Enerji Girdabı", "Energy Vortex"], unlock: { type: "wave", value: 15, label: ["Dalga 15'e ulaş", "Reach Wave 15"] } }
  ];

  // 10 bespoke SVG achievement badges
  const ACHIEVEMENTS = [
    {
      id: "first_reflect",
      svg: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9"><polygon points="12,3 20,12 12,21 4,12" fill="currentColor" fill-opacity="0.18"/><path d="M2 7l7 5-7 5M22 7l-7 5 7 5"/></svg>`,
      name: ["İlk Yansıma", "First Refraction"],
      desc: ["10 düşman lazeri yansıt", "Reflect 10 enemy lasers"],
      type: "reflections", value: 10
    },
    {
      id: "wave_5",
      svg: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9"><path d="M12 3l8 4v5c0 4.5-3.2 7.8-8 9-4.8-1.2-8-4.5-8-9V7l8-4z" fill="currentColor" fill-opacity="0.16"/><polygon points="12,8 15,12 12,16 9,12" fill="currentColor"/></svg>`,
      name: ["Enerji Muhafızı", "Energy Warden"],
      desc: ["Dalga 5'e ulaş", "Reach Wave 5"],
      type: "wave", value: 5
    },
    {
      id: "wave_10",
      svg: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9"><polygon points="12,2 21,7 21,17 12,22 3,17 3,7" fill="currentColor" fill-opacity="0.14"/><polygon points="12,6 17,12 12,18 7,12"/></svg>`,
      name: ["Karanlık Eşik", "Dark Threshold"],
      desc: ["Dalga 10'a ulaş", "Reach Wave 10"],
      type: "wave", value: 10
    },
    {
      id: "wave_20",
      svg: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9"><path d="M12 2l2.4 6.6L21 11l-6.6 2.4L12 20l-2.4-6.6L3 11l6.6-2.4z" fill="currentColor" fill-opacity="0.2"/><circle cx="12" cy="11" r="2.2" fill="currentColor"/></svg>`,
      name: ["Fırtına Kırıcı", "Storm Breaker"],
      desc: ["Dalga 20'ye ulaş", "Reach Wave 20"],
      type: "wave", value: 20
    },
    {
      id: "combo_5",
      svg: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9"><polygon points="13,2 4,14 11,14 9,22 20,10 13,10" fill="currentColor" fill-opacity="0.2"/></svg>`,
      name: ["Zincir Reaksiyon", "Chain Reaction"],
      desc: ["x5 komboya ulaş", "Reach x5 combo"],
      type: "bestCombo", value: 5
    },
    {
      id: "combo_8",
      svg: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9"><polygon points="12,2 15,8.5 22,9.3 17,14 18.3,21 12,17.6 5.7,21 7,14 2,9.3 9,8.5" fill="currentColor" fill-opacity="0.2"/></svg>`,
      name: ["Prizma Ustası", "Prism Master"],
      desc: ["Maksimum x8 komboya ulaş", "Reach maximum x8 combo"],
      type: "bestCombo", value: 8
    },
    {
      id: "destroy_100",
      svg: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9"><circle cx="12" cy="12" r="8"/><line x1="12" y1="2" x2="12" y2="6"/><line x1="12" y1="18" x2="12" y2="22"/><line x1="2" y1="12" x2="6" y2="12"/><line x1="18" y1="12" x2="22" y2="12"/><circle cx="12" cy="12" r="2.5" fill="currentColor"/></svg>`,
      name: ["Yüzler Kulübü", "Centurion"],
      desc: ["100 düşman yok et", "Destroy 100 enemies"],
      type: "destroyed", value: 100
    },
    {
      id: "reflect_150",
      svg: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9"><polygon points="12,3 21,18 3,18" fill="currentColor" fill-opacity="0.16"/><line x1="1" y1="12" x2="9" y2="12"/><line x1="15" y1="10" x2="23" y2="6"/><line x1="15" y1="14" x2="23" y2="18"/></svg>`,
      name: ["Işık Mimarı", "Light Architect"],
      desc: ["Toplam 150 yansıma yap", "Reach 150 total reflections"],
      type: "reflections", value: 150
    },
    {
      id: "shock_10",
      svg: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9"><circle cx="12" cy="12" r="9" stroke-dasharray="4 3"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1.8" fill="currentColor"/></svg>`,
      name: ["Şok Dalga Lideri", "Shockwave Ace"],
      desc: ["10 kez şok dalgası kullan", "Trigger 10 shockwaves"],
      type: "shocks", value: 10
    },
    {
      id: "survive_180",
      svg: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9"><path d="M6 3h12M6 21h12M8 3v4l4 5-4 5v4M16 3v4l-4 5 4 5v4"/></svg>`,
      name: ["Dayanıklı Çekirdek", "Resilient Core"],
      desc: ["Tek oyunda 3 dakika hayatta kal", "Survive 3 minutes in one run"],
      type: "longestRun", value: 180
    }
  ];

  function normalizeTheme(id) {
    if (THEMES[id]) return id;
    if (LEGACY_THEME_MAP[id]) return LEGACY_THEME_MAP[id];
    return "neon_void";
  }

  function getTheme(id) {
    return THEMES[normalizeTheme(id)] || THEMES.neon_void;
  }

  function statValue(stats, type) {
    return Math.max(0, Number(stats?.[type] || 0));
  }

  function isUnlocked(item, stats, unlockedSet) {
    if (!item || !item.unlock) return true;
    if (unlockedSet && unlockedSet.has(item.id)) return true;
    return statValue(stats, item.unlock.type) >= item.unlock.value;
  }

  function evaluateAchievements(stats, savedIds = []) {
    const set = new Set(Array.isArray(savedIds) ? savedIds : []);
    const newlyUnlocked = [];
    for (const ach of ACHIEVEMENTS) {
      if (!set.has(ach.id) && statValue(stats, ach.type) >= ach.value) {
        set.add(ach.id);
        newlyUnlocked.push(ach);
      }
    }
    return { ids: Array.from(set), newlyUnlocked };
  }

  function defaultLoadout(legacyTheme) {
    return {
      theme: normalizeTheme(legacyTheme),
      core: "classic",
      prism: "crystal",
      laser: "spectrum",
      particle: "shards"
    };
  }

  window.GNDCosmetics = {
    THEMES,
    CORE_SKINS,
    PRISM_SKINS,
    LASER_SKINS,
    PARTICLE_SKINS,
    ACHIEVEMENTS,
    normalizeTheme,
    getTheme,
    isUnlocked,
    statValue,
    evaluateAchievements,
    defaultLoadout
  };
})();
