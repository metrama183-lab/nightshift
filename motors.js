import * as T from './vendor/three/build/three.module.js'
import {RoundedBoxGeometry} from './vendor/three/examples/jsm/geometries/RoundedBoxGeometry.js'
import {mergeGeometries} from './vendor/three/examples/jsm/utils/BufferGeometryUtils.js'

// Each station along the body defines width, sill, shoulder and crown.
function shell(stations){
  const paths=stations.map(([z,w,b,h,c])=>[
    [0,b],[w*.86,b],[w*.98,b+.09],[w,(b+h)*.5],[w*.99,h-.045],
    [w*.93,h],[w*.75,c-.018],[0,c]
  ].map(([x,y])=>new T.Vector3(x,y,z)))
  const vertices=[],indices=[]
  for(const s of [-1,1]){
    const rails=paths[0].map((_,i)=>new T.CatmullRomCurve3(paths.map(row=>row[i])))
    for(let j=0;j<=36;j++){
      for(const [k,line] of rails.entries()){
        const p=line.getPoint(j/36),n=vertices.length/3
        vertices.push(s*p.x,p.y,p.z)
        if(j&&k){
          if(s>0)indices.push(n-9,n-8,n,n-9,n,n-1)
          else indices.push(n,n-8,n-9,n-1,n,n-9)
        }
      }
    }
  }
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(vertices,3))
  g.setIndex(indices)
  g.computeVertexNormals()
  return g.toNonIndexed()
}

function plate(number){
  const canvas=document.createElement('canvas')
  canvas.width=256;canvas.height=64
  const c=canvas.getContext('2d')
  c.fillStyle=number?'#dde1e4':'#101722';c.fillRect(0,0,256,64)
  c.fillStyle=number?'#14202f':'#f8df9e';c.font='bold 42px monospace';c.textAlign='center'
  c.fillText(number||'NIGHT 01',128,47)
  return new T.MeshBasicMaterial({map:new T.CanvasTexture(canvas)})
}

