<script setup lang='ts'>
import type { IPrizeConfig } from '@/types/storeType'
import { computed, ref, watch } from 'vue'
import { useI18n } from 'vue-i18n'
import defaultPrizeImage from '@/assets/images/龙.png'
import { isSelectablePrize } from '@/store/prizeConfig'

const props = defineProps<{
    isMobile: boolean
    localPrizeList: IPrizeConfig[]
    currentPrize: IPrizeConfig
    temporaryPrizeShow: boolean
    selectionLocked: boolean
}>()
const emit = defineEmits<{
    choosePrize: [id: IPrizeConfig['id']]
}>()

const { t } = useI18n()
const prizeShow = defineModel<boolean>('prizeShow')
const visiblePrizes = computed(() => props.localPrizeList.filter(prize => prize.isShow))
const hasSelectablePrize = computed(() => visiblePrizes.value.some(isSelectablePrize))
const drawerRef = ref<HTMLElement>()
const scrollContainerRef = ref<HTMLElement>()
const contentRef = ref<HTMLElement>()
const isScrollable = ref(false)
const canScrollUp = ref(false)
const canScrollDown = ref(false)

function updateScrollButtons() {
    const container = scrollContainerRef.value
    if (!container)
        return
    canScrollUp.value = container.scrollTop > 1
    canScrollDown.value = container.scrollHeight - container.clientHeight - container.scrollTop > 1
}

function scrollPrizes(top: number) {
    scrollContainerRef.value?.scrollBy({ top })
}

watch([drawerRef, scrollContainerRef, contentRef], ([drawer, container, content], _previous, onCleanup) => {
    if (!drawer || !container || !content)
        return
    const observer = new ResizeObserver(() => {
        // Compare against the entire drawer so the button rows don't keep themselves visible.
        isScrollable.value = drawer.clientHeight > 0 && content.offsetHeight > drawer.clientHeight
        updateScrollButtons()
    })
    observer.observe(drawer)
    observer.observe(container)
    observer.observe(content)
    onCleanup(() => observer.disconnect())
}, { flush: 'post' })
</script>

<template>
  <div
    v-show="!isMobile && !temporaryPrizeShow"
    id="home-prize-drawer"
    ref="drawerRef"
    :inert="!prizeShow"
    class="flex h-full w-[280px] flex-col justify-center"
  >
    <div class="flex max-h-full flex-col overflow-hidden rounded-xl bg-slate-500/50" :class="{ 'h-full': isScrollable }">
      <div v-if="isScrollable" class="flex h-11 shrink-0 justify-center">
        <button
          v-show="canScrollUp"
          type="button"
          :aria-label="t('tooltip.scrollPrizesUp')"
          class="flex h-11 w-11 cursor-pointer items-center justify-center rounded-lg text-gray-200 hover:bg-white/10 focus-visible:outline-2 focus-visible:-outline-offset-2"
          @click="scrollPrizes(-150)"
        >
          <SvgIcon name="chevron-up" size="32px" />
        </button>
      </div>
      <div
        ref="scrollContainerRef"
        class="min-h-0 w-full overflow-x-hidden overflow-y-auto overscroll-contain scroll-smooth hide-scrollbar motion-reduce:scroll-auto"
        @scroll.passive="updateScrollButtons"
      >
        <div ref="contentRef" class="relative p-2">
          <p v-if="!visiblePrizes.length" class="px-2 py-2 text-sm text-white">
            {{ t('tooltip.noDrawPrizes') }}
          </p>
          <p v-else-if="selectionLocked || !currentPrize.id" role="status" class="mb-1 rounded-lg bg-base-100 px-2 py-2 text-sm text-base-content">
            {{ t(selectionLocked ? 'tooltip.drawPrizeLocked' : hasSelectablePrize ? 'tooltip.selectDrawPrize' : 'tooltip.allDrawPrizesCompleted') }}
          </p>
          <ul class="flex flex-col gap-1">
            <li
              v-for="item in visiblePrizes"
              :key="item.id"
              :class="currentPrize.id === item.id ? 'current-prize' : ''"
            >
              <button
                type="button"
                :aria-label="item.name"
                :title="item.name"
                :aria-pressed="currentPrize.id === item.id"
                :disabled="selectionLocked || !isSelectablePrize(item)"
                class="relative flex h-20 w-full cursor-pointer items-center gap-3 rounded-xl bg-base-100 px-3 text-left text-base-content shadow-xl hover:enabled:bg-base-200 focus-visible:outline-2 focus-visible:-outline-offset-4 focus-visible:outline-primary disabled:cursor-not-allowed"
                @click="emit('choosePrize', item.id)"
              >
                <span aria-hidden="true" class="flex h-10 w-10 shrink-0 items-center justify-center">
                  <ImageSync v-if="item.picture.url" :img-item="item.picture" />
                  <img v-else :src="defaultPrizeImage" alt="" class="h-full rounded-xl object-cover">
                </span>
                <span class="flex min-w-0 flex-1 flex-col gap-1">
                  <span class="line-clamp-2 leading-5 font-semibold wrap-anywhere">
                    {{ item.name }}
                  </span>
                  <span class="flex items-center gap-2">
                    <span class="relative flex h-5 min-w-0 flex-1 items-center justify-center">
                      <progress class="h-full w-full bg-[#52545b] progress progress-primary" :value="item.isUsedCount" :max="item.count" />
                      <span class="pointer-events-none absolute rounded-sm bg-black/65 px-1 text-xs text-white">{{ item.isUsedCount }}/{{ item.count }}</span>
                    </span>
                    <span v-if="currentPrize.id === item.id" class="shrink-0 text-xs font-semibold">
                      {{ t('tooltip.currentDrawPrize') }}
                    </span>
                    <span v-else-if="!isSelectablePrize(item)" class="shrink-0 text-xs text-base-content/70">
                      {{ t('tooltip.drawPrizeCompleted') }}
                    </span>
                  </span>
                </span>
              </button>
            </li>
          </ul>
        </div>
      </div>
      <div v-if="isScrollable" class="flex h-11 shrink-0 justify-center">
        <button
          v-show="canScrollDown"
          type="button"
          :aria-label="t('tooltip.scrollPrizesDown')"
          class="flex h-11 w-11 cursor-pointer items-center justify-center rounded-lg text-gray-200 hover:bg-white/10 focus-visible:outline-2 focus-visible:-outline-offset-2"
          @click="scrollPrizes(150)"
        >
          <SvgIcon name="chevron-down" size="32px" />
        </button>
      </div>
    </div>
  </div>
</template>

<style scoped lang="scss">
@use "./index.scss";
</style>
