<template>
  <div class="overlay" @click.self="$emit('close')">
    <div class="dialog">
      <h3>账号登录</h3>
      <div class="form">
        <label>用户名</label>
        <input v-model="form.username" placeholder="请输入用户名" />
        <label>密码</label>
        <input v-model="form.password" type="password" placeholder="请输入密码" />
        <label class="captcha-row">
          <span>验证码</span>
          <img :src="captchaImg" alt="captcha" class="captcha" @click="loadCaptcha"/>
        </label>
        <input v-model="form.code" placeholder="验证码" />
        <button class="btn btn-solid" @click="onSubmit" :disabled="loading">{{ loading ? '登录中...' : '登录' }}</button>
        <div class="error" v-if="error">{{ error }}</div>
      </div>
    </div>
  </div>
</template>

<script>
import { ref, onMounted } from 'vue'
import { getCaptcha, login, getInfo } from '../api/auth'

export default {
  emits: ['success', 'close'],
  setup(_, { emit }) {
    const form = ref({ username: '', password: '', code: '', uuid: '' })
    const loading = ref(false)
    const error = ref('')
    const captchaImg = ref('')

    const loadCaptcha = async () => {
      error.value = ''
      try {
        const res = await getCaptcha()
        // ruoyi 响应: {img, uuid, code, msg, captchaEnabled}
        // 后端返回的是base64内容，需要加上data URI前缀才能显示
        captchaImg.value = 'data:image/gif;base64,' + res.img
        form.value.uuid = res.uuid
      } catch (e) {
        error.value = e.message || '验证码加载失败'
      }
    }

    const onSubmit = async () => {
      error.value = ''
      if (!form.value.username || !form.value.password) {
        error.value = '请输入用户名和密码'
        return
      }
      if (!form.value.code) {
        error.value = '请输入验证码'
        return
      }
      if (!form.value.uuid) {
        error.value = '验证码标识缺失，请刷新验证码'
        loadCaptcha()
        return
      }
      loading.value = true
      try {
        const res = await login({
          username: form.value.username,
          password: form.value.password,
          code: form.value.code,
          uuid: form.value.uuid
        })
        // ruoyi 返回 { code:200, msg:'success', token:'xxx' }
        const token = res.token
        if (!token) throw new Error('未获取到token')
        localStorage.setItem('token', token)

        // 登录后拉取用户信息，保存 userId / userName(优先用户名，缺失用账号) 到本地
        try {
          const info = await getInfo()
          const user = (info && info.user) ? info.user : {}
          const userId = user.user_id ?? user.userId
          // 账号字段（登录用名）
          const account = user.user_name ?? user.userName
          // 用户名字段（昵称/展示名），兼容不同命名
          const username = user.username ?? user.nick_name ?? user.nickName
          const displayName = username ?? account
          if (userId != null) {
            localStorage.setItem('userId', String(userId))
          }
          if (displayName != null) {
            localStorage.setItem('userName', String(displayName))
          }
        } catch (e) {
          // 获取用户信息失败不阻断登录流程，仅记录在控制台
          console.warn('获取用户信息失败：', e)
        }
        emit('success')
      } catch (e) {
        const friendly = mapLoginError(e)
        error.value = friendly
        // 仅在验证码相关失败时刷新验证码
        if (/验证码/.test(friendly)) {
          loadCaptcha()
        }
      } finally {
        loading.value = false
      }
    }

    onMounted(loadCaptcha)
    // 将后端错误映射为清晰、专业且具有指导性的提示
    function mapLoginError(err) {
      const status = err && err.status
      const code = err && err.code
      const rawMsg = (err && err.data && (err.data.msg || err.data.message)) || err.message || ''
      const msg = String(rawMsg)
      const low = msg.toLowerCase()

      // 验证码相关
      if (/验证码无效|jcaptcha\.expire|captcha.*expire/.test(low) || /验证码标识缺失/.test(msg)) {
        return '验证码已过期，请点击图片刷新后再试。'
      }
      if (/验证码错误|jcaptcha\.error/.test(low)) {
        return '验证码不正确，请重新输入。'
      }

      // 账户与密码
      if (/用户名或密码不匹配|password not match/.test(low)) {
        return '账号或密码不正确，请检查后再试。'
      }
      if (/用户.*不存在|账号.*不存在|不存在/.test(msg)) {
        return '该账号不存在，请检查输入或注册新账号。'
      }

      // 账号状态
      if (/已停用|disable/.test(low)) {
        return '您的账号已停用，请联系管理员恢复。'
      }
      if (/已删除|deleted/.test(low)) {
        return '您的账号已被删除，如需恢复请联系管理员。'
      }

      // 会话与网络
      if (status === 401 || /unauthorized|未授权/.test(low)) {
        return '登录状态已过期，请重新登录。'
      }
      if (msg === 'Network Error') {
        return '网络连接异常，请检查网络或稍后再试。'
      }
      if (/timeout/.test(low)) {
        return '系统响应超时，请稍后再试。'
      }

      // 默认
      return '登录失败，请稍后再试或联系管理员。'
    }

    return { form, loading, error, captchaImg, loadCaptcha, onSubmit }
  }
}
</script>

<style scoped>
.overlay {
  position: fixed; inset: 0; background: rgba(0,0,0,0.6);
  display: flex; align-items: center; justify-content: center;
}
.dialog {
  width: 360px; background: #0f172a; color: #e6f2ff; border-radius: 12px;
  padding: 20px; box-shadow: 0 12px 40px rgba(0,0,0,0.4);
}
h3 { margin-bottom: 12px; }
.form { display: flex; flex-direction: column; gap: 10px; }
label { font-size: 14px; opacity: 0.9; }
input {
  height: 36px; border-radius: 8px; border: 1px solid #334155; background: #0b1220;
  color: #cfe3ff; padding: 0 10px;
}
.captcha-row { display: flex; align-items: center; justify-content: space-between; }
.captcha { height: 36px; border-radius: 8px; cursor: pointer; border: 1px solid #334155; }
.btn { height: 40px; border-radius: 8px; cursor: pointer; }
.btn-solid { background: #2bd1ff; border: none; color: #00131f; font-weight: 700; }
.error { color: #ff6b6b; font-size: 13px; min-height: 18px; }
</style>