import { existsSync } from 'node:fs'
import { expect, test } from 'vitest'
import { games, glyphs, letters } from '../src/core/content'

const hasPicture = (name: string) => existsSync(new URL(`../src/pictures/${name}.svg`, import.meta.url))

test('mỗi bài chữ có đủ nét, hình và mã riêng', () => {
  expect(new Set(letters.map((l) => l.id)).size).toBe(letters.length)
  for (const l of letters) {
    expect(glyphs[l.glyph]?.length, l.id).toBeGreaterThan(0)
    expect(hasPicture(l.picture), l.picture).toBe(true)
  }
})

test('mỗi game có hình', () => {
  for (const g of games) expect(hasPicture(g.picture), g.picture).toBe(true)
})
