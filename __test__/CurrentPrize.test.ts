import type { Snapshot } from '@/api/lottery'
import type { IPrizeConfig } from '@/types/storeType'
import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it } from 'vitest'
import { activeEvent, pendingDraw } from '@/api/lottery'
import { defaultTemporaryPrize } from '@/store/data'
import { applySnapshot, selectEventPrize } from '@/store/lottery'
import { usePrizeConfig } from '@/store/prizeConfig'

function prize(id: string, usedCount = 0): IPrizeConfig {
    return { ...defaultTemporaryPrize, id, name: id, count: 2, isShow: true, isUsedCount: usedCount, isUsed: usedCount >= 2 }
}

function snapshot(id: string, prizes: IPrizeConfig[], pending: Snapshot['pending'] = null): Snapshot {
    return { event: { id, name: id, joinToken: '', joinOpen: false }, prizes, people: [], winners: [], prizeVersion: 1, pending }
}

describe('current draw prize', () => {
    beforeEach(() => {
        setActivePinia(createPinia())
        activeEvent.value = undefined
        pendingDraw.value = null
        localStorage.clear()
    })

    it('restores the choice in the same activity without sharing it with another activity', () => {
        const prizes = [prize('p1'), prize('p2')]
        applySnapshot(snapshot('a', prizes), true)
        expect(usePrizeConfig().getCurrentPrize.id).toBe('')
        selectEventPrize(usePrizeConfig().getPrizeConfig[1])
        applySnapshot(snapshot('b', prizes), true)
        expect(usePrizeConfig().getCurrentPrize.id).toBe('')
        setActivePinia(createPinia())
        applySnapshot(snapshot('a', prizes), true)
        expect(usePrizeConfig().getCurrentPrize.id).toBe('p2')
    })

    it('keeps a partially drawn prize but clears the choice on completion', () => {
        applySnapshot(snapshot('a', [prize('p1'), prize('p2')]), true)
        selectEventPrize(usePrizeConfig().getPrizeConfig[1])
        applySnapshot(snapshot('a', [prize('p1'), prize('p2', 1)]))
        expect(usePrizeConfig().getCurrentPrize).toMatchObject({ id: 'p2', isUsedCount: 1 })
        applySnapshot(snapshot('a', [prize('p1'), prize('p2', 2)]))
        expect(usePrizeConfig().getCurrentPrize.id).toBe('')
        selectEventPrize(usePrizeConfig().getPrizeConfig[1])
        expect(usePrizeConfig().getCurrentPrize.id).toBe('')
    })

    it('restores the pending draw and prevents switching until it is resolved', () => {
        const prizes = [prize('p1'), prize('p2')]
        applySnapshot(snapshot('a', prizes), true)
        selectEventPrize(usePrizeConfig().getPrizeConfig[1])
        applySnapshot(snapshot('a', prizes, { id: 'draw1', prizeId: 'p1', prizeName: 'p1' }), true)
        selectEventPrize(usePrizeConfig().getPrizeConfig[1])
        expect(usePrizeConfig().getCurrentPrize.id).toBe('p1')
        applySnapshot(snapshot('a', prizes))
        expect(usePrizeConfig().getCurrentPrize.id).toBe('p1')
    })
})
