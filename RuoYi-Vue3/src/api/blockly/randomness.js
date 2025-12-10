import request from '@/utils/request'

// 启动随机性测试任务
export function startRandomnessTest(data) {
  return request({
    url: '/blockly/randomness/run',
    method: 'post',
    data
  })
}

// 启动随机性测试任务（适配器）
export function startRandomnessAdapter(data) {
  return request({
    url: '/blockly/randomness/start',
    method: 'post',
    data
  })
}

// 根据项目建议适配器
export function suggestAdapter(projectId) {
  return request({
    url: `/blockly/randomness/suggest/${projectId}`,
    method: 'get'
  })
}

// 查询任务状态
export function getRandomnessStatus(jobId) {
  return request({
    url: `/blockly/randomness/status/${jobId}`,
    method: 'get'
  })
}

// 获取任务结果
export function getRandomnessResult(jobId) {
  return request({
    url: `/blockly/randomness/result/${jobId}`,
    method: 'get'
  })
}

// 获取任务列表（运行中 + 历史）
export function getRandomnessTasks() {
  return request({
    url: '/blockly/randomness/tasks',
    method: 'get'
  })
}

// 删除随机性任务（按 jobId 删除数据库记录）
export function deleteRandomnessTask(jobId) {
  // 优先尝试不带前缀的路由；若 404，则回退到带 /api 前缀的路由
  return request({
    url: `/blockly/randomness/delete/${jobId}`,
    method: 'post'
  }).catch(err => {
    const msg = (err && err.message) || ''
    if (msg && msg.includes('系统接口404异常')) {
      return request({
        url: `/api/blockly/randomness/delete/${jobId}`,
        method: 'post'
      })
    }
    throw err
  })
}
