/* GND player, ranking and support API contract. Resonance records contain replayable wires. */
(() => {
  const key = name => 'gnd.resonance.' + name;
  const read = (name, fallback) => { try { return JSON.parse(localStorage.getItem(key(name))) ?? fallback; } catch { return fallback; } };
  const write = (name, value) => localStorage.setItem(key(name), JSON.stringify(value));
  const id = () => Array.from(crypto.getRandomValues(new Uint8Array(16)), n => n.toString(16).padStart(2, '0')).join('');
  const apiBase = window.GNDNative?.getBase() || '';
  let offlineMode = read('offlineMode',false);
  const metric = level => level===0?'completed':'level_' + String(level).padStart(2, '0');
  const profile = () => read('profile', null);
  const records = () => read('records', {});
  const queue = () => read('queue', []);
  const supportQueue = () => read('supportQueue', []);
  const supportToken = read('supportToken', null) || id();
  write('supportToken', supportToken);
  let status = apiBase ? 'offline' : 'unconfigured';
  let syncTask;
  const pendingRequests=new Map();
  window.gndNetworkResult=(requestId,result)=>{const pending=pendingRequests.get(requestId);if(!pending)return;pendingRequests.delete(requestId);clearTimeout(pending.timer);pending.resolve(result);};
  const points = (count, milliseconds) => Math.max(1, 100000000 - count * 10000000 - Math.min(milliseconds, 9999999));

  async function request(path, method='GET', body=null, token='') {
    if (offlineMode) throw Error('offline');
    if (!apiBase || !window.GNDNative) throw Error('unconfigured');
    const requestId=id();
    const response=await new Promise((resolve,reject)=>{const timer=setTimeout(()=>{pendingRequests.delete(requestId);reject(Error('offline'));},25000);pendingRequests.set(requestId,{resolve,timer});window.GNDNative.requestAsync(requestId,method,path,token,body?JSON.stringify(body):'');});
    const raw = JSON.parse(response);
    const data = raw.body ? JSON.parse(raw.body) : null;
    if (raw.status < 200 || raw.status >= 300) throw Object.assign(Error(data?.error || 'offline'), {status:raw.status});
    return data;
  }
  async function check() {
    if (offlineMode) return status='offline';
    if (!apiBase) return status='unconfigured';
    try { const result=await request('/v1/games');status=result.games?.resonance?.includes(metric(1))?'online':'unavailable'; }
    catch { status='offline'; }
    return status;
  }
  async function register(name) {
    if (profile()) throw Error('profile exists');
    const result=await request('/v1/players','POST',{name:name.trim()});
    if (!result.player_id || !result.token) throw Error('invalid profile');
    write('profile',{id:result.player_id,token:result.token,name:name.trim()});
    await sync();
  }
  function complete(level,wires,seconds) {
    if (!wires.length) return;
    const ms=Math.round(seconds*1000);
    const value=points(wires.length,ms);
    const previous=records();
    if (previous[level]?.value>=value) return;
    const item={event_id:id(),level,rule:6,wires:wires.map(({x1,y1,x2,y2,mat})=>({x1,y1,x2,y2,mat})),ms,value};
    previous[level]=item;
    write('records',previous);
    write('queue',[...queue().filter(old=>old.level!==level),item]);
    if (profile()) setTimeout(()=>void sync(),0);
  }
  async function ranking(level,period) {
    const cacheKey='rank.'+level+'.'+period;
    try {
      const data=await request('/v1/leaderboards/resonance/'+metric(level)+'?period='+period);
      write(cacheKey,data.entries);return {entries:data.entries,stale:false};
    } catch { return {entries:read(cacheKey,[]),stale:true}; }
  }
  async function personal(level) {
    const p=profile();if(!p)return null;
    return request('/v1/me/resonance/'+metric(level),'GET',null,p.token);
  }
  function supportPath() { return '/api/support/tickets?client_token='+supportToken+'&game_id=resonance'; }
  async function tickets() { return request(supportPath()); }
  async function submitSupport(subject,description,locale) {
    const item={event_id:id(),game_id:'resonance',game_name:'GND Resonance',game_version:'0.6',client_token:supportToken,locale,category:'other',subject,description};
    write('supportQueue',[...supportQueue(),item]);
    await sync();
    return read('sentSupport',{})[item.event_id] || null;
  }
  async function flush() {
    if (document.hidden || await check()!=='online') return;
    for(const item of supportQueue().slice(0,3)) {
      try {
        const result=await request('/api/support/tickets','POST',item);
        if(!result.ticket_code)return;
        const sent=read('sentSupport',{});sent[item.event_id]=result.ticket_code;write('sentSupport',sent);
        write('supportQueue',supportQueue().filter(old=>old.event_id!==item.event_id));
      } catch { return; }
    }
    const p=profile();if(!p)return;
    for (const item of queue().slice(0,4)) {
      try {
        const result=await request('/v1/resonance/runs','POST',item,p.token);
        if(!result.ok)return;
        write('queue',queue().filter(old=>old.event_id!==item.event_id));
      } catch(error) {
        if(error.status===422) {
          const rejected=read('rejected',[]);rejected.push(item.event_id);write('rejected',rejected.slice(-50));
          write('queue',queue().filter(old=>old.event_id!==item.event_id));
        } else return;
      }
    }
  }
  function sync() { if(!syncTask)syncTask=flush().finally(()=>{syncTask=null;});return syncTask; }
  async function removeAccount() {
    const p=profile();if(!p)return;
    await request('/v1/resonance/account','DELETE',null,p.token);
    write('profile',null);write('queue',[]);write('records',{});
  }
  window.GNDCore={read,write,profile:()=>{const p=profile();return p?{name:p.name,id:p.id}:null;},records,queueCount:()=>queue().length,supportCount:()=>supportQueue().length,check,register,complete,ranking,personal,tickets,submitSupport,sync,removeAccount,get status(){return status;},get offlineMode(){return offlineMode;},setOfflineMode(value){offlineMode=Boolean(value);write('offlineMode',offlineMode);return offlineMode?check():sync();}};
  window.addEventListener('online',()=>void sync());
  document.addEventListener('visibilitychange',()=>{if(!document.hidden)void sync();});
  setInterval(()=>void sync(),30000);
})();
