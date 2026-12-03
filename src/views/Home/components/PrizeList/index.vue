<script setup lang='ts'>
import { ref, toRef, watch } from 'vue'
import CurrentPrizeCard from './parts/CurrentPrizeCard.vue'
import OfficialPrizeList from './parts/OfficialPrizeList/index.vue'
import OperationButton from './parts/OperationButton.vue'
import TemporaryDialog from './parts/TemporaryDialog.vue'
import TemporaryList from './parts/TemporaryList.vue'
import { usePrizeList } from './usePrizeList'

const props = defineProps<{
    canSelectPrize: boolean
}>()

const temporaryPrizeRef = ref()
const {
    temporaryPrize,
    changePersonCount,
    choosePrize,
    selectPrize,
    saving,
    localImageList,
    addTemporaryPrize,
    submitTemporaryPrize,
    submitData,
    deleteTemporaryPrize,
    prizeShow,
    currentPrize,
    localPrizeList,
    isMobile,
    selectedPrize,
} = usePrizeList(temporaryPrizeRef, toRef(props, 'canSelectPrize'))

watch(() => currentPrize.value.id, (id) => {
    if (!id)
        prizeShow.value = true
}, { immediate: true })
</script>

<template>
  <div class="flex h-2/3 items-center overflow-hidden">
    <TemporaryDialog
      ref="temporaryPrizeRef"
      v-model:temporary-prize="temporaryPrize"
      v-model:selected-prize="selectedPrize"
      :change-person-count="changePersonCount"
      :select-prize="selectPrize"
      :local-image-list="localImageList"
      :add-temporary-prize="addTemporaryPrize"
      :submit-temporary-prize="submitTemporaryPrize"
      :submit-data="submitData"
    />
    <div class="h-full">
      <TemporaryList
        v-if="temporaryPrize.isShow"
        :temporary-prize="temporaryPrize"
        :add-temporary-prize="addTemporaryPrize"
        :delete-temporary-prize="deleteTemporaryPrize"
      />
      <template v-else>
        <CurrentPrizeCard v-if="currentPrize.id && !prizeShow" :current-prize="currentPrize" />
        <div class="flex items-center h-full prize-wrapper" :class="prizeShow ? 'prize-expanded' : 'prize-collapsed'">
          <OfficialPrizeList
            v-model:prize-show="prizeShow"
            :temporary-prize-show="temporaryPrize.isShow"
            :local-prize-list="localPrizeList"
            :current-prize="currentPrize"
            :is-mobile="isMobile"
            :selection-locked="!canSelectPrize || saving"
            @choose-prize="choosePrize"
          />
          <OperationButton v-model:prize-show="prizeShow" :add-temporary-prize="addTemporaryPrize" :add-disabled="!canSelectPrize || saving" />
        </div>
      </template>
    </div>
  </div>
</template>

<style lang='scss' scoped>
@use "./index.scss";
</style>
