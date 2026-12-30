/**
 * GND Override — Fixed-Timestep Deterministic Simulation Engine
 * Decoupled from rendering & DOM. Runs identically at 1x/2x/3x speed and Low/Med/High graphics.
 * Supports: Override, Defense, Career, Endless, Free Lab, Interactive Tutorial + Replay/Time-Scrub!
 * Gündoğdu Technologies (GND)
 */
(function (global) {
  'use strict';

  const GND = (global.GNDOverride = global.GNDOverride || {});

  class GameSimulation {
    constructor(options = {}) {
      this.fixedDt = GND.META.fixedDt; // 1/60s exact fixed step
      this.listeners = { event: [] };
      this.labConfig = options.labConfig || {
        malwareTuning: {},   // Per-malware tuning overrides from Software Lab
        customRules: null,   // Custom declarative security rules
        infiniteBudget: false
      };
      this.loadMission(0, { mode: 'override', seed: 1337 });
    }

    onEvent(cb) {
      this.listeners.event.push(cb);
    }

    emit(type, data) {
      for (const cb of this.listeners.event) {
        try { cb(type, data); } catch (_) {}
      }
    }

    /**
     * Load a mission/world cleanly with a deterministic seed.
     */
    loadMission(missionIdx = 0, opts = {}) {
      const mIdx = Math.max(0, Math.min(GND.MISSIONS.length - 1, missionIdx));
      this.missionIdx = mIdx;
      this.mission = GND.MISSIONS[mIdx];
      this.mode = opts.mode || 'override'; // 'override' | 'career' | 'defense' | 'endless' | 'lab' | 'tutorial'
      this.osId = opts.osId || this.mission.osId;
      this.osWorld = GND.OS_WORLDS[this.osId] || GND.OS_WORLDS.wincore;
      this.seed = (opts.seed != null ? opts.seed : (0x51a7b3c1 ^ ((mIdx + 1) * 7919))) >>> 0;
      this.rng = new GND.DeterministicRNG(this.seed);

      // Core simulation subsystems
      this.physics = new GND.HardwarePhysicsEngine(this.osWorld);
      this.os = new GND.VirtualOS(this.osWorld, this.rng);
      this.security = new GND.SecurityEngine(this.labConfig.customRules || GND.DEFAULT_SECURITY_RULES);
      this.whiteHatAI = new GND.WhiteHatUtilityAI(this.mission.difficulty);
      this.redTeamAI = new GND.RedTeamUtilityAI(1);

      // Time & State
      this.state = 'READY'; // READY | PLAYING | PAUSED | WIN | LOSE | REPLAY
      this.tick = 0;
      this.simTime = 0;
      this.endlessWave = 1;
      this.score = 0;
      this.endReason = '';
      this.endTechSummary = '';

      // Player Resources (Attacker in Override/Career/Endless/Lab/Tutorial; Defender SOC budget in Defense)
      this.budget = this.mode === 'defense' ? 120 : this.mission.startBudget;
      this.reserve = this.mode === 'defense' ? 160 : this.mission.reserveBudget;
      this.reserveRate = this.mission.reserveRate || 6.5;
      this.nextRouteIdx = 0;
      this.selectedRouteIdx = -1; // -1 = alternating multi-route (like original), >=0 = locked route!

      // Active Tactical Ability (Override Interrupt in Override mode; Emergency Quarantine in Defense)
      this.overrideCooldownMax = 8.0;
      this.overrideStunDur = 3.2;
      this.overrideTimer = 0;
      this.overrideArmed = false;

      // Defense Mode Recovery Cooldown
      this.recoveryCooldownMax = 10.0;
      this.recoveryTimer = 0;

      // Active Malware Deck (6 slots, configurable from Software Lab)
      this.activeDeck = (opts.deck && opts.deck.length >= 4)
        ? opts.deck.slice(0, 6)
        : this.mission.defaultDeck.slice(0, 6);

      // Build Motherboard Routes
      this.routes = this.mission.routes.map(rid => {
        const tmpl = GND.ROUTE_TEMPLATES[rid] || GND.ROUTE_TEMPLATES.nic_to_cpu;
        return {
          id: tmpl.id,
          name: tmpl.name,
          entryComp: tmpl.entryComp,
          targetComp: tmpl.targetComp,
          busId: tmpl.busId,
          points: tmpl.points.map(pt => ({ ...pt }))
        };
      });

      // Build Initial Software Security Overlays
      this.nextEntityId = 1;
      this.defenses = this.mission.defenses.map(d => this._createDefenseEntity(d.type, d.x, d.y, d.anchor));

      // Defense Mode extra placement slots along motherboard buses
      this.defenseAnchors = [
        { id: 'anc_nic', x: 245, y: 374, label: 'NIC Veri Yolu', occupied: false },
        { id: 'anc_usb', x: 235, y: 356, label: 'USB xHCI Hattı', occupied: false },
        { id: 'anc_gpu', x: 270, y: 410, label: 'PCIe x16 Hattı', occupied: false },
        { id: 'anc_nvme', x: 355, y: 300, label: 'NVMe PCIe x4', occupied: false },
        { id: 'anc_pch', x: 645, y: 382, label: 'Chipset DMI', occupied: false },
        { id: 'anc_ram', x: 525, y: 215, label: 'IMC Bellek Hattı', occupied: false },
        { id: 'anc_cpu', x: 425, y: 158, label: 'CPU Çekirdek Kancası', occupied: false }
      ];
      this._syncAnchorOccupancy();

      // Dynamic Entities
      this.units = [];
      this.packets = [];       // In-flight Firewall/IPS burst packets & background bus traffic
      this.beams = [];         // Visual security scan/lock beams
      this.shockwaves = [];    // Rootkit/Logic Bomb/IPS shockwaves
      this.floatTexts = [];    // Crisp world-space feedback tags
      this.bgBusPackets = [];  // Living OS background traffic packets tied to real OS activity!

      // Telemetry Counters & History for Post-Op Analysis & Replay
      this.stats = {
        unitsDeployed: 0,
        unitsReachedTarget: 0,
        unitsTerminated: 0,
        overridesUsed: 0,
        peakTempCpu: this.physics.temps.cpu,
        peakPowerW: this.physics.powerTotalW,
        thermalThrottles: 0,
        filelessBreaches: 0,
        totalDamageDealt: 0
      };
      this.commandLog = [];
      this.checkpoints = [];
      this.telemetryHistory = [];
      this.decisions = [];
      this.isReplaying = false;
      this.replayCommands = [];
      this.replayCursor = 0;
      this.replayMaxTick = 0;

      // Tutorial stage tracker
      this.tutorialStep = this.mode === 'tutorial' ? 0 : -1;

      // Record initial tick-0 checkpoint
      this._saveCheckpoint();
      this._recordTelemetrySample();
    }

    _createDefenseEntity(type, x, y, anchor = 'chipset') {
      const def = GND.DEFENSE_DEFS[type] || GND.DEFENSE_DEFS.av_sig;
      return {
        id: this.nextEntityId++,
        type,
        x,
        y,
        anchor,
        angle: Math.PI / 2,
        cooldown: this.rng.range(0.05, 0.35),
        stunTimer: 0,
        lockTargetId: null,
        lockProgress: 0,
        pulsePhase: this.rng.range(0, Math.PI * 2),
        kills: 0,
        def
      };
    }

    _syncAnchorOccupancy() {
      for (const a of this.defenseAnchors) {
        a.occupied = this.defenses.some(d => Math.hypot(d.x - a.x, d.y - a.y) < 38);
      }
    }

    start() {
      if (this.state === 'READY' || this.state === 'PAUSED') {
        this.state = 'PLAYING';
        this.emit('stateChange', { state: this.state });
      }
    }

    pause() {
      if (this.state === 'PLAYING') {
        this.state = 'PAUSED';
        this.emit('stateChange', { state: this.state });
      }
    }

    /**
     * Dispatch a player command deterministically (and log it for replay).
     */
    dispatchCommand(action, payload = {}, fromReplay = false) {
      if (!fromReplay && this.state === 'PLAYING') {
        this.commandLog.push({ tick: this.tick, action, payload: JSON.parse(JSON.stringify(payload)) });
      }

      if (action === 'DEPLOY_MALWARE') {
        return this._cmdDeployMalware(payload.type, payload.routeIdx);
      } else if (action === 'OVERRIDE_DEFENSE') {
        return this._cmdOverrideDefense(payload.defenseId);
      } else if (action === 'SET_FAN_POLICY') {
        if (['quiet', 'balanced', 'performance'].includes(payload.policy)) {
          this.physics.fanPolicy = payload.policy;
          this.os.log('system', 'INFO', 'PWM_POLICY',
            `Fan kontrol politikası "${payload.policy}" olarak güncellendi.`,
            `CPU: ${this.physics.temps.cpu.toFixed(1)}°C | RPM: ${Math.round(this.physics.cpuFanRPM)}`
          );
          return true;
        }
      } else if (action === 'DEFENSE_DEPLOY') {
        return this._cmdDeployDefense(payload.type, payload.x, payload.y);
      } else if (action === 'DEFENSE_QUARANTINE') {
        return this._cmdPlayerQuarantine(payload.unitId);
      } else if (action === 'DEFENSE_RECOVERY') {
        return this._cmdPlayerRecovery();
      } else if (action === 'SET_ROUTE') {
        this.selectedRouteIdx = payload.routeIdx;
        return true;
      }
      return false;
    }

    _getTunedMalwareDef(type) {
      const base = GND.MALWARE_DEFS[type];
      if (!base) return null;
      const tune = this.labConfig.malwareTuning?.[type];
      if (!tune) return base;
      // Realistic Lab trade-offs: boosting speed increases power/signature; boosting stealth reduces speed!
      const speedMult = tune.speedMult || 1.0;
      const stealthMult = tune.stealthMult || 1.0;
      const payloadMult = tune.payloadMult || 1.0;
      const costDelta = Math.round(((speedMult - 1) * 14 + (stealthMult - 1) * 16 + (payloadMult - 1) * 18));
      return {
        ...base,
        cost: Math.max(10, base.cost + costDelta),
        busSpeed: base.busSpeed * speedMult * (1 - (stealthMult - 1) * 0.25),
        signatureRisk: Math.max(0.08, Math.min(0.98, base.signatureRisk / stealthMult + (speedMult - 1) * 0.2)),
        powerW: base.powerW * (1 + (speedMult - 1) * 0.45 + (payloadMult - 1) * 0.35),
        serviceDmg: base.serviceDmg * payloadMult,
        integrityDmg: base.integrityDmg * payloadMult,
        stabilityDmg: base.stabilityDmg * payloadMult
      };
    }

    _cmdDeployMalware(type, explicitRouteIdx) {
      if (this.state !== 'PLAYING' && this.state !== 'REPLAY') return false;
      if (this.mode === 'defense') return false;
      const def = this._getTunedMalwareDef(type);
      if (!def) return false;
      if (!this.labConfig.infiniteBudget && this.budget < def.cost) return false;

      if (!this.labConfig.infiniteBudget) {
        this.budget -= def.cost;
      }

      const rIdx = (explicitRouteIdx != null && explicitRouteIdx >= 0 && explicitRouteIdx < this.routes.length)
        ? explicitRouteIdx
        : (this.selectedRouteIdx >= 0 && this.selectedRouteIdx < this.routes.length
          ? this.selectedRouteIdx
          : (this.nextRouteIdx++ % this.routes.length));

      this._spawnMalwareInternal(type, rIdx, def);
      this.stats.unitsDeployed++;
      if (this.tutorialStep === 0 && type === 'trojan') this.tutorialStep = 1;
      else if (this.tutorialStep === 1 && type !== 'trojan') this.tutorialStep = 2;
      this.emit('sfx', { kind: 'deploy', type });
      return true;
    }

    _spawnMalwareInternal(type, routeIdx, customDef, startWp = 1, startPos = null, isReplica = false) {
      const def = customDef || this._getTunedMalwareDef(type) || GND.MALWARE_DEFS.worm;
      const route = this.routes[routeIdx] || this.routes[0];
      const sp = startPos || route.points[0];
      const entityId = this.nextEntityId++;

      const proc = this.os.spawnProcess({
        name: isReplica ? `${def.id}_fork` : `${def.id}.bin`,
        kind: 'malware',
        malwareType: type,
        ring: def.ringTarget,
        user: def.ringTarget === 0 ? 'SYSTEM?' : 'user',
        priority: def.taunt ? 68 : 58,
        cpuDemand: isReplica ? def.cpuLoad * 0.55 : def.cpuLoad,
        ramMB: isReplica ? Math.round(def.ramMB * 0.55) : def.ramMB,
        ioWriteMBs: def.ioWriteMBs,
        netMBs: def.id === 'worm' || def.id === 'spyware' ? 14 : 4,
        entropy: def.entropy,
        signed: def.id === 'trojan', // Trojan masquerades with forged/stolen cert initially!
        fileless: def.fileless,
        signatureScore: def.signatureRisk,
        suspicionScore: def.signatureRisk * 0.35,
        isMalicious: true,
        unitRefId: entityId
      });

      const hpScale = isReplica ? 0.5 : 1.0;
      const unit = {
        id: entityId,
        pid: proc.pid,
        type,
        isReplica,
        x: sp.x + this.rng.range(-4, 4),
        y: sp.y + this.rng.range(-4, 4),
        hp: def.resilience * hpScale,
        maxHp: def.resilience * hpScale,
        speed: def.busSpeed,
        radius: isReplica ? 8 : (def.taunt ? 13 : 10),
        color: def.color,
        routeIdx,
        wpIdx: startWp,
        angle: 0,
        slowTimer: 0,
        boostTimer: 0,
        disruptTimer: def.disruptInterval ? 1.8 : 0,
        bombTimer: def.detonateDelay || 0,
        replicated: isReplica,
        isolated: false,
        ringRevoked: false,
        def
      };

      this.units.push(unit);
      this.os.log('attack', 'INFO', 'PROC_EXEC',
        `PID ${proc.pid} (${def.name}) ${route.name} hattından başlatıldı.`,
        `RAM: ${proc.ramMB} MB | Güç: ${def.powerW.toFixed(1)}W | Dosyasız: ${def.fileless ? 'Evet' : 'Hayır'}`
      );
      this.emit('particles', { x: sp.x, y: sp.y, color: def.color, count: 8, speed: 60 });
      return unit;
    }

    _cmdOverrideDefense(defenseId) {
      if (this.mode === 'defense' || this.overrideTimer > 0) return false;
      const d = this.defenses.find(x => x.id === defenseId);
      if (!d) return false;

      this.overrideTimer = this.overrideCooldownMax;
      this.overrideArmed = false;
      this.stats.overridesUsed++;
      d.stunTimer = Math.max(d.stunTimer, this.overrideStunDur);
      d.lockTargetId = null;
      d.lockProgress = 0;

      this.shockwaves.push({ x: d.x, y: d.y, r: 8, maxR: 62, color: '#ff2ec4', life: 1.0 });
      this.spawnFloatText(d.x, d.y - 22, `OVERRIDE (${this.overrideStunDur.toFixed(1)}s)`, '#ff2ec4');
      this.os.log('attack', 'ACTION', 'IRQ_OVERRIDE',
        `${d.def.name} kancasına kesme (IRQ Override) uygulandı — ${this.overrideStunDur.toFixed(1)}s devre dışı.`,
        `Kesme hedefi: ${d.anchor} | Soğuma: ${this.overrideCooldownMax}s`
      );
      this.recordDecision('attack', `${d.def.name} üzerine Override kesmesi uygulandı.`);
      if (this.tutorialStep === 2) this.tutorialStep = 3;
      this.emit('sfx', { kind: 'override' });
      this.emit('particles', { x: d.x, y: d.y, color: '#ff2ec4', count: 16, speed: 95 });
      return true;
    }

    _cmdDeployDefense(type, x, y) {
      if (this.mode !== 'defense' && this.mode !== 'lab') return false;
      const def = GND.DEFENSE_DEFS[type];
      if (!def) return false;
      if (!this.labConfig.infiniteBudget && this.budget < def.deployCost) return false;
      if (this.defenses.length >= 10) return false;

      if (!this.labConfig.infiniteBudget) this.budget -= def.deployCost;
      const d = this._createDefenseEntity(type, x, y, 'custom_bus');
      this.defenses.push(d);
      this._syncAnchorOccupancy();
      this.os.log('defense', 'ACTION', 'HOOK_DEPLOY',
        `Yeni güvenlik katmanı aktif edildi: ${def.name} (CPU %${def.cpuCost}, RAM ${def.ramCost} MB).`,
        def.policyCode
      );
      this.recordDecision('defense', `${def.name} güvenlik kancası konuşlandırıldı.`);
      this.emit('sfx', { kind: 'deploy', type });
      return true;
    }

    _cmdPlayerQuarantine(unitId) {
      if (this.mode !== 'defense' || this.overrideTimer > 0) return false;
      const u = this.units.find(x => x.id === unitId);
      if (!u) return false;
      this.overrideTimer = 6.5;
      this.overrideArmed = false;
      this.os.isolateProcess(u.pid, 'Operatör Acil Müdahale');
      u.isolated = true;
      u.slowTimer = Math.max(u.slowTimer, 3.0);
      this.applyTerminationDamage(u, 95, '#38bdf8', 'Operatör Acil Karantina');
      this.recordDecision('defense', `Operatör PID ${u.pid} (${u.def.name}) üzerine Acil Karantina uyguladı.`);
      this.emit('sfx', { kind: 'override' });
      return true;
    }

    _cmdPlayerRecovery() {
      if (this.mode !== 'defense' || this.recoveryTimer > 0) return false;
      if (!this.labConfig.infiniteBudget && this.budget < 25) return false;
      if (!this.labConfig.infiniteBudget) this.budget -= 25;
      this.recoveryTimer = this.recoveryCooldownMax;
      this.os.runRecoveryPass(1.3);
      this.recordDecision('defense', 'Operatör Manuel Sistem Kurtarma başlattı.');
      this.emit('sfx', { kind: 'recovery' });
      return true;
    }

    /**
     * Advance simulation by exactly ONE fixed timestep (1/60s).
     * Guaranteed deterministic regardless of FPS, speed multiplier, or graphics tier.
     */
    stepFixed() {
      if (this.state !== 'PLAYING' && this.state !== 'REPLAY') return;
      const dt = this.fixedDt;

      // In Replay mode, inject recorded commands at their exact tick
      if (this.isReplaying) {
        while (this.replayCursor < this.replayCommands.length &&
               this.replayCommands[this.replayCursor].tick === this.tick) {
          const cmd = this.replayCommands[this.replayCursor++];
          this.dispatchCommand(cmd.action, cmd.payload, true);
        }
      }

      this.tick++;
      this.simTime = this.tick * dt;

      // 1. Passive Reserve Budget Trickle (energy/compute is conserved from reserve!)
      if (this.reserve > 0) {
        const gain = Math.min(this.reserve, this.reserveRate * dt);
        this.budget += gain;
        this.reserve -= gain;
      }

      // Cooldowns
      if (this.overrideTimer > 0) this.overrideTimer = Math.max(0, this.overrideTimer - dt);
      if (this.recoveryTimer > 0) this.recoveryTimer = Math.max(0, this.recoveryTimer - dt);

      // 2. Aggregate real electrical/compute/bus loads for Physics & OS
      let malwarePowerW = 0;
      let diskWriteMBs = 0;
      let netTrafficMBs = 4.0; // Baseline living OS network
      let usbTrafficMBs = 1.0;
      let gpuExtra = 0;
      const busTrafficGBs = {
        bus_cpu_ram: 4.5,
        bus_cpu_nvme: 0.35,
        bus_cpu_gpu: 1.8,
        bus_cpu_pch: 0.9,
        bus_nic_pch: 0.08,
        bus_usb_pch: 0.04,
        bus_pch_sata: 0.03,
        bus_pch_uefi: 0.005
      };

      for (const u of this.units) {
        malwarePowerW += u.def.powerW;
        diskWriteMBs += u.def.ioWriteMBs;
        if (u.def.thermalSpike) gpuExtra += 0.28;
        const route = this.routes[u.routeIdx];
        if (route) {
          busTrafficGBs[route.busId] = (busTrafficGBs[route.busId] || 0) + 0.16;
          busTrafficGBs.bus_cpu_pch += 0.25;
          busTrafficGBs.bus_cpu_ram += 1.4;
          if (route.entryComp === 'nic') netTrafficMBs += 12;
          if (route.entryComp === 'usb') usbTrafficMBs += 12;
        }
        // Spyware telemetry exfiltration generates real attacker budget!
        if (u.def.exfilEnergyRate && this.mode !== 'defense') {
          this.budget += u.def.exfilEnergyRate * dt;
        }
      }

      let activeDefenseCpu = 0;
      let activeDefenseRam = 0;
      let defensePowerW = 0;
      for (const d of this.defenses) {
        if (d.stunTimer <= 0) {
          activeDefenseCpu += d.def.cpuCost;
          activeDefenseRam += d.def.ramCost;
          defensePowerW += d.def.powerW;
        }
      }

      // 3. Step Virtual OS & Hardware Physics
      this.os.step(dt, this.physics, activeDefenseCpu, activeDefenseRam);

      const cpuUtil = Math.min(1, this.os.cpuUsedPct / 100);
      const ramUtil = Math.min(1, this.os.ramUsedMB / Math.max(1, this.os.ramTotalMB));
      const gpuUtil = Math.min(1, 0.08 + gpuExtra + (this.units.length * 0.015));

      this.physics.step(dt, {
        cpuUtil,
        ramUtil,
        gpuUtil,
        diskWriteMBs: diskWriteMBs + 8,
        netTrafficMBs,
        usbTrafficMBs,
        sataTrafficMBs: diskWriteMBs * 0.2 + 3,
        malwarePowerW,
        defensePowerW,
        busPressure: Math.min(1, this.units.length / 10),
        busTrafficGBs
      });

      // Track peak telemetry
      if (this.physics.temps.cpu > this.stats.peakTempCpu) this.stats.peakTempCpu = this.physics.temps.cpu;
      if (this.physics.powerTotalW > this.stats.peakPowerW) this.stats.peakPowerW = this.physics.powerTotalW;
      this.stats.thermalThrottles = this.physics.thermalOverloadEvents;

      // 4. Step Living OS Background Bus Packets (visualizes real OS traffic even when idle!)
      this._stepBackgroundTraffic(dt);

      // 5. Step AI Director (White-Hat AI in Override/Career/Endless; Red-Team AI in Defense)
      if (this.mode === 'defense') {
        this.redTeamAI.step(dt, this);
      } else if (this.mode !== 'lab' || this.defenses.length > 0) {
        this.whiteHatAI.step(dt, this);
      }

      // 6. Executable Security Policy Rules & False-Positive Check
      if (this.tick % 12 === 0) {
        this.security.evaluatePolicies(dt * 12, this);
      }
      if (this.tick % 90 === 0) {
        this.security.checkFalsePositive(this);
      }

      // 7. Update Malware Units (Booster Aura, Rootkit Pulse, Worm Replication, Movement, Bus Congestion)
      this._stepUnits(dt);

      // 8. Update Security Overlays / Defenses
      this._stepDefenses(dt);

      // 9. Update In-Flight Firewall Packets & Visual FX
      this._stepPacketsAndFx(dt);

      // 10. Periodic Telemetry Samples & Replay Checkpoints
      if (this.tick % 30 === 0) this._recordTelemetrySample();
      if (this.tick % 180 === 0) this._saveCheckpoint();

      // 11. Evaluate Win / Loss / Endless Wave Progression
      if (!this.isReplaying) {
        this._checkWinLose();
      } else if (this.tick >= this.replayMaxTick) {
        this.state = 'PAUSED';
        this.emit('replayEnded', { tick: this.tick });
      }
    }

    _stepBackgroundTraffic(dt) {
      // Spawn normal OS bus packets proportional to actual OS activity
      if (this.tick % 26 === 0 && this.bgBusPackets.length < 18) {
        const dataBuses = GND.HARDWARE_BUSES.filter(b => !b.isPower && b.points.length >= 2);
        const bus = dataBuses[this.rng.int(0, dataBuses.length - 1)];
        const reverse = this.rng.chance(0.5);
        const pts = reverse ? [...bus.points].reverse() : bus.points;
        this.bgBusPackets.push({
          pts,
          segIdx: 0,
          t: 0,
          speed: 130 + (this.physics.busStats[bus.id]?.utilization || 0.1) * 140,
          color: this.osWorld.accent
        });
      }
      for (let i = this.bgBusPackets.length - 1; i >= 0; i--) {
        const bp = this.bgBusPackets[i];
        const a = bp.pts[bp.segIdx];
        const b = bp.pts[bp.segIdx + 1];
        if (!a || !b) {
          this.bgBusPackets.splice(i, 1);
          continue;
        }
        const dist = Math.max(1, Math.hypot(b[0] - a[0], b[1] - a[1]));
        bp.t += (bp.speed * dt) / dist;
        if (bp.t >= 1) {
          bp.t = 0;
          bp.segIdx++;
          if (bp.segIdx >= bp.pts.length - 1) {
            this.bgBusPackets.splice(i, 1);
          }
        }
      }
    }

    _stepUnits(dt) {
      // Botnet Relay Aura: accelerates nearby malware & counters cgroups throttling!
      for (let i = 0; i < this.units.length; i++) {
        const u = this.units[i];
        if (u.def.auraRange) {
          for (let j = 0; j < this.units.length; j++) {
            const ally = this.units[j];
            if (Math.hypot(ally.x - u.x, ally.y - u.y) <= u.def.auraRange) {
              ally.boostTimer = 0.30;
            }
          }
        }
      }

      for (let i = this.units.length - 1; i >= 0; i--) {
        const u = this.units[i];
        if (u.slowTimer > 0) u.slowTimer = Math.max(0, u.slowTimer - dt);
        if (u.boostTimer > 0) u.boostTimer = Math.max(0, u.boostTimer - dt);

        // Rootkit periodic kernel-hook disruption pulse (EMP equivalent!)
        if (u.def.disruptInterval && !u.ringRevoked) {
          u.disruptTimer -= dt;
          if (u.disruptTimer <= 0) {
            u.disruptTimer = u.def.disruptInterval;
            this.triggerDisruptPulse(u.x, u.y, u.def.disruptRange, u.def.disruptDur, u.color, `${u.def.short} KANCASI`);
          }
        }

        // Logic Bomb dormant countdown trigger
        if (u.def.detonateDelay && u.bombTimer > 0) {
          u.bombTimer -= dt;
          if (u.bombTimer <= 0) {
            this.triggerDisruptPulse(u.x, u.y, u.def.disruptRange, u.def.disruptDur, '#f59e0b', 'MANTIK BOMBASI!');
            this.os.systemStability = Math.max(0, this.os.systemStability - 9);
            this.os.log('attack', 'ALERT', 'LOGIC_BOMB_TRIG',
              `PID ${u.pid} Mantık Bombası koşulu tetiklendi — güvenlik sensörleri 4s kilitlendi!`,
              `Etkilenen yarıçap: ${u.def.disruptRange}px`
            );
          }
        }

        // Speed calculation: Botnet counters cgroups slow & boosts +55%; bus congestion also slows!
        const route = this.routes[u.routeIdx];
        const busUtil = this.physics.busStats[route.busId]?.utilization || 0;
        const congestionMult = Math.max(0.72, 1.0 - Math.max(0, busUtil - 0.55) * 0.55);

        let speedMult = congestionMult;
        if (u.boostTimer > 0) {
          speedMult *= 1.55;
        } else if (u.slowTimer > 0) {
          speedMult *= (1 - 0.52 * this.osWorld.cpuQuotaStrength);
        }
        if (u.isolated) speedMult *= 0.68;

        const target = route.points[u.wpIdx];
        const dx = target.x - u.x;
        const dy = target.y - u.y;
        const dist = Math.hypot(dx, dy);
        const step = u.speed * speedMult * dt;

        // Worm midpoint self-replication if not throttled or isolated!
        if (u.def.canReplicate && !u.replicated && !u.isolated && u.slowTimer <= 0 &&
            u.wpIdx === Math.floor(route.points.length / 2)) {
          u.replicated = true;
          this._spawnMalwareInternal('worm', u.routeIdx, null, u.wpIdx, { x: u.x, y: u.y }, true);
          this.spawnFloatText(u.x, u.y - 14, 'ÇATALLANDI!', '#00ff88');
        }

        if (dist <= step) {
          u.x = target.x;
          u.y = target.y;
          u.wpIdx++;

          // Reached Target CPU / Kernel / Storage!
          if (u.wpIdx >= route.points.length) {
            this._onUnitReachedTarget(u);
            this.units.splice(i, 1);
            continue;
          }
        } else {
          u.x += (dx / dist) * step;
          u.y += (dy / dist) * step;
          u.angle = Math.atan2(dy, dx);
        }
      }
    }

    _onUnitReachedTarget(u) {
      this.stats.unitsReachedTarget++;
      if (u.def.fileless) this.stats.filelessBreaches++;

      const scale = u.isReplica ? 0.55 : 1.0;
      const svcDmg = u.def.serviceDmg * scale;
      const intDmg = u.def.integrityDmg * scale;
      const stabDmg = u.def.stabilityDmg * scale;
      this.stats.totalDamageDealt += svcDmg + intDmg + stabDmg;

      // Mutate real Virtual OS state!
      if (u.def.encryptsVfs) {
        this.os.tamperVfsFile(u.pid, 'encrypt', intDmg * 1.45);
      } else if (intDmg >= 12) {
        this.os.tamperVfsFile(u.pid, 'corrupt', intDmg * 1.25);
      }
      if (svcDmg >= 8) {
        this.os.disruptService(u.pid, svcDmg * 1.35, !!u.def.infectsService);
      }
      this.os.systemStability = Math.max(0, this.os.systemStability - stabDmg * 0.9);

      // Terminate process on completion
      const proc = this.os.getProcessByPid(u.pid);
      if (proc) proc.state = GND.PROC_STATES.TERMINATED;

      const cpuPos = GND.BOARD_COMPONENTS.cpu;
      this.spawnFloatText(cpuPos.x + this.rng.range(-24, 24), cpuPos.y - 10, `-${Math.round((svcDmg + intDmg) * 0.6)}%`, u.color);
      this.emit('targetHit', { unit: u, intensity: Math.min(1, (svcDmg + intDmg) / 45) });
      this.emit('particles', { x: cpuPos.x, y: cpuPos.y, color: u.color, count: 18, speed: 115 });
      this.emit('sfx', { kind: 'coreHit' });

      if (this.tutorialStep === 3) this.tutorialStep = 4;
    }

    _stepDefenses(dt) {
      // Defense scan rate scales physically with CPU thermal throttle & defense CPU allocation!
      const speedScale = Math.max(0.45, this.physics.throttleRatio * this.os.defenseCpuRatio);

      for (const d of this.defenses) {
        d.pulsePhase = (d.pulsePhase + dt * 3.2) % (Math.PI * 2);
        if (d.stunTimer > 0) {
          d.stunTimer = Math.max(0, d.stunTimer - dt);
          d.lockTargetId = null;
          d.lockProgress = 0;
          continue;
        }
        if (d.cooldown > 0) {
          d.cooldown = Math.max(0, d.cooldown - dt * speedScale);
        }

        // Acquire target in range (Trojan/Taunt attracts priority first, then closest to CPU!)
        let target = null;
        let bestScore = -Infinity;
        for (const u of this.units) {
          if (u.def.fileless && !d.def.seesFileless) continue; // Disk AV literally blind to fileless!
          const dist = Math.hypot(u.x - d.x, u.y - d.y);
          if (dist <= d.def.range) {
            const score = (u.def.taunt ? 1000 : 0) + u.wpIdx * 55 - dist * 0.15;
            if (score > bestScore) {
              bestScore = score;
              target = u;
            }
          }
        }

        if (!target) {
          d.lockTargetId = null;
          d.lockProgress = 0;
          continue;
        }

        d.angle = Math.atan2(target.y - d.y, target.x - d.x);

        // EDR Heuristic Telegraphed Lock-On (Sniper equivalent)
        if (d.def.lockTime) {
          if (d.cooldown <= 0) {
            if (d.lockTargetId !== target.id) {
              d.lockTargetId = target.id;
              d.lockProgress = 0;
            }
            d.lockProgress += dt * speedScale;
            if (d.lockProgress >= d.def.lockTime) {
              const scan = this.security.evaluateHookScan(d, target, this);
              if (scan.detected) {
                this.applyTerminationDamage(target, d.def.terminatePower, d.def.color, d.def.name, d);
                this.beams.push({ x1: d.x, y1: d.y, x2: target.x, y2: target.y, color: d.def.color, width: 3.4, life: 0.28 });
                this.emit('sfx', { kind: 'edr' });
              } else {
                this.spawnFloatText(target.x, target.y - 12, 'ATLADI', '#94a3b8');
              }
              d.cooldown = d.def.scanInterval;
              d.lockTargetId = null;
              d.lockProgress = 0;
            }
          }
        } else if (d.cooldown <= 0) {
          d.cooldown = d.def.scanInterval;
          const scan = this.security.evaluateHookScan(d, target, this);

          if (!scan.detected) {
            // False negative — malware slipped past this scan cycle!
            if (this.rng.chance(0.35)) {
              this.spawnFloatText(target.x, target.y - 12, 'GİZLENDİ', '#94a3b8');
            }
            continue;
          }

          if (d.type === 'firewall_ips') {
            this.packets.push({
              x: d.x, y: d.y,
              tx: target.x, ty: target.y,
              speed: d.def.packetSpeed,
              damage: d.def.terminatePower,
              splash: d.def.splashRadius,
              color: d.def.color,
              sourceDef: d
            });
            this.emit('sfx', { kind: 'ips' });
          } else {
            let dmg = d.def.terminatePower;
            if (d.def.filelessBonus && (target.def.fileless || target.def.ringTarget === 0)) {
              dmg *= d.def.filelessBonus;
            }
            if (d.def.slowFactor) {
              target.slowTimer = Math.max(target.slowTimer, d.def.slowDuration || 1.0);
            }
            if (d.def.exposeBonus) {
              const proc = this.os.getProcessByPid(target.pid);
              if (proc) {
                proc.exposed = true;
                proc.signatureScore = Math.min(1, proc.signatureScore + 0.15);
              }
              if (this.mode === 'defense') this.budget += 2.5;
            }
            this.applyTerminationDamage(target, dmg, d.def.color, d.def.name, d);
            this.beams.push({ x1: d.x, y1: d.y, x2: target.x, y2: target.y, color: d.def.color, width: 2.2, life: 0.16 });
            this.emit('sfx', { kind: d.type === 'cgroups_quota' ? 'quota' : 'av' });
          }
        }
      }
    }

    _stepPacketsAndFx(dt) {
      // Firewall/IPS burst packets
      for (let i = this.packets.length - 1; i >= 0; i--) {
        const p = this.packets[i];
        const dx = p.tx - p.x;
        const dy = p.ty - p.y;
        const dist = Math.hypot(dx, dy);
        const step = p.speed * dt;
        if (dist <= step) {
          this.shockwaves.push({ x: p.tx, y: p.ty, r: 6, maxR: p.splash, color: p.color, life: 0.9 });
          this.emit('particles', { x: p.tx, y: p.ty, color: p.color, count: 12, speed: 85 });
          for (let j = this.units.length - 1; j >= 0; j--) {
            const u = this.units[j];
            if (Math.hypot(u.x - p.tx, u.y - p.ty) <= p.splash + u.radius) {
              this.applyTerminationDamage(u, p.damage, p.color, 'Firewall/IPS Paket Filtresi', p.sourceDef);
            }
          }
          this.packets.splice(i, 1);
        } else {
          p.x += (dx / dist) * step;
          p.y += (dy / dist) * step;
        }
      }

      for (let i = this.beams.length - 1; i >= 0; i--) {
        this.beams[i].life -= dt;
        if (this.beams[i].life <= 0) this.beams.splice(i, 1);
      }
      for (let i = this.shockwaves.length - 1; i >= 0; i--) {
        const s = this.shockwaves[i];
        s.life -= dt * 2.1;
        s.r = s.maxR * Math.max(0, 1 - s.life);
        if (s.life <= 0) this.shockwaves.splice(i, 1);
      }
      for (let i = this.floatTexts.length - 1; i >= 0; i--) {
        const f = this.floatTexts[i];
        f.y -= 24 * dt;
        f.life -= dt;
        if (f.life <= 0) this.floatTexts.splice(i, 1);
      }
    }

    applyTerminationDamage(unit, dmg, color, reason, sourceDef = null) {
      unit.hp -= dmg;
      if (unit.hp <= 0) {
        const idx = this.units.indexOf(unit);
        if (idx !== -1) {
          this.units.splice(idx, 1);
          this.stats.unitsTerminated++;
          this.security.stats.quarantines++;
          if (sourceDef) sourceDef.kills++;
          this.os.quarantineProcess(unit.pid, reason);
          this.emit('particles', { x: unit.x, y: unit.y, color: unit.color, count: 12, speed: 80 });

          // Rootkit & Logic Bomb trigger disruption pulse upon termination!
          if (unit.def.detonateOnDeath || unit.type === 'rootkit') {
            this.triggerDisruptPulse(
              unit.x, unit.y,
              unit.def.disruptRange || 145,
              unit.def.disruptDur || 3.2,
              unit.color,
              unit.type === 'logic_bomb' ? 'BOMBA TETİKLENDİ!' : 'ROOTKIT DARBESİ!'
            );
          }

          // Defense mode earns budget for neutralizing threats
          if (this.mode === 'defense') {
            this.budget += Math.round(unit.def.cost * 0.45);
          }
        }
      }
    }

    triggerDisruptPulse(x, y, range, stunDur, color, label) {
      this.shockwaves.push({ x, y, r: 8, maxR: range, color, life: 1.0 });
      this.emit('particles', { x, y, color, count: 16, speed: 95 });
      this.emit('sfx', { kind: 'emp' });

      let affected = 0;
      for (const d of this.defenses) {
        if (Math.hypot(d.x - x, d.y - y) <= range) {
          d.stunTimer = Math.max(d.stunTimer, stunDur);
          d.lockTargetId = null;
          d.lockProgress = 0;
          affected++;
          this.spawnFloatText(d.x, d.y - 18, label || 'KİLİTLENDİ', color);
        }
      }
      if (affected > 0) {
        this.os.log('attack', 'ACTION', 'HOOK_DISRUPT',
          `${label}: ${affected} güvenlik sensörü ${stunDur.toFixed(1)}s devre dışı bırakıldı.`,
          `Etki yarıçapı: ${range}px`
        );
      }
    }

    isUnitMaskedByRootkit(unit) {
      for (const other of this.units) {
        if (other.type === 'rootkit' && !other.ringRevoked && other.id !== unit.id) {
          if (Math.hypot(other.x - unit.x, other.y - unit.y) <= other.def.stealthAura) {
            return true;
          }
        }
      }
      return false;
    }

    getQueueNoiseLevel() {
      let adwareCount = 0;
      for (const u of this.units) {
        if (u.def.queueNoise) adwareCount++;
      }
      return Math.min(1, adwareCount * 0.28 + Math.min(0.4, this.os.cpuQueuedCount * 0.08));
    }

    spawnFloatText(x, y, text, color) {
      if (this.floatTexts.length > 24) this.floatTexts.shift();
      this.floatTexts.push({ x, y, text, color, life: 1.05 });
    }

    recordDecision(side, summary) {
      this.decisions.push({ tick: this.tick, time: this.simTime, side, summary });
      if (this.decisions.length > 40) this.decisions.shift();
    }

    _checkWinLose() {
      const composite = this.os.getCompositeHealth();

      if (this.mode === 'lab') {
        // Free Lab never forces Game Over — player experiments freely!
        return;
      }

      if (this.mode === 'defense') {
        // Lose if system collapses below 15% composite health
        if (composite <= 15) {
          this._finishOperation('LOSE',
            'KRİTİK SİSTEM ÇÖKÜŞÜ',
            `Servis Kullanılabilirliği %${Math.round(this.os.serviceAvailability)}, Veri Bütünlüğü %${Math.round(this.os.dataIntegrity)} seviyesine düştü.`
          );
          return;
        }
        // Win wave if Red-Team AI exhausted budget + reserve and all hostile processes neutralized
        if (this.redTeamAI.waveEnded && this.units.length === 0) {
          this.score += Math.round(composite * 15 + this.budget * 4 + this.endlessWave * 250);
          this._finishOperation('WIN',
            'SİSTEM GÜVENLİĞİ SAĞLANDI',
            `Tüm tehdit süreçleri karantinaya alındı. Kalan Bütünlük: %${Math.round(this.os.dataIntegrity)}, Servis: %${Math.round(this.os.serviceAvailability)}.`
          );
        }
        return;
      }

      // Override / Career / Endless / Tutorial (Attacker Objective)
      // Win when real OS Service Availability / Data Integrity / Composite Health breaches target threshold!
      const breachGoal = this.mode === 'endless' ? Math.max(25, 45 - this.endlessWave * 2) : 35;
      if (composite <= breachGoal || this.os.dataIntegrity <= 20 || this.os.serviceAvailability <= 20) {
        const efficiencyBonus = Math.round((this.budget + this.reserve) * 5);
        const speedBonus = Math.max(0, Math.round((120 - this.simTime) * 8));
        this.score += 1000 + this.mission.difficulty * 350 + efficiencyBonus + speedBonus;

        if (this.mode === 'endless') {
          this.endlessWave++;
          this.recordDecision('attack', `Sonsuz Dalga ${this.endlessWave - 1} aşıldı! Yeni güvenlik takviyesi geliyor.`);
          // Restore partial OS health, add a new defense hook, grant fresh budget!
          this.os.runRecoveryPass(2.5);
          this.os.systemStability = 88;
          this.budget += 120 + this.endlessWave * 18;
          this.reserve += 110 + this.endlessWave * 15;
          this.whiteHatAI.difficulty = Math.min(5, 1 + Math.floor(this.endlessWave / 2));
          const freeAnc = this.defenseAnchors.find(a => !a.occupied);
          if (freeAnc) {
            const types = Object.keys(GND.DEFENSE_DEFS);
            const t = types[this.rng.int(0, types.length - 1)];
            this.defenses.push(this._createDefenseEntity(t, freeAnc.x, freeAnc.y, freeAnc.id));
            this._syncAnchorOccupancy();
          }
          this.emit('endlessWaveUp', { wave: this.endlessWave, score: this.score });
          return;
        }

        const cause = this.os.dataIntegrity <= 20
          ? 'Veri Bütünlüğü %20 eşiğinin altına indirildi (VFS şifreleme/tahribat).'
          : this.os.serviceAvailability <= 20
            ? 'Kritik Sistem Servisleri devre dışı kaldı.'
            : `Bileşik sistem sağlığı %${Math.round(composite)} ile operasyon hedefine ulaştı.`;

        this._finishOperation('WIN', 'OPERASYON BAŞARILI — SİSTEM AŞILDI', cause);
        return;
      }

      // Lose if attacker cannot afford cheapest unit in deck, reserve is empty, and no malware remains
      const cheapest = Math.min(...this.activeDeck.map(id => (this._getTunedMalwareDef(id)?.cost || 20)));
      if (!this.labConfig.infiniteBudget && this.units.length === 0 && this.budget < cheapest && this.reserve <= 0.1) {
        this._finishOperation('LOSE',
          'OPERASYON BAŞARISIZ',
          `Hesaplama bütçesi tükendi ve sahada aktif süreç kalmadı. Kalan Bileşik Sistem Sağlığı: %${Math.round(composite)}.`
        );
      }
    }

    _finishOperation(outcome, reason, techSummary) {
      this.state = outcome;
      this.endReason = reason;
      this.endTechSummary = techSummary;
      this.replayMaxTick = this.tick;
      this._recordTelemetrySample();
      this._saveCheckpoint();
      this.emit('sfx', { kind: outcome === 'WIN' ? 'win' : 'lose' });
      this.emit('operationEnd', {
        outcome,
        reason,
        techSummary,
        score: this.score,
        tick: this.tick,
        checksum: this.computeStateChecksum()
      });
    }

    _recordTelemetrySample() {
      this.telemetryHistory.push({
        tick: this.tick,
        time: Number(this.simTime.toFixed(1)),
        cpuPct: Math.round(this.os.cpuUsedPct),
        ramPct: Math.round((this.os.ramUsedMB / Math.max(1, this.os.ramTotalMB)) * 100),
        tempCpu: Number(this.physics.temps.cpu.toFixed(1)),
        powerW: Number(this.physics.powerTotalW.toFixed(1)),
        service: Math.round(this.os.serviceAvailability),
        integrity: Math.round(this.os.dataIntegrity),
        stability: Math.round(this.os.systemStability),
        composite: Math.round(this.os.getCompositeHealth())
      });
      if (this.telemetryHistory.length > 240) this.telemetryHistory.shift();
    }

    _saveCheckpoint() {
      const snap = this.serializeState(false);
      this.checkpoints.push({ tick: this.tick, snap });
      if (this.checkpoints.length > 50) this.checkpoints.shift();
    }

    /**
     * Deterministic Replay: Start or seek to any tick using nearest checkpoint + exact command replay!
     */
    startReplay() {
      const savedCommands = this.commandLog.map(c => ({ ...c }));
      const maxTick = this.replayMaxTick || this.tick;
      const savedDecisions = this.decisions.slice();
      const savedHistory = this.telemetryHistory.slice();
      const savedCheckpoints = this.checkpoints.slice();

      this.loadMission(this.missionIdx, {
        mode: this.mode,
        osId: this.osId,
        seed: this.seed,
        deck: this.activeDeck
      });
      this.isReplaying = true;
      this.replayCommands = savedCommands;
      this.replayCursor = 0;
      this.replayMaxTick = maxTick;
      this.decisions = savedDecisions;
      this.telemetryHistory = savedHistory;
      this.checkpoints = savedCheckpoints;
      this.state = 'REPLAY';
    }

    seekReplayTick(targetTick) {
      const clamped = Math.max(0, Math.min(this.replayMaxTick, Math.floor(targetTick)));
      // Find latest checkpoint <= clamped
      let bestCp = this.checkpoints[0];
      for (const cp of this.checkpoints) {
        if (cp.tick <= clamped) bestCp = cp;
        else break;
      }
      if (bestCp) {
        this.restoreState(bestCp.snap);
      }
      this.isReplaying = true;
      this.state = 'REPLAY';
      this.replayCursor = 0;
      while (this.replayCursor < this.replayCommands.length &&
             this.replayCommands[this.replayCursor].tick < this.tick) {
        this.replayCursor++;
      }
      // Fast-forward deterministically to exact targetTick
      const guardMax = 1200;
      let steps = 0;
      while (this.tick < clamped && steps < guardMax) {
        this.stepFixed();
        steps++;
      }
    }

    /**
     * Deterministic state checksum (proves identical physics & outcomes across replay and graphics tiers).
     */
    computeStateChecksum() {
      const payload = [
        this.tick,
        this.os.serviceAvailability.toFixed(2),
        this.os.dataIntegrity.toFixed(2),
        this.os.systemStability.toFixed(2),
        this.physics.temps.cpu.toFixed(2),
        this.physics.powerTotalW.toFixed(2),
        this.budget.toFixed(2),
        this.units.length,
        this.stats.unitsTerminated,
        this.rng.state
      ].join('|');
      return GND.fnv1aHash(payload);
    }

    serializeState(includeLogs = true) {
      return {
        version: GND.META.versionCode,
        missionIdx: this.missionIdx,
        mode: this.mode,
        osId: this.osId,
        seed: this.seed,
        tick: this.tick,
        simTime: this.simTime,
        endlessWave: this.endlessWave,
        score: this.score,
        budget: this.budget,
        reserve: this.reserve,
        nextRouteIdx: this.nextRouteIdx,
        selectedRouteIdx: this.selectedRouteIdx,
        overrideTimer: this.overrideTimer,
        recoveryTimer: this.recoveryTimer,
        activeDeck: this.activeDeck.slice(),
        nextEntityId: this.nextEntityId,
        rng: this.rng.cloneState(),
        physics: this.physics.getSnapshot(),
        os: this.os.getSnapshot(),
        whiteHatAI: this.whiteHatAI.getSnapshot(),
        redTeamAI: this.redTeamAI.getSnapshot(),
        defenses: this.defenses.map(d => ({
          id: d.id, type: d.type, x: d.x, y: d.y, anchor: d.anchor,
          angle: d.angle, cooldown: d.cooldown, stunTimer: d.stunTimer,
          lockTargetId: d.lockTargetId, lockProgress: d.lockProgress, kills: d.kills
        })),
        units: this.units.map(u => ({
          id: u.id, pid: u.pid, type: u.type, isReplica: u.isReplica,
          x: u.x, y: u.y, hp: u.hp, maxHp: u.maxHp, speed: u.speed,
          radius: u.radius, color: u.color, routeIdx: u.routeIdx, wpIdx: u.wpIdx,
          angle: u.angle, slowTimer: u.slowTimer, boostTimer: u.boostTimer,
          disruptTimer: u.disruptTimer, bombTimer: u.bombTimer,
          replicated: u.replicated, isolated: u.isolated, ringRevoked: u.ringRevoked
        })),
        stats: { ...this.stats },
        commandLog: includeLogs ? this.commandLog.slice() : undefined
      };
    }

    restoreState(saved) {
      if (!saved || saved.version !== GND.META.versionCode) return false;
      this.missionIdx = saved.missionIdx;
      this.mission = GND.MISSIONS[this.missionIdx] || GND.MISSIONS[0];
      this.mode = saved.mode;
      this.osId = saved.osId;
      this.osWorld = GND.OS_WORLDS[this.osId] || GND.OS_WORLDS.wincore;
      this.seed = saved.seed;
      this.tick = saved.tick;
      this.simTime = saved.simTime;
      this.endlessWave = saved.endlessWave || 1;
      this.score = saved.score || 0;
      this.budget = saved.budget;
      this.reserve = saved.reserve;
      this.nextRouteIdx = saved.nextRouteIdx;
      this.selectedRouteIdx = saved.selectedRouteIdx;
      this.overrideTimer = saved.overrideTimer;
      this.recoveryTimer = saved.recoveryTimer || 0;
      this.activeDeck = saved.activeDeck.slice();
      this.nextEntityId = saved.nextEntityId;
      this.rng.restoreState(saved.rng);
      this.physics.osWorld = this.osWorld;
      this.physics.restoreSnapshot(saved.physics);
      this.os.osWorld = this.osWorld;
      this.os.restoreSnapshot(saved.os);
      this.whiteHatAI.restoreSnapshot(saved.whiteHatAI);
      this.redTeamAI.restoreSnapshot(saved.redTeamAI);
      this.routes = this.mission.routes.map(rid => {
        const tmpl = GND.ROUTE_TEMPLATES[rid] || GND.ROUTE_TEMPLATES.nic_to_cpu;
        return { ...tmpl, points: tmpl.points.map(pt => ({ ...pt })) };
      });
      this.defenses = saved.defenses.map(d => ({
        ...d,
        pulsePhase: 0,
        def: GND.DEFENSE_DEFS[d.type] || GND.DEFENSE_DEFS.av_sig
      }));
      this.units = saved.units.map(u => ({
        ...u,
        def: this._getTunedMalwareDef(u.type) || GND.MALWARE_DEFS.worm
      }));
      this.stats = { ...saved.stats };
      if (saved.commandLog) this.commandLog = saved.commandLog.slice();
      this._syncAnchorOccupancy();
      return true;
    }
  }

  GND.GameSimulation = GameSimulation;
})(window);
