(() => {
  "use strict";
  const prisms = {
    refract:{name:["Kırıcı","Refractor"],icon:"◆",color:"#FF2BD6",hp:4,life:5.5,damage:2,price:0,sides:4,desc:["Kalkanı deler · iki kat hasar","Pierces shields · double damage"]},
    split:{name:["Çiftleyici","Splitter"],icon:"⑂",color:"#FFD447",hp:3,life:5.5,damage:1,price:0,sides:3,desc:["±0,22 radyan, iki ışın","±0.22 radians, two beams"]},
    reflect:{name:["Yansıtıcı","Reflector"],icon:"⬡",color:"#62DAFF",hp:7,life:8,damage:1,price:400,sides:6,desc:["Dayanıklı savunma, tek ışın","Durable defense, single beam"]},
    absorb:{name:["Emici","Absorber"],icon:"◉",color:"#65FFC0",hp:5,life:6,damage:0,capacity:5,price:750,sides:8,desc:["5 düşman enerjisi → 5 HP","5 hostile energy → 5 HP"]},
    focus:{name:["Yoğunlaştırıcı","Concentrator"],icon:"⟁",color:"#FF945E",hp:4,life:7,damage:5,capacity:3,price:1100,sides:5,desc:["3 düşman ışını → 5× hasar","3 hostile beams → 5× damage"]},
    phase:{name:["Faz","Phase"],icon:"✦",color:"#B8A0FF",hp:2,life:5,damage:1.5,price:1500,sides:4,desc:["Kalkanı aşan faz ışını","Shield-bypassing phase beam"]}
  };
  const upgrades = {
    armor:{name:["Çekirdek zırhı","Core armor"],step:10,max:5},
    durability:{name:["Kristal dayanıklılığı","Crystal durability"],step:1,max:3},
    lifetime:{name:["Prizma ömrü","Prism lifetime"],step:0.5,max:4},
    power:{name:["Lazer gücü","Laser power"],step:0.05,max:5},
    shock:{name:["Şok enerji kazanımı","Shock energy gain"],step:0.05,max:4},
    repair:{name:["Onarım verimi","Repair efficiency"],step:1,max:3,requires:"absorb"}
  };
  const enemies = {
    cyan:{hp:.915,speed:205,interval:2.5,radius:16,points:100},
    fast:{hp:.915,speed:255,interval:2,radius:16,points:120},
    shielded:{hp:2,speed:205,interval:2.9,radius:19,points:150},
    sniper:{hp:1.1,speed:325,interval:3.2,radius:15,points:165},
    splitter:{hp:1.6,speed:215,interval:2.6,radius:17,points:145},
    boss:{hp:18,speed:225,interval:1.9,radius:34,points:1000}
  };
  const attacks = { normal:{damage:20,durability:1},strong:{damage:25,durability:2},heavy:{damage:30,durability:3},shatter:{damage:20,durability:4,speed:195} };
  const rules = {version:3,dt:1/60,maxHP:100,maxPrisms:3,maxEnemies:18,maxLasers:48,maxHostile:30,maxBounces:3,maxVolley:2,
    boundary:.55,minLength:22,maxLength:145,coreClearance:8,enemyClearance:8,hitPadding:7,coreHitPadding:5,offscreen:30,
    placementQuantum:4,maxTrail:9,formation:{margin:44,top:52,rowGap:54,minWidth:140,rows:3,cols:6},
    attackTiming:{first:.8,jitter:2,intervalMin:.85,intervalSpread:.3,formationStagger:.14,volley:.12,heavyVolley:.16,shieldRefresh:6},
    movement:{descent:4.75,phase:1.45,patrolMin:28,patrolRange:24,edge:26},
    aim:{earlySpread:50,lateSpread:70,formationOffset:18},initialBeamBonus:9, splitAngle:.22, coreRadius:30, coreBottom:54,
    reflexSpeed:1.18, splitSpeed:1.08, maxBeamSpeed:600, shockTime:4.2, shockStart:25,shockCost:100,
    shockSlow:.48,shockLife:2.5,shockDurability:2,shockReflect:8,shockKill:9,shockAngle:14,
    comboMax:8,comboTime:3.2,angleBonus:50,waveBonus:200,waveDelay:1.4,upgradeEvery:5,repairHP:5,
    economy:{wave:15,enemy:2,reflection:3,milestone:10,reflectionCap:15,maxBalance:1000000000}};
  function multipliers(wave) {
    const n=Math.max(0,wave-1);
    return {attack:1+Math.min(.75,.025*n),health:1+Math.min(1.50,.045*n),fire:1+Math.min(.45,.012*n),speed:1+Math.min(.30,.008*n)};
  }
  function formation(wave){return {rows:Math.min(rules.formation.rows,1+Math.floor((wave+1)/2)),cols:Math.min(rules.formation.cols,3+Math.floor(wave/2))};}
  function enemyCount(wave){const layout=formation(wave);return layout.rows*layout.cols;}
  function attackFor(wave,shot,type) {
    if(wave>=2 && shot%5===0)return "shatter";
    if(wave>=16 && (shot+(type==="fast"?1:0))%4===0)return "heavy";
    if(wave>=4 && (shot+(type==="shielded"?1:0))%3===0)return "strong";
    return "normal";
  }
  function random(value){let x=value>>>0 || 1;x^=x<<13;x^=x>>>17;x^=x<<5;return x>>>0;}
  function emptyUpgrades(){return Object.fromEntries(Object.keys(upgrades).map(key=>[key,0]));}
  function normalizeUpgrades(value){return Object.fromEntries(Object.entries(upgrades).map(([key,def])=>[key,Math.max(0,Math.min(def.max,Number.isInteger(value?.[key])?value[key]:0))]));}
  function choices(levels,equip,seed){
    const pool=Object.keys(upgrades).filter(key=>levels[key]<upgrades[key].max && (!upgrades[key].requires || equip.includes(upgrades[key].requires)));
    for(let n=pool.length-1;n>0;n--){seed=random(seed);const index=seed%(n+1);[pool[n],pool[index]]=[pool[index],pool[n]];}
    return pool.slice(0,3);
  }
  function reward(completed,defeated,reflections){
    const e=rules.economy;
    if(![completed,defeated,reflections].every(n=>Number.isSafeInteger(n)&&n>=0))return 0;
    return Math.min(e.maxBalance,e.wave*completed+e.enemy*defeated+e.reflection*reflections+e.milestone*Math.floor(completed/5));
  }
  const prices={laser:[0,250,450,600],core:[0,500,750,1000],prism:[0,400,600,800],theme:[0,800,1400,2000],set:[2500,4000,5000]};
  const api={prisms,upgrades,enemies,attacks,rules,multipliers,formation,enemyCount,attackFor,random,emptyUpgrades,normalizeUpgrades,choices,reward,prices};
  if(typeof module!=="undefined")module.exports=api;
  else window.GNDBalance=api;
})();
