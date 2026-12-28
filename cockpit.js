import {block,edge,itinerary,levels,startLine} from './routes.mjs?v=repo1'

const ui=id=>document.getElementById(id)
const chart=ui('map').getContext('2d'),size=ui('map').width
function preview(route){
  const points=[]
  for(let d=startLine;d<route.goal;d+=4)points.push(route.pose(d))
  points.push(route.pose(route.goal))
  const xs=points.map(p=>p.x),zs=points.map(p=>p.z)
  const cx=(Math.max(...xs)+Math.min(...xs))/2,cz=(Math.max(...zs)+Math.min(...zs))/2
  const scale=Math.min(159/(Math.max(...xs)-Math.min(...xs)),102/(Math.max(...zs)-Math.min(...zs)))
  const xy=p=>[100+(p.x-cx)*scale,70+(p.z-cz)*scale]
  const path=points.map(p=>xy(p).map(Math.round).join(',')).join(' ')
  const [sx,sy]=xy(points[0])
  const arrows=route.list.slice(0,-1).filter((l,i)=>i%Math.ceil(route.list.length/9)===0).map(l=>{
    const p=route.pose(l.start+151),[x,y]=xy(p)
    return `<path transform="translate(${x} ${y}) rotate(${p.a*180/Math.PI})" d="M-5 4L0 -4L5 4" fill="none" stroke="#dcff44" stroke-width="3"/>`
  }).join('')
  return `<svg viewBox="0 0 200 140" aria-hidden="true">
    <polyline points="${path}" fill="none" stroke="#e5efff" stroke-width="4.2" stroke-linejoin="round"/>
    ${arrows}<circle cx="${sx}" cy="${sy}" r="7.5" fill="#ff354a" stroke="white" stroke-width="2"/>
  </svg>`
}
export function routePicker(change){
  const dialog=ui('routes'),cards=levels.map((level,i)=>{
    const route=itinerary(level),button=document.createElement('button')
    button.innerHTML=`${preview(route)}${level.name}<span>${((route.goal-startLine)/1000).toFixed(2)} km · ${level.limit} s</span>`
    button.onclick=()=>{dialog.close();change(i)}
    ui('circuits').append(button)
    return button
  })
  ui('level').onclick=()=>{
    dialog.showModal()
    cards.find(c=>c.getAttribute('aria-pressed')==='true').focus()
  }
  return index=>{
    cards.forEach((b,i)=>b.setAttribute('aria-pressed',i===index))
    ui('level').innerHTML=cards[index].querySelector('svg').outerHTML+levels[index].name
  }
}
export function map(sim){
  const {route,player}=sim,p=route.pose(player.d)
  const scale=size/750
  const x=Math.round(p.x/block),z=Math.round(p.z/block)
  chart.save()
  chart.fillStyle='#0c1525'
  chart.fillRect(0,0,size,size)
  chart.translate(size/2,size*.68)
  chart.scale(scale,scale)
  chart.rotate(-p.a)
  chart.translate(-p.x,-p.z)
  function draw(coords,color,w){
    chart.beginPath()
    for(const q of coords)chart.lineTo(q.x,q.z)
    chart.strokeStyle=color;chart.lineWidth=w;chart.stroke()
  }
  if(route.course){
    const loop=[]
    for(let d=0;d<=route.goal;d+=5)loop.push(route.pose(d))
    draw(loop,'#526678',25)
  }else for(let i=x-2;i<=x+2;i++)for(let j=z-2;j<=z+2;j++){
    for(const k of [0,1]){
      const e=edge(i,j,k)
      const a={x:i*block,z:j*block}
      draw([a,{x:a.x+block*k,z:a.z-block*(1-k)}],
        e.kind==='Underpass'?'#886d5a':'#505f74',22)
    }
  }
  const trace=[]
  for(let d=player.d-125;d<Math.min(route.goal,player.d+520);d+=5){
    const q=route.pose(d)
    trace.push(q)
    if(d===player.d){
      draw(trace,'#3b8299',13)
      trace.splice(0,trace.length-1)
    }
  }
  draw(trace,'#4efcff',14)
  for(const car of sim.cars){
    const q=route.pose(car.d)
    chart.fillStyle='#ffd09a'
    chart.fillRect(q.x-5,q.z-5,10,10)
  }
  if(route.goal-player.d<510){
    const q=route.pose(route.goal)
    chart.fillStyle='white';chart.fillRect(q.x-16,q.z-16,32,32)
  }
  chart.restore()
  chart.save()
  chart.translate(size*.5,size*.68)
  chart.rotate(player.yaw)
  chart.beginPath();chart.arc(0,0,12,0,Math.PI*2)
  chart.strokeStyle='white';chart.lineWidth=4;chart.stroke()
  chart.fillStyle='#ff354a';chart.fill();chart.restore()
}
const dial=ui('dial').getContext('2d')
function speedometer(speed){
  const v=speed*3.6,c=dial
  c.clearRect(0,0,600,330)
  c.save();c.translate(300,287)
  const angle=k=>Math.PI*(1+k/240)
  function line(a,b,r,color,w){
    c.strokeStyle=color;c.lineWidth=w;c.beginPath()
    c.ellipse(0,0,278*r,246*r,0,angle(a),angle(b));c.stroke()
  }
  const bg=c.createLinearGradient(0,-255,0,27)
  bg.addColorStop(0,'#07111af7');bg.addColorStop(1,'#0d1524c7')
  c.fillStyle=bg;c.beginPath();c.ellipse(0,0,285,257,0,Math.PI,2*Math.PI)
  c.lineTo(285,28);c.lineTo(-285,28);c.closePath();c.fill()
  line(0,240,1,'#7e919f',5);line(0,240,.95,'#263545',11)
  line(0,Math.min(v,240),.95,'#4efcff',11);line(200,240,.95,'#ff4d33',11)
  c.textAlign='center';c.font='bold 24px system-ui'
  for(let n=0;n<=240;n+=5){
    const a=angle(n),x=278*Math.cos(a),y=246*Math.sin(a)
    const big=n%20===0,r=big?.81:.87
    c.strokeStyle=c.fillStyle=n>=200?'#ff725b':'#e8f0fb'
    c.lineWidth=big?4:2;c.beginPath();c.moveTo(x*.91,y*.91);c.lineTo(x*r,y*r);c.stroke()
    if(big)c.fillText(n,x*.72,y*.72+7)
  }
  c.save();c.scale(1,.89);c.rotate(angle(Math.min(v,240)))
  c.fillStyle='#ff552f';c.beginPath();c.moveTo(22,-9);c.lineTo(254,0);c.lineTo(22,9);c.fill()
  c.restore()
  c.fillStyle='#091523';c.beginPath();c.arc(0,0,95,Math.PI,2*Math.PI);c.fill()
  c.fillStyle='white';c.font='italic 900 74px system-ui';c.fillText(Math.round(v),0,-15)
  c.font='bold 21px monospace';c.fillStyle='#b5ccd9';c.fillText('KM/H',0,12)
  c.restore()
}
export function instruments(sim,free){
  const {route,player:p}=sim,l=route.active
  const remaining=l.entry-p.d
  ui('turn').textContent=!free&&remaining>0&&route.goal>l.entry?
    `${['←','↑','→'][l.choice+1]} ${Math.ceil(remaining)} m`:''
  const pose=route.pose(p.d)
  ui('district').textContent=pose.kind==='Crossing'?'Junction':pose.kind
  ui('gear').textContent=`D${p.gear}`
  ui('gear').classList.toggle('shifting',p.shift>0)
  ui('rev').style.width=`${p.rpm/68}%`
  ui('health').textContent=p.damage>=100?'WRECKED':`BODY  ${Math.ceil(100-p.damage)}%`
  ui('health').classList.toggle('critical',p.damage>50)
  speedometer(p.speed)
  map(sim)
}

