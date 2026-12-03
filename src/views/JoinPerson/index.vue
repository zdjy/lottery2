<script setup lang='ts'>
import { useViewModel } from './useViewModel'

const { eventName, pageError, pageLoading, formData, isSubmitting, hasSubmitted, joinCode, submitJoinForm, copyJoinCode } = useViewModel()
</script>

<template>
  <div class="jp">
    <div class="jp__glow jp__glow--top" />
    <div class="jp__glow jp__glow--bottom" />

    <main class="jp__main">
      <div class="jp__body">
        <header class="jp-head">
          <p class="jp-eyebrow">
            <span class="jp-eyebrow__dot" />
            抽奖活动 · 报名
          </p>
          <h1 class="jp-title">
            {{ eventName || '扫码报名加入抽奖' }}
          </h1>
          <div class="jp-rule" />
        </header>

        <p v-if="pageLoading" class="jp-state" role="status">
          正在加载活动…
        </p>
        <p v-else-if="pageError" class="jp-state jp-state--error" role="alert">
          {{ pageError }}
        </p>

        <template v-else-if="!hasSubmitted">
          <section class="jp-card">
            <div class="jp-card__head">
              <h2 class="jp-card__title">
                填写报名信息
              </h2>
              <p class="jp-card__desc">
                仅需填写姓名即可参与本场抽奖
              </p>
            </div>

            <div class="jp-field">
              <label class="jp-label" for="jp-name">
                姓名
                <span class="jp-label__required">必填</span>
              </label>
              <input
                id="jp-name"
                v-model="formData.name"
                type="text"
                class="jp-input"
                placeholder="请输入您的姓名"
                maxlength="20"
                autocomplete="name"
                :disabled="isSubmitting"
                @keyup.enter="submitJoinForm"
              >
            </div>

            <button
              class="jp-btn"
              :class="{ 'jp-btn--busy': isSubmitting }"
              :disabled="isSubmitting"
              @click="submitJoinForm"
            >
              <span class="jp-btn__spinner" aria-hidden="true" />
              <span>{{ isSubmitting ? '提交中' : '提交报名' }}</span>
            </button>
          </section>

          <p class="jp-note">
            提交后将自动加入本场抽奖名单
          </p>
        </template>

        <section v-else class="jp-done">
          <div class="jp-done__emblem">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
              <path d="M20 6 9 17l-5-5" />
            </svg>
          </div>
          <h2 class="jp-done__title">
            报名成功
          </h2>
          <p class="jp-done__desc">
            {{ formData.name }} 已加入本场抽奖名单
          </p>

          <div class="jp-code">
            <p class="jp-code__label">
              报名编号
            </p>
            <p class="jp-code__value">
              {{ joinCode }}
            </p>
            <button type="button" class="jp-code__copy" @click="copyJoinCode">
              复制编号
            </button>
          </div>

          <p class="jp-tip">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
              <path d="M12 8v5" />
              <path d="M12 16.5v.5" />
              <circle cx="12" cy="12" r="9" />
            </svg>
            请记住或截屏保存该编号，中奖签到时需要出示
          </p>
        </section>
      </div>
    </main>
  </div>
</template>

<style scoped>
.jp {
    --jp-ink: #08080a;
    --jp-gold: #c8a96b;
    --jp-text: #f3f0e9;
    --jp-muted: rgba(243, 240, 233, 0.52);
    --jp-hairline: rgba(255, 255, 255, 0.07);

    position: relative;
    display: flex;
    height: 100vh;
    height: 100dvh;
    overflow-x: hidden;
    overflow-y: auto;
    background: var(--jp-ink);
    color: var(--jp-text);
    font-family: var(--app-font-family, -apple-system, "PingFang SC", "Microsoft YaHei", sans-serif);
    scrollbar-width: none;
    -webkit-font-smoothing: antialiased;
}

.jp::-webkit-scrollbar {
    display: none;
    width: 0;
}

.jp__glow {
    position: fixed;
    border-radius: 50%;
    pointer-events: none;
    filter: blur(10px);
}

.jp__glow--top {
    top: -28vw;
    left: -18vw;
    width: 78vw;
    height: 78vw;
    max-width: 560px;
    max-height: 560px;
    background: radial-gradient(circle, rgba(200, 169, 107, 0.16), transparent 68%);
}

.jp__glow--bottom {
    right: -26vw;
    bottom: -30vw;
    width: 86vw;
    height: 86vw;
    max-width: 620px;
    max-height: 620px;
    background: radial-gradient(circle, rgba(120, 108, 168, 0.12), transparent 70%);
}

.jp__main {
    position: relative;
    display: flex;
    flex-direction: column;
    width: 100%;
    max-width: 480px;
    min-height: 100%;
    margin: 0 auto;
    padding: 56px 22px 48px;
    box-sizing: border-box;
}

.jp__body {
    width: 100%;
    margin: auto 0;
}

