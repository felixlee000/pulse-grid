const $=id=>document.getElementById(id), T=THREE,V=(...a)=>new T.Vector3(...a),pi=Math.PI,clamp=T.MathUtils.clamp
const renderer=new T.WebGLRenderer({canvas:$('view'),antialias:true}),scene=new T.Scene(),cam=new T.PerspectiveCamera(64,2,.025,110)
scene.background=new T.Color(0x02050b)
scene.fog=new T.FogExp2(0x040816,.051)
scene.add(cam,new T.HemisphereLight(0xe1efff,0x6c809d,1.65))
const sun=new T.DirectionalLight(0xfffaff,2.3)
sun.position.set(-4,7,3);scene.add(sun)
const grid=new T.GridHelper(120,120,0xffffff,0xffffff)
grid.material.transparent=true;grid.material.opacity=.46;scene.add(grid)
let stars=[]
for(let i=0;i<1300;i++) stars.push(Math.random()*80-40,Math.random()*30,Math.random()*80-40)
scene.add(new T.Points(new T.BufferGeometry().setAttribute('position',new T.Float32BufferAttribute(stars,3)),new T.PointsMaterial({color:0xb0dfff,size:.043,fog:false,transparent:true,opacity:.55})))
function group(parent=scene){let g=new T.Group;parent.add(g);return g}
const dark=0x142134,black=0x090e19,gray=0x53657d,white=0xc5e1ee,mint=0x32ffdb,red=0xff3658,gold=0xffb239
// Batch faceted parts into a single geometry per rigid assembly.
function build(parent,fn){
 let data=[[],[],[]],g=group(parent)
 function part(c,x,y,z,w,h,d,a=0,b=0,r=0,kind=0){
 let geo=(kind==1?new T.DodecahedronGeometry(.5):kind==2?new T.CylinderGeometry(.5,.5,1,8).toNonIndexed():new T.BoxGeometry().toNonIndexed())
 geo.scale(w,h,d).rotateX(a).rotateY(b).rotateZ(r).translate(x,y,z)
 let color=new T.Color(c);if([red,mint,gold].includes(c))color.multiplyScalar(2.4)
 data[0].push(...geo.attributes.position.array);data[1].push(...geo.attributes.normal.array)
 for(let i=0;i<geo.attributes.position.count;i++) data[2].push(...color.toArray())
 geo.dispose()
 }
 fn(part)
 let geo=new T.BufferGeometry()
 ;['position','normal','color'].forEach((n,i)=>geo.setAttribute(n,new T.Float32BufferAttribute(data[i],3)))
 g.add(new T.Mesh(geo,new T.MeshLambertMaterial({vertexColors:true,flatShading:true})))
 return g
}
build(scene,p=>{
 for(let i=0;i<100;i++){
 let a=i*pi/50,x=31*Math.sin(a),z=31*Math.cos(a),h=1+Math.random()**3*9
 p(0x263955,x,h/2,z,1.5,h,1.5)
 if(i%3==0)p(mint,x,h,z,1.55,.05,1.55)
 }
})
function robot(ranged){
 let c=ranged?gold:red
 return build(nullParent,p=>{
 if(ranged){
 p(dark,0,0,0,1.12,.91,.92,0,0,0,1)
 p(c,0,0,.37,.55,.52,.28,0,0,0,1)
 p(white,0,.28,.1,.72,.15,.55)
 for(let i of [-1,1]){
 p(gray,i*.56,0,0,.28,.66,.58,0,0,-i*.4)
 p(c,i*.72,.08,0,.12,.8,.55,0,0,-i*.4)
 p(c,i*.53,-.37,0,.17,.22,.18,0,0,0,2)
 }
 }else{
 p(black,0,0,0,.48,.76,.36)
 p(0xd82142,0,.12,0,.77,.53,.58,0,0,0,1)
 p(dark,0,.55,0,.47,.41,.44)
 p(red,0,.56,.232,.43,.09,.04)
 p(red,0,.13,.29,.19,.19,.04,0,0,.785)
 for(let i of [-1,1]){
 p(0xdc2541,i*.43,.21,0,.26,.28,.45,0,0,i*.18)
 p(gray,i*.48,-.07,.08,.19,.44,.21,-.5,0,i*.13)
 p(black,i*.51,-.24,.21,.23,.24,.28)
 p(red,i*.51,-.24,.36,.18,.04,.02)
 p(gray,i*.19,-.48,0,.22,.4,.25,i*.34)
 p(dark,i*.21,-.78,i*-.06,.26,.42,.33,-i*.24)
 p(red,i*.21,-.68,.12-i*.06,.2,.045,.035)
 }
 }
 })
}
const nullParent=new T.Group,models=[robot(false),robot(true)]
const gun=build(cam,p=>{
 p(dark,0,0,0,.165,.17,.51)
 p(white,0,.025,-.15,.193,.118,.32)
 p(black,0,.092,-.09,.125,.035,.45)
 p(gray,0,0,-.35,.14,.14,.15)
 p(black,0,.01,-.45,.1,.1,.11)
 p(dark,0,0,.19,.18,.19,.23)
 p(white,0,.058,.195,.19,.088,.22)
 p(black,0,.025,.31,.15,.123,.013)
 p(mint,0,.046,.32,.095,.014,.006)
 for(let i of [-1,1]){
 p(black,i*.056,.142,.065,.021,.088,.045,0,0,i*.13)
 p(mint,i*.056,.14,.09,.009,.042,.005)
 p(mint,i*.098,.038,-.105,.006,.012,.29)
 for(let j=0;j<4;j++)p(gray,i*.097,-.003,-.23+j*.047,.01,.044,.02,-.32)
 }
 p(gray,0,.187,.065,.126,.02,.045)
 p(black,0,-.135,-.065,.17,.17,.24,0,0,0,1)
 p(gray,-.045,-.215,.13,.17,.14,.44,.35,-.28)
 p(dark,0,-.145,.24,.185,.17,.21,.15)
})
function grenade(parent){return build(parent,p=>{
 p(dark,0,0,0,.19,.235,.19,0,0,0,1)
 p(mint,0,.045,0,.167,.012,.167,0,0,0,2)
 p(gray,0,.115,0,.083,.066,.08)
 p(white,.04,.153,0,.15,.018,.04)
 p(gray,.114,.092,0,.022,.14,.04,0,0,.21)
})}
let hand=grenade(cam)
build(hand,p=>{p(black,0,-.098,.04,.25,.2,.21,0,0,0,1)
 for(let j=0;j<3;j++)p(gray,.056,-.035-j*.038,.072,.115,.03,.054,0,.5,.1)
 p(dark,-.06,-.24,.14,.2,.31,.21,.42,0,-.32)})
