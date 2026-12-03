import type { Ref } from 'vue'
import type { IPrizeConfig } from '@/types/storeType'
import { storeToRefs } from 'pinia'
import { v4 as uuidv4 } from 'uuid'
import { onMounted, ref } from 'vue'
import { useToast } from 'vue-toast-notification'
import { errorMessage, serverMode } from '@/api/lottery'
import i18n from '@/locales/i18n'

import useStore from '@/store'
import { mutateEvent, prizeVersion, selectEventPrize } from '@/store/lottery'
import { isSelectablePrize } from '@/store/prizeConfig'

export function usePrizeList(temporaryPrizeRef: any, canSelectPrize: Readonly<Ref<boolean>>) {
    const prizeConfig = useStore().prizeConfig
    const globalConfig = useStore().globalConfig
    const system = useStore().system
    const {
        getPrizeConfig: localPrizeList,
        getCurrentPrize: currentPrize,
        getTemporaryPrize: temporaryPrize,
    } = storeToRefs(prizeConfig)
    const { getImageList: localImageList } = storeToRefs(globalConfig)
    const { getIsMobile: isMobile } = storeToRefs(system)

    const toast = useToast()
    const saving = ref(false)
    const selectedPrize = ref<IPrizeConfig | null>(null)
    const prizeShow = ref(false)

    function choosePrize(id: IPrizeConfig['id']) {
        if (!canSelectPrize.value || saving.value)
            return
        const prize = localPrizeList.value.find(prize => prize.id === id)
        if (!prize || !isSelectablePrize(prize))
            return
        if (serverMode)
            selectEventPrize(prize)
        else
            prizeConfig.setCurrentPrize(prize)
    }

    function addTemporaryPrize() {
        if (canSelectPrize.value && !saving.value)
            temporaryPrizeRef.value.showDialog()
    }

    function deleteTemporaryPrize() {
        if (!canSelectPrize.value)
            return
        temporaryPrize.value.isShow = false
        prizeConfig.setTemporaryPrize(temporaryPrize.value)
    }
    async function submitTemporaryPrize() {
        if (!canSelectPrize.value || saving.value)
            return
        if (!temporaryPrize.value.name || !temporaryPrize.value.count) {
            // eslint-disable-next-line no-alert
            alert(i18n.global.t('error.completeInformation'))
            return
        }
        if (serverMode) {
            saving.value = true
            try {
                const id = uuidv4()
                const prizes = [...localPrizeList.value, { ...temporaryPrize.value, id, isShow: true }]
                    .map(prize => ({ ...prize, id: String(prize.id), picture: { id: prize.picture.id, name: prize.picture.name } }))
                await mutateEvent('/prizes', 'PUT', { prizes, version: prizeVersion.value })
                const created = localPrizeList.value.find(prize => prize.id === id)
                if (created && canSelectPrize.value)
                    selectEventPrize(created)
                temporaryPrizeRef.value?.closeDialog()
                toast.success('临时奖项已保存到当前活动')
            }
            catch (error) {
                toast.error(errorMessage(error))
            }
            finally {
                saving.value = false
            }
            return
        }
        temporaryPrize.value.isShow = true
        temporaryPrize.value.id = new Date().getTime().toString()
        prizeConfig.setCurrentPrize(temporaryPrize.value)
    }
    function selectPrize(item: IPrizeConfig) {
        selectedPrize.value = item
        selectedPrize.value.isUsedCount = 0
        selectedPrize.value.isUsed = false

        if (selectedPrize.value.separateCount.countList.length > 1) {
            return
        }
        selectedPrize.value.separateCount = {
            enable: true,
            countList: [
                {
                    id: '0',
                    count: item.count,
                    isUsedCount: 0,
                },
            ],
        }
    }
    function submitData(value: any) {
        selectedPrize.value!.separateCount.countList = value
        selectedPrize.value = null
    }
    function changePersonCount() {
        temporaryPrize.value.separateCount.countList = []
    }
    onMounted(() => {
        if (serverMode)
            return
        // 持久化后的当前奖项是列表的副本，重新关联才能更新列表中的进度。
        const previousId = currentPrize.value.id
        const selected = [temporaryPrize.value, ...localPrizeList.value]
            .find(prize => prize.id === previousId && isSelectablePrize(prize))
        prizeConfig.setCurrentPrize(selected)
    })

    return {
        temporaryPrize,
        changePersonCount,
        choosePrize,
        selectPrize,
        saving,
        currentPrize,
        localImageList,
        addTemporaryPrize,
        submitTemporaryPrize,
        submitData,
        deleteTemporaryPrize,
        prizeShow,
        localPrizeList,
        isMobile,
        selectedPrize,
    }
}
