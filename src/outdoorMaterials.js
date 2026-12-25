import * as T from 'three'
import { S } from './campusGround.js'

// Tileable, linear data, shared by the stone, tarmac, foliage and sky. Generate it once,
// without advancing the random sequence used to place the buildings and trees.
function grainMap() {
  const n = 512
  let state = 21771
  const random = () => (state = (Math.imul(1664525, state) + 1013904223) >>> 0) / 4294967296
  const data = new Uint8Array(n * n * 4)
  const noise = Float32Array.from({ length: n * n }, random)
  const lerp = (a, b, t) => a + (b - a) * t
  function sample(x, y, step) {
    const a = x - (x % step),
      b = y - (y % step),
      c = (a + step) % n,
      d = (b + step) % n
    const u = (x - a) / step,
      v = (y - b) / step
    const t = u * u * (3 - 2 * u)
    return lerp(
      lerp(noise[a + b * n], noise[c + b * n], t),
      lerp(noise[a + d * n], noise[c + d * n], t),
      v * v * (3 - 2 * v),
    )
  }
  for (let y = 0; y < n; y++)
    for (let x = 0; x < n; x++) {
      const p = (x + y * n) * 4
      data[p] = noise[p / 4] * 255
      data[p + 1] = 255 * (0.47 * sample(x, y, 8) + 0.32 * sample(x, y, 4) + 0.21 * sample(x, y, 2))
      data[p + 2] =
        255 *
        (0.44 * sample(x, y, 64) +
          0.29 * sample(x, y, 32) +
          0.17 * sample(x, y, 16) +
          0.1 * sample(x, y, 8))
      data[p + 3] = 255 * random()
    }
  const t = new T.DataTexture(data, n, n)
  t.wrapS = t.wrapT = T.RepeatWrapping
  t.generateMipmaps = true
  t.minFilter = T.LinearMipMapLinearFilter
  t.magFilter = T.LinearFilter
  t.needsUpdate = true
  return t
}
const grain = grainMap()

// Precompute the ground's sky exposure once at build time. Collision extents
// are in metres, rotated around Y. Elevated roofs and bridges have open ground.
const shadeWidth = 2560,
  shadeHeight = 3200
const shade = new T.DataTexture(
  new Uint8Array(shadeWidth * shadeHeight),
  shadeWidth,
  shadeHeight,
  T.RedFormat,
)
shade.magFilter = T.LinearFilter
shade.minFilter = T.LinearMipmapLinearFilter
shade.generateMipmaps = true
export function bakeShade(trees, blocks) {
  const data = shade.image.data
  data.fill(255)
  function footprint(x, z, w, d, c, s, radius, isTree) {
    const dx = 730 * S + x,
      dz = 570 * S + z
    const sx = (1220 * S) / shadeWidth,
      sz = (1550 * S) / shadeHeight
    const rx = Math.abs(c) * w + Math.abs(s) * d + radius,
      rz = Math.abs(c) * d + Math.abs(s) * w + radius
    const left = Math.max(0, Math.floor((dx - rx) / sx)),
      right = Math.min(shadeWidth, Math.ceil((dx + rx) / sx))
    const top = Math.max(0, Math.floor((dz - rz) / sz)),
      bottom = Math.min(shadeHeight, Math.ceil((dz + rz) / sz))
    for (let row = top; row < bottom; row++) {
      const b = (row + 0.5) * sz - dz
      for (let col = left; col < right; col++) {
        const a = (col + 0.5) * sx - dx
        const u = Math.max(0, Math.abs(a * c - b * s) - w),
          v = Math.max(0, Math.abs(a * s + b * c) - d)
        const r = Math.sqrt(u * u + v * v)
        if (r >= radius) continue
        const falloff = 1 - r / radius
        const occlusion = isTree
          ? 0.34 * falloff * falloff + 0.62 * Math.exp(-r * r * 1.9)
          : 0.72 * falloff * falloff
        const i = col + row * shadeWidth
        data[i] = Math.min(data[i], 255 * (1 - occlusion))
      }
    }
  }
  for (const { x, z, w, d, c, s, base, h } of blocks) {
    if (base > 0.55 || h < 1 || w < 0.08 || d < 0.08) continue
    footprint(x, z, w, d, c, s, Math.min(6, 1.25 + h * 0.26), false)
  }
  for (const { x, z } of trees) footprint(x, z, 0, 0, 1, 0, 5.8, true)
  shade.needsUpdate = true
}

