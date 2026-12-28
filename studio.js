import * as T from './vendor/three/build/three.module.js'

export function studio(renderer){
  const scene=new T.Scene(),camera=new T.PerspectiveCamera(38,1,.1,80)
  scene.background=new T.Color(0x142238)
  scene.fog=new T.Fog(0x142238,12,38)
  const floor=new T.Mesh(new T.CircleGeometry(55,96),new T.MeshStandardMaterial({color:0x1e2b39,roughness:.62}))
  floor.rotation.x=-Math.PI/2
  scene.add(floor,new T.HemisphereLight(0xd9efff,0x596370,1.6))
  for(const [x,y,z,color] of [[3,6,2,0xffffff],[-6,3,-5,0x7bcaff],[1,2,-8,0xffcf99]]){
    const light=new T.DirectionalLight(color,2.3)
    light.position.set(x,y,z);scene.add(light)
  }
  const stage=new T.Group()
  const ring=new T.Mesh(new T.RingGeometry(.993,1,128),new T.MeshBasicMaterial({color:0x9ad4e8}))
  ring.rotation.x=-Math.PI/2
  const shade=new T.Mesh(new T.PlaneGeometry(2,2),new T.ShaderMaterial({
    transparent:true,depthWrite:false,
    vertexShader:`varying vec2 v;void main(){v=uv*2.-1.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:`varying vec2 v;void main(){gl_FragColor=vec4(.002,.005,.009,.95*(1.-smoothstep(.22,1.,length(v*v))));}`
  }))
  shade.rotation.x=-Math.PI/2;shade.position.y=.004
  stage.position.y=.01;stage.add(ring,shade);scene.add(stage)
  const zone=document.getElementById('orbit')
  let yaw=.82,pitch=.27,zoom=1,drag
  zone.onpointerdown=e=>{drag=[e.clientX,e.clientY];zone.setPointerCapture(e.pointerId)}
  zone.onlostpointercapture=()=>drag=null
  zone.onpointermove=e=>{
    if(!drag)return
    yaw+=(drag[0]-e.clientX)*.009
    pitch=T.MathUtils.clamp(pitch+(e.clientY-drag[1])*.006,.045,1.3)
    drag=[e.clientX,e.clientY]
  }
  zone.onwheel=e=>{e.preventDefault();zoom=T.MathUtils.clamp(zoom+e.deltaY*.001,.72,1.5)}
  zone.onkeydown=e=>{
    if(e.key==='ArrowLeft')yaw-=.22
    if(e.key==='ArrowRight')yaw+=.22
  }
  return (model,mode)=>{
    const jet=mode==='jet',boat=mode==='boat'
    const size=jet?5.7:boat?3.96:2.92
    camera.aspect=innerWidth/innerHeight
    const distance=zoom*size*Math.max(2.84,3.35/camera.aspect)
    const r=distance*Math.cos(pitch)
    camera.position.set(r*Math.sin(yaw),distance*Math.sin(pitch)+size*.27,r*Math.cos(yaw))
    camera.lookAt(0,size*.23,0)
    camera.updateProjectionMatrix()
    stage.scale.setScalar(size)
    shade.scale.set(jet?.82:.58,.95,1)
    const parent=model.parent,position=model.position.clone(),rotation=model.rotation.clone(),visible=model.visible
    scene.add(model)
    model.visible=true
    model.position.set(0,jet?.92:boat?.42:0,0);model.rotation.set(0,0,0)
    renderer.render(scene,camera)
    model.position.copy(position);model.rotation.copy(rotation);model.visible=visible
    parent.add(model)
  }
}
