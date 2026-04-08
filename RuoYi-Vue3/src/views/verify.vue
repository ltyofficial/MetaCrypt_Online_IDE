<template>
  <div class="verify-container">
    <el-card class="verify-card" shadow="hover">
      <template #header>
        <div class="card-header">
          <span>MetaCryptoOnline 邮箱验证</span>
        </div>
      </template>
      <div class="verify-content">
        <div v-if="loading" class="status-box loading">
          <el-icon class="is-loading"><Loading /></el-icon>
          <p>正在验证您的邮箱，请稍候...</p>
        </div>
        <div v-else-if="success" class="status-box success">
          <el-icon color="#67C23A"><CircleCheckFilled /></el-icon>
          <p>{{ message }}</p>
          <el-button type="primary" @click="goToLogin" style="margin-top: 20px;">去登录</el-button>
        </div>
        <div v-else class="status-box error">
          <el-icon color="#F56C6C"><CircleCloseFilled /></el-icon>
          <p>{{ message }}</p>
          <el-button @click="goToLogin" style="margin-top: 20px;">返回登录页</el-button>
        </div>
      </div>
    </el-card>
  </div>
</template>

<script setup>
import { ref, onMounted } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import request from '@/utils/request'
import { CircleCheckFilled, CircleCloseFilled, Loading } from '@element-plus/icons-vue'

const route = useRoute()
const router = useRouter()

const loading = ref(true)
const success = ref(false)
const message = ref('')

onMounted(() => {
  const token = route.query.token
  if (!token) {
    loading.value = false
    success.value = false
    message.value = '验证链接无效或缺失 token 参数'
    return
  }

  request({
    url: '/verify',
    method: 'get',
    params: { token },
    headers: {
      isToken: false
    }
  }).then(res => {
    loading.value = false
    if (res.code === 200) {
      success.value = true
      message.value = '恭喜，邮箱验证成功！您现在可以正常登录系统了。'
    } else {
      success.value = false
      message.value = res.msg || '邮箱验证失败。'
    }
  }).catch(err => {
    loading.value = false
    success.value = false
    message.value = '服务器请求失败，请稍后再试。'
  })
})

function goToLogin() {
  router.push('/login')
}
</script>

<style scoped>
.verify-container {
  display: flex;
  justify-content: center;
  align-items: center;
  height: 100vh;
  background-color: #f3f4f6;
}

.verify-card {
  width: 480px;
  text-align: center;
}

.card-header {
  font-weight: bold;
  font-size: 18px;
  color: #333;
}

.status-box {
  padding: 40px 20px;
}

.status-box .el-icon {
  font-size: 64px;
  margin-bottom: 20px;
}

.status-box p {
  font-size: 16px;
  color: #606266;
  margin: 0;
}
</style>
