const canvas = document.getElementById("game");
const ctx = canvas.getContext("2d");
const socket = io();

const WORLD = {w:1600,h:900};
const camera = {x:0,y:0};
let myId = null;
let joined = false;
let players = [];
let zombies = [];
let bullets = [];
let particles = [];
let keys = {};
let mouse = {x:0,y:0};
let fire = false;
let lastFrame = 0;
let wave = 0;
let noticeTimer = 0;

const walls = [
 {x:150,y:130,w:180,h:90},
 {x:430,y:100,w:100,h:180},
 {x:1000,y:130,w:180,h:100},
 {x:1300,y:350,w:130,h:180},
 {x:180,y:650,w:200,h:100},
 {x:650,y:650,w:130,h:150},
 {x:1000,y:680,w:220,h:90},
 {x:650,y:250,w:100,h:100},
 {x:850,y:400,w:150,h:80}
];

let buildings = [];
let blood = [];

function resize(){
 canvas.width = innerWidth * devicePixelRatio;
 canvas.height = innerHeight * devicePixelRatio;
 ctx.setTransform(
  devicePixelRatio,0,0,devicePixelRatio,0,0
 );
}
addEventListener("resize",resize);
resize();

function random(min,max){
 return Math.random()*(max-min)+min;
}

function generateWorld(){
 for(let i=0;i<100;i++){
  buildings.push({
   x:random(20,WORLD.w-120),
   y:random(20,WORLD.h-100),
   w:random(35,90),
   h:random(30,75),
   rotation:random(-.1,.1)
  });
 }

 for(let i=0;i<180;i++){
  blood.push({
   x:random(0,WORLD.w),
   y:random(0,WORLD.h),
   size:random(2,8),
   alpha:random(.1,.4)
  });
 }
}
generateWorld();

function createParticles(x,y,color,count=12){
 for(let i=0;i<count;i++){
  const a=random(0,Math.PI*2);
  const speed=random(30,230);
  particles.push({
   x,y,
   vx:Math.cos(a)*speed,
   vy:Math.sin(a)*speed,
   life:random(.2,.8),
   max:.8,
   size:random(2,5),
   color
  });
 }
}

function showNotice(text){
 const n=document.getElementById("notice");
 n.textContent=text;
 noticeTimer=2;
}

socket.on("connect",()=>{
 document.getElementById("connection").textContent=
 "● SURVIVAL NETWORK CONNECTED";
});

socket.on("connect_error",()=>{
 document.getElementById("connection").textContent=
 "SERVER CONNECTION ERROR";
});

socket.on("zombie_joined",d=>{
 myId=d.id;
 joined=true;
 document.getElementById("menu").style.display="none";
 showNotice("SURVIVE AT ALL COSTS");
});

socket.on("zombie_notice",d=>{
 showNotice(d.text);
});

socket.on("zombie_state",s=>{
 players=s.players;
 zombies=s.zombies;
 bullets=s.bullets;
 wave=s.wave;

 document.getElementById("wave").textContent=wave;
 document.getElementById("online").textContent=players.length;

 const me=players.find(p=>p.id===myId);

 if(me){
  document.getElementById("health").textContent=me.hp;
  document.getElementById("healthbar").style.width=
   Math.max(0,me.hp)+"%";

  document.getElementById("ammo").textContent=me.ammo;
  document.querySelector(".ammo-bar div").style.width=
   (me.ammo/120*100)+"%";

  document.getElementById("kills").textContent=me.kills;
  document.getElementById("score").textContent=me.score;

  if(!me.alive){
   showNotice("YOU ARE DEAD");
  }
 }

 const sorted=[...players].sort((a,b)=>b.score-a.score);

 document.getElementById("leaderboard").innerHTML=
 sorted.map(p=>`
  <div class="entry">
   <span style="color:${p.color}">${escapeHTML(p.name)}</span>
   <b>${p.kills} K</b>
  </div>
 `).join("") || "Waiting for survivors...";
});

function escapeHTML(s){
 return String(s).replace(/[&<>"']/g,c=>({
  "&":"&amp;","<":"&lt;",">":"&gt;",
  '"':"&quot;","'":"&#39;"
 }[c]));
}

document.getElementById("play").onclick=()=>{
 if(!socket.connected){
  alert("Server není připojen.");
  return;
 }

 const name=document.getElementById("playername").value.trim();
 socket.emit("zombie_join",{name:name||"Survivor"});
};