// Preserve the game's colour space and normal lighting passes (including night modes).
// Keep a single shared surface program per family, never a material per window or tree.
export function detail(material, vertex, fragment, surface) {
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uGrain = { value: grain }
    if (material.name === 'campus-ground') shader.uniforms.uShade = { value: shade }
    shader.vertexShader = vertex.replace(
      '/*MAIN*/',
      shader.vertexShader.replace(
        '#include <project_vertex>',
        '#include <project_vertex>\napplyDetail(transformed);',
      ),
    )
    shader.fragmentShader =
      'uniform sampler2D uGrain;\n' +
      fragment +
      '\n' +
      shader.fragmentShader.replace('#include <color_fragment>', '#include <color_fragment>\n' + surface)
  }
  material.customProgramCacheKey = () => material.name
  return material
}
const worldVertex = `
varying vec3 vSite;
void applyDetail(vec3 local){
  vec4 pos=vec4(local,1.);
  #ifdef USE_INSTANCING
    pos=instanceMatrix*pos;
  #endif
  vSite=(modelMatrix*pos).xyz;
}
/*MAIN*/`

export function outdoorGround(options) {
  const mat = new T.MeshLambertMaterial(options)
  mat.name = 'campus-ground'
  return detail(
    mat,
    worldVertex,
    `
    varying vec3 vSite;
    uniform sampler2D uShade;
    // Anti-alias the mortar at grazing angles. Fades to the original atlas at distance.
    float joints(vec2 q, vec2 size){
      vec2 grid=q/size;
      vec2 d=abs(fract(grid+.5)-.5)*size;
      vec2 aa=max(fwidth(q),vec2(.001));
      vec2 edge=1.-smoothstep(vec2(.003),.012+aa*.5,d);
      edge*=1.-smoothstep(.01,.105,aa);
      return max(edge.x,edge.y);
    }
    vec3 paving(vec3 col){
      vec2 p=vSite.xz;
      float nearView=1.-smoothstep(55.,155.,length(cameraPosition-vSite));
      // The original painted atlas separates cool asphalt, paving, grass and water.
      // Never sample or change the navigation mask or the two map canvases.
      float grass=smoothstep(.02,.145,col.g-max(col.b,col.r));
      float road=smoothstep(.009,.042,col.b-col.r)*(1.-smoothstep(.046,.11,col.g-col.r))
        *(1.-smoothstep(.26,.4,col.r));
      float stone=smoothstep(.03,.16,col.r-col.b)*smoothstep(.24,.51,col.r)*(1.-grass)
        *(1.-smoothstep(.61,.715,col.g));
      vec4 grain=texture2D(uGrain,p/6.7)-.5;
      vec4 patches=texture2D(uGrain,p/43.)-.5;
      vec3 tint=vec3(1.);
      float rough=.21*grain.r+.13*grain.g+.09*grain.b+.19*patches.b;
      tint*=1.+rough*.52;
      float aggregate=texture2D(uGrain,p/3.1).a-.5;
      tint*=mix(vec3(1.),vec3(.77,.78,.8)*(1.+rough+.18*patches.g+.39*aggregate),road);
      float tile=joints(p,vec2(.74,.37))*(1.-road);
      float fleck=texture2D(uGrain,(floor(p/vec2(.74,.37))+.5)/512.).a-.5;
      tint*=mix(vec3(1.),vec3(.85,.93,1.02)*(1.+fleck*.085-.28*tile),stone);
      float blades=texture2D(uGrain,p*vec2(.31,.158)).r-.5;
      float mottled=blades*.50+grain.g*.36+grain.b*.24+patches.g*.19+patches.b*.33;
      tint*=mix(vec3(1.),vec3(.57,.51,.55)*(1.+mottled),grass);
      col=mix(col,vec3(dot(col,vec3(.22,.68,.10))),.18*grass+.32*road+.12*stone);
      vec2 siteUV=(p/${S}+vec2(730.,570.))/vec2(1220.,1550.);
      float sky=1.;
      #ifdef USE_MAP
        sky=texture2D(uShade,siteUV).r;
      #endif
      vec3 finish=col*mix(vec3(1.),tint,.85+.15*nearView);
      // Ripples and sky reflection on the blue-green stretches of the pond.
      float water=smoothstep(.095,.22,min(col.b,col.g)-col.r);
      if(water>.01){
        vec3 toward=normalize(cameraPosition-vSite);
        float ripple=texture2D(uGrain,p*vec2(.052,.31)).g-.5;
        float fresnel=pow(1.-clamp(toward.y+ripple*.23,0.,1.),4.);
        vec3 surface=mix(vec3(.043,.145,.127),vec3(.33,.49,.56),fresnel*.84);
        surface*=.93+.28*patches.g+.31*ripple;
        finish=mix(finish,surface,water);
      }
      return finish*sky;
    }
  `,
    'diffuseColor.rgb=paving(diffuseColor.rgb);',
  )
}

