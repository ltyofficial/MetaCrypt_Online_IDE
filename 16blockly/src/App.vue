<template>
  <div class="container">
    <LoginLanding v-if="!isLoggedIn && !isGuest" @open-login="showLoginDialog = true" @register="showRegisterDialog = true" @guest="enterGuest" />
    <LoginDialog v-if="showLoginDialog && !isLoggedIn" @success="onLoginSuccess" @close="showLoginDialog = false" />
    <RegisterDialog v-if="showRegisterDialog && !isLoggedIn" @success="onRegisterSuccess" @close="showRegisterDialog = false" />
    <MainLayout v-if="isLoggedIn || isGuest" />
  </div>
</template>

<script>
import { ref } from 'vue'
import MainLayout from './layout/MainLayout.vue'
import LoginLanding from './components/LoginLanding.vue'
import LoginDialog from './components/LoginDialog.vue'
import RegisterDialog from './components/RegisterDialog.vue'

export default {
  components: { MainLayout, LoginLanding, LoginDialog, RegisterDialog },
  setup() {
    const showLoginDialog = ref(false)
    const showRegisterDialog = ref(false)
    const isGuest = ref(false)
    const isLoggedIn = ref(!!localStorage.getItem('token'))
    const onLoginSuccess = () => {
      isLoggedIn.value = true
      showLoginDialog.value = false
    }
    const onRegisterSuccess = () => {
      // 注册成功后打开登录弹窗
      showRegisterDialog.value = false
      showLoginDialog.value = true
    }
    const enterGuest = () => { isGuest.value = true }
    return { showLoginDialog, showRegisterDialog, isLoggedIn, isGuest, onLoginSuccess, onRegisterSuccess, enterGuest }
  }
}
</script>

<style scoped>
.container { min-height: 100vh; background: #0b1220; color:#cfe3ff; }
</style>