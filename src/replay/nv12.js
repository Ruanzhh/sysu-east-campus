// Four output bytes per fragment. The first H rows are Y followed by H/2
// interleaved UV rows. Texture upload and readPixels both begin at row zero.
export function nv12Reader(source) {
  const { width, height } = source
  const canvas = document.createElement('canvas')
  canvas.width = width / 4
  canvas.height = height * 1.5
  const gl = canvas.getContext('webgl2', { antialias: false, premultipliedAlpha: false })
  if (!gl) throw Error('离线颜色转换需要 WebGL2')
  const program = gl.createProgram()
  function shader(type, code) {
    const shader = gl.createShader(type)
    gl.shaderSource(shader, '#version 300 es\n' + code)
    gl.compileShader(shader)
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(shader))
    gl.attachShader(program, shader)
  }
  shader(
    gl.VERTEX_SHADER,
    `
  void main(){
    vec2 p=vec2(gl_VertexID==1 ? 3. : -1., gl_VertexID==2 ? 3. : -1.);
    gl_Position=vec4(p,0.,1.);
  }`,
  )
  shader(
    gl.FRAGMENT_SHADER,
    `
  precision highp float;
  uniform sampler2D frame;
  out vec4 bytes;
  // BT.709 limited range, 2x2 box filter for chroma.
  float luma(vec3 c){return dot(c,vec3(.2126,.7152,.0722));}
  vec2 uv(vec3 c){return (c.br-luma(c))*vec2(.5/.9278,.5/.7874);}
  void main(){
    ivec2 p=ivec2(gl_FragCoord.xy);
    p.x*=4;
    ivec2 size=textureSize(frame,0);
    if(p.y<size.y){
      vec4 y;
      for(int i=0;i<4;i++)
        y[i]=(16.+219.*luma(texelFetch(frame,p+ivec2(i,0),0).rgb))/255.;
      bytes=y;
    }else{
      p.y=(p.y-size.y)*2;
      vec2 a=uv(texture(frame,vec2(p+ivec2(1,1))/vec2(size)).rgb);
      vec2 b=uv(texture(frame,vec2(p+ivec2(3,1))/vec2(size)).rgb);
      bytes=(128.+224.*vec4(a,b))/255.;
    }
  }`,
  )
  gl.linkProgram(program)
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(program))
  gl.useProgram(program)
  gl.disable(gl.DITHER)
  gl.bindTexture(gl.TEXTURE_2D, gl.createTexture())
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR)
  gl.texStorage2D(gl.TEXTURE_2D, 1, gl.RGBA8, width, height)
  return () => {
    gl.texSubImage2D(gl.TEXTURE_2D, 0, 0, 0, gl.RGBA, gl.UNSIGNED_BYTE, source)
    gl.drawArrays(gl.TRIANGLES, 0, 3)
    const bytes = new Uint8Array(width * height * 1.5)
    gl.readPixels(0, 0, canvas.width, canvas.height, gl.RGBA, gl.UNSIGNED_BYTE, bytes)
    if (gl.getError() !== gl.NO_ERROR || gl.isContextLost()) throw Error('NV12 读取失败')
    return bytes
  }
}
