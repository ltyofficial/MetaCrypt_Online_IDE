<template>
  <div class="layout">
    <Sidebar :current="current" @change="(v)=>current=v" />
    <div class="content">
      <header class="top">
        <h2 class="greet">嗨，{{ userName }}</h2>
      </header>
      <section class="view">
        <component :is="currentView" />
      </section>
    </div>
  </div>
</template>

<script>
import { ref, computed, defineAsyncComponent } from 'vue'
import Sidebar from './Sidebar.vue'
// 异步加载真实编辑器视图，避免初始加载生成器模块
const EditorView = defineAsyncComponent(() => import('../views/EditorView.vue'))
import ResourcesView from '../views/ResourcesView.vue'
import TasksView from '../views/TasksView.vue'

export default {
  components: { Sidebar },
  setup() {
    const current = ref('editor')
    const userName = ref(localStorage.getItem('userName') || '游客')
    const currentView = computed(() => {
      if (current.value === 'resources') return ResourcesView
      if (current.value === 'tasks') return TasksView
      return EditorView
    })
    return { current, currentView, userName }
  }
}
</script>

<style scoped>
.layout { display:flex; height:100vh; background:#0b1220; color:#cfe3ff; }
.content { flex:1; margin-left:80px; display:flex; flex-direction:column; }
.top { height:56px; display:flex; align-items:center; padding:0 20px; border-bottom:1px solid #182243; }
.greet { font-size:18px; }
.view { flex:1; overflow:auto; padding:16px; }

@media (max-width: 768px) {
  .content { margin-left:64px; }
}
</style>