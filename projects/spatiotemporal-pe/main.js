'use strict';
(() => {
  const $ = id => document.getElementById(id);
  const all = query => [...document.querySelectorAll(query)];
  const movie = $('movie'), cover = $('cover'), reduced = matchMedia('(prefers-reduced-motion: reduce)');
  // Fine curves on the page header trace the two time coordinates.
  all('.wave').forEach((box,j) => {
    const color=j?'#008f83':'#358dcb';
    let lines='';
    for(let i=0;i<16;i++){
      const d='M-12 '+(43+i*9.7)+' C126 '+(47+i*8.6)+', 158 '+(365-i*16)+', 406 '+(223-i*7);
      lines+='<path d="'+d+'" opacity="'+(i===9?.42:.11+i*.004)+'" stroke-width="'+(i===9?1.4:.77)+'"/>';
    }
    box.innerHTML='<svg viewBox="0 0 406 310" fill="none" stroke="'+color+'">'+lines+'</svg>';
    const svg=box.querySelector('svg'),curve=svg.querySelectorAll('path')[9];
    for (const r of [.16,.37,.56]) {
      const p=curve.getPointAtLength(r*curve.getTotalLength());
      const dot=document.createElementNS('http://www.w3.org/2000/svg','circle');
      Object.entries({cx:p.x,cy:p.y,r:3.4,fill:color,opacity:.65,stroke:'none'}).forEach(([attr,v])=>dot.setAttribute(attr,v));
      svg.appendChild(dot);
    }
  });

  function makeSky(){
    const canvas=$('stars');
    const ctx=canvas.getContext('2d');
    canvas.width=1920;canvas.height=1080;
    let seed=24;
    const random=()=> (seed=seed*16807%2147483647)/2147483647;
    for(let i=0;i<1550;i++){
      const x=random()*1920,y=random()*1080,lum=random();
      const r=(.26+random()*1.2+(i%74===0?1.45:0));
      const center=x<920 && y>270 && y<810;
      ctx.fillStyle='rgba(202,228,255,'+((.13+lum*.69)*(center?.35:1))+')';
      if(r>1.9){ctx.shadowColor='#75caff';ctx.shadowBlur=8;}
      ctx.beginPath();ctx.arc(x,y,r,0,Math.PI*2);ctx.fill();ctx.shadowBlur=0;
    }
  }
  makeSky();
  movie.controls=false;movie.inert=true;cover.hidden=false;
  cover.addEventListener('click',()=>{
    cover.hidden=true;
    movie.controls=true;
    movie.inert=false;
    movie.focus({preventScroll:true});
    movie.play().catch(error=>{
      if(error.name!=='AbortError') document.querySelector('.film-error').hidden=false;
    });
    const rect=movie.getBoundingClientRect();
    if(rect.top<0 || rect.bottom>innerHeight+8) $('overview').scrollIntoView({block:'center',behavior:reduced.matches?'instant':'smooth'});
  });
  movie.addEventListener('ended',()=>{
    if(document.fullscreenElement===movie && document.exitFullscreen) document.exitFullscreen().catch(()=>{});
    movie.controls=false;
    movie.inert=true;
    cover.hidden=false;
  });

  const dialog=$('citation');
  $('show-citation').addEventListener('click',()=>{
    movie.pause();
    pauseMotion();
    dialog.showModal();
  });
  dialog.addEventListener('click',e=>{
    const rect=dialog.getBoundingClientRect();
    if(e.target===dialog && (e.clientX<rect.left || e.clientX>rect.right || e.clientY<rect.top || e.clientY>rect.bottom))dialog.close();
  });

  const slider=$('motion-range'), play=$('motion-play'), points=all('[data-point]');
  const ball=$('ball'),clockTrack=$('clock-track'),stateTrack=$('state-track');
  let request=null, fresh=true;
  function paint(val){
    slider.value=Math.round(val);
    slider.style.setProperty('--value',val/3+'%');
    // This is the exact displacement curve from the final film, not the estimator.
    const u=val/300, f=u*u*(113+175*u*u)/288;
    const elapsed=(val/100).toFixed(2), intrinsic=(f*100).toFixed(0);
    $('clock-now').textContent=elapsed+' s';
    $('state-now').textContent=intrinsic+'%';
    ball.style.setProperty('--pos',100*f+'%');
    ball.style.transform='translateX(-50%) rotate('+(f*720)+'deg)';
    stateTrack.style.setProperty('--at',100*f+'%');clockTrack.style.setProperty('--at',100*u+'%');
    slider.setAttribute('aria-valuetext',elapsed+' seconds, '+intrinsic+' percent intrinsic time');
    points.forEach(btn=>btn.setAttribute('aria-pressed',Math.abs(val-Number(btn.dataset.point))<.5));
  }
  function pauseMotion(){
    if(request!==null) cancelAnimationFrame(request);
    request=null;
    play.querySelector('use').setAttribute('href','#play');
    play.querySelector('span').textContent='Play';
    play.setAttribute('aria-label','Play motion');
  }
  function jump(val){
    pauseMotion();
    fresh=false;
    paint(val);
  }
  play.addEventListener('click',()=>{
    if(request!==null){pauseMotion();return}
    movie.pause();
    const offset=fresh || +slider.value>=300?0:+slider.value;
    fresh=false;
    const start=performance.now()-5000*offset/300;
    play.querySelector('use').setAttribute('href','#pause');
    play.querySelector('span').textContent='Pause';
    play.setAttribute('aria-label','Pause motion');
    function tick(now){
      const fraction=Math.max(0,Math.min(1,(now-start)/5000));
      paint(fraction*300);
      if(fraction===1)pauseMotion();
      else request=requestAnimationFrame(tick);
    }
    request=requestAnimationFrame(tick);
  });
  points.forEach(btn=>btn.addEventListener('click',()=>jump(+btn.dataset.point)));
  slider.addEventListener('input',()=>jump(+slider.value));
  movie.addEventListener('play',pauseMotion);
  document.addEventListener('visibilitychange',()=>{if(document.hidden) pauseMotion()});
  pauseMotion();
  paint(240);

  const copy=$('copy-bib');
  let restore;
  copy.addEventListener('click',async()=>{
    const bib=$('bib');let okay=false;
    try{
      await navigator.clipboard.writeText(bib.textContent);okay=true;
    }catch{
      const sel=window.getSelection(),range=document.createRange();
      range.selectNodeContents(bib);sel.removeAllRanges();sel.addRange(range);
      try{okay=document.execCommand('copy')}catch{}
      if(okay)sel.removeAllRanges();
    }
    copy.querySelector('span').textContent=okay?'Copied':'Text selected';
    copy.querySelector('use').setAttribute('href',okay?'#check':'#copy');
    clearTimeout(restore);
    restore=setTimeout(()=>{
      copy.querySelector('span').textContent='Copy BibTeX';
      copy.querySelector('use').setAttribute('href','#copy')
    },2300);
  });
})();

(()=>{
  const dialog=document.getElementById('figure-dialog'),img=document.getElementById('obs-diff');
  document.querySelector('.figure-view').addEventListener('click',()=>{
    document.getElementById('zoomed-obs').src=img.src;
    dialog.showModal();
  });
  dialog.addEventListener('click',e=>{if(e.target===dialog)dialog.close()});
})();
