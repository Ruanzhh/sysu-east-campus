import { T } from '../engine.js'
import { ponds } from '../roads.js'
import { U, W, rise } from '../campusGround.js'
import { localPoint } from './sites.js'
import { point, canal, hub } from './layout.js'

// Keep the river on the original banks. This is the high basin north of
// the library terrace; the south bend follows the ordinary sloping terrain.
export function waterSurface(map, world, ground) {
  if (![1, hub, canal].includes(map.level)) return
  const t = { value: 0 }
  const bank = new T.Shape(),
    shore = ponds[1]
  for (let i = 0; i < shore.length; i += 2) {
    const p = localPoint(map.site, U(shore[i]), W(shore[i + 1]))
    if (i) bank.lineTo(p.x, -p.z)
    else bank.moveTo(p.x, -p.z)
  }
  const river = new T.Mesh(
    new T.ShapeGeometry(bank),
    new T.ShaderMaterial({
      uniforms: { ebb: t },
      transparent: true,
      depthWrite: false,
      vertexShader: `varying vec3 reach;
    void main(){
      vec4 p=modelMatrix*vec4(position,1.);
      reach=p.xyz;
      gl_Position=projectionMatrix*viewMatrix*p;
    }`,
      fragmentShader: `varying vec3 reach; uniform float ebb;
    void main(){
      float shore = 1.-smoothstep(-15.,3.,reach.z);
      if(shore<=0.)discard;
      vec3 view=normalize(cameraPosition - reach);
      vec2 p=reach.xz;
      float drift=sin(.52*p.x + .19*p.y + ebb*.91) + cos(.68*p.y - .5*ebb);
      float wave=sin(2.4*p.x+14.*p.y+drift*3.6-1.7*ebb);
      float crest=sin(23.*p.y+sin(p.x*3.1+ebb*.36)*1.7+drift+ebb*1.04);
      float d=distance(cameraPosition, reach);
      float ripple=(wave*.62+crest*.38)*(1.-smoothstep(7.,68.,d));
      float glint=pow(max(0.,ripple+.085*drift),5.);
      vec3 color=mix(vec3(.009,.056,.077),vec3(.079,.203,.267),pow(1.-abs(view.y),7.));
      color+=vec3(.12,.53,.58)*(.063*drift+.126*ripple+.73*glint);
      color=mix(color,vec3(.05,.106,.15),smoothstep(27.,128.,d));
      gl_FragColor=vec4(color,.96*shore);
      #include <colorspace_fragment>
    }`,
    }),
  )
  river.rotation.x = -Math.PI / 2
  river.position.y = rise - world.position.y + 0.048
  river.renderOrder = -2
  world.add(river)
  if (map.level === hub)
    return (time) => {
      t.value = time
    }
  const mat = new T.MeshPhongMaterial({
    color: 0x1f7781,
    specular: 0x8feaf0,
    shininess: 32,
    transparent: true,
    opacity: 0.64,
    side: T.DoubleSide,
  })
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.ebb = t
    shader.vertexShader =
      'varying vec2 flow;\n' +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        `
      #include <begin_vertex>
      flow=(instanceMatrix*vec4(transformed,1.)).xz;
    `,
      )
    shader.fragmentShader =
      'uniform float ebb; varying vec2 flow;\n' +
      shader.fragmentShader.replace(
        '#include <normal_fragment_maps>',
        `
      #include <normal_fragment_maps>
      vec2 v = flow;
      float wave = sin(5.0*v.y + sin(5.0*v.x+ebb) + ebb *1.4)*.14 + cos(v.x*9.0 + v.y*2.5 - ebb*.8)*.08;
      float ripple = sin(24.0*v.y + sin(6.0*v.x+ebb) *1.7 + ebb * 1.7);
      normal=normalize(normal+vec3(wave*.28, .018*ripple, wave*.18));
      diffuseColor.rgb += vec3(.22,.5,.5)*(.3+wave)*pow(max(0.0,ripple),6.0);
    `,
      )
  }

  // A thin sheet over the actual deck, bounded by the railings. Both
  // inspection tubes are sealed and flooded above the waterline.
  const dive = map.level === canal
  const cells = dive ? [...map.flooded] : map.cells
  const surface = new T.InstancedMesh(
    new T.PlaneGeometry(dive ? 1.91 : 1, 1).rotateX(-Math.PI / 2),
    mat,
    cells.length,
  )
  const matrix = new T.Matrix4()
  cells.forEach((i, index) => {
    const { x, z } = point(map, i)
    surface.setMatrixAt(index, matrix.makeTranslation(x, dive ? 1.51 : ground(x, z) + 0.057, z))
  })
  world.add(surface)
  return (time, shock) => {
    t.value = time
    mat.emissive.setHex(dive ? 0x0a343a : shock === 0 ? 0x45dce0 : shock < 4 ? 0x71341b : 0x072026)
  }
}
