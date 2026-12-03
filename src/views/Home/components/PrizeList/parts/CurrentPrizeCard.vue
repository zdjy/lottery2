<script setup lang='ts'>
import type { IPrizeConfig } from '@/types/storeType'
import defaultPrizeImage from '@/assets/images/龙.png'

defineProps<{
    currentPrize: IPrizeConfig
}>()
</script>

<template>
  <div class="h-20 w-72 current-prize">
    <div class="flex h-full w-full flex-row items-center gap-3 px-3 shadow-xl card bg-base-100">
      <figure class="h-10 w-10 shrink-0 rounded-xl">
        <ImageSync v-if="currentPrize.picture?.url" :img-item="currentPrize.picture" />
        <img v-else :src="defaultPrizeImage" alt="" class="h-full rounded-xl object-cover">
      </figure>
      <div class="flex min-w-0 flex-1 flex-col gap-1">
        <h2 class="m-0 line-clamp-2 leading-5 font-semibold wrap-anywhere" :title="currentPrize.name">
          {{ currentPrize.name }}
        </h2>
        <div class="relative flex h-5 items-center justify-center">
          <progress
            class="h-full w-full bg-[#52545b] progress progress-primary" :value="currentPrize.isUsedCount"
            :max="currentPrize.count"
          />
          <span class="pointer-events-none absolute rounded-sm bg-black/65 px-1 text-xs text-white">
            {{ currentPrize.isUsedCount }}/{{ currentPrize.count }}
          </span>
        </div>
      </div>
    </div>
  </div>
</template>
