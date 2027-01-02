/** Nghé: trâu con xanh tím đội lá sen, vẽ theo bảng nhân vật của dự án. */
export type Mood = 'wave' | 'point' | 'happy' | 'cheer'

const INK = '#3B2A4A'
const SKIN = '#8287CF'
const HOOF = '#4C4672'

/** Tay là nét dày: lớp viền ở dưới, lớp da ở trên, móng ở đầu. */
const arm = (d: string, x: number, y: number, cls = '') => `<g class="${cls}">
<path d="${d}" stroke="${INK}" stroke-width="29"/><path d="${d}" stroke="${SKIN}" stroke-width="20"/>
<circle cx="${x}" cy="${y}" r="12" fill="${HOOF}" stroke="${INK}" stroke-width="4.5"/></g>`
const downL = arm('M70 168Q54 180 52 200', 51, 205)
const upL = arm('M70 168Q44 164 32 142', 29, 135, 'm-up-l')
const upR = arm('M130 168Q156 164 168 142', 171, 135, 'm-up-r')
const pointing = `<g class="m-point-arm"><path d="M130 170Q150 172 168 162" stroke="${INK}" stroke-width="29"/>
<path d="M172 160l20-9" stroke="${INK}" stroke-width="17"/>
<path d="M130 170Q150 172 168 162" stroke="${SKIN}" stroke-width="20"/>
<circle cx="171" cy="161" r="12" fill="${HOOF}" stroke="${INK}" stroke-width="4.5"/><path d="M172 160l20-9" stroke="${HOOF}" stroke-width="8"/></g>`
const heart = `<path class="m-heart" d="M100 222c-26-16-34-31-27-42 7-10 21-8 27 5 6-13 20-15 27-5 7 11-1 26-27 42z" fill="#F2405A" stroke="${INK}" stroke-width="5"/>
<path d="M84 184q-4 4-3 9" stroke="#FFB3BF" stroke-width="4.5"/>`

const arms: Record<Mood, string> = {
  wave: downL + arm('M130 168Q156 164 168 142', 171, 135, 'm-wave-arm'),
  point: downL + pointing,
  happy: upL + upR,
  cheer: heart + arm('M68 172Q52 192 70 197', 74, 197) + arm('M132 172Q148 192 130 197', 126, 197),
}

const eye = (x: number) => `<ellipse cx="${x}" cy="93" rx="12" ry="14" fill="#fff" stroke="${INK}" stroke-width="3.5"/>
<ellipse cx="${x}" cy="94" rx="8.5" ry="10.5" fill="${INK}"/><circle cx="${x + 3}" cy="89" r="3.6" fill="#fff"/><circle cx="${x - 3}" cy="99" r="1.8" fill="#fff"/>`
const openEyes = `<g class="m-blink">${eye(68)}${eye(132)}</g>`
const shutEyes = `<path d="M57 97q11-14 22 0M121 97q11-14 22 0" stroke="${INK}" stroke-width="5.5"/>`
const laugh = `<path d="M84 128q8 4 16 0 8 4 16 0-1 18-16 18t-16-18z" fill="#C8374F" stroke="${INK}" stroke-width="4"/><path d="M92 141q8-6 16 0-3 4-8 4t-8-4z" fill="#FF8FA3"/>`
const smile = `<path d="M87 130q7 7 13 0 6 7 13 0" stroke="${INK}" stroke-width="4"/>`
const faces: Record<Mood, string> = {
  wave: openEyes + laugh, point: openEyes + laugh, happy: shutEyes + laugh, cheer: openEyes + smile,
}

export const mascot = (mood: Mood): string => `<svg class="mascot m-${mood}" viewBox="0 0 200 250" aria-hidden="true" fill="none" stroke-linecap="round" stroke-linejoin="round">
<path d="M134 214q22 8 26-8" stroke="${INK}" stroke-width="6"/><path d="M155 207q0-14 12-16 2 14-5 20z" fill="${HOOF}" stroke="${INK}" stroke-width="4"/>
<path d="M68 200v33q0 8 8 8h14q8 0 8-8v-12h4v12q0 8 8 8h14q8 0 8-8v-33z" fill="${SKIN}" stroke="${INK}" stroke-width="5"/>
<path d="M68 229h30v4q0 8-8 8H76q-8 0-8-8zM102 229h30v4q0 8-8 8h-14q-8 0-8-8z" fill="${HOOF}" stroke="${INK}" stroke-width="5"/>
<path d="M100 140c26 0 38 22 38 48 0 24-14 36-38 36s-38-12-38-36c0-26 12-48 38-48z" fill="${SKIN}"/>
<path d="M68 160q-6 14-6 28 0 20 12 29M132 160q6 14 6 28 0 20-12 29" stroke="${INK}" stroke-width="5"/>
<ellipse cx="100" cy="192" rx="25" ry="26" fill="#A5A9E3"/>
${arms[mood]}
<g class="m-head">
<path d="M48 82Q16 66 9 84q-3 24 21 28 16 2 24-10zM152 82q32-16 39 2 3 24-21 28-16 2-24-10z" fill="${SKIN}" stroke="${INK}" stroke-width="5"/>
<path d="M42 88q-20-9-25-1 0 14 16 15 9 0 13-7zM158 88q20-9 25-1 0 14-16 15-9 0-13-7z" fill="#FFA99C"/>
<path d="M62 58Q50 68 42 64 22 50 34 22q3-5 6 0 4 16 28 22zM138 58q12 10 20 6 20-14 8-42-3-5-6 0-4 16-28 22z" fill="#FBE6C4" stroke="${INK}" stroke-width="5"/>
<path d="M29 42q7 2 11-3M171 42q-7 2-11-3" stroke="#D9B98C" stroke-width="3.5"/>
<path d="M100 38c36 0 56 22 56 58 0 37-20 56-56 56s-56-19-56-56c0-36 20-58 56-58z" fill="${SKIN}" stroke="${INK}" stroke-width="5"/>
<path d="M60 73q6-5 12-2M128 71q6-3 12 2" stroke="#4F4D92" stroke-width="4.5"/>
<path d="M50 53q-3-13 10-17 5-16 24-15l14 3 16-7q22-1 28 12 16 3 13 19-2 9-13 7-9 9-22 3-12 9-26 1-14 8-25-1-16 5-19-5z" fill="#62C654" stroke="${INK}" stroke-width="5"/>
<path d="M100 35 76 45M100 35l-20-6M100 35l4 17M100 35l26 12M100 35l24-8" stroke="#3A9A3E" stroke-width="3.5"/>
<ellipse cx="100" cy="125" rx="36" ry="24" fill="#FFC2A0" stroke="${INK}" stroke-width="4.5"/>
<ellipse cx="87" cy="115" rx="4" ry="4.8" fill="#7A3B4A"/><ellipse cx="113" cy="115" rx="4" ry="4.8" fill="#7A3B4A"/>
<ellipse cx="55" cy="116" rx="8.5" ry="7" fill="#FF8C9A"/><ellipse cx="145" cy="116" rx="8.5" ry="7" fill="#FF8C9A"/>
${faces[mood]}</g></svg>`
