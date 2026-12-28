import * as T from './vendor/three/build/three.module.js'
import {block,edge,elevation,radius} from './routes.mjs?v=repo1'

const loader=new T.TextureLoader()
const cube=new T.BoxGeometry(),plane=new T.PlaneGeometry()
const concrete=0xa09994,metal=0x383d43,light=0xffecb6
function random(seed){
  let n=seed
  return ()=>((n=(Math.imul(n,1664525)+1013904223)>>>0)/4294967296)
}
function image(w,h,draw){
  const canvas=document.createElement('canvas')
  canvas.width=w;canvas.height=h
  draw(canvas.getContext('2d'))
  const map=new T.CanvasTexture(canvas)
  map.colorSpace=T.SRGBColorSpace
  map.anisotropy=4
  return map
}
function material(name,repeat=1){
  const map=loader.load(`./materials/${name}-Diffuse.webp`)
  map.colorSpace=T.SRGBColorSpace
  map.wrapS=map.wrapT=T.RepeatWrapping
  map.repeat.set(repeat,repeat)
  map.anisotropy=4
  return new T.MeshLambertMaterial({map})
}
const lit=new T.MeshLambertMaterial(),glow=new T.MeshBasicMaterial()
const pavement=material('concrete_pavement_02',4),panels=material('concrete_panels',2)
const walls=[material('brick_wall_006',3),material('blue_plaster_weathered',2),panels]
const signs=['CAFFÈ   LUNA','OFFICINA  27','FIORI','MERCATO','FORNO','CINEMA  •  EST','FARMACIA','PORTO   HOTEL']
const shops=signs.map((name,i)=>new T.MeshBasicMaterial({map:image(512,160,c=>{
  const r=random(15+i)
  c.fillStyle='#111821';c.fillRect(0,0,512,160)
  for(let x=0;x<512;x+=64){
    const g=c.createLinearGradient(0,40,0,160)
    g.addColorStop(0,i%3?'#ffcf8f':'#abcbcf');g.addColorStop(1,'#232631')
    c.fillStyle=g;c.fillRect(x+3,39,58,110)
    for(let y=80;y<144&&i!==5&&i!==7;y+=25){
      for(let j=5;j<57;j+=6){
        c.fillStyle=['#5b402d','#604743','#b98155','#403830'][Math.floor(r()*4)]
        c.fillRect(x+j,y,5,-(3+r()*16))
      }
      c.fillStyle='#544332';c.fillRect(x+3,y,58,4)
    }
    c.fillStyle='#e3f2ff32';c.fillRect(x+4,40,14,102)
    if(i===5||i===7){
      c.fillStyle='#251d21';c.fillRect(x+4,50,54,83)
      c.fillStyle=i===5?'#ca6e42':'#986b48';c.fillRect(x+11,59,40,57)
      c.fillStyle='#fff1d2';c.fillRect(x+16,69,30,7)
    }
  }
  c.fillStyle='#141921';c.fillRect(207,40,98,119)
  c.fillStyle='#684a39';c.fillRect(214,47,84,107)
  c.fillStyle='#28282a';c.fillRect(219,50,74,77)
  c.fillStyle='#dcc9a3';c.fillRect(279,91,4,28)
  c.fillStyle=['#441719','#101820','#765d3d','#153832'][i%4];c.fillRect(0,0,512,43)
  c.fillStyle='#ffebc6';c.textAlign='center';c.font='bold 29px system-ui';c.fillText(name,256,32)
})}))
const glass=Array.from({length:4},(_,i)=>new T.MeshBasicMaterial({map:image(512,128,c=>{
  const rand=random(i+8)
  c.fillStyle='#161922';c.fillRect(0,0,512,128)
  for(let x=0;x<512;x+=64){
    const g=c.createLinearGradient(x,0,x+18,128)
    g.addColorStop(0,rand()<.24?'#ffdb9a':'#8a8082');g.addColorStop(1,'#162637')
    c.fillStyle=g;c.fillRect(x+2,4,60,120)
    c.fillStyle='#07182d88';c.fillRect(x+2,4,60,rand()*85)
    c.fillStyle='#e5eff733';c.fillRect(x+6,8,3,111)
    c.fillStyle='#14191e';c.fillRect(x,85,64,5)
  }
})}))
const tower=new T.MeshLambertMaterial({map:image(384,768,c=>{
  const rand=random(1236)
  c.fillStyle='#263345';c.fillRect(0,0,384,768)
  for(let y=0;y<768;y+=24)for(let x=0;x<384;x+=24){
    c.fillStyle=rand()<.15?'#ffdfaf':rand()<.3?'#4e5871':'#617181'
    c.fillRect(x+2,y+2,21,17)
    c.fillStyle='#0f151c88';c.fillRect(x+2,y+2,21,12*rand())
    c.fillStyle='#a4a6af';c.fillRect(x,y,24,2)
  }
})})
const foliage=new T.MeshLambertMaterial({side:T.DoubleSide,alphaTest:.4,map:image(256,256,c=>{
  const rand=random(456)
  c.strokeStyle='#403330';c.lineWidth=9;c.beginPath();c.moveTo(128,256);c.lineTo(123,65);c.stroke()
  for(let j=0;j<44;j++){
    const a=rand()*Math.PI*2,d=rand()**.45
    const x=128+Math.cos(a)*d*94,y=102+Math.sin(a)*d*76
    c.lineWidth=2;c.beginPath();c.moveTo(125,164);c.lineTo(x,y);c.stroke()
    for(let k=0;k<190;k++){
      const u=x+rand()*45-22,v=y+rand()*42-21
      c.fillStyle=`hsl(${74+rand()*32},32%,${12+(200-v)*.1+rand()*21}%)`
      c.fillRect(u,v,4,4)
    }
  }
})})

