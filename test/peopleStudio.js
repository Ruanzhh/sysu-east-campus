// Browser half of peopleViews.js, bundled against the selected campus revision.
import { T, gl } from '../src/engine.js'
import { makePerson, animatePerson } from '../src/people.js'
import { createActors, seatRider } from '../src/actors.js'
const studio = new T.Scene()
studio.background = new T.Color(0xc9d2d5)
const floor = new T.Mesh(new T.PlaneGeometry(80, 80), new T.MeshLambertMaterial({ color: 0xc3c6bf }))
floor.rotation.x = -Math.PI / 2
floor.receiveShadow = true
const key = new T.DirectionalLight(0xffebd5, 2.23)
key.position.set(3.5, 5.7, 4)
key.castShadow = true
key.shadow.mapSize.set(2048, 2048)
Object.assign(key.shadow.camera, {
  left: -2.65,
  right: 2.65,
  bottom: -2.65,
  top: 2.65,
  near: 1,
  far: 15,
})
key.shadow.camera.updateProjectionMatrix()
key.shadow.bias = -0.00006
key.shadow.normalBias = 0.003
const rim = new T.DirectionalLight(0xd1e6ff, 2.28)
rim.position.set(-2, 2.5, -3)
studio.add(floor, key, key.target, rim, new T.HemisphereLight(0xf4f9ff, 0xffe7cf, 1.62))
const objects = new T.Group()
studio.add(objects)
let actors
window.checkSteps = () => {
  const rig = makePerson()
  const skin = rig.p.children.find((m) => m.isSkinnedMesh)
  const close = skin.geometry
  // Change style with the previous pose active. Both eyes need to shut
  // without displacing the head, and reopen without changing the new mesh.
  if (rig.lids) {
    for (const index of [0, 1, 2, 7, 9, 10, 11, 0]) {
      rig.setStyle(index)
      const next = skin.geometry
      rig.blink(3.37)
      for (const eye of rig.lids) {
        if (eye.scale.y > 0.06 || eye.position.y < 0.14 || eye.position.y > 0.18)
          throw Error('eyelid ' + index)
      }
      rig.blink(3.62)
      if (rig.lids.some((lid) => lid.scale.y !== 1 || lid.position.y !== 0) || skin.geometry !== next)
        throw Error('open eyes ' + index)
    }
  }
  const heights = []
  for (const speed of [0, 1.6, 3.2, 6.8]) {
    const soles = [],
      crown = []
    for (let i = 0; i < 40; i++) {
      const t = (i * Math.PI) / 20
      animatePerson(rig, t, speed, null, t)
      rig.p.updateMatrixWorld(true)
      const bounds = new T.Box3().setFromObject(rig.p, true)
      soles.push(bounds.min.y)
      crown.push(bounds.max.y)
    }
    heights.push([speed, Math.min(...soles), Math.max(...soles), Math.min(...crown), Math.max(...crown)])
  }
  if (rig.setDistance) {
    rig.setDistance(20)
    const far = skin.geometry
    if (far === close || far.index.count > close.index.count * 0.25)
      throw Error('distant geometry did not simplify')
    rig.setDistance(15)
    if (skin.geometry !== far) throw Error('distance band')
    rig.setDistance(8)
    if (skin.geometry !== close) throw Error('failed to switch back')
  }
  return heights
}
window.renderView = ({ lens: [height, y, ...items], far }) => {
  objects.clear()
  const h = height / 2,
    w = (h * innerWidth) / innerHeight
  const cam = new T.OrthographicCamera(-w, w, h, -h, 0.1, 50)
  cam.position.set(0, y + height * 0.42, 6)
  cam.lookAt(0, y, 0)
  const tris = []
  for (const [id, x, turn, phase = 0, speed = 0, corner, sport] of items) {
    if (id === 'bike') {
      actors ??= createActors()
      const { bike, rider } = actors
      bike.position.set(x, 0.06, 0)
      bike.rotation.set(0, turn, 0)
      seatRider(bike, rider.p)
      objects.add(bike, rider.p)
      continue
    }
    const rig = makePerson(id, false, corner, sport)
    if (far) rig.setDistance?.(25)
    rig.p.position.set(x, 0, 0)
    rig.p.rotation.y = turn
    animatePerson(rig, phase, speed)
    if (phase < 0) rig.blink?.(-phase)
    objects.add(rig.p)
    rig.p.traverse((m) => {
      if (!m.isSkinnedMesh) return
      const g = m.geometry,
        attr = g.attributes
      for (const attrName of ['position', 'normal', 'color', 'skinWeight']) {
        if (!attr[attrName].array.every(Number.isFinite)) throw Error('invalid ' + id + ' ' + attrName)
      }
      if (attr.skinIndex.array.some((i) => i >= m.skeleton.bones.length))
        throw Error('missing joint ' + id)
      for (let i = 0; i < attr.skinWeight.count; i++) {
        const v = new T.Vector4().fromBufferAttribute(attr.skinWeight, i)
        if (Math.abs(v.x + v.y + v.z + v.w - 1) > 1e-5) throw Error('weight')
      }
      tris.push((g.index || attr.position).count / 3)
    })
  }
  gl.render(studio, cam)
  return { tris, pixels: gl.domElement.toDataURL('image/jpeg', 0.97) }
}
