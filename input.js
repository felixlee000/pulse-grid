function inside(k,x,y){
 let r=$(k).getBoundingClientRect(),u=(x-r.x)/r.width-.5,v=(y-r.y)/r.height-.5
 return keys.indexOf(k)<2?Math.hypot(u,v)<=.5:Math.max(Math.abs(u),Math.abs(v))<=.5
}
function init(){
 playing=true
 try{audio??=new AudioContext();if(audio.state=='suspended')audio.resume()}catch{}
}
function resetInput(){
 touches.clear();down={};charge=-1
 for(let id of ['move','fire'])$(id).firstElementChild.style.transform=''
}
let stage=$('stage'),blocked=false
stage.oncontextmenu=e=>e.preventDefault()
stage.onpointerdown=e=>{
 if(e.target.closest('button')){
 if(e.target.closest('#gear'))blocked=!!(stick('move')||stick('fire'))
 return
 }
 if((paused&&!editing)||e.button!==0)return
 let x=e.clientX,y=e.clientY,k=keys.find(k=>inside(k,x,y))||((x>=W*.24&&x<=W*.76&&y>=H*.22&&y<=H*.78)?'look':'miss')
 if(k!='look'&&stick(k))return
 let a={k,x,y,dx:0,dy:0,t:performance.now(),pts:[[x/W,y/H]],far:0}
 touches.set(e.pointerId,a);stage.setPointerCapture(e.pointerId)
 if(editing||k=='miss')return
 init()
 if(k=='fire'){if(load)lock('reload');else shoot()}
 if(k=='bomb'){
 if(cd){lock(k);a.cancel=true}
 else{charge=0;nextBuzz=time+.72;until=0;pulse('cook',x,y);tone(920)}
 }
}
stage.onpointermove=e=>{
 let a=touches.get(e.pointerId);if(!a)return
 let {clientX:x,clientY:y}=e,k=a.k
 if(editing){
 let i=keys.indexOf(k)
 if(i>=0){cfg.layout[i]=[clamp(x/W,0,1),clamp(y/H,0,1)];layout()}
 return
 }
 let u=x-a.x,v=y-a.y
 if(k=='look'||k=='fire'){
 let speed=(k=='look'?cfg.sense*.083:cfg.fine*.035)/W
 yaw-=(u-a.dx)*speed;pitch=clamp(pitch-(v-a.dy)*speed,-1.22,1.22)
 }
 if(k=='move'||k=='fire'){
 let scale=Math.min(1,$(k).offsetWidth*.27/Math.hypot(u,v))
 $(k).firstElementChild.style.transform='translate('+u*scale+'px,'+v*scale+'px)'
 }
 if(k=='bomb'&&!a.cancel&&!inside(k,x,y)){charge=-1;a.cancel=true;say('已取消投掷')}
 a.dx=u;a.dy=v;a.far=Math.max(a.far,Math.hypot(u,v))
 let p=a.pts.at(-1)
 if(Math.hypot(x-p[0]*W,y-p[1]*H)>8&&a.pts.length<160)a.pts.push([x/W,y/H])
}
stage.onpointercancel=stage.onpointerup=e=>{
 let a=touches.get(e.pointerId);if(!a)return
 touches.delete(e.pointerId)
 if(editing){save();return}
 let k=a.k
 if(k=='move'||k=='fire')$(k).firstElementChild.style.transform=''
 let valid=e.type=='pointerup'&&inside(k,e.clientX,e.clientY)
 if(k=='bomb'&&charge>=0){if(valid&&!a.cancel)toss();else charge=-1}
 if(k=='reload'&&valid)reload()
 if(e.type=='pointerup'){
 logs.push({k,pts:a.pts,type:a.far>10?2:performance.now()-a.t>=320?1:0})
 if(logs.length>3000)logs.shift()
 }
}
$('gear').onclick=()=>{if(!blocked&&!editing&&!stick('move')&&!stick('fire'))openMenu()}
$('full').onclick=$('screen').onclick=async()=>{
 try{
 if(document.fullscreenElement)await document.exitFullscreen()
 else{await document.documentElement.requestFullscreen();try{await screen.orientation.lock('landscape')}catch{}}
 }catch{if(paused)alert('该浏览器不支持网页全屏，可尝试添加到主屏幕。');else say('浏览器未提供全屏功能')}
}
onkeydown=e=>{
 if(paused||e.repeat)return
 let k=e.key.toLowerCase()
 if(k=='escape'){openMenu();return}
 if(!['w','a','s','d',' ','r','g','arrowup','arrowdown','arrowleft','arrowright'].includes(k))return
 init();down[k]=1
 if(k=='r')reload()
 if(k=='g'&&!cd&&charge<0){charge=0;nextBuzz=time}
 if(k==' ')shoot()
}
onkeyup=e=>{let k=e.key.toLowerCase();delete down[k];if(k=='g'&&charge>=0)toss()}
onblur=()=>{if(playing&&!paused)openMenu()}
document.onvisibilitychange=()=>{if(document.hidden&&!paused&&playing)openMenu()}
const rad=pi/180
let lastMotion=0,lastMoving=0,lastSample=0,lastRotation=null,lastAngle=null,lastDisplay=0,source='',motionMessage=''
function angle(){
 let deg=screen.orientation?.angle??window.orientation??0
 if(W>H&&deg%180===0&&navigator.maxTouchPoints&&/iPhone|iPod/.test(navigator.userAgent))deg=window.orientation||90
 return deg*rad
}
function resetBaseline(){
 lastRotation=null;lastMotion=lastMoving=0;lastAngle=null
 reticle.x=reticle.y=0
}
addEventListener('orientationchange',resetBaseline)
screen.orientation?.addEventListener?.('change',resetBaseline)
$('recenter').onclick=()=>{
 if(editing)return
 resetBaseline();yaw=0;pitch=-.07
 say(gyro?'已按当前握姿复位':'视角已复位 · 体感未开启')
}
function motionUI(){
 if(!$('motion'))return
 $('motion').textContent=gyro?'关闭陀螺仪':'开启陀螺仪'
 $('motionInfo').textContent=motionMessage
}
function rotateView(dx,dy,name){
 if(cfg.swapAxes)[dx,dy]=[dy,dx]
 if(cfg.flipX)dx=-dx
 if(cfg.flipY)dy=-dy
 let now=performance.now()
 lastSample=now
 if(source!==name||now-lastDisplay>130){
 source=name;lastDisplay=now
 motionMessage=name+'已连接 · 水平 '+(dx/rad).toFixed(2)+'°　垂直 '+(dy/rad).toFixed(2)+'° / 帧'
 motionUI()
 }
 if(paused||document.hidden)return
 let gain=cfg.gyro/35
 yaw+=dx*gain;pitch=clamp(pitch+dy*gain,-1.22,1.22)
}
function motionData(e){
 let r=e.rotationRate
 if(!gyro||!r||lastMoving&&performance.now()-lastMoving<300)return
 let apple=/iPhone|iPad|iPod/.test(navigator.userAgent)||navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1
 let [x,y]=apple&&Number.isFinite(r.alpha)?[r.alpha,r.beta]:[r.beta,r.gamma]
 if(![x,y].every(Number.isFinite))return
 let now=performance.now(),dt=lastMotion?(now-lastMotion)/1000:0
 lastMotion=now
 if(dt<=0||dt>.15)return
 let a=angle(),u=y*Math.cos(a)+x*Math.sin(a),v=x*Math.cos(a)-y*Math.sin(a)
 rotateView(Math.abs(u)>.18?u*rad*dt:0,Math.abs(v)>.18?v*rad*dt:0,'陀螺仪')
}
function orientationData(e){
 if(!gyro||![e.beta,e.gamma].every(Number.isFinite))return
 let a=angle(),q=new T.Quaternion().setFromEuler(new T.Euler(e.beta*rad,(e.alpha||0)*rad,-e.gamma*rad,'YXZ'))
 q.multiply(new T.Quaternion().setFromAxisAngle(V(1,0,0),-pi/2))
 q.multiply(new T.Quaternion().setFromAxisAngle(V(0,0,1),-a))
 let old=lastRotation
 lastRotation=q
 if(!old||a!==lastAngle){lastAngle=a;return}
 lastMoving=performance.now()
 let delta=new T.Euler().setFromQuaternion(old.invert().multiply(q),'YXZ')
 if(Math.abs(delta.y)+Math.abs(delta.x)<.5)rotateView(delta.y,delta.x,'姿态传感器')
}
function stopMotion(){
 gyro=false;lastMoving=lastMotion=lastSample=0;lastRotation=null;source=''
 removeEventListener('devicemotion',motionData)
 removeEventListener('deviceorientation',orientationData)
 motionMessage='';motionUI()
}
async function enableMotion(){
 if(gyro)return stopMotion()
 let btn=$('motion')
 btn.disabled=true
 try{
 if(!window.isSecureContext)throw Error('请用 HTTPS 打开游戏。')
 let apis=[window.DeviceMotionEvent,window.DeviceOrientationEvent].filter(Boolean)
 if(!apis.length)throw Error('浏览器未提供运动传感器接口，请在 Safari 中打开。')
 let api=apis.find(x=>typeof x.requestPermission==='function')
 if(api&&await api.requestPermission()!=='granted')throw Error('运动与方向权限被拒绝。请在 Safari 中允许本站访问运动与方向后重试。')
 gyro=true;motionMessage='请转动手机，正在等待传感器数据…'
 lastSample=performance.now()
 addEventListener('devicemotion',motionData)
 addEventListener('deviceorientation',orientationData)
 }catch(err){motionMessage=err.name==='NotAllowedError'?'授权未完成，请用 Safari 直接打开网页，再点击开启。':err.message}
 finally{btn.disabled=false;motionUI()}
}
setInterval(()=>{
 if(gyro&&performance.now()-lastSample>3000){
 source='';motionMessage='暂未收到数据，仍在监听。请用 Safari 直接打开，检查运动与方向权限并转动手机。';motionUI()
 }
},1000)
function percent(a,b){return b?(100*a/b).toFixed(1)+'%':'—'}
function openMenu(){
 paused=true;resetInput();$('menu').hidden=false
 $('title').textContent=end?(hp?'生存挑战完成':'防线失守'):'PULSE GRID  /  设置'
 $('resume').textContent=end?'再来一局':'返回游戏'
 $('stats').textContent='生存 '+Math.min(90,time).toFixed(1)+' s　击破 '+kills+'　命中 '+hits+' / '+shots+'　射击命中率 '+percent(hits,shots)
 panel(tab)
}
function resume(){
 paused=editing=false;$('menu').hidden=$('edit').hidden=true;prev=performance.now();draw()
}
$('resume').onclick=()=>end?restart():resume()
function restart(){
 for(let o of [...enemies,...balls])scene.remove(o.m)
 enemies=[];balls=[];effects=[];pos.set(0,1.55,0);grid.position.set(0,0,0)
 hp=1000;ammo=25;time=yaw=walk=load=cd=kick=shots=hits=kills=nextShot=until=0
 lastDamage=-9;nextWave=5;hitAt=charge=-1;pitch=-.07;end=playing=false
 resetBaseline();startScene();resume()
}
$('restart').onclick=restart
for(let t of ['controls','vibrate','analysis'])$(t).onclick=()=>panel(t)
function panel(t){
 tab=t
 for(let id of ['controls','vibrate','analysis'])$(id).classList.toggle('lit',id==t)
 let box=$('panel');box.innerHTML=''
 function slider(k,label,max=100){
 let l=document.createElement('label')
 l.innerHTML=label+'<span><input type="range" min="0" max="'+max+'" value="'+cfg[k]+'"> <output>'+cfg[k]+'</output></span>'
 let el=l.querySelector('input')
 el.oninput=()=>{cfg[k]=+el.value;l.querySelector('output').value=el.value;save()}
 if(t=='vibrate')el.onchange=()=>pulse(k)
 box.append(l)
 }
 if(t=='controls'){
 box.innerHTML='<p>左摇杆移动，右摇杆点射或按住连射，拖动微调。屏幕中央拖动转向。手雷按住蓄力，滑出取消，5 秒后原地爆炸。红色近战，橙色远程。<br>键盘支持 WASD、方向键、空格、G 投掷、R 换弹。</p><nav><button id="motion"></button><button id="zones"></button><button id="box"></button><input aria-label="准心颜色" id="color" type="color"></nav>'
 for(let [k,n] of [['zones','触控区'],['box','吸附框']]){
 let update=()=>$(k).textContent=n+(cfg[k]?' · 开':' · 关')
 $(k).onclick=()=>{cfg[k]=!cfg[k];save();update()};update()
 }
 $('color').value=cfg.color;$('color').oninput=e=>{cfg.color=e.target.value;save()}
 $('motion').parentElement.insertAdjacentHTML('afterend','<p id="motionInfo" class="lit"></p>')
 $('motion').onclick=enableMotion;motionUI()
 $('motionInfo').insertAdjacentHTML('afterend','<nav id="axes"></nav>')
 for(let [key,label] of [['swapAxes','交换横纵轴'],['flipX','水平反向'],['flipY','垂直反向']]){
 let btn=document.createElement('button')
 let refresh=()=>{btn.classList.toggle('lit',!!cfg[key]);btn.textContent=label+(cfg[key]?' · 开':' · 关')}
 btn.onclick=()=>{cfg[key]=!cfg[key];resetBaseline();save();refresh()}
 $('axes').append(btn);refresh()
 }
 slider('gyro','体感灵敏度');slider('sense','大幅转向');slider('fine','开火微调');slider('assist','吸附力度');slider('size','准心长度',32)
 }else if(t=='vibrate'){
 box.innerHTML='<p>'+(navigator.vibrate?'设备提供震动接口，以脉冲时长模拟力度。':tapSwitch?'iOS 轻触反馈（实验）。直接点按时尝试系统开关触感，无法调节真实力度或保证自动连震。滑块控制画面波纹，设为 0 关闭对应反馈。':'浏览器未提供震动，保留视觉提示。')+'</p><button id="testTap">测试反馈</button>'
 $('testTap').onclick=()=>{pulse('shot');$('testTap').animate([{background:'#21dcb6'},{background:'#14242e'}],350)}
 for(let [k,n] of Object.entries({shot:'开火',hit:'命中',cook:'蓄力与倒计时',blast:'爆炸',hurt:'受伤',lock:'冷却锁定'}))slider(k,n)
 }else{
 box.innerHTML='<nav><button id="manual">拖动布局</button><button id="smart">智能调整</button><button id="default">恢复默认</button></nav><p id="report"></p><canvas id="map"></canvas><nav><button id="png">导出 PNG</button><button id="clear">清空采样</button></nav><p>统计本页最近 3000 次手势。有效落点率为起点位于按钮或视角区的比例，包含冷却点击。智能调整使用每个按键至少 3 次操作的起点中位数，回放估算原按键覆盖率。布局自动保存在本机。</p>'
 $('manual').onclick=()=>{editing=true;$('menu').hidden=true;$('edit').hidden=false}
 $('default').onclick=()=>{cfg.layout=structuredClone(base);save();layout();heat()}
 $('smart').onclick=smart
 $('clear').onclick=()=>{logs=[];heat()}
 $('png').onclick=()=>{let a=document.createElement('a');a.href=$('map').toDataURL();a.download='pulse-grid-'+Date.now()+'.png';a.click()}
 heat()
 }
}
$('done').onclick=()=>{editing=false;$('edit').hidden=true;save();openMenu()}
function smart(){
 let samples=logs.filter(a=>keys.includes(a.k)),score=()=>samples.filter(a=>inside(a.k,a.pts[0][0]*W,a.pts[0][1]*H)).length,before=score(),count=0
 keys.forEach((k,i)=>{
 let pts=samples.filter(a=>a.k==k).map(a=>a.pts[0])
 if(pts.length<3)return
 let old=cfg.layout[i],n=score()
 cfg.layout[i]=old.map((v,j)=>v+clamp(pts.map(p=>p[j]).sort((a,b)=>a-b)[pts.length>>1]-v,-.06,.06)*.75)
 layout()
 let r=$(k).getBoundingClientRect()
 if(score()<n||[...keys,'gear','full','recenter'].some(id=>{
 if(id==k)return false
 let b=$(id).getBoundingClientRect()
 return b.left<r.right&&b.right>r.left&&b.top<r.bottom&&b.bottom>r.top
 })){cfg.layout[i]=old;layout()}else count++
 })
 save();heat()
 $('report').textContent+=count?'　已调整 '+count+' 个按键，历史覆盖率 '+percent(before,samples.length)+' → '+percent(score(),samples.length):'　样本不足或没有合适的新位置'
}
function heat(){
 let map=$('map'),c=map.getContext('2d'),w=map.width=1200,h=Math.round(w*H/W)
 map.height=h+86
 c.fillStyle='#050c15';c.fillRect(0,0,w,h+86)
 c.strokeStyle='#506779';c.lineWidth=3;c.strokeRect(.24*w,.22*h,.52*w,.56*h)
 keys.forEach((k,i)=>{
 let r=$(k).getBoundingClientRect(),s=w/W
 c.beginPath()
 if(i<2)c.arc((r.left+r.width/2)*s,(r.top+r.height/2)*s,r.width*s/2,0,2*pi)
 else c.rect(r.x*s,r.y*s,r.width*s,r.height*s)
 c.stroke()
 })
 let colors=['#39ffde','#ffad36','#cf74ff']
 for(let a of logs)for(let [u,v] of a.pts){
 let x=u*w,y=v*h,g=c.createRadialGradient(x,y,0,x,y,31)
 g.addColorStop(0,colors[a.type]+'ad');g.addColorStop(1,colors[a.type]+'00')
 c.fillStyle=g;c.fillRect(x-31,y-31,62,62)
 }
 c.font='bold 26px sans-serif'
 ;['点按','长按','拖动'].forEach((n,i)=>{c.fillStyle=colors[i];c.fillText('● '+n+' '+logs.filter(a=>a.type==i).length,30+i*200,h+53)})
 let msg='采样 '+logs.length+' 次　有效落点率 '+percent(logs.filter(a=>a.k!='miss').length,logs.length)
 $('report').textContent=msg;c.fillStyle='white';c.fillText(msg,680,h+53)
}
addEventListener('resize',()=>{if($('map'))heat()})
