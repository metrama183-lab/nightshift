import * as T from './vendor/three/build/three.module.js'

// Periodic value noise keeps the packed surface maps seamless at speed.
const seed=Float32Array.from({length:65536},()=>Math.random())
function noise(u,v,n){
  const i=Math.floor(u*n),j=Math.floor(v*n)
  const at=(x,y)=>seed[(x&n-1)+256*(y&n-1)]
  const mix=T.MathUtils.lerp
  return mix(mix(at(i,j),at(i+1,j),u*n-i),mix(at(i,j+1),at(i+1,j+1),u*n-i),v*n-j)
}
function surface(){
  const pixels=new Uint8Array(256*256*4)
  const h=(u,v)=>noise(u,v,8)+noise(u,v,32)*.5+noise(u,v,128)*.28
  for(let i=0;i<65536;i++){
    const u=(i%256)/256,v=(i>>8)/256,a=h(u,v)
    pixels.set([128+245*(a-h(u+.004,v)),128+245*(a-h(u,v+.004)),
      30+200*noise(u,v,4),Math.min(255,150+110*a)],4*i)
  }
  const tex=new T.DataTexture(pixels,256,256)
  tex.wrapS=tex.wrapT=T.RepeatWrapping
  tex.magFilter=T.LinearFilter
  tex.minFilter=T.LinearMipMapLinearFilter
  tex.generateMipmaps=tex.needsUpdate=true
  return tex
}

// Linear HDR panorama, including a moon bright enough to light polished paint.
function sky(coast){
  if(coast){
    const map=new T.TextureLoader().load('./materials/belfast_sunset_puresky-tonemapped.webp')
    map.mapping=T.EquirectangularReflectionMapping
    map.colorSpace=T.SRGBColorSpace
    return map
  }
  const w=1024,h=512,data=new Float32Array(w*h*4)
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){
    const u=x/w,v=y/h,t=Math.exp(-Math.abs(v-.5)*14)
    const cloud=noise(u,v,32)*.65+noise(u,v,128)*.35
    const r=Math.hypot((u-.246)*1.9,v-.576)
    const light=(r<.014?4:0)+.42*Math.exp(-r*48)+(Math.random()>.999&&v>.55?.6:0)
    data.set([.003+t*.25*cloud+light,.008+t*.12*cloud+light,
      .04+t*.42*cloud+light*1.3,1],(y*w+x)*4)
  }
  const tex=new T.DataTexture(data,w,h,T.RGBAFormat,T.FloatType)
  tex.mapping=T.EquirectangularReflectionMapping
  tex.needsUpdate=true
  return tex
}

function surfaceMap(name,srgb=false){
  const tex=new T.TextureLoader().load(`./materials/${name}.webp`)
  tex.wrapS=tex.wrapT=T.RepeatWrapping
  tex.anisotropy=4
  if(srgb)tex.colorSpace=T.SRGBColorSpace
  return {value:tex}
}

