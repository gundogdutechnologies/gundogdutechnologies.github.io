/**
 * GND Override — Deterministic PRNG, Electrical Power (P = V * I),
 * Thermodynamics, PWM Fan Control, Bus Queueing & Detection Probability Engine
 * Gündoğdu Technologies (GND)
 */
(function (global) {
  'use strict';

  const GND = (global.GNDOverride = global.GNDOverride || {});

  /**
   * Seeded Mulberry32 PRNG for 100% deterministic simulation & replay across FPS/tiers.
   */
  class DeterministicRNG {
    constructor(seed = 0x9e3779b9) {
      this.initialSeed = seed >>> 0;
      this.state = seed >>> 0;
    }

    next() {
      let t = (this.state += 0x6d2b79f5);
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    }

    range(min, max) {
      return min + (max - min) * this.next();
    }

    int(min, maxInclusive) {
      return Math.floor(this.range(min, maxInclusive + 1));
    }

    chance(prob) {
      return this.next() < prob;
    }

    cloneState() {
      return { initialSeed: this.initialSeed, state: this.state };
    }

    restoreState(saved) {
      this.initialSeed = saved.initialSeed >>> 0;
      this.state = saved.state >>> 0;
    }
  }

  /**
   * Deterministic FNV-1a 32-bit hash for VFS integrity checks & replay state checksums.
   */
  function fnv1aHash(str) {
    let h = 0x811c9dc5;
    for (let i = 0; i < str.length; i++) {
      h ^= str.charCodeAt(i);
      h = Math.imul(h, 0x01000193);
    }
    return (h >>> 0).toString(16).padStart(8, '0');
  }

  /**
   * HardwarePhysicsEngine:
   * - Electrical Power: P = V * I across rails (12V ATX/EPS, V_core VRM, 3.3V/5V PCH)
   * - Thermodynamics: C_th * dT/dt = P_gen - (T - T_amb) / R_th(fanRPM)
   * - PWM Fan Control with first-order rotor inertia
   * - Thermal Throttling when T_cpu >= T_throttle
   * - M/M/1 Bus Bandwidth & Latency Queueing
   */
  class HardwarePhysicsEngine {
    constructor(osWorld) {
      this.osWorld = osWorld;
      this.reset(osWorld);
    }

    reset(osWorld) {
      this.osWorld = osWorld || this.osWorld;
      const w = this.osWorld;

      // Ambient & temperatures per component (°C)
      this.ambientTemp = w.tAmbient;
      this.temps = {
        cpu: w.tAmbient + 14,
        vrm: w.tAmbient + 16,
        gpu: w.tAmbient + 13,
        ram: w.tAmbient + 9,
        nvme: w.tAmbient + 12,
        chipset: w.tAmbient + 13,
        sata: w.tAmbient + 7,
        nic: w.tAmbient + 8,
        usb: w.tAmbient + 6,
        uefi: w.tAmbient + 5,
        cmos: w.tAmbient + 2,
        tpm: w.tAmbient + 5
      };

      // Electrical state (P = V * I)
      this.vCore = w.vCoreNominal;     // Volts (CPU VRM output)
      this.v12Rail = 12.0;             // Volts (ATX/EPS 12V rail)
      this.iCore = 18.0;               // Amperes on V_core
      this.i12Total = 4.5;             // Amperes on 12V rail
      this.powerCpuW = this.vCore * this.iCore;
      this.powerVrmLossW = 3.2;
      this.powerGpuW = 14.0;
      this.powerRamW = 4.5;
      this.powerNvmeW = 2.4;
      this.powerChipsetW = 5.0;
      this.powerFansW = 2.4;
      this.powerTotalW = 0;
      this.vrmEfficiency = 0.89;
      this.energyJoulesTotal = 0;

      // Thermal throttling & clocks
      this.throttleRatio = 1.0;        // 1.0 = full speed, down to 0.50 when hot
      this.effectiveClockGHz = w.baseClockGHz;
      this.isThrottling = false;
      this.thermalOverloadEvents = 0;

      // PWM Fan Controller
      this.fanPolicy = 'balanced';     // 'quiet' | 'balanced' | 'performance'
      this.fanDuty = 0.35;             // 0..1 PWM duty cycle
      this.cpuFanRPM = Math.round(w.fanMaxRPM * 0.35);
      this.gpuFanRPM = Math.round(w.fanMaxRPM * 0.25);
      this.sysFanRPM = Math.round(w.fanMaxRPM * 0.32);
      this.fanAngleCpu = 0;
      this.fanAngleGpu = 0;
      this.fanAngleSys = 0;

      // Bus bandwidth & M/M/1 queueing stats
      this.busStats = {};
      for (const b of GND.HARDWARE_BUSES) {
        this.busStats[b.id] = {
          id: b.id,
          maxGBs: b.maxGBs,
          usedGBs: 0,
          utilization: 0,
          baseLatencyNs: b.latencyNs,
          effectiveLatencyNs: b.latencyNs,
          queuedPackets: 0
        };
      }

      // Per-component activity levels (0..1) for renderer & telemetry
      this.activity = {
        cpu: 0.15,
        ram: 0.12,
        nvme: 0.08,
        gpu: 0.10,
        chipset: 0.12,
        nic: 0.10,
        usb: 0.05,
        sata: 0.04,
        vrm: 0.18
      };

      this._recomputeTotals();
    }

    _recomputeTotals() {
      this.powerTotalW =
        this.powerCpuW +
        this.powerVrmLossW +
        this.powerGpuW +
        this.powerRamW +
        this.powerNvmeW +
        this.powerChipsetW +
        this.powerFansW;
      // P = V * I => I = P / V
      this.iCore = this.vCore > 0 ? this.powerCpuW / this.vCore : 0;
      this.i12Total = this.v12Rail > 0 ? this.powerTotalW / this.v12Rail : 0;
    }

    /**
     * Step electrical, thermal, fan, throttling, and bus physics by fixed dt.
     * @param {number} dt Fixed timestep (1/60s)
     * @param {object} load Aggregated real load from VirtualOS & active processes/defenses
     */
    step(dt, load) {
      const w = this.osWorld;
      const cpuUtil = Math.max(0.04, Math.min(1.0, load.cpuUtil || 0.1));
      const ramUtil = Math.max(0.05, Math.min(1.0, load.ramUtil || 0.1));
      const gpuUtil = Math.max(0.04, Math.min(1.0, load.gpuUtil || 0.08));
      const diskIO = Math.max(0, load.diskWriteMBs || 0);
      const netIO = Math.max(0, load.netTrafficMBs || 0);
      const extraMalwarePowerW = Math.max(0, load.malwarePowerW || 0);
      const defensePowerW = Math.max(0, load.defensePowerW || 0);

      // 1. Dynamic Voltage & Frequency Scaling (DVFS) + Electrical Power (P = V * I)
      const loadVoltageBoost = 0.12 * cpuUtil;
      const throttleVoltDrop = (1 - this.throttleRatio) * 0.16;
      this.vCore = Math.max(0.78, w.vCoreNominal + loadVoltageBoost - throttleVoltDrop);

      // P_cpu = P_idle + P_dynamic * util * (V / V_nom)^2 * clockRatio + software dynamic draw
      const vRatioSq = (this.vCore / w.vCoreNominal) * (this.vCore / w.vCoreNominal);
      const baseCpuTdp = GND.BOARD_COMPONENTS.cpu.tdpMax * (w.cores / 8) * 0.65;
      const idleCpuW = 10 + w.cores * 0.8;
      this.powerCpuW =
        idleCpuW +
        baseCpuTdp * cpuUtil * vRatioSq * this.throttleRatio +
        extraMalwarePowerW * 0.55 +
        defensePowerW;

      // VRM conversion loss: eta drops slightly under heavy current draw
      const vrmLoadFactor = Math.min(1.2, this.powerCpuW / 145);
      this.vrmEfficiency = Math.max(0.80, 0.91 - 0.07 * vrmLoadFactor);
      this.powerVrmLossW = this.powerCpuW * (1 / this.vrmEfficiency - 1);

      // GPU, RAM, NVMe, Chipset, Fans power
      this.powerGpuW = 12 + 95 * gpuUtil + extraMalwarePowerW * 0.35;
      this.powerRamW = 2.8 + 11.5 * ramUtil;
      this.powerNvmeW = 1.6 + Math.min(8.5, diskIO * 0.025);
      this.powerChipsetW = 4.2 + Math.min(9.5, netIO * 0.03 + (load.busPressure || 0) * 4.0);
      this.powerFansW = 1.2 + 7.2 * (this.fanDuty * this.fanDuty);

      // Strict P = V * I relationship
      this._recomputeTotals();
      this.energyJoulesTotal += this.powerTotalW * dt;

      // 2. PWM Fan Curve & First-Order Rotor Inertia
      const maxHotTemp = Math.max(this.temps.cpu, this.temps.vrm - 4, this.temps.gpu - 6);
      let targetDuty = 0.28;
      if (this.fanPolicy === 'quiet') {
        targetDuty = 0.22 + Math.max(0, (maxHotTemp - 48) / (w.tThrottle - 44)) * 0.65;
      } else if (this.fanPolicy === 'performance') {
        targetDuty = 0.52 + Math.max(0, (maxHotTemp - 36) / (w.tThrottle - 36)) * 0.48;
      } else {
        targetDuty = 0.30 + Math.max(0, (maxHotTemp - 40) / (w.tThrottle - 40)) * 0.70;
      }
      targetDuty = Math.max(0.20, Math.min(1.0, targetDuty));
      this.fanDuty += (targetDuty - this.fanDuty) * Math.min(1, dt * 2.2);

      const targetCpuRPM = w.fanMaxRPM * this.fanDuty;
      const targetGpuRPM = w.fanMaxRPM * Math.max(0.18, Math.min(1, (this.temps.gpu - 34) / 48));
      const targetSysRPM = w.fanMaxRPM * 0.88 * this.fanDuty;

      // Rotor inertia tau = 0.8s
      const rotorAlpha = Math.min(1, dt / 0.8);
      this.cpuFanRPM += (targetCpuRPM - this.cpuFanRPM) * rotorAlpha;
      this.gpuFanRPM += (targetGpuRPM - this.gpuFanRPM) * rotorAlpha;
      this.sysFanRPM += (targetSysRPM - this.sysFanRPM) * rotorAlpha;

      // Visual rotor angles driven strictly by RPM (scaled perceptually so blades look crisp)
      this.fanAngleCpu = (this.fanAngleCpu + (this.cpuFanRPM / 60) * dt * 0.42) % (Math.PI * 2);
      this.fanAngleGpu = (this.fanAngleGpu + (this.gpuFanRPM / 60) * dt * 0.42) % (Math.PI * 2);
      this.fanAngleSys = (this.fanAngleSys + (this.sysFanRPM / 60) * dt * 0.38) % (Math.PI * 2);

      // 3. Thermodynamics: C_th * dT/dt = P_gen - (T - T_amb) / R_th(RPM)
      const rpmRatio = Math.max(0.15, Math.min(1.0, this.cpuFanRPM / Math.max(1, w.fanMaxRPM)));
      const rThCpu = w.thermalResBase * (1 + 1.35 * Math.pow(1 - rpmRatio, 1.25));
      const cThCpu = w.thermalCap;

      const dTcpu = (this.powerCpuW - (this.temps.cpu - this.ambientTemp) / rThCpu) / cThCpu;
      this.temps.cpu = Math.max(this.ambientTemp, Math.min(115, this.temps.cpu + dTcpu * dt));

      // VRM thermal coupling (VRM heat + small conduction from CPU)
      const rThVrm = (w.thermalResBase * 2.4) * (1 + 1.1 * (1 - rpmRatio));
      const dTvrm = (this.powerVrmLossW * 2.1 - (this.temps.vrm - this.ambientTemp) / rThVrm) / (cThCpu * 0.48);
      this.temps.vrm = Math.max(this.ambientTemp, Math.min(118, this.temps.vrm + dTvrm * dt));

      // GPU thermal model
      const gpuRpmRatio = Math.max(0.15, Math.min(1.0, this.gpuFanRPM / Math.max(1, w.fanMaxRPM)));
      const rThGpu = 0.46 * (1 + 1.2 * (1 - gpuRpmRatio));
      const dTgpu = (this.powerGpuW - (this.temps.gpu - this.ambientTemp) / rThGpu) / (cThCpu * 1.15);
      this.temps.gpu = Math.max(this.ambientTemp, Math.min(108, this.temps.gpu + dTgpu * dt));

      // RAM, NVMe, Chipset, SATA, NIC, USB temperatures
      this._stepSubTemp('ram', this.powerRamW, 1.35, 18, dt, rpmRatio);
      this._stepSubTemp('nvme', this.powerNvmeW, 2.3, 14, dt, rpmRatio);
      this._stepSubTemp('chipset', this.powerChipsetW, 2.1, 20, dt, rpmRatio);
      this._stepSubTemp('sata', 1.2 + diskIO * 0.006, 2.6, 16, dt, rpmRatio);
      this._stepSubTemp('nic', 1.5 + netIO * 0.015, 2.8, 12, dt, rpmRatio);
      this._stepSubTemp('usb', 1.1 + (load.usbTrafficMBs || 0) * 0.015, 2.8, 12, dt, rpmRatio);

      // 4. Thermal Throttling Calculation
      if (this.temps.cpu >= w.tThrottle) {
        const over = this.temps.cpu - w.tThrottle;
        const span = Math.max(4, w.tCritical - w.tThrottle);
        const targetThrottle = Math.max(0.50, 1.0 - (over / span) * 0.50);
        this.throttleRatio += (targetThrottle - this.throttleRatio) * Math.min(1, dt * 3.0);
        if (!this.isThrottling) {
          this.isThrottling = true;
          this.thermalOverloadEvents++;
        }
      } else {
        this.throttleRatio += (1.0 - this.throttleRatio) * Math.min(1, dt * 1.8);
        if (this.temps.cpu < w.tThrottle - 3) {
          this.isThrottling = false;
        }
      }
      this.effectiveClockGHz = w.baseClockGHz * this.throttleRatio;

      // 5. Bus Bandwidth & M/M/1 Queue Latency
      const trafficMap = load.busTrafficGBs || {};
      for (const b of GND.HARDWARE_BUSES) {
        const st = this.busStats[b.id];
        if (b.isPower || b.maxGBs <= 0) {
          st.utilization = Math.min(1, this.powerCpuW / 140);
          continue;
        }
        const rawGBs = Math.max(0, trafficMap[b.id] || 0);
        const capGBs = b.maxGBs * (0.65 + 0.35 * this.throttleRatio);
        const util = Math.min(0.98, rawGBs / Math.max(0.01, capGBs));
        st.usedGBs = Math.min(capGBs, rawGBs);
        st.utilization = util;
        // M/M/1 queueing latency inflation: L = L_0 * (1 + u / (1 - min(0.90, u)))
        const denom = Math.max(0.10, 1 - util);
        st.effectiveLatencyNs = Math.round(b.latencyNs * (1 + (util * util) / denom));
        st.queuedPackets = rawGBs > capGBs * 0.72 ? Math.ceil((rawGBs - capGBs * 0.72) * 18) : 0;
      }

      // 6. Component visual activity telemetry (0..1)
      this.activity.cpu = cpuUtil;
      this.activity.ram = ramUtil;
      this.activity.nvme = Math.min(1, 0.06 + diskIO / 220);
      this.activity.gpu = gpuUtil;
      this.activity.chipset = Math.min(1, 0.1 + (this.busStats.bus_cpu_pch.utilization || 0));
      this.activity.nic = Math.min(1, 0.08 + netIO / 140);
      this.activity.usb = Math.min(1, 0.04 + (load.usbTrafficMBs || 0) / 100);
      this.activity.sata = Math.min(1, 0.04 + (load.sataTrafficMBs || 0) / 90);
      this.activity.vrm = Math.min(1, this.powerCpuW / 140);
    }

    _stepSubTemp(key, powerW, rBase, cTh, dt, rpmRatio) {
      const rTh = rBase * (1 + 0.8 * (1 - rpmRatio));
      const dT = (powerW - (this.temps[key] - this.ambientTemp) / rTh) / cTh;
      this.temps[key] = Math.max(this.ambientTemp, Math.min(105, this.temps[key] + dT * dt));
    }

    /**
     * Detection Probability Model (TPR / FNR / FPR):
     * Evaluates true detection likelihood given observable process telemetry, defense capability,
     * OS signature strictness, Rootkit stealth aura, and CPU/thermal constraints.
     */
    computeDetectionProbability(proc, defenseDef, context) {
      // Disk-only AV cannot see pure fileless RAM processes!
      if (proc.fileless && !defenseDef.seesFileless) {
        return 0;
      }
      const osStrict = this.osWorld.signatureStrictness;
      const sigPart = proc.signatureScore * (0.55 + 0.45 * osStrict);
      const behaviorPart =
        (proc.entropy * 0.45 + Math.min(1, proc.ioWriteMBs / 180) * 0.35 + Math.min(1, proc.cpuDemand / 30) * 0.20);
      const baseProb = defenseDef.id === 'edr_heuristic'
        ? Math.max(sigPart, behaviorPart * 1.15)
        : (sigPart * 0.72 + behaviorPart * 0.35);

      // Stealth masking (Rootkit aura or signed Trojan masquerade)
      const stealthFactor = (context.maskedByRootkit && !defenseDef.seesStealth) ? 0.58 : 1.0;
      const exposeBonus = proc.exposed ? 0.32 : 0;

      // CPU starvation / thermal throttling degrades analysis accuracy (False Negative risk!)
      const analysisCapacity = Math.max(0.45, Math.min(1.0, (context.defenseCpuRatio || 1) * this.throttleRatio));
      // Adware queue noise adds analysis fatigue
      const noisePenalty = Math.max(0.65, 1.0 - (context.queueNoiseLevel || 0) * 0.25);

      return Math.max(0.05, Math.min(0.99, (baseProb + exposeBonus) * stealthFactor * analysisCapacity * noisePenalty));
    }

    /**
     * False Positive probability on normal user-space processes when queue noise or strict heuristics spike.
     */
    computeFalsePositiveProbability(legitProc, queueNoiseLevel) {
      if (legitProc.critical || legitProc.ring === 0) return 0;
      const base = 0.002 + queueNoiseLevel * 0.025 + (this.osWorld.signatureStrictness - 0.5) * 0.01;
      return Math.max(0, Math.min(0.18, base));
    }

    getSnapshot() {
      return {
        temps: { ...this.temps },
        vCore: this.vCore,
        v12Rail: this.v12Rail,
        iCore: this.iCore,
        i12Total: this.i12Total,
        powerCpuW: this.powerCpuW,
        powerVrmLossW: this.powerVrmLossW,
        powerGpuW: this.powerGpuW,
        powerRamW: this.powerRamW,
        powerNvmeW: this.powerNvmeW,
        powerChipsetW: this.powerChipsetW,
        powerFansW: this.powerFansW,
        powerTotalW: this.powerTotalW,
        vrmEfficiency: this.vrmEfficiency,
        energyJoulesTotal: this.energyJoulesTotal,
        throttleRatio: this.throttleRatio,
        effectiveClockGHz: this.effectiveClockGHz,
        isThrottling: this.isThrottling,
        fanPolicy: this.fanPolicy,
        fanDuty: this.fanDuty,
        cpuFanRPM: this.cpuFanRPM,
        gpuFanRPM: this.gpuFanRPM,
        sysFanRPM: this.sysFanRPM,
        activity: { ...this.activity },
        busStats: JSON.parse(JSON.stringify(this.busStats))
      };
    }

    restoreSnapshot(snap) {
      Object.assign(this.temps, snap.temps);
      this.vCore = snap.vCore;
      this.v12Rail = snap.v12Rail;
      this.iCore = snap.iCore;
      this.i12Total = snap.i12Total;
      this.powerCpuW = snap.powerCpuW;
      this.powerVrmLossW = snap.powerVrmLossW;
      this.powerGpuW = snap.powerGpuW;
      this.powerRamW = snap.powerRamW;
      this.powerNvmeW = snap.powerNvmeW;
      this.powerChipsetW = snap.powerChipsetW;
      this.powerFansW = snap.powerFansW;
      this.powerTotalW = snap.powerTotalW;
      this.vrmEfficiency = snap.vrmEfficiency;
      this.energyJoulesTotal = snap.energyJoulesTotal;
      this.throttleRatio = snap.throttleRatio;
      this.effectiveClockGHz = snap.effectiveClockGHz;
      this.isThrottling = snap.isThrottling;
      this.fanPolicy = snap.fanPolicy;
      this.fanDuty = snap.fanDuty;
      this.cpuFanRPM = snap.cpuFanRPM;
      this.gpuFanRPM = snap.gpuFanRPM;
      this.sysFanRPM = snap.sysFanRPM;
      Object.assign(this.activity, snap.activity);
      this.busStats = JSON.parse(JSON.stringify(snap.busStats));
    }
  }

  GND.DeterministicRNG = DeterministicRNG;
  GND.fnv1aHash = fnv1aHash;
  GND.HardwarePhysicsEngine = HardwarePhysicsEngine;
})(window);
