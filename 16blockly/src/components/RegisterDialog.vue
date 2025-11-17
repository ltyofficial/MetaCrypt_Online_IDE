<template>
  <div class="overlay" @click.self="emit('close')">
    <div class="dialog">
      <h3>注册账户</h3>
      <div class="form">
        <label>用户名</label>
        <input v-model="form.username" type="text" placeholder="请输入用户名" />

        <label>密码</label>
        <input v-model="form.password" type="password" placeholder="请输入密码" />

        <label>确认密码</label>
        <input v-model="form.confirmPassword" type="password" placeholder="请再次输入密码" />

        <label>验证码</label>
        <div class="captcha-row">
          <input v-model="form.code" type="text" placeholder="请输入验证码" />
          <img :src="captchaImg" class="captcha" @click="loadCaptcha" title="点击刷新验证码" />
        </div>

        <div class="error">{{ error }}</div>
        <button class="btn btn-solid" @click="onSubmit" :disabled="loading">
          {{ loading ? '注册中…' : '注 册' }}
        </button>
        <button class="btn" @click="emit('close')">取 消</button>
      </div>
    </div>
  </div>
</template>

<script>
import { ref, onMounted } from 'vue'
import { getCaptcha, register } from '../api/auth'
export default {
  emits: ['success', 'close'],
  setup(_, { emit }) {
    const form = ref({ username: '', password: '', confirmPassword: '', code: '', uuid: '' })
    const loading = ref(false)
    const error = ref('')
    const captchaImg = ref('')

    const loadCaptcha = async () => {
      try {
        const res = await getCaptcha()
        if (res && res.img && res.uuid) {
          captchaImg.value = 'data:image/gif;base64,' + res.img
          form.value.uuid = res.uuid
        }
      } catch (e) {
        error.value = '验证码加载失败'
      }
    }

    const onSubmit = async () => {
      error.value = ''
      if (!form.value.username || !form.value.password) {
        error.value = '请输入用户名和密码'
        return
      }
      if (form.value.password.length < 5) {
        error.value = '密码长度至少 5 位'
        return
      }
      if (form.value.password !== form.value.confirmPassword) {
        error.value = '两次输入的密码不一致'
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
        await register({
          username: form.value.username,
          password: form.value.password,
          code: form.value.code,
          uuid: form.value.uuid
        })
        emit('success')
      } catch (e) {
        error.value = mapRegisterError(e)
        loadCaptcha()
      } finally {
        loading.value = false
      }
    }

    onMounted(loadCaptcha)
    function mapRegisterError(err) {
      const status = err && err.status
      const rawMsg = (err && err.data && (err.data.msg || err.data.message)) || err.message || ''
      const msg = String(rawMsg)
      const low = msg.toLowerCase()

      if (/registration account already exists|已存在|exist/.test(low) || /注册.*已存在/.test(msg)) {
        return '该账号已存在，请更换用户名后再试。'
      }
      if (/未开启注册|not.*open/.test(low)) {
        return '当前系统未开启注册，请联系管理员。'
      }
      if (/验证码/.test(msg)) {
        return '验证码错误或已过期，请刷新后重试。'
      }
      if (status && status !== 200) {
        return `注册失败（HTTP ${status}），请稍后再试。`
      }
      return '注册失败，请稍后再试或联系管理员。'
    }
    return { form, loading, error, captchaImg, loadCaptcha, onSubmit, emit }
  }
}
</script>

<style scoped>
.overlay { position: fixed; inset: 0; background: rgba(0,0,0,0.6); display: flex; align-items: center; justify-content: center; }
.dialog { width: 380px; background: #0f172a; color: #e6f2ff; border-radius: 12px; padding: 20px; box-shadow: 0 12px 40px rgba(0,0,0,0.4); }
h3 { margin-bottom: 12px; }
.form { display: flex; flex-direction: column; gap: 10px; }
label { font-size: 14px; opacity: 0.9; }
input { height: 36px; border-radius: 8px; border: 1px solid #334155; background: #0b1220; color: #cfe3ff; padding: 0 10px; }
.captcha-row { display: flex; align-items: center; justify-content: space-between; gap: 10px; }
.captcha { height: 36px; border-radius: 8px; cursor: pointer; border: 1px solid #334155; }
.btn { height: 40px; border-radius: 8px; cursor: pointer; }
.btn-solid { background: #2bd1ff; border: none; color: #00131f; font-weight: 700; }
.error { color: #ff6b6b; font-size: 13px; min-height: 18px; }
</style>