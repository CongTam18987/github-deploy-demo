import './style.css'
import { hush, unlock } from './core/audio'
import { start } from './core/nav'
import { letterPicker } from './games/trace/picker'
import { trace } from './games/trace/trace'
import { home } from './screens/home'

// iOS chỉ cho mở âm thanh khi nhấc tay hoặc click, không phải lúc vừa chạm xuống.
for (const type of ['touchend', 'click']) addEventListener(type, unlock, { capture: true, passive: true })

for (const type of ['contextmenu', 'gesturestart', 'dblclick', 'selectstart', 'dragstart']) {
  document.addEventListener(type, (e) => e.preventDefault())
}
document.addEventListener('visibilitychange', () => { if (document.hidden) hush() })
window.speechSynthesis?.getVoices() // nạp sẵn danh sách giọng

start(document.getElementById('app')!, (root, scope, route) => {
  if (route.name === 'home') home(root, scope)
  else if (route.name === 'letters') letterPicker(root, scope)
  else trace(root, scope, route.id)
})