export function motor(env,color,style=0){
  const group=new T.Group(),parts=new Map()
  const finish=(color,shine,reflection)=>new T.MeshPhongMaterial({
    color,specular:0xc2d2e8,shininess:shine,envMap:env,reflectivity:reflection,
    combine:T.MixOperation,side:T.DoubleSide
  })
  const paint=finish(color,68,.19),glass=finish(0x06101b,94,.21),alloy=finish(0x4f5863,44,.36)
  const rubber=new T.MeshLambertMaterial({color:0x0b0c11})
  const light=v=>new T.MeshBasicMaterial({color:new T.Color(v).multiplyScalar(3)})
  const red=light(0xff0921),white=light(0xffeed3)
  group.userData.tail=red
  group.userData.wheels=[]
  const add=(mat,geo,x=0,y=0,z=0,rx=0,ry=0,rz=0)=>{
    if(!parts.has(mat))parts.set(mat,[])
    const g=geo.index?geo.toNonIndexed():geo
    g.deleteAttribute('uv')
    g.rotateX(rx).rotateY(ry).rotateZ(rz).translate(x,y,z)
    parts.get(mat).push(g)
  }
  const trim=(mat,x,y,z,w,h,d,rx,ry,rz)=>add(mat,new RoundedBoxGeometry(w,h,d,1,.032),x,y,z,rx,ry,rz)
  const suv=style===2, sedan=style===1, sport=style>=3,top=suv?1.58:sedan?1.38:sport?1.12:1.2
  add(paint,shell([
    [-2.38,0,.4,.46,.5],[-2.3,.9,.2,.54,.6],[-1.96,1.02,.16,.7,.74],
    [-1.42,1.03,.15,.8,.78],[-.72,.99,.15,.76,.78],[.2,.98,.145,.74,.8],
    [1.42,1.05,.15,.88,.86],[2.02,1.02,.18,.86,.9],[2.3,.95,.22,.82,.88],
    [2.34,.86,.23,.8,.85],[2.35,0,.4,.56,.62]
  ]))
  const rear=suv?1.58:sedan?.9:sport?.28:.52
  add(glass,shell([[-1.34,.58,.68,.72,.74],[-1.18,.86,.69,.76,.79],[-.48,.76,.68,top-.22,top-.14],
    [-.12,.72,.69,top-.1,top-.03],[rear,.73,.7,top-.14,top-.05],
    [suv?1.92:1.5,.84,.72,.86,.9],[1.96,.54,.74,.76,.78]]))
  trim(sport?glass:paint,0,top-.028,(rear-.34)/2,1.36,.05,rear+.28,.02)
  trim(rubber,0,.22,0,1.94,.14,4.44)
  trim(rubber,0,.46,2.24,1.76,.36,.09)
  trim(glass,0,.747,2.242,1.84,.185,.092)
  if(!sedan)trim(red,0,.77,2.294,1.71,.014,.018)
  trim(alloy,0,.699,2.295,.132,.036,.012)
  for(let i=-6;i<=6;i++)trim(rubber,i*.094,.367,2.282,.035,.077,.047)
  trim(alloy,0,.632,2.283,1.58,.014,.022)
  for(const x of [-.42,-.21,0,.21,.42])trim(rubber,x,.254,2.244,.026,.152,.27,-.21)
  trim(rubber,0,.61,-2.25,1.64,.21,.075)
  if(!style){
    trim(glass,0,.952,2.155,1.99,.058,.21,-.09)
    trim(red,0,.92,2.24,.47,.016,.026)
  }
  if(sport){
    const height=style===4?1.31:1.14
    for(const s of [-1,1]){
      trim(alloy,s*.71,(height+.88)/2,2.01,.045,height-.88,.115,-.2)
      trim(glass,s*1.02,height,2.045,.035,.13,.4)
      trim(rubber,s*.991,.18,.12,.11,.084,2.16)
      for(let i=0;i<4;i++)trim(rubber,s*.985,.53,.63+.086*i,.049,.26,.034,.28)
    }
    trim(glass,0,height,2.03,2.06,.053,.29,-.1)
    trim(red,0,height+.013,2.18,.54,.015,.018)
    if(style===4)for(let i=0;i<5;i++)trim(rubber,0,1.15-i*.046,.82+i*.148,1.52,.04,.104,.29)
  }
  for(const s of [-1,1]){
    trim(paint,s*.795,(top+.76)/2,-.702,.062,.056,Math.hypot(top-.8,.87),-.52-(top-1.32)*.6,-s*.15)
    trim(rubber,s*.816,(top+.73)/2,.31,.081,top-.83,.082,0,0,s*.2)
    trim(paint,s*.795,(top+.82)/2,(rear+1.62)/2,.102,.072,Math.hypot(top-.9,1.66-rear),suv?1.24:.412,s*.145)
    add(paint,new T.SphereGeometry(1,16,10).scale(.164,.071,.092),s*1.035,.946,-.72)
    add(glass,new T.SphereGeometry(1,16,10).scale(.132,.053,.018),s*1.048,.946,-.651)
    trim(rubber,s*.954,.202,0,.105,.104,2.53)
    trim(alloy,s*.962,.278,0,.062,.029,2.3)
    trim(rubber,s*.973,.492,.76,.021,.431,.019,-.12)
    trim(alloy,s*.961,.71,.397,.032,.031,.17)
    trim(white,s*.655,.672,-2.16,.48,.062,.09,0,-s*.25)
    for(let k=0;k<(sedan?1:2);k++)trim(red,s*.657,.77-k*.062,2.302,.484,.026,.019,0,0,s*.063)
    if(suv){
      for(let j=0;j<3;j++)trim(red,s*(.66+j*.102),.745,2.31,.054,.121,.021,0,0,-s*.22)
    }else trim(red,s*.885,.765,2.291,.048,.112,.028,0,0,-s*.22)
    trim(red,s*.84,.384,2.29,.165,.023,.017)
    for(const offset of sport?[.59,.76]:[.652])for(const [r,m,z] of [[.082,alloy,2.29],[.064,rubber,2.31]])
      add(m,new T.CylinderGeometry(r,r,.13,20),s*offset,.293,z,Math.PI/2)
    for(const z of [-1.421,1.436]){
      const pivot=new T.Group(),hub=new T.Group()
      pivot.position.set(s*.955,.372,z)
      pivot.add(hub)
      group.userData.wheels.push(pivot)
      for(const [radius,width,offset,m] of [[.365,.275,0,rubber],[.27,.034,.14,alloy],[.238,.025,.158,rubber],[.065,.036,.18,alloy]]){
        const disc=new T.Mesh(new T.CylinderGeometry(radius,radius,width,36).rotateZ(Math.PI/2),m)
        disc.position.x=s*offset
        hub.add(disc)
      }
      const tyre=new T.Mesh(new T.TorusGeometry(.325,.047,10,40).rotateY(Math.PI/2),rubber)
      tyre.position.x=s*.112
      hub.add(tyre)
      const spokes=[]
      for(let j=0;j<5;j++)for(const split of [-1,1]){
        const arm=new T.BoxGeometry(.026,.191,.022)
        arm.rotateX(split*.18).translate(0,.145,split*.026).rotateX(j*Math.PI*.4)
        spokes.push(arm)
      }
      const rim=new T.Mesh(mergeGeometries(spokes),alloy)
      rim.position.x=s*.18
      hub.add(rim)
      add(rubber,new T.TorusGeometry(.397,.025,6,32,Math.PI),s*1.012,.37,z,0,Math.PI/2)
    }
  }
  for(const [mat,geos] of parts)group.add(new T.Mesh(mergeGeometries(geos),mat))
  const tag=new T.Mesh(new T.PlaneGeometry(.52,.133),plate(sport?`NS ${style===4?'V8':'RS'}`:style?`NS ${100+color%900} ${suv?'XR':'SL'}`:null))
  tag.position.set(0,.515,2.29)
  group.add(tag)
  return group
}
