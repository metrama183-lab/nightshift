import * as T from './vendor/three/build/three.module.js'

// Smooth elliptical cross-sections for hulls, wings, glazing and nacelles.
export function craft(scene,jet,color,variant=0){
  const g=new T.Group()
  scene.add(g)
  const finish=(color,reflectivity=.12)=>new T.MeshPhongMaterial({color,
    envMap:scene.background,combine:T.MixOperation,reflectivity,
    side:T.DoubleSide,specular:0x69717e,shininess:105})
  const luminous=color=>new T.MeshBasicMaterial({color:new T.Color(color).multiplyScalar(3)})
  const paint=finish(color),white=finish(0xe2e7e6),steel=finish(0x79818e,.46)
  const glass=finish(0x081726,.42),black=finish(0x0f1520,.09),red=luminous(0xff2916)
  const mesh=(geo,m,x=0,y=0,z=0)=>{
    const obj=new T.Mesh(geo,m)
    obj.position.set(x,y,z);g.add(obj)
    return obj
  }
  function shell(mat,sections,axis='z',chine=false){
    const lines=sections.map(([z,w,y,h,x=0])=>Array.from({length:32},(_,i)=>{
      const a=i*Math.PI/16
      const u=w*Math.cos(a)*(chine&&Math.sin(a)<0?1+.38*Math.sin(a):1)
      const v=h*(chine?Math.min(.54,Math.sin(a)*1.6):Math.sin(a))
      return axis==='x'?new T.Vector3(z,y+v,x+u):
        axis==='y'?new T.Vector3(x+u,z,y+v):new T.Vector3(x+u,y+v,z)
    }))
    const rails=lines[0].map((_,j)=>new T.CatmullRomCurve3(lines.map(row=>row[j])))
    const pos=[],indices=[]
    for(let i=0;i<=24;i++)for(let j=0;j<32;j++){
      pos.push(...rails[j].getPoint(i/24).toArray())
      if(i){
        const a=i*32+j,b=i*32+(j+1)%32
        indices.push(a-32,b-32,a,b-32,b,a)
      }
    }
    const geo=new T.BufferGeometry()
    geo.setAttribute('position',new T.Float32BufferAttribute(pos,3))
    geo.setIndex(indices);geo.computeVertexNormals()
    return mesh(geo,mat)
  }
  function tube(m,r,points){
    const spline=new T.CatmullRomCurve3(points.map(p=>new T.Vector3(...p)))
    mesh(new T.TubeGeometry(spline,20,r,8),m)
  }
  function oval(m,x,y,z,w,h,l){
    mesh(new T.SphereGeometry(1,24,15),m,x,y,z).scale.set(w,h,l)
  }
  if(jet){
    const span=[4.52,4.96,3.94][variant],sweep=[1.72,1.05,2.45][variant]
    shell(paint,[[-5.05-variant*.26,0,.01,0],[-2,.54,.03,.44],[-.6,.76,.02,.61],[1,.81,.04,.53],[2.52,.31,.14,.21],[3.21,0,.13,0]])
    oval(glass,0,.52,-1.05,.44,.43,1.38)
    tube(steel,.027,[[-.44,.52,-1.18],[-.31,.84,-1.18],[0,.95,-1.18],[.31,.84,-1.18],[.44,.52,-1.18]])
    for(const k of [-1,1]){
      shell(paint,[[k*.31,2.18,0,.265,.42],[k*1.48,1.31,0,.13,.94],
        [k*span*.85,.53,-.1,.045,sweep-.14],[k*span*.96,.27,-.065,.028,sweep],[k*span,0,-.06,0,sweep+.04]],'x')
      shell(black,[[k*1.04,.55,.05,.068,2.27],[k*1.68,.53,.04,.05,2.58],[k*2.14,0,.12,0,2.91]],'x')
      shell(paint,[[.04,1.17,1.64,.115,k*.69],[.63,.76,1.95,.088,k*.95],
        [1.51,.39,2.4,.037,k*1.36],[1.61,.27,2.46,.012,k*1.4]],'y')
      tube(black,.034,[[k*.68,.21,2.81],[k*1.14,1.09,2.8],[k*1.4,1.61,2.73]])
      tube(steel,.022,[[k*1.25,.11,2.12],[k*span*.8,-.04,sweep+.46],[k*span*.95,-.045,sweep+.2]])
      oval(luminous(k<0?0xff2931:0x12ffae),k*span*.96,-.043,sweep,.073,.05,.16)
      if(variant===2)shell(paint,[[k*.38,.58,0,.08,-1.73],[k*1.72,.09,.1,.04,-1.25]],'x')
      if(variant===1)oval(steel,k*span*.76,-.23,sweep-.24,.14,.17,1.28)
      const x=k*.64
      shell(steel,[[-1.5,.18,-.11,.17,x],[-.52,.51,-.1,.46,x],[1.91,.49,-.09,.48,x],[2.71,.43,-.08,.42,x]])
      for(const [r,z,m] of [[.448,2.6,black],[.412,2.81,steel],[.374,2.89,black]]){
        mesh(new T.CylinderGeometry(r,r*.96,.25,36).rotateX(Math.PI/2),m,x,-.08,z)
      }
      for(const [r,m] of [[.3,luminous(0xff6a12)],[.22,luminous(0xffd288)],[.108,black]])
        mesh(new T.TorusGeometry(r,.03,8,36),m,x,-.08,3.025)
      oval(luminous(0x64d9ff),x,-.08,3.04,.1,.1,.16)
    }
    return g
  }
  // Open powerboat: flared bow, wraparound windshield, gunwales and transom.
  const leather=finish(0xd9c8a7,.025),deck=finish(0x99542f,.025)
  const trim=variant?paint:finish(0x102b4a,.05)
  const bow=-4.02-variant*.24
  shell(trim,[[bow,0,1.11,0],[-2.56,.88,.76,.74],[-.75,1.19,.57,.9],[1.8,1.24,.49,.83],[2.57,1.18,.47,.81],[2.62,0,.38,0]],'z',true)
  shell(white,[[bow,0,1.12,0],[-2.6,.88,1.06,.18],[0,1.21,.93,.13],[2.55,1.18,.84,.13],[2.61,0,.83,0]],'z',true)
  shell(deck,[[-.6,.95,1,.015],[1.9,1.1,.98,.05],[2.51,1.05,.94,.03]],'z',true)
  shell(glass,[[-1.96,0,1,0],[-1.44,.83,1.13,.25],[-.86,.99,1.27,.39],[-.67,.97,1.18,.22]],'z')
  tube(steel,.027,[[-.98,1.02,-.47],[-.78,1.52,-.78],[0,1.66,-.86],[.78,1.52,-.78],[.98,1.02,-.47]])
  for(const k of [-1,1]){
    tube(steel,.031,[[0,1.24,-3.73],[k*.82,1.39,-2.33],[k*1.11,1.13,-.84],[k*1.19,.89,2.15]])
    tube(steel,.024,[[0,1.13,bow],[k*1,.93,-2.12],[k*1.22,.85,.2],[k*1.16,.76,2.49]])
    tube(white,.018,[[k*1,.64,-2.12],[k*1.22,.64,.2],[k*1.18,.61,2.49]])
    shell(leather,[[.98,.37,.32,.15,k*.49],[1.45,.36,.44,.136,k*.49],[1.53,.25,.45,.093,k*.49]],'y')
    oval(leather,k*.5,1.08,1.41,.49,.15,.52)
    oval(red,k*.99,.76,2.58,.124,.033,.045)
    for(const j of [1,2,3,4,5])tube(black,.006,[[k*.199*j,1.017,1.57],[k*.199*j,.964,2.46]])
  }
  const count=variant+1
  for(let j=0;j<count;j++){
    const x=(j-(count-1)/2)*.64
    shell(black,[[-.24,.083,2.73,.15,x],[.4,.15,2.65,.22,x],[.79,.305,2.63,.41,x],
      [1.21,.26,2.57,.34,x],[1.28,0,2.51,0,x]],'y')
    tube(trim,.044,[[x-.27,.96,2.74],[x,.97,3.017],[x+.27,.96,2.74]])
    oval(steel,x,.78,3.046,.145,.039,.012)
  }
  if(variant===2){
    tube(white,.068,[[-1,.91,.45],[-.91,1.86,.11],[0,2.01,.01],[.91,1.86,.11],[1,.91,.45]])
    oval(trim,0,2,.045,1.08,.088,.91)
  }
  return g
}
