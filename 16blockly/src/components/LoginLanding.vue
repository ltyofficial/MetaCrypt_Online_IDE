<template>
  <div class="landing">
    <div class="top-bar">
      <div class="logo">16</div>
      <div class="lang-switch" @click="toggleLang">{{ langText }}</div>
    </div>
    <div class="center">
      <h1 class="title">MetaCrypto 可视化编程平台</h1>
      <div class="actions">
        <button class="btn btn-outline" @click="$emit('register')">注册</button>
        <button class="btn btn-solid" @click="$emit('open-login')">登录</button>
      </div>
      <div class="hint" @click="$emit('guest')">以游客模式访问</div>
    </div>
  </div>
</template>

<script>
import { ref } from 'vue'
export default {
  emits: ['open-login', 'register', 'guest'],
  setup() {
    const isZh = ref(true)
    const langText = ref('中 | EN')
    const toggleLang = () => {
      isZh.value = !isZh.value
      langText.value = isZh.value ? '中 | EN' : 'EN | 中'
    }
    return { isZh, langText, toggleLang }
  }
}
</script>

<style scoped>
.landing {
  position: fixed;
  inset: 0;
  background: radial-gradient(ellipse at center, #0b1220 0%, #080d18 40%, #060a12 100%);
  color: #cfe3ff;
  overflow: hidden;
}
.top-bar {
  height: 64px;
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 0 24px;
}
.logo {
  width: 32px;
  height: 32px;
  border-radius: 6px;
  background: #2bd1ff;
  color: #00131f;
  font-weight: 800;
  display: flex;
  align-items: center;
  justify-content: center;
}
.lang-switch { cursor: pointer; opacity: 0.8; }
.center {
  height: calc(100vh - 64px);
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 24px;
}
.title {
  font-size: 36px;
  letter-spacing: 1px;
  color: #e6f2ff;
}
.actions { display: flex; gap: 16px; }
.btn {
  min-width: 120px;
  height: 40px;
  border-radius: 8px;
  font-size: 16px;
  cursor: pointer;
}
.btn-outline {
  background: transparent;
  border: 1px solid #2bd1ff;
  color: #2bd1ff;
}
.btn-solid {
  background: #2bd1ff;
  border: none;
  color: #00131f;
  font-weight: 700;
}
.hint { margin-top: 8px; font-size: 13px; opacity: 0.8; cursor: pointer; }
</style>