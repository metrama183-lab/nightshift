import * as T from './vendor/three/build/three.module.js'
import {motor} from './motors.js?v=repo1'
import {effects} from './fx.js?v=repo1'
import {itinerary,block} from './routes.mjs?v=repo1'
import {city} from './streets.js?v=repo1'
import {fleet} from './garage.mjs?v=repo1'
import {impact} from './ride.mjs?v=repo1'

const {sin,cos}=Math,smooth=T.MathUtils.smoothstep
function shadow(){
  const geo=new T.PlaneGeometry(3.42,6.4)
  const mat=new T.ShaderMaterial({
    transparent:true,depthWrite:false,
    vertexShader:`varying vec2 v;void main(){
      v=uv*2.-1.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
    }`,
    fragmentShader:`varying vec2 v;void main(){
      gl_FragColor=vec4(.006,.006,.009,.87*(1.-smoothstep(.3,.99,length(v*v))));
    }`
  })
  const mesh=new T.Mesh(geo,mat)
  mesh.rotation.x=-Math.PI/2
  mesh.position.y=.047
  return mesh
}

// Crumple the original vertices, not the previous frame's deformed mesh.
function damageModel(group,dents){
  const key=dents.map(n=>Math.round(n*50)).join(':')
  if(group.userData.shape===key)return
  group.userData.shape=key
  group.children.forEach(mesh=>{
    if(!mesh.userData.rest)return
    const original=mesh.userData.rest,attr=mesh.geometry.attributes.position
    for(let i=0;i<attr.count;i++){
      const x=original[i*3],y=original[i*3+1],z=original[i*3+2]
      const nose=dents[z<0?0:1]*smooth(Math.abs(z),.57,2.26)
      const side=dents[x>0?2:3]*smooth(Math.abs(x),.36,1.06)
      const fold=sin(z*17+x*3)*.08+sin(x*12+y*9)*.064
      attr.setXYZ(i,x*(1-side*.39)+nose*fold,y+nose*(fold+.21)+side*fold,z*(1-nose*.43))
    }
    attr.needsUpdate=true
    mesh.geometry.computeVertexNormals()
  })
  group.userData.plate.visible=dents[1]<.28
}
function car(env,color,style){
  const model=motor(env,color,style)
  model.userData.plate=model.children.at(-1)
  for(const mesh of model.children.slice(0,-1))mesh.userData.rest=mesh.geometry.attributes.position.array.slice()
  const hood=new T.Mesh(new T.BoxGeometry(1.54,.07,.97),new T.MeshPhongMaterial({color,specular:0x515865}))
  hood.visible=false
  model.userData.hood=hood
  model.add(hood,...model.userData.wheels)
  model.add(shadow())
  return model
}
function smoke(scene){
  const points=new Float32Array(36*3),geo=new T.BufferGeometry()
  geo.setAttribute('position',new T.BufferAttribute(points,3))
  const smoke=new T.Points(geo,new T.ShaderMaterial({
    depthWrite:false,transparent:true,
    vertexShader:`varying float alpha;void main(){
      vec4 p=modelViewMatrix*vec4(position,1.);
      gl_Position=projectionMatrix*p;
      gl_PointSize=clamp(700.*position.y/-p.z,3.,200.);
      alpha=.38*(1.-smoothstep(1.,5.,position.y));
    }`,
    fragmentShader:`varying float alpha;void main(){
      gl_FragColor=vec4(.037,.034,.036,alpha*(1.-smoothstep(.04,.50,length(gl_PointCoord-.5))));
    }`
  }))
  smoke.frustumCulled=false
  scene.add(smoke)
  return (player,body,t)=>{
    smoke.visible=body.damage>53
    if(!smoke.visible)return
    smoke.position.copy(player.position)
    smoke.rotation.copy(player.rotation)
    for(let i=0;i<36;i++){
      const f=(i/36+t*.55)%1
      points[i*3]=sin(i*21.5+t)*(.23+f*.81)
      points[i*3+1]=.82+f*4
      points[i*3+2]=-1.43+f*(1.34+body.speed*.33)
    }
    geo.attributes.position.needsUpdate=true
  }
}
function point(route,d,x=0,y=0){
  const p=route.pose(d)
  return new T.Vector3(p.x+cos(p.a)*x,p.y+y,p.z+sin(p.a)*x)
}
function slope(route,d){
  return Math.atan((route.pose(d+2).y-route.pose(d-2).y)/4)
}
function finishLine(){
  const group=new T.Group(),geo=new T.BoxGeometry()
  const part=(x,y,w,h,color)=>{
    const mesh=new T.Mesh(geo,new T.MeshBasicMaterial({color}))
    mesh.position.set(x,y,0)
    mesh.scale.set(w,h,.36)
    group.add(mesh)
  }
  for(const s of [-1,1])part(7.8*s,3, .25,6,0x222936)
  for(let i=0;i<32;i++)for(let j=0;j<2;j++)
    part((i-15.5)*.5,6+j*.5,.5,.5,(i+j)%2?0x121726:0xfff5e9)
  return group
}
function roadSigns(){
  const group=new T.Group(),canvas=document.createElement('canvas')
  canvas.width=1536;canvas.height=192
  const c=canvas.getContext('2d'),map=new T.CanvasTexture(canvas)
  map.colorSpace=T.SRGBColorSpace
  map.anisotropy=4
  const panel=new T.Mesh(new T.PlaneGeometry(14.8,1.85),new T.MeshBasicMaterial({map,transparent:true}))
  panel.position.y=6.34
  group.add(panel)
  const steel=new T.MeshPhongMaterial({color:0x798287})
  for(const s of [-1,1]){
    const post=new T.Mesh(new T.CylinderGeometry(.108,.14,7.2,10),steel)
    post.position.set(s*7.71,3.53,-.17)
    group.add(post)
  }
  const beam=new T.Mesh(new T.BoxGeometry(15.6,.21,.24),steel)
  beam.position.set(0,6.27,-.18);group.add(beam)
  let key=''
  group.update=route=>{
    const l=route.active
    const exits=route.exits(),id=exits.join('/')
    if(id!==key){
      key=id;c.clearRect(0,0,1536,192)
      exits.forEach((title,i)=>{
        const x=512*i
        c.fillStyle=i===1?'#114e83':'#00604d'
        c.beginPath();c.roundRect(x+6,6,500,180,14);c.fill()
        c.strokeStyle='white';c.lineWidth=6;c.stroke()
        c.textAlign='center';c.fillStyle='#fff';c.font='bold 54px system-ui'
        c.fillText(title,x+256,76,465)
        c.font='bold 82px system-ui';c.fillText(['←','↑','→'][i],x+256,156)
      })
      map.needsUpdate=true
    }
    group.position.copy(point(route,l.entry-7))
    group.rotation.y=-l.h*Math.PI/2
  }
  return group
}
function fireball(scene){
  const sparks=new T.Group()
  const sphere=new T.SphereGeometry(1,12,9)
  const fire=new T.MeshBasicMaterial({color:0xff5612,transparent:true,depthWrite:false,depthTest:false,blending:T.AdditiveBlending})
  const soot=new T.MeshBasicMaterial({color:0x29242a,transparent:true,depthWrite:false,depthTest:false})
  for(let i=0;i<46;i++){
    const ball=new T.Mesh(sphere,i%3?fire:soot)
    ball.userData.velocity=new T.Vector3(Math.sin(i*3.7),Math.cos(i*4.33)+.4,Math.sin(i*2.71)).multiplyScalar(.4+i%7*.2)
    sparks.add(ball)
  }
  scene.add(sparks)
  return (position,age,size)=>{
    sparks.visible=age>=0&&age<4.6
    if(!sparks.visible)return
    age=Math.max(.08,age)
    sparks.position.copy(position)
    fire.opacity=Math.max(0,1-age*.2)
    soot.opacity=Math.max(.12,.72-age*.12)
    for(const b of sparks.children){
      b.position.copy(b.userData.velocity).multiplyScalar(size*Math.sqrt(age)*2.1)
      b.position.y+=age*size*1.15
      b.scale.setScalar(size*(b.material===soot?.42+age*.55:1.25-age*.12))
    }
  }
}
export function coast(renderer,camera,showroom){
  const scene=new T.Scene(),turn={value:0}
  const update=city(scene)
  const render=effects(scene,camera,renderer,turn,update(itinerary(),32))
  const finish=finishLine(),signs=roadSigns()
  const garage=fleet.car.map(({color},i)=>car(scene.background,color,i?i+2:0))
  let player=garage[0]
  const exhaust=smoke(scene)
  const blast=fireball(scene)
  const traffic=[0x861820,0x95a4ac,0x373e48,0xffab32,0xfdf2de,0x287874]
    .map((color,i)=>car(scene.background,color,1+i%2))
  scene.add(...garage,finish,signs,...traffic)
  const airspace=new T.Group(),flight=itinerary()
  scene.add(airspace)
  function place(route,model,body){
    model.position.copy(point(route,body.d,body.x))
    model.rotation.set(slope(route,body.d),-route.pose(body.d).a-body.yaw,body.roll,'YXZ')
    damageModel(model,body.dents)
    for(const wheel of model.userData.wheels){
      const front=wheel.position.z<0,side=Math.sign(wheel.position.x)
      const hit=body.dents[front?0:1]
      const lateral=body.dents[side>0?2:3]
      wheel.children[0].rotation.x=-body.d/.372
      // Inside wheel turns further than the outside wheel (Ackermann steering).
      const tangent=Math.tan(body.steer)
      wheel.rotation.y=front?-Math.atan2(2.857*tangent,2.857-side*.955*tangent):0
      wheel.rotation.z=side*(hit*.59+lateral*.48)
      wheel.position.z=(front?-1.421:1.436)*(1-.34*hit)
      wheel.position.x=side*(.955-.25*lateral)
    }
    const hood=model.userData.hood
    hood.visible=body.dents[0]>.38
    if(hood.visible){
      hood.position.set(.05,.83+body.dents[0]*.36,-1.25)
      hood.rotation.set(.76*body.dents[0],.12,.08)
    }
    model.userData.tail.color.setRGB(body.braking?5:1.1,.003,.02)
  }
  const drive={normal:new T.Vector3()}
  return ({running,simulation,t,inside,air,vehicle=0,inspect=false})=>{
    for(const model of garage)model.visible=false
    player=garage[vehicle]
    if(inspect){
      place(simulation.route,player,simulation.player)
      showroom(player,'car')
      return
    }
    airspace.visible=!!air
    if(air){
      const {jet,gates,r}=air
      const {x,y,z,speed,track,pitch,roll}=r
      if(jet.parent!==airspace)airspace.add(jet,...gates)
      update(flight,r.distance,r)
      if(running&&r.phase==='normal'&&update.hit(r,4.8))impact(r,speed)
      if(r.phase!=='normal'){
        for(let i=0;i<12&&update.hit(r,2.2,false);i++){
          r.x-=sin(r.track)*2.2
          r.z+=cos(r.track)*2.2
        }
      }
      for(const mesh of [player,...traffic,finish,signs])mesh.visible=false
      exhaust(player,{damage:0},t)
      jet.visible=!inside&&(r.phase!=='blast'||r.age<.35)
      jet.position.set(r.x,r.y,r.z)
      blast(jet.position,r.phase==='blast'?r.age:r.phase==='falling'?Math.min(.9,r.age):-1,3.3)
      camera.clearViewOffset()
      const narrow=camera.aspect<1
      if(running){
        const back=inside?-1:r.phase==='normal'?12:28
        const height=inside?.96:r.phase==='normal'?3.9:22
        const tilt=r.phase==='normal'?pitch*.72:0
        camera.position.set(r.x-sin(track)*back,Math.max(r.phase==='normal'?3:26,r.y+height),r.z+cos(track)*back)
        if(r.phase!=='normal'){
          for(let i=0;i<18&&update.hit({x:camera.position.x,y:camera.position.y,z:camera.position.z},1.6,false);i++){
            camera.position.y+=2.6
            camera.position.x-=sin(track)*1.8
            camera.position.z+=cos(track)*1.8
          }
          camera.lookAt(r.x,r.y+2.4,r.z)
        }else{
          camera.lookAt(r.x+sin(track)*28,r.y+tilt*28-(inside?1.1:4.2),r.z-cos(track)*28)
        }
        camera.rotateZ(roll*(inside?.56:.095))
        camera.fov=(inside?69:61)+(narrow?18:0)
      }else{
        const r=narrow?16:11
        camera.position.set(r*.61,y+3.5,z+r*.84)
        camera.lookAt(0,y,z)
        camera.setViewOffset(innerWidth,innerHeight,narrow?0:-innerWidth*.2,innerHeight*(narrow?.12:-.065),innerWidth,innerHeight)
        camera.fov=47
      }
      camera.updateProjectionMatrix()
      render(jet,false,speed,t,{angle:track,braking:false,dark:0,normal:drive.normal.set(0,1,0),air:true})
      return
    }
    const {route,player:body,cars,impact:shake}=simulation
    const {d,x,speed}=body,p=route.pose(d)
    update(route,d)
    signs.visible=running&&!route.course&&route.active.entry<route.goal&&d<route.active.entry
    if(signs.visible)signs.update(route)
    player.visible=!inside
    turn.value=d
    finish.visible=running&&Number.isFinite(route.goal)&&(route.goal-d<240||d<55)
    if(finish.visible){
      finish.position.copy(point(route,route.goal))
      finish.rotation.y=-route.pose(route.goal).a
    }
    let rear=0
    traffic.forEach((model,i)=>{
      const gap=cars[i].d-d
      model.visible=running&&gap<226&&gap> -15
      if(model.visible)place(route,model,cars[i])
      if(gap<0&&gap> -15)rear=Math.max(rear,(1-smooth(Math.abs(x-cars[i].x),1,3))*smooth(gap,-15,-8))
    })
    place(route,player,body)
    blast(player.position,simulation.wreckTime,1.8)
    exhaust(player,body,t)
    const narrow=camera.aspect<1
    camera.clearViewOffset()
    if(running){
      camera.position.copy(point(route,d-(narrow?9.6:7.1),x*.92+shake*.12*sin(t*65),2.36+rear*2.4+shake*.09*sin(t*93)))
      camera.lookAt(point(route,d+6,x*.74,1.04))
      camera.fov=52+speed*.195+(narrow?10:0)
      if(inside){
        camera.position.copy(point(route,d+.28,x-.32,1.18+shake*.05*sin(t*90)))
        camera.lookAt(point(route,d+13,x-.32+body.yaw*6,.74))
        camera.rotateZ(body.roll*.5)
        camera.fov=narrow?87:73
      }else if(simulation.wreckTime>0){
        const turn=smooth(simulation.wreckTime,0,1.28)
        const angle=(body.dents[0]>body.dents[1]?2.44:.82)*turn
        const reach=narrow?9:6.45
        const offset=(x>0?-1:1)*Math.min(reach,5.9)*sin(angle)
        camera.position.copy(point(route,d-reach*cos(angle),x+offset,2.45+turn*.63))
        camera.lookAt(point(route,d+6*(1-turn),x,1))
        camera.fov=53
      }
    }else{
      const r=narrow?10.6:7,a=.79+.17*sin(t*.37)
      camera.position.copy(point(route,d-r*cos(a),r*sin(a),1.59))
      camera.lookAt(point(route,d,0,.76))
      camera.fov=42
      camera.setViewOffset(innerWidth,innerHeight,narrow?0:-innerWidth*.203,
        innerHeight*(narrow?.13:-.054),innerWidth,innerHeight)
    }
    camera.updateProjectionMatrix()
    drive.angle=p.a
    drive.braking=body.braking
    const grade=Math.tan(slope(route,d))
    drive.normal.set(-sin(p.a)*grade,1,cos(p.a)*grade).normalize()
    drive.dark=p.kind==='Underpass'?smooth(Math.min(p.s,block-p.s),86,106):0
    render(player,false,speed,t,drive)
  }
}
