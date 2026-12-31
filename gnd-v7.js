(()=>{
  const tr=document.documentElement.lang==='tr';
  document.querySelectorAll('[data-year]').forEach(e=>e.textContent=new Date().getFullYear());
  document.querySelectorAll('[data-top]').forEach(e=>e.onclick=()=>window.scrollTo({top:0,behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'auto':'smooth'}));
  document.querySelectorAll('[data-copy]').forEach(e=>e.onclick=async()=>{try{await navigator.clipboard.writeText(e.dataset.copy);e.textContent=tr?'Kopyalandı':'Copied'}catch{e.textContent=e.dataset.copy}});
  const showcase=document.querySelector('.v7-showcase');
  const buttons=[...(showcase?.querySelectorAll('[data-slide]') ?? [])];
  const slides=buttons.map(button=>document.getElementById(button.getAttribute('aria-controls')));
  if(slides.length&&slides.every(slide=>showcase.contains(slide))){
    let i=0,userPausedUntil=0,kbPaused=false;
    const reduced=()=>matchMedia('(prefers-reduced-motion: reduce)').matches;
    function show(n){
      i=(n+slides.length)%slides.length;
      slides.forEach((s,j)=>{
        const active=j===i;
        s.hidden=!active;
        s.classList.toggle('is-active',active);
      });
      buttons.forEach((b,j)=>b.setAttribute('aria-pressed',String(j===i)));
    }
    buttons.forEach((b,j)=>b.addEventListener('click',()=>{
      userPausedUntil=Date.now()+14000;
      show(j);
    }));
    showcase.addEventListener('keydown',ev=>{
      if(ev.key==='Escape'){kbPaused=!kbPaused;}
    });
    show(0);
    setInterval(()=>{
      if(reduced()||kbPaused||document.hidden||Date.now()<userPausedUntil) return;
      if(showcase.matches(':hover,:focus-within')) return;
      show(i+1);
    },7000);
  }
  const here=location.pathname.replace(/index\.html$/,'');
  document.querySelectorAll('header nav a').forEach(a=>{
    if(new URL(a.href).pathname.replace(/index\.html$/,'')===here) a.setAttribute('aria-current','page');
  });
})();
