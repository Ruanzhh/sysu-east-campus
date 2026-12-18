// Stable wire IDs. Keep the NPC outfit indices separate from network IDs.
export const looks = [
  { id: 0, key: 'default', name: '校园初见', style: 0 },
  // ID 1 was retired. Never map old clients to another player model.
  { id: 2, key: 'qian', name: '谦', style: 7 },
  { id: 3, key: 'hai', name: '海', style: 8 },
  { id: 4, key: 'qiang', name: '强', style: 9 },
  { id: 5, key: 'dong', name: '栋', style: 10 },
  { id: 6, key: 'xin', name: '鑫', style: 11 },
]
export const lookFor = (id) => looks.find((item) => item.id === id) ?? looks[0]

// Optional eighth walking pose field. Zero preserves the original wire format.
export const companionsList = ['无', '异瞳猫', '卡皮巴拉', '吉娃娃']
export const hats = ['无', '兔耳', '猫耳', '熊耳']
export const tints = ['#ec9b9a', '#b097de', '#70aeda', '#7bc9aa', '#ffbe49', '#403c46']
// Keep the original three choices interleaved, then append the dog variants.
const dogStart = 3 * (1 + (hats.length - 1) * tints.length)
export function outfitCode(pet, hat, color) {
  const head = hat ? 1 + (hat - 1) * tints.length + color : 0
  return pet === 3 ? dogStart + head : pet + 3 * head
}
export function outfitParts(id = 0) {
  const head = id >= dogStart ? id - dogStart : Math.floor(id / 3)
  return {
    pet: id >= dogStart ? 3 : id % 3,
    hat: head ? 1 + Math.floor((head - 1) / tints.length) : 0,
    color: head ? (head - 1) % tints.length : 0,
  }
}
export const validOutfit = (id) =>
  Number.isInteger(id) &&
  id >= 0 &&
  id <= outfitCode(companionsList.length - 1, hats.length - 1, tints.length - 1)
