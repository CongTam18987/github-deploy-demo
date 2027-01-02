import gamesJson from '../content/games.json'
import glyphsJson from '../content/glyphs.json'
import lettersJson from '../content/letters.json'

export interface Game { id: string; name: string; picture: string; color: string; ready: boolean }
export interface Letter {
  id: string; lang: 'vi' | 'en'; glyph: string; sound: string; word: string; picture: string; color: string
}

export const games: Game[] = gamesJson
export const glyphs: Record<string, string[]> = glyphsJson
export const letters = lettersJson as Letter[]

const svgs = import.meta.glob('../pictures/*.svg', { query: '?raw', import: 'default', eager: true }) as Record<string, string>
export const picture = (name: string): string => svgs[`../pictures/${name}.svg`] ?? ''
