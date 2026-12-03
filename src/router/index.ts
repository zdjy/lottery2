import { createRouter, createWebHashHistory, createWebHistory } from 'vue-router'
import { activeEvent, activeEventKey, lotteryApi, LotteryError, serverMode } from '@/api/lottery'
import Layout from '@/layout/index.vue'
import i18n from '@/locales/i18n'
import { selectLotteryEvent } from '@/store/lottery'
import Home from '@/views/Home/index.vue'

export const configRoutes = {
    path: '/log-lottery/config',
    name: 'Config',
    component: () => import('@/views/Config/index.vue'),
    children: [
        {
            path: '',
            redirect: '/log-lottery/config/person',
        },
        {
            path: '/log-lottery/config/person',
            name: 'PersonConfig',
            component: () => import('@/views/Config/Person/index.vue'),
            meta: {
                title: i18n.global.t('sidebar.personConfiguration'),
                icon: 'person',
            },
            children: [
                {
                    path: '',
                    redirect: '/log-lottery/config/person/all',
                },
                {
                    path: '/log-lottery/config/person/all',
                    name: 'AllPersonConfig',
                    component: () => import('@/views/Config/Person/PersonAll/index.vue'),
                    meta: {
                        title: i18n.global.t('sidebar.personList'),
                        icon: 'all',
                    },
                },
                {
                    path: '/log-lottery/config/person/already',
                    name: 'AlreadyPerson',
                    component: () => import('@/views/Config/Person/PersonAlready/index.vue'),
                    meta: {
                        title: i18n.global.t('sidebar.winnerList'),
                        icon: 'already',
                    },
                },
                // {
                //     path:'other',
                //     name:'OtherPersonConfig',
                //     component:()=>import('@/views/Config/Person/OtherPersonConfig.vue'),
                //     meta:{
                //         title:'其他配置',
                //         icon:'other'
                //     }
                // }
            ],
        },
        {
            path: '/log-lottery/config/prize',
            name: 'PrizeConfig',
            component: () => import('@/views/Config/Prize/PrizeConfig.vue'),
            meta: {
                title: i18n.global.t('sidebar.prizeConfiguration'),
                icon: 'prize',
            },
        },
        {
            path: '/log-lottery/config/global',
            name: 'GlobalConfig',
            redirect: '/log-lottery/config/global/all',
            meta: {
                title: i18n.global.t('sidebar.globalSetting'),
                icon: 'global',
            },
            children: [
                {
                    path: '/log-lottery/config/global/face',
                    name: 'FaceConfig',
                    component: () => import('@/views/Config/Global/FaceConfig/index.vue'),
                    meta: {
                        title: i18n.global.t('sidebar.viewSetting'),
                        icon: 'face',
                    },
                },
                {
                    path: '/log-lottery/config/global/image',
                    name: 'ImageConfig',
                    component: () => import('@/views/Config/Global/ImageConfig/index.vue'),
                    meta: {
                        title: i18n.global.t('sidebar.imagesManagement'),
                        icon: 'image',
                    },
                },
                {
                    path: '/log-lottery/config/global/music',
                    name: 'MusicConfig',
                    component: () => import('@/views/Config/Global/MusicConfig/index.vue'),
                    meta: {
                        title: i18n.global.t('sidebar.musicManagement'),
                        icon: 'music',
                    },
                },
            ],
        },
        {
            path: '/log-lottery/config/server',
            name: 'Server',
            component: () => import('@/views/Config/Server/index.vue'),
            meta: {
                hidden: serverMode || import.meta.env.VITE_ENABLE_WEBSOCKET !== 'true',
                title: i18n.global.t('sidebar.server'),
                icon: 'server',
            },
        },
        {
            path: '/log-lottery/config/readme',
            name: 'Readme',
            component: () => import('@/views/Config/Readme/index.vue'),
            meta: {
                title: i18n.global.t('sidebar.operatingInstructions'),
                icon: 'readme',
            },
        },
    ],
}
const routes = [
    {
        path: '/',
        redirect: '/log-lottery',
    },
    {
        path: '/log-lottery',
        component: Layout,
        redirect: '/log-lottery/home',
        children: [
            {
                path: '/log-lottery/home',
                name: 'Home',
                component: Home,
            },
            {
                path: '/log-lottery/demo',
                name: 'Demo',
                component: () => import('@/views/Demo/index.vue'),
            },
            {
                path: '/log-lottery/mobile',
                name: 'Mobile',
                meta: {
                    isMobile: true,
                },
                component: () => import('@/views/Mobile/index.vue'),
            },
            configRoutes,
        ],
    },
    ...(serverMode ? [
        { path: '/log-lottery/login', name: 'Login', component: () => import('@/views/Activity/Login.vue') },
        { path: '/log-lottery/events', name: 'Events', component: () => import('@/views/Activity/index.vue') },
    ] : []),
    {
        // 公开报名页无需登录或挂载桌面布局。
        path: '/log-lottery/join',
        name: 'JoinPerson',
        meta: {
            isMobile: true,
        },
        component: () => import('@/views/JoinPerson/index.vue'),
    },
]
const envMode = import.meta.env.MODE
const router = createRouter({
    // 读取环境变量
    history: (envMode === 'file' || import.meta.env.TAURI_PLATFORM || import.meta.env.TAURI_ENV_PLATFORM) ? createWebHashHistory() : createWebHistory(),
    routes,
})

if (serverMode) {
    router.beforeEach(async (to) => {
        if (to.name === 'JoinPerson' || to.name === 'Login' || to.name === 'Events' || !to.matched.length)
            return true
        try {
            await lotteryApi('/session')
        }
        catch {
            return { name: 'Login' }
        }
        if (to.name === 'Server' || to.name === 'Mobile')
            return { name: 'Events' }
        const id = activeEvent.value?.id || localStorage.getItem(activeEventKey)
        if (!id)
            return { name: 'Events' }
        try {
            await selectLotteryEvent(id)
        }
        catch (error) {
            if (error instanceof LotteryError && error.status === 401)
                return { name: 'Login' }
            return { name: 'Events' }
        }
    })
}

export default router
