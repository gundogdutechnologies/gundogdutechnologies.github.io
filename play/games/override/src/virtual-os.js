/**
 * GND Override — Living Isolated Virtual Operating System
 * Process Table, PID Manager, Ring 0/3 Separation, Priority Scheduler,
 * Virtual File System (VFS), Memory Page Allocator, Permissions, Services & Syslog
 * Gündoğdu Technologies (GND)
 */
(function (global) {
  'use strict';

  const GND = (global.GNDOverride = global.GNDOverride || {});

  const PROC_STATES = Object.freeze({
    NEW: 'NEW',
    READY: 'READY',
    RUNNING: 'RUNNING',
    BLOCKED: 'BLOCKED',
    ISOLATED: 'ISOLATED',
    QUARANTINED: 'QUARANTINED',
    TERMINATED: 'TERMINATED'
  });

  class VirtualOS {
    constructor(osWorld, rng) {
      this.osWorld = osWorld;
      this.rng = rng;
      this.reset(osWorld, rng);
    }

    reset(osWorld, rng) {
      this.osWorld = osWorld || this.osWorld;
      this.rng = rng || this.rng;
      this.bootState = 'RUNNING'; // BOOTING | RUNNING | RECOVERY | HALTED
      this.uptimeSec = 0;
      this.nextPid = 100;
      this.processes = [];
      this.quarantine = [];
      this.networkSockets = [];
      this.logs = [];
      this.maxLogs = 180;
      this.logSeq = 0;

      // Real System Health Metrics (derived strictly from VFS, Services, Stability!)
      this.serviceAvailability = 100;
      this.dataIntegrity = 100;
      this.systemStability = 100;

      // Scheduler & Memory telemetry
      this.cpuUsedPct = 0;
      this.cpuQueuedCount = 0;
      this.ramUsedMB = 0;
      this.ramTotalMB = this.osWorld.ramTotalMB;
      this.ramIsolatedMB = 0;
      this.defenseCpuRatio = 1.0;

      // Background living OS scheduler timers
      this._bgAppTimer = 1.4;
      this._auditTimer = 3.2;
      this._recoveryTimer = 0;

      this._initVFS();
      this._bootCoreServices();
      this._initSockets();

      this.log('system', 'INFO', 'OS_BOOT',
        `${this.osWorld.name} çekirdeği başlatıldı (${this.osWorld.cores} çekirdek, ${Math.round(this.ramTotalMB / 1024)} GB RAM)`,
        `Mimari: ${this.osWorld.inspiredBy} | Zamanlayıcı: ${this.osWorld.schedulerPolicy} | Yetki: ${this.osWorld.permissionModel}`
      );
    }

    _initVFS() {
      const isWin = this.osWorld.id === 'wincore' || this.osWorld.id === 'corpnet';
      const prefix = isWin ? 'C:\\System\\' : '/';
      const baseFiles = [
        { path: `${prefix}boot/uefi_loader.efi`, owner: 'SYSTEM', perms: 'r-x', sizeMB: 24, critical: true },
        { path: `${prefix}kernel/core_image.bin`, owner: 'SYSTEM', perms: 'r-x', sizeMB: 68, critical: true },
        { path: `${prefix}etc/auth_policy.cfg`, owner: 'SYSTEM', perms: 'rw-', sizeMB: 4, critical: true },
        { path: `${prefix}etc/firewall.rules`, owner: 'admin', perms: 'rw-', sizeMB: 2, critical: true },
        { path: `${prefix}var/db/primary_vault.dat`, owner: 'service', perms: 'rw-', sizeMB: 512, critical: true },
        { path: `${prefix}var/log/security.journal`, owner: 'service', perms: 'rw-', sizeMB: 48, critical: false },
        { path: `${prefix}home/operator/project_keys.dat`, owner: 'user', perms: 'rw-', sizeMB: 18, critical: true },
        { path: `${prefix}home/operator/reports.archive`, owner: 'user', perms: 'rw-', sizeMB: 96, critical: false },
        { path: `${prefix}tmp/cache_session.tmp`, owner: 'user', perms: 'rw-', sizeMB: 16, critical: false }
      ];
      this.vfs = baseFiles.map((f, idx) => ({
        id: `vfs_${idx}`,
        path: f.path,
        owner: f.owner,
        perms: f.perms,
        sizeMB: f.sizeMB,
        critical: f.critical,
        expectedHash: GND.fnv1aHash(`${this.osWorld.id}:${f.path}:clean`),
        currentHash: GND.fnv1aHash(`${this.osWorld.id}:${f.path}:clean`),
        encrypted: false,
        corrupted: false,
        integrity: 100,
        lastModifiedPid: 1
      }));
    }

    _bootCoreServices() {
      let svcPid = 1;
      for (const svc of this.osWorld.services) {
        this.processes.push({
          pid: svcPid++,
          name: svc.name,
          kind: 'service',
          state: PROC_STATES.RUNNING,
          ring: svc.ring,
          user: svc.ring === 0 ? 'SYSTEM' : 'service',
          priority: svc.ring === 0 ? 92 : 74,
          cpuDemand: svc.cpu,
          cpuAllocated: svc.cpu,
          ramMB: svc.ram,
          ioWriteMBs: 2.0,
          netMBs: 1.5,
          entropy: 0.18,
          signed: true,
          fileless: false,
          signatureScore: 0.02,
          suspicionScore: 0.02,
          throttleFactor: 1.0,
          isMalicious: false,
          isCritical: svc.critical,
          infected: false,
          health: 100,
          exposed: false,
          unitRefId: null,
          spawnTime: 0
        });
      }
      this._recalcRam();
    }

    _initSockets() {
      this.networkSockets = [
        { port: 443, proto: 'TCP/TLS', procName: this.osWorld.services[2]?.name || 'netd', state: 'ESTABLISHED', bytesSec: 2400 },
        { port: 53,  proto: 'UDP/DNS', procName: this.osWorld.services[0]?.name || 'kernel', state: 'LISTEN', bytesSec: 320 },
        { port: 22,  proto: 'TCP/SSH', procName: this.osWorld.services[1]?.name || 'authd', state: 'LISTEN', bytesSec: 120 }
      ];
    }

    /**
     * Spawn a new process (normal app, defense daemon, or synthetic malware payload).
     */
    spawnProcess(spec) {
      const pid = this.nextPid++;
      const proc = {
        pid,
        name: spec.name || `proc_${pid}`,
        kind: spec.kind || 'user_app', // 'service' | 'user_app' | 'defense' | 'malware'
        malwareType: spec.malwareType || null,
        state: PROC_STATES.NEW,
        ring: spec.ring != null ? spec.ring : 3,
        user: spec.user || (spec.ring === 0 ? 'SYSTEM' : 'user'),
        priority: spec.priority != null ? spec.priority : 50,
        cpuDemand: spec.cpuDemand || 5,
        cpuAllocated: 0,
        ramMB: spec.ramMB || 64,
        ioWriteMBs: spec.ioWriteMBs || 1,
        netMBs: spec.netMBs || 0.5,
        entropy: spec.entropy || 0.25,
        signed: spec.signed !== false,
        fileless: !!spec.fileless,
        signatureScore: spec.signatureScore || 0.05,
        suspicionScore: spec.suspicionScore || 0.05,
        throttleFactor: 1.0,
        isMalicious: !!spec.isMalicious,
        isCritical: !!spec.isCritical,
        infected: false,
        health: 100,
        exposed: false,
        unitRefId: spec.unitRefId || null,
        ttl: spec.ttl || 0, // For short-lived normal background apps
        spawnTime: this.uptimeSec
      };
      // Memory admission check
      if (this.ramUsedMB + proc.ramMB > this.ramTotalMB * 0.98) {
        proc.state = PROC_STATES.BLOCKED;
        this.log('system', 'WARN', 'OOM_QUEUE',
          `PID ${pid} (${proc.name}) bellek baskısı nedeniyle bekleme kuyruğuna alındı.`,
          `Kullanılan RAM: ${Math.round(this.ramUsedMB)} / ${this.ramTotalMB} MB`
        );
      } else {
        proc.state = PROC_STATES.READY;
      }
      this.processes.push(proc);
      this._recalcRam();
      return proc;
    }

    getProcessByPid(pid) {
      return this.processes.find(p => p.pid === pid) || null;
    }

    getProcessByUnitId(unitRefId) {
      return this.processes.find(p => p.unitRefId === unitRefId && p.state !== PROC_STATES.TERMINATED) || null;
    }

    /**
     * Real OS security mutation: Isolate a process (restricts permissions, drops ring to 3, throttles CPU & bus).
     */
    isolateProcess(pid, reason) {
      const p = this.getProcessByPid(pid);
      if (!p || p.state === PROC_STATES.TERMINATED || p.state === PROC_STATES.QUARANTINED) return false;
      p.state = PROC_STATES.ISOLATED;
      p.ring = 3;
      p.user = 'sandbox';
      p.throttleFactor = Math.min(p.throttleFactor, 0.35);
      p.priority = Math.max(10, p.priority - 30);
      this._recalcRam();
      this.log('defense', 'ACTION', 'PROC_ISOLATE',
        `PID ${p.pid} (${p.name}) kum havuzuna izole edildi.`,
        `Neden: ${reason} | Yetki: sandbox (Ring 3) | CPU Kotası: %35`
      );
      return true;
    }

    /**
     * Real OS security mutation: Quarantine & terminate a process, freeing RAM & moving record to Quarantine vault.
     */
    quarantineProcess(pid, reason) {
      const p = this.getProcessByPid(pid);
      if (!p || p.state === PROC_STATES.TERMINATED || p.state === PROC_STATES.QUARANTINED) return false;
      p.state = PROC_STATES.QUARANTINED;
      p.cpuAllocated = 0;
      p.throttleFactor = 0;
      this.quarantine.push({
        pid: p.pid,
        name: p.name,
        malwareType: p.malwareType,
        reason,
        time: this.uptimeSec
      });
      if (this.quarantine.length > 40) this.quarantine.shift();
      this._recalcRam();
      this.log('defense', 'ACTION', 'PROC_QUARANTINE',
        `PID ${p.pid} (${p.name}) karantinaya alındı ve yürütme sonlandırıldı.`,
        `Neden: ${reason} | Serbest RAM: ${p.ramMB} MB`
      );
      return true;
    }

    /**
     * Revoke privilege (drop Ring 0 / admin back to restricted user).
     */
    revokePrivilege(pid, reason) {
      const p = this.getProcessByPid(pid);
      if (!p || p.state === PROC_STATES.TERMINATED) return false;
      p.ring = 3;
      p.user = 'restricted';
      p.priority = Math.max(15, p.priority - 20);
      this.log('defense', 'ACTION', 'PRIV_REVOKE',
        `PID ${p.pid} (${p.name}) yetkileri düşürüldü (Ring 3 / restricted).`,
        `Neden: ${reason}`
      );
      return true;
    }

    /**
     * Apply cgroups / JobObject resource quota to a process.
     */
    applyQuota(pid, factor) {
      const p = this.getProcessByPid(pid);
      if (!p || p.state === PROC_STATES.TERMINATED) return false;
      p.throttleFactor = Math.min(p.throttleFactor, factor);
      return true;
    }

    /**
     * Mutate VFS file (encryption or corruption from Ransomware/Wiper/Virus).
     */
    tamperVfsFile(pid, mode, severity) {
      // Choose a clean or partially damaged file deterministically
      const candidates = this.vfs.filter(f => f.integrity > 0);
      if (candidates.length === 0) return null;
      const idx = this.rng.int(0, candidates.length - 1);
      const file = candidates[idx];
      file.integrity = Math.max(0, file.integrity - severity);
      file.lastModifiedPid = pid;
      if (mode === 'encrypt') {
        file.encrypted = true;
        file.currentHash = GND.fnv1aHash(`${file.path}:enc:${pid}:${Math.round(this.uptimeSec * 10)}`);
      } else {
        file.corrupted = true;
        file.currentHash = GND.fnv1aHash(`${file.path}:corrupt:${pid}:${Math.round(this.uptimeSec * 10)}`);
      }
      this._recalcHealthMetrics();
      this.log('attack', 'ALERT', mode === 'encrypt' ? 'VFS_ENCRYPT' : 'VFS_CORRUPT',
        `${file.path} bütünlüğü %${Math.round(file.integrity)} seviyesine düştü (PID ${pid}).`,
        `Beklenen Hash: ${file.expectedHash} | Güncel: ${file.currentHash}`
      );
      return file;
    }

    /**
     * Corrupt or disrupt a legitimate OS service.
     */
    disruptService(pid, damage, infect = false) {
      const activeSvcs = this.processes.filter(p => p.kind === 'service' && p.health > 0);
      if (activeSvcs.length === 0) return null;
      const svc = activeSvcs[this.rng.int(0, activeSvcs.length - 1)];
      svc.health = Math.max(0, svc.health - damage);
      if (infect) {
        svc.infected = true;
        svc.suspicionScore = Math.min(0.85, svc.suspicionScore + 0.35);
      }
      if (svc.health <= 0) {
        svc.state = PROC_STATES.BLOCKED;
      }
      this._recalcHealthMetrics();
      this.log('attack', 'ALERT', infect ? 'SVC_INFECT' : 'SVC_DISRUPT',
        `Sistem servisi ${svc.name} (PID ${svc.pid}) etkilendi — sağlık %${Math.round(svc.health)}.`,
        `Müdahale kaynağı: PID ${pid} | Kritik servis: ${svc.isCritical ? 'Evet' : 'Hayır'}`
      );
      return svc;
    }

    /**
     * White-Hat Recovery: restores damaged services and verifies/repairs VFS from clean snapshots.
     */
    runRecoveryPass(strength = 1.0) {
      let repaired = 0;
      const healAmt = 14 * this.osWorld.recoverySpeed * strength;
      for (const p of this.processes) {
        if (p.kind === 'service' && (p.health < 100 || p.infected)) {
          p.health = Math.min(100, p.health + healAmt);
          p.infected = false;
          if (p.health > 20 && p.state === PROC_STATES.BLOCKED) {
            p.state = PROC_STATES.RUNNING;
          }
          repaired++;
        }
      }
      for (const f of this.vfs) {
        if (f.integrity < 100) {
          f.integrity = Math.min(100, f.integrity + healAmt * 0.75);
          if (f.integrity >= 99) {
            f.encrypted = false;
            f.corrupted = false;
            f.currentHash = f.expectedHash;
          }
          repaired++;
          break; // Repair 1 file per recovery pass for realistic I/O budget
        }
      }
      if (repaired > 0) {
        this.systemStability = Math.min(100, this.systemStability + 5 * this.osWorld.recoverySpeed * strength);
        this._recalcHealthMetrics();
        this.log('defense', 'INFO', 'SYS_RECOVERY',
          `Sistem kurtarma anlık görüntüsü uygulandı (${repaired} bileşen onarıldı).`,
          `Servis: %${Math.round(this.serviceAvailability)} | Bütünlük: %${Math.round(this.dataIntegrity)} | Kararlılık: %${Math.round(this.systemStability)}`
        );
      }
      return repaired;
    }

    /**
     * Step the Living Virtual OS each fixed tick.
     */
    step(dt, physics, activeDefenseCpuDemand, activeDefenseRamMB) {
      this.uptimeSec += dt;

      // 1. Living OS normal background activity (runs even when player does nothing!)
      this._bgAppTimer -= dt;
      if (this._bgAppTimer <= 0) {
        this._bgAppTimer = this.rng.range(2.6, 5.2);
        const activeUserApps = this.processes.filter(p => p.kind === 'user_app' && p.state !== PROC_STATES.TERMINATED);
        if (activeUserApps.length < 4) {
          const names = ['browser_render', 'file_indexer', 'pkg_updater', 'telemetry_sync', 'doc_worker', 'media_cache'];
          const appName = names[this.rng.int(0, names.length - 1)];
          this.spawnProcess({
            name: appName,
            kind: 'user_app',
            ring: 3,
            user: 'user',
            priority: 45,
            cpuDemand: this.rng.range(2.5, 6.5),
            ramMB: this.rng.int(64, 240),
            ioWriteMBs: this.rng.range(1.5, 9.0),
            netMBs: this.rng.range(0.5, 5.0),
            entropy: this.rng.range(0.15, 0.36),
            signed: true,
            ttl: this.rng.range(7.0, 14.0)
          });
        }
      }

      // Periodic legitimate security audit heartbeat
      this._auditTimer -= dt;
      if (this._auditTimer <= 0) {
        this._auditTimer = 6.5;
        const tampered = this.vfs.filter(f => f.currentHash !== f.expectedHash).length;
        if (tampered > 0) {
          this.log('defense', 'WARN', 'FIM_AUDIT',
            `Dosya bütünlüğü denetimi: ${tampered} VFS düğümünde hash uyuşmazlığı tespit edildi.`,
            `Etkilenen VFS bütünlüğü: %${Math.round(this.dataIntegrity)}`
          );
        }
      }

      // 2. Process lifecycle & TTL cleanup
      for (let i = this.processes.length - 1; i >= 0; i--) {
        const p = this.processes[i];
        if (p.state === PROC_STATES.TERMINATED || p.state === PROC_STATES.QUARANTINED) {
          if (p.kind !== 'service') {
            this.processes.splice(i, 1);
          }
          continue;
        }
        if (p.kind === 'user_app' && p.ttl > 0) {
          p.ttl -= dt;
          if (p.ttl <= 0) {
            p.state = PROC_STATES.TERMINATED;
            this.processes.splice(i, 1);
            continue;
          }
        }
        if (p.state === PROC_STATES.NEW) {
          p.state = PROC_STATES.READY;
        }
      }

      // 3. Priority CPU Scheduler (finite capacity scaled by thermal throttleRatio!)
      const totalCpuCapacity = 100 * physics.throttleRatio;
      let remainingCpu = totalCpuCapacity;
      const schedulable = this.processes
        .filter(p => p.state === PROC_STATES.READY || p.state === PROC_STATES.RUNNING || p.state === PROC_STATES.ISOLATED)
        .sort((a, b) => b.priority - a.priority);

      let queuedCount = 0;
      let usedCpu = 0;

      // Reserve CPU for active security tools first at high priority (Ring 0 / security daemon)
      const defAlloc = Math.min(remainingCpu * 0.45, activeDefenseCpuDemand);
      remainingCpu -= defAlloc;
      usedCpu += defAlloc;
      this.defenseCpuRatio = activeDefenseCpuDemand > 0
        ? Math.max(0.35, Math.min(1.0, defAlloc / activeDefenseCpuDemand))
        : 1.0;

      for (const p of schedulable) {
        const effDemand = p.cpuDemand * p.throttleFactor;
        if (remainingCpu >= effDemand) {
          p.cpuAllocated = effDemand;
          remainingCpu -= effDemand;
          usedCpu += effDemand;
          if (p.state === PROC_STATES.READY) p.state = PROC_STATES.RUNNING;
        } else if (remainingCpu > 0.5) {
          p.cpuAllocated = remainingCpu;
          usedCpu += remainingCpu;
          remainingCpu = 0;
          queuedCount++;
        } else {
          p.cpuAllocated = 0;
          if (p.state === PROC_STATES.RUNNING) p.state = PROC_STATES.READY;
          queuedCount++;
        }
      }

      this.cpuUsedPct = Math.min(100, (usedCpu / Math.max(1, totalCpuCapacity)) * 100);
      this.cpuQueuedCount = queuedCount;

      // 4. Memory accounting (processes + defense daemons)
      this._recalcRam(activeDefenseRamMB);

      // 5. Thermal / VRM / OOM impact on System Stability
      if (physics.temps.cpu >= this.osWorld.tCritical - 2) {
        this.systemStability = Math.max(0, this.systemStability - dt * 4.5);
      } else if (physics.isThrottling) {
        this.systemStability = Math.max(0, this.systemStability - dt * 1.1);
      }
      if (this.ramUsedMB / this.ramTotalMB > 0.92) {
        this.systemStability = Math.max(0, this.systemStability - dt * 1.5);
      }

      // Gentle passive watchdog stability drift when system is completely healthy
      if (!physics.isThrottling && this.cpuQueuedCount === 0 && this.systemStability < 100) {
        this.systemStability = Math.min(100, this.systemStability + dt * 0.25 * this.osWorld.recoverySpeed);
      }

      // Update network socket activity realistically
      for (const s of this.networkSockets) {
        s.bytesSec = Math.max(80, Math.round(s.bytesSec * 0.92 + this.rng.range(120, 4800) * 0.08));
      }

      this._recalcHealthMetrics();
    }

    _recalcRam(extraDefenseRam = 0) {
      let total = extraDefenseRam;
      let isolated = 0;
      for (const p of this.processes) {
        if (p.state !== PROC_STATES.TERMINATED && p.state !== PROC_STATES.QUARANTINED) {
          total += p.ramMB;
          if (p.state === PROC_STATES.ISOLATED) isolated += p.ramMB;
        }
      }
      this.ramUsedMB = Math.min(this.ramTotalMB, total);
      this.ramIsolatedMB = isolated;
    }

    _recalcHealthMetrics() {
      // Service Availability = weighted average of critical & normal services
      let svcWeight = 0;
      let svcSum = 0;
      for (const p of this.processes) {
        if (p.kind === 'service') {
          const w = p.isCritical ? 2.0 : 0.8;
          svcWeight += w;
          svcSum += p.health * w;
        }
      }
      this.serviceAvailability = svcWeight > 0 ? Math.max(0, Math.min(100, svcSum / svcWeight)) : 100;

      // Data Integrity = weighted average of VFS nodes
      let vfsWeight = 0;
      let vfsSum = 0;
      for (const f of this.vfs) {
        const w = f.critical ? 2.0 : 0.7;
        vfsWeight += w;
        vfsSum += f.integrity * w;
      }
      this.dataIntegrity = vfsWeight > 0 ? Math.max(0, Math.min(100, vfsSum / vfsWeight)) : 100;
    }

    /**
     * Composite System Health derived strictly from Service Availability, Data Integrity & Stability.
     */
    getCompositeHealth() {
      return this.serviceAvailability * 0.40 + this.dataIntegrity * 0.40 + this.systemStability * 0.20;
    }

    log(side, severity, code, message, techDetail = '') {
      this.logSeq++;
      const entry = {
        seq: this.logSeq,
        time: this.uptimeSec,
        side,       // 'attack' | 'defense' | 'system'
        severity,   // 'INFO' | 'WARN' | 'ACTION' | 'ALERT'
        code,
        message,
        techDetail
      };
      this.logs.push(entry);
      if (this.logs.length > this.maxLogs) {
        this.logs.shift();
      }
      return entry;
    }

    getSnapshot() {
      return {
        bootState: this.bootState,
        uptimeSec: this.uptimeSec,
        nextPid: this.nextPid,
        serviceAvailability: this.serviceAvailability,
        dataIntegrity: this.dataIntegrity,
        systemStability: this.systemStability,
        cpuUsedPct: this.cpuUsedPct,
        cpuQueuedCount: this.cpuQueuedCount,
        ramUsedMB: this.ramUsedMB,
        ramIsolatedMB: this.ramIsolatedMB,
        defenseCpuRatio: this.defenseCpuRatio,
        processes: this.processes.map(p => ({ ...p })),
        vfs: this.vfs.map(f => ({ ...f })),
        quarantine: this.quarantine.map(q => ({ ...q })),
        logs: this.logs.slice(-60).map(l => ({ ...l })),
        logSeq: this.logSeq
      };
    }

    restoreSnapshot(snap) {
      this.bootState = snap.bootState;
      this.uptimeSec = snap.uptimeSec;
      this.nextPid = snap.nextPid;
      this.serviceAvailability = snap.serviceAvailability;
      this.dataIntegrity = snap.dataIntegrity;
      this.systemStability = snap.systemStability;
      this.cpuUsedPct = snap.cpuUsedPct;
      this.cpuQueuedCount = snap.cpuQueuedCount;
      this.ramUsedMB = snap.ramUsedMB;
      this.ramIsolatedMB = snap.ramIsolatedMB;
      this.defenseCpuRatio = snap.defenseCpuRatio;
      this.processes = snap.processes.map(p => ({ ...p }));
      this.vfs = snap.vfs.map(f => ({ ...f }));
      this.quarantine = snap.quarantine.map(q => ({ ...q }));
      this.logs = snap.logs.map(l => ({ ...l }));
      this.logSeq = snap.logSeq;
    }
  }

  GND.PROC_STATES = PROC_STATES;
  GND.VirtualOS = VirtualOS;
})(window);
