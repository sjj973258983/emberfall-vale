'use strict';
/* Rendering: painterly canvas world, buildings, characters, minimap, world map.
   Everything is drawn with vector shapes — no image assets, fully offline. */
const cv=document.getElementById('game'), ctx=cv.getContext('2d');
const mm=document.getElementById('minimap'), mmx=mm.getContext('2d');
let cam={x:0,y:0}, dayT=0.34, showMap=false, started=false;
const TILE_COLORS=['#173a52','#22617f','#e3cf9e','#6fae4e','#8fca63','#3f7d3a','#8a8578','#eef3f6','#c9a86a','#9a6b3f','#e8541e','#4a4038'];
function resize(){ cv.width=innerWidth; cv.height=innerHeight; }
addEventListener('resize',resize); resize();

function drawWorld(t){
  const vw=cv.width, vh=cv.height;
  cam.x=Math.max(0,Math.min(MW*TILE-vw, player.x-vw/2));
  cam.y=Math.max(0,Math.min(MH*TILE-vh, player.y-vh/2));
  const x0=Math.max(0,Math.floor(cam.x/TILE)-1), x1=Math.min(MW-1,Math.ceil((cam.x+vw)/TILE)+1);
  const y0=Math.max(0,Math.floor(cam.y/TILE)-1), y1=Math.min(MH-1,Math.ceil((cam.y+vh)/TILE)+1);
  for(let y=y0;y<=y1;y++) for(let x=x0;x<=x1;x++){
    const tt=map[idx(x,y)], sx=x*TILE-cam.x, sy=y*TILE-cam.y;
    ctx.fillStyle=TILE_COLORS[tt]; ctx.fillRect(sx,sy,TILE+1,TILE+1);
    const h=hash2(x,y);
    if(tt===T.WATER||tt===T.DEEP){ ctx.strokeStyle='rgba(190,230,255,.35)'; ctx.lineWidth=2;
      ctx.beginPath(); const wy=sy+12+((h*20+t*14)%16);
      ctx.moveTo(sx+6,wy); ctx.quadraticCurveTo(sx+20,wy-4,sx+34,wy); ctx.stroke(); }
    if(tt===T.LAVA){ ctx.fillStyle=`rgba(255,${150+Math.floor(60*Math.sin(t*3+h*9))},40,.85)`;
      ctx.beginPath(); ctx.arc(sx+8+h*24,sy+10+hash2(y,x)*20,4+h*5,0,6.29); ctx.fill(); }
    if(tt===T.BRIDGE){ ctx.fillStyle='#7c5230';
      for(let i=0;i<4;i++) ctx.fillRect(sx+2,sy+3+i*10,TILE-4,6); }
    if(tt===T.ROAD&&h<0.3){ ctx.fillStyle='rgba(120,90,50,.5)';
      ctx.beginPath(); ctx.arc(sx+8+h*60,sy+10+hash2(y,x)*20,3,0,6.29); ctx.fill(); }
    if((tt===T.GRASS||tt===T.MEADOW)&&h>0.82){ ctx.strokeStyle='rgba(40,90,30,.55)'; ctx.lineWidth=1.6;
      for(let i=0;i<3;i++){ const gx=sx+8+i*11+h*6; ctx.beginPath();
        ctx.moveTo(gx,sy+32); ctx.quadraticCurveTo(gx+3,sy+22,gx+6,sy+18); ctx.stroke(); } }
  }
  // quest beacon: a pillar of light at the current objective
  const target=questTarget();
  if(target&&started){ const sx=target.x-cam.x, sy=target.y-cam.y;
    const g=ctx.createLinearGradient(sx,sy-260,sx,sy);
    g.addColorStop(0,'rgba(255,217,138,0)'); g.addColorStop(1,'rgba(255,217,138,.4)');
    ctx.fillStyle=g; ctx.fillRect(sx-13,sy-260,26,260);
    ctx.fillStyle='#ffd98a'; ctx.font='26px Georgia'; ctx.textAlign='center';
    ctx.fillText('✦',sx,sy-66+Math.sin(t*2.4)*7); }
  // buildings then decor then actors, sorted by y for depth
  for(const L of LANDMARKS) drawBuilding(L,t);
  const drawables=[];
  for(let y=y0;y<=y1;y++) for(let x=x0;x<=x1;x++){ const d=decorAt(x,y);
    if(d) drawables.push({y:(y+1)*TILE,fn:()=>drawDecor(d,x*TILE+20-cam.x,(y+1)*TILE-cam.y,x,y,t)}); }
  for(const p of pickups) if(!p.taken) drawables.push({y:p.y,fn:()=>drawPickup(p,t)});
  for(const n of npcs) drawables.push({y:n.y,fn:()=>drawNpc(n,t)});
  for(const m of mobs) if(!m.dead) drawables.push({y:m.y,fn:()=>drawMob(m,t)});
  drawables.push({y:player.y,fn:()=>drawPlayer(t)});
  drawables.sort((a,b)=>a.y-b.y).forEach(d=>d.fn());
  for(const p of particles){ ctx.globalAlpha=1-p.t/p.life; ctx.fillStyle=p.color;
    ctx.beginPath(); ctx.arc(p.x-cam.x,p.y-cam.y,p.r,0,6.29); ctx.fill(); }
  ctx.globalAlpha=1; ctx.textAlign='center';
  for(const f of floaters){ ctx.globalAlpha=Math.max(0,1-f.t/1.3);
    ctx.font='bold 16px Georgia'; ctx.fillStyle=f.color;
    ctx.strokeStyle='rgba(0,0,0,.7)'; ctx.lineWidth=3;
    ctx.strokeText(f.text,f.x-cam.x,f.y-cam.y-f.t*42);
    ctx.fillText(f.text,f.x-cam.x,f.y-cam.y-f.t*42); }
  ctx.globalAlpha=1;
  drawDayNight(t);
  if(showMap) drawBigMap(t);
}
function shadow(x,y,r){ ctx.fillStyle='rgba(0,0,0,.28)';
  ctx.beginPath(); ctx.ellipse(x,y+r*0.72,r*0.9,r*0.34,0,0,6.29); ctx.fill(); }
