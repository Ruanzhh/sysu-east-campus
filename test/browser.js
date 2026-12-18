import { existsSync } from 'node:fs'
import { chromium } from 'playwright-core'

// On macOS the software renderer can stall WebGL input and room heartbeats.
// Use a full browser with Metal when available, keeping the normal headless fallback.
export function launchGameBrowser() {
  let channel
  if (process.platform === 'darwin') {
    if (existsSync(chromium.executablePath())) channel = 'chromium'
    else if (existsSync('/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'))
      channel = 'chrome'
  }
  return chromium.launch({
    channel,
    args: [
      ...(channel ? ['--enable-gpu', '--use-angle=metal'] : []),
      '--enable-unsafe-swiftshader',
      '--disable-background-timer-throttling',
      '--disable-renderer-backgrounding',
      '--disable-backgrounding-occluded-windows',
    ],
  })
}
