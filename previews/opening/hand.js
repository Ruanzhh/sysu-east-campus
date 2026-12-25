import * as T from 'three'
import { put, box } from './room.js'

export function hand(parent, i) {
  const wrist = put(parent, new T.Group(), 0, 0, 0)
  const skin = [0xf4b585, 0xd59773, 0xf6b582, 0xedac81][i]
  const color = [0x465f9d, 0xd24929, 0x216659, 0xe6a12a][i]
  const sleeve = put(parent, new T.Group(), 0, 0, 0)
  const upper = put(parent, new T.Group(), 0, 0, 0)
  const elbow = new T.Vector3(0, 0, 0.29)
  const cuff = new T.Vector3(0, 0, 0.085)
  box(sleeve, color, 0, 0, 0.155, 0.106, 0.095, 0.31, 0.036)
  box(upper, color, 0, 0, 0.13, 0.114, 0.105, 0.34, 0.04)
  box(sleeve, color, 0, 0, 0.025, 0.095, 0.087, 0.06, 0.017)
  box(sleeve, 0xe3c59a, 0, 0, 0.023, 0.097, 0.089, 0.009, 0.003)
  box(wrist, skin, 0, 0, 0.077, 0.068, 0.045, 0.084, 0.018)
  box(wrist, skin, 0, 0, 0.033, 0.082, 0.044, 0.089, 0.019)
  const fingers = []
  for (let j = 0; j < 4; j++) {
    const joint = put(wrist, new T.Group(), (j - 1.5) * 0.019, 0.003, 0.008)
    const len = [0.043, 0.048, 0.044, 0.035][j]
    box(joint, skin, 0, 0, -len * 0.45, 0.019, 0.022, len, 0.009)
    const tip = put(joint, new T.Group(), 0, 0, -len * 0.88)
    box(tip, skin, 0, 0, -0.015, 0.018, 0.019, 0.036, 0.009)
    fingers.push({ joint, tip })
  }
  const thumb = put(wrist, new T.Group(), -0.028, -0.006, 0.049)
  box(thumb, skin, 0, 0, -0.024, 0.03, 0.028, 0.066, 0.013)
  return (x, y, z, grip) => {
    wrist.position.set(x, y + 0.041, z + 0.024)
    wrist.rotation.y = (x - 0.22) * 0.62
    thumb.rotation.set(-0.55, -0.12 + 0.43 * (1 - grip), 0.1)
    fingers.forEach(({ joint, tip }, j) => {
      joint.rotation.x = -0.22 - 0.52 * grip - 0.046 * j
      tip.rotation.x = -0.32 - 0.8 * grip
    })
    // Stay in seat-local space. Passing the old lookAt target on withdrawal
    // used to flip the sleeve back across the table.
    sleeve.position.copy(cuff).applyQuaternion(wrist.quaternion).add(wrist.position)
    const bend = T.MathUtils.smoothstep(sleeve.position.z, 0.33, 0.85)
    sleeve.rotation.set(-0.12 + 0.18 * bend, 0.32 - 0.65 * (x - 0.05) + 0.32 * bend, 0, 'YXZ')
    upper.position.copy(elbow).applyQuaternion(sleeve.quaternion).add(sleeve.position)
    upper.rotation.set(-0.55 - 0.66 * bend, -0.16 - 0.65 * bend, 0, 'YXZ')
  }
}
