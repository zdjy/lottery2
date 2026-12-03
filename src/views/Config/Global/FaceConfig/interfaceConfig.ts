import type { IImage } from '@/types/storeType'
import { daisyuiThemes, defaultEnterLotteryButtonColor } from '@/constant/theme'
import { languageList } from '@/locales/i18n'

/**
 * 《全局配置 - 界面设置》的配置文件（导出/导入）
 *
 * 只包含界面设置项，不包含音乐列表与图片列表：
 * 素材保存在 localforage 中，属于独立的素材管理页面，界面设置里只保留背景图的引用。
 */

/** 配置文件标识，用来拒绝导入其它来源的 JSON */
export const INTERFACE_CONFIG_TYPE = 'lucky-draw-interface-config'
/** 配置文件的格式版本，导入时拒绝高于当前版本的文件 */
export const INTERFACE_CONFIG_VERSION = 1

/** 界面设置里的主题相关配置（与 store.globalConfig.theme 字段保持一致） */
export interface InterfaceThemeConfig {
    name: string
    detail: Record<string, unknown>
    enterLotteryButtonColor: string
    cardColor: string
    luckyCardColor: string
    textColor: string
    backgroundColor: string
    background: Partial<IImage>
    cardWidth: number
    cardHeight: number
    textSize: number
    patternColor: string
    patternList: number[]
    font: string
    titleFont: string
    titleFontSyncGlobal: boolean
}

/** 界面设置配置数据（与 store.globalConfig 中的界面设置字段保持一致） */
export interface InterfaceConfigData {
    rowCount: number
    // 与 store 中的字段名保持一致（历史拼写）
    isSHowPrizeList: boolean
    isShowAvatar: boolean
    topTitle: string
    language: string
    definiteTime: number | null
    winMusic: boolean
    theme: InterfaceThemeConfig
}

/** 导出的配置文件结构 */
export interface InterfaceConfigFile {
    type: typeof INTERFACE_CONFIG_TYPE
    version: number
    exportedAt: string
    data: InterfaceConfigData
}

/** 导入结果：data 为合并后的完整界面设置，warnings 为需要提示用户的 i18n key */
export interface InterfaceConfigImportResult {
    data: InterfaceConfigData
    warnings: string[]
}

/** 配置文件非法时抛出，消息为 i18n key 后缀（invalidConfigFile / unsupportedConfigVersion） */
export class InterfaceConfigError extends Error {
    constructor(reason: string) {
        super(reason)
        this.name = 'InterfaceConfigError'
    }
}

const HEX_COLOR = /^#(?:[\da-f]{3}|[\da-f]{6}|[\da-f]{8})$/i
/** 抽奖按钮颜色在界面上不开放透明度，只接受 6 位 hex（与 store 的校验保持一致） */
const OPAQUE_HEX_COLOR = /^#[\da-f]{6}$/i
const LANGUAGE_KEYS = languageList.map(item => item.key)
const MAX_TITLE_LENGTH = 200
const MAX_PATTERN_INDEX = 1000
/** 旧版“导出全部数据”会把整个 globalConfig 写进文件，这里一并兼容 */
const KNOWN_KEYS = [
    'rowCount',
    'isSHowPrizeList',
    'isShowPrizeList',
    'isShowAvatar',
    'topTitle',
    'language',
    'definiteTime',
    'winMusic',
    'theme',
    'musicList',
    'imageList',
]

const EMPTY_INTERFACE_CONFIG: InterfaceConfigData = {
    rowCount: 17,
    isSHowPrizeList: true,
    isShowAvatar: false,
    topTitle: '',
    language: 'zhCn',
    definiteTime: null,
    winMusic: false,
    theme: {
        name: 'dracula',
        detail: { primary: '#0f5fd3' },
        enterLotteryButtonColor: defaultEnterLotteryButtonColor,
        cardColor: '#ff79c6',
        luckyCardColor: '#ECB1AC',
        textColor: '#00000000',
        backgroundColor: '#000000',
        background: {},
        cardWidth: 140,
        cardHeight: 200,
        textSize: 30,
        patternColor: '#1b66c9',
        patternList: [],
        font: '微软雅黑',
        titleFont: '微软雅黑',
        titleFontSyncGlobal: true,
    },
}