export function barkMaterial() {
  const mat = new T.MeshLambertMaterial()
  mat.name = 'campus-bark'
  return detail(
    mat,
    `
    varying vec2 vBark;
    void applyDetail(vec3 local){
      vBark=vec2(uv.x,uv.y*length(instanceMatrix[1].xyz));
    }
    /*MAIN*/`,
    `
    varying vec2 vBark;
  `,
    `
    vec3 rough=texture2D(uGrain,vBark*vec2(1.,.085)).rgb-.5;
    vec3 worn=texture2D(uGrain,vBark*vec2(1.,.56)).rgb-.5;
    float y=vBark.y;
    float lime=(1.-smoothstep(.84,.87,y+rough.b*.28+worn.g*.1))*smoothstep(.01,.36,y);
    float light=1.+.94*rough.g+.66*rough.b+.41*worn.g+.28*rough.r;
    vec3 pigment=mix(diffuseColor.rgb,vec3(.51,.48,.414),lime*(.85+.22*worn.g));
    diffuseColor.rgb=pigment*light*(.47+.53*smoothstep(0.,1.4,y));
  `,
  )
}

// The existing building kit batches many thousands of differently sized walls
// into a handful of draws. Keep their world-scale finish even on rotated wings.
export function campusWalls() {
  const mat = new T.MeshLambertMaterial()
  mat.name = 'campus-walls'
  return detail(
    mat,
    `
    varying vec3 vSite;
    varying vec4 vPanel;
    varying vec3 vFace;
    varying float vGlazed;
    varying vec2 vOrigin;
    void applyDetail(vec3 local){
      mat4 frame=modelMatrix*instanceMatrix;
      vSite=(frame*vec4(local,1.)).xyz;
      vOrigin=floor(frame[3].xz+vec2(3.1,1.7)*frame[3].y);
      vFace=normalize(mat3(frame)*normal);
      vec3 dim=vec3(length(frame[0].xyz),length(frame[1].xyz),length(frame[2].xyz));
      vec3 metre=local*dim;
      bool side=abs(normal.x)>.5;
      bool top=abs(normal.y)>.5;
      vPanel=top?vec4(metre.xz,dim.xz):side?vec4(metre.zy,dim.zy):vec4(metre.xy,dim.xy);
      vPanel.xy+=vPanel.zw*.5;
      vec3 c=instanceColor;
      vGlazed=float(!top && vPanel.z>.56 && vPanel.w>.54 && (side?dim.x:dim.z)<.94
        && c.b>c.r*1.62 && c.g>c.r*1.6 && c.b>c.g*.89 && c.b<.5);
    }
    /*MAIN*/`,
    `
    varying vec3 vSite;
    varying vec4 vPanel;
    varying vec3 vFace;
    varying float vGlazed;
    varying vec2 vOrigin;

    // Sky and vegetation seen in a tinted window. A consistent, distant
    // environment for all panes, with a slightly different tilt per bay.
    vec3 glazing(vec3 col,vec2 p,vec2 size){
      vec2 pitch=size/max(vec2(1.),floor(size/vec2(1.44,3.25)+.5));
      vec2 bay=floor(p/pitch);
      vec2 seed=bay+vOrigin;
      vec3 variation=textureLod(uGrain,(seed+.5)/512.,0.).rag-.5;
      vec3 eye=normalize(vSite-cameraPosition);
      vec3 ray=reflect(eye,vFace);
      vec2 uv=ray.xz+.013*variation.xy;
      float h=ray.y+.012*variation.x;
      float fresnel=pow(1.-abs(dot(vFace,eye)),3.);
      vec3 reflected=mix(vec3(.46,.57,.60),vec3(.16,.37,.57),smoothstep(-.05,.67,h));
      vec2 cloudUV=uv*.18/(.09+max(.0,h));
      vec3 cloud=texture2D(uGrain,cloudUV).rgb;
      reflected=mix(reflected,vec3(.84,.9,.92),.6*smoothstep(.49,.68,cloud.b*.84+cloud.g*.16));
      vec3 canopy=texture2D(uGrain,uv*.42+vSite.xz*.004+vec2(.02,h*.3)).rgb;
      float skyline=.1-vSite.y*.008+.57*(canopy.b-.5)+.14*(canopy.g-.5);
      float trees=1.-smoothstep(skyline-.013,skyline+.012,h);
      float ground=1.-smoothstep(-.38,-.11,h);
      reflected=mix(reflected,mix(vec3(.018,.042,.028)*(.6+canopy.g),vec3(.24,.24,.2),ground),trees);
      vec2 gap=min(mod(p,pitch),pitch-mod(p,pitch));
      float aa=min(.35,length(fwidth(p))*.32);
      float frame=mix(smoothstep(.009,.045+aa,min(gap.x,gap.y)),.93,smoothstep(.12,.32,aa));
      float blind=step(.32,variation.y)*(1.-smoothstep(.34,.36,1.-fract(p.y/pitch.y)));
      vec3 room=mix(vec3(.012,.025,.032),vec3(.24,.25,.23),blind*.7);
      vec3 tint=mix(vec3(.35,.54,.60),vec3(.79,.9,.96),fresnel);
      vec3 glass=room+col*.23+reflected*tint*(.53+.26*variation.x+.54*fresnel);
      return mix(vec3(.036,.054,.061),glass,frame);
    }

    vec3 masonry(vec3 col,vec2 p,vec2 size) {
      vec4 coarse=texture2D(uGrain,(p+vOrigin)/19.)-.5;
      vec4 fine=texture2D(uGrain,(p+vOrigin)/3.2)-.5;
      float grain=.15*coarse.b+.115*coarse.g+.14*fine.r+.12*fine.b;
      vec2 edge=min(p,size-p);
      float height=clamp(size.y/3.,0.,1.);
      float base=1.-.34*height*exp(-p.y*1.65);
      float top=1.-.26*height*exp(-edge.y*2.65);
      float stone=step(.15,col.r)*step(col.b*1.18,col.g)*step(col.g*1.66,col.r)
         *step(1.1,max(size.x,size.y))*step(.16,min(size.x,size.y));
      float luma=dot(col,vec3(.23,.68,.09));
      vec3 warm=mix(col,vec3(luma),.20+.09*stone);
      warm*=vec3(.92,.95,.98);
      if(col.g>col.r*1.32 && col.g>col.b*1.72)warm*=vec3(.69,.61,.69)*(1.+.48*coarse.g+.42*fine.g);
      if(stone>.5) {
        vec2 cell=p/vec2(.32,.104);
        cell.x+=.5*mod(floor(cell.y),2.);
        vec2 aa=fwidth(p);
        vec2 dist=abs(fract(cell+.5)-.5)*vec2(.32,.104);
        float mortar=1.-smoothstep(.001,.008+min(.04,length(aa)*.5),min(dist.x,dist.y));
        float brick=textureLod(uGrain,(floor(cell)+.5)/512.,0.).a-.5;
        float fade=1.-smoothstep(.018,.18,max(aa.x,aa.y));
        warm=mix(warm,vec3(.25,.215,.18),mortar*.44*fade);
        warm*=.85+brick*.3*fade;
      }
      float runoff=texture2D(uGrain,p*vec2(.13,.013)).g;
      float stain=.15*(runoff-.5)*height;
      return warm*(1.+grain+stain)*mix(1.,base*top,1.-abs(vFace.y));
    }
  `,
    `
    if(vGlazed>.5) diffuseColor.rgb=glazing(diffuseColor.rgb,vPanel.xy,vPanel.zw);
    else diffuseColor.rgb=masonry(diffuseColor.rgb,vPanel.xy,vPanel.zw);
  `,
  )
}

