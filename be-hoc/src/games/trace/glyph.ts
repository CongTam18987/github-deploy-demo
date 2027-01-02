export const VIEW = '0 0 100 120'

export function glyphSvg(strokes: string[], color: string): string {
  const paths = strokes.map((d) => `<path d="${d}"/>`).join('')
  return `<svg class="glyph" viewBox="${VIEW}" aria-hidden="true" fill="none" stroke-linecap="round" stroke-linejoin="round">
<g stroke="#3B2A4A" stroke-width="25">${paths}</g><g stroke="${color}" stroke-width="18">${paths}</g></svg>`
}
