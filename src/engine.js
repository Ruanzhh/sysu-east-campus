import { profiles, pixelRatio } from './quality.js'
import { S, U, W, mu, mw, pt, grade, rise } from './campusGround.js'
export { terrace } from './campusGround.js'
import * as T from 'three'
import { lightSource, glassPane, skylight, slabBox, bookRun } from './roomLight.js'
import { bouncedLight, roomSurface } from './interiorMaterials.js'
import { crown, farCrown, leaves, frond, palmLeaves, trunk, palmStem } from './canopy.js'
import { campusSky, bakeShade, campusWalls, barkMaterial } from './outdoorMaterials.js'
const $ = (id) => document.getElementById(id),
  pi = Math.PI,
  tau = 2 * pi,
  { sin, cos, abs, min, max, hypot, atan2 } = Math,
  clamp = (v, l, h) => max(l, min(h, v)),
  lerp = (a, b, t) => a + (b - a) * t,
  V = (...a) => new T.Vector3(...a)
const random = { seed: 1864 }
function rnd(a = 0, b = 1) {
  random.seed = (random.seed * 16807) % 2147483647
  return lerp(a, b, random.seed / 2147483647)
}
function pick(a) {
  return a[Math.floor(rnd(0, a.length))]
}
const signs = [],
  tiles3d = [],
  scene = new T.Scene(),
  cam = new T.PerspectiveCamera(65, 1, 0.08, 490)
// Resolve thin facade trim at campus distances without clipping the close-up camera.
// Film frames import the figure builders but own a separate renderer.
const gl = $('game').hasAttribute('data-film') ? null : new T.WebGLRenderer({
  logarithmicDepthBuffer: true,
  antialias: true,
  alpha: false,
  powerPreference: 'high-performance',
})
if (gl) $('game').append(gl.domElement)
let graphics = profiles.high
export function setGraphics(profile) {
  if (graphics === profile) return
  graphics = profile
  resize()
}
function resize() {
  gl.setPixelRatio(pixelRatio(graphics, innerWidth, innerHeight, devicePixelRatio))
  gl.setSize(innerWidth, innerHeight)
  cam.aspect = innerWidth / innerHeight
  cam.updateProjectionMatrix()
}
if (gl) {
  resize()
  addEventListener('resize', resize)
}
scene.background = new T.Color(0xe0e9ef)
scene.fog = new T.FogExp2(0xd6e2ea, 0.0033)
scene.add(new T.HemisphereLight(0xdceaff, 0xe2cbb5, 1.04))
const sun = new T.DirectionalLight(0xffefd9, 3.48)
scene.add(sun, sun.target)
if (gl) {
  gl.shadowMap.enabled = true
  gl.shadowMap.type = T.PCFSoftShadowMap
}
sun.castShadow = true
sun.shadow.mapSize.set(2048, 2048)
const span = 70
Object.assign(sun.shadow.camera, {
  left: -span,
  right: span,
  bottom: -span,
  top: span,
  near: 1,
  far: 220,
})
sun.shadow.camera.updateProjectionMatrix()
sun.shadow.bias = -0.00013
sun.shadow.normalBias = 0.047
// Include the approaching facades as well as the rider. Snap in light space
// so the shadow does not crawl along the wall when the camera turns.
const daylight = V(-72, 70, -38)
const lightX = V(0, 1, 0).cross(daylight).normalize()
const lightY = daylight.clone().cross(lightX).normalize()
const lightAxes = [lightX, lightY]
const forward = V()
function placeSun(x, z) {
  cam.getWorldDirection(forward)
  const focus = sun.target.position.set(x + 33 * forward.x, 5, z + 33 * forward.z)
  const texel = (2 * span) / sun.shadow.mapSize.x
  for (const axis of lightAxes) {
    const d = focus.dot(axis)
    focus.addScaledVector(axis, Math.round(d / texel) * texel - d)
  }
  sun.position.copy(focus).add(daylight)
}
const sky = new T.Mesh(new T.SphereGeometry(380, 40, 20), campusSky())
sky.renderOrder = -1000
scene.add(sky)
const cube = new T.BoxGeometry(),
  panelLight = new T.BoxGeometry(),
  luminous = new T.MeshBasicMaterial(),
  ball = new T.IcosahedronGeometry(1, 0),
  orb = new T.IcosahedronGeometry(1, 1),
  tube = new T.CylinderGeometry(1, 1, 1, 12),
  cone = new T.CylinderGeometry(0.54, 1, 1, 8),
  round = new T.SphereGeometry(1, 16, 10),
  wheel = new T.CylinderGeometry(1, 1, 1, 28)
