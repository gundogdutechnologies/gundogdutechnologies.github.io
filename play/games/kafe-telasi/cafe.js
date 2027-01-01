
'use strict';

const Cafe = (() => {
  const api = 'https://api.gundogdutechnologies.com';
  const gameId = 'cafe_rush';
  const ui = {};
  let language = read('language', 'tr');
  let preferredFps = read('fps', 'auto');
  let haptics = read('haptics', true);
  let graphicsQuality=read('graphics','auto');
  let thermalLimit = 144;
  let stableWindows = 0;
  let keyboardHeight = 0;
  let saveSupportDraft = null;
  let slowWindows = 0;
  let updateInfo = null;
  let checkedAt = 0;
  const versionCode = 6;
  const displayRates = (() => {
    try { return JSON.parse(window.GNDNative?.rates() || '[60]'); } catch { return [60]; }
  })();
  const maxFps = Math.max(30, ...displayRates.map(rate => Math.round(rate)));
  const supportedFps = [30,60,90,120].filter(value => value === 30 || (value === 60 && maxFps >= 59) || displayRates.some(rate => Math.abs(rate - value) <= 1));
  function frameLimit() {
    const desired = preferredFps === 'max' ? maxFps : preferredFps === 'auto' ? Math.min(120,maxFps) : Number(preferredFps);
    return Math.min(Number.isFinite(desired) ? desired : 60, maxFps, thermalLimit);
  }
  function requestRate() {
    const target = frameLimit();
    window.GNDNative?.preferRate(target);
  }
  function reportFrames(samples) {
    if (samples.length < 20) return;
    const previousLimit=thermalLimit;
    samples.sort((a,b) => a-b);
    const p95 = samples[Math.floor((samples.length - 1) * .95)];
    const p99 = samples[Math.floor((samples.length - 1) * .99)];
    const average = samples.reduce((total, sample) => total + sample, 0) / samples.length;
    const thermal = window.GNDNative?.thermal() ?? 0;
    slowWindows = p95 > 1000 / frameLimit() * 1.65 ? slowWindows + 1 : 0;
    stableWindows = thermal < 2 && slowWindows === 0 && p95 <= 1000 / frameLimit() * 1.15 ? stableWindows + 1 : 0;
    if (stableWindows >= 12 && thermalLimit < 144) {
      thermalLimit = supportedFps.find(fps => fps > thermalLimit) || 144;
      stableWindows = 0;
    }
    if (thermal >= 3) thermalLimit = Math.min(thermalLimit, thermal >= 4 ? 30 : 60);
    if (slowWindows >= 3 && frameLimit() > 30) {
      thermalLimit = Math.max(30, [...supportedFps].reverse().find(fps => fps < frameLimit()) || 30);
      slowWindows = 0;
    }
    if(window.GNDNative&&(previousLimit<=30)!==(thermalLimit<=30)&&graphicsQuality==='auto')resizeCanvas();
    window.GNDNative?.metrics(1000 / average, p95, p99, frameLimit(), thermal);
    requestRate();
  }
  let mode = 'menu';
  let started = false;
  let backAt = 0;
  let scoreSyncPending = false;
  let supportSyncPending = false;
  let soundOn = read('effects', true);
  let musicOn = read('music', true);
  let ambienceOn=read('ambience',true);
  let sfxVol = Number(read('sfxVol', 0.85));
  let musicVol = Number(read('musicVol', 0.42));
  let ambienceVol = Number(read('ambienceVol', 0.24));
  const music = new Audio('assets/cafe-music.mp3');
  const ambience=new Audio('assets/cafe-ambience-06.mp3');
  ambience.loop=true; ambience.volume=ambienceVol;
  const tracks=['cafe-music.mp3','branch-music-1.mp3','branch-music-2.mp3','branch-music-3.mp3','branch-music-4.mp3','branch-music-5.mp3'];
  let currentTrack=0;
  let weatherBed;
  function weatherSound(rain=false) {
    const context=Sound.ctx;
    if(!context) return;
    const kind=state.branch===2?'sea':state.branch===4?'wind':rain?'rain':null;
    if(!ambienceOn||mode!=='game'||!kind){
      if(weatherBed){weatherBed.source.stop();weatherBed=null;}
      return;
    }
    if(weatherBed?.kind===kind)return;
    if(weatherBed)weatherBed.source.stop();
    const length=context.sampleRate*3;
    const buffer=context.createBuffer(1,length,context.sampleRate);
    const samples=buffer.getChannelData(0);
    let flow=0;
    for(let i=0;i<length;i++){
      flow=.92*flow+.08*(Math.random()*2-1);
      const swell=.55+.25*Math.cos(2*Math.PI*i/length);
      samples[i]=kind==='rain'?((Math.random()*2-1)*.20+flow*.55):flow*swell;
    }
    const source=context.createBufferSource(), filter=context.createBiquadFilter(), gain=context.createGain();
    filter.type='lowpass';filter.frequency.value=kind==='rain'?2300:kind==='sea'?760:390;
    gain.gain.value=kind==='rain'?.05:.085;
    source.buffer=buffer;source.loop=true;source.connect(filter);filter.connect(gain);gain.connect(context.destination);source.start();
    weatherBed={kind,source};
  }
  function refreshAudio() {
    const branch=Number(state.branch)||0;
    if(currentTrack!==branch && tracks[branch]){
      currentTrack=branch;music.src='assets/'+tracks[branch];
    }
    if(mode!=='game')return;
    music.volume = Math.max(0, Math.min(1, musicVol));
    if(musicOn)void music.play().catch(()=>{});
    if(ambienceOn)void ambience.play().catch(()=>{});
    const baseAmb = [.23,.25,.16,.28,.16,.19][branch]||.22;
    ambience.volume = Math.max(0, Math.min(1, baseAmb * (ambienceVol / 0.24)));
  }
  music.addEventListener('error',()=>{
    if(currentTrack===0)return;
    music.src='assets/'+tracks[0];
    if(mode==='game'&&musicOn)void music.play().catch(()=>{});
  });
  music.loop = true; music.volume = .42;

  function read(key, fallback) {
    try { return JSON.parse(localStorage.getItem('gnd.cafe.' + key)) ?? fallback; }
    catch { return fallback; }
  }
  function store(key, value) {
    try { localStorage.setItem('gnd.cafe.' + key, JSON.stringify(value)); return true; } catch { return false; }
  }
  const t = (tr, en) => language === 'en' ? en : tr;
  const guid = () => Array.from(crypto.getRandomValues(new Uint8Array(16)), byte => byte.toString(16).padStart(2,'0')).join('');
  const click = (label, handler, primary = false) => {
    const button = document.createElement('button');
    button.className = 'cafe-button' + (primary ? ' primary' : '');
    button.textContent = label;
    button.onclick = event => { if (haptics) window.GNDNative?.tapFeedback(); handler(event); };
    return button;
  };
  const line = (text, parent = ui.body) => {
    const p = document.createElement('p'); p.textContent = text; parent.append(p); return p;
  };

  function start() {
    started = true;
    mode = 'game';
    Sound.init();
    refreshAudio();
    weatherSound(cafeAtmosphere().rain);
    ui.menu.hidden = true;
    ui.panel.hidden = true;
    document.body.classList.add('in-game');
    updateHUD();
    saveGame();
  }
  function menu() {
    music.pause(); ambience.pause();
    if(weatherBed){weatherBed.source.stop();weatherBed=null;}
    mode = 'menu';
    ui.panel.hidden = true;
    ui.menu.hidden = false;
    document.body.classList.remove('in-game');
    if (started) saveGame();
    drawMenu();
  }
  function panel(title, fill) {
    mode = 'panel';
    ui.title.textContent = title;
    saveSupportDraft?.();
    saveSupportDraft = null;
    ui.body.replaceChildren();
    ui.panel.hidden = false;
    fill();
    ui.close.focus();
  }
  function close() {
    saveSupportDraft?.();
    if (ui.menu.hidden) { start(); return; }
    mode = 'menu';
    ui.panel.hidden = true;
  }
  async function request(path, body, token) {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 6500);
    try {
      const response = await fetch(api + path, {
      signal: controller.signal,
      method: body ? 'POST' : 'GET',
      headers: { Accept: 'application/json', ...(body && { 'Content-Type': 'application/json' }), ...(token && { Authorization: 'Bearer ' + token }) },
      ...(body && { body: JSON.stringify(body) })
    });
      if (!response.ok) {
        const error = new Error('GND API request failed');
        error.status = response.status;
        throw error;
      }
      return await response.json();
    } finally {
      clearTimeout(timeout);
    }
  }
  function queueItems(key) {
    const value = read(key, []);
    return Array.isArray(value) ? value.filter(item => item && typeof item.event_id === 'string') : [];
  }
  function removeQueued(key, item) {
    return store(key, queueItems(key).filter(candidate => candidate.event_id !== item.event_id));
  }
  function retainRejected(key, item, status) {
    const history = queueItems(key + '.rejected');
    return store(key + '.rejected', [...history.filter(candidate => candidate.event_id !== item.event_id), { ...item, status }]) &&
      removeQueued(key, item);
  }
  function enqueue(key, item) {
    if (!store(key, [...queueItems(key).filter(previous => previous.event_id !== item.event_id), item])) return false;
    void sync();
    return true;
  }
  function supportToken() {
    let token = read('supportToken', '');
    if (!token) { token = guid(); store('supportToken', token); }
    return token;
  }
  function sync() {
    return Promise.all([syncTickets(), syncScores()]);
  }
  async function syncTickets() {
    if (supportSyncPending) return;
    supportSyncPending = true;
    try {
      for (const ticket of queueItems('tickets')) {
        try {
          const result = await request('/api/support/tickets', ticket);
          if (!result.ticket_code || !removeQueued('tickets', ticket)) break;
        } catch (error) {
          if (error.status !== 400 || !retainRejected('tickets', ticket, error.status)) break;
        }
      }
    } catch { /* Retry when connectivity returns. */ }
    finally { supportSyncPending = false; }
  }
  async function syncScores() {
    if (scoreSyncPending) return;
    scoreSyncPending = true;
    try {
      const queue = queueItems('scores').filter(item => item.trace?.length);
      if (!queue.length) return;
      const catalog = await request('/v1/games');
      if (!catalog.games?.[gameId]?.includes('score')) return;
      let player = read('player', null);
      if (!player?.token) {
        player = await request('/v1/players', { name: 'Cafe ' + supportToken().slice(0, 6) });
        if (!player.token) return;
        store('player', player);
      }
      for (const score of queue) {
        try {
          const result = await request('/v1/scores', score, player.token);
          if (result.ok === false || !removeQueued('scores', score)) break;
        } catch (error) {
          if (![400, 409].includes(error.status) || !retainRejected('scores', score, error.status)) break;
        }
      }
    } catch { /* Retry when connectivity returns. */ }
    finally { scoreSyncPending = false; }
  }
  function records(global) {
    panel(global ? t('Global sıralama','Global ranking') : t('Kişisel rekor','Personal best'), () => {
      if (!global) {
        line(t('Kafe itibarı','Café reputation') + ' · ' + Math.floor(state.reputation || 0) + '/100');
        line(t('Toplam satış','Lifetime sales') + ' · ' + (state.lifetimeSales || 0));
        if(state.lifetimeSales>=100) line(t('Başarım: 100 satış','Achievement: 100 sales'));
        if(state.expansion>=9) line(t('Başarım: Kafe kompleksi','Achievement: Café complex'));
        if(state.prestige) line(t('Başarım: Usta İşletmeci','Achievement: Master operator'));
        if (state.trophies.service) line(t('☕ Servis serisi vitrin hatırası','☕ Service streak display trophy'));
        line(String(read('best', null)?.value ?? '—'));
        line(t('Gönderim bekleyen eski kayıt','Legacy records awaiting sync') + ' · ' + queueItems('scores').filter(item => item.trace?.length).length);
        const rejected = queueItems('scores.rejected').length;
        if (rejected) line(t('Sunucunun kabul etmediği kayıt','Records declined by server') + ' · ' + rejected);
      }
      const status = line(t('Bağlantı kontrol ediliyor','Checking connection'));
      request('/v1/games').then(catalog => {
        if (!catalog.games?.[gameId]?.includes('score')) {
          status.textContent = t('Kafe için sunucu kaydı henüz etkin değil.','The café is not yet registered on the server.');
          return;
        }
        status.textContent = t('Sunucu bağlı','Server connected');
        const player = read('player', null);
        if (!global && !player?.token) return;
        const path = global ? '/v1/leaderboards/' : '/v1/me/';
        return request(path + gameId + '/score', null, global ? null : player.token).then(data => {
          if (!status.isConnected) return;
          const results = data.rows || data.leaderboard || data.entries || (data.score != null || data.value != null ? [data] : []);
          if (!results.length && data.pending_value == null) line(t('Henüz kayıt yok.','No records yet.'));
          if (data.pending_value != null) line(t('İncelemede','Pending moderation') + ' · ' + data.pending_value);
          for (const row of results) line([row.display_name || row.name, row.score || row.value].filter(Boolean).join(' · '));
        });
      }).catch(() => { status.textContent = t('Sunucuya erişilemiyor.','Server unreachable.'); });
    });
  }
  function support() {
    panel(t('GND Destek','GND Support'), () => {
      const subject = document.createElement('input');
      subject.placeholder = t('Konu','Subject'); subject.maxLength = 100;
      const description = document.createElement('textarea');
      description.placeholder = t('Açıklama','Description'); description.maxLength = 2000;
      const draft = read('supportDraft', {});
      subject.value = typeof draft.subject === 'string' ? draft.subject : '';
      description.value = typeof draft.description === 'string' ? draft.description : '';
      saveSupportDraft = () => {
        if (subject.isConnected) store('supportDraft', { subject: subject.value, description: description.value });
      };
      for (const field of [subject, description]) {
        field.setAttribute('aria-label',field.placeholder);
        for (const event of ['input', 'change', 'compositionend', 'blur']) field.addEventListener(event, saveSupportDraft);
        field.addEventListener('focus', () => {
          setTimeout(() => {
            if (document.activeElement === field) field.scrollIntoView({ block: 'nearest' });
          }, 300);
        });
      }
      ui.body.append(subject, description, click(t('Talep gönder','Send ticket'), () => {
        if (subject.value.trim().length < 3 || description.value.trim().length < 5) {
          line(t('Konu en az 3, açıklama en az 5 karakter olmalı.','Enter at least 3 characters for the subject and 5 for the description.'));
          return;
        }
        const queued = enqueue('tickets', { event_id: guid(), game_id: gameId, game_name: 'GND Cafe Rush', game_version: '0.6', client_token: supportToken(), locale: language, category: 'other', subject: subject.value.trim(), description: description.value.trim() });
        if (!queued) { line(t('Talep kaydedilemedi.','Could not save the ticket.')); return; }
        subject.value = ''; description.value = ''; saveSupportDraft();
        line(t('Talep gönderim sırasına alındı.','Ticket queued for delivery.'));
      }, true), click(t('Taleplerim','My tickets'), tickets));
    });
  }
  function tickets() {
    panel(t('Taleplerim','My tickets'), () => {
      for (const item of queueItems('tickets')) line(t('Bekliyor','Pending') + ' · ' + item.subject);
      for (const rejected of queueItems('tickets.rejected')) {
        line(t('Gönderilemedi','Could not send') + ' · ' + rejected.subject);
        ui.body.append(click(t('Taslağı aç','Open draft'), () => {
          if (store('supportDraft', { subject: rejected.subject, description: rejected.description })) support();
        }));
      }
      const status = line(t('Yükleniyor','Loading'));
      request('/api/support/tickets?client_token=' + encodeURIComponent(supportToken()) + '&game_id=' + gameId).then(data => {
        if (!status.isConnected) return;
        const tickets = data.tickets || [];
        status.textContent = tickets.length ? '' : t('Gönderilmiş talep yok.','No submitted tickets.');
        for (const item of tickets) {
          line([item.ticket_code, item.status, item.subject].join(' · '));
          for (const reply of item.replies || []) line(reply.message || reply.body || reply.text || '');
        }
      }).catch(() => { status.textContent = t('Sunucuya erişilemiyor.','Server unreachable.'); });
    });
  }
  const padNames = { speedCap:'Speed and capacity', barista:'Hire barista', cashier:'Hire cashier', kitchen:'Hire kitchen staff', croissant:'Croissant oven', iced:'GND Signature Iced Coffee' };
  function settings() {
    panel(t('Ayarlar','Settings'), () => {
      const fps = document.createElement('select');
      fps.setAttribute('aria-label', t('Kare hızı','Frame rate'));
      for (const [value, label] of [['auto',t('Otomatik FPS','Automatic FPS')], ...supportedFps.map(rate => [String(rate), rate + ' FPS']), ['max',t('Cihaz en yüksek','Device maximum') + ' · ' + maxFps + ' FPS']]) {
        fps.add(new Option(label,value));
      }
      fps.value = [...fps.options].some(option => option.value === preferredFps) ? preferredFps : 'auto';
      fps.onchange = () => { preferredFps = fps.value; store('fps', preferredFps); requestRate(); };
      const graphics=document.createElement('select');
      graphics.setAttribute('aria-label',t('Grafik kalitesi','Graphics quality'));
      for(const [value,label] of [['auto',t('Otomatik grafik','Automatic graphics')],['low',t('Düşük grafik','Low graphics')],['medium',t('Orta grafik','Medium graphics')],['high',t('Yüksek grafik','High graphics')],['ultra',t('Ultra grafik','Ultra graphics')]]) graphics.add(new Option(label,value));
      graphics.value=graphicsQuality;
      graphics.onchange=()=>{graphicsQuality=graphics.value;store('graphics',graphicsQuality);resizeCanvas();};
      const slider = (label, val, onInput) => {
        const wrap = document.createElement('label');
        wrap.className = 'cafe-slider-row';
        const span = document.createElement('span');
        span.textContent = label + ' · ' + Math.round(val * 100) + '%';
        const inp = document.createElement('input');
        inp.type = 'range'; inp.min = '0'; inp.max = '100'; inp.value = String(Math.round(val * 100));
        inp.oninput = () => {
          const v = Number(inp.value) / 100;
          span.textContent = label + ' · ' + inp.value + '%';
          onInput(v);
        };
        wrap.append(span, inp);
        return wrap;
      };
      ui.body.append(fps,graphics,
        click('Türkçe / English', () => {
          language = t('en','tr'); store('language', language);
          document.documentElement.lang = language; drawMenu(); renderDock(); settings(); updateHUD();
        }),
        click(t('Ses efektleri','Sound effects') + ' · ' + (soundOn ? t('Açık','On') : t('Kapalı','Off')), () => {
          soundOn = !soundOn; Sound.muted = !soundOn; store('effects', soundOn); settings();
        }),
        slider(t('Efekt seviyesi','SFX volume'), sfxVol, v => { sfxVol = v; Sound.volume = v; store('sfxVol', v); }),
        click(t('Müzik','Music') + ' · ' + (musicOn ? t('Açık','On') : t('Kapalı','Off')), () => {
          musicOn = !musicOn; store('music', musicOn);
          if (!musicOn) music.pause(); else refreshAudio();
          settings();
        }),
        slider(t('Müzik seviyesi','Music volume'), musicVol, v => { musicVol = v; music.volume = v; store('musicVol', v); }),
        click(t('Ortam sesi','Ambience') + ' · ' + (ambienceOn ? t('Açık','On') : t('Kapalı','Off')), () => {
          ambienceOn=!ambienceOn;store('ambience',ambienceOn);
          if(!ambienceOn){ambience.pause();weatherSound(false);} else refreshAudio();
          settings();
        }),
        slider(t('Ortam seviyesi','Ambience volume'), ambienceVol, v => { ambienceVol = v; store('ambienceVol', v); refreshAudio(); }),
        click(t('Titreşim','Haptics') + ' · ' + (haptics ? t('Açık','On') : t('Kapalı','Off')), () => {
          haptics = !haptics; store('haptics',haptics); settings();
        })
      );
      if (window.GNDNative) {
        ui.body.append(click(t('Güncelleme Kontrolü','Check for update'), () => {
          panel(t('GND Güncelleme','GND Update'), () => {
            const status = line(t('Kontrol ediliyor…','Checking…'));
            void checkUpdate(true).then(result => {
              if (!status.isConnected) return;
              status.textContent = result ? updateInfo ? (updateInfo.latest_version_name + ' · ' + (updateInfo.release_notes || '')) : t('Sürüm güncel.','Version up to date.') :
                t('Sürüm bilgisine erişilemedi.','Version information unavailable.');
              if (updateInfo) addUpdateAction();
            });
          });
        }));
      }
    });
  }
  function updateLink(url) {
    try {
      const parsed = new URL(url);
      return parsed.origin === 'https://play.google.com' && parsed.pathname === '/store/apps/details' &&
        parsed.searchParams.get('id') === 'com.gundogdu.caferush' ? parsed.href : null;
    } catch { return null; }
  }
  function addUpdateAction() {
    const url = updateLink(updateInfo?.play_store_url);
    if (!url) return;
    ui.body.append(click(t('Güncelle','Update'), () => {
      if (window.GNDNative) window.GNDNative.openUpdate(url);
      else window.location.assign(url);
    }, true));
  }
  async function checkUpdate(force = false) {
    if (!force && Date.now() - checkedAt < 600000) return true;
    checkedAt = Date.now();
    try {
      const response = await request('/v1/updates/' + gameId);
      const update = response.update || response;
      if (update.game_id !== gameId || update.package_id !== 'com.gundogdu.caferush') return false;
      updateInfo = update.release_status === 'published' && Number(update.latest_version_code) > versionCode ? update : null;
      if (mode === 'menu') drawMenu();
      return true;
    } catch { return false; }
  }
  function about() {
    panel(t('Hakkında','About'), () => {
      line('Gündoğdu Technologies');
      line(t('GND Kafe Telaşı · 0.6','GND Cafe Rush · 0.6'));
      const privacy = document.createElement('a'); privacy.className = 'cafe-button'; privacy.href = 'privacy.html';
      privacy.textContent = t('Gizlilik','Privacy'); ui.body.append(privacy);
    });
  }
  function hasSavedCafe() {
    try { return Boolean(localStorage.getItem(SESSION_KEY) || localStorage.getItem(SESSION_KEY + '.previous') || localStorage.getItem(SAVE_KEY)); }
    catch { return false; }
  }
  function manage(tab = 'missions') {
    panel(t('Kafe Yönetimi','Café Management'), () => {
      const nav = document.createElement('div');
      nav.className = 'cafe-tabs';
      for (const [id, trLabel, enLabel] of [
        ['missions', 'Görevler', 'Missions'],
        ['menu', 'Menü (24)', 'Menu (24)'],
        ['branches', 'Şubeler (6)', 'Branches (6)'],
        ['decor', 'Dekor', 'Decor'],
        ['stats', 'İstatistik', 'Stats']
      ]) {
        const b = click(t(trLabel, enLabel), () => manage(id), tab === id);
        nav.append(b);
      }
      ui.body.append(nav);

      if (tab === 'missions') {
        const claimed = state.missionsClaimed || (state.missionsClaimed = {});
        for (const m of CAFE_MISSIONS) {
          const cur = Math.min(m.goal, Math.floor(m.metric()));
          const done = cur >= m.goal;
          const isClaimed = Boolean(claimed[m.id]);
          const row = document.createElement('div');
          row.className = 'cafe-card';
          const info = document.createElement('div');
          info.textContent = `${t(m.tr, m.en)} · ${cur}/${m.goal} (+$${m.reward})`;
          row.append(info);
          if (done && !isClaimed) {
            row.append(click(t('Ödülü Al','Claim'), () => {
              claimed[m.id] = true;
              state.cash = Math.min(MAX_BALANCE, state.cash + m.reward);
              state.reputation = Math.min(100, (state.reputation || 0) + 2);
              Sound.playFanfare();
              updateHUD(); saveGame(); manage('missions');
            }, true));
          } else if (isClaimed) {
            const tag = document.createElement('span'); tag.className = 'cafe-tag done'; tag.textContent = '✓'; row.append(tag);
          }
          ui.body.append(row);
        }
      } else if (tab === 'menu') {
        const allItems = Object.values(stations);
        line(t(`Toplam ${allItems.length} ürün · Açık: ${allItems.filter(s=>s.unlocked()).length}`, `Total ${allItems.length} items · Unlocked: ${allItems.filter(s=>s.unlocked()).length}`));
        for (const st of allItems) {
          const unlocked = st.unlocked();
          const row = document.createElement('div');
          row.className = 'cafe-card';
          row.textContent = `${unlocked ? '✓' : '🔒'} ${st.label} · $${productPrices[st.type] || 15} · ${getMachineInterval(st.baseInterval).toFixed(1)}s · ${t('Aşama','Stage')} ${st.stage || 0}`;
          ui.body.append(row);
        }
      } else if (tab === 'branches') {
        branchDesigns.forEach((b, idx) => {
          const active = (state.branch || 0) === idx;
          const owned = idx === 0 || Boolean(state.branches?.[idx]);
          const row = document.createElement('div');
          row.className = 'cafe-card';
          const info = document.createElement('div');
          info.textContent = `${active ? '★ ' : ''}${b[0]} · x${b[4].toFixed(2)} ${t('Gelir','Income')} · ${b[5].join(', ')}`;
          row.append(info);
          if (!active && (owned || stageOf() >= 9)) {
            row.append(click(owned ? t('Geç','Switch') : t('Aç','Open'), () => {
              switchBranch(idx); updateHUD(); saveGame(); start();
            }, true));
          }
          ui.body.append(row);
        });
      } else if (tab === 'decor') {
        const owned = state.ownedDecors || (state.ownedDecors = ['classic']);
        for (const d of DECOR_COLLECTION) {
          const isOwned = owned.includes(d.id);
          const isEquipped = (state.decorPack || 'classic') === d.id;
          const row = document.createElement('div');
          row.className = 'cafe-card';
          const info = document.createElement('div');
          info.textContent = `${t(d.tr, d.en)} · ${d.bonus}`;
          row.append(info);
          if (isEquipped) {
            const tag = document.createElement('span'); tag.className = 'cafe-tag done'; tag.textContent = t('Aktif','Active'); row.append(tag);
          } else if (isOwned) {
            row.append(click(t('Seç','Equip'), () => {
              state.decorPack = d.id; staticFloorCache.key = ''; saveGame(); manage('decor');
            }, true));
          } else {
            const btn = click(`$${d.cost}`, () => {
              if (state.cash < d.cost) return;
              state.cash -= d.cost; owned.push(d.id); state.decorPack = d.id; staticFloorCache.key = '';
              Sound.playFanfare(); updateHUD(); saveGame(); manage('decor');
            }, state.cash >= d.cost);
            btn.disabled = state.cash < d.cost;
            row.append(btn);
          }
          ui.body.append(row);
        }
      } else {
        line(`${t('Toplam Satış','Lifetime Sales')}: ${state.lifetimeSales || 0}`);
        line(`${t('Toplam Gelir','Lifetime Cash')}: $${Math.floor(state.lifetimeCash || 0)}`);
        line(`${t('Dakikalık Gelir','Income / Min')}: $${getIncomePerMin()}/dk`);
        line(`${t('Müşteri Memnuniyeti','Guest Satisfaction')}: ${Math.round(state.satisfaction ?? 88)}%`);
        line(`${t('Kafe İtibarı','Café Reputation')}: ${Math.floor(state.reputation || 0)}/100`);
        line(`${t('VIP Misafirler','VIP Guests Served')}: ${state.vipServed || 0}`);
        line(`${t('Müdavimler','Regular Guests')}: ${state.regularsServed || 0}`);
        line(`${t('Genişleme Aşaması','Expansion Stage')}: ${stageOf()}/9`);
        line(`${t('Aktif Çalışan','Active Staff')}: ${workers.length}`);
      }
    });
  }
  function drawMenu() {
    document.title = t('GND Kafe Telaşı','GND Cafe Rush');
    ui.heading.textContent = t('Kafe Telaşı','Cafe Rush');
    ui.actions.replaceChildren();
    if (window.GNDNative && updateInfo) ui.actions.append(click(t('Güncelle','Update'), () => panel(t('GND Güncelleme','GND Update'), () => {
      line(updateInfo.latest_version_name + ' · ' + (updateInfo.release_notes || ''));
      addUpdateAction();
    }), true));
    ui.actions.append(click(started || hasSavedCafe() ? t('Devam Et','Continue') : t('Oyna','Play'), start, true));
    ui.actions.append(
      click(t('Kafe Yönetimi','Management'), () => manage('missions')),
      click(t('Rekorlar','Records'), () => records(false)),
      click(t('Global Sıralama','Global Ranking'), () => records(true)),
      click(t('Ayarlar','Settings'), settings),
      click(t('Nasıl Oynanır','How to Play'), () => panel(t('Nasıl Oynanır','How to Play'), () => {
        line(t('Başparmağınla sürükle veya ok tuşlarını kullan. Ürün alıp tezgâha bırakmak için istasyonların yanına git.','Drag with your thumb or use the arrow keys. Walk to stations to pick up goods and drop them at the counter.'));
        line(t('Sipariş hazırsa kasaya yaklaş. Para destelerini topla ve yatırım alanlarında durarak kafeni büyüt.','Approach the register when the order is ready. Collect cash and stand on payment pads to grow your café.'));
      })),
      click(t('GND Destek','GND Support'), support),
      click(t('Hakkında','About'), about)
    );
  }
  function renderDock() {
    if (ui.manage) ui.manage.textContent = t('İşletme','Manage');
    ui.pause.textContent = t('Menü','Menu');
    ui.close.textContent = t('Kapat','Close');
  }
  function pause() {
    music.pause(); ambience.pause();
    if(weatherBed){weatherBed.source.stop();weatherBed=null;}
    Object.keys(keys).forEach(key => { keys[key] = false; });
    if (joystick.active) releaseJoystick({pointerId:joystick.id});
    if (started) saveGame();
    panel(t('Duraklatıldı','Paused'), () => {
      ui.body.append(click(t('Devam Et','Continue'), () => start(), true));
      ui.body.append(click(t('Ana Menü','Main Menu'), menu));
    });
  }
  function suspend() {
    saveSupportDraft?.();
    if (mode === 'game') pause();
    if (started) saveGame();
    music.pause(); ambience.pause();
    if(weatherBed){weatherBed.source.stop();weatherBed=null;}
  }
  function back() {
    if (mode === 'panel') {
      const active = document.activeElement;
      if (active?.matches('input, textarea')) { saveSupportDraft?.(); active.blur(); }
      if (ui.title.textContent === t('Duraklatıldı','Paused')) { start(); return; }
      close();
      return;
    }
    if (mode === 'game') { pause(); return; }
    if (Date.now() - backAt <= 1600) {
      backAt = 0;
      window.GNDNative?.exit();
      return;
    }
    backAt = Date.now();
    showToast(t('Çıkış için tekrar geri','Back again to exit'));
  }
  function mount() {
    document.documentElement.lang = language;
    document.body.insertAdjacentHTML('beforeend', `
      <div id="cafe-dock">
        <button id="cafe-zoom-out" class="cafe-button cafe-mini" aria-label="Zoom out">−</button>
        <button id="cafe-zoom-in" class="cafe-button cafe-mini" aria-label="Zoom in">+</button>
        <button id="cafe-manage" class="cafe-button"></button>
        <button id="cafe-pause" class="cafe-button"></button>
      </div>
      <section id="cafe-menu" class="cafe-cover" hidden><div class="menu-content">
        <button id="menu-brand" aria-label="Gündoğdu Technologies"><img src="assets/gnd.png" alt="GND"></button>
        <img class="cafe-mark" src="assets/cafe-mark.webp" alt=""><h1><span>GND GAMES</span><strong id="cafe-heading"></strong></h1><nav class="menu-actions" id="menu-actions"></nav><p class="menu-version">Gündoğdu Technologies · 0.7</p>
      </div></section>
      <section id="cafe-panel" class="cafe-cover" role="dialog" aria-modal="true" aria-labelledby="panel-title" hidden><article>
        <header><h2 id="panel-title"></h2><button class="cafe-button" id="panel-close"></button></header><div id="panel-body"></div>
      </article></section>
      <section id="cafe-intro" class="cafe-cover" aria-label="Gündoğdu Technologies"><div class="intro-mark">
        <img src="assets/wordmark.svg" alt="Gündoğdu Technologies"><progress id="intro-progress" max="100" value="0"></progress><output id="intro-percent" aria-live="polite">0%</output><video class="intro-video" src="assets/intro.mp4" poster="assets/cafe.webp" muted autoplay playsinline aria-hidden="true"></video>
      </div></section>`);
    const ids = { menu:'cafe-menu', heading:'cafe-heading', actions:'menu-actions', panel:'cafe-panel', title:'panel-title', body:'panel-body', close:'panel-close', pause:'cafe-pause', manage:'cafe-manage' };
    for (const [key, id] of Object.entries(ids)) ui[key] = document.getElementById(id);
    document.getElementById('menu-brand').onclick = about;
    document.getElementById('cafe-zoom-out').onclick = () => setUserZoom(camera.userZoom - 0.12);
    document.getElementById('cafe-zoom-in').onclick = () => setUserZoom(camera.userZoom + 0.12);
    ui.manage.onclick = () => manage('missions');
    ui.close.onclick = close; ui.pause.onclick = pause;
    Sound.muted = !soundOn;
    Sound.volume = sfxVol;
    renderDock();
    const intro = document.getElementById('cafe-intro');
    const progress = document.getElementById('intro-progress');
    const percent = document.getElementById('intro-percent');
    const video = intro.querySelector('video');
    const imageReady = source => new Promise(resolve => {
      const image = new Image();
      image.onload = image.onerror = resolve;
      image.src = source;
    });
    const videoReady = new Promise(resolve => {
      if (video.readyState >= 2) { resolve(); return; }
      video.addEventListener('loadeddata', resolve, { once:true });
      video.addEventListener('error', resolve, { once:true });
      setTimeout(resolve, 3500);
    });
    const tasks = [imageReady('assets/cafe.webp'), imageReady('assets/oak-06.webp'), imageReady('assets/branches-06.webp'), imageReady('assets/fixtures-06.webp'), imageReady('assets/kafe_equipment_atlas.webp'), imageReady('assets/kafe_furniture_atlas.webp'), imageReady('assets/kafe_characters_atlas.webp'), imageReady('assets/cafe-mark.webp'), imageReady('assets/gnd.png'), imageReady('assets/wordmark.svg'), videoReady, document.fonts.ready];
    let done = 0;
    void Promise.all(tasks.map(task => Promise.resolve(task).finally(() => {
      progress.value = Math.round(++done / tasks.length * 100);
      percent.value = progress.value + '%';
    }))).then(() => {
      const exitIntro = () => { video.pause(); intro.hidden = true; menu(); };
      if (video.error || video.ended || video.paused) setTimeout(exitIntro, 400);
      else { video.addEventListener('ended', exitIntro, { once:true }); setTimeout(exitIntro, 8000); }
    });
    requestRate();
    const viewport = window.visualViewport;
    function resizePanel() {
      const height = Math.min(viewport?.height || innerHeight, innerHeight - keyboardHeight);
      document.documentElement.style.setProperty('--visual-height', Math.max(120, height) + 'px');
    }
    ui.resizePanel = resizePanel;
    viewport?.addEventListener('resize', resizePanel);
    window.addEventListener('resize', resizePanel);
    resizePanel();
    setInterval(sync, 30000);
    window.addEventListener('online', sync);
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) suspend();
      else if (window.GNDNative) void checkUpdate();
    });
    window.addEventListener('pagehide', () => { if (started) saveGame(); });
    window.addEventListener('keydown', event => { if (event.key === 'Escape') back(); });
    void sync();
    if (window.GNDNative) void checkUpdate();
  }
  function keyboard(inset) {
    keyboardHeight = Math.max(0, Number(inset) || 0);
    ui.resizePanel?.();
    if (keyboardHeight && document.activeElement?.matches('input, textarea')) {
      document.activeElement.scrollIntoView({ block:'nearest' });
    }
  }
  return { t, mount, keyboard, refreshAudio, weatherSound, quality:()=>graphicsQuality==='auto'?(thermalLimit<=30?'low':maxFps>=90?'high':'medium'):graphicsQuality, setQuality:(q)=>{graphicsQuality=q;store('graphics',q);staticFloorCache.key='';bgVignetteCache.key='';resizeCanvas();}, back, suspend, frameLimit, reportFrames,
    get running() { return mode === 'game'; },
    get visible() { return mode === 'game' || (ui.menu && ui.menu.hidden); },
    get started() { return started; } };
})();
