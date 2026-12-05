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
      for (const declaration of value.split(';')) {
        const pair = declaration.split(':')
        if (pair.length < 2) continue
        const key = pair.shift().trim().toLowerCase(), color = pair.join(':').trim()
        if (['color','background-color'].includes(key) && /^(#[\da-f]{3,8}|[a-z]{1,24}|rgba?\([\d\s,.%]+\))$/i.test(color)) styles.push(`${key}:${color}`)
      }
      if (styles.length) attrs.push(`style="${escapeHtml(styles.join(';'))}"`)
      continue
    }
    if (name === 'class') {
      const safe = value.split(/\s+/).filter(item => ['callout','todo-block','equation-block','synced-block','synced-label','synced-content','toggle-content'].includes(item))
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
function renderTree(parentId, activeId, atRoot, seen = new Set()) {
  const activePage = pages.find(item => item.id === activeId)
  const activePath = new Set(activePage ? breadcrumbs(activePage).map(item => item.id) : [])
  return pages.filter(page => (page.parentId ?? null) === parentId).map(page => {
    if (seen.has(page.id)) return ''
    const nextSeen = new Set(seen).add(page.id)
    const children = pages.some(item => item.parentId === page.id)
    const row = `<span class="chevron ${children ? '' : 'blank'}">${children ? '›' : ''}</span><a href="${linkFor(page.id, atRoot)}"><span>${escapeHtml(page.icon || '✳')}</span><span>${escapeHtml(page.title || 'Untitled')}</span></a>`
    if (!children) return `<li><div class="tree-row ${page.id === activeId ? 'active' : ''}">${row}</div></li>`
    return `<li><details class="tree-item ${page.id === activeId ? 'active' : ''}" ${activePath.has(page.id) ? 'open' : ''}><summary class="tree-row">${row}</summary><ul>${renderTree(page.id, activeId, atRoot, nextSeen)}</ul></details></li>`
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

const styles = `*{box-sizing:border-box}body{margin:0;background:#faf9f6;color:#292a25;font:14px/1.75 system-ui,-apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif}.layout{display:flex;min-height:100vh}.sidebar{position:sticky;top:0;width:245px;height:100vh;flex:none;display:flex;flex-direction:column;padding:19px 12px 12px;background:#f7f6f3;border-right:1px solid #eeede8}.page-nav{flex:1;min-height:0}.page-nav>summary{display:none}.page-nav:not([open])>.page-nav-popover{display:block}.page-nav-popover{height:calc(100vh - 75px);display:block}.brand{padding:0 8px;text-decoration:none;color:#373832;font-weight:750;font-size:15px}.brand b{color:#b99a70}.caption{margin:24px 8px 9px;color:#a09f96;font-size:10px;letter-spacing:1.1px;font-weight:700}.tree{flex:1;overflow:auto}.tree ul{list-style:none;margin:0;padding:0}.tree ul ul{padding-left:15px}summary.tree-row{list-style:none}summary.tree-row::-webkit-details-marker{display:none}.tree-row{height:34px;display:flex;align-items:center;gap:3px;border-radius:5px;padding-right:6px}.tree-row:hover,.tree-item.active>summary.tree-row,.tree-row.active{background:#eae9e3}.tree-row>a{min-width:0;flex:1;display:flex;align-items:center;gap:7px;color:#5e6059;text-decoration:none;font-size:12px}.tree-item.active>summary.tree-row>a,.tree-row.active>a{color:#292a27}.tree-row>a span:last-child{white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.chevron{width:17px;text-align:center;color:#999a91;font-size:18px}.chevron.blank{width:17px}.tree-item[open]>summary .chevron{transform:rotate(90deg)}.content{width:min(900px,calc(100% - 40px));min-height:calc(100vh - 38px);margin:19px auto;background:white;border:1px solid #efeee9;border-radius:9px;overflow:hidden;box-shadow:0 8px 34px #38342608}.cover{height:150px;background:linear-gradient(120deg,#dfe5dc,#ece6d8 55%,#eee0d0);position:relative;overflow:hidden}.cover:before,.cover:after{content:"";position:absolute;border-radius:50%;opacity:.42}.cover:before{width:240px;height:240px;right:24%;top:-150px;background:#bcc9ba}.cover:after{width:190px;height:190px;right:8%;bottom:-125px;background:#d9bd9a}.article{max-width:700px;margin:auto;padding:0 42px 65px}.crumbs{padding-top:20px;display:flex;gap:8px;flex-wrap:wrap;color:#aaa99f;font-size:11px}.crumbs a{color:#8d8e85;text-decoration:none}.icon{margin-top:20px;font-size:36px;line-height:1}.article h1{margin:12px 0 8px;font-size:38px;line-height:1.2;letter-spacing:-1.5px;overflow-wrap:anywhere}.meta{padding-bottom:21px;border-bottom:1px solid #f0efe9;color:#a2a198;font-size:10px}.body{padding-top:22px;color:#484943;overflow-wrap:anywhere}.body p{margin:0 0 12px}.body h1,.body h2,.body h3,.body h4,.body h5,.body h6{color:#292a25;line-height:1.35;margin:24px 0 10px}.body h1{font-size:30px}.body h2{font-size:25px}.body h3{font-size:20px}.body h4,.body h5,.body h6{font-size:17px}.body ul{list-style:disc}.body ol{list-style:decimal}.body ul,.body ol{padding-left:27px;margin:6px 0 15px}.body li::marker{color:#7d8974}.body blockquote{margin:15px 0;padding:9px 15px;border-left:3px solid #9ca98f;background:#f7f8f5;color:#74796c}.body a{color:#6f8467}.body img{max-width:100%;max-height:600px;object-fit:contain;border-radius:6px}.body figure{margin:16px 0}.body figcaption{text-align:center;color:#999;font-size:10px}.body pre{padding:14px;border:1px solid #ecebe5;border-radius:7px;background:#f6f5f1;white-space:pre-wrap;overflow:auto;font:12px/1.7 ui-monospace,monospace}.body table{width:100%;border-collapse:collapse;margin:15px 0;font-size:12px}.body th,.body td{border:1px solid #e7e6df;padding:8px;text-align:left}.body th{background:#f7f6f2}.body .callout{display:flex;gap:10px;margin:14px 0;padding:12px 14px;border:1px solid #efeee5;border-radius:7px;background:#f7f6f1}.body .todo-block{display:flex;gap:8px}.body .equation-block{padding:14px 18px;margin:12px 0;background:#f7f6f2;border-radius:6px;text-align:center;font-family:ui-monospace,monospace}.subpages{margin-top:34px;padding-top:18px;border-top:1px solid #efeee9}.subpages h2{font-size:16px}.subpages a{min-height:39px;padding:8px 10px;margin:4px 0;display:flex;align-items:center;gap:9px;border:1px solid #eeede7;border-radius:6px;text-decoration:none;color:#55564f;font-size:12px}.footer{text-align:center;padding:17px;color:#aaa99f;font-size:10px}@media(max-width:760px){.layout{display:block}.sidebar{position:sticky;top:0;z-index:5;display:flex;flex-direction:row;align-items:center;justify-content:space-between;width:100%;height:58px;padding:0 14px;background:#f7f6f3;border:0;border-bottom:1px solid #eeede8}.brand{padding:0}.page-nav{position:relative}.page-nav>summary{display:flex;height:34px;display:flex;align-items:center;gap:10px;padding:0 12px;border:1px solid #e5e4de;border-radius:6px;background:#fff;color:#55564f;list-style:none;font-size:12px}.page-nav>summary::-webkit-details-marker{display:none}.page-nav>summary:after{content:"⌄";color:#999}.page-nav:not([open])>.page-nav-popover{display:none}.page-nav-popover{position:absolute;top:42px;right:0;width:min(340px,calc(100vw - 20px));max-height:65vh;overflow:auto;padding:12px;background:#fff;border:1px solid #e9e8e2;border-radius:8px;box-shadow:0 14px 35px #25241e20}.page-nav[open] .page-nav-popover{display:block;height:auto}.page-nav-popover .caption{margin:2px 7px 8px}.tree{max-height:54vh}.content{width:calc(100% - 14px);min-height:calc(100vh - 120px);margin:7px auto;border-radius:6px}.cover{height:110px}.article{padding:0 20px 45px}.article h1{font-size:30px}}`

await rm(output, { recursive: true, force: true })
await mkdir(path.join(output, 'publish'), { recursive: true })
await mkdir(path.join(output, 'images'), { recursive: true })
for (const name of imageFiles) await cp(path.join(imageRoot, name), path.join(output, 'images', name))
await writeFile(path.join(output, '.nojekyll'), '')

const currentPage = pages.find(page => page.id === workspace.currentId) || pages[0]
function renderPage(page, atRoot) {
  const prefix = atRoot ? '' : '../'
  const crumbs = breadcrumbs(page).map((item, index) => `${index ? '<span> / </span>' : ''}<a href="${linkFor(item.id, atRoot)}">${escapeHtml(item.title || 'Untitled')}</a>`).join('')
  const children = pages.filter(item => item.parentId === page.id)
  const subpages = children.length ? `<section class="subpages"><h2>Subpages</h2>${children.map(item => `<a href="${linkFor(item.id, atRoot)}"><span>${escapeHtml(item.icon || '✳')}</span>${escapeHtml(item.title || 'Untitled')} <span style="margin-left:auto">›</span></a>`).join('')}</section>` : ''
  const nav = renderTree(null, page.id, atRoot)
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="theme-color" content="#faf9f6"><meta name="description" content="${escapeHtml(page.title || 'Published notes')}"><title>${escapeHtml(page.title || 'Untitled')} — Paper</title><style>${styles}</style></head><body><div class="layout"><aside class="sidebar"><a class="brand" href="${atRoot ? './index.html' : '../index.html'}">p<span><b>.</b></span> Paper</a><details class="page-nav"><summary>Pages</summary><div class="page-nav-popover"><div class="caption">PUBLISHED PAGES</div><nav class="tree"><ul>${nav}</ul></nav></div></details></aside><main class="content"><div class="cover"></div><article class="article"><nav class="crumbs">${crumbs}</nav><div class="icon">${escapeHtml(page.icon || '✳')}</div><h1>${escapeHtml(page.title || 'Untitled')}</h1><div class="meta">Published from Paper <span>·</span> Read-only view</div><div class="body">${sanitizeHtml(page.html, prefix)}</div>${subpages}</article><footer class="footer">Made with Paper</footer></main></div></body></html>`
}
for (const page of pages) {
  await writeFile(path.join(output, 'publish', `${safeId(page.id)}.html`), renderPage(page, false))
}
await writeFile(path.join(output, 'index.html'), renderPage(currentPage, true))

console.log(`Built a read-only site for ${pages.length} pages in dist-public/`)
