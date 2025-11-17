import { createApp } from 'vue'
import './style.css'

async function mount() {
  const hasToken = !!localStorage.getItem('token')
  const isLoginPath = window.location.pathname.startsWith('/login')

  // 未登录强制进入登录页
  if (!hasToken) {
    const LoginApp = (await import('./LoginApp.vue')).default
    if (!isLoginPath) {
      // 无刷新切换到 /login，避免多余网络跳转
      window.history.replaceState(null, '', '/login')
    }
    createApp(LoginApp).mount('#app')
    return
  }

  // 有本地token时先校验有效性，避免过期或无效token直接进入主页面
  if (hasToken) {
    try {
      const { getInfo } = await import('./api/auth')
      const info = await getInfo()
      if (!info || info.code !== 200) {
        throw new Error('token invalid')
      }
      // 当用户被删除或无权限时，后端通常返回空角色/权限数组
      const roles = Array.isArray(info.roles) ? info.roles : []
      const perms = Array.isArray(info.permissions) ? info.permissions : []
      if (roles.length === 0 && perms.length === 0) {
        throw new Error('no roles or permissions')
      }
      // 同步展示名
      const user = info.user || {}
      const displayName = user.user_name ?? user.userName ?? user.nick_name ?? user.nickName
      if (displayName) {
        localStorage.setItem('userName', displayName)
      }
    } catch (e) {
      // 失效则清除token并回到登录页
      localStorage.removeItem('token')
      localStorage.removeItem('userName')
      const LoginApp = (await import('./LoginApp.vue')).default
      if (!isLoginPath) {
        window.history.replaceState(null, '', '/login')
      }
      createApp(LoginApp).mount('#app')
      return
    }
  }

  // 已登录且在 /login，切回主页面
  if (hasToken && isLoginPath) {
    window.history.replaceState(null, '', '/')
  }

  // 加载主应用
  const { default: App } = await import('./App.vue')
  createApp(App).mount('#app')
}

mount()
