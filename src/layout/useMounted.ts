import type { Ref } from 'vue'
import type { JoinPersonPayload } from '@/types/msgType'
import dayjs from 'dayjs'
import { storeToRefs } from 'pinia'
import { v4 as uuidv4 } from 'uuid'
import { onMounted, provide, ref, toRaw, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import { useRoute } from 'vue-router'
import { useToast } from 'vue-toast-notification'
import { serverMode } from '@/api/lottery'
import { loadingKey, loadingState } from '@/components/Loading'
import { useWebsocket } from '@/hooks/useWebsocket'
import useStore from '@/store'
import { themeChange } from '@/utils'
import { IndexDb } from '@/utils/dexie'

export function useMounted(tipDialog: Ref<any>) {
    provide(loadingKey, loadingState)
    const globalConfig = useStore().globalConfig
    const personConfig = useStore().personConfig
    const system = useStore().system
    const { getTheme: localTheme } = storeToRefs(globalConfig)
    const tipDesc = ref('')
    const { t } = useI18n()
    const toast = useToast()
    const route = useRoute()
    const msgListDb = new IndexDb('msgList', ['msgList'], 1, ['createTime'])
    const enableWebsocket = !serverMode && import.meta.env.VITE_ENABLE_WEBSOCKET === 'true'
    const websocketData = enableWebsocket ? useWebsocket() : { data: ref(null) }
    const { data } = websocketData
    // 判断是否手机端访问
    function judgeMobile() {
        const ua = navigator.userAgent
        const isAndroid = ua.includes('Android') || ua.includes('Adr')
        const isIOS = !!ua.match(/\(i[^;]+;( U;)? CPU.+Mac OS X/)

        system.setIsMobile(isAndroid || isIOS)

        return isAndroid || isIOS
    }
    // 判断是否chrome或者edge访问
    function judgeChromeOrEdge() {
        const ua = navigator.userAgent
        const isChrome = ua.includes('Chrome')
        const isEdge = ua.includes('Edg')

        system.setIsChrome(isChrome)

        return isChrome || isEdge
    }
    const isShowMobileWarn = () => {
        const isMobilePage = judgeMobile()
        const { meta } = route
        let allowMobile = false
        if (meta && meta.isMobile) {
            allowMobile = true
        }
        return !allowMobile && isMobilePage
    }

    watch(() => data.value, (newValue) => {
        if (!newValue) {
            return
        }

        // 处理扫码报名消息
        if ((newValue as any).type === 'join') {
            const joinPayload = newValue as unknown as JoinPersonPayload
            handleJoinPerson(joinPayload)
            return
        }

        // 处理弹幕消息（原逻辑）
        msgListDb.setData('msgList', toRaw(newValue))
    }, { immediate: true, deep: true })

    // 处理扫码报名
    function handleJoinPerson(payload: JoinPersonPayload) {
        const { name, department = '', identity = '', joinCode = '' } = payload

        // 去重检查：有报名编号时按编号判断（同名参与者各自有编号），否则按姓名+部门
        const duplicated = joinCode ? personConfig.isJoinCodeExists(joinCode) : personConfig.isPersonExists(name, department)
        if (duplicated) {
            toast.open({
                message: `${name}${department ? `（${department}）` : ''}已在名单中，无需重复报名`,
                type: 'info',
                position: 'top-right',
                duration: 3000,
            })
            return
        }

        // 构造完整的 IPersonConfig 对象
        const newPerson = {
            id: uuidv4() as any, // 类型不一致但现有代码就是这样
            uid: `SCAN_${Date.now()}`,
            uuid: uuidv4(),
            name,
            department,
            identity,
            avatar: '', // 扫码报名暂不支持头像
            joinCode,
            isWin: false,
            x: 0, // 位置由 3D 球体动态计算
            y: 0,
            createTime: dayjs().format('YYYY-MM-DD HH:mm:ss:ms'),
            updateTime: dayjs().format('YYYY-MM-DD HH:mm:ss:ms'),
            prizeName: [],
            prizeTime: [],
            prizeId: [],
        }

        // 加入名单
        personConfig.addOnePerson([newPerson])

        // 显示成功提示
        toast.open({
            message: `${name} 已成功加入抽奖名单！`,
            type: 'success',
            position: 'top-right',
            duration: 3000,
        })
    }
    onMounted(() => {
        themeChange(localTheme.value.name)
        if (isShowMobileWarn()) {
            tipDialog.value.showDialog()
            tipDesc.value = t('dialog.dialogPCWeb')
        }
        else if (!judgeChromeOrEdge()) {
            tipDialog.value.showDialog()
            tipDesc.value = t('dialog.dialogLatestBrowser')
        }
    })

    return { tipDesc }
}
