/**
 * GND Override — Core Constants, Hardware Topology, OS Worlds, Malware, Defenses & Missions
 * Gündoğdu Technologies (GND)
 * All offensive/defensive models operate strictly on isolated, synthetic in-game data.
 */
(function (global) {
  'use strict';

  const GND = (global.GNDOverride = global.GNDOverride || {});

  GND.META = Object.freeze({
    gameId: 'override',
    gameName: 'GND Override',
    brandFull: 'Gündoğdu Technologies',
    brandShort: 'GND',
    brandAscii: 'Gundogdu Technologies',
    slogan: 'Play. Create. Innovate.',
    version: '1.0.0',
    versionCode: 100,
    fixedDt: 1 / 60,
    worldW: 960,
    worldH: 620
  });

  // Official Gündoğdu Technologies Brand Vectors (from D:\GND_Brand_Identity\Varliklar\01_GND_Master.svg)
  GND.BRAND_SVG = Object.freeze({
    viewBox: '0 0 400 220',
    gndPath:
      'M94 65H132V82H96C76 82 65 92 65 111C65 128 75 138 91 138H112V121H91V105H133V155H90C62 155 43 137 43 111C43 83 62 65 94 65ZM147 65H169L213 121V65H233V155H213L167 98V155H147ZM249 65H284C318 65 338 82 338 110C338 137 318 155 284 155H249ZM270 82V138H284C305 138 317 128 317 110C317 92 305 82 284 82Z',
    orbitTop: 'M65 63C132 21 277 7 342 34C364 43 363 56 351 70',
    orbitBot: 'M342 161C273 201 128 216 64 187C42 177 45 164 55 150',
    orbitTopPts: [
      [65, 63], [132, 21], [277, 7], [342, 34], [364, 43], [363, 56], [351, 70]
    ],
    orbitBotPts: [
      [342, 161], [273, 201], [128, 216], [64, 187], [42, 177], [45, 164], [55, 150]
    ],
    colors: {
      orange: '#FF8C42',
      dark: '#0D1117',
      white: '#FFFFFF',
      track: '#28303B'
    }
  });

  // Realistic Modern Motherboard Physical Component Layout (960 x 620 logical board)
  // Topology respects modern x86/ARM architecture:
  //   CPU <-> RAM (direct IMC), CPU <-> Primary GPU (direct PCIe x16), CPU <-> Primary NVMe (direct PCIe x4),
  //   CPU <-> VRM (direct power rails), CPU <-> Chipset/PCH (DMI x8),
  //   Chipset/PCH <-> NIC, USB, SATA, UEFI/BIOS, CMOS, TPM.
  GND.BOARD_COMPONENTS = Object.freeze({
    eps8:      { id: 'eps8',      name: 'EPS 8-Pin CPU Güç',     kind: 'power',     x: 165, y: 54,  w: 64,  h: 34,  directTo: 'vrm',     baseTemp: 31, tdpMax: 10 },
    vrm:       { id: 'vrm',       name: 'VRM 8+2 Faz Güç',       kind: 'vrm',       x: 345, y: 66,  w: 224, h: 52,  directTo: 'cpu',     baseTemp: 42, tdpMax: 32 },
    cpu:       { id: 'cpu',       name: 'CPU & L1/L2/L3 Önbellek',kind: 'cpu',      x: 345, y: 205, w: 168, h: 152, directTo: 'imc',     baseTemp: 40, tdpMax: 125 },
    ram:       { id: 'ram',       name: 'DDR5 RAM & IMC',        kind: 'ram',       x: 595, y: 205, w: 122, h: 176, directTo: 'cpu',     baseTemp: 35, tdpMax: 18 },
    nvme:      { id: 'nvme',      name: 'NVMe M.2 SSD (PCIe x4)',kind: 'nvme',      x: 345, y: 332, w: 174, h: 42,  directTo: 'cpu',     baseTemp: 38, tdpMax: 9 },
    gpu:       { id: 'gpu',       name: 'GPU & GDDR6 VRAM (x16)',kind: 'gpu',       x: 280, y: 452, w: 288, h: 104, directTo: 'cpu',     baseTemp: 41, tdpMax: 160 },
    chipset:   { id: 'chipset',   name: 'Chipset / PCH (DMI x8)',kind: 'chipset',   x: 705, y: 432, w: 112, h: 100, directTo: 'cpu',     baseTemp: 39, tdpMax: 14 },
    atx24:     { id: 'atx24',     name: 'ATX 24-Pin Ana Güç',    kind: 'power',     x: 882, y: 245, w: 40,  h: 132, directTo: 'vrm',     baseTemp: 30, tdpMax: 8 },
    sata:      { id: 'sata',      name: 'SATA Depolama Havuzu',  kind: 'sata',      x: 868, y: 468, w: 68,  h: 72,  directTo: 'chipset', baseTemp: 33, tdpMax: 6 },
    nic:       { id: 'nic',       name: 'Ethernet NIC (RJ45)',   kind: 'nic',       x: 76,  y: 286, w: 74,  h: 66,  directTo: 'chipset', baseTemp: 34, tdpMax: 5 },
    usb:       { id: 'usb',       name: 'USB 3.2 Kontrolcü',     kind: 'usb',       x: 76,  y: 184, w: 74,  h: 66,  directTo: 'chipset', baseTemp: 32, tdpMax: 5 },
    uefi:      { id: 'uefi',      name: 'UEFI / BIOS SPI Flash', kind: 'uefi',      x: 560, y: 526, w: 54,  h: 36,  directTo: 'chipset', baseTemp: 32, tdpMax: 1 },
    cmos:      { id: 'cmos',      name: 'CMOS CR2032 Pil',       kind: 'cmos',      x: 562, y: 446, w: 42,  h: 42,  directTo: 'chipset', baseTemp: 28, tdpMax: 0.1 },
    tpm:       { id: 'tpm',       name: 'TPM 2.0 Güvenlik',      kind: 'tpm',       x: 626, y: 526, w: 44,  h: 34,  directTo: 'chipset', baseTemp: 31, tdpMax: 1 },
    sysFan1:   { id: 'sysFan1',   name: 'Kasa Fanı #1 (PWM)',    kind: 'fan',       x: 846, y: 92,  w: 66,  h: 66,  directTo: 'vrm',     baseTemp: 28, tdpMax: 4 },
    sysFan2:   { id: 'sysFan2',   name: 'Kasa Fanı #2 (PWM)',    kind: 'fan',       x: 92,  y: 528, w: 66,  h: 66,  directTo: 'vrm',     baseTemp: 28, tdpMax: 4 }
  });

  // Physical Hardware Bus Links (used for trace rendering + bandwidth/latency simulation)
  GND.HARDWARE_BUSES = Object.freeze([
    { id: 'bus_vrm_cpu',    from: 'vrm',     to: 'cpu',     label: 'VRM Core Rail (1.2V)',  maxGBs: 0,    latencyNs: 0,    isPower: true,  points: [[345,92],[345,129]] },
    { id: 'bus_cpu_ram',    from: 'cpu',     to: 'ram',     label: 'IMC DDR5 Kanal',        maxGBs: 64.0, latencyNs: 68,   isPower: false, points: [[429,205],[534,205]] },
    { id: 'bus_cpu_nvme',   from: 'cpu',     to: 'nvme',    label: 'CPU PCIe 4.0 x4 NVMe',  maxGBs: 7.4,  latencyNs: 180,  isPower: false, points: [[345,281],[345,311]] },
    { id: 'bus_cpu_gpu',    from: 'cpu',     to: 'gpu',     label: 'CPU PCIe 4.0 x16 GPU',  maxGBs: 31.5, latencyNs: 140,  isPower: false, points: [[280,281],[280,400]] },
    { id: 'bus_cpu_pch',    from: 'cpu',     to: 'chipset', label: 'DMI 4.0 x8 (CPU-PCH)',  maxGBs: 16.0, latencyNs: 210,  isPower: false, points: [[429,255],[490,255],[490,390],[705,390],[705,382]] },
    { id: 'bus_nic_pch',    from: 'nic',     to: 'chipset', label: 'PCIe x1 -> PCH (NIC)',  maxGBs: 1.25, latencyNs: 420,  isPower: false, points: [[113,286],[198,286],[198,370],[649,370],[649,432]] },
    { id: 'bus_usb_pch',    from: 'usb',     to: 'chipset', label: 'xHCI -> PCH (USB)',     maxGBs: 1.25, latencyNs: 460,  isPower: false, points: [[113,184],[182,184],[182,356],[672,356],[672,382]] },
    { id: 'bus_pch_sata',   from: 'chipset', to: 'sata',    label: 'SATA III (6 Gbps)',     maxGBs: 0.6,  latencyNs: 650,  isPower: false, points: [[761,458],[834,458]] },
    { id: 'bus_pch_uefi',   from: 'chipset', to: 'uefi',    label: 'SPI / LPC (UEFI/TPM)',  maxGBs: 0.08, latencyNs: 1200, isPower: false, points: [[649,482],[626,482],[626,509],[587,526]] }
  ]);

  // Gameplay Data Routing Paths across the Motherboard (preserving snappy Reverse-TD multi-lane routing)
  GND.ROUTE_TEMPLATES = Object.freeze({
    // Path 0: Ethernet NIC -> Chipset/PCH -> DMI Bus -> RAM/IMC -> CPU Core
    nic_to_cpu: {
      id: 'nic_to_cpu',
      name: 'NIC → PCH → DMI → CPU',
      entryComp: 'nic',
      targetComp: 'cpu',
      busId: 'bus_nic_pch',
      points: [
        { x: 112, y: 286 },
        { x: 196, y: 286 },
        { x: 196, y: 374 },
        { x: 520, y: 374 },
        { x: 705, y: 432 },
        { x: 705, y: 332 },
        { x: 595, y: 245 },
        { x: 472, y: 205 },
        { x: 345, y: 205 }
      ]
    },
    // Path 1: USB Controller -> Chipset/PCH -> NVMe Bus -> CPU Core
    usb_to_nvme: {
      id: 'usb_to_nvme',
      name: 'USB → PCH → NVMe → CPU',
      entryComp: 'usb',
      targetComp: 'cpu',
      busId: 'bus_usb_pch',
      points: [
        { x: 112, y: 184 },
        { x: 178, y: 184 },
        { x: 178, y: 356 },
        { x: 486, y: 356 },
        { x: 486, y: 332 },
        { x: 345, y: 332 },
        { x: 345, y: 205 }
      ]
    },
    // Path 2: Direct PCIe DMA (GPU/VRAM Bus -> CPU Core)
    pcie_dma_to_cpu: {
      id: 'pcie_dma_to_cpu',
      name: 'PCIe DMA → GPU → CPU',
      entryComp: 'nic',
      targetComp: 'cpu',
      busId: 'bus_cpu_gpu',
      points: [
        { x: 112, y: 286 },
        { x: 148, y: 452 },
        { x: 280, y: 452 },
        { x: 280, y: 332 },
        { x: 280, y: 235 },
        { x: 345, y: 205 }
      ]
    },
    // Path 3: Chipset -> SATA/UEFI -> RAM -> CPU (Server/Enterprise dual-wing)
    sata_to_ram: {
      id: 'sata_to_ram',
      name: 'NIC → UEFI/SATA → RAM → CPU',
      entryComp: 'nic',
      targetComp: 'cpu',
      busId: 'bus_pch_sata',
      points: [
        { x: 112, y: 286 },
        { x: 196, y: 374 },
        { x: 560, y: 526 },
        { x: 705, y: 482 },
        { x: 785, y: 468 },
        { x: 785, y: 205 },
        { x: 595, y: 205 },
        { x: 345, y: 205 }
      ]
    }
  });

  // 8 Distinct OS Architecture Worlds (original trademark-safe names inspired by real systems)
  GND.OS_WORLDS = Object.freeze({
    wincore: {
      id: 'wincore',
      name: 'WinCore NT 11',
      inspiredBy: 'Windows NT Masaüstü Mimarisi',
      pcbTint: '#112520',
      traceColor: '#2ea889',
      accent: '#38bdf8',
      cores: 8,
      ramTotalMB: 16384,
      baseClockGHz: 3.8,
      vCoreNominal: 1.22,
      tAmbient: 25,
      tThrottle: 86,
      tCritical: 100,
      thermalCap: 38,     // J/K effective heatsink thermal mass
      thermalResBase: 0.42, // K/W at max airflow
      fanMaxRPM: 2400,
      cpuQuotaStrength: 0.45,
      sandboxIsolation: 0.45,
      signatureStrictness: 0.65,
      recoverySpeed: 0.55,
      permissionModel: 'NTFS ACL + UAC Yetki Yükseltme',
      schedulerPolicy: 'Dinamik Öncelikli Çok Seviyeli Kuyruk',
      traits: 'Geniş kullanıcı servisleri; UAC ve bellek bütünlüğü aktif, ancak çok sayıda arka plan işlemi analiz yükü oluşturur.',
      services: [
        { name: 'ntoskrnl.sys', ring: 0, cpu: 6, ram: 420, critical: true,  signed: true },
        { name: 'lsass.exe',    ring: 3, cpu: 4, ram: 180, critical: true,  signed: true },
        { name: 'svchost.net',  ring: 3, cpu: 5, ram: 260, critical: true,  signed: true },
        { name: 'explorer.exe', ring: 3, cpu: 7, ram: 520, critical: false, signed: true },
        { name: 'searchd.exe',  ring: 3, cpu: 4, ram: 310, critical: false, signed: true }
      ]
    },
    linkernel: {
      id: 'linkernel',
      name: 'LinKernel POSIX',
      inspiredBy: 'Linux Çekirdek & POSIX Mimarisi',
      pcbTint: '#101d2c',
      traceColor: '#3696b8',
      accent: '#22d3ee',
      cores: 8,
      ramTotalMB: 16384,
      baseClockGHz: 4.0,
      vCoreNominal: 1.18,
      tAmbient: 24,
      tThrottle: 88,
      tCritical: 100,
      thermalCap: 42,
      thermalResBase: 0.39,
      fanMaxRPM: 2600,
      cpuQuotaStrength: 0.78, // Strong cgroups v2 throttling
      sandboxIsolation: 0.72, // Namespaces & seccomp
      signatureStrictness: 0.50,
      recoverySpeed: 0.72,
      permissionModel: 'POSIX rwx + Capabilities + MAC (AppArmor/SELinux)',
      schedulerPolicy: 'CFS / EEVDF Adil Zamanlayıcı + cgroups v2',
      traits: 'Çok düşük işletim sistemi yükü, agresif cgroups kaynak kısıtlaması ve sıkı namespace izolasyonu.',
      services: [
        { name: 'systemd',      ring: 0, cpu: 3, ram: 140, critical: true,  signed: true },
        { name: 'sshd',         ring: 3, cpu: 2, ram: 90,  critical: true,  signed: true },
        { name: 'journald',     ring: 3, cpu: 3, ram: 160, critical: true,  signed: true },
        { name: 'postgres-svc', ring: 3, cpu: 6, ram: 640, critical: true,  signed: true },
        { name: 'nginx-worker', ring: 3, cpu: 4, ram: 210, critical: false, signed: true }
      ]
    },
    droidos: {
      id: 'droidos',
      name: 'DroidOS SE',
      inspiredBy: 'Android Mobil SoC & SELinux Mimarisi',
      pcbTint: '#172318',
      traceColor: '#4da85c',
      accent: '#4ade80',
      cores: 8,
      ramTotalMB: 6144,
      baseClockGHz: 2.2,
      vCoreNominal: 0.96,
      tAmbient: 27,
      tThrottle: 72,   // Tight mobile thermal budget!
      tCritical: 88,
      thermalCap: 22,  // Small passive/thin thermal mass
      thermalResBase: 0.58,
      fanMaxRPM: 1200, // Compact cooling
      cpuQuotaStrength: 0.65,
      sandboxIsolation: 0.85, // Per-app UID + SELinux enforcing
      signatureStrictness: 0.78,
      recoverySpeed: 0.60,
      permissionModel: 'Uygulama Başına UID İzolasyonu + SELinux Enforcing',
      schedulerPolicy: 'EAS Enerji Farkındalıklı Zamanlayıcı',
      traits: 'Sıkı uygulama kum havuzu ama dar termal ve bellek bütçesi. Isı hızla kısıtlamayı tetikler.',
      services: [
        { name: 'zygote64',      ring: 0, cpu: 4, ram: 280, critical: true,  signed: true },
        { name: 'system_server', ring: 3, cpu: 6, ram: 440, critical: true,  signed: true },
        { name: 'surfaceflinger',ring: 3, cpu: 5, ram: 220, critical: true,  signed: true },
        { name: 'ril-daemon',    ring: 3, cpu: 3, ram: 110, critical: true,  signed: true },
        { name: 'media.codec',   ring: 3, cpu: 4, ram: 190, critical: false, signed: true }
      ]
    },
    darwinx: {
      id: 'darwinx',
      name: 'DarwinX Mach',
      inspiredBy: 'macOS / Mach-BSD Birleşik Bellek Mimarisi',
      pcbTint: '#1c1d24',
      traceColor: '#8e99ad',
      accent: '#a78bfa',
      cores: 10,
      ramTotalMB: 24576,
      baseClockGHz: 3.6,
      vCoreNominal: 1.05,
      tAmbient: 24,
      tThrottle: 85,
      tCritical: 98,
      thermalCap: 36,
      thermalResBase: 0.44,
      fanMaxRPM: 2200,
      cpuQuotaStrength: 0.62,
      sandboxIsolation: 0.80, // SIP + App Sandbox
      signatureStrictness: 0.90, // Notarization & Gatekeeper-like
      recoverySpeed: 0.68,
      permissionModel: 'SIP Sistem Bütünlüğü + Kod İmza Doğrulaması',
      schedulerPolicy: 'Mach QoS Öncelik Sınıflı Zamanlayıcı',
      traits: 'İmzasız yazılımları hızla tespit eder; yüksek birleşik bellek bant genişliği ve SIP koruması.',
      services: [
        { name: 'launchd',      ring: 0, cpu: 3, ram: 180, critical: true,  signed: true },
        { name: 'WindowServer', ring: 3, cpu: 6, ram: 480, critical: true,  signed: true },
        { name: 'securityd',    ring: 3, cpu: 4, ram: 190, critical: true,  signed: true },
        { name: 'mds_stores',   ring: 3, cpu: 4, ram: 310, critical: false, signed: true },
        { name: 'cloudd',       ring: 3, cpu: 3, ram: 210, critical: false, signed: true }
      ]
    },
    rackos: {
      id: 'rackos',
      name: 'RackOS Enterprise',
      inspiredBy: 'Kurumsal Sunucu & Veri Merkezi Mimarisi',
      pcbTint: '#111a2e',
      traceColor: '#4c7fd6',
      accent: '#60a5fa',
      cores: 16,
      ramTotalMB: 32768,
      baseClockGHz: 3.4,
      vCoreNominal: 1.16,
      tAmbient: 21,
      tThrottle: 84,
      tCritical: 96,
      thermalCap: 54,
      thermalResBase: 0.31,
      fanMaxRPM: 4200, // High-static-pressure server fans
      cpuQuotaStrength: 0.82,
      sandboxIsolation: 0.80,
      signatureStrictness: 0.76,
      recoverySpeed: 0.88, // Auto-failover & snapshot recovery
      permissionModel: 'RBAC + Zorunlu Erişim Kontrolü + Denetim Günlüğü',
      schedulerPolicy: 'NUMA Farkındalıklı Sunucu Zamanlayıcı',
      traits: 'Yüksek soğutma ve hızlı otomatik servis kurtarma; Honeypot tuzakları ve çift veri yolu.',
      services: [
        { name: 'kernel_numa',  ring: 0, cpu: 4, ram: 512, critical: true,  signed: true },
        { name: 'db_primary',   ring: 3, cpu: 9, ram: 2048,critical: true,  signed: true },
        { name: 'auth_vault',   ring: 3, cpu: 4, ram: 384, critical: true,  signed: true },
        { name: 'tls_gateway',  ring: 3, cpu: 6, ram: 512, critical: true,  signed: true },
        { name: 'backup_sync',  ring: 3, cpu: 3, ram: 420, critical: false, signed: true }
      ]
    },
    rtos_edge: {
      id: 'rtos_edge',
      name: 'RTOS-Edge IoT',
      inspiredBy: 'Gömülü Sistem & Endüstriyel IoT Mimarisi',
      pcbTint: '#1a2716',
      traceColor: '#7cb83c',
      accent: '#facc15',
      cores: 4,
      ramTotalMB: 2048,
      baseClockGHz: 1.6,
      vCoreNominal: 0.92,
      tAmbient: 28,
      tThrottle: 75,
      tCritical: 90,
      thermalCap: 16,
      thermalResBase: 0.68,
      fanMaxRPM: 900,
      cpuQuotaStrength: 0.40,
      sandboxIsolation: 0.35,
      signatureStrictness: 0.42,
      recoverySpeed: 0.75, // Hardware Watchdog reset
      permissionModel: 'Minimalist Gömülü Yetki + Watchdog Sıfırlama',
      schedulerPolicy: 'Sabit Öncelikli Gerçek Zamanlı (Preemptive RTOS)',
      traits: 'Düşük bellek ve zayıf imza kontrolü, ancak donanım Watchdog hızlı kurtarma sağlar.',
      services: [
        { name: 'rtos_sched',   ring: 0, cpu: 5, ram: 64,  critical: true,  signed: true },
        { name: 'plc_telemetry',ring: 3, cpu: 7, ram: 128, critical: true,  signed: true },
        { name: 'mqtt_broker',  ring: 3, cpu: 5, ram: 192, critical: true,  signed: true },
        { name: 'watchdog_d',   ring: 0, cpu: 2, ram: 48,  critical: true,  signed: true }
      ]
    },
    corpnet: {
      id: 'corpnet',
      name: 'CorpNet Domain',
      inspiredBy: 'Kurumsal Ağ & EDR Uç Nokta Mimarisi',
      pcbTint: '#1e1626',
      traceColor: '#9b6bc7',
      accent: '#f472b6',
      cores: 12,
      ramTotalMB: 24576,
      baseClockGHz: 3.7,
      vCoreNominal: 1.20,
      tAmbient: 23,
      tThrottle: 85,
      tCritical: 98,
      thermalCap: 44,
      thermalResBase: 0.37,
      fanMaxRPM: 2800,
      cpuQuotaStrength: 0.74,
      sandboxIsolation: 0.84,
      signatureStrictness: 0.86, // App Allowlist + EDR
      recoverySpeed: 0.78,
      permissionModel: 'Etki Alanı Kerberos + Uygulama İzin Listesi + EDR',
      schedulerPolicy: 'Kurumsal Güvenlik Kancalı Zamanlayıcı',
      traits: 'EDR telemetrisi, sıkı uygulama izin listesi ve anında yetki iptali politikaları.',
      services: [
        { name: 'domain_auth',  ring: 0, cpu: 5, ram: 340, critical: true,  signed: true },
        { name: 'edr_sensor',   ring: 0, cpu: 6, ram: 480, critical: true,  signed: true },
        { name: 'vpn_tunnel',   ring: 3, cpu: 4, ram: 220, critical: true,  signed: true },
        { name: 'erp_client',   ring: 3, cpu: 5, ram: 560, critical: true,  signed: true },
        { name: 'mail_sync',    ring: 3, cpu: 3, ram: 290, critical: false, signed: true }
      ]
    },
    cloud_hpc: {
      id: 'cloud_hpc',
      name: 'CloudHypervisor HPC',
      inspiredBy: 'Bulut Sanallaştırma & Yüksek Performanslı Hesaplama',
      pcbTint: '#0e1f26',
      traceColor: '#29b6c7',
      accent: '#00f0ff',
      cores: 16,
      ramTotalMB: 65536,
      baseClockGHz: 4.2,
      vCoreNominal: 1.25,
      tAmbient: 20,
      tThrottle: 88,
      tCritical: 100,
      thermalCap: 60,
      thermalResBase: 0.28,
      fanMaxRPM: 4600,
      cpuQuotaStrength: 0.88,
      sandboxIsolation: 0.90, // Hardware VT-x / IOMMU
      signatureStrictness: 0.84,
      recoverySpeed: 0.85,
      permissionModel: 'Hypervisor Ring -1 + IOMMU Bellek İzolasyonu',
      schedulerPolicy: 'vCPU Kredi Zamanlayıcı + PCIe SR-IOV',
      traits: 'En yüksek güç ve soğutma kapasitesi; IOMMU donanım izolasyonu, çift PCIe yüksek hızlı veri yolu.',
      services: [
        { name: 'hypervisor_k', ring: 0, cpu: 5, ram: 1024,critical: true,  signed: true },
        { name: 'vm_orch_api',  ring: 3, cpu: 7, ram: 1536,critical: true,  signed: true },
        { name: 'gpu_compute',  ring: 3, cpu: 8, ram: 2048,critical: true,  signed: true },
        { name: 'nvme_raid_d',  ring: 0, cpu: 4, ram: 512, critical: true,  signed: true },
        { name: 'telemetry_d',  ring: 3, cpu: 3, ram: 384, critical: false, signed: true }
      ]
    }
  });

  // 12 Authentic Synthetic Malware Behavior Models
  // Preserves Reverse-TD tactical synergy (Taunt/Tank, Fast Swarm, Disruptor/EMP, Booster Aura)
  // while giving every single malware class genuinely unique OS/physics/security behavior!
  GND.MALWARE_DEFS = Object.freeze({
    trojan: {
      id: 'trojan',
      name: 'Truva Atı',
      short: 'TRUVA',
      role: 'Yem / Kalkan (İmzalı Maske)',
      category: 'tank',
      cost: 25,
      resilience: 260,      // Execution resilience against termination
      busSpeed: 54,
      cpuLoad: 8,
      ramMB: 140,
      powerW: 9.5,
      ioWriteMBs: 12,
      entropy: 0.38,
      signatureRisk: 0.30,  // Low initial signature (masquerades as signed user app!)
      taunt: true,          // Draws security scanner attention first (Tank role from original!)
      fileless: false,
      ringTarget: 3,
      serviceDmg: 14,
      integrityDmg: 10,
      stabilityDmg: 8,
      color: '#00e5ff',
      desc: 'İmzalı sistem uygulaması gibi davranarak güvenlik tarayıcılarının dikkatini üzerine çeker ve arkadaki yazılımları korur.'
    },
    worm: {
      id: 'worm',
      name: 'Solucan',
      short: 'SOLUCAN',
      role: 'Hızlı Yayılım / Çoğalma',
      category: 'fast',
      cost: 20,
      resilience: 62,
      busSpeed: 108,
      cpuLoad: 6,
      ramMB: 72,
      powerW: 6.0,
      ioWriteMBs: 18,
      entropy: 0.58,
      signatureRisk: 0.62,
      taunt: false,
      fileless: false,
      canReplicate: true,   // Spawns a lightweight child replica at midpoint if unthrottled!
      ringTarget: 3,
      serviceDmg: 22,
      integrityDmg: 12,
      stabilityDmg: 6,
      color: '#00ff88',
      desc: 'Ağ ve PCIe veri yollarından yüksek hızla ilerler; kısıtlanmazsa orta noktada küçük bir kopya sürecini tetikler.'
    },
    rootkit: {
      id: 'rootkit',
      name: 'Rootkit',
      short: 'ROOTKIT',
      role: 'Çekirdek Kancası (Tarayıcı Körleştir)',
      category: 'disruptor',
      cost: 36,
      resilience: 125,
      busSpeed: 68,
      cpuLoad: 11,
      ramMB: 110,
      powerW: 11.0,
      ioWriteMBs: 8,
      entropy: 0.72,
      signatureRisk: 0.25,  // Stealthy kernel hook
      taunt: false,
      fileless: false,
      ringTarget: 0,
      disruptRange: 148,
      disruptDur: 3.4,
      disruptInterval: 4.2,
      stealthAura: 115,     // Masks nearby malware signature detection by 40%
      serviceDmg: 12,
      integrityDmg: 10,
      stabilityDmg: 20,
      color: '#ffaa00',
      desc: 'Ring-0 kancasıyla yakındaki güvenlik sensörlerini geçici olarak körleştirir ve yanındaki zararlıların imza görünürlüğünü azaltır.'
    },
    botnet: {
      id: 'botnet',
      name: 'Botnet Rölesi',
      short: 'BOTNET',
      role: '+%55 Veri Yolu Hızı / Kısıtlama Kırıcı',
      category: 'support',
      cost: 30,
      resilience: 118,
      busSpeed: 74,
      cpuLoad: 9,
      ramMB: 130,
      powerW: 10.5,
      ioWriteMBs: 10,
      entropy: 0.54,
      signatureRisk: 0.55,
      taunt: false,
      fileless: false,
      ringTarget: 3,
      auraRange: 120,
      speedBoost: 1.55,     // Counters cgroups throttling & speeds nearby processes!
      serviceDmg: 10,
      integrityDmg: 6,
      stabilityDmg: 10,
      color: '#ff2ec4',
      desc: 'Yakındaki işlemlerin zamanlayıcı önceliğini yükselterek hızlarını +%55 artırır ve cgroups yavaşlatmasını kırar.'
    },
    ransomware: {
      id: 'ransomware',
      name: 'Fidye Yazılımı',
      short: 'FİDYE',
      role: 'VFS Şifreleme (Yüksek Veri Hasarı)',
      category: 'impact',
      cost: 34,
      resilience: 110,
      busSpeed: 64,
      cpuLoad: 16,
      ramMB: 210,
      powerW: 16.5,
      ioWriteMBs: 165,      // Massive disk write & entropy spike!
      entropy: 0.96,
      signatureRisk: 0.80,
      taunt: false,
      fileless: false,
      ringTarget: 3,
      encryptsVfs: true,
      serviceDmg: 10,
      integrityDmg: 34,
      stabilityDmg: 8,
      color: '#ff4757',
      desc: 'NVMe/SATA sanal dosya sistemini yüksek entropiyle şifreler; veri bütünlüğünü sert düşürür ancak davranış analizine yakalanma riski yüksektir.'
    },
    spyware: {
      id: 'spyware',
      name: 'Casus Yazılım',
      short: 'CASUS',
      role: 'Gizli Sızma / Enerji Geri Kazanımı',
      category: 'stealth',
      cost: 22,
      resilience: 82,
      busSpeed: 84,
      cpuLoad: 4,
      ramMB: 64,
      powerW: 4.0,
      ioWriteMBs: 5,
      entropy: 0.32,
      signatureRisk: 0.22,
      taunt: false,
      fileless: false,
      ringTarget: 3,
      exfilEnergyRate: 3.4, // Generates attacker budget while alive!
      serviceDmg: 8,
      integrityDmg: 14,
      stabilityDmg: 4,
      color: '#a78bfa',
      desc: 'Düşük güç ve düşük imza profiliyle sanal kimlik/telemetri sızdırarak operasyon boyunca ek hesaplama bütçesi üretir.'
    },
    virus: {
      id: 'virus',
      name: 'Virüs',
      short: 'VİRÜS',
      role: 'Süreç Bulaştırıcı / Konak Çoğalma',
      category: 'impact',
      cost: 26,
      resilience: 105,
      busSpeed: 76,
      cpuLoad: 10,
      ramMB: 96,
      powerW: 8.5,
      ioWriteMBs: 42,
      entropy: 0.64,
      signatureRisk: 0.66,
      taunt: false,
      fileless: false,
      ringTarget: 3,
      infectsService: true, // Corrupts legitimate OS process on arrival or transit
      serviceDmg: 18,
      integrityDmg: 18,
      stabilityDmg: 10,
      color: '#84cc16',
      desc: 'Çalışan normal işletim sistemi dosyalarına ve süreçlerine eklenerek konak yürütme döngülerini bozar.'
    },
    cryptojacker: {
      id: 'cryptojacker',
      name: 'Cryptojacker',
      short: 'MİNER',
      role: 'Termal / Güç Baskısı (VRM Yükü)',
      category: 'thermal',
      cost: 32,
      resilience: 155,
      busSpeed: 58,
      cpuLoad: 28,
      ramMB: 260,
      powerW: 36.0,         // Huge P = V*I spike -> raises CPU/VRM temp -> thermal throttling!
      ioWriteMBs: 4,
      entropy: 0.62,
      signatureRisk: 0.58,
      taunt: false,
      fileless: false,
      ringTarget: 3,
      thermalSpike: true,
      serviceDmg: 12,
      integrityDmg: 4,
      stabilityDmg: 22,
      color: '#f97316',
      desc: 'CPU/GPU çekirdeklerini ve VRM fazlarını aşırı güç tüketimine (P=V×I) zorlayarak termal kısıtlama başlatır ve savunma analizini yavaşlatır.'
    },
    adware: {
      id: 'adware',
      name: 'Reklam Yazılımı',
      short: 'ADWARE',
      role: 'Kuyruk Gürültüsü / Yanlış Pozitif',
      category: 'swarm',
      cost: 15,
      resilience: 54,
      busSpeed: 88,
      cpuLoad: 7,
      ramMB: 120,
      powerW: 6.5,
      ioWriteMBs: 15,
      entropy: 0.44,
      signatureRisk: 0.72,
      taunt: false,
      fileless: false,
      ringTarget: 3,
      queueNoise: true,     // Clogs AV/EDR analysis queues & raises false-positive pressure
      serviceDmg: 10,
      integrityDmg: 4,
      stabilityDmg: 8,
      color: '#eab308',
      desc: 'Düşük maliyetli kullanıcı alanı gürültüsü üreterek güvenlik tarama kuyruklarını meşgul eder ve yanlış pozitif riskini artırır.'
    },
    fileless: {
      id: 'fileless',
      name: 'Dosyasız Zararlı',
      short: 'DOSYASIZ',
      role: 'Saf RAM Süreci (Disk AV Kör)',
      category: 'stealth',
      cost: 30,
      resilience: 88,
      busSpeed: 94,
      cpuLoad: 9,
      ramMB: 190,
      powerW: 8.0,
      ioWriteMBs: 0,        // Zero disk footprint! Invisible to disk-only AV & FIM!
      entropy: 0.70,
      signatureRisk: 0.15,
      taunt: false,
      fileless: true,
      ringTarget: 3,
      serviceDmg: 20,
      integrityDmg: 14,
      stabilityDmg: 16,
      color: '#38bdf8',
      desc: 'Diske hiç yazmadan yalnızca RAM sayfalarında çalışır; dosya tabanlı AV ve bütünlük taramalarını atlar, yalnızca Bellek Koruması ve EDR tarafından görülür.'
    },
    wiper: {
      id: 'wiper',
      name: 'Wiper',
      short: 'WIPER',
      role: 'Kritik Sistem / Önyükleme Silici',
      category: 'impact',
      cost: 40,
      resilience: 135,
      busSpeed: 56,
      cpuLoad: 18,
      ramMB: 180,
      powerW: 18.0,
      ioWriteMBs: 210,
      entropy: 0.92,
      signatureRisk: 0.92,
      taunt: false,
      fileless: false,
      ringTarget: 0,
      serviceDmg: 28,
      integrityDmg: 36,
      stabilityDmg: 24,
      color: '#f43f5e',
      desc: 'Yüksek imza riski taşır ancak çekirdek veya depolamaya ulaştığında kritik servisleri ve veri bütünlüğünü ağır biçimde tahrip eder.'
    },
    logic_bomb: {
      id: 'logic_bomb',
      name: 'Mantık Bombası',
      short: 'BOMBA',
      role: 'Koşullu Tetik / Çökme Şok Dalgası',
      category: 'disruptor',
      cost: 34,
      resilience: 108,
      busSpeed: 70,
      cpuLoad: 5,
      ramMB: 88,
      powerW: 5.5,
      ioWriteMBs: 4,
      entropy: 0.35,
      signatureRisk: 0.20,  // Dormant low profile until detonation!
      taunt: false,
      fileless: false,
      ringTarget: 3,
      detonateOnDeath: true,
      detonateDelay: 6.5,
      disruptRange: 165,
      disruptDur: 4.0,
      serviceDmg: 18,
      integrityDmg: 16,
      stabilityDmg: 22,
      color: '#f59e0b',
      desc: 'Başlangıçta sessiz kalır; zamanlayıcı dolduğunda veya sonlandırıldığında çevredeki tüm güvenlik kancalarını 4 saniye kilitleyen şok dalgası tetikler.'
    }
  });

  // White-Hat Security Mechanisms (Rendered as Software Overlay Gates / Kernel Hooks, NEVER fake chips!)
  GND.DEFENSE_DEFS = Object.freeze({
    av_sig: {
      id: 'av_sig',
      name: 'İmza Tabanlı AV',
      short: 'AV-SIG',
      desc: 'Hızlı imza doğrulama; dosya tabanlı tehditleri seri sonlandırır. Dosyasız RAM tehditlerini göremez.',
      color: '#ff3b5c',
      layer: 'software_hook',
      range: 138,
      scanInterval: 0.48,
      terminatePower: 17,
      cpuCost: 5.5,
      ramCost: 180,
      powerW: 4.2,
      seesFileless: false,
      deployCost: 30,
      policyCode: 'if (!proc.fileless && proc.signatureScore >= policy.sigThreshold) terminate(proc);'
    },
    firewall_ips: {
      id: 'firewall_ips',
      name: 'Güvenlik Duvarı & IPS',
      short: 'FW/IPS',
      desc: 'Ağ ve veri yolu paketlerini alan etkisiyle filtreler; toplu Solucan ve Adware akınlarına karşı etkilidir.',
      color: '#ff8c42',
      layer: 'bus_filter',
      range: 148,
      scanInterval: 1.65,
      terminatePower: 38,
      splashRadius: 68,
      packetSpeed: 290,
      cpuCost: 6.5,
      ramCost: 220,
      powerW: 5.0,
      seesFileless: true,
      deployCost: 40,
      policyCode: 'if (packet.rate > policy.maxPPS || packet.anomaly) dropBurst(busSegment, radius=68);'
    },
    cgroups_quota: {
      id: 'cgroups_quota',
      name: 'Kaynak Kotası (cgroups)',
      short: 'QUOTA',
      desc: 'Şüpheli işlemlerin CPU/veri yolu kotasını %50 kısıtlar ve hafif baskı uygular. Botnet Rölesi bu etkiyi kırabilir.',
      color: '#38bdf8',
      layer: 'kernel_policy',
      range: 142,
      scanInterval: 0.30,
      terminatePower: 4.5,
      slowFactor: 0.48,
      slowDuration: 1.1,
      cpuCost: 3.5,
      ramCost: 95,
      powerW: 2.6,
      seesFileless: true,
      deployCost: 25,
      policyCode: 'if (proc.cpuLoad > policy.quotaCap) setCgroupThrottle(proc.pid, 0.48);'
    },
    edr_heuristic: {
      id: 'edr_heuristic',
      name: 'EDR Davranış Analizi',
      short: 'EDR',
      desc: 'Uzun menzilli derin davranış telemetrisi; Dosyasız ve Rootkit tehditlerini tespit edip yüksek güçle karantinaya alır.',
      color: '#a855f7',
      layer: 'kernel_telemetry',
      range: 225,
      scanInterval: 2.20,
      lockTime: 0.72,       // Telegraphed lock-on scan line (from original Sniper mechanic!)
      terminatePower: 68,
      cpuCost: 9.0,
      ramCost: 340,
      powerW: 7.4,
      seesFileless: true,
      seesStealth: true,
      deployCost: 50,
      policyCode: 'if (edr.behaviorRisk(proc) > 0.65) { lockTelemetry(proc); quarantine(proc.pid); }'
    },
    mem_guard: {
      id: 'mem_guard',
      name: 'Bellek Koruması (DEP/ASLR)',
      short: 'MEMGRD',
      desc: 'RAM sayfalarını izole eder; Dosyasız zararlılara ve Ring-0 kancalarına 2x etkinlik sağlar.',
      color: '#10b981',
      layer: 'memory_guard',
      range: 145,
      scanInterval: 0.62,
      terminatePower: 22,
      filelessBonus: 2.1,
      cpuCost: 5.0,
      ramCost: 160,
      powerW: 4.0,
      seesFileless: true,
      seesStealth: true,
      deployCost: 38,
      policyCode: 'if (proc.fileless || proc.ringTarget === 0) revokeMemExec(proc.pages);'
    },
    honeypot: {
      id: 'honeypot',
      name: 'Honeypot & İzin Listesi',
      short: 'HNYPT',
      desc: 'Sahte hedef servisi sunarak zararlıları oyalar, kimliklerini açığa çıkarır ve savunma bütçesi kazandırır.',
      color: '#eab308',
      layer: 'deception_layer',
      range: 132,
      scanInterval: 0.90,
      terminatePower: 11,
      exposeBonus: 0.35,
      slowFactor: 0.65,
      slowDuration: 1.4,
      cpuCost: 3.0,
      ramCost: 140,
      powerW: 2.2,
      seesFileless: true,
      seesStealth: true,
      deployCost: 32,
      policyCode: 'if (proc.touchesDecoy(honeypotVfs)) { exposeSignature(proc); alertSOC(proc.pid); }'
    }
  });

  // Campaign Missions (8 Progressive OS Worlds + Tutorial + Endless + Free Lab)
  // First 5 preserve the exact pacing & learning curve of original Sabotajcı Reverse TD while deepening into real OS architecture!
  GND.MISSIONS = Object.freeze([
    {
      id: 'm1_first_infiltration',
      index: 0,
      code: 'OP-01',
      name: 'BÖLÜM 1: İLK SIZMA (WinCore NT)',
      osId: 'wincore',
      difficulty: 1,
      startBudget: 130,
      reserveBudget: 95,
      reserveRate: 6.0,
      targetMetric: 'integrity_or_service',
      winThreshold: 35,     // Drop System Health (weighted integrity+service+stability) to <= 0 (or target score)
      systemIntegrityPool: 100,
      routes: ['nic_to_cpu'],
      defaultDeck: ['trojan', 'worm', 'rootkit', 'botnet'],
      unlockedMalware: ['trojan', 'worm', 'rootkit', 'botnet'],
      defenses: [
        { type: 'av_sig', x: 295, y: 374, anchor: 'bus_nic_pch' },
        { type: 'av_sig', x: 645, y: 382, anchor: 'chipset' },
        { type: 'av_sig', x: 515, y: 222, anchor: 'ram' }
      ],
      brief: 'WinCore NT iş istasyonunda standart imza tabanlı AV çalışıyor. Truva Atı ile tarayıcıları oyala, Solucan ve Botnet kombinasyonuyla çekirdek bütünlüğünü aş.'
    },
    {
      id: 'm2_crossfire_firewall',
      index: 1,
      code: 'OP-02',
      name: 'BÖLÜM 2: ÇAPRAZ FİLTRE (LinKernel POSIX)',
      osId: 'linkernel',
      difficulty: 2,
      startBudget: 155,
      reserveBudget: 115,
      reserveRate: 6.4,
      systemIntegrityPool: 135,
      routes: ['nic_to_cpu'],
      defaultDeck: ['trojan', 'worm', 'rootkit', 'botnet', 'ransomware', 'spyware'],
      unlockedMalware: ['trojan', 'worm', 'rootkit', 'botnet', 'ransomware', 'spyware'],
      defenses: [
        { type: 'av_sig',       x: 245, y: 374, anchor: 'bus_nic_pch' },
        { type: 'firewall_ips', x: 525, y: 374, anchor: 'bus_nic_pch' },
        { type: 'av_sig',       x: 682, y: 332, anchor: 'chipset' },
        { type: 'firewall_ips', x: 518, y: 215, anchor: 'ram' }
      ],
      brief: 'LinKernel sisteminde alan etkili Güvenlik Duvarı & IPS aktif. Birimleri üst üste yığma; Casus Yazılım ile bütçe topla ve Fidye Yazılımı ile veri bütünlüğünü hedefle.'
    },
    {
      id: 'm3_throttled_bus',
      index: 2,
      code: 'OP-03',
      name: 'BÖLÜM 3: KISITLI VERİ YOLU (DroidOS SE)',
      osId: 'droidos',
      difficulty: 2,
      startBudget: 175,
      reserveBudget: 130,
      reserveRate: 6.8,
      systemIntegrityPool: 160,
      routes: ['usb_to_nvme'],
      defaultDeck: ['trojan', 'worm', 'botnet', 'cryptojacker', 'adware', 'virus'],
      unlockedMalware: ['trojan', 'worm', 'rootkit', 'botnet', 'ransomware', 'spyware', 'virus', 'cryptojacker', 'adware'],
      defenses: [
        { type: 'cgroups_quota', x: 225, y: 356, anchor: 'bus_usb_pch' },
        { type: 'av_sig',        x: 345, y: 356, anchor: 'nvme' },
        { type: 'cgroups_quota', x: 472, y: 338, anchor: 'nvme' },
        { type: 'av_sig',        x: 395, y: 268, anchor: 'cpu' },
        { type: 'firewall_ips',  x: 288, y: 248, anchor: 'cpu' }
      ],
      brief: 'DroidOS SE dar termal bütçeye ve sıkı cgroups kısıtlamasına sahip. Botnet Rölesi yavaşlatmayı kırar; Cryptojacker ise termal kısıtlama başlatarak savunmayı zorlar.'
    },
    {
      id: 'm4_edr_perimeter',
      index: 3,
      code: 'OP-04',
      name: 'BÖLÜM 4: EDR KİLİDİ (DarwinX Mach)',
      osId: 'darwinx',
      difficulty: 3,
      startBudget: 200,
      reserveBudget: 145,
      reserveRate: 7.2,
      systemIntegrityPool: 190,
      routes: ['nic_to_cpu', 'usb_to_nvme'],
      defaultDeck: ['trojan', 'fileless', 'rootkit', 'botnet', 'logic_bomb', 'ransomware'],
      unlockedMalware: ['trojan', 'worm', 'rootkit', 'botnet', 'ransomware', 'spyware', 'virus', 'cryptojacker', 'adware', 'fileless', 'logic_bomb'],
      defenses: [
        { type: 'edr_heuristic', x: 248, y: 278, anchor: 'bus_nic_pch' },
        { type: 'cgroups_quota', x: 465, y: 365, anchor: 'nvme' },
        { type: 'firewall_ips',  x: 655, y: 382, anchor: 'chipset' },
        { type: 'av_sig',        x: 560, y: 235, anchor: 'ram' },
        { type: 'edr_heuristic', x: 445, y: 158, anchor: 'cpu' }
      ],
      brief: 'DarwinX Mach sıkı imza kontrolü ve uzun menzilli EDR kilidi kullanır. Dosyasız Zararlı ile disk AV tarayıcılarını aş, Override kesmesiyle EDR kilidini boz!'
    },
    {
      id: 'm5_datacenter_siege',
      index: 4,
      code: 'OP-05',
      name: 'BÖLÜM 5: ÇİFT VERİ YOLU (RackOS Enterprise)',
      osId: 'rackos',
      difficulty: 4,
      startBudget: 235,
      reserveBudget: 185,
      reserveRate: 7.8,
      systemIntegrityPool: 240,
      routes: ['nic_to_cpu', 'pcie_dma_to_cpu'],
      defaultDeck: ['trojan', 'fileless', 'rootkit', 'botnet', 'wiper', 'logic_bomb'],
      unlockedMalware: Object.keys(GND.MALWARE_DEFS),
      defenses: [
        { type: 'av_sig',        x: 205, y: 398, anchor: 'gpu' },
        { type: 'honeypot',      x: 345, y: 412, anchor: 'gpu' },
        { type: 'cgroups_quota', x: 525, y: 374, anchor: 'bus_nic_pch' },
        { type: 'firewall_ips',  x: 685, y: 365, anchor: 'chipset' },
        { type: 'mem_guard',     x: 540, y: 215, anchor: 'ram' },
        { type: 'edr_heuristic', x: 350, y: 278, anchor: 'nvme' },
        { type: 'av_sig',        x: 428, y: 162, anchor: 'cpu' }
      ],
      brief: 'RackOS Enterprise çift veri yolu, Honeypot ve otomatik servis kurtarmaya sahip. İki hattan eşzamanlı baskı kur ve Wiper/Mantık Bombası ile kurtarmayı aş.'
    },
    {
      id: 'm6_iot_grid',
      index: 5,
      code: 'OP-06',
      name: 'BÖLÜM 6: GÖMÜLÜ KONTROL (RTOS-Edge IoT)',
      osId: 'rtos_edge',
      difficulty: 3,
      startBudget: 160,
      reserveBudget: 120,
      reserveRate: 6.5,
      systemIntegrityPool: 165,
      routes: ['usb_to_nvme', 'nic_to_cpu'],
      defaultDeck: ['worm', 'adware', 'cryptojacker', 'virus', 'botnet', 'logic_bomb'],
      unlockedMalware: Object.keys(GND.MALWARE_DEFS),
      defenses: [
        { type: 'firewall_ips',  x: 265, y: 356, anchor: 'bus_usb_pch' },
        { type: 'honeypot',      x: 565, y: 374, anchor: 'chipset' },
        { type: 'cgroups_quota', x: 435, y: 315, anchor: 'nvme' },
        { type: 'av_sig',        x: 545, y: 235, anchor: 'ram' }
      ],
      brief: 'RTOS-Edge küçük bellek ve hızlı Watchdog kurtarmasına sahip. Solucan ve Cryptojacker ile kaynak kuyruğunu doldurup termal eşiği aş.'
    },
    {
      id: 'm7_corp_edr',
      index: 6,
      code: 'OP-07',
      name: 'BÖLÜM 7: KURUMSAL AĞ (CorpNet Domain)',
      osId: 'corpnet',
      difficulty: 4,
      startBudget: 245,
      reserveBudget: 195,
      reserveRate: 8.0,
      systemIntegrityPool: 255,
      routes: ['nic_to_cpu', 'sata_to_ram'],
      defaultDeck: ['trojan', 'spyware', 'rootkit', 'fileless', 'ransomware', 'wiper'],
      unlockedMalware: Object.keys(GND.MALWARE_DEFS),
      defenses: [
        { type: 'honeypot',      x: 255, y: 374, anchor: 'bus_nic_pch' },
        { type: 'edr_heuristic', x: 585, y: 465, anchor: 'uefi' },
        { type: 'firewall_ips',  x: 735, y: 385, anchor: 'chipset' },
        { type: 'mem_guard',     x: 660, y: 225, anchor: 'ram' },
        { type: 'cgroups_quota', x: 510, y: 205, anchor: 'ram' },
        { type: 'edr_heuristic', x: 410, y: 158, anchor: 'cpu' }
      ],
      brief: 'CorpNet Domain üzerinde uygulama izin listesi, Honeypot ve çift EDR sensörü aktif. Rootkit maskelemesi olmadan büyük birimler hızla karantinaya alınır.'
    },
    {
      id: 'm8_cloud_hpc',
      index: 7,
      code: 'OP-08',
      name: 'BÖLÜM 8: BULUT ÇEKİRDEĞİ (CloudHypervisor HPC)',
      osId: 'cloud_hpc',
      difficulty: 5,
      startBudget: 280,
      reserveBudget: 230,
      reserveRate: 8.8,
      systemIntegrityPool: 300,
      routes: ['nic_to_cpu', 'usb_to_nvme', 'pcie_dma_to_cpu'],
      defaultDeck: ['trojan', 'rootkit', 'botnet', 'cryptojacker', 'fileless', 'wiper'],
      unlockedMalware: Object.keys(GND.MALWARE_DEFS),
      defenses: [
        { type: 'firewall_ips',  x: 215, y: 415, anchor: 'gpu' },
        { type: 'mem_guard',     x: 295, y: 315, anchor: 'nvme' },
        { type: 'honeypot',      x: 475, y: 368, anchor: 'bus_nic_pch' },
        { type: 'cgroups_quota', x: 665, y: 385, anchor: 'chipset' },
        { type: 'edr_heuristic', x: 630, y: 255, anchor: 'ram' },
        { type: 'mem_guard',     x: 488, y: 205, anchor: 'ram' },
        { type: 'edr_heuristic', x: 350, y: 138, anchor: 'vrm' }
      ],
      brief: 'Final operasyonu: 3 eşzamanlı veri yolu, IOMMU Bellek Koruması ve tam donanımlı Beyaz Şapkalı Yapay Zekâ. Tüm sistemlerin senkronize koordinasyonu şart.'
    }
  ]);

  // Achievements Definition (stored locally & evaluated on real telemetry)
  GND.ACHIEVEMENTS = Object.freeze([
    { id: 'first_override',  name: 'İlk Yetki Aşımı',       desc: 'Override modunda ilk operasyonu tamamla.' },
    { id: 'thermal_cascade', name: 'Termal Kısıtlama',      desc: 'Bir sistemde termal kısıtlamayı (Throttling) tetikle.' },
    { id: 'stealth_ram',     name: 'Saf Bellek Sızması',    desc: 'Dosyasız Zararlı ile disk AV tarayıcılarını aşarak hedefe ulaş.' },
    { id: 'white_hat_win',   name: 'Beyaz Şapkalı Savunma', desc: 'Defense modunda bir saldırı dalgasını tam bütünlükle püskürt.' },
    { id: 'rule_architect',  name: 'Politika Mimarı',       desc: 'Yazılım Laboratuvarında özel bir güvenlik veya yazılım kuralı test et.' },
    { id: 'career_master',   name: 'Mimari Ustası',         desc: 'Kariyer modunda 5 farklı işletim sistemi dünyasını tamamla.' },
    { id: 'endless_survivor',name: 'Sonsuz Direnç',         desc: 'Sonsuz Mücadele modunda en az 5 dalgayı tamamla.' },
    { id: 'replay_analyst',  name: 'Adli Bilişim Analisti', desc: 'Operasyon sonrası tekrar oynatma zaman çizelgesini incele.' }
  ]);
})(window);
