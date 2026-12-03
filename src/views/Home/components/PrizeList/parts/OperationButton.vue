<script setup lang='ts'>
import { useI18n } from 'vue-i18n'

defineProps<{
    addTemporaryPrize: () => void
    addDisabled: boolean
}>()
const { t } = useI18n()
const prizeShow = defineModel('prizeShow', {
    type: Boolean,
    default: false,
})
</script>

<template>
  <div class="flex flex-col gap-3">
    <div class="tooltip tooltip-right" :data-tip="t('tooltip.prizeList')">
      <button
        type="button"
        class="flex items-center w-6 h-8 rounded-r-lg cursor-pointer prize-option bg-slate-500/50"
        :aria-label="t('tooltip.prizeList')"
        :aria-expanded="prizeShow"
        aria-controls="home-prize-drawer"
        @click="prizeShow = !prizeShow"
      >
        <svg-icon :name="prizeShow ? 'arrow_left' : 'arrow_right'" class="w-full h-full" />
      </button>
    </div>
    <div class="tooltip tooltip-right" :data-tip="t('tooltip.addActivity')">
      <button
        type="button"
        class="flex items-center w-6 h-8 rounded-r-lg cursor-pointer disabled:cursor-not-allowed disabled:opacity-50 prize-option bg-slate-500/50"
        :aria-label="t('tooltip.addActivity')"
        :disabled="addDisabled"
        @click="addTemporaryPrize"
      >
        <svg-icon name="add" class="w-full h-full" />
      </button>
    </div>
  </div>
</template>

<style scoped>

</style>
