<template>
  <div class="verify-container">
    <el-card class="verify-card" shadow="hover">
      <template #header>
        <div class="card-header">
          <span>MetaCrypto Online Email Verification</span>
        </div>
      </template>
      <div class="verify-content">
        <div v-if="loading" class="status-box loading">
          <el-icon class="is-loading"><Loading /></el-icon>
          <p>Verifying your email, please wait...</p>
        </div>
        <div v-else-if="success" class="status-box success">
          <el-icon color="#67C23A"><CircleCheckFilled /></el-icon>
          <p>{{ message }}</p>
          <el-button type="primary" @click="goToLogin" style="margin-top: 20px;">Go to Login</el-button>
        </div>
        <div v-else class="status-box error">
          <el-icon color="#F56C6C"><CircleCloseFilled /></el-icon>
          <p>{{ message }}</p>
          <el-button @click="goToLogin" style="margin-top: 20px;">Back to Login</el-button>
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
    message.value = 'The verification link is invalid or missing the token parameter.'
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
      message.value = 'Email verification succeeded. You can now log in normally.'
    } else {
      success.value = false
      message.value = res.msg || 'Email verification failed.'
    }
  }).catch(err => {
    loading.value = false
    success.value = false
    message.value = 'The server request failed. Please try again later.'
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
