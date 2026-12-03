import type { IPersonConfig } from '@/types/storeType'
import { storeToRefs } from 'pinia'
import { ref } from 'vue'
import { useToast } from 'vue-toast-notification'
import { errorMessage, serverMode } from '@/api/lottery'
import useStore from '@/store'
import { mutateEvent } from '@/store/lottery'
import { tableColumns } from './columns'

export function useViewModel() {
    const personConfig = useStore().personConfig

    const { getAlreadyPersonList: alreadyPersonList, getAlreadyPersonDetail: alreadyPersonDetail } = storeToRefs(personConfig)

    const isDetail = ref(false)
    const toast = useToast()
    async function handleMoveNotPerson(row: IPersonConfig) {
        if (serverMode) {
            try {
                await mutateEvent(`/winners/${row.id}`, 'DELETE')
            }
            catch (error) {
                toast.error(errorMessage(error))
            }
        }
        else {
            personConfig.moveAlreadyToNot(row)
        }
    }

    const tableColumnsList = tableColumns({ showPrizeTime: false, handleDeletePerson: handleMoveNotPerson })
    const tableColumnsDetail = tableColumns({ showPrizeTime: true, handleDeletePerson: handleMoveNotPerson })
    return {
        alreadyPersonList,
        alreadyPersonDetail,
        isDetail,
        tableColumnsList,
        tableColumnsDetail,
    }
}
