/// <reference types="vite/client" />

declare module '*.vue' {
    import type { DefineComponent } from 'vue'

    const component: DefineComponent<object, object, any>
    export default component
}

declare module 'sparticles'
declare module 'three-trackballcontrols'
declare module 'virtual:svg-icons-register'

// 由 vite.config.ts 在构建时注入的局域网 IP，用于手机扫码场景替换 localhost
declare const __LAN_HOST__: string
