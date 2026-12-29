import {useSyncExternalStore} from 'react'
const root=document.documentElement
const key='mockfacet-theme'
try{if(localStorage.getItem(key)==='dark')root.dataset.theme='dark'}catch{}
const subscribe=fn=>{
 window.addEventListener('themechange',fn)
 return ()=>window.removeEventListener('themechange',fn)
}
export const useDark=()=>useSyncExternalStore(subscribe,()=>root.dataset.theme==='dark')

export function toggleTheme(){
 root.dataset.theme=root.dataset.theme==='dark'?'light':'dark'
 try{localStorage.setItem(key,root.dataset.theme)}catch{}
 window.dispatchEvent(new Event('themechange'))
}
