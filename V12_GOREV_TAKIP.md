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


---

## Dalga 1 — Gerçek Oyun Kaynak Kodu Grafik & Işıklandırma Operasyonu (Deployment `ee435676`)

| Oyun | Değiştirilen Gerçek Kaynak Dosyası | Uygulanan Grafik/Işık Geliştirmeleri | Web Export & Canlı Dağıtım |
|---|---|---|---|
| **GND BallStorm** | [Main.gd](file:///D:/GodotProjeler/GND%20BallStorm/Main.gd) | `draw_brick_batch()` blok dolgu/derinlik/kenar vurgusu ve darbe parlaması güçlendirildi; `draw_3d_ball()` çift katmanlı radial aura ve speküler ışık vurgusu eklendi (x1/x3 hız ve tüm mekanikler korundu) | **PASS** (`4.92 MiB` `.pck` → `ee435676`) |
| **GND Breaker** | [Main.gd](file:///D:/GodotProjeler/GND_Breaker/Main.gd) | Güçlendirme düşüşlerine çift katmanlı aura + speküler çekirdek; toplara kademeli parlayan hareket izi + çift katmanlı hale; rakete üst speküler parlama ve alt kenar gölgesi eklendi (100 bölüm korundu) | **PASS** (`2.50 MiB` `.pck` → `ee435676`) |
| **GND Pong** | [main.gd](file:///D:/GodotProjeler/GND_Pong/main.gd) | `cubuk_ciz()` raketlerine stadyum dış ışık halesi ve üst speküler kenar vurgusu eklendi (fizik ve LAN korundu) | **PASS** (`2.09 MiB` `.pck` → `ee435676`) |

**Sıradaki Dalga (Henüz Grafik Değişikliği Yapılmayanlar — Şeffaf Takip):**
- `GND Kafe Telaşı`, `GND Emergency`, `GND Kelime Arenası`, `GND Override`, `GND Prismatic Defense`, `GND Resonance`, `GND Route` (grafik geliştirmesi sıradaki dalgada uygulanacak).
- `GND Polarity`: **KAYNAK BEKLENİYOR** (Godot V0.6 kaynağı diskte yok).


---

## Dalga 2 (Kısmi) + Dalga 1 SHA-256 Doğrulaması + AdSense Ana Kodu

- **Dalga 1 Canlı SHA-256 Eşleşmesi (`PASS`):**
  - `ballstorm/index.pck`: `local=164b367ce4bf == live=164b367ce4bf`
  - `breaker/index.pck`: `local=b9744f70af97 == live=b9744f70af97`
  - `pong/index.pck`: `local=efc6087b1095 == live=efc6087b1095`
- **GND Route ([CarVisual.gd](file:///D:/GodotProjeler/GND_Route/CarVisual.gd)):** Tüm araçlara hacimsel far hüzmesi, sıcak far lens parlaması ve kırmızı arka lamba halesi eklendi (fizik ve çarpışma geometrisi değişmedi); Web `.pck` yeniden export edildi.
- **Google AdSense Ana Kodu (`pub-3529562713379908`):** `tr/oyna/index.html` ve `en/oyna/index.html` `<head>` bölümüne eklendi (Otomatik reklamlar kapalı, boş reklam kutuları gizli, site inceleme onayı bekleniyor — `DIŞ ONAY BEKLENİYOR`).
- **Kalan Grafik Operasyonu Oyunları (Şeffaf Takip):** `GND Kafe Telaşı`, `GND Emergency`, `GND Prismatic Defense`, `GND Kelime Arenası`, `GND Override`, `GND Resonance` (sıradaki dalgada kaynak kodları üzerinden derinleştirilecek); `GND Polarity` (`KAYNAK BEKLENİYOR`).


---

## Revizyon 9 — Canlı Tarayıcı Kabul Testi & Dağıtım (`4c28193` / `232c6484`)
- **Canlı Tarayıcı Doğrulaması (`15ef4968`):** Katalog/Override/Polarity kapakları (`PASS`), GND Orbit Web açılışı (`PASS`), GND Breaker `v1.2.0` + sıfır Web reklam butonu (`PASS`), GND Resonance çakışmasız alt bar (`PASS`), GND Emergency yatay mobil koruma (`PASS`), GND Player Hesap/Cloud Save arayüzü (`PASS`).
- **Yakalanan & Anında Giderilen 2 Hata (`232c6484`):** (1) `tr/oyna/` & `en/oyna/` geri yüklendi; (2) Kafe Telaşı sağ kenar kırpılması `sx = innerWidth / 1180` ile ve AdSense `availableWidth=0` uyarısı `offsetWidth > 0` korumasıyla giderildi.
- **Merkezi Manifest & 12 Kapak Görseli:** `play/games-manifest.json` (`duplicate_covers: []`) ve `assets/covers_contact_sheet_v12.png` canlıda.
