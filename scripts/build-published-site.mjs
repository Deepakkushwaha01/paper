import { createHash } from 'node:crypto'
import { cp, mkdir, readFile, readdir, rm, writeFile } from 'node:fs/promises'
import path from 'node:path'
import { preservedContentClasses, sanitizeInlineStyle } from '../src/content-style-policy.js'
import { fileURLToPath } from 'node:url'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const output = path.join(root, 'dist-public')
const contentDir = path.join(root, 'content')
const currentWorkspace = JSON.parse(await readFile(path.join(contentDir, 'workspace.json'), 'utf8'))
const workspaceRoot = path.join(contentDir, 'workspaces')
const workspaceFiles = await readdir(workspaceRoot).catch(() => [])
const storedWorkspaces = await Promise.all(workspaceFiles.filter(name => name.endsWith('.json')).map(async name => {
  const data = JSON.parse(await readFile(path.join(workspaceRoot, name), 'utf8'))
  return { id: data.workspaceId || name.replace(/\.json$/i, ''), name: data.workspaceName || name.replace(/\.json$/i, ''), data }
}))
const allWorkspaces = new Map()
// workspace.json is the legacy single-workspace snapshot. Prefer the newer
// per-workspace file when both contain the same workspace ID.
for (const [index, item] of [{ id: currentWorkspace.workspaceId || 'personal', name: currentWorkspace.workspaceName || 'Personal workspace', data: currentWorkspace }, ...storedWorkspaces].entries()) {
  const createdAt = Number.isFinite(Number(item.data.workspaceCreatedAt)) && item.data.workspaceCreatedAt !== undefined
    ? Number(item.data.workspaceCreatedAt)
    : item.id === 'personal' ? 0 : index + 1
  allWorkspaces.set(item.id, { ...item, createdAt, name: item.name === item.id ? item.id.replace(/[-_]/g, ' ') : item.name })
}
const publishedWorkspaces = [...allWorkspaces.values()].sort((a, b) => a.createdAt - b.createdAt)
if (!publishedWorkspaces.length) throw new Error('No workspaces found to publish')
const workspacesWithPages = publishedWorkspaces.filter(item => Array.isArray(item.data.pages) && item.data.pages.length)
const primaryWorkspace = workspacesWithPages.find(item => item.id === (currentWorkspace.workspaceId || 'personal')) || workspacesWithPages[0] || publishedWorkspaces.find(item => item.id === (currentWorkspace.workspaceId || 'personal')) || publishedWorkspaces[0]
let workspace = primaryWorkspace.data
let pages = workspace.pages

