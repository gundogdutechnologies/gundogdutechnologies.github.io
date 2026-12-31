/* Gündoğdu Technologies — Ortak HTML5/Capacitor GND Destek Modülü (GND-GDS V1.0) */
(() => {
  "use strict";
  if (window.GNDSupportUI) return;

  const curScript = document.currentScript;
  const GAME_ID = (curScript && curScript.dataset.gameId) || (window.GNDServices && window.GNDServices.game) || "gnd_web";
  const GAME_NAME = (curScript && curScript.dataset.gameName) || document.title || "GND Oyun";
  const GAME_VER = (curScript && curScript.dataset.gameVersion) || (window.GNDServices && window.GNDServices.version) || "1.0.0";
  const STORE_KEY = "gnd_support_v1_" + GAME_ID;

  const STATUS_TR = {
    pending: "Gönderim bekliyor",
    new: "Gönderildi",
    read: "İnceleniyor",
    in_review: "İnceleniyor",
    in_progress: "İnceleniyor",
    replied: "Yanıtlandı",
    resolved: "Çözüldü",
    closed: "Kapatıldı",
    archived: "Kapatıldı"
  };

  function getApiBase() {
    const qa = localStorage.getItem("gnd_qa_endpoint");
    if (qa && qa.trim()) return qa.trim().replace(/\/+$/, "");
    const cfg = window.GNDServices && (window.GNDServices.supportApiBase || window.GNDServices.apiBase);
    if (cfg && cfg.startsWith("https://")) return cfg.replace(/\/+$/, "");
    return "";
  }

  function loadStore() {
    try {
      const raw = JSON.parse(localStorage.getItem(STORE_KEY) || "{}");
      if (!raw.token || raw.token.length < 16) {
        const arr = new Uint8Array(16);
        (crypto.getRandomValues ? crypto.getRandomValues(arr) : arr.fill(42));
        raw.token = Array.from(arr, b => b.toString(16).padStart(2, "0")).join("");
      }
      raw.tickets = Array.isArray(raw.tickets) ? raw.tickets : [];
      raw.queue = Array.isArray(raw.queue) ? raw.queue : [];
      raw.draft = raw.draft || { category: "bug", subject: "", description: "" };
      localStorage.setItem(STORE_KEY, JSON.stringify(raw));
      return raw;
    } catch {
      return { token: "gnd" + Date.now() + "fallbacktoken123", tickets: [], queue: [], draft: { category: "bug", subject: "", description: "" } };
    }
  }

  function saveStore(st) {
    try { localStorage.setItem(STORE_KEY, JSON.stringify(st)); } catch {}
  }

  const style = document.createElement("style");
  style.textContent = `
    #gndSupFab{position:fixed;right:12px;bottom:12px;z-index:99990;background:rgba(10,20,40,.92);color:#eef9ff;border:1.5px solid #2de6ff;border-radius:999px;padding:10px 16px;min-height:44px;font:700 14px/1 system-ui,sans-serif;cursor:pointer;box-shadow:0 4px 16px rgba(0,0,0,.45)}
    #gndSupBack{position:fixed;inset:0;z-index:99995;background:rgba(4,9,20,.86);display:none;align-items:center;justify-content:center;padding:12px}
    #gndSupBack.open{display:flex}
    #gndSupCard{width:min(460px,96vw);max-height:86vh;display:flex;flex-direction:column;background:#0d1831;color:#eef9ff;border:2px solid #2de6ff;border-radius:16px;padding:14px;font-family:system-ui,-apple-system,sans-serif;box-sizing:border-box}
    #gndSupHead{display:flex;align-items:center;justify-content:space-between;gap:8px;margin-bottom:8px}
    #gndSupHead h3{margin:0;font-size:20px}
    #gndSupClose{background:#1c2948;color:#ff7f9a;border:1px solid #ff6584;border-radius:8px;width:44px;height:44px;font-size:18px;cursor:pointer}
    .gnd-tabs{display:flex;gap:8px;margin-bottom:8px}
    .gnd-tab{flex:1;min-height:46px;padding:10px;border-radius:10px;border:1px solid #355b94;background:#101c36;color:#cfe8ff;font-weight:700;font-size:15px;cursor:pointer}
    .gnd-tab.act{background:#163659;border-color:#2de6ff;color:#fff}
    #gndSupBody{overflow-y:auto;-webkit-overflow-scrolling:touch;flex:1;display:flex;flex-direction:column;gap:8px}
    .gnd-inp{width:100%;box-sizing:border-box;background:#0a152b;color:#eef9ff;border:1.5px solid #355b94;border-radius:10px;padding:11px 12px;min-height:48px;font-size:16px;font-family:inherit}
    .gnd-inp:focus{outline:none;border-color:#2de6ff}
    textarea.gnd-inp{height:22vh;min-height:92px;max-height:170px;resize:vertical;overflow-y:auto}
    #gndSupSend{background:#0f4d61;color:#fff;border:1.5px solid #2de6ff;border-radius:10px;padding:12px;min-height:48px;font-weight:700;font-size:16px;cursor:pointer}
    #gndSupSend:disabled{opacity:.55}
    #gndSupMsg{font-size:15px;min-height:18px;color:#ffd166}
    .gnd-tk{background:#11203d;border:1px solid #33588f;border-radius:10px;padding:9px 10px;margin-bottom:7px;font-size:15px}
    .gnd-rep{margin-top:5px;padding-left:8px;border-left:2px solid #6ef5a5;color:#8ef7c0;font-size:15px}
  `;
  document.head.appendChild(style);

  const fab = document.createElement("button");
  fab.id = "gndSupFab";
  fab.type = "button";
  fab.textContent = "GND Destek";
  if (document.getElementById("footerSupportBtn")) {
    fab.style.display = "none";
  }
  document.body.appendChild(fab);

  const back = document.createElement("div");
  back.id = "gndSupBack";
  back.innerHTML = `
    <div id="gndSupCard" role="dialog" aria-modal="true">
      <div id="gndSupHead">
        <div><h3>GND DESTEK MERKEZİ</h3><small style="color:#7dd3fc">${GAME_NAME} · v${GAME_VER}</small></div>
        <button id="gndSupClose" type="button">✕</button>
      </div>
      <div class="gnd-tabs">
        <button class="gnd-tab act" data-tab="new" type="button">Yeni Talep</button>
        <button class="gnd-tab" data-tab="list" type="button">Taleplerim (0)</button>
        <button class="gnd-tab" data-tab="dev" type="button" style="border-color:#f59e0b;color:#fde68a">★ Destekle</button>
      </div>
      <div id="gndSupBody">
        <div id="gndSupForm" style="display:flex;flex-direction:column;gap:8px">
          <select id="gndSupCat" class="gnd-inp">
            <option value="bug">Hata Bildir</option>
            <option value="suggestion">Öneri Gönder</option>
            <option value="ad">Reklam Sorunu</option>
            <option value="billing">Ödeme / Satın Alma</option>
            <option value="other">Genel Destek</option>
          </select>
          <input id="gndSupSubj" class="gnd-inp" type="text" maxlength="100" inputmode="text" placeholder="Konu (en az 3 karakter)" />
          <textarea id="gndSupDesc" class="gnd-inp" maxlength="2000" inputmode="text" placeholder="Sorunu veya önerini kısaca açıkla..."></textarea>
          <div id="gndSupMsg"></div>
          <button id="gndSupSend" type="button">DESTEK TALEBİ GÖNDER</button>
        </div>
        <div id="gndSupList" style="display:none">
          <button id="gndSupRef" class="gnd-tab" type="button" style="width:100%;margin-bottom:8px">Yanıtları Yenile</button>
          <div id="gndSupItems"></div>
        </div>
        <div id="gndSupDev" style="display:none;flex-direction:column;gap:10px;padding:4px 2px">
          <div style="font-size:1.15rem;font-weight:700;color:#fbbf24">Geliştiriciyi Destekle · Gündoğdu Technologies</div>
          <div style="font-size:1rem;line-height:1.5;color:#e6f0fa">Oyunlarımız bağımsız olarak geliştirilmektedir. Google Play üzerinden değerlendirme yaparak veya önerilerinizi paylaşarak bize destek olabilirsiniz.</div>
          <button id="gndDevFb" class="gnd-tab act" type="button" style="min-height:48px;font-size:1rem">Öneri / Geri Bildirim Gönder</button>
          <div style="font-size:.92rem;color:#cbd5e1">Destekçi paketleri Google Play Faturalandırma aktif edildiğinde burada listelenecektir.</div>
        </div>
      </div>
    </div>`;
  document.body.appendChild(back);

  const card = back.querySelector("#gndSupCard");
  const subjEl = back.querySelector("#gndSupSubj");
  const descEl = back.querySelector("#gndSupDesc");
  const catEl = back.querySelector("#gndSupCat");
  const msgEl = back.querySelector("#gndSupMsg");
  const sendBtn = back.querySelector("#gndSupSend");
  const formDiv = back.querySelector("#gndSupForm");
  const listDiv = back.querySelector("#gndSupList");
  const devDiv = back.querySelector("#gndSupDev");
  const itemsDiv = back.querySelector("#gndSupItems");
  const tabNew = back.querySelector('[data-tab="new"]');
  const tabList = back.querySelector('[data-tab="list"]');
  const tabDev = back.querySelector('[data-tab="dev"]');
  let sending = false;

  // Adapt card height to Android visualViewport when soft keyboard opens
  if (window.visualViewport) {
    window.visualViewport.addEventListener("resize", () => {
      if (!back.classList.contains("open")) return;
      card.style.maxHeight = Math.max(240, window.visualViewport.height - 24) + "px";
      const act = document.activeElement;
      if (act === subjEl || act === descEl) {
        setTimeout(() => act.scrollIntoView({ block: "nearest", behavior: "smooth" }), 50);
      }
    });
  }

  function syncDraft() {
    const st = loadStore();
    st.draft = { category: catEl.value, subject: subjEl.value, description: descEl.value };
    saveStore(st);
  }
  subjEl.addEventListener("input", syncDraft);
  descEl.addEventListener("input", syncDraft);
  catEl.addEventListener("change", syncDraft);

  function renderList() {
    const st = loadStore();
    tabList.textContent = `Taleplerim (${st.tickets.length + st.queue.length})`;
    itemsDiv.innerHTML = "";
    st.queue.forEach(q => {
      const d = document.createElement("div");
      d.className = "gnd-tk";
      d.innerHTML = `<div style="color:#ffd166"><b>[Gönderim bekliyor]</b> · ${q.category}</div><div>${q.subject}</div>`;
      itemsDiv.appendChild(d);
    });
    if (!st.tickets.length && !st.queue.length) {
      itemsDiv.innerHTML = '<div style="color:#cbd5e1;font-size:15px">Henüz gönderilmiş destek talebin yok.</div>';
      return;
    }
    st.tickets.forEach(t => {
      const d = document.createElement("div");
      d.className = "gnd-tk";
      const stLbl = STATUS_TR[t.status] || "Gönderildi";
      let html = `<div style="color:#6ef5a5"><b>#${t.ticket_code}</b> · ${stLbl}</div><div style="margin-top:3px"><b>${t.subject}</b></div>`;
      (t.replies || []).forEach(r => {
        html += `<div class="gnd-rep"><b>${r.sender || "GND Destek Ekibi"}:</b> ${r.body}</div>`;
      });
      d.innerHTML = html;
      itemsDiv.appendChild(d);
    });
  }

  async function flushQueue() {
    const base = getApiBase();
    if (!base) return;
    const st = loadStore();
    if (!st.queue.length) return;
    const remaining = [];
    for (const item of st.queue) {
      try {
        const res = await fetch(base + "/api/support/tickets", {
          method: "POST",
          headers: { "Content-Type": "application/json", "Accept": "application/json" },
          body: JSON.stringify(item)
        });
        if (res.ok) {
          const data = await res.json();
          if (data && data.ticket_code) {
            st.tickets.unshift({
              ticket_code: data.ticket_code,
              category: item.category,
              subject: item.subject,
              description: item.description,
              status: data.status || "new",
              replies: []
            });
            continue;
          }
        }
        remaining.push(item);
      } catch {
        remaining.push(item);
      }
    }
    st.queue = remaining;
    saveStore(st);
    renderList();
  }

  async function refreshTickets() {
    await flushQueue();
    const base = getApiBase();
    const st = loadStore();
    if (!base) { renderList(); return; }
    try {
      const url = `${base}/api/support/tickets?client_token=${encodeURIComponent(st.token)}&game_id=${encodeURIComponent(GAME_ID)}`;
      const res = await fetch(url, { headers: { "Accept": "application/json" } });
      if (res.ok) {
        const data = await res.json();
        if (data && Array.isArray(data.tickets)) {
          st.tickets = data.tickets;
          saveStore(st);
        }
      }
    } catch {}
    renderList();
  }

  async function submitTicket() {
    if (sending) return;
    const subj = subjEl.value.trim();
    const desc = descEl.value.trim();
    if (subj.length < 3 || desc.length < 8) {
      msgEl.style.color = "#ff9e5e";
      msgEl.textContent = "Lütfen en az 3 karakter konu ve 8 karakter mesaj girin.";
      return;
    }
    const st = loadStore();
    const eventId = "ev_" + Date.now() + "_" + Math.random().toString(36).slice(2, 10);
    const payload = {
      game_id: GAME_ID,
      game_name: GAME_NAME,
      game_version: GAME_VER,
      client_token: st.token,
      event_id: eventId,
      category: catEl.value,
      subject: subj,
      description: desc,
      locale: "tr"
    };
    const base = getApiBase();
    if (!base) {
      st.queue.push(payload);
      st.draft = { category: "bug", subject: "", description: "" };
      subjEl.value = ""; descEl.value = "";
      saveStore(st); renderList();
      msgEl.style.color = "#ffd166";
      msgEl.textContent = "Sunucu bağlantısı yok — talep çevrimdışı kuyruğa alındı (Gönderim bekliyor).";
      return;
    }
    sending = true; sendBtn.disabled = true;
    msgEl.style.color = "#75e6ff"; msgEl.textContent = "Gönderiliyor...";
    try {
      const res = await fetch(base + "/api/support/tickets", {
        method: "POST",
        headers: { "Content-Type": "application/json", "Accept": "application/json" },
        body: JSON.stringify(payload)
      });
      const data = await res.json().catch(() => null);
      if (res.ok && data && data.ticket_code) {
        st.tickets.unshift({ ticket_code: data.ticket_code, category: payload.category, subject: subj, description: desc, status: data.status || "new", replies: [] });
        st.draft = { category: "bug", subject: "", description: "" };
        subjEl.value = ""; descEl.value = "";
        saveStore(st); renderList();
        msgEl.style.color = "#6ef5a5";
        msgEl.textContent = "Talep alındı · Numara: " + data.ticket_code;
      } else {
        st.queue.push(payload); saveStore(st); renderList();
        msgEl.style.color = "#ffd166";
        msgEl.textContent = "Sunucu yanıt vermedi — çevrimdışı kuyruğa alındı (Gönderim bekliyor).";
      }
    } catch {
      st.queue.push(payload); saveStore(st); renderList();
      msgEl.style.color = "#ffd166";
      msgEl.textContent = "Bağlantı yok — talep çevrimdışı kuyruğa alındı, bağlantı gelince otomatik gönderilecek.";
    } finally {
      sending = false; sendBtn.disabled = false;
    }
  }

  function switchTab(t) {
    tabNew.classList.toggle("act", t === "new");
    tabList.classList.toggle("act", t === "list");
    if (tabDev) tabDev.classList.toggle("act", t === "dev");
    formDiv.style.display = t === "new" ? "flex" : "none";
    listDiv.style.display = t === "list" ? "block" : "none";
    if (devDiv) devDiv.style.display = t === "dev" ? "flex" : "none";
    if (t === "list") refreshTickets();
  }

  function openPlatformSupport() {
    if (window.parent === window) return false;
    try {
      const platform = window.parent.GNDPlatform;
      if (typeof platform?.openSupport !== "function") return false;
      platform.openSupport();
      return true;
    } catch {
      return false;
    }
  }

  function open() {
    if (openPlatformSupport()) return;
    const st = loadStore();
    catEl.value = st.draft.category || "bug";
    subjEl.value = st.draft.subject || "";
    descEl.value = st.draft.description || "";
    msgEl.textContent = "";
    back.classList.add("open");
    switchTab("new");
    renderList();
  }

  function close() {
    syncDraft();
    if (document.activeElement === subjEl || document.activeElement === descEl) {
      document.activeElement.blur();
    }
    back.classList.remove("open");
  }

  fab.addEventListener("click", open);
  back.querySelector("#gndSupClose").addEventListener("click", close);
  tabNew.addEventListener("click", () => switchTab("new"));
  tabList.addEventListener("click", () => switchTab("list"));
  if (tabDev) tabDev.addEventListener("click", () => switchTab("dev"));
  const devFb = back.querySelector("#gndDevFb");
  if (devFb) devFb.addEventListener("click", () => switchTab("new"));
  sendBtn.addEventListener("click", submitTicket);
  back.querySelector("#gndSupRef").addEventListener("click", refreshTickets);
  window.addEventListener("online", flushQueue);
  document.addEventListener("keydown", e => {
    if (e.key === "Escape" && back.classList.contains("open")) {
      if (document.activeElement === subjEl || document.activeElement === descEl) {
        document.activeElement.blur();
      } else {
        close();
      }
    }
  });

  window.GNDSupportUI = { open, close, openPlatformSupport, refreshTickets, flushQueue };
})();
