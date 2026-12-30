# GND PLATFORM V12 — KALICI GÖREV TAKİP DOSYASI

**Son Güncelleme:** 2026-12-30  
**Canlı Site:** https://gundogdutechnologies.com  
**Merkezi API:** https://api.gundogdutechnologies.com/v1/health (`HTTP 200`)

| Alan / Oyun | Durum | Sonraki Adım / Engel |
|---|---|---|
| **GND BallStorm (Web & Android)** | **PASS** | Web Android-only butonları kaldırıldı, `gnd_update.gd` Web korumalı, canlıda |
| **GND Emergency (Web 5 Parça)** | **PASS** | 5×`<= 22 MiB` SHA-256 parçalı yükleyici canlıda |
| **GND Route / Breaker / Pong / Kelime Arenası** | **PASS** | `gnd_update.gd` Web korumalı, canlıda `HTTP 200` |
| **GND Kafe Telaşı / Override / Prismatic Defense / Resonance** | **PASS** | Canlıda `HTTP 200`, Web Player V2 ile uyumlu |
| **GND Polarity** | **KAYNAK BEKLENİYOR** | Godot V0.6 (elektron/kapasitör) kaynağı diskte yok; yanlış HTML devre dışı |
| **GND Support Chat & 2-Oyuncu İzolasyonu** | **PASS** | `POST /v1/players` → `POST /v1/support/tickets` (`GND-20261230-B7B8B6`) → Player B izolasyonu (`playerB_sees=False`) canlıda doğrulandı |
| **Web Player V2 (Sinema Modu, Favori, Tek Destek, Üst Nav)** | **PASS** | `tr/oyna/index.html` + `play/gnd-platform.js` canlıda |
| **A32 V12 Hesap / Cloud Save / Analytics Şeması** | **A32 ERİŞİMİ BEKLENİYOR** | [a32_v12_schema_migration.sql](file:///D:/GND_A32_Maintenance_V12/a32_v12_schema_migration.sql) izole SQLite testinde `PASS`; A32 SSH açıldığında uygulanacak |
| **A32 SSH Otomatik Kurtarma Paketi** | **A32 ERİŞİMİ BEKLENİYOR** | [a32_ssh_watchdog.sh](file:///D:/GND_A32_Maintenance_V12/a32_ssh_watchdog.sh) hazır (Tailscale-only, port 8022) |
| **Google AdSense (`pub-3529562713379908`)** | **DIŞ ONAY BEKLENİYOR** | Kullanıcı `adsense.google.com/adsense/signup/create` üzerinde AdSense for Content aktivasyonunu tamamlıyor |
| **Sayısal Web FPS / P95 / P99** | **NOT TESTED** | Tarayıcı sandbox `page.evaluate` kısıtı |
