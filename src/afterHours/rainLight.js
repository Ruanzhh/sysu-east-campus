// Metre-space light cookies. Their mullions, reflections and chair shadow stay
// on the terrazzo when the player leans over the rail or walks under the ring.
export const rainLight = /* glsl */ `
uniform vec3 seat;
uniform sampler2D skyline;

float bar(float x,float pitch,float width,float blur){
  float d=abs(fract(x/pitch+.5)-.5)*pitch;
  return smoothstep(width,width+blur,d);
}
float castWindow(vec2 p) {
  float x=p.x-.43*p.y;
  float v=bar(x+.87,1.24,.063,.083)*bar(p.y+.16,3.79,.12,.11);
  float shaft=1.-smoothstep(.314,3.742,abs(x+.29));
  return shaft*(.16+.84*v)*(1.-smoothstep(3.9,12.,abs(p.y)));
}
// Oblique projection of a seat, rails, shoulders, head and loose hair.
// When the chair slides, the local basis and the source floor move together.
float sitter(vec2 p){
  vec2 delta=p-seat.xy;
  float y=-delta.y;
  float x=delta.x+.564*y;
  float aa= .018+.024*max(y,0.);
  float k=abs(x)*.914;
  float legs=min(abs(k-.135),abs(k-.271));
  float d=max(legs-.038,max(-y-.17,y-1.294));
  float back=max(k-.354,max(.923-y,y-1.89));
  float body=length(vec2(x,(y-2.19)*.651))-.421;
  float shoulders=length(vec2(x,(y-2.568)*2.04))-.584;
  float neck=max(k-.165,abs(y-2.877)-.3);
  float hair=.021*sin(97.*x+4.*y)+.023*sin(47.*x+4.*y);
  float head=length(vec2(x+.021,(y-3.513)*.787))-.418+hair;
  float strands=max(abs(k-.305)-.073+hair*1.46,abs(y-3.492)-.357);
  float arms=max(abs(k-.475)-.053,max(1.261-y,y-2.48));
  d=min(min(d,back),min(min(body,head),min(arms,min(min(neck,strands),shoulders))));
  float onset=smoothstep(.0,.46,seat.z)*(1.-smoothstep(3.98*seat.z,3.98*seat.z+.29,y));
  return (1.-smoothstep(-aa,aa,d))*onset;
}
vec3 windowLight(vec3 site,float h,vec3 eye,vec3 finishNoise,float rough,float gloss) {
  bool central=storey.x<.1&&abs(site.x)<11.&&site.z> -9.;
  bool gate=storey.x>5.8&&storey.x<6.1&&site.z< -17.;
  bool side=abs(site.x)>24.75;
  vec3 light=vec3(0.);
  if(!central&&!side&&!gate)return light;
  float wall=side?34.:gate?27.:23.;
  vec2 p=side?site.zx:site.xz;
  vec2 ray=side?eye.zx:eye.xz;
  float travel=wall-abs(p.y);
  if(!side&&central)travel=wall-p.y;
  float s=side?sign(p.y):gate?-1.:1.;
  if(side){
    float delta=bar(p.x+27.+travel*.61,1.5625,.061,.12);
    delta*=bar(p.x+27.+travel*.61,6.25,.26,.15);
    float aperture=1.-smoothstep(.75,1.12,abs(travel-4.2)/3.4);
    aperture*=bar(travel-.68,3.35,.16,.17);
    float breakup=.17+.83*pow(.5+.5*cos(p.x*.84+1.26*travel*.42),2.);
    light+=vec3(.019,.044,.065)*delta*aperture*breakup*(storey.x>19.?.53:1.);
  }
  // A frosted, wet reflection. Sample the real window plane rather than a
  // screen texture, with patchy roughness from the existing surface scans.
  float angle=-ray.y*s;
  if(angle>.04&&gloss>.0){
    float d=travel/angle;
    float diff=.087+rough*.246;
    float along=p.x-ray.x*d+(finishNoise.r-.5)*diff*4.;
    float above=h+eye.y*d+(finishNoise.g-.5)*diff*3.;
    float pitch=side?1.5625:2.;
    float bars=bar(along+(side?27.:0.),pitch,.053,diff);
    bars*=bar(above-1.14,1.52,.048,diff);
    float frame=1.-smoothstep(storey.y-.57,storey.y+.14,above);
    frame*=smoothstep(.01,side?1.07:.2,above);
    frame*=1.-smoothstep(side?22.:19.,side?26.:21.,abs(along));
    vec2 uv=vec2((along*s+(side?27.:21.))*.05214+.13,above/storey.y*.87+.055);
    vec3 env=textureLod(skyline,uv,2.4+rough*1.79).rgb;
    float dark=1.-smoothstep(.18,.89,eye.y);
    light+=(env*vec3(.31,.55,.681)+vec3(.003,.008,.012))*bars*frame*dark*gloss*(.71+.73*finishNoise.r);
  }
  return light;
}
`
