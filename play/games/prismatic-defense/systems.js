(() => {
  "use strict";

  const id = name => document.getElementById(name);

  const storagePrefix = window.GNDServices.localQA ? "gnd.prismatic.lab." : "gnd.prismatic.";
  function read(key, fallback) {
    try { return JSON.parse(localStorage.getItem(storagePrefix + key)) ?? fallback; }
    catch { return fallback; }
  }
  let storageWarningShown = false;
  function write(key, value) {
    try {
      localStorage.setItem(storagePrefix + key, JSON.stringify(value));
      return true;
    } catch {
      if (!storageWarningShown && ["run", "stats", "combatEconomy", "onlineQueueV3", "qa.onlineQueueV3"].includes(key)) {
        storageWarningShown = true;
        setTimeout(() => {
          const en = settings.lang === "en";
          window.alert(en ? "Progress could not be saved on this device." : "İlerleme bu cihazda kaydedilemedi.");
        }, 0);
      }
      return false;
    }
  }

  const savedSettings = read("settings", {});
  const settings = Object.assign({
    lang: "tr",
    theme: "neon_void",
    quality: "high",
    fps: 60,
    music: 55,
    effects: 80,
    shake: true,
    vibration: true,
    menuAnimations: true,
    showFps: false
  }, savedSettings);

  if (window.GNDCosmetics) {
    settings.theme = window.GNDCosmetics.normalizeTheme(settings.theme);
  }

  const loadout = Object.assign(
    window.GNDCosmetics ? window.GNDCosmetics.defaultLoadout(settings.theme) : { theme: "neon_void", core: "classic", prism: "crystal", laser: "spectrum", particle: "shards" },
    read("cosmetics", {})
  );
  loadout.theme = window.GNDCosmetics ? window.GNDCosmetics.normalizeTheme(settings.theme) : loadout.theme;

  const labels = {
    score_general:["Genel · Skor","General · Score"],wave_general:["Genel · Dalga","General · Wave"],pureScore:["Saf Ustalık · Skor","Pure Mastery · Score"],pureWave:["Saf Ustalık · Dalga","Pure Mastery · Wave"],
    adRevive:["Reklam izle ve canlan","Watch ad to revive"],adDouble:["Reklam izle · 2× kristal","Watch ad · 2× crystals"],adUnavailable:["Ödüllü reklam kullanılamıyor.","Rewarded ad unavailable."],adClosed:["Reklam tamamlanmadı.","Ad closed without reward."],adLoading:["Reklam hazırlanıyor…","Preparing ad…"],adRewarded:["Kristaller ikiye katlandı.","Crystals doubled."],
    menuAnimations:["Ana menü animasyonları","Main menu animations"],showFps:["FPS göstergesi","FPS counter"],labArea:["Etkileşimli prizma laboratuvarı","Interactive prism laboratory"],labBrand:["GND marka animasyonu","GND brand animation"],
    shop:["Mağaza","Shop"],equipment:["Ekipman","Equipment"],upgradeTitle:["Oturum geliştirmesi","Run upgrade"],upgradeDesc:["Bir ücretsiz geliştirme seç.","Choose one free upgrade."],
    crystals:["Prizma Kristali","Prism Crystals"],types:["Prizmalar","Prisms"],sets:["Kozmetik setleri","Cosmetic sets"],buy:["Satın al","Buy"],buyConfirm:["Ürünü satın almak istiyor musun?","Purchase this item?"],
    purchaseHistory:["Satın alma geçmişi","Purchase history"], insufficient:["Yetersiz kristal","Insufficient crystals"],equipLimit:["En fazla üç farklı prizma seç.","Choose up to three distinct prisms."],needOne:["En az bir prizma seç.","Choose at least one prism."],
    legacyRecord:["V2 rekoru","V2 record"],crystalsEarned:["Kazanılan kristal","Crystals earned"],seasonV3:["Combat Evolution · Sezon 3","Combat Evolution · Season 3"],queuedSupport:["Gönderim kuyruğunda","Queued for delivery"],
    intro: ["Gelen lazerleri yansıtmak için prizma çiz.", "Draw prisms to reflect incoming lasers."],
    start: ["Yeni Oyun", "New Game"],
    continue: ["Devam Et", "Continue"],
    records: ["Rekorlar", "Records"],
    skins: ["Görünümler", "Skins"],
    howToPlay: ["Nasıl Oynanır", "How to Play"],
    settings: ["Ayarlar", "Settings"],
    menu: ["Ana Menü", "Main Menu"],
    lang: ["Dil", "Language"],
    theme: ["Atmosfer Teması", "Atmosphere Theme"],
    quality: ["Grafik Kalitesi", "Graphics Quality"],
    fps: ["Kare Hızı", "Frame Rate"],
    music: ["Müzik", "Music"],
    effects: ["Ses Efektleri", "Sound Effects"],
    vibration: ["Titreşim", "Vibration"],
    shake: ["Ekran Sarsıntısı", "Screen Shake"],
    neon_void: ["Neon Void", "Neon Void"],
    nebula: ["Nebula", "Nebula"],
    solaris: ["Solaris", "Solaris"],
    cryo: ["Cryo", "Cryo"],
    low: ["Düşük", "Low"],
    medium: ["Orta", "Medium"],
    high: ["Yüksek", "High"],
    score: ["Rekor Skor", "High Score"],
    games: ["Tamamlanan Oyun", "Completed Runs"],
    wave: ["En Yüksek Dalga", "Highest Wave"],
    reflections: ["Yansıma", "Reflections"],
    reflectionsTotal: ["Toplam Yansıma", "Total Reflections"],
    backGame: ["Ana menü için tekrar bas", "Press again for main menu"],
    backMenu: ["Çıkış için tekrar bas", "Press again to exit"],
    exit: ["Oyundan çıkılsın mı?", "Exit the game?"],
    world: ["Sıralama", "Rankings"],
    worldFull: ["Dünya Sıralaması", "World Rankings"],
    connect: ["Profil Oluştur", "Create Profile"],
    playerName: ["Oyuncu adı", "Player name"],
    guest: ["Yerel Oyuncu", "Local Player"],
    personal: ["Kişisel Rekor", "Personal Best"],
    worldRank: ["Dünya Sırası", "World Rank"],
    connectionLbl: ["Sunucu Durumu", "Server Status"],
    deleteAccount: ["Çevrimiçi Hesabı Sil", "Delete Online Account"],
    deleteConfirm: ["Çevrimiçi hesabın ve skorların silinsin mi?", "Delete your online account and scores?"],
    day: ["Günlük", "Daily"],
    week: ["Haftalık", "Weekly"],
    month: ["Aylık", "Monthly"],
    all: ["Tüm Zamanlar", "All Time"],
    catScore: ["Skor", "Score"],
    catWave: ["Dalga", "Wave"],
    waveUnit: ["Dalga %", "Wave %"],
    online: ["Çevrimiçi", "Online"],
    offline: ["Çevrimdışı", "Offline"],
    unconfigured: ["Yerel Mod", "Local Mode"],
    maintenance: ["Bakım Modu", "Maintenance"],
    update: ["Play Güncellemesi", "Check Play Update"],
    stale: ["Önbellek", "Cached"],
    requiredUpdate: ["Güncelleme Gerekli", "Update Required"],
    empty: ["Henüz gösterilecek skor yok", "No scores to display yet"],
    checking: ["Bağlantı kontrol ediliyor…", "Checking connection…"],
    earlier: ["Önceki", "Previous"],
    later: ["Sonraki", "Next"],
    support: ["GND Destek", "GND Support"],
    policy: ["Gizlilik Politikası", "Privacy Policy"],
    privacy: ["Gizlilik Seçenekleri", "Privacy Options"],
    review: ["Play Değerlendirmesi", "Rate on Play"],
    signIn: ["Play Games Girişi", "Play Games Sign-In"],
    unavailable: ["İşlem şu anda kullanılamıyor", "Currently unavailable"],
    current: ["Güncelleme bulunamadı", "Up to date"],
    authenticated: ["Play Games bağlandı", "Play Games connected"],
    supportWeb: ["Destek Sitesi", "Support Website"],
    subject: ["Konu", "Subject"],
    message: ["Açıklama", "Description"],
    sendTicket: ["Talebi Gönder", "Send Ticket"],
    savedDraft: ["Taslak cihazda kaydedildi", "Draft saved on device"],
    myTickets: ["Taleplerim", "My Tickets"],
    runsStarted: ["Başlatılan Oyun", "Games Started"],
    testAd: ["Test Reklamı", "Test Ad"],
    not_required: ["Gizlilik formu gerekmiyor", "No privacy form required"],
    close: ["Kapat", "Close"],
    bestCombo: ["En İyi Kombo", "Best Combo"],
    destroyed: ["Yok Edilen", "Destroyed"],
    destroyedTotal: ["Yok Edilen Düşman", "Enemies Destroyed"],
    playTime: ["Toplam Oynama Süresi", "Total Play Time"],
    longestRun: ["Hayatta Kalma", "Survival"],
    longestRunTotal: ["En Uzun Hayatta Kalma", "Longest Survival"],
    placed: ["Prizma", "Prisms"],
    placedTotal: ["Kullanılan Prizma", "Prisms Placed"],
    shocks: ["Şok Kullanımı", "Shockwaves Used"],
    shockActive: ["ŞOK DALGASI AKTİF", "SHOCKWAVE ACTIVE"],
    exitAction: ["Çıkış", "Exit"],
    waveStart: ["DALGA % BAŞLADI", "WAVE % STARTED"],
    waveClear: ["DALGA % TEMİZLENDİ", "WAVE % CLEARED"],
    broken: ["PRİZMA KIRILDI!", "PRISM SHATTERED!"],
    pierced: ["KALKAN DELİNDİ!", "SHIELD PIERCED!"],
    shieldDown: ["KALKAN KIRILDI", "SHIELD DOWN"],
    angle: ["AÇILI +", "ANGLE +"],
    overwriteTitle: ["Kayıtlı Oyun Var", "Saved Run Found"],
    overwriteDesc: ["Yeni oyun başlatırsan mevcut kayıtlı oyunun silinecek. Devam edilsin mi?", "Starting a new game will overwrite your current saved run. Continue?"],
    confirmStart: ["Yeni Oyun Başlat", "Start New Game"],
    cancel: ["Vazgeç", "Cancel"],
    getReady: ["HAZIR OL", "GET READY"],
    go: ["BAŞLA!", "GO!"],
    newRecord: ["YENİ REKOR!", "NEW RECORD!"],
    prevBest: ["Önceki Rekor: %", "Previous Best: %"],
    beatBy: ["+% yeni rekor farkı", "+% over previous best"],
    statStats: ["İstatistikler", "Statistics"],
    statBadges: ["Başarılar", "Achievements"],
    cosThemes: ["Tema", "Theme"],
    cosCore: ["Çekirdek", "Core"],
    cosPrism: ["Prizma", "Prism"],
    cosLaser: ["Lazer", "Laser"],
    cosParticle: ["Parçacık", "Particles"],
    cosPreviewWave: ["Atmosfer Önizleme · Dalga %", "Atmosphere Preview · Wave %"],
    cosVisualOnly: ["Tüm görünümler yalnızca kozmetiktir, oynanış avantajı vermez.", "All skins are purely cosmetic and grant no gameplay advantage."],
    equipped: ["Seçili", "Equipped"],
    unlocked: ["Açık", "Unlocked"],
    locked: ["Kilitli", "Locked"],
    guideRefract: ["Kırıcı (Mor/Pembe): Gelen lazeri güçlendirerek yansıtır ve kalkanları tek vuruşta deler.", "Refract (Magenta): Boosts reflected lasers and pierces enemy shields in one hit."],
    guideSplit: ["Çiftleyici (Altın): Gelen tek lazeri iki ayrı ışına bölerek çoklu hedef vurur.", "Split (Gold): Splits one incoming laser into two beams to hit multiple enemies."],
    guideAngle: ["Açılı Prizma: Prizmayı açılı çizmek +50 puan ve ekstra Şok enerjisi kazandırır. En fazla 3 aktif prizma. Ömür türe göre değişir.", "Angled Prisms: Drawing angled prisms awards +50 bonus and extra Shock charge. Max 3 active prisms; lifetime depends on type."],
    guideShatter: ["Kırmızı Parçalayıcı: 4 dayanıklılık hasarı verir.", "Red Shatter Bolt: Deals 4 durability damage."],
    guideShock: ["Şok Dalgası (%100): Zamanı yavaşlatır, düşman kalkanlarını kırar ve aktif prizmaları tazeler.", "Shockwave (100%): Slows enemy fire, breaks shields, and refreshes active prisms."],
    startTutorial: ["Etkileşimli Öğreticiyi Başlat", "Launch Interactive Tutorial"],
    tutStep1: ["Adım 1/3 · Prizma Çiz: Alt bölgede parmağını sürükleyerek bir prizma çiz ve gelen lazeri yansıt.", "Step 1/3 · Draw a Prism: Drag in the lower area to draw a prism and reflect incoming lasers."],
    tutStep2: ["Adım 2/3 · Çiftleyici Seç: Alt çubuktan Çiftleyici prizmayı seç ve bir lazeri ikiye böl.", "Step 2/3 · Try Split Prism: Select the Split prism on the bottom bar to split one laser into two."],
    tutStep3: ["Adım 3/3 · Şok Dalgası: Yansımalarla Şok enerjisini %100'e doldurup düşmanları yavaşlatabilirsin.", "Step 3/3 · Shockwave: Charge the Shock gauge via reflections to slow time and break shields."],
    tutSkip: ["Geç", "Skip"],
    tutNext: ["İleri", "Next"],
    tutDone: ["Tamamla", "Done"],
    sub_local_only: ["Yerel kayıt", "Saved locally"],
    sub_queued: ["Skor gönderim kuyruğunda", "Score queued for sync"],
    sub_review: ["Skor sunucu incelemesinde", "Score in server review"],
    sub_sent: ["Skor sunucuya gönderildi", "Score submitted to server"],
    sub_rejected: ["Skor doğrulama reddedildi", "Score rejected by server"],
    queueWaiting: ["Bekleyen skor: %", "Queued scores: %"],
    achUnlockedToast: ["BAŞARI AÇILDI: %", "ACHIEVEMENT: %"],
    bootLoading: ["SİSTEMLER HAZIRLANIYOR", "INITIALIZING SYSTEMS"],
    bootReady: ["HAZIR", "READY"]
  };

  const elements = {
    ".stat-label": [["Skor", "Dalga", "Kombo", "Çekirdek"], ["Score", "Wave", "Combo", "Core"]],
    "#pauseOverlay .modal-badge": [["Duraklatıldı"], ["Paused"]],
    "#pauseOverlay .modal-title": [["Mola Verildi"], ["Game Paused"]],
    "#pauseOverlay .modal-desc": [["Prizma için 1 / 2, temizlemek için C, şok için Boşluk."], ["1 / 2 to select, C to clear, Space for shockwave."]],
    "#resumeBtn": [["Devam Et"], ["Resume"]],
    "#restartFromPauseBtn": [["Baştan Başla"], ["Restart"]],
    "#gameOverOverlay .over-badge": [["Çekirdek Çöktü"], ["Core Destroyed"]],
    "#gameOverOverlay .modal-title": [["Oyun Bitti"], ["Game Over"]],
    "#retryBtn": [["Tekrar Oyna"], ["Play Again"]],
    "#clearPrismsBtn .t-title": [["Temizle"], ["Clear"]],
    "#shockBtn .t-title": [["Şok"], ["Shock"]],
  };

  const language = () => Number(settings.lang === "en");
  const tr = (key, value) => (labels[key]?.[language()] ?? key).replace("%", value ?? "");

  function localize() {
    document.documentElement.lang = settings.lang;
    document.documentElement.dataset.theme = loadout.theme;
    document.querySelectorAll("[data-label]").forEach(el => el.textContent = tr(el.dataset.label));
    document.querySelectorAll("[data-access]").forEach(el => {
      el.setAttribute("aria-label", tr(el.dataset.access));
      el.title = tr(el.dataset.access);
    });
    for (const [selector, words] of Object.entries(elements)) {
      document.querySelectorAll(selector).forEach((el, index) => {
        if (words[language()]?.[index] !== undefined) el.textContent = words[language()][index];
      });
    }
  }

  function bind(game) {
    const panel = id("panel");
    const app = window.Capacitor?.Plugins?.App;
    const play = window.Capacitor?.Plugins?.GndPlay;
    const core = window.GNDCore;
    const cos = window.GNDCosmetics;

    let previousBack = -Infinity;
    let backMode;
    let toastTimer;
    let previewRaf = null;
    let shopTab="types";let previewItem=null;

    function stopPreview() {
      if (previewRaf) {
        cancelAnimationFrame(previewRaf);
        previewRaf = null;
      }
    }
    panel.addEventListener("close", stopPreview);

    function centerPanel() {
      const bounds = id("canvasStage").getBoundingClientRect();
      panel.style.setProperty("--panel-x", (bounds.left + bounds.width / 2) + "px");
      panel.style.setProperty("--panel-y", (bounds.top + bounds.height / 2) + "px");
      panel.style.setProperty("--panel-width", bounds.width + "px");
      panel.style.setProperty("--panel-height", Math.max(140, bounds.height - 20) + "px");
    }
    window.addEventListener("resize", centerPanel);

    function open(titleKey, nodes, rawTitle = false) {
      stopPreview();
      centerPanel();
      id("panelTitle").textContent = rawTitle ? titleKey : tr(titleKey);
      id("panelContent").replaceChildren(...nodes);
      if (!panel.open) {
        panel.showModal();
        game.sound.uiTransition();
      }
    }

    function action(labelKey, handler, extraClass = "") {
      const button = document.createElement("button");
      button.type = "button";
      button.className = "command" + (extraClass ? " " + extraClass : "");
      button.textContent = tr(labelKey);
      button.onclick = e => {
        game.sound.uiClick();
        handler?.(e);
      };
      return button;
    }

    function localLink(labelKey, href) {
      const link = document.createElement("a");
      link.className = "command";
      link.textContent = tr(labelKey);
      link.href = href;
      if (href === "privacy.html") {
        link.onclick = event => {
          event.preventDefault();
          game.sound.uiClick();
          const page = document.createElement("iframe");
          page.src = href;
          page.className = "policy-frame";
          page.title = tr("policy");
          page.setAttribute("sandbox", "allow-popups allow-popups-to-escape-sandbox");
          open("policy", [page]);
        };
      } else {
        link.target = "_blank";
      }
      link.rel = "noopener noreferrer";
      return link;
    }

    function updateMenuStatus() {
      const identity = core.profile();
      const st = core.serviceState;
      const stLabel = tr(st === "update" ? "requiredUpdate" : st);
      const nameEl = id("menuPlayerName");
      const dotEl = id("menuStatusDot");
      const connEl = id("menuConnText");
      const rankLblEl = id("menuRankLabel");
      const rankEl = id("menuWorldRank");
      const bestEl = id("menuBestScore");

      if (nameEl) nameEl.textContent = identity ? identity.name : tr("guest");
      if (dotEl) {
        dotEl.className = "status-dot " + st;
        dotEl.title = stLabel;
      }
      if (connEl) connEl.textContent = stLabel;
      if (bestEl) bestEl.textContent = Number(game.state.bestScore || 0).toLocaleString(settings.lang);
      if (rankEl && !rankEl.dataset.fetched) {
        // When world ranking is unavailable, honestly display real server connection status
        if (rankLblEl) rankLblEl.textContent = st === "online" ? tr("worldRank") : tr("connectionLbl");
        rankEl.textContent = st === "online" ? "—" : stLabel;
      }
    }

    core.onStatusChange(updateMenuStatus);

    async function refreshMenuOnline() {
      updateMenuStatus();
      const st = await core.status();
      updateMenuStatus();
      if (st === "online" && core.profile()) {
        const me = await core.personal();
        const rankEl = id("menuWorldRank");
        const rankLblEl = id("menuRankLabel");
        if (rankEl && me?.rank) {
          if (rankLblEl) rankLblEl.textContent = tr("worldRank");
          rankEl.textContent = "#" + me.rank;
          rankEl.dataset.fetched = "1";
        }
      }
    }

    // --- Support Dialog ---
    function showSupport() {
      if (window.GNDSupportUI?.openPlatformSupport()) return;
      const draft = read("supportDraft", {});
      const form = document.createElement("form");
      form.className = "support-form";
      const subject = document.createElement("input");
      const description = document.createElement("textarea");
      const info = document.createElement("output");
      for (const [field, key, min, max] of [[subject, "subject", 3, 100], [description, "description", 8, 2500]]) {
        field.placeholder = tr(key === "description" ? "message" : key);
        field.setAttribute("aria-label", field.placeholder);
        field.minLength = min;
        field.maxLength = max;
        field.required = true;
        field.value = draft[key] || "";
        field.oninput = () => write("supportDraft", { subject: subject.value, description: description.value });
      }
      const submit = action("sendTicket");
      submit.type = "submit";
      form.append(subject, description, submit, info);
      form.onsubmit = async e => {
        e.preventDefault();
        const value = { subject: subject.value.trim(), description: description.value.trim() };
        write("supportDraft", value);

        submit.disabled = true;
        try {
          const result = await core.queueSupport(settings.lang,value);
          info.textContent = result.ticket_code || tr("queuedSupport");
          write("supportDraft", null);
          subject.value = description.value = "";
        } catch {
          info.textContent = tr("savedDraft") + " · " + tr("unavailable");
        } finally {
          submit.disabled = false;
        }
      };
      const tickets = action("myTickets", async () => {
        const pending = core.pendingSupport().map(item=>{const row=document.createElement("p");row.className="record";row.textContent=tr("queuedSupport")+" · "+item.subject;return row;});
        try {
          const result = core.supportConfigured() ? await core.supportRequest("GET", settings.lang) : {tickets:[]};
          const rows = (Array.isArray(result?.tickets) ? result.tickets : []).slice(0, 20).map(ticket => {
            const row = document.createElement("p");
            row.className = "record";
            const replies = Array.isArray(ticket.replies) ? ticket.replies.slice(0, 10) : [];
            row.textContent = [ticket.ticket_code, ticket.subject, ticket.status,
              ...replies.filter(reply => typeof reply?.body === "string").map(reply => reply.sender + ": " + reply.body)
            ].filter(Boolean).join(" · ");
            return row;
          });
          open("myTickets", rows.length || pending.length ? [...pending,...rows] : [Object.assign(document.createElement("p"), { textContent: tr("empty") })]);
        } catch {
          info.textContent = tr("unavailable");
        }
      });

      const footerRow = document.createElement("div");
      footerRow.className = "service-actions";
      footerRow.append(tickets, localLink("supportWeb", core.config.support[settings.lang] || core.config.support.tr));
      open("support", [form, footerRow]);
    }

    function serviceActions() {
      const list = document.createElement("div");
      list.className = "service-actions";
      list.append(action("support", () => { if (window.GNDSupportUI) { panel.close(); window.GNDSupportUI.open(); } else showSupport(); }), localLink("policy", "privacy.html"));
      if (play) {
        const feedback = document.createElement("output");
        for (const method of ["update", "review", "signIn", "privacy"]) {
          list.append(action(method, async event => {
            const button = event.currentTarget;
            button.disabled = true;
            try {
              const { status } = await play[method]();
              feedback.textContent = ["finished", "dismissed"].includes(status) ? "" :
                tr(["current", "authenticated", "not_required"].includes(status) ? status : "unavailable");
            } catch {
              feedback.textContent = tr("unavailable");
            } finally {
              button.disabled = false;
            }
          }));
        }
        list.append(feedback);

      }
      if (!play) {
        list.append(action("update", () => {
          window.open("https://play.google.com/store/apps/details?id=com.gundogdu.prismaticdefense", "_blank", "noopener");
        }));
      }
      return list;
    }

    // --- World Rankings & Profile Dialog ---
    let onlineGeneration = 0;
    let metric = "score";
    let period = "all";
    let page = 0;

    function formatLeaderboardValue(value, cat) {
      const formatted = Number(value).toLocaleString(settings.lang);
      return cat.startsWith("wave") ? tr("waveUnit", formatted) : formatted;
    }

    async function showOnline() {
      const generation = ++onlineGeneration;
      const box = document.createElement("section");
      const info = document.createElement("p");
      info.role = "status";
      info.textContent = tr("checking");
      box.append(info);
      open("worldFull", [box]);

      const connection = await core.status(true);
      updateMenuStatus();
      if (!panel.open || generation !== onlineGeneration || !box.isConnected) return;

      const qCount = core.queueCount();
      info.textContent = tr(connection === "update" ? "requiredUpdate" : connection) +
        (qCount > 0 ? " · " + tr("queueWaiting", qCount) : "");

      const categoryTabs = document.createElement("div");
      categoryTabs.className = "tab-bar";
      for (const [catKey, labelKey] of [["score", "pureScore"], ["wave", "pureWave"], ["score_general","score_general"], ["wave_general","wave_general"]]) {
        const btn = document.createElement("button");
        btn.type = "button";
        btn.className = "tab-btn" + (metric === catKey ? " active" : "");
        btn.textContent = tr(labelKey);
        btn.onclick = () => { game.sound.uiClick(); metric = catKey; page = 0; void showOnline(); };
        categoryTabs.append(btn);
      }
      box.append(categoryTabs);

      const identity = core.profile();
      const selector = document.createElement("select");
      selector.setAttribute("aria-label", tr("worldFull"));
      for (const value of ["day", "week", "month", "all"]) selector.add(new Option(tr(value), value));
      selector.value = period;
      selector.onchange = () => { period = selector.value; page = 0; void showOnline(); };
      box.append(selector);

      if (identity) {
        const profRow = document.createElement("div");
        profRow.className = "record";
        const idTag = document.createElement("b");
        idTag.textContent = "ID " + identity.id.slice(0, 8);
        profRow.append(identity.name, idTag);
        box.append(profRow);
        if (connection === "online") {
          box.append(action("deleteAccount", async e => {
            if (!window.confirm(tr("deleteConfirm"))) return;
            e.currentTarget.disabled = true;
            try { await core.removeAccount(); updateMenuStatus(); void showOnline(); }
            catch { info.textContent = tr("unavailable"); }
          }));
        }
      } else if (connection === "online") {
        const form = document.createElement("form");
        const name = document.createElement("input");
        name.maxLength = 32;
        name.required = true;
        name.placeholder = tr("playerName");
        name.setAttribute("aria-label", tr("playerName"));
        const submit = action("connect");
        submit.type = "submit";
        form.append(name, submit);
        form.onsubmit = async e => {
          e.preventDefault();
          submit.disabled = true;
          try { await core.register(name.value); updateMenuStatus(); void showOnline(); }
          catch { info.textContent = tr("unavailable"); submit.disabled = false; }
        };
        box.append(form);
      }

      const [board, fetchedPersonal] = await Promise.all([core.ranking(period, metric), core.personal(metric)]);
      if (!panel.open || generation !== onlineGeneration || !box.isConnected) return;

      const fallbackMatch = (!fetchedPersonal?.rank && identity)
        ? board.entries.find(entry => entry.player_id === identity.id)
        : null;
      const personal = fetchedPersonal?.rank ? fetchedPersonal
        : fallbackMatch ? { rank: fallbackMatch.rank, value: fallbackMatch.value } : null;

      if (personal?.rank) {
        const record = document.createElement("div");
        record.className = "record";
        const scoreB = document.createElement("b");
        scoreB.textContent = "#" + personal.rank + " · " + formatLeaderboardValue(personal.value, metric);
        record.append(tr("personal"), scoreB);
        box.append(record);
        if (metric === "score") {
          const rankEl = id("menuWorldRank");
          const rankLblEl = id("menuRankLabel");
          if (rankEl) {
            if (rankLblEl) rankLblEl.textContent = tr("worldRank");
            rankEl.textContent = "#" + personal.rank;
            rankEl.dataset.fetched = "1";
          }
        }
      }

      if (board.stale && board.entries.length) info.textContent += " · " + tr("stale");
      page = Math.min(page, Math.max(0, Math.ceil(board.entries.length / 10) - 1));
      if (!board.entries.length) {
        const empty = document.createElement("p");
        empty.textContent = tr("empty");
        box.append(empty);
      }
      for (const entry of board.entries.slice(page * 10, page * 10 + 10)) {
        const row = document.createElement("div");
        row.className = "record";
        const score = document.createElement("b");
        score.textContent = formatLeaderboardValue(entry.value, metric);
        row.append("#" + entry.rank + " " + entry.name, score);
        box.append(row);
      }
      if (board.entries.length > 10) {
        const nav = document.createElement("div");
        nav.className = "service-actions";
        const previous = action("earlier", () => { page--; void showOnline(); });
        const next = action("later", () => { page++; void showOnline(); });
        previous.disabled = page === 0;
        next.disabled = (page + 1) * 10 >= board.entries.length;
        nav.append(previous, next);
        box.append(nav);
      }
    }

    // --- Settings Dialog ---
    const fields = {
      lang: [["tr", "Türkçe"], ["en", "English"]],
      quality: ["low", "medium", "high"],
      fps: [[30, "30 FPS"], [60, "60 FPS"]],
      music: "range",
      effects: "range",
      vibration: "checkbox",
      shake: "checkbox",
      menuAnimations: "checkbox",
      showFps: "checkbox"
    };

    function showSettings() {
      game.sound.init();
      const rows = Object.entries(fields).map(([key, choices]) => {
        const row = document.createElement("label");
        const input = document.createElement(Array.isArray(choices) ? "select" : "input");
        if (Array.isArray(choices)) {
          for (const choice of choices) {
            const [value, label] = Array.isArray(choice) ? choice : [choice, tr(choice)];
            input.add(new Option(label, value));
          }
        } else {
          input.type = choices;
          if (choices === "range") { input.min = 0; input.max = 100; }
        }
        input.value = settings[key];
        if (input.type === "checkbox") input.checked = settings[key];
        input.addEventListener(input.type === "range" ? "input" : "change", () => {
          settings[key] = input.type === "checkbox" ? input.checked :
            typeof settings[key] === "number" ? Number(input.value) : input.value;
          write("settings", settings);
          if (key === "lang") {
            localize();
            updateMenuStatus();
            showSettings();
            id("panelContent").querySelector("select")?.focus();
          }
          if (key === "quality" || key === "menuAnimations") game.resizeCanvas();
        });
        row.append(tr(key), input);
        return row;
      });
      open("settings", [...rows, serviceActions()]);
    }

    // --- Records & Bespoke SVG Achievements Dialog ---
    let recordsTab = "stats";
    function showRecords() {
      const stats = read("stats", {});
      const achIds = new Set(read("achievements", []));
      const duration = value => {
        const seconds = Math.max(0, Math.floor(value || 0));
        return [Math.floor(seconds / 3600), Math.floor(seconds / 60) % 60, seconds % 60]
          .map(unit => String(unit).padStart(2, "0")).join(":");
      };

      const tabs = document.createElement("div");
      tabs.className = "tab-bar";
      for (const [key, labelKey] of [["stats", "statStats"], ["badges", "statBadges"]]) {
        const btn = document.createElement("button");
        btn.type = "button";
        btn.className = "tab-btn" + (recordsTab === key ? " active" : "");
        btn.textContent = tr(labelKey);
        btn.onclick = () => { game.sound.uiClick(); recordsTab = key; showRecords(); };
        tabs.append(btn);
      }

      const nodes = [tabs];
      if (recordsTab === "stats") {
        const owner = core.profile()?.id;
        if (owner) {
          const remote = document.createElement("div");
          nodes.push(remote);
          void core.sync().then(async () => {
            if (!remote.isConnected || await core.status() !== "online") return;
            for (const metric of ["score", "wave"]) {
              const result = await core.personal(metric);
              if (!remote.isConnected || core.profile()?.id !== owner) return;
              if (!Number.isSafeInteger(result?.value)) continue;
              const row = document.createElement("div");
              row.className = "record";
              const value = document.createElement("b");
              value.textContent = result.value.toLocaleString(settings.lang);
              row.append("GND · " + tr(metric), value);
              remote.append(row);
            }
          }).catch(() => {});
        }
        const values = [
          ["score", game.state.bestScore],
          ["legacyRecord", Number(localStorage.getItem("isik_buken_best_score_v1")||0)],
          ["games", stats.games],
          ["runsStarted", stats.runsStarted ?? stats.games],
          ["wave", stats.wave],
          ["reflectionsTotal", stats.reflections],
          ["bestCombo", stats.bestCombo],
          ["destroyedTotal", stats.destroyed],
          ["playTime", duration(stats.playTime)],
          ["longestRunTotal", duration(stats.longestRun)],
          ["placedTotal", stats.placed],
          ["shocks", stats.shocks]
        ];
        for (const [key, value] of values) {
          const row = document.createElement("div");
          row.className = "record";
          const number = document.createElement("b");
          number.textContent = (value ?? 0).toLocaleString(settings.lang);
          row.append(tr(key), number);
          nodes.push(row);
        }
      } else {
        const list = document.createElement("div");
        list.className = "ach-list";
        for (const ach of cos.ACHIEVEMENTS) {
          const cur = Math.min(ach.value, cos.statValue(stats, ach.type));
          const done = achIds.has(ach.id) || cur >= ach.value;
          const card = document.createElement("div");
          card.className = "ach-card" + (done ? " unlocked" : "");
          const ico = document.createElement("div");
          ico.className = "ach-ico";
          ico.innerHTML = ach.svg;
          const body = document.createElement("div");
          body.className = "ach-body";
          const title = document.createElement("strong");
          title.textContent = ach.name[language()];
          const desc = document.createElement("small");
          desc.textContent = ach.desc[language()] + " (" + Math.floor(cur) + "/" + ach.value + ")";
          body.append(title, desc);
          card.append(ico, body);
          list.append(card);
        }
        nodes.push(list);
      }
      open("records", nodes);
    }

    // --- Cosmetics & Enlarged Live Preview Dialog ---
    let cosTab = "theme";
    let previewWave = 1;
    function showCosmetics() {
      const stats = read("stats", {});
      const unlockedSet = new Set(read("unlockedCosmetics", []));
      if (savedSettings.theme === "amber") unlockedSet.add("solaris");

      const previewState = { ...loadout };

      const previewBox = document.createElement("div");
      previewBox.className = "preview-box";
      const pCanvas = document.createElement("canvas");
      pCanvas.width = 360;
      pCanvas.height = 176;
      previewBox.append(pCanvas);

      const waveRow = document.createElement("div");
      waveRow.className = "preview-wave-ctrl";
      const waveLbl = document.createElement("span");
      waveLbl.textContent = tr("cosPreviewWave", previewWave);
      const waveRange = document.createElement("input");
      waveRange.type = "range";
      waveRange.min = 1;
      waveRange.max = 35;
      waveRange.value = previewWave;
      waveRange.oninput = () => {
        previewWave = Number(waveRange.value);
        waveLbl.textContent = tr("cosPreviewWave", previewWave);
      };
      waveRow.append(waveLbl, waveRange);

      const tabs = document.createElement("div");
      tabs.className = "tab-bar";
      const categories = [
        ["theme", "cosThemes", Object.values(cos.THEMES)],
        ["core", "cosCore", cos.CORE_SKINS],
        ["prism", "cosPrism", cos.PRISM_SKINS],
        ["laser", "cosLaser", cos.LASER_SKINS],
        ["particle", "cosParticle", cos.PARTICLE_SKINS]
      ];
      for (const [catKey, lblKey] of categories) {
        const btn = document.createElement("button");
        btn.type = "button";
        btn.className = "tab-btn" + (cosTab === catKey ? " active" : "");
        btn.textContent = tr(lblKey);
        btn.onclick = () => { game.sound.uiClick(); cosTab = catKey; showCosmetics(); };
        tabs.append(btn);
      }

      const grid = document.createElement("div");
      grid.className = "cosmetic-grid";
      const currentCat = categories.find(c => c[0] === cosTab) || categories[0];
      for (const item of currentCat[2]) {
        const openItem = cos.isUnlocked(item, stats, unlockedSet) || window.GNDEconomy.owns(window.GNDEconomy.catalog.find(entry=>entry.id==="skin:"+cosTab+":"+item.id));
        const equipped = loadout[cosTab] === item.id;
        const card = document.createElement("button");
        card.type = "button";
        card.className = "cos-card" + (equipped ? " active" : "") + (!openItem ? " locked" : "");

        const head = document.createElement("div");
        head.className = "cos-card-head";
        const strong = document.createElement("strong");
        strong.textContent = item.name[language()];
        const tag = document.createElement("span");
        tag.className = "cos-tag " + (equipped ? "eq" : openItem ? "un" : "lk");
        tag.textContent = tr(equipped ? "equipped" : openItem ? "unlocked" : "locked");
        head.append(strong, tag);

        const small = document.createElement("small");
        small.textContent = !openItem
          ? item.unlock.label[language()]
          : (item.desc ? item.desc[language()] : tr(equipped ? "equipped" : "unlocked"));

        card.append(head, small);
        card.onclick = () => {
          game.sound.uiClick();
          previewState[cosTab] = item.id;
          if (openItem) {
            loadout[cosTab] = item.id;
            if (cosTab === "theme") {
              settings.theme = item.id;
              write("settings", settings);
            }
            write("cosmetics", loadout);
            localize();
            game.resizeCanvas();
            showCosmetics();
          }
        };
        grid.append(card);
      }

      const note = document.createElement("p");
      note.style.cssText = "font-size:11px;color:#93add0;margin:11px 0 0;text-align:center";
      note.textContent = tr("cosVisualOnly");

      open("skins", [previewBox, waveRow, tabs, grid, note]);

      const pCtx = pCanvas.getContext("2d");
      const previewAtmos = window.GNDAtmosphere.create();
      const startTs = performance.now();
      function drawPrev(now) {
        if (!panel.open || !pCanvas.isConnected) { previewRaf = null; return; }
        const t = (now - startTs) / 1000;
        const rect = previewBox.getBoundingClientRect();
        const pw = Math.max(220, Math.floor(rect.width));
        const ph = Math.max(140, Math.floor(rect.height));
        if (pCanvas.width !== pw || pCanvas.height !== ph) {
          pCanvas.width = pw;
          pCanvas.height = ph;
        }
        window.GNDRenderer.drawCosmeticPreview(pCtx, pw, ph, t, previewAtmos, previewState, previewWave);
        previewRaf = requestAnimationFrame(drawPrev);
      }
      previewRaf = requestAnimationFrame(drawPrev);
    }

    function productPreview(item){
      const box=document.createElement("div");
      box.className="shop-preview";
      const canvas=document.createElement("canvas");
      canvas.width=340;canvas.height=124;canvas.style.width="100%";canvas.style.height="100%";
      box.append(canvas);
      const ctx=canvas.getContext("2d");
      const begin=performance.now();
      if(item?.def){
        const def=item.def, mode=item.value;
        function framePrism(now){
          if(!box.isConnected||!panel.open){previewRaf=null;return;}
          const t=(now-begin)/1000;
          ctx.clearRect(0,0,340,124);
          ctx.fillStyle="#060b18";ctx.fillRect(0,0,340,124);
          // Subtle grid
          ctx.strokeStyle="rgba(0,240,255,0.06)";ctx.lineWidth=1;
          for(let x=0;x<340;x+=28){ctx.beginPath();ctx.moveTo(x,0);ctx.lineTo(x,124);ctx.stroke();}
          for(let y=0;y<124;y+=28){ctx.beginPath();ctx.moveTo(0,y);ctx.lineTo(340,y);ctx.stroke();}
          // Animated incoming cyan beam from top-left to center prism
          const cx=170,cy=68,cyc=(t*1.15)%1;
          ctx.save();
          ctx.lineCap="round";
          const inX=40+(cx-40)*Math.min(1,cyc*2.2), inY=16+(cy-16)*Math.min(1,cyc*2.2);
          ctx.strokeStyle="#00F0FF";ctx.shadowColor="#00F0FF";ctx.shadowBlur=10;ctx.lineWidth=2.6;
          ctx.beginPath();ctx.moveTo(40,16);ctx.lineTo(inX,inY);ctx.stroke();
          // Outgoing effect after hit
          if(cyc>0.42){
            const outT=Math.min(1,(cyc-0.42)/0.55);
            ctx.strokeStyle=def.color;ctx.shadowColor=def.color;ctx.shadowBlur=14;
            if(mode==="split"){
              [-0.24,0.24].forEach(ang=>{
                const dx=Math.cos(-0.45+ang)*135*outT, dy=Math.sin(-0.45+ang)*135*outT;
                ctx.lineWidth=2.6;ctx.beginPath();ctx.moveTo(cx,cy);ctx.lineTo(cx+dx,cy+dy);ctx.stroke();
              });
            }else if(mode==="absorb"){
              ctx.lineWidth=2.2;ctx.globalAlpha=1-outT*0.8;
              ctx.beginPath();ctx.arc(cx,cy,14+outT*38,0,Math.PI*2);ctx.stroke();
              ctx.fillStyle=def.color;ctx.font="800 13px sans-serif";ctx.textAlign="center";
              ctx.fillText("+5 HP",cx,cy-18-outT*16);
            }else{
              const w=mode==="focus"?5.2:(mode==="refract"?3.8:2.8);
              ctx.lineWidth=w;
              ctx.beginPath();ctx.moveTo(cx,cy);ctx.lineTo(cx+130*outT,cy-52*outT);ctx.stroke();
            }
          }
          // Draw live crystal prism in center
          window.GNDRenderer.drawCrystalPrism
            ? window.GNDRenderer.drawCrystalPrism(ctx,{x1:cx-36,y1:cy+12,x2:cx+36,y2:cy-12,mode,life:def.life,maxLife:def.life,hitsLeft:def.hp,maxHits:def.hp,id:1,flash:cyc>0.42&&cyc<0.52?0.2:0},1,loadout.prism,t)
            : (ctx.strokeStyle=def.color,ctx.lineWidth=5,ctx.beginPath(),ctx.moveTo(cx-36,cy+12),ctx.lineTo(cx+36,cy-12),ctx.stroke());
          ctx.restore();
          // Caption badge
          ctx.fillStyle="rgba(8,16,32,0.8)";ctx.fillRect(8,8,128,22);
          ctx.fillStyle=def.color;ctx.font="800 11px sans-serif";ctx.textAlign="left";
          ctx.fillText(def.icon+" "+item.name[language()],14,23);
          previewRaf=requestAnimationFrame(framePrism);
        }
        setTimeout(()=>{if(box.isConnected)previewRaf=requestAnimationFrame(framePrism);},0);
      }else{
        const atmos=window.GNDAtmosphere.create();
        const selection={...loadout,...(item?.parts||{})};if(item?.item)selection[item.type]=item.value;
        function frame(now){if(!box.isConnected||!panel.open){previewRaf=null;return;}window.GNDRenderer.drawCosmeticPreview(ctx,340,124,(now-begin)/1000,atmos,selection,8);previewRaf=requestAnimationFrame(frame);}
        setTimeout(()=>{if(box.isConnected)previewRaf=requestAnimationFrame(frame);},0);
      }
      return box;
    }
    function productInfo(def){
      return def.hp+" ◇ · "+def.life+"s · "+def.damage+"× · "+def.desc[language()];
    }
    function activateProduct(item){
      if(item.def)return;
      if(item.parts)Object.assign(loadout,item.parts);
      else loadout[item.type]=item.value;
      settings.theme=loadout.theme;write("settings",settings);write("cosmetics",loadout);localize();game.resizeCanvas();
    }
    function showShop(message=""){
      if(game.state.mode!=="start")return;
      const economy=window.GNDEconomy,s=economy.state();
      id("crystalBalance").textContent="◈ "+s.balance.toLocaleString(settings.lang);
      const balance=document.createElement("p");balance.className="shop-balance";balance.textContent="◈ "+s.balance.toLocaleString(settings.lang)+" · "+tr("crystals");
      const categories=[["types","types"],["core","cosCore"],["prism","cosPrism"],["laser","cosLaser"],["theme","cosThemes"],["set","sets"],["history","purchaseHistory"]];
      const tabs=document.createElement("div");tabs.className="tab-bar";
      for(const [key,label] of categories){
        const tab=action(label,()=>{shopTab=key;previewItem=null;showShop();},"tab-btn");
        tab.classList.toggle("active",key===shopTab);tabs.append(tab);
      }
      if(shopTab==="history"){
        const rows=s.purchases.slice().reverse().map(purchase=>{const row=document.createElement("p");row.className="record";const item=economy.catalog.find(item=>item.id===purchase.id);row.textContent=(item?.name[language()]||purchase.id)+" · ◈ "+purchase.price+" · "+new Date(purchase.at).toLocaleDateString(settings.lang);return row;});
        open("shop",[balance,tabs,...(rows.length?rows:[Object.assign(document.createElement("p"),{textContent:tr("empty")})])]);return;
      }
      const items=economy.catalog.filter(item=>item.type===shopTab);
      const selected=items.find(item=>item.id===previewItem)||items[0];
      const grid=document.createElement("div");grid.className="shop-grid";
      for(const item of items){
        const card=document.createElement("div");
        card.className="shop-card" + (selected && selected.id === item.id ? " active-preview" : "");
        card.onclick=(ev)=>{if(ev.target.tagName==="BUTTON")return;previewItem=item.id;showShop();};
        const top=document.createElement("div");top.className="shop-head";
        const name=document.createElement("strong");name.textContent=(item.def?item.def.icon+" ":"")+item.name[language()];
        if(item.def)name.style.color=item.def.color;
        const owned=economy.owns(item,s);
        const selectedNow=item.def?s.equipment.includes(item.value):item.parts?Object.entries(item.parts).every(([key,value])=>loadout[key]===value):loadout[item.type]===item.value;
        const tag=document.createElement("small");tag.textContent=owned?tr(selectedNow?"equipped":"unlocked"):"◈ "+item.price;
        top.append(name,tag);
        const description=document.createElement("p");description.textContent=item.def?productInfo(item.def):item.item?.desc?.[language()]||tr("cosVisualOnly");
        const canAfford = s.balance >= item.price;
        const btnLabel = owned ? (item.def ? "equipment" : (selectedNow ? "equipped" : "unlocked")) : "buy";
        const purchase=action(btnLabel,()=>{
          if(owned){
            if(item.def){showEquipment();return;}
            if(selectedNow)return;
            activateProduct(item);previewItem=item.id;showShop();return;
          }
          if(!canAfford){showShop(tr("insufficient"));return;}
          if(!window.confirm(tr("buyConfirm")+" ◈ "+item.price))return;
          const result=economy.buy(item.id);
          if(result==="ok"&&!item.def)activateProduct(item);
          previewItem=item.id;showShop(result==="insufficient"?tr("insufficient"):result==="failed"?tr("unavailable"):"");
        });
        if (!owned && !canAfford) { purchase.textContent = "◈ " + item.price; purchase.disabled = true; }
        else if (owned && !item.def && selectedNow) { purchase.disabled = true; }
        else if (owned && !item.def && !selectedNow) { purchase.textContent = language() === 1 ? "Equip" : "Kullan"; }
        const actions=document.createElement("div");actions.className="shop-actions";actions.append(purchase);
        card.append(top,description,actions);grid.append(card);
      }
      const feedback=document.createElement("p");feedback.textContent=message;feedback.setAttribute("role","status");
      open("shop",[balance,tabs,productPreview(selected),feedback,grid]);
    }
    function showEquipment(message=""){
      if(game.state.mode!=="start")return;
      const economy=window.GNDEconomy,s=economy.state(),slots=economy.equipment();
      const note=document.createElement("p");note.textContent=tr("equipLimit")+" · "+slots.length+"/3";
      const grid=document.createElement("div");grid.className="shop-grid";
      for(const item of economy.catalog.filter(item=>item.def)){
        const card=document.createElement("div");card.className="shop-card";
        const owned=economy.owns(item,s),active=slots.includes(item.value);
        const name=document.createElement("strong");name.textContent=item.def.icon+" "+item.name[language()];name.style.color=item.def.color;
        const info=document.createElement("p");info.textContent=productInfo(item.def);
        const isStarter = item.value === "refract" || item.value === "split";
        const btn=action(active?"equipped":owned?"unlocked":"locked",()=>{
          if(!owned || isStarter)return;
          economy.equip(active?[]:[item.value]);showEquipment();
        });
        if (isStarter) { btn.textContent = language() === 1 ? "Starter Slot" : "Sabit Başlangıç"; }
        btn.disabled=!owned || isStarter;card.append(name,info,btn);grid.append(card);
      }
      const feedback=document.createElement("p");feedback.role="status";feedback.textContent=message;
      open("equipment",[note,feedback,grid,action("shop",()=>showShop())]);
    }

    // --- How to Play Dialog ---
    function showHowToPlay() {
      const list = document.createElement("div");
      list.className = "guide-list";
      const items = [
        ["#FF2BD6", "guideRefract"],
        ["#FFD447", "guideSplit"],
        ["#00F0FF", "guideAngle"],
        ["#FF3B5C", "guideShatter"],
        ["#7CF6FF", "guideShock"]
      ];
      for (const [color, key] of items) {
        const row = document.createElement("div");
        row.className = "guide-item";
        const dot = document.createElement("span");
        dot.className = "guide-dot";
        dot.style.background = color;
        dot.style.boxShadow = "0 0 8px " + color;
        const txt = document.createElement("span");
        txt.textContent = tr(key);
        row.append(dot, txt);
        list.append(row);
      }
      const tutBtn = action("startTutorial", () => {
        panel.close();
        game.startNewGame(true);
      }, "primary-btn");
      tutBtn.style.width = "100%";
      open("howToPlay", [list, tutBtn]);
    }

    function confirmNewGame(onConfirm) {
      const p = document.createElement("p");
      p.textContent = tr("overwriteDesc");
      p.style.marginBottom = "14px";
      const row = document.createElement("div");
      row.className = "modal-actions-row";
      const no = action("cancel", () => panel.close());
      const yes = action("confirmStart", () => { panel.close(); onConfirm(); }, "primary-btn");
      row.append(no, yes);
      open("overwriteTitle", [p, row]);
    }

    // --- Android Double-Back Handling ---
    function back() {
      const supBack = document.getElementById("gndSupBack");
      if (supBack && supBack.classList.contains("open")) {
        const ae = document.activeElement;
        if (ae && (ae.tagName === "INPUT" || ae.tagName === "TEXTAREA")) { ae.blur(); return; }
        window.GNDSupportUI?.close();
        return;
      }
      if (panel.open) { panel.close(); return; }
      if(game.rewardBusy?.())return;
      const mode = game.state.mode === "start" ? "start" : "game";
      const now = performance.now();
      if (mode === backMode && now - previousBack < 1800) {
        previousBack = -Infinity;
        if (mode === "game") game.menu();
        else if (app) app.exitApp();
        return;
      }
      previousBack = now;
      backMode = mode;
      if (game.state.mode === "playing") game.togglePause();
      const toast = id("waveToast");
      toast.textContent = tr(mode === "game" ? "backGame" : "backMenu");
      toast.classList.add("visible");
      clearTimeout(toastTimer);
      toastTimer = setTimeout(() => toast.classList.remove("visible"), 1800);
    }

    let foreground = true;
    let nativeActive = true;
    function syncActivity() {
      const active = nativeActive && !document.hidden;
      if (active === foreground) return;
      foreground = active;
      document.body.classList.toggle("inactive", !active);
      game.setActive(active);
      if (active) {
        game.sound.ctx?.resume().catch(() => {});
      } else {
        if (game.state.mode === "playing" || game.state.mode === "countdown") game.pauseImmediate();
        else game.saveRun();
        game.sound.ctx?.suspend().catch(() => {});
      }
    }

    document.addEventListener("visibilitychange", syncActivity);
    window.addEventListener("pagehide", () => { nativeActive = false; syncActivity(); });
    window.addEventListener("pageshow", () => { nativeActive = true; syncActivity(); });
    window.addEventListener("keydown", e => {
      if (e.key === "Escape" && !panel.open && !e.repeat && game.state.mode !== "start") back();
    });

    document.addEventListener("pointerdown", () => {
      game.sound.init();
      game.sound.playIntroSignature();
    }, { once: true });

    app?.addListener("backButton", back);
    app?.addListener("appStateChange", ({ isActive }) => { nativeActive = isActive; syncActivity(); });

    id("continueBtn").onclick = () => { game.sound.uiClick(); game.restoreRun(); };
    id("pauseMenuBtn").onclick = () => { game.sound.uiClick(); game.menu(); };
    id("overMenuBtn").onclick = () => { game.sound.uiClick(); game.menu(); };
    id("settingsBtn").onclick = () => { game.sound.uiClick(); showSettings(); };
    id("pauseSettingsBtn").onclick = () => { game.sound.uiClick(); showSettings(); };
    id("recordsBtn").onclick = () => { game.sound.uiClick(); showRecords(); };
    id("onlineBtn").onclick = () => { game.sound.uiClick(); void showOnline(); };
    id("profileChipBtn").onclick = () => { game.sound.uiClick(); void showOnline(); };
    id("rankPillBtn").onclick = () => { game.sound.uiClick(); void showOnline(); };
    id("shopBtn").onclick = () => { game.sound.uiClick();showShop(); };
    id("equipmentBtn").onclick = () => { game.sound.uiClick();showEquipment(); };
    id("skinsBtn").onclick = () => { game.sound.uiClick(); showCosmetics(); };
    id("howToBtn").onclick = () => { game.sound.uiClick(); showHowToPlay(); };
    id("pauseHowToBtn").onclick = () => { game.sound.uiClick(); showHowToPlay(); };
    id("footerSupportBtn").onclick = () => { game.sound.uiClick(); if (window.GNDSupportUI) window.GNDSupportUI.open(); else showSupport(); };

    void core.sync();
    localize();
    game.menu();
    void refreshMenuOnline();

    window.GND.open = open;

    return {
      open,
      updateMenuStatus,
      confirmNewGame,
      showSettings,
      showRecords,
      showCosmetics,
      showHowToPlay,
      showSupport
    };
  }

  window.GND = { settings, loadout, tr, read, write, localize, bind };
})();
