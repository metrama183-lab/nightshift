const canvas=document.getElementById('interior'),c=canvas.getContext('2d')
const tau=Math.PI*2,white='#e6edf2',dark='#080b10'
function grad(y,h,...colors){
  const g=c.createLinearGradient(0,y,0,y+h)
  colors.forEach((v,i)=>g.addColorStop(i/(colors.length-1),v))
  return g
}
function path(d,color,width=0){
  const p=new Path2D(d)
  if(width){c.strokeStyle=color;c.lineWidth=width;c.stroke(p)}
  else{c.fillStyle=color;c.fill(p)}
}
function box(x,y,w,h,color,r=0){
  c.fillStyle=color;c.beginPath();c.roundRect(x,y,w,h,r);c.fill()
}
function label(s,x,y,px,color=white){
  c.fillStyle=color;c.textAlign='center';c.font=`bold ${px}px monospace`;c.fillText(s,x,y)
}
function arc(x,y,r,a,b,color,w){
  c.beginPath();c.arc(x,y,r,a,b);c.lineWidth=w;c.strokeStyle=color;c.stroke()
}
function dial(x,y,r,pct,caption,accent){
  const start=.78*Math.PI,end=2.22*Math.PI
  arc(x,y,r/2,0,tau,'#090e13',r)
  arc(x,y,r,0,tau,grad(y-r,2*r,'#e1e4e4','#494e50','#919aa0'),4)
  arc(x,y,r-9,start,end,'#39434e',5)
  const a=start+(end-start)*Math.min(1,pct)
  arc(x,y,r-9,start,a,accent,5)
  for(let i=0;i<=30;i++){
    const b=start+(end-start)*i/30
    arc(x,y,r-18,b,b+.024,white,i%5?4:10)
  }
  c.save();c.translate(x,y);c.rotate(a)
  box(-4,-1.6,r-13,3.2,'#ff4b41');c.restore()
  label(caption,x,y+r*.5,11)
}
function wheel(angle,marine){
  c.save();c.translate(0,3);c.rotate(angle)
  const r=marine?186:199
  const metal=grad(-35,120,'#43474c','#d6d9dd','#555b61','#11161d')
  for(const side of [-1,1]){
    c.save();c.scale(side,1)
    path(`M42 -22 L${r} -45 L${r} 0 L44 43Z`,metal)
    if(!marine){
      path('M55 -17L165 -34L150 4L74 20Z',dark)
      for(let j=0;j<3;j++)box(88+j*19,-12-j*2,15,11,'#42484d',2)
    }
    c.restore()
  }
  arc(0,0,r,0,tau,'#020304',41)
  arc(0,0,r,0,tau,grad(-r-18,52,marine?'#995b34':'#4e5358',marine?'#422215':'#101316','#050609'),34)
  c.setLineDash([4,5]);arc(0,0,r-12,0,tau,marine?'#ce956a':'#974544',1.5);c.setLineDash([])
  if(!marine)box(-6,-r-17,12,34,'#ffc658')
  arc(0,0,31,0,tau,'#20242a',61);arc(0,0,59,0,tau,metal,3)
  label(marine?'MARINA':'N / S',0,-20,15)
  c.restore()
}
function consolePanel(x,y,value,name,color){
  box(x-83,y-48,166,103,'#050708',10)
  box(x-72,y-40,144,82,'#0b2025',5)
  for(let i=-3;i<=3;i++)box(x+i*18,y-32,10,3,color)
  label(value,x,y+6,29,color)
  label(name,x,y+30,12)
}
export function interior(mode,show,{speed,altitude,slide,boost,body}){
  canvas.hidden=!show
  document.getElementById('hud').classList.toggle('inside',show)
  if(!show)return
  const ratio=Math.min(devicePixelRatio,1.5),w=Math.round(innerWidth*ratio),h=Math.round(innerHeight*ratio)
  if(canvas.width!==w||canvas.height!==h){canvas.width=w;canvas.height=h}
  c.resetTransform();c.clearRect(0,0,w,h)
  const s=Math.min(w/820,h/755),half=w/(2*s),height=h/s
  c.setTransform(s,0,0,s,w/2,h)
  const marine=mode==='boat',jet=mode==='jet',kmh=Math.round(speed*3.6)
  const metal=grad(-230,210,'#545e6a','#191e24','#06090f')
  const accent=jet?'#89ffd1':marine?'#63dbff':'#ff724d'
  for(const k of [-1,1]){
    c.save();c.scale(k,1)
    const pillar=`M${half+20} -134 L${half*(jet?.7:.8)} ${-height-32}`
    path(pillar,marine?'#9aabb2':'#06080c',marine?17:67)
    path(pillar,marine?'#f2ffff':'#232831',marine?6:36)
    if(!marine)path(pillar,'#555b60',2)
    c.restore()
  }
  if(jet){
    const mid=-height*.51
    path(`M${-half} -230 Q${-half*.92} ${-height-60} 0 ${-height+17} Q${half*.92} ${-height-60} ${half} -230`,metal,44)
    path(`M-190 -182L-147 ${mid-123}H147L190 -182Z`,'#62ffd016')
    path(`M-190 -182L-147 ${mid-123}H147L190 -182`,'#9bd7d49c',2)
    c.save();c.translate(0,mid);c.rotate(-slide*.026)
    for(const k of [-1,1])for(let y=-72;y<=72;y+=36)box(k*46-14,y,28,1.4,accent)
    arc(0,0,9,0,tau,accent,2);box(-30,-1,21,2,accent);box(9,-1,21,2,accent)
    c.restore()
    label(`${kmh} KPH`,-104,mid-87,16,accent);label(`${Math.round(altitude)} M`,104,mid-87,16,accent)
    path(`M${-half} 0V-76L-355 -132L-282 -187L-118 -215H118L282 -187L355 -132L${half} -76V0Z`,metal)
    consolePanel(-202,-99,kmh,'SPEED',accent)
    consolePanel(202,-99,Math.round(boost*100)+'%','BOOST',accent)
    box(-110,-186,220,200,dark,18)
    c.save();c.beginPath();c.arc(0,-95,79,0,tau);c.clip();c.translate(0,-95);c.rotate(-slide*.026)
    box(-80,-80,160,80,'#235d8d');box(-80,0,160,80,'#74543a')
    for(let y=-60;y<=60;y+=15)box(-26,y,52,2,white)
    c.restore()
    arc(0,-95,80,0,tau,'#68737d',5);box(-44,-96,88,3,'#ffd145')
    return
  }
  const dash=`M${-half} 0V-119Q-370 -149 -256 -157Q-215 -238 0 -238Q215 -238 256 -157Q370 -149 ${half} -119V0Z`
  path(dash,marine?grad(-222,200,'#faf5df','#a0a7a9','#495364'):metal)
  path(dash,marine?'#566771':'#080b10',5)
  box(-218,-195,436,166,dark,60)
  dial(-96,-93,48,marine?speed/72:body.rpm/6800,marine?'KNOTS':'RPM',accent)
  dial(96,-93,48,marine?boost:kmh/220,marine?'BOOST':'KM/H',accent)
  label(marine?Math.round(speed*1.944):kmh,0,-116,42)
  label(marine?'KN':`D${body.gear} · KM/H`,0,-95,15,accent)
  if(!marine){
    label(`${Math.ceil(100-body.damage)}%`,0,-76,13,body.damage>50?'#ff5430':white)
    for(const k of [-1,1])for(let i=0;i<6;i++)box(316*k-50,-107+i*7,100,4,'#040709')
  }
  wheel(marine?slide*.075:body.side*.11,marine)
}
