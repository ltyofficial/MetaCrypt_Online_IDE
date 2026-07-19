<template>
  <div class="docs-page">
    <section class="docs-hero">
      <div>
        <div class="eyebrow">Documentation Center</div>
        <h1>MetaCrypt Online Docs</h1>
        <p>
          This area hosts user guides, standards references, tutorials, and future release notes.
          Documents are registered in a unified docs catalog for in-platform browsing.
        </p>
      </div>
      <div class="docs-meta">
        <div class="meta-card">
          <div class="meta-label">Available Documents</div>
          <div class="meta-value">{{ documents.length }}</div>
        </div>
      </div>
    </section>

    <section class="docs-shell">
      <aside class="docs-sidebar">
        <div class="sidebar-title">Documents</div>
        <button
          v-for="doc in documents"
          :key="doc.id"
          class="doc-link"
          :class="{ active: activeId === doc.id }"
          @click="activeId = doc.id"
        >
          <span class="doc-name">{{ doc.title }}</span>
          <span class="doc-type">{{ doc.typeLabel }}</span>
          <span class="doc-desc">{{ doc.description }}</span>
        </button>
      </aside>

      <main class="docs-content">
        <div class="doc-toolbar">
          <div>
            <div class="doc-title">{{ activeDoc.title }}</div>
            <div class="doc-subtitle">{{ activeDoc.description }}</div>
          </div>
          <div class="doc-actions">
            <a class="doc-action" :href="activeDoc.path" target="_blank" rel="noopener noreferrer">Open File</a>
            <a class="doc-action" :href="activeDoc.path" :download="activeDoc.downloadName">Download</a>
          </div>
        </div>
        <div v-if="activeDoc.note" class="doc-note">{{ activeDoc.note }}</div>
        <article v-if="activeDoc.kind === 'markdown'" class="markdown-body" v-html="activeHtml"></article>
        <section v-else class="pdf-panel">
          <div class="pdf-hint">
            This document is provided as a PDF reference. Use the actions above to open it in a new tab or download it.
          </div>
          <iframe class="pdf-frame" :src="activeDoc.path"></iframe>
        </section>
      </main>
    </section>
  </div>
</template>

<script setup>
import { computed, onMounted, ref, watch } from 'vue'
import { markdownToHtml } from '@/utils/simpleMarkdown'

const documents = [
  {
    id: 'user-guide-en',
    title: 'USER_GUIDE.md',
    description: 'English user guide',
    typeLabel: 'Markdown',
    kind: 'markdown',
    path: '/docs/USER_GUIDE.md',
    downloadName: 'USER_GUIDE.md',
  },
  {
    id: 'user-guide-zh',
    title: '用户指南.md',
    description: '中文用户指南',
    typeLabel: 'Markdown',
    kind: 'markdown',
    path: '/docs/用户指南.md',
    downloadName: '用户指南.md',
  },
  {
    id: 'fips-180-4',
    title: 'Secure Hash Standard.pdf',
    description: 'Secure Hash Standard reference document',
    typeLabel: 'PDF',
    kind: 'pdf',
    path: '/docs/Secure%20Hash%20Standard.pdf',
    downloadName: 'Secure Hash Standard.pdf',
    note: 'FIPS PUB 180-4',
  },
]

const activeId = ref(documents[0].id)
const activeDoc = computed(() => documents.find(doc => doc.id === activeId.value) || documents[0])
const activeHtml = ref('<p>Loading document...</p>')

async function loadMarkdownDocument(doc) {
  if (!doc || doc.kind !== 'markdown') {
    activeHtml.value = ''
    return
  }
  try {
    const response = await fetch(doc.path)
    const text = await response.text()
    activeHtml.value = markdownToHtml(text)
  } catch (error) {
    activeHtml.value = '<p>Failed to load the document.</p>'
  }
}

watch(activeDoc, (doc) => {
  loadMarkdownDocument(doc)
}, { immediate: true })

onMounted(() => {
  loadMarkdownDocument(activeDoc.value)
})
</script>

<style scoped>
.docs-page {
  padding: 18px 20px 28px;
  background: var(--el-bg-color-page);
  color: var(--el-text-color-primary);
  min-height: calc(100vh - 120px);
  display: flex;
  flex-direction: column;
  gap: 20px;
}

.docs-hero {
  display: flex;
  justify-content: space-between;
  gap: 18px;
  padding: 24px 26px;
  border-radius: 18px;
  background: linear-gradient(135deg, var(--el-color-info) 0%, var(--el-color-primary-light-3) 100%);
  color: #fff;
  box-shadow: 0 14px 45px rgba(0, 0, 0, 0.12);
}

.eyebrow {
  font-size: 13px;
  font-weight: 600;
  letter-spacing: 0.08em;
  text-transform: uppercase;
  opacity: 0.9;
}

.docs-hero h1 {
  margin: 10px 0 12px;
  font-size: 30px;
}

.docs-hero p {
  margin: 0;
  max-width: 760px;
  line-height: 1.7;
  opacity: 0.96;
}

.docs-meta {
  display: flex;
  align-items: flex-start;
}

.meta-card {
  min-width: 180px;
  padding: 16px 18px;
  border-radius: 16px;
  background: rgba(255, 255, 255, 0.16);
  backdrop-filter: blur(8px);
}

.meta-label {
  font-size: 13px;
  opacity: 0.9;
}