// Four-cylinder firing frequency follows crankshaft speed, including shifts.
let audio,mix,engine,filter,noise,muted=false,lastImpact=0,ignition
export function startSound(){
  if(!window.AudioContext)return
  if(!audio){
    audio=new AudioContext()
    mix=audio.createGain();mix.gain.value=0;mix.connect(audio.destination)
    filter=audio.createBiquadFilter();filter.frequency.value=320;filter.connect(mix)
    engine=[1,.5,2.01].map((multiple,i)=>{
      const osc=audio.createOscillator(),gain=audio.createGain()
      osc.type=i===1?'sine':'sawtooth'
      gain.gain.value=[.44,.56,.13][i]
      osc.connect(gain);gain.connect(filter);osc.start()
      return {osc,multiple}
    })
    noise=audio.createBuffer(1,audio.sampleRate*.4,audio.sampleRate)
    const data=noise.getChannelData(0)
    for(let i=0;i<data.length;i++)data[i]=(Math.random()*2-1)*(1-i/data.length)**3
  }
  audio.resume()
  if(muted)return
  const now=audio.currentTime
  ignition=audio.createGain()
  ignition.connect(audio.destination)
  ignition.gain.setValueAtTime(.001,now)
  ignition.gain.exponentialRampToValueAtTime(.34,now+.16)
  ignition.gain.exponentialRampToValueAtTime(.001,now+1.64)
  const exhaust=audio.createBiquadFilter()
  exhaust.frequency.value=420
  exhaust.connect(ignition)
  for(const f of [1,1.98,.503]){
    const osc=audio.createOscillator()
    osc.type=f<1?'sine':'triangle'
    osc.frequency.setValueAtTime(35*f,now)
    osc.frequency.exponentialRampToValueAtTime(139*f,now+.29)
    osc.frequency.exponentialRampToValueAtTime(33*f,now+1.36)
    osc.connect(exhaust)
    osc.start(now);osc.stop(now+1.65)
  }
  const starter=audio.createBufferSource()
  starter.buffer=noise;starter.connect(exhaust);starter.start(now)
}
export function sound(sim,gas){
  if(!audio)return
  const t=audio.currentTime
  if(!sim||muted){
    mix.gain.setTargetAtTime(0,t,.03)
    if(ignition){
      ignition.gain.cancelScheduledValues(t)
      ignition.gain.setTargetAtTime(0,t,.025)
      ignition=null
    }
    return
  }
  const p=sim.player
  for(const {osc,multiple} of engine)osc.frequency.setTargetAtTime(p.rpm/30*multiple,t,.042)
  filter.frequency.setTargetAtTime((gas?210:96)+p.rpm*.097,t,.07)
  mix.gain.setTargetAtTime((gas?.155:.09)*(p.shift?.45:1),t,.04)
  if(sim.impact>lastImpact+.1){
    const hit=audio.createBufferSource(),bass=audio.createBiquadFilter(),vol=audio.createGain()
    hit.buffer=noise;vol.gain.value=.52*sim.impact
    bass.frequency.value=880
    hit.connect(bass);bass.connect(vol);vol.connect(audio.destination);hit.start()
  }
  lastImpact=sim.impact
}
ui('sound').onclick=()=>{
  muted=!muted
  ui('sound').textContent=muted?'MUTED':'SOUND'
}
