// Only the closed library uses this finish pass. The two textures share a
// 2 x 2 layout and wrapped gutters. Keep derivatives continuous at UV seams.
export const surfaceShader = /* glsl */ `
uniform sampler2D surfaces;
uniform sampler2D finishes;
uniform float mapsReady;

void scanTile(vec2 uv, vec2 slot, vec3 mean, float contrast, float relief,
              inout vec3 base, inout vec2 slope, inout float rough) {
  const float pitch=.484375;
  vec2 dx=dFdx(uv), dy=dFdy(uv);
  float span=max(dot(dx,dx),dot(dy,dy));
  float weight=1.-smoothstep(.00036,.0025,span);
  if(mapsReady<2.||weight<=0.)return;
  vec2 at=slot*.5+vec2(.0078125)+fract(uv)*pitch;
  vec3 albedo=textureGrad(surfaces,at,dx*pitch,dy*pitch).rgb;
  vec3 response=textureGrad(finishes,at,dx*pitch,dy*pitch).rgb;
  // The existing instance colour specifies the paint / stain. Retain the
  // small local colour variations without tinting every floor brown.
  vec3 offset=albedo/mean-1.;
  float shade=dot(offset,vec3(.22,.62,.16));
  vec3 tint=1.+weight*contrast*mix(vec3(shade),offset,.37);
  base*=clamp(tint,vec3(.22),vec3(2.25));
  slope+=(response.rg*2.-1.)*relief*weight;
  rough=mix(rough,response.b,weight);
}

vec3 reliefNormal(vec3 N,vec3 pos,vec2 uv,vec2 slope) {
  vec3 a=dFdx(pos),b=dFdy(pos);
  vec2 s=dFdx(uv),t=dFdy(uv);
  vec3 u=a*t.y-b*s.y, v=b*s.x-a*t.x;
  vec2 k=sign(s.x*t.y-s.y*t.x)*slope*inversesqrt(max(vec2(dot(u,u),dot(v,v)),vec2(1.e-18)));
  return normalize(N+u*k.x+v*k.y);
}

// Perturb the normal before Three's Lambert pass, including on printed
// geometry. Only the real spotlight is shadowed; floor bounce is baked.
vec2 librarySurface(inout vec3 base,inout vec3 normal,vec3 view,vec3 face) {
  vec3 n=abs(face);
  vec2 p=n.y>.65?vPlace.xz:(n.x>n.z?vPlace.zy:vPlace.xy);
  vec2 uv=p;
  vec2 slope=vec2(0.);
  float h=vPlace.y-storey.x;
  float gloss=0.,rough=.72;
  bool panel=vPanel.z>0.;
  vec2 edge=vPanel.zw-abs(vPanel.xy);
  float lip=min(edge.x,edge.y);
  if(vSurface==1.||vSurface==8.) {
    // Eight tiles across one scan. Align the recessed joints with the
    // photographed grout, even over the cutouts around the atrium.
    bool floorTile=vSurface==1.;
    vec2 tile=p/(floorTile?.59:.74);
    scanTile(tile/8.,vec2(0.,1.),vec3(.537,.429,.342),1.17,.71,base,slope,rough);
    float gap=seam(tile,.0054);
    vec2 s=fract(tile+.5)-.5;
    slope-=sign(s)*(1.-smoothstep(vec2(.002),vec2(.011)+fwidth(tile),abs(s)))*.095;
    base*=1.-.44*gap;
    rough=clamp(rough+.21*gap,.2,.88);
    gloss=floorTile?.95:.42;
  }else if(vSurface==2.) {
    uv=vPanel.xy;
    scanTile(uv/vec2(1.51,1.97)+vOffset,vec2(1.),vec3(.632,.496,.344),3.78,1.05,base,slope,rough);
    gloss=.48;
  }else if(vSurface==4.||vSurface==7.) {
    bool ceiling=vSurface==7.;
    scanTile(p/(ceiling?3.3:3.64),vec2(0.),vec3(.670,.639,.627),4.72,1.23,base,slope,rough);
    if(ceiling) base*=.92-.47*seam(p/vec2(1.2,.6),.012);
    else base*=1.-.23*(1.-smoothstep(.1,.96,h))*(1.-n.y);
  }else if(vSurface==5.||vSurface==15.) {
    uv=panel?vPanel.xy:p;
    scanTile(uv/1.14+vOffset,vec2(1.,0.),vec3(.161,.247,.301),1.53,1.02,base,slope,rough);
    // The two rows of books shade the back of each metal shelf.
    if(vSurface==15.&&n.y>.75)base*=.41+.59*smoothstep(.018,.287,abs(uv.y));
    gloss=.68;
  }else if(vSurface==3.||vSurface==13.) {
    bool mat=vSurface==3.&&h<.08&&n.y>.75;
    uv=panel?vPanel.xy:p;
    vec3 weave=texture2D(stains,uv*vec2(.95,1.64)+vOffset).rgb-.5;
    slope=weave.gb*.26;
    base*=.93+.55*weave.r+.19*weave.g;
    if(mat) base*=.95-.28*seam(p/.5,.006);
    if(vSurface==13.&&panel){
      float worn=(1.-smoothstep(.0,.009,lip))*smoothstep(.03,.41,weave.r);
      base=mix(base,vec3(.71,.48,.22),worn*.69);
      base*=.74+.26*smoothstep(.0,.037,edge.y);
      gloss=.14;
    }
  }else if(vSurface==10.) {
    // Even a group printed on one quad gets one rounded binding per title.
    uv=vPanel.xy;
    float u=fract(uv.x)-.5;
    float w=1.-smoothstep(.06,.31,fwidth(uv.x));
    float roll=2.*u;
    slope.x=w*roll*(.24+.34*roll*roll);
    slope.y=.18*smoothstep(.44,.5,abs(uv.y-.5))*sign(uv.y-.5);
    base*=1.-w*(.27*smoothstep(.33,.5,abs(u))+.16*smoothstep(.46,.5,abs(uv.y-.5)));
    gloss=.37;rough=.49;
  }else if(vSurface==11.) {
    vec3 pulp=texture2D(stains,p*2.51).rgb-.5;
    base*=1.+.235*pulp.r;
    slope=pulp.gb*.04;
    gloss=.075;
  }else if(vSurface==12.) {
    gloss=.61;
    rough=.36;
    vec3 rub=texture2D(stains,p*vec2(.038,.77)).rgb-.5;
    slope=.059*rub.rg;
    rough+=.14*rub.b;
  }else if(vSurface==14.){
    uv=vPanel.xy;
    vec2 grain=texture2D(stains,uv*vec2(.04,1.87)+vOffset).rg-.5;
    float leaf=texture2D(stains,uv*vec2(.065,.39)+vOffset).r-.5;
    base*=vec3(.94,.895,.81)*(.92+grain.r*.42+leaf*.33);
    base*=.61+.39*smoothstep(.0,.006,edge.y);
    slope.y=grain.y*.31;
  }
  // A thin rolled edge catches light before the rest of a shelf. Scuffs
  // cluster near exposed edges instead of covering every face uniformly.
  if(panel&&(vSurface==2.||vSurface==5.||vSurface==15.)){
    bool steel=vSurface!=2.;
    float width=steel?.0038:.005;
    vec2 footprint=fwidth(uv);
    vec2 rim=(1.-smoothstep(vec2(0.),vec2(width)+footprint*.4,edge))*min(vec2(1.),width/max(footprint,vec2(.0001)));
    slope+=sign(uv)*rim*.68;
    float grain=texture2D(stains,uv*.38+vOffset).r;
    float nick=smoothstep(.46,.85,grain)*(1.-smoothstep(.0,.012,lip));
    base=mix(base,steel?vec3(.152,.101,.061):vec3(.65,.395,.182),nick*.7);
    base+=max(rim.x,rim.y)*.048;
    rough*=1.-.37*nick;
  }
  normal=reliefNormal(normal,-view,uv,slope);
  return vec2(gloss,rough);
}
`