const escapeHtml = value => String(value ?? '').replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;').replaceAll("'", '&#39;')
const safeId = id => {
  const value = String(id || '')
  if (!/^[a-zA-Z0-9_-]+$/.test(value)) throw new Error(`Unsafe page id: ${value}`)
  return value
}
function searchableText(html) {
  return String(html || '')
    .replace(/<(script|style)\b[^>]*>[\s\S]*?<\/\1\s*>/gi, ' ')
    .replace(/<[^>]*>/g, ' ')
    .replace(/&nbsp;|&#160;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&lt;/gi, '<')
    .replace(/&gt;/gi, '>')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&apos;/gi, "'")
    .replace(/&#x([\da-f]+);/gi, (_, value) => String.fromCodePoint(parseInt(value, 16)))
    .replace(/&#(\d+);/g, (_, value) => String.fromCodePoint(Number(value)))
    .replace(/\s+/g, ' ')
    .trim()
}
const hash = bytes => createHash('sha256').update(bytes).digest('hex')
const imageRoot = path.join(contentDir, 'images')
const imageFiles = await readdir(imageRoot).catch(() => [])
const imageByHash = new Map()
const embeddedImages = new Map()
for (const name of imageFiles) {
  const bytes = await readFile(path.join(imageRoot, name))
  imageByHash.set(hash(bytes), name)
}
for (const item of publishedWorkspaces) {
  for (const page of item.data.pages) {
    const html = String(page.html || '')
    for (const match of html.matchAll(/data:image\/(png|jpe?g|gif|webp|svg\+xml);base64,([\da-z+/=]+)/gi)) {
      const bytes = Buffer.from(match[2], 'base64')
      const digest = hash(bytes)
      if (!imageByHash.has(digest)) {
        const ext = match[1].toLowerCase().replace('jpeg', 'jpg').replace('svg+xml', 'svg')
        const filename = `embedded-${digest.slice(0, 20)}.${ext}`
        imageByHash.set(digest, filename)
        embeddedImages.set(filename, bytes)
      }
    }
  }
}

function sanitizeHtml(source, relativePrefix) {
  let html = String(source || '')
    .replace(/<!--[\s\S]*?-->/g, '')
    .replace(/<(script|style|iframe|object|embed|form|svg|video|audio)\b[^>]*>[\s\S]*?<\/\1\s*>/gi, '')
    .replace(/<(script|style|iframe|object|embed|form|svg|video|audio)\b[^>]*\/?>/gi, '')
    .replace(/\s+on[a-z]+\s*=\s*(?:"[^"]*"|'[^']*'|[^\s>]+)/gi, '')
  const allowed = new Set(['p','div','br','h1','h2','h3','h4','h5','h6','ul','ol','li','strong','b','em','i','u','s','del','span','font','mark','a','blockquote','pre','code','hr','img','figure','figcaption','table','thead','tbody','tr','th','td','input','details','summary'])
  const openTags = []
  let toggleDepth = 0
  let preservedCodeDepth = 0
  html = html.replace(/<\/?([a-z][a-z0-9-]*)\b([^>]*)>/gi, (whole, rawTag, rawAttrs) => {
    const tag = rawTag.toLowerCase()
    if (whole.startsWith('</')) {
      for (let index = openTags.length - 1; index >= 0; index--) {
        if (openTags[index].tag !== tag) continue
        const removed = openTags.splice(index)
        toggleDepth -= removed.filter(item => item.toggle).length
        preservedCodeDepth -= removed.filter(item => item.preserveCode).length
        break
      }
      return allowed.has(tag) ? `</${tag}>` : ''
    }
    const isToggle = tag === 'div' && /\bclass\s*=\s*(["'][^"']*\btoggle-content\b[^"']*["']|[^\s>]*\btoggle-content\b)/i.test(rawAttrs)
    const preserveCode = (toggleDepth > 0 || isToggle) && ['pre', 'code'].includes(tag)
    const normalizeText = (toggleDepth > 0 || isToggle) && preservedCodeDepth === 0 && !preserveCode
    const voidTag = ['br','hr','img','input'].includes(tag)
    if (!allowed.has(tag)) {
      if (!voidTag) openTags.push({ tag, toggle: false, preserveCode: false })
      return ''
    }
    if (tag === 'input') return '<input type="checkbox" disabled>'
    if (voidTag) {
      const attrs = readAttributes(rawAttrs, tag, relativePrefix, normalizeText)
      return `<${tag}${attrs}>`
    }
    const attrs = readAttributes(rawAttrs, tag, relativePrefix, normalizeText)
    openTags.push({ tag, toggle: isToggle, preserveCode })
    if (isToggle) toggleDepth++
    if (preserveCode) preservedCodeDepth++
    return `<${tag}${attrs}>`
  })
  return html
}

function readAttributes(source, tag, relativePrefix, normalizeText = false) {
  const attrs = []
  const matches = source.matchAll(/([a-zA-Z_:][\w:.-]*)\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+))/g)
  for (const match of matches) {
    const name = match[1].toLowerCase(), value = match[2] ?? match[3] ?? match[4] ?? ''
    if (name.startsWith('on')) continue
    if (name === 'style') {
      const styles = sanitizeInlineStyle(value.replaceAll('&quot;', '"'), { normalizeText })
      if (styles) attrs.push(`style="${escapeHtml(styles)}"`)
      continue
    }
    if (name === 'class') {
      const safe = value.split(/\s+/).filter(item =>
        preservedContentClasses.includes(item) ||
        (tag === 'span' && /^tok-(?:comment|string|number|keyword|punctuation|type|identifier)$/.test(item)) ||
        (['pre', 'code'].includes(tag) && /^(?:language|lang)-[a-z0-9#+.-]{1,32}$/i.test(item))
      )
      if (safe.length) attrs.push(`class="${safe.join(' ')}"`)
      continue
    }
    if (name === 'data-language' && tag === 'pre' && /^[a-z0-9#+.-]{1,32}$/i.test(value)) {
      attrs.push(`data-language="${escapeHtml(value)}"`)
      continue
    }
    if (name === 'open' && tag === 'details') {
      attrs.push('open')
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
    if (name === 'color' && !normalizeText && /^(#[\da-f]{3,8}|[a-z]{1,24})$/i.test(value)) attrs.push(`color="${escapeHtml(value)}"`)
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
    const expanded = activePath.has(page.id)
    const toggle = children
      ? `<button class="published-nav-toggle" type="button" data-page-group="${safeId(page.id)}" aria-label="${expanded ? 'Collapse' : 'Expand'} ${escapeHtml(page.title || 'Untitled')}" aria-expanded="${expanded}"><span class="nav-chevron">›</span></button>`
      : '<span class="published-nav-spacer"></span>'
    const row = `${toggle}<a href="${linkFor(page.id, atRoot)}"><span>${escapeHtml(page.icon || '✳')}</span><span>${escapeHtml(page.title || 'Untitled')}</span></a>`
    const item = `<div class="published-nav-row ${page.id === activeId ? 'active' : ''}" style="padding-left:${8 + depth * 13}px">${row}</div>`
    if (!children) return item
    const childPages = renderTree(page.id, activeId, atRoot, nextSeen, depth + 1)
    return `${item}<div class="published-nav-children" data-page-group="${safeId(page.id)}"${expanded ? '' : ' hidden'}>${childPages}</div>`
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
const brandLogo = 'deepak-kushwaha-mark.svg'
if (!stylesheet) throw new Error('Vite did not produce the published stylesheet')

await rm(output, { recursive: true, force: true })
await mkdir(path.join(output, 'images'), { recursive: true })
await cp(builtAssets, path.join(output, 'assets'), { recursive: true })
await cp(path.join(root, 'src/assets/deepak-kushwaha-mark.svg'), path.join(output, 'assets', brandLogo))
for (const name of imageFiles) await cp(path.join(imageRoot, name), path.join(output, 'images', name))
for (const [name, bytes] of embeddedImages) await writeFile(path.join(output, 'images', name), bytes)
await writeFile(path.join(output, '.nojekyll'), '')

function workspaceHref(target, context) {
  if (target.id === context.workspaceInfo.id) return context.atRoot ? './index.html' : context.homeHref
  if (target.id === context.primaryId) return `${context.atRoot ? '../../' : '../../../'}index.html`
  if (context.isPrimary) return `${context.atRoot ? '' : '../'}workspaces/${safeId(target.id)}/index.html`
  return `${context.atRoot ? '../' : '../../'}${safeId(target.id)}/index.html`
}
function renderPage(page, atRoot, context) {
  const prefix = context.prefix
  const cssPath = `${prefix}assets/${encodeURIComponent(stylesheet)}`
  const logoPath = `${prefix}assets/${encodeURIComponent(brandLogo)}`
  const homeHref = context.homeHref
  const crumbs = breadcrumbs(page).map((item, index) => `${index ? '<span> / </span>' : ''}<a href="${linkFor(item.id, atRoot)}">${escapeHtml(item.title || 'Untitled')}</a>`).join('')
  const children = pages.filter(item => item.parentId === page.id)
  const subpages = children.length ? `<section class="published-subpages"><h2>Subpages</h2>${children.map(item => `<a href="${linkFor(item.id, atRoot)}"><span>${escapeHtml(item.icon || '✳')}</span>${escapeHtml(item.title || 'Untitled')} <span style="margin-left:auto">›</span></a>`).join('')}</section>` : ''
  const nav = renderTree(null, page.id, atRoot)
  const favoritePages = (workspace.favorites || []).map(id => pages.find(item => item.id === id)).filter(Boolean)
  const favoritesNav = favoritePages.length ? `<div class="published-tree-heading favorites-tree-heading"><button type="button" class="published-favorites-toggle" data-favorites-toggle aria-expanded="true"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg><span>FAVORITES</span></button></div><nav class="published-favorites" data-favorites-list aria-label="Favorite pages">${favoritePages.map(item => `<a class="${item.id === page.id ? 'active' : ''}" href="${linkFor(item.id, atRoot)}"><span>${escapeHtml(item.icon || '✳')}</span><span>${escapeHtml(item.title || 'Untitled')}</span></a>`).join('')}</nav>` : ''
  const searchIndexPath = atRoot ? './search-index.json' : '../search-index.json'
  const workspaceSelect = publishedWorkspaces.length > 1 ? `<select class="published-workspace-select" hidden aria-label="Switch published workspace">${publishedWorkspaces.map(item => `<option data-workspace-id="${escapeHtml(item.id)}" value="${workspaceHref(item, context)}"${item.id === context.workspaceInfo.id ? ' selected' : ''}>${escapeHtml(item.name)}</option>`).join('')}</select>` : ''
  const workspacePicker = publishedWorkspaces.length > 1 ? `<div class="published-workspace-switch">
    <button class="published-workspace-button" type="button" aria-haspopup="menu" aria-expanded="false" data-workspace-id="${escapeHtml(context.workspaceInfo.id)}">
      <span class="published-workspace-name">${escapeHtml(context.workspaceInfo.name)}</span>
      <svg class="published-workspace-chevron" viewBox="0 0 24 24" aria-hidden="true"><path d="m6 9 6 6 6-6"/></svg>
    </button>
    <div class="published-workspace-menu" role="menu" hidden>${publishedWorkspaces.map(item => `<a class="published-workspace-option ${item.id === context.workspaceInfo.id ? 'selected' : ''}" role="menuitem" data-workspace-id="${escapeHtml(item.id)}" href="${escapeHtml(workspaceHref(item, context))}"><span class="published-workspace-avatar">${escapeHtml((item.name || 'W').slice(0, 1).toUpperCase())}</span><span class="published-workspace-option-name">${escapeHtml(item.name || 'Workspace')}</span>${item.id === context.workspaceInfo.id ? '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m5 12 4 4L19 6"/></svg>' : ''}</a>`).join('')}</div>
    ${workspaceSelect}
  </div>` : ''
  const rememberWorkspace = atRoot && publishedWorkspaces.length > 1 ? `<script>(()=>{try{const saved=JSON.parse(localStorage.getItem('notion-style-editor-published-workspace')||'null'),select=document.querySelector('.published-workspace-select'),option=[...select.options].find(item=>item.dataset.workspaceId===saved?.activeWorkspaceId);if(option&&option.dataset.workspaceId!==select.selectedOptions[0]?.dataset.workspaceId)location.replace(option.value)}catch{}})();</script>` : ''
  const html = `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="theme-color" content="#faf9f6"><meta name="description" content="${escapeHtml(page.title || 'Published notes')}"><title>${escapeHtml(page.title || 'Untitled')} — Deepak Kushwaha</title><link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin><link href="https://fonts.googleapis.com/css2?family=DM+Sans:wght@400;500;600;700&family=Manrope:wght@400;500;600;700;800&display=swap" rel="stylesheet"><link rel="stylesheet" href="${cssPath}"></head><body><div class="published-app"><button class="published-scrim" aria-label="Close pages navigation"></button><aside class="published-sidebar"><a class="published-sidebar-brand" href="${homeHref}"><img src="${logoPath}" alt=""><span>Deepak Kushwaha</span><small>Published pages</small></a>${favoritesNav}<div class="published-tree-heading"><span>PAGES</span><button type="button" class="published-collapse-all" data-collapse-all title="Collapse all folders" aria-label="Collapse all folders"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="m18 15-6-6-6 6M18 21l-6-6-6 6"/></svg></button></div><label class="published-search"><span aria-hidden="true">⌕</span><input type="search" data-published-search placeholder="Search pages" aria-label="Search published pages"><button type="button" data-search-clear aria-label="Clear search" hidden>×</button></label><div class="published-search-results" data-search-results aria-live="polite" hidden></div><nav class="published-tree" data-published-tree><div>${nav}</div></nav></aside><main class="published-shell"><header class="published-topbar"><button class="published-menu" type="button" aria-label="Open pages navigation" aria-expanded="false"><span></span><span></span><span></span></button><a class="published-brand" href="${homeHref}"><img src="${logoPath}" alt=""><span>Deepak Kushwaha</span></a>${workspaceSelect}<span class="read-only-badge">READ ONLY</span></header><div class="published-container"><div class="published-cover"></div><article class="published-page"><div class="published-breadcrumbs">${crumbs}</div><div class="published-icon">${escapeHtml(page.icon || '✳')}</div><h1>${escapeHtml(page.title || 'Untitled')}</h1><div class="published-meta">${escapeHtml(context.workspaceInfo.name)} <span>·</span> Read-only view</div><div class="published-content">${sanitizeHtml(page.html, prefix)}</div>${subpages}</article></div><footer class="published-footer">Made with <a href="${homeHref}">Deepak Kushwaha</a></footer></main></div>${rememberWorkspace}<script>(()=>{const sidebar=document.querySelector('.published-sidebar'),menu=document.querySelector('.published-menu'),scrim=document.querySelector('.published-scrim');const setSidebarOpen=open=>{sidebar.classList.toggle('open',open);scrim.classList.toggle('open',open);menu.setAttribute('aria-expanded',String(open));document.body.classList.toggle('nav-open',open)};menu.addEventListener('click',()=>setSidebarOpen(!sidebar.classList.contains('open')));scrim.addEventListener('click',()=>setSidebarOpen(false));document.addEventListener('keydown',event=>{if(event.key==='Escape')setSidebarOpen(false)});const favoritesToggle=document.querySelector('[data-favorites-toggle]'),favoritesList=document.querySelector('[data-favorites-list]');if(favoritesToggle&&favoritesList)favoritesToggle.addEventListener('click',()=>{const expanded=favoritesToggle.getAttribute('aria-expanded')!=='true';favoritesToggle.setAttribute('aria-expanded',String(expanded));favoritesToggle.querySelector('svg').classList.toggle('collapsed',!expanded);favoritesList.hidden=!expanded});document.querySelectorAll('.published-nav-toggle[data-page-group]').forEach(button=>button.addEventListener('click',()=>{const expanded=button.getAttribute('aria-expanded')!=='true',group=button.dataset.pageGroup;button.setAttribute('aria-expanded',String(expanded));button.setAttribute('aria-label',(expanded?'Collapse ':'Expand ')+(button.parentElement.querySelector('a span:last-child')?.textContent||'pages'));const childGroup=document.querySelector('.published-nav-children[data-page-group="'+CSS.escape(group)+'"]');if(childGroup)childGroup.hidden=!expanded}));const collapseAll=document.querySelector('[data-collapse-all]');collapseAll.addEventListener('click',()=>document.querySelectorAll('.published-nav-toggle[data-page-group]').forEach(button=>{const group=button.dataset.pageGroup,childGroup=document.querySelector('.published-nav-children[data-page-group="'+CSS.escape(group)+'"]');button.setAttribute('aria-expanded','false');button.setAttribute('aria-label','Expand '+(button.parentElement.querySelector('a span:last-child')?.textContent||'pages'));if(childGroup)childGroup.hidden=true}));let docs=[];const input=document.querySelector('[data-published-search]'),results=document.querySelector('[data-search-results]'),tree=document.querySelector('[data-published-tree]'),clear=document.querySelector('[data-search-clear]');const renderSearch=()=>{const query=input.value.trim().toLocaleLowerCase();tree.hidden=Boolean(query);results.hidden=!query;clear.hidden=!query;results.replaceChildren();if(!query)return;const matches=docs.map((item,index)=>{const name=item.title.trim().replace(/\s+/g," ").toLocaleLowerCase(),body=item.text.toLocaleLowerCase();let rank=Number.POSITIVE_INFINITY,position=Number.POSITIVE_INFINITY;if(name===query)rank=0;else if(name.startsWith(query))rank=1;else{const wordPosition=name.split(" ").findIndex(word=>word.startsWith(query));if(wordPosition>=0){rank=2;position=wordPosition}else{position=name.indexOf(query);if(position>=0)rank=3;else{position=body.indexOf(query);if(position>=0)rank=4}}}return{item,rank,position,length:name.length,index}}).filter(result=>Number.isFinite(result.rank)).sort((a,b)=>a.rank-b.rank||a.position-b.position||a.length-b.length||a.index-b.index).map(result=>result.item);if(!matches.length){const empty=document.createElement('p');empty.textContent='No matching pages';results.append(empty);return}for(const item of matches){const link=document.createElement('a');link.href=(location.pathname.includes('/publish/')?'':'publish/')+encodeURIComponent(item.id)+'.html';const icon=document.createElement('span');icon.textContent=item.icon;const copy=document.createElement('span'),title=document.createElement('strong'),path=document.createElement('small');title.textContent=item.title;path.textContent=item.path;copy.append(title,path);link.append(icon,copy);results.append(link)}};input.addEventListener('input',renderSearch);clear.addEventListener('click',()=>{input.value='';renderSearch();input.focus()});document.addEventListener('keydown',event=>{if(event.key==='Escape'){if(input.value){input.value='';renderSearch()}setSidebarOpen(false)}});fetch('${searchIndexPath}').then(response=>response.ok?response.json():[]).then(value=>{docs=value;renderSearch()}).catch(()=>{})})();</script></body></html>`
  return (workspaceSelect ? html.replace(workspaceSelect, workspacePicker) : html)
    .replace(
      '</nav></aside><main class="published-shell">',
      '</nav><div class="published-sidebar-resize" role="separator" aria-orientation="vertical" aria-label="Resize pages sidebar"></div></aside><main class="published-shell">',
    )
    .replace(
      "const setSidebarOpen=open=>",
      "const resizeHandle=document.querySelector('.published-sidebar-resize');if(resizeHandle&&window.innerWidth>1100){try{const width=Number(localStorage.getItem('paper-published-sidebar-width'));if(width>=180&&width<=420)sidebar.style.setProperty('--published-sidebar-width',width+'px')}catch{}resizeHandle.addEventListener('pointerdown',event=>{event.preventDefault();resizeHandle.setPointerCapture(event.pointerId)});resizeHandle.addEventListener('pointermove',event=>{if(resizeHandle.hasPointerCapture(event.pointerId)){const width=Math.max(180,Math.min(420,event.clientX));sidebar.style.setProperty('--published-sidebar-width',width+'px');try{localStorage.setItem('paper-published-sidebar-width',String(width))}catch{}}})}const setSidebarOpen=open=>",
    )
    .replace(
      "menu.addEventListener('click',()=>setSidebarOpen(!sidebar.classList.contains('open')));",
      "menu.addEventListener('click',()=>setSidebarOpen(!sidebar.classList.contains('open')));const workspaceSwitch=document.querySelector('.published-workspace-switch'),workspaceButton=workspaceSwitch?.querySelector('.published-workspace-button'),workspaceMenu=workspaceSwitch?.querySelector('.published-workspace-menu');if(workspaceButton&&workspaceMenu){workspaceButton.addEventListener('click',()=>{const open=workspaceButton.getAttribute('aria-expanded')!=='true';workspaceButton.setAttribute('aria-expanded',String(open));workspaceMenu.hidden=!open});workspaceMenu.querySelectorAll('.published-workspace-option').forEach(option=>option.addEventListener('click',()=>{try{localStorage.setItem('notion-style-editor-published-workspace',JSON.stringify({activeWorkspaceId:option.dataset.workspaceId}))}catch{}}));document.addEventListener('pointerdown',event=>{if(!workspaceSwitch.contains(event.target)){workspaceButton.setAttribute('aria-expanded','false');workspaceMenu.hidden=true}});document.addEventListener('keydown',event=>{if(event.key==='Escape'){workspaceButton.setAttribute('aria-expanded','false');workspaceMenu.hidden=true}})}",
    )
}
let pageCount = 0
for (const workspaceInfo of publishedWorkspaces) {
  workspace = workspaceInfo.data
  pages = workspace.pages
  const isPrimary = workspaceInfo.id === primaryWorkspace.id
  const workspaceOutput = isPrimary ? output : path.join(output, 'workspaces', safeId(workspaceInfo.id))
  await mkdir(path.join(workspaceOutput, 'publish'), { recursive: true })
  const searchIndex = pages.map(item => ({
    id: safeId(item.id),
    title: item.title || 'Untitled',
    icon: item.icon || '✳',
    text: searchableText(item.html),
    path: breadcrumbs(item).map(part => part.title || 'Untitled').join(' / '),
  }))
  await writeFile(path.join(workspaceOutput, 'search-index.json'), JSON.stringify(searchIndex).replace(/</g, '\\u003c'))
  const currentPage = pages.find(page => page.id === workspace.currentId) || pages[0]
  const indexContext = { workspaceInfo, primaryId: primaryWorkspace.id, isPrimary, atRoot: true, prefix: isPrimary ? '' : '../../', homeHref: './index.html' }
  const pageContext = { workspaceInfo, primaryId: primaryWorkspace.id, isPrimary, atRoot: false, prefix: isPrimary ? '../' : '../../../', homeHref: '../index.html' }
  if (!currentPage) {
    const placeholder = { id: `empty-${safeId(workspaceInfo.id)}`, title: 'No pages yet', icon: '✳', html: '<p>This workspace does not have any pages yet.</p>' }
    await writeFile(path.join(workspaceOutput, 'index.html'), renderPage(placeholder, true, indexContext))
    continue
  }
  for (const page of pages) {
    await writeFile(path.join(workspaceOutput, 'publish', `${safeId(page.id)}.html`), renderPage(page, false, pageContext))
    pageCount++
  }
  await writeFile(path.join(workspaceOutput, 'index.html'), renderPage(currentPage, true, indexContext))
}

console.log(`Built a read-only site for ${publishedWorkspaces.length} workspaces and ${pageCount} pages in dist-public/`)
