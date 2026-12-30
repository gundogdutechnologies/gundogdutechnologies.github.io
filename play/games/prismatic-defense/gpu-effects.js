(() => {
  "use strict";

  // Direct geometry batch for the battle effects layer, with no texture upload.
  function attach(source) {
    const canvas = document.createElement("canvas");
    const gl = canvas.getContext("webgl2", {
      alpha: true, premultipliedAlpha: true, antialias: true,
      depth: false, stencil: false, failIfMajorPerformanceCaveat: true
    });
    if (!gl) return null;
    let program, buffer;
    let disposed = false;
    const vertices = new Float32Array(98304 * 6);
    const colors = new Map();
    let used = 0;
    function compile(type, sourceCode) {
      const shader = gl.createShader(type);
      gl.shaderSource(shader, sourceCode);
      gl.compileShader(shader);
      if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
        const message = gl.getShaderInfoLog(shader);
        gl.deleteShader(shader);
        throw Error(message);
      }
      return shader;
    }
    function dispose() {
      if (disposed) return;
      disposed = true;
      canvas.remove();
      if (!gl.isContextLost()) {
        gl.deleteBuffer(buffer);
        gl.deleteProgram(program);
        gl.getExtension("WEBGL_lose_context")?.loseContext();
      }
    }
    canvas.addEventListener("webglcontextlost", dispose, {once:true});
    try {
      program = gl.createProgram();
      const vs = compile(gl.VERTEX_SHADER, `#version 300 es
        layout(location=0) in vec2 pos; layout(location=1) in vec4 tint;
        uniform vec2 size; out vec4 color;
        void main(){gl_Position=vec4(pos/size*vec2(2.,-2.)+vec2(-1.,1.),0.,1.);color=tint;}`);
      const fs = compile(gl.FRAGMENT_SHADER, `#version 300 es
        precision mediump float; in vec4 color; out vec4 frag;
        void main(){frag=vec4(color.rgb*color.a,color.a);}`);
      gl.attachShader(program,vs); gl.attachShader(program,fs); gl.linkProgram(program);
      gl.deleteShader(vs); gl.deleteShader(fs);
      if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error("Link failed");
      buffer=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,buffer);
      gl.bufferData(gl.ARRAY_BUFFER,vertices.byteLength,gl.DYNAMIC_DRAW);
      gl.useProgram(program);
      gl.vertexAttribPointer(0,2,gl.FLOAT,false,24,0);gl.enableVertexAttribArray(0);
      gl.vertexAttribPointer(1,4,gl.FLOAT,false,24,8);gl.enableVertexAttribArray(1);
      gl.enable(gl.BLEND);gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA);
    } catch {dispose();return null;}
    const size=gl.getUniformLocation(program,"size");
    Object.assign(canvas.style,{position:"absolute",inset:"0",width:"100%",height:"100%",pointerEvents:"none"});
    canvas.setAttribute("aria-hidden","true");
    function rgb(hex){
      if(!colors.has(hex)){
        const value=/^#[\da-f]{6}$/i.test(hex)?parseInt(hex.slice(1),16):0xffffff;
        if (colors.size >= 256) colors.clear();
        colors.set(hex,[(value>>16)/255,(value>>8&255)/255,(value&255)/255]);
      }
      return colors.get(hex);
    }
    function vertex(x,y,c,a){
      if(used+6>vertices.length)throw Error("Effect buffer exhausted");
      vertices[used++]=x;vertices[used++]=y;vertices[used++]=c[0];
      vertices[used++]=c[1];vertices[used++]=c[2];vertices[used++]=a;
    }
    function tri(ax,ay,bx,by,cx,cy,c,a){
      vertex(ax,ay,c,a);vertex(bx,by,c,a);vertex(cx,cy,c,a);
    }
    function line(x1,y1,x2,y2,width,c,a){
      const dx=x2-x1,dy=y2-y1,l=Math.hypot(dx,dy);
      if(!l)return;
      const x=-dy/l*width*.5,y=dx/l*width*.5;
      tri(x1+x,y1+y,x1-x,y1-y,x2+x,y2+y,c,a);
      tri(x1-x,y1-y,x2-x,y2-y,x2+x,y2+y,c,a);
    }
    // Feathered geometry blends the existing colored halo on the GPU.
    function halo(x1,y1,x2,y2,radius,spread,c,a){
      const dx=x2-x1,dy=y2-y1,length=Math.hypot(dx,dy);
      if(!length||spread<=0)return;
      const nx=-dy/length,ny=dx/length;
      const edge=radius+spread;
      for(const side of [-1,1]){
        const ix=nx*radius*side,iy=ny*radius*side;
        const ox=nx*edge*side,oy=ny*edge*side;
        vertex(x1+ix,y1+iy,c,a);vertex(x2+ix,y2+iy,c,a);vertex(x1+ox,y1+oy,c,0);
        vertex(x1+ox,y1+oy,c,0);vertex(x2+ix,y2+iy,c,a);vertex(x2+ox,y2+oy,c,0);
      }
      // Round feathered end caps prevent rectangular glow at short trails.
      const angle=Math.atan2(dy,dx);
      for(const end of [0,1]){
        const cx=end?x2:x1,cy=end?y2:y1;
        const start=angle+(end?-Math.PI/2:Math.PI/2);
        for(let i=0;i<8;i++){
          const u=start+i*Math.PI/8,v=u+Math.PI/8;
          const ux=Math.cos(u),uy=Math.sin(u),vx=Math.cos(v),vy=Math.sin(v);
          vertex(cx+ux*radius,cy+uy*radius,c,a);
          vertex(cx+vx*radius,cy+vy*radius,c,a);
          vertex(cx+ux*edge,cy+uy*edge,c,0);
          vertex(cx+ux*edge,cy+uy*edge,c,0);
          vertex(cx+vx*radius,cy+vy*radius,c,a);
          vertex(cx+vx*edge,cy+vy*edge,c,0);
        }
      }
    }
    function polygon(x,y,r,sides,rotation,c,a){
      for(let i=0;i<sides;i++){
        const first=rotation+i*Math.PI*2/sides,next=first+Math.PI*2/sides;
        tri(x,y,x+Math.cos(first)*r,y+Math.sin(first)*r,x+Math.cos(next)*r,y+Math.sin(next)*r,c,a);
      }
    }
    function ring(x,y,r,width,c,a,end=Math.PI*2) {
      const count=24;
      for(let i=0;i<count;i++){
        const q=i*end/count,n=(i+1)*end/count;
        line(x+Math.cos(q)*r,y+Math.sin(q)*r,x+Math.cos(n)*r,y+Math.sin(n)*r,width,c,a);
      }
    }
    function star(x,y,outer,inner,rotation,c,a) {
      for(let i=0;i<8;i++){
        const q=rotation+i*Math.PI/4,n=q+Math.PI/4;
        const r0=i%2?inner:outer,r1=i%2?outer:inner;
        tri(x,y,x+Math.cos(q)*r0,y+Math.sin(q)*r0,x+Math.cos(n)*r1,y+Math.sin(n)*r1,c,a);
      }
    }
    function dashLine(a,b,width,c,alpha,on,off,phase) {
      const dx=b.x-a.x,dy=b.y-a.y,len=Math.hypot(dx,dy);
      if(!len)return;
      const period=on+off;
      for(let d=-(phase%period);d<len;d+=period){
        const start=Math.max(0,d),end=Math.min(len,d+on);
        if(end>start)line(a.x+dx*start/len,a.y+dy*start/len,a.x+dx*end/len,a.y+dy*end/len,width,c,alpha);
      }
    }
    function outline(x,y,r,sides,rotation,width,c,a,glow=0,inner=r){
      for(let i=0;i<sides;i++){
        const q=rotation+i*Math.PI*2/sides,k=q+Math.PI*2/sides;
        const ra=i%2?inner:r,rb=i%2?r:inner;
        const ax=x+Math.cos(q)*ra,ay=y+Math.sin(q)*ra;
        const bx=x+Math.cos(k)*rb,by=y+Math.sin(k)*rb;
        if(glow>0)halo(ax,ay,bx,by,width*.5,glow,c,a*.18);
        line(ax,ay,bx,by,width,c,a);
      }
    }
    function enemy(e,angle,glow,time){
      const x=e.x,y=e.y,r=e.r,tilt=Math.sin(e.phase)*.22;
      const flash=e.hitFlash>0,white=rgb("#ffffff");
      const point=(dx,dy)=>[x+dx*Math.cos(tilt)-dy*Math.sin(tilt),y+dx*Math.sin(tilt)+dy*Math.cos(tilt)];
      if(e.elite)outline(x,y,r+5,8,tilt+time*.6,1.2,rgb("#b38dff"),1);
      if(e.type==="shielded"){
        polygon(x,y,r,6,tilt+Math.PI/6,flash?white:rgb("#121e48"),flash?.65:.9);
        outline(x,y,r,6,tilt+Math.PI/6,2.3,flash?white:rgb("#00f0ff"),1,6*glow);
        outline(x,y,r*.66,6,tilt+Math.PI/6,1.2,flash?white:rgb("#82f8ff"),flash?1:.55);
        polygon(x,y,r*.4,3,tilt+angle*1.45,flash?white:rgb("#ff2bd6"),1);
        if(e.hasShield){
          const a=tilt*.5+angle*.38,pulse=.84+.16*Math.sin(time*5.2+e.phase);
          polygon(x,y,r+6.5,6,a,rgb("#ff2bd6"),.12*pulse);
          outline(x,y,r+6.5,6,a,2.3,rgb("#ff5ae4"),1,7*glow);
        }
      }else if(e.type==="fast"){
        const a=tilt+angle*1.5;
        for(let i=0;i<10;i++){
          const q=a+i*Math.PI/5,k=q+Math.PI/5,ra=i%2?r*.48:r,rb=i%2?r:r*.48;
          tri(x,y,x+Math.cos(q)*ra,y+Math.sin(q)*ra,x+Math.cos(k)*rb,y+Math.sin(k)*rb,flash?white:rgb("#36260c"),flash?.68:.88);
        }
        outline(x,y,r,10,a,2.1,flash?white:rgb("#ffd447"),1,6*glow,r*.48);
        polygon(x,y,4.4,4,tilt-angle*2.1,rgb("#fff6cc"),1);
      }else{
        const a=point(-5.2,-r*.55),b=point(0,-r*(1.14+.22*Math.sin(time*18+e.phase))),c=point(5.2,-r*.55);
        tri(...a,...b,...c,rgb("#00f0ff"),.38);
        polygon(x,y,r,3,tilt+Math.PI/2,flash?white:rgb("#0a243c"),flash?.68:.9);
        outline(x,y,r,3,tilt+Math.PI/2,2.1,flash?white:rgb("#00f0ff"),1,6*glow);
        const [ix,iy]=point(0,-1);
        outline(ix,iy,r*.52,3,tilt+Math.PI/2,1.1,rgb("#bafcff"),.58);
        const [cx,cy]=point(0,1);
        polygon(cx,cy,3.6,16,0,flash?white:rgb("#c4fcff"),1);
      }
      const charge=e.fireTimer<.36?Math.min(1,1-e.fireTimer/.36):0;
      if(charge>.05){
        const [cx,cy]=point(0,r*.84),shatter=(e.shotsFired+1)%5===0;
        polygon(cx,cy,2.2+charge*3.4,16,0,shatter?rgb("#ff3b5c"):white,charge*(shatter?.92:.88));
      }
    }
    function draw(state,opts){
      if(disposed||gl.isContextLost()){dispose();return false;}
      // Floating text and camera shake require exact layer ordering with Canvas.
      if(state.shakeTime>0 || state.floatingTexts.length) {
        canvas.style.display="none";return false;
      }
      try{
        used=0;
        for(const e of state.enemies)enemy(e,state.coreAngle,opts.glow,opts.time);
        const skin=opts.loadout.laser;
        const white=rgb("#ffffff");
        for(const beam of state.lasers){
          const tint=rgb(beam.color);
          let phase=0;
          for(let i=1;i<beam.trail.length;i++){
            const a=beam.trail[i-1],b=beam.trail[i];
            if(opts.glow>0){
              const radius=(beam.reflected?4.5:3.4)*(skin==="hyper"?1.14:1);
              halo(a.x,a.y,b.x,b.y,radius,(beam.shatter?9:6)*opts.glow,tint,.16);
              line(a.x,a.y,b.x,b.y,radius*2,tint,.26);
            }
            const body=beam.reflected?4.1:3;
            if(beam.colorType==="phase" || skin==="pulse"){
              const isPhase=beam.colorType==="phase";
              dashLine(a,b,body,tint,.94,isPhase?3:8,isPhase?5:4,phase+opts.time*(isPhase?100:90));
            }else line(a.x,a.y,b.x,b.y,body,tint,.94);
            line(a.x,a.y,b.x,b.y,beam.reflected?1.7:1.25,
              beam.shatter?rgb("#ffecf0"):beam.colorType==="phase"?rgb("#dfcfff"):white,beam.reflected||beam.shatter?1:.68);
            phase+=Math.hypot(b.x-a.x,b.y-a.y);
          }
          if(beam.reflected&&(skin==="plasma"||skin==="hyper")&&beam.trail.length>1){
            const a=beam.trail[Math.max(0,beam.trail.length-4)];
            line(a.x,a.y,beam.x,beam.y,1,skin==="plasma"?white:rgb("#7cf6ff"),.55);
          }
          if(beam.shatter){
            ring(beam.x,beam.y,9.5*(1+.16*Math.sin(opts.time*22)),1.6,rgb("#ff3b5c"),.45);
            polygon(beam.x,beam.y,7.2,4,state.coreAngle*3.8,white,1);
            polygon(beam.x,beam.y,5.9,4,state.coreAngle*3.8,rgb("#ff2b4e"),1);
          }else{
            polygon(beam.x,beam.y,beam.reflected?5:3.1,beam.reflected?4:16,
              beam.reflected?Math.atan2(beam.vy,beam.vx):0,beam.reflected?white:tint,1);
          }
        }
        for(const p of state.particles){
          const ratio=Math.max(0,Math.min(1,p.life/p.maxLife)),a=ratio*(.55+ratio*.45),c=rgb(p.color);
          const particleSkin=opts.loadout.particle;
          if(p.fragment || particleSkin==="shards")polygon(p.x,p.y,p.size*(p.fragment?1.72:1.08),p.fragment?3:4,p.vx*p.life*.08+p.vy*.02,c,a);
          else if(particleSkin==="stardust")star(p.x,p.y,p.size*1.4,p.size*.5,p.life*6,c,a);
          else if(particleSkin==="vortex")ring(p.x,p.y,p.size*(1.6-ratio*.6),Math.max(1.2,p.size*.55),c,a,Math.PI*1.4);
          else{const streak=.018+.024*ratio;line(p.x-p.vx*streak,p.y-p.vy*streak,p.x,p.y,Math.max(1.1,p.size*.52),c,a);}
        }
        if(canvas.width!==source.width||canvas.height!==source.height){canvas.width=source.width;canvas.height=source.height;}
        gl.viewport(0,0,canvas.width,canvas.height);
        gl.clearColor(0,0,0,0);gl.clear(gl.COLOR_BUFFER_BIT);
        gl.uniform2f(size,opts.width,opts.height);
        gl.bufferSubData(gl.ARRAY_BUFFER,0,vertices,0,used);
        gl.drawArrays(gl.TRIANGLES,0,used/6);
        if(!canvas.isConnected)source.after(canvas);
        canvas.style.display="block";
        return true;
      }catch{dispose();return false;}
    }
    return {draw,dispose,hide:()=>{canvas.style.display="none";}};
  }
  window.GNDGpuEffects={attach};
})();
