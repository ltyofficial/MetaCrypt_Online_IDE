import axios from 'axios'

const service = axios.create({
  // 若未配置 VITE_APP_BASE_API，则默认走 '/api'，由 Vite 代理到后端
  baseURL: import.meta.env.VITE_APP_BASE_API || '/api',
  timeout: 10000
})

service.interceptors.request.use(config => {
  const token = localStorage.getItem('token')
  if (token && config.headers) {
    config.headers['Authorization'] = 'Bearer ' + token
  }
  return config
})

service.interceptors.response.use(
  response => {
    const { status, data: res } = response
    // 非200的HTTP状态统一视为错误（如后端抛出202 Accepted异常）
    if (status !== 200) {
      const msg = (typeof res === 'object' && res !== null)
        ? (res.msg || res.message || `请求失败(${status})`)
        : `请求失败(${status})`
      const err = new Error(msg)
      err.name = 'BusinessError'
      err.status = status
      err.data = res
      err.code = (res && res.code) || status
      return Promise.reject(err)
    }
    // ruoyi 约定 code=200 正常
    if (res && res.code && res.code !== 200) {
      const msg = res.msg || res.message || '请求错误'
      const err = new Error(msg)
      err.name = 'BusinessError'
      err.status = status
      err.data = res
      err.code = res.code
      return Promise.reject(err)
    }
    return res
  },
  error => {
    return Promise.reject(error)
  }
)

export default service