// All props on a block share instanced geometry and are retired together.
function builder(){
  const batches=new Map(),obj=new T.Object3D()
  function add(mat,geo,p,scale,color,rotation){
    obj.position.set(...p)
    obj.scale.set(...scale)
    obj.rotation.set(...rotation)
    obj.updateMatrix()
    if(!batches.has(mat))batches.set(mat,new Map())
    const byShape=batches.get(mat)
    if(!byShape.has(geo))byShape.set(geo,[])
    byShape.get(geo).push([obj.matrix.clone(),new T.Color(color)])
  }
  const box=(x,y,s,w,h,l,color,mat=lit,tilt=0)=>add(mat,cube,[x,y,-s],[w,h,l],color,[tilt,0,0])
  const face=(x,y,s,w,h,side,mat,color=0xffffff)=>add(mat,plane,[x,y,-s],[w,h,1],color,[0,-side*Math.PI/2,0])
  function finish(){
    const group=new T.Group()
    for(const [mat,byShape] of batches)for(const [geo,items] of byShape){
      const mesh=new T.InstancedMesh(geo,mat,items.length)
      items.forEach(([m,c],i)=>{mesh.setMatrixAt(i,m);mesh.setColorAt(i,c)})
      group.add(mesh)
    }
    return group
  }
  return {box,face,finish}
}
function buildings(b,kind,rand){
  const {box,face}=b
  const homes=kind==='Terraces',market=kind==='Market',tall=kind==='Downtown'
  for(const side of [-1,1]){
    for(let i=0;i<16;i++){
      const s=40+i*16
      const floors=homes?2+Math.floor(rand()*2):market?3+Math.floor(rand()*4):tall?7+Math.floor(rand()*14):4
      const h=3.25*floors+3.9,x=12+rand()*1.3,mat=walls[Math.floor(rand()*3)]
      const color=[0xffefe0,0xdbd3c7,0xced8e0,0xffd4bc][Math.floor(rand()*4)]
      box(side*(x+6),h/2-.3,s,12,h+.6,15.9,color,mat)
      box(side*(x+6),h+.12,s,12.66,.37,16,concrete)
      box(side*(x+7),h+.99,s,5,1.6,4,metal)
      if(tall){
        box(side*(x+8),h+4.3,s,.12,8,.12,metal)
        box(side*(x+8),h+8.36,s,.26,.27,.26,0xff3c23,glow)
      }
      const shop=!homes&&kind!=='Foundry'&&(!tall||rand()>.3)
      if(shop){
        face(side*(x-.04),1.96,s,14.7,3.5,side,shops[Math.floor(rand()*shops.length)])
        if(market){
          const awning=[0x8c2927,0x34493a,0x182641,0xad713b][i%4]
          box(side*(x-.77),2.91,s,1.62,.15,14.7,awning)
          box(side*(x-1.55),2.74,s,.1,.38,14.7,awning)
        }
      }else{
        face(side*(x-.05),1.52,s,2,2.92,side,glass[2],0x837363)
        for(const o of [-4,4])face(side*(x-.04),1.9,s+o,4.4,1.8,side,glass[i%4])
      }
      for(let j=0;j<floors;j++){
        const y=5.32+j*3.25
        if(tall)face(side*(x-.048),y,s,15.4,2.63,side,glass[(i+j)%4])
        else{
          for(const o of [-5,0,5]){
            face(side*(x-.04),y,s+o,3.18,1.94,side,glass[(i+j)%4])
            box(side*(x-.14),y-.99,s+o,.36,.16,3.5,concrete)
          }
          if((i+j)%3===1){
            box(side*(x-.61),y-1.28,s,1.32,.19,10,concrete)
            for(const k of [0,.42,.84])box(side*(x-1.26),y-1.21+k,s,.06,.062,10,metal)
            for(let k=-5;k<=5;k+=2)box(side*(x-1.26),y-.78,s+k,.06,.94,.06,metal)
          }
        }
      }
      if(kind==='Foundry'){
        box(side*(x-.1),1.94,s,.18,3.8,7,metal)
        for(let k=1;k<13;k++)box(side*(x-.2),k*.29,s,.05,.046,6.92,0x909399)
        if(i%4===0){
          box(side*20,13,s,2,30,2,0x7c412a)
          for(let k=0;k<3;k++)box(side*20,23+k*2,s,2.02,1,2.02,0xd1c9b0)
        }
      }else if(i%(market?4:2)===0){
        const size=5+rand()*3
        face(side*9.6,size/2,s,size,size,side*.65,foliage)
        face(side*9.6,size/2,s,size,size,-side*.35,foliage)
      }
      if(i%2===0){
        box(side*8.87,3.54,s+6,.115,7,.115,metal)
        box(side*7.77,7,s+6,2.33,.108,.17,metal)
        box(side*6.65,6.92,s+6,.94,.12,.35,light,glow)
      }
    }
  }
}
function bridge(b,canal){
  const {box}=b
  for(const side of [-1,1]){
    const x=side*8.66
    for(const s of [58,242]){
      box(x,11,s,1.46,40,1.76,canal?metal:0x994230)
      if(side>0)for(const y of [14,26,29])box(0,y,s,18,1.32,1.74,canal?metal:0x994230)
      box(x,31.3,s,.38,.6,.38,0xff3412,glow)
    }
    const cable=s=>s<58?1+s*.48:s>242?29-(s-242)*.48:8+21*((s-150)/92)**2
    for(let s=2;s<294;s+=4){
      const h=cable(s),delta=cable(s+4)-h
      box(x,h+delta/2,s+2,.245,.25,Math.hypot(delta,4)+.06,metal,lit,Math.atan(delta/4))
      box(x,h/2,s,.067,h,.067,metal)
      box(x,h,s,.16,.16,.16,light,glow)
    }
  }
}
function street(e){
  const b=builder(),{box}=b
  const tunnel=e.kind==='Underpass',over=['Harbour Bridge','Canal'].includes(e.kind)
  const y=s=>elevation(e.kind,s)
  if(over)bridge(b,e.kind==='Canal')
  else if(!tunnel)buildings(b,e.kind,random(e.seed))
  for(let start=radius;start<block-radius;start+=4){
    const s=start+2,mid=(y(start)+y(start+4))/2
    const tilt=Math.atan((y(start+4)-y(start))/4)
    const span=(x,h,w,t,color,mat=lit)=>box(x,mid+h,s,w,t,4.1/Math.cos(tilt),color,mat,tilt)
    const inside=tunnel&&s>=100&&s<=220
    if(inside)span(0,6.6,19,1,0xa39d93,panels)
    for(const side of [-1,1]){
      if(tunnel||over){
        span(side*7.95,.36,.56,.79,concrete,panels)
        span(side*7.63,.53,.1,.087,light,glow)
        if(over){
          span(side*7.96,1.29,.13,.12,metal)
          box(side*7.96,mid+1,s,.1,.62,.1,metal)
        }else{
          const depth=.85-mid
          span(side*8.64,depth*.5-.24,1.58,depth+.48,0x938d8a,panels)
          if(!inside)continue
          span(side*7.79,1.7,.17,.29,0x954220)
          for(const level of [4.58,4.93])span(side*7.66,level,.25,.23,metal)
          if(inside){
            span(side*5.6,5.85,.38,.28,metal)
            box(side*5.6,mid+5.67,s,.29,.09,3.2,light,glow,tilt)
            if(start%12===2)span(side*7.78,3,.39,5.9,0x524d45)
          }
        }
      }else{
        span(side*10.47,-.06,5.55,.5,0xbab6b2,pavement)
        span(side*7.86,.13,.35,.23,0xccc7b9)
      }
    }
  }
  if(tunnel)for(const s of [98,222]){
    box(0,2.12,s,48,8.7,3.8,0xc6bfb7,panels)
    box(0,-2.12,s,16,.23,4,light,glow)
    for(const side of [-1,1])box(side*15.7,-3.6,s,15.6,10,4,0xc6bfb7,panels)
  }
  const group=b.finish()
  group.position.set(e.x*block,0,e.z*block)
  group.rotation.y=e.vertical?0:-Math.PI/2
  return group
}
function crossing(x,z){
  const b=builder()
  const rand=random(edge(x,z,0).seed)
  for(const sx of [-1,1])for(const sz of [-1,1]){
    b.box(sx*21,-.08,sz*21,22,.49,22,0xccc7b9,pavement)
    b.box(sx*94,-6,sz*94,132,11.8,132,0x525c5e)
    for(let i=0;i<11;i++){
      const tx=sx*(45+i%4*31),ts=sz*(45+Math.floor(i/4)*41)
      const h=i===0?13+rand()*14:18+rand()**2*91
      const tint=rand()>.5?0xb9c3d2:0xfed9b6
      b.box(tx,h/2-.2,ts,24,h+1,26,tint,tower)
      b.box(tx,h+1.4,ts,18,2.4,20,metal)
      b.box(tx,h+3.6,ts,9,2,11,concrete)
      if(h>50){
        b.box(tx,h+8,ts,.21,12,.21,metal)
        b.box(tx,h+14,ts,.55,.53,.55,0xff2927,glow)
      }
    }
    b.box(sx*11,2.38,sz*11,.15,4.76,.15,metal)
    b.box(sx*11,4.29,sz*11,.64,1.51,.64,0x12171c)
    b.box(sx*11,3.87,sz*11,.67,.22,.67,0x17ff91,glow)
  }
  const group=b.finish()
  group.position.set(x*block,0,z*block)
  return group
}

