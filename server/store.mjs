import { randomBytes, randomInt, randomUUID } from 'node:crypto'
import { mkdirSync } from 'node:fs'
import { dirname } from 'node:path'
import { DatabaseSync } from 'node:sqlite'

export class ApiError extends Error {
    constructor(status, message) {
        super(message)
        this.status = status
    }
}

const invalid = message => new ApiError(400, message)
const conflict = message => new ApiError(409, message)
const now = () => new Date().toISOString()
const token = () => randomBytes(24).toString('base64url')
const drawBatchLimit = 30
// 报名编号去掉了 I/O/0/1 这类容易看错的字符，方便口头或截屏转述
const joinCodeAlphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'
const joinCode = () => Array.from({ length: 8 }, () => joinCodeAlphabet[randomInt(joinCodeAlphabet.length)]).join('')

export function text(value, max, label, required = true) {
    if (value == null && !required)
        return ''
    if (typeof value !== 'string' || value.trim().length > max || (required && !value.trim()))
        throw invalid(`${label}须填写有效内容，最多 ${max} 个字符`)
    return value.trim()
}

function list(value, max, label) {
    if (!Array.isArray(value) || value.length > max)
        throw invalid(`${label}格式不正确或超过 ${max} 项`)
    return value
}

function integer(value, max, label) {
    if (!Number.isInteger(value) || value < 1 || value > max)
        throw invalid(`${label}必须是 1 至 ${max} 的整数`)
    return value
}

function normalizePrize(prize) {
    const id = text(prize?.id, 80, '奖项编号')
    if (!/^[\w-]+$/.test(id))
        throw invalid('奖项编号格式不正确')
    const count = integer(prize.count, 5000, '奖项名额')
    const batches = prize.separateCount?.enable
        ? list(prize.separateCount.countList, 5000, '分批名额').map(batch => integer(batch?.count, 5000, '分批名额'))
        : []
    if (batches.length && batches.reduce((sum, n) => sum + n, 0) !== count)
        throw invalid('各批次名额之和必须等于奖项总名额')
    return {
        id,
        name: text(prize.name, 100, '奖项名称'),
        count,
        isAll: prize.isAll === true,
        picture: {
            id: text(prize.picture?.id, 120, '图片编号', false),
            name: text(prize.picture?.name, 200, '图片名称', false),
            url: '',
        },
        desc: text(prize.desc, 500, '奖项说明', false),
        isShow: prize.isShow !== false,
        frequency: 1,
        separateCount: { enable: batches.length > 0, countList: batches.map((n, i) => ({ id: String(i), count: n })) },
    }
}

// 旧库的 people 表把「姓名+部门」当作唯一键，扫码报名只剩姓名后会让同名的第二个人报名失败。
// 这里重建表：去掉该唯一约束，改为报名编号唯一，并保留原有数据和自增 id。
export function migratePeople(db) {
    const columns = db.prepare('PRAGMA table_info(people)').all().map(column => column.name)
    if (columns.length === 0 || columns.includes('join_code'))
        return
    db.exec('PRAGMA foreign_keys = OFF')
    try {
        db.exec('BEGIN IMMEDIATE')
        db.exec(`CREATE TABLE people_migrated (
            id INTEGER PRIMARY KEY AUTOINCREMENT, event_id TEXT NOT NULL REFERENCES events(id),
            uuid TEXT NOT NULL, uid TEXT NOT NULL, name TEXT NOT NULL, department TEXT NOT NULL,
            identity TEXT NOT NULL, avatar TEXT NOT NULL, join_code TEXT NOT NULL DEFAULT '', created_at TEXT NOT NULL,
            UNIQUE(event_id, id)
        )`)
        db.exec(`INSERT INTO people_migrated(id, event_id, uuid, uid, name, department, identity, avatar, created_at)
            SELECT id, event_id, uuid, uid, name, department, identity, avatar, created_at FROM people`)
        db.exec('DROP TABLE people')
        db.exec('ALTER TABLE people_migrated RENAME TO people')
        db.exec('COMMIT')
    }
    catch (error) {
        db.exec('ROLLBACK')
        throw error
    }
    finally {
        db.exec('PRAGMA foreign_keys = ON')
    }
}

