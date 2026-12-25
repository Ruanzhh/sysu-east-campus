const tracks = {
  'Lightless Dawn': '1100655',
  'Oppressive Gloom': '1100885',
  'Controlled Chaos': '1200059',
  'Heartbreaking': '1100208',
  'At Rest': '1100748',
  'Long Note Two': '1100420',
  'Unseen Horrors': '1400043',
  'The Descent': '1200094',
}
export const credits = `<details style="font:13px/1.6 system-ui;max-width:38em;margin:0 auto">
<summary style="cursor:pointer">剧情配乐 · Kevin MacLeod</summary>
${Object.entries(tracks).map(([name,id]) =>
  `<a style="color:inherit;background:none;padding:0" target="_blank" rel="noopener" href="https://incompetech.com/music/royalty-free/index.html?isrc=USUAN${id}">${name}</a>`).join(' · ')}
<br>incompetech.com · <a style="color:inherit;background:none;padding:0" href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noopener">CC BY 4.0</a> · 已剪辑、调节音量与混音</details>`
