import assert from 'node:assert/strict'
import { once } from 'node:events'
import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test } from 'node:test'
import { DatabaseSync } from 'node:sqlite'
import { createLotteryServer } from './index.mjs'

const password = 'integration-test-password'

async function start(t, filename, options) {
    const server = createLotteryServer({ filename, password, ...options }).listen(0, '127.0.0.1')
    await once(server, 'listening')
    const base = `http://127.0.0.1:${server.address().port}`
    t.after(() => server.listening && new Promise(resolve => server.close(resolve)))
    return {
        close: () => new Promise(resolve => server.close(resolve)),
        async request(path, { method = 'GET', data, cookie, origin = options?.origin ?? base } = {}) {
            const res = await fetch(`${base}/api${path}`, {
                method,
                headers: { Origin: origin, ...(cookie && { Cookie: cookie }), ...(data && { 'Content-Type': 'application/json' }) },
                body: data === undefined ? undefined : JSON.stringify(data),
            })
            return { status: res.status, data: await res.json(), cookie: res.headers.get('set-cookie') }
        },
    }
}

test('admin routes require a session and write requests require the configured origin', async (t) => {
    const service = await start(t, ':memory:', { origin: 'https://lottery.example.test' })
    assert.equal((await service.request('/events')).status, 401)
    assert.equal((await service.request('/session', { method: 'POST', data: { password }, origin: 'https://other.example.test' })).status, 403)
    assert.equal((await service.request('/session', { method: 'POST', data: { password: 'incorrect' } })).status, 401)
    const session = await service.request('/session', { method: 'POST', data: { password } })
    assert.equal(session.status, 200)
    assert.match(session.cookie, /^__Host-lottery-session=.*; Path=\/; HttpOnly; SameSite=Strict; Max-Age=28800; Secure$/)
    const cookie = session.cookie.split(';')[0]
    assert.equal((await service.request('/events', { cookie })).status, 200)
    assert.equal((await service.request('/session', { method: 'DELETE', cookie })).status, 200)
    assert.equal((await service.request('/events', { cookie })).status, 401)
})

