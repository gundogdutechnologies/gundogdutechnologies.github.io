/* Gündoğdu Technologies — GND Platform V12 Ecosystem (Live A32 client_token Support Chat, Guest Player Profile, Live Leaderboard, Favorites, Achievements, Notifications) */
(function () {
  if (window.GNDPlatformV12) return;
  const API_BASE = "https://api.gundogdutechnologies.com";
  const KEY_PROFILE = "gnd_v12_player_profile";
  const KEY_QUEUE = "gnd_v12_support_queue";
  const KEY_NOTIFS = "gnd_v12_notifications";
  const KEY_SEEN_REPLIES = "gnd_v12_seen_replies";

  const isEn = (document.documentElement.lang || "tr").toLowerCase().startsWith("en");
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
    msgPlaceholder: "Describe your issue or feedback...",
    send: "Send Message",
    sending: "Sending...",
    includeMeta: "Include technical info (game, browser, resolution)",
    welcome: "Automated notice: Your message is delivered directly to Gündoğdu Technologies support. Admin replies appear here automatically.",
    profileTitle: "GND Player",
    guest: "Guest Player",
    favs: "Favorites",
    recent: "Recently Played",
    ach: "Achievements",
    leaderboard: "Global Leaderboard",
    notifs: "Notifications",
    noNotifs: "No notifications yet.",
    savedOk: "Saved",
    queued: "Offline: saved to retry queue."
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
    msgPlaceholder: "Sorununuzu veya geri bildiriminizi yazın...",
    send: "Mesaj Gönder",
    sending: "Gönderiliyor...",
    includeMeta: "Teknik bilgiyi ekle (oyun, tarayıcı, çözünürlük)",
    welcome: "Otomatik bilgilendirme: Mesajınız doğrudan Gündoğdu Technologies destek sistemine iletilir. Yönetici yanıtları burada görünür.",
    profileTitle: "GND Oyuncu",
    guest: "Misafir Oyuncu",
    favs: "Favoriler",
    recent: "Son Oynananlar",
    ach: "Başarımlar",
    leaderboard: "Global Sıralama",
    notifs: "Bildirimler",
    noNotifs: "Henüz bildirim yok.",
    savedOk: "Kaydedildi",
    queued: "Çevrimdışı: yeniden deneme kuyruğuna alındı."
  };

  function loadJson(key, fallback) {
    try { return JSON.parse(localStorage.getItem(key) || "null") ?? fallback; } catch { return fallback; }
  }
  function saveJson(key, val) {
    try { localStorage.setItem(key, JSON.stringify(val)); } catch {}
  }

  function getProfile() {
    let p = loadJson(KEY_PROFILE, null);
    if (!p) {
      p = {
        id: "",
        token: "",
        name: "GND_" + Math.random().toString(36).slice(2, 7).toUpperCase(),
        favorites: [],
        recent: [],
        achievements: ["first_visit"]
      };
      saveJson(KEY_PROFILE, p);
    }
    return p;
  }

  async function ensureSession() {
    const p = getProfile();
    if (p.token && p.id) return p;
    const res = await fetch(API_BASE + "/v1/players", {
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

  function currentGameSlug() {
    return new URLSearchParams(location.search).get("game") || "";
  }

  function recordGamePlay(slug) {
    if (!slug) return;
    const p = getProfile();
    p.recent = [slug, ...p.recent.filter(x => x !== slug)].slice(0, 8);
    if (!p.achievements.includes("first_game")) {
      p.achievements.push("first_game");
      pushNotification(isEn ? "Achievement Unlocked: First Game!" : "Başarım Kazanıldı: İlk Oyun!");
    }
    saveJson(KEY_PROFILE, p);
  }

  function pushNotification(text) {
    const list = loadJson(KEY_NOTIFS, []);
    list.unshift({ text, ts: new Date().toLocaleTimeString(), read: false });
    saveJson(KEY_NOTIFS, list.slice(0, 20));
    updateBadges();
  }

  async function fetchServerTickets() {
    try {
      const p = await ensureSession();
      const res = await fetch(`${API_BASE}/v1/support/tickets?client_token=${encodeURIComponent(p.token)}`);
      if (!res.ok) return [];
      const data = await res.json();
      const tickets = Array.isArray(data.tickets) ? data.tickets : [];
      const seen = loadJson(KEY_SEEN_REPLIES, {});
      let changed = false;
      for (const t of tickets) {
        const replies = Array.isArray(t.replies) ? t.replies : [];
        for (const r of replies) {
          if (r.sender === "admin" && r.body) {
            const rk = `${t.ticket_code}_${r.created_at || 0}`;
            if (!seen[rk]) {
              seen[rk] = true;
              changed = true;
              pushNotification((isEn ? "Support Reply (" : "Destek Yanıtı (") + t.ticket_code + "): " + String(r.body).slice(0, 80));
            }
          }
        }
      }
      if (changed) saveJson(KEY_SEEN_REPLIES, seen);
      return tickets;
    } catch {
      return [];
    }
  }

  async function flushQueue() {
    const q = loadJson(KEY_QUEUE, []);
    if (!q.length) return;
    const remaining = [];
    for (const item of q) {
      try {
        const p = await ensureSession();
        const res = await fetch(API_BASE + "/v1/support/tickets", {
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

  function logoSrc() {
    const img = document.querySelector("header img[src*='gnd-studio']");
    return img ? img.getAttribute("src") : "/assets/gnd-studio.svg";
  }

  function updateBadges() {
    const notifs = loadJson(KEY_NOTIFS, []);
    const unread = notifs.filter(n => !n.read).length;
    const dot = document.getElementById("gndNotifDot");
    if (dot) {
      dot.textContent = String(unread);
      dot.classList.toggle("show", unread > 0);
    }
  }

  function esc(s) {
    return String(s || "").replace(/[&<>"']/g, m => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", "\"": "&quot;", "'": "&#39;" }[m]));
  }

  function mountUI() {
    const adSlots = document.querySelectorAll(".v8-ad-slot");
    const isDesktopAds = window.innerWidth >= 1120;
    let anyReady = false;
    adSlots.forEach(s => {
      const pos = s.getAttribute("data-ad-pos");
      const activeForViewport = (pos === "desktop" && isDesktopAds) || (pos === "mobile" && !isDesktopAds);
      if (s.getAttribute("data-ad-ready") === "true" && activeForViewport) {
        anyReady = true;
        const ins = s.querySelector("ins.adsbygoogle");
        if (ins && !ins.getAttribute("data-gnd-pushed")) {
          ins.setAttribute("data-gnd-pushed", "1");
          try { (window.adsbygoogle = window.adsbygoogle || []).push({}); } catch {}
        }
      } else {
        s.setAttribute("data-ad-ready", "false");
      }
    });
    const wrap = document.querySelector(".v8-play-wrap");
    if (wrap && !anyReady) wrap.classList.add("no-ads");

    const slug = currentGameSlug();
    if (slug) recordGamePlay(slug);

    // Emergency landscape-only Web guard (animated rotate prompt on portrait mobile)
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

    const fab = document.createElement("button");
    fab.type = "button";
    fab.className = "gnd-chat-fab";
    fab.id = "gndSupportFab";
    fab.innerHTML = `<img src="${logoSrc()}" alt="GND"/><span>${T.supportTitle}</span>`;

    const panel = document.createElement("aside");
    panel.className = "gnd-chat-panel";
    panel.id = "gndSupportPanel";
    panel.innerHTML = `
      <div class="gnd-chat-head">
        <div class="gnd-chat-head-left">
          <img src="${logoSrc()}" alt="GND"/>
          <div><strong>${T.supportTitle}</strong><small>${T.supportSub}</small></div>
        </div>
        <button type="button" class="gnd-chat-close" id="gndChatClose" aria-label="Close">×</button>
      </div>
      <div class="gnd-chat-body" id="gndChatBody"></div>
      <form class="gnd-chat-form" id="gndChatForm">
        <select id="gndChatCat">${T.cats.map(c => `<option value="${c.v}">${c.l}</option>`).join("")}</select>
        <textarea id="gndChatMsg" required placeholder="${T.msgPlaceholder}"></textarea>
        <label class="gnd-chat-meta"><input type="checkbox" id="gndChatMeta" checked style="width:auto"/> ${T.includeMeta}</label>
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
    profBtn.textContent = `👤 ${T.profileTitle}`;

    if (nav) nav.append(notifBtn, profBtn);

    const ecoModal = document.createElement("aside");
    ecoModal.className = "gnd-eco-modal";
    ecoModal.id = "gndEcoModal";
    ecoModal.innerHTML = `
      <div class="gnd-chat-head">
        <strong id="gndEcoTitle">${T.profileTitle}</strong>
        <button type="button" class="gnd-chat-close" id="gndEcoClose">×</button>
      </div>
      <div class="gnd-eco-body" id="gndEcoBody"></div>
    `;

    document.body.append(ecoModal, fab, panel);

    document.querySelectorAll("header nav a[href*='destek'], header nav a[href*='support']").forEach(a => {
      a.addEventListener("click", (e) => { e.preventDefault(); openChat(); });
    });
    const dupSup = document.getElementById("v8SupportLink");
    if (dupSup) dupSup.style.display = "none";

    // Wire Web Player V2 Cinema Mode & Favorite buttons
    const cinemaBtn = document.getElementById("v8Cinema");
    if (cinemaBtn && wrap) {
      cinemaBtn.addEventListener("click", () => wrap.classList.toggle("cinema-mode"));
    }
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
        if (i >= 0) p.favorites.splice(i, 1); else p.favorites.unshift(slug);
        saveJson(KEY_PROFILE, p);
        syncFav();
      });
    }

    async function renderChat() {
      const body = document.getElementById("gndChatBody");
      body.innerHTML = `<div class="gnd-msg sys">${T.welcome}</div>`;
      const tickets = await fetchServerTickets();
      for (const t of tickets.slice().reverse()) {
        body.innerHTML += `<div class="gnd-msg user">${esc(t.description)}<small>${esc(t.ticket_code)} • ${esc(t.status)}</small></div>`;
        const replies = Array.isArray(t.replies) ? t.replies : [];
        for (const r of replies) {
          if (r.body) {
            const isAdm = r.sender === "admin";
            body.innerHTML += `<div class="gnd-msg ${isAdm ? "sys" : "user"}">${esc(r.body)}<small>${isAdm ? "GND Support" : T.guest} • ${esc(t.ticket_code)}</small></div>`;
          }
        }
      }
      body.scrollTop = body.scrollHeight;
    }

    function openChat() { panel.classList.add("open"); renderChat(); }
    fab.addEventListener("click", () => { if (panel.classList.toggle("open")) renderChat(); });
    document.getElementById("gndChatClose").addEventListener("click", () => panel.classList.remove("open"));

    document.getElementById("gndChatForm").addEventListener("submit", async (e) => {
      e.preventDefault();
      const btn = document.getElementById("gndChatSend");
      const msgEl = document.getElementById("gndChatMsg");
      const cat = document.getElementById("gndChatCat").value;
      const text = msgEl.value.trim();
      if (!text) return;
      btn.disabled = true; btn.textContent = T.sending;
      const includeMeta = document.getElementById("gndChatMeta").checked;
      const desc = includeMeta ? `${text}\n\n[Web | ${screen.width}x${screen.height} | ${navigator.userAgent.slice(0, 80)}]` : text;
      const payload = {
        game_id: slug || "ballstorm",
        category: cat,
        subject: `[Web] ${cat}`,
        description: desc
      };
      try {
        const p = await ensureSession();
        const res = await fetch(API_BASE + "/v1/support/tickets", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ ...payload, client_token: p.token })
        });
        if (!res.ok) throw new Error("HTTP_" + res.status);
        msgEl.value = "";
      } catch {
        const q = loadJson(KEY_QUEUE, []);
        q.push(payload);
        saveJson(KEY_QUEUE, q);
        pushNotification(T.queued);
      }
      btn.disabled = false; btn.textContent = T.send;
      renderChat();
    });

    async function showProfile() {
      const p = getProfile();
      document.getElementById("gndEcoTitle").textContent = `${T.profileTitle}${p.id ? " (" + p.id.slice(0, 8) + ")" : ""}`;
      document.getElementById("gndEcoBody").innerHTML = `
        <div style="display:flex;gap:8px;">
          <input id="gndNickInput" value="${esc(p.name)}" style="flex:1;padding:8px;border-radius:8px;border:1px solid rgba(255,255,255,0.16);background:#0a101b;color:#fff"/>
          <button id="gndNickSave" class="gnd-chat-send" style="padding:8px 12px">${T.savedOk}</button>
        </div>
        <div><strong>${T.favs}:</strong> ${p.favorites.length ? p.favorites.map(f => `<span class="gnd-chip">★ ${esc(f)}</span>`).join(" ") : "-"}</div>
        <div><strong>${T.recent}:</strong> ${p.recent.length ? p.recent.map(r => `<span class="gnd-chip">${esc(r)}</span>`).join(" ") : "-"}</div>
        <div><strong>${T.ach}:</strong> ${p.achievements.map(a => `<span class="gnd-chip">🏆 ${esc(a)}</span>`).join(" ")}</div>
        <div id="gndLbBox"><strong>${T.leaderboard}:</strong> <small style="color:#8da0bd">...</small></div>
      `;
      ecoModal.classList.add("open");
      document.getElementById("gndNickSave").addEventListener("click", () => {
        p.name = document.getElementById("gndNickInput").value.trim() || T.guest;
        saveJson(KEY_PROFILE, p);
      });
      try {
        const r = await fetch(API_BASE + "/v1/leaderboards/global?limit=5");
        const d = await r.json();
        const rows = (d.entries || []).map(e => `<div>#${e.rank} <strong>${esc(e.name)}</strong> — ${e.total_value}</div>`).join("");
        document.getElementById("gndLbBox").innerHTML = `<strong>${T.leaderboard}:</strong><div style="margin-top:6px;display:grid;gap:4px">${rows || "-"}</div>`;
      } catch {}
    }

    function showNotifs() {
      const list = loadJson(KEY_NOTIFS, []);
      list.forEach(n => n.read = true);
      saveJson(KEY_NOTIFS, list);
      updateBadges();
      document.getElementById("gndEcoTitle").textContent = T.notifs;
      document.getElementById("gndEcoBody").innerHTML = list.length
        ? list.map(n => `<div class="gnd-msg sys">${esc(n.text)}<small>${esc(n.ts)}</small></div>`).join("")
        : `<div class="gnd-msg sys">${T.noNotifs}</div>`;
      ecoModal.classList.add("open");
    }

    document.getElementById("gndProfileBtn").addEventListener("click", showProfile);
    document.getElementById("gndNotifBtn").addEventListener("click", showNotifs);
    document.getElementById("gndEcoClose").addEventListener("click", () => ecoModal.classList.remove("open"));
    updateBadges();
    window.addEventListener("online", flushQueue);
    flushQueue();
    fetchServerTickets();

    if ("serviceWorker" in navigator) {
      navigator.serviceWorker.register("/sw.js").catch(() => {});
    }
  }

  window.GNDPlatformV12 = { getProfile, ensureSession, recordGamePlay, pushNotification };
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", mountUI);
  else mountUI();
})();