function drawDecor(kind,sx,sy,x,y,t){
  const h=hash2(x*7,y*3);
  if(kind==='pine'||kind==='tree'){ shadow(sx,sy,16);
    ctx.fillStyle='#5d4028'; ctx.fillRect(sx-3,sy-16,6,16);
    if(kind==='pine'){ for(let i=0;i<3;i++){ ctx.fillStyle=['#245c33','#2d7040','#37854c'][i];
      ctx.beginPath(); const w=26-i*6, top=sy-58+i*16;
      ctx.moveTo(sx-w/2,sy-12+i*2); ctx.lineTo(sx,top); ctx.lineTo(sx+w/2,sy-12+i*2); ctx.closePath(); ctx.fill(); } }
    else { ctx.fillStyle='#3e8a3a'; ctx.beginPath(); ctx.arc(sx,sy-34,21,0,6.29); ctx.fill();
      ctx.fillStyle='#55a84c'; ctx.beginPath(); ctx.arc(sx-9,sy-42,13,0,6.29); ctx.arc(sx+10,sy-40,12,0,6.29); ctx.fill();
      if(h<0.4){ ctx.fillStyle='#e0654a'; for(let i=0;i<5;i++){ ctx.beginPath();
        ctx.arc(sx-12+hash2(x+i,y)*24,sy-46+hash2(x,y+i)*20,2.6,0,6.29); ctx.fill(); } } } }
  else if(kind==='bush'){ ctx.fillStyle='#35703a'; ctx.beginPath();
    ctx.arc(sx-7,sy-7,10,0,6.29); ctx.arc(sx+7,sy-8,11,0,6.29); ctx.arc(sx,sy-14,10,0,6.29); ctx.fill(); }
  else if(kind==='flowers'){ const cols=['#f2d16b','#ef8fb5','#ffffff','#b79ced'];
    for(let i=0;i<6;i++){ ctx.fillStyle=cols[Math.floor(hash2(x+i,y)*4)];
      ctx.beginPath(); ctx.arc(sx-14+hash2(x,y+i)*28,sy-4-hash2(x+i,y+i)*12,2.6,0,6.29); ctx.fill(); } }
  else if(kind==='rock'||kind==='emberrock'){ shadow(sx,sy,13);
    ctx.fillStyle=kind==='rock'?'#7d786c':'#3a332c'; ctx.beginPath();
    ctx.moveTo(sx-14,sy); ctx.lineTo(sx-8,sy-15-h*7); ctx.lineTo(sx+5,sy-19-h*6);
    ctx.lineTo(sx+15,sy-6); ctx.lineTo(sx+12,sy); ctx.closePath(); ctx.fill();
    if(kind==='emberrock'){ ctx.fillStyle='rgba(255,140,40,.9)';
      ctx.beginPath(); ctx.arc(sx-2,sy-9,2.6,0,6.29); ctx.fill(); } }
  else if(kind==='shell'){ ctx.fillStyle='#f6e7d8'; ctx.beginPath();
    ctx.arc(sx,sy-4,5,Math.PI,0); ctx.fill(); }
}
function house(sx,sy,w,h,wall,roof){ shadow(sx,sy+h/2,w/2);
  ctx.fillStyle=wall; ctx.fillRect(sx-w/2,sy-h/2,w,h);
  ctx.fillStyle=roof; ctx.beginPath();
  ctx.moveTo(sx-w/2-9,sy-h/2); ctx.lineTo(sx,sy-h/2-h*0.62); ctx.lineTo(sx+w/2+9,sy-h/2);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle='#4a3220'; ctx.fillRect(sx-8,sy+h/2-26,16,26);
  ctx.fillStyle='#ffd98a'; ctx.fillRect(sx-w/2+9,sy-8,11,11); ctx.fillRect(sx+w/2-20,sy-8,11,11); }
