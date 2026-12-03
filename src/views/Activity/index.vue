<script setup lang="ts">
import type { LotteryEvent, Snapshot } from '@/api/lottery'
import { useQRCode } from '@vueuse/integrations/useQRCode'
import { computed, onMounted, ref } from 'vue'
import { useRouter } from 'vue-router'
import { activeEvent, activeEventKey, errorMessage, joinLink, lotteryApi, LotteryError, pendingDraw } from '@/api/lottery'
import { selectLotteryEvent } from '@/store/lottery'

const router = useRouter()
const events = ref<LotteryEvent[]>([])
const name = ref('')
const busy = ref(false)
const error = ref('')
const notice = ref('')
const loaded = ref(false)
const changingQr = ref(false)
const cancelling = ref(false)
const link = computed(() => activeEvent.value ? joinLink(activeEvent.value) : '')
const qr = useQRCode(link)

async function perform(action: () => Promise<void>) {
    if (busy.value)
        return
    busy.value = true
    error.value = ''
    notice.value = ''
    try {
        await action()
    }
    catch (cause) {
        if (cause instanceof LotteryError && cause.status === 401)
            await router.replace({ name: 'Login' })
        else
            error.value = errorMessage(cause)
    }
    finally {
        busy.value = false
    }
}

function load() {
    return perform(async () => {
        events.value = await lotteryApi<LotteryEvent[]>('/events')
        const cachedId = localStorage.getItem(activeEventKey)
        if (cachedId && events.value.some(event => event.id === cachedId))
            await selectLotteryEvent(cachedId)
        loaded.value = true
    })
}

function select(id: string) {
    return perform(async () => {
        await selectLotteryEvent(id)
        changingQr.value = false
        cancelling.value = false
    })
}

function createEvent() {
    return perform(async () => {
        const created = await lotteryApi<LotteryEvent>('/events', 'POST', { name: name.value })
        events.value = [created, ...events.value]
        name.value = ''
        await selectLotteryEvent(created.id)
    })
}

function updateEvent(change: { joinOpen?: boolean, rotateToken?: boolean }) {
    return perform(async () => {
        const id = activeEvent.value!.id
        const updated = await lotteryApi<LotteryEvent>(`/events/${id}`, 'PATCH', change)
        activeEvent.value = updated
        events.value = events.value.map(event => event.id === id ? updated : event)
        changingQr.value = false
    })
}

function cancelDraw() {
    return perform(async () => {
        const id = activeEvent.value!.id
        await lotteryApi<Snapshot>(`/events/${id}/draws/${pendingDraw.value!.id}/cancel`, 'POST')
        await selectLotteryEvent(id)
        cancelling.value = false
    })
}

function copyLink() {
    return perform(async () => {
        await navigator.clipboard.writeText(link.value)
        notice.value = '已复制报名链接'
    })
}

function logout() {
    return perform(async () => {
        await lotteryApi('/session', 'DELETE')
        activeEvent.value = undefined
        pendingDraw.value = null
        localStorage.removeItem(activeEventKey)
        await router.replace({ name: 'Login' })
    })
}

onMounted(load)
</script>

