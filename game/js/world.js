'use strict';
/* Emberfall Vale — world definition: terrain, regions, roads, landmarks, quests.
   The whole vale is generated from a fixed seed so every player walks the
   same world, and the minimap/world map always match the ground truth. */
const TILE = 40, MW = 160, MH = 160;           // 160x160 tiles = 6400x6400 px world
const T = { DEEP:0, WATER:1, SAND:2, GRASS:3, MEADOW:4, FOREST:5, ROCK:6, SNOW:7, ROAD:8, BRIDGE:9, LAVA:10, ASH:11 };
let seed = 20261224;
function rnd(){ seed = (seed*1103515245 + 12345) & 0x7fffffff; return seed/0x7fffffff; }
function hash2(x,y){ let h = Math.imul(x,374761393) + Math.imul(y,668265263) ^ 0x5bf03635;
  h = Math.imul(h ^ (h>>>13),1274126177); return ((h ^ (h>>>16)) >>> 0)/4294967295; }
function noise(x,y,s){ const xi=Math.floor(x/s), yi=Math.floor(y/s), xf=x/s-xi, yf=y/s-yi;
  const u=xf*xf*(3-2*xf), v=yf*yf*(3-2*yf);
  return hash2(xi,yi)*(1-u)*(1-v)+hash2(xi+1,yi)*u*(1-v)+hash2(xi,yi+1)*(1-u)*v+hash2(xi+1,yi+1)*u*v; }
function fbm(x,y){ return noise(x,y,46)*0.55 + noise(x,y,19)*0.3 + noise(x,y,7)*0.15; }

const map = new Uint8Array(MW*MH);
const idx = (x,y)=> y*MW+x;
const inMap = (x,y)=> x>=0 && y>=0 && x<MW && y<MH;

/* Landmarks double as quest destinations and map labels. Coordinates are tiles. */
const LANDMARKS = [
  {id:'village', name:'Emberwick Village', x:80, y:118, icon:'⌂', desc:'Home. Smoke, bread, and people who still believe in you.'},
  {id:'shrine',  name:'Shrine of the First Spark', x:80, y:104, icon:'✦', desc:'Where the ember fell, a hundred years ago.'},
  {id:'mill',    name:'Old Watermill', x:58, y:96, icon:'✿', desc:'Maren the miller grinds grain and gossip alike.'},
  {id:'forest',  name:'Whisperwood', x:34, y:74, icon:'♣', desc:'The trees repeat things they should not know.'},
  {id:'tower',   name:'Cartographer\'s Tower', x:112, y:88, icon:'♜', desc:'Old Tobin mapped the vale. Then the vale changed.'},
  {id:'lake',    name:'Mirror Lake', x:104, y:56, icon:'≈', desc:'On still mornings it shows a sky that is not ours.'},
  {id:'ruins',   name:'Sunken Ruins', x:44, y:40, icon:'♟', desc:'A city that sank politely, street by street.'},
  {id:'peak',    name:'Frostpeak', x:128, y:26, icon:'▲', desc:'The hermit of Frostpeak has not spoken in years. To anyone living.'},
  {id:'crater',  name:'The Ember Crater', x:76, y:22, icon:'☄', desc:'Still warm. Still waiting.'},
  {id:'dock',    name:'Ferry Dock', x:120, y:124, icon:'⚓', desc:'The ferryman charges memories, not coin.'},
];
const lm = id => LANDMARKS.find(l=>l.id===id);

