/**
 * GND Override — Non-Cheating Utility AI Directors
 * - WhiteHatUtilityAI: Manages real SOC defense decisions from observable telemetry only.
 * - RedTeamUtilityAI: Manages attacker waves in Defense Mode using identical budget/rules.
 * Gündoğdu Technologies (GND)
 */
(function (global) {
  'use strict';

  const GND = (global.GNDOverride = global.GNDOverride || {});

  /**
   * WhiteHatUtilityAI:
   * Evaluates ONLY observable processes & hardware telemetry.
   * Pays real SOC compute budget and obeys CPU/thermal constraints.
   */
  class WhiteHatUtilityAI {
    constructor(difficulty = 2) {
      this.difficulty = Math.max(1, Math.min(5, difficulty));
      this.reset(difficulty);
    }

    reset(difficulty) {
      this.difficulty = Math.max(1, Math.min(5, difficulty || this.difficulty));
      this.socBudget = 30 + this.difficulty * 8;
      this.maxBudget = 120;
      this.decisionInterval = Math.max(1.2, 3.0 - this.difficulty * 0.34);
      this.timer = 1.6;
      this.actionsTaken = 0;
    }

    step(dt, sim) {
      // Budget grows proportional to actual CPU & Service health (no infinite resources!)
      const healthScale = Math.max(0.25, sim.os.serviceAvailability / 100);
      const recharge = (4.2 + this.difficulty * 0.9) * healthScale * sim.physics.throttleRatio;
      this.socBudget = Math.min(this.maxBudget, this.socBudget + recharge * dt);

      this.timer -= dt;
      if (this.timer > 0) return;
      this.timer = this.decisionInterval;

      // Gather ONLY observable suspicious processes (no fog-of-war cheating!)
      const observableThreats = [];
      for (const u of sim.units) {
        const proc = sim.os.getProcessByPid(u.pid);
        if (!proc) continue;
        // Observable only if already detected/suspicious, exposed, or high-entropy/high-CPU
        const isObservable =
          proc.exposed ||
          proc.suspicionScore >= 0.26 ||
          proc.entropy >= 0.72 ||
          proc.cpuDemand >= 20;
        if (isObservable) {
          observableThreats.push({ unit: u, proc });
        }
      }

      // Build candidate actions with real cost & utility score
      const candidates = [];

      // 1. Thermal Cooling Policy Adjustment (free hardware PWM response)
      const cpuT = sim.physics.temps.cpu;
      const tThrottle = sim.osWorld.tThrottle;
      if (cpuT >= tThrottle - 7 && sim.physics.fanPolicy !== 'performance') {
        candidates.push({
          type: 'FAN_PERF',
          cost: 0,
          utility: 78 + (cpuT - (tThrottle - 7)) * 4
        });
      } else if (cpuT < tThrottle - 22 && sim.physics.fanPolicy === 'performance') {
        candidates.push({
          type: 'FAN_BALANCED',
          cost: 0,
          utility: 24
        });
      }

      // 2. System Recovery Pass when services or VFS integrity are degraded
      const healthDeficit = (100 - sim.os.serviceAvailability) * 0.6 + (100 - sim.os.dataIntegrity) * 0.6;
      if (healthDeficit >= 12 && this.socBudget >= 28) {
        candidates.push({
          type: 'RECOVERY',
          cost: 28,
          utility: 38 + healthDeficit * 1.35
        });
      }

      // 3. Isolate most dangerous observable threat not yet isolated
      for (const item of observableThreats) {
        const { unit, proc } = item;
        const progress = unit.wpIdx / Math.max(1, sim.routes[unit.routeIdx].points.length - 1);
        const threatWeight =
          progress * 48 +
          proc.suspicionScore * 32 +
          (proc.ring === 0 ? 22 : 0) +
          (proc.entropy > 0.8 ? 20 : 0);

        if (!unit.isolated && this.socBudget >= 22) {
          candidates.push({
            type: 'ISOLATE',
            cost: 22,
            target: item,
            utility: threatWeight * (0.8 + this.difficulty * 0.08)
          });
        }
        if (proc.ring === 0 && !unit.ringRevoked && this.socBudget >= 18) {
          candidates.push({
            type: 'REVOKE_PRIV',
            cost: 18,
            target: item,
            utility: 68 + progress * 25
          });
        }
        if (proc.cpuDemand >= 16 && unit.slowTimer <= 0.2 && this.socBudget >= 16) {
          candidates.push({
            type: 'CGROUP_QUOTA',
            cost: 16,
            target: item,
            utility: 54 + proc.cpuDemand * 1.1
          });
        }
      }

      // 4. Reinforce / Re-calibrate a stunned or busy defense hook (high difficulty)
      if (this.difficulty >= 3 && this.socBudget >= 32) {
        const stunnedHook = sim.defenses.find(d => d.stunTimer > 1.2);
        if (stunnedHook) {
          candidates.push({
            type: 'RESET_HOOK',
            cost: 32,
            target: stunnedHook,
            utility: 58 + stunnedHook.stunTimer * 8
          });
        }
      }

      if (candidates.length === 0) return;

      // Sort by utility-to-cost efficiency (lower difficulty occasionally picks 2nd best)
      candidates.sort((a, b) => (b.utility / Math.max(8, b.cost)) - (a.utility / Math.max(8, a.cost)));
      const pickIdx = (this.difficulty <= 2 && candidates.length > 1 && sim.rng.chance(0.28)) ? 1 : 0;
      const chosen = candidates[pickIdx];
      if (!chosen || chosen.utility < 30 || chosen.cost > this.socBudget) return;

      this.socBudget -= chosen.cost;
      this.actionsTaken++;
      this._executeAction(chosen, sim);
    }

    _executeAction(action, sim) {
      if (action.type === 'FAN_PERF') {
        sim.physics.fanPolicy = 'performance';
        sim.os.log('defense', 'ACTION', 'AI_PWM_COOLING',
          `Beyaz Şapkalı YZ soğutma profilini Performans moduna çekti (CPU ${sim.physics.temps.cpu.toFixed(1)}°C).`,
          'Termal kısıtlamayı önlemek için PWM fan eğrisi yükseltildi.'
        );
      } else if (action.type === 'FAN_BALANCED') {
        sim.physics.fanPolicy = 'balanced';
      } else if (action.type === 'RECOVERY') {
        const fixed = sim.os.runRecoveryPass(0.85);
        if (fixed > 0) {
          sim.recordDecision('defense', `SOC YZ acil sistem kurtarma başlattı (${fixed} düğüm onarıldı).`);
        }
      } else if (action.type === 'ISOLATE' && action.target) {
        const { unit, proc } = action.target;
        if (sim.os.isolateProcess(proc.pid, 'Beyaz Şapkalı YZ Risk Skoru')) {
          unit.isolated = true;
          unit.slowTimer = Math.max(unit.slowTimer, 2.4);
          sim.security.stats.isolations++;
          sim.spawnFloatText(unit.x, unit.y - 16, 'İZOLE!', '#38bdf8');
          sim.recordDecision('defense', `SOC YZ PID ${proc.pid} (${proc.name}) sürecini izole etti.`);
        }
      } else if (action.type === 'REVOKE_PRIV' && action.target) {
        const { unit, proc } = action.target;
        if (sim.os.revokePrivilege(proc.pid, 'Beyaz Şapkalı YZ Çekirdek Koruması')) {
          unit.ringRevoked = true;
          sim.security.stats.privRevokes++;
          sim.spawnFloatText(unit.x, unit.y - 16, 'YETKİ İPTAL', '#a855f7');
        }
      } else if (action.type === 'CGROUP_QUOTA' && action.target) {
        const { unit, proc } = action.target;
        sim.os.applyQuota(proc.pid, 0.50);
        unit.slowTimer = Math.max(unit.slowTimer, 2.2);
        sim.spawnFloatText(unit.x, unit.y - 16, 'KOTA %50', '#38bdf8');
        sim.os.log('defense', 'ACTION', 'AI_CGROUP',
          `SOC YZ PID ${proc.pid} (${proc.name}) için cgroups CPU kotası atadı.`,
          `Öncelik düşürüldü, veri yolu hızı %50 sınırlandı.`
        );
      } else if (action.type === 'RESET_HOOK' && action.target) {
        action.target.stunTimer = Math.max(0, action.target.stunTimer - 1.8);
        sim.spawnFloatText(action.target.x, action.target.y - 20, 'YENİDEN BAŞLAT', '#10b981');
        sim.os.log('defense', 'ACTION', 'AI_HOOK_RECOVER',
          `SOC YZ kesintiye uğrayan ${action.target.def.name} kancasını hızla yeniden başlattı.`,
          `Maliyet: 32 SOC Bütçesi`
        );
      }
    }

    getSnapshot() {
      return {
        difficulty: this.difficulty,
        socBudget: this.socBudget,
        timer: this.timer,
        actionsTaken: this.actionsTaken
      };
    }

    restoreSnapshot(s) {
      this.difficulty = s.difficulty;
      this.socBudget = s.socBudget;
      this.timer = s.timer;
      this.actionsTaken = s.actionsTaken;
    }
  }

  /**
   * RedTeamUtilityAI (for Defense Mode & Endless Defense):
   * Plays by the EXACT same attacker budget/reserve rules, assembling real malware combos!
   */
  class RedTeamUtilityAI {
    constructor(wave = 1) {
      this.reset(wave);
    }

    reset(wave = 1) {
      this.wave = wave;
      this.budget = 95 + wave * 28;
      this.reserve = 85 + wave * 35;
      this.spawnTimer = 1.4;
      this.waveEnded = false;
      this.deployedCount = 0;
    }

    step(dt, sim) {
      if (this.reserve > 0) {
        const gain = Math.min(this.reserve, (6.5 + this.wave * 0.7) * dt);
        this.budget += gain;
        this.reserve -= gain;
      }

      this.spawnTimer -= dt;
      if (this.spawnTimer > 0) return;

      // Determine smart combo based on observable defense composition
      const hasDiskAv = sim.defenses.some(d => d.type === 'av_sig');
      const hasQuota = sim.defenses.some(d => d.type === 'cgroups_quota');
      const hasMemGuard = sim.defenses.some(d => d.type === 'mem_guard');
      const hasTankOnBoard = sim.units.some(u => u.type === 'trojan');

      const pool = ['trojan', 'worm', 'adware', 'spyware', 'ransomware', 'virus'];
      if (this.wave >= 2) pool.push('botnet', 'cryptojacker');
      if (this.wave >= 3) pool.push('rootkit', 'fileless', 'logic_bomb');
      if (this.wave >= 4) pool.push('wiper');

      const affordable = pool.filter(id => GND.MALWARE_DEFS[id].cost <= this.budget);
      if (affordable.length === 0) {
        if (this.reserve <= 0.1) this.waveEnded = true;
        this.spawnTimer = 1.0;
        return;
      }

      // Utility-weighted pick
      let bestId = affordable[0];
      let bestScore = -1;
      for (const id of affordable) {
        const def = GND.MALWARE_DEFS[id];
        let score = 20 + sim.rng.range(0, 22);
        if (id === 'trojan' && !hasTankOnBoard) score += 32;
        if (id === 'fileless' && hasDiskAv && !hasMemGuard) score += 28;
        if (id === 'botnet' && hasQuota) score += 26;
        if (id === 'cryptojacker' && sim.physics.temps.cpu > sim.osWorld.tThrottle - 15) score += 24;
        if ((id === 'ransomware' || id === 'wiper') && hasTankOnBoard) score += 26;
        if (id === 'rootkit' && sim.defenses.length >= 4) score += 20;
        if (score > bestScore) {
          bestScore = score;
          bestId = id;
        }
      }

      const chosenDef = GND.MALWARE_DEFS[bestId];
      this.budget -= chosenDef.cost;
      this.deployedCount++;
      const routeIdx = this.deployedCount % sim.routes.length;
      sim._spawnMalwareInternal(bestId, routeIdx, null);
      this.spawnTimer = Math.max(0.85, 2.35 - this.wave * 0.14) + sim.rng.range(-0.25, 0.35);
    }

    getSnapshot() {
      return {
        wave: this.wave,
        budget: this.budget,
        reserve: this.reserve,
        spawnTimer: this.spawnTimer,
        waveEnded: this.waveEnded,
        deployedCount: this.deployedCount
      };
    }

    restoreSnapshot(s) {
      Object.assign(this, s);
    }
  }

  GND.WhiteHatUtilityAI = WhiteHatUtilityAI;
  GND.RedTeamUtilityAI = RedTeamUtilityAI;
})(window);
