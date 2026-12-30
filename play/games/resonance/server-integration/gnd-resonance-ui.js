(() => {
  const $ = id => document.getElementById(id);
  let language = GNDCore.read('language','tr');
  const M = {tr:{play:'OYNA',resume:'DEVAM ET',levels:'BÖLÜM SEÇİMİ',records:'REKORLAR',ranking:'GLOBAL SIRALAMA',settings:'AYARLAR',help:'NASIL OYNANIR?',support:'GND DESTEK',about:'HAKKINDA',menu:'ANA MENÜ',sound:'Ses',music:'Müzik',language:'Dil',online:'Sunucu: Bağlı',offline:'Sunucu: Çevrimdışı',unavailable:'Sunucu: Oyun kaydı bekleniyor',unconfigured:'Sunucu: Üretim adresi bekleniyor',empty:'Henüz kayıt yok',refresh:'Yenile',register:'Oyuncu oluştur',delete:'Çevrimiçi Resonance kayıtlarını sil',name:'Oyuncu adı',send:'Talep oluştur',subject:'Konu',description:'Açıklama',tickets:'Taleplerim',queue:'Bekleyen kayıt',offlineRank:'Çevrimdışı sonuç',success:'Talep numarası',saved:'Talep cihazda kaydedildi',error:'İşlem tamamlanamadı'},en:{play:'PLAY',resume:'CONTINUE',levels:'LEVEL SELECT',records:'RECORDS',ranking:'GLOBAL RANKING',settings:'SETTINGS',help:'HOW TO PLAY',support:'GND SUPPORT',about:'ABOUT',menu:'MAIN MENU',sound:'Sound',music:'Music',language:'Language',online:'Server: Connected',offline:'Server: Offline',unavailable:'Server: Game not registered',unconfigured:'Server: Production address pending',empty:'No records yet',refresh:'Refresh',register:'Create player',delete:'Delete online Resonance records',name:'Player name',send:'Create ticket',subject:'Subject',description:'Description',tickets:'My tickets',queue:'Pending records',offlineRank:'Offline result',success:'Ticket number',saved:'Ticket saved on device',error:'Request could not be completed'}};
  const tr = key => M[language][key] || key;
  function text(el,value){el.textContent=value;}
  function status(){text($('serverStatus'),tr(GNDCore.status)+' · '+tr('queue')+': '+GNDCore.queueCount());}
  function rows(root, values) {root.replaceChildren();for(const value of values){const div=document.createElement('div');div.className='service-row';div.textContent=value;root.append(div);}if(!values.length)root.textContent=tr('empty');}
  function localRecords(){const r=GNDCore.records();rows($('localRecordList'),Object.values(r).sort((a,b)=>a.level-b.level).map(v=>`${v.level} · ${v.wires.length} ${language==='tr'?'tel':'strings'} · ${(v.ms/1000).toFixed(2)} s · ${v.value.toLocaleString()}`));}
  async function leaderboard(){
    const level=Number($('rankLevel').value),period=$('rankPeriod').value;
    await GNDCore.check();status();
    const board=await GNDCore.ranking(level,period);
    text($('rankState'),board.stale?tr('offlineRank'):tr('online'));
    rows($('rankList'),board.entries.map(r=>{if(level===0)return `${r.rank}. ${r.name} · ${r.value}/50`;const cost=100000000-r.value,count=Math.floor(cost/10000000),ms=cost%10000000;return `${r.rank}. ${r.name} · ${count} ${language==='tr'?'tel':'strings'} · ${(ms/1000).toFixed(2)} s · ${r.value.toLocaleString()}`;}));
    const personal=await GNDCore.personal(level).catch(()=>null);
    text($('personalRecord'),personal?.value!=null?`${language==='tr'?'Kişisel rekor':'Personal record'}: ${personal.value.toLocaleString()} (#${personal.rank})`:'');
    text($('playerState'),GNDCore.profile()?.name||'');
  }
  async function loadTickets(){try{const result=await GNDCore.tickets();const list=Array.isArray(result)?result:result.tickets||[];rows($('ticketList'),list.map(t=>`${t.ticket_code} · ${t.status} · ${t.subject}\n${(t.replies||[]).map(r=>r.sender+': '+r.body).join('\n')}`));}catch{rows($('ticketList'),[]);text($('supportMessage'),tr('offline')+' · '+tr('queue')+': '+GNDCore.supportCount());}}
  const staticTexts={
    '#menu > p.sub:first-of-type':['Fiziğe hükmet. Enerjiyi kontrol et.','Master physics. Control energy.'],
    '#help p:first-of-type':['Oyun alanında sürükleyerek tel oluştur. Uçlarından taşıyarak açısını ve boyunu değiştir. Malzemeni seç, küreyi ateşle ve tüm hedeflere ulaş. Kırmızı engellerden kaçın.','Drag to create a string. Move its endpoints to adjust the angle and length. Choose a material, launch the sphere and reach all targets. Avoid red hazards.'],
    '#help p.sub':['Bakır: 2 sekme · Karbon: dayanıklı · Kuartz: şarj','Copper: 2 bounces · Carbon: durable · Quartz: charge'],
    '#gamebar button':['‹ Geri','‹ Back'], '#game [onclick="undoString()"]':['↶ Geri Al','↶ Undo'], '#game [onclick="clearStrings()"]':['✕ Temizle','✕ Clear'],
    '#game [onclick="loadLevel(currentIdx - 1)"]':['◀ Önceki','◀ Previous'], '#game [onclick="loadLevel(currentIdx + 1)"]':['Sonraki ▶','Next ▶'],
    '#settings summary':['Gizlilik politikası','Privacy policy']
  };
  function translate(){
    const en=language==='en';document.documentElement.lang=language;
    document.querySelectorAll('[data-i18n]').forEach(el=>text(el,tr(el.dataset.i18n)));
    document.querySelectorAll('[data-placeholder]').forEach(el=>el.placeholder=tr(el.dataset.placeholder));
    for(const [selector,values] of Object.entries(staticTexts)){const node=document.querySelector(selector);if(node)text(node,values[en?1:0]);}
    document.querySelectorAll('[onclick="showScreen(\'menu\')"]').forEach(el=>text(el,tr('menu')));
    text($('offlineModeBtn'),(en?'Offline mode: ':'Çevrimdışı mod: ')+(GNDCore.offlineMode?(en?'On':'Açık'):(en?'Off':'Kapalı')));
    text($('soundBtn'),(en?'Sound: ':'Ses: ')+(soundEnabled?(en?'On':'Açık'):(en?'Off':'Kapalı')));musicLabel();
    const materials={copper:en?['Copper (Cu)','2 bounces']:['Bakır (Cu)','2 sekme'],cnt:en?['Carbon (CNT)','Durable, 1.35×']:['Karbon (CNT)','Kopmaz, 1.35×'],quartz:en?['Quartz (SiO₂)','⚡ Charges']:['Kuartz (SiO₂)','⚡ Şarj eder']};
    Object.entries(materials).forEach(([key,labels])=>{const el=$('mat-'+key);el.firstChild.textContent=labels[0];el.querySelector('small').textContent=labels[1];});
    text($('piezoBadge'),en?'⚡ Quartz charge required':'⚡ Kuartz Şarjı Gerekli');
    const telemetry=en?['Frequency: ','Tension: ','Harmony: ','Charge: ']:['Frekans: ','Gerginlik: ','Harmoni: ','Şarj: '];
    document.querySelectorAll('.telemetry > div').forEach((el,i)=>{el.firstChild.textContent=telemetry[i]});
    text($('progress'),completed.size+(en?' / 50 levels completed':' / 50 bölüm tamamlandı'));
    text(document.querySelector('#settings details p'),en?'GND Resonance stores your progress and preferences on your device. If you create an online player, your display name and verified solutions are sent to the GND server. Support tickets contain your subject and description. Clear your device storage to remove local records.':'GND Resonance ilerlemenizi ve tercihlerinizi cihazda saklar. Çevrimiçi oyuncu oluşturduğunuzda görünen adınız ve doğrulanmış çözümleriniz GND sunucusuna iletilir. Destek talepleri konu ve açıklama içerir. Yerel kayıtlarınızı Android depolama ayarlarından silebilirsiniz.');
    status();
  }
  window.resonanceLanguage=()=>language;
  window.setResonanceLanguage=value=>{language=value;GNDCore.write('language',value);translate();};
  window.toggleResonanceOffline=async()=>{await GNDCore.setOfflineMode(!GNDCore.offlineMode);translate();};
  window.openLocalRecords=()=>{showScreen('records');localRecords();};
  window.openRank=()=>{showScreen('ranking');void leaderboard();};
  window.openSupport=()=>{showScreen('support');void loadTickets();};
  window.refreshRanking=()=>void leaderboard();
  window.refreshTickets=()=>void loadTickets();
  window.registerResonance=async()=>{try{const name=$('playerName').value.trim();if(!name||name.length>32)return;await GNDCore.register(name);await leaderboard();}catch{text($('rankState'),tr('error'));}};
  window.deleteResonance=async()=>{if(!confirm(tr('delete')+'?'))return;try{await GNDCore.removeAccount();await leaderboard();}catch{text($('rankState'),tr('error'));}};
  window.sendResonanceTicket=async()=>{const subject=$('supportSubject').value.trim(),description=$('supportDescription').value.trim();if(!subject||!description)return;try{const code=await GNDCore.submitSupport(subject,description,language);text($('supportMessage'),code?tr('success')+': '+code:tr('saved'));$('supportSubject').value='';$('supportDescription').value='';await loadTickets();}catch{text($('supportMessage'),tr('error'));}};
  for(let i=1;i<=50;i++){const option=document.createElement('option');option.value=i;option.textContent=i;$('rankLevel').append(option);}
  const overall=document.createElement('option');overall.value='0';overall.textContent='50 · Toplam / Overall';$('rankLevel').append(overall);
  $('languageSelect').value=language;
  translate();
  void GNDCore.check().then(status);
  setInterval(status,2000);
})();

