import type { IPersonConfig } from '@/types/storeType'
import { describe, expect, it } from 'vitest'
import { selectCard } from '@/utils'
import { getFilledCardCount, initTableData } from '@/views/Home/utils/table'

function createPerson(name: string, index: number): IPersonConfig {
    return {
        id: index,
        uid: `uid-${index}`,
        uuid: `uuid-${index}`,
        name,
        department: `department-${index}`,
        identity: `identity-${index}`,
        avatar: '',
        isWin: false,
        x: 0,
        y: 0,
        createTime: '',
        updateTime: '',
        prizeName: [],
        prizeId: [],
        prizeTime: [],
    }
}

const rowCount = 7
const totalCount = rowCount * 7

describe('initTableData', () => {
    it('should keep empty cards blank instead of repeating the only person', () => {
        const allPersonList = [createPerson('张三', 0)]
        const tableData = initTableData({ allPersonList, rowCount })

        expect(tableData).toHaveLength(totalCount)
        // 只有一个人，剩下的卡片应当是空的
        expect(tableData[0].name).toBe('张三')
        tableData.slice(1).forEach((item) => {
            expect(item.name).toBe('')
            expect(item.uid).toBe('')
            expect(item.department).toBe('')
            expect(item.identity).toBe('')
        })
        // 不应再出现重复渲染的同一个人
        expect(tableData.filter(item => item.name === '张三')).toHaveLength(1)
    })

    it('should render exactly n cards when there are n persons', () => {
        const allPersonList = [createPerson('张三', 0), createPerson('李四', 1), createPerson('王五', 2)]
        const tableData = initTableData({ allPersonList, rowCount })

        expect(tableData).toHaveLength(totalCount)
        expect(tableData.slice(0, 3).map(item => item.name)).toEqual(['张三', '李四', '王五'])
        tableData.slice(3).forEach((item) => {
            expect(item.name).toBe('')
        })
    })

    it('should only take the first cards when persons are more than cards', () => {
        const allPersonList = Array.from({ length: totalCount + 10 }, (_, index) => createPerson(`person-${index}`, index))
        const tableData = initTableData({ allPersonList, rowCount })

        expect(tableData).toHaveLength(totalCount)
        expect(tableData[0].name).toBe('person-0')
        expect(tableData[totalCount - 1].name).toBe(`person-${totalCount - 1}`)
    })

    it('should return empty array when there is no person', () => {
        expect(initTableData({ allPersonList: [], rowCount })).toEqual([])
    })

    it('should set card position and not mutate the person list', () => {
        const allPersonList = [createPerson('张三', 0), createPerson('李四', 1)]
        const tableData = initTableData({ allPersonList, rowCount })

        expect(tableData[0]).toMatchObject({ x: 1, y: 1, id: 0 })
        expect(tableData[1]).toMatchObject({ x: 2, y: 1, id: 1 })
        expect(tableData[7]).toMatchObject({ x: 1, y: 2, id: 7 })
        // 原始人员数据不应被卡片的坐标、id 覆盖
        expect(allPersonList[0].x).toBe(0)
        expect(allPersonList[0].id).toBe(0)
    })
})

describe('getFilledCardCount', () => {
    it('should return the smaller one between person count and card count', () => {
        expect(getFilledCardCount({ allPersonLength: 0, rowCount })).toBe(0)
        expect(getFilledCardCount({ allPersonLength: 1, rowCount })).toBe(1)
        expect(getFilledCardCount({ allPersonLength: totalCount + 5, rowCount })).toBe(totalCount)
    })
})

describe('300 人场景', () => {
    const bigList = Array.from({ length: 300 }, (_, index) => createPerson(`员工-${index}`, index))

    it('默认列数(17)下只渲染前 119 人为卡片，其余人员仍可中奖', () => {
        const tableData = initTableData({ allPersonList: bigList, rowCount: 17 })
        expect(tableData).toHaveLength(119)
        expect(tableData.every(item => item.name !== '')).toBe(true)
        expect(getFilledCardCount({ allPersonLength: bigList.length, rowCount: 17 })).toBe(119)
    })

    it('列数设成 43 时 300 人全部有卡片，只多出 1 张空卡', () => {
        const tableData = initTableData({ allPersonList: bigList, rowCount: 43 })
        expect(tableData).toHaveLength(301)
        expect(tableData.filter(item => item.name !== '')).toHaveLength(300)
        expect(tableData.filter(item => item.name === '')).toHaveLength(1)
    })

    it('列数拉到上限 100 时 700 张里只有 300 张有内容', () => {
        const tableData = initTableData({ allPersonList: bigList, rowCount: 100 })
        expect(tableData).toHaveLength(700)
        expect(tableData.filter(item => item.name !== '')).toHaveLength(300)
        expect(tableData.filter(item => item.name === '')).toHaveLength(400)
    })

    it('单次抽 30 人时卡片下标不重复', () => {
        const usedCardIndex: number[] = []
        for (let i = 0; i < 30; i++) {
            usedCardIndex.push(selectCard(usedCardIndex, 119, i))
        }
        expect(new Set(usedCardIndex).size).toBe(30)
        expect(usedCardIndex.every(index => index >= 0 && index < 119)).toBe(true)
    })
})

describe('selectCard', () => {
    it('should always return a card index that has not been used', () => {
        const used: number[] = []
        for (let i = 0; i < 3; i++) {
            const cardIndex = selectCard(used, 3, i)
            expect(used).not.toContain(cardIndex)
            used.push(cardIndex)
        }
        expect(used.sort()).toEqual([0, 1, 2])
    })

    it('should not overflow when all cards have been used', () => {
        expect(selectCard([0], 1, 0)).toBe(0)
    })
})
