const normalize = (text) =>
  text
    .normalize('NFKC')
    .toLowerCase()
    .replace(/[·\s号]/g, '')
export function visitSearch(select) {
  const input = document.getElementById('visitQuery')
  const results = document.getElementById('visitResults')
  const groups = [...select.querySelectorAll('optgroup')].map((group) => [group, [...group.children]])
  const panel = document.getElementById('visitPicker')
  const home = input.parentNode
  function closePicker() {
    if (!panel.open) return
    panel.close()
    home.insertBefore(input, select)
    home.insertBefore(results, select)
    refresh()
  }
  function openPicker(e) {
    if (select.disabled || panel.open) return
    e.preventDefault()
    e.stopPropagation()
    panel.append(input, results)
    panel.showModal()
    refresh()
    input.focus()
    input.select()
  }
  panel.querySelector('button').onclick = closePicker
  panel.oncancel = (e) => {
    e.preventDefault()
    closePicker()
  }
  panel.onkeydown = (e) => e.stopPropagation()
  // A touch tap dispatches a click after pointerup. Showing the dialog on
  // pointerdown lets that same tap select a destination under the finger.
  select.onpointerdown = (e) => {
    if (e.button === 0 && e.pointerType !== 'touch') openPicker(e)
  }
  select.onclick = openPicker
  select.onkeydown = (e) => {
    if (['Enter', ' ', 'ArrowDown', 'ArrowUp'].includes(e.key)) openPicker(e)
  }
  function refresh() {
    const query = normalize(input.value)
    results.replaceChildren()
    let count = 0
    for (const [group, items] of groups) {
      const matches = items.filter(
        (o) =>
          !query ||
          normalize(
            o.textContent +
              ' ' +
              group.label +
              (o.textContent.includes('计算机学院') ? ' 计院 cs 3楼 三楼' : ''),
          ).includes(query),
      )
      group.replaceChildren(...matches)
      if (matches.length) select.append(group)
      else group.remove()
      if ((!query && !panel.open) || group.hidden) continue
      if (panel.open && matches.length) {
        const heading = document.createElement('strong')
        heading.textContent = group.label
        results.append(heading)
      }
      for (const o of matches) {
        count++
        if (!panel.open && count > 5) continue
        const b = document.createElement('button')
        b.type = 'button'
        b.textContent = o.textContent
        b.onclick = () => {
          if (select.disabled || group.hidden) return
          closePicker()
          select.value = o.value
          select.dispatchEvent(new Event('change'))
        }
        results.append(b)
      }
    }
    if (query && !count) results.textContent = '没有匹配地点，试试建筑名或楼层'
    else if (!panel.open && query && count > 5) results.append('共 ' + count + ' 处，下拉查看全部')
  }
  input.oninput = refresh
  input.onkeydown = (e) => {
    e.stopPropagation()
    if (e.isComposing) return
    if (e.key === 'Enter') {
      e.preventDefault()
      results.querySelector('button')?.click()
    }
    if (e.key === 'Escape') {
      e.preventDefault()
      if (panel.open) return closePicker()
      input.value = ''
      refresh()
      input.blur()
    }
  }
  return () => {
    closePicker()
    input.value = ''
    input.disabled = select.disabled
    refresh()
  }
}
