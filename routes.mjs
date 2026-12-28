import {circuit} from './course.mjs?v=repo1'
// Street coordinates in metres: east = +x, north = -z. Nodes are shared
// between all routes, so returning to a block gives the same neighbourhood.
export const block=320, radius=22
export const startLine=32
const quarter=Math.PI/2
// Clothoid bends: curvature ramps in, holds, then ramps out. Tight enough
// for a city junction, never a square 90-degree snap.
const samples=128,ease=.28
const ramp=t=>t<ease?t*t/(2*ease):t>1-ease?1-ease-(1-t)**2/(2*ease):t-ease/2
const heading=t=>quarter*ramp(t)/(1-ease)
const curve=[{u:0,v:0}]
for(let i=0;i<samples;i++){
  const a=heading((i+.5)/samples)
  curve.push({u:curve[i].u+Math.cos(a),v:curve[i].v+Math.sin(a)})
}
const unit=radius/curve.at(-1).u,arc=unit*samples
const dx=[0,1,0,-1],dz=[-1,0,1,0]
const rotate=(h,k)=>(h+k+4)%4
export const levels=[
  ['Old Market',92,'N W S E'],
  ['Tunnel Run',138,'NN E SS W'],
  ['The Terraces',228,'N EE N E SS WWW'],
  ['Financial District',228,'NNN E S E SS WW'],
  ['West Bank',274,'NN W N W SS W S EEE'],
  ['High Street',274,'N E NN EE S W SS WW'],
  ['Under the City',274,'NN WW SS E S EE N W'],
  ['Foundry Express',318,'NNNN E S EE SS W S WW'],
  ['Eastbound',362,'N E N E S E NN E SSS WWWW'],
  ['Midnight Circuit',452,'NN W N EEE S E S W S E SS WW N W N']
].map(([name,limit,code])=>{
  const path=Array.from(code.replaceAll(' ',''),c=>'NESW'.indexOf(c))
  const choices=path.map((h,i)=>rotate(path[(i+1)%path.length],-h+1)-1)
  if(choices.includes(2)||[dx,dz].some(axis=>path.reduce((n,h)=>n+axis[h],0)!==0))
    throw new Error(`Invalid circuit: ${name}`)
  return {name,limit,choices}
})

export function edge(x,z,h){
  const vertical=h%2===0
  if(h===2)z++
  if(h===3)x--
  const key=`${x}:${z}:${+vertical}`
  const seed=(Math.imul(x+13,73856093)^Math.imul(z+7,19349663)^(vertical?83492791:0))>>>0
  const kind=({
    '0:0:1':'Harbour Bridge','0:-1:1':'Underpass','-1:-1:0':'Market',
    '0:-1:0':'Terraces','0:-2:0':'Downtown','0:-2:1':'Downtown',
    '-1:-1:1':'Terraces','1:-1:1':'Market','1:-1:0':'Downtown'
  })[key]||['Downtown','Market','Terraces','Foundry','Underpass','Market','Terraces','Downtown','Canal'][seed%9]
  return {x,z,vertical,key,kind,seed}
}
export function elevation(kind,s){
  const smooth=x=>x*x*(3-2*x)
  const ramp=smooth(Math.max(0,Math.min(1,(Math.min(s,block-s)-34)/76)))
  if(kind==='Underpass')return -8*ramp
  if(kind==='Harbour Bridge'||kind==='Canal')return 4*ramp
  return 0
}

function leg(x,z,h,start,choice){
  const exit=rotate(h,choice),road=edge(x,z,h)
  const nodeX=x+dx[h],nodeZ=z+dz[h]
  return {x,z,h,start,choice,exit,road,nodeX,nodeZ,entry:start+block-radius,
    end:start+block+(choice?arc-2*radius:0)}
}
function next(l,choice){
  return leg(l.nodeX,l.nodeZ,l.exit,l.end,choice)
}
export function itinerary(level){
  const list=[leg(0,0,0,0,level?.choices[0]||0)]
  if(level)for(let i=1;i<=level.choices.length;i++)list.push(next(list.at(-1),level.choices[i]||0))
  if(level)return circuit(level,levels.indexOf(level),list.slice(0,-1),elevation,startLine)
  const goal=Infinity
  let current=0
  function locate(d){
    for(const l of list)if(d<=l.end+radius)return l
    return next(list.at(-1),0)
  }
  function pose(d){
    const l=locate(d),s=d-l.start
    const a=l.h*quarter
    if(l.choice&&d>=l.entry){
      const f=Math.min(1,(d-l.entry)/arc),i=Math.min(samples-1,Math.floor(f*samples))
      const t=heading(f),p=curve[i],q=curve[i+1],k=f*samples-i
      const u=(p.u+(q.u-p.u)*k)*unit-radius,v=(p.v+(q.v-p.v)*k)*unit
      return {x:l.nodeX*block+dx[l.h]*u+dx[l.exit]*v,z:l.nodeZ*block+dz[l.h]*u+dz[l.exit]*v,
        y:0,a:a+l.choice*t,kind:'Crossing',s:block}
    }
    return {x:l.x*block+s*dx[l.h],z:l.z*block+s*dz[l.h],a,
      y:elevation(l.road.kind,s),kind:l.road.kind,s}
  }
  return {
    list,goal,pose,
    get active(){return list[current]},
    get index(){return current},
    pick(d,choice){
      const l=list[current]
      if(level||![-1,0,1].includes(choice)||d<l.entry-22||d>=l.entry)return false
      if(choice===l.choice)return true
      list[current]=leg(l.x,l.z,l.h,l.start,choice)
      return true
    },
    advance(d){
      while(d>=list[current].end+radius){
        if(!list[current+1])list.push(next(list[current],0))
        current++
        if(!level&&current>2){list.shift();current--}
      }
    },
    curvature(d){
      const l=locate(d)
      if(d<l.entry||!l.choice)return 0
      const f=(d-l.entry)/arc
      return f>1?0:l.choice*quarter/(arc*(1-ease))*Math.max(0,Math.min(1,f/ease,(1-f)/ease))
    },
    exits(){
      const l=list[current]
      return [-1,0,1].map(k=>edge(l.nodeX,l.nodeZ,rotate(l.h,k)).kind)
    }
  }
}