.jp-head {
    margin-bottom: 30px;
    animation: jp-rise 0.7s cubic-bezier(0.22, 1, 0.36, 1) both;
}

.jp-eyebrow {
    display: flex;
    align-items: center;
    gap: 8px;
    margin: 0 0 14px;
    font-size: 11px;
    font-weight: 500;
    letter-spacing: 0.18em;
    color: var(--jp-gold);
    opacity: 0.9;
}

.jp-eyebrow__dot {
    width: 5px;
    height: 5px;
    border-radius: 50%;
    background: var(--jp-gold);
    box-shadow: 0 0 12px rgba(200, 169, 107, 0.8);
}

.jp-title {
    margin: 0;
    font-size: 26px;
    font-weight: 600;
    line-height: 1.32;
    letter-spacing: 0.01em;
}

.jp-rule {
    margin-top: 20px;
    height: 1px;
    background: linear-gradient(90deg, var(--jp-gold), rgba(200, 169, 107, 0.15) 45%, transparent);
}

.jp-state {
    margin: 0;
    padding: 18px 20px;
    border: 1px solid var(--jp-hairline);
    border-radius: 14px;
    font-size: 14px;
    color: var(--jp-muted);
    background: rgba(255, 255, 255, 0.02);
}

.jp-state--error {
    border-color: rgba(200, 130, 110, 0.35);
    color: #e3b4a6;
}

.jp-card {
    position: relative;
    padding: 28px 24px 26px;
    border: 1px solid var(--jp-hairline);
    border-radius: 20px;
    background:
        linear-gradient(180deg, rgba(255, 255, 255, 0.05), rgba(255, 255, 255, 0.015));
    box-shadow:
        0 32px 64px -36px rgba(0, 0, 0, 0.95),
        inset 0 1px 0 rgba(255, 255, 255, 0.06);
    backdrop-filter: blur(12px);
    animation: jp-rise 0.7s cubic-bezier(0.22, 1, 0.36, 1) 0.08s both;
}

.jp-card::before {
    content: "";
    position: absolute;
    top: 0;
    left: 24px;
    right: 24px;
    height: 1px;
    background: linear-gradient(90deg, transparent, rgba(200, 169, 107, 0.55), transparent);
}

.jp-card__head {
    margin-bottom: 24px;
}

.jp-card__title {
    margin: 0 0 8px;
    font-size: 17px;
    font-weight: 600;
    letter-spacing: 0.02em;
}

.jp-card__desc {
    margin: 0;
    font-size: 12.5px;
    line-height: 1.6;
    color: var(--jp-muted);
}

.jp-field {
    margin-bottom: 4px;
}

.jp-label {
    display: flex;
    align-items: baseline;
    gap: 8px;
    margin-bottom: 9px;
    font-size: 12px;
    letter-spacing: 0.06em;
    color: rgba(243, 240, 233, 0.72);
}

.jp-label__required {
    font-size: 10px;
    letter-spacing: 0.1em;
    color: var(--jp-gold);
}

.jp-input {
    display: block;
    width: 100%;
    padding: 14px 15px;
    box-sizing: border-box;
    border: 1px solid rgba(255, 255, 255, 0.1);
    border-radius: 11px;
    background: rgba(255, 255, 255, 0.03);
    color: var(--jp-text);
    font-family: inherit;
    font-size: 16px;
    letter-spacing: 0.02em;
    outline: none;
    -webkit-tap-highlight-color: transparent;
    transition: border-color 0.25s ease, background 0.25s ease, box-shadow 0.25s ease;
}

.jp-input::placeholder {
    color: rgba(243, 240, 233, 0.26);
    letter-spacing: 0.04em;
}

.jp-input:hover:not(:disabled) {
    border-color: rgba(255, 255, 255, 0.18);
}

.jp-input:focus {
    border-color: rgba(200, 169, 107, 0.65);
    background: rgba(255, 255, 255, 0.05);
    box-shadow: 0 0 0 3px rgba(200, 169, 107, 0.1);
}

.jp-input:disabled {
    opacity: 0.55;
}

