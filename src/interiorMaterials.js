import * as T from 'three'
import { detail } from './outdoorMaterials.js'
import { roomUniforms } from './roomLight.js'

const fieldShader = `
  uniform sampler2D uRoomMap;
  uniform sampler2D uSunPatch;
  uniform vec4 uFloor;
  vec2 roomUV(vec3 site){return (site.xz-uFloor.xz)/64.+.5;}
  vec3 indoorLight(vec3 base,vec3 albedo,vec3 site,vec3 face){
    if(uFloor.w<=0.||isOrthographic)return base;
    vec2 uv=roomUV(site);
    float height=site.y-uFloor.y;
    float extent=max(abs(uv.x-.5),abs(uv.y-.5));
    float activeRoom=(1.-smoothstep(.365,.494,extent))*
      smoothstep(-.48,-.04,height)*(1.-smoothstep(uFloor.w-.18,uFloor.w+.2,height));
    if(activeRoom<.001)return base;
    vec4 baked=texture2D(uRoomMap,uv);
    float occlusion=1.-baked.r*(1.-smoothstep(.04,.81,height));
    float down=clamp(-face.y,0.,1.),up=clamp(face.y,0.,1.);
    float wall=1.-abs(face.y);
    float window=baked.b;
    float ceiling=1.-smoothstep(.12,.9,uFloor.w-height);
    float ground=1.-smoothstep(.0,.42,height);
    float source=baked.g;
    vec3 bounce=vec3(.171,.169,.16)*(.81+.14*up-.42*ground*wall);
    vec3 lamp=vec3(1.,.921,.797)*source*(.369+.229*up-.089*down);
    vec3 daylight=vec3(.76,.92,1.09)*window*(.57+.47*up);
    vec3 lit=(bounce+lamp+daylight)*albedo;
    // Keep outdoor sunlight filtering through gaps. In deep shadow the
    // baked diffuse component replaces a torch-like hotspot on the floor.
    lit+=base*mix(.73,.46,ground+.0);
    lit*=mix(1.,.73+.27*source,ceiling*wall);
    // Diffuse sunlight and the softened shadows of furniture on the lit floor.
    float sun=texture2D(uSunPatch,uv+vec2(1.02857,.54286)*height/64.).r;
    float occluder=texture2D(uSunPatch,uv).g*ground;
    float incidence=max(0.,dot(face,vec3(-.674,.651,-.354)));
    lit+=albedo*vec3(1.12,.936,.71)*sun*(.195+.92*incidence)*(1.-occluder);
    lit*=1.-.18*occluder;
    // Blurred projection of ceiling panels onto polished floors and tables.
    if(up>.9 && height<1.19 && height>=0.){
      vec3 look=normalize(site-cameraPosition);
      float dist=uFloor.w-height-.34;
      vec2 endpoint=uv+look.xz*dist/(64.*max(.13,-look.y));
      vec4 reflected=texture2D(uRoomMap,clamp(endpoint,.005,.995));
      float valid=1.-smoothstep(.43,.49,max(abs(endpoint.x-.5),abs(endpoint.y-.5)));
      float glancing=pow(1.-clamp(-look.y,0.,1.),2.);
      float polish=height<.13?1.:.39;
      vec3 streak=vec3(1.,.946,.85)*(.042*reflected.g+.149*reflected.a);
      streak+=vec3(.124,.16,.193)*reflected.b;
      lit+=streak*(.22+.78*glancing)*polish*valid;
    }
    // Roll off highlights on white screens, paper and porcelain.
    lit/=1.+max(vec3(0.),lit-.59)*.64;
    return mix(base,lit*occlusion,activeRoom);
  }
`
export function bouncedLight(mat) {
  const decorate = mat.onBeforeCompile
  mat.onBeforeCompile = (shader) => {
    decorate(shader)
    Object.assign(shader.uniforms, roomUniforms)
    shader.fragmentShader =
      fieldShader +
      shader.fragmentShader.replace(
        '#include <opaque_fragment>',
        'outgoingLight=indoorLight(outgoingLight,diffuseColor.rgb,vSite,vFace);\n#include <opaque_fragment>',
      )
  }
  return mat
}
const vertex = `
  varying vec3 vSite;
  varying vec4 vPanel;
  varying vec3 vFace;
  varying vec3 vLocal;
  varying vec2 vSeed;
  void applyDetail(vec3 local){
    mat4 frame=modelMatrix*instanceMatrix;
    vSite=(frame*vec4(local,1.)).xyz;
    vFace=normalize(mat3(frame)*normal);
    vec3 dim=vec3(length(frame[0].xyz),length(frame[1].xyz),length(frame[2].xyz));
    vec3 p=local*dim;
    vLocal=p;
    vPanel=abs(normal.y)>.5?vec4(p.xz,dim.xz):abs(normal.x)>.5?vec4(p.zy,dim.zy):vec4(p.xy,dim.xy);
    vPanel.xy+=vPanel.zw*.5;
    vSeed=floor(frame[3].xz*4.+vec2(5.,1.7)*frame[3].y);
  }
  /*MAIN*/`
