import { isUnlocked, line, say, sfx } from '../core/audio'
import { games, picture } from '../core/content'
import { go } from '../core/nav'
import type { Scope } from '../core/scope'
import { handSvg, html, pulse } from '../core/ui'
import { mascot } from '../mascot/mascot'

export function home(root: HTMLElement, scope: Scope): void {
  const view = html(`<main class="screen home">
    <button class="guide" aria-label="Nghé">${mascot('wave')}</button>
    <div class="cards">${games.map((g) => `
      <button class="card ${g.ready ? 'ready' : 'asleep'}" data-game="${g.id}" style="--c:${g.color}" aria-label="${g.name}">
        ${picture(g.picture)}${g.ready ? handSvg : '<span class="zzz"><i>z</i><i>z</i></span>'}
      </button>`).join('')}</div>
  </main>`)
  root.append(view)

  let cancelIdle = () => {}
  const remind = () => {
    cancelIdle()
    cancelIdle = scope.after(12000, () => { void say(line('home-pick')); remind() })
  }

  let greeted = isUnlocked()
  if (greeted) void say(line('home-pick'))
  remind()

  scope.on(view, 'click', (e) => {
    const target = e.target as Element
    const card = target.closest<HTMLElement>('.card')
    remind()
    if (card?.classList.contains('ready')) {
      sfx('tap')
      go({ name: 'letters' })
      return
    }
    if (card) {
      sfx('nudge')
      pulse(card, 'shake')
      void say(line('home-soon'))
    } else if (!greeted || target.closest('.guide')) {
      void say(line('home-hello'))
    }
    greeted = true
  })
}