.jp-btn {
    position: relative;
    display: flex;
    align-items: center;
    justify-content: center;
    gap: 9px;
    width: 100%;
    margin-top: 24px;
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

.jp-btn:hover:not(:disabled) {
    transform: translateY(-1px);
    filter: brightness(1.04);
    box-shadow:
        0 20px 40px -18px rgba(200, 169, 107, 1),
        inset 0 1px 0 rgba(255, 255, 255, 0.5);
}

.jp-btn:active:not(:disabled) {
    transform: translateY(0);
}

.jp-btn:disabled {
    cursor: default;
    filter: saturate(0.7) brightness(0.92);
}

.jp-btn__spinner {
    display: none;
    width: 13px;
    height: 13px;
    border: 1.5px solid rgba(27, 21, 8, 0.28);
    border-top-color: #1b1508;
    border-radius: 50%;
    animation: jp-spin 0.7s linear infinite;
}

.jp-btn--busy .jp-btn__spinner {
    display: block;
}

.jp-note {
    margin: 22px 0 0;
    text-align: center;
    font-size: 11.5px;
    letter-spacing: 0.08em;
    color: rgba(243, 240, 233, 0.34);
    animation: jp-rise 0.7s cubic-bezier(0.22, 1, 0.36, 1) 0.16s both;
}

.jp-done {
    position: relative;
    padding: 36px 26px 26px;
    border: 1px solid var(--jp-hairline);
    border-radius: 20px;
    text-align: center;
    background: linear-gradient(180deg, rgba(255, 255, 255, 0.045), rgba(255, 255, 255, 0.012));
    box-shadow:
        0 32px 64px -36px rgba(0, 0, 0, 0.95),
        inset 0 1px 0 rgba(255, 255, 255, 0.06);
    animation: jp-rise 0.7s cubic-bezier(0.22, 1, 0.36, 1) both;
}

.jp-done::before {
    content: "";
    position: absolute;
    top: 0;
    left: 24px;
    right: 24px;
    height: 1px;
    background: linear-gradient(90deg, transparent, rgba(200, 169, 107, 0.55), transparent);
}

.jp-done__emblem {
    display: grid;
    place-items: center;
    width: 56px;
    height: 56px;
    margin: 0 auto 20px;
    border: 1px solid rgba(200, 169, 107, 0.3);
    border-radius: 50%;
    color: var(--jp-gold);
    box-shadow: 0 0 0 8px rgba(200, 169, 107, 0.04), 0 12px 30px -18px rgba(200, 169, 107, 0.8);
}

.jp-done__emblem svg {
    width: 23px;
    height: 23px;
}

.jp-done__title {
    margin: 0 0 9px;
    font-size: 21px;
    font-weight: 600;
    letter-spacing: 0.06em;
}

.jp-done__desc {
    margin: 0 0 24px;
    font-size: 12.5px;
    line-height: 1.7;
    color: var(--jp-muted);
    word-break: break-word;
}

.jp-code {
    padding: 20px 18px 18px;
    border: 1px solid rgba(200, 169, 107, 0.16);
    border-radius: 14px;
    background: rgba(200, 169, 107, 0.05);
}

.jp-code__label {
    margin: 0 0 10px;
    font-size: 10.5px;
    letter-spacing: 0.2em;
    color: rgba(200, 169, 107, 0.85);
}

.jp-code__value {
    margin: 0;
    font-family: ui-monospace, "SFMono-Regular", Menlo, Consolas, monospace;
    font-size: 25px;
    font-weight: 600;
    line-height: 1.2;
    letter-spacing: 0.16em;
    text-indent: 0.16em;
    word-break: break-all;
    user-select: all;
}

.jp-code__copy {
    margin-top: 16px;
    padding: 8px 18px;
    border: 1px solid rgba(200, 169, 107, 0.4);
    border-radius: 999px;
    background: transparent;
    color: var(--jp-gold);
    font-family: inherit;
    font-size: 11.5px;
    letter-spacing: 0.16em;
    text-indent: 0.16em;
    cursor: pointer;
    touch-action: manipulation;
    -webkit-tap-highlight-color: transparent;
    transition: background 0.25s ease, border-color 0.25s ease, color 0.25s ease;
}

.jp-code__copy:hover {
    border-color: rgba(200, 169, 107, 0.7);
    background: rgba(200, 169, 107, 0.1);
}

.jp-code__copy:active {
    background: rgba(200, 169, 107, 0.16);
}

.jp-tip {
    display: flex;
    align-items: flex-start;
    gap: 8px;
    margin: 18px 2px 0;
    text-align: left;
    font-size: 11.5px;
    line-height: 1.65;
    color: rgba(243, 240, 233, 0.42);
}

.jp-tip svg {
    flex: none;
    width: 14px;
    height: 14px;
    margin-top: 1px;
    color: rgba(200, 169, 107, 0.8);
}

@keyframes jp-rise {
    from {
        opacity: 0;
        transform: translateY(12px);
    }

    to {
        opacity: 1;
        transform: translateY(0);
    }
}

@keyframes jp-spin {
    to {
        transform: rotate(360deg);
    }
}

@media (min-width: 640px) {
    .jp__main {
        padding: 72px 24px 64px;
    }

    .jp-title {
        font-size: 30px;
    }

    .jp-card {
        padding: 32px 30px 30px;
    }

    .jp-done {
        padding: 40px 30px 28px;
    }
}

@media (prefers-reduced-motion: reduce) {
    .jp-head,
    .jp-card,
    .jp-note,
    .jp-done {
        animation: none;
    }

    .jp-btn,
    .jp-input {
        transition: none;
    }
}
</style>
