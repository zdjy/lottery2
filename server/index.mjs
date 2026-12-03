import { createHash, randomBytes, scrypt, scryptSync, timingSafeEqual } from 'node:crypto'
import { createReadStream } from 'node:fs'
import { stat } from 'node:fs/promises'
import { createServer } from 'node:http'
import { isIP } from 'node:net'
import { extname, resolve, sep } from 'node:path'
import { fileURLToPath } from 'node:url'
import { promisify } from 'node:util'
import { ApiError, openStore } from './store.mjs'

const derive = promisify(scrypt)
const lifetime = 8 * 60 * 60 * 1000
const digest = token => createHash('sha256').update(token).digest('hex')
const json = (res, status, data) => {
    res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store' })
    res.end(JSON.stringify(data))
}

async function readBody(req) {
    if (req.headers['content-type']?.split(';')[0].trim() !== 'application/json')
        throw new ApiError(415, '需要 JSON 请求')
    const limit = 5 * 1024 * 1024
    if (Number(req.headers['content-length']) > limit)
        throw new ApiError(413, '请求内容过大')
    let length = 0
    const chunks = []
    for await (const chunk of req.iterator({ destroyOnReturn: false })) {
        length += chunk.length
        if (length > limit)
            throw new ApiError(413, '请求内容过大')
        chunks.push(chunk)
    }
    try {
        const result = JSON.parse(Buffer.concat(chunks).toString('utf8'))
        if (result === null || typeof result !== 'object' || Array.isArray(result))
            throw new Error('expected object')
        return result
    }
    catch {
        throw new ApiError(400, '请求 JSON 格式不正确')
    }
}

function rateLimiter(max, windowMs) {
    const entries = new Map()
    let nextCleanup = 0
    return (key) => {
        const time = Date.now()
        if (time >= nextCleanup) {
            for (const [ip, entry] of entries) {
                if (entry.until <= time)
                    entries.delete(ip)
            }
            nextCleanup = time + windowMs
        }
        let entry = entries.get(key)
        if (!entry || entry.until <= time) {
            if (entries.size >= 10000 && !entries.has(key))
                throw new ApiError(429, '请求过多，请稍后重试')
            entries.set(key, entry = { used: 0, until: time + windowMs })
        }
        if (++entry.used > max)
            throw new ApiError(429, '操作过于频繁，请稍后重试')
    }
}

const mimeTypes = {
    '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8',
    '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpeg': 'image/jpeg', '.jpg': 'image/jpeg',
    '.gif': 'image/gif', '.webp': 'image/webp', '.ico': 'image/x-icon', '.woff': 'font/woff', '.woff2': 'font/woff2',
    '.mp3': 'audio/mpeg', '.wav': 'audio/wav', '.xlsx': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
}

async function staticPage(req, res, pathname, dist) {
    if (req.method !== 'GET' && req.method !== 'HEAD')
        throw new ApiError(405, '请求方法不受支持')
    let decoded
    try {
        decoded = decodeURIComponent(pathname)
    }
    catch {
        throw new ApiError(400, '无效的 URL')
    }
    const isPage = decoded === '/' || (/^\/log-lottery(?:\/|$)/.test(decoded) && !extname(decoded.slice(1)))
    const file = resolve(dist, isPage ? 'index.html' : `.${decoded}`)
    if (!file.startsWith(`${dist}${sep}`))
        throw new ApiError(404, '页面不存在')
    const info = await stat(file).catch(() => null)
    if (!info?.isFile())
        throw new ApiError(404, isPage ? '请先构建前端（pnpm build）' : '文件不存在')
    res.writeHead(200, {
        'Content-Type': mimeTypes[extname(file)] || 'application/octet-stream',
        'Content-Length': info.size,
        'Cache-Control': 'no-cache',
    })
    if (req.method === 'HEAD')
        res.end()
    else
        createReadStream(file).on('error', () => res.destroy()).pipe(res)
}

