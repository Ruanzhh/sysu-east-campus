// Stable wire IDs. Keep the NPC outfit indices separate from network IDs.
export const looks = [
  { id: 0, key: 'default', name: '校园初见', style: 0, female: false },
  { id: 7, key: 'spring', name: '校园初见', style: 12, female: true },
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
export const hats = ['无', '兔耳', '猫耳', '熊耳', '蝴蝶结', '鹿角', '小皇冠', '嫩芽']
export const tints = ['#ec9b9a', '#b097de', '#70aeda', '#7bc9aa', '#ffbe49', '#403c46']
export const shirts = ['原款', '连帽衫', '棒球服', '短袖']
export const dyes = [
  ['原色', null],
  ['云白', 0xf7f2df],
  ['墨黑', 0x292938],
  ['珊瑚红', 0xc94452],
  ['海蓝', 0x3975bc],
  ['薄荷绿', 0x51b39a],
  ['藤紫', 0x9c80cc],
  ['杏黄', 0xf1ab43],
]

// Codes 0–75 keep their original meaning, including all 19 dog variants.
// New codes reserve two bits for the pet, six for the head and three for the shirt.
export function outfitCode(pet, hat, color, shirt = 0, dye = 0) {
  const head = hat ? 1 + (hat - 1) * tints.length + color : 0
  if (head < 19 && !shirt && !dye) return pet === 3 ? 57 + head : pet + 3 * head
  return 256 + pet + 4 * head + 256 * shirt + 2048 * dye
}
export function outfitParts(id = 0) {
  const n = id - 256
  const head = n >= 0 ? (n >> 2) & 63 : id >= 57 ? id - 57 : Math.floor(id / 3)
  return {
    pet: n >= 0 ? n & 3 : id >= 57 ? 3 : id % 3,
    hat: head ? 1 + Math.floor((head - 1) / tints.length) : 0,
    color: head ? (head - 1) % tints.length : 0,
    shirt: n >= 0 ? (n >> 8) & 7 : 0,
    dye: n >= 0 ? n >> 11 : 0,
  }
}
export function validOutfit(id) {
  if (!Number.isInteger(id) || id < 0 || id >= 256 + dyes.length * 2048) return false
  if (id < 256) return id <= 75
  const { pet, hat, color, shirt, dye } = outfitParts(id)
  return hat < hats.length && shirt < shirts.length && id === outfitCode(pet, hat, color, shirt, dye)
}
