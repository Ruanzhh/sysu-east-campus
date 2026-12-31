import * as T from 'three'
import { height, levels } from './plan.js'
import { surfaceShader } from './surface.js'
import { rainLight } from './rainLight.js'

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
  spine: 10,
  paper: 11,
  board: 12,
  cloth: 13,
  pages: 14,
  shelf: 15,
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
flat varying float vSurface;
varying vec4 vPanel;
flat varying vec2 vOffset;
`
const vertex = `
vec4 site=vec4(transformed,1.);
#ifdef USE_INSTANCING
  site=instanceMatrix*site;
  vSurface=aSurface.x;
  vec3 span=vec3(length(instanceMatrix[0].xyz),length(instanceMatrix[1].xyz),length(instanceMatrix[2].xyz));
  vec3 plane=abs(normal);
  vec3 localPos=position*span;
  // Local coordinates in metres, then the two half extents for bevels.
  vPanel=plane.y>.65 ? vec4(localPos.xz,span.xz) :
    (plane.x>plane.z ? vec4(localPos.zy,span.zy) : vec4(localPos.xy,span.xy));
  vPanel.zw*=.5*aSurface.y;
  if (vSurface==2.&&vPanel.z>vPanel.w) vPanel=vPanel.yxwz;
  vOffset=fract(vec2(dot(span,vec3(4.6,2.7,.3)),dot(span,vec3(.31,3.1,5.2)))+float(gl_InstanceID)*vec2(.617,.313));
