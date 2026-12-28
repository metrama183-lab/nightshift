// Local road coordinates: x across the lanes, d along the centreline (metres).
const clamp=(v,lo,hi)=>Math.max(lo,Math.min(hi,v))
const width=1.084, length=2.32
const lanes=[0,-4.85,4.85]
function body(d,x,speed,mass){
  return {d,x,speed,mass,side:0,yaw:0,spin:0,skid:0,roll:0,damage:0,steer:0,input:0,
    dents:[0,0,0,0],wall:0,gear:1,rpm:850,shift:0,braking:false}
}
function traffic(i,d){
  const lane=lanes[i%3],cruise=19+i%4*2
  return {...body(d,lane,cruise,i%2?1.34:1.08),lane,cruise,hit:false,passed:d<0,contact:false}
}
export function newDrive(route,power=1){
  return {route,power,player:body(0,0,0,1),cars:[43,105,165,230,-31,269].map((d,i)=>traffic(i,d)),
    points:0,impact:0,notice:'',noticeTime:0,wreckTime:0}
}

// Automatic shift points in m/s, with hysteresis and a short torque cut.
const gears=[0,10.5,19,29,39.5,49,63]
function engine(p,h,gas,brake,grade,power){
  p.shift=Math.max(0,p.shift-h)
  if(!p.shift){
    if(p.gear<6&&p.speed>gears[p.gear]){p.gear++;p.shift=.36}
    else if(p.gear>1&&p.speed<gears[p.gear-1]*.79){p.gear--;p.shift=.23}
  }
  const torque=power*5.35/(1+(p.speed/29)**2.15)
  p.braking=brake
  const acceleration=brake?-9.3:gas?(p.shift?-.15:torque*(1-p.damage*.005)):-.85-p.speed**2*.00055
  p.speed=clamp(p.speed+h*(acceleration-9.81*grade),0,60)
  const revs=clamp(850+5400*p.speed/gears[p.gear]+(gas?310:0),850,6800)
  p.rpm+=(revs-p.rpm)*h*11
}

function dent(c,change,nx,nz){
  const zone=Math.abs(nx)>Math.abs(nz)?(nx>0?2:3):(nz>0?0:1)
  const loss=Math.min(100,Math.max(0,change-.55)**2*.26)
  c.damage=Math.min(100,c.damage+loss)
  c.dents[zone]=Math.min(1,c.dents[zone]+loss/65)
}

// Use the two local axes of each oriented chassis as separating axes.
const radius=(c,nx,nz)=>width*Math.abs(c.cos*nx-c.sin*nz)+length*Math.abs(c.sin*nx+c.cos*nz)
function collide(a,b,state,curvature){
  const dx=b.x-a.x, scale=clamp(1-curvature*(a.x+b.x)*.5,.64,1.36)
  const dz=(b.d-a.d)*scale
  if(Math.abs(dx)>5.2||Math.abs(dz)>5.2)return
  let depth=Infinity,nx=0,nz=0
  for(const c of [a,b]){
    for(let k=0;k<2;k++){
      const x=k?c.sin:c.cos,z=k?c.cos:-c.sin
      const dot=dx*x+dz*z,overlap=radius(a,x,z)+radius(b,x,z)-Math.abs(dot)
      if(overlap<=0)return
      if(overlap<depth){
        depth=overlap
        nx=dot<0?-x:x
        nz=dot<0?-z:z
      }
    }
  }
  const total=a.mass+b.mass,fa=b.mass/total,fb=a.mass/total
  a.x-=depth*nx*fa
  b.x+=depth*nx*fb
  a.d-=depth*nz*fa/scale
  b.d+=depth*nz*fb/scale
  const vx=a.side-b.side,vz=(a.speed-b.speed)*scale
  const closing=vx*nx+vz*nz
  if(a===state.player&&!b.contact){
    b.contact=b.hit=true
    state.points--
    state.notice='−1  IMPACT'
    state.noticeTime=1.25
    state.impact=clamp(Math.abs(closing)/21,.27,1)
  }
  if(closing<=0)return
  const impulse=1.27*closing
  const friction=clamp((vx*nz-vz*nx)*.48,-impulse*.38,impulse*.38)
  // Offset hits kick the axles sideways; a centred rear-end still breaks traction.
  const lever=clamp(dx*nz-dz*nx,-1,1)
  const kick=(Math.abs(lever)<.08?(a.x>0?-1:1):lever)*Math.min(8,closing*.44)
  const ix=nx*impulse+nz*(friction+kick),iz=nz*impulse-nx*friction
  for(const [c,f] of [[a,-fa],[b,fb]]){
    if(closing>1)dent(c,impulse*Math.abs(f),-Math.sign(f)*nx,-Math.sign(f)*nz)
    c.side+=ix*f
    c.speed=clamp(c.speed+iz*f/scale,0,69)
    c.spin=clamp(c.spin+f*(kick*.68+nx*closing*.23),-3.2,3.2)
    c.skid=Math.max(c.skid,Math.min(.87,closing*.043))
  }
}

function guardrail(c,state){
  const edge=7.53-radius(c,1,0)
  if(Math.abs(c.x)<=edge)return
  const s=Math.sign(c.x)
  c.x=s*edge
  if(c.side*s>0){
    if(!c.wall&&Math.abs(c.side)>2){
      dent(c,Math.abs(c.side)*1.25,s,0)
      c.wall=.55
      if(c===state.player)state.impact=Math.max(state.impact,Math.min(1,Math.abs(c.side)/17))
    }
    c.speed=Math.max(0,c.speed-Math.abs(c.side)*.8)
    c.side*=-.38
    c.spin=-s*.62
    c.skid=Math.max(.19,c.skid)
  }
}

