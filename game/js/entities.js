'use strict';
/* Entities: player, NPCs, wildlife, enemies, pickups, particles, projectiles. */
const player = { x:0,y:0,r:15,hp:100,maxhp:100,xp:0,level:1,speed:235,face:1,swing:0,swingCd:0,hurt:0,dead:false };
const inv = { ember:0, shroom:0, tonic:2, coin:0 };
let npcs=[], mobs=[], pickups=[], particles=[], floaters=[];
let questIdx=0, questState='talk';   // talk -> travel -> ... -> done

function spawnAll(){
  const v=lm('village'); player.x=v.x*TILE; player.y=(v.y+3)*TILE;
  npcs = NPCS.map(n=>{ const L=lm(n.at);
    return {...n, x:(L.x+n.dx)*TILE, y:(L.y+n.dy)*TILE, bob:rnd()*6.28}; });
  mobs=[]; pickups=[];
  // ash-wolves guard the north; slimes haunt the heartland; boars the woods
  const packs=[['crater',7,'wolf'],['ruins',4,'wolf'],['peak',3,'wolf'],
               ['forest',5,'boar'],['lake',4,'slime'],['tower',3,'slime'],['mill',2,'boar']];
  for(const [at,count,kind] of packs){ const L=lm(at);
    for(let i=0;i<count;i++){ const a=rnd()*6.28, d=(5+rnd()*7)*TILE;
      mobs.push(makeMob(kind, L.x*TILE+Math.cos(a)*d, L.y*TILE+Math.sin(a)*d)); } }
  // whisper-shrooms in Whisperwood + scattered tonics/coins as exploration rewards
  const f=lm('forest');
  for(let i=0;i<14;i++){ const a=rnd()*6.28,d=(2+rnd()*8)*TILE;
    pickups.push({kind:'shroom',x:f.x*TILE+Math.cos(a)*d,y:f.y*TILE+Math.sin(a)*d,taken:false,glow:rnd()*6.28}); }
  for(const L of LANDMARKS) for(let i=0;i<3;i++){ const a=rnd()*6.28,d=(3+rnd()*6)*TILE;
    pickups.push({kind:rnd()<0.4?'tonic':'coin',x:L.x*TILE+Math.cos(a)*d,y:L.y*TILE+Math.sin(a)*d,taken:false,glow:rnd()*6.28}); }
}
function makeMob(kind,x,y){
  const base={kind,x,y,hx:x,hy:y,vx:0,vy:0,state:'idle',t:rnd()*3,hurt:0,dead:false,face:1};
  if(kind==='wolf') return {...base,r:16,hp:46,maxhp:46,dmg:11,speed:150,xp:26};
  if(kind==='boar') return {...base,r:17,hp:60,maxhp:60,dmg:8,speed:105,xp:18};
  return {...base,r:15,hp:32,maxhp:32,dmg:6,speed:78,xp:12};   // slime
}
function burst(x,y,color,n=14,sp=130){ for(let i=0;i<n;i++){ const a=rnd()*6.28,s=sp*(0.3+rnd());
  particles.push({x,y,vx:Math.cos(a)*s,vy:Math.sin(a)*s,life:0.55+rnd()*0.4,t:0,color,r:2+rnd()*3}); } }
function floater(x,y,text,color='#ffe9b0'){ floaters.push({x,y,text,color,t:0}); }

function gainXp(n){ player.xp+=n;
  while(player.xp>=player.level*60){ player.xp-=player.level*60; player.level++;
    player.maxhp+=14; player.hp=player.maxhp;
    floater(player.x,player.y-44,'LEVEL '+player.level+'!','#b79ced');
    burst(player.x,player.y,'#b79ced',26,170); toast('Level '+player.level+' — the spark grows'); }
}
function hurtPlayer(dmg,fromX,fromY){ if(player.hurt>0||player.dead) return;
  player.hp-=dmg; player.hurt=0.55;
  const a=Math.atan2(player.y-fromY,player.x-fromX);
  player.x+=Math.cos(a)*22; player.y+=Math.sin(a)*22;
  burst(player.x,player.y,'#e0654a',10,110);
  if(player.hp<=0){ player.hp=0; player.dead=true; showEnd(false); } }
