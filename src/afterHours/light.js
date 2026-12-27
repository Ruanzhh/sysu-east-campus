import * as T from 'three'
import { height, levels } from './plan.js'

// The library is a closed set. Bake pools of coloured light and contact
// shadows once on entry. The torch is the only real-time shadow caster.
const W = 576,
  H = 432
export const finish = {
  terrazzo: 1,
  oak: 2,
  carpet: 3,
  plaster: 4,
  steel: 5,
  lit: 6,
  ceiling: 7,
  stone: 8,
  glass: 9,
}
export function randomStream(seed) {
  return () => (seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 4294967296
}
export function gritTexture() {
  const size = 256,
    data = new Uint8Array(size * size * 4),
    rand = randomStream(3105)
  for (let i = 0; i < data.length; i += 4) {
    data[i] = rand() * 256
    data[i + 1] = rand() * 256
    data[i + 2] = rand() * 256
    data[i + 3] = 255
  }
  const tex = new T.DataTexture(data, size, size)
  tex.wrapS = tex.wrapT = T.RepeatWrapping
  tex.magFilter = T.LinearFilter
  tex.minFilter = T.LinearMipMapLinearFilter
  tex.generateMipmaps = true
  tex.needsUpdate = true
  return tex
}

export function poolMap() {
  let map = new Float32Array(W * H * 4)
  function raster(x, z, rx, rz, write) {
    const x1 = Math.max(0, Math.floor((x - rx + 36) * 8)),
      x2 = Math.min(W, Math.ceil((x + rx + 36) * 8))
    const z1 = Math.max(0, Math.floor((z - rz + 29) * 8)),
      z2 = Math.min(H, Math.ceil((z + rz + 29) * 8))
    for (let v = z1; v < z2; v++) {
      const dz = (v + 0.5) * 0.125 - 29 - z
      for (let u = x1; u < x2; u++) write((v * W + u) * 4, (u + 0.5) * 0.125 - 36 - x, dz)
    }
  }
  return {
    shade(x, z, w, d, a = 0, density = 0.8) {
      const c = Math.cos(a),
        s = Math.sin(a),
        r = (w + d) * 0.5 + 0.68
      raster(
        x,
        z,
        Math.min(r, Math.abs(c) * w * 0.5 + Math.abs(s) * d * 0.5 + 0.68),
        Math.min(r, Math.abs(c) * d * 0.5 + Math.abs(s) * w * 0.5 + 0.68),
        (i, dx, dz) => {
          const u = Math.max(0, Math.abs(dx * c - dz * s) - w * 0.5)
          const v = Math.max(0, Math.abs(dz * c + dx * s) - d * 0.5)
          map[i + 3] = Math.max(map[i + 3], density * Math.exp(-6.3 * Math.sqrt(u * u + v * v)))
        },
      )
    },
    light(x, z, r, tint, strength = 1, aspect = 1, mask) {
      const color = new T.Color(tint)
      raster(x, z, r, r * aspect, (i, dx, dz) => {
        const u = (dx * dx + (dz * dz) / (aspect * aspect)) / (r * r)
        if (u >= 1) return
        const k = ((1 - u) ** 2 * strength * (mask ? mask(dx, dz) : 1)) / (1 + 3 * u)
        map[i] += k * color.r
        map[i + 1] += k * color.g
        map[i + 2] += k * color.b
      })
    },
    bake() {
      const pixels = new Uint8Array(map.length)
      for (let j = 0; j < map.length; j++) {
        pixels[j] = Math.min(255, map[j] * (j % 4 === 3 ? 245 : 220))
      }
      map = null
      const tex = new T.DataTexture(pixels, W, H)
      tex.minFilter = tex.magFilter = T.LinearFilter
      tex.needsUpdate = true
      return tex
    },
  }
}

// One finish id per piece of geometry. Continuous world coordinates keep
// joints aligned across floor cutouts, curved stair treads and column bases.
const common = `
varying vec3 vPlace;
varying float vSurface;
`
const vertex = `
vec4 site=vec4(transformed,1.);
#ifdef USE_INSTANCING
  site=instanceMatrix*site;
  vSurface=aSurface;
#else
  vSurface=0.;
#endif
vPlace=(modelMatrix*site).xyz;
`
const fragment = `
uniform sampler2D stains;
uniform sampler2D lamps;
uniform vec2 storey;
uniform float exposure;
uniform vec4 outage;
uniform vec3 circuit;
uniform vec4 standby;
uniform vec4 stride;
float seam(vec2 p,float w){
  vec2 grad=max(fwidth(p),vec2(.0005));
  vec2 d=abs(fract(p+.5)-.5);
  vec2 s=(1.-smoothstep(w-grad*.5,w+grad*.5,d))*min(vec2(1.),2.*w/grad);
  return max(s.x,s.y);
}
vec2 floorUV(vec2 point){return (point+vec2(36.,29.))/vec2(72.,54.);}
// A small hot spot and a worn reflector. Modulate the actual shadowed
// spotlight, so the edge stays on the surfaces as the player turns.
vec3 reflector(vec3 torch,vec3 view){
  if(dot(torch,torch)<.000001) return torch;
  vec2 q=(view.xy-vec2(0.,.06))/max(.14,view.z);
  float r2=dot(q,q);
  vec2 grain=texture2D(stains,q*.13).rg;
  float rim=abs(r2-.087+.006*(grain.y-.5));
  float bulb=.17+.87*exp(-r2*36.)+.073*(1.-smoothstep(.003,.011,rim));
  return torch*bulb*(.9+.18*grain.x)*mix(vec3(1.,1.,.94),vec3(.72,.92,1.22),smoothstep(.01,.12,r2));
}
vec3 libraryLight(vec3 torch,vec3 base,vec3 face,vec3 view){
  vec3 n=abs(face);
  vec2 p=n.y>.65?vPlace.xz:(n.x>n.z?vPlace.zy:vPlace.xy);
  vec3 fine=texture2D(stains,p*.58).rgb;
  vec3 coarse=texture2D(stains,p*.023).rgb;
  float cloud=texture2D(stains,p*.004).r;
  vec4 bake=texture2D(lamps,floorUV(vPlace.xz+face.xz*.13));
  float h=vPlace.y-storey.x;
  float ground=1.-smoothstep(0.,.68,abs(h));
  float wall=1.-n.y;
  float polish=0.;
  float patina=.9+.14*fine.r+.115*coarse.r+.08*(cloud-.5);
  if(vSurface==1.){
    patina*=1.-.58*seam(p/1.18,.005);
    patina*=.78+.25*fine.g+.09*coarse.g;
    polish=1.;
  }else if(vSurface==2.){
    vec2 q=p*vec2(.034,.37);
    float wood=texture2D(stains,q+coarse.rb*.002).b;
    patina*=.75+.36*wood+.09*coarse.g;
    polish=.29;
  }else if(vSurface==3.){
    patina*=.68+.39*fine.b+.09*coarse.b-.24*seam(p/.5,.006);
  }else if(vSurface==4.){
    float mark=texture2D(stains,p*vec2(.031,.004)).g;
    patina*=.75+.17*coarse.g+.18*cloud-.3*pow(mark,3.)*wall;
    patina*=1.-.23*wall*smoothstep(.58,.96,coarse.r+cloud*.13);
  }else if(vSurface==5.){
    polish=.48;
  }else if(vSurface==7.){
    patina*=.81+.14*coarse.b-.45*seam(p/vec2(1.2,.6),.012);
  }else if(vSurface==8.){
    patina*=.92+.11*coarse.r-.28*seam(p/.74,.005);
    polish=.35;
  }
  vec3 edge=abs(vPlace-outage.xyz)-circuit;
  float dim=1.-outage.w*(1.-smoothstep(0.,.86,max(edge.x,max(edge.y,edge.z))));
  vec3 diffuse=bake.rgb*(.485+.36*max(face.y,0.)-.33*max(-face.y,0.));
  // Dark corners keep a trace of blue skylight. The brightness control
  // preferentially recovers these shadows before blowing out the lamp faces.
  vec3 bounce=vec3(.008,.015,.022)*(.69+.32*face.y+.14*face.z)*(.72+.53*cloud)*max(1.,exposure);
  // The laptop still runs on battery when the room loses power. One
  // local fill avoids a second shadow pass or a global change in exposure.
  if(standby.w>0.&&dim<1.){
    vec3 off=standby.xyz-vPlace;
    float r=dot(off,off);
    float k=max(0.,dot(off,face)*inversesqrt(.015+r));
    bounce+=(1.-dim)*vec3(.27,.56,.85)*(.25+.75*k)*(1.-smoothstep(.36,15.,r))/(1.+2.65*r);
  }
  // The cross-aisle light casts a long shadow towards the viewer. Slide
  // the two feet together as the reader turns side-on and takes a step.
  // Affect only the baked light, so the player's torch can fill it back in.
  if(stride.w>0.&&abs(h)<.05){
    float d=stride.y-vPlace.z;
    float x=vPlace.x-stride.x-(stride.x-16.57)*d*.53;
    float split=abs(stride.z)*(1.-smoothstep(0.,.97,d));
    float width=.106+.225*smoothstep(.56,1.13,d);
    float shape=abs(abs(x)-split)-width;
    float penumbra=.078+.075*max(0.,d);
    float edgeDistance=max(shape,max(-.15-d,d-2.68));
    diffuse*=.12+.88*smoothstep(-penumbra,penumbra,edgeDistance);
  }
  torch=reflector(torch,view);
  float ao=(1.-bake.a*(.26+.63*ground))*(1.-.38*wall*ground);
  vec3 lit=(base*(bounce+diffuse*dim)+torch)*patina*ao;
  if(polish>.0){
    vec3 ray=reflect(normalize(vPlace-cameraPosition),face);
    if(ray.y>.05){
      vec2 uv=floorUV(vPlace.xz+ray.xz*(storey.y-h-.2)/ray.y+(fine.rg-.5)*.23+(coarse.rb-.5)*.45);
      vec3 r=texture2D(lamps,uv).rgb;
      float glaze=1.-smoothstep(.46,.5,max(abs(uv.x-.5),abs(uv.y-.5)));
      lit+=(r*r*.25+r*.012)*glaze*polish*dim*(.16+.84*pow(1.-ray.y,2.))*ao;
    }
    lit+=torch*polish*.42;
  }
  if(vSurface==6.) lit=base*(.018+dim*1.25);
  // Keep important signs, lamp faces and the centre of the torch legible.
  lit*=exposure;
  return lit/(1.+max(vec3(0.),lit-.68)*.96);
}
`
export function indoorMaterial(material, i, map, global) {
  material.onBeforeCompile = (shader) => {
    Object.assign(shader.uniforms, global, {
      lamps: { value: map },
      storey: { value: new T.Vector2(levels[i], height(i)) },
    })
    shader.vertexShader =
      common +
      '\n#ifdef USE_INSTANCING\nattribute float aSurface;\n#endif\n' +
      shader.vertexShader.replace('#include <project_vertex>', vertex + '\n#include <project_vertex>')
    shader.fragmentShader =
      common +
      fragment +
      shader.fragmentShader.replace(
        '#include <opaque_fragment>',
        'outgoingLight=libraryLight(outgoingLight,diffuseColor.rgb,inverseTransformDirection(normal,viewMatrix),vViewPosition);\n#include <opaque_fragment>',
      )
  }
  material.customProgramCacheKey = () => 'afterHours'
  return material
}
