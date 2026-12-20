export function setupFeedback(release) {
  const button = document.getElementById('feedbackBtn')
  const dialog = document.getElementById('feedbackPanel')
  const form = dialog.querySelector('form')
  const status = document.getElementById('feedbackStatus')
  const submit = document.getElementById('feedbackSend')
  const { message, nickname, category } = form.elements
  let id,
    busy = false

  function show(text, error = false) {
    status.textContent = text
    status.toggleAttribute('data-error', error)
  }
  function edit() {
    id = undefined
    submit.disabled = !message.value.trim()
    show(message.value.length + ' / 1000')
  }
  button.hidden = false
  button.onclick = () => {
    release()
    dialog.showModal()
  }
  dialog.querySelector('header button').onclick = () => dialog.close()
  dialog.onkeydown = dialog.onkeyup = (event) => event.stopPropagation()
  form.oninput = edit
  edit()
  form.onsubmit = async (event) => {
    event.preventDefault()
    if (busy || !message.value.trim()) return
    busy = true
    for (const el of form.elements) el.disabled = true
    show('正在提交…')
    try {
      id ??= crypto.randomUUID()
      const response = await fetch('/api/feedback', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          id,
          category: category.value,
          nickname: nickname.value,
          message: message.value,
        }),
        signal: AbortSignal.timeout(12000),
      })
      if (response.status === 429) return show('提交过于频繁，请稍后再试。', true)
      if (!response.ok || !(await response.json()).ok) throw new Error()
      form.reset()
      id = undefined
      show('反馈已保存，谢谢你！')
    } catch {
      show('未能确认提交，内容已保留，请重试。', true)
    } finally {
      busy = false
      for (const el of form.elements) el.disabled = false
      submit.disabled = !message.value.trim()
    }
  }
}