export function city(scene){
  const cache=new Map()
  const road=new T.BufferGeometry()
  let active=''
  function update(route,d,air){
    const p=air||route.pose(d)
    const x=Math.round(p.x/block),z=Math.round(p.z/block)
    const key=route.course?`${route.course}:${Math.floor(d/block)}`:x+':'+z
    function cull(){
      if(route.course)return
      for(const g of cache.values()){
        const dx=Math.abs(p.x-g.position.x),dz=Math.abs(p.z-g.position.z)
        if(g.userData.edge){
          const {vertical}=g.userData.edge
          const across=vertical?dx:dz,along=vertical?g.position.z-p.z:p.x-g.position.x
          g.visible=across<246&&along> -202&&along<block+202
        }else g.visible=dx<356&&dz<356
      }
    }
    if(key===active){cull();return road}
    active=key
    const visible=new Set(),points=[],uv=[],indices=[]
    function add(key,create){
      if(visible.has(key))return false
      visible.add(key)
      if(!cache.has(key)){
        const group=create()
        cache.set(key,group);scene.add(group)
      }
      return true
    }
    if(route.course){
      const count=route.list.length
      for(let j=-1;j<=1;j++){
        const i=(count+Math.floor(d/block)+j)%count
        const section=route.list[i]
        add(`${route.course}:${i}`,()=>{
          const group=street(section.road)
          group.position.set(0,0,0);group.rotation.y=0
          const m=new T.Matrix4(),rotation=new T.Matrix4()
          for(const mesh of group.children){
            for(let k=0;k<mesh.count;k++){
              mesh.getMatrixAt(k,m)
              const x=m.elements[12],y=m.elements[13],s=section.start-m.elements[14]
              const q=route.pose(s),factor=1-x*route.curvature(s)
              m.setPosition(0,0,0).premultiply(rotation.makeScale(1,1,Math.max(.45,factor)))
              m.premultiply(rotation.makeRotationY(-q.a))
              m.setPosition(q.x+Math.cos(q.a)*x,y,q.z+Math.sin(q.a)*x)
              mesh.setMatrixAt(k,m)
            }
          }
          return group
        })
        for(let s=0;s<=block;s+=2){
          const a=points.length/3,q=route.pose(section.start+s)
          for(const side of [-8,8]){
            points.push(q.x+side*Math.cos(q.a),q.y,q.z+side*Math.sin(q.a))
            uv.push(side,s)
          }
          if(s)indices.push(a-2,a-1,a,a-1,a+1,a)
        }
      }
    }else for(const [i,j] of [[x,z],[x+1,z],[x-1,z],[x,z+1],[x,z-1]]){
      add(`node:${i}:${j}`,()=>crossing(i,j))
      const n=points.length/3
      for(const u of [-radius,radius])for(const v of [-radius,radius]){
        points.push(i*block+v,0,j*block-u);uv.push(v,1000+u)
      }
      indices.push(n,n+1,n+2,n+1,n+3,n+2)
      for(let h=0;h<4;h++){
        const e=edge(i,j,h)
        if(!add(e.key,()=>{
          const group=street(e)
          group.userData.edge=e
          return group
        }))continue
        for(let s=radius;s<=block-radius;s+=4){
          const a=points.length/3
          for(const side of [-8,8]){
            points.push(e.x*block+(e.vertical?side:s),elevation(e.kind,s),e.z*block+(e.vertical?-s:side))
            uv.push(side,s)
          }
          if(s>radius)indices.push(a-2,a-1,a,a-1,a+1,a)
        }
      }
    }
    for(const [k,g] of cache)if(!visible.has(k)){
      scene.remove(g)
      g.children.forEach(m=>m.dispose())
      cache.delete(k)
    }
    road.dispose()
    road.setAttribute('position',new T.Float32BufferAttribute(points,3))
    road.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
    road.setIndex(indices)
    road.computeBoundingSphere()
    cull()
    return road
  }
  // Cache bounds of the actual rendered towers, bridge beams and rooftops.
  update.hit=(p,span=0,ground=true)=>{
    if(ground&&p.y<1.8)return true
    const reach=span||0, probes=reach?[[0,0],[reach,0],[-reach,0],[0,reach*.45],[0,-reach*.45]]:[[0,0]]
    const at=new T.Vector3(),m=new T.Matrix4()
    for(const g of cache.values()){
      if(!g.visible)continue
      if(!g.userData.solids){
        g.updateMatrixWorld()
        const boxes=[]
        for(const mesh of g.children){
          if(mesh.geometry!==cube)continue
          for(let i=0;i<mesh.count;i++){
            mesh.getMatrixAt(i,m)
            if(m.elements[13]<1)continue
            const box=new T.Box3(new T.Vector3(-.5,-.5,-.5),new T.Vector3(.5,.5,.5))
            boxes.push(box.applyMatrix4(m.premultiply(g.matrixWorld)).expandByScalar(1.15))
          }
        }
        g.userData.solids=boxes
      }
      for(const [dx,dz] of probes){
        at.set(p.x+dx,p.y,p.z+dz)
        if(g.userData.solids.some(box=>box.containsPoint(at)))return true
      }
    }
    return false
  }
  return update
}