function genWorld(){
  for(let y=0;y<MH;y++) for(let x=0;x<MW;x++){
    const dx=(x-MW/2)/(MW/2), dy=(y-MH/2)/(MH/2);
    const edge = Math.sqrt(dx*dx+dy*dy);                    // island falloff
    let h = 0.47 + (fbm(x,y)-0.5)*1.55 - Math.max(0,edge-0.62)*1.15;
    h += Math.max(0,(46-y)/46)*0.34;                        // northern highlands
    h += Math.max(0,(x-104)/56)*0.24;                       // eastern ridge
    const craterD = Math.hypot(x-76,y-22);
    if(craterD<13) h -= (13-craterD)*0.05;                  // crater bowl
    const lakeD = Math.hypot(x-104,y-56);
    if(lakeD<15) h -= (15-lakeD)*0.045;                     // lake basin
    let t;
    if(h<0.16) t=T.DEEP; else if(h<0.24) t=T.WATER; else if(h<0.30) t=T.SAND;
    else if(h<0.52) t = noise(x,y,11)>0.55 ? T.MEADOW : T.GRASS;
    else if(h<0.68) t=T.FOREST; else if(h<0.82) t=T.ROCK; else t=T.SNOW;
    if(craterD<6) t=T.LAVA; else if(craterD<11) t=T.ASH;
    map[idx(x,y)]=t;
  }
  // carve a river from Mirror Lake to the southern sea
  let rx=104, ry=62;
  while(ry<MH-4){ for(let o=-1;o<=1;o++) if(inMap(rx+o,ry)) map[idx(rx+o,ry)] = o===0?T.WATER:T.SAND;
    ry++; rx += Math.round(Math.sin(ry*0.16)*1.4); rx=Math.max(88,Math.min(126,rx)); }
  // flatten landmark clearings so buildings always sit on walkable ground
  for(const L of LANDMARKS) for(let y=L.y-4;y<=L.y+4;y++) for(let x=L.x-5;x<=L.x+5;x++){
    if(!inMap(x,y)) continue; const d=Math.hypot(x-L.x,y-L.y);
    if(d<4.6 && map[idx(x,y)]!==T.LAVA) map[idx(x,y)] = L.id==='crater'?T.ASH:T.GRASS;
  }
  // roads: village is the hub; every landmark gets a walked path
  const routes=[['village','shrine'],['shrine','mill'],['mill','forest'],['forest','ruins'],
    ['village','tower'],['tower','lake'],['lake','peak'],['ruins','crater'],['peak','crater'],
    ['village','dock'],['shrine','tower']];
  for(const [a,b] of routes) carveRoad(lm(a),lm(b));
}
function carveRoad(A,B){
  let x=A.x, y=A.y, guard=0;
  while((x!==B.x||y!==B.y)&&guard++<600){
    if(inMap(x,y)){ const t=map[idx(x,y)];
      map[idx(x,y)] = (t===T.WATER||t===T.DEEP) ? T.BRIDGE : T.ROAD; }
    const dx=B.x-x, dy=B.y-y;
    if(Math.abs(dx)>Math.abs(dy) || (Math.abs(dx)===Math.abs(dy)&&rnd()<0.5)) x+=Math.sign(dx); else y+=Math.sign(dy);
    if(rnd()<0.14){ x+=rnd()<0.5?1:-1; }                    // gentle wander
  }
}
const WALKABLE = new Set([T.SAND,T.GRASS,T.MEADOW,T.FOREST,T.ROCK,T.SNOW,T.ROAD,T.BRIDGE,T.ASH]);
function tileAtPx(px,py){ const x=Math.floor(px/TILE), y=Math.floor(py/TILE);
  return inMap(x,y)?map[idx(x,y)]:T.DEEP; }
function walkablePx(px,py){ return WALKABLE.has(tileAtPx(px,py)); }

/* Decorations are derived from tile hashes, not stored: identical every visit. */
function decorAt(x,y){ const t=map[idx(x,y)], h=hash2(x*3+1,y*5+2);
  if(t===T.FOREST) return h<0.72?'pine':(h<0.85?'bush':'rock');
  if(t===T.GRASS||t===T.MEADOW) return h<0.06?'tree':(h<0.13?'flowers':(h<0.16?'bush':null));
  if(t===T.ROCK) return h<0.3?'rock':null;
  if(t===T.SNOW) return h<0.18?'pine':null;
  if(t===T.SAND) return h<0.05?'shell':null;
  if(t===T.ASH) return h<0.2?'emberrock':null;
  return null; }

