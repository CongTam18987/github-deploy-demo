import type { Muscle } from '../types'
import { MUSCLES } from '../lib/labels'

// Nửa phải của cơ thể (trục giữa x = 100); nửa trái là ảnh gương.
const OUT = { front: 'M100 44 L109 44 L112 60 L132 66 C148 68 154 82 153 104 C155 120 154 132 151 142 C159 156 163 174 163 190 C169 202 165 215 158 214 C152 212 151 202 152 192 C145 176 138 160 136 142 L133 120 C131 134 130 148 132 162 C140 176 146 194 146 216 C146 244 141 268 137 290 C141 314 138 344 131 372 L139 387 L114 387 L117 372 C111 348 110 322 113 296 C110 270 106 250 102 228 L100 228 Z', back: '' }
OUT.back = OUT.front
export const BODY = OUT.front
type R = Partial<Record<Muscle, string>>
export const FRONT: R = {
  neck: 'M101 46 L108 46 L110 57 L101 64Z', traps: 'M111 52 L114 61 L130 66 L112 65 L103 65Z',
  delt_front: 'M123 69 C134 67 139 76 141 90 L132 95 C128 87 125 78 123 69Z', delt_side: 'M136 68 C148 71 152 85 151 101 L143 97 C143 85 141 75 136 68Z',
  chest_upper: 'M101 68 L121 69 C124 75 127 81 129 87 C119 81 110 79 101 80Z', chest_mid: 'M101 82 C111 81 120 83 130 89 C131 95 130 99 127 103 L101 101Z', chest_lower: 'M101 103 L126 105 C121 113 110 116 101 112Z',
  biceps: 'M134 98 L149 104 C152 118 151 130 147 140 L138 137 C134 122 132 110 134 98Z', forearms: 'M138 140 L149 143 C156 156 160 172 161 189 L153 191 C146 176 140 158 138 140Z',
  abs: 'M101 117 L116 116 C118 135 117 160 113 184 L101 192Z', obliques: 'M119 113 L128 107 C128 122 126 140 129 160 L117 178 C120 158 121 134 119 113Z',
  hip_flexors: 'M116 184 L130 164 C134 172 136 180 136 187 L120 199Z', abductors: 'M139 184 C144 198 145 212 143 226 L137 212 L134 194Z',
  adductors: 'M102 200 L114 198 C118 214 117 236 112 252 L104 232Z', quads: 'M119 202 L133 195 C142 220 142 250 134 283 L115 283 C112 268 120 236 119 202Z', calves: 'M115 304 L134 302 C138 322 134 348 129 370 L119 370 C114 348 112 326 115 304Z',
}
export const BACK: R = {
  neck: 'M101 44 L108 44 L109 52 L101 50Z', traps: 'M101 53 L110 55 L114 62 L130 67 L113 81 L106 104 L101 114Z',
  delt_side: 'M138 69 C148 72 152 85 151 99 L146 96 C146 86 143 76 138 69Z', delt_rear: 'M130 68 C140 72 144 84 144 96 L139 94 C135 86 130 81 122 78Z',
  rotator_cuff: 'M119 80 C128 82 134 88 137 95 L131 104 L115 88Z', mid_back: 'M113 90 L129 106 L124 117 L104 116Z',
  lats: 'M105 119 L125 120 L133 105 C136 128 132 146 125 158 L112 150Z', lower_back: 'M101 119 L104 120 L111 152 L124 161 L121 178 L101 181Z',
  triceps: 'M140 98 L151 103 C154 118 153 130 149 140 L139 137 C135 122 136 110 140 98Z', forearms: 'M138 140 L149 143 C156 156 160 172 161 189 L153 191 C146 176 140 158 138 140Z',
  glutes: 'M101 184 L122 180 C137 188 141 202 138 221 C128 231 110 231 101 223Z', abductors: 'M126 177 L133 176 C141 186 145 198 143 214 C142 198 136 186 126 177Z',
  adductors: 'M102 229 L110 233 C109 245 110 256 110 266 L105 250Z', hamstrings: 'M113 234 C122 236 132 234 141 226 C142 250 138 270 133 288 L115 288 C113 270 110 250 113 234Z',
  calves: 'M114 300 L134 300 C141 318 137 340 130 352 L127 372 L119 372 L117 352 C109 338 109 318 114 300Z',
}
export function BodyMap({ primary = [], secondary = [], onPick, className = '', fills, sides = ['front', 'back'] }: { primary?: Muscle[]; secondary?: Muscle[]; onPick?: (m: Muscle) => void; className?: string; fills?: Partial<Record<Muscle, string>>; sides?: ('front' | 'back')[] }) {
  const all = primary.includes('full_body')
  const fill = (m: Muscle) => fills?.[m] ?? (primary.includes(m) ? 'var(--muscle)' : secondary.includes(m) || all ? 'var(--muscle2)' : 'var(--body)')
  const desc = onPick ? 'Bản đồ cơ thể, chọn nhóm cơ' : `Cơ chính: ${primary.map(m => MUSCLES[m]).join(', ')}${secondary.length ? `. Cơ phụ: ${secondary.map(m => MUSCLES[m]).join(', ')}` : ''}`
  return <div className={`flex justify-center ${className}`} role={onPick ? 'group' : 'img'} aria-label={desc}>
    {sides.map(side => <svg key={side} viewBox="32 4 136 388" className="h-full min-w-0" aria-hidden={!onPick}>
      <g fill="var(--body)"><ellipse cx="100" cy="27" rx="14" ry="18" /><path d={OUT[side]} /><path d={OUT[side]} transform="matrix(-1 0 0 1 200 0)" /></g>
      {(Object.entries(side === 'front' ? FRONT : BACK) as [Muscle, string][]).map(([m, d]) => <g key={m} fill={fill(m)} stroke="var(--bodyline)" strokeWidth="1.4" strokeLinejoin="round"
        {...(onPick ? { role: 'button', tabIndex: 0, 'aria-label': `${MUSCLES[m]} (${side === 'front' ? 'mặt trước' : 'mặt sau'})`, 'aria-pressed': primary.includes(m), onClick: () => onPick(m), onKeyDown: (e: React.KeyboardEvent) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); onPick(m) } }, style: { cursor: 'pointer' } } : {})}>
        <path d={d} /><path d={d} transform="matrix(-1 0 0 1 200 0)" />{onPick && <><path d={d} fill="transparent" stroke="transparent" strokeWidth="7" /><path d={d} fill="transparent" stroke="transparent" strokeWidth="7" transform="matrix(-1 0 0 1 200 0)" /></>}
      </g>)}
    </svg>)}
  </div>
}
