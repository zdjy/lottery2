import type { InterfaceConfigData } from './interfaceConfig'
import { storeToRefs } from 'pinia'
import { computed, onMounted, ref, watch } from 'vue'
import { useToast } from 'vue-toast-notification'
import { z as zod } from 'zod'
import { serverMode } from '@/api/lottery'
import i18n, { languageList } from '@/locales/i18n'
import useStore from '@/store'
import { themeChange } from '@/utils'
import { downloadJsonFile } from '@/utils/file'
import { clearAllDbStore } from '@/utils/localforage'
import {
    createInterfaceConfigFile,
    InterfaceConfigError,
    parseInterfaceConfigFile,
} from './interfaceConfig'

export function useViewModel() {
    type ValidatePayload = zod.infer<typeof schema>
    const toast = useToast()
    const globalConfig = useStore().globalConfig
    const personConfig = useStore().personConfig
    const prizeConfig = useStore().prizeConfig
    const {
        getGlobalConfig: globalConfigData,
        getTopTitle: topTitle,
        getTheme: localTheme,
        getPatterColor: patternColor,
        getPatternList: patternList,
        getCardColor: cardColor,
        getLuckyColor: luckyCardColor,
        getTextColor: textColor,
        getCardSize: cardSize,
        getTextSize: textSize,
        getRowCount: rowCount,
        getIsShowPrizeList: isShowPrizeList,
        getLanguage: userLanguage,
        getBackground: backgroundImage,
        getBackgroundColor: backgroundColor,
        getFont: currentFont,
        getTitleFont: currentTitleFont,
        getTitleFontSyncGlobal: titleFontSyncGlobal,
        getImageList: imageList,
        getIsShowAvatar: isShowAvatar,
        getDefiniteTime: definiteTime,
        getWinMusic: isWinMusic,
    } = storeToRefs(globalConfig)
    const { getAlreadyPersonList: alreadyPersonList, getNotPersonList: notPersonList } = storeToRefs(personConfig)

    const isRowCountChange = ref(0) // 0未改变，1改变,2加载中
    const themeValue = ref(localTheme.value.name)
    const topTitleValue = ref(structuredClone(topTitle.value))
    const cardColorValue = ref(structuredClone(cardColor.value))
    const luckyCardColorValue = ref(structuredClone(luckyCardColor.value))
    const textColorValue = ref(structuredClone(textColor.value))
    const cardSizeValue = ref(structuredClone(cardSize.value))
    const textSizeValue = ref(structuredClone(textSize.value))
    const rowCountValue = ref(structuredClone(rowCount.value))
    const languageValue = ref(structuredClone(userLanguage.value))
    const isShowPrizeListValue = ref(structuredClone(isShowPrizeList.value))
    const isShowAvatarValue = ref(structuredClone(isShowAvatar.value))
    const patternColorValue = ref(structuredClone(patternColor.value))
    const backgroundImageValue = ref(backgroundImage.value)
    const backgroundColorValue = ref(structuredClone(backgroundColor.value))
    const enterLotteryButtonColorValue = computed({
        get: () => globalConfig.getEnterLotteryButtonColor,
        set: color => globalConfig.setEnterLotteryButtonColor(color),
    })
    const currentFontValue = ref(structuredClone(currentFont.value))
    const currentTitleFontValue = ref(structuredClone(currentTitleFont.value))
    const titleFontSyncGlobalValue = ref(structuredClone(titleFontSyncGlobal.value))
    const definiteTimeValue = ref(structuredClone(definiteTime.value))
    const isWinMusicValue = ref(structuredClone(isWinMusic.value))
    const formData = ref({
        rowCount: rowCountValue,
    })
    const formErr = ref({
        rowCount: '',
    })
    const schema = zod.object({
        rowCount: zod.number({
            error: i18n.global.t('error.require'),
            // required_error: i18n.global.t('error.require'),
            // invalid_type_error: i18n.global.t('error.requireNumber'),
        })
            .min(1, i18n.global.t('error.minNumber1'))
            .max(100, i18n.global.t('error.maxNumber100')),
        // 格式化

    })
    const payload: ValidatePayload = {
        rowCount: formData.value.rowCount,
    }
    function parseSchema(props: ValidatePayload) {
        return schema.parseAsync(props)
    }

    function resetPersonLayout() {
        if (serverMode) {
            isRowCountChange.value = 0
            return
        }
        isRowCountChange.value = 2
        setTimeout(() => {
            const alreadyLen = alreadyPersonList.value.length
            const notLen = notPersonList.value.length
            if (alreadyLen <= 0 && notLen <= 0) {
                return
            }
            const allPersonList = alreadyPersonList.value.concat(notPersonList.value)
            const newAlreadyPersonList = allPersonList.slice(0, alreadyLen)
            const newNotPersonList = allPersonList.slice(alreadyLen, notLen + alreadyLen)
            personConfig.deleteAllPerson()
            personConfig.addNotPersonList(newNotPersonList)
            personConfig.addAlreadyPersonList(newAlreadyPersonList, null)

            isRowCountChange.value = 0
        }, 1000)
    }

    function clearPattern() {
        globalConfig.setPatternList([] as number[])
    }
    function resetPattern() {
        globalConfig.resetPatternList()
    }

    function resetData() {
        globalConfig.reset()
        if (!serverMode) {
            personConfig.reset()
            prizeConfig.resetDefault()
        }
        //   删除所有indexDb
        clearAllDbStore()
        // 刷新页面
        window.location.reload()
    }

    /** 当前界面设置（用于导入时逐项合并，以及导出时规整数据） */
    function currentInterfaceConfig(): InterfaceConfigData {
        return createInterfaceConfigFile(globalConfigData.value, imageList.value).data
    }

    /** 把界面设置写回页面上的表单，watcher 会同步到 store 并立即生效 */
    function applyInterfaceConfig(data: InterfaceConfigData) {
        themeValue.value = data.theme.name
        backgroundImageValue.value = { ...data.theme.background }
        backgroundColorValue.value = data.theme.backgroundColor
        enterLotteryButtonColorValue.value = data.theme.enterLotteryButtonColor
        cardColorValue.value = data.theme.cardColor
        luckyCardColorValue.value = data.theme.luckyCardColor
        textColorValue.value = data.theme.textColor
        patternColorValue.value = data.theme.patternColor
        globalConfig.setPatternList(data.theme.patternList)
        topTitleValue.value = data.topTitle
        languageValue.value = data.language
        textSizeValue.value = data.theme.textSize
        currentFontValue.value = data.theme.font
        currentTitleFontValue.value = data.theme.titleFont
        titleFontSyncGlobalValue.value = data.theme.titleFontSyncGlobal
        formData.value.rowCount = data.rowCount
        cardSizeValue.value = { width: data.theme.cardWidth, height: data.theme.cardHeight }
        isShowPrizeListValue.value = data.isSHowPrizeList
        isShowAvatarValue.value = data.isShowAvatar
        definiteTimeValue.value = data.definiteTime
        isWinMusicValue.value = data.winMusic
    }

    /** 导出界面设置配置文件（不含音乐、图片素材） */
    function exportInterfaceConfig() {
        try {
            const file = createInterfaceConfigFile(globalConfigData.value, imageList.value)
            downloadJsonFile(file, i18n.global.t('button.interfaceConfigFileName'))
            toast.open({
                message: i18n.global.t('error.exportSuccess'),
                type: 'success',
                position: 'top-right',
            })
        }
        catch (error) {
            console.error(error)
            toast.open({
                message: i18n.global.t('error.exportFail'),
                type: 'error',
                position: 'top-right',
            })
        }
    }

    /** 导入界面设置配置文件，只覆盖界面设置项，音乐与图片列表保持不变 */
    function importInterfaceConfig(raw: unknown) {
        try {
            const { data, warnings } = parseInterfaceConfigFile(
                raw,
                currentInterfaceConfig(),
                imageList.value,
            )
            applyInterfaceConfig(data)
            toast.open({
                message: i18n.global.t('error.importSuccess'),
                type: 'success',
                position: 'top-right',
            })
            for (const key of warnings) {
                toast.open({
                    message: i18n.global.t(key),
                    type: 'warning',
                    position: 'top-right',
                })
            }

            return true
        }
        catch (error) {
            console.error(error)
            const key = error instanceof InterfaceConfigError ? `error.${error.message}` : 'error.importFail'
            toast.open({
                message: i18n.global.t(key),
                type: 'error',
                position: 'top-right',
            })

            return false
        }
    }

    watch(() => formData.value.rowCount, () => {
        payload.rowCount = formData.value.rowCount
        parseSchema(payload).then((res) => {
            if (res.rowCount) {
                isRowCountChange.value = 1
                globalConfig.setRowCount(res.rowCount)
            }
        }).catch((err) => {
            formErr.value.rowCount = err.issues[0].message
        })
    })

    watch(topTitleValue, (val) => {
        globalConfig.setTopTitle(val)
    })
    watch(themeValue, (val: any) => {
        globalConfig.setTheme({ name: val })
        themeChange(val)
    }, { deep: true })

    watch(cardColorValue, (val: string) => {
        globalConfig.setCardColor(val)
    }, { deep: true })
    watch(luckyCardColorValue, (val: string) => {
        globalConfig.setLuckyCardColor(val)
    }, { deep: true })
    watch(patternColorValue, (val: string) => {
        globalConfig.setPatterColor(val)
    })
    watch(textColorValue, (val: string) => {
        globalConfig.setTextColor(val)
    }, { deep: true })

    watch(cardSizeValue, (val: { width: number, height: number }) => {
        globalConfig.setCardSize(val)
    }, { deep: true })

    watch(isShowPrizeListValue, () => {
        globalConfig.setIsShowPrizeList(isShowPrizeListValue.value)
    })
    watch(backgroundImageValue, (val) => {
        globalConfig.setBackground(val)
    })
    watch(backgroundColorValue, (val: string) => {
        globalConfig.setBackgroundColor(val)
    })
    watch(currentFontValue, (val) => {
        globalConfig.setFont(val)
        document.documentElement.style.setProperty('--app-font-family', `"${val}", -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif`)
    })
    watch(currentTitleFontValue, (val) => {
        globalConfig.setTitleFont(val)
    })
    watch(titleFontSyncGlobalValue, (val) => {
        globalConfig.setTitleFontSyncGlobal(val)
    })
    watch(languageValue, (val: string) => {
        globalConfig.setLanguage(val)
    })
    watch(isShowAvatarValue, () => {
        globalConfig.setIsShowAvatar(isShowAvatarValue.value)
    })
    watch(definiteTimeValue, () => {
        globalConfig.setDefiniteTime(definiteTimeValue.value)
    })
    watch(isWinMusicValue, () => {
        globalConfig.setIsPlayWinMusic(isWinMusicValue.value)
    })
    watch(textSizeValue, (val: number) => {
        globalConfig.setTextSize(val)
    })
    onMounted(() => {
    })
    return {
        resetData,
        topTitleValue,
        languageValue,
        textSizeValue,
        currentFontValue,
        currentTitleFontValue,
        titleFontSyncGlobalValue,
        languageList,
        formErr,
        formData,
        cardSizeValue,
        isShowPrizeListValue,
        isShowAvatarValue,
        resetPersonLayout,
        isRowCountChange,
        themeValue,
        backgroundImageValue,
        backgroundColorValue,
        enterLotteryButtonColorValue,
        cardColorValue,
        luckyCardColorValue,
        textColorValue,
        patternColorValue,
        imageList,
        rowCount,
        cardColor,
        patternColor,
        patternList,
        clearPattern,
        resetPattern,
        exportInterfaceConfig,
        importInterfaceConfig,
        definiteTimeValue,
        isWinMusicValue,
    }
}