/* Region name shown when the player crosses into a new area. */
function regionAt(px,py){
  const x=px/TILE, y=py/TILE;
  let best=null,bd=1e9;
  for(const L of LANDMARKS){ const d=Math.hypot(x-L.x,y-L.y); if(d<bd){bd=d;best=L;} }
  if(bd<9) return best.name;
  const t=tileAtPx(px,py);
  if(t===T.WATER||t===T.DEEP) return 'The Shallows';
  if(y<40) return 'The Ashen North';
  if(x<48&&y<95) return 'Whisperwood Marches';
  if(x>105) return 'The Eastern Ridge';
  if(y>105) return 'Emberwick Fields';
  return 'The Vale Heartland';
}

/* Quest chain: each step points at a landmark, so the map itself is the guide. */
const QUESTS = [
  {id:'q1', title:'The Last Spark', giver:'Elder Sella',
   text:'Speak with Elder Sella in Emberwick Village.',
   done:'Elder Sella presses a warm ember into your palm. "Carry it north, child. The crater is calling its own home."'},
  {id:'q2', title:'Bread for the Road', giver:'Maren the Miller',
   text:'Take the ember to Maren at the Old Watermill (north-west road).',
   done:'Maren bakes the ember into a travel loaf. "It will keep you warm. Probably. Do not eat the glowing part."'},
  {id:'q3', title:'What the Trees Repeat', giver:'Whisperwood',
   text:'Gather 5 whisper-shrooms in Whisperwood (west). Press E near glowing mushrooms.',
   need:{item:'shroom',count:5},
   done:'The shrooms hum in harmony. Somewhere, a door you cannot see unlocks.'},
  {id:'q4', title:'The Map That Changed', giver:'Tobin the Cartographer',
   text:'Bring the shrooms to Tobin at the Cartographer\'s Tower (east).',
   done:'Tobin eats one shroom, sees the vale as it truly is, and redraws your map in fire. The crater road is open.'},
  {id:'q5', title:'Return the Ember', giver:'The Ember Crater',
   text:'Carry the ember to the Ember Crater in the far north. Beware the ash-wolves.',
   done:'You kneel at the crater\'s heart and open your hand. The ember rises, rejoins the sky, and the vale exhales for the first time in a hundred years.'},
];
const NPCS = [
  {name:'Elder Sella', at:'village', dx:-2, dy:0, color:'#8e44ad', quest:'q1',
   lines:['You came. Good. The ember chose your hands years ago; we were only waiting for you to notice.',
          'North, always north. Maren first — no one crosses the vale hungry on my watch.']},
  {name:'Maren the Miller', at:'mill', dx:1, dy:1, color:'#c97b2d', quest:'q2',
   lines:['An ember, in my mill? Flour dust and fire, what could go wrong.',
          'Whisperwood next, love. Mind the mushrooms — pick five, no more. The trees count.']},
  {name:'Tobin the Cartographer', at:'tower', dx:0, dy:2, color:'#2d6a8a', quest:'q4',
   lines:['My maps are wrong now. The vale moved while I slept. Or I moved. Hard to say.',
          'Shrooms! Excellent. One for seeing, four for soup. Stand back.']},
  {name:'The Ferryman', at:'dock', dx:0, dy:0, color:'#44546a', quest:null,
   lines:['I ferry memories across, not people. Yours are still too new. Come back in fifty years.']},
  {name:'Frostpeak Hermit', at:'peak', dx:1, dy:0, color:'#bdc3c7', quest:null,
   lines:['...','(He points north, then holds up three fingers, then shrugs. It helps, somehow.)']},
  {name:'Pip the Fisher', at:'lake', dx:-3, dy:3, color:'#27ae60', quest:null,
   lines:['Mirror Lake showed me tomorrow once. I stayed home. Best decision of my life.',
          'Ash-wolves fear the light, you know. Swing bright, swing often.']},
];
