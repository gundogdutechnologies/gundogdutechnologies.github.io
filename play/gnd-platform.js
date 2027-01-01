/* Gündoğdu Technologies — GND Platform V12 Phase 3 Ecosystem
   Real A32 Accounts (register/login/logout/guest-upgrade, strict account isolation),
   Real Cloud Save for ALL 11 Playable Games (HTML5 localStorage + Godot 4 IndexedDB /userfs, 409 Conflict Guard),
   Real Event-Driven Achievements, Per-Game & Global Leaderboards, Personal Records,
   Real Server Notifications (Mark-as-Read), Unified In-Page Support Chat (Zero Navigation, Unread Admin Replies),
   Zero-PII Rate-Guarded Analytics, Emergency Landscape Guard, Viewport-Aware Two-Pass AdSense. */
(function () {
  if (window.GNDPlatformV12) return;

  const API_BASE = "https://api.gundogdutechnologies.com";
  const KEY_PROFILE = "gnd_v12_player_profile";
  const KEY_QUEUE = "gnd_v12_support_queue";
  const KEY_NOTIFS = "gnd_v12_notifications";
  const KEY_SEEN_REPLIES = "gnd_v12_seen_replies";
  const KEY_NOTIFIED_REPLIES = "gnd_v12_notified_replies";
  const KEY_SAVE_VER = "gnd_v12_cloud_save_ver";
  const KEY_SYNCED_ACH = "gnd_v12_synced_achievements";

  const VERIFIED_CLOUD_GAMES = new Set([
    "ballstorm", "breaker", "emergency", "kafe-telasi", "kelime-arenasi",
    "orbit", "override", "polarity", "pong", "prismatic-defense", "resonance", "route"
  ]);
  const IDBFS_DB_NAME = "/userfs";
  const IDBFS_STORE_NAME = "FILE_DATA";
  const IDBFS_DB_VERSION = 21;
  const MAX_USERFS_FILE_BYTES = 262144; // 256 KB per file
  const MAX_LOCALSTORAGE_VAL_CHARS = 32768;

  const GAME_API_MAP = {
    "ballstorm":         { name: "GND BallStorm",         version: "v16.0",    engine: "godot", cloudId: "ballstorm",         lbGame: "ballstorm",         metric: "score",         userfsTokens: ["gnd ballstorm", "ballstorm"], lsPrefixes: ["gnd_ballstorm", "ballstorm_"] },
    "breaker":           { name: "GND Breaker",           version: "v1.2.0",   engine: "godot", cloudId: "breaker",           lbGame: "breaker",           metric: "score",         userfsTokens: ["gnd breaker", "breaker"], lsPrefixes: ["gnd_breaker", "breaker_"] },
    "emergency":         { name: "GND Emergency",         version: "v3.0.0",   engine: "godot", cloudId: "emergency",         lbGame: "emergency",         metric: "missions",      userfsTokens: ["gnd emergency", "emergency"], lsPrefixes: ["gnd_emergency", "emergency_"] },
    "kafe-telasi":       { name: "GND Kafe Telaşı",       version: "v0.6 Beta",engine: "html5", cloudId: "kafe_telasi",       lbGame: "cafe_rush",         metric: "score",         userfsTokens: [], lsPrefixes: ["gnd.cafe.", "cafe_", "kafe_rush_pro_save", "kafe_telasi", "gnd_kafe"] },
    "kelime-arenasi":    { name: "GND Kelime Arenası",    version: "v0.20.5",  engine: "godot", cloudId: "kelime_arenasi",    lbGame: "kelime",            metric: "score",         userfsTokens: ["gnd kelime arenasi", "kelime_arenasi", "kelime-arenasi", "kelime"], lsPrefixes: ["gnd_kelime", "kelime_"] },
    "orbit":             { name: "GND Orbit",             version: "v1.0.3",   engine: "godot", cloudId: "orbit",             lbGame: "orbit",             metric: "score",         userfsTokens: ["gnd orbit", "orbit"], lsPrefixes: ["gnd_orbit", "orbit_"] },
    "override":          { name: "GND Override",          version: "v1.0 Beta",engine: "html5", cloudId: "override",          lbGame: "override",          metric: "score",         userfsTokens: [], lsPrefixes: ["gnd.override.", "gnd_override", "override_", "override."] },
    "pong":              { name: "GND Pong",              version: "v0.8 Beta",engine: "godot", cloudId: "pong",              lbGame: "pong",              metric: "endless_rally", userfsTokens: ["gnd pong", "pong"], lsPrefixes: ["gnd_pong", "pong_"] },
    "prismatic-defense": { name: "GND Prismatic Defense", version: "v3.2.4",   engine: "html5", cloudId: "prismatic_defense", lbGame: "prismatic_defense", metric: "score",         userfsTokens: [], lsPrefixes: ["gnd.prismatic.", "gnd_prismatic_", "qa_prismatic_", "isik_buken_", "gnd_pd_", "prismatic", "pd_"] },
    "resonance":         { name: "GND Resonance",         version: "v0.8",     engine: "html5", cloudId: "resonance",         lbGame: "resonance",         metric: "completed",     userfsTokens: [], lsPrefixes: ["gnd.resonance.", "rez_done_", "resonance.", "gnd_res_", "gnd_res"] },
    "route":             { name: "GND Route",             version: "v0.18.0",  engine: "godot", cloudId: "route",             lbGame: "route",             metric: "cost",          userfsTokens: ["kopru atlas • gokyuzu yolu", "kopru atlas", "gnd_route", "gnd route", "route"], lsPrefixes: ["gnd_route", "route_"] },
    "polarity":          { name: "GND Polarity",          version: "v1.7",     engine: "html5", cloudId: "polarity",          lbGame: "polarity",          metric: "completed",     userfsTokens: [], lsPrefixes: ["gnd_pol_", "gnd.polarity.", "gnd_polarity", "polarity_"] }
  };

  const PLAYABLE_SLUGS = [
    "ballstorm", "breaker", "emergency", "kafe-telasi", "kelime-arenasi",
    "orbit", "override", "polarity", "pong", "prismatic-defense", "resonance", "route"
  ];

  const isEn = (document.documentElement.lang || "tr").toLowerCase().startsWith("en");

  const ACHIEVEMENT_DEFS = {
    first_play: {
      icon: "🎮",
      title: isEn ? "First Play" : "İlk Oyun",
      desc: isEn ? "Launch and load a GND Web game session." : "Bir GND Web oyununu başlatıp yükle."
    },
    cloud_backup: {
      icon: "☁️",
      title: isEn ? "Cloud Guardian" : "Bulut Koruyucu",
      desc: isEn ? "Complete your first verified Cloud Save." : "İlk doğrulanmış Bulut Kaydını tamamla."
    },
    explorer_3: {
      icon: "🧭",
      title: isEn ? "3-Game Explorer" : "3 Oyun Kaşifi",
      desc: isEn ? "Play at least 3 different GND games." : "En az 3 farklı GND oyununu oyna."
    },
    favorite_curator: {
      icon: "⭐",
      title: isEn ? "Favorite Curator" : "Favori Küratörü",
      desc: isEn ? "Add a game to your Favorites list." : "Favoriler listene bir oyun ekle."
    },
    dedicated_player: {
      icon: "⏱️",
      title: isEn ? "Dedicated Player" : "Sadık Oyuncu",
      desc: isEn ? "Play actively for at least 60 visible seconds." : "Görünür sekmede en az 60 saniye aktif oyna."
    }
  };

  const T = isEn ? {
    supportTitle: "GND Support",
    supportSub: "In-page support • Your game stays open",
    cats: [
      { v: "bug", l: "Game Bug" },
      { v: "technical", l: "Technical Support" },
      { v: "account", l: "Account & Save" },
      { v: "suggestion", l: "Suggestion & Feedback" },
      { v: "other", l: "General Support" }
    ],
    msgPlaceholder: "Describe your issue or feedback (min 5 chars)...",
    msgTooShort: "Please enter at least 5 characters.",
    send: "Send Message",
    sending: "Sending...",
    sentOk: "Message delivered",
    includeMeta: "Include technical info (game, viewport, language)",
    welcome: "Automated notice: Your message is delivered directly to Gündoğdu Technologies support. Admin replies appear here automatically without leaving your game.",
    refresh: "Refresh",
    markRepliesRead: "Mark Replies Read",
    profileTitle: "GND Player",
    guest: "Guest Player",
    accountTitle: "GND Account (Optional)",
    registerBtn: "Create Account",
    loginBtn: "Sign In",
    logoutBtn: "Sign Out",
    cloudTitle: "GND Cloud Save",
    cloudSaveBtn: "☁ Cloud Save",
    cloudRestoreBtn: "⬇ Restore",
    tabProfile: "Profile & Cloud",
    tabRank: "Leaderboards",
    tabAch: "Achievements",
    tabNotifs: "Notifications",
    favs: "Favorites",
    recent: "Recently Played",
    ach: "Achievements",
    leaderboard: "Leaderboard",
    globalLb: "Global Leaderboard",
    personalRecord: "Personal Record",
    noRecord: "No verified record yet",
    noEntries: "No entries yet.",
    notifs: "Notifications",
    noNotifs: "No notifications yet.",
    markAllRead: "Mark All as Read",
    allReadOk: "All notifications marked as read.",
    savedOk: "Saved",
    queued: "Offline: saved to retry queue.",
    unlockedToast: "Achievement Unlocked",
    loading: "Loading...",
    errConn: "Connection error",
    errSrv: "Server error",
    errLogin: "Invalid credentials",
    conflictMsg: (v) => `Server has a newer save (v${v}) — please Restore from Cloud first`,
    restoredMsg: (v, lsC, fsC) => `Restored from cloud (v${v}) • ${lsC} storage, ${fsC} Godot files ✓`,
    syncedMsg: (v, lsC, fsC) => `Saved to cloud (v${v}) • ${lsC} storage, ${fsC} Godot files ✓`,
    noCloudYet: "No cloud save found for this game yet.",
    lockedLabel: "Locked",
    unlockedLabel: "Unlocked"
  } : {
    supportTitle: "GND Support",
    supportSub: "Sayfa içi destek • Oyununuz açık kalır",
    cats: [
      { v: "bug", l: "Oyun Hatası" },
      { v: "technical", l: "Teknik Destek" },
      { v: "account", l: "Hesap & Kayıt" },
      { v: "suggestion", l: "Öneri & Geri Bildirim" },
      { v: "other", l: "Genel Destek" }
    ],
    msgPlaceholder: "Sorununuzu veya geri bildiriminizi yazın (en az 5 karakter)...",
    msgTooShort: "Lütfen en az 5 karakter yazın.",
    send: "Mesaj Gönder",
    sending: "Gönderiliyor...",
    sentOk: "Mesaj iletildi",
    includeMeta: "Teknik bilgiyi ekle (oyun, ekran boyutu, dil)",
    welcome: "Otomatik bilgilendirme: Mesajınız doğrudan Gündoğdu Technologies destek sistemine iletilir. Yönetici yanıtları oyununuzu kapatmadan burada görünür.",
    refresh: "Yenile",
    markRepliesRead: "Yanıtları Okundu İşaretle",
    profileTitle: "GND Oyuncu",
    guest: "Misafir Oyuncu",
    accountTitle: "GND Hesabı (İsteğe Bağlı)",
    registerBtn: "Hesap Oluştur",
    loginBtn: "Giriş Yap",
    logoutBtn: "Çıkış Yap",
    cloudTitle: "GND Bulut Kayıt",
    cloudSaveBtn: "☁ Buluta Kaydet",
    cloudRestoreBtn: "⬇ Geri Yükle",
    tabProfile: "Profil & Bulut",
    tabRank: "Sıralama & Rekor",
    tabAch: "Başarımlar",
    tabNotifs: "Bildirimler",
    favs: "Favoriler",
    recent: "Son Oynananlar",
    ach: "Başarımlar",
    leaderboard: "Liderlik Tablosu",
    globalLb: "Global Sıralama",
    personalRecord: "Kişisel Rekorun",
    noRecord: "Henüz doğrulanmış rekor yok",
    noEntries: "Henüz kayıt yok.",
    notifs: "Bildirimler",
    noNotifs: "Henüz bildirim yok.",
    markAllRead: "Okundu İşaretle",
    allReadOk: "Tüm bildirimler okundu işaretlendi.",
    savedOk: "Kaydedildi",
    queued: "Çevrimdışı: yeniden deneme kuyruğuna alındı.",
    unlockedToast: "Başarım Açıldı",
    loading: "Yükleniyor...",
    errConn: "Bağlantı hatası",
    errSrv: "Sunucu hatası",
    errLogin: "Hatalı kullanıcı adı veya parola",
    conflictMsg: (v) => `Sunucuda daha yeni kayıt var (v${v}) — önce Buluttan Geri Yükle`,
    restoredMsg: (v, lsC, fsC) => `Buluttan geri yüklendi (v${v}) • ${lsC} veri, ${fsC} Godot dosyası ✓`,
    syncedMsg: (v, lsC, fsC) => `Buluta kaydedildi (v${v}) • ${lsC} veri, ${fsC} Godot dosyası ✓`,
    noCloudYet: "Bu oyun için henüz bulut kaydı yok.",
    lockedLabel: "Kilitli",
    unlockedLabel: "Açıldı"
  };

  // Runtime state (never persisted raw tokens outside KEY_PROFILE)
  let serverUnreadNotifs = 0;
  let serverNotifsCache = [];
  let serverUnreadAdminReplies = 0;
  let serverTicketsCache = [];
  let serverAchievementsCache = [];
  let activeEcoTab = "profile";
  let selectedLbSlug = "";
  let toastTimer = null;

  // Analytics & gameplay session state
  const analyticsTimestamps = [];
  const analyticsDedupe = new Map();
  let sessionStartMs = Date.now();
  let activePlaySec = 0;
  let heartbeat30Sent = false;
  let heartbeat120Sent = false;
  let dedicatedUnlocked = false;
  let gameOpenSentSlug = "";
  let loadSuccessSentSeq = 0;
  let gameEndSent = false;
  let lastSupportPollMs = 0;

  function loadJson(key, fallback) {
    try {
      const raw = localStorage.getItem(key);
      if (raw === null) return fallback;
      const parsed = JSON.parse(raw);
      return parsed === null || parsed === undefined ? fallback : parsed;
    } catch {
      return fallback;
    }
  }

  function saveJson(key, val) {
    try { localStorage.setItem(key, JSON.stringify(val)); } catch {}
  }

  function esc(s) {
    return String(s || "").replace(/[&<>"']/g, m => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", "\"": "&quot;", "'": "&#39;" }[m]));
  }

  function foldTurkish(s) {
    return String(s || "")
      .replace(/İ/g, "i").replace(/I/g, "i").replace(/ı/g, "i")
      .replace(/Ö/g, "o").replace(/ö/g, "o")
      .replace(/Ü/g, "u").replace(/ü/g, "u")
      .replace(/Ş/g, "s").replace(/ş/g, "s")
      .replace(/Ç/g, "c").replace(/ç/g, "c")
      .replace(/Ğ/g, "g").replace(/ğ/g, "g")
      .toLowerCase();
  }

  function currentGameSlug() {
    const q = new URLSearchParams(location.search).get("game") || "";
    if (q && GAME_API_MAP[q]) return q;
    if (window.GNDWebPlayer && window.GNDWebPlayer.state && window.GNDWebPlayer.state.slug) {
      return window.GNDWebPlayer.state.slug;
    }
    return q;
  }

  function getGameMeta(slug) {
    const s = slug || currentGameSlug();
    if (s && GAME_API_MAP[s]) return { slug: s, ...GAME_API_MAP[s] };
    const clean = apiGameId(s || "platform");
    return {
      slug: s || "platform",
      name: s || "GND Platform",
      version: "v1.0",
      engine: "html5",
      cloudId: clean,
      lbGame: clean,
      metric: "score",
      userfsTokens: s ? [foldTurkish(s)] : [],
      lsPrefixes: s ? ["gnd_" + clean] : []
    };
  }

  function apiGameId(slug) {
    const s = String(slug || "platform").trim().toLowerCase();
    if (GAME_API_MAP[s]) return GAME_API_MAP[s].cloudId;
    return s.replace(/-/g, "_").replace(/[^a-z0-9_]/g, "") || "platform";
  }

  function viewportClass() {
    const w = window.innerWidth || 0;
    if (w < 640) return "mobile";
    if (w < 1120) return "tablet";
    return "desktop";
  }

  function getProfile() {
    let p = loadJson(KEY_PROFILE, null);
    if (!p || typeof p !== "object") {
      p = {
        id: "",
        token: "",
        username: "",
        name: "GND_" + Math.random().toString(36).slice(2, 7).toUpperCase(),
        favorites: [],
        recent: [],
        achievements: []
      };
      saveJson(KEY_PROFILE, p);
    }
    if (!Array.isArray(p.favorites)) p.favorites = [];
    if (!Array.isArray(p.recent)) p.recent = [];
    if (!Array.isArray(p.achievements)) p.achievements = [];
    return p;
  }

  function accountKey(profile) {
    const p = profile || getProfile();
    return p.id || "guest";
  }

  function cloudVerKey(profile, slug) {
    return `${accountKey(profile)}::${slug}`;
  }

  function getCloudVersionRecord(profile, slug) {
    const all = loadJson(KEY_SAVE_VER, {});
    const k = cloudVerKey(profile, slug);
    const val = all[k];
    if (typeof val === "number") return { version: val, conflictServerVersion: 0 };
    if (val && typeof val === "object") {
      return {
        version: Number(val.version) || 0,
        conflictServerVersion: Number(val.conflictServerVersion) || 0
      };
    }
    // Backward-compat read of legacy un-scoped key ONLY for same guest without account key
    if (!profile.username && typeof all[slug] === "number" && all[slug] > 0) {
      return { version: all[slug], conflictServerVersion: 0 };
    }
    return { version: 0, conflictServerVersion: 0 };
  }

  function setCloudVersionRecord(profile, slug, version, conflictServerVersion) {
    const all = loadJson(KEY_SAVE_VER, {});
    all[cloudVerKey(profile, slug)] = {
      version: Math.max(0, Number(version) || 0),
      conflictServerVersion: Math.max(0, Number(conflictServerVersion) || 0),
      updatedAt: Date.now()
    };
    saveJson(KEY_SAVE_VER, all);
  }

  function genEventId(prefix) {
    const rnd = Math.random().toString(36).slice(2, 10) + Date.now().toString(36);
    return (String(prefix || "ev").replace(/[^A-Za-z0-9_-]/g, "") + "_" + rnd).slice(0, 48);
  }

  // ==================== ZERO-PII RATE-GUARDED ANALYTICS ====================
  function sanitizeEndpointPath(urlOrPath) {
    try {
      const u = new URL(urlOrPath, API_BASE);
      return u.pathname.replace(/[^a-zA-Z0-9/_-]/g, "").slice(0, 96);
    } catch {
      return String(urlOrPath || "").split("?")[0].replace(/[^a-zA-Z0-9/_-]/g, "").slice(0, 96);
    }
  }

  function sanitizeAnalyticsMeta(meta) {
    const src = (meta && typeof meta === "object") ? meta : {};
    const out = {};
    if (typeof src.slug === "string" && src.slug) out.slug = src.slug.replace(/[^a-zA-Z0-9_-]/g, "").slice(0, 40);
    if (typeof src.version === "string" && src.version) out.version = src.version.slice(0, 24);
    if (typeof src.viewport_class === "string") out.viewport_class = src.viewport_class.slice(0, 16);
    if (Number.isFinite(Number(src.load_ms))) out.load_ms = Math.max(0, Math.min(300000, Math.round(Number(src.load_ms))));
    if (typeof src.error_kind === "string" && src.error_kind) out.error_kind = src.error_kind.replace(/[^a-zA-Z0-9_-]/g, "").slice(0, 40);
    if (Number.isFinite(Number(src.active_sec))) out.active_sec = Math.max(0, Math.min(86400, Math.round(Number(src.active_sec))));
    if (typeof src.endpoint === "string" && src.endpoint) out.endpoint = sanitizeEndpointPath(src.endpoint);
    if (Number.isFinite(Number(src.status_code))) out.status_code = Math.max(0, Math.min(599, Math.round(Number(src.status_code))));
    return out;
  }

  function sendAnalytics(event_type, meta) {
    const cleanType = String(event_type || "").toLowerCase().replace(/[^a-z0-9_]/g, "").slice(0, 40);
    if (!cleanType) return false;
    const now = Date.now();
    // Sliding window rate guard: max 12 events per 60s
    while (analyticsTimestamps.length && analyticsTimestamps[0] <= now - 60000) {
      analyticsTimestamps.shift();
    }
    if (cleanType !== "game_end" && analyticsTimestamps.length >= 12) return false;

    const safeMeta = sanitizeAnalyticsMeta(meta);
    const slug = safeMeta.slug || currentGameSlug() || "platform";
    if (!safeMeta.slug && slug !== "platform") safeMeta.slug = slug;

    const dedupeKey = `${cleanType}:${slug}:${safeMeta.error_kind || safeMeta.endpoint || safeMeta.active_sec || ""}`;
    if (cleanType !== "game_end") {
      const prevTs = analyticsDedupe.get(dedupeKey) || 0;
      if (now - prevTs < 3000) return false;
      analyticsDedupe.set(dedupeKey, now);
    }
    analyticsTimestamps.push(now);

    const durationSec = Number.isFinite(safeMeta.active_sec) ? safeMeta.active_sec : 0;
    const payload = {
      game_id: apiGameId(slug),
      platform: "web",
      event_type: cleanType,
      duration_sec: durationSec,
      meta: safeMeta
    };
    try {
      fetch(API_BASE + "/v1/analytics/event", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
        keepalive: true
      }).catch(() => {});
      return true;
    } catch {
      return false;
    }
  }

  // Centralized API fetch wrapper (never logs tokens; reports 5xx/network errors cleanly)
  async function apiFetch(path, options) {
    const url = path.startsWith("http") ? path : (API_BASE + path);
    try {
      const res = await fetch(url, options);
      if (res.status >= 500 && !url.includes("/v1/analytics/event")) {
        sendAnalytics("api_error", { endpoint: sanitizeEndpointPath(url), status_code: res.status });
      }
      return res;
    } catch (err) {
      if (!url.includes("/v1/analytics/event")) {
        sendAnalytics("api_error", { endpoint: sanitizeEndpointPath(url), status_code: 0, error_kind: "network_error" });
      }
      throw err;
    }
  }

  async function ensureSession() {
    const p = getProfile();
    if (p.token && p.id) return p;
    const res = await apiFetch("/v1/players", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name: p.name || "GND_Web_Player" })
    });
    if (!res.ok) throw new Error("register_failed_" + res.status);
    const data = await res.json();
    if (data.token && data.player_id) {
      p.id = data.player_id;
      p.token = data.token;
      saveJson(KEY_PROFILE, p);
    }
    return p;
  }

  // ==================== GODOT INDEXEDDB /userfs + HTML5 LOCALSTORAGE CLOUD SAVE ====================
  function uint8ToBase64(bytes) {
    const u8 = bytes instanceof Uint8Array
      ? bytes
      : (ArrayBuffer.isView(bytes) ? new Uint8Array(bytes.buffer, bytes.byteOffset, bytes.byteLength) : new Uint8Array(bytes));
    let bin = "";
    const CHUNK = 8192;
    for (let i = 0; i < u8.length; i += CHUNK) {
      const slice = u8.subarray(i, Math.min(i + CHUNK, u8.length));
      bin += String.fromCharCode.apply(null, slice);
    }
    return btoa(bin);
  }

  function base64ToUint8(b64) {
    const bin = atob(String(b64 || ""));
    const out = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
    return out;
  }

  function isExcludedUserFSPath(path) {
    const low = String(path || "").toLowerCase();
    if (!low.startsWith("/userfs/")) return true;
    if (low.includes("..")) return true;
    const badDirs = ["/shader_cache/", "/logs/", "/vulkan/", "/tmp/", "/cache/", "/qa/", "/.godot/"];
    if (badDirs.some(d => low.includes(d))) return true;
    const badFiles = ["gnd_support_client.json", "firebase_oturum.save", "gnd_qa_endpoint.cfg", "gnd_offline_test.flag"];
    const base = low.slice(low.lastIndexOf("/") + 1);
    // The Godot leaderboard transport file holds credentials and pending requests.
    if (badFiles.includes(base) || base.startsWith("gnd_records_")) return true;
    const badExts = [".log", ".tmp", ".bak", ".shader", ".scn", ".png", ".webp", ".jpg", ".jpeg", ".ogg", ".wav", ".mp3", ".pck", ".wasm"];
    if (badExts.some(ext => low.endsWith(ext))) return true;
    return false;
  }

  function matchesGodotGameScope(path, slug) {
    const meta = getGameMeta(slug);
    const norm = foldTurkish(path);
    const tokens = meta.userfsTokens || [];
    if (!tokens.length) return false;

    // Exclude paths explicitly inside ANOTHER game's app_userdata folder
    for (const [otherSlug, otherMeta] of Object.entries(GAME_API_MAP)) {
      if (otherSlug === slug || !otherMeta.userfsTokens || !otherMeta.userfsTokens.length) continue;
      if (otherMeta.userfsTokens.some(tok => norm.includes("/app_userdata/" + tok + "/") || norm.includes("/userfs/" + tok + "/"))) {
        return false;
      }
    }
    const segments = norm.split("/");
    const userdata = segments.indexOf("app_userdata");
    if (userdata !== -1) return tokens.includes(segments[userdata + 1]);
    return tokens.includes(segments[2]);
  }

  function userfsPriorityScore(path) {
    const low = String(path || "").toLowerCase();
    if (low.endsWith(".save") || low.endsWith(".json")) return 0;
    if (low.endsWith(".cfg") || low.endsWith(".dat")) return 1;
    return 2;
  }

  async function openUserFS(createIfMissing) {
    if (typeof indexedDB === "undefined") return null;
    if (!createIfMissing && typeof indexedDB.databases === "function") {
      try {
        const list = await indexedDB.databases();
        if (Array.isArray(list) && !list.some(d => d && d.name === IDBFS_DB_NAME)) {
          return null;
        }
      } catch {}
    }

    const openWithVersion = (ver) => new Promise((resolve, reject) => {
      let req;
      try {
        req = ver ? indexedDB.open(IDBFS_DB_NAME, ver) : indexedDB.open(IDBFS_DB_NAME);
      } catch (e) {
        reject(e);
        return;
      }
      req.onupgradeneeded = (e) => {
        const db = e.target.result;
        const tx = e.target.transaction;
        const store = db.objectStoreNames.contains(IDBFS_STORE_NAME)
          ? tx.objectStore(IDBFS_STORE_NAME)
          : db.createObjectStore(IDBFS_STORE_NAME);
        if (!store.indexNames.contains("timestamp")) {
          store.createIndex("timestamp", "timestamp", { unique: false });
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error || new Error("idb_open_failed"));
      req.onblocked = () => reject(new Error("idb_blocked"));
    });

    try {
      return await openWithVersion(IDBFS_DB_VERSION);
    } catch (err) {
      if (err && err.name === "VersionError") {
        return await openWithVersion(0);
      }
      return null;
    }
  }

  async function readGodotUserFS(slug) {
    const targetSlug = slug || currentGameSlug();
    const out = { exists: false, slug: targetSlug, files: [], map: {}, totalBytes: 0, skippedCount: 0 };
    if (!targetSlug) return out;
    const db = await openUserFS(false);
    if (!db) return out;
    try {
      if (!db.objectStoreNames.contains(IDBFS_STORE_NAME)) return out;
      out.exists = true;
      await new Promise((resolve, reject) => {
        const tx = db.transaction([IDBFS_STORE_NAME], "readonly");
        const store = tx.objectStore(IDBFS_STORE_NAME);
        const req = store.openCursor();
        req.onsuccess = (ev) => {
          const cursor = ev.target.result;
          if (!cursor) { resolve(); return; }
          const path = String(cursor.key || "");
          const val = cursor.value;
          const isDir = val && typeof val.mode === "number" && (val.mode & 16384) !== 0;
          const hasContents = val && val.contents && (
            val.contents instanceof Uint8Array ||
            ArrayBuffer.isView(val.contents) ||
            val.contents instanceof ArrayBuffer
          );
          if (!isDir && hasContents && !isExcludedUserFSPath(path) && matchesGodotGameScope(path, targetSlug)) {
            const u8 = val.contents instanceof Uint8Array
              ? val.contents
              : (ArrayBuffer.isView(val.contents)
                ? new Uint8Array(val.contents.buffer, val.contents.byteOffset, val.contents.byteLength)
                : new Uint8Array(val.contents));
            if (u8.byteLength <= MAX_USERFS_FILE_BYTES) {
              const b64 = uint8ToBase64(u8);
              const ts = val.timestamp instanceof Date ? val.timestamp.getTime() : (Number(val.timestamp) || Date.now());
              const mode = typeof val.mode === "number" ? val.mode : 33206;
              out.files.push({ path, b64, mode, ts, size: u8.byteLength });
              out.totalBytes += u8.byteLength;
            } else {
              out.skippedCount += 1;
            }
          }
          cursor.continue();
        };
        req.onerror = () => reject(req.error || new Error("cursor_error"));
      });
      out.files.sort((a, b) => (userfsPriorityScore(a.path) - userfsPriorityScore(b.path)) || (a.size - b.size));
      for (const f of out.files) {
        out.map[f.path] = { b64: f.b64, mode: f.mode, ts: f.ts, size: f.size };
      }
      return out;
    } catch {
      return out;
    } finally {
      try { db.close(); } catch {}
    }
  }

  function normalizeUserFSInput(files) {
    const list = [];
    if (Array.isArray(files)) {
      for (const item of files) {
        if (item && typeof item.path === "string" && typeof item.b64 === "string") {
          list.push({ path: item.path, b64: item.b64, mode: Number(item.mode) || 33206, ts: Number(item.ts) || Date.now() });
        }
      }
    } else if (files && typeof files === "object") {
      for (const [path, entry] of Object.entries(files)) {
        if (typeof entry === "string") {
          list.push({ path, b64: entry, mode: 33206, ts: Date.now() });
        } else if (entry && typeof entry === "object" && typeof entry.b64 === "string") {
          list.push({ path, b64: entry.b64, mode: Number(entry.mode) || 33206, ts: Number(entry.ts) || Date.now() });
        }
      }
    }
    return list.filter(f => f.path.startsWith("/userfs/") && !f.path.includes("..") && !f.path.includes("\0"));
  }

  function collectParentDirs(filePaths) {
    const dirs = new Set();
    for (const p of filePaths) {
      const parts = p.split("/").filter(Boolean); // ["userfs", "godot", "app_userdata", "GND BallStorm", "file.json"]
      let cur = "";
      for (let i = 0; i < parts.length - 1; i++) {
        cur += "/" + parts[i];
        if (cur !== "/userfs") dirs.add(cur);
      }
    }
    return Array.from(dirs).sort((a, b) => a.length - b.length);
  }

  async function writeGodotUserFS(slug, files) {
    const list = [];
    for (const file of normalizeUserFSInput(files)) {
      if (isExcludedUserFSPath(file.path) || !matchesGodotGameScope(file.path, slug)) continue;
      if (file.b64.length > Math.ceil(MAX_USERFS_FILE_BYTES / 3) * 4) continue;
      try {
        const contents = base64ToUint8(file.b64);
        if (contents.byteLength <= MAX_USERFS_FILE_BYTES) list.push({ ...file, contents });
      } catch {}
    }
    const res = { written: 0, paths: [], totalBytes: 0 };
    if (!list.length) return res;
    const db = await openUserFS(true);
    if (!db) return res;
    try {
      const parentDirs = collectParentDirs(list.map(f => f.path));
      const nowMs = Date.now();
      await new Promise((resolve, reject) => {
        const tx = db.transaction([IDBFS_STORE_NAME], "readwrite");
        const store = tx.objectStore(IDBFS_STORE_NAME);
        // Ensure parent directory records exist without overwriting existing entries
        for (const dirPath of parentDirs) {
          const checkReq = store.get(dirPath);
          checkReq.onsuccess = () => {
            if (!checkReq.result) {
              store.put({ mode: 16895, timestamp: new Date(nowMs) }, dirPath);
            }
          };
        }
        // Write only the restored game's files (NEVER clear unrelated games' FILE_DATA!)
        for (const f of list) {
          store.put({ contents: f.contents, mode: 33206, timestamp: new Date(nowMs) }, f.path);
          res.written += 1;
          res.paths.push(f.path);
          res.totalBytes += f.contents.byteLength;
        }
        tx.oncomplete = () => resolve();
        tx.onerror = () => reject(tx.error || new Error("idb_write_error"));
        tx.onabort = () => reject(tx.error || new Error("idb_write_aborted"));
      });
      return res;
    } finally {
      try { db.close(); } catch {}
    }
  }

  function isSensitiveStorageKey(key) {
    const low = String(key || "").toLowerCase();
    if (!low) return true;
    if (low === KEY_PROFILE || low === KEY_QUEUE || low === KEY_NOTIFS || low === KEY_SEEN_REPLIES || low === KEY_NOTIFIED_REPLIES || low === KEY_SAVE_VER || low === KEY_SYNCED_ACH) {
      return true;
    }
    if (low === "gnd.resonance.profile" || low.startsWith("gnd.prismatic.lab.")) return true;
    if (low.startsWith("gnd.prismatic.") && /(?:onlineprofile|onlinequeuev3|playerid|runstatuses|supportsentv3)$/.test(low)) return true;
    return /token|secret|password|auth|gnd_support|supporttoken|gnd_v12_/.test(low);
  }

  function updateWebMeta(slug, patch) {
    if (!slug) return null;
    const key = "gnd_web_meta_" + slug;
    const meta = getGameMeta(slug);
    const cur = loadJson(key, {
      slug,
      version: meta.version,
      engine: meta.engine,
      sessions: 0,
      total_active_sec: 0,
      last_played_at: 0
    });
    const next = Object.assign({}, cur, patch || {}, { slug, version: meta.version, engine: meta.engine });
    saveJson(key, next);
    return next;
  }

  function gameStoragePrefixes(targetSlug) {
    const meta = getGameMeta(targetSlug);
    const apiId = apiGameId(targetSlug);
    return [
      ...(meta.lsPrefixes || []),
      "gnd_web_meta_" + targetSlug,
      "gnd_web_meta_" + apiId,
      "gnd_record_" + targetSlug,
      "gnd_record_" + apiId
    ].map(p => p.toLowerCase());
  }

  function isGameStorageKey(key, prefixes) {
    return !isSensitiveStorageKey(key) && prefixes.some(prefix => key.toLowerCase().startsWith(prefix));
  }

  function captureGameLocalStorage(slug) {
    const prefixes = gameStoragePrefixes(slug || currentGameSlug());
    const captured = {};
    try {
      for (let i = 0; i < localStorage.length; i++) {
        const k = localStorage.key(i);
        if (isGameStorageKey(k, prefixes)) {
          const v = localStorage.getItem(k);
          if (typeof v === "string" && v.length <= MAX_LOCALSTORAGE_VAL_CHARS) {
            captured[k] = v;
          }
        }
      }
    } catch {}
    return captured;
  }

  function buildCloudSnapshot(cur, slug, gameKeys, userfsResult, webMeta, maxJsonBytes) {
    const meta = getGameMeta(slug);
    const base = {
      slug,
      engine: meta.engine,
      favorites: Array.isArray(cur.favorites) ? cur.favorites.slice(0, 20) : [],
      recent: Array.isArray(cur.recent) ? cur.recent.slice(0, 12) : [],
      game_storage: {},
      godot_userfs: {},
      web_meta: webMeta || null,
      ts: Date.now()
    };

    const budget = maxJsonBytes || 200000;
    const entriesLS = Object.entries(gameKeys || {}).sort((a, b) => a[1].length - b[1].length);
    for (const [k, v] of entriesLS) {
      base.game_storage[k] = v;
      if (JSON.stringify(base).length > budget) {
        delete base.game_storage[k];
      }
    }
    const files = (userfsResult && Array.isArray(userfsResult.files)) ? userfsResult.files : [];
    for (const f of files) {
      base.godot_userfs[f.path] = { b64: f.b64, mode: f.mode, ts: f.ts, size: f.size };
      if (JSON.stringify(base).length > budget) {
        delete base.godot_userfs[f.path];
      }
    }
    return base;
  }

  async function saveCloud(slug) {
    const targetSlug = slug || currentGameSlug();
    if (targetSlug && !VERIFIED_CLOUD_GAMES.has(targetSlug)) {
      return { ok: false, status: 400, error: "cloud_save_unavailable" };
    }
    if (!targetSlug) {
      return { ok: false, status: 400, error: "no_game_selected", message: "No game selected" };
    }
    const meta = getGameMeta(targetSlug);
    const cur = await ensureSession();
    const verRec = getCloudVersionRecord(cur, targetSlug);
    const nextVer = verRec.version + 1;

    // Ensure real fallback web_meta exists before snapshotting
    const webMeta = updateWebMeta(targetSlug, { last_cloud_attempt_at: Date.now() });
    const gameKeys = captureGameLocalStorage(targetSlug);
    const userfsResult = meta.engine === "godot"
      ? await readGodotUserFS(targetSlug)
      : { exists: false, files: [], map: {}, totalBytes: 0, skippedCount: 0 };

    const postSnapshot = async (snap) => {
      const r = await apiFetch("/v1/cloud-save/" + apiGameId(targetSlug), {
        method: "POST",
        headers: { "Content-Type": "application/json", "Authorization": "Bearer " + cur.token },
        body: JSON.stringify({ schema_version: 3, save_version: nextVer, payload: snap })
      });
      let d = {};
      try { d = await r.json(); } catch {}
      return { r, d, snap };
    };

    let snap = buildCloudSnapshot(cur, targetSlug, gameKeys, userfsResult, webMeta, 200000);
    let { r, d } = await postSnapshot(snap);

    // Graceful retry if server enforces tighter body limit (e.g. 32 KB)
    if (r.status === 413) {
      snap = buildCloudSnapshot(cur, targetSlug, gameKeys, userfsResult, webMeta, 22000);
      ({ r, d } = await postSnapshot(snap));
    }

    if (r.status === 409) {
      const srvVer = Number(d.server_version || d.save_version || d.current_version) || (verRec.version + 1);
      // CRITICAL: DO NOT overwrite local version past server without restoring first!
      setCloudVersionRecord(cur, targetSlug, verRec.version, srvVer);
      const message = T.conflictMsg(srvVer);
      return {
        ok: false,
        status: 409,
        conflict: true,
        local_version: verRec.version,
        server_version: srvVer,
        engine: meta.engine,
        message
      };
    }

    if (!r.ok) {
      return { ok: false, status: r.status, conflict: false, error: d.error || ("HTTP_" + r.status), message: d.error || T.errSrv };
    }

    const savedVer = Number(d.save_version) || nextVer;
    setCloudVersionRecord(cur, targetSlug, savedVer, 0);
    const lsCount = Object.keys(snap.game_storage || {}).length;
    const fsCount = Object.keys(snap.godot_userfs || {}).length;
    const message = T.syncedMsg(savedVer, lsCount, fsCount);

    // Real event-driven achievement: first successful HTTP 200 Cloud Save
    unlockAchievement("cloud_backup", targetSlug).catch(() => {});

    return {
      ok: true,
      status: r.status,
      conflict: false,
      save_version: savedVer,
      engine: meta.engine,
      localStorageCount: lsCount,
      userfsCount: fsCount,
      message
    };
  }

  function reloadGameFrame() {
    if (window.GNDWebPlayer && typeof window.GNDWebPlayer.reloadGame === "function") {
      window.GNDWebPlayer.reloadGame("cloud_restore");
      return true;
    }
    const fr = document.getElementById("v8Frame");
    if (fr && fr.src && fr.src !== "about:blank") {
      const clean = fr.src.replace(/([?&])(r|cloud_restore)=\d+/g, "$1").replace(/[?&]$/, "");
      fr.src = clean + (clean.includes("?") ? "&" : "?") + "cloud_restore=" + Date.now();
      return true;
    }
    return false;
  }

  async function restoreCloud(slug, opts) {
    const targetSlug = slug || currentGameSlug();
    if (targetSlug && !VERIFIED_CLOUD_GAMES.has(targetSlug)) {
      return { ok: false, status: 400, error: "cloud_save_unavailable" };
    }
    if (!targetSlug) {
      return { ok: false, status: 400, exists: false, message: "No game selected" };
    }
    const cur = await ensureSession();
    const r = await apiFetch("/v1/cloud-save/" + apiGameId(targetSlug), {
      headers: { "Authorization": "Bearer " + cur.token }
    });
    let d = {};
    try { d = await r.json(); } catch {}
    if (!r.ok) {
      return { ok: false, status: r.status, exists: false, error: d.error || ("HTTP_" + r.status), message: d.error || T.errSrv };
    }
    if (!d.exists) {
      return { ok: true, status: 200, exists: false, restored: false, message: T.noCloudYet };
    }

    let payload = d.payload;
    if (typeof payload === "string") {
      try { payload = JSON.parse(payload); } catch { payload = {}; }
    }
    payload = (payload && typeof payload === "object") ? payload : {};

    // 1. Safely merge/update localStorage keys WITHOUT wiping unrelated keys or auth tokens
    let lsRestored = 0;
    if (payload.game_storage && typeof payload.game_storage === "object") {
      const prefixes = gameStoragePrefixes(targetSlug);
      for (const [k, v] of Object.entries(payload.game_storage)) {
        if (typeof v === "string" && v.length <= MAX_LOCALSTORAGE_VAL_CHARS && isGameStorageKey(k, prefixes)) {
          try {
            localStorage.setItem(k, v);
            lsRestored += 1;
          } catch {}
        }
      }
    }

    // 2. Restore Godot /userfs FILE_DATA entries WITHOUT touching unrelated games
    let fsRestored = 0;
    let fsPaths = [];
    if (payload.godot_userfs && (Array.isArray(payload.godot_userfs) ? payload.godot_userfs.length : Object.keys(payload.godot_userfs).length)) {
      const wr = await writeGodotUserFS(targetSlug, payload.godot_userfs);
      fsRestored = wr.written;
      fsPaths = wr.paths;
    }

    // 3. Merge favorites/recent safely
    if (Array.isArray(payload.favorites) && payload.favorites.length) {
      const mergedFavs = Array.from(new Set([...cur.favorites, ...payload.favorites])).slice(0, 20);
      cur.favorites = mergedFavs;
      saveJson(KEY_PROFILE, cur);
    }

    const restoredVer = Number(d.save_version) || 1;
    setCloudVersionRecord(cur, targetSlug, restoredVer, 0);

    const shouldReload = !(opts && opts.skipReload) && (lsRestored > 0 || fsRestored > 0);
    const reloaded = shouldReload ? reloadGameFrame() : false;
    const message = T.restoredMsg(restoredVer, lsRestored, fsRestored);

    return {
      ok: true,
      status: 200,
      exists: true,
      restored: true,
      save_version: restoredVer,
      localStorageCount: lsRestored,
      userfsCount: fsRestored,
      userfsPaths: fsPaths,
      reloaded,
      message
    };
  }

  async function getCloudState(slug) {
    const targetSlug = slug || currentGameSlug();
    const meta = getGameMeta(targetSlug);
    const p = getProfile();
    const verRec = getCloudVersionRecord(p, targetSlug);
    const localStorageKeys = targetSlug ? Object.keys(captureGameLocalStorage(targetSlug)) : [];
    const userfs = (targetSlug && meta.engine === "godot")
      ? await readGodotUserFS(targetSlug)
      : { exists: false, files: [], totalBytes: 0, skippedCount: 0 };
    return {
      slug: targetSlug,
      apiGameId: apiGameId(targetSlug),
      engine: meta.engine,
      playerId: p.id || "",
      username: p.username || "",
      localVersion: verRec.version,
      conflictServerVersion: verRec.conflictServerVersion,
      localStorageKeys,
      userfsFiles: userfs.files.map(f => ({ path: f.path, size: f.size, ts: f.ts })),
      webMeta: targetSlug ? loadJson("gnd_web_meta_" + targetSlug, null) : null
    };
  }

  // ==================== REAL EVENT-DRIVEN ACHIEVEMENTS ====================
  function showToast(text) {
    let el = document.getElementById("gndToast");
    if (!el) {
      el = document.createElement("div");
      el.id = "gndToast";
      el.className = "gnd-toast";
      document.body.appendChild(el);
    }
    el.textContent = text;
    el.classList.add("show");
    if (toastTimer) clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.remove("show"), 3600);
  }

  async function unlockAchievement(achievementId, gameSlug) {
    const achId = String(achievementId || "").trim().toLowerCase().replace(/[^a-z0-9_]/g, "");
    if (!achId) return { ok: false, unlocked: false };
    const p = getProfile();
    const isNewLocal = !p.achievements.includes(achId);
    if (isNewLocal) {
      p.achievements.push(achId);
      saveJson(KEY_PROFILE, p);
      const def = ACHIEVEMENT_DEFS[achId];
      const label = def ? `${def.icon} ${T.unlockedToast}: ${def.title}` : `🏆 ${T.unlockedToast}: ${achId}`;
      showToast(label);
      pushNotification(label);
    }

    const targetSlug = gameSlug || currentGameSlug() || "platform";
    let synced = false;
    try {
      const cur = await ensureSession();
      const syncedMap = loadJson(KEY_SYNCED_ACH, {});
      const syncKey = `${accountKey(cur)}::${achId}`;
      if (!syncedMap[syncKey] && cur.token) {
        const res = await apiFetch("/v1/achievements/unlock", {
          method: "POST",
          headers: { "Content-Type": "application/json", "Authorization": "Bearer " + cur.token },
          body: JSON.stringify({ game_id: apiGameId(targetSlug), achievement_id: achId })
        });
        if (res.ok) {
          syncedMap[syncKey] = Date.now();
          saveJson(KEY_SYNCED_ACH, syncedMap);
          synced = true;
        }
      } else if (syncedMap[syncKey]) {
        synced = true;
      }
    } catch {}
    return { ok: true, achievement_id: achId, newlyUnlocked: isNewLocal, synced };
  }

  async function fetchServerAchievements() {
    const p = getProfile();
    if (!p.token) return [];
    try {
      const r = await apiFetch("/v1/achievements", {
        headers: { "Authorization": "Bearer " + p.token }
      });
      if (!r.ok) return serverAchievementsCache;
      const d = await r.json();
      const rawList = Array.isArray(d) ? d : (Array.isArray(d.achievements) ? d.achievements : (Array.isArray(d.items) ? d.items : []));
      const normalized = rawList.map(item => {
        if (typeof item === "string") return { achievement_id: item, game_id: "platform", unlocked_at: 0 };
        return {
          achievement_id: String(item.achievement_id || item.id || "").trim(),
          game_id: String(item.game_id || "platform"),
          unlocked_at: Number(item.unlocked_at || item.created_at || 0)
        };
      }).filter(x => x.achievement_id);
      serverAchievementsCache = normalized;
      // Merge into local profile without losing earned achievements
      let changed = false;
      for (const a of normalized) {
        if (!p.achievements.includes(a.achievement_id)) {
          p.achievements.push(a.achievement_id);
          changed = true;
        }
      }
      if (changed) saveJson(KEY_PROFILE, p);
      return normalized;
    } catch {
      return serverAchievementsCache;
    }
  }

  // ==================== LEADERBOARDS & PERSONAL RECORDS ====================
  async function fetchGameLeaderboard(slug) {
    if (!slug || slug === "global") {
      try {
        const r = await apiFetch("/v1/leaderboards/global?limit=10");
        if (!r.ok) return { game: "global", metric: "overall", entries: [] };
        const d = await r.json();
        return { game: "global", metric: "overall", entries: Array.isArray(d.entries) ? d.entries : [] };
      } catch {
        return { game: "global", metric: "overall", entries: [] };
      }
    }
    const meta = getGameMeta(slug);
    try {
      const r = await apiFetch(`/v1/leaderboards/${encodeURIComponent(meta.lbGame)}/${encodeURIComponent(meta.metric)}?period=all`);
      if (r.ok) {
        const d = await r.json();
        return {
          game: meta.lbGame,
          slug,
          metric: meta.metric,
          entries: Array.isArray(d.entries) ? d.entries.slice(0, 15) : []
        };
      }
      // Fallback only if a custom/future backend exposes /v1/leaderboard?game_id=
      const r2 = await apiFetch(`/v1/leaderboard?game_id=${encodeURIComponent(slug)}`);
      if (r2.ok) {
        const d2 = await r2.json();
        return { game: slug, slug, metric: meta.metric, entries: Array.isArray(d2.entries) ? d2.entries.slice(0, 15) : [] };
      }
    } catch {}
    return { game: meta.lbGame, slug, metric: meta.metric, entries: [] };
  }

  async function fetchPersonalRecord(slug) {
    const targetSlug = slug || currentGameSlug();
    if (!targetSlug || targetSlug === "global") return null;
    const p = getProfile();
    if (!p.token) return null;
    const meta = getGameMeta(targetSlug);
    try {
      const r = await apiFetch(`/v1/me/${encodeURIComponent(meta.lbGame)}/${encodeURIComponent(meta.metric)}`, {
        headers: { "Authorization": "Bearer " + p.token }
      });
      if (!r.ok) return null;
      const d = await r.json();
      return {
        slug: targetSlug,
        game: meta.lbGame,
        metric: meta.metric,
        value: d.value ?? null,
        rank: d.rank ?? null,
        pending_value: d.pending_value ?? null
      };
    } catch {
      return null;
    }
  }

  // ==================== NOTIFICATIONS & SUPPORT TICKETS ====================
  function getLocalNotifs() {
    const list = loadJson(KEY_NOTIFS, []);
    return Array.isArray(list) ? list : [];
  }

  function pushNotification(text, meta) {
    const list = getLocalNotifs();
    list.unshift({
      text: String(text || ""),
      ts: new Date().toLocaleTimeString(),
      read: false,
      category: (meta && meta.category) || "system"
    });
    saveJson(KEY_NOTIFS, list.slice(0, 25));
    updateBadges();
  }

  function updateBadges() {
    const localUnread = getLocalNotifs().filter(n => !n.read).length;
    const totalNotifUnread = Math.max(serverUnreadNotifs, 0) + localUnread;
    const dot = document.getElementById("gndNotifDot");
    if (dot) {
      dot.textContent = String(totalNotifUnread);
      dot.classList.toggle("show", totalNotifUnread > 0);
    }
    const supDot = document.getElementById("gndSupportDot");
    if (supDot) {
      supDot.textContent = String(serverUnreadAdminReplies);
      supDot.classList.toggle("show", serverUnreadAdminReplies > 0);
    }
    const supHeadDot = document.getElementById("gndSupportHeadDot");
    if (supHeadDot) {
      supHeadDot.textContent = String(serverUnreadAdminReplies);
      supHeadDot.classList.toggle("show", serverUnreadAdminReplies > 0);
    }
  }

  async function fetchServerNotifications() {
    try {
      const p = getProfile();
      if (!p.token) {
        serverUnreadNotifs = 0;
        serverNotifsCache = [];
        updateBadges();
        return [];
      }
      const r = await apiFetch("/v1/notifications", {
        headers: { "Authorization": "Bearer " + p.token }
      });
      if (!r.ok) return serverNotifsCache;
      const d = await r.json();
      serverNotifsCache = Array.isArray(d.notifications) ? d.notifications : [];
      serverUnreadNotifs = Number.isFinite(Number(d.unread))
        ? Number(d.unread)
        : serverNotifsCache.filter(n => !n.is_read).length;
      updateBadges();
      return serverNotifsCache;
    } catch {
      return serverNotifsCache;
    }
  }

  function isSupportTeamReply(reply) {
    return reply.sender === "admin" || reply.sender === "GND Destek Ekibi";
  }

  async function markNotificationsRead() {
    // Mark local notifications read
    const localList = getLocalNotifs();
    localList.forEach(n => { n.read = true; });
    saveJson(KEY_NOTIFS, localList);

    // Mark seen admin replies read too
    const p = getProfile();
    const seen = loadJson(KEY_SEEN_REPLIES, {});
    const acc = accountKey(p);
    for (const t of serverTicketsCache) {
      const replies = Array.isArray(t.replies) ? t.replies : [];
      replies.forEach((r, idx) => {
        if (isSupportTeamReply(r) && r.body) {
          seen[`${acc}::${t.ticket_code}_${r.created_at || idx}`] = true;
        }
      });
    }
    saveJson(KEY_SEEN_REPLIES, seen);
    serverUnreadAdminReplies = 0;

    // Call live server POST /v1/notifications/read
    let serverOk = false;
    if (p.token) {
      try {
        const res = await apiFetch("/v1/notifications/read", {
          method: "POST",
          headers: { "Content-Type": "application/json", "Authorization": "Bearer " + p.token },
          body: JSON.stringify({})
        });
        serverOk = res.ok;
      } catch {}
    }
    serverUnreadNotifs = 0;
    serverNotifsCache = serverNotifsCache.map(n => Object.assign({}, n, { is_read: 1 }));
    updateBadges();
    return { ok: true, serverOk };
  }

  async function fetchServerTickets(forceEnsure) {
    try {
      let p = getProfile();
      if (!p.token) {
        if (!forceEnsure) {
          serverTicketsCache = [];
          serverUnreadAdminReplies = 0;
          updateBadges();
          return [];
        }
        p = await ensureSession();
      }
      lastSupportPollMs = Date.now();
      const res = await apiFetch(`/v1/support/tickets?client_token=${encodeURIComponent(p.token)}`);
      if (!res.ok) return serverTicketsCache;
      const data = await res.json();
      const tickets = Array.isArray(data.tickets) ? data.tickets : [];
      serverTicketsCache = tickets;

      const acc = accountKey(p);
      const seen = loadJson(KEY_SEEN_REPLIES, {});
      const notified = loadJson(KEY_NOTIFIED_REPLIES, {});
      let notifiedChanged = false;
      let unreadCount = 0;

      for (const t of tickets) {
        const replies = Array.isArray(t.replies) ? t.replies : [];
        replies.forEach((r, idx) => {
          if (isSupportTeamReply(r) && r.body) {
            const rk = `${acc}::${t.ticket_code}_${r.created_at || idx}`;
            if (!seen[rk]) {
              unreadCount += 1;
              if (!notified[rk]) {
                notified[rk] = true;
                notifiedChanged = true;
                pushNotification(
                  (isEn ? "Support Reply (" : "Destek Yanıtı (") + t.ticket_code + "): " + String(r.body).slice(0, 90),
                  { category: "support_reply" }
                );
              }
            }
          }
        });
      }
      if (notifiedChanged) saveJson(KEY_NOTIFIED_REPLIES, notified);
      serverUnreadAdminReplies = unreadCount;
      updateBadges();
      return tickets;
    } catch {
      return serverTicketsCache;
    }
  }

  async function flushQueue() {
    const q = loadJson(KEY_QUEUE, []);
    if (!Array.isArray(q) || !q.length) return;
    const remaining = [];
    for (const item of q) {
      try {
        const p = await ensureSession();
        const res = await apiFetch("/v1/support/tickets", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ ...item, client_token: p.token })
        });
        if (!res.ok) remaining.push(item);
      } catch {
        remaining.push(item);
      }
    }
    saveJson(KEY_QUEUE, remaining);
  }

  // ==================== GAMEPLAY SESSION TRACKING ====================
  function recordGamePlay(slug) {
    if (!slug) return;
    const p = getProfile();
    p.recent = [slug, ...p.recent.filter(x => x !== slug)].slice(0, 12);
    saveJson(KEY_PROFILE, p);

    const prevMeta = loadJson("gnd_web_meta_" + slug, null);
    updateWebMeta(slug, {
      sessions: ((prevMeta && Number(prevMeta.sessions)) || 0) + 1,
      last_played_at: Date.now()
    });

    if (gameOpenSentSlug !== slug) {
      gameOpenSentSlug = slug;
      const meta = getGameMeta(slug);
      sendAnalytics("game_open", {
        slug,
        version: meta.version,
        viewport_class: viewportClass()
      });
    }

    // Real event-driven achievement: explorer_3 (>= 3 distinct playable games)
    const distinctPlayable = new Set(p.recent.filter(x => PLAYABLE_SLUGS.includes(x)));
    if (distinctPlayable.size >= 3) {
      unlockAchievement("explorer_3", slug).catch(() => {});
    }
  }

  function handleGameLoaded(detail) {
    const slug = (detail && detail.slug) || currentGameSlug();
    if (!slug) return;
    const seq = (window.GNDWebPlayer && window.GNDWebPlayer.state && window.GNDWebPlayer.state.loadSeq) || 1;
    if (loadSuccessSentSeq === seq) return;
    loadSuccessSentSeq = seq;

    const meta = getGameMeta(slug);
    const loadMs = (detail && Number.isFinite(Number(detail.load_ms)))
      ? Number(detail.load_ms)
      : Math.max(0, Date.now() - sessionStartMs);
    sendAnalytics("load_success", { slug, load_ms: loadMs, version: meta.version });

    // Real event-driven achievement: first_play on real iframe load
    unlockAchievement("first_play", slug).catch(() => {});
  }

  function handleGameError(detail) {
    const slug = (detail && detail.slug) || currentGameSlug();
    const errorKind = (detail && detail.error_kind) || "iframe_error";
    sendAnalytics("load_error", { slug, error_kind: errorKind });
  }

  function sendGameEndOnce(slugOverride) {
    if (gameEndSent) return;
    const slug = slugOverride || currentGameSlug();
    if (!slug) return;
    gameEndSent = true;
    const prevMeta = loadJson("gnd_web_meta_" + slug, null);
    if (activePlaySec > 0) {
      updateWebMeta(slug, {
        total_active_sec: ((prevMeta && Number(prevMeta.total_active_sec)) || 0) + activePlaySec,
        last_played_at: Date.now()
      });
    }
    sendAnalytics("game_end", { slug, active_sec: activePlaySec });
  }

  function logoSrc() {
    const img = document.querySelector("header img[src*='gnd-studio']");
    return img ? img.getAttribute("src") : "/assets/gnd-studio.svg";
  }

  function gamePlayHref(slug) {
    const prefix = isEn ? "/en/oyna/index.html" : "/tr/oyna/index.html";
    return `${prefix}?game=${encodeURIComponent(slug)}`;
  }

  // ==================== UI MOUNTING ====================
  let openChatFn = () => {};
  let closeChatFn = () => {};
  let showProfileFn = () => {};
  let showNotifsFn = () => {};

  function mountUI() {
    // -------------------------------------------------------------------------
    // CRITICAL PRESERVATION: Phase 2 availableWidth=0 Two-Pass AdSense Fix
    // -------------------------------------------------------------------------
    const adSlots = Array.from(document.querySelectorAll(".v8-ad-slot"));
    const isDesktopAds = window.innerWidth >= 1120;
    let anyReady = false;
    // Pass 1: Remove inactive viewport <ins> nodes BEFORE any adsbygoogle.push(),
    // because adsbygoogle.js always claims uninitialized <ins class="adsbygoogle"> in DOM order.
    const activeInsList = [];
    adSlots.forEach(s => {
      const pos = s.getAttribute("data-ad-pos");
      const activeForViewport = (pos === "desktop" && isDesktopAds) || (pos === "mobile" && !isDesktopAds);
      const ins = s.querySelector("ins.adsbygoogle");
      if (s.getAttribute("data-ad-ready") === "true" && activeForViewport && ins && s.offsetWidth >= 120 && ins.offsetWidth >= 120) {
        anyReady = true;
        activeInsList.push(ins);
      } else {
        s.setAttribute("data-ad-ready", "false");
        if (ins) ins.remove();
      }
    });
    // Pass 2: Push strictly once per visible, non-zero-width active slot.
    activeInsList.forEach(ins => {
      if (!ins.getAttribute("data-gnd-pushed")) {
        ins.setAttribute("data-gnd-pushed", "1");
        try { (window.adsbygoogle = window.adsbygoogle || []).push({}); } catch {}
      }
    });
    const wrap = document.querySelector(".v8-play-wrap");
    if (wrap && !anyReady) wrap.classList.add("no-ads");
    // -------------------------------------------------------------------------

    const slug = currentGameSlug();
    selectedLbSlug = slug || "global";
    sessionStartMs = Date.now();
    if (slug) recordGamePlay(slug);

    // CRITICAL PRESERVATION: Emergency landscape-only Web guard
    if (slug === "emergency") {
      const rot = document.createElement("div");
      rot.id = "gndRotateOverlay";
      rot.style.cssText = "position:fixed;inset:0;z-index:9999;display:none;flex-direction:column;align-items:center;justify-content:center;gap:14px;background:rgba(7,10,18,0.96);color:#f8fafc;text-align:center;padding:24px;font-family:system-ui,sans-serif;";
      rot.innerHTML = `<div style="font-size:48px">📱↻</div><strong style="font-size:20px">${isEn ? "Rotate Your Device to Landscape" : "Telefonunuzu Yatay Çevirin"}</strong><p style="max-width:320px;color:#94a3b8;font-size:14px;margin:0">${isEn ? "GND Emergency Web requires landscape orientation for full city map control." : "GND Emergency Web sürümü geniş şehir haritası için yalnızca yatay modda oynanır."}</p>`;
      document.body.appendChild(rot);
      const checkOrient = () => {
        const isPortraitMobile = window.innerWidth < 900 && window.innerHeight > window.innerWidth;
        rot.style.display = isPortraitMobile ? "flex" : "none";
      };
      window.addEventListener("resize", checkOrient);
      window.addEventListener("orientationchange", checkOrient);
      checkOrient();
    }

    // Floating GND Support Chat Launcher with Unread Admin Reply Badge
    const fab = document.createElement("button");
    fab.type = "button";
    fab.className = "gnd-chat-fab";
    fab.id = "gndSupportFab";
    fab.innerHTML = `<img src="${logoSrc()}" alt="GND"/><span>${T.supportTitle}</span><span class="gnd-badge-dot" id="gndSupportDot">0</span>`;

    const panel = document.createElement("aside");
    panel.className = "gnd-chat-panel";
    panel.id = "gndSupportPanel";
    panel.innerHTML = `
      <div class="gnd-chat-head">
        <div class="gnd-chat-head-left">
          <img src="${logoSrc()}" alt="GND"/>
          <div>
            <strong>${T.supportTitle} <span class="gnd-badge-dot" id="gndSupportHeadDot">0</span></strong>
            <small>${T.supportSub}</small>
          </div>
        </div>
        <div class="gnd-chat-head-actions">
          <button type="button" class="gnd-chat-close" id="gndChatRefresh" title="${T.refresh}" aria-label="${T.refresh}">↻</button>
          <button type="button" class="gnd-chat-close" id="gndChatClose" aria-label="Close">×</button>
        </div>
      </div>
      <div class="gnd-chat-tools" id="gndChatTools">
        <span id="gndChatTicketCount"></span>
        <button type="button" class="gnd-mini-btn" id="gndMarkRepliesRead" style="display:none">${T.markRepliesRead}</button>
      </div>
      <div class="gnd-chat-body" id="gndChatBody"></div>
      <form class="gnd-chat-form" id="gndChatForm">
        <select id="gndChatCat">${T.cats.map(c => `<option value="${c.v}">${c.l}</option>`).join("")}</select>
        <textarea id="gndChatMsg" required minlength="5" placeholder="${T.msgPlaceholder}"></textarea>
        <label class="gnd-chat-meta"><input type="checkbox" id="gndChatMeta" checked style="width:auto"/> ${T.includeMeta}</label>
        <div class="gnd-chat-status" id="gndChatStatus"></div>
        <button type="submit" class="gnd-chat-send" id="gndChatSend">${T.send}</button>
      </form>
    `;

    const nav = document.querySelector("header nav");
    const notifBtn = document.createElement("button");
    notifBtn.type = "button";
    notifBtn.className = "gnd-nav-btn";
    notifBtn.id = "gndNotifBtn";
    notifBtn.innerHTML = `🔔 <span class="gnd-badge-dot" id="gndNotifDot">0</span>`;

    const profBtn = document.createElement("button");
    profBtn.type = "button";
    profBtn.className = "gnd-nav-btn";
    profBtn.id = "gndProfileBtn";
    const initP = getProfile();
    profBtn.textContent = `👤 ${initP.username || T.profileTitle}`;

    if (nav) nav.append(notifBtn, profBtn);

    const ecoModal = document.createElement("aside");
    ecoModal.className = "gnd-eco-modal";
    ecoModal.id = "gndEcoModal";
    ecoModal.innerHTML = `
      <div class="gnd-chat-head">
        <strong id="gndEcoTitle">${T.profileTitle}</strong>
        <button type="button" class="gnd-chat-close" id="gndEcoClose" aria-label="Close">×</button>
      </div>
      <div class="gnd-eco-tabs" id="gndEcoTabs">
        <button type="button" class="gnd-eco-tab" data-tab="profile">${T.tabProfile}</button>
        <button type="button" class="gnd-eco-tab" data-tab="rank">${T.tabRank}</button>
        <button type="button" class="gnd-eco-tab" data-tab="ach">${T.tabAch}</button>
        <button type="button" class="gnd-eco-tab" data-tab="notifs">${T.tabNotifs}</button>
      </div>
      <div class="gnd-eco-body" id="gndEcoBody"></div>
    `;

    document.body.append(ecoModal, fab, panel);

    // Ensure #v8SupportLink stays visible and opens in-page Support Chat!
    const v8Sup = document.getElementById("v8SupportLink");
    if (v8Sup) {
      v8Sup.style.display = "inline-flex";
      v8Sup.setAttribute("data-gnd-support", "1");
    }

    // Unified In-Page GND Support Chat click interceptor (zero page navigation, zero iframe interruption)
    document.addEventListener("click", (e) => {
      const target = e.target && e.target.closest
        ? e.target.closest("[data-gnd-support], #v8SupportLink, a[href]")
        : null;
      if (!target) return;
      if (panel.contains(target)) return;
      const isExplicit = target.id === "v8SupportLink" || target.hasAttribute("data-gnd-support");
      let isSupportLink = false;
      if (!isExplicit && target.tagName === "A") {
        const href = String(target.getAttribute("href") || "").toLowerCase();
        if (href && !href.startsWith("mailto:") && !href.startsWith("tel:")) {
          isSupportLink = /(?:^|\/)(?:destek|support)(?:\/|$|\?|#)/.test(href) || href.includes("/destek") || href.includes("/support");
        }
      }
      if (isExplicit || isSupportLink) {
        e.preventDefault();
        e.stopPropagation();
        openChat();
      }
    }, true);

    const cinemaBtn = document.getElementById("v8Cinema");
    if (cinemaBtn && wrap) cinemaBtn.addEventListener("click", () => wrap.classList.toggle("cinema-mode"));

    const favBtn = document.getElementById("v8FavBtn");
    if (favBtn && slug) {
      const syncFav = () => {
        const isFav = getProfile().favorites.includes(slug);
        favBtn.textContent = isFav ? (isEn ? "★ Favorited" : "★ Favoride") : (isEn ? "☆ Favorite" : "☆ Favori");
      };
      syncFav();
      favBtn.addEventListener("click", () => {
        const p = getProfile();
        const i = p.favorites.indexOf(slug);
        let added = false;
        if (i >= 0) {
          p.favorites.splice(i, 1);
        } else {
          p.favorites.unshift(slug);
          added = true;
        }
        saveJson(KEY_PROFILE, p);
        syncFav();
        // Real event-driven achievement: favorite_curator
        if (added) unlockAchievement("favorite_curator", slug).catch(() => {});
      });
    }

    // ==================== SUPPORT CHAT UI ====================
    async function renderChat() {
      const body = document.getElementById("gndChatBody");
      const countEl = document.getElementById("gndChatTicketCount");
      const markBtn = document.getElementById("gndMarkRepliesRead");
      if (!body) return;
      body.innerHTML = `<div class="gnd-msg sys">${T.welcome}</div>`;
      const tickets = await fetchServerTickets(true);
      const p = getProfile();
      const acc = accountKey(p);
      const seen = loadJson(KEY_SEEN_REPLIES, {});

      if (countEl) {
        countEl.textContent = isEn
          ? `${tickets.length} ticket(s) • ${serverUnreadAdminReplies} unread reply`
          : `${tickets.length} talep • ${serverUnreadAdminReplies} okunmamış yanıt`;
      }
      if (markBtn) {
        markBtn.style.display = serverUnreadAdminReplies > 0 ? "inline-flex" : "none";
      }

      for (const t of tickets.slice().reverse()) {
        body.innerHTML += `<div class="gnd-msg user">${esc(t.description)}<small>${esc(t.ticket_code)} • ${esc(t.status)}</small></div>`;
        const replies = Array.isArray(t.replies) ? t.replies : [];
        replies.forEach((r, idx) => {
          if (r.body) {
            const isAdm = isSupportTeamReply(r);
            const rk = `${acc}::${t.ticket_code}_${r.created_at || idx}`;
            const isUnread = isAdm && !seen[rk];
            body.innerHTML += `<div class="gnd-msg ${isAdm ? "sys" : "user"}${isUnread ? " unread" : ""}">${esc(r.body)}<small>${isAdm ? "GND Support" : T.guest} • ${esc(t.ticket_code)}${isUnread ? (isEn ? " • NEW" : " • YENİ") : ""}</small></div>`;
          }
        });
      }
      body.scrollTop = body.scrollHeight;
    }

    function openChat() {
      ecoModal.classList.remove("open");
      panel.classList.add("open");
      renderChat();
    }
    function closeChat() {
      panel.classList.remove("open");
    }
    openChatFn = openChat;
    closeChatFn = closeChat;

    fab.addEventListener("click", () => {
      if (panel.classList.toggle("open")) {
        ecoModal.classList.remove("open");
        renderChat();
      }
    });
    document.getElementById("gndChatClose").addEventListener("click", closeChat);
    document.getElementById("gndChatRefresh").addEventListener("click", () => renderChat());
    document.getElementById("gndMarkRepliesRead").addEventListener("click", async () => {
      await markNotificationsRead();
      renderChat();
    });

    document.getElementById("gndChatForm").addEventListener("submit", async (e) => {
      e.preventDefault();
      const btn = document.getElementById("gndChatSend");
      const msgEl = document.getElementById("gndChatMsg");
      const statusEl = document.getElementById("gndChatStatus");
      const cat = document.getElementById("gndChatCat").value;
      const text = msgEl.value.trim();
      if (text.length < 5) {
        if (statusEl) statusEl.textContent = T.msgTooShort;
        return;
      }
      if (statusEl) statusEl.textContent = "";
      btn.disabled = true;
      btn.textContent = T.sending;

      const meta = getGameMeta(slug || "ballstorm");
      const includeMeta = document.getElementById("gndChatMeta").checked;
      const techInfo = includeMeta
        ? { slug: meta.slug, version: meta.version, viewport: `${window.innerWidth}x${window.innerHeight}`, viewport_class: viewportClass(), lang: isEn ? "en" : "tr" }
        : {};
      const desc = includeMeta
        ? `${text}\n\n[Web | ${meta.slug} ${meta.version} | ${window.innerWidth}x${window.innerHeight}]`
        : text;
      const payload = {
        event_id: genEventId("sup"),
        game_id: apiGameId(slug || "ballstorm"),
        game_name: meta.name,
        game_version: meta.version,
        category: cat,
        subject: `[Web] ${meta.name} (${cat})`.slice(0, 110),
        description: desc.slice(0, 2400),
        locale: isEn ? "en" : "tr",
        tech_info: techInfo
      };
      try {
        const p = await ensureSession();
        const res = await apiFetch("/v1/support/tickets", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ ...payload, client_token: p.token })
        });
        if (!res.ok) throw new Error("HTTP_" + res.status);
        const d = await res.json().catch(() => ({}));
        msgEl.value = "";
        if (statusEl) statusEl.textContent = `${T.sentOk}${d.ticket_code ? " (" + d.ticket_code + ")" : ""} ✓`;
      } catch {
        const q = loadJson(KEY_QUEUE, []);
        q.push(payload);
        saveJson(KEY_QUEUE, q);
        pushNotification(T.queued);
        if (statusEl) statusEl.textContent = T.queued;
      }
      btn.disabled = false;
      btn.textContent = T.send;
      renderChat();
    });

    // ==================== GND PLAYER ECOSYSTEM MODAL ====================
    function syncEcoHeaderAndTabs() {
      const p = getProfile();
      const titleEl = document.getElementById("gndEcoTitle");
      if (titleEl) {
        if (activeEcoTab === "notifs") {
          titleEl.textContent = `🔔 ${T.notifs}`;
        } else {
          titleEl.textContent = p.username ? `👤 ${p.username}` : `${T.profileTitle}${p.id ? " (" + p.id.slice(0, 8) + ")" : ""}`;
        }
      }
      document.querySelectorAll("#gndEcoTabs .gnd-eco-tab").forEach(btn => {
        btn.classList.toggle("active", btn.getAttribute("data-tab") === activeEcoTab);
      });
    }

    async function renderProfileTab(body) {
      const p = getProfile();
      const meta = slug ? getGameMeta(slug) : null;
      const verRec = slug ? getCloudVersionRecord(p, slug) : { version: 0, conflictServerVersion: 0 };

      const authBlock = p.username
        ? `<div class="gnd-card">
             <div class="gnd-card-head">
               <span>✅ <strong>${esc(p.username)}</strong></span>
               <button id="gndLogoutBtn" type="button" class="v8-btn" style="padding:5px 10px">${T.logoutBtn}</button>
             </div>
           </div>`
        : `<div class="gnd-card">
             <strong class="gnd-card-title">${T.accountTitle}</strong>
             <input id="gndAccUser" class="gnd-input" placeholder="${isEn ? "Username (3-24)" : "Kullanıcı adı (3-24)"}" autocomplete="username"/>
             <input id="gndAccPass" class="gnd-input" type="password" placeholder="${isEn ? "Password (min 8)" : "Parola (en az 8)"}" autocomplete="current-password"/>
             <div style="display:flex;gap:6px;">
               <button id="gndAccReg" type="button" class="gnd-chat-send" style="flex:1;padding:8px">${T.registerBtn}</button>
               <button id="gndAccLog" type="button" class="v8-btn" style="flex:1;justify-content:center">${T.loginBtn}</button>
             </div>
             <small id="gndAccMsg" class="gnd-cloud-msg"></small>
           </div>`;

      const cloudStatusPill = verRec.conflictServerVersion > 0
        ? `<span class="gnd-pill warn">⚠ v${verRec.version} / Sunucu v${verRec.conflictServerVersion}</span>`
        : `<span class="gnd-pill${verRec.version > 0 ? " ok" : ""}">v${verRec.version} • ${meta ? meta.engine.toUpperCase() : ""}</span>`;

      const cloudBlock = VERIFIED_CLOUD_GAMES.has(slug)
        ? `<div class="gnd-card">
             <div class="gnd-card-head">
               <strong class="gnd-card-title">${T.cloudTitle} — ${esc(meta.name)}</strong>
               ${cloudStatusPill}
             </div>
             <div style="display:flex;gap:6px;">
               <button id="gndCloudUp" type="button" class="v8-btn" style="flex:1;justify-content:center">${T.cloudSaveBtn}</button>
               <button id="gndCloudDown" type="button" class="v8-btn" style="flex:1;justify-content:center">${T.cloudRestoreBtn}</button>
             </div>
             <small id="gndCloudMsg" class="gnd-cloud-msg${verRec.conflictServerVersion > 0 ? " warn" : ""}">${verRec.conflictServerVersion > 0 ? esc(T.conflictMsg(verRec.conflictServerVersion)) : ""}</small>
           </div>`
        : "";

      const artwork = await window.GNDWebPlayer?.loadArtwork();
      function gameChip(slug) {
        const game = artwork?.get(slug);
        const icon = game?.icon ? `<img alt="" src="${esc(game.icon)}" width="28" height="28">` : "";
        return `<a class="gnd-chip" href="${gamePlayHref(slug)}">${icon}${esc(game?.name || slug)}</a>`;
      }
      const emptyChips = `<small style="color:#8da0bd">-</small>`;
      const favChips = p.favorites.length ? p.favorites.map(gameChip).join("") : emptyChips;
      const recChips = p.recent.length ? p.recent.map(gameChip).join("") : emptyChips;

      body.innerHTML = `
        ${authBlock}
        ${cloudBlock}
        <div class="gnd-card">
          <strong class="gnd-card-title">${T.favs} (${p.favorites.length})</strong>
          <div class="gnd-chip-row">${favChips}</div>
        </div>
        <div class="gnd-card">
          <strong class="gnd-card-title">${T.recent} (${p.recent.length})</strong>
          <div class="gnd-chip-row">${recChips}</div>
        </div>
      `;

      const logoutBtn = document.getElementById("gndLogoutBtn");
      if (logoutBtn) {
        logoutBtn.addEventListener("click", () => {
          const cur = getProfile();
          cur.username = "";
          cur.token = "";
          cur.id = "";
          cur.achievements = [];
          saveJson(KEY_PROFILE, cur);
          serverUnreadNotifs = 0;
          serverNotifsCache = [];
          serverUnreadAdminReplies = 0;
          serverTicketsCache = [];
          serverAchievementsCache = [];
          profBtn.textContent = `👤 ${T.profileTitle}`;
          updateBadges();
          renderEcoModal("profile");
        });
      }

      const regBtn = document.getElementById("gndAccReg");
      if (regBtn) {
        regBtn.addEventListener("click", async () => {
          const u = document.getElementById("gndAccUser").value.trim();
          const pw = document.getElementById("gndAccPass").value;
          const msg = document.getElementById("gndAccMsg");
          try {
            const cur = await ensureSession();
            const r = await apiFetch("/v1/accounts/register", {
              method: "POST",
              headers: { "Content-Type": "application/json", "Authorization": "Bearer " + cur.token },
              body: JSON.stringify({ username: u, password: pw })
            });
            const d = await r.json().catch(() => ({}));
            if (!r.ok) { msg.className = "gnd-cloud-msg err"; msg.textContent = d.error || T.errSrv; return; }
            cur.username = d.username;
            cur.name = d.username;
            saveJson(KEY_PROFILE, cur);
            profBtn.textContent = `👤 ${cur.username}`;
            await Promise.all([fetchServerNotifications(), fetchServerAchievements(), fetchServerTickets(false)]);
            renderEcoModal("profile");
          } catch {
            msg.className = "gnd-cloud-msg err";
            msg.textContent = T.errSrv;
          }
        });
      }

      const logBtn = document.getElementById("gndAccLog");
      if (logBtn) {
        logBtn.addEventListener("click", async () => {
          const u = document.getElementById("gndAccUser").value.trim();
          const pw = document.getElementById("gndAccPass").value;
          const msg = document.getElementById("gndAccMsg");
          try {
            const r = await apiFetch("/v1/accounts/login", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ username: u, password: pw })
            });
            const d = await r.json().catch(() => ({}));
            if (!r.ok) { msg.className = "gnd-cloud-msg err"; msg.textContent = d.error || T.errLogin; return; }
            const cur = getProfile();
            const switchedAccount = cur.id && cur.id !== d.player_id;
            cur.id = d.player_id;
            cur.token = d.token;
            cur.username = d.username;
            cur.name = d.username;
            if (switchedAccount) cur.achievements = [];
            saveJson(KEY_PROFILE, cur);
            profBtn.textContent = `👤 ${cur.username}`;
            await Promise.all([fetchServerNotifications(), fetchServerAchievements(), fetchServerTickets(false)]);
            renderEcoModal("profile");
          } catch {
            msg.className = "gnd-cloud-msg err";
            msg.textContent = T.errSrv;
          }
        });
      }

      const upBtn = document.getElementById("gndCloudUp");
      if (upBtn && slug) {
        upBtn.addEventListener("click", async () => {
          const msg = document.getElementById("gndCloudMsg");
          upBtn.disabled = true;
          msg.className = "gnd-cloud-msg";
          msg.textContent = T.loading;
          try {
            const res = await saveCloud(slug);
            msg.className = "gnd-cloud-msg " + (res.ok ? "ok" : (res.conflict ? "warn" : "err"));
            msg.textContent = res.message || T.errConn;
          } catch {
            msg.className = "gnd-cloud-msg err";
            msg.textContent = T.errConn;
          } finally {
            upBtn.disabled = false;
          }
        });
      }

      const downBtn = document.getElementById("gndCloudDown");
      if (downBtn && slug) {
        downBtn.addEventListener("click", async () => {
          const msg = document.getElementById("gndCloudMsg");
          downBtn.disabled = true;
          msg.className = "gnd-cloud-msg";
          msg.textContent = T.loading;
          try {
            const res = await restoreCloud(slug);
            msg.className = "gnd-cloud-msg " + (res.ok && res.exists ? "ok" : "warn");
            msg.textContent = res.message || T.errConn;
          } catch {
            msg.className = "gnd-cloud-msg err";
            msg.textContent = T.errConn;
          } finally {
            downBtn.disabled = false;
          }
        });
      }
    }

    async function renderRankTab(body) {
      const target = selectedLbSlug || slug || "global";
      const opts = [
        `<option value="global"${target === "global" ? " selected" : ""}>🌍 ${T.globalLb}</option>`,
        ...PLAYABLE_SLUGS.map(s => `<option value="${s}"${target === s ? " selected" : ""}>${esc(GAME_API_MAP[s].name)}</option>`)
      ].join("");

      body.innerHTML = `
        <div class="gnd-card">
          <strong class="gnd-card-title">${T.leaderboard}</strong>
          <select id="gndLbSelect" class="gnd-input">${opts}</select>
          <div id="gndPrContainer"></div>
          <div id="gndLbContainer" class="gnd-lb-list"><small style="color:#8da0bd">${T.loading}</small></div>
        </div>
      `;

      const sel = document.getElementById("gndLbSelect");
      if (sel) {
        sel.addEventListener("change", () => {
          selectedLbSlug = sel.value;
          renderRankTab(body);
        });
      }

      const p = getProfile();
      const [lb, pr] = await Promise.all([
        fetchGameLeaderboard(target),
        target !== "global" ? fetchPersonalRecord(target) : Promise.resolve(null)
      ]);

      const prEl = document.getElementById("gndPrContainer");
      if (prEl && target !== "global") {
        const valText = (pr && pr.value !== null && pr.value !== undefined)
          ? `<strong>${esc(pr.value)}</strong>${pr.rank ? ` (#${pr.rank})` : ""}`
          : `<span style="color:#9fb0c9">${T.noRecord}</span>`;
        const pendingNote = (pr && pr.pending_value !== null && pr.pending_value !== undefined)
          ? ` <small style="color:#fcd34d">(${isEn ? "pending" : "onayda"}: ${esc(pr.pending_value)})</small>`
          : "";
        prEl.innerHTML = `<div class="gnd-pr-box"><span>🏅 ${T.personalRecord} (${esc(lb.metric)})</span><span>${valText}${pendingNote}</span></div>`;
      }

      const lbEl = document.getElementById("gndLbContainer");
      if (lbEl) {
        if (!lb.entries || !lb.entries.length) {
          lbEl.innerHTML = `<small style="color:#8da0bd">${T.noEntries}</small>`;
        } else {
          lbEl.innerHTML = lb.entries.map(e => {
            const val = e.value !== undefined ? e.value : e.total_value;
            const isMe = p.id && e.player_id === p.id;
            return `<div class="gnd-lb-row${isMe ? " me" : ""}">
              <span><span class="gnd-lb-rank">#${esc(e.rank)}</span> <strong>${esc(e.name)}</strong></span>
              <span class="gnd-lb-val">${esc(val)}</span>
            </div>`;
          }).join("");
        }
      }
    }

    async function renderAchTab(body) {
      body.innerHTML = `<div class="gnd-card"><small style="color:#8da0bd">${T.loading}</small></div>`;
      const serverList = await fetchServerAchievements();
      const p = getProfile();
      const serverMap = new Map(serverList.map(a => [a.achievement_id, a]));
      const allIds = Array.from(new Set([...Object.keys(ACHIEVEMENT_DEFS), ...p.achievements, ...serverList.map(a => a.achievement_id)]));
      const unlockedCount = allIds.filter(id => p.achievements.includes(id) || serverMap.has(id)).length;

      const itemsHtml = allIds.map(id => {
        const def = ACHIEVEMENT_DEFS[id] || { icon: "🏆", title: id, desc: "" };
        const srv = serverMap.get(id);
        const isUnlocked = p.achievements.includes(id) || Boolean(srv);
        const dateStr = srv && srv.unlocked_at ? new Date(srv.unlocked_at * 1000).toLocaleDateString() : "";
        return `<div class="gnd-ach-item${isUnlocked ? "" : " locked"}">
          <div>
            <strong>${def.icon} ${esc(def.title)}</strong>
            ${def.desc ? `<small>${esc(def.desc)}</small>` : ""}
          </div>
          <span class="gnd-pill${isUnlocked ? " ok" : ""}">${isUnlocked ? (dateStr || T.unlockedLabel) : T.lockedLabel}</span>
        </div>`;
      }).join("");

      body.innerHTML = `
        <div class="gnd-card">
          <div class="gnd-card-head">
            <strong class="gnd-card-title">${T.ach}</strong>
            <span class="gnd-pill ok">${unlockedCount} / ${allIds.length}</span>
          </div>
          <div class="gnd-ach-list">${itemsHtml}</div>
        </div>
      `;
    }

    async function renderNotifsTab(body) {
      body.innerHTML = `<div class="gnd-card"><small style="color:#8da0bd">${T.loading}</small></div>`;
      const srvList = await fetchServerNotifications();
      const localList = getLocalNotifs();
      const merged = [
        ...srvList.map(n => ({
          text: n.message,
          ts: n.created_at ? new Date(n.created_at * 1000).toLocaleTimeString() : "",
          unread: !n.is_read,
          source: "server"
        })),
        ...localList.map(n => ({
          text: n.text,
          ts: n.ts || "",
          unread: !n.read,
          source: "local"
        }))
      ];
      const hasUnread = merged.some(n => n.unread) || serverUnreadNotifs > 0 || serverUnreadAdminReplies > 0;
      const listHtml = merged.length
        ? merged.map(n => `<div class="gnd-msg sys${n.unread ? " unread" : ""}">${esc(n.text)}<small>${esc(n.ts)}${n.unread ? (isEn ? " • Unread" : " • Okunmadı") : ""}</small></div>`).join("")
        : `<div class="gnd-msg sys">${T.noNotifs}</div>`;

      body.innerHTML = `
        <div class="gnd-card">
          <div class="gnd-card-head">
            <strong class="gnd-card-title">${T.notifs}</strong>
            <button type="button" class="gnd-mini-btn" id="gndMarkNotifsRead"${hasUnread ? "" : " disabled"}>${T.markAllRead}</button>
          </div>
          <div style="display:flex;flex-direction:column;gap:8px">${listHtml}</div>
        </div>
      `;

      const markBtn = document.getElementById("gndMarkNotifsRead");
      if (markBtn) {
        markBtn.addEventListener("click", async () => {
          markBtn.disabled = true;
          await markNotificationsRead();
          showToast(T.allReadOk);
          renderNotifsTab(body);
        });
      }
    }

    async function renderEcoModal(tab) {
      activeEcoTab = tab || activeEcoTab || "profile";
      panel.classList.remove("open");
      ecoModal.classList.add("open");
      syncEcoHeaderAndTabs();
      const body = document.getElementById("gndEcoBody");
      if (!body) return;
      if (activeEcoTab === "rank") await renderRankTab(body);
      else if (activeEcoTab === "ach") await renderAchTab(body);
      else if (activeEcoTab === "notifs") await renderNotifsTab(body);
      else await renderProfileTab(body);
    }

    showProfileFn = (tab) => renderEcoModal(tab || "profile");
    showNotifsFn = () => renderEcoModal("notifs");

    document.querySelectorAll("#gndEcoTabs .gnd-eco-tab").forEach(btn => {
      btn.addEventListener("click", () => renderEcoModal(btn.getAttribute("data-tab")));
    });

    profBtn.addEventListener("click", () => renderEcoModal("profile"));
    notifBtn.addEventListener("click", () => renderEcoModal("notifs"));
    document.getElementById("gndEcoClose").addEventListener("click", () => ecoModal.classList.remove("open"));

    // ==================== GAME LIFECYCLE & ACTIVE PLAY TIMERS ====================
    window.addEventListener("gnd:game-loaded", (e) => handleGameLoaded(e.detail));
    window.addEventListener("gnd:game-error", (e) => handleGameError(e.detail));
    window.addEventListener("gnd:game-restart", (e) => {
      if (activePlaySec > 0) sendAnalytics("game_end", { slug: (e.detail && e.detail.slug) || slug, active_sec: activePlaySec });
      activePlaySec = 0;
      heartbeat30Sent = false;
      heartbeat120Sent = false;
      gameEndSent = false;
    });

    // If gnd-player.js already finished loading before gnd-platform.js mounted
    if (window.GNDWebPlayer && window.GNDWebPlayer.state && window.GNDWebPlayer.state.loaded) {
      handleGameLoaded({
        slug: window.GNDWebPlayer.state.slug,
        load_ms: window.GNDWebPlayer.state.loadMs
      });
    } else if (slug) {
      const iframe = document.getElementById("v8Frame");
      if (iframe) {
        iframe.addEventListener("load", () => {
          if (iframe.src && iframe.src !== "about:blank") {
            handleGameLoaded({ slug, load_ms: Math.max(0, Date.now() - sessionStartMs) });
          }
        });
      }
    }

    // Active play duration timer (ONLY ticks while tab is visible on a game page!)
    if (slug) {
      setInterval(() => {
        if (document.visibilityState !== "visible") return;
        activePlaySec += 1;
        if (!heartbeat30Sent && activePlaySec >= 30) {
          heartbeat30Sent = true;
          sendAnalytics("active_play", { slug, active_sec: 30 });
        }
        if (!dedicatedUnlocked && activePlaySec >= 60) {
          dedicatedUnlocked = true;
          unlockAchievement("dedicated_player", slug).catch(() => {});
        }
        if (!heartbeat120Sent && activePlaySec >= 120) {
          heartbeat120Sent = true;
          sendAnalytics("active_play", { slug, active_sec: 120 });
        }
      }, 1000);

      window.addEventListener("pagehide", () => sendGameEndOnce(slug));
    }

    // Gentle visibility-aware support reply polling (45s interval, zero floods)
    setInterval(() => {
      if (document.visibilityState !== "visible") return;
      const p = getProfile();
      if (!p.token) return;
      fetchServerTickets(false);
      fetchServerNotifications();
    }, 45000);

    document.addEventListener("visibilitychange", () => {
      if (document.visibilityState === "visible" && Date.now() - lastSupportPollMs > 20000) {
        const p = getProfile();
        if (p.token) {
          fetchServerTickets(false);
          fetchServerNotifications();
        }
      }
    });

    updateBadges();
    window.addEventListener("online", flushQueue);
    flushQueue();
    if (getProfile().token) {
      fetchServerTickets(false);
      fetchServerNotifications();
    }

    if ("serviceWorker" in navigator) {
      navigator.serviceWorker.register("/sw.js").catch(() => {});
    }
  }

  const publicAPI = {
    version: "12.12",
    games: GAME_API_MAP,
    getProfile,
    ensureSession,
    recordGamePlay,
    pushNotification,
    // Cloud Save (HTML5 localStorage + Godot IndexedDB /userfs)
    saveCloud,
    restoreCloud,
    getCloudState,
    readGodotUserFS,
    writeGodotUserFS,
    captureGameLocalStorage,
    // Support Chat
    openSupport: () => openChatFn(),
    closeSupport: () => closeChatFn(),
    refreshSupport: () => fetchServerTickets(true),
    // Achievements, Leaderboards, Personal Records & Notifications
    unlockAchievement,
    getAchievements: fetchServerAchievements,
    getLeaderboard: fetchGameLeaderboard,
    getPersonalRecord: fetchPersonalRecord,
    getNotifications: fetchServerNotifications,
    markNotificationsRead,
    // Analytics (Zero PII)
    trackEvent: sendAnalytics,
    // Modal openers
    openProfile: (tab) => showProfileFn(tab),
    openNotifications: () => showNotifsFn()
  };

  window.GNDPlatform = publicAPI;
  window.GNDPlatformV12 = publicAPI;

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", mountUI);
  else mountUI();
})();