const common = `
  varying vec3 vSite;
  varying vec4 vPanel;
  varying vec3 vFace;
  varying vec3 vLocal;
  varying vec2 vSeed;

  // Linear-scale joints antialiased independently along both axes.
  float joint(vec2 p,vec2 pitch,float w){
    vec2 pos=abs(fract(p/pitch+.5)-.5)*pitch;
    vec2 aa=max(vec2(.0002),fwidth(p)*.48);
    vec2 k=1.-smoothstep(vec2(w)-aa,vec2(w)+aa,pos);
    k*=min(vec2(1.),w*2.5/aa);
    return max(k.x,k.y);
  }
  vec3 honey(vec3 base,vec2 p){
    vec2 flow=p*vec2(.25,1.);
    float ring=texture2D(uGrain,flow*.55).b;
    flow.y+=.009*sin(5.4*p.x)+.023*ring;
    float grain=texture2D(uGrain,flow*vec2(.28,2.1)).g;
    float fibre=texture2D(uGrain,flow*vec2(.57,1.1)).a;
    float figure=sin(521.*flow.y+6.*ring+3.*grain)*(1.-smoothstep(.002,.012,fwidth(p.y)));
    vec3 veneer=mix(base,vec3(dot(base,vec3(.24,.63,.13))),.19);
    return veneer*(.904+.23*(ring-.5)+.237*(grain-.5)+.076*(fibre-.5)+.038*figure);
  }
`
const interior = `
  vec3 col=diffuseColor.rgb;
  vec2 p=vPanel.xy, size=vPanel.zw;
  vec2 edge=min(p,size-p);
  float h=abs(vFace.y);
  vec4 grain=texture2D(uGrain,(p+vSeed)*.47)-.5;
  float value=dot(col,vec3(.24,.64,.12));
  bool timber=col.r>col.g*1.38&&col.g>col.b*1.27&&col.r>.092;
  if(timber){
    col=honey(col,(size.x>size.y?p:p.yx)+vSeed);
  }else if(h<.18&&size.y>1.53&&value>.25){
    // Chalky plaster. A recessed skirting at the base and shadow at the return.
    float base=smoothstep(.082,.086,p.y);
    float trim=1.-smoothstep(.003,.01,abs(p.y-.093));
    float ao=1.-.27*exp(-edge.x*7.)-.24*exp(-edge.y*4.);
    col=mix(col*vec3(.44,.435,.43),col,base)*ao;
    col*=1.+.08*grain.g+.1*grain.b-.36*trim;
  }else{
    col=mix(col,vec3(value),.14);
    col*=1.+.147*grain.r+.108*grain.g+.096*grain.b;
    if(h>.9&&size.x*size.y>.24)col*=1.04;
  }
  float chamfer=1.-smoothstep(.0,.008+min(.006,fwidth(p.x)),min(edge.x,edge.y));
  float nearView=1.-smoothstep(3.,13.,distance(cameraPosition,vSite));
  col=mix(col,col*.93+.068,chamfer*nearView);
  diffuseColor.rgb=col;
`
const furniture = `
  vec2 p=vSite.xy+vec2(.37,.49)*vSite.z;
  vec4 fibre=texture2D(uGrain,p*1.45)-.5;
  vec3 c=diffuseColor.rgb;
  bool wood=c.r>c.g*1.32&&c.g>c.b*1.12;
  float occlusion=1.-.23*exp(-abs(vLocal.y-.49)*19.);
  diffuseColor.rgb=wood?honey(c,p):c*(1.+.091*fibre.g+.13*fibre.a);
  diffuseColor.rgb*=occlusion;
`
const planting = `
  diffuseColor.rgb*=.58+.76*clamp(vLocal.y*2.,0.,1.);
`
const slab = `
  vec2 p=vSite.xz;
  vec4 tile=texture2D(uGrain,p*.117)-.5;
  vec4 grit=texture2D(uGrain,p*.67)-.5;
  if(vFace.y>.96){
    vec2 pitch=vec2(.8);
    float seams=joint(p,pitch,.0042);
    float tone=textureLod(uGrain,(floor(p/pitch)+.5)/512.,0.).a;
    float aggregate=1.+.129*grit.r+.092*grit.g+.087*tile.b+.07*(tone-.5);
    vec3 c=mix(diffuseColor.rgb,vec3(.6,.588,.559),.65);
    diffuseColor.rgb=c*aggregate*(1.-.42*seams);
  }else if(vFace.y<-.96){
    float seams=joint(p,vec2(1.2,.6),.0065);
    float acoustic=joint(p,vec2(.023),.0011);
    diffuseColor.rgb=vec3(.699,.706,.694)*(1.-.4*seams-.098*acoustic+.093*grit.g);
  }else diffuseColor.rgb*=.89+.127*tile.g;
`
const books = `
  vec2 p=vPanel.xy, size=vPanel.zw;
  if(abs(vFace.y)<.15&&size.x>.21){
    float count=max(1.,floor(size.x/.043+.5));
    float u=p.x/size.x*count;
    vec4 n=textureLod(uGrain,(vSeed+vec2(floor(u),floor(vSite.y*2.))+.5)/512.,0.);
    float t=fract(u);
    float split=1.-smoothstep(.0,.085,min(t,1.-t));
    float y=p.y/size.y;
    float top=.81+n.x*.19;
    float side=1.-smoothstep(top-.015,top,y);
    vec3 linen=diffuseColor.rgb*.75+vec3(.05);
    vec3 hue=n.y>.76?vec3(.56,.524,.413):n.y>.52?vec3(.063,.112,.135):n.y>.3?vec3(.314,.101,.058):vec3(.153,.219,.188);
    vec3 cover=mix(linen,hue,.71)*(.55+.49*n.a);
    cover*=1.-.27*pow(abs(2.*t-1.),2.)-.41*split;
    float label=step(.06,t)*step(t,.94)*step(.072,y)*step(y,.164);
    float foil=(1.-smoothstep(.16,.29,abs(t-.5)))*step(.42,y)*step(y,top-.08)
      *step(.3,fract(y*24.+n.b))*step(.32,n.a);
    cover=mix(cover,vec3(.73,.687,.589),.76*label+.4*foil);
    cover=mix(vec3(.024,.017,.011),cover,side)*(.51+.49*smoothstep(0.,.19,y));
    diffuseColor.rgb=mix(cover,linen*.68,smoothstep(.48,1.71,fwidth(u)));
  }
`
const pane = `
  vec2 p=vPanel.xy;
  vec2 pitch=vec2(vPanel.z/max(1.,round(vPanel.z/1.18)),vPanel.w);
  float frame=joint(p,pitch,.026);
  frame=max(frame,1.-smoothstep(.019,.03,abs(p.y-.74*vPanel.w)));
  vec3 ray=normalize(vSite-cameraPosition);
  vec2 proj=vec2(dot(ray.xz,vec2(-vFace.z,vFace.x)),ray.y)/max(.3,abs(dot(ray,vFace)));
  vec2 skyUV=proj*.27+vSite.xy*.009;
  vec3 leaf=texture2D(uGrain,skyUV*.72).rgb;
  vec3 twig=texture2D(uGrain,skyUV*2.3).rgb;
  float horizon=proj.y+.017*vSite.y-.254;
  float foliage=(leaf.b-.5)*1.04+(leaf.g-.5)*.259+(twig.g-.5)*.16;
  float crown=1.-smoothstep(foliage-.13,foliage+.29,horizon);
  vec3 canopy=mix(vec3(.081,.139,.087),vec3(.436,.539,.31),leaf.b*.77+twig.g*.23);
  vec3 outside=mix(vec3(1.02,1.15,1.21),canopy,crown*.9);
  float blind=1.-smoothstep(.8,.811,p.y/vPanel.w);
  float slat=cos(p.y*146.)*(1.-smoothstep(.004,.045,fwidth(p.y)));
  outside=mix(outside,vec3(.92,.915,.85)*(.84+.117*slat),.47*(1.-blind));
  outside=mix(outside,vec3(.823,.899,.93),.091+.082*leaf.g);
  diffuseColor.rgb=mix(outside,vec3(.13,.154,.143),frame);
`
export function roomSurface(name) {
  const light = name === 'window' || name === 'skylight'
  const mat = light ? new T.MeshBasicMaterial() : new T.MeshLambertMaterial()
  mat.name = 'room-' + name
  const surface =
    {
      slab,
      furniture,
      planting,
      books,
      window: pane,
      skylight: 'diffuseColor.rgb=vec3(.883,.951,.978);',
      interior,
    }[name] || ''
  detail(mat, vertex, common, surface)
  if (light) {
    const decorate = mat.onBeforeCompile
    mat.onBeforeCompile = (shader) => {
      decorate(shader)
      shader.uniforms.uFloor = roomUniforms.uFloor
      shader.fragmentShader =
        'uniform vec4 uFloor;\n' +
        shader.fragmentShader.replace(
          '#include <opaque_fragment>',
          'if(uFloor.w<=0.)outgoingLight*=vec3(.119,.14,.155);\n#include <opaque_fragment>',
        )
    }
  }
  if (name === 'diner') {
    mat.vertexColors = true
    const decorate = mat.onBeforeCompile
    mat.onBeforeCompile = (shader) => {
      decorate(shader)
      shader.vertexShader = shader.vertexShader.replace(
        '#include <color_vertex>',
        'vColor.rgb=color.r<0.?-color.r*instanceColor:color;',
      )
    }
  }
  return light ? mat : bouncedLight(mat)
}