addEventListener("keydown",e=>{
 keys[e.key.toLowerCase()]=true;

 if(e.key.toLowerCase()==="r"){
  keys.reload=true;
 }
});

addEventListener("keyup",e=>{
 keys[e.key.toLowerCase()]=false;
});

canvas.addEventListener("mousemove",e=>{
 const rect=canvas.getBoundingClientRect();
 mouse.x=e.clientX-rect.left;
 mouse.y=e.clientY-rect.top;

 const cross=document.getElementById("crosshair");
 cross.style.left=e.clientX+"px";
 cross.style.top=e.clientY+"px";
});

canvas.addEventListener("mousedown",e=>{
 if(e.button===0)fire=true;
});

addEventListener("mouseup",()=>fire=false);
addEventListener("blur",()=>{
 keys={};
 fire=false;
});

setInterval(()=>{
 if(!joined)return;

 const me=players.find(p=>p.id===myId);
 if(!me)return;

 const worldMouseX=mouse.x+camera.x;
 const worldMouseY=mouse.y+camera.y;

 socket.emit("zombie_input",{
  w:keys.w||keys.arrowup,
  a:keys.a||keys.arrowleft,
  s:keys.s||keys.arrowdown,
  d:keys.d||keys.arrowright,
  fire,
  reload:keys.reload,
  angle:Math.atan2(
   worldMouseY-me.y,
   worldMouseX-me.x
  )
 });

 keys.reload=false;
},30);

function drawGround(t){
 ctx.fillStyle="#101612";
 ctx.fillRect(0,0,WORLD.w,WORLD.h);

 ctx.strokeStyle="#19241d";
 ctx.lineWidth=1;

 for(let x=0;x<WORLD.w;x+=60){
  ctx.beginPath();
  ctx.moveTo(x,0);
  ctx.lineTo(x,WORLD.h);
  ctx.stroke();
 }

 for(let y=0;y<WORLD.h;y+=60){
  ctx.beginPath();
  ctx.moveTo(0,y);
  ctx.lineTo(WORLD.w,y);
  ctx.stroke();
 }

 blood.forEach(b=>{
  ctx.globalAlpha=b.alpha;
  ctx.fillStyle="#7e111a";
  ctx.beginPath();
  ctx.arc(b.x,b.y,b.size,0,Math.PI*2);
  ctx.fill();
 });
 ctx.globalAlpha=1;

 for(let i=0;i<30;i++){
  const x=(i*313)%WORLD.w;
  const y=(i*197)%WORLD.h;
  ctx.fillStyle="#26342b";
  ctx.fillRect(x,y,random(2,5),random(2,5));
 }
}

function drawBuildings(){
 buildings.forEach(b=>{
  ctx.fillStyle="#151c19";
  ctx.fillRect(b.x,b.y,b.w,b.h);

  ctx.strokeStyle="#34463a";
  ctx.lineWidth=3;
  ctx.strokeRect(b.x,b.y,b.w,b.h);

  ctx.fillStyle="#222b24";
  ctx.fillRect(b.x+7,b.y+7,b.w-14,b.h-14);

  ctx.fillStyle="#7d2428";
  ctx.fillRect(b.x+b.w/2-3,b.y+b.h/2-3,6,6);
 });
}

function drawWalls(){
 walls.forEach(w=>{
  ctx.fillStyle="#292e2b";
  ctx.fillRect(w.x,w.y,w.w,w.h);

  ctx.strokeStyle="#65756a";
  ctx.lineWidth=3;
  ctx.strokeRect(w.x,w.y,w.w,w.h);

  ctx.fillStyle="#414b43";
  ctx.fillRect(w.x+8,w.y+8,w.w-16,8);
 });
}

function drawPlayer(p,t){
 if(!p.alive)return;

 ctx.save();
 ctx.translate(p.x,p.y);

 ctx.shadowColor=p.color;
 ctx.shadowBlur=18;

 ctx.fillStyle="#b8b9a5";
 ctx.beginPath();
 ctx.arc(0,0,15,0,Math.PI*2);
 ctx.fill();

 ctx.shadowBlur=0;

 ctx.fillStyle="#303c35";
 ctx.beginPath();
 ctx.arc(0,0,9,0,Math.PI*2);
 ctx.fill();

 ctx.rotate(p.angle);

 ctx.fillStyle="#171b18";
 ctx.fillRect(3,-5,28,10);

 ctx.fillStyle="#9aa89a";
 ctx.fillRect(8,-3,19,6);

 ctx.restore();

 ctx.fillStyle="#252d29";
 ctx.fillRect(p.x-22,p.y-32,44,5);

 ctx.fillStyle=p.hp>35?"#4ad58a":"#ff293d";
 ctx.fillRect(p.x-22,p.y-32,44*p.hp/100,5);

 ctx.textAlign="center";
 ctx.font="bold 12px Arial";
 ctx.fillStyle="#e5eee6";
 ctx.fillText(p.name,p.x,p.y-42);
}