function advance(c,h,target,drift,curvature){
  c.wall=Math.max(0,c.wall-h)
  c.skid=Math.max(0,c.skid-h)
  const grip=1-Math.min(.93,c.skid*1.9)
  const acceleration=(target-c.side)*(drift?3.7:8)*grip
  c.side+=acceleration*h
  const lateral=acceleration+c.speed*c.speed*curvature
  c.roll+=(clamp(lateral*.003,-.088,.088)-c.roll)*7*h
  // Bicycle model: the front axle leads the body, with slower alignment on a skid.
  const heading=Math.atan2(target,Math.max(9,c.speed))
  const angle=Math.atan(2.857*curvature)+clamp((heading-c.yaw)*1.32,-.46,.46)
  c.steer+=(angle-c.steer)*13*h
  const yawRate=c.speed*Math.tan(c.steer)/2.857-c.speed*curvature
  c.yaw+=(c.spin+(clamp(yawRate,-1.6,1.6)+(heading-c.yaw)*(drift?2:4))*grip)*h
  c.spin*=Math.exp(-3.6*h)
  c.sin=Math.sin(c.yaw)
  c.cos=Math.cos(c.yaw)
  c.x+=c.side*h
  c.d+=c.speed*h
}

export function stepDrive(state,dt,{steer=0,gas=false,brake=false,drift=false}={}){
  const {player:p,cars}=state
  const curveAt=state.route?.curvature||(()=>0)
  const grade=state.route?(state.route.pose(p.d+1).y-state.route.pose(p.d-1).y)/2:0
  // Even at top speed, relative travel between tests stays below one metre.
  const steps=Math.max(1,Math.ceil(dt*120)),h=dt/steps
  for(let i=0;i<steps;i++){
    state.impact=Math.max(0,state.impact-3*h)
    state.noticeTime=Math.max(0,state.noticeTime-h)
    const curvature=curveAt(p.d)
    if(p.damage>=100){
      state.wreckTime+=h
      p.speed=Math.max(0,p.speed-22*h)
      p.rpm=0
      steer=0
      if(state.wreckTime>=1.85){
        // Recover locally, keeping the route, traffic, score and race clock.
        for(let offset=0;offset<=cars.length*24;offset+=24){
          const d=p.d-offset
          const safe=lanes.find(x=>cars.every(c=>Math.abs(c.x-x)>3||Math.abs(c.d-d)>11))
          if(safe===undefined)continue
          Object.assign(p,body(d,safe,8,1))
          state.wreckTime=0
          state.notice='BACK ON ROAD'
          state.noticeTime=.9
          break
        }
      }
    }else engine(p,h,gas,brake,grade,state.power)
    p.input+=(steer-p.input)*9*h
    const slip=Math.sign(curvature)*Math.max(0,Math.abs(curvature)*p.speed*p.speed-10)*.22
    advance(p,h,p.input*Math.min(p.speed*.46,drift?11:7.8)-slip,drift,curvature)
    state.route?.advance(p.d)
    for(const car of cars){
      const gap=car.d-p.d
      if(gap<-48||gap>284){
        // Recycle beyond the camera only, into an unoccupied lane.
        const d=p.d+(gap<0?275:-42)
        const lane=[car.lane,...lanes].find(x=>cars.every(b=>b===car||Math.abs(b.d-d)>14||Math.abs(x-b.x)>2.7))
        if(lane!==undefined){
          Object.assign(car,traffic(cars.indexOf(car),d),{x:lane,lane,passed:d<p.d})
        }
      }
      if(car.contact&&Math.hypot(car.x-p.x,car.d-p.d)>10)car.contact=false
      if(!car.hit&&!car.passed&&car.d<p.d-6){
        car.passed=true
        state.points++
        if(state.noticeTime<=0){
          state.notice='+1  CLEAN PASS'
          state.noticeTime=.85
        }
      }
      // Drivers approaching from behind look for a clear adjacent lane.
      if(!car.skid&&gap< -9&&gap> -29&&Math.abs(car.lane-p.x)<2.45&&car.speed>p.speed){
        const free=lanes.find(x=>Math.abs(x-p.x)>2.7&&Math.abs(x-car.x)<6&&
          cars.every(b=>b===car||Math.abs(b.d-car.d)>12||Math.abs(b.x-x)>2.6))
        if(free!==undefined)car.lane=free
      }
      const bend=Math.max(Math.abs(curveAt(car.d+24)),Math.abs(curveAt(car.d)))
      const target=car.damage>=100?0:bend>.0032?Math.max(13,Math.min(car.cruise,Math.sqrt(7.4/bend))):car.cruise
      car.speed+=clamp(target-car.speed,-8*h,2*h)
      advance(car,h,clamp((car.lane-car.x)*2,-6,6),false,curveAt(car.d))
    }
    for(let pass=0;pass<4;pass++){
      for(const [j,a] of cars.entries()){
        collide(p,a,state,curvature)
        for(let k=j+1;k<cars.length;k++){
          if(Math.abs(a.d-cars[k].d)<9)collide(a,cars[k],state,curveAt(a.d))
        }
        guardrail(a,state)
      }
      guardrail(p,state)
    }
  }
}