function drawBuilding(L,t){ const sx=L.x*TILE-cam.x, sy=L.y*TILE-cam.y;
  if(sx<-260||sy<-260||sx>cv.width+260||sy>cv.height+260) return;
  ctx.textAlign='center';
  if(L.id==='village'){ house(sx-95,sy-30,86,64,'#e8dcc0','#a8442e'); house(sx+95,sy-42,78,58,'#dfd0ae','#7c5a2e');
    house(sx+6,sy-88,96,70,'#f0e4c8','#8e3b2a');
    ctx.fillStyle='#5d4028'; ctx.fillRect(sx-4,sy+8,8,54);
    ctx.fillStyle='#ffd98a'; ctx.beginPath(); ctx.arc(sx,sy+2,7+Math.sin(t*5)*1.4,0,6.29); ctx.fill(); }
  else if(L.id==='shrine'){ ctx.fillStyle='#cfc4a8';
    for(const o of[-46,-16,16,46]) ctx.fillRect(sx+o-6,sy-64,12,72);
    ctx.fillRect(sx-64,sy-80,128,14); ctx.fillRect(sx-70,sy+4,140,10);
    ctx.fillStyle='#ff9a3c'; ctx.beginPath(); ctx.arc(sx,sy-26,11+Math.sin(t*4)*2.4,0,6.29); ctx.fill();
    ctx.fillStyle='#ffe9b0'; ctx.beginPath(); ctx.arc(sx,sy-26,5.5,0,6.29); ctx.fill(); }
  else if(L.id==='mill'){ house(sx,sy,84,76,'#e2d2b0','#6e4a26');
    ctx.save(); ctx.translate(sx,sy-58); ctx.rotate(t*0.5);
    ctx.fillStyle='#f3e9d2'; for(let i=0;i<4;i++){ ctx.rotate(Math.PI/2); ctx.fillRect(-5,-56,10,52); }
    ctx.restore(); }
  else if(L.id==='tower'){ ctx.fillStyle='#9a938a'; ctx.fillRect(sx-30,sy-118,60,126);
    ctx.fillStyle='#8a8378'; for(let i=0;i<5;i++) ctx.fillRect(sx-30+i*13,sy-132,9,16);
    ctx.fillStyle='#3f6d8e'; ctx.beginPath(); ctx.moveTo(sx-38,sy-130); ctx.lineTo(sx,sy-176);
    ctx.lineTo(sx+38,sy-130); ctx.closePath(); ctx.fill();
    ctx.fillStyle='#ffd98a'; ctx.fillRect(sx-7,sy-96,14,18); }
  else if(L.id==='ruins'){ ctx.fillStyle='#b8b0a0';
    for(const [o,h] of[[-70,52],[-38,84],[0,40],[38,96],[72,58]]) ctx.fillRect(sx+o-9,sy-h,18,h+8);
    ctx.fillRect(sx-84,sy+2,168,10); }
  else if(L.id==='dock'){ ctx.fillStyle='#7c5230';
    for(let i=0;i<7;i++) ctx.fillRect(sx+10+i*24,sy-8,20,44);
    ctx.fillStyle='#5d4028'; ctx.beginPath(); ctx.moveTo(sx+120,sy+52);
    ctx.lineTo(sx+196,sy+52); ctx.lineTo(sx+178,sy+76); ctx.lineTo(sx+134,sy+76); ctx.closePath(); ctx.fill();
    ctx.fillRect(sx+154,sy-16,4,70); ctx.fillStyle='#f3e9d2';
    ctx.beginPath(); ctx.moveTo(sx+158,sy-14); ctx.lineTo(sx+158,sy+44); ctx.lineTo(sx+190,sy+44); ctx.closePath(); ctx.fill(); }
  else if(L.id==='crater'){ ctx.fillStyle='#2e2822'; ctx.beginPath();
    ctx.ellipse(sx,sy,120,54,0,0,6.29); ctx.fill();
    ctx.fillStyle='#e8541e'; ctx.beginPath(); ctx.ellipse(sx,sy,74,32,0,0,6.29); ctx.fill();
    ctx.fillStyle='#ffb03c'; ctx.beginPath();
    ctx.ellipse(sx,sy,42+Math.sin(t*2.6)*5,18,0,0,6.29); ctx.fill(); }
  else if(L.id==='peak'){ ctx.fillStyle='#8a8578'; ctx.beginPath();
    ctx.moveTo(sx-90,sy+30); ctx.lineTo(sx,sy-130); ctx.lineTo(sx+90,sy+30); ctx.closePath(); ctx.fill();
    ctx.fillStyle='#ffffff'; ctx.beginPath(); ctx.moveTo(sx-30,sy-84);
    ctx.lineTo(sx,sy-130); ctx.lineTo(sx+30,sy-84); ctx.lineTo(sx+12,sy-72);
    ctx.lineTo(sx,sy-84); ctx.lineTo(sx-14,sy-70); ctx.closePath(); ctx.fill();
    house(sx+66,sy+22,52,40,'#cbb894','#5d4028'); }
  else if(L.id==='forest'||L.id==='lake'){ /* nature speaks for itself */ }
  // name plate
  ctx.font='600 15px Georgia'; ctx.fillStyle='rgba(255,240,200,.95)';
  ctx.strokeStyle='rgba(0,0,0,.75)'; ctx.lineWidth=4;
  const ly=sy-(L.id==='tower'?190:L.id==='peak'?146:104);
  ctx.strokeText(L.icon+' '+L.name,sx,ly); ctx.fillText(L.icon+' '+L.name,sx,ly);
}
function person(sx,sy,color,face,bob,opts={}){ shadow(sx,sy,15);
  const step=Math.sin(bob)*3;
  ctx.fillStyle='#3a3f4a'; ctx.fillRect(sx-9,sy-14+Math.max(0,step),7,15);
  ctx.fillRect(sx+2,sy-14+Math.max(0,-step),7,15);
  ctx.fillStyle=color; ctx.beginPath();
  ctx.moveTo(sx-13,sy-12); ctx.quadraticCurveTo(sx-15,sy-40,sx,sy-44);
  ctx.quadraticCurveTo(sx+15,sy-40,sx+13,sy-12); ctx.closePath(); ctx.fill();
  ctx.fillStyle='#e8b98d'; ctx.beginPath(); ctx.arc(sx,sy-52,10.5,0,6.29); ctx.fill();
  ctx.fillStyle=opts.hair||'#4a3220'; ctx.beginPath(); ctx.arc(sx,sy-56,10.5,Math.PI,0); ctx.fill();
  ctx.fillStyle='#222'; ctx.beginPath(); ctx.arc(sx+face*4,sy-51,1.7,0,6.29); ctx.fill();
  if(opts.hat){ ctx.fillStyle=opts.hat; ctx.beginPath();
    ctx.moveTo(sx-14,sy-58); ctx.lineTo(sx,sy-86); ctx.lineTo(sx+14,sy-58); ctx.closePath(); ctx.fill(); } }
