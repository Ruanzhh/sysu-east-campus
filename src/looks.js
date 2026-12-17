// Stable wire IDs. Keep the NPC outfit indices separate from network IDs.
export const looks = [
  { id: 0, key: 'default', name: '校园初见', style: 0 },
  // ID 1 was retired. Never map old clients to another player model.
  { id: 2, key: 'qian', name: '谦', style: 7 },
  { id: 3, key: 'hai', name: '海', style: 8 },
  { id: 4, key: 'qiang', name: '强', style: 9 },
]
export const lookFor = (id) => looks.find((item) => item.id === id) ?? looks[0]
