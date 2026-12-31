import * as T from 'three'

// Two surveillance stills are taken from a camera facing the real seat. The
// chair may already have moved. Render once per change, never a second scene
// every frame. Only the simulated camera sees the extra reader.
export function projector(hall, clock, seat) {
  const camera = new T.PerspectiveCamera(25.9, 2.355, 0.08, 62)
  camera.layers.enable(1)
  const image = new T.WebGLRenderTarget(1200, 510)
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
      float light=clamp(pow(luma,.714)*.791+.017,0.,1.);
      light*=.94+.12*grain+.23*(1.-smoothstep(.0,.068,band));
      light*=1.-.18*cos(q.y*899.)*(1.-smoothstep(.003,.009,fwidth(q.y)));
      light*=1.-dot(q-.5,q-.5);
      diffuseColor.rgb=vec3(.68,.825,.88)*light;
    `,
      )
  }
  const screen = new T.Mesh(new T.PlaneGeometry(9.516, 4.04), material)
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
  c.fillText('CAM 01    1F   /   圆 厅', 56, 42, 440)
  const label = new T.CanvasTexture(canvas)
  label.colorSpace = T.SRGBColorSpace
  const title = new T.Mesh(
    new T.PlaneGeometry(3.21, 0.375),
    new T.MeshBasicMaterial({ map: label, transparent: true, depthWrite: false }),
  )
  title.position.set(-3.002, 1.634, 0.018)
  screen.add(title)

  let shown = 0
  function update(gl, scene, channel, torch, dust) {
    if (channel === shown) return
    shown = channel
    screen.visible = false
    if (!channel) return
    camera.position.set(seat.x + 1.49, 2.67, seat.y - 4.99)
    camera.lookAt(seat.x, 0.755, seat.y)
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
