import * as T from 'three'

// Reuse the main pass's logarithmic depth. This avoids redrawing the entire
// campus for a normal buffer and keeps small features grounded in shadows.
export function daylightPass(renderer) {
  const size = new T.Vector2()
  const target = new T.WebGLRenderTarget(1, 1, {
    colorSpace: T.SRGBColorSpace,
    samples: Math.min(4, renderer.capabilities.maxSamples),
    depthTexture: new T.DepthTexture(1, 1, T.UnsignedIntType),
  })
  const projection = new T.Vector2()
  // Quarter as many shaded pixels, with a soft reconstruction in the final pass.
  const occlusion = new T.WebGLRenderTarget(1, 1, { format: T.RedFormat, depthBuffer: false })
  const resolve = new T.Mesh(
    new T.PlaneGeometry(2, 2),
    new T.ShaderMaterial({
      uniforms: {
        zBuffer: { value: target.depthTexture },
        screenSize: { value: size },
        invLens: { value: projection },
        depthScale: { value: 1 },
      },
      depthWrite: false,
      depthTest: false,
      vertexShader: `
      varying vec2 vUv;
      void main(){
        vUv=uv;
        gl_Position=vec4(position.xy,0.,1.);
      }
    `,
      fragmentShader: `
      varying vec2 vUv;
      uniform sampler2D zBuffer;
      uniform vec2 screenSize;
      uniform vec2 invLens;
      uniform float depthScale;
      vec3 pointAt(vec2 uv) {
        float z=exp2(texture2D(zBuffer,uv).r*depthScale)-1.;
        return vec3((2.*uv-1.)*invLens,-1.)*z;
      }
      float shade(vec3 p) {
        vec3 dx=dFdx(p);
        vec3 dy=dFdy(p);
        vec3 norm=cross(dx,dy);
        if(-p.z>195. || dot(norm,norm)<1.e-20)return 1.;
        vec3 n=normalize(norm);
        float radius=clamp(screenSize.y*1.28/(-p.z*invLens.y),4.,74.);
        float angle=6.2831853*fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));
        vec2 stepDir=vec2(cos(angle),sin(angle));
        float sum=0.;
        for(int i=0;i<16;i++){
          float t=(float(i)+.65)/16.;
          vec2 offset=stepDir*(1.4+radius*t*t)/screenSize;
          vec3 delta=pointAt(vUv+offset)-p;
          float r=max(length(delta),.002);
          float cosine=max(0.,(dot(delta,n)-.021)/r-.075);
          sum+=cosine*(1.-smoothstep(.12,2.65,r));
          stepDir=mat2(-.73737,.67549,-.67549,-.73737)*stepDir;
        }
        float occlusion=min(.71,sum*.14);
        return 1.-occlusion*(1.-smoothstep(100.,195.,-p.z));
      }
      void main(){
        gl_FragColor=vec4(shade(pointAt(vUv)),0.,0.,1.);
      }
    `,
    }),
  )
  const screen = new T.Mesh(
    resolve.geometry,
    new T.ShaderMaterial({
      uniforms: {
        colorBuffer: { value: target.texture },
        exposureMap: { value: occlusion.texture },
        screenSize: { value: size },
      },
      depthWrite: false,
      depthTest: false,
      vertexShader: resolve.material.vertexShader,
      fragmentShader: `
      varying vec2 vUv;
      uniform sampler2D colorBuffer;
      uniform sampler2D exposureMap;
      uniform vec2 screenSize;
      void main(){
        vec3 rgb=texture2D(colorBuffer,vUv).rgb;
        vec2 o=vec2(1.52,0.)/screenSize;
        float a=texture2D(exposureMap,vUv).r*.36;
        a+=.16*(texture2D(exposureMap,vUv+o).r+texture2D(exposureMap,vUv-o).r+
                 texture2D(exposureMap,vUv+o.yx).r+texture2D(exposureMap,vUv-o.yx).r);
        rgb*=a;
        gl_FragColor=vec4(rgb,1.);
        #include <colorspace_fragment>
        vec3 film=gl_FragColor.rgb;
        float l=dot(film,vec3(.23,.66,.11));
        film=mix(film,vec3(l),.09);
        film=mix(film,smoothstep(vec3(0.),vec3(1.),film),.32);
        film+=vec3(.005,.012,.02)*(1.-l);
        vec2 corner=vUv-.5;
        gl_FragColor.rgb=film*(1.-.22*dot(corner,corner));
      }
    `,
    }),
  )
  screen.frustumCulled = resolve.frustumCulled = false
  const ortho = new T.Camera()
  return function draw(scene, camera) {
    renderer.getDrawingBufferSize(size)
    target.setSize(size.x, size.y)
    projection.set(1 / camera.projectionMatrix.elements[0], 1 / camera.projectionMatrix.elements[5])
    occlusion.setSize(Math.ceil(size.x / 2), Math.ceil(size.y / 2))
    resolve.material.uniforms.depthScale.value = Math.log2(camera.far + 1)
    renderer.setRenderTarget(target)
    renderer.render(scene, camera)
    renderer.setRenderTarget(occlusion)
    renderer.render(resolve, ortho)
    renderer.setRenderTarget(null)
    renderer.render(screen, ortho)
  }
}
