// Stable wire IDs. Keep the NPC outfit indices separate from network IDs.
export const looks = [
  { id: 0, key: 'default', name: '校园初见', style: 0 },
  { id: 1, key: 'dolts', name: 'dolts', style: 7 },
]
export const lookFor = (id) => looks.find((item) => item.id === id) ?? looks[0]
