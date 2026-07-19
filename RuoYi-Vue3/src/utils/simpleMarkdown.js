function escapeHtml(text) {
  return String(text)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;')
}

function renderInline(text) {
  let html = escapeHtml(text)
  html = html.replace(/`([^`]+)`/g, '<code>$1</code>')
  html = html.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
  html = html.replace(/\[([^\]]+)\]\(([^)]+)\)/g, '<a href="$2" target="_blank" rel="noopener noreferrer">$1</a>')
  return html
}

function splitTableRow(line) {
  return line
    .trim()
    .replace(/^\|/, '')
    .replace(/\|$/, '')
    .split('|')
    .map(cell => cell.trim())
}

function isTableSeparator(line) {
  const cells = splitTableRow(line)
  return cells.length > 0 && cells.every(cell => /^:?-{3,}:?$/.test(cell))
}

export function markdownToHtml(markdown) {
  const lines = String(markdown || '').replace(/\r\n/g, '\n').split('\n')
  const html = []
  let i = 0

  while (i < lines.length) {
    const line = lines[i]
    const trimmed = line.trim()

    if (!trimmed) {
      i += 1
      continue
    }

    const heading = trimmed.match(/^(#{1,6})\s+(.*)$/)
    if (heading) {
      const level = heading[1].length
      html.push(`<h${level}>${renderInline(heading[2])}</h${level}>`)
      i += 1
      continue
    }

    if (/^-{3,}$/.test(trimmed)) {
      html.push('<hr>')
      i += 1
      continue
    }

    if (
      trimmed.startsWith('|') &&
      i + 1 < lines.length &&
      lines[i + 1].trim().startsWith('|') &&
      isTableSeparator(lines[i + 1])
    ) {
      const header = splitTableRow(lines[i]).map(renderInline)
      i += 2
      const rows = []
      while (i < lines.length && lines[i].trim().startsWith('|')) {
        rows.push(splitTableRow(lines[i]).map(renderInline))
        i += 1
      }
      html.push('<table><thead><tr>')
      header.forEach(cell => html.push(`<th>${cell}</th>`))
      html.push('</tr></thead>')
      if (rows.length > 0) {
        html.push('<tbody>')
        rows.forEach(row => {
          html.push('<tr>')
          row.forEach(cell => html.push(`<td>${cell}</td>`))
          html.push('</tr>')
        })
        html.push('</tbody>')
      }
      html.push('</table>')
      continue
    }

    if (/^- /.test(trimmed)) {
      html.push('<ul>')
      while (i < lines.length && /^- /.test(lines[i].trim())) {
        html.push(`<li>${renderInline(lines[i].trim().replace(/^- /, ''))}</li>`)
        i += 1
      }
      html.push('</ul>')
      continue
    }

    if (/^\d+\.\s+/.test(trimmed)) {
      html.push('<ol>')
      while (i < lines.length && /^\d+\.\s+/.test(lines[i].trim())) {
        html.push(`<li>${renderInline(lines[i].trim().replace(/^\d+\.\s+/, ''))}</li>`)
        i += 1
      }
      html.push('</ol>')
      continue
    }

    const paragraph = []
    while (i < lines.length) {
      const current = lines[i].trim()
      if (
        !current ||
        /^(#{1,6})\s+/.test(current) ||
        /^-{3,}$/.test(current) ||
        /^- /.test(current) ||
        /^\d+\.\s+/.test(current) ||
        (
          current.startsWith('|') &&
          i + 1 < lines.length &&
          lines[i + 1].trim().startsWith('|') &&
          isTableSeparator(lines[i + 1])
        )
      ) {
        break
      }
      paragraph.push(current)
      i += 1
    }
    html.push(`<p>${renderInline(paragraph.join(' '))}</p>`)
  }

  return html.join('')
}
