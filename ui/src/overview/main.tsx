import { createRoot, type Root } from 'react-dom/client'
import { Overview } from './overview'
import type { Renderer } from './types'
import css from './styles.css?inline'

let root:Root|null=null
let currentHost:HTMLElement|null=null
const renderer:Renderer={
  mount(host,snapshot,actions){
    if(currentHost!==host){
      root?.unmount()
      const shadow=host.shadowRoot||host.attachShadow({mode:'open'})
      const style=document.createElement('style')
      style.textContent=css
      const container=document.createElement('div')
      shadow.replaceChildren(style,container)
      root=createRoot(container)
      currentHost=host
    }
    root!.render(<Overview model={snapshot} actions={actions} />)
  },
  unmount(){root?.unmount();root=null;currentHost=null},
}
window.MagicOverviewBridge.connect(renderer)
