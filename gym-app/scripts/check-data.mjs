// Kiểm tra toàn bộ dữ liệu bài tập và dụng cụ. Chạy: npm run check:data
import fs from 'node:fs'
import path from 'node:path'
const root = path.resolve(import.meta.dirname, '..')
const dir = path.join(root, 'src/data/exercises')
const MIN = { chest: 25, back: 30, shoulders: 25, biceps: 15, triceps: 15, forearms: 8, quads: 20, hamstrings: 15, glutes: 15, adductors: 6, calves: 8, core: 20, cardio: 15, mobility: 20, stretch: 20, calisthenics: 15, olympic: 10, rotator_neck: 8, carry: 8, boxing: 40 }
const errors = []
const err = (id, m) => errors.push(`${id}: ${m}`)
const all = []
const counts = {}
for (const [g, min] of Object.entries(MIN)) {
  const list = JSON.parse(fs.readFileSync(path.join(dir, g + '.json'), 'utf8'))
  counts[g] = list.length
  if (list.length < min) err(g, `chỉ có ${list.length}/${min} bài`)
  for (const e of list) { if (e.group !== g) err(e.id, 'sai nhóm'); all.push(e) }
}
const equipment = JSON.parse(fs.readFileSync(path.join(root, 'src/data/equipment.json'), 'utf8'))
const programs = JSON.parse(fs.readFileSync(path.join(root, 'src/data/programs.json'), 'utf8'))
const poses = JSON.parse(fs.readFileSync(path.join(root, 'src/data/poses.json'), 'utf8'))
const eqIds = new Set(equipment.map(e => e.id))
const ids = new Set()
const uniq = { nameEn: new Map(), name: new Map() }
const str = v => typeof v === 'string' && v.trim().length > 0
const MUSCLES = new Set([...fs.readFileSync(path.join(root, 'src/types.ts'), 'utf8').split('export type Group')[0].matchAll(/'(\w+)'/g)].map(m => m[1]))
const GOALS = ['strength', 'muscle', 'fatloss', 'health']
const ENUM = { type: ['compound', 'isolation', 'mobility', 'stretch', 'cardio', 'boxing'], pattern: ['push', 'pull', 'squat', 'hinge', 'core', 'carry', 'cardio', 'mobility'], log: ['weight_reps', 'reps', 'time', 'distance'], difficulty: [1, 2, 3], illustration: ['pose', 'muscle'] }
for (const e of all) {
  if (ids.has(e.id)) err(e.id, 'trùng id')
  ids.add(e.id)
  for (const k of ['name', 'nameEn']) {
    const n = e[k]?.toLowerCase()
    if (uniq[k].has(n)) err(e.id, `trùng ${k} với ${uniq[k].get(n)}`)
    uniq[k].set(n, e.id)
  }
}
for (const e of all) {
  for (const k of ['id', 'name', 'nameEn', 'breathing', 'safety']) if (!str(e[k])) err(e.id, `thiếu ${k}`)
  for (const [k, vals] of Object.entries(ENUM)) if (!vals.includes(e[k])) err(e.id, `${k} không hợp lệ: ${e[k]}`)
  for (const k of ['unilateral', 'assisted', 'needsCoach', 'loadedCarry']) if (typeof e[k] !== 'boolean') err(e.id, `thiếu ${k}`)
  if (!e.primary?.length || !Array.isArray(e.secondary)) err(e.id, 'thiếu nhóm cơ')
  for (const m of [...(e.primary ?? []), ...(e.secondary ?? [])]) if (!MUSCLES.has(m)) err(e.id, `cơ không tồn tại: ${m}`)
  if (e.secondary.some(m => e.primary.includes(m))) err(e.id, 'cơ phụ trùng cơ chính')
  if (!e.equipment?.length) err(e.id, 'thiếu dụng cụ')
  for (const q of e.equipment) if (!eqIds.has(q)) err(e.id, `dụng cụ không tồn tại: ${q}`)
  if (!(e.steps?.length >= 4 && e.steps.length <= 6) || !e.steps.every(str)) err(e.id, `số bước ${e.steps?.length}, cần 4–6`)
  if (!(e.mistakes?.length >= 2 && e.mistakes.length <= 4) || !e.mistakes.every(m => str(m.error) && str(m.fix))) err(e.id, 'cần 2–4 lỗi kèm cách sửa')
  for (const g of GOALS) for (const k of ['sets', 'reps', 'time', 'rest']) if (!str(e.prescription?.[g]?.[k])) err(e.id, `thiếu gợi ý ${g}.${k}`)
  if (!(e.alternatives?.length >= 2 && e.alternatives.length <= 3)) err(e.id, 'cần 2–3 bài thay thế')
  for (const r of [...e.alternatives, e.easier, e.harder].filter(Boolean)) {
    if (!ids.has(r)) err(e.id, `id không tồn tại: ${r}`)
    if (r === e.id) err(e.id, 'tự tham chiếu')
  }
  if (new Set(e.alternatives).size !== e.alternatives.length) err(e.id, 'bài thay thế bị lặp')
  if (e.group === 'calisthenics' && !e.easier && !e.harder) err(e.id, 'calisthenics thiếu bậc tiến độ')
  if (e.group === 'olympic' && !e.needsCoach) err(e.id, 'thiếu nhãn cần HLV')
  const heavy = e.equipment.some(q => ['barbell', 'trap_bar', 'smith'].includes(q)) && e.log === 'weight_reps' && (/squat|bench-press|deadlift/.test(e.id))
  if (heavy && e.equipment.includes('barbell') && !str(e.bail)) err(e.id, 'bài nặng thiếu hướng dẫn thoát tạ')
  if (!poses[e.id]) err(e.id, 'thiếu hình chuyển động')
}
// bậc dễ → khó không được tạo vòng lặp
const byId = new Map(all.map(e => [e.id, e]))
for (const k of ['easier', 'harder']) for (const e of all) {
  const seen = new Set([e.id]); let c = e[k]
  while (c) { if (seen.has(c)) { err(e.id, `vòng lặp ${k} tại ${c}`); break } seen.add(c); c = byId.get(c)?.[k] }
}
for (const q of equipment) {
  for (const k of ['name', 'nameEn', 'purpose', 'category']) if (!str(q[k])) err(q.id, `dụng cụ thiếu ${k}`)
  if (!(q.setup?.length >= 2) || !(q.mistakes?.length >= 2)) err(q.id, 'dụng cụ thiếu cách chỉnh hoặc lỗi hay gặp')
  if (!all.some(e => e.equipment.includes(q.id))) err(q.id, 'dụng cụ không có bài nào')
}
if (eqIds.size !== equipment.length) err('equipment', 'trùng id')
for (const p of programs) for (const d of p.days) for (const i of d.items) if (!ids.has(i.exerciseId)) err(p.id, `giáo án dùng id lạ: ${i.exerciseId}`)
const poseCount = all.filter(e => poses[e.id]).length
for (const id of Object.keys(poses)) {
  if (!ids.has(id.replace(/~2$/, ''))) err('poses', `id lạ: ${id}`)
  const f = poses[id], moving = f.length >= 2 && new Set(f.map(x => JSON.stringify(x))).size >= 2
  if (!moving) err(id, 'hình phải có ít nhất 2 tư thế khác nhau')
}
const combos = JSON.parse(fs.readFileSync(path.join(root, 'src/data/combos.json'), 'utf8')), moves = JSON.parse(fs.readFileSync(path.join(root, 'src/data/box-moves.json'), 'utf8')).moves
if (combos.length < 20) err('combos', `chỉ có ${combos.length}/20 combo`)
if (new Set(combos.map(c => c.id)).size !== combos.length) err('combos', 'trùng id')
for (const c of combos) { for (const k of ['id', 'name', 'why', 'tip']) if (!str(c[k])) err(c.id, `combo thiếu ${k}`); if (![1, 2, 3].includes(c.level)) err(c.id, 'combo sai mức'); for (const t of c.seq) if (!moves[t]) err(c.id, `ký hiệu không có hình: ${t}`) }
for (const e of all) if (e.group === 'boxing') {
  if (!['stance', 'punch', 'defense', 'counter', 'drill'].includes(e.skill)) err(e.id, 'sai nhóm kỹ thuật')
  const f = poses[e.id]; if (f && JSON.stringify(f[0]) !== JSON.stringify(f.at(-1))) err(e.id, 'hình boxing phải kết thúc ở khung đầu')
}
const words = JSON.stringify([all.filter(e => e.group === 'boxing'), combos]); for (const m of words.matchAll(/\{(\w+)\}/g)) if (!['lead', 'rear'].includes(m[1])) err('boxing', `chỗ điền lạ: ${m[0]}`)
console.table(Object.entries(counts).map(([nhom, so]) => ({ nhom, so, toiThieu: MIN[nhom] })))
console.log(`Tổng: ${all.length} bài · ${equipment.length} dụng cụ · ${poseCount} bài có hình chuyển động`)
if (errors.length) { console.error(`\n✗ ${errors.length} lỗi:\n` + errors.join('\n')); process.exit(1) }
console.log('✓ Dữ liệu đạt 100%')
