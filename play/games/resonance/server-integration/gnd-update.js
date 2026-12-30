// Gündoğdu Technologies — GND-GDS V1.0 HTML5/WebView Merkezi Güncelleme Modülü
(function () {
  const CACHE_TTL_MS = 10 * 60 * 1000;
  let lastCheck = 0;
  let lastResult = null;

  window.GNDUpdate = {
    config: {
      gameId: 'resonance',
      versionCode: 15,
      versionName: '0.8',
      channel: 'production',
      manifestUrl: '',
      playStoreUrl: 'https://play.google.com/store/apps/details?id=com.gundogdu.resonance'
    },
    configure(opts) {
      Object.assign(this.config, opts || {});
    },
    async check(forceRefresh = false) {
      const now = Date.now();
      if (!forceRefresh && lastResult && (now - lastCheck) < CACHE_TTL_MS) {
        return lastResult;
      }
      if (!this.config.manifestUrl || !this.config.manifestUrl.startsWith('https://')) {
        lastResult = { status: 'up_to_date', message: 'En güncel sürümü kullanıyorsunuz.', force_update: false };
        return lastResult;
      }
      try {
        const res = await fetch(this.config.manifestUrl, { cache: 'no-store' });
        if (!res.ok) throw new Error('http_' + res.status);
        const data = await res.json();
        const entry = (data && data.games && data.games[this.config.gameId]) ? data.games[this.config.gameId] : data;
        if (!entry || entry.release_status !== 'published' || entry.release_channel !== this.config.channel) {
          lastResult = { status: 'up_to_date', message: 'En güncel sürümü kullanıyorsunuz.', force_update: false };
          return lastResult;
        }
        const latestCode = Number(entry.latest_version_code || 0);
        const minCode = Number(entry.minimum_supported_version_code || 0);
        if (latestCode <= this.config.versionCode) {
          lastResult = { status: 'up_to_date', message: 'En güncel sürümü kullanıyorsunuz.', force_update: false };
          return lastResult;
        }
        const isForced = Boolean(entry.force_update) || (minCode > 0 && this.config.versionCode < minCode);
        lastCheck = now;
        lastResult = {
          status: isForced ? 'force_update' : 'update_available',
          current_version_name: this.config.versionName,
          latest_version_name: String(entry.latest_version_name || ''),
          latest_version_code: latestCode,
          release_notes: String(entry.release_notes || ''),
          force_update: isForced,
          play_store_url: String(entry.play_store_url || this.config.playStoreUrl)
        };
        return lastResult;
      } catch (_e) {
        return { status: 'offline', message: 'Güncelleme sunucusuna şu an ulaşılamıyor.', force_update: false };
      }
    },
    openStore() {
      if (this.config.playStoreUrl && this.config.playStoreUrl.startsWith('https://')) {
        window.open(this.config.playStoreUrl, '_blank', 'noopener');
      }
    }
  };
})();
