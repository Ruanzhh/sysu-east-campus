import cover from '../assets/cover.webp'
import students from '../assets/students.webp'
import items from '../assets/items.webp'
import spirits from '../assets/spirits.webp'
import library from '../assets/library.webp'
export const images = {}
export const ready = (root) =>
  Promise.all(
    Object.entries({ cover, students, items, spirits, library }).map(async ([key, url]) => {
      if (key !== 'library')
        (root.host || root.documentElement).style.setProperty('--' + key, 'url("' + url + '")')
      const image = new Image()
      image.src = url
      images[key] = image
      await image.decode()
    })
  )
export function sprite(ctx, sheet, index, x, y, size, round = true) {
  const img = images[sheet],
    cols = sheet === 'items' ? 5 : 4,
    rows = sheet === 'items' ? 4 : 2
  const w = img.width / cols,
    h = img.height / rows
  ctx.save()
  if (round) {
    ctx.beginPath()
    ctx.arc(x, y, size / 2, 0, Math.PI * 2)
    ctx.clip()
  }
  ctx.drawImage(
    img,
    (index % cols) * w + 1,
    Math.floor(index / cols) * h + 1,
    w - 2,
    h - 2,
    x - size / 2,
    y - size / 2,
    size,
    size
  )
  ctx.restore()
}