#else
  vSurface=aProfile.z;
  vPanel=vec4(aProfile.xy,0.,0.);
  vOffset=vec2(0.);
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
${surfaceShader}
${rainLight}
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
vec3 libraryLight(vec3 torch,vec3 base,vec3 face,vec3 view,vec2 coating){
  vec3 n=abs(face);
  vec2 p=n.y>.65?vPlace.xz:(n.x>n.z?vPlace.zy:vPlace.xy);
  vec3 fine=texture2D(stains,p*.58).rgb;
  vec3 coarse=texture2D(stains,p*.023).rgb;
  float cloud=texture2D(stains,p*.004).r;
  vec4 bake=texture2D(lamps,floorUV(vPlace.xz+face.xz*.13));
  float h=vPlace.y-storey.x;
  float ground=1.-smoothstep(0.,.68,abs(h));
  float wall=1.-n.y;
  float polish=coating.x, rough=coating.y;
  float patina=.952+.07*fine.r+.07*coarse.r+.09*(cloud-.5);
  vec3 edge=abs(vPlace-outage.xyz)-circuit;
  float dim=1.-outage.w*(1.-smoothstep(0.,.86,max(edge.x,max(edge.y,edge.z))));
  vec3 diffuse=bake.rgb*(.386+.23*max(face.y,0.)-.29*max(-face.y,0.));
  if (abs(abs(vPlace.x)-21.)<2.54 && vPlace.z>13. && vPlace.z<19.06) {
    // Stair lights sit at ankle height. Reject the upper part of each
    // projected pool on the walls and keep the soffit in cool skylight.
    float up=clamp((vPlace.z-13.)/5.94,0.,1.)*.5;
    float flight=(vPlace.x < 21.*sign(vPlace.x) ? up : 1.-up)*storey.y;
    float heightWeight=1.-smoothstep(.17,1.05,abs(h-flight-.265));
    if(wall>.67)diffuse=mix(diffuse*vec3(.22,.36,.5),diffuse,heightWeight);
    if(face.y<-.89)diffuse+=vec3(.026,.058,.091);
  }
  if(storey.x<.1&&abs(length(vPlace.xz)-13.62)<.208&&vPlace.z> -7.4){
    float angle=atan(abs(vPlace.x),vPlace.z);
    float stair=storey.y*clamp((angle-.81)/1.32,0.,1.);
    diffuse*=mix(vec3(.141,.234,.351),vec3(1.),1.-smoothstep(.05,1.29,abs(h-stair-.31)));
  }
  if(storey.x>19. && vPlace.x>25. && vPlace.x<33.9 && h<.98){
    // A low reading light skims across the oiled table, with narrow light
    // stripes coming from the open atrium between the two sets of slats.
    if(h<.05){
      float line=bar(vPlace.z-vPlace.x*.236,.271,.066,.063);
      float gate=1.-smoothstep(.39,1.64,abs(vPlace.z-10.72-(vPlace.x-25.)*.236));
      diffuse+=vec3(.035,.067,.087)*line*gate;
    }
    if(vSurface==2. && h>.77 && n.y>.85){
      float d=length((vPlace.xz-vec2(28.841,13.115))*vec2(.737,1.25));
      float sheen=pow(max(0.,dot(reflect(normalize(vPlace-cameraPosition),face),
        normalize(vec3(28.82,20.93,12.945)-vPlace))),19.);
      diffuse+=vec3(1.,.663,.341)*(.59*sheen+ .19*max(0.,1.-d));
    }
  }
  if(storey.x<.1 && abs(vPlace.x)<10.&&abs(vPlace.z)<12.){
    float projected=castWindow(vPlace.xz-vec2(.48,1.)*h*1.9);
    float top=.21+.79*max(face.y,0.);
    diffuse+=vec3(.339,.508,.661)*projected*top*(1.-smoothstep(1.2,4.,h))*(.18+.76*coarse.b+.47*fine.r);
    if(face.y>.9&&h<.04){
      float spread=1.-smoothstep(.33,1.61,abs(vPlace.x+.276*vPlace.z-.142));
      diffuse+=vec3(.155,.191,.217)*spread*(1.-smoothstep(2.6,6.11,abs(vPlace.z)))*(.34+.69*fine.x);
    }
  }
  // Dark corners keep a trace of blue skylight. The brightness control
  // preferentially recovers these shadows before blowing out the lamp faces.
  vec3 bounce=vec3(.006,.010,.0135)*(.69+.28*face.y+.14*face.z)*(.72+.53*cloud)*max(1.,exposure);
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
  vec3 incident=base*(bounce+diffuse*dim);
  if(n.y>.85&&h<.055&&h>-.04&&(vSurface==1.||vSurface==8.)) {
    vec3 eye=normalize(cameraPosition-vPlace);
    incident+=windowLight(vPlace,h,eye,fine,rough,polish);
    // Small irregular pools catch the exhibition rails and open desk lamps.
    // Keep the streaks in object space so they shift with the real eye ray.
    if(storey.x<.1 && abs(vPlace.x)<11. && abs(vPlace.z)<10.){
      float mottling=.26*coarse.r+.37*fine.g+.25*cloud+.12*texture2D(stains,vPlace.xz*.13).r;
      float wet=smoothstep(.29,.74,mottling);
      vec2 q=vPlace.xz-eye.xz*(2.49-h)/max(.1,eye.y)+(coarse.gb+fine.rb-1.)*.43;
      vec2 delta=(abs(q)-vec2(7.12,2.47))*vec2(1.,.66);
      float bulbs=1.-smoothstep(.039,.86,length(delta*vec2(1.65,.596)));
      vec2 pane=vPlace.xz-eye.xz*(5.38-h)/max(.1,eye.y);
      float shaft=castWindow(vPlace.xz);
      float longGlint=1.-smoothstep(.08,1.89,abs(vPlace.x-.41*vPlace.z+.91));
      incident*=.776+.277*wet;
      incident+=vec3(.084,.132,.171)*(.052+wet)*(longGlint*.551+.35)*shaft*bar(pane.x,1.25,.052,.107);
      incident+=vec3(.264,.131,.051)*bulbs*(.04+.96*wet)*polish;
    }
    if(storey.x<.1&&seat.z>0.&&abs(vPlace.x)<5.&&abs(vPlace.z)<6.) incident*=1.-.951*sitter(vPlace.xz);
  }
  vec3 lit=(incident+torch)*patina*ao;
  if(polish>.0){
    vec3 eye=normalize(cameraPosition-vPlace);
    vec3 ray=reflect(-eye,face);
    if(ray.y>.05){
      vec2 uv=floorUV(vPlace.xz+ray.xz*(storey.y-h-.2)/ray.y+((fine.rg-.5)*.62+(coarse.rb-.5)*.96)*rough);
      vec3 r=texture2D(lamps,uv).rgb;
      float glaze=1.-smoothstep(.46,.5,max(abs(uv.x-.5),abs(uv.y-.5)));
      lit+=(r*r*.37+r*.018)*glaze*polish*dim*(1.-.65*rough)*(.16+.84*pow(1.-ray.y,2.))*ao;
    }
    // The torch is just below eye level. Use its already shadowed diffuse
    // energy, so polished surfaces cannot glint in the dark or behind a book.
    float energy=dot(torch,vec3(.31,.58,.11))/max(.027,dot(base,vec3(.31,.58,.11)));
    float highlight=pow(max(0.,dot(eye,face)),mix(182.,8.,rough));
    lit+=torch*polish*.26;
    lit+=vec3(1.,.93,.79)*min(energy,2.3)*polish*highlight*(1.-rough)*.35;
  }
  // The linear hood and the brass desk lamp are both well below the
  // ceiling. Reflect them at their own height in the waxed oak.
  if(storey.x>19. && vSurface==2. && face.y>.87 && abs(h-.788)<.012 && abs(vPlace.z-12.944)<.68 && abs(vPlace.x-29.397)<2.05){
    vec3 ray=reflect(normalize(vPlace-cameraPosition),face);
    vec2 q=(vPlace.xz+ray.xz*.481/max(.106,ray.y))-vec2(29.397,12.944);
    float glint=(1.-smoothstep(1.41,2.02,abs(q.x)))*(1.-smoothstep(.021,.303,abs(q.y)));
    lit+=vec3(.352,.193,.068)*glint*(.22+.59*fine.g+.46*coarse.r);
  }
  if(storey.x>19. && abs(vPlace.x+25.35)<1.56 && abs(vPlace.z-5.22)<.742){
    vec3 rel=vec3(-26.21,21.033,5.46)-vPlace;
    float dist=length(rel);
    vec3 rd=rel/dist;
    vec3 eye=normalize(cameraPosition-vPlace);
    float falloff=1.-smoothstep(.33,1.81,dist);
    lit+=base*vec3(.425,.266,.113)*falloff*max(0.,dot(rd,face));
    float hot=pow(max(0.,dot(reflect(-rd,face),eye)),mix(96.,18.,rough));
    lit+=vec3(1.47,.877,.316)*falloff*hot*polish;
    float grazing=1.-abs(clamp(dot(face,eye),-1.,1.));
    if(vSurface==5.) {
      float rim=pow(grazing,2.);
      float shaft=pow(clamp(dot(face,normalize(vec3(.71,.5,-.6))),0.,1.),23.);
      lit+=vec3(.837,.497,.137)*falloff*(.214*rim+.471*shaft)*(.37+fine.b);
    }
    if(vSurface==2.&&h>.73){
      lit+=vec3(.25,.122,.043)*falloff*(.07+.31*grazing)*(.24+fine.b);
      lit+=vec3(.018,.035,.059)*pow(grazing,3.)*(.36+coarse.g);
    }
  }
  if(vSurface==5.){
    vec3 v=normalize(cameraPosition-vPlace);
    float rim=pow(clamp(1.-abs(dot(v,face)),0.,1.),3.);
    vec3 sheen=reflect(-v,face);
    float streak=pow(max(sheen.y,.0),6.);
    lit+=vec3(.048,.067,.084)*(.12+fine.g)*(.3*rim+streak)*(.2+.8*dim);
  }
  if(vSurface==6.) lit=base*(.012+dim*.97);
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
      '\n#ifdef USE_INSTANCING\nattribute vec2 aSurface;\n#else\nattribute vec3 aProfile;\n#endif\n' +
      shader.vertexShader.replace('#include <project_vertex>', vertex + '\n#include <project_vertex>')
    shader.fragmentShader =
      common +
      fragment +
      shader.fragmentShader
        .replace(
          '#include <normal_fragment_maps>',
          '#include <normal_fragment_maps>\nvec3 siteFace=inverseTransformDirection(normal,viewMatrix);\nvec2 coating=librarySurface(diffuseColor.rgb,normal,vViewPosition,siteFace);',
        )
        .replace(
          '#include <opaque_fragment>',
          'outgoingLight=libraryLight(outgoingLight,diffuseColor.rgb,inverseTransformDirection(normal,viewMatrix),vViewPosition,coating);\n#include <opaque_fragment>',
        )
  }
  material.customProgramCacheKey = () => 'afterHours'
  return material
}
