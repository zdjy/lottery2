import type { Snapshot } from '@/api/lottery'
import type { IPersonConfig, IPrizeConfig } from '@/types/storeType'
import { ref } from 'vue'
import { activeEvent, activeEventKey, eventApi, lotteryApi, pendingDraw } from '@/api/lottery'
import { useGlobalConfig } from './globalConfig'
import { usePersonConfig } from './personConfig'
import { isSelectablePrize, usePrizeConfig } from './prizeConfig'

export const prizeVersion = ref(0)

function eventPrizeKey(eventId: string) {
    return `lottery-current-prize:${eventId}`
}

export function selectEventPrize(prize: IPrizeConfig) {
    if (!activeEvent.value || pendingDraw.value || !isSelectablePrize(prize))
        return
    localStorage.setItem(eventPrizeKey(activeEvent.value.id), String(prize.id))
    usePrizeConfig().setCurrentPrize(prize)
}

export function applySnapshot(data: Snapshot, selectEvent = false) {
    if (!selectEvent && activeEvent.value?.id !== data.event.id)
        return
    const people = usePersonConfig()
    const prizes = usePrizeConfig()
    const selectionKey = eventPrizeKey(data.event.id)
    const savedId = localStorage.getItem(selectionKey)
    activeEvent.value = data.event
    pendingDraw.value = data.pending
    prizeVersion.value = data.prizeVersion
    people.personConfig = { allPersonList: data.people, alreadyPersonList: data.winners }
    const localImages = useGlobalConfig().getImageList
    const prizeList = data.prizes.map(prize => ({
        ...prize,
        picture: localImages.find(image => image.id === prize.picture.id) ?? prize.picture,
    }))
    prizes.setPrizeConfig(prizeList)
    prizes.resetTemporaryPrize()
    const pendingPrize = prizeList.find(prize => data.pending?.prizeId === prize.id)
    const savedPrize = prizeList.find(prize => String(prize.id) === savedId && isSelectablePrize(prize))
    if (pendingPrize && String(pendingPrize.id) !== savedId)
        localStorage.setItem(selectionKey, String(pendingPrize.id))
    else if (savedId && !pendingPrize && !savedPrize)
        localStorage.removeItem(selectionKey)
    prizes.setCurrentPrize(pendingPrize ?? savedPrize)
}

export async function selectLotteryEvent(id: string) {
    const snapshot = await lotteryApi<Snapshot>(`/events/${id}`)
    applySnapshot(snapshot, true)
    localStorage.setItem(activeEventKey, id)
}

export async function mutateEvent(path: string, method: string, body?: unknown) {
    const data = await eventApi<Snapshot>(path, method, body)
    applySnapshot(data)
}

export async function addEventPeople(people: IPersonConfig[]) {
    const { added, snapshot } = await eventApi<{ added: number, snapshot: Snapshot }>('/people', 'POST', {
        people: people.map(({ name, department, identity, uid, avatar }) => ({ name, department, identity, uid: String(uid ?? ''), avatar })),
    })
    applySnapshot(snapshot)
    return added
}

export async function refreshEvent() {
    const data = await eventApi<Snapshot>('')
    applySnapshot(data)
}
