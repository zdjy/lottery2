<script setup lang="ts">
import { ref } from 'vue'
import { useRouter } from 'vue-router'
import { errorMessage, lotteryApi } from '@/api/lottery'

const router = useRouter()
const password = ref('')
const busy = ref(false)
const error = ref('')

async function login() {
    if (busy.value)
        return
    error.value = ''
    busy.value = true
    try {
        await lotteryApi('/session', 'POST', { password: password.value })
        password.value = ''
        await router.replace({ name: 'Events' })
    }
    catch (cause) {
        error.value = errorMessage(cause)
    }
    finally {
        busy.value = false
    }
}
</script>

<template>
  <div class="lg">
    <div class="lg__glow lg__glow--top" />
    <div class="lg__glow lg__glow--bottom" />

    <main class="lg__main">
      <div class="lg__body">
        <header class="lg-head">
          <p class="lg-eyebrow">
            <span class="lg-eyebrow__dot" />
            抽奖管理台
          </p>
          <h1 class="lg-title">
            活动管理登录
          </h1>
          <div class="lg-rule" />
        </header>

        <form class="lg-card" @submit.prevent="login">
          <div class="lg-field">
            <label class="lg-label" for="admin-password">
              管理员密码
            </label>
            <input
              id="admin-password"
              v-model="password"
              type="password"
              class="lg-input"
              placeholder="请输入管理员密码"
              autocomplete="current-password"
              required
              maxlength="256"
              :disabled="busy"
            >
          </div>

          <p v-if="error" role="alert" class="lg-error">
            {{ error }}
          </p>

          <button type="submit" class="lg-btn" :class="{ 'lg-btn--busy': busy }" :disabled="busy">
            <span class="lg-btn__spinner" aria-hidden="true" />
            <span>{{ busy ? '登录中' : '登录' }}</span>
          </button>
        </form>

        <p class="lg-note">
          仅限本场活动管理员使用
        </p>
      </div>
    </main>
  </div>
</template>

<style scoped>
.lg {
    --lg-ink: #08080a;
    --lg-gold: #c8a96b;
    --lg-text: #f3f0e9;
    --lg-muted: rgba(243, 240, 233, 0.52);
    --lg-hairline: rgba(255, 255, 255, 0.07);

    position: relative;
    display: flex;
    height: 100vh;
    height: 100dvh;
    overflow-x: hidden;
    overflow-y: auto;
    background: var(--lg-ink);
    color: var(--lg-text);
    font-family: var(--app-font-family, -apple-system, "PingFang SC", "Microsoft YaHei", sans-serif);
    scrollbar-width: none;
    -webkit-font-smoothing: antialiased;
}

.lg::-webkit-scrollbar {
    display: none;
    width: 0;
}

.lg__glow {
    position: fixed;
    border-radius: 50%;
    pointer-events: none;
    filter: blur(10px);
}

.lg__glow--top {
    top: -30vw;
    left: -12vw;
    width: 76vw;
    height: 76vw;
    max-width: 620px;
    max-height: 620px;
    background: radial-gradient(circle, rgba(200, 169, 107, 0.16), transparent 68%);
}

.lg__glow--bottom {
    right: -24vw;
    bottom: -28vw;
    width: 84vw;
    height: 84vw;
    max-width: 660px;
    max-height: 660px;
    background: radial-gradient(circle, rgba(120, 108, 168, 0.12), transparent 70%);
}

.lg__main {
    position: relative;
    display: flex;
    flex-direction: column;
    width: 100%;
    max-width: 420px;
    min-height: 100%;
    margin: 0 auto;
    padding: 48px 22px 40px;
    box-sizing: border-box;
}

.lg__body {
    width: 100%;
    margin: auto 0;
}

.lg-head {
    margin-bottom: 28px;
    animation: lg-rise 0.7s cubic-bezier(0.22, 1, 0.36, 1) both;
}

.lg-eyebrow {
    display: flex;
    align-items: center;
    gap: 8px;
    margin: 0 0 14px;
    font-size: 11px;
    font-weight: 500;
    letter-spacing: 0.18em;
    color: var(--lg-gold);
    opacity: 0.9;
}

.lg-eyebrow__dot {
    width: 5px;
    height: 5px;
    border-radius: 50%;
    background: var(--lg-gold);
    box-shadow: 0 0 12px rgba(200, 169, 107, 0.8);
}

.lg-title {
    margin: 0;
    font-size: 26px;
    font-weight: 600;
    line-height: 1.32;
    letter-spacing: 0.02em;
}

.lg-rule {
    margin-top: 20px;
    height: 1px;
    background: linear-gradient(90deg, var(--lg-gold), rgba(200, 169, 107, 0.15) 45%, transparent);
}

