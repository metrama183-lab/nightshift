import * as T from './vendor/three/build/three.module.js'
import {effects} from './fx.js?v=repo1'
import {coast} from './coast.js?v=repo1'
import {newDrive,stepDrive} from './drive.mjs?v=repo1'
import {itinerary,levels,startLine} from './routes.mjs?v=repo1'
import {fleet,garage} from './garage.mjs?v=repo1'
import {craft} from './craft.js?v=repo1'
import {instruments,startSound,sound,routePicker} from './cockpit.js?v=repo1'
import {interior} from './interior.js?v=repo1'
import {studio} from './studio.js?v=repo1'
import {voyages} from './voyage.js?v=repo1'
import {newRide} from './ride.mjs?v=repo1'

const scene=new T.Scene(), camera=new T.PerspectiveCamera(58,1,.1,340)
const renderer=new T.WebGLRenderer({powerPreference:'high-performance'})
document.body.append(renderer.domElement)
onresize=()=>{
  renderer.setPixelRatio(Math.min(1,1440/innerWidth))
  renderer.setSize(innerWidth,innerHeight)
  camera.aspect=innerWidth/innerHeight
  camera.updateProjectionMatrix()
}
onresize()
const showroom=studio(renderer)
const highway=coast(renderer,camera,showroom)
const turn={value:0},render=effects(scene,camera,renderer,turn)
const voyage=voyages(scene,camera,highway,render)
const jets=fleet.jet.map((spec,i)=>craft(scene,true,spec.color,i))
const marina=fleet.boat.map((spec,i)=>craft(scene,false,spec.color,i))
const keys=new Set(),ui=id=>document.getElementById(id)
let running=false,mode='car'
let simulation,ride,free=false,levelIndex=0,firstPerson=false,inspect=false
const level=()=>levels[levelIndex]
const setPreview=routePicker(i=>{levelIndex=i;select('car')})
let storage
try{storage=window.localStorage}catch{}
const wallet=garage(storage)
let preview=0,paid=0,player
const jet=()=>mode==='jet',boat=()=>mode==='boat'
function displayVehicle(index){
  preview=index
  player=jet()?jets[index]:boat()?marina[index]:null
  for(const v of [...jets,...marina])v.visible=v===player
  ui('garage').hidden=false
  ui('credits').textContent=`${wallet.data.credits} CR`
  ui('start').disabled=ui('free').disabled=ui('next').disabled=false
  const spec=fleet[mode][index],owned=wallet.data.owned.includes(mode+index)
  ui('model').textContent=spec.name
  ui('power').textContent=`${Math.round(spec.power*100)}% power`
  const equipped=index===wallet.data[mode]
  ui('buy').textContent=equipped?'Equipped':owned?'Equip':`Buy · ${spec.cost} CR`
  ui('buy').disabled=equipped||(!owned&&spec.cost>wallet.data.credits)
  ui('start').disabled=ui('free').disabled=ui('next').disabled=!equipped
}
ui('prevModel').onclick=()=>displayVehicle((preview+fleet[mode].length-1)%fleet[mode].length)
ui('nextModel').onclick=()=>displayVehicle((preview+1)%fleet[mode].length)
ui('buy').onclick=()=>{if(wallet.equip(mode,preview))displayVehicle(preview)}
function resetDrive(endless){
  simulation=newDrive(itinerary(endless?null:level()),fleet.car[wallet.data.car].power)
  simulation.player.d=startLine
  for(const car of simulation.cars)car.d+=startLine
}
const modes={
  car:['','↑ Gas   ↓ Brake   ← → Steer   Space Drift','DRIFT'],
  jet:['Follow the gates over the city, then steer home','↑ Climb   ↓ Dive   ← → Bank   Space Boost','BOOST',0,92],
  boat:['Follow the lagoon channels between the islands','↑ Throttle   ↓ Brake   ← → Turn   Space Boost','BOOST',0,110]
}
function leaveInspect(){
  inspect=false
  ui('menu').classList.remove('inspect')
  ui('orbit').hidden=true
}
function select(name,result,won=false){
  running=false
  free=false
  leaveInspect()
  sound(null)
  resetDrive(false)
  keys.clear()
  mode=name
  paid=0
  const [goal,help,action,,seconds]=modes[name]
  ui('menu').hidden=false
  ui('hud').hidden=true
  for(const id of ['level','score','sound'])ui(id).hidden=name!=='car'
  for(const id of ['free','navpanel','cluster','dial'])ui(id).hidden=false
  ui('free').textContent=name==='car'?'FREE ROAD ∞':'FREE RIDE ∞'
  setPreview(levelIndex)
  ui('next').hidden=!won||name!=='car'||level()===levels.at(-1)
  ui('notice').textContent=''
  if(name==='car'){
    ui('goal').textContent=result||`${((simulation.route.goal-startLine)/1000).toFixed(2)} km  ·  ${level().limit} s  ·  curved circuit`
  }else ui('goal').textContent=result||goal
  ui('keys').textContent=help
  ui('special').textContent=action
  ui('start').textContent=result?'RETRY　↻':'START RUN　→'
  document.querySelectorAll('[data-mode]').forEach(b=>b.setAttribute('aria-pressed',b.dataset.mode===name))
  displayVehicle(wallet.data[name]||0)
  ride=name==='car'?null:newRide(jet(),false,fleet[name][wallet.data[name]].power)
}
function start(endless=false){
  select(mode)
  paid=0
  free=endless
  if(mode==='car'){
    resetDrive(free)
    startSound()
  }else ride=newRide(jet(),free,fleet[mode][wallet.data[mode]].power)
  running=true
  ui('menu').hidden=true
  ui('hud').hidden=false
  last=performance.now()
}
ui('openStudio').onclick=()=>{
  inspect=true
  ui('menu').classList.add('inspect')
  ui('orbit').hidden=false
  ui('orbit').focus()
  displayVehicle(preview)
}
ui('next').onclick=()=>{levelIndex++;start()}
ui('view').onclick=()=>{
  firstPerson=!firstPerson
  ui('view').setAttribute('aria-pressed',firstPerson)
}
document.querySelectorAll('[data-mode]').forEach(b=>b.onclick=()=>select(b.dataset.mode))
document.querySelectorAll('[data-key]').forEach(b=>{
  b.onpointerdown=e=>{
    const key=b.dataset.key
    b.setPointerCapture(e.pointerId);keys.add(key)
  }
  b.onlostpointercapture=()=>keys.delete(b.dataset.key)
})
ui('start').onclick=()=>start()
ui('free').onclick=()=>start(true)
ui('home').onclick=()=>select(mode)
select(mode)
onkeydown=e=>{
  if(ui('routes').open)return
  if(e.code==='Escape')return select(mode)
  if(inspect&&['ArrowLeft','ArrowRight'].includes(e.key))return
  if(!running)return
  if(e.code==='KeyR')return start(free)
  if(e.code==='KeyC'&&!e.repeat)ui('view').click()
  if(e.repeat&&!keys.has(e.code))return
  if(e.code==='Space')e.preventDefault()
  keys.add(e.code)
}
onkeyup=e=>keys.delete(e.code)
onblur=()=>{keys.clear();sound(null)}
const held=(a,b)=>keys.has(a)||keys.has(b)
let last=performance.now()
function frame(now){
  try{tick(now)}catch(err){console.error(err)}
  requestAnimationFrame(frame)
}
function tick(now){
  const dt=Math.min(.1,(now-last)/1000),t=now*.001
  last=now
  if(inspect){
    if(mode==='car')highway({running:false,simulation,t,vehicle:preview,inspect:true})
    else showroom(player,mode)
    return
  }
  const gas=held('ArrowUp','KeyW'),brake=held('ArrowDown','KeyS')
  const drift=keys.has('Space')&&mode==='car'
  const steer=held('ArrowRight','KeyD')-held('ArrowLeft','KeyA')
  const inside=running&&firstPerson
  if(mode==='car'){
    if(running){
      const {route,player:p}=simulation
      if(free&&steer)route.pick(p.d,steer)
      stepDrive(simulation,dt,{gas,brake,steer,drift})
    }
    const inCar=inside&&simulation.player.damage<100
    highway({running,simulation,t,inside:inCar,vehicle:running?wallet.data.car:preview})
    interior(mode,inCar,{speed:simulation.player.speed,body:simulation.player})
    if(running){
      rideClock(dt)
      const {points,notice,noticeTime,player:p,wreckTime,route}=simulation
      instruments(simulation,free)
      sound(document.hasFocus()?simulation:null,gas)
      const distance=p.d,milestones=Math.floor((distance-startLine)/500)
      if(free&&milestones>paid){
        wallet.earn(100*(milestones-paid));paid=milestones
        simulation.notice='+100 CR';simulation.noticeTime=1.2
      }
      ui('score').textContent=free?`${points} PTS · ${paid*100} CR`:`${points} PTS`
      ui('notice').textContent=p.damage>=100?`RECOVERING · ${Math.ceil(1.85-wreckTime)}s`:noticeTime>0?notice:''
      ui('notice').classList.toggle('hit',p.damage>=100||notice.includes('IMPACT'))
      ui('speed').textContent=Math.round(p.speed*3.6)
      ui('distance').textContent=free?`${((distance-startLine)/1000).toFixed(2)} KM`:`${Math.max(0,Math.ceil(route.goal-distance))} M`
      ui('time').textContent=free?'FREE ROAD ∞':`${Math.max(0,level().limit-clock).toFixed(1)} S`
      if(p.damage<100&&!free&&(distance>=route.goal||clock>=level().limit)){
        const won=distance>=route.goal&&clock<=level().limit
        const reward=won?Math.max(200,400+levelIndex*65+points*15):0
        if(won)wallet.earn(reward)
        select(mode,`${won?'Finish · '+clock.toFixed(2)+' s · +'+reward+' CR':'Time out'} · ${points} pts`,won)
      }
    }
    return
  }
  if(running)rideClock(dt)
  voyage(ride,player,running,firstPerson,dt,t,{gas,brake,steer,boost:keys.has('Space')})
  if(running){
    const limit=modes[mode][4]
    ui('score').textContent=free?'FREE RIDE':'GATES'
    ui('time').textContent=free?'FREE RIDE ∞':`${Math.max(0,limit-clock).toFixed(1)} S`
    ui('dial').hidden=true
    const done=!free&&ride.index>=ride.targets.length
    if(done||(!free&&clock>=limit)){
      const won=done&&clock<=limit
      if(won)wallet.earn(400+levelIndex*20)
      select(mode,won?`Finish · ${clock.toFixed(2)} s · +400 CR`:'Time out')
    }else if(free){
      const marks=Math.floor(ride.distance/500)
      if(marks>paid){wallet.earn(100*(marks-paid));paid=marks}
    }
  }else ui('dial').hidden=false
}
let clock=0
function rideClock(dt){clock+=dt}
const startReset=select
select=function(name,result,won){clock=0;startReset(name,result,won)}
requestAnimationFrame(frame)