let W,H,D,ctx=$('fx').getContext('2d')
function resize(){
 W=innerWidth;H=innerHeight;D=Math.min(devicePixelRatio,1.65)
 renderer.setPixelRatio(D);renderer.setSize(W,H,false)
 cam.aspect=W/H;cam.fov=W<H?85:64;cam.updateProjectionMatrix()
 $('fx').width=W*D;$('fx').height=H*D;ctx.setTransform(D,0,0,D,0,0)
}
resize();addEventListener('resize',resize)
function pose(){
 cam.position.copy(pos);cam.rotation.set(pitch,yaw,0,'YXZ');cam.updateMatrixWorld()
 let edge=Math.min(.46,.34*cam.aspect),bob=Math.sin(time*10)*walk*.012
 gun.position.set(edge,-.305+bob-.22*Math.sin(load/2.5*pi),-.81+kick*.056)
 gun.rotation.set(.065+kick*.125,-.27,-.52*Math.sin(load/2.5*pi))
 hand.position.set(-edge*.88,-.32+.12*(charge>=0)-bob,-.665);hand.rotation.z=-.3
 if(W<H){
 gun.scale.setScalar(.72);gun.position.set(edge*1.36,-.41+bob,-.84+kick*.04)
 hand.scale.setScalar(.78);hand.position.set(-edge*1.12,-.41+.16*(charge>=0)-bob,-.74)
 }else{gun.scale.setScalar(1);hand.scale.setScalar(1)}
 hand.visible=cd<=0
}
function project(v){
 let p=v.clone().project(cam)
 return {x:p.x*W/2,y:-p.y*H/2,ok:p.z<1&&p.z>0}
}
