/* GND Web Player V8 — Shared 11-Game Loader, Controls, Fullscreen & Error Recovery */
(function (global) {
  "use strict";

  const CATALOG = {
    "ballstorm": {
      name: "GND BallStorm", version: "v16.0", orient: "portrait",
      src: "/play/games/ballstorm/index.html",
      statusTr: "",
      statusEn: "",
      descTr: "Atış açısını hesapla, topların sekmelerini kullan ve 100 stratejik bölümde blokları temizle.",
      descEn: "Calculate launch angles, use ball bounces, and clear neon blocks across 100 strategic levels.",
      playUrl: "https://play.google.com/apps/testing/com.gundogdu.ballstorm",
      privacySlug: "ballstorm"
    },
    "kafe-telasi": {
      name: "GND Kafe Telaşı", version: "v0.6 Beta", orient: "portrait",
      src: "/play/games/kafe-telasi/index.html",
      statusTr: "Web Beta · Oynanabilir",
      statusEn: "Web Beta · Playable",
      descTr: "Siparişleri hızlıca hazırla, masaları yönet ve kafeni büyüt.",
      descEn: "Prepare orders quickly, manage tables, and grow your cafe.",
      playUrl: "", privacySlug: "restoran"
    },
    "breaker": {
      name: "GND Breaker", version: "v1.2.0", orient: "portrait",
      src: "/play/games/breaker/index.html",
      statusTr: "",
      statusEn: "",
      descTr: "Topun açısını ve raketini kontrol ederek blokları kır; 200 bölümde ilerle.",
      descEn: "Control the paddle and ball angle to break blocks across 200 stages.",
      playUrl: "", privacySlug: "breaker"
    },
    "emergency": {
      name: "GND Emergency", version: "v3.0.0", orient: "landscape",
      src: "/play/games/emergency/index.html",
      statusTr: "",
      statusEn: "",
      descTr: "Şehirdeki acil ihbarları değerlendir, ambulans, polis ve itfaiye ekiplerini yatay haritada yönlendir.",
      descEn: "Dispatch ambulance, police, and fire units across the landscape city map.",
      playUrl: "", privacySlug: "emergency"
    },
    "orbit": {
      name: "GND Orbit", version: "v1.0.3", orient: "portrait",
      src: "/play/games/orbit/index.html",
      statusTr: "",
      statusEn: "",
      descTr: "Yörünge fiziğini kullanarak asteroidlerden kaçın, coin topla ve rekor kır.",
      descEn: "Master orbital physics to dodge asteroids, collect coins, and set high scores.",
      playUrl: "", privacySlug: "orbit"
    },
    "kelime-arenasi": {
      name: "GND Kelime Arenası", version: "v0.20.5", orient: "portrait",
      src: "/play/games/kelime-arenasi/index.html",
      statusTr: "Beta",
      statusEn: "Beta",
      descTr: "Hızlı düşünme, kelime bilgisi ve yakın tahmin sorularıyla yarışma deneyimi.",
      descEn: "Fast-paced trivia, word knowledge, and closest-guess challenge.",
      playUrl: "https://play.google.com/apps/testing/com.gundogdu.kelimearenasi",
      privacySlug: "kelime-arenasi"
    },
    "override": {
      name: "GND Override", version: "v1.0 Beta", orient: "landscape",
      src: "/play/games/override/index.html",
      statusTr: "Web Beta · Oynanabilir",
      statusEn: "Web Beta · Playable",
      descTr: "Siber güvenlik ve sanal sistem simülasyonu tabanlı stratejik savunma oyunu.",
      descEn: "Cybersecurity and virtual OS simulation strategy game.",
      playUrl: "", privacySlug: "prismatic-defense"
    },
    "polarity": {
      name: "GND Polarity", version: "v1.6 Beta", orient: "portrait",
      src: "/play/games/polarity/index.html",
      statusTr: "Web Beta · Oynanabilir",
      statusEn: "Web Beta · Playable",
      descTr: "Kutup değişimi ve manyetik fizik mekanikleriyle yüksek tempolu refleks oyunu.",
      descEn: "High-tempo reflex game powered by polarity switching and magnetic physics.",
      playUrl: "", privacySlug: "prismatic-defense"
    },
    "pong": {
      name: "GND Pong", version: "v0.8 Beta", orient: "landscape",
      src: "/play/games/pong/index.html",
      statusTr: "Web Beta · Oynanabilir",
      statusEn: "Web Beta · Playable",
      descTr: "Yapay zekâya karşı reflekslerini ve zamanlamanı test eden modern klasik Pong.",
      descEn: "Test your reflexes and timing against AI in a modern take on classic Pong.",
      playUrl: "", privacySlug: "pong"
    },
    "prismatic-defense": {
      name: "GND Prismatic Defense", version: "v3.2.4", orient: "portrait",
      src: "/play/games/prismatic-defense/index.html",
      statusTr: "",
      statusEn: "",
      descTr: "Kristal prizmalarla lazerleri kır, dalgalara karşı savunma kur ve kulelerini geliştir.",
      descEn: "Refract lasers with crystal prisms, defend your core against waves, and upgrade between waves.",
      playUrl: "https://play.google.com/apps/testing/com.gundogdu.prismaticdefense",
      privacySlug: "prismatic-defense"
    },
    "resonance": {
      name: "GND Resonance", version: "v0.8", orient: "portrait",
      src: "/play/games/resonance/index.html",
      statusTr: "Beta",
      statusEn: "Beta",
      descTr: "Tellerin uzunluğunu ve gerginliğini kullanarak küreyi hedefe yönlendiren 100 bölümlük fizik bulmacası.",
      descEn: "100-level physics puzzle where string length and tension guide the orb to the target.",
      playUrl: "", privacySlug: "resonance"
    },
    "route": {
      name: "GND Route", version: "v0.18.0", orient: "landscape",
      src: "/play/games/route/index.html",
      statusTr: "Beta",
      statusEn: "Beta",
      descTr: "Araçların hareketini ve fizik kurallarını dikkate alarak köprüler ve rotalar inşa et.",
      descEn: "Build bridges and routes using physics and vehicle dynamics.",
      playUrl: "", privacySlug: "route"
    }
  };

  let artworkRequest;
  function loadArtwork() {
    artworkRequest ??= fetch("/play/games-manifest.json")
      .then(response => response.ok ? response.json() : { games: [] })
      .then(manifest => new Map(manifest.games.map(game => [game.game_id, game])))
      .catch(() => new Map());
    return artworkRequest;
  }

  function initPlayer(lang) {
    const isEn = lang === "en";
    const params = new URLSearchParams(global.location.search);
    const slug = CATALOG[params.get("game")] ? params.get("game") : "prismatic-defense";
    const g = CATALOG[slug];

    document.title = `${g.name} — ${isEn ? "Play on Web" : "Tarayıcıda Oyna"} | Gündoğdu Technologies`;
    document.getElementById("v8Title").textContent = g.name;
    document.getElementById("v8Version").textContent = g.version;
    const stEl = document.getElementById("v8Status");
    const stTxt = isEn ? g.statusEn : g.statusTr;
    if (stEl) {
      stEl.textContent = stTxt;
      stEl.style.display = stTxt ? "" : "none";
    }
    document.getElementById("v8Desc").textContent = isEn ? g.descEn : g.descTr;

    const frameBox = document.getElementById("v8FrameBox");
    frameBox.className = "v8-frame-box " + g.orient;

    const iframe = document.getElementById("v8Frame");
    const loader = document.getElementById("v8Loader");
    const fill = document.getElementById("v8ProgressFill");
    const pct = document.getElementById("v8ProgressPct");

    loadArtwork().then(artwork => {
      const cover = artwork.get(slug)?.cover;
      if (cover) {
        const image = loader.querySelector("img");
        image.src = cover;
        image.alt = g.name;
        image.classList.add("gnd-game-cover");
      }
    });

    if (slug === "polarity") {
      loader.classList.add("hidden");
      frameBox.hidden = true;
      document.querySelector(".v8-controls").hidden = true;
      document.getElementById("v8Desc").textContent = isEn
        ? "Play is unavailable pending verification of the original source."
        : "Özgün kaynak doğrulanana kadar oynatma kapalı.";
      return;
    }

    let prog = 18;
    const timer = setInterval(() => {
      prog = Math.min(92, prog + 12);
      fill.style.width = prog + "%";
      pct.textContent = prog + "%";
    }, 220);

    function loadGame() {
      loader.classList.remove("hidden");
      fill.style.width = "18%";
      pct.textContent = "18%";
      iframe.src = g.src;
    }

    iframe.addEventListener("load", () => {
      clearInterval(timer);
      fill.style.width = "100%";
      pct.textContent = "100%";
      setTimeout(() => loader.classList.add("hidden"), 280);
    });

    document.getElementById("v8Restart").addEventListener("click", () => {
      iframe.src = g.src + (g.src.includes("?") ? "&" : "?") + "r=" + Date.now();
    });

    const viewport = document.getElementById("v8Viewport");
    document.getElementById("v8Fullscreen").addEventListener("click", () => {
      if (!document.fullscreenElement) {
        (viewport.requestFullscreen || document.documentElement.requestFullscreen).call(viewport);
      } else {
        document.exitFullscreen();
      }
    });
    document.addEventListener("fullscreenchange", () => {
      document.body.classList.toggle("v8-fs", Boolean(document.fullscreenElement));
    });

    const supLink = document.getElementById("v8SupportLink");
    supLink.href = `/${lang}/destek/index.html?product=${slug}`;
    const privLink = document.getElementById("v8PrivacyLink");
    privLink.href = `/${lang}/gizlilik/${g.privacySlug}/index.html`;
    const playLink = document.getElementById("v8PlayStoreLink");
    if (g.playUrl) {
      playLink.href = g.playUrl;
      playLink.style.display = "inline-flex";
    } else {
      playLink.style.display = "none";
    }

    loadGame();
  }

  global.GNDWebPlayer = { CATALOG, initPlayer, loadArtwork };
})(window);
