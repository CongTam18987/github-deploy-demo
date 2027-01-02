import { hush } from './audio'
import { Scope } from './scope'

export type Route = { name: 'home' } | { name: 'letters' } | { name: 'trace'; id: string }
export type Render = (root: HTMLElement, scope: Scope, route: Route) => void

let show: (route: Route) => void = () => {}
export const go = (route: Route): void => show(route)

export function start(root: HTMLElement, render: Render): void {
  let scope: Scope | undefined
  show = (route) => {
    scope?.dispose()
    hush()
    root.replaceChildren()
    scope = new Scope()
    render(root, scope, route)
  }
  show({ name: 'home' })
}
