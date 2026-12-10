import { createHash } from 'node:crypto'
import { cp, mkdir, readFile, readdir, rm, writeFile } from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const output = path.join(root, 'dist-public')
const contentDir = path.join(root, 'content')
const workspace = JSON.parse(await readFile(path.join(contentDir, 'workspace.json'), 'utf8'))
const pages = Array.isArray(workspace.pages) ? workspace.pages : []
if (!pages.length) throw new Error('No notes found in content/workspace.json')

const escapeHtml = value => String(value ?? '').replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;').replaceAll("'", '&#39;')
const safeId = id => {
  const value = String(id || '')
  if (!/^[a-zA-Z0-9_-]+$/.test(value)) throw new Error(`Unsafe page id: ${value}`)
  return value
}
const hash = bytes => createHash('sha256').update(bytes).digest('hex')
const imageRoot = path.join(contentDir, 'images')
const imageFiles = await readdir(imageRoot).catch(() => [])
const imageByHash = new Map()
for (const name of imageFiles) {
  const bytes = await readFile(path.join(imageRoot, name))
  imageByHash.set(hash(bytes), name)
}

function sanitizeHtml(source, relativePrefix) {
  let html = String(source || '')
    .replace(/<!--[\s\S]*?-->/g, '')
    .replace(/<(script|style|iframe|object|embed|form|svg|video|audio)\b[^>]*>[\s\S]*?<\/\1\s*>/gi, '')
    .replace(/<(script|style|iframe|object|embed|form|svg|video|audio)\b[^>]*\/?>/gi, '')
    .replace(/\s+on[a-z]+\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)/gi, '')
  const allowed = new Set(['p','div','br','h1','h2','h3','h4','h5','h6','ul','ol','li','strong','b','em','i','u','s','del','span','font','mark','a','blockquote','pre','code','hr','img','figure','figcaption','table','thead','tbody','tr','th','td','input','details','summary'])
  html = html.replace(/<\/?([a-z][a-z0-9-]*)\b([^>]*)>/gi, (whole, rawTag, rawAttrs) => {
    const tag = rawTag.toLowerCase()
    if (!allowed.has(tag)) return ''
    if (whole.startsWith('</')) return `</${tag}>`
    if (tag === 'input') return '<input type="checkbox" disabled>'
    if (['br','hr','img'].includes(tag)) {
      const attrs = readAttributes(rawAttrs, tag, relativePrefix)
      return `<${tag}${attrs}>`
    }
    return `<${tag}${readAttributes(rawAttrs, tag, relativePrefix)}>`
  })
  return html
}

