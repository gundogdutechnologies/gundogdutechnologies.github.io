/**
 * GND Override — Executable Security Engine & Safe Declarative Rule Evaluator
 * Zero eval() / Zero new Function(). Every rule evaluates live VirtualOS process structs
 * and mutates simulation state with verifiable audit trails.
 * Gündoğdu Technologies (GND)
 */
(function (global) {
  'use strict';

  const GND = (global.GNDOverride = global.GNDOverride || {});

  const ALLOWED_FIELDS = Object.freeze([
    'entropy',
    'signatureScore',
    'suspicionScore',
    'cpuDemand',
    'ramMB',
    'ioWriteMBs',
    'ring',
    'fileless',
    'signed'
  ]);

  const ALLOWED_OPS = Object.freeze(['>', '>=', '<', '<=', '==', '!=']);
  const ALLOWED_ACTIONS = Object.freeze(['isolate', 'throttle', 'revoke_priv', 'expose', 'quarantine_dmg']);

  const DEFAULT_RULES = Object.freeze([
    {
      id: 'rule_ransom_entropy',
      name: 'Yüksek Entropili Disk Yazımı İzolasyonu',
      enabled: true,
      field: 'entropy',
      op: '>=',
      value: 0.85,
      action: 'isolate',
      cooldownSec: 4.5,
      desc: 'Fidye yazılımı benzeri yüksek entropili dosya yazımlarını tespit edip işlemi kum havuzuna izole eder.'
    },
    {
      id: 'rule_ring0_revoke',
      name: 'Yetkisiz Ring-0 Kanca Yetki İptali',
      enabled: true,
      field: 'ring',
      op: '==',
      value: 0,
      action: 'revoke_priv',
      cooldownSec: 5.0,
      desc: 'İmzasız çekirdek (Ring 0) erişim girişimlerinin yetkisini Ring 3 seviyesine düşürür.'
    },
    {
      id: 'rule_cpu_quota',
      name: 'Aşırı CPU Tüketimi (cgroups Kotası)',
      enabled: true,
      field: 'cpuDemand',
      op: '>=',
      value: 20,
      action: 'throttle',
      cooldownSec: 3.5,
      desc: 'Cryptojacker benzeri aşırı işlemci tüketimini cgroups kotasıyla sınırlar.'
    },
    {
      id: 'rule_fileless_mem',
      name: 'Dosyasız Bellek İncelemesi',
      enabled: true,
      field: 'fileless',
      op: '==',
      value: true,
      action: 'expose',
      cooldownSec: 4.0,
      desc: 'Yalnızca RAM üzerinde çalışan imzasız süreçleri işaretleyerek EDR görünürlüğünü artırır.'
    }
  ]);

  /**
   * Validates a custom declarative security rule safely (no arbitrary JS execution).
   */
  function validateRule(rule) {
    if (!rule || typeof rule !== 'object') return { ok: false, error: 'Geçersiz kural nesnesi' };
    if (!ALLOWED_FIELDS.includes(rule.field)) return { ok: false, error: `Desteklenmeyen alan: ${rule.field}` };
    if (!ALLOWED_OPS.includes(rule.op)) return { ok: false, error: `Desteklenmeyen operatör: ${rule.op}` };
    if (!ALLOWED_ACTIONS.includes(rule.action)) return { ok: false, error: `Desteklenmeyen eylem: ${rule.action}` };
    const name = String(rule.name || 'Özel Kural').trim().slice(0, 64);
    let val = rule.value;
    if (rule.field === 'fileless' || rule.field === 'signed') {
      val = val === true || val === 'true' || val === 1;
    } else {
      val = Number(val);
      if (!Number.isFinite(val)) return { ok: false, error: 'Sayısal eşik geçersiz' };
    }
    return {
      ok: true,
      rule: {
        id: String(rule.id || `custom_${Date.now()}`).replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 32),
        name,
        enabled: rule.enabled !== false,
        field: rule.field,
        op: rule.op,
        value: val,
        action: rule.action,
        cooldownSec: Math.max(2.0, Math.min(15.0, Number(rule.cooldownSec) || 4.0)),
        desc: String(rule.desc || 'Kullanıcı tanımlı güvenli sanal politika kuralı.').slice(0, 140)
      }
    };
  }

  /**
   * Pure deterministic rule condition check against a live VirtualOS process.
   */
  function matchesCondition(proc, rule) {
    const lhs = proc[rule.field];
    const rhs = rule.value;
    switch (rule.op) {
      case '>':  return lhs > rhs;
      case '>=': return lhs >= rhs;
      case '<':  return lhs < rhs;
      case '<=': return lhs <= rhs;
      case '==': return lhs === rhs;
      case '!=': return lhs !== rhs;
      default:   return false;
    }
  }

  /**
   * Generates verifiable human-readable pseudocode representation of a declarative rule.
   */
  function formatRuleCode(rule) {
    return `policy("${rule.id}"): if (proc.${rule.field} ${rule.op} ${JSON.stringify(rule.value)} && !proc.signed) => ${rule.action}(proc.pid);`;
  }

  class SecurityEngine {
    constructor(customRules) {
      this.rules = [];
      this.ruleCooldowns = {};
      this.stats = {
        scansTotal: 0,
        truePositives: 0,
        falseNegatives: 0,
        falsePositives: 0,
        isolations: 0,
        quarantines: 0,
        privRevokes: 0,
        policyTriggers: 0
      };
      this.setRules(customRules || DEFAULT_RULES);
    }

    setRules(rulesList) {
      this.rules = [];
      for (const r of (rulesList || DEFAULT_RULES)) {
        const res = validateRule(r);
        if (res.ok) this.rules.push(res.rule);
      }
      this.ruleCooldowns = {};
    }

    resetStats() {
      this.ruleCooldowns = {};
      for (const k of Object.keys(this.stats)) this.stats[k] = 0;
    }

    /**
     * Evaluate declarative security policy rules on active VirtualOS processes.
     * Consumes real detection capacity and mutates real OS + unit state.
     */
    evaluatePolicies(dt, sim) {
      for (const id of Object.keys(this.ruleCooldowns)) {
        this.ruleCooldowns[id] = Math.max(0, this.ruleCooldowns[id] - dt);
      }

      const os = sim.os;
      const physics = sim.physics;
      // Policies only fire when at least one active security hook is online and CPU is not deadlocked
      const onlineHooks = sim.defenses.filter(d => d.stunTimer <= 0).length;
      if (onlineHooks === 0 || os.defenseCpuRatio < 0.25) return;

      for (const rule of this.rules) {
        if (!rule.enabled) continue;
        if ((this.ruleCooldowns[rule.id] || 0) > 0) continue;

        for (const unit of sim.units) {
          const proc = os.getProcessByPid(unit.pid);
          if (!proc || proc.signed) continue;
          if (!matchesCondition(proc, rule)) continue;

          // Must be detectable by at least one nearby or system-wide sensor
          if (proc.fileless && !sim.defenses.some(d => d.stunTimer <= 0 && d.def.seesFileless)) {
            continue;
          }

          // Probability gate based on CPU/thermal capacity
          const execProb = Math.min(0.95, 0.55 * os.defenseCpuRatio * physics.throttleRatio + 0.35);
          if (!sim.rng.chance(execProb)) {
            this.stats.falseNegatives++;
            continue;
          }

          this.ruleCooldowns[rule.id] = rule.cooldownSec;
          this.stats.policyTriggers++;
          this._executeRuleAction(rule, proc, unit, sim);
          break;
        }
      }
    }

    _executeRuleAction(rule, proc, unit, sim) {
      const os = sim.os;
      if (rule.action === 'isolate') {
        if (os.isolateProcess(proc.pid, `Politika: ${rule.name}`)) {
          unit.slowTimer = Math.max(unit.slowTimer, 2.2);
          unit.isolated = true;
          this.stats.isolations++;
          sim.recordDecision('defense', `Kural [${rule.name}] PID ${proc.pid} sürecini izole etti.`);
        }
      } else if (rule.action === 'throttle') {
        os.applyQuota(proc.pid, 0.50);
        unit.slowTimer = Math.max(unit.slowTimer, 2.0);
        os.log('defense', 'ACTION', 'POLICY_QUOTA',
          `Kural [${rule.name}] PID ${proc.pid} için cgroups kotası uyguladı.`,
          formatRuleCode(rule)
        );
      } else if (rule.action === 'revoke_priv') {
        if (os.revokePrivilege(proc.pid, `Politika: ${rule.name}`)) {
          unit.ringRevoked = true;
          this.stats.privRevokes++;
        }
      } else if (rule.action === 'expose') {
        proc.exposed = true;
        proc.suspicionScore = Math.min(1, proc.suspicionScore + 0.35);
        os.log('defense', 'INFO', 'POLICY_EXPOSE',
          `Kural [${rule.name}] PID ${proc.pid} (${proc.name}) davranışını açığa çıkardı.`,
          formatRuleCode(rule)
        );
      } else if (rule.action === 'quarantine_dmg') {
        sim.applyTerminationDamage(unit, 26, '#a855f7', `Politika: ${rule.name}`);
      }
    }

    /**
     * Evaluate a single security hook's scan/inspection against a candidate unit.
     * Implements real TPR / FNR / FPR modeling.
     */
    evaluateHookScan(hook, unit, sim) {
      const os = sim.os;
      const proc = os.getProcessByPid(unit.pid);
      if (!proc) return { detected: false, reason: 'no_proc' };

      this.stats.scansTotal++;
      const maskedByRootkit = sim.isUnitMaskedByRootkit(unit);
      const queueNoiseLevel = sim.getQueueNoiseLevel();

      const prob = sim.physics.computeDetectionProbability(proc, hook.def, {
        maskedByRootkit,
        defenseCpuRatio: os.defenseCpuRatio,
        queueNoiseLevel
      });

      if (prob <= 0) {
        this.stats.falseNegatives++;
        return { detected: false, reason: 'blind_fileless' };
      }

      // Honeypot & EDR boost suspicion deterministically when scanning
      const roll = sim.rng.next();
      if (roll <= prob) {
        this.stats.truePositives++;
        proc.suspicionScore = Math.min(1.0, proc.suspicionScore + 0.14);
        return { detected: true, confidence: prob };
      } else {
        this.stats.falseNegatives++;
        return { detected: false, reason: 'evaded_fnr', confidence: prob };
      }
    }

    /**
     * Periodic False-Positive check when Adware floods analysis queues.
     */
    checkFalsePositive(sim) {
      const noise = sim.getQueueNoiseLevel();
      if (noise < 0.25) return;
      const legitApps = sim.os.processes.filter(p => p.kind === 'user_app' && p.state === GND.PROC_STATES.RUNNING);
      if (legitApps.length === 0) return;
      const sample = legitApps[sim.rng.int(0, legitApps.length - 1)];
      const fpProb = sim.physics.computeFalsePositiveProbability(sample, noise);
      if (sim.rng.chance(fpProb)) {
        this.stats.falsePositives++;
        sim.os.isolateProcess(sample.pid, 'Yanlış Pozitif (Kuyruk Gürültüsü)');
        sim.os.systemStability = Math.max(0, sim.os.systemStability - 1.5);
        sim.os.log('defense', 'WARN', 'FALSE_POSITIVE',
          `Yanlış Pozitif! Meşru süreç ${sample.name} (PID ${sample.pid}) hatalı izole edildi.`,
          `Kuyruk gürültüsü: %${Math.round(noise * 100)} | Olasılık: ${(fpProb * 100).toFixed(1)}%`
        );
      }
    }
  }

  GND.ALLOWED_RULE_FIELDS = ALLOWED_FIELDS;
  GND.ALLOWED_RULE_OPS = ALLOWED_OPS;
  GND.ALLOWED_RULE_ACTIONS = ALLOWED_ACTIONS;
  GND.DEFAULT_SECURITY_RULES = DEFAULT_RULES;
  GND.validateSecurityRule = validateRule;
  GND.formatRuleCode = formatRuleCode;
  GND.SecurityEngine = SecurityEngine;
})(window);
