import request from '../utils/request'

export function getCaptcha() {
  // ruoyi: GET /captchaImage
  return request({
    url: '/captchaImage',
    method: 'get'
  })
}

export function login(data) {
  // ruoyi: POST /login {username, password, code, uuid}
  return request({
    url: '/login',
    method: 'post',
    data
  })
}

export function register(data) {
  // ruoyi: POST /register {username, password, code, uuid}
  return request({
    url: '/register',
    method: 'post',
    data
  })
}

export function getInfo() {
  return request({ url: '/getInfo', method: 'get' })
}

export function logout() {
  return request({ url: '/logout', method: 'post' })
}