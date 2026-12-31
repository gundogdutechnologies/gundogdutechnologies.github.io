(() => {
  "use strict";

  const config = window.GNDServices;
  const { read, write } = window.GND;
  const gamePath = encodeURIComponent(config.game);
  const storageKey = key => config.localQA ? "qa." + key : key;
  const queueKey = storageKey("onlineQueueV3");
  const profileKey = storageKey("onlineProfile");
  const runStatusKey = storageKey("runStatuses");
  const periods = ["day", "week", "month", "all"];
  const rankedRule = 6;
  const metrics = Array.isArray(config.metrics) && config.metrics.length ? [...config.metrics] : ["score", "wave"];

  let serviceState = config.apiBase ? "offline" : "unconfigured";
  let supportedMetrics = [];
  const seasonMetric = metric => metric.replace("_general","") + (`_v${rankedRule}` + (metric.endsWith("_general") ? "_general" : ""));
  let syncTask;
  let retryTimer;
  let retryDelay = 30000;
  let manifest;
  let checkTask;
  const listeners = new Set();

  const id = () => Array.from(crypto.getRandomValues(new Uint8Array(16)), n => n.toString(16).padStart(2, "0")).join("");
  const playerId = read("playerId", null) || id();
  write("playerId", playerId);
  const profile = () => read(profileKey, null);

  function emitStatus() {
    for (const fn of listeners) {
      try { fn(serviceState); } catch {}
    }
  }

  function setServiceState(next) {
    if (next !== serviceState) {
      serviceState = next;
      emitStatus();
    }
  }

  function setRunStatus(runId, status) {
    if (!runId) return;
    const map = read(runStatusKey, {});
    map[runId] = { status, at: Date.now() };
    const entries = Object.entries(map).sort((a, b) => (b[1]?.at || 0) - (a[1]?.at || 0)).slice(0, 30);
    write(runStatusKey, Object.fromEntries(entries));
    emitStatus();
  }

  function getRunStatus(runId) {
    if (!runId) return "local_only";
    const map = read(runStatusKey, {});
    return map[runId]?.status || "local_only";
  }

  function secureUrl(value) {
    const url = new URL(value);
    if (url.protocol !== "https:" || url.username || url.password || url.hash) throw Error("unavailable");
    return url;
  }

  async function request(path, options = {}) {
    if (!config.apiBase) throw Error("unconfigured");
    const headers = { Accept: "application/json" };
    if (options.body) headers["Content-Type"] = "application/json";
    if (options.token) headers.Authorization = "Bearer " + options.token;
    if (config.localQA && typeof config.requestQA === "function") {
      return config.requestQA(path, headers, options);
    }
    const url = secureUrl(config.apiBase.replace(/\/+$/, "") + path);
    return json(url, { headers, method: options.method, body: options.body && JSON.stringify(options.body) });
  }

  async function json(url, options = {}) {
    const response = await fetch(url, {
      ...options,
      redirect: "error",
      credentials: "omit",
      cache: "no-store",
      signal: AbortSignal.timeout(options.method === "POST" ? 20000 : 5000)
    });
    if (!response.ok) {
      const detail = await response.json().catch(() => null);
      throw Object.assign(Error("request_failed"), { status: response.status, reason: detail?.error });
    }
    return response.status === 204 ? null : response.json();
  }

  async function statusCheck() {
    if (config.versionManifest) {
      try {
        const value = await json(secureUrl(config.versionManifest));
        if (value && value.game === config.game) manifest = value;
      } catch { /* Local game always remains available offline. */ }
    }
    if (manifest?.maintenance === true) {
      setServiceState("maintenance");
    } else if (Number.isSafeInteger(manifest?.min_version_code) && manifest.min_version_code > config.versionCode) {
      setServiceState("update");
    } else if (config.apiBase) {
      try {
        const result = await request("/v1/games");
        const listed = result?.games?.[config.game];
        supportedMetrics = Array.isArray(listed) ? metrics.filter(m => listed.includes(seasonMetric(m))) : [];
        setServiceState(supportedMetrics.includes("score") ? "online" : "offline");
      } catch {
        supportedMetrics = [];
        setServiceState("offline");
      }
    } else {
      supportedMetrics = [];
      setServiceState("unconfigured");
    }
    return serviceState;
  }

  function status(force = false) {
    if (force) checkTask = null;
    checkTask ||= statusCheck().finally(() => { checkTask = null; });
    return checkTask;
  }

  async function register(name) {
    const normalized = name.trim();
    if (!normalized || [...normalized].length > 32 || profile()) throw Error("name");
    const result = await request("/v1/players", { method: "POST", body: { name: normalized } });
    if (typeof result.player_id !== "string" || typeof result.token !== "string") throw Error("unavailable");
    write(profileKey, { id: result.player_id, name: normalized, token: result.token });
    if (profile()?.id !== result.player_id) throw Error("storage");
    emitStatus();
    void sync();
  }

  async function removeAccount() {
    const identity = profile();
    if (!identity) return;
    await request("/v1/me", { method: "DELETE", token: identity.token });
    write(profileKey, null);
    write(queueKey, []);
    emitStatus();
  }

  async function ranking(period, metric = "score") {
    if (!periods.includes(period) || !metrics.includes(metric)) throw Error("unavailable");
    const key = storageKey("rank.v5.") + metric + "." + period;
    const cached = read(key, null);
    if (cached && Date.now() - cached.time < 60000) return cached;
    try {
      if (await status() !== "online") throw Error(serviceState);
      if (supportedMetrics.length && !supportedMetrics.includes(metric)) throw Error("unavailable");
      const response = await request("/v1/leaderboards/" + gamePath + "/" + encodeURIComponent(seasonMetric(metric)) + "?period=" + period);
      if (!Array.isArray(response.entries)) throw Error("unavailable");
      const result = { time: Date.now(), metric, period, entries: response.entries.slice(0, 100) };
      write(key, result);
      return result;
    } catch {
      return { metric, period, entries: cached?.entries ?? [], stale: true };
    }
  }

  async function personal(metric = "score") {
    const identity = profile();
    if (!metrics.includes(metric) || !identity || serviceState !== "online") return null;
    if (supportedMetrics.length && !supportedMetrics.includes(metric)) return null;
    const result = await request("/v1/me/" + gamePath + "/" + encodeURIComponent(seasonMetric(metric)), { token: identity.token }).catch(() => null);
    return profile()?.id === identity.id ? result : null;
  }

  const supportToken = read("supportToken", null) || id();
  write("supportToken", supportToken);

  function supportConfigured() {
    return Boolean(config.supportApiBase ||
      (config.localQA && config.apiBase && typeof config.requestQA === "function"));
  }

  async function supportRequest(method, locale, draft) {
    const base = config.supportApiBase || (config.localQA ? config.apiBase : "");
    if (!base) throw Error("unconfigured");
    if (config.localQA && !config.supportApiBase && typeof config.requestQA === "function") {
      const headers = { Accept: "application/json" };
      let route = "/api/support/tickets";
      let data;
      if (method === "POST") {
        headers["Content-Type"] = "application/json";
        data = {
          game_id: config.game,
          game_name: "GND Prismatic Defense",
          game_version: config.version,
          client_token: supportToken,
          locale,
          category: "other",
          ...draft
        };
      } else {
        route += "?client_token=" + encodeURIComponent(supportToken) + "&game_id=" + encodeURIComponent(config.game);
      }
      return config.requestQA(route, headers, {method, body: data});
    }
    const url = secureUrl(base.replace(/\/+$/, "") + "/api/support/tickets");
    const options = { method, headers: { Accept: "application/json" } };
    if (method === "POST") {
      options.headers["Content-Type"] = "application/json";
      options.body = JSON.stringify({
        game_id: config.game,
        game_name: "GND Prismatic Defense",
        game_version: config.version,
        client_token: supportToken,
        locale,
        category: "other",
        ...draft
      });
    } else {
      url.searchParams.set("client_token", supportToken);
      url.searchParams.set("game_id", config.game);
    }
    return json(url, options);
  }

  const supportQueueKey="supportQueueV3";
  let supportTask, supportTimer;
  function pendingSupport(){return read(supportQueueKey,[]);}
  async function flushSupport(){
    if(!supportConfigured() || document.hidden || !pendingSupport().length)return;
    if(supportTask)return supportTask;
    supportTask=(async()=>{
      for(const item of pendingSupport().slice(0,3)){
        try{
          const result = await supportRequest("POST", item.locale, {
            event_id: item.id,
            subject: item.subject,
            description: item.description
          });
          if(typeof result?.ticket_code!=="string")return;
          write(supportQueueKey,pendingSupport().filter(entry=>entry.id!==item.id));
          const sent=read("supportSentV3",{});sent[item.id]=result.ticket_code;
          write("supportSentV3",Object.fromEntries(Object.entries(sent).slice(-40)));
        }catch{return;}
      }
    })().finally(()=>{
      supportTask=null;clearTimeout(supportTimer);
      if(!document.hidden&&pendingSupport().length)supportTimer=setTimeout(()=>void flushSupport(),60000);
    });
    return supportTask;
  }
  async function queueSupport(locale,draft){
    const list=pendingSupport();
    let item=list.find(entry=>entry.subject===draft.subject&&entry.description===draft.description);
    if(!item){
      if(list.length>=40)throw Error("queue full");
      item={id:id(),locale,subject:draft.subject,description:draft.description,createdAt:Date.now()};
      list.push(item);write(supportQueueKey,list);
      if(!pendingSupport().some(entry=>entry.id===item.id))throw Error("storage");
    }
    await flushSupport();
    const code=read("supportSentV3",{})[item.id];
    return code?{ticket_code:code}:{queued:true};
  }
  window.addEventListener("online",()=>void flushSupport());
  document.addEventListener("visibilitychange",()=>{
    clearTimeout(supportTimer);if(!document.hidden)void flushSupport();
  });
  function openRun(spec) {
    return {id:spec?.runId||id(),ticks:0,rule:rankedRule,seed:spec?.seed,equip:[...(spec?.equip||[])],
      width:spec?.width,height:spec?.height,tutorial:Boolean(spec?.tutorial),actions:[],events:[]};
  }
  function mark(run,kind,details) {
    if(run && run.events.length<449)run.events.push([run.ticks,kind,details]);
  }
  function input(run,kind,args=[]) {
    if(!run || ![3,4,5,6].includes(run.rule))return;
    if(run.actions.length >= (run.rule >= 5 ? 700 : 220)){run.overflow=true;return;}
    run.actions.push([run.ticks,kind,args]);
  }
  function enqueue(run,score,wave,bestCombo) {
    if(!run?.id || ![3,4,5,6].includes(run.rule) || run.tutorial || run.overflow || !profile() ||
      run.equip.some(id=>!["refract","split"].includes(id)) ||
      !Number.isSafeInteger(score)||score<=0||!Number.isSafeInteger(wave)||wave<1||wave>100||
      run.ticks>108000 || !Array.isArray(run.actions)){
      if(run?.id)setRunStatus(run.id,"local_only");return "local_only";
    }
    const entries=read(queueKey,[]);
    if(entries.some(entry=>entry.event_id===run.id))return getRunStatus(run.id);
    const item={rule:run.rule,event_id:run.id,ticks:run.ticks,seed:run.seed,equip:run.equip,width:run.width,height:run.height,
      score,wave,combo:bestCombo,actions:run.actions};
    if(JSON.stringify(item).length > (run.rule >= 5 ? 28000 : 7800)){setRunStatus(run.id,"local_only");return "local_only";}
    entries.push(item);
    write(queueKey, entries);
    if (!read(queueKey, []).some(entry => entry.event_id === run.id)) {
      setRunStatus(run.id, "local_only");
      return "local_only";
    }
    setRunStatus(run.id, "queued");
    void sync();
    return "queued";
  }

  function schedule() {
    if (!config.apiBase || !profile() || document.hidden || !read(queueKey, []).length) return;
    clearTimeout(retryTimer);
    retryTimer = setTimeout(() => { void sync(); }, retryDelay);
    retryDelay = Math.min(retryDelay * 2, 600000);
  }

  async function flush() {
    const identity=profile();
    if(!identity||!config.apiBase||document.hidden||!read(queueKey,[]).length)return;
    if(await status()!=="online")return;
    for(const item of read(queueKey,[]).slice(0,4)){
      if(document.hidden||profile()?.id!==identity.id)return;
      try{
        let session=item.session;
        if(!session||session.expires_at<=Date.now()/1000+10){
          session=await request("/v1/sessions",{method:"POST",token:identity.token,
            body:{game:config.game,metric:"score_v"+item.rule}});
          write(queueKey,read(queueKey,[]).map(entry=>entry.event_id===item.event_id?{...entry,session}:entry));
        }
        const run={...item};delete run.session;
        const result=await request("/v1/prismatic_defense/v3/runs",{method:"POST",token:identity.token,
          body:{...run,session_id:session.session_id}});
        if(result?.ok!==true)return;
        if (profile()?.id !== identity.id) return;
        setRunStatus(item.event_id,result.pending?"review":"sent");
      }catch(error){
        if (error.status === 409 && error.reason === "invalid session") {
          write(queueKey, read(queueKey, []).map(entry =>
            entry.event_id === item.event_id ? {...entry, session: null} : entry));
          return;
        }
        if([400,409,422].includes(error.status))setRunStatus(item.event_id,"rejected");
        else return;
      }
      write(queueKey,read(queueKey,[]).filter(entry=>entry.event_id!==item.event_id));
      retryDelay=30000;
    }
  }

  function sync() {
    void flushSupport();
    syncTask ||= flush().finally(() => { syncTask = null; schedule(); });
    return syncTask;
  }

  window.addEventListener("online", () => { retryDelay = 30000; void status(true); void sync(); });
  window.addEventListener("offline", () => { if (config.apiBase) setServiceState("offline"); });
  document.addEventListener("visibilitychange", () => {
    clearTimeout(retryTimer);
    if (!document.hidden) void sync();
  });

  window.GNDCore = {
    config,
    metrics,
    supportedMetrics: () => [...supportedMetrics],
    playerId,
    profile: () => { const identity = profile(); return identity && { id: identity.id, name: identity.name }; },
    get serviceState() { return serviceState; },
    onStatusChange: fn => { listeners.add(fn); return () => listeners.delete(fn); },
    queueCount: () => read(queueKey, []).length,
    getRunStatus,
    status,
    register,
    removeAccount,
    ranking,
    personal,
    supportConfigured,
    supportRequest,
    queueSupport,pendingSupport,
    openRun,
    input,
    mark,
    enqueue,
    sync
  };
})();