test('joins, staged draws and confirmed wins are isolated per event and durable across restarts', async (t) => {
    const folder = await mkdtemp(join(tmpdir(), 'lottery-test-'))
    const filename = join(folder, 'lottery.sqlite')
    let service = await start(t, filename)
    t.after(async () => {
        await service.close()
        await rm(folder, { recursive: true, force: true })
    })
    const login = await service.request('/session', { method: 'POST', data: { password } })
    const cookie = login.cookie.split(';')[0]
    const admin = (path, method = 'GET', data) => service.request(path, { cookie, method, data })
    const eventA = (await admin('/events', 'POST', { name: '活动 A' })).data
    const eventB = (await admin('/events', 'POST', { name: '活动 B' })).data
    const a = `/events/${eventA.id}`
    const b = `/events/${eventB.id}`
    const joinA = `/join/${eventA.joinToken}`
    const person = name => ({ name, department: '部门' })
    assert.deepEqual((await service.request(joinA)).data, { name: '活动 A', joinOpen: true })
    const joined = []
    for (const name of ['甲', '乙', '丙', '甲'])
        joined.push((await service.request(joinA, { method: 'POST', data: person(name) })).data)
    assert.equal((await service.request(`/join/${eventB.joinToken}`, { method: 'POST', data: person('甲') })).status, 200)
    assert.ok(joined.every(result => result.accepted && /^[A-Z2-9]{8}$/.test(result.code)))
    assert.equal(new Set(joined.map(result => result.code)).size, joined.length)
    assert.equal((await admin(a)).data.people.length, 4)
    assert.equal((await admin(b)).data.people.length, 1)
    assert.equal((await admin(`${a}/people`, 'POST', { people: [person('丁'), { name: '' }] })).status, 400)
    assert.equal((await admin(a)).data.people.length, 4)

    const prizes = [
        { id: 'p1', name: '一等奖', count: 2, separateCount: { enable: true, countList: [{ count: 1 }, { count: 1 }] } },
        { id: 'p2', name: '二等奖', count: 1 },
        { id: 'p3', name: '参与奖', count: 3, isAll: true },
    ]
    assert.equal((await admin(`${a}/prizes`, 'PUT', { version: 0, prizes })).status, 200)
    assert.equal((await admin(`${a}/prizes`, 'PUT', { version: 0, prizes })).status, 409)
    assert.equal((await admin(`${b}/draws`, 'POST', { requestId: 'draw-1', prizeId: 'p1' })).status, 409)
    const requests = await Promise.all(['draw-1', 'draw-2'].map(requestId => admin(`${a}/draws`, 'POST', { requestId, prizeId: 'p1' })))
    assert.deepEqual(requests.map(res => res.status).sort(), [200, 409])
    const round = requests.find(res => res.status === 200).data
    assert.equal(round.winners.length, 1)
    assert.equal((await admin(a)).data.winners.length, 0)
    assert.equal((await admin(`${b}/draws/${round.id}/confirm`, 'POST')).status, 404)
    assert.equal((await admin(`${a}/people/${round.winners[0].id}`, 'DELETE')).status, 409)
    await service.close()
    service = await start(t, filename)
    assert.equal((await admin(a)).data.pending.id, round.id)
    assert.deepEqual((await admin(`${a}/draws`, 'POST', { requestId: round.id, prizeId: 'p1' })).data, round)
    for (let i = 0; i < 2; i++)
        assert.equal((await admin(`${a}/draws/${round.id}/confirm`, 'POST')).data.winners.length, 1)
    const second = (await admin(`${a}/draws`, 'POST', { requestId: 'next', prizeId: 'p1' })).data
    assert.notEqual(second.winners[0].id, round.winners[0].id)
    assert.equal((await admin(`${a}/draws/next/cancel`, 'POST')).data.winners.length, 1)
    const finalRound = (await admin(`${a}/draws`, 'POST', { requestId: 'next-2', prizeId: 'p1' })).data
    await admin(`${a}/draws/${finalRound.id}/confirm`, 'POST')
    const third = (await admin(`${a}/draws`, 'POST', { requestId: 'third', prizeId: 'p2' })).data
    assert.ok(![round, finalRound].some(result => result.winners[0].id === third.winners[0].id))
    await admin(`${a}/draws/third/confirm`, 'POST')
    const all = (await admin(`${a}/draws`, 'POST', { requestId: 'all', prizeId: 'p3' })).data
    assert.equal(new Set(all.winners.map(person => person.id)).size, 3)
    const confirmed = (await admin(`${a}/draws/all/confirm`, 'POST')).data
    assert.equal(confirmed.winners.length, 6)
    assert.equal(confirmed.prizes[0].isUsedCount, 2)
    assert.equal((await admin(`${a}/prizes`, 'PUT', { version: confirmed.prizeVersion, prizes: [] })).status, 409)
    assert.equal((await admin(b)).data.winners.length, 0)
    assert.equal((await admin(`${a}/winners`, 'DELETE')).data.winners.length, 0)
    assert.equal((await admin(a)).data.prizes[0].isUsedCount, 0)
    await admin(a, 'PATCH', { joinOpen: false })
    assert.equal((await service.request(joinA, { method: 'POST', data: person('丁') })).status, 409)
    await admin(a, 'PATCH', { rotateToken: true })
    assert.equal((await service.request(joinA)).status, 404)
})

test('public join only requires a name and hands out a distinct code per signup', async (t) => {
    const service = await start(t, ':memory:')
    const cookie = (await service.request('/session', { method: 'POST', data: { password } })).cookie.split(';')[0]
    const admin = (path, method = 'GET', data) => service.request(path, { cookie, method, data })
    const event = (await admin('/events', 'POST', { name: '极简报名' })).data
    const join = `/join/${event.joinToken}`
    const first = (await service.request(join, { method: 'POST', data: { name: '张三' } })).data
    const second = (await service.request(join, { method: 'POST', data: { name: '张三' } })).data
    const third = (await service.request(join, { method: 'POST', data: { name: '李四', department: '' } })).data
    for (const result of [first, second, third])
        assert.match(result.code, /^[A-Z2-9]{8}$/)
    assert.notEqual(first.code, second.code)
    const people = (await admin(`/events/${event.id}`)).data.people
    assert.deepEqual(people.map(p => p.name).sort(), ['张三', '张三', '李四'])
    assert.deepEqual(people.map(p => p.joinCode).sort(), [first.code, second.code, third.code].sort())
    assert.deepEqual(people.map(p => p.department), ['', '', ''])
    assert.equal((await service.request(join, { method: 'POST', data: { name: '  ' } })).status, 400)
    assert.equal((await admin(`/events/${event.id}/people`, 'POST', { people: [{ name: '王五' }] })).status, 400)
    assert.equal((await admin(`/events/${event.id}/people`, 'POST', { people: [{ name: '王五', department: '技术部' }, { name: '王五', department: '技术部' }] })).data.added, 1)
})

