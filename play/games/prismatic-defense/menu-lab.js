(() => {
  "use strict";
  const B = typeof module === "undefined" ? window.GNDBalance : require("./balance.js");
  const TYPES = Object.keys(B.prisms);
  const COLORS = ["#7CF6FF","#FF75DC","#FFD447","#80FFC2","#BBA6FF","#FF9E65"];
  const LIMITS = Object.freeze({temporary:6,depth:8,rays:16,segments:64,particles:96,rings:12,idle:15,reset:2});
  const clamp = (v,min,max) => Math.max(min,Math.min(max,v));
  const angleDelta = (a,b) => Math.atan2(Math.sin(b-a),Math.cos(b-a));
  function reflect(dx,dy,angle) {
    const nx=-Math.sin(angle),ny=Math.cos(angle),dot=dx*nx+dy*ny;
    return [dx-2*dot*nx,dy-2*dot*ny];
  }
  function raySegment(x,y,dx,dy,p) {
    const sx=p.x2-p.x1,sy=p.y2-p.y1,denom=dx*sy-dy*sx;
    if(Math.abs(denom)<1e-8)return Infinity;
    const ax=p.x1-x,ay=p.y1-y;
    const t=(ax*sy-ay*sx)/denom,u=(ax*dy-ay*dx)/denom;
    return t>.15&&u>=-1e-7&&u<=1+1e-7?t:Infinity;
  }
  function rayCircle(x,y,dx,dy,c) {
    const ox=x-c.x,oy=y-c.y,along=ox*dx+oy*dy,disc=along*along-(ox*ox+oy*oy-c.r*c.r);
    if(disc<0)return Infinity;
    const t=-along-Math.sqrt(disc);
    return t>.15?t:Infinity;
  }
  function blend(a,b) {
    const aa=parseInt(a.slice(1),16),bb=parseInt(b.slice(1),16);
    const mix=shift=>Math.round(((aa>>shift)&255)*.36+((bb>>shift)&255)*.64);
    return "#"+((mix(16)<<16)|(mix(8)<<8)|mix(0)).toString(16).padStart(6,"0");
  }
  function createModel() {
    let width=340,height=210,time=0,lastAttention=0,dirty=false,resetTime=-1,seq=3,coreGlow=0,charge=0,emissionClock=0;
    const core={x:170,y:105,r:48};
    const prisms=[],freePrisms=Array.from({length:LIMITS.temporary+2},()=>({}));
    const emitters=Array.from({length:3},()=>({}));
    const homes=[{},{}];
    const rays=Array.from({length:LIMITS.rays},()=>({}));
    const segments=Array.from({length:LIMITS.segments},()=>({}));
    const particles=Array.from({length:LIMITS.particles},()=>({life:0}));
    const rings=Array.from({length:LIMITS.rings},()=>({life:0}));
    let segmentCount=0,rayCount=0,pulseNumber=0,particleLimit=LIMITS.particles,coreHits=0;
    const statistics={reflections:0,absorptions:0,focusShots:0,coreHits:0,splitCount:0,maxDepth:0,resets:0};
    let onEnergy=null;
    function source(index,x,y,tx,ty,color) {
      const dx=tx-x,dy=ty-y,n=Math.hypot(dx,dy)||1;
      Object.assign(emitters[index],{x,y,dx:dx/n,dy:dy/n,color});
    }
    function updateHome(index) {
      const x=width*(index===0?.18:.82),y=height*.51;
      const source=emitters[index],ox=core.x-x,oy=core.y-y,ol=Math.hypot(ox,oy)||1;
      const nx=source.dx-ox/ol,ny=source.dy-oy/ol;
      Object.assign(homes[index],{x,y,angle:Math.atan2(ny,nx)+Math.PI/2,length:Math.min(width*.19,height*.55,80)});
    }
    function home(index){return homes[index];}
    function configureGeometry(w,h) {
      width=Math.max(1,w);height=Math.max(1,h);
      core.x=width*.5;core.y=height*.50;core.r=Math.max(18,Math.min(63,width*.148,height*.32));
      source(0,2,height*.13,width*.18,height*.51,"#75F7FF");
      source(1,width-2,height*.16,width*.82,height*.51,"#B8E8FF");
      source(2,2,height*.88,width*.18,height*.51,"#FFC57F");
      updateHome(0);updateHome(1);
    }
    function endpoints(p) {
      const dx=Math.cos(p.angle)*p.length*.5,dy=Math.sin(p.angle)*p.length*.5;
      p.x1=p.x-dx;p.y1=p.y-dy;p.x2=p.x+dx;p.y2=p.y+dy;
    }
    function setType(p,type) {
      const def=B.prisms[type];
      p.mode=type;p.energy=0;p.emit=0;p.emitSource=-1;
      p.maxLife=def.life;p.life=def.life-.3;p.maxHits=def.hp;p.hitsLeft=def.hp;p.flash=.18;
    }
    function makePrism(id,mode,x,y,angle,length,permanent) {
      let p=freePrisms.pop();
      if(!p){const index=prisms.findIndex(v=>!v.permanent);if(index<0)return null;p=prisms.splice(index,1)[0];}
      Object.assign(p,{id,x,y,angle,length,permanent,manual:false,fade:1,flash:0});
      setType(p,mode);p.flash=0;endpoints(p);prisms.push(p);return p;
    }
    function clearEffects() {
      for(const p of particles)p.life=0;
      for(const ring of rings)ring.life=0;
      segmentCount=rayCount=0;charge=coreGlow=0;
    }
    function reset(initial=true) {
      for(const p of prisms)freePrisms.push(p);
      prisms.length=0;seq=3;clearEffects();
      if(initial){time=0;pulseNumber=0;emissionClock=0;for(const key of Object.keys(statistics))statistics[key]=0;}
      configureGeometry(width,height);
      for(let i=0;i<2;i++){
        const a=home(i);makePrism(i+1,i===0?"refract":"split",a.x,a.y,a.angle,a.length,true);
      }
      resetTime=-1;dirty=false;lastAttention=time;
      trace(false);
    }
    function resize(w,h) {
      const prevW=width,prevH=height;
      if(Math.abs(w-prevW)<.25&&Math.abs(h-prevH)<.25)return;
      configureGeometry(w,h);
      for(const p of prisms){
        p.x=clamp(p.x*width/prevW,0,width);p.y=clamp(p.y*height/prevH,0,height);
        p.length=clamp(p.length*Math.min(width/prevW,height/prevH),12,Math.hypot(width,height));
        endpoints(p);
      }
      if(!dirty)for(let i=0;i<2;i++){const p=prisms[i];if(p){Object.assign(p,home(i));endpoints(p);}}
      trace(false);
    }
    function activity() {
      lastAttention=time;dirty=true;
      if(resetTime>=0){resetTime=-1;for(const p of prisms)p.fade=1;}
    }
    function burst(x,y,color,count=12,strength=85) {
      for(let i=0;i<particleLimit&&count>0;i++){
        const p=particles[i];if(p.life>0)continue;count--;
        const a=Math.random()*Math.PI*2,s=strength*(.35+Math.random()*.65);
        Object.assign(p,{x,y,vx:Math.cos(a)*s,vy:Math.sin(a)*s,life:.3+Math.random()*.5,maxLife:.8,size:1+Math.random()*2.3,color,fragment:i%3===0});
      }
    }
    function ring(x,y,color,power=1) {
      const r=rings.find(r=>r.life<=0);if(!r)return;
      Object.assign(r,{x,y,color,life:.85,maxLife:.85,power});
    }
    function corePulse(power=1,color="#7CF6FF"){
      activity();coreGlow=clamp(coreGlow+.42*power,0,1);
      ring(core.x,core.y,color,power);burst(core.x,core.y,color,Math.ceil(12*power),95*power);
    }
    function add(x1,y1,x2,y2,mode) {
      const x=(x1+x2)*.5,y=(y1+y2)*.5,length=Math.hypot(x2-x1,y2-y1);
      if(length<16||!B.prisms[mode])return null;
      activity();const p=makePrism(seq++,mode,x,y,Math.atan2(y2-y1,x2-x1),length,false);
      if(p){p.manual=true;p.flash=.2;burst(x,y,B.prisms[mode].color,10);}
      return p;
    }
    function move(p,x,y){if(!prisms.includes(p))return;activity();p.manual=true;p.x=clamp(x,0,width);p.y=clamp(y,0,height);endpoints(p);}
    function rotate(p,angle){if(!prisms.includes(p))return;activity();p.manual=true;p.angle=angle;p.flash=.16;endpoints(p);}
    function cycle(p){if(!prisms.includes(p))return;activity();setType(p,TYPES[(TYPES.indexOf(p.mode)+1)%TYPES.length]);burst(p.x,p.y,B.prisms[p.mode].color,12);}
    function hitPrism(x,y){
      for(let i=prisms.length-1;i>=0;i--){
        const p=prisms[i];if(p.fade<.25)continue;
        const dx=p.x2-p.x1,dy=p.y2-p.y1,t=clamp(((x-p.x1)*dx+(y-p.y1)*dy)/(dx*dx+dy*dy||1),0,1);
        if(Math.hypot(x-p.x1-t*dx,y-p.y1-t*dy)<=15)return p;
      }
      return null;
    }
    function boundary(x,y,dx,dy) {
      const tx=dx>1e-8?(width-x)/dx:dx<-1e-8?-x/dx:Infinity;
      const ty=dy>1e-8?(height-y)/dy:dy<-1e-8?-y/dy:Infinity;
      return Math.max(0,Math.min(tx,ty));
    }
    function enqueue(x,y,dx,dy,color,energy,depth,split,sourceId,pulse) {
      if(rayCount>=LIMITS.rays)return false;
      Object.assign(rays[rayCount++],{x,y,dx,dy,color,energy,depth,split,sourceId,pulse});return true;
    }
    function record(x,y,bx,by,color,energy,depth) {
      if(segmentCount>=LIMITS.segments)return;
      Object.assign(segments[segmentCount++],{x,y,bx,by,color,energy,depth});
    }
    function trace(pulse) {
      rayCount=segmentCount=coreHits=0;
      for(let i=0;i<emitters.length;i++){
        const e=emitters[i];enqueue(e.x,e.y,e.dx,e.dy,e.color,1,0,false,i,pulse===i);
      }
      for(let index=0;index<rayCount&&segmentCount<LIMITS.segments;index++){
        const ray=rays[index];let {x,y,dx,dy,color,energy,depth,split,sourceId}=ray;
        for(;depth<=LIMITS.depth&&segmentCount<LIMITS.segments;depth++){
          let distance=boundary(x,y,dx,dy),target=null,coreHit=false;
          const coreT=rayCircle(x,y,dx,dy,core);
          if(coreT<distance){distance=coreT;coreHit=true;}
          for(let j=prisms.length-1;j>=0;j--){
            const p=prisms[j];if(p.fade<.25)continue;
            const t=raySegment(x,y,dx,dy,p);
            if(t<distance-1e-7){distance=t;target=p;coreHit=false;}
          }
          if(!Number.isFinite(distance)||distance<=.1)break;
          const hx=x+dx*distance,hy=y+dy*distance;record(x,y,hx,hy,color,energy,depth);
          if(coreHit){coreHits+=energy;if(ray.pulse){statistics.coreHits++;burst(hx,hy,color,4,45);}break;}
          if(!target||depth===LIMITS.depth)break;
          const p=target,def=B.prisms[p.mode],incoming=depth===0;
          if(ray.pulse){p.flash=.18;statistics.reflections++;statistics.maxDepth=Math.max(statistics.maxDepth,depth+1);}
          if(def.capacity){
            if(incoming&&ray.pulse){
              p.energy=Math.min(def.capacity,p.energy+1);
              statistics.absorptions++;
              if(p.energy===def.capacity){
                p.energy=0;
                if(p.mode==="absorb"){
                  coreGlow=clamp(coreGlow+.5,0,1);ring(core.x,core.y,def.color,1.1);burst(core.x,core.y,def.color,16);onEnergy?.("absorb");
                }else{p.emit=.36;p.emitSource=sourceId;statistics.focusShots++;burst(hx,hy,def.color,14);onEnergy?.("focus");}
              }
            }
            if(p.mode==="absorb"||!incoming||p.emit<=0||p.emitSource!==sourceId)break;
          }
          const nx=-Math.sin(p.angle),ny=Math.cos(p.angle),dot=dx*nx+dy*ny;dx-=2*dot*nx;dy-=2*dot*ny;
          color=depth===0?def.color:blend(color,def.color);energy=def.damage||1;
          if(p.mode==="split"&&!split){
            const turn=B.rules.splitAngle,c=Math.cos(turn),s=Math.sin(turn);
            const dx2=dx*c-dy*s,dy2=dx*s+dy*c;
            enqueue(hx+dx2*.18,hy+dy2*.18,dx2,dy2,color,1,depth+1,true,sourceId,ray.pulse);
            const x1=dx*c+dy*s,y1=-dx*s+dy*c;dx=x1;dy=y1;split=true;
            if(ray.pulse)statistics.splitCount++;
          }
          x=hx+dx*.18;y=hy+dy*.18;
        }
      }
    }
    function beginReset() {
      resetTime=0;
      for(const p of prisms){p.fromX=p.x;p.fromY=p.y;p.fromAngle=p.angle;p.fromLength=p.length;p.fromMode=p.mode;}
    }
    function update(dt,held=false,quality="high") {
      dt=clamp(dt,0,.1);time+=dt;
      particleLimit=quality==="low"?28:quality==="medium"?56:LIMITS.particles;
      if(held)lastAttention=time;
      if(dirty&&!held&&resetTime<0&&time-lastAttention>=LIMITS.idle)beginReset();
      if(resetTime>=0){
        resetTime+=dt;const t=clamp(resetTime/LIMITS.reset,0,1),ease=t*t*(3-2*t);
        for(const p of prisms){
          if(!p.permanent){p.fade=1-ease;continue;}
          const target=home(p.id-1);p.x=p.fromX+(target.x-p.fromX)*ease;p.y=p.fromY+(target.y-p.fromY)*ease;
          p.angle=p.fromAngle+angleDelta(p.fromAngle,target.angle)*ease;p.length=p.fromLength+(target.length-p.fromLength)*ease;
          const mode=p.id===1?"refract":"split";
          if(p.fromMode!==mode){p.fade=.3+.7*Math.abs(2*t-1);if(t>=.5&&p.mode!==mode)setType(p,mode);}
          endpoints(p);
        }
        if(t>=1){statistics.resets++;reset(false);}
      } else{
        for(const p of prisms)if(p.permanent&&!p.manual){const a=home(p.id-1);p.angle=a.angle+Math.sin(time*.65+p.id*.7)*.10;p.y=a.y+Math.sin(time*.8+p.id)*2.5;endpoints(p);}
      }
      for(const p of prisms){p.flash=Math.max(0,p.flash-dt);p.emit=Math.max(0,p.emit-dt);}
      for(const p of particles)if(p.life>0){p.life=Math.max(0,p.life-dt);p.x+=p.vx*dt;p.y+=p.vy*dt;p.vx*=.96;p.vy*=.96;}
      for(const r of rings)r.life=Math.max(0,r.life-dt);
      emissionClock+=dt;let pulse=-1;
      if(emissionClock>=.16){emissionClock-=.16;pulse=pulseNumber++%emitters.length;}
      trace(pulse);
      coreGlow=clamp(coreGlow+((Math.min(1,coreHits*.20))-coreGlow)*Math.min(1,dt*3),0,1);
    }
    configureGeometry(width,height);reset();
    return {core,prisms,segments,particles,rings,statistics,limits:LIMITS,resize,reset,update,trace,activity,move,rotate,cycle,add,hitPrism,burst,ring,corePulse,
      get width(){return width;},get height(){return height;},get time(){return time;},get segmentCount(){return segmentCount;},
      get glow(){return coreGlow;},get charge(){return charge;},set charge(value){charge=clamp(value,0,1);},
      get resetting(){return resetTime>=0;},set onEnergy(fn){onEnergy=fn;},clearEffects};
  }

  function create(hero,stage,getSettings,getLoadout,sound,isMenu,brandElements) {
    const model=createModel(),atmosphere=window.GNDAtmosphere.create(),renderer=window.GNDRenderer;
    const pointers=new Map();let running=false,suspended=false,rotation=null,pendingTap=null,layout={x:0,y:0,w:340,h:210};
    let nextType=0,motion=null,lastInteraction=-99,gestureColor=0,highlight=null,highlightUntil=0;
    let background=null,backgroundCtx=null,backgroundKey="",lastBackground=-99;
    const ready=()=>running&&!suspended&&isMenu()&&getSettings().menuAnimations!==false&&!document.hidden&&!document.getElementById("panel")?.open;
    function setMotion(value){if(motion===value)return;motion=value;document.body.dataset.menuMotion=value?"on":"off";hero.setAttribute("aria-disabled",String(!value));}
    function clearGestures(){
      for(const id of pointers.keys())try{if(hero.hasPointerCapture(id))hero.releasePointerCapture(id);}catch{}
      pointers.clear();rotation=null;pendingTap=null;model.charge=0;
    }
    function start(){clearGestures();running=true;suspended=false;model.reset();atmosphere.reset();lastInteraction=-99;nextType=0;highlight=null;lastBackground=-99;setMotion(getSettings().menuAnimations!==false);}
    function stop(){if(!running)return;clearGestures();running=false;model.clearEffects();highlight=null;setMotion(false);for(const el of brandElements)el.getAnimations?.().forEach(a=>a.cancel());}
    function suspend(){suspended=true;clearGestures();for(const el of brandElements)el.getAnimations?.().forEach(a=>a.cancel());}
    function resume(){suspended=false;}
    function resize(w,h){
      const a=stage.getBoundingClientRect(),b=hero.getBoundingClientRect();
      if(!a.width||!a.height||!b.width||!b.height)return;
      layout={x:(b.left-a.left)*w/a.width,y:(b.top-a.top)*h/a.height,w:b.width*w/a.width,h:b.height*h/a.height};
      model.resize(layout.w,layout.h);
    }
    function point(e) {
      const rect=hero.getBoundingClientRect();
      return {x:clamp((e.clientX-rect.left)*model.width/(rect.width||1),0,model.width),y:clamp((e.clientY-rect.top)*model.height/(rect.height||1),0,model.height)};
    }
    function showType(prism){highlight=prism;highlightUntil=model.time+1.6;}
    function interaction(kind,type,feedback=true){
      model.activity();lastInteraction=model.time;
      if(feedback){sound.init();sound.lab?.(kind,type);}
    }
    model.onEnergy=type=>{if(model.time-lastInteraction<2)sound.lab?.("energy",type);};
    function startRotation(){
      if(pointers.size<2||rotation)return;
      const [a,b]=[...pointers.values()];
      const p=a.target||b.target||model.hitPrism((a.x+b.x)*.5,(a.y+b.y)*.5);
      if(!p)return;
      a.multi=b.multi=true;rotation={a:a.id,b:b.id,p,angle:Math.atan2(b.y-a.y,b.x-a.x),base:p.angle};
      pendingTap=null;interaction("rotate",p.mode);
    }
    function down(e){
      if(!ready()||e.button!==0||pointers.size>=5)return;
      e.preventDefault();e.stopPropagation();
      const {x,y}=point(e),target=model.hitPrism(x,y),onCore=Math.hypot(x-model.core.x,y-model.core.y)<=model.core.r*.95;
      const p={id:e.pointerId,x,y,sx:x,sy:y,kind:target?"prism":onCore?"core":"empty",target,
        offsetX:target?target.x-x:0,offsetY:target?target.y-y:0,held:0,moved:false,multi:false,color:COLORS[gestureColor++%COLORS.length]};
      pointers.set(e.pointerId,p);try{hero.setPointerCapture(e.pointerId);}catch{}
      interaction("touch",target?.mode,false);
      if(pointers.size>1){model.burst(x,y,p.color,9);model.ring(x,y,p.color,.45);startRotation();}
    }
    function movePointer(e){
      const p=pointers.get(e.pointerId);if(!p||!ready())return;
      e.preventDefault();e.stopPropagation();
      Object.assign(p,point(e));if(Math.hypot(p.x-p.sx,p.y-p.sy)>7)p.moved=true;
      if(rotation){
        const a=pointers.get(rotation.a),b=pointers.get(rotation.b);
        if(a&&b){const angle=Math.atan2(b.y-a.y,b.x-a.x);model.rotate(rotation.p,rotation.base+angleDelta(rotation.angle,angle));lastInteraction=model.time;}
      }else if(p.kind==="prism"&&p.moved&&!p.multi){pendingTap=null;model.move(p.target,p.x+p.offsetX,p.y+p.offsetY);lastInteraction=model.time;}
    }
    function resolveTap(){
      if(!pendingTap)return;
      const p=pendingTap.target;pendingTap=null;
      if(!model.prisms.includes(p))return;
      model.rotate(p,p.angle+Math.PI/6);interaction("rotate",p.mode);
    }
    function end(e,cancel=false){
      const p=pointers.get(e.pointerId);if(!p)return;
      e.preventDefault();e.stopPropagation();
      if(!cancel&&ready())movePointer(e);
      pointers.delete(e.pointerId);
      if(rotation&&(e.pointerId===rotation.a||e.pointerId===rotation.b))rotation=null;
      if(cancel||p.multi||!ready()){model.charge=0;return;}
      if(p.kind==="prism"&&!p.moved){
        if(pendingTap?.target===p.target&&model.time-pendingTap.time<=.29){pendingTap=null;model.cycle(p.target);showType(p.target);nextType=(TYPES.indexOf(p.target.mode)+1)%TYPES.length;interaction("cycle",p.target.mode);}
        else{resolveTap();pendingTap={target:p.target,time:model.time};}
      }else if(p.kind==="core"&&!p.moved){
        if(p.held>=.55){model.corePulse(1.8,p.color);interaction("burst");}
        else{model.corePulse(1,p.color);interaction("wave");}
      }else if(p.kind==="empty"){
        if(p.moved&&Math.hypot(p.x-p.sx,p.y-p.sy)>=16){
          const type=TYPES[nextType++%TYPES.length];
          const added=model.add(p.sx,p.sy,p.x,p.y,type);if(added){showType(added);interaction("draw",type);}
        }else{model.burst(p.x,p.y,p.color,14);model.ring(p.x,p.y,p.color,.48);interaction("touch");}
      }
      model.charge=0;
    }
    hero.addEventListener("pointerdown",down);
    hero.addEventListener("pointermove",movePointer);
    hero.addEventListener("pointerup",e=>end(e));
    hero.addEventListener("pointercancel",e=>end(e,true));
    hero.addEventListener("lostpointercapture",e=>end(e,true));
    hero.addEventListener("contextmenu",e=>e.preventDefault());
    function brand(){
      if(!ready())return;
      model.corePulse(1.4,"#FFB36F");interaction("brand");
      for(const el of brandElements){
        el.getAnimations?.().filter(a=>a.id==="lab-brand").forEach(a=>a.cancel());
        if(!matchMedia("(prefers-reduced-motion: reduce)").matches&&el.animate){
          const a=el.animate([{filter:"brightness(1) drop-shadow(0 0 0 #ffae65)",transform:"scale(1)"},
            {filter:"brightness(1.9) drop-shadow(0 0 16px #ffae65)",transform:"scale(1.035)"},
            {filter:"brightness(1)",transform:"scale(1)"}],{duration:850});a.id="lab-brand";
        }
      }
    }
    for(const el of brandElements){
      el.addEventListener("click",e=>{e.stopPropagation();brand();});
      el.addEventListener("keydown",e=>{if(e.key==="Enter"||e.key===" "){e.preventDefault();e.stopPropagation();brand();}});
    }
    function isInteracting(){return pointers.size>0||model.time-lastInteraction<1.25;}
    function step(dt){
      const enabled=getSettings().menuAnimations!==false;
      if(motion!==enabled){clearGestures();model.reset();setMotion(enabled);}
      if(!ready())return;
      let q=0;
      for(const p of pointers.values()){
        p.held+=dt;
        if(p.kind==="core"&&!p.moved&&!p.multi)q=Math.max(q,clamp(p.held/.85,0,1));
      }
      model.charge=q;
      if(pendingTap&&model.time-pendingTap.time>=.29)resolveTap();
      model.update(dt,pointers.size>0,getSettings().quality);
      atmosphere.update(dt);
    }
    function drawBackground(ctx,w,h,theme,quality,time){
      if(!background){background=document.createElement("canvas");backgroundCtx=background.getContext("2d",{alpha:false});}
      const scale=quality==="low"?.55:quality==="medium"?.72:1;
      const key=theme+"|"+quality+"|"+w+"|"+h;
      if(key!==backgroundKey){background.width=Math.max(1,Math.round(w*scale));background.height=Math.max(1,Math.round(h*scale));backgroundKey=key;lastBackground=-99;}
      if(time-lastBackground>=.10||time<lastBackground){
        backgroundCtx.setTransform(background.width/w,0,0,background.height/h,0,0);
        atmosphere.drawBackground(backgroundCtx,w,h,theme,quality,0,.17+.06*Math.sin(time*.35));lastBackground=time;
      }
      ctx.drawImage(background,0,0,w,h);
    }
    function draw(ctx,w,h,anchor){
      const settings=getSettings(),loadout=getLoadout();
      if(settings.menuAnimations===false){
        if(motion!==false){clearGestures();model.reset();setMotion(false);}
        renderer.drawMenuBackground(ctx,w,h,0,atmosphere,loadout,settings.quality,anchor);return;
      }
      if(!running)start();
      const time=model.time,quality=settings.quality,fast=isInteracting()&&settings.fps===60;
      const glow=quality==="low"?0:quality==="medium"?(fast?.12:.35):(fast?.48:.85);
      drawBackground(ctx,w,h,loadout.theme,quality,time);
      ctx.save();ctx.translate(layout.x,layout.y);ctx.beginPath();ctx.rect(0,0,model.width,model.height);ctx.clip();
      const motes=quality==="low"?8:quality==="medium"?15:24;
      ctx.fillStyle="#C5F7FF";
      for(let i=0;i<motes;i++){const x=(i*89+time*(4+i%4))%model.width,y=(i*53+Math.sin(time*.5+i)*12+model.height)%model.height;ctx.globalAlpha=.12+.08*Math.sin(time+i);ctx.fillRect(x,y,i%3===0?2:1,1);}
      ctx.globalAlpha=1;ctx.lineCap="round";
      for(let i=0;i<model.segmentCount;i++){
        const ray=model.segments[i],dx=ray.bx-ray.x,dy=ray.by-ray.y,length=Math.hypot(dx,dy)||1;
        const pulse=(time*(150+ray.depth*12)+i*17)%length;
        const alpha=.6+.19*Math.sin(time*3+i*.6),lw=1.7+Math.min(ray.energy,5)*.38;
        ctx.strokeStyle=ray.color;ctx.globalAlpha=alpha*.15;ctx.lineWidth=lw*3;ctx.beginPath();ctx.moveTo(ray.x,ray.y);ctx.lineTo(ray.bx,ray.by);ctx.stroke();
        ctx.globalAlpha=alpha;ctx.lineWidth=lw;ctx.stroke();
        ctx.strokeStyle="#F6FFFF";ctx.globalAlpha=.76;ctx.lineWidth=.8;ctx.stroke();
        ctx.globalAlpha=.92;ctx.fillStyle=ray.color;ctx.beginPath();ctx.arc(ray.x+dx*pulse/length,ray.y+dy*pulse/length,2.1,0,Math.PI*2);ctx.fill();
      }
      ctx.globalAlpha=1;
      for(const p of model.prisms){ctx.save();ctx.globalAlpha=p.fade;renderer.drawCrystalPrism(ctx,p,glow,loadout.prism,time);ctx.restore();}
      const core=model.core,boost=model.glow,charge=model.charge;
      if(boost>0||charge>0){
        const r=core.r*(1.25+.5*boost+.25*charge),aura=ctx.createRadialGradient(core.x,core.y,core.r*.25,core.x,core.y,r);
        aura.addColorStop(0,"rgba(164,247,255,"+(.22+boost*.45+charge*.18)+")");aura.addColorStop(1,"rgba(124,246,255,0)");
        ctx.fillStyle=aura;ctx.beginPath();ctx.arc(core.x,core.y,r,0,Math.PI*2);ctx.fill();
      }
      renderer.drawCore(ctx,core,5,5,time*.65,quality==="low"?0:glow+boost*.08,loadout.core,0,time,0,true);
      if(highlight&&model.prisms.includes(highlight)&&time<highlightUntil){
        ctx.globalAlpha=Math.min(1,(highlightUntil-time)*2);ctx.fillStyle=B.prisms[highlight.mode].color;ctx.font="700 11px Segoe UI, sans-serif";ctx.textAlign="center";
        ctx.fillText(B.prisms[highlight.mode].name[Number(settings.lang==="en")],clamp(highlight.x,28,model.width-28),clamp(highlight.y+highlight.length*.35+15,13,model.height-5));ctx.globalAlpha=1;
      }
      if(charge>0){ctx.strokeStyle="#FFF0BC";ctx.lineWidth=2.6;ctx.beginPath();ctx.arc(core.x,core.y,core.r+8,-Math.PI/2,-Math.PI/2+charge*Math.PI*2);ctx.stroke();}
      for(const r of model.rings)if(r.life>0){
        const t=1-r.life/r.maxLife;ctx.globalAlpha=(1-t)*.78;ctx.strokeStyle=r.color;ctx.lineWidth=2*(1-t)+.6;ctx.beginPath();ctx.arc(r.x,r.y,5+t*75*r.power,0,Math.PI*2);ctx.stroke();
      }
      for(const p of model.particles)if(p.life>0){ctx.globalAlpha=p.life/p.maxLife;ctx.fillStyle=p.color;ctx.fillRect(p.x,p.y,p.size,p.size);}
      for(const p of pointers.values())if(p.kind==="empty"&&p.moved&&!p.multi){
        ctx.globalAlpha=.9;ctx.strokeStyle=B.prisms[TYPES[nextType%TYPES.length]].color;ctx.lineWidth=3;ctx.beginPath();ctx.moveTo(p.sx,p.sy);ctx.lineTo(p.x,p.y);ctx.stroke();
      }
      ctx.restore();
    }
    return {start,stop,suspend,resume,resize,step,draw,isInteracting,model,ready,clearInput:clearGestures};
  }
  const api={createModel,create,reflect,raySegment,LIMITS};
  if(typeof module==="undefined")window.GNDMenuLab=api;
  else module.exports=api;
})();