function drawPlayer(t){ const sx=player.x-cam.x, sy=player.y-cam.y;
  const moving=(keys.w||keys.a||keys.s||keys.d);
  person(sx,sy,player.hurt>0?'#e0654a':'#2e6d5e',player.face,moving?t*11:0,{hat:'#245c4c'});
  // ember lantern glow
  const g=ctx.createRadialGradient(sx+player.face*18,sy-30,2,sx+player.face*18,sy-30,64);
  g.addColorStop(0,'rgba(255,180,80,.5)'); g.addColorStop(1,'rgba(255,180,80,0)');
  ctx.fillStyle=g; ctx.beginPath(); ctx.arc(sx+player.face*18,sy-30,64,0,6.29); ctx.fill();
  ctx.fillStyle='#ffcf7a'; ctx.beginPath(); ctx.arc(sx+player.face*18,sy-30,4.4+Math.sin(t*6)*0.9,0,6.29); ctx.fill();
  if(player.swing>0){ const p=1-player.swing/0.22, a=-1.2+p*2.4+(player.face<0?Math.PI:0);
    ctx.strokeStyle='rgba(255,233,176,.95)'; ctx.lineWidth=5; ctx.beginPath();
    ctx.arc(sx,sy-32,52,a-0.5,a+0.5); ctx.stroke();
    ctx.strokeStyle='#dfe6ee'; ctx.lineWidth=4; ctx.beginPath();
    ctx.moveTo(sx+Math.cos(a)*26,sy-32+Math.sin(a)*26);
    ctx.lineTo(sx+Math.cos(a)*62,sy-32+Math.sin(a)*62); ctx.stroke(); } }