.meta-value {
  margin-top: 8px;
  font-size: 32px;
  font-weight: 700;
}

.docs-shell {
  display: grid;
  grid-template-columns: 280px 1fr;
  gap: 20px;
  min-height: 620px;
}

.docs-sidebar,
.docs-content {
  background: var(--el-bg-color);
  border: 1px solid var(--el-border-color);
  border-radius: 16px;
  box-shadow: 0 8px 22px rgba(0, 0, 0, 0.04);
}

.docs-sidebar {
  padding: 18px;
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.sidebar-title {
  font-size: 15px;
  font-weight: 700;
}

.doc-link {
  display: flex;
  flex-direction: column;
  gap: 6px;
  width: 100%;
  padding: 14px 14px;
  text-align: left;
  border-radius: 14px;
  border: 1px solid var(--el-border-color);
  background: var(--el-fill-color-blank);
  color: var(--el-text-color-primary);
  cursor: pointer;
  transition: all .15s ease;
}

.doc-link:hover {
  transform: translateY(-2px);
  box-shadow: 0 10px 20px rgba(0, 0, 0, 0.06);
}

.doc-link.active {
  border-color: var(--el-color-primary);
  background: var(--el-color-primary-light-9);
}

.doc-name {
  font-size: 15px;
  font-weight: 700;
}

.doc-type {
  display: inline-flex;
  align-self: flex-start;
  padding: 3px 8px;
  border-radius: 999px;
  background: var(--el-fill-color-light);
  color: var(--el-text-color-secondary);
  font-size: 12px;
  font-weight: 600;
}

.doc-desc {
  font-size: 13px;
  color: var(--el-text-color-secondary);
}

.docs-content {
  padding: 22px 26px 28px;
  overflow: auto;
}

.doc-toolbar {
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  gap: 16px;
  padding-bottom: 18px;
  margin-bottom: 18px;
  border-bottom: 1px solid var(--el-border-color-light);
}

.doc-title {
  font-size: 24px;
  font-weight: 700;
}

.doc-subtitle {
  margin-top: 6px;
  font-size: 14px;
  color: var(--el-text-color-secondary);
}

.doc-actions {
  display: flex;
  gap: 10px;
  flex-wrap: wrap;
}

.doc-action {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-width: 102px;
  padding: 10px 14px;
  border-radius: 10px;
  background: var(--el-color-primary);
  color: #fff;
  text-decoration: none;
  font-size: 14px;
  font-weight: 600;
}

.doc-action:hover {
  opacity: 0.92;
}

.doc-note {
  display: inline-flex;
  margin-bottom: 14px;
  padding: 8px 12px;
  border-radius: 999px;
  background: var(--el-color-primary-light-9);
  color: var(--el-color-primary);
  font-size: 13px;
  font-weight: 700;
}

.pdf-panel {
  display: flex;
  flex-direction: column;
  gap: 14px;
}

.pdf-hint {
  font-size: 14px;
  color: var(--el-text-color-secondary);
}

.pdf-frame {
  width: 100%;
  min-height: 900px;
  border: 1px solid var(--el-border-color);
  border-radius: 12px;
  background: #fff;
}

.markdown-body {
  line-height: 1.8;
  color: var(--el-text-color-primary);
}

.markdown-body :deep(h1),
.markdown-body :deep(h2),
.markdown-body :deep(h3) {
  margin: 1.2em 0 0.6em;
  line-height: 1.35;
}

.markdown-body :deep(h1) {
  font-size: 30px;
}

.markdown-body :deep(h2) {
  font-size: 22px;
  padding-bottom: 0.25em;
  border-bottom: 1px solid var(--el-border-color-light);
}

.markdown-body :deep(h3) {
  font-size: 18px;
}

.markdown-body :deep(p) {
  margin: 0.9em 0;
}

.markdown-body :deep(ul),
.markdown-body :deep(ol) {
  margin: 0.8em 0 0.8em 1.4em;
  padding: 0;
}

.markdown-body :deep(li) {
  margin: 0.3em 0;
}

.markdown-body :deep(code) {
  padding: 0.15em 0.45em;
  border-radius: 6px;
  background: var(--el-fill-color-light);
  font-family: Consolas, Monaco, monospace;
  font-size: 0.92em;
}

.markdown-body :deep(table) {
  width: 100%;
  border-collapse: collapse;
  margin: 1.1em 0;
  font-size: 14px;
}

.markdown-body :deep(th),
.markdown-body :deep(td) {
  border: 1px solid var(--el-border-color);
  padding: 10px 12px;
  vertical-align: top;
  text-align: left;
}

.markdown-body :deep(th) {
  background: var(--el-fill-color-light);
  font-weight: 700;
}

.markdown-body :deep(hr) {
  border: 0;
  border-top: 1px solid var(--el-border-color-light);
  margin: 1.8em 0;
}

.markdown-body :deep(a) {
  color: var(--el-color-primary);
  text-decoration: none;
}

.markdown-body :deep(a:hover) {
  text-decoration: underline;
}

@media (max-width: 1000px) {
  .docs-shell {
    grid-template-columns: 1fr;
  }

  .docs-hero {
    flex-direction: column;
  }
}

@media (max-width: 768px) {
  .docs-page {
    padding: 14px;
  }

  .docs-content,
  .docs-sidebar {
    padding: 16px;
  }

  .doc-toolbar {
    flex-direction: column;
  }
}
</style>
