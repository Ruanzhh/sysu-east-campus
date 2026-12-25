import { T, scene } from './engine.js'

import { decayTexture } from './decayTexture.js'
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
