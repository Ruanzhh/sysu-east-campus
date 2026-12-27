import * as T from 'three'

// Two surveillance stills are taken from the actual south-door camera. The
// chair may already have moved. Render once per change, never a second scene
// every frame. Only the simulated camera sees the extra reader.
export function projector(hall, clock) {
  const camera = new T.PerspectiveCamera(17.5, 3, 0.08, 62)
  camera.position.set(-2.365, 5.21, 21.76)
  camera.lookAt(0, 1.37, 0.34)
  const image = new T.WebGLRenderTarget(864, 288)
  const material = new T.MeshBasicMaterial({ map: image.texture })
  material.onBeforeCompile = (shader) => {
    shader.uniforms.scan = clock
    shader.fragmentShader =
      'uniform float scan;\n' +
      shader.fragmentShader.replace(
        '#include <map_fragment>',
        `
      vec2 q=vMapUv;
      float row=floor(q.y*280.);
      float interference=fract(sin(row*26.15+floor(scan*11.))*6133.973);
      q.x+=(interference-.5)*.002;
      vec3 feed=texture2D(map,q).rgb;
      float luma=dot(feed,vec3(.26,.63,.11));
      float band=abs(fract(q.y+scan*.152)-.5);
      float grain=fract(sin(dot(floor(q*vec2(864.,288.)),vec2(7.31,25.111)))*4771.653);
      float light=clamp((luma-.009)*3.9+.012,0.,1.);
      light*=.94+.12*grain+.23*(1.-smoothstep(.0,.068,band));
      light*=1.-.18*cos(q.y*899.)*(1.-smoothstep(.003,.009,fwidth(q.y)));
      light*=1.-dot(q-.5,q-.5);
      diffuseColor.rgb=vec3(.59,1.,.895)*light;
    `,
      )
  }
  const screen = new T.Mesh(new T.PlaneGeometry(12.06, 4.04), material)
  screen.position.set(0, 2.73, -26.075)
  screen.visible = false
  hall.add(screen)
  const canvas = document.createElement('canvas')
  canvas.width = 512
  canvas.height = 60
  const c = canvas.getContext('2d')
  c.fillStyle = '#071110b0'
  c.fillRect(0, 0, 512, 60)
  c.fillStyle = '#ff4943'
  c.beginPath()
  c.arc(30, 30, 10, 0, Math.PI * 2)
  c.fill()
  c.fillStyle = '#dafff1'
  c.font = 'bold 32px monospace'
  c.fillText('CAM 01    1F   /   南 门', 56, 42, 440)
  const label = new T.CanvasTexture(canvas)
  label.colorSpace = T.SRGBColorSpace
  const title = new T.Mesh(
    new T.PlaneGeometry(3.21, 0.375),
    new T.MeshBasicMaterial({ map: label, transparent: true, depthWrite: false }),
  )
  title.position.set(-4.17, 1.634, 0.018)
  screen.add(title)

  let shown = 0
  function update(gl, scene, channel, torch, dust) {
    if (channel === shown) return
    shown = channel
    screen.visible = false
    if (!channel) return
    const target = gl.getRenderTarget()
    const intensity = torch.intensity,
      visible = dust.visible
    try {
      torch.intensity = 0
      dust.visible = false
      gl.setRenderTarget(image)
      gl.render(scene, camera)
    } finally {
      gl.setRenderTarget(target)
      torch.intensity = intensity
      dust.visible = visible
    }
    screen.visible = true
  }
  return {
    update,
    dispose() {
      image.dispose()
    },
  }
}
