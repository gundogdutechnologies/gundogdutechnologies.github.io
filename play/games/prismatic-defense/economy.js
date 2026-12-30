(() => {
  "use strict";
  const B=window.GNDBalance;
  const {read,write}=window.GND;
  const key="combatEconomy";
  const cos=window.GNDCosmetics;
  const catalog=Object.entries(B.prisms).map(([id,def])=>({id:"prism:"+id,type:"types",value:id,name:def.name,price:def.price,def}));
  for(const [category,items] of Object.entries({core:cos.CORE_SKINS,prism:cos.PRISM_SKINS,laser:cos.LASER_SKINS,theme:Object.values(cos.THEMES)})){
    items.forEach((item,index)=>catalog.push({id:"skin:"+category+":"+item.id,type:category,value:item.id,name:item.name,price:B.prices[category][index] || 0,item}));
  }
  const sets=[
    {name:["Kutup Seti","Polar Set"],parts:{theme:"cryo",core:"lotus",prism:"astral",laser:"pulse"}},
    {name:["Güneş Seti","Solar Set"],parts:{theme:"solaris",core:"nova",prism:"radiant",laser:"hyper"}},
    {name:["Kozmik Set","Cosmic Set"],parts:{theme:"nebula",core:"aegis",prism:"obsidian",laser:"plasma"}}
  ];
  sets.forEach((set,index)=>catalog.push({id:"set:"+index,type:"set",name:set.name,parts:set.parts,price:B.prices.set[index]}));
  function owns(item,s=state()){
    if(!item)return false;
    if(s.owned.includes(item.id))return true;
    if(item.item){
      if(item.price===0 || Object.values(window.GND.loadout).includes(item.value))return true;
      return cos.isUnlocked(item.item,read("stats",{}),new Set(read("unlockedCosmetics",[])));
    }
    return false;
  }
  function state(){
    const raw=read(key,{});
    const valid=Number.isSafeInteger(raw.balance)&&raw.balance>=0&&raw.balance<=B.rules.economy.maxBalance;
    const own=Array.isArray(raw.owned)?raw.owned.filter(x=>typeof x==="string"):[];
    return {balance:valid?raw.balance:0,owned:[...new Set(["prism:refract","prism:split",...own])],
      receipts:Array.isArray(raw.receipts)?raw.receipts.filter(x=>typeof x==="string"):[],
      history:Array.isArray(raw.history)?raw.history.slice(-100):[],
      purchases:Array.isArray(raw.purchases)?raw.purchases.filter(entry=>catalog.some(item=>item.id===entry.id)&&Number.isSafeInteger(entry.price)&&entry.price>=0):
        (Array.isArray(raw.history)?raw.history.filter(entry=>Number.isSafeInteger(entry.price)):[]),
      equipment:Array.isArray(raw.equipment)?raw.equipment:["refract","split"]};
  }
  function normalizeEquipment(ids) {
    const owned=state().owned;
    const extra=(Array.isArray(ids)?ids:[]).find(id=>id!=="refract"&&id!=="split"&&Object.hasOwn(B.prisms,id)&&owned.includes("prism:"+id));
    return extra?["refract","split",extra]:["refract","split"];
  }
  function equip(ids){
    const s=state();s.equipment=normalizeEquipment(ids);write(key,s);return true;
  }
  function equipment(){return normalizeEquipment(state().equipment);}
  function buy(id){
    const item=catalog.find(entry=>entry.id===id);if(!item)return "failed";
    const price=item.price,s=state();
    if(owns(item,s))return "owned";
    if(!Number.isSafeInteger(price)||price<0||s.balance<price)return "insufficient";
    s.balance-=price;s.owned.push(id);
    if(item.parts)for(const [cat,value] of Object.entries(item.parts)){const part="skin:"+cat+":"+value;if(!s.owned.includes(part))s.owned.push(part); }const purchase={id,price,at:Date.now()};s.purchases.push(purchase);s.history.push(purchase);s.history=s.history.slice(-100);
    write(key,s);if(item.item || item.parts){const unlocked=new Set(read("unlockedCosmetics",[]));if(item.item)unlocked.add(item.value);else Object.values(item.parts).forEach(value=>unlocked.add(value));write("unlockedCosmetics",[...unlocked]);}return read(key,{}).owned?.includes(id)?"ok":"failed";
  }
  function reward(id,completed,defeated,reflections,wave){
    const s=state();
    if(!/^[a-f0-9]{32}$/.test(id)||s.receipts.includes(id)|| ![completed,defeated,reflections,wave].every(n=>Number.isSafeInteger(n)&&n>=0)||completed>wave||reflections>wave*B.rules.economy.reflectionCap||defeated>wave*B.rules.maxEnemies)return false;
    const amount=B.reward(completed,defeated,reflections);
    s.balance=Math.min(B.rules.economy.maxBalance,s.balance+amount);
    s.receipts.push(id);s.history.push({id,amount,at:Date.now()});s.history=s.history.slice(-100);
    write(key,s);return read(key,{}).receipts?.includes(id)===true;
  }
  function doubleReward(id,amount){
    const s=state(),receipt=id+":double";
    if(!s.receipts.includes(id)||s.receipts.includes(receipt)||!Number.isSafeInteger(amount)||amount<=0)return false;
    s.balance=Math.min(B.rules.economy.maxBalance,s.balance+amount);s.receipts.push(receipt);
    s.history.push({id:receipt,amount,at:Date.now()});s.history=s.history.slice(-100);write(key,s);return true;
  }
  window.GNDEconomy={state,buy,equip,equipment,normalizeEquipment,reward,doubleReward,catalog,owns};
})();
