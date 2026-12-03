import { describe, expect, it } from 'vitest'
import {
    createInterfaceConfigFile,
    INTERFACE_CONFIG_TYPE,
    INTERFACE_CONFIG_VERSION,
    InterfaceConfigError,
    parseInterfaceConfigFile,
} from '@/views/Config/Global/FaceConfig/interfaceConfig'

function createConfig() {
    return {
        rowCount: 17,
        isSHowPrizeList: true,
        isShowAvatar: false,
        topTitle: '年会抽奖',
        language: 'zhCn',
        definiteTime: null,
        winMusic: false,
        theme: {
            enterLotteryButtonColor: '#e2b866',
            name: 'dracula',
            detail: { primary: '#0f5fd3' },
            cardColor: '#ff79c6',
            cardWidth: 140,
            cardHeight: 200,
            textColor: '#00000000',
            luckyCardColor: '#ecb1ac',
            textSize: 30,
            patternColor: '#1b66c9',
            patternList: [21, 38],
            background: { id: 'img-1', name: 'bg.png', url: 'Storage' },
            backgroundColor: '#000000',
            font: '微软雅黑',
            titleFont: '微软雅黑',
            titleFontSyncGlobal: true,
        },
        musicList: [{ id: 'music-1', name: 'song.mp3', url: 'Storage' }],
        imageList: [{ id: 'img-1', name: 'bg.png', url: 'Storage' }],
    }
}

function currentConfig() {
    const config = createConfig()

    return createInterfaceConfigFile(config, config.imageList as any).data
}

describe('createInterfaceConfigFile', () => {
    it('只导出界面设置，不包含音乐与图片列表', () => {
        const config = createConfig()
        const file = createInterfaceConfigFile(config, config.imageList as any)

        expect(file.type).toBe(INTERFACE_CONFIG_TYPE)
        expect(file.version).toBe(INTERFACE_CONFIG_VERSION)
        expect(file.data.rowCount).toBe(17)
        expect(file.data.topTitle).toBe('年会抽奖')
        // 背景图引用保留
        expect(file.data.theme.background).toMatchObject({ id: 'img-1' })
        expect(Object.keys(file.data)).not.toContain('musicList')
        expect(Object.keys(file.data)).not.toContain('imageList')
        expect(Object.keys(file.data.theme)).not.toContain('musicList')
    })
})

describe('parseInterfaceConfigFile', () => {
    it('导入时只覆盖文件里给出的有效项，其余保留当前值', () => {
        const fallback = currentConfig()
        const file = {
            type: INTERFACE_CONFIG_TYPE,
            version: INTERFACE_CONFIG_VERSION,
            exportedAt: new Date().toISOString(),
            data: {
                topTitle: '新年抽奖',
                rowCount: 7,
                theme: { name: 'valentine', cardWidth: 200 },
            },
        }

        const { data, warnings } = parseInterfaceConfigFile(file, fallback, createConfig().imageList as any)

        expect(warnings).toEqual([])
        expect(data.topTitle).toBe('新年抽奖')
        expect(data.rowCount).toBe(7)
        expect(data.theme.name).toBe('valentine')
        expect(data.theme.cardWidth).toBe(200)
        // 未出现在文件中的项保持当前设置
        expect(data.theme.cardHeight).toBe(fallback.theme.cardHeight)
        expect(data.theme.cardColor).toBe(fallback.theme.cardColor)
        expect(data.language).toBe(fallback.language)
    })

    it('非法字段回退到当前值，不会把界面搞坏', () => {
        const fallback = currentConfig()
        const { data } = parseInterfaceConfigFile(
            {
                type: INTERFACE_CONFIG_TYPE,
                version: 1,
                data: {
                    rowCount: 9999,
                    language: 'not-a-language',
                    isShowAvatar: 'yes',
                    theme: {
                        name: 'not-a-theme',
                        cardColor: 'red',
                        font: '"evil;}</style>',
                        patternList: [21, 'x', -3, 38, 21],
                    },
                },
            },
            fallback,
        )

        expect(data.rowCount).toBe(100)
        expect(data.language).toBe(fallback.language)
        expect(data.isShowAvatar).toBe(fallback.isShowAvatar)
        expect(data.theme.name).toBe(fallback.theme.name)
        expect(data.theme.cardColor).toBe(fallback.theme.cardColor)
        expect(data.theme.patternList).toEqual([21, 38])
        // 字体名中的引号 / 分号 / 尖括号被剔除
        expect(data.theme.font).not.toMatch(/[";<>]/)
    })

    it('背景图在本机图片库不存在时清空并给出提示', () => {
        const fallback = currentConfig()
        const { data, warnings } = parseInterfaceConfigFile(
            {
                type: INTERFACE_CONFIG_TYPE,
                version: 1,
                data: { theme: { background: { id: 'missing-image', name: 'x.png', url: 'Storage' } } },
            },
            fallback,
            [],
        )

        expect(data.theme.background).toEqual({})
        expect(warnings).toEqual(['error.configBackgroundMissing'])
    })

    it('兼容旧版导出全部数据的裸 globalConfig 文件', () => {
        const fallback = currentConfig()
        const legacy = createConfig()
        legacy.topTitle = '旧版文件'

        const { data } = parseInterfaceConfigFile(legacy, fallback, legacy.imageList as any)

        expect(data.topTitle).toBe('旧版文件')
        expect(data.theme.name).toBe('dracula')
    })

    it('拒绝非法文件与过高版本', () => {
        const fallback = currentConfig()

        expect(() => parseInterfaceConfigFile(null, fallback)).toThrow(InterfaceConfigError)
        expect(() => parseInterfaceConfigFile('not-json', fallback)).toThrow(InterfaceConfigError)
        expect(() => parseInterfaceConfigFile({ foo: 'bar' }, fallback)).toThrow(InterfaceConfigError)
        expect(() => parseInterfaceConfigFile({ type: 'other-app', data: { rowCount: 5 } }, fallback))
            .toThrow(InterfaceConfigError)
        expect(() => parseInterfaceConfigFile(
            { type: INTERFACE_CONFIG_TYPE, version: INTERFACE_CONFIG_VERSION + 1, data: { rowCount: 5 } },
            fallback,
        )).toThrow(InterfaceConfigError)
    })
})