test('a database created before join codes keeps its people and accepts same-name joins', async (t) => {
    const folder = await mkdtemp(join(tmpdir(), 'lottery-legacy-'))
    const filename = join(folder, 'lottery.sqlite')
    t.after(() => rm(folder, { recursive: true, force: true }))
    const legacy = new DatabaseSync(filename)
    legacy.exec(`
        CREATE TABLE events (
            id TEXT PRIMARY KEY, name TEXT NOT NULL, join_token TEXT NOT NULL UNIQUE,
            join_open INTEGER NOT NULL DEFAULT 1, prize_version INTEGER NOT NULL DEFAULT 0, created_at TEXT NOT NULL
        );
        CREATE TABLE people (
            id INTEGER PRIMARY KEY AUTOINCREMENT, event_id TEXT NOT NULL REFERENCES events(id),
            uuid TEXT NOT NULL, uid TEXT NOT NULL, name TEXT NOT NULL, department TEXT NOT NULL,
            identity TEXT NOT NULL, avatar TEXT NOT NULL, created_at TEXT NOT NULL,
            UNIQUE(event_id, name, department), UNIQUE(event_id, id)
        );
        CREATE TABLE draws (
            event_id TEXT NOT NULL, id TEXT NOT NULL, prize_id TEXT NOT NULL, prize_name TEXT NOT NULL,
            status TEXT NOT NULL CHECK(status IN ('pending', 'confirmed', 'cancelled')),
            created_at TEXT NOT NULL, confirmed_at TEXT, PRIMARY KEY(event_id, id)
        );
        CREATE TABLE draw_people (
            event_id TEXT NOT NULL, draw_id TEXT NOT NULL, person_id INTEGER NOT NULL,
            position INTEGER NOT NULL, revoked INTEGER NOT NULL DEFAULT 0,
            PRIMARY KEY(event_id, draw_id, person_id),
            FOREIGN KEY(event_id, draw_id) REFERENCES draws(event_id, id),
            FOREIGN KEY(event_id, person_id) REFERENCES people(event_id, id) ON DELETE CASCADE
        );
    `)
    const eventId = '11111111-2222-3333-4444-555555555555'
    const joinToken = 'a'.repeat(32)
    legacy.exec(`INSERT INTO events(id, name, join_token, created_at) VALUES ('${eventId}', '旧活动', '${joinToken}', '2025-01-01T00:00:00.000Z')`)
    legacy.exec(`INSERT INTO people(id, event_id, uuid, uid, name, department, identity, avatar, created_at)
        VALUES (7, '${eventId}', 'u7', 'A001', '张三', '技术部', '工程师', '', '2025-01-01T00:00:00.000Z')`)
    legacy.exec(`INSERT INTO draws(event_id, id, prize_id, prize_name, status, created_at, confirmed_at)
        VALUES ('${eventId}', 'd1', 'p1', '一等奖', 'confirmed', '2025-01-01T00:00:00.000Z', '2025-01-01T00:00:00.000Z')`)
    legacy.exec(`INSERT INTO draw_people(event_id, draw_id, person_id, position) VALUES ('${eventId}', 'd1', 7, 0)`)
    legacy.close()

    const service = await start(t, filename)
    const cookie = (await service.request('/session', { method: 'POST', data: { password } })).cookie.split(';')[0]
    const admin = (path, method = 'GET', data) => service.request(path, { cookie, method, data })
    const before = (await admin(`/events/${eventId}`)).data.people
    assert.deepEqual(before.map(p => [p.id, p.name, p.department, p.joinCode]), [[7, '张三', '技术部', '']])
    const joined = (await service.request(`/join/${joinToken}`, { method: 'POST', data: { name: '张三' } })).data
    assert.match(joined.code, /^[A-Z2-9]{8}$/)
    const after = (await admin(`/events/${eventId}`)).data
    assert.deepEqual(after.people.map(p => p.id), [7, 8])
    assert.deepEqual(after.winners.map(p => [p.id, p.name, p.prizeName]), [[7, '张三', ['一等奖']]])
    await service.close()

    const reopened = new DatabaseSync(filename)
    assert.deepEqual(reopened.prepare('PRAGMA foreign_key_check').all(), [])
    assert.deepEqual(reopened.prepare('PRAGMA table_info(people)').all().map(column => column.name).includes('join_code'), true)
    reopened.close()
})
