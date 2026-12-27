import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { mkdir, readFile, readdir, unlink, writeFile } from 'node:fs/promises'
import { execFile } from 'node:child_process'
import { promisify } from 'node:util'
import path from 'node:path'

const projectRoot = process.cwd()
const contentRoot = path.join(projectRoot, 'content')
const execFileAsync = promisify(execFile)
async function runGit(args) {
  return execFileAsync('git', args, {
    cwd: projectRoot,
    timeout: 120_000,
    maxBuffer: 2 * 1024 * 1024,
    windowsHide: true,
    env: { ...process.env, GIT_TERMINAL_PROMPT: '0' },
  })
}
const safeName = value => (value || 'Untitled').replace(/[<>:"/\\|?*\x00-\x1F]/g, '').trim().replace(/\s+/g, '-') || 'Untitled'

async function savePageFiles(workspace, previousWorkspace = {}) {
  const pagesRoot = path.join(contentRoot, 'pages')
  const imagesRoot = path.join(contentRoot, 'images')
  await mkdir(pagesRoot, { recursive: true })
  await mkdir(imagesRoot, { recursive: true })

  const currentPageIds = new Set((workspace.pages || []).map(page => page.id))
  for (const previousPage of previousWorkspace.pages || []) {
    if (currentPageIds.has(previousPage.id) && previousPage.title === (workspace.pages || []).find(page => page.id === previousPage.id)?.title) continue
    const previousId = String(previousPage.id || '').replace(/[^a-zA-Z0-9_-]/g, '')
    const previousFile = `${safeName(previousPage.title)}-${previousId}.json`
    await unlink(path.join(pagesRoot, previousFile)).catch(error => { if (error.code !== 'ENOENT') throw error })
  }

  for (const page of workspace.pages || []) {
    let html = page.html || ''
    const pageId = String(page.id || '').replace(/[^a-zA-Z0-9_-]/g, '') || 'page'
    const images = [...html.matchAll(/data:image\/(png|jpe?g|gif|webp|svg\+xml);base64,([^"')\s]+)/gi)]
    for (const [imageNumber, match] of images.entries()) {
      const mime = match[1].toLowerCase()
      const ext = mime === 'jpeg' ? 'jpg' : mime === 'svg+xml' ? 'svg' : mime
      const filename = `${pageId}-${imageNumber}.${ext}`
      await writeFile(path.join(imagesRoot, filename), Buffer.from(match[2], 'base64'))
      html = html.replaceAll(match[0], `../images/${filename}`)
    }
    const file = `${safeName(page.title)}-${pageId}.json`
    await writeFile(path.join(pagesRoot, file), JSON.stringify({ ...page, html }, null, 2))
  }
}

async function saveWorkspace(workspace, workspaceId = '') {
  await mkdir(contentRoot, { recursive: true })
  const safeId = String(workspaceId || workspace.workspaceId || '').replace(/[^a-zA-Z0-9_-]/g, '')
  const previousPath = safeId
    ? path.join(contentRoot, 'workspaces', `${safeId}.json`)
    : path.join(contentRoot, 'workspace.json')
  let previousWorkspace = {}
  try { previousWorkspace = JSON.parse(await readFile(previousPath, 'utf8')) } catch (error) { if (error.code !== 'ENOENT') throw error }
  await savePageFiles(workspace, previousWorkspace)
  if (workspaceId) {
    const workspacesRoot = path.join(contentRoot, 'workspaces')
    await mkdir(workspacesRoot, { recursive: true })
    const id = String(workspaceId).replace(/[^a-zA-Z0-9_-]/g, '') || 'workspace'
    await writeFile(path.join(workspacesRoot, `${id}.json`), JSON.stringify(workspace, null, 2))
  } else await writeFile(path.join(contentRoot, 'workspace.json'), JSON.stringify(workspace, null, 2))
}

function workspaceApi() {
  let pendingPublishSha = null
  const middleware = async (req, res, next) => {
    const requestPath = req.url?.split('?')[0]
    const sendJson = (status, body) => {
      res.statusCode = status
      res.setHeader('Content-Type', 'application/json; charset=utf-8')
      res.end(JSON.stringify(body))
    }
    if (req.url?.split('?')[0] === '/api/workspaces' && req.method === 'GET') {
      try {
        const workspacesRoot = path.join(contentRoot, 'workspaces')
        const files = await readdir(workspacesRoot).catch(() => [])
        const workspaces = await Promise.all(files.filter(name => name.endsWith('.json')).map(async name => {
          const data = JSON.parse(await readFile(path.join(workspacesRoot, name), 'utf8'))
          return {
            id: data.workspaceId || name.replace(/\.json$/i, ''),
            name: data.workspaceName || name.replace(/\.json$/i, ''),
            description: data.workspaceDescription || 'Workspace',
            createdAt: Number.isFinite(Number(data.workspaceCreatedAt)) ? Number(data.workspaceCreatedAt) : 0,
          }
        }))
        if (!workspaces.length) {
          const data = JSON.parse(await readFile(path.join(contentRoot, 'workspace.json'), 'utf8'))
          workspaces.push({
            id: data.workspaceId || 'personal',
            name: data.workspaceName || 'Personal workspace',
            description: data.workspaceDescription || 'Personal workspace',
            createdAt: Number.isFinite(Number(data.workspaceCreatedAt)) ? Number(data.workspaceCreatedAt) : 0,
          })
        }
        res.statusCode = 200
        res.setHeader('Content-Type', 'application/json; charset=utf-8')
        res.end(JSON.stringify(workspaces))
      } catch {
        res.statusCode = 500
        res.end('Could not list workspaces')
      }
      return
    }
    if (requestPath === '/api/publish' && req.method === 'POST') {
      try {
        const branch = (await runGit(['branch', '--show-current'])).stdout.trim()
        if (branch !== 'dev') return sendJson(409, { error: `Publishing requires the dev branch (current: ${branch || 'detached HEAD'}).` })
        const existingStaged = (await runGit(['diff', '--cached', '--name-only'])).stdout.trim()
        if (existingStaged) return sendJson(409, { error: 'Commit or unstage existing staged changes before publishing.' })
        const changes = (await runGit(['status', '--porcelain', '--', 'content/'])).stdout.trim()
        if (!changes && !pendingPublishSha) return sendJson(200, { unchanged: true })
        if (!changes && pendingPublishSha) {
          await runGit(['push', 'origin', 'dev'])
          const sha = pendingPublishSha
          pendingPublishSha = null
          return sendJson(200, { sha })
        }
        await runGit(['add', '--', 'content/'])
        const stagedFiles = (await runGit(['diff', '--cached', '--name-only'])).stdout.trim().split('\n').filter(Boolean)
        if (!stagedFiles.length) return sendJson(200, { unchanged: true })
        if (stagedFiles.some(file => !file.startsWith('content/'))) {
          await runGit(['reset', '--', ...stagedFiles.filter(file => !file.startsWith('content/'))])
          return sendJson(409, { error: 'Only workspace content can be published from this button.' })
        }
        await runGit(['commit', '-m', 'Publish workspace updates'])
        const sha = (await runGit(['rev-parse', 'HEAD'])).stdout.trim()
        pendingPublishSha = sha
        await runGit(['push', 'origin', 'dev'])
        pendingPublishSha = null
        sendJson(200, { sha })
      } catch (error) {
        sendJson(500, { error: error.stderr?.trim() || error.message || 'Could not publish workspace changes.' })
      }
      return
    }
    if (requestPath === '/api/publish/status' && req.method === 'GET') {
      try {
        const statusParams = new URL(req.url, 'http://localhost').searchParams
        const sha = statusParams.get('sha') || ''
        const startedAt = Number(statusParams.get('startedAt')) || Date.now()
        if (!/^[a-f0-9]{40}$/i.test(sha)) return sendJson(400, { error: 'Invalid publish commit.' })
        const origin = (await runGit(['remote', 'get-url', 'origin'])).stdout.trim()
        const remote = origin.match(/github\.com[:/]([^/]+)\/([^/]+?)(?:\.git)?$/i)
        if (!remote) return sendJson(500, { error: 'The origin remote is not a GitHub repository.' })
        const [, owner, rawRepo] = remote
        const repo = rawRepo.replace(/\.git$/i, '')
        const userSite = repo.toLowerCase() === `${owner.toLowerCase()}.github.io`
        const pagesPath = userSite ? '' : `/${repo}`
        const deployedResponse = await fetch(`https://${owner}.github.io${pagesPath}/deploy-status.json?sha=${sha}&t=${Date.now()}`, {
          cache: 'no-store',
          headers: { 'Cache-Control': 'no-cache' },
        })
        if (deployedResponse.ok) {
          const deployed = await deployedResponse.json()
          if (deployed.sha?.toLowerCase() === sha.toLowerCase()) return sendJson(200, { state: 'success', progress: 100, phase: 'Deployment complete' })
        }
        const elapsed = Math.max(0, Date.now() - startedAt)
        const phase = elapsed < 8_000
          ? 'Waiting for GitHub runner'
          : elapsed < 45_000
            ? 'Building published pages'
            : elapsed < 75_000
              ? 'Uploading Pages artifact'
              : 'Deploying to GitHub Pages'
        const progress = Math.min(92, Math.max(4, Math.round(4 + elapsed / 180_000 * 88)))
        sendJson(200, { state: 'running', progress, phase })
      } catch (error) {
        sendJson(502, { error: error.message || 'Could not read GitHub Actions status.' })
      }
      return
    }
    if (requestPath !== '/api/workspace') return next()
    const workspaceId = new URL(req.url, 'http://localhost').searchParams.get('workspaceId') || ''
    if (req.method === 'GET') {
      try {
        const safeId = workspaceId.replace(/[^a-zA-Z0-9_-]/g, '')
        const target = safeId ? path.join(contentRoot, 'workspaces', `${safeId}.json`) : path.join(contentRoot, 'workspace.json')
        const contents = await readFile(target, 'utf8')
        await savePageFiles(JSON.parse(contents))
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
