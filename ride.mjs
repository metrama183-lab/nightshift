const {sin,cos,atan2,hypot,abs}=Math
const clamp=(v,lo,hi)=>Math.min(hi,Math.max(lo,v))
const damp=(v,to,k,h)=>v+(to-v)*(1-Math.exp(-k*h))
const delta=a=>atan2(sin(a),cos(a))
export function channel(row){
  return 54*sin(row*.94)+28*sin(row*.57)
}
export function islands(x,z){
  const out=[]
  const row=Math.round(-z/190),col=Math.round(x/190)
  for(let i=row-2;i<=row+2;i++)for(let j=col-3;j<=col+3;j++){
    const key=`${i}:${j}`,port=abs(i)<=1&&(j===0||j===-1)
    out.push({key,i,j,x:(j+.5)*190+channel(i),z:-190*i,
      rx:port?67:55+14*cos(j*11+i*4),rz:72+7*sin(i*18+j*7),port})
  }
  return out
}
export function newRide(jet,free,power){
  const targets=Array.from({length:jet?17:13},(_,i)=>{
    const n=i+1,turn=n*(jet?.83:1.17)
    return jet?{x:310*sin(turn)-150*sin(n*1.41)+70*sin(n*.37),z:-228*n+46*sin(n*1.6),y:132+26*sin(n*.73)}:
      {x:channel(n)+34*sin(n*1.35)+16*sin(n*2.1),z:-176*n-22*cos(n*.9),y:0}
  })
  return {jet,free,power,targets,index:0,x:0,z:0,y:jet?138:0,heading:0,track:0,
    roll:0,pitch:0,rudder:0,speed:jet?65:0,boost:1,distance:0,damage:0,
    phase:'normal',age:0,hit:0,safe:{x:0,z:0,heading:0},limit:jet?86:115}
}
export function impact(r,force){
  if(r.phase!=='normal'||r.hit>0)return
  r.damage=clamp(r.damage+force**2*(r.jet?.12:.18),0,100)
  r.hit=.75
  if(r.damage>=100){
    r.phase=r.jet?'falling':'sinking'
    r.age=0
  }
}
function bank(r,island){
  const dx=r.x-island.x,dz=r.z-island.z,w=island.rx+2.2,h=island.rz+2.2
  const dist=hypot(dx/w,dz/h)
  if(dist>=1||!dist)return
  r.x=island.x+dx/dist;r.z=island.z+dz/dist
  const normal=atan2(dx/(w*w),-dz/(h*h)),incidence=cos(r.track-normal)
  if(incidence>=0)return
  impact(r,-incidence*r.speed)
  r.speed*=.57
  r.track=normal+Math.sign(sin(r.track-normal)||1)*1.14
  r.heading=r.track
}
function recover(r){
  Object.assign(r,r.safe,{damage:0,phase:'normal',age:0,pitch:0,roll:0,rudder:0,
    speed:r.jet?54:6,y:r.jet?141:0,track:r.safe.heading,hit:1})
}
export function stepRide(r,dt,input,terrain=[]){
  const count=Math.max(1,Math.ceil(dt*90)),h=dt/count
  const {gas,brake,steer,boost}=input
  for(let i=0;i<count;i++){
    r.age+=h
    r.hit=Math.max(0,r.hit-h)
    if(r.phase!=='normal'){
      if(r.phase==='falling'){
        r.roll+=3.4*h;r.pitch-=1.7*h
        r.speed=Math.max(8,r.speed-18*h)
        r.x+=sin(r.track)*r.speed*h;r.z-=cos(r.track)*r.speed*h
        r.y=Math.max(1,r.y-h*(14+r.age*52))
        if(r.age>1.15||r.y<=1.2){r.phase='blast';r.age=0;r.speed=0}
      }else if(r.phase==='sinking'){
        r.y=-.48*r.age*r.age;r.pitch=-r.age*.33;r.roll=r.age*.31;r.speed*=1-h*3
        if(r.age>3)recover(r)
      }else if(r.age>4.4)recover(r)
      continue
    }
    const target=r.targets[r.index]
    const assist=!r.free&&target?clamp(delta(atan2(target.x-r.x,r.z-target.z)-r.heading)*1.95,-.61,.61):0
    r.rudder=damp(r.rudder,steer||assist,r.jet?3.6:4.4,h)
    const turbo=boost&&r.boost>.01
    r.boost=clamp(r.boost+h*(boost?-.29:.13),0,1)
    const power=r.power*(1-r.damage*.003)
    if(r.jet){
      r.roll=damp(r.roll,-r.rudder*1.05,3.1,h)
      const climb=gas-brake
      r.pitch=damp(r.pitch,climb*.49,2.6,h)
      r.speed=damp(r.speed,(turbo?95:64)*power-14*sin(r.pitch),.86,h)
      r.heading-=sin(r.roll)*h*36/r.speed
      r.track+=delta(r.heading-r.track)*h*6
      r.y=Math.min(255,r.y+sin(r.pitch)*r.speed*h)
      if(r.y<=1.8)impact(r,r.speed)
    }else{
      const throttle=brake?-14:turbo?11:gas?7.4:0
      const drag=.0059*r.speed*r.speed+.022*r.speed+abs(r.rudder)*r.speed*.048
      r.speed=Math.max(0,r.speed+(throttle*power-drag)*h)
      r.heading+=r.rudder*Math.min(1,r.speed*.17)*1.18*h
      r.track+=delta(r.heading-r.track)*h*(4.8-r.speed*.055)
      r.roll=damp(r.roll,-r.rudder*r.speed*.009,3.9,h)
      r.pitch=damp(r.pitch,.039*sin(r.age*3.2)+.04*(gas-brake)+.046*sin(r.speed*.08),4,h)
      r.y=.085*sin(r.age*2.4+r.z*.14)+.034*cos(r.x*.52)+r.speed*.002
    }
    const ds=r.speed*h*cos(r.pitch)
    r.x+=sin(r.track)*ds;r.z-=cos(r.track)*ds
    r.distance+=ds
    if(!r.jet)for(const island of terrain)bank(r,island)
    if(!r.free&&target&&hypot(r.x-target.x,r.z-target.z,r.jet?r.y-target.y:0)<(r.jet?37:22)){
      r.index++
      r.safe={x:r.x,z:r.z,heading:r.heading}
    }
    if(r.free&&r.phase==='normal'&&!r.hit&&hypot(r.safe.x-r.x,r.safe.z-r.z)>100)
      r.safe={x:r.x,z:r.z,heading:r.heading}
  }
}
