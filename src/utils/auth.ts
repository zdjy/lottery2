import FingerprintJS from '@fingerprintjs/fingerprintjs'

export function getToken() {
    return window.localStorage.getItem('userToken')
}

/**
 * 获取用户浏览器唯一标识
 * @returns {Promise<string>} 唯一标识符
 */
export async function getUniqueSignature() {
    const fp = await FingerprintJS.load()
    const result = await fp.get()
    return result.visitorId
}

// 获取origin url
// 开发/预览时如果 PC 端通过 localhost 访问，手机扫码无法连接 localhost，
// 需要替换成局域网 IP（由 vite.config.ts 在构建时通过 __LAN_HOST__ 注入）
export function getOriginUrl() {
    const url = new URL(window.location.href)
    if (['localhost', '127.0.0.1', '[::1]'].includes(url.hostname)) {
        // eslint-disable-next-line no-undef
        url.hostname = __LAN_HOST__
    }
    return url.origin
}
