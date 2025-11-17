<template>
  <div>
    <LoginLanding v-if="!isLoggedIn && !isGuest" @open-login="showLoginDialog = true" @register="showRegisterDialog = true" @guest="enterGuest" />
    <LoginDialog v-if="showLoginDialog && !isLoggedIn" @success="onLoginSuccess" @close="showLoginDialog = false" />
    <RegisterDialog v-if="showRegisterDialog && !isLoggedIn" @success="onRegisterSuccess" @close="showRegisterDialog = false" />
    <div v-if="isGuest" class="guest-tip">游客模式：登录后可获得更多功能权限。</div>
  </div>
</template>

<script>
import { ref } from 'vue'
import LoginLanding from './components/LoginLanding.vue'
import LoginDialog from './components/LoginDialog.vue'
import RegisterDialog from './components/RegisterDialog.vue'

export default {
  components: { LoginLanding, LoginDialog, RegisterDialog },
  setup() {
    const isLoggedIn = ref(!!localStorage.getItem('token'))
    const showLoginDialog = ref(false)
    const showRegisterDialog = ref(false)
    const isGuest = ref(false)
    const onLoginSuccess = () => {
      isLoggedIn.value = true
      showLoginDialog.value = false
      // 登录成功后跳转到主应用
      window.location.href = '/'
    }
    const onRegisterSuccess = () => {
      // 注册成功后打开登录弹窗
      showRegisterDialog.value = false
      showLoginDialog.value = true
    }
    const enterGuest = () => { isGuest.value = true }
    return { isLoggedIn, showLoginDialog, showRegisterDialog, isGuest, onLoginSuccess, onRegisterSuccess, enterGuest }
  }
}
</script>

<style scoped>
.guest-tip { position: fixed; bottom: 24px; width: 100%; text-align: center; color: #cfe3ff; opacity: 0.9; }
</style>