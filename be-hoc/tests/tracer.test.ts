import { expect, test } from 'vitest'
import { Tracer, type Pt } from '../src/games/trace/tracer'

const straight: Pt[] = Array.from({ length: 101 }, (_, i) => ({ x: i, y: 0 }))

test('tô thẳng một mạch thì xong nét', () => {
  const t = new Tracer(straight)
  expect(t.grab({ x: 3, y: 5 })).toBe(true)
  expect(t.move({ x: 50, y: 8 })).toBe('on')
  expect(t.move({ x: 97, y: -8 })).toBe('done')
})

test('nhấc tay không mất phần đã tô, tô tiếp được từ chỗ dở', () => {
  const t = new Tracer(straight)
  t.grab({ x: 0, y: 0 })
  t.move({ x: 40, y: 0 })
  expect(t.index).toBe(40)
  expect(t.grab({ x: 0, y: 0 })).toBe(false)
  expect(t.index).toBe(40)
  expect(t.grab({ x: 45, y: 6 })).toBe(true)
  expect(t.move({ x: 100, y: 0 })).toBe('done')
})

test('đi lạc thì báo lệch và không tô thêm, kéo ngược không xóa', () => {
  const t = new Tracer(straight)
  t.grab({ x: 0, y: 0 })
  t.move({ x: 30, y: 0 })
  expect(t.move({ x: 30, y: 60 })).toBe('off')
  const kept = t.index
  expect(t.move({ x: 10, y: 0 })).toBe('on')
  expect(t.index).toBe(kept)
})

test('không nhảy cóc sang đoạn gần đó của nét vòng', () => {
  // Chữ U hẹp: hai nhánh cách nhau 10, đầu và cuối ở sát nhau.
  const u: Pt[] = [
    ...Array.from({ length: 60 }, (_, i) => ({ x: 0, y: i })),
    ...Array.from({ length: 10 }, (_, i) => ({ x: i, y: 60 })),
    ...Array.from({ length: 61 }, (_, i) => ({ x: 10, y: 60 - i })),
  ]
  const t = new Tracer(u)
  t.grab({ x: 0, y: 0 })
  t.move({ x: 10, y: 0 })
  expect(t.index).toBeLessThan(5)
})
