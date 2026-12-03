<script setup lang='ts'>
import type { IImage } from '@/types/storeType'
import { computed, reactive } from 'vue'
import { useI18n } from 'vue-i18n'
import { useRouter } from 'vue-router'
import { daisyuiThemes, defaultEnterLotteryButtonColor } from '@/constant/theme'
import ColorField from '../components/ColorField.vue'

interface Props {
    imageList: Array<IImage>
}
const props = defineProps<Props>()
const themeList = reactive(daisyuiThemes)
const router = useRouter()
const { t } = useI18n()

const themeValue = defineModel<string>('themeValue')
const backgroundImageValue = defineModel<Partial<IImage>>('backgroundImageValue')
const backgroundColorValue = defineModel<string>('backgroundColorValue')
const enterLotteryButtonColorValue = defineModel<string>('enterLotteryButtonColorValue', { required: true })
const cardColorValue = defineModel<string>('cardColorValue')
const luckyCardColorValue = defineModel<string>('luckyCardColorValue')
const textColorValue = defineModel<string>('textColorValue')
const patternColorValue = defineModel<string>('patternColorValue')

const isDefaultButtonColor = computed(() => enterLotteryButtonColorValue.value === defaultEnterLotteryButtonColor)

/** 背景图下拉：首项为“无背景图”，按 id 读写以保证切换语言后仍能正确回显 */
const backgroundImageId = computed({
    get: () => backgroundImageValue.value?.id ?? '',
    set: (id: string) => {
        backgroundImageValue.value = id
            ? props.imageList.find(item => item.id === id)
            : { id: '', name: '', url: '' }
    },
})

function goToImages() {
    router.push('image')
}
</script>

<template>
  <fieldset class="p-4 pb-6 border text-setting fieldset bg-base-200 border-base-300 rounded-box w-xs">
    <legend class="fieldset-legend">
      {{ t('table.themeSetting') }}
    </legend>

    <!-- 主题 -->
    <label class="w-full form-control">
      <span class="mb-1.5 label-text">{{ t('table.theme') }}</span>
      <select v-model="themeValue" data-choose-theme class="w-full select select-bordered">
        <option disabled value="">
          {{ t('table.theme') }}
        </option>
        <option v-for="item in themeList" :key="item" :value="item">
          {{ item }}
        </option>
      </select>
    </label>

    <div class="my-1 divider opacity-40" />

    <!-- 背景图片 -->
    <div class="w-full form-control">
      <label class="mb-1.5 label-text" for="background-image-select">{{ t('table.backgroundImage') }}</label>
      <select id="background-image-select" v-model="backgroundImageId" class="w-full truncate select select-bordered">
        <option value="">
          {{ t('table.noBackground') }}
        </option>
        <option v-for="item in imageList" :key="item.id" :value="item.id" :title="item.name" class="truncate">
          {{ item.name }}
        </option>
      </select>
      <span class="mt-1.5 text-xs text-base-content/50">
        {{ t('tooltip.pleaseGoto') }}
        <a class="link link-primary" role="link" tabindex="0" @click="goToImages" @keydown.enter="goToImages">
          {{ t('sidebar.imagesManagement') }}
        </a>
        {{ t('tooltip.uploadImage') }}
      </span>
    </div>

    <ColorField v-model="backgroundColorValue" :label="t('table.backgroundColor')" />

    <div class="my-1 divider opacity-40" />

    <!-- 颜色 -->
    <div class="flex flex-col w-full gap-3">
      <ColorField
        v-model="enterLotteryButtonColorValue"
        :label="t('table.lotteryActionButtonColor')"
        disable-alpha
      >
        <template #action>
          <button
            type="button"
            class="grid size-5 place-items-center rounded-full text-base-content/45 transition hover:bg-base-content/10 hover:text-base-content disabled:pointer-events-none disabled:opacity-30"
            :disabled="isDefaultButtonColor"
            :title="t('button.resetDefault')"
            :aria-label="t('button.resetDefault')"
            @click="enterLotteryButtonColorValue = defaultEnterLotteryButtonColor"
          >
            <svg
              class="size-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"
              stroke-linecap="round" stroke-linejoin="round"
            >
              <path d="M3 12a9 9 0 1 0 3-6.7L3 8" />
              <path d="M3 3v5h5" />
            </svg>
          </button>
        </template>
      </ColorField>
      <ColorField v-model="cardColorValue" :label="t('table.cardColor')" />
      <ColorField v-model="luckyCardColorValue" :label="t('table.winnerColor')" />
      <ColorField
        v-model="textColorValue"
        :label="t('table.textColor')"
        :tip="t('tooltip.textColorOverride')"
      />
      <ColorField v-model="patternColorValue" :label="t('table.highlightColor')" />
    </div>
  </fieldset>
</template>

<style scoped></style>