function moveActor(a,dx,dy,dt){
  const nx=a.x+dx*dt, ny=a.y+dy*dt;
  if(walkablePx(nx+Math.sign(dx)*a.r*0.7,a.y)) a.x=nx;
  if(walkablePx(a.x,ny+Math.sign(dy)*a.r*0.7)) a.y=ny;
}
function updateMobs(dt){
  for(const m of mobs){ if(m.dead) continue;
    m.hurt=Math.max(0,m.hurt-dt); m.t-=dt;
    const d=Math.hypot(player.x-m.x,player.y-m.y);
    const aggro = m.kind==='wolf'?300:215;
    let vx=0,vy=0;
    if(d<aggro && !player.dead){ m.state='chase';
      const a=Math.atan2(player.y-m.y,player.x-m.x);
      vx=Math.cos(a)*m.speed; vy=Math.sin(a)*m.speed;
      if(d<m.r+player.r+4) hurtPlayer(m.dmg,m.x,m.y);
    } else { if(m.t<=0){ m.t=1.6+rnd()*2.4; m.wa=rnd()*6.28; m.state=rnd()<0.55?'wander':'idle'; }
      if(m.state==='wander'&&m.wa!==undefined){ vx=Math.cos(m.wa)*m.speed*0.32; vy=Math.sin(m.wa)*m.speed*0.32; }
      const dh=Math.hypot(m.hx-m.x,m.hy-m.y);
      if(dh>9*TILE){ const a=Math.atan2(m.hy-m.y,m.hx-m.x); vx=Math.cos(a)*m.speed*0.6; vy=Math.sin(a)*m.speed*0.6; } }
    if(vx) m.face=Math.sign(vx);
    moveActor(m,vx,vy,dt);
  }
}
function attack(aimX,aimY){
  if(player.swingCd>0||player.dead) return;
  player.swing=0.22; player.swingCd=0.38;
  const a=Math.atan2(aimY-player.y,aimX-player.x); player.face=Math.cos(a)>=0?1:-1;
  burst(player.x+Math.cos(a)*34,player.y+Math.sin(a)*34,'#ffd98a',6,90);
  for(const m of mobs){ if(m.dead) continue;
    const d=Math.hypot(m.x-player.x,m.y-player.y);
    const ma=Math.atan2(m.y-player.y,m.x-player.x);
    let da=Math.abs(ma-a); if(da>Math.PI) da=2*Math.PI-da;
    if(d<86&&da<1.15){ const dmg=13+player.level*3+Math.round(rnd()*6);
      m.hp-=dmg; m.hurt=0.25; floater(m.x,m.y-30,'-'+dmg,'#ffd98a');
      m.x+=Math.cos(ma)*26; m.y+=Math.sin(ma)*26;
      burst(m.x,m.y,'#e8b34b',8,120);
      if(m.hp<=0){ m.dead=true; gainXp(m.xp); inv.coin+=2+Math.floor(rnd()*5);
        floater(m.x,m.y-48,'+'+m.xp+' XP','#b79ced'); burst(m.x,m.y,'#9be7c4',22,160); } } }
}
function nearestNpc(maxD=76){ let best=null,bd=maxD;
  for(const n of npcs){ const d=Math.hypot(n.x-player.x,n.y-player.y); if(d<bd){bd=d;best=n;} } return best; }
function nearestPickup(maxD=64){ let best=null,bd=maxD;
  for(const p of pickups){ if(p.taken) continue;
    const d=Math.hypot(p.x-player.x,p.y-player.y); if(d<bd){bd=d;best=p;} } return best; }