function readAttributes(source, tag, relativePrefix) {
  const attrs = []
  const matches = source.matchAll(/([a-zA-Z_:][\w:.-]*)\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+))/g)
  for (const match of matches) {
    const name = match[1].toLowerCase(), value = match[2] ?? match[3] ?? match[4] ?? ''
    if (name.startsWith('on') || name === 'style' && !['span','font','mark','div'].includes(tag)) continue
    if (name === 'style') {
      const styles = []
      const safeProperties = new Set(['color','background-color','display','align-items','justify-content','flex','flex-direction','flex-wrap','flex-shrink','gap','padding','padding-top','padding-right','padding-bottom','padding-left','margin','margin-top','margin-right','margin-bottom','margin-left','border-radius','font-size','font-weight','font-style','font-family','line-height','text-align','white-space','overflow-wrap','max-width','width','height'])
      for (const declaration of value.split(';')) {
        const colon = declaration.indexOf(':')
        if (colon < 0) continue
        const key = declaration.slice(0, colon).trim().toLowerCase(), style = declaration.slice(colon + 1).trim()
        if (!safeProperties.has(key) || !style || /[{};]/.test(style) || /url\s*\(|expression\s*\(/i.test(style) || !/^[\w\s#(),.%"'\-+]+$/.test(style)) continue
        styles.push(`${key}:${style}`)
      }
      if (styles.length) attrs.push(`style="${escapeHtml(styles.join(';'))}"`)
      continue
    }
    if (name === 'class') {
      const safe = value.split(/\s+/).filter(item => ['callout','todo-block','equation-block','synced-block','synced-label','synced-content','toggle-content','cl-list-item','cl-list-number-circle','cl-list-item-body','cl-list-item-main-row','cl-list-item-title-group','cl-list-item-title','cl-list-item-badge','cl-list-item-trailing','cl-list-item-value'].includes(item))
      if (safe.length) attrs.push(`class="${safe.join(' ')}"`)
      continue
    }
    if (name === 'href' && tag === 'a') {
      if (/^\s*javascript:/i.test(value)) continue
      if (/^(https?:|mailto:|#|\.\/|\.\.\/)/i.test(value)) attrs.push(`href="${escapeHtml(value)}"`)
      continue
    }
    if (name === 'src' && tag === 'img') {
      let src = value
      const data = value.match(/^data:image\/(?:png|jpe?g|gif|webp);base64,([\da-z+/=]+)$/i)
      if (data) {
        const file = imageByHash.get(hash(Buffer.from(data[1], 'base64')))
        if (!file) continue
        src = `${relativePrefix}images/${encodeURIComponent(file)}`
      } else if (/^(\.\.\/)?images\//.test(value)) src = `${relativePrefix}images/${encodeURIComponent(path.basename(value))}`
      else if (!/^(https?:|\/)/i.test(value)) continue
      if (/^\s*javascript:/i.test(src)) continue
      attrs.push(`src="${escapeHtml(src)}"`)
      continue
    }
    if (['alt','title','width','height','colspan','rowspan'].includes(name) && /^[\w -]{0,200}$/.test(value)) attrs.push(`${name}="${escapeHtml(value)}"`)
    if (name === 'color' && /^(#[\da-f]{3,8}|[a-z]{1,24})$/i.test(value)) attrs.push(`color="${escapeHtml(value)}"`)
  }
  return attrs.length ? ` ${attrs.join(' ')}` : ''
}

function linkFor(id, atRoot) { return atRoot ? `publish/${safeId(id)}.html` : `${safeId(id)}.html` }
function renderTree(parentId, activeId, atRoot, seen = new Set(), depth = 0) {
  const activePage = pages.find(item => item.id === activeId)
  const activePath = new Set(activePage ? breadcrumbs(activePage).map(item => item.id) : [])
  return pages.filter(page => (page.parentId ?? null) === parentId).map(page => {
    if (seen.has(page.id)) return ''
    const nextSeen = new Set(seen).add(page.id)
    const children = pages.some(item => item.parentId === page.id)
    const row = `<span class="published-nav-toggle">${children ? '›' : ''}</span><a href="${linkFor(page.id, atRoot)}"><span>${escapeHtml(page.icon || '✳')}</span><span>${escapeHtml(page.title || 'Untitled')}</span></a>`
    const item = `<div class="published-nav-row ${page.id === activeId ? 'active' : ''}" style="padding-left:${8 + depth * 13}px">${row}</div>`
    if (!children) return item
    return `${item}${activePath.has(page.id) ? `<div>${renderTree(page.id, activeId, atRoot, nextSeen, depth + 1)}</div>` : ''}`
  }).join('')
}
function breadcrumbs(page) {
  const parts = [], seen = new Set()
  let item = page
  while (item && !seen.has(item.id)) {
    seen.add(item.id); parts.unshift(item)
    item = pages.find(candidate => candidate.id === item.parentId)
  }
  return parts
}

const builtAssets = path.join(root, 'dist', 'assets')
const assetFiles = await readdir(builtAssets)
const stylesheet = assetFiles.find(name => /^index-.*\.css$/.test(name))
if (!stylesheet) throw new Error('Vite did not produce the published stylesheet')

await rm(output, { recursive: true, force: true })
await mkdir(path.join(output, 'publish'), { recursive: true })
await mkdir(path.join(output, 'images'), { recursive: true })
await cp(builtAssets, path.join(output, 'assets'), { recursive: true })
for (const name of imageFiles) await cp(path.join(imageRoot, name), path.join(output, 'images', name))
await writeFile(path.join(output, '.nojekyll'), '')

const currentPage = pages.find(page => page.id === workspace.currentId) || pages[0]
function renderPage(page, atRoot) {
  const prefix = atRoot ? '' : '../'
  const cssPath = `${prefix}assets/${encodeURIComponent(stylesheet)}`
  const crumbs = breadcrumbs(page).map((item, index) => `${index ? '<span> / </span>' : ''}<a href="${linkFor(item.id, atRoot)}">${escapeHtml(item.title || 'Untitled')}</a>`).join('')
  const children = pages.filter(item => item.parentId === page.id)
  const subpages = children.length ? `<section class="published-subpages"><h2>Subpages</h2>${children.map(item => `<a href="${linkFor(item.id, atRoot)}"><span>${escapeHtml(item.icon || '✳')}</span>${escapeHtml(item.title || 'Untitled')} <span style="margin-left:auto">›</span></a>`).join('')}</section>` : ''
  const nav = renderTree(null, page.id, atRoot)
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="theme-color" content="#faf9f6"><meta name="description" content="${escapeHtml(page.title || 'Published notes')}"><title>${escapeHtml(page.title || 'Untitled')} — Paper</title><link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin><link href="https://fonts.googleapis.com/css2?family=DM+Sans:wght@400;500;600;700&family=Manrope:wght@400;500;600;700;800&display=swap" rel="stylesheet"><link rel="stylesheet" href="${cssPath}"></head><body><div class="published-app"><aside class="published-sidebar"><a class="published-sidebar-brand" href="${atRoot ? './index.html' : '../index.html'}">p<span>.</span> Paper <small>Published pages</small></a><div class="published-tree-heading">PAGES</div><nav class="published-tree"><div>${nav}</div></nav></aside><main class="published-shell"><header class="published-topbar"><a class="published-brand" href="${atRoot ? './index.html' : '../index.html'}">p<span>.</span> Paper</a><span class="read-only-badge">READ ONLY</span></header><div class="published-container"><div class="published-cover"></div><article class="published-page"><div class="published-breadcrumbs">${crumbs}</div><div class="published-icon">${escapeHtml(page.icon || '✳')}</div><h1>${escapeHtml(page.title || 'Untitled')}</h1><div class="published-meta">Published from Paper <span>·</span> Read-only view</div><div class="published-content">${sanitizeHtml(page.html, prefix)}</div>${subpages}</article></div><footer class="published-footer">Made with <a href="${atRoot ? './index.html' : '../index.html'}">Paper</a></footer></main></div></body></html>`
}
for (const page of pages) {
  await writeFile(path.join(output, 'publish', `${safeId(page.id)}.html`), renderPage(page, false))
}
await writeFile(path.join(output, 'index.html'), renderPage(currentPage, true))

console.log(`Built a read-only site for ${pages.length} pages in dist-public/`)
