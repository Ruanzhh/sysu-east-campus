import guide from '../nightGuide.css' with { type: 'text' }

// Rasterize only the transparent HTML layer. The 3D pixels stay on the GPU.
// XMLSerializer escapes replay text. No user-supplied markup or remote resources.
function layer() {
  let last, image
  return async (ctx, root, css) => {
    const xml = new XMLSerializer().serializeToString(root)
    if (xml !== last) {
      const svg =
        '<svg xmlns="http://www.w3.org/2000/svg" width="' +
        innerWidth +
        '" height="' +
        innerHeight +
        '"><foreignObject width="100%" height="100%"><div xmlns="http://www.w3.org/1999/xhtml"><style>' +
        css.replaceAll('&', '&amp;').replaceAll('<', '&lt;') +
        '</style>' +
        xml +
        '</div></foreignObject></svg>'
      image = new Image()
      image.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg)
      await image.decode()
      last = xml
    }
    ctx.drawImage(image, 0, 0, 1920, 1080)
  }
}

export function composite() {
  const movie = layer(),
    effects = layer()
  const root = document.querySelector('.replayFx')
  const hud = root.querySelector('.recordedHud')
  const pointer = root.querySelector('.recordedPointer')
  const drawPointer = (ctx) => {
    if (!pointer.hidden) ctx.drawImage(pointer, 0, 0, 1920, 1080)
  }
  const danger = root.querySelector('.nightDanger')
  const page = root.querySelector('#nightPage')
  const whisper = root.querySelector('#nightWhisper')
  const murmur = root.querySelector('#nightMurmur')
  const dialog = root.querySelector('dialog')
  let paper, url
  return async (ctx, film) => {
    if (film) {
      const body = film.body
      const copy = body.cloneNode(false)
      for (const el of body.children) {
        if (el.matches('script,canvas,main,footer,style,#game,[hidden]')) continue
        copy.append(el.cloneNode(true))
      }
      const style =
        film.querySelector('style').textContent +
        ' body{background:transparent!important} [hidden]{display:none!important}'
      await movie(ctx, copy, style)
      return
    }
    if (!hud.hidden) ctx.drawImage(hud, 0, 0, 1920, 1080)
    const edges = !danger.hidden && Array.from(danger.children).some((el) => +el.style.opacity > 0)
    if (!edges && page.hidden && whisper.hidden && murmur.hidden && !dialog.open) return drawPointer(ctx)
    const copy = root.cloneNode(false)
    if (edges) copy.append(danger.cloneNode(true))
    if (!page.hidden && page.firstElementChild) {
      if (paper !== page.firstElementChild) {
        paper = page.firstElementChild
        url = paper.toDataURL()
      }
      const container = page.cloneNode(false)
      const img = new Image()
      img.src = url
      container.append(img)
      copy.append(container)
    }
    if (dialog.open) copy.append(dialog.cloneNode(true))
    if (!whisper.hidden) {
      const text = whisper.cloneNode(true)
      const style = getComputedStyle(whisper.firstElementChild)
      Object.assign(text.firstElementChild.style, {
        animation: 'none',
        opacity: style.opacity,
        transform: style.transform,
        filter: style.filter,
      })
      copy.append(text)
    }
    if (!murmur.hidden) copy.append(murmur.cloneNode(true))
    await effects(
      ctx,
      copy,
      guide.replaceAll('#nightPage canvas', '#nightPage img') +
        '.replayFx{position:fixed;inset:0;color:white;font:16px system-ui}.replayFx [hidden]{display:none!important}.replayFx dialog[open]{position:fixed;inset:0;margin:auto;max-height:72vh;overflow:hidden}',
    )
    drawPointer(ctx)
  }
}