function drawNpc(n,t){ const sx=n.x-cam.x, sy=n.y-cam.y;
  person(sx,sy,n.color,player.x>=n.x?1:-1,0,{});
  ctx.font='600 13.5px Georgia'; ctx.textAlign='center';
  ctx.strokeStyle='rgba(0,0,0,.8)'; ctx.lineWidth=4; ctx.fillStyle='#ffe9b0';
  ctx.strokeText(n.name,sx,sy-78); ctx.fillText(n.name,sx,sy-78);
  const q=QUESTS[questIdx];
  if(q&&q.giver===n.name&&questState==='talk'){ ctx.font='bold 24px Georgia';
    ctx.fillStyle='#ffd98a'; ctx.fillText('!',sx,sy-96+Math.sin(t*3.4)*4); } }
function drawMob(m,t){ const sx=m.x-cam.x, sy=m.y-cam.y; shadow(sx,sy,m.r);
  const flash=m.hurt>0;
  if(m.kind==='wolf'){ ctx.fillStyle=flash?'#e0654a':'#3c3f47';
    ctx.beginPath(); ctx.ellipse(sx,sy-16,24,13,0,0,6.29); ctx.fill();
    ctx.beginPath(); ctx.arc(sx+m.face*22,sy-26,11,0,6.29); ctx.fill();
    ctx.beginPath(); ctx.moveTo(sx+m.face*16,sy-34); ctx.lineTo(sx+m.face*20,sy-46);
    ctx.lineTo(sx+m.face*26,sy-34); ctx.closePath(); ctx.fill();
    ctx.strokeStyle=flash?'#e0654a':'#3c3f47'; ctx.lineWidth=6; ctx.beginPath();
    ctx.moveTo(sx-m.face*22,sy-20); ctx.quadraticCurveTo(sx-m.face*36,sy-30,sx-m.face*34,sy-42); ctx.stroke();
    ctx.fillStyle='#ff5a3c'; ctx.beginPath(); ctx.arc(sx+m.face*26,sy-28,2.4,0,6.29); ctx.fill();
    ctx.fillStyle='#2b2e35'; for(const o of[-14,10]) ctx.fillRect(sx+o,sy-12,6,13); }
  else if(m.kind==='boar'){ ctx.fillStyle=flash?'#e0654a':'#7a5a40';
    ctx.beginPath(); ctx.ellipse(sx,sy-17,25,16,0,0,6.29); ctx.fill();
    ctx.fillStyle='#8f6c4e'; ctx.beginPath(); ctx.arc(sx+m.face*22,sy-19,12,0,6.29); ctx.fill();
    ctx.fillStyle='#e8dcc0'; ctx.beginPath();
    ctx.moveTo(sx+m.face*30,sy-12); ctx.lineTo(sx+m.face*38,sy-20); ctx.lineTo(sx+m.face*28,sy-20);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle='#222'; ctx.beginPath(); ctx.arc(sx+m.face*24,sy-23,2.2,0,6.29); ctx.fill();
    ctx.fillStyle='#5d4430'; for(const o of[-15,9]) ctx.fillRect(sx+o,sy-10,7,11); }
  else { const sq=1+Math.sin(t*7+m.hx)*0.12;
    ctx.fillStyle=flash?'#e0654a':'rgba(84,199,140,.88)'; ctx.beginPath();
    ctx.ellipse(sx,sy-13*sq,19,15*sq,0,0,6.29); ctx.fill();
    ctx.fillStyle='rgba(255,255,255,.5)'; ctx.beginPath();
    ctx.ellipse(sx-6,sy-22*sq,6,4,-0.5,0,6.29); ctx.fill();
    ctx.fillStyle='#123524'; ctx.beginPath();
    ctx.arc(sx-6,sy-15*sq,2.4,0,6.29); ctx.arc(sx+6,sy-15*sq,2.4,0,6.29); ctx.fill(); }
  if(m.hp<m.maxhp){ ctx.fillStyle='rgba(0,0,0,.6)'; ctx.fillRect(sx-20,sy-m.r-30,40,6);
    ctx.fillStyle='#e0654a'; ctx.fillRect(sx-19,sy-m.r-29,38*m.hp/m.maxhp,4); } }
