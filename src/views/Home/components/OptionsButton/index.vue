<script setup lang='ts'>
import { computed, ref, toRefs } from 'vue'
import { useI18n } from 'vue-i18n'
import Dialog from '@/components/Dialog/index.vue'
import { hexToRgba } from '@/utils/color'
import { LotteryStatus } from '@/views/Home/type'

interface Props {
    currentStatus: LotteryStatus
    tableData: any[]
    enterLottery: () => void
    buttonColor: string
    startLottery: () => void
    stopLottery: () => void
    continueLottery: () => void
    quitLottery: () => void
}
const props = defineProps<Props>()

const { currentStatus, tableData, enterLottery, startLottery, stopLottery, continueLottery, quitLottery } = toRefs(props)
const { t } = useI18n()

function getHexLuminance(hex: string) {
    const { r, g, b } = hexToRgba(hex)
    function linear(channel: number) {
        const srgb = channel / 255
        return srgb <= 0.04045 ? srgb / 12.92 : ((srgb + 0.055) / 1.055) ** 2.4
    }
    return 0.2126 * linear(r) + 0.7152 * linear(g) + 0.0722 * linear(b)
}

const buttonStyle = computed(() => {
    const background = props.buttonColor
    const luminance = getHexLuminance(background)
    const darkText = '#2b1c0e'
    const brownContrast = (luminance + 0.05) / (getHexLuminance(darkText) + 0.05)
    const text = brownContrast >= 4.5 ? darkText : luminance >= 0.179 ? '#000000' : '#ffffff'
    return {
        '--lottery-button-bg': background,
        '--lottery-button-text': text,
        '--lottery-button-hover-tint': text === '#ffffff' ? '#000000' : '#ffffff',
    }
})

const quitDialogVisible = ref(false)
const quitDialogRef = ref()

function showQuitConfirm() {
    quitDialogVisible.value = true
    quitDialogRef.value?.showDialog()
}

function confirmQuit() {
    quitLottery.value()
}
</script>

<template>
  <div id="menu" :style="buttonStyle">
    <button
      v-if="currentStatus === LotteryStatus.init && tableData.length > 0"
      type="button"
      class="lottery-action"
      @click="enterLottery"
    >
      {{ t('button.enterLottery') }}
    </button>

    <button v-if="currentStatus === LotteryStatus.ready" type="button" class="lottery-action" @click="startLottery">
      {{ t('button.start') }}
    </button>

    <button v-if="currentStatus === LotteryStatus.running" type="button" class="lottery-action" @click="stopLottery">
      {{ t('button.selectLucky') }}
    </button>

    <div v-if="currentStatus === LotteryStatus.end" class="flex flex-wrap justify-center gap-3 px-2">
      <button type="button" class="lottery-action" @click="continueLottery">
        {{ t('button.continue') }}
      </button>
      <button type="button" class="lottery-action" @click="showQuitConfirm">
        {{ t('button.cancel') }}
      </button>
    </div>

    <Dialog
      ref="quitDialogRef"
      v-model:visible="quitDialogVisible"
      :title="t('dialog.titleTip')"
      :desc="t('dialog.dialogQuitLottery')"
      :submit-func="confirmQuit"
    />
  </div>
</template>

<style scoped lang="scss">
@use './index.scss'
</style>
