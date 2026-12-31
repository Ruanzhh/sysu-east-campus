import * as T from 'three'
import { finish, poolMap, indoorMaterial, randomStream } from './light.js'
import { levels, height, obstacle } from './plan.js'

const boxGeo = new T.BoxGeometry(),
  column = new T.CylinderGeometry(1, 1, 1, 16)
const unit = new T.Vector3(0, 1, 0)
const blank = new T.Object3D(),
  point = new T.Vector3()

// All y values are relative to the current storey. A kit owns only its CPU
// staging buffers. The returned scene owns the GPU buffers and light maps.
export function floorKit(i, assets) {
  const base = levels[i],
    h = height(i)
  const room = new T.Group(),
    structure = new T.Group(),
    contents = new T.Group(),
    detail = new T.Group()
  room.name = '东校园图书馆 ' + (i + 1) + 'F'
  room.position.y = base
  room.add(structure, contents)
  contents.add(detail)
  const field = poolMap(),
    walls = [],
    items = [],
    marks = [],
    lamps = [],
    batches = new Map()
  const standby = new T.Vector4(0, 0, 0, 0)
  const pictures = new Map()
  const stride = new T.Vector4(0, 0, 0, 0)
  const seat = new T.Vector3(0.18, 0.79, 0)
  const floor = {
    i,
    seat,
    room,
    structure,
    contents,
    detail,
    walls,
    items,
    marks,
    events: [],
    doors: [],
    halos: [],
    stride,
  }
  let layer = structure
  let moving,
    slideId = 0
  const dice = randomStream(403 + i)
  function record(geometry, c, kind) {
    if (!batches.has(geometry)) batches.set(geometry, new Map())
    const id = layer.id * 2 + Number(kind === finish.glass)
    const set = batches.get(geometry)
    if (!set.has(id))
      set.set(id, { layer, glass: kind === finish.glass, matrices: [], finishes: [], colours: [] })
    const batch = set.get(id)
    blank.updateMatrix()
    if (moving)
      moving.push({
        batch,
        offset: batch.matrices.length + 12,
        x: blank.position.x,
        z: blank.position.z,
      })
    batch.matrices.push(...blank.matrix.elements)
    batch.finishes.push(kind, Number(geometry === boxGeo))
    batch.colours.push(...new T.Color(c).toArray())
  }
  function piece(geo, c, x, y, z, w, H, d, a = 0, kind = 0, tilt = 0, roll = 0) {
    blank.position.set(x, y, z)
    blank.rotation.set(tilt, a, roll, 'YXZ')
    blank.scale.set(w, H, d)
    record(geo, c, kind)
  }
  function box(...args) {
    piece(boxGeo, ...args)
  }
  function cyl(c, x, y, z, r, H, kind = 0) {
    piece(column, c, x, y, z, r, H, r, 0, kind)
  }
  function rod(c, A, B, r) {
    point.fromArray(B).sub(blank.position.fromArray(A))
    blank.position.addScaledVector(point, 0.5)
    blank.scale.set(r, point.length(), r)
    blank.quaternion.setFromUnitVectors(unit, point.normalize())
    record(column, c, finish.steel)
  }
  function hit(x, z, w, d, a = 0, solid = false, ao = 0.77) {
    const wall = obstacle(x, z, w, d, a)
    wall.solid = solid
    walls.push(wall)
    if (ao) field.shade(x, z, w, d, a, ao)
    return wall
  }
  function wall(x, z, w, d, c = 0xb7b6aa, H = h - 0.18, a = 0) {
    box(c, x, H / 2, z, w, H, d, a, finish.plaster)
    box(0x394c49, x, 0.087, z, w + 0.034, 0.174, d + 0.034, a, finish.stone)
    hit(x, z, w, d, a, true)
  }
  function panel(x, y, z, w, H, a, spec, tilt = 0, lit = false, roll = 0) {
    let uv
    if (spec === 'rain') uv = { map: assets.window.map, l: 0, r: w / 14, t: 1, b: 0 }
    else if (spec.startsWith('photo|') && assets.exhibit) {
      const photo = Number(spec.slice(6))
      const l = (photo % 2) * 0.5,
        b = photo < 2 ? 0.5 : 0
      uv = { map: assets.exhibit, l: l + 0.008, r: l + 0.492, t: b + 0.492, b: b + 0.008 }
    } else if (spec === 'contact' || spec === 'ring' || spec === 'scuff') {
      if (!assets.contact) return
      const u = spec === 'ring' ? 0.5 : 0
      const v = spec === 'scuff' ? 0 : 0.5
      uv = { map: assets.contact, l: u + 0.004, r: u + 0.496, t: v + 0.496, b: v + 0.004 }
    } else uv = assets.press.region(spec, w, H)
    const id = uv.map.id + ':' + Number(lit) + ':' + layer.id
    // Printed faces travelling with one sliding object get their own
    // batch. Static pages and labels still share the same atlas.
    const key = moving ? id + ':slide' + slideId : id
    if (!pictures.has(key)) {
      const batch = { map: uv.map, layer, lit, positions: [], uvs: [], profiles: [] }
      pictures.set(key, batch)
      moving?.push(batch)
    }
    const pg = pictures.get(key)
    const spine = spec.startsWith('spine|')
    const count = spine ? Number(spec.split('|')[2]) : 1
    const kind =
      spine || spec.startsWith('folder|')
        ? finish.spine
        : spec.startsWith('board|')
          ? finish.board
          : spec === 'rail'
            ? finish.steel
            : finish.paper
    blank.position.set(x, y, z)
    blank.rotation.set(tilt, a, roll, 'YXZ')
    blank.scale.set(w, H, 1)
    blank.updateMatrix()
    const page = spec.startsWith('journal|') || spec.startsWith('page|')
    const leftPage = spec === 'journal|左' || spec === 'page|0'
    const rise = Math.min(0.033, w * 0.091)
    const steps = page ? 20 : 1
    for (let i = 0; i < steps; i++) {
      for (const [dx, v] of [
        [0, 0],
        [1, 0],
        [1, 1],
        [0, 0],
        [1, 1],
        [0, 1],
      ]) {
        const u = (i + dx) / steps
        const distance = leftPage ? 1 - u : u
        const fold = page ? rise * (1 - Math.exp(-distance * 24)) * Math.exp(-distance * 2.63) : 0
        pg.positions.push(
          ...point
            .set(u - 0.5, v - 0.5, fold)
            .applyMatrix4(blank.matrix)
            .toArray(),
        )
        pg.uvs.push(uv.l + u * (uv.r - uv.l), v ? uv.t : uv.b)
        pg.profiles.push(u * count, v, kind)
      }
    }
  }
  function halo(x, y, z, size, colour, opacity = 0.28) {
    lamps.push({ x, y, z, size, colour, opacity, layer })
  }
  function item(x, z, label, action, reach = 2.2) {
    items.push({ x, z, label, action, reach })
  }
  function mark(x, z, label) {
    marks.push({ x, z, label })
  }
  // A door leaf, chair or book moves inside the original batch. Its collider
  // travels the same distance so an ajar door has a real, changing gap.
  function slide(dx, dz, make) {
    const parts = []
    slideId++
    moving = parts
    const w = make()
    moving = null
    const x = w?.x,
      z = w?.z
    return (t) => {
      if (w) {
        w.x = x + t * dx
        w.z = z + t * dz
      }
      for (const p of parts) {
        if (p.mesh) {
          p.mesh.position.set(t * dx, 0, t * dz)
          continue
        }
        const attr = p.batch.mesh.instanceMatrix
        attr.array[p.offset] = p.x + t * dx
        attr.array[p.offset + 2] = p.z + t * dz
        attr.needsUpdate = true
      }
    }
  }
  function build() {
    const map = field.bake()
    assets.maps.push(map)
    const uniforms = {
      ...assets.uniforms,
      seat: { value: seat },
      standby: { value: standby },
      stride: { value: stride },
    }
    const material = indoorMaterial(new T.MeshLambertMaterial(), i, map, uniforms)
    for (const [geometry, groups] of batches) {
      for (const g of groups.values()) {
        const geo = geometry.clone()
        geo.setAttribute('aSurface', new T.InstancedBufferAttribute(new Uint8Array(g.finishes), 2))
        const mesh = new T.InstancedMesh(geo, g.glass ? assets.glass : material, g.finishes.length / 2)
        mesh.instanceMatrix.array.set(g.matrices)
        g.mesh = mesh
        mesh.instanceColor = new T.InstancedBufferAttribute(new Float32Array(g.colours), 3)
        g.matrices = g.finishes = g.colours = null
        mesh.castShadow = mesh.receiveShadow = !g.glass
        g.layer.add(mesh)
      }
    }
    for (const pg of pictures.values()) {
      const geo = new T.BufferGeometry()
      geo.setAttribute('position', new T.Float32BufferAttribute(pg.positions, 3))
      geo.setAttribute('uv', new T.Float32BufferAttribute(pg.uvs, 2))
      geo.setAttribute('aProfile', new T.Uint8BufferAttribute(pg.profiles, 3))
      geo.computeVertexNormals()
      let mat
      if (pg.map === assets.window.map) mat = assets.window
      else if (pg.map === assets.contact)
        mat = new T.MeshBasicMaterial({
          map: pg.map,
          color: 0x080906,
          transparent: true,
          opacity: 0.49,
          depthWrite: false,
        })
      else if (pg.lit) mat = new T.MeshBasicMaterial({ map: pg.map })
      else mat = indoorMaterial(new T.MeshLambertMaterial({ map: pg.map }), i, map, uniforms)
      const mesh = new T.Mesh(geo, mat)
      mesh.receiveShadow = true
      pg.layer.add(mesh)
      pg.mesh = mesh
      pg.positions = pg.uvs = pg.profiles = null
    }
    for (const l of lamps) {
      const sprite = new T.Sprite(
        new T.SpriteMaterial({
          map: assets.glow,
          color: l.colour,
          opacity: l.opacity,
          blending: T.AdditiveBlending,
          transparent: true,
          depthWrite: false,
          fog: false,
        }),
      )
      sprite.position.set(l.x, l.y, l.z)
      sprite.scale.setScalar(l.size)
      sprite.userData.peak = l.opacity
      floor.halos.push(sprite)
      l.layer.add(sprite)
    }
    pictures.clear()
    batches.clear()
    lamps.length = 0
    return floor
  }
  return {
    i,
    h,
    base,
    seat,
    exhibit: assets.exhibit,
    student: assets.student,
    grain: assets.uniforms?.stains,
    receiptPrint: assets.receiptPrint,
    attach: (object) => layer.add(object),
    box,
    cyl,
    rod,
    piece,
    wall,
    hit,
    panel,
    halo,
    mark,
    item,
    dice,
    build,
    slide,
    events: floor.events,
    doors: floor.doors,
    light: field.light,
    shade: field.shade,
    standby(x, y, z) {
      standby.set(x, y + base, z, 1)
    },
    decorate() {
      layer = contents
    },
    closeUp(make) {
      const previous = layer
      layer = detail
      make()
      layer = previous
    },
  }
}