// Large-scale daylight gradient with a thin, broken layer of clouds above the horizon.
export function campusSky() {
  return new T.ShaderMaterial({
    side: T.BackSide,
    depthWrite: false,
    depthTest: false,
    uniforms: { uGrain: { value: grain } },
    vertexShader:
      'varying vec3 d;void main(){d=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: `
      uniform sampler2D uGrain;
      varying vec3 d;
      void main(){
        vec3 v=normalize(d);
        float h=clamp(v.y,0.,1.);
        float s=max(dot(v,normalize(vec3(-72.,70.,-38.))),0.);
        vec3 rgb=mix(vec3(.88,.92,.94),vec3(.185,.505,.85),smoothstep(-.08,.42,h));
        rgb=mix(rgb,vec3(.046,.235,.59),smoothstep(.23,.95,h));
        vec2 uv=v.xz*.18/(h+.09);
        vec3 low=texture2D(uGrain,uv).rgb;
        vec3 high=texture2D(uGrain,uv*3.39+.34).rgb;
        float cloud=low.b*.58+.22*high.b+.13*low.g+.07*high.g;
        float light=smoothstep(.50,.74,cloud);
        vec3 vapor=mix(vec3(.69,.77,.85),vec3(1.,.995,.973),light);
        rgb=mix(rgb,vapor,.86*smoothstep(.493,.634,cloud)*smoothstep(.01,.23,h));
        // Faint silhouettes beyond the playable area tie the road to the horizon.
        vec2 bearing=v.xz/max(length(v.xz),.001);
        vec3 haze=texture2D(uGrain,bearing*.58).rgb;
        float distanceBand=.026+.064*(haze.b-.5)+.012*haze.g;
        rgb=mix(rgb,vec3(.59,.69,.72),.68*(1.-smoothstep(distanceBand-.006,distanceBand+.008,v.y)));
        float grove=.006+.041*haze.b+.006*(haze.r-.5);
        rgb=mix(rgb,vec3(.38,.49,.48),.54*(1.-smoothstep(grove-.002,grove+.002,v.y)));
        gl_FragColor=vec4(rgb+vec3(1.,.82,.59)*(.35*pow(s,9.)+.56*pow(s,130.)+1.7*smoothstep(.9995,.9998,s)),1.);
        #include <colorspace_fragment>
      }`,
  })
}