// The unposed coordinates keep the weave fixed to cloth while the animated
// world position samples the same lighting as the furniture around it.
export function studentMaterial() {
  const mat = new T.MeshLambertMaterial({ vertexColors: true })
  mat.name = 'campus-students'
  detail(
    mat,
    `
    varying vec3 vSite;
    varying vec3 vFace;
    varying vec3 vCloth;
    varying vec3 vFibre;
    #ifdef USE_SKINNING
      attribute float fibre;
    #endif
    void applyDetail(vec3 local,vec3 eyeNormal){
      vSite=(modelMatrix*vec4(local,1.)).xyz;
      vFace=normalize(eyeNormal*mat3(viewMatrix));
      vCloth=position;
      #ifdef USE_SKINNING
        vFibre=vec3(uv,fibre);
      #else
        vFibre=vec3(0.);
      #endif
    }
    /*MAIN*/`,
    `
    varying vec3 vSite;
    varying vec3 vFace;
    varying vec3 vCloth;
    varying vec3 vFibre;
  `,
    `
    vec2 paper=vCloth.xy+vCloth.z*vec2(.52,.83);
    vec4 woven=texture2D(uGrain,paper*1.62)-.5;
    vec4 weave=texture2D(uGrain,paper*vec2(3.3,1.6))-.5;
    float cloth=(1.-smoothstep(1.39,1.43,vCloth.y))*(1.-step(.5,vFibre.z));
    vec3 eye=normalize(cameraPosition-vSite);
    float sheen=pow(1.-clamp(dot(normalize(vFace),eye),0.,1.),3.);
    float fabric=1.+.186*weave.r+.096*woven.g+.075*weave.g+.083*woven.b;
    diffuseColor.rgb*=mix(1.+.045*woven.r,fabric,cloth);
    diffuseColor.rgb+=vec3(.035,.039,.042)*sheen*(.5+.5*cloth);
    // Keep skin and fibre variation in bind space. Along a lock, U runs
    // across the strand and V follows the curve from root to tip.
    if(vFibre.z>.5){
      vec3 n=normalize(vFace);
      float gleam=max(0.,dot(n,normalize(eye+vec3(-.43,.76,.34))));
      if(vFibre.z<1.5){
        vec4 grain=texture2D(uGrain,paper*3.6)-.5;
        diffuseColor.rgb*=1.+.085*woven.g+.106*grain.r+.055*weave.a;
        diffuseColor.rgb+=vec3(.082,.064,.053)*(.48*pow(gleam,9.)+.52*pow(gleam,32.));
      }else if(vFibre.z<2.5){
        vec2 uv=vFibre.xy;
        float edge=abs(2.*uv.y-1.);
        float hair=texture2D(uGrain,vec2(uv.x*.21-uv.y*.023,uv.y*.014)).r;
        float fringe=smoothstep(.43,1.,edge)+.41*smoothstep(.36,.5,abs(uv.x-.5));
        diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.369,.187,.113),
            clamp(.48*fringe+.19*hair*hair,0.,.86));
      }else{
        vec2 uv=vec2(vFibre.x*vFibre.z/128.,vFibre.y*.017);
        vec4 fibres=texture2D(uGrain,uv);
        float band=smoothstep(.12,.51,vFibre.y)*(1.-smoothstep(.51,.93,vFibre.y));
        diffuseColor.rgb*=.54+.66*fibres.r+.29*fibres.g;
        diffuseColor.rgb+=vec3(.021,.019,.018)*(.23+.77*fibres.a)*(band+.67*pow(gleam,9.));
      }
    }
  `,
  )
  const decorate = mat.onBeforeCompile
  mat.onBeforeCompile = (shader) => {
    decorate(shader)
    shader.vertexShader = shader.vertexShader.replace(
      'applyDetail(transformed);',
      'applyDetail(transformed,transformedNormal);',
    )
  }
  return bouncedLight(mat)
}
