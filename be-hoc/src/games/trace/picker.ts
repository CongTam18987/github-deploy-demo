import { line, say, sfx } from '../../core/audio'
import { glyphs, letters } from '../../core/content'
import { go } from '../../core/nav'
import type { Scope } from '../../core/scope'
import { isDone } from '../../core/store'
import { handSvg, html, icons } from '../../core/ui'
import { mascot } from '../../mascot/mascot'
import { glyphSvg } from './glyph'

export function letterPicker(root: HTMLElement, scope: Scope): void {
  const next = letters.find((l) => !isDone(l.id)) ?? letters[0]
  const view = html(`<main class="screen picker">
    <button class="round" data-do="home" aria-label="Về trang chủ">${icons.home}</button>
    <button class="round listen" data-do="listen" aria-label="Nghe lại">${icons.listen}</button>
    <div class="guide">${mascot('point')}</div>
    <div class="letters">${letters.map((l) => `
      <button class="card letter" data-letter="${l.id}" style="--c:${l.color}" aria-label="Chữ ${l.glyph}">
        ${glyphSvg(glyphs[l.glyph], '#fff')}
        ${isDone(l.id) ? `<span class="badge on">${icons.star}</span>` : ''}${l === next ? handSvg : ''}
      </button>`).join('')}</div>
  </main>`)
  root.append(view)

  const prompt = () => void say(line('trace-pick'))
  const repeat = () => { scope.after(10000, () => { prompt(); repeat() }) }
  prompt()
  repeat()

  scope.on(view, 'click', (e) => {
    const btn = (e.target as Element).closest<HTMLElement>('button')
    if (!btn) return
    sfx('tap')
    if (btn.dataset.do === 'home') go({ name: 'home' })
    else if (btn.dataset.do === 'listen') prompt()
    else go({ name: 'trace', id: btn.dataset.letter! })
  })
}