function drawPickup(p,t){ const sx=p.x-cam.x, sy=p.y-cam.y, bob=Math.sin(t*3+p.glow)*3;
  if(p.kind==='shroom'){ const g=ctx.createRadialGradient(sx,sy-10,2,sx,sy-10,36);
    g.addColorStop(0,'rgba(150,240,255,.55)'); g.addColorStop(1,'rgba(150,240,255,0)');
    ctx.fillStyle=g; ctx.beginPath(); ctx.arc(sx,sy-10,36,0,6.29); ctx.fill();
    ctx.fillStyle='#e8f6ff'; ctx.fillRect(sx-3,sy-10+bob,6,11);
    ctx.fillStyle='#3fa7c9'; ctx.beginPath(); ctx.arc(sx,sy-10+bob,11,Math.PI,0); ctx.fill();
    ctx.fillStyle='#fff'; ctx.beginPath(); ctx.arc(sx-4,sy-15+bob,2.2,0,6.29);
    ctx.arc(sx+4,sy-13+bob,1.8,0,6.29); ctx.fill(); }
  else if(p.kind==='tonic'){ ctx.fillStyle='#b03a2e'; ctx.beginPath();
    ctx.arc(sx,sy-9+bob,8,0,6.29); ctx.fill();
    ctx.fillStyle='#7c5230'; ctx.fillRect(sx-3,sy-21+bob,6,7); }
  else { ctx.fillStyle='#f2c84b'; ctx.beginPath();
    ctx.ellipse(sx,sy-8+bob,8,8*Math.abs(Math.cos(t*3+p.glow))+2,0,0,6.29); ctx.fill();
    ctx.strokeStyle='#a87c1e'; ctx.lineWidth=2; ctx.stroke(); } }
