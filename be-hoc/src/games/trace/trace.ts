import { line, say, sfx, soundLine, wordLine } from '../../core/audio'
import { confetti } from '../../core/confetti'
import { glyphs, letters, picture } from '../../core/content'
import { go } from '../../core/nav'
import type { Scope } from '../../core/scope'
import { complete } from '../../core/store'
import { handShapes, html, icons, pulse } from '../../core/ui'
import { mascot, type Mood } from '../../mascot/mascot'
import { glyphSvg, VIEW } from './glyph'
import { Tracer, type Pt } from './tracer'

const ROUNDS = 3
const IDLE_MS = 5000
const HAND_SPEED = 48 // đơn vị khung chữ mỗi giây
const DOT_GAP = 11

export function trace(root: HTMLElement, scope: Scope, id: string): void {
  const at = Math.max(0, letters.findIndex((l) => l.id === id))
  const letter = letters[at]
  const strokes = glyphs[letter.glyph]
  const each = (cls: string) => strokes.map((d) => `<path class="${cls}" d="${d}"/>`).join('')

  const view = html(`<main class="screen trace" style="--c:${letter.color}">
    <button class="round" data-do="back" aria-label="Về">${icons.back}</button>
    <div class="stars">${`<span>${icons.star}</span>`.repeat(ROUNDS)}</div>
    <button class="round listen" data-do="listen" aria-label="Nghe lại">${icons.listen}</button>
    <div class="guide"></div>
    <div class="stage">
      <svg class="board" viewBox="${VIEW}" fill="none" stroke-linecap="round" stroke-linejoin="round">
        <g class="outline">${each('')}</g><g class="track">${each('track-path')}</g>
        <g class="paint">${each('paint-path')}</g><g class="dots"></g>
        <g class="head"><circle r="9"/><path d="M-3 -4.5 2.5 0l-5.5 4.5"/></g>
        <g class="pointer"><g transform="scale(.5) translate(-21 -4)">${handShapes}</g></g>
      </svg>
    </div>
  </main>`)
  root.append(view)

  const $ = <T extends Element>(sel: string) => view.querySelector<T>(sel)!
  const stage = $<HTMLElement>('.stage')
  const board = $<SVGSVGElement>('.board')
  const guide = $('.guide')
  const head = $('.head')
  const dots = $('.dots')
  const pointer = $('.pointer')
  const stars = [...view.querySelectorAll('.stars span')]
  const paint = [...view.querySelectorAll<SVGPathElement>('.paint-path')]
  const lines = paint.map((path) => {
    const length = path.getTotalLength()
    const n = Math.ceil(length)
    const points: Pt[] = Array.from({ length: n + 1 }, (_, i) => {
      const p = path.getPointAtLength((length * i) / n)
      return { x: p.x, y: p.y }
    })
    return { length, points }
  })

  let round = 0
  let stroke = 0
  let tracer = new Tracer(lines[0].points)
  let finger: number | undefined
  let wandering = false
  let locked = false // đang mừng, chưa nhận chạm
  let finished = false
  let lastHint = -Infinity
  let stopHand = () => {}
  let cancelIdle = () => {}
  let currentMood: Mood | undefined

  function mood(m: Mood): void {
    if (m === currentMood) return
    currentMood = m
    guide.innerHTML = mascot(m)
  }

  function draw(): void {
    const { length, points } = lines[stroke]
    const painted = (tracer.index / (points.length - 1)) * length
    const path = paint[stroke]
    path.style.strokeDasharray = tracer.done ? 'none' : `${painted} ${length + 50}`
    path.style.visibility = tracer.index > 0 ? 'visible' : 'hidden'
    const a = tracer.head
    const b = points[Math.min(points.length - 1, tracer.index + 4)]
    const angle = a === b ? 0 : (Math.atan2(b.y - a.y, b.x - a.x) * 180) / Math.PI
    head.setAttribute('transform', `translate(${a.x} ${a.y}) rotate(${angle})`)
    for (const dot of dots.querySelectorAll<SVGElement>('circle')) {
      dot.style.visibility = Number(dot.dataset.i) > tracer.index ? 'visible' : 'hidden'
    }
  }

  function hideHand(): void {
    stopHand()
    pointer.classList.remove('show')
  }

  /** Bàn tay tô mẫu từ chỗ bé đang dở tới cuối nét. */
  function showHand(): void {
    hideHand()
    cancelIdle()
    const { points } = lines[stroke]
    let pos = tracer.index
    let hold = 0.5
    const place = () => {
      const p = points[Math.min(points.length - 1, Math.floor(pos))]
      pointer.setAttribute('transform', `translate(${p.x} ${p.y})`)
    }
    place()
    pointer.classList.add('show')
    stopHand = scope.frames((dt) => {
      if (hold > 0) { hold -= dt; return true }
      pos += HAND_SPEED * dt
      place()
      if (pos < points.length) return true
      pointer.classList.remove('show')
      waitIdle()
      return false
    })
  }

  function waitIdle(): void {
    cancelIdle()
    cancelIdle = scope.after(IDLE_MS, () => {
      if (finger !== undefined) return
      mood('point')
      showHand()
      void say(line('trace-hint'))
    })
  }

  function nudge(): void {
    pulse(stage, 'shake')
    const now = performance.now()
    if (now - lastHint < 3500) return
    lastHint = now
    sfx('nudge')
    mood('cheer')
    void say(line('trace-hint'))
  }

  function startStroke(i: number): void {
    stroke = i
    finger = undefined
    wandering = false
    tracer = new Tracer(lines[i].points)
    dots.innerHTML = lines[i].points
      .map((p, k) => (k % DOT_GAP === 0 && k > 0 ? `<circle data-i="${k}" cx="${p.x}" cy="${p.y}" r="2.4"/>` : ''))
      .join('')
    draw()
    if (round === 0) showHand()
    else waitIdle()
  }

  function startRound(r: number): void {
    round = r
    locked = false
    board.classList.remove('full')
    for (const p of paint) p.style.visibility = 'hidden'
    mood('point')
    startStroke(0)
  }

  function strokeDone(): void {
    cancelIdle()
    if (stroke + 1 < strokes.length) {
      sfx('stroke')
      startStroke(stroke + 1)
      return
    }
    locked = true
    finger = undefined
    board.classList.add('full')
    stars[round].classList.add('on')
    sfx('star')
    mood('happy')
    if (round + 1 < ROUNDS) {
      confetti(24)
      void say(soundLine(letter), line(round + 2 === ROUNDS ? 'trace-last' : 'trace-again'))
      scope.after(2000, () => startRound(round + 1))
    } else {
      complete(letter.id, letter.picture)
      scope.after(900, celebrate)
    }
  }

  function celebrate(): void {
    finished = true
    sfx('win')
    confetti(110)
    stage.replaceChildren(html(`<div class="reward">
      <div class="pair">${glyphSvg(strokes, letter.color)}<button class="sticker" aria-label="${letter.word}">${picture(letter.picture)}</button></div>
      <button class="next" data-do="next" aria-label="Tiếp theo">${icons.next}</button>
    </div>`))
    void say(line('trace-done'), soundLine(letter), wordLine(letter), line('trace-next'))
    const remind = () => { scope.after(12000, () => { void say(line('trace-next')); remind() }) }
    remind()
  }

  const toBoard = (e: PointerEvent): Pt => {
    const p = new DOMPoint(e.clientX, e.clientY).matrixTransform(board.getScreenCTM()!.inverse())
    return { x: p.x, y: p.y }
  }

  function follow(e: PointerEvent): void {
    const before = tracer.index
    const result = tracer.move(toBoard(e))
    if (tracer.index !== before) draw()
    if (result === 'done') strokeDone()
    else if (result === 'on') wandering = false
    else if (!wandering) { wandering = true; nudge() }
  }

  // Nhận bất kỳ ngón nào chạm đúng chỗ: bé hay tì cả bàn tay lên màn hình.
  scope.on(stage, 'pointerdown', (e) => {
    if (locked) return
    if (tracer.grab(toBoard(e))) {
      hideHand()
      cancelIdle()
      finger = e.pointerId
      wandering = false
      mood('cheer')
      follow(e)
    } else if (finger === undefined) {
      nudge()
      showHand()
    }
  })
  scope.on(window, 'pointermove', (e) => { if (e.pointerId === finger && !locked) follow(e) })
  const lift = (e: PointerEvent) => {
    if (e.pointerId !== finger) return
    finger = undefined
    if (!locked) waitIdle()
  }
  scope.on(window, 'pointerup', lift)
  scope.on(window, 'pointercancel', lift)

  scope.on(view, 'click', (e) => {
    const target = e.target as Element
    const action = target.closest<HTMLElement>('[data-do]')?.dataset.do
    const sticker = target.closest('.sticker')
    if (action === 'back') {
      sfx('tap')
      go({ name: 'letters' })
    } else if (action === 'next') {
      sfx('tap')
      const next = letters[at + 1]
      go(next ? { name: 'trace', id: next.id } : { name: 'letters' })
    } else if (sticker || (action === 'listen' && finished)) {
      if (sticker) pulse(sticker, 'bounce')
      void say(soundLine(letter), wordLine(letter))
    } else if (action === 'listen' && !locked) {
      void say(soundLine(letter), line('trace-start'))
      showHand()
    }
  })

  startRound(0)
  void say(soundLine(letter), line('trace-start'))
}
