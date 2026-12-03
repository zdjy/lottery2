import type { JoinPersonPayload } from '@/types/msgType'
import { onMounted, ref } from 'vue'
import { useRoute } from 'vue-router'
import { useToast } from 'vue-toast-notification'
import { errorMessage, lotteryApi, serverMode } from '@/api/lottery'
import { api_sendMsg } from '@/api/msg'

// 与报名页展示的编号保持同一套字符，去掉 I/O/0/1 这类容易看错的字符
const joinCodeAlphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'

function localJoinCode() {
    const bytes = crypto.getRandomValues(new Uint8Array(8))
    return Array.from(bytes, byte => joinCodeAlphabet[byte % joinCodeAlphabet.length]).join('')
}

export function useViewModel() {
    const toast = useToast()
    const route = useRoute()
    const routeSignature = ref<string>(route.query.userSignature as string)

    const formData = ref({
        name: '',
    })

    const isSubmitting = ref(false)
    const hasSubmitted = ref(false)
    const joinCode = ref('')

    const token = typeof route.query.token === 'string' ? route.query.token : ''
    const eventName = ref('')
    const joinOpen = ref(!serverMode)
    const pageError = ref('')
    const pageLoading = ref(serverMode)

    onMounted(async () => {
        if (!serverMode)
            return
        try {
            if (!/^[\w-]{32}$/.test(token)) {
                pageError.value = '报名链接无效，请重新扫描活动二维码。'
                return
            }
            const event = await lotteryApi<{ name: string, joinOpen: boolean }>(`/join/${token}`)
            eventName.value = event.name
            joinOpen.value = event.joinOpen
            if (!event.joinOpen)
                pageError.value = '本场活动已关闭报名。'
        }
        catch (error) {
            pageError.value = errorMessage(error)
        }
        finally {
            pageLoading.value = false
        }
    })

    async function submitJoinForm() {
        if (!joinOpen.value || isSubmitting.value)
            return
        const name = formData.value.name.trim()
        if (!name) {
            toast.open({
                message: '请输入姓名',
                type: 'error',
                position: 'top-right',
            })
            return
        }

        isSubmitting.value = true

        const payload: JoinPersonPayload = {
            type: 'join',
            name,
            dateTime: new Date().toLocaleString(),
            joinCode: '',
        }

        try {
            if (serverMode) {
                const result = await lotteryApi<{ accepted: boolean, code: string }>(`/join/${token}`, 'POST', { name })
                joinCode.value = result.code
            }
            else {
                joinCode.value = localJoinCode()
                await api_sendMsg(routeSignature.value, { ...payload, joinCode: joinCode.value })
            }
            toast.open({
                message: '报名成功！',
                type: 'success',
                position: 'top-right',
                duration: 3000,
            })
            hasSubmitted.value = true
        }
        catch (error: any) {
            toast.open({
                message: serverMode ? errorMessage(error) : error?.msg || '报名失败，请稍后重试',
                type: 'error',
                position: 'top-right',
            })
        }
        finally {
            isSubmitting.value = false
        }
    }

    async function copyJoinCode() {
        try {
            await navigator.clipboard.writeText(joinCode.value)
            toast.open({
                message: '报名编号已复制',
                type: 'success',
                position: 'top-right',
                duration: 2000,
            })
        }
        catch {
            toast.open({
                message: '复制失败，请手动记录或截屏保存编号',
                type: 'error',
                position: 'top-right',
            })
        }
    }

    return {
        formData,
        eventName,
        pageError,
        pageLoading,
        isSubmitting,
        hasSubmitted,
        joinCode,
        submitJoinForm,
        copyJoinCode,
    }
}