function drawDayNight(t){
  const sun=Math.sin(dayT*Math.PI*2-Math.PI/2);       // -1 night .. 1 noon
  const dark=Math.max(0,0.52-sun*0.52);
  if(dark>0.02){ ctx.fillStyle=`rgba(10,14,38,${dark})`; ctx.fillRect(0,0,cv.width,cv.height);
    // lantern light punches through the dark
    const sx=player.x-cam.x, sy=player.y-cam.y-30;
    const g=ctx.createRadialGradient(sx,sy,10,sx,sy,230);
    g.addColorStop(0,`rgba(255,190,90,${dark*0.75})`); g.addColorStop(1,'rgba(255,190,90,0)');
    ctx.fillStyle=g; ctx.beginPath(); ctx.arc(sx,sy,230,0,6.29); ctx.fill(); }
  const dusk=Math.max(0,1-Math.abs(sun)*3.2)*0.16;
  if(dusk>0.01){ ctx.fillStyle=`rgba(255,120,50,${dusk})`; ctx.fillRect(0,0,cv.width,cv.height); }
}
function drawMinimap(){
  const s=180, scale=s/(MW*TILE);
  mmx.clearRect(0,0,s,s);
  for(let y=0;y<MH;y+=2) for(let x=0;x<MW;x+=2){
    mmx.fillStyle=TILE_COLORS[map[idx(x,y)]];
    mmx.fillRect(x*TILE*scale,y*TILE*scale,TILE*2*scale+1,TILE*2*scale+1); }
  mmx.font='11px Georgia'; mmx.textAlign='center';
  for(const L of LANDMARKS){ mmx.fillStyle='#fff3d0';
    mmx.fillText(L.icon,L.x*TILE*scale,L.y*TILE*scale+4); }
  const tg=questTarget();
  if(tg){ mmx.fillStyle='#ffd98a'; mmx.beginPath();
    mmx.arc(tg.x*scale,tg.y*scale,5,0,6.29); mmx.fill();
    mmx.strokeStyle='#7c3f10'; mmx.lineWidth=2; mmx.stroke(); }
  mmx.fillStyle='#ff5a3c'; mmx.beginPath();
  mmx.arc(player.x*scale,player.y*scale,4.6,0,6.29); mmx.fill();
  mmx.strokeStyle='#fff'; mmx.lineWidth=1.6; mmx.stroke();
}
function drawBigMap(t){
  const w=Math.min(cv.width*0.86,cv.height*0.92), x0=(cv.width-w)/2, y0=(cv.height-w)/2, scale=w/(MW*TILE);
  ctx.fillStyle='rgba(8,10,18,.82)'; ctx.fillRect(0,0,cv.width,cv.height);
  ctx.fillStyle='#e8dcc0'; ctx.fillRect(x0-14,y0-44,w+28,w+64);
  ctx.fillStyle='#3a2c18'; ctx.font='600 24px Georgia'; ctx.textAlign='center';
  ctx.fillText('✦  EMBERFALL VALE  ✦',cv.width/2,y0-16);
  for(let y=0;y<MH;y++) for(let x=0;x<MW;x++){ ctx.fillStyle=TILE_COLORS[map[idx(x,y)]];
    ctx.fillRect(x0+x*TILE*scale,y0+y*TILE*scale,TILE*scale+1,TILE*scale+1); }
  ctx.font='600 13px Georgia';
  for(const L of LANDMARKS){ const sx=x0+L.x*TILE*scale, sy=y0+L.y*TILE*scale;
    ctx.fillStyle='#fff3d0'; ctx.strokeStyle='rgba(0,0,0,.8)'; ctx.lineWidth=3.4;
    ctx.strokeText(L.icon,sx,sy); ctx.fillText(L.icon,sx,sy);
    ctx.font='600 12.5px Georgia'; ctx.strokeText(L.name,sx,sy+15); ctx.fillText(L.name,sx,sy+15);
    ctx.font='600 13px Georgia'; }
  const tg=questTarget();
  if(tg){ ctx.strokeStyle='#ffd98a'; ctx.lineWidth=3; ctx.beginPath();
    ctx.arc(x0+tg.x*scale,y0+tg.y*scale,11+Math.sin(t*4)*3,0,6.29); ctx.stroke(); }
  ctx.fillStyle='#ff5a3c'; ctx.beginPath();
  ctx.arc(x0+player.x*scale,y0+player.y*scale,6,0,6.29); ctx.fill();
  ctx.strokeStyle='#fff'; ctx.lineWidth=2; ctx.stroke();
  ctx.fillStyle='#3a2c18'; ctx.font='14px Georgia';
  ctx.fillText('You are the red spark · gold ring = current quest · M to close',cv.width/2,y0+w+16);
}