function drawZombie(z,t){
 const pulse=Math.sin(t/120+z.x)*2;

 ctx.save();
 ctx.translate(z.x,z.y);

 ctx.shadowColor="#8aff55";
 ctx.shadowBlur=10;

 ctx.fillStyle="#60734c";
 ctx.beginPath();
 ctx.arc(0,0,17+pulse,0,Math.PI*2);
 ctx.fill();

 ctx.shadowBlur=0;

 ctx.fillStyle="#263629";
 ctx.beginPath();
 ctx.arc(-6,-3,3,0,Math.PI*2);
 ctx.arc(6,-3,3,0,Math.PI*2);
 ctx.fill();

 ctx.strokeStyle="#18251a";
 ctx.lineWidth=3;
 ctx.beginPath();
 ctx.moveTo(-6,7);
 ctx.lineTo(7,7);
 ctx.stroke();

 ctx.restore();

 ctx.fillStyle="#252c24";
 ctx.fillRect(z.x-17,z.y-27,34,4);

 ctx.fillStyle="#a5d36a";
 ctx.fillRect(z.x-17,z.y-27,34*Math.max(0,z.hp/(40+wave*8)),4);
}

function drawBullets(){
 bullets.forEach(b=>{
  ctx.save();
  ctx.fillStyle="#ffe5a0";
  ctx.shadowColor="#ffba45";
  ctx.shadowBlur=18;
  ctx.beginPath();
  ctx.arc(b.x,b.y,4,0,Math.PI*2);
  ctx.fill();
  ctx.restore();
 });
}

function updateParticles(dt){
 particles=particles.filter(p=>p.life>0);

 particles.forEach(p=>{
  p.x+=p.vx*dt;
  p.y+=p.vy*dt;
  p.vx*=.96;
  p.vy*=.96;
  p.life-=dt;

  ctx.globalAlpha=Math.max(0,p.life/p.max);
  ctx.fillStyle=p.color;
  ctx.beginPath();
  ctx.arc(p.x,p.y,p.size,0,Math.PI*2);
  ctx.fill();
 });

 ctx.globalAlpha=1;
}

function drawLighting(t){
 const w=innerWidth;
 const h=innerHeight;

 const gradient=ctx.createRadialGradient(
  camera.x+w/2,camera.y+h/2,80,
  camera.x+w/2,camera.y+h/2,550
 );

 gradient.addColorStop(0,"#00000000");
 gradient.addColorStop(.6,"#00000055");
 gradient.addColorStop(1,"#000000df");

 ctx.fillStyle=gradient;
 ctx.fillRect(camera.x,camera.y,w,h);

 const pulse=.5+.5*Math.sin(t/300);
 ctx.fillStyle=`rgba(90,5,12,${.025*pulse})`;
 ctx.fillRect(camera.x,camera.y,w,h);
}

function frame(t){
 const dt=Math.min((t-lastFrame)/1000,.05)||0;
 lastFrame=t;

 const me=players.find(p=>p.id===myId);

 if(me){
  const w=innerWidth;
  const h=innerHeight;

  camera.x=Math.max(0,Math.min(
   WORLD.w-w,
   me.x-w/2
  ));

  camera.y=Math.max(0,Math.min(
   WORLD.h-h,
   me.y-h/2
  ));
 }

 ctx.clearRect(0,0,innerWidth,innerHeight);

 ctx.save();
 ctx.translate(-camera.x,-camera.y);

 drawGround(t);
 drawBuildings();
 drawWalls();

 zombies.forEach(z=>drawZombie(z,t));
 bullets.forEach(()=>{});
 drawBullets();
 players.forEach(p=>drawPlayer(p,t));

 updateParticles(dt);
 drawLighting(t);

 ctx.restore();

 if(noticeTimer>0){
  noticeTimer-=dt;
  if(noticeTimer<=0){
   document.getElementById("notice").textContent="";
  }
 }

 requestAnimationFrame(frame);
}

requestAnimationFrame(frame);
