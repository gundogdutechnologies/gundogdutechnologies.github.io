/* Gündoğdu Technologies — GND Platform V12 Ecosystem (Support Chat, Guest Player Profile, Favorites, Achievements, Notifications) */
(function () {
  if (window.GNDPlatformV12) return;
  const API_BASE = "https://api.gundogdutechnologies.com";
  const KEY_PROFILE = "gnd_v12_player_profile";
  const KEY_TICKETS = "gnd_v12_support_history";
  const KEY_QUEUE = "gnd_v12_support_queue";
  const KEY_NOTIFS = "gnd_v12_notifications";

  const isEn = (document.documentElement.lang || "tr").toLowerCase().startsWith("en");
  const T = isEn ? {
    supportTitle: "GND Support",
    supportSub: "In-page support • Your game stays open",
    catLabel: "Category",
    cats: ["Game Bug", "Technical Support", "Account & Save", "Suggestion & Feedback", "GND Web", "GND Apps", "General"],
    msgPlaceholder: "Describe your issue or feedback...",
    send: "Send Message",
    sending: "Sending...",
    includeMeta: "Include technical info (game, browser, resolution)",
    welcome: "Automated notice: Your message is delivered directly to the Gündoğdu Technologies support queue. Replies appear here.",
    profileTitle: "GND Player",
    guest: "Guest Player",
    favs: "Favorites",
    recent: "Recently Played",
    ach: "Achievements",
    notifs: "Notifications",
    noNotifs: "No notifications yet.",
    savedOk: "Saved",
    queued: "Offline: saved to retry queue."
  } : {
    supportTitle: "GND Support",
    supportSub: "Sayfa içi destek • Oyununuz açık kalır",
    catLabel: "Kategori",
    cats: ["Oyun Hatası", "Teknik Destek", "Hesap & Kayıt", "Öneri & Geri Bildirim", "GND Web", "GND Apps", "Genel Destek"],
    msgPlaceholder: "Sorununuzu veya geri bildiriminizi yazın...",
    send: "Mesaj Gönder",
    sending: "Gönderiliyor...",
    includeMeta: "Teknik bilgiyi ekle (oyun, tarayıcı, çözünürlük)",
    welcome: "Otomatik bilgilendirme: Mesajınız doğrudan Gündoğdu Technologies destek kuyruğuna iletilir. Yönetici yanıtları burada görünür.",
    profileTitle: "GND Oyuncu",
    guest: "Misafir Oyuncu",
    favs: "Favoriler",
    recent: "Son Oynananlar",
    ach: "Başarımlar",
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
        id: "GND-" + Math.random().toString(36).slice(2, 8).toUpperCase(),
        name: T.guest,
        favorites: [],
        recent: [],
        achievements: ["first_visit"]
      };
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

  function toggleFavorite(slug) {
    if (!slug) return false;
    const p = getProfile();
    const idx = p.favorites.indexOf(slug);
    if (idx >= 0) p.favorites.splice(idx, 1);
    else p.favorites.unshift(slug);
    saveJson(KEY_PROFILE, p);
    return idx < 0;
  }

  function pushNotification(text) {
    const list = loadJson(KEY_NOTIFS, []);
    list.unshift({ text, ts: new Date().toLocaleTimeString(), read: false });
    saveJson(KEY_NOTIFS, list.slice(0, 20));
    updateBadges();
  }

  async function flushQueue() {
    const q = loadJson(KEY_QUEUE, []);
    if (!q.length) return;
    const remaining = [];
    for (const item of q) {
      try {
        const res = await fetch(API_BASE + "/v1/support/tickets", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(item)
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

  function mountUI() {
    // Hide unapproved empty ad slots and expand stage
    const adSlots = document.querySelectorAll(".v8-ad-slot");
    let anyReady = false;
    adSlots.forEach(s => {
      if (s.getAttribute("data-ad-ready") === "true") anyReady = true;
      else s.setAttribute("data-ad-ready", "false");
    });
    const wrap = document.querySelector(".v8-play-wrap");
    if (wrap && !anyReady) wrap.classList.add("no-ads");

    const slug = currentGameSlug();
    if (slug) recordGamePlay(slug);

    // Floating Support Chat Button + Panel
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
        <select id="gndChatCat">${T.cats.map(c => `<option value="${c}">${c}</option>`).join("")}</select>
        <textarea id="gndChatMsg" required placeholder="${T.msgPlaceholder}"></textarea>
        <label class="gnd-chat-meta"><input type="checkbox" id="gndChatMeta" checked style="width:auto"/> ${T.includeMeta}</label>
        <button type="submit" class="gnd-chat-send" id="gndChatSend">${T.send}</button>
      </form>
    `;

    // Mount Player & Notifications cleanly inside top <header><nav> (no bottom-left overflow)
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

    if (nav) {
      nav.append(notifBtn, profBtn);
    }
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

    // Unify Support: header Destek link opens in-page Support Chat, remove duplicate Web Player Support button
    document.querySelectorAll("header nav a[href*='destek'], header nav a[href*='support']").forEach(a => {
      a.addEventListener("click", (e) => { e.preventDefault(); openChat(); });
    });
    const dupSup = document.getElementById("v8SupportLink");
    if (dupSup) dupSup.style.display = "none";

    function renderChat() {
      const body = document.getElementById("gndChatBody");
      const hist = loadJson(KEY_TICKETS, []);
      body.innerHTML = `<div class="gnd-msg sys">${T.welcome}</div>` + hist.map(m =>
        `<div class="gnd-msg ${m.role === 'user' ? 'user' : 'sys'}">${m.text}<small>${m.meta || ""}</small></div>`
      ).join("");
      body.scrollTop = body.scrollHeight;
    }

    function openChat() { panel.classList.add("open"); renderChat(); }
    fab.addEventListener("click", () => panel.classList.toggle("open") && renderChat());
    document.getElementById("gndChatClose").addEventListener("click", () => panel.classList.remove("open"));

    // Hook existing "GND Support" button in Web Player so it opens in-page chat instead of navigating away
    const supBtn = document.getElementById("v8SupportLink");
    if (supBtn) {
      supBtn.addEventListener("click", (e) => { e.preventDefault(); openChat(); });
    }

    document.getElementById("gndChatForm").addEventListener("submit", async (e) => {
      e.preventDefault();
      const btn = document.getElementById("gndChatSend");
      const msgEl = document.getElementById("gndChatMsg");
      const cat = document.getElementById("gndChatCat").value;
      const text = msgEl.value.trim();
      if (!text) return;
      btn.disabled = true; btn.textContent = T.sending;
      const p = getProfile();
      const includeMeta = document.getElementById("gndChatMeta").checked;
      const payload = {
        game_id: slug || "gnd_web_platform",
        player_id: p.id,
        category: cat,
        subject: `[Web] ${cat}`,
        message: includeMeta ? `${text}\n\n[Web | ${screen.width}x${screen.height} | ${navigator.userAgent.slice(0, 80)}]` : text
      };
      const hist = loadJson(KEY_TICKETS, []);
      hist.push({ role: "user", text, meta: `${cat} • ${new Date().toLocaleTimeString()}` });
      try {
        const res = await fetch(API_BASE + "/v1/support/tickets", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload)
        });
        if (res.ok) {
          const data = await res.json().catch(() => ({}));
          const tid = data.ticket_id || data.id || "OK";
          hist.push({ role: "sys", text: isEn ? `Ticket received (#${tid}).` : `Talebiniz alındı (#${tid}).`, meta: "GND Support" });
        } else {
          throw new Error("HTTP " + res.status);
        }
      } catch {
        const q = loadJson(KEY_QUEUE, []);
        q.push(payload);
        saveJson(KEY_QUEUE, q);
        hist.push({ role: "sys", text: T.queued, meta: "Offline Queue" });
      }
      saveJson(KEY_TICKETS, hist.slice(-30));
      msgEl.value = "";
      btn.disabled = false; btn.textContent = T.send;
      renderChat();
    });

    function showProfile() {
      const p = getProfile();
      document.getElementById("gndEcoTitle").textContent = `${T.profileTitle} (${p.id})`;
      document.getElementById("gndEcoBody").innerHTML = `
        <div style="display:flex;gap:8px;">
          <input id="gndNickInput" value="${p.name}" style="flex:1;padding:8px;border-radius:8px;border:1px solid rgba(255,255,255,0.16);background:#0a101b;color:#fff"/>
          <button id="gndNickSave" class="gnd-chat-send" style="padding:8px 12px">${T.savedOk}</button>
        </div>
        <div><strong>${T.favs}:</strong> ${p.favorites.length ? p.favorites.map(f => `<span class="gnd-chip">★ ${f}</span>`).join(" ") : "-"}</div>
        <div><strong>${T.recent}:</strong> ${p.recent.length ? p.recent.map(r => `<span class="gnd-chip">${r}</span>`).join(" ") : "-"}</div>
        <div><strong>${T.ach}:</strong> ${p.achievements.map(a => `<span class="gnd-chip">🏆 ${a}</span>`).join(" ")}</div>
      `;
      ecoModal.classList.add("open");
      document.getElementById("gndNickSave").addEventListener("click", () => {
        p.name = document.getElementById("gndNickInput").value.trim() || T.guest;
        saveJson(KEY_PROFILE, p);
      });
    }

    function showNotifs() {
      const list = loadJson(KEY_NOTIFS, []);
      list.forEach(n => n.read = true);
      saveJson(KEY_NOTIFS, list);
      updateBadges();
      document.getElementById("gndEcoTitle").textContent = T.notifs;
      document.getElementById("gndEcoBody").innerHTML = list.length
        ? list.map(n => `<div class="gnd-msg sys">${n.text}<small>${n.ts}</small></div>`).join("")
        : `<div class="gnd-msg sys">${T.noNotifs}</div>`;
      ecoModal.classList.add("open");
    }

    document.getElementById("gndProfileBtn").addEventListener("click", showProfile);
    document.getElementById("gndNotifBtn").addEventListener("click", showNotifs);
    document.getElementById("gndEcoClose").addEventListener("click", () => ecoModal.classList.remove("open"));
    updateBadges();
    window.addEventListener("online", flushQueue);
    flushQueue();

    // Register safe PWA Service Worker
    if ("serviceWorker" in navigator) {
      navigator.serviceWorker.register("/sw.js").catch(() => {});
    }
  }

  window.GNDPlatformV12 = { getProfile, toggleFavorite, recordGamePlay, pushNotification };
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", mountUI);
  else mountUI();
})();