export function effects(scene,camera,renderer,turn,coast){
  const detail=surface()
  scene.background=sky(true)
  scene.fog=coast?new T.FogExp2(0xcb9d90,.0048):new T.FogExp2(0x967f81,.007)
  const light=new T.DirectionalLight(coast?0xffdaac:0xffdbf4,2.3)
  light.position.set(-6,9,4)
  const rim=new T.DirectionalLight(coast?0xffb371:0x1ddfff,4)
  rim.position.set(4,2,-4)
  const hemi=new T.HemisphereLight(0xbddcff,coast?0x574539:0xff397b,1.35)
  scene.add(light,rim,hemi)
  const mirror=camera.clone(),reflection=new T.WebGLRenderTarget(1,1)
  const frame=new T.WebGLRenderTarget(1,1,{
    type:renderer.extensions.has('EXT_color_buffer_float')?T.HalfFloatType:T.UnsignedByteType
  })
  const uniforms={turn,detail:{value:detail},mirror:{value:reflection.texture},
    water:{value:0},clock:{value:0},vehicle:{value:new T.Vector3()},
    image:{value:frame.texture},blur:{value:0},pixel:{value:new T.Vector2()}}
  uniforms.shade={value:0}
  uniforms.heading={value:new T.Vector2()}
  if(coast)Object.assign(uniforms,{
    asphalt:surfaceMap('asphalt_02-Diffuse',true),rubber:surfaceMap('asphalt_02-arm'),
    stone:surfaceMap('asphalt_02-nor_gl'),iron:surfaceMap('water_manhole_cover-Diffuse',true),
    brake:{value:0}
  })
  const road=new T.Mesh(coast||new T.PlaneGeometry(740,740),new T.ShaderMaterial({
    uniforms,defines:coast?{COAST:1}:{},
    vertexShader:`
      uniform float turn;
      varying vec3 world;
      varying vec4 clip;
      varying vec2 lane;
      void main(){
        world=(modelMatrix*vec4(position,1.)).xyz;
        #ifdef COAST
        lane=uv;
        #else
        lane=world.xz;
        #endif
        gl_Position=clip=projectionMatrix*viewMatrix*vec4(world,1.);
      }`,
    fragmentShader:`
      uniform sampler2D detail,mirror;
      uniform float water,clock,turn,shade;
      uniform vec3 vehicle;
      uniform vec2 heading;
      #ifdef COAST
      uniform sampler2D asphalt,stone,rubber,iron;
      uniform float brake;
      #endif
      varying vec3 world;
      varying vec4 clip;
      varying vec2 lane;
      void main(){
        vec2 uv=lane*vec2(.1,.07);
        vec4 maps=texture2D(detail,uv);
        vec2 n=maps.rg-.5;
        if(water>.5){
          n+=texture2D(detail,uv*vec2(.55,2.3)+clock*.08).rg-.5;
        }else n+=texture2D(detail,uv*6.).rg-.5;
        #ifdef COAST
        vec2 st=world.xz*.20;
        vec3 arm=texture2D(rubber,st).rgb;
        n=(texture2D(stone,st).rg-.5)*.65;
        maps.b=arm.g;
        #endif
        vec3 normal=normalize(vec3(n.x,1.,n.y));
        vec3 view=normalize(cameraPosition-world);
        float fresnel=pow(1.-clamp(dot(normal,view),0.,1.),3.);
        float rough=maps.b*(1.-water*.75);
        vec2 q=clip.xy/clip.w*vec2(.5,-.5)+.5+n*vec2(.11,.27)*(.5+rough+water);
        vec2 spread=vec2(.006,.042)*rough;
        vec3 color=texture2D(mirror,q).rgb*.5+
          .25*(texture2D(mirror,q+spread).rgb+texture2D(mirror,q-spread).rgb);
        color=color*(.48+fresnel*.4+water*.25)*(1.-rough*.63)+vec3(.004,.009,.023);
        color*=maps.a;
        // Soft contact shadow and tail-light spill.
        vec2 d=world.xz-vehicle.xz;
        float gap=dot(d,heading);
        d=vec2(dot(d,vec2(-heading.y,heading.x)),-gap);
        #ifdef COAST
        float side=abs(lane.x);
        float dash=0.,edge=0.;
        if(lane.y<500.){
          dash=(1.-smoothstep(.055,.095,abs(side-2.43)))*step(mod(lane.y,10.),4.);
          edge=1.-smoothstep(.064,.11,abs(side-7.18));
        }else{
          vec2 grid=abs(vec2(lane.x,lane.y-1000.));
          dash=step(14.,max(grid.x,grid.y))*step(max(grid.x,grid.y),17.)*
            step(min(grid.x,grid.y),7.)*step(mod(min(grid.x,grid.y),1.1),.58);
        }
        vec3 asphaltColor=texture2D(asphalt,st).rgb;
        float grain=clamp(asphaltColor.r*3.4,.14,.85);
        color=color*(.08+fresnel*.48)*(1.-.46*arm.g)+asphaltColor*.68*arm.r;
        float tyre=abs(mod(lane.x+2.43,4.86)-2.43);
        if(lane.y<500.){
          color*=1.-.22*exp(-abs(tyre-.85)*4.)-.44*smoothstep(6.8,7.82,side);
          float penumbra=sin(lane.y*.21+lane.x*.6)+sin(lane.y*.89)*.35;
          color*=1.-.32*smoothstep(2.,7.5,side+penumbra*1.2);
        }
        vec2 lid=vec2(lane.x-.66,mod(lane.y+4.,24.)-12.);
        float r=length(lid);
        if(lane.y<500.&&r<.54){
          vec2 p=abs(fract(lid*14.)-.5);
          vec3 rust=texture2D(iron,lid*.85+.5).rgb;
          vec3 metal=vec3(.044)+rust*.47+step(.35,max(p.x,p.y))*.046;
          color=r>.49?vec3(.012):r>.437?vec3(.22):r>.403?vec3(.01):metal*.52;
        }
        color+=grain*(dash*vec3(.51)+edge*vec3(.78,.52,.17));
        color*=1.-.44*shade;
        color+=vec3(.19,.142,.083)*exp(-abs(side-5.)*.8)*shade*(.6+.4*sin(lane.y*1.57));
        color+=vec3(.23,.245,.26)*smoothstep(1.,4.,gap)*exp(-abs(gap-7.)*.18-side*.33);
        color=mix(color,mix(vec3(.6,.36,.28),vec3(.043,.03,.023),shade),smoothstep(46.,230.,length(d)));
        color+=vec3(.35,.004,.001)*brake*exp(-abs(abs(d.x)-.8)*2.-abs(d.y-2.8)*.4);
        #endif
        float shadow=dot(d*vec2(.74,.39),d*vec2(.74,.39));
        color*=1.-.89*exp(-shadow-max(0.,vehicle.y)*.25);
        color+=vec3(.66,.002,.045)*exp(-abs(abs(d.x)-.83)*4.-abs(d.y-2.35)-max(0.,vehicle.y));
        // Approximate light scattering through the thin crests of the wake.
        float wake=abs(abs(d.x)-.82-.33*d.y+n.x);
        color+=water*vec3(.09,.57,.73)*exp(-wake*5.-abs(d.y)*.24)*smoothstep(0.,1.,d.y);
        #ifdef COAST
        gl_FragColor=vec4(color,1.);
        #else
        gl_FragColor=vec4(mix(color+vec3(.005,.032,.044),vec3(.31,.22,.23),smoothstep(62.,217.,length(d))),1.);
        #endif
      }`
  }))
  if(!coast){
    road.rotation.x=-Math.PI/2
    road.position.z=-100
  }
  scene.add(road)

  const rain=new T.BufferGeometry(), drops=new Float32Array(360*6)
  rain.setAttribute('position',new T.BufferAttribute(drops,3))
  const streaks=new T.LineSegments(rain,new T.LineBasicMaterial({
    color:0x9aeaff,transparent:true,opacity:.29,depthWrite:false
  }))
  streaks.frustumCulled=false
  scene.add(streaks)
  const post=new T.Scene(),lens=new T.OrthographicCamera(-1,1,1,-1,0,1)
  post.add(new T.Mesh(new T.PlaneGeometry(2,2),new T.ShaderMaterial({
    uniforms,
    vertexShader:`varying vec2 v;void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}`,
    fragmentShader:`
      uniform sampler2D image;
      uniform float blur;
      uniform vec2 pixel;
      varying vec2 v;
      void main(){
        vec2 r=v-.5;
        float edge=dot(r,r);
        vec3 c=texture2D(image,v).rgb;
        vec3 glow=vec3(0.);
        for(int i=1;i<=6;i++){
          float f=float(i);
          c+=texture2D(image,v-r*edge*blur*f).rgb;
          vec2 p=vec2(cos(f*2.4),sin(f*2.4))*pixel*f*2.;
          glow+=max(texture2D(image,v+p).rgb-.36,0.);
        }
        c=(c/7.+glow*.083)*vec3(1.06,1.04,1.18);
        c=c*(1.44-edge*1.36)/(1.+.48*c);
        gl_FragColor=vec4(pow(c,vec3(.52)),1.);
      }`
  })))
  const aim=new T.Vector3()
  const reduce=matchMedia('(prefers-reduced-motion: reduce)')
  return (player,boat,speed,t,drive)=>{
    const {width:w,height:h}=renderer.domElement
    frame.setSize(w,h)
    reflection.setSize(Math.ceil(w/2),Math.ceil(h/2))
    uniforms.pixel.value.set(1/w,1/h)
    uniforms.water.value=Number(boat)
    uniforms.clock.value=t
    uniforms.vehicle.value.copy(player.position)
    if(boat){
      road.position.set(player.position.x,0,player.position.z)
      uniforms.heading.value.set(Math.sin(drive.angle),-Math.cos(drive.angle))
    }
    if(coast){
      uniforms.vehicle.value.y=0
      uniforms.heading.value.set(Math.sin(drive.angle),-Math.cos(drive.angle))
      uniforms.brake.value=Number(drive.braking)
      const dark=uniforms.shade.value=drive.dark
      light.intensity=1.65-dark*.96
      rim.intensity=2.1-dark*1.92
      hemi.intensity=1.25-dark*.74
      scene.fog.color.set(0xcb9d90).lerp(new T.Color(0x413124),dark)
      streaks.visible=false
    }
    uniforms.blur.value=reduce.matches?0:Math.max(0,speed-18)*.00038
    for(let i=0;i<drops.length;i+=6){
      drops[i]=drops[i+3]=camera.position.x+seed[i]*32-16
      drops[i+1]=camera.position.y+((seed[i+1]*20+t*10)%20)*-1+10
      drops[i+4]=drops[i+1]-.26
      drops[i+2]=camera.position.z-32+(seed[i+2]*32+turn.value)%32
      drops[i+5]=drops[i+2]+speed*.012
    }
    rain.attributes.position.needsUpdate=true
    mirror.copy(camera)
    camera.getWorldDirection(aim)
    if(coast){
      const normal=drive.normal
      mirror.position.addScaledVector(normal,drive.air?-2*camera.position.y:-2*normal.dot(camera.position.clone().sub(player.position)))
      aim.reflect(normal)
    }else{
      mirror.position.y*=-1
      aim.y*=-1
    }
    if(camera.view?.enabled)mirror.view.offsetY*=-1
    mirror.updateProjectionMatrix()
    mirror.lookAt(aim.add(mirror.position))
    road.visible=streaks.visible=false
    renderer.setRenderTarget(reflection)
    renderer.render(scene,mirror)
    road.visible=true
    streaks.visible=!coast
    renderer.setRenderTarget(frame)
    renderer.render(scene,camera)
    renderer.setRenderTarget(null)
    renderer.render(post,lens)
  }
}
