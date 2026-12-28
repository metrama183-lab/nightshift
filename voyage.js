import * as T from './vendor/three/build/three.module.js'
import {channel,impact,islands,stepRide} from './ride.mjs?v=repo1'
import {harbour} from './streets.js?v=repo1'
import {craft} from './craft.js?v=repo1'
import {interior} from './interior.js?v=repo1'

const {sin,cos,hypot}=Math
const ui=id=>document.getElementById(id)
function navigation(r,terrain){
  const c=ui('map').getContext('2d')
  c.save()
  c.fillStyle=r.jet?'#101c2a':'#0c374a'
  c.fillRect(0,0,330,330)
  c.translate(165,196);c.scale(r.jet?.28:.67,r.jet?.28:.67);c.rotate(-r.track)
  c.translate(-r.x,-r.z)
  c.fillStyle='#354b4a';c.strokeStyle='#778e82';c.lineWidth=3
  for(const e of terrain){
    c.beginPath();c.ellipse(e.x,e.z,e.rx,e.rz,0,0,2*Math.PI);c.fill();c.stroke()
  }
  if(r.jet){
    c.strokeStyle='#495767';c.lineWidth=19
    const x=Math.round(r.x/320)*320,z=Math.round(r.z/320)*320
    c.beginPath()
    for(let i=-3;i<=3;i++){
      c.moveTo(x+i*320,z-960);c.lineTo(x+i*320,z+960)
      c.moveTo(x-960,z+i*320);c.lineTo(x+960,z+i*320)
    }
    c.stroke()
  }
  if(!r.free){
    c.beginPath();c.moveTo(r.x,r.z)
    for(const target of r.targets.slice(r.index))c.lineTo(target.x,target.z)
    c.lineWidth=r.jet?11:6;c.strokeStyle='#55edff';c.stroke()
    c.fillStyle='#dfff53'
    for(const {x,z} of r.targets.slice(r.index)){
      c.beginPath();c.arc(x,z,r.jet?25:11,0,Math.PI*2);c.fill()
    }
  }
  c.restore()
  c.fillStyle='#ff354a';c.strokeStyle='white';c.lineWidth=4
  c.beginPath();c.moveTo(165,171);c.lineTo(180,212);c.lineTo(150,212);c.closePath();c.fill();c.stroke()
  ui('district').textContent=r.jet?`ALT ${Math.round(r.y)} M`:'LAGOON'
  const target=r.targets[r.index]
  ui('turn').textContent=!r.free&&target?`${Math.round(hypot(target.x-r.x,target.z-r.z))} M`:''
}

export function voyages(scene,camera,highway,render){
  const shore=harbour(scene)
  const boats=[0xffb32b,0x326dde,0xee2c5e,0x8747ee].map(c=>craft(scene,false,c,1))
  const gates=Array.from({length:3},(_,i)=>new T.Mesh(new T.TorusGeometry(36,.81,8,64),
    new T.MeshBasicMaterial({color:i?0x39eaff:0xddff55})))
  const buoys=Array.from({length:6},(_,i)=>{
    const group=new T.Group()
    const color=i%2?0x29ffac:0xff3720
    group.add(new T.Mesh(new T.ConeGeometry(1,4,16),new T.MeshPhongMaterial({color})))
    const lamp=new T.Mesh(new T.SphereGeometry(.32,12,8),new T.MeshBasicMaterial({color}))
    lamp.position.y=2;group.add(lamp);scene.add(group);return group
  })
  return (r,player,running,firstPerson,dt,t,input)=>{
    const terrain=r.jet?[]:islands(r.x,r.z)
    if(running)stepRide(r,dt,input,terrain)
    const {jet,x,y,z,speed,heading,track,roll,pitch,phase}=r
    const inside=running&&firstPerson&&phase==='normal'
    interior(jet?'jet':'boat',inside,{speed,altitude:y,boost:r.boost,slide:-roll*29})
    player.rotation.set(pitch,-heading,roll,'YXZ')
    player.position.set(x,y,z)
    player.visible=!inside
    if(jet){
      gates.forEach((gate,i)=>{
        const goal=r.targets[r.index+i]
        gate.visible=running&&!r.free&&!!goal
        if(goal){
          gate.position.set(goal.x,goal.y,goal.z)
          gate.rotation.y=Math.atan2(x-goal.x,z-goal.z)
        }
      })
      highway({running,inside,t,air:{jet:player,gates,r}})
    }else{
      shore(terrain)
      buoys.forEach((buoy,i)=>{
        const goal=r.targets[r.index+Math.floor(i/2)]
        buoy.visible=running&&!r.free&&!!goal
        if(goal)buoy.position.set(goal.x+(i%2?22:-22),1+.15*sin(t*3+i),goal.z)
      })
      boats.forEach((other,i)=>{
        const row=Math.round(-z/190)
        const n=row+((i-row)%4+4)%4-1
        other.visible=running
        other.position.set(channel(n)+14*(i%2?1:-1),.08*sin(t+i),-n*190+22*sin(t*.33+i))
        other.rotation.y=.22*sin(t*.4+i)
        if(running&&hypot(x-other.position.x,z-other.position.z)<4.1){
          impact(r,speed)
          r.speed*=.78
        }
      })
      camera.clearViewOffset()
      const narrow=camera.aspect<1
      if(running){
        const back=inside?-.32:phase==='sinking'?12:9.55
        camera.position.set(x-sin(track)*back,(inside?1.77:3.08)+Math.max(-.2,y),z+cos(track)*back)
        const look=phase==='sinking'?1:17
        camera.lookAt(x+sin(heading)*look,phase==='sinking'?0:1+pitch*4,z-cos(heading)*look)
        camera.rotateZ(roll*(inside?.34:.08))
        camera.fov=(inside?73:53+speed*.26)+(narrow?15:0)
      }else{
        const a=.85+.16*sin(t*.4),rad=narrow?13:8.3
        camera.position.set(rad*sin(a),3.12,rad*cos(a))
        camera.lookAt(0,.7,0)
        camera.fov=47
        camera.setViewOffset(innerWidth,innerHeight,narrow?0:-innerWidth*.2,innerHeight*(narrow?.12:-.065),innerWidth,innerHeight)
      }
      camera.updateProjectionMatrix()
      render(player,true,speed,t,{angle:track})
    }
    if(running){
      navigation(r,terrain)
      ui('notice').textContent=phase==='sinking'?'SINKING':phase==='falling'?'ENGINE LOST':phase==='blast'?'EXPLOSION':r.hit>0?'IMPACT':''
      ui('notice').classList.toggle('hit',r.hit>0||phase!=='normal')
      ui('speed').textContent=Math.round(speed*3.6)
      ui('distance').textContent=r.free?`${(r.distance/1000).toFixed(2)} KM`:`${r.index} / ${r.targets.length}`
      ui('health').textContent=`${jet?'AIRFRAME':'HULL'} ${Math.ceil(100-r.damage)}%`
      ui('health').classList.toggle('critical',r.damage>=60)
      ui('gear').textContent=''
      ui('rev').style.width=`${r.boost*100}%`
    }
  }
}
