import { T, scene } from './engine.js'

// A tileable surface layer, projected in metres so adjacent wall panels line up.
function decayTexture() {
  const c = document.createElement('canvas')
  c.width = c.height = 1024
  const g = c.getContext('2d')
  let seed = 317
  const rand = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296
  function stain(x, y, w, h, color) {
    g.fillStyle = color
    g.beginPath()
    g.ellipse(x, y, w, h, 0, 0, 2 * Math.PI)
    g.fill()
  }
  for (let i = 0; i < 160; i++) {
    const x = rand() * 1024,
      y = rand() * 1024
    for (let j = 0; j < 40; j++) {
      const r = 2 + rand() * 32
      stain(x + rand() * 110 - 55, y + rand() * 150 - 75, r, r * 0.75, '#22180f15')
    }
  }
  function crack(x, y, a, n) {
    for (let i = n; i > 0; i--) {
      const b = a + rand() * 1.9 - 0.95
      const u = x + Math.cos(b) * 12,
        v = y + Math.sin(b) * 12
      g.beginPath()
      g.moveTo(x, y)
      g.lineTo(u, v)
      g.lineWidth = 0.6 + i * 0.15
      g.strokeStyle = '#0b0806d9'
      g.stroke()
      if (i > 6 && rand() < 0.19) crack(x, y, b + 1, Math.floor(i / 2))
      x = u
      y = v
    }
  }
  for (let i = 0; i < 15; i++)
    crack(rand() * 1024, rand() * 1024, rand() * 6, 9 + Math.floor(rand() * 22))
  for (let i = 0; i < 6; i++) {
    const x = 110 + rand() * 795,
      y = 100 + rand() * 630
    for (let j = 0; j < 83; j++) {
      const t = rand() ** 3,
        r = rand() * 6
      stain(
        x + Math.cos(r) * t * 130,
        y + Math.sin(r) * t * 94,
        1 + rand() * 9 * (1 - t),
        1 + rand() * 7 * (1 - t),
        '#840707cb',
      )
    }
    for (let j = 0; j < 9; j++) {
      const length = rand() * 164
      stain(x + rand() * 48 - 24, y + length / 2, rand() * 2.7 + 0.7, length / 2 + 6, '#6c0303d4')
    }
  }
  for (let i = 0; i < 4; i++) {
    g.save()
    g.translate(80 + i * 244, 160 + rand() * 720)
    g.rotate(rand() - 0.5)
    for (let j = 0; j < 70; j++)
      stain(rand() * 26 - 13, rand() * 25 - 12, rand() * 5, rand() * 7, '#9103059c')
    for (let j = 0; j < 5; j++) {
      g.save()
      g.translate(j * 7 - 14, -8)
      g.rotate((j - 2) * 0.21)
      stain(0, -12, 2.6, 11 + rand() * 7, '#a00808df')
      g.restore()
    }
    g.restore()
  }
  const tex = new T.CanvasTexture(c)
  tex.wrapS = tex.wrapT = T.RepeatWrapping
  return tex
}
export function campusDecay(strength = 1) {
  const saved = new Map(),
    variants = new Map()
  let texture
  function age(original) {
    if (variants.has(original)) return variants.get(original)
    const mat = original.clone()
    mat.customProgramCacheKey = () => 'night-cracks-v1'
    mat.onBeforeCompile = (s) => {
      s.uniforms.grime = { value: texture }
      s.uniforms.wear = { value: strength }
      s.vertexShader =
        'varying vec3 ruinPos;\n' +
        s.vertexShader.replace(
          '#include <project_vertex>',
          `
       #include <project_vertex>
       vec4 ruinLocal=vec4(transformed,1.);
       #ifdef USE_INSTANCING
         ruinLocal=instanceMatrix*ruinLocal;
       #endif
       ruinPos=(modelMatrix*ruinLocal).xyz;`,
        )
      s.fragmentShader =
        'varying vec3 ruinPos; uniform sampler2D grime;uniform float wear;\n' +
        s.fragmentShader.replace(
          '#include <color_fragment>',
          `
       #include <color_fragment>
       vec3 faceDir=abs(cross(dFdx(ruinPos),dFdy(ruinPos)));
       vec2 plane=faceDir.y>max(faceDir.x,faceDir.z)?ruinPos.xz:vec2(faceDir.x>faceDir.z?ruinPos.z:ruinPos.x,ruinPos.y);
       vec4 stain=texture2D(grime,plane/7.5);
       vec3 aged=mix(diffuseColor.rgb,vec3(dot(diffuseColor.rgb,vec3(.3,.58,.12))),.46)*vec3(.78,.72,.65);
       diffuseColor.rgb=mix(diffuseColor.rgb,mix(aged,stain.rgb*vec3(.67,.31,.22),stain.a),wear);
     `,
        )
    }
    variants.set(original, mat)
    return mat
  }
  return {
    begin(objects = scene.children) {
      texture ??= decayTexture()
      for (const m of objects) {
        if (!m.material?.isMeshLambertMaterial || (!m.isInstancedMesh && !m.material.map)) continue
        saved.set(m, m.material)
        m.material = age(m.material)
      }
    },
    reset() {
      for (const [m, original] of saved) m.material = original
      saved.clear()
    },
  }
}
