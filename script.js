(function(){
  var slides = Array.prototype.slice.call(document.querySelectorAll('.slide'));
  var total = slides.length;
  var idx = slides.findIndex(function(s){return s.classList.contains('active');});
  if(idx < 0){ idx = 0; }

  // ---- pristine snapshot, taken before ANY runtime mutation (KaTeX rendering,
  // class toggling, the stage-fit transform, etc). Per-slide zoom changes are
  // mirrored onto this clone too, so "export" can write back clean source HTML
  // (original \(...\) LaTeX, no frozen runtime state) with just the size tweaks
  // baked in as a style="--scale:N" attribute on each slide. ----
  var pristineDoc = document.documentElement.cloneNode(true);
  var pristineSlides = Array.prototype.slice.call(pristineDoc.querySelectorAll('.slide'));

  // ---- resume where you left off: while editing the HTML you'd otherwise have to
  // click "next" all the way back to your slide after every reload. The URL hash
  // (#7) and localStorage both remember the last slide; the hash wins if present,
  // since it survives copy/paste, bookmarking, and manual F5 refreshes too. ----
  function readHashSlide(){
    var n = parseInt(location.hash.replace('#',''), 10);
    if(!isNaN(n) && n>=1 && n<=total) return n-1;
    return null;
  }
  function readStoredSlide(){
    try {
      var s = parseInt(localStorage.getItem('uow_pres_slide'), 10);
      if(!isNaN(s) && s>=0 && s<total) return s;
    } catch(e){}
    return null;
  }
  var resume = readHashSlide();
  if(resume === null) resume = readStoredSlide();
  if(resume !== null) idx = resume;

  var stage = document.getElementById('stage');
  var viewport = document.getElementById('viewport');
  var progress = document.getElementById('progress');
  var prevBtn = document.getElementById('prevBtn');
  var nextBtn = document.getElementById('nextBtn');
  var fsBtn = document.getElementById('fsBtn');
  var saveBtn = document.getElementById('saveBtn');
  var hint = document.getElementById('hint');
  var globalDate = document.getElementById('globalDate');
  var globalPage = document.getElementById('globalPage');

  // the author/title/date footer is identical on every slide, so it lives once
  // in the markup (#globalFootbar) instead of being repeated on every section; only
  // the "N / total" page counter actually changes, and that's updated here on navigation.
  function fillFooter(){
    var dateStr = new Date().toLocaleDateString('es-ES', {day:'numeric', month:'long', year:'numeric'});
    globalDate.textContent = dateStr;
  }

  // ---- per-slide independent zoom -------------------------------------------------
  // Each slide section carries its own --scale custom property (inline
  // style). CSS already reads var(--scale) everywhere (font-size, image max-height,
  // etc.), so setting it on one slide element only ever affects that slide — slides
  // left untouched simply inherit the :root default of 1. No global flag involved.
  var SCALE_MIN = 0.6, SCALE_MAX = 2.0, SCALE_STEP = 0.1;
  var SCALE_KEY = 'uow_pres_slide_scales';

  function loadScaleMap(){
    try {
      var raw = localStorage.getItem(SCALE_KEY);
      return raw ? JSON.parse(raw) : {};
    } catch(e){ return {}; }
  }
  function saveScaleMap(map){
    try { localStorage.setItem(SCALE_KEY, JSON.stringify(map)); } catch(e){}
  }
  function getScale(slideEl){
    var v = parseFloat(slideEl.style.getPropertyValue('--scale'));
    return isNaN(v) ? 1 : v;
  }
  function setScale(i, value){
    value = Math.max(SCALE_MIN, Math.min(SCALE_MAX, +value.toFixed(2)));
    slides[i].style.setProperty('--scale', value);
    pristineSlides[i].style.setProperty('--scale', value);
    var map = loadScaleMap();
    if(value === 1){ delete map[i]; } else { map[i] = value; }
    saveScaleMap(map);
    updateZoomDisplay();
  }
  function scaleUp(){ setScale(idx, getScale(slides[idx]) + SCALE_STEP); }
  function scaleDown(){ setScale(idx, getScale(slides[idx]) - SCALE_STEP); }

  // Restore any scales saved from a previous session that haven't been exported
  // into the file yet. A value already baked into the HTML (inline style coming
  // straight from the source file) always wins over a leftover localStorage entry.
  (function restoreSavedScales(){
    var map = loadScaleMap();
    Object.keys(map).forEach(function(key){
      var i = parseInt(key, 10);
      if(isNaN(i) || i<0 || i>=total) return;
      if(slides[i].style.getPropertyValue('--scale')) return; // file already sets it
      slides[i].style.setProperty('--scale', map[i]);
      pristineSlides[i].style.setProperty('--scale', map[i]);
    });
  })();

  function updateZoomDisplay(){
    var pct = Math.round(getScale(slides[idx]) * 100);
    globalPage.textContent = (idx+1) + ' / ' + total + (pct !== 100 ? '  \u00b7  ' + pct + '%' : '');
  }

  // ---- export: download a copy of this same file with the per-slide sizes baked in ----
  function exportHTML(){
    pristineSlides.forEach(function(s, i){ s.classList.toggle('active', i === idx); });
    var html = '<!DOCTYPE html>\n' + pristineDoc.outerHTML;
    var blob = new Blob([html], {type:'text/html'});
    var url = URL.createObjectURL(blob);
    var a = document.createElement('a');
    a.href = url;
    a.download = 'index.html';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(function(){ URL.revokeObjectURL(url); }, 1000);
  }
  saveBtn.addEventListener('click', exportHTML);

  // ---- fragments: reveal pieces of a slide one at a time ---------------------------
  // Two opt-in modes, same visual style, pick whichever fits each slide:
  //   class="fragment"       -> click-driven. Each press of next/prev (clicker,
  //                              arrow keys, swipe, the on-screen buttons) reveals
  //                              or hides one more piece, like a PowerPoint "appear"
  //                              build, before the deck actually changes slide.
  //   class="fragment-auto"  -> time-driven. Reveals on its own, staggered, the
  //                              moment you land on the slide — no clicks needed.
  //                              Optional data-delay="600" (ms) per element to tune
  //                              its own timing; otherwise a sensible default stagger.
  // Both can be mixed on the same slide if needed.
  var fragRevealed = {}; // slideIndex -> how many .fragment elements are currently shown

  function getFragments(slideEl){
    return Array.prototype.slice.call(slideEl.querySelectorAll('.fragment'));
  }
  function applyFragmentVisibility(i){
    var frags = getFragments(slides[i]);
    var n = fragRevealed[i] || 0;
    frags.forEach(function(el, j){ el.classList.toggle('visible', j < n); });
  }
  function setRevealed(i, n){
    fragRevealed[i] = n;
    applyFragmentVisibility(i);
  }

  var autoTimers = [];
  function clearAutoTimers(){
    autoTimers.forEach(clearTimeout);
    autoTimers = [];
  }
  function playAutoFragments(slideEl){
    clearAutoTimers();
    var els = Array.prototype.slice.call(slideEl.querySelectorAll('.fragment-auto'));
    els.forEach(function(el){ el.classList.remove('visible'); });
    els.forEach(function(el, i){
      var delay = parseInt(el.getAttribute('data-delay'), 10);
      if(isNaN(delay)) delay = 160 + i*220;
      autoTimers.push(setTimeout(function(){ el.classList.add('visible'); }, delay));
    });
  }

  var lastIdx = -1;

  // ---- videos con autoplay+loop: se reproducen solo mientras su diapositiva
  // está activa; al salir de la diapositiva se pausan y se rebobinan, para
  // que la próxima vez que se entre vuelvan a arrancar desde el inicio.
  function manageAutoplayVideos(activeIdx){
    slides.forEach(function(s, i){
      var vids = s.querySelectorAll('video.autoplay-loop-video');
      vids.forEach(function(v){
        if(i === activeIdx){
          v.currentTime = 0;
          var p = v.play();
          if(p && p.catch) p.catch(function(){});
        } else {
          v.pause();
          v.currentTime = 0;
        }
      });
    });
    // ---- animación SEIR: arranca (rebobina desde cero) al entrar a su slide,
    // se detiene al salir, igual que un video autoplay+loop. ----
    if(window.SEIR){
      var anim = document.getElementById('seirAnim');
      var seirSlide = anim ? anim.closest('.slide') : null;
      if(seirSlide && slides[activeIdx] === seirSlide){
        window.SEIR.start();   // resetea población e inicia el bucle
      } else {
        window.SEIR.stop();
      }
    }
  }

  function update(){
    var changed = idx !== lastIdx;
    slides.forEach(function(s, i){ s.classList.toggle('active', i === idx); });
    progress.style.width = ((idx+1)/total*100) + '%';
    updateZoomDisplay();
    prevBtn.disabled = idx === 0;
    nextBtn.disabled = idx === total-1;
    try { history.replaceState(null, '', '#' + (idx+1)); } catch(e){}
    try { localStorage.setItem('uow_pres_slide', idx); } catch(e){}
    if(changed){
      playAutoFragments(slides[idx]);
      manageAutoplayVideos(idx);
      lastIdx = idx;
    }
  }

  function goTo(i){
    if(i < 0) i = 0;
    if(i > total-1) i = total-1;
    idx = i;
    setRevealed(idx, getFragments(slides[idx]).length); // jumping straight here -> show it fully built
    update();
  }
  function next(){
    var frags = getFragments(slides[idx]);
    var n = fragRevealed[idx] || 0;
    if(n < frags.length){ setRevealed(idx, n + 1); return; }
    if(idx < total - 1){
      idx = idx + 1;
      setRevealed(idx, 0); // arriving forward -> build it up one click at a time
      update();
    }
  }
  function prev(){
    var n = fragRevealed[idx] || 0;
    if(n > 0){ setRevealed(idx, n - 1); return; }
    if(idx > 0){
      idx = idx - 1;
      setRevealed(idx, getFragments(slides[idx]).length); // arriving backward -> already fully built
      update();
    }
  }

  prevBtn.addEventListener('click', prev);
  nextBtn.addEventListener('click', next);

  window.addEventListener('hashchange', function(){
    var h = readHashSlide();
    if(h !== null && h !== idx){ goTo(h); }
  });

  document.addEventListener('keydown', function(e){
    if((e.key === 's' || e.key === 'S') && (e.ctrlKey || e.metaKey)){ e.preventDefault(); exportHTML(); return; }
    if(e.key === 'ArrowRight' || e.key === ' ' || e.key === 'PageDown'){ e.preventDefault(); next(); }
    else if(e.key === 'ArrowLeft' || e.key === 'PageUp'){ e.preventDefault(); prev(); }
    else if(e.key === 'Home'){ e.preventDefault(); goTo(0); }
    else if(e.key === 'End'){ e.preventDefault(); goTo(total-1); }
    else if(e.key === 'f' || e.key === 'F'){ toggleFullscreen(); }
    else if(e.key === '+' || e.key === '='){ scaleUp(); }
    else if(e.key === '-' || e.key === '_'){ scaleDown(); }
  });

  var touchStartX = null;
  viewport.addEventListener('touchstart', function(e){ touchStartX = e.changedTouches[0].clientX; }, {passive:true});
  viewport.addEventListener('touchend', function(e){
    if(touchStartX === null) return;
    var dx = e.changedTouches[0].clientX - touchStartX;
    if(Math.abs(dx) > 50){ dx < 0 ? next() : prev(); }
    touchStartX = null;
  }, {passive:true});

  function toggleFullscreen(){
    if(!document.fullscreenElement){
      (stage.requestFullscreen || stage.webkitRequestFullscreen || function(){}).call(stage);
    } else {
      (document.exitFullscreen || document.webkitExitFullscreen || function(){}).call(document);
    }
  }
  fsBtn.addEventListener('click', toggleFullscreen);

  function fitStage(){
    var vw = viewport.clientWidth, vh = viewport.clientHeight;
    var fitScale = Math.min(vw/1280, vh/720) * 0.94;
    stage.style.transform = 'scale(' + fitScale + ')';
  }
  window.addEventListener('resize', fitStage);
  document.addEventListener('fullscreenchange', fitStage);
  fitStage();

  // ════════════════════════════════════════════════════════════════
  // ANIMACIÓN SEIR (sustituye al video). Modelo compartimental:
  // S (susceptible) → E (expuesto) → I (infectado) → R (recuperado).
  // Las personas se mueven; al cruzarse un infectado con un susceptible,
  // vuela una "cepa" de virus que lo contagia. Barras S/E/I/R en vivo.
  // window.SEIR.start() reinicia y arranca; .stop() detiene el bucle.
  // ════════════════════════════════════════════════════════════════
  (function buildSEIR(){
    var host = document.getElementById('seirAnim');
    if(!host) return;
    var canvas = document.createElement('canvas');
    host.appendChild(canvas);
    var ctx = canvas.getContext('2d');

    // resolución interna fija (se escala por CSS)
    var W = 600, H = 600;
    canvas.width = W; canvas.height = H;

    // paleta por estado
    var COL = {
      S:'#5b9bd5',   // susceptible  - azul
      E:'#e6b800',   // expuesto     - amarillo
      I:'#e23b3b',   // infectado    - rojo
      R:'#3fb56b'    // recuperado   - verde
    };
    var LBL = {S:'Susceptibles', E:'Expuestos', I:'Infectados', R:'Recuperados'};

    // zona de simulación (arriba: barras/leyenda · abajo: panel de parámetros)
    var TOP = 150, PAD = 18, BOTTOM = 96;
    var simY0 = TOP, simY1 = H - BOTTOM, simX0 = PAD, simX1 = W - PAD;

    var FPS = 60;               // referencia para convertir frames -> "días"

    var N = 70;                 // población
    var people = [];
    var viruses = [];           // cepas voladoras
    var raf = null, running = false;
    var tick = 0;

    // parámetros del "modelo" (escala visual, no numérica)
    var INF_RADIUS = 34;        // distancia de contagio
    var INCUB = 150;            // frames E->I (incubación)
    var RECOV = 420;            // frames I->R (recuperación)
    var P_INFECT = 0.020;       // prob. de contagio por contacto/frame

    function rand(a,b){return a+Math.random()*(b-a);}

    function reset(){
      people = [];
      viruses = [];
      tick = 0;
      for(var i=0;i<N;i++){
        var ang = Math.random()*Math.PI*2, sp = rand(0.5,1.3);
        people.push({
          x: rand(simX0+10, simX1-10),
          y: rand(simY0+10, simY1-10),
          vx: Math.cos(ang)*sp, vy: Math.sin(ang)*sp,
          state:'S', timer:0, r:7, pulse:Math.random()*6.28
        });
      }
      // sembrar 2 infectados (paciente cero)
      for(var k=0;k<2;k++){ var p=people[(Math.random()*N)|0]; p.state='I'; p.timer=0; }
    }

    function spawnVirus(x,y,tx,ty){
      var dx=tx-x, dy=ty-y, d=Math.hypot(dx,dy)||1;
      viruses.push({x:x,y:y, vx:dx/d*3.2, vy:dy/d*3.2, life:0, max:d/3.2+4, rot:Math.random()*6.28, target:null});
    }

    function step(){
      // mover personas + rebote
      for(var i=0;i<people.length;i++){
        var p=people[i];
        p.x+=p.vx; p.y+=p.vy; p.pulse+=0.15;
        if(p.x<simX0+p.r){p.x=simX0+p.r;p.vx*=-1;}
        if(p.x>simX1-p.r){p.x=simX1-p.r;p.vx*=-1;}
        if(p.y<simY0+p.r){p.y=simY0+p.r;p.vy*=-1;}
        if(p.y>simY1-p.r){p.y=simY1-p.r;p.vy*=-1;}
        // pequeños cambios de rumbo (deambular)
        if(Math.random()<0.02){ var a=Math.atan2(p.vy,p.vx)+rand(-0.6,0.6),s=Math.hypot(p.vx,p.vy); p.vx=Math.cos(a)*s; p.vy=Math.sin(a)*s; }
        // transiciones temporales
        if(p.state==='E'){ p.timer++; if(p.timer>=INCUB){p.state='I';p.timer=0;} }
        else if(p.state==='I'){ p.timer++; if(p.timer>=RECOV){p.state='R';p.timer=0;} }
      }
      // contagios: I cerca de S -> lanza cepa, S pasa a E
      for(var a=0;a<people.length;a++){
        if(people[a].state!=='I') continue;
        for(var b=0;b<people.length;b++){
          if(people[b].state!=='S') continue;
          var dx=people[a].x-people[b].x, dy=people[a].y-people[b].y;
          var d2=dx*dx+dy*dy;
          if(d2 < INF_RADIUS*INF_RADIUS){
            if(Math.random()<P_INFECT){
              people[b].state='E'; people[b].timer=0;
              spawnVirus(people[a].x, people[a].y, people[b].x, people[b].y);
            }
          }
        }
      }
      // mover cepas
      for(var v=viruses.length-1;v>=0;v--){
        var vr=viruses[v]; vr.x+=vr.vx; vr.y+=vr.vy; vr.life++; vr.rot+=0.3;
        if(vr.life>vr.max) viruses.splice(v,1);
      }
      tick++;
      // re-siembra si la epidemia se extingue, para que el bucle nunca muera
      var counts=count();
      if(counts.I===0 && counts.E===0){
        if(tick>120){ // deja ver el final un momento, luego reinicia
          reset();
        }
      }
    }

    function count(){
      var c={S:0,E:0,I:0,R:0};
      for(var i=0;i<people.length;i++) c[people[i].state]++;
      return c;
    }

    // ---- dibujo de una cepa de virus (círculo con espigas) ----
    function drawVirus(x,y,r,rot,col,alpha){
      ctx.save();
      ctx.translate(x,y); ctx.rotate(rot); ctx.globalAlpha=alpha;
      ctx.fillStyle=col; ctx.strokeStyle=col; ctx.lineWidth=2;
      var spikes=8;
      for(var s=0;s<spikes;s++){
        var ang=(s/spikes)*Math.PI*2;
        ctx.beginPath();
        ctx.moveTo(Math.cos(ang)*r, Math.sin(ang)*r);
        ctx.lineTo(Math.cos(ang)*(r+r*0.7), Math.sin(ang)*(r+r*0.7));
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(Math.cos(ang)*(r+r*0.7), Math.sin(ang)*(r+r*0.7), r*0.22, 0, Math.PI*2);
        ctx.fill();
      }
      ctx.beginPath(); ctx.arc(0,0,r,0,Math.PI*2); ctx.fill();
      ctx.globalAlpha=alpha*0.5; ctx.fillStyle='rgba(255,255,255,.5)';
      ctx.beginPath(); ctx.arc(-r*0.3,-r*0.3,r*0.3,0,Math.PI*2); ctx.fill();
      ctx.restore();
    }

    function drawBars(c){
      var order=['S','E','I','R'];
      var bx=PAD, bw=W-PAD*2, bh=22, by=92;
      // barra apilada proporcional
      var x=bx;
      for(var i=0;i<order.length;i++){
        var k=order[i], frac=c[k]/N, seg=frac*bw;
        ctx.fillStyle=COL[k];
        roundRectPath(x, by, Math.max(0,seg-2), bh, 4); ctx.fill();
        x+=seg;
      }
      // título
      ctx.fillStyle='#dce9f7'; ctx.font='700 26px "Source Serif 4", serif'; ctx.textAlign='left';
      ctx.fillText('Modelo SEIR', PAD, 42);
      ctx.fillStyle='#9fb6cf'; ctx.font='italic 15px "Source Serif 4", serif';
      ctx.fillText('S → E → I → R · el contagio cambia el sistema', PAD, 66);
      // leyenda con contadores
      var lx=PAD, ly=132;
      ctx.font='600 14px "Source Serif 4", serif'; ctx.textAlign='left';
      for(var j=0;j<order.length;j++){
        var kk=order[j];
        ctx.fillStyle=COL[kk];
        ctx.beginPath(); ctx.arc(lx+6, ly-5, 6, 0, Math.PI*2); ctx.fill();
        ctx.fillStyle='#cfdcec';
        ctx.fillText(kk+' '+c[kk], lx+16, ly);
        lx += 64;
      }
    }

    function roundRectPath(x,y,w,h,r){
      ctx.beginPath();
      ctx.moveTo(x+r,y);
      ctx.arcTo(x+w,y,x+w,y+h,r);
      ctx.arcTo(x+w,y+h,x,y+h,r);
      ctx.arcTo(x,y+h,x,y,r);
      ctx.arcTo(x,y,x+w,y,r);
      ctx.closePath();
    }

    function draw(){
      ctx.clearRect(0,0,W,H);
      // fondo de la "ciudad"
      var g=ctx.createLinearGradient(0,TOP,0,H);
      g.addColorStop(0,'rgba(255,255,255,.04)');
      g.addColorStop(1,'rgba(255,255,255,.10)');
      ctx.fillStyle=g;
      roundRectPath(simX0, simY0, simX1-simX0, simY1-simY0, 14); ctx.fill();
      ctx.strokeStyle='rgba(255,255,255,.12)'; ctx.lineWidth=1.5; ctx.stroke();

      var c=count();
      drawBars(c);

      // halos de contagio alrededor de infectados
      for(var i=0;i<people.length;i++){
        var p=people[i];
        if(p.state==='I'){
          var pr=INF_RADIUS*(0.85+0.15*Math.sin(p.pulse));
          var rg=ctx.createRadialGradient(p.x,p.y,2,p.x,p.y,pr);
          rg.addColorStop(0,'rgba(226,59,59,.20)');
          rg.addColorStop(1,'rgba(226,59,59,0)');
          ctx.fillStyle=rg;
          ctx.beginPath(); ctx.arc(p.x,p.y,pr,0,Math.PI*2); ctx.fill();
        }
      }

      // personas
      for(var i2=0;i2<people.length;i2++){
        var q=people[i2];
        ctx.fillStyle=COL[q.state];
        ctx.beginPath(); ctx.arc(q.x,q.y,q.r,0,Math.PI*2); ctx.fill();
        // borde
        ctx.lineWidth=2; ctx.strokeStyle='rgba(255,255,255,.55)'; ctx.stroke();
        // los infectados llevan una mini cepa encima
        if(q.state==='I'){
          drawVirus(q.x, q.y-q.r-7, 4.5, q.pulse, '#e23b3b', 1);
        } else if(q.state==='E'){
          // expuesto: anillo punteado (incubando)
          ctx.setLineDash([3,3]); ctx.strokeStyle='rgba(230,184,0,.9)'; ctx.lineWidth=1.6;
          ctx.beginPath(); ctx.arc(q.x,q.y,q.r+4,0,Math.PI*2); ctx.stroke();
          ctx.setLineDash([]);
        }
      }

      // cepas voladoras (contagios en curso)
      for(var v=0;v<viruses.length;v++){
        var vr=viruses[v];
        var alpha=1-(vr.life/vr.max)*0.3;
        drawVirus(vr.x, vr.y, 7, vr.rot, '#ff5a5a', alpha);
      }

      // panel inferior: parámetros + paso del tiempo
      drawParams(c);
    }

    // ---- panel inferior con parámetros del modelo y el reloj ----
    function drawParams(c){
      var py = simY1 + 12;                 // arranque del panel (bajo la ciudad)
      var ph = H - py - 8;
      // caja
      ctx.fillStyle='rgba(255,255,255,.05)';
      roundRectPath(PAD, py, W-PAD*2, ph, 10); ctx.fill();
      ctx.strokeStyle='rgba(255,255,255,.10)'; ctx.lineWidth=1; ctx.stroke();

      // "días" transcurridos (1 día ≈ 1 segundo de simulación)
      var dias = (tick/FPS);
      // R0 efectivo aproximado (didáctico): contagiosidad × contactos × duración
      var R0 = (P_INFECT*FPS) * (RECOV/FPS) * 1.6;

      // fila de parámetros tipo "chips"
      var items = [
        {lab:'β contagio', val:(P_INFECT*FPS).toFixed(2)+' /día', col:'#e23b3b'},
        {lab:'Incubación', val:(INCUB/FPS).toFixed(1)+' días', col:'#e6b800'},
        {lab:'Recuperación', val:(RECOV/FPS).toFixed(1)+' días', col:'#3fb56b'},
        {lab:'R₀ aprox.', val:R0.toFixed(1), col:'#9fd0ff'}
      ];
      var n = items.length;
      var colW = (W-PAD*2-16)/n;
      var x0 = PAD+8, yLab = py+22, yVal = py+44;
      ctx.textAlign='left';
      for(var i=0;i<n;i++){
        var it=items[i], cx=x0+i*colW;
        // punto de color
        ctx.fillStyle=it.col;
        ctx.beginPath(); ctx.arc(cx+5, yLab-5, 4, 0, Math.PI*2); ctx.fill();
        // etiqueta
        ctx.fillStyle='#9fb6cf'; ctx.font='600 13px "Source Serif 4", serif';
        ctx.fillText(it.lab, cx+15, yLab);
        // valor
        ctx.fillStyle='#eaf2fb'; ctx.font='700 17px "JetBrains Mono", monospace';
        ctx.fillText(it.val, cx+15, yVal);
        // separador
        if(i<n-1){ ctx.strokeStyle='rgba(255,255,255,.08)'; ctx.lineWidth=1;
          ctx.beginPath(); ctx.moveTo(cx+colW-6, py+10); ctx.lineTo(cx+colW-6, py+ph-10); ctx.stroke(); }
      }

      // reloj de tiempo: lo dibujamos sobre la esquina inferior derecha de la
      // ciudad, semitransparente, para que no tape a las personas.
      ctx.textAlign='right';
      ctx.fillStyle='#ffd9a3'; ctx.font='700 15px "JetBrains Mono", monospace';
      ctx.fillText('t = '+dias.toFixed(1)+' días', W-PAD-10, simY1-10);
      ctx.fillStyle='rgba(159,182,207,.9)'; ctx.font='600 11px "Source Serif 4", serif';
      ctx.fillText('paso del tiempo', W-PAD-10, simY1-26);
      ctx.textAlign='left';
    }

    function loop(){
      if(!running) return;
      // sub-steps para fluidez
      step();
      draw();
      raf=requestAnimationFrame(loop);
    }

    function start(){
      var reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      reset();
      draw();
      if(reduce) return;          // estático si el usuario lo pide
      if(raf) cancelAnimationFrame(raf);
      running=true;
      raf=requestAnimationFrame(loop);
    }
    function stop(){
      running=false;
      if(raf){ cancelAnimationFrame(raf); raf=null; }
    }

    window.SEIR={start:start, stop:stop};
    // primer frame estático para que no se vea vacío antes de activar la slide
    reset(); draw();
  })();

  fillFooter();
  setRevealed(idx, getFragments(slides[idx]).length);
  update();

  if(window.renderMathInElement){
    renderMathInElement(document.body, {
      delimiters: [
        {left: "\\[", right: "\\]", display: true},
        {left: "\\(", right: "\\)", display: false}
      ],
      throwOnError: false
    });
  }

  setTimeout(function(){ hint.classList.add('show'); }, 400);
  setTimeout(function(){ hint.classList.remove('show'); }, 3800);
})();