<template>
  <main class="min-h-screen bg-base-200 px-5 py-8 sm:py-12">
    <div class="mx-auto max-w-5xl">
      <header class="mb-8 flex items-center justify-between gap-4">
        <h1 class="text-3xl font-bold">抽奖活动</h1>
        <button type="button" class="btn btn-ghost btn-sm" :disabled="busy" @click="logout">退出登录</button>
      </header>
      <div v-if="error" role="alert" class="mb-4 border-l-4 border-error bg-base-100 p-3 text-error">{{ error }}</div>
      <button v-if="!loaded && !busy" type="button" class="btn btn-primary" @click="load">重新载入</button>
      <div v-if="loaded" class="grid gap-6 md:grid-cols-[minmax(0,1fr)_minmax(0,1.3fr)]">
        <section class="min-w-0 border-t-4 border-primary bg-base-100 p-5 sm:p-6" aria-label="活动列表">
          <form class="mb-5" @submit.prevent="createEvent">
            <label for="event-name" class="mb-2 block font-semibold">新建活动</label>
            <div class="flex gap-2">
              <input id="event-name" v-model="name" required maxlength="100" class="input input-bordered min-w-0 flex-1" placeholder="活动名称">
              <button class="btn btn-primary" :disabled="busy">创建</button>
            </div>
          </form>
          <ul class="divide-y divide-base-300">
            <li v-for="event in events" :key="event.id">
              <button type="button" class="flex w-full items-center justify-between gap-4 px-2 py-3 text-left hover:bg-base-200" :class="{ 'bg-base-200 font-bold': activeEvent?.id === event.id }" :aria-pressed="activeEvent?.id === event.id" :disabled="busy" @click="select(event.id)">
                <span class="min-w-0 break-words">{{ event.name }}</span>
                <span class="shrink-0 text-xs opacity-70">{{ event.joinOpen ? '报名开放' : '报名关闭' }}</span>
              </button>
            </li>
          </ul>
          <p v-if="!events.length" class="text-sm opacity-75">创建第一场活动，开始配置奖项和报名。</p>
        </section>
        <section v-if="activeEvent" class="min-w-0 bg-base-100 p-5 sm:p-6" aria-label="当前活动">
          <h2 class="break-words text-xl font-bold">{{ activeEvent.name }}</h2>
          <nav class="mt-4 flex flex-wrap gap-2" aria-label="当前活动操作">
            <RouterLink class="btn btn-primary btn-sm" :to="{ name: 'Home' }">进入抽奖</RouterLink>
            <RouterLink class="btn btn-outline btn-sm" :to="{ name: 'AllPersonConfig' }">人员名单</RouterLink>
            <RouterLink class="btn btn-outline btn-sm" :to="{ name: 'PrizeConfig' }">奖项配置</RouterLink>
            <RouterLink class="btn btn-outline btn-sm" :to="{ name: 'AlreadyPerson' }">中奖记录</RouterLink>
          </nav>
          <div v-if="pendingDraw" class="mt-5 border-l-4 border-warning bg-base-200 p-3">
            <p class="break-words text-sm">「{{ pendingDraw.prizeName }}」有一轮抽奖待确认。进入抽奖页可以继续这轮抽奖。</p>
            <button v-if="!cancelling" type="button" class="btn btn-ghost btn-sm mt-2" @click="cancelling = true">取消该轮抽奖</button>
            <button v-else type="button" class="btn btn-error btn-sm mt-2" :disabled="busy" @click="cancelDraw">确认取消</button>
          </div>
          <div class="mt-6 border-t border-base-300 pt-5">
            <div class="flex flex-wrap items-center justify-between gap-2">
              <h3 class="font-semibold">报名二维码</h3>
              <button type="button" class="btn btn-outline btn-sm" :disabled="busy" @click="updateEvent({ joinOpen: !activeEvent.joinOpen })">{{ activeEvent.joinOpen ? '关闭报名' : '开放报名' }}</button>
            </div>
            <img v-if="qr && activeEvent.joinOpen" :src="qr" alt="当前活动报名二维码" class="my-3 h-40 w-40">
            <p v-if="!activeEvent.joinOpen" class="my-3 text-sm">报名已关闭。</p>
            <div class="mt-2 flex flex-wrap gap-2">
              <a :href="link" target="_blank" rel="noopener noreferrer" class="btn btn-ghost btn-sm">打开报名页</a>
              <button type="button" class="btn btn-ghost btn-sm" @click="copyLink">复制链接</button>
              <button v-if="!changingQr" type="button" class="btn btn-ghost btn-sm" @click="changingQr = true">更换二维码</button>
            </div>
            <div v-if="changingQr" class="mt-3 flex flex-wrap items-center gap-2 text-sm">
              <span>更换后，旧链接立即失效。</span>
              <button type="button" class="btn btn-error btn-sm" :disabled="busy" @click="updateEvent({ rotateToken: true })">确认更换</button>
              <button type="button" class="btn btn-ghost btn-sm" @click="changingQr = false">取消</button>
            </div>
            <p v-if="notice" role="status" class="mt-2 text-sm">{{ notice }}</p>
          </div>
        </section>
      </div>
    </div>
  </main>
</template>
