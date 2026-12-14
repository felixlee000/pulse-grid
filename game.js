const keys=['move','fire','bomb','reload'],base=[[.135,.755],[.865,.755],[.127,.346],[.873,.346]]
let cfg={layout:structuredClone(base),assist:75,sense:60,fine:32,gyro:35,size:15,color:'#62ffdb',zones:false,box:true,shot:40,hit:60,cook:42,blast:100,hurt:70,lock:22}
try{Object.assign(cfg,JSON.parse(localStorage.pulse3||'{}'))}catch{}
function save(){try{localStorage.pulse3=JSON.stringify(cfg)}catch{}}
function layout(){
 keys.forEach((k,i)=>{
 let el=$(k),[x,y]=cfg.layout[i],w=el.offsetWidth/2,h=el.offsetHeight/2
 el.style.left=clamp(W*x,w,W-w)+'px';el.style.top=clamp(H*y,h,H-h)+'px'
 })
}
layout();addEventListener('resize',layout)
let pos=V(0,1.55,0),yaw=0,pitch=-.07,walk=0,hp=1000,time=0,load=0,cd=0,charge=-1,kick=0,ammo=25,shots=0,hits=0,kills=0,lastDamage=-9,nextWave=5,nextShot=0,nextBuzz=0,hitAt=-1,notice='',until=0
let enemies=[],balls=[],effects=[],logs=[],touches=new Map,down={},playing=false,paused=false,editing=false,end=false,gyro=false,tab='controls',audio
function say(s,d=1){notice=s;until=performance.now()+d*1000}
function tone(freq,d=.08,vol=.05,type='triangle'){
 if(!audio)return
 let o=audio.createOscillator(),g=audio.createGain(),t=audio.currentTime
 o.type=type;o.frequency.value=freq;o.frequency.exponentialRampToValueAtTime(freq*.23,t+d)
 g.gain.value=vol;g.gain.exponentialRampToValueAtTime(.0001,t+d)
 o.connect(g).connect(audio.destination);o.start();o.stop(t+d)
}
const tapSwitch=(()=>{
 let input=document.createElement('input')
 if(navigator.vibrate||!('switch' in input)||!navigator.maxTouchPoints)return null
 input.type='checkbox';input.setAttribute('switch','');input.tabIndex=-1
 let label=document.createElement('label')
 label.setAttribute('aria-hidden','true')
 label.style.cssText='position:fixed;top:0;left:0;opacity:0;pointer-events:none;width:1px;height:1px;overflow:hidden'
 label.append(input);document.body.append(label)
 return label
})()
let lastTap=-500
function pulse(k,x=W/2,y=H/2,light=false){
 let strength=cfg[k]/100
 if(!strength)return
 let ms=Math.round(({shot:43,hit:68,cook:light?22:92,blast:235,hurt:140,lock:32})[k]*strength)
 try{
 if(tapSwitch&&!light&&performance.now()-lastTap>85){
 lastTap=performance.now();tapSwitch.click()
 }else navigator.vibrate?.(k=='blast'||k=='hit'?[ms,18,Math.round(ms*.6)]:ms)
 }catch{}
 if(k!='hurt')effects.push({k,x,y,t:time,strength:strength*(light?.4:1)})
}
function spawn(type,x,z){
 let m=models[type].clone()
 m.position.set(x,type?1.84:1,z);scene.add(m)
 enemies.push({m,type,h:5,attack:time+1,flash:0})
}
function startScene(){
 spawn(0,0,-8);spawn(0,-4.3,-6.7);spawn(1,5.6,-8.6);spawn(1,-3.9,-13);spawn(0,4.6,-13)
}
startScene()
function damage(n){
 hp=Math.max(0,hp-n);lastDamage=time;pulse('hurt');tone(125,.25,.13)
}
function strike(e,n){
 e.h-=n;e.flash=.09
 if(e.h<=0){
 effects.push({k:'burst',v:e.m.position.clone(),t:time})
 scene.remove(e.m);enemies.splice(enemies.indexOf(e),1);kills++
 }
}
function lock(k){
 let el=$(k),r=el.getBoundingClientRect()
 el.animate([{transform:'translate(-50%,-50%)'},{transform:'translate(-59%,-50%)',background:'#ff345d'},{transform:'translate(-42%,-50%)'},{transform:'translate(-50%,-50%)'}],260)
 pulse('lock',r.x+r.width/2,r.y+r.height/2);tone(240)
}
function reload(){
 if(load||ammo==25){lock('reload');if(!load)say('弹匣已满');return}
 load=2.5;tone(440,.24)
}
let reticle={x:0,y:0}
function trackAim(dt){
 let q=cfg.assist?aimTarget():null
 let scale=q?cfg.assist*.38/(1+2*q.d/Math.hypot(boxW(),boxH())):19
 let blend=1-Math.exp(-dt*scale)
 reticle.x=clamp(reticle.x+((q?.x||0)-reticle.x)*blend,-boxW(),boxW())
 reticle.y=clamp(reticle.y+((q?.y||0)-reticle.y)*blend,-boxH(),boxH())
}
function aimTarget(){
 let min=Infinity,target
 for(let e of enemies){
 let {x,y,ok}=project(e.m.position),d=Math.hypot(x-reticle.x,y-reticle.y)
 if(ok&&Math.abs(x)<boxW()&&Math.abs(y)<boxH()&&d<min){target={x,y,d};min=d}
 }
 return target
}
function shoot(){
 if(load||!ammo)return
 pose();ammo--;shots++;nextShot=time+.12;kick=1;tone(215,.115,.12,'sawtooth');pulse('shot',W*.86,H*.78)
 let ray=new T.Raycaster();ray.setFromCamera({x:2*reticle.x/W,y:-2*reticle.y/H},cam)
 let obj=ray.intersectObjects(enemies.map(e=>e.m),true)[0]?.object
 if(obj){
 let e=enemies.find(e=>e.m===obj.parent)
 strike(e,1);hits++;hitAt=time;pulse('hit');tone(1350,.12)
 }
 if(!ammo)reload()
}
function path(t,p=pos,angle=yaw,tilt=pitch,c=charge){
 let s=4+Math.min(2.4,c)*4.8
 return p.clone().add(V(-.32,-.22,-.6).applyAxisAngle(V(0,1,0),angle)).add(V(-Math.sin(angle)*s*t*Math.cos(tilt),(.35+Math.sin(tilt))*s*t+2*t-4.9*t*t,-Math.cos(angle)*s*t*Math.cos(tilt)))
}
function toss(){
 let m=hand.clone();m.remove(m.children[1]);scene.add(m)
 balls.push({m,p:pos.clone(),angle:yaw,tilt:pitch,c:charge,t:0})
 charge=-1;cd=4;tone(530)
}
function explode(v){
 let p=project(v)
 pulse('blast',p.ok?clamp(W/2+p.x,0,W):W/2,p.ok?clamp(H/2+p.y,0,H):H/2)
 tone(95,.62,.28,'sawtooth')
 for(let e of [...enemies])if(Math.hypot(e.m.position.x-v.x,e.m.position.z-v.z)<=5)strike(e,5)
}
const bullet=new T.Mesh(new T.IcosahedronGeometry(.115),new T.MeshBasicMaterial({color:gold}))
function stick(k){return [...touches.values()].find(a=>a.k==k)}
function update(dt){
 time+=dt;kick=Math.max(0,kick-dt*10);cd=Math.max(0,cd-dt)
 if(load){load=Math.max(0,load-dt);if(!load){ammo=25;tone(690)}}
 if(time-lastDamage>=2.5)hp=Math.min(1000,hp+10*dt)
 let a=stick('move'),x=(a?.dx||0)/($('move').offsetWidth*.32)+(down.d||0)-(down.a||0),z=(a?.dy||0)/($('move').offsetWidth*.32)+(down.s||0)-(down.w||0)
 walk=Math.min(1,Math.hypot(x,z))
 pos.add(V(x,0,z).applyAxisAngle(V(0,1,0),yaw).normalize().multiplyScalar(4.6*walk*dt))
 grid.position.set(Math.round(pos.x),0,Math.round(pos.z))
 yaw+=((down.arrowleft||0)-(down.arrowright||0))*dt*2
 pitch=clamp(pitch+((down.arrowup||0)-(down.arrowdown||0))*dt,-1.22,1.22)
 pose()
 trackAim(dt)
 if((stick('fire')||down[' '])&&time>=nextShot)shoot()
 if(charge>=0){
 charge+=dt
 if(time>=nextBuzz){pulse('cook',W*.125,H*.35);tone(920);nextBuzz=time+.11+.62*(1-charge/5)}
 else if(Math.floor(time*12)!=Math.floor((time-dt)*12)&&nextBuzz-time>.09)pulse('cook',W*.125,H*.35,true)
 if(charge>=5){charge=-1;cd=4;explode(pos);damage(270)}
 }
 let tier=Math.floor(time/18)
 if(time>=nextWave){
 nextWave=time+4.3-tier*.48
 for(let i=0;i<2+Math.floor(tier/2)&&enemies.length<26;i++){
 let a=yaw+(Math.random()-.5)*(1.95+tier*.32),r=10+Math.random()*6
 spawn(Math.random()<.27?1:0,pos.x-Math.sin(a)*r,pos.z-Math.cos(a)*r)
 }
 }
 for(let e of enemies){
 let m=e.m,v=pos.clone().sub(m.position);v.y=0;let dist=v.length()
 m.lookAt(pos.x,m.position.y,pos.z)
 if(e.type)m.position.y=1.85+Math.sin(time*3+m.position.x)*.17
 if(dist>(e.type?10:1.12))m.position.addScaledVector(v.normalize(),dt*(e.type?1:1.05+tier*.19))
 if((e.type||dist<=1.12)&&time>=e.attack){
 e.attack=time+1
 if(!e.type)damage(34+tier*4)
 else{
 let b=bullet.clone();b.position.copy(m.position);scene.add(b)
 balls.push({m:b,vel:pos.clone().sub(b.position).normalize().multiplyScalar(6.5),t:0})
 }
 }
 e.flash=Math.max(0,e.flash-dt);m.scale.setScalar(1+e.flash)
 }
 for(let b of [...balls]){
 let v=b.m.position;b.t+=dt
 if(b.vel){
 v.addScaledVector(b.vel,dt)
 if(v.distanceTo(pos)<.56)damage(16+tier*3)
 else if(b.t<6)continue
 }else{
 if(!b.landed){
 v.copy(path(b.t,b.p,b.angle,b.tilt,b.c))
 if(v.y<.1){v.y=.1;b.landed=true}
 }
 if(b.c+b.t<5)continue
 explode(v)
 }
 scene.remove(b.m);balls.splice(balls.indexOf(b),1)
 }
 if(hp<=0||time>=90){end=true;openMenu()}
}
const boxW=()=>Math.min(.099*W,.21*H),boxH=()=>Math.min(.06*H,.075*W)
function draw(){
 pose();renderer.render(scene,cam)
 let c=ctx;c.clearRect(0,0,W,H)
 function line(x,y,u,v,color,w=2){c.strokeStyle=color;c.lineWidth=w;c.beginPath();c.moveTo(x,y);c.lineTo(u,v);c.stroke()}
 function corners(x,y,w,h,l,color){
 for(let i of [-1,1])for(let j of [-1,1]){
 line(x+i*w,y+j*h,x+i*(w-l),y+j*h,color)
 line(x+i*w,y+j*h,x+i*w,y+j*(h-l),color)
 }}
 c.save();c.translate(W/2,H/2)
 for(let e of enemies){
 let v=e.m.position,p=project(v),{x,y}=project(v.clone().add(V(0,e.type?.72:1,0))),color=e.type?'#ffbb49':'#ff4364'
 if(p.ok&&Math.abs(x)<W/2&&Math.abs(y)<H/2){
 let w=clamp(H*.45/v.distanceTo(pos),16,42)
 for(let i=0;i<5;i++){c.fillStyle=i<e.h?color:'#392c3a';c.fillRect(x-w/2+i*w/5,y,w/5-1,3)}
 }else{
 let a=Math.atan2(pos.x-v.x,pos.z-v.z)-yaw
 c.save();c.rotate(-a);c.fillStyle=color;c.beginPath();c.moveTo(0,-H*.26);c.lineTo(-5,-H*.26+8);c.lineTo(5,-H*.26+8);c.fill();c.restore()
 }
 }
 if(charge>=0){
 let last
 for(let t=0;t<5-charge;t+=.024){
 let v=path(t),p=project(v)
 if(last&&p.ok&&last.ok)line(last.x,last.y,p.x,p.y,'#ff234a',3)
 if(v.y<=0){if(p.ok){c.beginPath();c.ellipse(p.x,p.y,21,7,0,0,pi*2);c.stroke()}break}
 last=p
 }}
 if(cfg.zones||editing){
 c.strokeStyle='#60ff9c';c.lineWidth=2;c.strokeRect(-W*.26,-H*.28,.52*W,.56*H)
 for(let k of ['bomb','reload']){let r=$(k).getBoundingClientRect();c.strokeStyle='#ff4560';c.strokeRect(r.x-W/2,r.y-H/2,r.width,r.height)}
 }
 if(cfg.box)corners(0,0,boxW(),boxH(),10,aimTarget()?'#65ffdfbb':'#ffffff62')
 c.translate(reticle.x,reticle.y)
 let s=cfg.size
 c.shadowColor='#001016';c.shadowBlur=3
 for(let i of [-1,1]){
 line(0,i*5,0,i*s,cfg.color);line(i*5,0,i*s,0,cfg.color)
 if(time-hitAt<.14)for(let j of [-1,1])line(i*8,j*8,i*15,j*15,'white')
 }
 c.fillStyle='white';c.fillRect(-1.5,-1.5,3,3)
 c.restore()
 effects=effects.filter(e=>time-e.t<.45)
 for(let e of effects){
 let t=(time-e.t)/.45
 c.save();c.globalAlpha=(1-t)*(e.strength||1)
 if(e.v){
 let p=project(e.v)
 if(p.ok)for(let i=0;i<18;i++){
 c.fillStyle=i%2?'#ff3056':'#ffb94a';c.fillRect(W/2+p.x+Math.cos(i*4)*t*78,H/2+p.y+Math.sin(i*4)*t*64+40*t*t,6,6)
 }
 }else{
 let blast=e.k=='blast',r=10+t*(blast||e.k=='hit'?W*.78:H*.26)
 c.beginPath();c.arc(e.x,e.y,r,0,2*pi);c.strokeStyle=blast?'#ff7631':'#65ffdc';c.lineWidth=blast?28:3;c.stroke()
 if(blast){c.fillStyle='#ff9a3455';c.fill()}
 }
 c.restore()
 }
 let hurt=time-lastDamage,heal=hurt>=2.5&&hp<1000
 $('shade').style.boxShadow=hurt<1?'inset 0 0 13vmin rgba(255,0,40,'+(.65+.3*Math.cos(hurt*17))+')':heal?'inset 0 0 10vmin #36ff8277':'none'
 if(heal){
 c.save();c.shadowBlur=12;c.shadowColor=c.fillStyle='#60ff95';c.font='bold 24px Arial'
 for(let i=0;i<10;i++)c.fillText('+',i%2?W-26:9,(H*(i+.6)/10-time*34+4000*H)%H)
 c.restore()
 }
 $('health').value=Math.ceil(hp);$('life').style.clipPath='inset(0 '+(100-hp/10)+'% 0 0)'
 $('kills').value=String(kills).padStart(2,'0');$('num').value=ammo;$('num').style.color=ammo<=5?'#ff536d':'white'
 let sec=Math.max(0,Math.ceil(90-time));$('clock').textContent='0'+Math.floor(sec/60)+':'+String(sec%60).padStart(2,'0')
 for(let [k,t,d] of [['reload',load,2.5],['bomb',charge>=0?5-charge:cd,charge>=0?5:4]]){
 let el=$(k).querySelector('b');el.textContent=t>0?t.toFixed(1)+'s':'';el.style.setProperty('--p',(1-t/d)*100+'%')
 }
 let msg=performance.now()<until?notice:!playing?(W<H?'建议横屏 · 触碰开始':'移动或开火开始 · 生存 90 秒'):charge>=0?'松手投掷 · 滑出取消':''
 $('hint').hidden=!msg||editing;$('hint').textContent=msg
}
let prev=performance.now()
function frame(now){
 let delta=Math.min(.25,(now-prev)/1000);prev=now
 if(!paused&&playing)while(delta>0&&!paused){let dt=Math.min(delta,.025);update(dt);delta-=dt}
 if(!paused&&!playing){pose();trackAim(delta)}
 if(!paused||editing)draw()
 requestAnimationFrame(frame)
}
requestAnimationFrame(frame)
