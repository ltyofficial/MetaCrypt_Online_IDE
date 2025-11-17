<template>
  <aside class="sidebar">
    <div class="logo">16</div>
    <nav>
      <button :class="['nav-item', current==='editor' && 'active']" @click="$emit('change','editor')">
        <span class="icon">⌘</span>
        <span class="text">编辑器</span>
      </button>
      <button :class="['nav-item', current==='resources' && 'active']" @click="$emit('change','resources')">
        <span class="icon">✦</span>
        <span class="text">资源</span>
      </button>
      <button :class="['nav-item', current==='tasks' && 'active']" @click="$emit('change','tasks')">
        <span class="icon">▤</span>
        <span class="text">任务</span>
      </button>
    </nav>
  </aside>
  
</template>

<script>
export default {
  props: { current: { type: String, default: 'editor' } },
  emits: ['change']
}
</script>

<style scoped>
.sidebar {
  position: fixed;
  left: 0; top: 0; bottom: 0;
  width: 80px;
  background: #0f172a;
  border-right: 1px solid #182243;
  display: flex;
  flex-direction: column;
  align-items: center;
  padding-top: 16px;
  gap: 12px;
}
.logo {
  width: 36px; height: 36px; border-radius: 8px; background: #2bd1ff; color:#00131f; font-weight: 800;
  display:flex; align-items:center; justify-content:center;
}
nav { margin-top: 12px; display:flex; flex-direction:column; gap:8px; width:100%; align-items:center; }
.nav-item {
  width: 64px; height: 56px; border-radius: 12px; background: transparent; border: none; color: #cfe3ff;
  display:flex; flex-direction:column; align-items:center; justify-content:center; cursor:pointer; opacity:0.8;
}
.nav-item.active { background:#1e2a4a; opacity:1; }
.icon { font-size:18px; }
.text { font-size:12px; margin-top:4px; }

@media (max-width: 768px) {
  .sidebar { width: 64px; }
  .nav-item { width: 52px; height: 52px; }
}
</style>