export function openStore(filename) {
    if (filename !== ':memory:')
        mkdirSync(dirname(filename), { recursive: true, mode: 0o700 })
    const db = new DatabaseSync(filename)
    db.exec(`
        PRAGMA journal_mode = WAL;
        PRAGMA foreign_keys = ON;
        PRAGMA busy_timeout = 5000;
        CREATE TABLE IF NOT EXISTS events (
            id TEXT PRIMARY KEY, name TEXT NOT NULL, join_token TEXT NOT NULL UNIQUE,
            join_open INTEGER NOT NULL DEFAULT 1, prize_version INTEGER NOT NULL DEFAULT 0, created_at TEXT NOT NULL
        );
        CREATE TABLE IF NOT EXISTS people (
            id INTEGER PRIMARY KEY AUTOINCREMENT, event_id TEXT NOT NULL REFERENCES events(id),
            uuid TEXT NOT NULL, uid TEXT NOT NULL, name TEXT NOT NULL, department TEXT NOT NULL,
            identity TEXT NOT NULL, avatar TEXT NOT NULL, join_code TEXT NOT NULL DEFAULT '', created_at TEXT NOT NULL,
            UNIQUE(event_id, id)
        );
        CREATE TABLE IF NOT EXISTS prizes (
            event_id TEXT NOT NULL REFERENCES events(id), id TEXT NOT NULL, position INTEGER NOT NULL,
            definition TEXT NOT NULL, PRIMARY KEY(event_id, id)
        );
        CREATE TABLE IF NOT EXISTS draws (
            event_id TEXT NOT NULL REFERENCES events(id), id TEXT NOT NULL, prize_id TEXT NOT NULL,
            prize_name TEXT NOT NULL, status TEXT NOT NULL CHECK(status IN ('pending', 'confirmed', 'cancelled')),
            created_at TEXT NOT NULL, confirmed_at TEXT, PRIMARY KEY(event_id, id)
        );
        CREATE UNIQUE INDEX IF NOT EXISTS one_pending_draw ON draws(event_id) WHERE status = 'pending';
        CREATE TABLE IF NOT EXISTS draw_people (
            event_id TEXT NOT NULL, draw_id TEXT NOT NULL, person_id INTEGER NOT NULL,
            position INTEGER NOT NULL, revoked INTEGER NOT NULL DEFAULT 0,
            PRIMARY KEY(event_id, draw_id, person_id),
            FOREIGN KEY(event_id, draw_id) REFERENCES draws(event_id, id),
            FOREIGN KEY(event_id, person_id) REFERENCES people(event_id, id) ON DELETE CASCADE
        );
        CREATE INDEX IF NOT EXISTS draw_people_by_person ON draw_people(event_id, person_id);
        CREATE TABLE IF NOT EXISTS sessions (token_hash TEXT PRIMARY KEY, expires_at INTEGER NOT NULL);
    `)

    migratePeople(db)
    db.exec("CREATE UNIQUE INDEX IF NOT EXISTS one_join_code_per_event ON people(event_id, join_code) WHERE join_code <> ''")

    const get = (sql, ...args) => db.prepare(sql).get(...args)
    const all = (sql, ...args) => db.prepare(sql).all(...args)
    const run = (sql, ...args) => db.prepare(sql).run(...args)

    function transaction(fn) {
        db.exec('BEGIN IMMEDIATE')
        try {
            const result = fn()
            db.exec('COMMIT')
            return result
        }
        catch (error) {
            db.exec('ROLLBACK')
            throw error
        }
    }

    const getEvent = id => get('SELECT * FROM events WHERE id = ?', id)
    const pendingDraw = id => get("SELECT * FROM draws WHERE event_id = ? AND status = 'pending'", id)
    const eventView = row => ({ id: row.id, name: row.name, joinToken: row.join_token, joinOpen: Boolean(row.join_open) })
    const winsSql = `SELECT d.prize_id, d.prize_name, d.confirmed_at, w.person_id FROM draws d
        JOIN draw_people w ON d.event_id = w.event_id AND d.id = w.draw_id
        WHERE d.event_id = ? AND d.status = 'confirmed' AND w.revoked = 0`

    function requireEvent(id) {
        const event = getEvent(id)
        if (!event)
            throw new ApiError(404, '活动不存在')
        return event
    }

    function requireNoPending(id) {
        if (pendingDraw(id))
            throw conflict('有一轮抽奖待确认，请先确认或取消该轮抽奖')
    }

    function bumpPrizes(id) {
        run('UPDATE events SET prize_version = prize_version + 1 WHERE id = ?', id)
    }

    function personView(row, wins = []) {
        return {
            id: row.id, uuid: row.uuid, uid: row.uid, name: row.name, department: row.department,
            identity: row.identity, avatar: row.avatar, joinCode: row.join_code, x: 0, y: 0,
            createTime: row.created_at, updateTime: row.created_at, isWin: wins.length > 0,
            prizeId: wins.map(w => w.prize_id), prizeName: wins.map(w => w.prize_name), prizeTime: wins.map(w => w.confirmed_at),
        }
    }

    function prizesFor(id, usedCounts) {
        return all('SELECT definition, position FROM prizes WHERE event_id = ? ORDER BY position', id).map((row) => {
            const prize = JSON.parse(row.definition)
            const used = usedCounts.get(prize.id) ?? 0
            let remaining = used
            for (const batch of prize.separateCount.countList) {
                batch.isUsedCount = Math.min(remaining, batch.count)
                remaining -= batch.isUsedCount
            }
            return { ...prize, sort: row.position, isUsedCount: used, isUsed: used >= prize.count }
        })
    }

    function snapshot(id) {
        const event = requireEvent(id)
        const wins = all(`${winsSql} ORDER BY d.confirmed_at, d.rowid, w.position`, id)
        const byPerson = new Map()
        const usedCounts = new Map()
        for (const win of wins) {
            if (!byPerson.has(win.person_id))
                byPerson.set(win.person_id, [])
            byPerson.get(win.person_id).push(win)
            usedCounts.set(win.prize_id, (usedCounts.get(win.prize_id) ?? 0) + 1)
        }
        const rows = all('SELECT * FROM people WHERE event_id = ? ORDER BY id', id)
        const rowsById = new Map(rows.map(row => [row.id, row]))
        const pending = pendingDraw(id)
        return {
            event: eventView(event), prizeVersion: event.prize_version, prizes: prizesFor(id, usedCounts),
            people: rows.map(row => personView(row, byPerson.get(row.id))),
            winners: wins.map(win => personView(rowsById.get(win.person_id), [win])),
            pending: pending ? { id: pending.id, prizeId: pending.prize_id, prizeName: pending.prize_name } : null,
        }
    }

    function insertPerson(id, person, publicJoin) {
        const name = text(person?.name, 80, '姓名')
        const department = text(person?.department, 100, '部门', !publicJoin)
        const identity = text(person?.identity, 100, '职位', false)
        const uid = publicJoin ? '' : text(person?.uid, 80, '工号', false)
        const avatar = publicJoin ? '' : text(person?.avatar, 500, '头像', false)
        if (avatar && !/^https:\/\/[^\s]+$/i.test(avatar))
            throw invalid('头像仅支持 HTTPS 图片链接')
        // 后台导入仍按姓名+部门去重；扫码报名不填部门，同名参与者凭各自的报名编号区分
        if (!publicJoin && get('SELECT 1 FROM people WHERE event_id = ? AND name = ? AND department = ?', id, name, department))
            return null
        const code = publicJoin ? nextJoinCode(id) : ''
        run(`INSERT INTO people(event_id, uuid, uid, name, department, identity, avatar, join_code, created_at)
            VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        id, randomUUID(), uid, name, department, identity, avatar, code, now())
        return { code }
    }

    function nextJoinCode(id) {
        for (let attempt = 0; attempt < 20; attempt++) {
            const code = joinCode()
            if (!get('SELECT 1 FROM people WHERE event_id = ? AND join_code = ?', id, code))
                return code
        }
        throw new ApiError(500, '报名编号生成失败，请重试')
    }

    function drawView(row) {
        const winners = all(`SELECT p.* FROM draw_people w JOIN people p ON p.event_id = w.event_id AND p.id = w.person_id
            WHERE w.event_id = ? AND w.draw_id = ? ORDER BY w.position`, row.event_id, row.id).map(row => personView(row))
        return { id: row.id, prizeId: row.prize_id, status: row.status, winners }
    }

    return {
        close: () => db.close(),
        events: () => all('SELECT * FROM events ORDER BY created_at DESC, rowid DESC').map(eventView),
        createEvent(name) {
            const id = randomUUID()
            run('INSERT INTO events(id, name, join_token, created_at) VALUES (?, ?, ?, ?)', id, text(name, 100, '活动名称'), token(), now())
            return eventView(getEvent(id))
        },
        updateEvent(id, data) {
            const event = requireEvent(id)
            const name = data.name === undefined ? event.name : text(data.name, 100, '活动名称')
            if (data.joinOpen !== undefined && typeof data.joinOpen !== 'boolean')
                throw invalid('报名状态不正确')
            const joinOpen = data.joinOpen === undefined ? event.join_open : Number(data.joinOpen)
            run('UPDATE events SET name = ?, join_open = ?, join_token = ? WHERE id = ?', name, joinOpen, data.rotateToken === true ? token() : event.join_token, id)
            return eventView(getEvent(id))
        },
        publicEvent(joinToken) {
            const event = get('SELECT * FROM events WHERE join_token = ?', joinToken)
            if (!event)
                throw new ApiError(404, '报名链接无效或已更新')
            return { name: event.name, joinOpen: Boolean(event.join_open) }
        },
        join(joinToken, person) {
            return transaction(() => {
                const event = get('SELECT * FROM events WHERE join_token = ?', joinToken)
                if (!event)
                    throw new ApiError(404, '报名链接无效或已更新')
                if (!event.join_open)
                    throw conflict('本场活动已关闭报名')
                if (get('SELECT COUNT(*) AS total FROM people WHERE event_id = ?', event.id).total >= 10000)
                    throw conflict('活动报名人数已达上限')
                // 重复提交会各自生成一个报名编号，名单只按编号区分参与者。
                const { code } = insertPerson(event.id, person, true)
                return { accepted: true, code }
            })
        },
        snapshot,
        savePrizes(id, { prizes, version }) {
            const normalized = list(prizes, 500, '奖项').map(normalizePrize)
            const items = new Map(normalized.map(prize => [prize.id, prize]))
            if (items.size !== normalized.length)
                throw invalid('奖项编号重复')
            return transaction(() => {
                const event = requireEvent(id)
                if (event.prize_version !== version)
                    throw conflict('奖项已在其他页面更新，请重新载入后编辑')
                requireNoPending(id)
                for (const { prize_id, used } of all(`SELECT prize_id, COUNT(*) AS used FROM (${winsSql}) GROUP BY prize_id`, id)) {
                    const prize = items.get(prize_id)
                    if (!prize || prize.count < used)
                        throw conflict('已有中奖记录的奖项不能删除，名额也不能低于已中奖人数')
                }
                run('DELETE FROM prizes WHERE event_id = ?', id)
                normalized.forEach((prize, i) => run('INSERT INTO prizes VALUES (?, ?, ?, ?)', id, prize.id, i, JSON.stringify(prize)))
                bumpPrizes(id)
                return snapshot(id)
            })
        },
        addPeople(id, { people, replace = false }) {
            const incoming = list(people, 10000, '人员')
            return transaction(() => {
                requireEvent(id)
                requireNoPending(id)
                if (replace) {
                    if (get(`${winsSql} LIMIT 1`, id))
                        throw conflict('名单存在中奖记录，不能替换。请先重置本场活动的中奖记录')
                    run('DELETE FROM people WHERE event_id = ?', id)
                }
                if (get('SELECT COUNT(*) AS total FROM people WHERE event_id = ?', id).total + incoming.length > 10000)
                    throw conflict('人员总数不能超过 10000')
                let added = 0
                for (const person of incoming) {
                    if (insertPerson(id, person, false))
                        added++
                }
                return { added, snapshot: snapshot(id) }
            })
        },
        deletePeople(id, personId) {
            return transaction(() => {
                requireEvent(id)
                requireNoPending(id)
                const wins = personId === undefined ? get(`${winsSql} LIMIT 1`, id) : get(`${winsSql} AND w.person_id = ? LIMIT 1`, id, personId)
                if (wins)
                    throw conflict('请先撤销相应的中奖记录')
                if (personId === undefined)
                    run('DELETE FROM people WHERE event_id = ?', id)
                else
                    run('DELETE FROM people WHERE event_id = ? AND id = ?', id, personId)
                return snapshot(id)
            })
        },
        revokeWins(id, personId) {
            return transaction(() => {
                requireEvent(id)
                requireNoPending(id)
                const condition = personId === undefined ? '' : 'AND person_id = ?'
                run(`UPDATE draw_people SET revoked = 1 WHERE event_id = ? AND revoked = 0 ${condition}
                    AND draw_id IN (SELECT id FROM draws WHERE event_id = ? AND status = 'confirmed')`,
                ...(personId === undefined ? [id, id] : [id, personId, id]))
                bumpPrizes(id)
                return snapshot(id)
            })
        },
        draw(id, { requestId, prizeId }) {
            requestId = text(requestId, 80, '抽奖请求编号')
            if (!/^[\w-]+$/.test(requestId))
                throw invalid('抽奖请求编号格式不正确')
            prizeId = text(prizeId, 80, '奖项编号')
            return transaction(() => {
                requireEvent(id)
                const existing = get('SELECT * FROM draws WHERE event_id = ? AND id = ?', id, requestId)
                if (existing) {
                    if (existing.prize_id !== prizeId)
                        throw conflict('抽奖请求编号已被使用')
                    return drawView(existing)
                }
                requireNoPending(id)
                const counts = all(`SELECT prize_id, COUNT(*) AS used FROM (${winsSql}) GROUP BY prize_id`, id)
                const prize = prizesFor(id, new Map(counts.map(row => [row.prize_id, row.used]))).find(p => p.id === prizeId)
                if (!prize || prize.isUsed)
                    throw conflict('奖项不存在或已抽完')
                const candidates = all(`SELECT id FROM people p WHERE p.event_id = ? AND NOT EXISTS (
                    SELECT 1 FROM (${winsSql}) w WHERE w.person_id = p.id ${prize.isAll ? 'AND w.prize_id = ?' : ''})`,
                ...(prize.isAll ? [id, id, prizeId] : [id, id]))
                const remaining = prize.count - prize.isUsedCount
                if (candidates.length < remaining)
                    throw conflict(`符合条件的人员不足，当前 ${candidates.length} 人，奖项剩余 ${remaining} 个名额`)
                const batch = prize.separateCount.countList.find(item => item.isUsedCount < item.count)
                const count = Math.min(remaining, batch ? batch.count - batch.isUsedCount : remaining, drawBatchLimit)
                run("INSERT INTO draws(event_id, id, prize_id, prize_name, status, created_at) VALUES (?, ?, ?, ?, 'pending', ?)", id, requestId, prize.id, prize.name, now())
                for (let i = 0; i < count; i++) {
                    const index = randomInt(i, candidates.length)
                    ;[candidates[i], candidates[index]] = [candidates[index], candidates[i]]
                    run('INSERT INTO draw_people(event_id, draw_id, person_id, position) VALUES (?, ?, ?, ?)', id, requestId, candidates[i].id, i)
                }
                return drawView(pendingDraw(id))
            })
        },
        finishDraw(id, drawId, status) {
            return transaction(() => {
                requireEvent(id)
                const draw = get('SELECT * FROM draws WHERE event_id = ? AND id = ?', id, drawId)
                if (!draw)
                    throw new ApiError(404, '抽奖记录不存在')
                if (draw.status === status)
                    return snapshot(id)
                if (draw.status !== 'pending')
                    throw conflict('这轮抽奖已处理，请刷新活动数据')
                run('UPDATE draws SET status = ?, confirmed_at = ? WHERE event_id = ? AND id = ?', status, status === 'confirmed' ? now() : null, id, drawId)
                if (status === 'confirmed')
                    bumpPrizes(id)
                return snapshot(id)
            })
        },
        saveSession(hash, now, expiry) {
            run('DELETE FROM sessions WHERE expires_at <= ?', now)
            run('INSERT INTO sessions VALUES (?, ?)', hash, expiry)
        },
        hasSession: (hash, time) => Boolean(get('SELECT 1 FROM sessions WHERE token_hash = ? AND expires_at > ?', hash, time)),
        deleteSession: hash => run('DELETE FROM sessions WHERE token_hash = ?', hash),
    }
}