const batch = new Map(),
  dummy = new T.Object3D(),
  materials = new Map(),
  painted = new T.MeshLambertMaterial({ vertexColors: true }),
  base = new T.MeshLambertMaterial()
function material(c) {
  if (c.isMaterial) return c
  if (!materials.has(c)) materials.set(c, new T.MeshLambertMaterial({ color: c }))
  return materials.get(c)
}
function group(parent = scene, x = 0, y = 0, z = 0) {
  const o = new T.Group()
  parent.add(o)
  o.position.set(x, y, z)
  return o
}
// Isolate story furniture in its own batches, including the repeating dorm floors.
const movable=[]
let absent=0
let hideDiners = false
export function hideDiningPeople(hidden) {
  hideDiners = hidden
}
// Story chapters use numeric tags. Library stock has a category and ordinal
// so the mesh and its collision rectangle always change together.
let stock
function hiddenFurniture(tag) {
 if(typeof tag === 'number') return tag<=absent
 if(!stock) return tag.startsWith('plant:')
 if(tag==='overflow')return true
 const [category, ordinal]=tag.split(':')
 return Number(ordinal)>stock[category==='plant'?2:Number(category)]
}
export function emptyRoom(index=0, counts){
 if(index===absent && String(stock)===String(counts))return
 stock=counts
 absent=index
 for(const {item,stage,w,d} of movable){
 item.w=hiddenFurniture(stage) ? -10 : w
 item.d=hiddenFurniture(stage) ? -10 : d
 }
}
export function furnitureBlock(item){
 const stage=placement.chapter
 if(!stage)return
 movable.push({item,stage,w:item.w,d:item.d})
 if(hiddenFurniture(stage))item.w=item.d=-10
}
const placement = { level: null, onGround: false, tr: null, interior: false }
function lay(g, z, x = 0) {
  const pos = g.attributes.position
  for (let i = 0; i < pos.count; i++) pos.setZ(i, grade(z - pos.getY(i), x + pos.getX(i)))
  pos.needsUpdate = true
  g.computeVertexNormals()
  g.computeBoundingSphere()
  return g
}
function mesh(geo, c, x, y, z, w, h, d, ry = 0, rx = 0, rz = 0, p = null) {
  const { tr, level, onGround } = placement
  if (tr && !p) {
    ;[x, z] = transform(x, z)
    w *= tr.k
    h *= tr.y
    d *= tr.k
    y *= tr.y
    ry += tr.a
  }
  if (onGround && !p) y += level ?? grade(z, x)
  if (!p && !c.isMaterial) {
    if (!batch.has(geo)) batch.set(geo, [])
    dummy.position.set(x, y, z)
    dummy.scale.set(w, h, d)
    dummy.rotation.set(rx, ry, rz, 'YXZ')
    dummy.updateMatrix()
    // Keep tiny hardware at the end of the instance array. A distant tile
    // can skip those instances without another draw call or collision change.
    const detail =
      (geo === cube || geo === tube || geo === round || geo === ball) &&
      max(w * h, w * d, h * d) < 1.14 &&
      max(w, h, d) < 3
    const room = Array.isArray(placement.interior)
      ? placement.interior
      : placement.interior
        ? level
        : null
    const source =
      geo.name === 'seating' && h === 1
        ? 'chair'
        : geo === panelLight || c.r > 2
          ? 'lamp'
          : geo === glassPane
            ? 'glass'
            : geo === skylight
              ? 'sky'
              : null
    if (source || (room !== null && geo === cube))
      lightSource(x, y, z, w, h, d, ry, level, placement.interior, source)
    batch
      .get(geo)
      .push([
        dummy.matrix.clone(),
        new T.Color(c),
        y > 0.09 && room === null,
        detail,
        room,
        placement.interior === 'flight',
        placement.prop,placement.chapter,placement.diningPerson,
      ])
    return
  }
  const m = new T.Mesh(geo, material(c))
  m.position.set(x, y, z)
  m.scale.set(w, h, d)
  m.rotation.set(rx, ry, rz, 'YXZ')
  m.castShadow = !c.isMaterial
  m.receiveShadow = true
  ;(p || scene).add(m)
  return m
}
// Use lower segment counts for distant foliage, trunks and hardware. Structural
// boxes, stairs and all collision shapes are identical at every distance.
const distantCrown = new T.SphereGeometry(1, 6, 4)
const distant = new Map([
  [crown, farCrown],
  [trunk, new T.CylinderGeometry(0.63, 1, 1, 6, 1, true)],
  [palmStem, new T.CylinderGeometry(0.86, 1, 1, 6, 1, true)],
  [orb, distantCrown],
  [round, distantCrown],
  [cone, new T.CylinderGeometry(0.54, 1, 1, 5, 1, true)],
  [tube, new T.CylinderGeometry(1, 1, 1, 5)],
])
function updateTiles(x, z, aerial = false, range = 190, race = false, viewY = cam.position.y) {
  // Signs are textured planes, outside the instanced batches.
  for (const m of signs) {
    const y = m.userData.room
    m.visible =
      (!aerial ||
        (race && y === undefined && m.geometry.parameters.width >= 2.1 && !m.userData.closed)) &&
      (y === undefined || (viewY > y - 0.5 && viewY < y + 4.95)) &&
      (m.position.x - x) ** 2 + (m.position.z - z) ** 2 < (m.userData.doorNumber ? 26 : 170) ** 2
  }
  for (const { mesh, near, far, full, coarse, room, flight,chapter,diningPerson } of tiles3d) {
    if ((hideDiners && diningPerson) || (aerial && room !== null)) {
      mesh.visible = false
      continue
    }
    const { center, radius } = mesh.boundingSphere
    const d = hypot(x - center.x, z - center.z) - radius
    // Tables, diners and crockery behind a concrete floor share one batch.
    // Exterior walls and lights stay in the regular distance-based tiles.
    // Repeated storeys share a furniture batch. Only the nearest storey is
    // visible through a doorway, while the fixed stairs and slabs span levels.
    if (Array.isArray(room)) {
      mesh.visible = d < 17 && viewY > room[0] - 0.22 && viewY < room.at(-1) + 3.2
      if (mesh.visible) {
        let y = room[0]
        for (const level of room) if (viewY > level - 0.22) y = level
        mesh.position.y = y - room[0]
      }
    } else if (flight) {
      // Keep a complete flight in view from both adjacent landings.
      mesh.visible = d < 34 && viewY >= room - 0.4 && viewY <= room + 8.8
    } else mesh.visible = room === null ? d < range : d < 47 && viewY > room - 0.5 && viewY < room + 4.95
    if(chapter&&hiddenFurniture(chapter)&&(chapter!==1||mesh.position.y>14))mesh.visible=false
    if (!mesh.visible) continue
    if (near.userData.coarse) {
      // Coarse furniture survives on the far side of a hall. No new draws.
      const span = near.name === 'diner' ? 6 : 14
      if (d > span + 2) mesh.geometry = near.userData.coarse
      else if (d < span - 2) mesh.geometry = near
      continue
    }
    // Looking down from the race deck, tiny hardware is subpixel even in the nearest tile.
    const detail = race ? 46 : graphics.detail
    if ((aerial && !race) || d > detail) {
      mesh.count = coarse
      mesh.geometry = far || near
    } else if (d < detail - (race ? 6 : 7)) {
      mesh.count = full
      mesh.geometry = near
    }
  }
}
const wallMaterial = bouncedLight(campusWalls())
const interior = roomSurface('interior'),
  slab = roomSurface('slab'),
  furnished = roomSurface('furnished')
