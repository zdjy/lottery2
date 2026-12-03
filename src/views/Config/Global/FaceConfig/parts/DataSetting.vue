<script setup lang='ts'>
import { ref } from 'vue'
import { useI18n } from 'vue-i18n'
import { serverMode } from '@/api/lottery'
import UploadJsonModal from '../components/UploadDialog.vue'

interface Props {
    resetData: () => void
    exportInterfaceConfig: () => void
    importInterfaceConfig: (data: unknown) => boolean
}

defineProps<Props>()

const { t } = useI18n()
const resetDataDialogRef = ref()
const uploadVisible = ref(false)
</script>

<template>
  <fieldset class="p-4 border text-setting fieldset bg-base-200 border-base-300 rounded-box w-xs pb-10">
    <legend class="fieldset-legend">
      {{ t('table.dataSetting') }}
    </legend>
    <dialog id="my_modal_1" ref="resetDataDialogRef" class="border-none modal">
      <div class="modal-box">
        <h3 class="text-lg font-bold">
          {{ t('dialog.titleTip') }}
        </h3>
        <p class="py-4">
          {{ serverMode ? '重置本机界面和素材配置？活动名单、奖项及中奖记录保存在服务端。' : t('dialog.dialogResetAllData') }}
        </p>
        <div class="modal-action">
          <form method="dialog" class="flex gap-3">
            <!-- if there is a button in form, it will close the modal -->
            <button class="btn" @click="resetDataDialogRef.close()">
              {{ t(`button.cancel`) }}
            </button>
            <button class="btn" @click="resetData">
              {{ t('button.confirm') }}
            </button>
          </form>
        </div>
      </div>
    </dialog>
    <UploadJsonModal v-model:visible="uploadVisible" :import-interface-config="importInterfaceConfig" />
    <label class="flex flex-row items-center form-control">
      <div class="">
        <div class="label flex flex-col justify-start items-start">
          <span class="label-text text-left">{{ serverMode ? '本机数据' : t('table.resetAllData') }}</span>
          <div class="help">
            <button class="btn btn-sm btn-primary" @click="resetDataDialogRef.showModal()">
              {{ serverMode ? '重置本机配置' : t('button.resetAllData') }}
            </button>
          </div>
        </div>
      </div>
    </label>
    <!-- 配置文件导入/导出 -->
    <label class="flex flex-row items-center form-control">
      <div class="">
        <div class="label flex flex-col justify-start items-start">
          <span class="label-text text-left">{{ t('table.exportInterfaceConfig') }}</span>
          <span class="text-xs text-left text-base-content/50">{{ t('tooltip.exportInterfaceConfig') }}</span>
          <div class="help">
            <button class="btn btn-sm btn-primary" @click="exportInterfaceConfig">
              {{ t('button.exportSetting') }}
            </button>
          </div>
        </div>
      </div>
    </label>
    <label class="flex flex-row items-center form-control">
      <div class="">
        <div class="label flex flex-col justify-start items-start">
          <span class="label-text text-left">{{ t('table.importInterfaceConfig') }}</span>
          <span class="text-xs text-left text-base-content/50">{{ t('tooltip.importInterfaceConfig') }}</span>
          <div class="help">
            <button class="btn btn-sm btn-primary" @click="uploadVisible = true">
              {{ t('button.importSetting') }}
            </button>
          </div>
        </div>
      </div>
    </label>
  </fieldset>
</template>

<style scoped>

</style>
