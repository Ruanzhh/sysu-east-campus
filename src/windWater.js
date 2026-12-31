import { Reflector } from 'three/addons/objects/Reflector.js'
import { T } from './engine.js'
import clouds from './windClouds.webp'

// The cumulus panorama is a cylindrical bake of a lit procedural cloud volume.
// Keep a plain gradient underneath until the embedded WebP has decoded.
export function summerSky(loaded) {
  const ready = { value: 0 }
  const air = new T.TextureLoader().load(clouds, () => {
    ready.value = 1
    loaded()
  })
  air.colorSpace = T.SRGBColorSpace
  air.wrapS = T.RepeatWrapping
  return new T.ShaderMaterial({
    side: T.BackSide,
    depthTest: false,
    depthWrite: false,
    uniforms: { air: { value: air }, ready },
    vertexShader:
      'varying vec3 d;void main(){d=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: `
    varying vec3 d;
    uniform sampler2D air;
    uniform float ready;
    void main(){
      vec3 v=normalize(d);
      float h=asin(clamp(v.y,0.,1.));
      vec2 uv=vec2(atan(v.x,v.z)*.15915494+.49,h*.848826);
      vec3 base=mix(vec3(.57,.85,1.),vec3(.02,.23,.9),smoothstep(0.,.54,h));
      float seam=abs(fract(uv.x+.5)-.5);
      vec3 rgb=mix(base,textureLod(air,uv,0.).rgb,ready*smoothstep(0.,.025,seam));
      float s=max(0.,dot(v,normalize(vec3(-42.,65.,34.))));
      rgb=mix(vec3(.56,.817,.98),rgb,smoothstep(-.02,.07,v.y));
      gl_FragColor=vec4(rgb+vec3(1.,.88,.73)*(.27*pow(s,9.)+.8*pow(s,110.)+1.2*smoothstep(.9994,.9998,s)),1.);
      #include <colorspace_fragment>
    }`,
  })
}

export function windWater(root, land, random) {
  const time = { value: 0 }
  const tex = new T.DataTexture(
    Uint8Array.from({ length: 256 * 256 }, () => random() * 256),
    256,
    256,
    T.RedFormat,
  )
  tex.wrapS = tex.wrapT = T.RepeatWrapping
  tex.magFilter = T.LinearFilter
  tex.generateMipmaps = true
  tex.minFilter = T.LinearMipmapLinearFilter
  tex.needsUpdate = true
  function material(fragmentShader) {
    const uniforms = T.UniformsUtils.clone(T.UniformsLib.fog)
    Object.assign(uniforms, {
      time,
      grain: { value: tex },
      coast: { value: land.coast },
      bounds: { value: land.bounds },
    })
    return new T.ShaderMaterial({
      uniforms,
      side: T.DoubleSide,
      fog: true,
      vertexShader: `
    #include <common>
    #include <logdepthbuf_pars_vertex>
    #include <fog_pars_vertex>
    #ifdef BASIN_REFLECTION
    uniform mat4 textureMatrix;
    varying vec4 mirrorPoint;
    #endif
    varying vec3 wp;
    varying vec2 coord;
    void main(){
     #ifdef BASIN_REFLECTION
     mirrorPoint=textureMatrix*vec4(position,1.);
     #endif
     coord=uv;
     wp=(modelMatrix*vec4(position,1.)).xyz;
     vec4 mvPosition=viewMatrix*vec4(wp,1.);
     gl_Position=projectionMatrix*mvPosition;
     #include <logdepthbuf_vertex>
     #include <fog_vertex>
    }`,
      fragmentShader: `
    #include <fog_pars_fragment>
    #include <logdepthbuf_pars_fragment>
    varying vec3 wp;
    varying vec2 coord;
    #ifdef BASIN_REFLECTION
    uniform sampler2D tDiffuse;
    varying vec4 mirrorPoint;
    uniform float mirrorStrength;
    #endif
    uniform float time;
    uniform sampler2D grain;
    uniform sampler2D coast;
    uniform vec4 bounds;
    float n(vec2 p){return texture2D(grain,p/256.).r;}
    void main(){
     #include <logdepthbuf_fragment>
     ${fragmentShader}
     #include <colorspace_fragment>
     #include <fog_fragment>
    }`,
    })
  }
  const sea = material(`
    vec3 view=normalize(cameraPosition-wp);
    vec2 q=wp.xz;
    float a=n(q*vec2(.49,1.28)+time*vec2(.38,.63));
    float b=n(q*vec2(1.16,3.92)+vec2(a*.67,-time*.91));
    float c=n(q.yx*vec2(3.4,.47)+vec2(time*.63,b));
    float delta=(a*.24+b*.45+c*.31)-.5;
    float sand=wp.y>.5?.32:texture2D(coast,(q-bounds.xy)/bounds.zw).r;
    float shallow=n(q*.056)*.62+.38*n(q*.027+7.);
    vec3 col=mix(vec3(.004,.196,.392),vec3(.005,.65,.64),smoothstep(.26,.95,shallow+sand*.54));
    vec3 norm=normalize(vec3(delta*.33,1.,.26*(a-b)));
    float f=pow(clamp(1.-dot(view,norm),0.,1.),3.);
    col=mix(col,vec3(.31,.68,.9),f*.67);
    #ifdef BASIN_REFLECTION
    if(mirrorStrength>0.){
      vec2 projected=mirrorPoint.xy/mirrorPoint.w;
      projected+=vec2((a-c)*.017,delta*.089);
      float rim=min(min(projected.x,projected.y),1.-max(projected.x,projected.y));
      vec3 reflected=texture2D(tDiffuse,projected).rgb;
      float amount=mirrorStrength*smoothstep(0.,.077,rim)*(.24+f*.48);
      col=mix(col,reflected*vec3(.8,.91,.97),amount);
    }
    #endif
    float spark=smoothstep(.23,.36,delta);
    float sun=pow(max(0.,dot(reflect(-view,norm),normalize(vec3(-42.,65.,34.)))),85.);
    col+=vec3(1.,.98,.83)*(1.9*sun+spark*.86)+vec3(.032,.18,.29)*delta;
    float caustic=1.-smoothstep(.0,.067,abs(a*.55+b*.25+c*.2-.45));
    col+=vec3(.19,.25,.15)*caustic*smoothstep(.45,1.,shallow+sand*.55)*(1.-f);
    float rim=smoothstep(.42,.81,sand+.23*delta);
    col=mix(col,vec3(.88,1.,1.),rim*(.48+.5*b));
    gl_FragColor=vec4(col,1.);
 `)
  // Project the last reflection into the current waves between refreshes.
  // Only the low harbour pays for the extra pass, never the fountain pools.
  const ocean = new Reflector(new T.PlaneGeometry(2700, 2700), {
    textureWidth: 640,
    textureHeight: 360,
    multisample: 0,
    shader: {
      vertexShader: sea.vertexShader,
      fragmentShader: sea.fragmentShader,
      uniforms: Reflector.ReflectorShader.uniforms,
    },
  })
  ocean.material.fog = true
  ocean.material.defines.BASIN_REFLECTION = 1
  const strength = { value: 0 }
  Object.assign(ocean.material.uniforms, sea.uniforms, { mirrorStrength: strength })
  const reflect = ocean.onBeforeRender.bind(ocean)
  let last = -Infinity,
    simple = false
  const prev = new T.Vector3()
  ocean.onBeforeRender = (renderer, scene, camera) => {
    const y = camera.position.y
    strength.value =
      simple || !renderer.extensions.has('EXT_color_buffer_float')
        ? 0
        : 1 - T.MathUtils.smoothstep(y, 21, 38)
    if (
      !strength.value ||
      (Math.abs(time.value - last) < 0.065 && prev.distanceToSquared(camera.position) < 16)
    )
      return
    last = time.value
    prev.copy(camera.position)
    reflect(renderer, scene, camera)
  }
  ocean.rotation.x = -Math.PI / 2
  ocean.position.x = 3200
  ocean.renderOrder = 2
  root.add(ocean)
  const flow = material(`
    vec2 p=coord;
    float s=n(vec2(p.x*2.,p.y*.21-time*1.3));
    float t=n(vec2(p.x*6.+s*.26,p.y*.43-time*4.5));
    float edge=smoothstep(.55,.94,.42*s+.58*t);
    vec3 blue=mix(vec3(.025,.32,.54),vec3(.52,.91,.97),s);
    blue*=.8+.2*n(vec2(p.x*.57,p.y*.13-time*.46));
    float foam=max(smoothstep(.5,.98,t)*.76+edge,1.-smoothstep(0.,.86,abs(p.y)));
    gl_FragColor=vec4(mix(blue,vec3(.97,1.,1.),min(1.,foam)),1.);
 `)
  const mist = material(`
    vec2 p=coord;
    float billow=n(vec2(p.x*9.-time*.25,p.y*3.-time*1.3));
    float drops=n(vec2(p.x*63.,p.y*18.-time*3.));
    float plume=1.-smoothstep(.07,.91,p.y+.29*(.5-billow));
    plume*=smoothstep(.0,.31,min(p.x,1.-p.x));
    gl_FragColor=vec4(.89,1.,1.,plume*(.26+.54*billow+.31*drops));
 `)
  mist.transparent = true
  mist.depthWrite = false
  mist.forceSinglePass = true
  // Turn from the lip to a vertical sheet under gravity. V is the running
  // wet length, so foam does not stretch across cascades of different scales.
  function fall(x, z, top, bottom, width, reach, yaw = 0) {
    const cols = Math.max(8, Math.ceil(width * 1.8)),
      rows = 16
    const g = new T.PlaneGeometry(width, 1, cols, rows)
    const { position, uv } = g.attributes
    const drop = top - bottom
    for (let j = 0; j <= rows; j++)
      for (let i = 0; i <= cols; i++) {
        const k = j * (cols + 1) + i,
          t = j / rows
        position.setXYZ(
          k,
          (i / cols - 0.5) * width * (1 + t * 0.06),
          -t * t * drop,
          t * reach + Math.sin(i * 3.1) * 0.085,
        )
        uv.setXY(k, (width * i) / cols, drop * (t * t - 1))
      }
    const m = new T.Mesh(g, flow)
    m.position.set(x, top, z)
    m.rotation.y = yaw
    root.add(m)
    const dx = Math.sin(yaw) * reach,
      dz = Math.cos(yaw) * reach
    if (drop > 6 && width > 4) {
      // A low curved strip traps the spray at the foot of the fall.
      const height = Math.min(7, drop * 0.35)
      const spray = new T.PlaneGeometry(width * 1.66, height, 12, 1)
      const edge = spray.attributes.position
      for (let i = 0; i < edge.count; i++) {
        const f = edge.getX(i) / width
        edge.setZ(i, (0.81 - f * f) * height)
      }
      const fog = new T.Mesh(spray, mist)
      fog.position.set(x + dx, bottom + height * 0.46, z + dz)
      fog.rotation.y = yaw
      root.add(fog)
    }
    return [x + dx, bottom, z + dz]
  }
  return {
    fall,
    sea,
    tick(t, scaled) {
      time.value = t % 2048
      simple = scaled
    },
  }
}