const bark = barkMaterial()
const diners = roomSurface('diner')
const furniture = roomSurface('furniture')
const planting = roomSurface('planting')
planting.side = T.DoubleSide
const surfaces = new Map([
  [crown, leaves],
  [frond, palmLeaves],
  [panelLight, luminous],
  [bookRun, roomSurface('books')],
  [slabBox, slab],
  [skylight, roomSurface('skylight')],
  [glassPane, roomSurface('window')],
  [trunk, bark],
  [palmStem, bark],
])
function bake() {
  bakeShade(trees, blocks)
  for (const [geo, all] of batch) {
    const tiles = new Map()
    for (let v of all) {
      const size = geo.name === 'diner' ? 14 : geo.userData.coarse ? 28 : Array.isArray(v[4]) ? 24 : 56
      let a = v[0].elements,
        k =
          Math.floor(a[12] / size + 0.5) +
          ',' +
          Math.floor(a[14] / size + 0.5) +
          ',' +
          v[4] +
          (v[5] ? ':stairs' : '')+(v[7]?':story'+v[7]:'')+(v[8]?':diners':'')
      if (!tiles.has(k)) tiles.set(k, [])
      tiles.get(k).push(v)
    }
    for (const items of tiles.values())
      for (const shadow of [true, false]) {
        const list = items.filter((i) => i[2] === shadow).sort((a, b) => a[3] - b[3])
        if (!list.length) continue
        const outside = list[0][4] === null
        const finish =
          geo.name === 'diner'
            ? diners
            : geo.name === 'seating'
              ? furniture
              : geo.name === 'planting'
                ? planting
                : geo === cube
                  ? outside
                    ? wallMaterial
                    : interior
                  : geo.name === 'slab'
                    ? slab
                    : (surfaces.get(geo) ?? (outside ? base : furnished))
        const m = new T.InstancedMesh(geo, finish, list.length)
        list.forEach(([a, b], i) => {
          m.setMatrixAt(i, a)
          m.setColorAt(i, b)
        })
        m.castShadow = shadow
        m.receiveShadow = true
        scene.add(m)
        m.computeBoundingSphere()
        const cut = list.findIndex((entry) => entry[3])
        tiles3d.push({
          mesh: m,chapter:list[0][7], diningPerson: list[0][8],
          room: list[0][4],
          flight: list[0][5],
          anchors: list.some((entry) => entry[6]) ? list.map((entry) => entry[6]) : null,
          near: geo,
          far: distant.get(geo),
          full: list.length,
          coarse: cut < 0 ? list.length : cut,
        })
      }
  }
  batch.clear()
}
const box = (c, x, y, z, w, h, d, ry = 0, p) => mesh(cube, c, x, y, z, w, h, d, ry, 0, 0, p)
const cyl = (c, x, y, z, r, h, p) => mesh(tube, c, x, y, z, r, h, r, 0, 0, 0, p)
const oval = (c, x, y, z, w, h, d, p) => mesh(round, c, x, y, z, w, h, d, 0, 0, 0, p)
function rod(c, a, b, r, p, g = tube) {
  let v = V(...b).sub(V(...a)),
    q = new T.Quaternion().setFromUnitVectors(V(0, 1, 0), v.clone().normalize()),
    e = new T.Euler().setFromQuaternion(q, 'YXZ')
  return mesh(
    g,
    c,
    (a[0] + b[0]) / 2,
    (a[1] + b[1]) / 2,
    (a[2] + b[2]) / 2,
    r,
    v.length(),
    r,
    e.y,
    e.x,
    e.z,
    p,
  )
}
// Static artwork only. Resizing clears the drawing state between panels.
// Keep each finished image in CPU pixels so a WebGL restore does not depend
// on hundreds of live canvas contexts retaining their backing stores.
const paintSurface = document.createElement('canvas')
function paintedTexture(width, height, paint) {
  paintSurface.width = width
  paintSurface.height = height
  const ctx = paintSurface.getContext('2d', { willReadFrequently: true })
  paint(ctx)
  const tex = new T.Texture(ctx.getImageData(0, 0, width, height))
  tex.colorSpace = T.SRGBColorSpace
  tex.anisotropy = 4
  tex.needsUpdate = true
  return tex
}
const signMaterials = new Map()
function sign(
  s,
  x,
  y,
  z,
  w,
  h,
  rot = pi,
  bg = '#13564c',
  fg = '#fff7da',
  p = null,
  font = '"PingFang SC",sans-serif',
) {
  const px = clamp(Math.ceil(w * 1.5) * 64, 320, 1024)
  const height = Math.round((px * h) / w)
  const key = typeof s === 'string' && !p ? [s, px, height, bg, fg, font].join('|') : null
  let mat = key && signMaterials.get(key)
  if (!mat) {
    const tex = paintedTexture(px, height, (ctx) => {
      ctx.fillStyle = bg
      ctx.fillRect(0, 0, px, height)
      ctx.textAlign = 'center'
      ctx.textBaseline = 'middle'
      if (typeof s === 'function') return s(ctx)
      ctx.font = 'bold ' + min((px * 0.835) / s.length, height * 0.67) + 'px ' + font
      ctx.fillStyle = fg
      ctx.fillText(s, px / 2, height * 0.53)
    })
    mat = new T.MeshBasicMaterial({ map: tex })
    mat.userData.campusSign = true
    if (typeof s === 'string' && /^[A-Z]?\d{3,4}[A-Z]?$/.test(s)) mat.userData.roomLabel = s
    if (key) signMaterials.set(key, mat)
  }
  const panel = mesh(new T.PlaneGeometry(w, h), mat, x, y, z, 1, 1, 1, rot, 0, 0, p)
  if (placement.interior) panel.userData.room = placement.level
  if (!p) signs.push(panel)
  return panel
}
const cream = 0xfff3d9,
  brick = 0xca6441,
  white = 0xfffdf4,
  stone = 0xe5d5bb,
  glass = 0x286079,
  steel = 0x26424a,
  dark = 0x182c36,
  grass = 0x96c85f,
  asphalt = 0x75818a,
  path = 0xd4c8ac,
  green = 0x157565
