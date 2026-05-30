import auth from '@/plugins/auth'
import router, { constantRoutes, dynamicRoutes } from '@/router'
import { getRouters } from '@/api/menu'
import Layout from '@/layout/index'
import ParentView from '@/components/ParentView'
import InnerLink from '@/layout/components/InnerLink'

// 匹配views里面所有的.vue文件
const modules = import.meta.glob('./../../views/**/*.vue')

const usePermissionStore = defineStore(
  'permission',
  {
    state: () => ({
      routes: [],
      addRoutes: [],
      defaultRoutes: [],
      topbarRouters: [],
      sidebarRouters: []
    }),
    actions: {
      setRoutes(routes) {
        this.addRoutes = routes
        this.routes = constantRoutes.concat(routes)
      },
      setDefaultRoutes(routes) {
        this.defaultRoutes = constantRoutes.concat(routes)
      },
      setTopbarRoutes(routes) {
        this.topbarRouters = routes
      },
      setSidebarRouters(routes) {
        this.sidebarRouters = routes
      },
      generateRoutes(roles) {
        return new Promise(resolve => {
          // 向后端请求路由数据
          getRouters().then(res => {
            const sdata = JSON.parse(JSON.stringify(res.data))
            const rdata = JSON.parse(JSON.stringify(res.data))
            const defaultData = JSON.parse(JSON.stringify(res.data))
            const cleanedSdata = removeMenusByTitle(filterMenuGroupsByRole(sdata, roles), new Set(['若依官网']))
            const cleanedRdata = removeMenusByTitle(rdata, new Set(['若依官网']))
            const cleanedDefaultData = removeMenusByTitle(filterMenuGroupsByRole(defaultData, roles), new Set(['若依官网']))
            const sidebarRoutes = filterAsyncRouter(cleanedSdata)
            const rewriteRoutes = filterAsyncRouter(cleanedRdata, false, true)
            const defaultRoutes = filterAsyncRouter(cleanedDefaultData)
            const asyncRoutes = filterDynamicRoutes(dynamicRoutes)
            asyncRoutes.forEach(route => { router.addRoute('Layout', route) })
            this.setRoutes(rewriteRoutes)
            this.setSidebarRouters(constantRoutes.concat(sidebarRoutes))
            this.setDefaultRoutes(sidebarRoutes)
            this.setTopbarRoutes(defaultRoutes)
            resolve(rewriteRoutes)
          })
        })
      }
    }
  })

// 遍历后台传来的路由字符串，转换为组件对象
function filterAsyncRouter(asyncRouterMap, lastRouter = false, type = false) {
  return asyncRouterMap.filter(route => {
    // 展开 children 以适配顶部导航/侧边栏
    if (type && route.children) {
      route.children = filterChildren(route.children)
    }

    // 组件解析：顶层使用 Layout，子层使用 ParentView，避免嵌套布局
    if (route.component) {
      if (route.component === 'Layout') {
        route.component = lastRouter ? ParentView : Layout
      } else if (route.component === 'ParentView') {
        route.component = ParentView
      } else if (route.component === 'InnerLink') {
        route.component = InnerLink
      } else {
        route.component = loadView(route.component)
      }
    }

    // 递归处理子路由
    if (route.children) {
      route.children = filterAsyncRouter(route.children, route, type)
    }

    return true
  })
}

// 基于角色过滤一级菜单分组：非 admin 隐藏“系统管理/系统监控/系统工具”
function filterMenuGroupsByRole(routeList, roles) {
  const rs = Array.isArray(roles) ? roles.map(r => String(r).toLowerCase()) : []
  const isCommon = rs.some(r => r.includes('common') || r.includes('role_common') || r.includes('普通'))
  if (!isCommon || !Array.isArray(routeList)) return routeList
  const hiddenTitles = new Set(['系统管理', '系统监控', '系统工具'])
  return routeList.filter(r => {
    const title = r && r.meta && r.meta.title
    return !hiddenTitles.has(title)
  })
}

// 递归移除指定标题的菜单项（任意层级）
function removeMenusByTitle(routeList, titlesToRemove) {
  if (!Array.isArray(routeList)) return routeList
  return routeList
    .filter(r => {
      const title = r && r.meta && r.meta.title
      return !titlesToRemove.has(title)
    })
    .map(r => {
      if (Array.isArray(r.children) && r.children.length) {
        r.children = removeMenusByTitle(r.children, titlesToRemove)
      }
      return r
    })
}

// 将多层级 children 拆平，处理 ParentView 作为占位符的场景
function filterChildren(childrenMap, lastRouter = false) {
  const children = []
  childrenMap.forEach(el => {
    if (el.children && el.children.length) {
      if (el.component === 'ParentView') {
        el.children.forEach(c => {
          c.path = (el.path ? el.path + '/' : '') + c.path
          if (c.children && c.children.length) {
            children.push(...filterChildren(c.children, c))
          } else {
            children.push(c)
          }
        })
      } else {
        if (lastRouter) {
          el.path = lastRouter.path + '/' + el.path
        }
        children.push(el)
      }
    } else {
      if (lastRouter) {
        el.path = lastRouter.path + '/' + el.path
      }
      children.push(el)
    }
  })
  return children
}

// 动态路由遍历，验证是否具备权限
export function filterDynamicRoutes(routes) {
  const res = []
  routes.forEach(route => {
    if (route.permissions) {
      if (auth.hasPermiOr(route.permissions)) {
        res.push(route)
      }
    } else if (route.roles) {
      if (auth.hasRoleOr(route.roles)) {
        res.push(route)
      }
    }
  })
  return res
}

export const loadView = (view) => {
  let res
  for (const path in modules) {
    const dir = path.split('views/')[1].split('.vue')[0]
    if (dir === view) {
      res = () => modules[path]()
    }
  }
  return res
}

export default usePermissionStore
