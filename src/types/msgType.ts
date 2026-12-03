export interface IMsgType {
    data: string
    image?: string | Blob | ArrayBuffer // TODO
    dateTime: string
    user?: string // TODO
    type?: 'barrage' | 'join' // 消息类型：弹幕或报名
}

/** 扫码报名消息 payload */
export interface JoinPersonPayload {
    type: 'join'
    name: string
    department?: string
    identity?: string
    dateTime: string
    /** 报名编号，仅扫码报名使用 */
    joinCode?: string
}
