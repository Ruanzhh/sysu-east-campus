// Self-contained illustrations for both the thumbnail and the inspection view.
const paint = `<defs>
  <linearGradient id="steel" x2="0" y2="1">
    <stop stop-color="#5b615f"/><stop offset=".16" stop-color="#fff7db"/>
    <stop offset=".44" stop-color="#adaea2"/><stop offset=".85" stop-color="#555b5e"/><stop offset="1" stop-color="#b2ad96"/>
  </linearGradient>
  <linearGradient id="black" x2="0" y2="1">
    <stop stop-color="#151a20"/><stop offset=".2" stop-color="#56616a"/>
    <stop offset=".47" stop-color="#262d33"/><stop offset=".9" stop-color="#080d11"/><stop offset="1" stop-color="#343938"/>
  </linearGradient>
  <linearGradient id="gold" x2="0" y2="1">
    <stop stop-color="#845331"/><stop offset=".22" stop-color="#ffe2a5"/>
    <stop offset=".55" stop-color="#cd893d"/><stop offset="1" stop-color="#573823"/>
  </linearGradient>
  <radialGradient id="glass" cx=".36" cy=".22" r=".8">
    <stop stop-color="#6797a1"/><stop offset=".35" stop-color="#1d3b52"/>
    <stop offset=".68" stop-color="#080e19"/><stop offset="1" stop-color="#405158"/>
  </radialGradient>
  <pattern id="grip" width="6" height="6" patternUnits="userSpaceOnUse">
    <path d="M0 0L6 6M6 0L0 6" stroke="#05090b" stroke-width="1.4" opacity=".55"/>
  </pattern>
</defs>`

const torch = `<g transform="translate(180 110) rotate(-23)">
  <path d="M-127 8 C-172 12 -193 -40 -149 -41 S-133 4 -125 4" fill="none" stroke="#11181a" stroke-width="6"/>
  <rect x="-139" y="-27" width="204" height="54" rx="9" fill="url(#black)"/>
  <rect x="-111" y="-26" width="104" height="52" fill="url(#grip)"/>
  <path d="M-133 -26v51m8 -51v51M-6 -26v52" stroke="#0a1114" stroke-width="4"/>
  <rect x="-119" y="-28" width="9" height="56" rx="2" fill="url(#gold)"/>
  <rect x="2" y="-20" width="37" height="23" rx="10" fill="#141a1c" stroke="#737874"/>
  <rect x="6" y="-17" width="19" height="17" rx="6" fill="url(#gold)"/>
  <path d="M43 -27L86 -47H117V47H86L43 27Z" fill="url(#gold)"/>
  <path d="M87 -47H122V47H87Q61 0 87 -47" fill="url(#black)"/>
  <ellipse cx="120" rx="26" ry="47" fill="url(#black)" stroke="#808280"/>
  <ellipse cx="121" rx="21" ry="41" fill="url(#steel)"/>
  <ellipse cx="124" rx="17" ry="37" fill="#fff1c2"/>
  <ellipse cx="119" rx="8" ry="18" fill="#fffcef"/>
  <path d="M-92 6l18 -4m-22 8l6 -2m55 -18l9 -3M51 -9l9 -6m31 -8l5 -2" stroke="#e3d3ae" opacity=".55"/>
</g>`

const camera = `<g transform="rotate(-7 180 110)">
  <rect x="61" y="54" width="238" height="134" rx="14" fill="url(#steel)"/>
  <rect x="61" y="91" width="238" height="87" rx="6" fill="url(#black)"/>
  <rect x="61" y="91" width="238" height="87" rx="6" fill="url(#grip)"/>
  <rect x="73" y="43" width="38" height="12" rx="4" fill="url(#black)"/>
  <rect x="81" y="39" width="22" height="8" rx="3" fill="#ba4832"/>
  <rect x="243" y="41" width="39" height="14" rx="3" fill="url(#steel)"/>
  <path d="M122 75L143 29H216L236 75Z" fill="url(#steel)"/>
  <rect x="145" y="36" width="69" height="29" rx="4" fill="#383531"/>
  <rect x="149" y="40" width="61" height="21" rx="2" fill="#fff3cd"/>
  <path d="M150 45H209M150 50H209M150 55H209" stroke="#ceba8c"/>
  <rect x="249" y="64" width="31" height="18" rx="3" fill="url(#glass)" stroke="#403f39" stroke-width="3"/>
  <circle cx="85" cy="74" r="5" fill="#a73623"/>
  <path d="M88 143l9 -7m-6 11l14 -12m142 47h19" stroke="#b5ab90" opacity=".6"/>
  <g transform="translate(179 127)">
    <circle r="68" fill="url(#black)"/>
    <circle r="61" fill="#131a20" stroke="url(#steel)" stroke-width="6"/>
    <circle r="54" fill="none" stroke="#a4a598" stroke-dasharray="1 5" stroke-width="4"/>
    <circle r="46" fill="url(#glass)" stroke="#737a78" stroke-width="2"/>
    <circle r="24" fill="#070e14" stroke="#253747" stroke-width="6"/>
    <ellipse cx="-15" cy="-21" rx="16" ry="7" fill="#e0fff6" opacity=".38" transform="rotate(-24)"/>
    <circle cx="15" cy="23" r="5" fill="#7fb2a7" opacity=".54"/>
  </g>
</g>`

export const gearCards = {
  lamp: {
    name: '手电筒',
    key: 'F',
    picture: torch,
    text: '一支老旧的手电筒，微弱的光能穿透迷雾。但是小心亮得太久，会过热暂时熄灭。',
  },
  camera: {
    name: '照相机',
    key: 'C',
    picture: camera,
    text: '一台老式胶片相机，闪光灯需要一段时间才能重新亮起。它们似乎很怕那道光。',
  },
}

export function gearButton(id, reader, back) {
  const { name, key, picture, text } = gearCards[id]
  const image = document.createElement('img')
  image.alt = ''
  image.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 360 220">${paint}${picture}</svg>`,
  )
  const button = document.createElement('button')
  button.append(image, name + ' · ' + key)
  button.onclick = () => {
    const card = document.createElement('article')
    card.className = 'gearCard'
    card.dataset.gear = id
    const heading = document.createElement('h2')
    heading.textContent = name
    const description = document.createElement('p')
    description.textContent = text
    card.append(image.cloneNode(), heading, description)
    back.textContent = '返回背包　Esc'
    reader.replaceChildren(card, back)
    reader.showModal()
  }
  return button
}
