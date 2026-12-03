<script setup lang='ts'>
import { ColorPicker } from 'vue3-colorpicker'
import 'vue3-colorpicker/style.css'

interface Props {
    label: string
    /** 说明文案，传入后在标签后显示一个 ? 图标 */
    tip?: string
    /** 关闭透明度，仅输出 6 位 hex */
    disableAlpha?: boolean
}
defineProps<Props>()

const color = defineModel<string>()

function formatColor(value?: string) {
    if (!value) {
        return '—'
    }
    const hex = value.trim()
    if (/^#[\da-f]{8}$/i.test(hex) && hex.slice(-2) === '00') {
        return 'transparent'
    }
    return hex.toUpperCase()
}
</script>

<template>
  <div class="color-field flex items-center justify-between gap-3">
    <div class="flex min-w-0 items-center gap-1.5">
      <span class="text-sm leading-tight text-base-content/70">{{ label }}</span>
      <div v-if="tip" class="tooltip tooltip-right before:max-w-56" :data-tip="tip">
        <span
          class="grid size-4 shrink-0 cursor-help place-items-center rounded-full border border-base-content/30 text-[10px] leading-none text-base-content/50"
        >?</span>
      </div>
    </div>
    <div class="flex shrink-0 items-center gap-2">
      <span class="min-w-[76px] text-right font-mono text-[11px] whitespace-nowrap text-base-content/55">{{ formatColor(color) }}</span>
      <ColorPicker v-model:pure-color="color" format="hex" :disable-alpha="disableAlpha" />
      <span class="grid size-5 shrink-0 place-items-center">
        <slot name="action" />
      </span>
    </div>
  </div>
</template>

<style scoped>
.color-field :deep(.vc-color-wrap) {
    width: 44px;
    height: 26px;
    margin-right: 0;
    border-radius: 6px;
    box-shadow: inset 0 0 0 1px color-mix(in oklch, currentColor 25%, transparent);
    transition: transform 0.15s ease;
}

.color-field :deep(.vc-color-wrap:hover) {
    transform: scale(1.05);
}
</style>