export function harbour(scene){
  const cache=new Map(),base=new T.CylinderGeometry(1,1.03,4,54)
  function make({i,j,x,z,rx,rz,port}){
    const b=builder(),rand=random(91+i*12817+j*1531),{box,face}=b
    const side=j<0?1:-1
    if(port){
      for(let s=-42;s<=42;s+=12){
        const edge=side*rx*Math.sqrt(1-(s/rz)**2)
        box(edge*.97,1.65,s,.68,3.8,.68,metal)
        box(edge*.97,3.52,s,.74,.28,.74,light,glow)
        for(let h=0;h<2+rand()*2;h++){
          const color=[0xa33a25,0x264f6b,0xb98547,0x366556][Math.floor(rand()*4)]
          box(edge-side*12,3.35+h*3,s,5,2.96,11.85,color)
          for(let k=-5;k<=5;k++)box(edge-side*9.44,3.35+h*3,s+k,.15,2.82,.17,color)
        }
      }
      for(const s of [-24,24]){
        box(side*32,14,s,2,28,2,0xb65325)
        box(side*42,27,s,62,1.9,2,0xe88225)
        box(side*29,28,s,9,6,5,0x374756)
        box(side*71,20,s,.1,14,.11,metal)
        box(side*71,13,s,.7,1.2,.67,0xff8e24)
      }
    }else{
      for(let k=0;k<10;k++){
        const a=k*2.4,r=Math.sqrt(k/11)*.78,h=7+rand()**2*68
        const u=Math.sin(a)*r*rx,v=Math.cos(a)*r*rz
        box(u,h/2+1,v,17,h,16,0xdcd5c2,tower)
        box(u,h+2,v,12,2,11,metal)
      }
    }
    for(let n=0;n<36;n++){
      const a=n*Math.PI/18,u=rx*Math.cos(a),v=rz*Math.sin(a)
      if(!port){
        const h=6+rand()*5
        face(u*.88,h*.5+1.6,v*.88,h,h,0,foliage)
        face(u*.88,h*.5+1.6,v*.88,h,h,1,foliage)
      }
      if(n%3===0){
        box(u*.96,3.1,v*.96,.15,3.6,.15,metal)
        box(u*.96,5,v*.96,.52,.42,.52,light,glow)
      }
    }
    if((i+j)%3===1){
      box(95,13,0,140,1.28,9,concrete,panels)
      box(95,14,0,140,.8,9,metal)
      for(const k of [36,154])box(k,12,0,2.7,24,12,0xaf4e33)
      for(const s of [-4,4])box(95,12.2,s,140,.16,.21,light,glow)
    }
    const group=b.finish(),land=new T.Mesh(base,panels)
    land.scale.set(rx,1,rz);land.position.y=-.35
    group.add(land);group.position.set(x,0,z)
    return group
  }
  return terrain=>{
    const keys=new Set(terrain.map(e=>e.key))
    for(const e of terrain)if(!cache.has(e.key)){
      const island=make(e)
      cache.set(e.key,island);scene.add(island)
    }
    for(const [key,g] of cache)if(!keys.has(key)){
      scene.remove(g);g.children.forEach(m=>m.dispose?.());cache.delete(key)
    }
  }
}