const trees = [],
  blocks = []

// Overhead structures have no ground collision. Ease the following camera down
// as its position approaches a roof, including when the avatar has just exited.
const roofs = []
function cover(x, z, w, d, clearance) {
  const { tr } = placement
  const a = tr?.a ?? 0
  if (tr) {
    ;[x, z] = transform(x, z)
    w *= tr.k
    d *= tr.k
    clearance *= tr.y
  }
  roofs.push({ x, z, w: w / 2, d: d / 2, y: grade(z) + clearance - 0.34, a, c: cos(a), s: sin(a) })
}
function headroom(x, z) {
  let limit = Infinity
  for (const r of roofs) {
    const dx = x - r.x,
      dz = z - r.z
    const distance = max(abs(dx * r.c - dz * r.s) - r.w, abs(dx * r.s + dz * r.c) - r.d, 0)
    if (distance < 8) limit = min(limit, r.y + distance * distance * 0.21)
  }
  return limit
}
function block(x, z, w, d, h = 0, name = '', base = 0) {
  const { tr } = placement
  const a = tr?.a || 0
  if (tr) {
    let p = transform(x, z)
    x = p[0]
    z = p[1]
    w *= tr.k
    d *= tr.k
    h *= tr.y
  }
  const barrier = { x, z, w: w / 2, d: d / 2, base, h: h + base, name, a, c: cos(a), s: sin(a) }
  furnitureBlock(barrier)
  blocks.push(barrier)
  return barrier
}
function transform(x, z) {
  const { tr } = placement
  return [tr.x + (x * cos(tr.a) + z * sin(tr.a)) * tr.k, tr.z + (z * cos(tr.a) - x * sin(tr.a)) * tr.k]
}
const canvas = (w, h) => {
  const e = document.createElement('canvas')
  e.width = w
  e.height = h
  return e
}
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
function combine(p, mat) {
  let geos = []
  for (let m of p.children) {
    m.updateMatrix()
    let g = m.geometry.clone().applyMatrix4(m.matrix),
      col = []
    for (let i = 0; i < g.attributes.position.count; i++) col.push(...m.material.color.toArray())
    g.setAttribute('color', new T.Float32BufferAttribute(col, 3))
    geos.push(g.index ? g.toNonIndexed() : g)
  }
  p.clear()
  const m = new T.Mesh(mergeGeometries(geos), mat)
  p.add(m)
}

export {
  T,
  $,
  pi,
  tau,
  sin,
  cos,
  abs,
  min,
  max,
  hypot,
  atan2,
  clamp,
  lerp,
  V,
  random,
  rnd,
  pick,
  updateTiles,
  resize,
  tiles3d,
  signs,
  scene,
  cam,
  gl,
  sun,
  placeSun,
  sky,
  cube,
  panelLight,
  ball,
  orb,
  tube,
  cone,
  round,
  wheel,
  group,
  rise,
  placement,
  transform,
  grade,
  lay,
  mesh,
  bake,
  box,
  cyl,
  oval,
  rod,
  sign,
  paintedTexture,
  cream,
  brick,
  white,
  stone,
  glass,
  steel,
  dark,
  grass,
  asphalt,
  path,
  green,
  S,
  U,
  W,
  pt,
  mu,
  mw,
  trees,
  blocks,
  block,
  roofs,
  cover,
  headroom,
  canvas,
  combine,
}
