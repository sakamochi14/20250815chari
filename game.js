// ChariRun v3 - plain JS Canvas version
(function(){
  const c = document.getElementById('game');
  const ctx = c.getContext('2d');
  const scoreEl = document.getElementById('score');
  const bestEl = document.getElementById('best');
  const jumpsEl = document.getElementById('jumps');
  const levelEl = document.getElementById('level');
  document.getElementById('year').textContent = new Date().getFullYear();

  const DPR = Math.max(1, Math.min(2, window.devicePixelRatio || 1));
  const Wcss = 900, Hcss = 420;
  c.width = Math.floor(Wcss * DPR);
  c.height = Math.floor(Hcss * DPR);
  c.style.width = Wcss + "px";
  c.style.height = Hcss + "px";
  ctx.setTransform(DPR,0,0,DPR,0,0);

  const GROUND_Y = Hcss - 64;
  const GRAVITY = 0.6;
  let speed = 5.2;
  let tick = 0;
  let state = "menu"; // menu | playing | paused | gameover

  const player = {
    x: 140,
    y: GROUND_Y - 18,
    vy: 0,
    r: 18,
    alive: true,
    wheelRot: 0,
    jumpCount: 0,
    maxJumps: 3,
  };

  const obstacles = [];
  let lastSpawnX = Wcss + 120;
  let scoreLocal = 0;
  let high = parseInt(localStorage.getItem('chari_high_v3') || '0', 10) || 0;
  bestEl.textContent = "BEST: " + high;

  function getDifficulty(sc){ return Math.min(2.0, sc / 1500); }
  function getLevel(sc){ return 1 + Math.floor(sc / 700); }

  function rand(min,max){ return Math.floor(Math.random()*(max-min+1))+min; }
  function clamp(v,a,b){ return Math.max(a, Math.min(b, v)); }

  function spawn(diff){
    const gapChance = Math.min(0.8, 0.5 + diff*0.25);
    const baseGap = clamp(160 - diff*50, 90, 220);
    const dist = rand(baseGap, baseGap + 120 - Math.floor(diff*30));
    const hardPattern = Math.random() < (diff > 0.8 ? 0.18 : 0.04);

    if(hardPattern && diff > 0.6){
      const w1 = rand(26,52);
      const h1 = rand(32, Math.min(100, 50 + diff*35));
      const gap1 = rand(26,42);
      const w2 = rand(26,52);
      const h2 = clamp(h1 + rand(-12,22), 28, Math.min(116, 70 + diff*40));
      const x1 = lastSpawnX + dist;
      obstacles.push({type:'block', x:x1, w:w1, h:h1});
      obstacles.push({type:'block', x:x1 + w1 + gap1, w:w2, h:h2});
      lastSpawnX = x1 + w1 + gap1 + w2;
    }else if(Math.random() < gapChance){
      const w = rand(80, Math.min(260, 140 + Math.floor(diff*120)));
      const x = lastSpawnX + dist;
      obstacles.push({type:'gap', x, w});
      lastSpawnX = x + w;
    }else{
      const w = rand(28, Math.min(76, 56 + Math.floor(diff*18)));
      const h = rand(22, Math.min(120, 60 + Math.floor(diff*40)));
      const x = lastSpawnX + dist;
      obstacles.push({type:'block', x, w, h});
      lastSpawnX = x + w;
    }
  }

  function isOverGap(pxCenter){
    const px = pxCenter + player.r*0.6;
    for(const ob of obstacles){
      if(ob.type==='gap'){
        if(px >= ob.x && px <= ob.x + ob.w) return true;
      }
    }
    return false;
  }

  function circleRectHit(cx,cy,r,rx,ry,rw,rh){
    const nx = clamp(cx, rx, rx+rw);
    const ny = clamp(cy, ry, ry+rh);
    const dx = cx - nx;
    const dy = cy - ny;
    return dx*dx + dy*dy <= r*r;
  }

  let wantJump = false;
  function doJump(){
    if(state!=='playing' || !player.alive) return;
    if(player.jumpCount >= player.maxJumps) return;
    const base = -11.8;
    const delta = 1.2 * player.jumpCount;
    player.vy = base + delta;
    player.jumpCount += 1;
  }

  function reset(){
    obstacles.length = 0;
    lastSpawnX = Wcss + 120;
    for(let i=0;i<8;i++) spawn(0);
    player.x = 140;
    player.y = GROUND_Y - player.r;
    player.vy = 0;
    player.alive = true;
    player.wheelRot = 0;
    player.jumpCount = 0;
    speed = 5.2;
    scoreLocal = 0;
    tick = 0;
    updateHUD();
  }

  // initial fill
  for(let i=0;i<8;i++) spawn(0);
  updateHUD();

  function keydown(e){
    if(e.repeat) return;
    if(e.code==='Space' || e.code==='ArrowUp' || e.code==='KeyW'){
      e.preventDefault();
      if(state==='menu') state='playing';
      wantJump = true;
    }else if(e.code==='KeyR'){
      e.preventDefault();
      reset();
      state = 'playing';
    }else if(e.code==='KeyP'){
      e.preventDefault();
      if(state==='playing') state='paused';
      else if(state==='paused') state='playing';
    }
  }
  window.addEventListener('keydown', keydown);
  c.addEventListener('pointerdown', function(){
    if(state==='menu') state='playing';
    wantJump = true;
  });

  document.getElementById('btnStart').addEventListener('click', ()=>{ if(state!=='playing'){ if(state==='menu') reset(); state='playing'; } });
  document.getElementById('btnPause').addEventListener('click', ()=>{ state = (state==='paused' ? 'playing' : 'paused'); });
  document.getElementById('btnRestart').addEventListener('click', ()=>{ reset(); state='playing'; });

  let rafId = null;
  function loop(){
    rafId = requestAnimationFrame(loop);
    render(getLevel(scoreLocal));
    if(state==='paused') return;

    if(state==='playing'){
      tick++;
      const diff = getDifficulty(scoreLocal);
      speed = Math.min(16, speed + 0.0009 + diff*0.0006);

      if(wantJump){ doJump(); wantJump = false; }

      // physics
      player.vy += GRAVITY;
      player.y += player.vy;

      const overGap = isOverGap(player.x);
      if(!overGap && player.y + player.r >= GROUND_Y){
        player.y = GROUND_Y - player.r;
        player.vy = 0;
        player.jumpCount = 0;
      }

      if(player.y - player.r > Hcss + 10){
        player.alive = false;
        state = 'gameover';
      }

      // scroll
      for(const ob of obstacles) ob.x -= speed;
      lastSpawnX -= speed;

      // cleanup
      while(obstacles.length && (obstacles[0].x + (obstacles[0].w||0)) < -80){
        obstacles.shift();
      }

      // spawn ahead
      const ahead = Wcss + 860 + Math.floor(diff*200);
      while(lastSpawnX < ahead) spawn(diff);

      // collisions
      for(const ob of obstacles){
        if(ob.type==='block'){
          const rx=ob.x, rw=ob.w, rh=ob.h, ry=GROUND_Y - rh;
          if(circleRectHit(player.x, player.y, player.r*0.92, rx, ry, rw, rh)){
            player.alive = false;
            state = 'gameover';
            break;
          }
        }
      }

      // score
      scoreLocal += speed * 0.4;
      updateHUD();
      if(scoreLocal > high){
        high = Math.floor(scoreLocal);
        localStorage.setItem('chari_high_v3', String(high));
        bestEl.textContent = "BEST: " + high;
      }

      // bike rotation
      player.wheelRot += speed * 0.06;
    }
  }
  loop();

  function updateHUD(){
    scoreEl.textContent = "SCORE: " + Math.floor(scoreLocal);
    jumpsEl.textContent = "JUMPS: " + (player.maxJumps - player.jumpCount) + "/3";
    levelEl.textContent = "LV: " + getLevel(scoreLocal);
  }

  // === RENDER ===
  function render(lv){
    ctx.clearRect(0,0,Wcss,Hcss);
    drawSky(ctx, Wcss, Hcss, tick);
    drawParallaxHills(ctx, Wcss, Hcss, tick, speed);
    drawGroundWithGaps(ctx, Wcss, GROUND_Y, obstacles);
    for(const ob of obstacles){
      if(ob.type==='gap') continue;
      drawBlock(ctx, ob.x, GROUND_Y - ob.h, ob.w, ob.h);
    }
    drawBike(ctx, player.x, player.y, player.r, player.wheelRot);
    if(state==='menu') drawBanner(ctx, Wcss, Hcss, "タップ/スペースで開始（3段ジャンプ可）");
    if(state==='paused') drawBanner(ctx, Wcss, Hcss, "一時停止中：Pで再開");
    if(state==='gameover') drawBanner(ctx, Wcss, Hcss, "ゲームオーバー：Rで再挑戦");
  }

  // === Drawing helpers ===
  function drawSky(ctx, W, H, tick){
    const g = ctx.createLinearGradient(0,0,0,H);
    g.addColorStop(0, '#0b1530');
    g.addColorStop(1, '#0a1020');
    ctx.fillStyle = g;
    ctx.fillRect(0,0,W,H);
    ctx.globalAlpha = 0.7;
    ctx.fillStyle = '#cbd5e1';
    for(let i=0;i<60;i++){
      const x = (i*151 + (tick*0.2)) % (W+60) - 30;
      const y = (i*57) % (H*0.6);
      ctx.fillRect(x,y,1.5,1.5);
    }
    ctx.globalAlpha = 1;
  }

  function drawParallaxHills(ctx,W,H,tick,speed){
    const layers=[{h:140,a:0.35},{h:100,a:0.55},{h:70,a:0.8}];
    layers.forEach((L,idx)=>{
      ctx.fillStyle = `rgba(46,67,112, ${0.16 + idx*0.07})`;
      const yBase = H - (80 + L.h);
      const step = 180;
      const offset = -((tick*(0.3 + L.a)) % step);
      ctx.beginPath();
      ctx.moveTo(0,H);
      for(let x=-step; x<=W+step; x+=step){
        const peak = yBase + Math.sin((x+offset)*0.01) * (12 + idx*4);
        ctx.lineTo(x+offset, peak);
        ctx.lineTo(x + step*0.5 + offset, peak + 24 + idx*6);
        ctx.lineTo(x + step + offset, peak);
      }
      ctx.lineTo(W,H);
      ctx.closePath();
      ctx.fill();
    });
  }

  function drawGroundWithGaps(ctx,W,GY,obstacles){
    const gaps=[];
    for(const ob of obstacles){
      if(ob.type==='gap' && ob.w){
        const start = Math.max(0, ob.x);
        const end = Math.min(W, ob.x + ob.w);
        if(end>0 && start < W) gaps.push([start,end]);
      }
    }
    gaps.sort((a,b)=>a[0]-b[0]);
    const merged=[];
    for(const g of gaps){
      if(!merged.length || g[0] > merged[merged.length-1][1]) merged.push(g.slice());
      else merged[merged.length-1][1] = Math.max(merged[merged.length-1][1], g[1]);
    }
    let cursor=0;
    for(const [gs,ge] of merged){
      if(cursor<gs) drawGroundSegment(ctx, cursor, gs, GY);
      drawGap(ctx, gs, ge, GY);
      cursor = Math.max(cursor, ge);
    }
    if(cursor<W) drawGroundSegment(ctx, cursor, W, GY);
  }

  function drawGroundSegment(ctx,x1,x2,GY){
    if(x2<=x1) return;
    ctx.strokeStyle = '#64748b';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(x1, GY);
    ctx.lineTo(x2, GY);
    ctx.stroke();
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(x1, GY+2, x2-x1, 999);
  }

  function drawGap(ctx,x1,x2,GY){
    if(x2<=x1) return;
    ctx.fillStyle = '#020617';
    ctx.fillRect(x1, GY+2, x2-x1, 999);
    ctx.strokeStyle = '#94a3b8';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(x1, GY);
    ctx.lineTo(x1, GY+10);
    ctx.moveTo(x2, GY);
    ctx.lineTo(x2, GY+10);
    ctx.stroke();
  }

  function drawBlock(ctx,x,y,w,h){
    const r=6;
    ctx.fillStyle = '#94a3b8';
    ctx.beginPath();
    ctx.moveTo(x+r,y);
    ctx.lineTo(x+w-r,y);
    ctx.quadraticCurveTo(x+w,y,x+w,y+r);
    ctx.lineTo(x+w,y+h-r);
    ctx.quadraticCurveTo(x+w,y+h,x+w-r,y+h);
    ctx.lineTo(x+r,y+h);
    ctx.quadraticCurveTo(x,y+h,x,y+h-r);
    ctx.lineTo(x,y+r);
    ctx.quadraticCurveTo(x,y,x+r,y);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = 'rgba(0,0,0,0.25)';
    ctx.fillRect(x+3, y+h, w, 4);
  }

  function drawBike(ctx,x,y,r,rot){
    ctx.fillStyle = 'rgba(0,0,0,0.35)';
    ctx.beginPath();
    ctx.ellipse(x, y + r + 8, r*1.3, r*0.4, 0, 0, Math.PI*2);
    ctx.fill();

    const wheel = (ox)=>{
      ctx.save();
      ctx.translate(ox, y);
      ctx.rotate(rot);
      ctx.strokeStyle = '#e2e8f0';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(0,0,r,0,Math.PI*2);
      ctx.stroke();
      ctx.lineWidth = 2;
      for(let i=0;i<6;i++){
        ctx.beginPath();
        ctx.moveTo(0,0);
        const a = (i/6)*Math.PI*2;
        ctx.lineTo(Math.cos(a)*r, Math.sin(a)*r);
        ctx.stroke();
      }
      ctx.restore();
    };
    wheel(x - r*0.9);
    wheel(x + r*0.9);

    ctx.strokeStyle = '#38bdf8';
    ctx.lineWidth = 3.2;
    ctx.beginPath();
    ctx.moveTo(x - r*0.9, y);
    ctx.lineTo(x, y - r*0.8);
    ctx.lineTo(x + r*0.9, y);
    ctx.lineTo(x - r*0.2, y + r*0.2);
    ctx.closePath();
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(x + r*0.9, y);
    ctx.lineTo(x + r*0.9 + 14, y - 12);
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(x - r*0.2, y - r*0.2);
    ctx.lineTo(x - r*0.6, y - r*0.7);
    ctx.stroke();

    ctx.fillStyle = '#f1f5f9';
    ctx.beginPath();
    ctx.arc(x, y - r*1.4, r*0.45, 0, Math.PI*2);
    ctx.fill();
    ctx.strokeStyle = '#f97316';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(x, y - r*1.0);
    ctx.lineTo(x - r*0.2, y - r*0.1);
    ctx.lineTo(x - r*0.9, y);
    ctx.stroke();
  }

  function drawBanner(ctx,W,H,text){
    ctx.fillStyle = 'rgba(2,6,23,0.65)';
    const bw = Math.min(W - 40, Math.max(360, text.length * 14));
    const bh = 72;
    const bx = (W - bw) / 2;
    const by = (H - bh) / 2 - 20;
    ctx.fillRect(bx, by, bw, bh);
    ctx.strokeStyle = '#64748b';
    ctx.lineWidth = 2;
    ctx.strokeRect(bx + 1, by + 1, bw - 2, bh - 2);

    ctx.fillStyle = '#e2e8f0';
    ctx.font = 'bold 20px system-ui, -apple-system, Segoe UI, Arial';
    ctx.textAlign = 'center';
    ctx.fillText(text, W/2, by + bh/2 + 7);
    ctx.textAlign = 'left';
  }
})();