.lg-card {
    position: relative;
    padding: 26px 24px 24px;
    border: 1px solid var(--lg-hairline);
    border-radius: 20px;
    background: linear-gradient(180deg, rgba(255, 255, 255, 0.05), rgba(255, 255, 255, 0.015));
    box-shadow:
        0 32px 64px -36px rgba(0, 0, 0, 0.95),
        inset 0 1px 0 rgba(255, 255, 255, 0.06);
    backdrop-filter: blur(12px);
    animation: lg-rise 0.7s cubic-bezier(0.22, 1, 0.36, 1) 0.08s both;
}

.lg-card::before {
    content: "";
    position: absolute;
    top: 0;
    left: 24px;
    right: 24px;
    height: 1px;
    background: linear-gradient(90deg, transparent, rgba(200, 169, 107, 0.55), transparent);
}

.lg-label {
    display: block;
    margin-bottom: 9px;
    font-size: 12px;
    letter-spacing: 0.06em;
    color: rgba(243, 240, 233, 0.72);
}

.lg-input {
    display: block;
    width: 100%;
    padding: 14px 15px;
    box-sizing: border-box;
    border: 1px solid rgba(255, 255, 255, 0.1);
    border-radius: 11px;
    background: rgba(255, 255, 255, 0.03);
    color: var(--lg-text);
    font-family: inherit;
    font-size: 16px;
    letter-spacing: 0.06em;
    outline: none;
    -webkit-tap-highlight-color: transparent;
    transition: border-color 0.25s ease, background 0.25s ease, box-shadow 0.25s ease;
}

.lg-input::placeholder {
    color: rgba(243, 240, 233, 0.26);
    letter-spacing: 0.04em;
}

.lg-input:hover:not(:disabled) {
    border-color: rgba(255, 255, 255, 0.18);
}

.lg-input:focus {
    border-color: rgba(200, 169, 107, 0.65);
    background: rgba(255, 255, 255, 0.05);
    box-shadow: 0 0 0 3px rgba(200, 169, 107, 0.1);
}

.lg-input:disabled {
    opacity: 0.55;
}

.lg-error {
    margin: 14px 0 0;
    padding: 10px 13px;
    border: 1px solid rgba(200, 130, 110, 0.32);
    border-radius: 10px;
    background: rgba(200, 130, 110, 0.07);
    font-size: 12.5px;
    line-height: 1.6;
    color: #e3b4a6;
    word-break: break-word;
    animation: lg-rise 0.35s ease both;
}

.lg-btn {
    position: relative;
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 9px;
    width: 100%;
    margin-top: 22px;
    padding: 15px 20px;
    border: 0;
    border-radius: 12px;
    background: linear-gradient(180deg, #e7d3a9 0%, #c8a96b 52%, #b0914f 100%);
    color: #1b1508;
    font-family: inherit;
    font-size: 14.5px;
    font-weight: 600;
    letter-spacing: 0.16em;
    text-indent: 0.16em;
    cursor: pointer;
    touch-action: manipulation;
    -webkit-tap-highlight-color: transparent;
    box-shadow:
        0 16px 34px -18px rgba(200, 169, 107, 0.9),
        inset 0 1px 0 rgba(255, 255, 255, 0.45);
    transition: transform 0.25s cubic-bezier(0.22, 1, 0.36, 1), box-shadow 0.25s ease, filter 0.25s ease;
}

.lg-btn:hover:not(:disabled) {
    transform: translateY(-1px);
    filter: brightness(1.04);
    box-shadow:
        0 20px 40px -18px rgba(200, 169, 107, 1),
        inset 0 1px 0 rgba(255, 255, 255, 0.5);
}

.lg-btn:active:not(:disabled) {
    transform: translateY(0);
}

.lg-btn:disabled {
    cursor: default;
    filter: saturate(0.7) brightness(0.92);
}

.lg-btn__spinner {
    display: none;
    width: 13px;
    height: 13px;
    border: 1.5px solid rgba(27, 21, 8, 0.28);
    border-top-color: #1b1508;
    border-radius: 50%;
    animation: lg-spin 0.7s linear infinite;
}

.lg-btn--busy .lg-btn__spinner {
    display: block;
}

.lg-note {
    margin: 20px 0 0;
    text-align: center;
    font-size: 11.5px;
    letter-spacing: 0.08em;
    color: rgba(243, 240, 233, 0.32);
    animation: lg-rise 0.7s cubic-bezier(0.22, 1, 0.36, 1) 0.16s both;
}

@keyframes lg-rise {
    from {
        opacity: 0;
        transform: translateY(12px);
    }

    to {
        opacity: 1;
        transform: translateY(0);
    }
}

@keyframes lg-spin {
    to {
        transform: rotate(360deg);
    }
}

@media (min-width: 640px) {
    .lg__main {
        padding: 64px 24px 56px;
    }

    .lg-title {
        font-size: 29px;
    }

    .lg-card {
        padding: 32px 30px 28px;
    }
}

@media (prefers-reduced-motion: reduce) {
    .lg-head,
    .lg-card,
    .lg-note,
    .lg-error {
        animation: none;
    }

    .lg-btn,
    .lg-input {
        transition: none;
    }
}
</style>
