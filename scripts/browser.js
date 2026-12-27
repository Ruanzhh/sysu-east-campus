import { existsSync } from 'node:fs'
import { chromium } from 'playwright-core'

// On macOS the software renderer can stall WebGL input and room heartbeats.
// Use a full browser with Metal when available, keeping the normal headless fallback.
export function launchGameBrowser(extraArgs = [], gpu = process.env.SYSU_GPU === '1') {
  let channel
  if (process.platform === 'darwin') {
    if (existsSync(chromium.executablePath())) channel = 'chromium'
    else if (existsSync('/Applications/Google Chrome.app/Contents/MacOS/Google Chrome'))
      channel = 'chrome'
  }
  if (process.platform === 'win32' && !existsSync(chromium.executablePath())) {
    if (existsSync(process.env.ProgramFiles + '/Google/Chrome/Application/chrome.exe'))
      channel = 'chrome'
    else if (existsSync(process.env['ProgramFiles(x86)'] + '/Microsoft/Edge/Application/msedge.exe'))
      channel = 'msedge'
  }
  return chromium.launch({
    channel: gpu && !channel ? 'chromium' : channel,
    args: [
      ...extraArgs,
      ...(gpu && process.platform === 'linux' ? ['--enable-gpu', '--use-angle=gl'] : []),
      ...(channel && process.platform === 'darwin' ? ['--enable-gpu', '--use-angle=metal'] : []),
      '--enable-unsafe-swiftshader',
      '--disable-background-timer-throttling',
      '--disable-renderer-backgrounding',
      '--disable-backgrounding-occluded-windows',
    ],
  })
}
