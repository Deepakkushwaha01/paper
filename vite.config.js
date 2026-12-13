import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { mkdir, readFile, rm, unlink, writeFile } from 'node:fs/promises'
import path from 'node:path'

const projectRoot = process.cwd()
const contentRoot = path.join(projectRoot, 'content')
const safeName = value => (value || 'Untitled').replace(/[<>:"/\\|?*\x00-\x1F]/g, '').trim().replace(/\s+/g, '-') || 'Untitled'

async function saveWorkspace(workspace, workspaceId = '') {
  await mkdir(contentRoot, { recursive: true })
  const pagesRoot = path.join(contentRoot, 'pages')
  const imagesRoot = path.join(contentRoot, 'images')
  await rm(pagesRoot, { recursive: true, force: true })
  await rm(imagesRoot, { recursive: true, force: true })
  await mkdir(pagesRoot, { recursive: true })
  await mkdir(imagesRoot, { recursive: true })

  const imageFiles = new Map()
  for (const page of workspace.pages || []) {
    let html = page.html || ''
    let imageNumber = 0
    const dataImages = [...html.matchAll(/data:image\/(png|jpe?g|gif|webp|svg\+xml);base64,([^"')\s]+)/gi)]
    for (const match of dataImages) {
      const mime = match[1].toLowerCase()
      const ext = mime === 'jpeg' ? 'jpg' : mime === 'svg+xml' ? 'svg' : mime
      const key = `${mime}:${match[2]}`
      if (!imageFiles.has(key)) {
        const filename = `${page.id}-${imageNumber++}.${ext}`
        await writeFile(path.join(imagesRoot, filename), Buffer.from(match[2], 'base64'))
        imageFiles.set(key, filename)
      }
    }
    for (const [key, filename] of imageFiles) {
      const [mime, encoded] = key.split(':')
      html = html.replaceAll(`data:image/${mime};base64,${encoded}`, `../images/${filename}`)
    }
    const pageId = String(page.id || '').replace(/[^a-zA-Z0-9_-]/g, '') || 'page'
    const file = `${safeName(page.title)}-${pageId}.json`
    await writeFile(path.join(pagesRoot, file), JSON.stringify({ ...page, html }, null, 2))
  }
  await writeFile(path.join(contentRoot, 'workspace.json'), JSON.stringify(workspace, null, 2))
  if (workspaceId) {
    const workspacesRoot = path.join(contentRoot, 'workspaces')
    await mkdir(workspacesRoot, { recursive: true })
    const id = String(workspaceId).replace(/[^a-zA-Z0-9_-]/g, '') || 'workspace'
    await writeFile(path.join(workspacesRoot, `${id}.json`), JSON.stringify(workspace, null, 2))
  }
}

function workspaceApi() {
  const middleware = async (req, res, next) => {
    if (req.url?.split('?')[0] !== '/api/workspace') return next()
    const workspaceId = new URL(req.url, 'http://localhost').searchParams.get('workspaceId') || ''
    if (req.method === 'GET') {
      try {
        const safeId = workspaceId.replace(/[^a-zA-Z0-9_-]/g, '')
        const target = safeId ? path.join(contentRoot, 'workspaces', `${safeId}.json`) : path.join(contentRoot, 'workspace.json')
        const contents = await readFile(target, 'utf8')
        res.statusCode = 200
        res.setHeader('Content-Type', 'application/json; charset=utf-8')
        res.end(contents)
      } catch (error) {
        if (error.code === 'ENOENT') { res.statusCode = 404; res.end('') }
        else { res.statusCode = 500; res.end('Could not read workspace') }
      }
      return
    }
    if (req.method === 'DELETE') {
      try {
        const safeId = workspaceId.replace(/[^a-zA-Z0-9_-]/g, '')
        if (!safeId) throw new Error('A workspace ID is required')
        await unlink(path.join(contentRoot, 'workspaces', `${safeId}.json`)).catch((error) => { if (error.code !== 'ENOENT') throw error })
        res.statusCode = 200; res.setHeader('Content-Type', 'application/json'); res.end('{"deleted":true}')
      } catch (error) { res.statusCode = 400; res.end(error.message || 'Could not delete workspace') }
      return
    }
    if (req.method !== 'POST') { res.statusCode = 405; res.end('Method not allowed'); return }
    try {
      const chunks = []; let size = 0
      for await (const chunk of req) { size += chunk.length; if (size > 100 * 1024 * 1024) { res.statusCode = 413; res.end('Workspace is too large'); return } chunks.push(chunk) }
      const workspace = JSON.parse(Buffer.concat(chunks).toString('utf8'))
      if (!Array.isArray(workspace.pages)) throw new Error('Invalid workspace')
      await saveWorkspace(workspace, workspace.workspaceId || workspaceId)
      res.statusCode = 200; res.setHeader('Content-Type', 'application/json'); res.end('{"saved":true}')
    } catch (error) { res.statusCode = 400; res.end(error.message || 'Could not save workspace') }
  }
  return {
    name: 'paper-workspace-api',
    configureServer(server) { server.middlewares.use(middleware) },
    configurePreviewServer(server) { server.middlewares.use(middleware) },
  }
}

export default defineConfig({
  plugins: [react(), tailwindcss(), workspaceApi()],
  server: { watch: { ignored: ['**/content/**', '**/dist/**', '**/dist-public/**'] } },
})
