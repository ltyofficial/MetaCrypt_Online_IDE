import request from '../utils/request'

// 保存区块项目
export function saveProject(data) {
  return request({
    url: '/blockly/project/save',
    method: 'post',
    data
  })
}

// 按ID查询区块项目
export function getProject(projectId) {
  return request({
    url: `/blockly/project/get/${projectId}`,
    method: 'get'
  })
}

// 查询当前用户的项目列表
export function listProjects() {
  return request({
    url: '/blockly/project/list',
    method: 'get'
  })
}

// 重命名项目
export function renameProject(data) {
  return request({
    url: '/blockly/project/rename',
    method: 'put',
    data
  })
}

// 删除项目
export function deleteProject(projectId) {
  return request({
    url: `/blockly/project/delete/${projectId}`,
    method: 'delete'
  })
}