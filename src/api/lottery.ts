import type { IPersonConfig, IPrizeConfig } from '@/types/storeType'
import { shallowRef } from 'vue'
import { getOriginUrl } from '@/utils/auth'

export const serverMode = import.meta.env.VITE_LOTTERY_OFFLINE !== 'true'
    && import.meta.env.MODE !== 'file' && !import.meta.env.TAURI_PLATFORM && !import.meta.env.TAURI_ENV_PLATFORM

export interface LotteryEvent { id: string, name: string, joinToken: string, joinOpen: boolean }
export interface PendingDraw { id: string, prizeId: string, prizeName: string }
export interface Snapshot {
    event: LotteryEvent
    people: IPersonConfig[]
    winners: IPersonConfig[]
    prizes: IPrizeConfig[]
    prizeVersion: number
    pending: PendingDraw | null
}
export interface DrawResult { id: string, prizeId: string, status: 'pending' | 'confirmed' | 'cancelled', winners: IPersonConfig[] }

export const activeEvent = shallowRef<LotteryEvent>()
export const pendingDraw = shallowRef<PendingDraw | null>(null)
export const activeEventKey = 'lottery.activeEvent'

export class LotteryError extends Error {
    constructor(readonly status: number, message: string) {
        super(message)
    }
}

export async function lotteryApi<T>(path: string, method = 'GET', body?: unknown): Promise<T> {
    const response = await fetch(`/api${path}`, {
        method,
        credentials: 'same-origin',
        headers: body === undefined ? undefined : { 'Content-Type': 'application/json' },
        body: body === undefined ? undefined : JSON.stringify(body),
        cache: 'no-store',
        signal: AbortSignal.timeout(15000),
    }).catch(() => { throw new LotteryError(0, '无法连接抽奖服务，请稍后重试') })
    const data = await response.json().catch(() => null)
    if (!response.ok || data === null)
        throw new LotteryError(response.status, data?.message || '抽奖服务暂时不可用')
    return data as T
}

export function errorMessage(error: unknown) {
    return error instanceof LotteryError ? error.message : '操作失败，请稍后重试'
}

export function eventApi<T>(path: string, method = 'GET', body?: unknown) {
    if (!activeEvent.value)
        throw new LotteryError(404, '请先选择活动')
    return lotteryApi<T>(`/events/${activeEvent.value.id}${path}`, method, body)
}

export function joinLink(event: LotteryEvent) {
    const url = new URL('/log-lottery/join', getOriginUrl())
    url.searchParams.set('token', event.joinToken)
    return url.href
}
