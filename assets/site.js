// Inorbit's site: a small working copy of each world's gravity, paper layers that lag behind the page, and a wheel that
// glides. Not the game's engine: circles, position-based contacts, no libraries. A room steps only while it is on screen
// and something moves; at rest nothing is drawn.
(()=>{
'use strict';
const D=JSON.parse(document.getElementById('data').textContent);
const calm=matchMedia('(prefers-reduced-motion:reduce)');
const TAU=Math.PI*2,CELL=288,rand=(a,b)=>a+Math.random()*(b-a),clamp=(v,a,b)=>Math.min(b,Math.max(a,v));

for(const a of document.querySelectorAll('a.lang'))a.addEventListener('click',()=>{try{localStorage.setItem('inorbit-site-lang',a.hreflang);}catch{}});

// ---------- the worlds ----------
const SIZES=[12,15,19,24,30,38,47,58,70],RING_SIZES=[11.5,14,17.5,22,27,33,40,49,59],HERO_SIZES=[18.4,23,28,28,33,34,36.6,40.5,92];
const narrow=matchMedia('(max-width:860px)');
const images={};
const atlas=id=>images[id]??=(()=>{const i=new Image();i.src=`${D.assets}toy-${id}.webp`;return i;})();
const fill=(s,v)=>s.replace(/\{(\w+)\}/g,(_,k)=>v[k]);

// Each world: its size on screen, how it pulls (g = [x, y], in units a second squared), what its button does, and what the
// sleepers feel when the page gets a push (k = the part of a screen it moved in this frame). seed = [tier, place]: place is a
// share of the width, an angle round the middle in degrees, or [x, y] in the belt, where nobody falls. view and at are
// [wide, phone]: how many units fit the room, and where the middle is as a share of the room or of the phone's arena.
const LEAN=.3;
const WORLDS={
 hero:{sheet:'moon',sizes:HERO_SIZES,core:92,view:[388,372],at:[null,.4],atPhone:.52,drops:[0,3],seed:[[5,193],[3,22],[0,144],[6,-119],[2,65],[4,-19],[1,108],[7,-68]],
  felt(t,k){for(const b of t.bodies){const x=b.x-t.cx,y=b.y-t.cy,d=Math.hypot(x,y);b.vx-=y/d*k*420*t.S;b.vy+=x/d*k*420*t.S;}},
  pull(t,b,g){toCore(t,b,g,520);},
  hold:()=>null,
  from(t,x,y){const a=Math.atan2(y-t.cy,x-t.cx),d=Math.max(Math.hypot(x-t.cx,y-t.cy),t.S*150);return [t.cx+Math.cos(a)*d,t.cy+Math.sin(a)*d];}},
 moon:{drops:[0,3],seed:[[5,.93],[8,.7],[7,.13],[6,.38],[2,.52],[1,.25],[3,.5]],
  felt(t,k){for(const b of t.bodies)if(b.vy>(b.tier*7-125)*t.S){b.vy-=Math.abs(k)*rand(1000,1600)*t.S;b.vx+=k*rand(-300,300)*t.S;}},
  pull(t,b,g){g[1]=230*(t.time<t.until?.5:1);},
  merged(t,b){for(const o of t.bodies)if(o!==b&&!o.slot){const d=Math.hypot(o.x-b.x,o.y-b.y),n=1-d/(170*t.S);if(n>0){o.vy-=150*n*t.S;o.vx+=(o.x-b.x)/d*40*n*t.S;}}},
  act(t){t.until=t.time+4;for(const b of t.bodies)t.later((b.x-t.x0)/t.w*.5,()=>{b.vy-=(250-b.tier*13)*t.S;b.vx+=rand(-26,26)*t.S;});}},
 belt:{drops:[0,3],seed:[[8,[.83,.444]],[7,[.184,.739]],[6,[.852,.764]],[5,[.167,.341]],[4,[.732,.696]],[2,[.273,.514]],[0,[.327,.192]],[1,[.712,.305]],[3,[.281,.876]],[1,[.437,.159]],[0,[.75,.865]]],
  phone:[[8,[.695,.509]],[7,[.231,.716]],[6,[.687,.79]],[5,[.191,.456]],[4,[.453,.633]],[2,[.41,.4]],[1,[.25,.27]],[0,[.88,.33]],[3,[.913,.7]],[0,[.46,.877]]],glide:1.5,
  felt(t,k){for(const b of t.bodies)b.vy-=k*(520-b.tier*42)*t.S;},
  pull(t,b,g){if(t.time<t.until){g[0]=(t.cx-b.x)/t.S*3.2;g[1]=(t.cy-b.y)/t.S*3.2;}},
  // a stone comes in from the nearest edge, so the words are never in its way
  hold(t,x,y){
   if(x===undefined)return [t.cx,t.y0+34*t.S];
   const dx=x-t.cx||.01,dy=y-t.cy||.01,m=26*t.S;
   const k=Math.min(((dx>0?t.x0+t.w-m:t.x0+m)-t.cx)/dx,((dy>0?t.y0+t.h-m:t.y0+m)-t.cy)/dy);
   return [t.cx+dx*Math.max(k,1),t.cy+dy*Math.max(k,1)];
  },
  merged(t,b){for(const o of t.bodies)if(o!==b){const dx=b.x-o.x,dy=b.y-o.y,d=Math.hypot(dx,dy),n=1-d/(150*t.S);if(n>0){o.vx+=dx/d*120*n*t.S;o.vy+=dy/d*120*n*t.S;}}},
  act(t){t.until=t.time+3;}},
 rings:{sizes:RING_SIZES,core:36,limit:158,view:[425,350],at:[.652,.506],atPhone:.6,drops:[0,3],seed:[[8,-128],[7,-52],[5,14],[3,64],[2,166],[1,123],[0,97]],
  felt(t,k){if(!t.fast)t.turn=Math.min(t.turn+Math.abs(k)*1.6,TAU/4);},
  pull(t,b,g){toCore(t,b,g,t.time<t.until?260:520);},
  hold:(t,x)=>[clamp(x??t.cx,t.cx-120*t.S,t.cx+120*t.S),t.cy-t.S*172],
  landed(t){t.turn+=TAU/8;},
  act(t){t.until=t.time+3;t.turn+=TAU*2;t.fast=true;}},
 nursery:{drops:[0,3],seed:[[8,.19],[7,.56],[5,.8],[6,.42],[4,.08],[2,.62],[3,.93],[1,.25],[0,.73]],
  felt(t,k){for(const b of t.bodies){b.vx+=k*rand(900,1700)*t.S;b.vy-=Math.abs(k)*rand(1100,1700)*t.S;}},lean:-LEAN,to:-LEAN,
  pull(t,b,g){g[0]=Math.sin(t.lean)*620;g[1]=Math.cos(t.lean)*620;},
  dropped(t){if(t.drops%5===0)WORLDS.nursery.act(t);},
  act(t){t.to=-t.to;t.loose=t.time+4;}},
 heart:{drops:[0,3],seed:[[8,.654],[5,.4],[7,.885],[4,.25],[6,.1],[2,.52],[0,.32]],
  felt(t,k){t.swing+=k*9;for(const b of t.bodies){b.vx+=k*rand(500,900)*t.S;b.vy-=Math.abs(k)*rand(900,1500)*t.S;}},
  pull(t,b,g){g[1]=560;},
  act(t){if(t.calls||t.flyer)return;if(t.pair()){t.calls=3;t.callAt=t.time;}else t.tell(D.none);}}
};
function toCore(t,b,g,k){const dx=t.cx-b.x,dy=t.cy-b.y,d=Math.hypot(dx,dy)||1;g[0]=dx/d*k;g[1]=dy/d*k;}

class Toy{
 constructor(room){
  this.room=room;this.id=room.dataset.toy;this.w0=WORLDS[this.id];this.sheet=this.w0.sheet??this.id;
  this.arena=room.querySelector('.arena');this.copy=room.querySelector('.copy');this.canvas=room.querySelector('canvas');this.ctx=this.canvas.getContext('2d');
  this.say=room.querySelector('.say');this.hint=this.say?.textContent;
  this.accent=getComputedStyle(room).getPropertyValue('--accent').trim()||'#f6ecd8';
  this.sizes=this.w0.sizes??SIZES;this.sprites=D.sprites[this.sheet];
  this.bodies=[];this.glows=[];this.jobs=[];this.seen=false;this.raf=0;this.reset();
  const spot=e=>{const r=room.getBoundingClientRect();return [e.clientX-r.left,e.clientY-r.top];};
  this.arena.addEventListener('click',e=>{this.played=true;this.drop(...spot(e));});
  this.arena.addEventListener('pointermove',e=>{if(e.pointerType==='mouse'){this.aim=spot(e);this.wake();}});
  this.arena.addEventListener('pointerleave',()=>{this.aim=null;this.wake();});
  room.querySelector('.drop')?.addEventListener('click',()=>{this.played=true;let x,y,n=0;do{x=this.x0+rand(.1,.9)*this.w;y=this.y0+rand(.2,.85)*this.h;}while(this.inWords(x,y,40*this.S)&&n++<40);this.drop(x,y);});
  room.querySelector('.act')?.addEventListener('click',()=>{this.played=true;this.w0.act(this);this.wake();});
 }
 reset(){
  this.bodies.length=0;this.glows.length=0;this.jobs.length=0;this.kept=this.id==='heart'?[{tier:1},{tier:2},null]:[null,null,null];this.flyer=null;
  Object.assign(this,{time:0,until:0,loose:0,calls:0,callAt:0,turn:0,fast:false,drops:0,still:0,fade:1,closing:0,breath:0,tilt:0,swing:0,lean:this.w0.lean??0,to:this.w0.to??0,next:this.pick()});
 }
 pick(){const [a,b]=this.w0.drops;return a+Math.floor(Math.random()*(b-a+1));}
 later(s,fn){this.jobs.push([this.time+s,fn]);}
 // Everything is in the room's own pixels. The floor is the next section's arc, so its height depends on where you stand on it.
 measure(){
  const R=this.room.getBoundingClientRect(),r=this.arena.getBoundingClientRect(),w0=this.w0,wide=!narrow.matches;
  if(!r.width)return false;
  this.wide=wide;this.W=R.width;this.H=R.height;this.dpr=Math.min(devicePixelRatio||1,2,Math.sqrt(6e6/(this.W*this.H)));
  this.canvas.width=Math.round(this.W*this.dpr);this.canvas.height=Math.round(this.H*this.dpr);
  this.arc=parseFloat(getComputedStyle(this.room.nextElementSibling).borderTopLeftRadius.split(' ')[1])||0;
  const top=wide?108:8,left=r.left-R.left;
  this.x0=left+6;this.w=r.width-12;this.y0=r.top-R.top+top;this.h=this.H-this.y0-this.arc;
  this.cx=this.x0+this.w/2;this.cy=this.y0+this.h/2;
  if(w0.at){if(wide){this.cx=w0.at[0]?w0.at[0]*this.W:this.cx;this.cy=this.id==='hero'?this.y0+w0.at[1]*this.h:w0.at[1]*this.H;}else this.cy=this.y0+w0.atPhone*this.h;}
  const room=2*Math.min(this.cx-left,left+r.width-this.cx);
  this.S=w0.view?Math.min(room,this.h)/w0.view[wide?0:1]:Math.min(this.w/360,this.h/470);
  if(this.id==='belt'){
   if(!wide)this.S*=.9;
   const c=[...this.copy.children].map(e=>e.getBoundingClientRect());
   this.words=wide?[Math.min(...c.map(q=>q.left))-R.left-8,c[0].top-R.top-6,Math.max(...c.map(q=>q.right))-R.left+8,c.at(-1).bottom-R.top+10]:null;
  }
  if(this.id==='heart')this.dark={x:wide?.688*this.W:this.cx,y:this.y0+this.h*(wide?.363:.44),r:(wide?42:39)*this.S,hoop:(wide?82:60)*this.S};
  const m=this.dark??(this.id==='hero'?{x:this.cx-left,y:this.cy-(r.top-R.top)}:null);
  if(m)for(const [k,v] of [['--mx',m.x],['--my',m.y],['--moon',this.sprites[8][2]*(w0.core??0)*this.S]])this.room.style.setProperty(k,v.toFixed(1)+'px');
  return true;
 }
 inWords(x,y,r=0){const c=this.words;return !!c&&x>c[0]-r&&x<c[2]+r&&y>c[1]-r&&y<c[3]+r;}
 // The page got a push, and everyone in this room feels it.
 felt(k){if(!this.ready||!this.canvas.width||calm.matches||this.closing||!k)return;this.w0.felt(this,clamp(k,-.08,.08));this.wake();}
 floor(x){const u=clamp(x/this.W*2-1,-.995,.995);return this.H-this.arc*Math.sqrt(1-u*u);}
 radius(tier){return this.sizes[tier]*this.S;}
 add(tier,x,y,o={}){const b={tier,x,y,px:x,py:y,vx:0,vy:0,a:rand(-.5,.5),w:rand(-.6,.6),born:this.time,grow:1,touch:0,age:0,...o};b.R=this.radius(tier);b.r=b.R*this.sprites[tier][3]*b.grow;this.bodies.push(b);return b;}
 seed(){
  const {w0,S}=this,s=!this.wide&&w0.phone||w0.seed;
  s.forEach(([tier,at],i)=>this.later(.1+i*.16,()=>{
   if(w0.core){const a=at/360*TAU,d=this.id==='hero'?Math.max(this.w,this.h)*.62:150*S;this.add(tier,this.cx+Math.cos(a)*d,this.cy+Math.sin(a)*d,{quiet:true,a:(a+TAU/4)*(this.id==='hero'?1:.6),w:0});}
   else if(this.id==='belt')this.add(tier,at[0]*this.W,this.wide?at[1]*this.H:this.y0-8+at[1]*(this.H-this.y0+8),{quiet:true,grow:.1});
   else this.add(tier,this.x0+at*this.w,this.dark?this.dark.y+this.dark.hoop+30*S:this.y0+.1*this.h,{quiet:true,a:rand(-.2,.2),w:rand(-.2,.2)});
  }));
 }
 enter(){
  this.seen=true;
  if(!this.ready){if(!this.measure())return;this.ready=true;this.reset();this.seed();const img=atlas(this.sheet);if(!img.complete)img.addEventListener('load',()=>this.wake(),{once:true});}
  else if(!this.canvas.width)this.measure();
  this.wake();
 }
 leave(){this.seen=false;cancelAnimationFrame(this.raf);this.raf=0;this.canvas.width=0;}
 resize(){if(!this.ready)return;const w=this.W,h=this.H,r=this.room.getBoundingClientRect();if(Math.abs(r.width-w)<2&&Math.abs(r.height-h)<2)return;this.ready=false;if(this.seen)this.enter();}
 wake(){
  this.still=0;
  if(!this.seen||this.raf)return;
  if(calm.matches){for(let i=0;i<900&&this.still<20;i++)this.step();this.glows.length=0;this.draw();return;}
  this.last=performance.now();this.raf=requestAnimationFrame(t=>this.frame(t));
 }
 frame(now){
  this.raf=0;
  let n=clamp(Math.round((now-this.last)/16.667),1,3);this.last=now;
  while(n--)this.step();
  this.draw();
  if(this.seen&&this.still<20)this.raf=requestAnimationFrame(t=>this.frame(t));
 }
 where(){return this.w0.hold?this.w0.hold(this,...(this.aim??[])):[clamp(this.aim?.[0]??this.cx,this.x0+30*this.S,this.x0+this.w-30*this.S),this.y0+30*this.S];}
 drop(x,y){
  if(!this.ready||this.closing||this.time-(this.lastDrop??-1)<.3&&!calm.matches)return;
  this.lastDrop=this.time;this.drops++;
  const saved=this.aim;this.aim=[x,y];
  const from=this.where()??this.w0.from(this,x,y);this.aim=saved;
  const b=this.add(this.next,from[0],from[1],{fresh:true,w:rand(-1.4,1.4)});
  if(this.id==='belt'){const k=this.w0.glide;b.vx=(x-b.x)*k;b.vy=(y-b.y)*k;}
  this.next=this.pick();this.w0.dropped?.(this);this.wake();
 }
 tell(text){if(this.played&&this.say&&this.say.textContent!==text)this.say.textContent=text;}
 name(tier){return D.names[this.sheet][tier];}
 announce(tier){this.tell(fill(tier<4?D.asleep:D.awake,{n:this.name(tier)}));}
 merge(a,b){
  const m=(a.r*a.r)/(a.r*a.r+b.r*b.r),x=a.x*m+b.x*(1-m),y=a.y*m+b.y*(1-m),tier=a.tier+1;
  this.bodies.splice(this.bodies.indexOf(a),1);this.bodies.splice(this.bodies.indexOf(b),1);
  this.glows.push({x,y,r:this.radius(Math.min(tier,8))*2.300,t:0});
  if(tier>8){this.glows.push({x,y,r:320*this.S,t:-.2});return;}
  const n=this.add(tier,x,y,{vx:(a.vx+b.vx)/2,vy:(a.vy+b.vy)/2,a:a.a,w:0,grow:.76,pop:0});
  this.w0.merged?.(this,n);this.announce(tier);
 }
 step(){
  const dt=1/60,h=dt/4,{bodies,w0,S}=this,g=[0,0];
  this.time+=dt;
  for(let i=this.jobs.length;i--;)if(this.jobs[i][0]<=this.time)this.jobs.splice(i,1)[0][1]();
  let busy=this.jobs.length>0||this.time<this.until;
  if(this.lean!==this.to){this.lean+=clamp(this.to-this.lean,-LEAN*2*dt/1.2,LEAN*2*dt/1.2);busy=true;}
  if(this.turn>0){
   const q=Math.min(this.turn,(this.fast?TAU*2/3:1.6)*dt),c=Math.cos(q),s=Math.sin(q);
   this.turn-=q;if(this.turn<=0){this.turn=0;this.fast=false;}
   this.spin=(this.spin??0)+q;
   for(const b of bodies)if(b.landed){const x=b.x-this.cx,y=b.y-this.cy;b.x=this.cx+x*c-y*s;b.y=this.cy+x*s+y*c;b.a+=q;}
   busy=true;
  }
  if(this.dark&&(this.tilt||this.swing)){this.swing+=(-this.tilt*26-this.swing*2.6)*dt;this.tilt+=this.swing*dt;if(Math.abs(this.tilt)+Math.abs(this.swing)<.004)this.tilt=this.swing=0;busy=true;}
  const cap=70*S;
  for(const b of bodies){b.age+=dt;if(b.grow<1){b.grow=Math.min(1,b.grow+dt*1.5);busy=true;}b.r=b.R*this.sprites[b.tier][3]*b.grow;if(b.pop!==undefined&&b.pop<1){b.pop+=dt*2.600;busy=true;}}
  for(let k=0;k<4;k++){
   for(const b of bodies){
    g[0]=g[1]=0;w0.pull(this,b,g);
    b.vx+=g[0]*S*h;b.vy+=g[1]*S*h;
    if(this.id==='belt'){const d=Math.exp(-w0.glide*h);b.vx*=d;b.vy*=d;}
    b.speed=Math.hypot(b.vx,b.vy);b.px=b.x;b.py=b.y;b.x+=b.vx*h;b.y+=b.vy*h;b.nx=b.ny=0;b.touch=0;
   }
   for(let it=0;it<4;it++)this.solve();
   for(const b of bodies){
    let vx=(b.x-b.px)/h,vy=(b.y-b.py)/h;const v=Math.hypot(vx,vy),most=Math.max(b.speed,cap);
    if(v>most){vx*=most/v;vy*=most/v;}
    if(b.bx){vx=b.bx;b.bx=0;}if(b.by){vy=b.by;b.by=0;}
    if(b.touch){
     const l=Math.hypot(b.nx,b.ny)||1,tx=-b.ny/l,ty=b.nx/l,roll=(vx*tx+vy*ty)/b.r;
     {const drag=this.id==='moon'?.975:.99;b.w+=(roll-b.w)*.12;vx*=drag;vy*=drag;}
     if(Math.hypot(vx,vy)<(this.time<this.loose?.3:this.id==='moon'?2.4:1.3)*S&&this.id!=='belt'){vx=vy=0;b.w*=.8;}
    }
    b.vx=vx;b.vy=vy;
   }
  }
  for(const b of bodies){
   if(this.id==='belt')b.w*=.985;
   b.a+=b.w*dt*(b.quiet?.3:1); // those who are here from the start keep their faces up
   if(b.touch&&!b.landed){b.landed=true;if(!b.quiet)w0.landed?.(this);}
   if(Math.hypot(b.vx,b.vy)>2.5*S||Math.abs(b.w)>.06)busy=true;
  }
  if(this.dark){this.keep();if(this.calls||this.flyer){this.pairUp(dt);busy=true;}}
  for(let i=0;i<bodies.length;i++)for(let j=i+1;j<bodies.length;j++){
   const a=bodies[i],b=bodies[j];
   if(a.tier!==b.tier||a.age<.14||b.age<.14)continue;
   const d=Math.hypot(a.x-b.x,a.y-b.y);
   if(d<(a.r+b.r)*1.03+S){this.merge(a,b);busy=true;i=bodies.length;break;}
  }
  for(let i=this.glows.length;i--;){this.glows[i].t+=dt*1.5;if(this.glows[i].t>=1)this.glows.splice(i,1);busy=true;}
  if(this.closing){this.fade-=dt*.8;busy=true;if(this.fade<=0){const n=this.next;this.reset();this.next=n;this.seed();}}
  this.still=busy?0:this.still+1;
  if(this.still===12&&!this.closing&&this.isFull()){this.closing=1;this.still=0;this.tell(D.full);}
 }
 isFull(){
  const {S}=this;
  if(this.w0.limit)return this.bodies.some(b=>Math.hypot(b.x-this.cx,b.y-this.cy)+b.r>this.w0.limit*S);
  if(this.w0.core)return this.bodies.length>24;
  if(this.id==='belt')return this.bodies.length>30||this.bodies.reduce((s,b)=>s+b.r*b.r,0)*Math.PI>this.w*this.h*(this.wide?.3:.5);
  return this.bodies.some(b=>b.y-b.r<(this.dark?this.dark.y:this.y0+70*S));
 }
 push(b,nx,ny,depth){b.x+=nx*depth;b.y+=ny*depth;b.nx+=nx;b.ny+=ny;b.touch=1;}
 solve(){
  const {bodies,w0,S}=this,n=bodies.length;
  for(let i=0;i<n;i++){
   const a=bodies[i];
   for(let j=i+1;j<n;j++){
    const b=bodies[j];let dx=b.x-a.x,dy=b.y-a.y;const min=a.r+b.r;
    if(Math.abs(dx)>=min||Math.abs(dy)>=min)continue;
    let d=Math.hypot(dx,dy);if(d>=min)continue;if(d<.01){dx=.01;dy=0;d=.01;}
    dx/=d;dy/=d;const over=(min-d)*.8,ma=a.r*a.r,mb=b.r*b.r;
    this.push(a,-dx,-dy,over*mb/(ma+mb));this.push(b,dx,dy,over*ma/(ma+mb));
   }
   if(w0.core){const dx=a.x-this.cx,dy=a.y-this.cy,d=Math.hypot(dx,dy)||1,min=w0.core*S*(this.id==='hero'?this.sprites[8][3]:1)+a.r;if(d<min)this.push(a,dx/d,dy/d,min-d);continue;}
   if(this.dark&&this.solid(a)){const dx=a.x-this.dark.x,dy=a.y-this.dark.y,d=Math.hypot(dx,dy)||1,min=this.dark.hoop*1.1+a.r;if(d<min)this.push(a,dx/d,dy/d,(min-d)*.3);}
   const l=this.x0+a.r,r=this.x0+this.w-a.r;
   if(this.id==='belt'){
    const t=this.y0+a.r,f=this.floor(a.x)-a.r-4;
    if(a.x<l){a.x=l;a.bx=Math.abs(a.vx)*.5;}else if(a.x>r){a.x=r;a.bx=-Math.abs(a.vx)*.5;}
    if(a.y<t){a.y=t;a.by=Math.abs(a.vy)*.5;}else if(a.y>f){a.y=f;a.by=-Math.abs(a.vy)*.5;}
    // the words float there too: stones bounce off them
    const c=this.words;
    if(c){
     const nx=a.x-clamp(a.x,c[0],c[2]),ny=a.y-clamp(a.y,c[1],c[3]),d=Math.hypot(nx,ny);
     if(d>=a.r)continue;
     if(d>.01){a.x+=nx/d*(a.r-d);a.y+=ny/d*(a.r-d);const v=(a.vx*nx+a.vy*ny)/d;if(v<0){a.bx=(a.vx-1.5*v*nx/d)||0;a.by=(a.vy-1.5*v*ny/d)||0;}}
     else if(a.x<(c[0]+c[2])/2)a.x=c[0]-a.r;else a.x=c[2]+a.r;
    }
    continue;
   }
   if(a.x<l)this.push(a,1,0,l-a.x);else if(a.x>r)this.push(a,-1,0,a.x-r);
   const f=this.floor(a.x),sl=(this.floor(a.x+2)-this.floor(a.x-2))/4,q=1/Math.hypot(1,sl),gap=(f-a.y)*q;
   if(gap<a.r)this.push(a,sl*q,-q,a.r-gap);
  }
 }
 // ---------- the dark one: keeps up to three, and lets go when a match comes ----------
 free(){return this.kept.findIndex(k=>k===null);}
 mate(tier){return this.kept.findIndex(k=>k?.tier===tier);}
 solid(b){return b.tier>5||this.time<this.breath?false:this.free()<0&&this.mate(b.tier)<0;}
 keep(){
  if(this.time<this.breath)return;
  const {dark,bodies}=this;
  for(const b of bodies){
   if(b.tier>5||b.age<.1||b.quiet||b.gift||Math.hypot(b.x-dark.x,b.y-dark.y)>dark.r+b.r*.7)continue;
   const m=this.mate(b.tier);
   if(m>=0){
    this.kept[m]=null;bodies.splice(bodies.indexOf(b),1);
    this.glows.push({x:dark.x,y:dark.y,r:dark.hoop*2.4,t:0});
    this.add(b.tier+1,dark.x,dark.y+dark.hoop,{grow:.6,pop:0,gift:true,vy:60*this.S});
    this.breath=this.time+1.5;this.announce(b.tier+1);
   }else{const i=this.free();if(i<0)continue;this.kept[i]={tier:b.tier,x:b.x,y:b.y,a:b.a,k:0};bodies.splice(bodies.indexOf(b),1);this.tell(fill(D.kept,{n:this.name(b.tier)}));}
   return;
  }
 }
 // Pair Up: the biggest two of a kind that lie apart; the upper one, or one the dark one keeps, flies to the other.
 pair(){
  for(let tier=5;tier>=0;tier--){
   const same=this.bodies.filter(b=>b.tier===tier&&b.landed).sort((a,b)=>a.y-b.y),i=this.mate(tier);
   if(same.length&&i>=0)return {i,to:same.pop()};
   if(same.length>1)return {from:same[0],to:same.pop()};
  }
  return null;
 }
 pairUp(dt){
  const {bodies,dark}=this,f=this.flyer;
  if(!f){
   if(this.time<this.callAt)return;
   const p=this.pair();
   if(!p){this.calls=0;return;}
   const s=p.from??this.kept[p.i];
   if(p.from)bodies.splice(bodies.indexOf(p.from),1);else this.kept[p.i]=null;
   this.calls--;this.flyer={tier:s.tier,x:s.x,y:s.y,fx:s.x,fy:s.y,a:s.a,to:p.to,t:0};
   return;
  }
  f.t=Math.min(1,f.t+dt/.85);
  if(!bodies.includes(f.to)){const next=bodies.find(b=>b.tier===f.tier);if(next)f.to=next;else{this.add(f.tier,f.x,f.y);this.flyer=null;return;}}
  // Once round the dark one, in close and out again.
  const p=f.t*f.t*(3-2*f.t),q=1-2*p,ax=f.fx-dark.x,ay=f.fy-dark.y,bx=f.to.x-dark.x,by=f.to.y-dark.y,a0=Math.atan2(ay,ax),t0=Math.atan2(by,bx)-a0;
  let turn=Math.atan2(Math.sin(t0),Math.cos(t0));turn+=turn>0?-TAU:TAU;
  const d=dark.hoop+(Math.hypot(...(p<.5?[ax,ay]:[bx,by]))-dark.hoop)*q*q;
  f.x=clamp(dark.x+Math.cos(a0+turn*p)*d,this.x0+12,this.x0+this.w-12);f.y=dark.y+Math.sin(a0+turn*p)*d;
  if(f.t<1)return;
  this.flyer=null;this.callAt=this.time+.2;
  this.merge(this.add(f.tier,f.to.x,f.to.y),f.to);
 }
 slot(i){const a=-Math.PI/2+i*TAU/3+this.tilt;return [this.dark.x+Math.cos(a)*this.dark.hoop,this.dark.y+Math.sin(a)*this.dark.hoop];}
 // ---------- drawing ----------
 cell(n,x,y,left,top,size,a=0){
  const {ctx,dpr}=this,c=Math.cos(a)*dpr,s=Math.sin(a)*dpr;
  ctx.setTransform(c,s,-s,c,x*dpr,y*dpr);
  ctx.drawImage(atlas(this.sheet),(n%4)*CELL,(n>>2)*CELL,CELL,CELL,left,top,size,size);
 }
 sleeper(tier,x,y,R,a){const s=this.sprites[tier];this.cell(tier,x,y,s[0]*R,s[1]*R,s[2]*R,a);}
 round(n,x,y,r,k,a=0){const s=r*k;this.cell(n,x,y,-s/2,-s/2,s,a);}
 lamp(x,y,r,color,alpha){
  const {ctx,dpr}=this;ctx.setTransform(dpr,0,0,dpr,x*dpr,y*dpr);
  const q=ctx.createRadialGradient(0,0,0,0,0,r);q.addColorStop(0,color);q.addColorStop(1,'rgb(0 0 0/0)');
  ctx.globalAlpha=alpha*this.fade;ctx.globalCompositeOperation='screen';ctx.fillStyle=q;ctx.fillRect(-r,-r,r*2,r*2);ctx.globalCompositeOperation='source-over';ctx.globalAlpha=1;
 }
 draw(){
  const {ctx,S,dpr,w0,id}=this;
  if(!this.canvas.width)return;
  ctx.setTransform(1,0,0,1,0,0);ctx.clearRect(0,0,this.canvas.width,this.canvas.height);
  if(!atlas(this.sheet).complete||!atlas(this.sheet).naturalWidth)return;
  if(id==='nursery'){
   // two suns take turns: the one that is awake is bigger, and lights its side
   const k=this.lean/LEAN,suns=this.wide?[[.2027*this.W,.26*this.H],[.891*this.W,.134*this.H]]:[[60*S/1.05,this.y0+165*S],[this.W-50*S/1.05,this.y0+150*S]],[least,most]=this.wide?[29,46]:[23,33];
   suns.forEach(([x,y],i)=>{const on=clamp(((i?k:-k)+1)/2,0,1);this.lamp(x,y,150*S,'#ffcc80',on*.5);this.round(on>.5?11:10,x,y,(least+(most-least)*on)*S,2.4);});
  }
  if(id==='rings'){
   this.round(10,this.cx,this.cy,w0.core*S,2.125);
   ctx.setTransform(dpr,0,0,dpr,0,0);ctx.strokeStyle=this.accent;ctx.globalAlpha=.7;ctx.lineWidth=1.5;ctx.setLineDash([10,9]);
   ctx.beginPath();ctx.arc(this.cx,this.cy,w0.limit*S,0,TAU);ctx.stroke();ctx.setLineDash([]);
   if(this.wide){ // which way the moon will turn
    const r=(w0.limit+18)*S,a=-.28,x=this.cx+Math.cos(a)*r,y=this.cy+Math.sin(a)*r;
    ctx.strokeStyle='#b9bccb';ctx.beginPath();ctx.arc(this.cx,this.cy,r,-.78,a);ctx.moveTo(x-8,y-7);ctx.lineTo(x,y);ctx.lineTo(x+5,y-10);ctx.stroke();
   }
   ctx.globalAlpha=1;
  }
  if(this.dark){
   const d=this.dark;this.lamp(d.x,d.y,d.hoop*2,this.accent,.13);this.round(9,d.x,d.y,d.r,2.08);
   ctx.globalAlpha=this.time<this.breath?.45:1;this.round(10,d.x,d.y,d.hoop,2.08,this.tilt);ctx.globalAlpha=1;
  }
  this.guide();
  ctx.globalAlpha=clamp(this.fade,0,1);
  for(const b of this.bodies){
   const pop=b.pop!==undefined&&b.pop<1?1+.13*Math.sin(b.pop*Math.PI):1;
   ctx.globalAlpha=clamp(this.fade,0,1)*(id==='hero'?1:clamp(b.age*5,0,1));
   this.sleeper(b.tier,b.x,b.y,b.R*b.grow*pop,b.a);
  }
  if(this.dark)this.kept.forEach((k,i)=>{if(!k)return;const [x,y]=this.slot(i);k.x??=x;k.y??=y;k.a??=0;k.x+=(x-k.x)*.2;k.y+=(y-k.y)*.2;this.sleeper(k.tier,k.x,k.y,Math.min(this.radius(k.tier)*1.2,(this.wide?18.6:18)*S),k.a);});
  if(this.flyer){const f=this.flyer;this.sleeper(f.tier,f.x,f.y,this.radius(f.tier),f.a);}
  ctx.globalAlpha=1;
  for(const q of this.glows)if(q.t>0)this.lamp(q.x,q.y,q.r*(.7+.3*q.t),this.accent,.6*(1-q.t));
 }
 // The next sleeper waits at the top, and dots show the way it would fall from here.
 guide(){
  if(this.closing)return;
  const at=this.where();if(!at)return;
  const {ctx,S,dpr,w0,id}=this,g=[0,0],p={x:at[0],y:at[1],vx:0,vy:0,tier:this.next};
  ctx.setTransform(dpr,0,0,dpr,0,0);ctx.fillStyle='#f6ecd8';
  const dot=(x,y,i,n)=>{ctx.globalAlpha=.62*(1-i/n);ctx.beginPath();ctx.arc(x,y,1.7,0,TAU);ctx.fill();};
  if(id==='belt'){
   if(this.aim){const [x,y]=[clamp(this.aim[0],this.x0+20,this.x0+this.w-20),clamp(this.aim[1],this.y0+20,this.floor(this.aim[0])-20)],n=Math.floor(Math.hypot(x-p.x,y-p.y)/14);
    for(let i=3;i<n;i++)dot(p.x+(x-p.x)*i/n,p.y+(y-p.y)*i/n,i,n*1.3);
    ctx.globalAlpha=.6;ctx.strokeStyle=this.accent;ctx.lineWidth=1.5;ctx.beginPath();ctx.arc(x,y,this.radius(this.next),0,TAU);ctx.stroke();}
  }else{
   let far=0,lx=p.x,ly=p.y,i=0;const n=16;
   for(let k=0;k<400&&i<n;k++){
    w0.pull(this,p,g);p.vx+=g[0]*S/60;p.vy+=g[1]*S/60;p.x+=p.vx/60;p.y+=p.vy/60;
    far+=Math.hypot(p.x-lx,p.y-ly);lx=p.x;ly=p.y;
    if(w0.core&&Math.hypot(p.x-this.cx,p.y-this.cy)<w0.core*S+12||p.y>this.floor(p.x)-10)break;
    if(far>13){far=0;if(++i>2)dot(p.x,p.y,i,n);}
   }
  }
  ctx.globalAlpha=1;this.sleeper(this.next,at[0],at[1],this.radius(this.next),0);
 }
}

const toys=new Map();
for(const room of document.querySelectorAll('[data-toy]')){const t=new Toy(room);room.toy=t;toys.set(room,t);}
const near=new IntersectionObserver(es=>{for(const e of es)if(e.isIntersecting)atlas(toys.get(e.target).sheet);},{rootMargin:'900px 0px'});
const seen=new IntersectionObserver(es=>{for(const e of es){const t=toys.get(e.target);if(e.isIntersecting&&!t.seen)t.enter();else if(!e.isIntersecting&&t.seen)t.leave();}},{threshold:.22});
for(const [room] of toys){near.observe(room);seen.observe(room);}

// ---------- the page moves: layers, the Speck, the bar, and the push the sleepers feel ----------
const root=document.documentElement,speck=document.getElementById('speck'),where=document.querySelector('.where'),way=document.querySelector('.way');
const scenes=[...document.querySelectorAll('section')].map(el=>({el,toy:toys.get(el),parts:[...el.querySelectorAll('[data-z]')].map(p=>[p,+p.dataset.z])}));
let vh=0,end=1,lastY=scrollY,queued=false,here=null;
function layout(){
 vh=innerHeight;end=Math.max(1,root.scrollHeight-vh);
 for(const s of scenes){s.top=s.el.offsetTop;s.h=s.el.offsetHeight;}
 move();
}
function move(){
 queued=false;
 const y=scrollY,k=calm.matches?0:narrow.matches?.5:Math.min(1,innerWidth/1280),push=(y-lastY)/vh;lastY=y;
 let now=null;
 for(const s of scenes){
  const top=s.top-y,near=top<vh*1.1&&top+s.h>-vh*.1;
  if(s.near!==near){s.near=near;s.el.classList.toggle('live',near&&k>0);}
  if(top<vh*.4)now=s.el;
  if(!near)continue;
  const p=clamp((top+(s.h-vh)/2)/vh,-1.1,1.1)*-k;
  for(const [el,z] of s.parts)el.style.translate=k?`0 ${(p*z).toFixed(2)}px`:'';
  if(s.toy?.seen&&push)s.toy.felt(push);
  if(s.el===way&&k){ // the Speck sets out along the line between the worlds
   const svg=way.querySelector(narrow.matches?'.phone':'.wide'),line=svg.firstElementChild,q=line.getPointAtLength((s.long??=new Map).get(line)??s.long.set(line,line.getTotalLength()).get(line)*clamp((vh*.55-top)/s.h,.06,1));
   svg.lastElementChild.setAttribute('cx',q.x);svg.lastElementChild.setAttribute('cy',q.y);
  }
 }
 speck.style.transform=`rotate(${(y/end*360).toFixed(1)}deg)`;
 root.classList.toggle('away',y>24);
 if(now!==here){
  here=now;const d=now?.dataset;root.classList.toggle('there',!!d?.name);
  if(d?.name){where.firstChild.textContent=d.name;where.lastChild.textContent=narrow.matches?d.dist:d.far;where.style.setProperty('--accent',now.style.getPropertyValue('--accent'));}
 }
}
addEventListener('scroll',()=>{if(!queued){queued=true;requestAnimationFrame(move);}},{passive:true});
new ResizeObserver(layout).observe(document.body);
calm.addEventListener('change',layout);
let wait=0;
addEventListener('resize',()=>{layout();clearTimeout(wait);wait=setTimeout(()=>{here=null;layout();for(const t of toys.values())t.resize();},180);});
layout();

// ---------- a mouse wheel gives the page a push: it glides on and settles in about 0.9 s ----------
// Only a wheel with notches. Touch, trackpads, keys, the scroll bar and screen readers keep the system's own scrolling.
let aimY=0,atY=0,glide=0,then=0,fineAt=-1e4;
const stop=()=>{cancelAnimationFrame(glide);glide=0;};
function roll(t){
 if(Math.abs(scrollY-atY)>3){glide=0;return;} // somebody else moved the page
 const dt=Math.min(.05,(t-then)/1000);then=t;
 const left=aimY-atY;atY=Math.abs(left)<.4?aimY:atY+left*(1-Math.exp(-dt/.17));
 scrollTo({top:atY,behavior:'instant'});
 if(atY===aimY){glide=0;return;}
 atY=Math.abs(scrollY-atY)>1?scrollY:atY;
 glide=requestAnimationFrame(roll);
}
addEventListener('wheel',e=>{
 if(e.defaultPrevented||e.ctrlKey||e.shiftKey||e.metaKey||calm.matches)return;
 const notch=e.deltaX===0&&(e.deltaMode===1||e.wheelDeltaY&&e.wheelDeltaY%120===0&&Math.abs(e.deltaY)>=50);
 if(!notch)fineAt=e.timeStamp;
 if(!notch||e.timeStamp-fineAt<400){stop();return;}
 e.preventDefault();
 const by=e.deltaMode===1?e.deltaY*34:e.deltaY;
 if(!glide){atY=aimY=scrollY;then=performance.now();}
 else if((aimY-atY)*by<0)aimY=atY;
 aimY=clamp(aimY+by*1.25,0,root.scrollHeight-innerHeight);
 if(!glide)glide=requestAnimationFrame(roll);
},{passive:false});
for(const type of ['pointerdown','touchstart','keydown'])addEventListener(type,stop,{passive:true});
})();