export function createLotteryServer({ filename, password, origin, secure = Boolean(origin), trustProxy = false, dist = resolve('dist') }) {
    if (typeof password !== 'string' || password.length < 12 || password.length > 256)
        throw new Error('请配置 12 至 256 个字符的 LOTTERY_ADMIN_PASSWORD')
    if (secure && (!origin || new URL(origin).protocol !== 'https:' || new URL(origin).origin !== origin))
        throw new Error('LOTTERY_PUBLIC_ORIGIN 必须是 HTTPS 站点源地址，且末尾不带斜杠')
    const store = openStore(filename)
    const salt = randomBytes(32)
    const wanted = scryptSync(password, salt, 64)
    const cookieName = secure ? '__Host-lottery-session' : 'lottery-session'
    const cookie = (value, duration) => `${cookieName}=${value}; Path=/; HttpOnly; SameSite=Strict; Max-Age=${duration}${secure ? '; Secure' : ''}`
    const loginLimit = rateLimiter(12, 60_000)
    const joinLimit = rateLimiter(120, 60_000)
    let loginInFlight = 0

    const server = createServer({ requestTimeout: 30_000 }, async (req, res) => {
        res.setHeader('X-Content-Type-Options', 'nosniff')
        res.setHeader('X-Frame-Options', 'DENY')
        res.setHeader('Referrer-Policy', 'no-referrer')
        if (secure)
            res.setHeader('Strict-Transport-Security', 'max-age=31536000')
        try {
            const pathname = new URL(req.url, 'http://localhost').pathname
            const method = req.method
            const forwardedIp = req.headers['x-real-ip']
            const clientIp = trustProxy && typeof forwardedIp === 'string' && isIP(forwardedIp) ? forwardedIp : req.socket.remoteAddress
            if (!pathname.startsWith('/api/')) {
                await staticPage(req, res, pathname, dist)
                return
            }
            if (method !== 'GET' && req.headers.origin !== (origin || `http://${req.headers.host}`))
                throw new ApiError(403, '请求来源不受信任')
            if (pathname === '/api/health' && method === 'GET')
                return json(res, 200, { ok: true })
            if (pathname === '/api/session' && method === 'POST') {
                const data = await readBody(req)
                loginLimit(clientIp)
                if (typeof data.password !== 'string' || data.password.length > 256)
                    throw new ApiError(400, '密码格式不正确')
                if (loginInFlight >= 4)
                    throw new ApiError(429, '操作过于频繁，请稍后重试')
                loginInFlight++
                try {
                    const supplied = await derive(data.password, salt, 64)
                    if (!timingSafeEqual(supplied, wanted))
                        throw new ApiError(401, '管理员密码不正确')
                }
                finally {
                    loginInFlight--
                }
                const session = randomBytes(32).toString('hex')
                const time = Date.now()
                store.saveSession(digest(session), time, time + lifetime)
                res.setHeader('Set-Cookie', cookie(session, lifetime / 1000))
                return json(res, 200, { authenticated: true })
            }
            const publicRoute = /^\/api\/join\/([\w-]{32})$/.exec(pathname)
            if (publicRoute) {
                if (method === 'GET')
                    return json(res, 200, store.publicEvent(publicRoute[1]))
                if (method === 'POST') {
                    joinLimit(clientIp)
                    return json(res, 200, store.join(publicRoute[1], await readBody(req)))
                }
            }
            const session = (req.headers.cookie ?? '').split(';').map(part => part.trim()).find(part => part.startsWith(`${cookieName}=`))?.slice(cookieName.length + 1)
            if (!session || !/^[\da-f]{64}$/.test(session) || !store.hasSession(digest(session), Date.now()))
                throw new ApiError(401, '请先登录管理员账号')
            if (pathname === '/api/session') {
                if (method === 'GET')
                    return json(res, 200, { authenticated: true })
                if (method === 'DELETE') {
                    store.deleteSession(digest(session))
                    res.setHeader('Set-Cookie', cookie('', 0))
                    return json(res, 200, { authenticated: false })
                }
            }
            if (pathname === '/api/events') {
                if (method === 'GET')
                    return json(res, 200, store.events())
                if (method === 'POST')
                    return json(res, 201, store.createEvent((await readBody(req)).name))
            }
            const match = /^\/api\/events\/([\da-f-]{36})(?:\/(.+))?$/.exec(pathname)
            if (match) {
                const [, id, route] = match
                if (!route && method === 'GET')
                    return json(res, 200, store.snapshot(id))
                if (!route && method === 'PATCH')
                    return json(res, 200, store.updateEvent(id, await readBody(req)))
                if (route === 'prizes' && method === 'PUT')
                    return json(res, 200, store.savePrizes(id, await readBody(req)))
                if (route === 'people' && method === 'POST')
                    return json(res, 200, store.addPeople(id, await readBody(req)))
                if (route === 'people' && method === 'DELETE')
                    return json(res, 200, store.deletePeople(id))
                if (route === 'winners' && method === 'DELETE')
                    return json(res, 200, store.revokeWins(id))
                const personRoute = /^(people|winners)\/(\d{1,15})$/.exec(route || '')
                if (personRoute && method === 'DELETE') {
                    const handler = personRoute[1] === 'people' ? store.deletePeople : store.revokeWins
                    return json(res, 200, handler(id, Number(personRoute[2])))
                }
                if (route === 'draws' && method === 'POST')
                    return json(res, 200, store.draw(id, await readBody(req)))
                const drawRoute = /^draws\/([\w-]{1,80})\/(confirm|cancel)$/.exec(route || '')
                if (drawRoute && method === 'POST')
                    return json(res, 200, store.finishDraw(id, drawRoute[1], drawRoute[2] === 'confirm' ? 'confirmed' : 'cancelled'))
            }
            throw new ApiError(404, '接口不存在')
        }
        catch (error) {
            if (res.headersSent) {
                res.destroy()
                return
            }
            if (!(error instanceof ApiError))
                console.error('Lottery server request failed:', error.code || error.name)
            if (error.status === 413)
                res.setHeader('Connection', 'close')
            json(res, error instanceof ApiError ? error.status : 500, { message: error instanceof ApiError ? error.message : '服务暂时不可用' })
        }
    })
    server.on('close', () => store.close())
    return server
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
    const env = process.env
    const origin = env.LOTTERY_PUBLIC_ORIGIN
    if (env.NODE_ENV === 'production' && !origin)
        throw new Error('生产环境需要设置 LOTTERY_PUBLIC_ORIGIN')
    const host = env.LOTTERY_HOST || '127.0.0.1'
    const port = Number(env.LOTTERY_PORT || 8090)
    const server = createLotteryServer({
        filename: resolve(env.LOTTERY_DB_PATH || 'data/lottery.sqlite'),
        password: env.LOTTERY_ADMIN_PASSWORD,
        origin,
        trustProxy: env.LOTTERY_TRUST_PROXY === 'true',
    })
    server.listen(port, host, () => console.log(`Lottery server listening at ${host}:${server.address().port}`))
}
