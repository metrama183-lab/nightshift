import test from 'node:test'
import assert from 'node:assert/strict'
import {newDrive,stepDrive} from './drive.mjs'
import {itinerary,levels,block,radius,startLine} from './routes.mjs'
import {garage} from './garage.mjs'

function pair(gap,playerSpeed,otherSpeed,x=0){
  const state=newDrive()
  state.cars.length=1
  state.player.speed=playerSpeed
  Object.assign(state.cars[0],{d:gap,speed:otherSpeed,x,lane:x,passed:gap<0})
  return state
}

for(const [label,gap,v,w] of [['front',6,58,13],['rear',-6,0,34]]){
  test(`${label} collision transfers momentum, deflects both cars and costs one point`,()=>{
    const s=pair(gap,v,w)
    stepDrive(s,.1)
    const [car]=s.cars
    assert.equal(s.points,-1)
    assert.ok(s.player.yaw*car.yaw<0)
    assert.ok(s.player.side*car.side<0)
    assert.ok((car.d-s.player.d)*Math.sign(gap)>4.6)
    assert.ok((car.speed-s.player.speed)*Math.sign(gap)>0)
    stepDrive(s,.2)
    assert.equal(s.points,-1)
  })
}

test('side contact is resolved even when the player is slower',()=>{
  const s=pair(0,20,21,2.24)
  s.player.side=6
  stepDrive(s,.1,{steer:1})
  assert.equal(s.points,-1)
  assert.ok(s.cars[0].x-s.player.x>=2.16)
  assert.ok(s.cars[0].spin*s.player.spin<0)
})

test('clean overtake rewards once; initial traffic behind scores nothing',()=>{
  const s=pair(8,52,20,4.85)
  stepDrive(s,1,{gas:true})
  assert.equal(s.points,1)
  const idle=newDrive()
  stepDrive(idle,.1)
  assert.equal(idle.points,0)
})

test('automatic transmission crosses six gears in about 26 s to 200 km/h',()=>{
  const results=[10,60].map(fps=>{
    const s=newDrive()
    s.cars=[]
    const gears=new Set()
    let i=0
    while(i<70*fps&&s.player.speed*3.6<200){
      stepDrive(s,1/fps,{gas:true})
      gears.add(s.player.gear)
      i++
    }
    assert.equal(gears.size,6)
    assert.ok(i/fps>24&&i/fps<28)
    for(let j=0;j<8*fps;j++)stepDrive(s,1/fps,{brake:true})
    assert.equal(s.player.gear,1)
    assert.equal(s.player.speed,0)
    return i/fps
  })
  assert.ok(Math.abs(results[0]-results[1])<.11)
})

test('impact energy matters more than speed alone',()=>{
  const wreck=pair(6,56,0),tap=pair(4.66,56,55)
  for(const s of [wreck,tap])stepDrive(s,.1,{gas:true})
  assert.equal(wreck.player.damage,100)
  assert.equal(wreck.player.dents[0],1)
  assert.equal(wreck.cars[0].dents[1],1)
  assert.ok(tap.player.damage<1)
  const before=wreck.player.d
  stepDrive(wreck,3,{gas:true})
  assert.ok(wreck.player.speed>8&&wreck.player.d>before)
  assert.equal(wreck.player.damage,0)
  assert.equal(wreck.wreckTime,0)
  assert.equal(wreck.points,-1)
})

test('three real exits; continuity through every right-angle turn',()=>{
  for(const k of [-1,0,1]){
    const r=itinerary()
    assert.equal(r.pick(0,k),false)
    assert.equal(r.pick(225,k),false)
    assert.ok(r.pick(285,k))
    assert.equal(r.pick(298,k),false)
    const end=r.active.end+radius
    const before=r.pose(end-.001)
    r.advance(end+.001)
    const after=r.pose(end+.001)
    assert.ok(Math.hypot(after.x-before.x,after.z-before.z)<.003)
    assert.equal(r.pose(end+30).kind,['Market','Underpass','Terraces'][k+1])
    if(!k)assert.equal(r.pose(block+160).y,-8)
  }
})

test('free road streams new intersections indefinitely without growing its path history',()=>{
  const r=itinerary()
  for(let i=0;i<200;i++){
    const a=r.active
    assert.ok(r.pick(a.entry-15,i%3-1))
    r.advance(r.active.end+radius+.1)
    assert.ok(r.list.length<=3)
  }
  assert.ok(r.active.start>60000)
})

test('all ten race routes are distinct and finishable with traffic and braking',()=>{
  assert.equal(new Set(levels.map(l=>l.choices.join())).size,10)
  for(const l of levels){
    const r=itinerary(l),s=newDrive(r)
    const start=r.pose(startLine),finish=r.pose(r.goal)
    assert.deepEqual([finish.x,finish.y,finish.z,finish.a],[start.x,start.y,start.z,start.a],l.name)
    for(const c of [s.player,...s.cars])c.d+=32
    for(let i=0;i<12*l.limit&&s.player.d<r.goal;i++){
      const p=s.player
    let ahead=0
    for(let look=6;look<80;look+=4)ahead=Math.max(ahead,Math.abs(r.curvature(p.d+look)))
    const limit=Math.sqrt(9.1/Math.max(ahead,.0007))
    stepDrive(s,.1,{gas:p.speed<=limit+1,brake:p.speed>limit+3,steer:Math.max(-1,Math.min(1,-p.x*.32))})
    }
    assert.ok(s.player.d>=r.goal&&s.player.damage<100,l.name)
  }
})

test('guardrail contact and full-speed turns never interrupt the simulation',()=>{
  for(const side of [-1,1]){
    const route=itinerary(),s=newDrive(route)
    s.cars=[]
    Object.assign(s.player,{x:side*6.42,d:255,speed:36,side:side*5})
    stepDrive(s,.05,{gas:true,steer:side})
    assert.ok(s.impact>0)
    for(let i=0;i<150;i++){
      const d=s.player.d
      if(d<298)route.pick(d,side)
      stepDrive(s,.1,{gas:true,steer:d<276?side:0})
      assert.ok(Number.isFinite(s.player.d))
      if(s.player.d>420)break
    }
    assert.ok(s.player.d>420)
    assert.equal(route.pose(s.player.d).kind,side<0?'Market':'Terraces')
  }
})

test('garage prevents overspending and restores both fleets after reload',()=>{
  const storage={getItem(){return this.saved},setItem(_,v){this.saved=v}}
  const g=garage(storage)
  assert.equal(g.equip('boat',1),false)
  g.earn(1100)
  assert.equal(g.equip('boat',1),true)
  assert.equal(g.equip('car',1),true)
  assert.equal(g.equip('car',0),true)
  assert.equal(g.equip('car',1),true)
  const restored=garage(storage).data
  assert.deepEqual([restored.car,restored.boat,restored.credits],[1,1,0])
})

test('jet and boat steer off the centreline and a hard hit ends the run',async()=>{
  const {newRide,stepRide,impact}=await import('./ride.mjs')
  for(const jet of [true,false]){
    const r=newRide(jet,true,1)
    for(let i=0;i<90;i++)stepRide(r,.05,{gas:true,brake:false,steer:1,boost:false})
    assert.ok(Math.abs(r.x)>4,jet?'jet':'boat')
    assert.ok(Math.abs(r.heading)>.2)
    impact(r,48)
    assert.equal(r.phase,jet?'falling':'sinking')
  }
})
