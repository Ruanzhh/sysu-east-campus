export async function readMessage(request, limit = 960) {
  if (
    !request.headers.get('Content-Type')?.toLowerCase().startsWith('application/json') ||
    Number(request.headers.get('Content-Length')) > limit ||
    !request.body
  )
    return
  const reader = request.body.getReader()
  const buf = new Uint8Array(limit)
  let offset = 0
  for (;;) {
    const { done, value } = await reader.read()
    if (done) break
    if (offset + value.length > buf.length) {
      await reader.cancel()
      return
    }
    buf.set(value, offset)
    offset += value.length
  }
  return JSON.parse(new TextDecoder().decode(buf.subarray(0, offset)))
}