function isRecord(value: unknown): value is Record<string, unknown> {
    return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function pickString(value: unknown, fallback: string, maxLength = MAX_TITLE_LENGTH): string {
    if (typeof value !== 'string') {
        return fallback
    }
    const text = value.trim()
    if (!text) {
        return fallback
    }

    return text.length > maxLength ? text.slice(0, maxLength) : text
}

function pickBoolean(value: unknown, fallback: boolean): boolean {
    return typeof value === 'boolean' ? value : fallback
}

function pickNumber(
    value: unknown,
    fallback: number,
    min: number,
    max: number,
    integer = true,
): number {
    const num = typeof value === 'string' && value.trim() !== '' ? Number(value) : value
    if (typeof num !== 'number' || !Number.isFinite(num)) {
        return fallback
    }
    const clamped = Math.min(max, Math.max(min, num))

    return integer ? Math.round(clamped) : clamped
}

function pickColor(value: unknown, fallback: string): string {
    if (typeof value !== 'string') {
        return fallback
    }
    const color = value.trim()

    return HEX_COLOR.test(color) ? color.toLowerCase() : fallback
}

function pickOpaqueColor(value: unknown, fallback: string): string {
    if (typeof value !== 'string') {
        return fallback
    }
    const color = value.trim()

    return OPAQUE_HEX_COLOR.test(color) ? color.toLowerCase() : fallback
}

/** 语言必须是已有语言包，避免导入后界面文案全部丢失 */
function pickLanguage(value: unknown, fallback: string): string {
    return typeof value === 'string' && LANGUAGE_KEYS.includes(value) ? value : fallback
}

/** 主题名必须是 daisyui 内置主题 */
function pickThemeName(value: unknown, fallback: string): string {
    return typeof value === 'string' && daisyuiThemes.includes(value) ? value : fallback
}

/** 字体名会拼进 CSS 变量，去掉可能破坏样式声明的字符 */
function pickFontName(value: unknown, fallback: string): string {
    if (typeof value !== 'string') {
        return fallback
    }
    const font = value.replace(/["'\\;<>{}]/g, '').trim().slice(0, 64)

    return font || fallback
}

function pickDefiniteTime(value: unknown, fallback: number | null): number | null {
    if (value === null) {
        return null
    }
    const num = typeof value === 'string' && value.trim() !== '' ? Number(value) : value
    if (typeof num !== 'number' || !Number.isFinite(num)) {
        return fallback
    }

    return Math.min(86_400, Math.max(1, Math.round(num)))
}

function pickPatternList(value: unknown, fallback: number[]): number[] {
    if (!Array.isArray(value)) {
        return [...fallback]
    }
    const list: number[] = []
    for (const item of value) {
        const num = typeof item === 'number' ? item : Number(item)
        if (Number.isInteger(num) && num >= 1 && num <= MAX_PATTERN_INDEX && !list.includes(num)) {
            list.push(num)
        }
    }

    return list
}

/**
 * 背景图只保留引用：当前图片库里有这张图才能还原，否则视为失效。
 * 返回 missing=true 表示文件里记录的图片在本机不存在（素材不随配置文件传递）。
 */
function pickBackground(
    value: unknown,
    fallback: Partial<IImage>,
    imageList: IImage[],
): { background: Partial<IImage>, missing: boolean } {
    if (!isRecord(value)) {
        return { background: { ...fallback }, missing: false }
    }
    const id = typeof value.id === 'string' ? value.id.trim() : ''
    const name = typeof value.name === 'string' ? value.name : ''
    const url = typeof value.url === 'string' ? value.url : ''
    if (!id && !url) {
        return { background: {}, missing: false }
    }
    const localImage = id ? imageList.find(item => item.id === id) : undefined
    if (localImage) {
        return {
            background: { id: localImage.id, name: localImage.name, url: localImage.url },
            missing: false,
        }
    }
    // 外链 / base64 背景图可以直接沿用
    if (url && url !== 'Storage' && !url.startsWith('blob:')) {
        return { background: { id, name, url }, missing: false }
    }

    return { background: {}, missing: true }
}

function normalizeTheme(raw: unknown, fallback: InterfaceThemeConfig, imageList: IImage[]) {
    const theme = isRecord(raw) ? raw : {}
    const { background, missing } = pickBackground(theme.background, fallback.background, imageList)

    const data: InterfaceThemeConfig = {
        name: pickThemeName(theme.name, fallback.name),
        detail: isRecord(theme.detail) ? { ...theme.detail } : { ...fallback.detail },
        enterLotteryButtonColor: pickOpaqueColor(theme.enterLotteryButtonColor, fallback.enterLotteryButtonColor),
        cardColor: pickColor(theme.cardColor, fallback.cardColor),
        luckyCardColor: pickColor(theme.luckyCardColor, fallback.luckyCardColor),
        textColor: pickColor(theme.textColor, fallback.textColor),
        backgroundColor: pickColor(theme.backgroundColor, fallback.backgroundColor),
        background,
        cardWidth: pickNumber(theme.cardWidth, fallback.cardWidth, 20, 1000),
        cardHeight: pickNumber(theme.cardHeight, fallback.cardHeight, 20, 1000),
        textSize: pickNumber(theme.textSize, fallback.textSize, 8, 200),
        patternColor: pickColor(theme.patternColor, fallback.patternColor),
        patternList: pickPatternList(theme.patternList, fallback.patternList),
        font: pickFontName(theme.font, fallback.font),
        titleFont: pickFontName(theme.titleFont, fallback.titleFont),
        titleFontSyncGlobal: pickBoolean(theme.titleFontSyncGlobal, fallback.titleFontSyncGlobal),
    }

    return { data, missing }
}

/**
 * 把任意来源的数据规整成合法的界面设置：
 * 缺失或非法字段一律回退到 fallback（导入时传入当前设置，即“只覆盖文件里给出的有效项”）。
 */
export function normalizeInterfaceConfig(
    raw: unknown,
    fallback: InterfaceConfigData,
    imageList: IImage[] = [],
): InterfaceConfigImportResult {
    const source = isRecord(raw) ? raw : {}
    const warnings: string[] = []
    const { data: theme, missing } = normalizeTheme(source.theme, fallback.theme, imageList)
    if (missing) {
        warnings.push('error.configBackgroundMissing')
    }

    const data: InterfaceConfigData = {
        rowCount: pickNumber(source.rowCount, fallback.rowCount, 1, 100),
        isSHowPrizeList: pickBoolean(
            source.isSHowPrizeList ?? source.isShowPrizeList,
            fallback.isSHowPrizeList,
        ),
        isShowAvatar: pickBoolean(source.isShowAvatar, fallback.isShowAvatar),
        topTitle: pickString(source.topTitle, fallback.topTitle),
        language: pickLanguage(source.language, fallback.language),
        definiteTime: pickDefiniteTime(source.definiteTime, fallback.definiteTime),
        winMusic: pickBoolean(source.winMusic, fallback.winMusic),
        theme,
    }

    return { data, warnings }
}

/** 生成导出用的配置文件内容 */
export function createInterfaceConfigFile(
    config: unknown,
    imageList: IImage[] = [],
): InterfaceConfigFile {
    const { data } = normalizeInterfaceConfig(config, EMPTY_INTERFACE_CONFIG, imageList)

    return {
        type: INTERFACE_CONFIG_TYPE,
        version: INTERFACE_CONFIG_VERSION,
        exportedAt: new Date().toISOString(),
        data,
    }
}

/**
 * 解析导入的文件内容。
 * 支持带包装的配置文件，也兼容旧版“导出全部数据”导出的裸 globalConfig。
 */
export function parseInterfaceConfigFile(
    raw: unknown,
    fallback: InterfaceConfigData,
    imageList: IImage[] = [],
): InterfaceConfigImportResult {
    if (!isRecord(raw)) {
        throw new InterfaceConfigError('invalidConfigFile')
    }

    let payload: Record<string, unknown> = raw
    const isWrapped = raw.type !== undefined || isRecord(raw.data)
    if (isWrapped) {
        if (raw.type !== undefined && raw.type !== INTERFACE_CONFIG_TYPE) {
            throw new InterfaceConfigError('invalidConfigFile')
        }
        if (typeof raw.version === 'number' && raw.version > INTERFACE_CONFIG_VERSION) {
            throw new InterfaceConfigError('unsupportedConfigVersion')
        }
        if (!isRecord(raw.data)) {
            throw new InterfaceConfigError('invalidConfigFile')
        }
        payload = raw.data
    }

    if (!KNOWN_KEYS.some(key => key in payload)) {
        throw new InterfaceConfigError('invalidConfigFile')
    }

    return normalizeInterfaceConfig(payload, fallback, imageList)
}
