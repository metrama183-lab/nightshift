// Periodic road centreline, sampled by travelled metres. The mesh, vehicle
// frames, steering, minimap and circuit preview all use this same table.
const shapes=[
  [1.38,.10,.04,.04], [1.65,-.12,.14,.03], [1.27,.23,-.1,.08],
  [.82,-.16,.21,-.05], [1.56,.18,.06,-.13], [1.19,-.24,.13,.08],
  [.85,.08,-.23,.13], [1.8,-.16,-.08,.09], [1.15,.26,.18,-.09], [1.24,-.21,.19,.14]
]
const {cos,sin,PI,atan2,hypot}=Math
const cache=new Map()
const wrap=(n,m)=>((n%m)+m)%m
function sample(index,length){
  const [stretch,a,b,c]=shapes[index].map((v,i)=>i?v*.74:v),raw=[]
  let total=0
  for(let i=0;i<=4096;i++){
    const t=i*PI/2048,r=1+a*cos(2*t+.64*index)+b*sin(3*t)+c*cos(4*t-index)
    const x=stretch*(1-r*cos(t)),z=-r*sin(t)+a*sin(t*2)
    if(i)total+=hypot(x-raw[i-1].x,z-raw[i-1].z)
    raw.push({x,z,total})
  }
  const start=atan2(raw[1].x-raw[0].x,raw[0].z-raw[1].z)
  const pts=[]
  let j=1
  for(let i=0;i<length;i++){
    const at=i*total/length
    while(raw[j].total<at)j++
    const u=raw[j-1],v=raw[j],f=(at-u.total)/(v.total-u.total)
    const x=(u.x+(v.x-u.x)*f-raw[0].x)*length/total
    const z=(u.z+(v.z-u.z)*f-raw[0].z)*length/total
    pts.push({x:x*cos(start)+z*sin(start),z:z*cos(start)-x*sin(start)})
  }
  const get=i=>pts[wrap(i,length)]
  pts.forEach((p,i)=>{
    const p1=get(i-1),p2=get(i+1)
    p.a=atan2(p2.x-p1.x,p1.z-p2.z)
  })
  pts.forEach((p,i)=>{
    const diff=get(i+2).a-get(i-2).a
    p.k=atan2(sin(diff),cos(diff))/4
  })
  return pts
}

export function circuit(level,index,sections,elevation,start){
  const length=sections.length*320
  if(!cache.has(index))cache.set(index,sample(index,length))
  const pts=cache.get(index)
  const list=sections.map(({road},i)=>{
    let bend=i*320
    for(let j=bend;j<(i+1)*320;j++)if(Math.abs(pts[j].k)>Math.abs(pts[bend].k))bend=j
    return {start:i*320,entry:bend,end:(i+1)*320,choice:Math.sign(pts[bend].k),road}
  })
  let current=0
  function pose(d){
    const m=wrap(d,length),i=Math.floor(m),f=m-i,p=pts[i],q=pts[(i+1)%length]
    const s=m%320,kind=list[Math.floor(m/320)].road.kind
    return {x:p.x+(q.x-p.x)*f,z:p.z+(q.z-p.z)*f,a:p.a+atan2(sin(q.a-p.a),cos(q.a-p.a))*f,
      y:elevation(kind,s),s,kind}
  }
  return {pose,list,goal:start+length,course:level.name,
    get active(){return list[current]},
    get index(){return current},
    curvature:d=>pts[wrap(Math.round(d),length)].k,
    advance(d){current=Math.min(list.length-1,Math.max(0,Math.floor(d/320)))}
  }
}
