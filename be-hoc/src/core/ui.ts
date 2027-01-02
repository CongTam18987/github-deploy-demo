const icon = (body: string) =>
  `<svg viewBox="0 0 64 64" aria-hidden="true" fill="none" stroke="#3B2A4A" stroke-width="5" stroke-linecap="round" stroke-linejoin="round">${body}</svg>`

export const icons = {
  home: icon('<path fill="#fff" d="M16 28v24h32V28"/><path fill="#FF8A5B" d="M8 32 32 11l24 21z"/><path fill="#FFC93C" d="M27 52V40h10v12"/>'),
  back: icon('<path fill="#fff" d="M30 14 12 32l18 18V40h22V24H30z"/>'),
  listen: icon('<path fill="#fff" d="M10 25v14h10l14 11V14L20 25z"/><path d="M43 24q6 8 0 16M50 17q11 15 0 30"/>'),
  next: icon('<path fill="#fff" d="M34 14 52 32 34 50V40H12V24h22z"/>'),
  star: '<svg viewBox="0 0 64 64" aria-hidden="true"><path class="star-shape" d="M32 7l8 16 17 2-12 13 3 17-16-8-16 8 3-17L7 25l17-2z" stroke="#3B2A4A" stroke-width="5" stroke-linejoin="round"/></svg>',
}

const HAND = `<rect x="14" y="3" width="15" height="42" rx="7"/><rect x="27" y="25" width="13" height="26" rx="6"/>
<rect x="37" y="28" width="12" height="24" rx="6"/><path d="M14 36Q5 32 4 39q-1 4 4 9l8 11q4 6 12 6h9q12 0 12-13V40H14z"/>`
/** Đầu ngón trỏ nằm ở (21, 4). */
export const handShapes =
  `<g fill="#3B2A4A" stroke="#3B2A4A" stroke-width="6" stroke-linejoin="round">${HAND}</g><g fill="#FFD9B8">${HAND}</g>
<path d="M28 33v11M38 35v9" stroke="#3B2A4A" stroke-width="2.5" stroke-linecap="round"/>`
export const handSvg = `<svg class="hand" viewBox="-4 -2 62 74" aria-hidden="true">${handShapes}</svg>`

export function html(markup: string): HTMLElement {
  const t = document.createElement('template')
  t.innerHTML = markup.trim()
  return t.content.firstElementChild as HTMLElement
}

/** Chạy lại hoạt ảnh CSS ngắn dù nó đang chạy dở. */
export function pulse(el: Element, cls: string): void {
  el.classList.remove(cls)
  void el.getBoundingClientRect()
  el.classList.add(cls)
}
